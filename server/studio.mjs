import inquiries from './inquiries.mjs'
import {group} from './group.mjs'
import {keepWeekly} from './weekly.mjs'
import {notifyOwner,validSubscription} from './push.mjs'
import {FREE,usedMb,meter,monthStart,cleanCaption,MAX_LINES,transcriptText} from './free.mjs'
// Private coaching, booking and two-party signaling. All times UTC milliseconds.
const origin='https://tituspaine.com', minute=60000,hour=60*minute,day=24*hour
const token=()=>crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-','')
const bytes=s=>new TextEncoder().encode(s)
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(s))),v=>v.toString(16).padStart(2,'0')).join('')
const validEmail=s=>typeof s==='string'&&s.length<=254&&/^[a-z0-9_+.%'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(s)
function check(ok,message='Invalid request.',status=400){if(!ok)throw Object.assign(Error(message),{status})}
function clean(v,max,required=true){check(typeof v==='string' && v.length<=max && (!required||v.trim()) && !v.includes('\0'),'Check the required fields.');return v.trim()}
function reply(body,status=200,cookie){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'}
 if(cookie)headers['Set-Cookie']='__Host-studio='+cookie+'; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age='+(cookie==='clear'?0:604800)
 return Response.json(body,{status,headers})
}
const dollars=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format((Number(cents)||0)/100)
const mail=(env,to,subject,text,name='Titus Paine · Orendrix')=>env.EMAIL.send({from:{email:'requests@coaching.tituspaine.com',name},to,subject,text})
function when(start){
 return new Intl.DateTimeFormat('en-US',{dateStyle:'full',timeStyle:'short',timeZone:'America/New_York'}).format(start)+' (Eastern time)'
}
const query=(env,sql,...values)=>env.DB.prepare(sql).bind(...values)
const get=(env,...args)=>query(env,...args).first()
const list=async(env,...args)=>(await query(env,...args).all()).results
async function invite(env,row){
 const link='https://livecall.meet4biz.com'+(row.capacity>2?'/live/#':'/meet/#')+row.guest
 await mail(env,row.email,'Your private video meeting · '+row.title,
  [row.hostName+' has invited you to a video call.',row.title,when(row.start),((row.end-row.start)/minute)+' minutes','','Join privately',link,'','The room opens 15 minutes early. Keep this link private. A camera and microphone can be enabled in the browser.'].join('\n'),row.owner===env.OWNER?undefined:'Meet4Biz')
 await query(env,'UPDATE calls SET invited=? WHERE id=? AND guest=?',Date.now(),row.id,row.guest).run()
}
async function verifyStripe(req,env){
 const head=req.headers.get('stripe-signature')||''
 const t=head.match(/(?:^|,)t=(\d+)/)?.[1]
 check(t&&Math.abs(Date.now()/1000-Number(t))<300,'Invalid timestamp')
 const raw=await req.text()
 const key=await crypto.subtle.importKey('raw',bytes(env.STRIPE_SIGNING),{name:'HMAC',hash:'SHA-256'},false,['verify'])
 let ok=false
 for(const part of head.split(',')){
  if(/^v1=[a-f0-9]{64}$/.test(part)&&await crypto.subtle.verify('HMAC',key,Uint8Array.from(part.slice(3).match(/../g),x=>parseInt(x,16)),bytes(t+'.'+raw)))ok=true
 }
 check(ok,'Invalid event')
 const evt=JSON.parse(raw)
 if(!evt.livemode||evt.account)return reply({received:true})
 const s=evt.data.object,now=Date.now()
 if(['charge.refunded','charge.dispute.created'].includes(evt.type)){
  const kind=evt.type==='charge.refunded'?(s.refunded?'refunded':'partial'):'disputed'
  if(s.payment_intent){
   const inScope=await get(env,'SELECT id FROM payments WHERE intent=?',s.payment_intent)
   if(!inScope){await query(env,'INSERT OR REPLACE INTO refunds VALUES(?,?)',s.payment_intent,kind).run();return reply({received:true})}
   await env.DB.batch([
    query(env,'UPDATE payments SET state=? WHERE intent=?',kind,s.payment_intent),
    query(env,"UPDATE calls SET status=CASE WHEN ?='partial' THEN status ELSE ? END,updated=? WHERE invoice IN (SELECT id FROM payments WHERE intent=?)",kind,kind,now,s.payment_intent)
   ])
  }
  return reply({received:true})
 }
 // Invoices made from the private Orendrix invoices page: record the payment here and alert the owner's devices.
 if(['invoice.paid','invoice.payment_failed'].includes(evt.type)){
  if(s.object!=='invoice'||s.metadata?.source!=='orendrix_education_crm'||s.currency!=='usd'||!/^in_[A-Za-z0-9]{1,80}$/.test(s.id||''))return reply({received:true})
  const who=String(s.customer_name||s.customer_email||'A customer').slice(0,80),label=s.number?' · '+String(s.number).slice(0,40):''
  if(evt.type==='invoice.paid'){
   const amount=Number.isSafeInteger(s.amount_paid)?s.amount_paid:0
   const r=await query(env,"INSERT OR IGNORE INTO payments VALUES(?,?,?,?,?,'paid',?)",s.id,typeof s.payment_intent==='string'?s.payment_intent:'','invoice',String(s.customer_email||'').toLowerCase().slice(0,254),amount,now).run()
   if(r.meta.changes)await notifyOwner(env,'Invoice paid',who+' paid '+dollars(amount)+label)
  }else await notifyOwner(env,'Invoice payment failed',who+' · '+dollars(s.amount_due||0)+label+'. Stripe will show the reason.')
  return reply({received:true})
 }
 const isHost=!!s.payment_link && Object.values(env.HOST_LINKS||{}).some(l=>l.id===s.payment_link)
 if(!['checkout.session.completed','checkout.session.async_payment_succeeded'].includes(evt.type)||s.payment_status!=='paid'||!(isHost||env.COACH_LINK&&s.payment_link===env.COACH_LINK))return reply({received:true})
 const ref=s.client_reference_id||'',payer=(s.customer_details?.email||'').toLowerCase()
 const row=await get(env,'SELECT * FROM calls WHERE ref=?',ref)
 const reversed=s.payment_intent&&await get(env,'SELECT kind FROM refunds WHERE intent=?',s.payment_intent)
 const matches=!reversed&&row&&s.mode==='payment'&&s.currency==='usd'&&s.amount_subtotal===row.price&&s.amount_total===row.price&&validEmail(payer)&&
   (isHost?row.owner!==env.OWNER&&(row.owner.startsWith('pay:')||row.owner===payer):row.owner===env.OWNER&&row.email===payer)
 // The booking and ledger update are serialized together. Late or mismatched payments go to review.
 const batch=[query(env,"INSERT OR IGNORE INTO payments VALUES(?,?,?,?,?,'review',?)",s.id,s.payment_intent||'',ref,payer,s.amount_total,now)]
 if(matches)batch.push(
  query(env,"UPDATE calls SET status='confirmed',paid=?,invoice=?,guest=?,host=?,updated=?,email=CASE WHEN owner LIKE 'pay:%' THEN ? ELSE email END WHERE ref=? AND status='hold' AND expires>=? AND EXISTS (SELECT 1 FROM payments WHERE id=? AND state='review' AND ref=?)",s.amount_total,s.id,token(),token(),now,payer,ref,now,s.id,ref),
  query(env,"UPDATE payments SET state='paid' WHERE id=? AND state='review' AND EXISTS(SELECT 1 FROM calls WHERE invoice=?)",s.id,s.id))
 const result=await env.DB.batch(batch)
 if(result[0].meta.changes){
  if(result[1]?.meta.changes){
   const c=await get(env,'SELECT * FROM calls WHERE invoice=?',s.id)
   if(isHost&&c.start<c.created+minute){await query(env,'UPDATE calls SET start=?,end=? WHERE id=?',now,now+(c.end-c.start),c.id).run();c.start=now}
   if(!isHost)await invite(env,c).catch(()=>{})
   if(!isHost)await notifyOwner(env,'Session booked and paid',(c.name||c.email)+' · '+when(c.start))
   // A room bought without an account: the payer gets the host and guest links by email, in case they close the page.
   if(c.owner.startsWith('pay:'))await mail(env,payer,'Your Meet4Biz room is ready','Your room for up to '+c.capacity+' people is paid and open now for '+Math.round((c.end-c.start)/minute)+' minutes.\n\nJoin as host (keep this link private):\n'+roomLink(c,'host')+'\n\nGuest link to share:\n'+roomLink(c,'guest'),'Meet4Biz').catch(()=>{})
   else await mail(env,c.owner,'Payment received · '+c.title,when(c.start)+'\nManage the session and invitations at '+(isHost?'https://meet4biz.com/host/':origin+'/studio/'),isHost?'Meet4Biz':undefined).catch(()=>{})
  }else{await notifyOwner(env,'Payment needs review','A payment did not match an open time. Check the studio before confirming or refunding.');await mail(env,env.OWNER,'Coaching payment needs review','A payment did not match an active slot. Review '+s.id+' in Stripe and '+origin+'/studio/ before confirming or refunding.').catch(()=>{})}
 }
 return reply({received:true})
}
async function room(path,body,env){
 const now=Date.now(),key=clean(body.token,128)
 check(/^[a-f0-9]{64}$/.test(key),'Use the complete invitation link.',403)
 const r=await get(env,"SELECT * FROM calls WHERE (guest=? OR host=?) AND status='confirmed'",key,key)
 check(r&&r.capacity===2,'This invitation is no longer active.',403)
 check(now>=r.start-15*minute,'The room opens 15 minutes before '+when(r.start)+'.',403)
 check(now<=r.end+15*minute,'This room has closed.',403)
 const role=r.host===key?'host':'guest'
 if(path==='room/join'){
  const peerId=crypto.randomUUID()
  const iceServers=[{urls:'stun:stun.cloudflare.com:3478'}]
  // Free calls lose the paid relay once the month's free video allowance is nearly used. Most calls connect directly anyway.
  if(env.TURN_ID&&!(r.free&&await usedMb(env,now)>=FREE.hardStopMb)){
   try{
    const ice=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+env.TURN_ID+'/credentials/generate-ice-servers',{method:'POST',headers:{Authorization:'Bearer '+env.TURN_SECRET,'Content-Type':'application/json'},body:JSON.stringify({ttl:Math.max(120,Math.ceil((r.end+15*minute-now)/1000))}),signal:AbortSignal.timeout(5000)})
    if(ice.ok)for(const s of (await ice.json()).iceServers){
      const urls=[s.urls].flat().filter(u=>u.startsWith('turn')&&!u.includes(':53?')&&!u.endsWith(':53'))
      if(urls.length)iceServers.push({...s,urls})
    }
   }catch{}
  }
  await env.DB.batch([
    query(env,'DELETE FROM signals WHERE created<? OR (room=? AND sender=?)',now-3*minute,r.id,role),
    query(env,'DELETE FROM peers WHERE seen<?',now-2*minute),
    query(env,'INSERT OR REPLACE INTO peers VALUES (?,?,?,?)',r.id,role,peerId,now)])
  // In rooms started without an account, the guest picks their own nickname when joining.
  const nick=typeof body.name==='string'?body.name.replace(/[\x00-\x1f\x7f]/g,' ').trim().slice(0,50):''
  if(role==='guest'&&nick&&r.owner.startsWith('open:')){await query(env,'UPDATE calls SET name=? WHERE id=?',nick,r.id).run();r.name=nick}
  const open=r.owner.startsWith('open:')
  // In a room started without an account the stored title names the host, so the host sees the guest's name instead.
  const title=open&&role==='host'?(r.name?'Meeting with '+r.name:'Private meeting'):r.title
  return reply({role,peerId,iceServers,title,start:r.start,end:r.end,name:r.name,hostName:r.hostName,transcribing:!!r.transcribe,open})
 }
 const peerId=clean(body.peerId,72)
 const current=await get(env,'SELECT * FROM peers WHERE room=? AND role=? AND id=?',r.id,role,peerId)
 check(current,'This connection was closed or replaced. Rejoin the call.',409)
 if(path==='room/poll'){
  if(current.seen<now-4000){
   const seen=query(env,'UPDATE peers SET seen=? WHERE room=? AND role=? AND id=?',now,r.id,role,peerId)
   if(r.free)await env.DB.batch([seen,meter(env,(now-current.seen)/1000,FREE.directMbPerSecond,now)])
   else await seen.run()
  }
  const online=!!await get(env,'SELECT id FROM peers WHERE room=? AND role<>? AND seen>?',r.id,role,now-20000)
  const rows=await list(env,'SELECT id,payload FROM signals WHERE room=? AND sender<>? AND id>? AND created>? ORDER BY id LIMIT 100',r.id,role,Number(body.after)||0,now-2*minute)
  return reply({online,transcribing:!!r.transcribe,partner:(role==='host'?r.name:r.hostName)||'',messages:rows.map(m=>({id:m.id,signal:JSON.parse(m.payload)}))})
 }
 if(path==='room/caption'){
  check(r.transcribe,'Transcription is off.',409)
  const text=cleanCaption(body.text)
  check(text,'Nothing to add.')
  await query(env,'INSERT INTO captions(room,name,text,created) SELECT ?,?,?,? WHERE (SELECT count(*) FROM captions WHERE room=?)<?',r.id,role==='host'?r.hostName:(r.name||'Guest'),text,now,r.id,MAX_LINES).run()
  return reply({ok:true})
 }
 if(path==='room/transcribe'){
  check(role==='host','Only the host can change transcription.',403)
  await query(env,'UPDATE calls SET transcribe=?,updated=? WHERE id=?',body.on===true?1:0,now,r.id).run()
  return reply({ok:true,transcribing:body.on===true})
 }
 if(path==='room/transcript'){
  check(role==='host','Only the host can download the transcript.',403)
  return reply({title:r.title,start:r.start,lines:await list(env,'SELECT name,text,created FROM captions WHERE room=? ORDER BY id',r.id)})
 }
 if(path==='room/send'){
  const signal=body.signal
  check(signal&&signal.from===peerId&&typeof signal.type==='string')
  await query(env,'INSERT INTO signals(room,sender,payload,created) VALUES (?,?,?,?)',r.id,role,JSON.stringify(signal),now).run()
 }else if(path==='room/leave'){
  await query(env,'DELETE FROM peers WHERE room=? AND role=? AND id=?',r.id,role,peerId).run()
  await query(env,'DELETE FROM signals WHERE room=? AND NOT EXISTS(SELECT 1 FROM peers WHERE room=?)',r.id,r.id).run()
 }else check(false)
 return reply({ok:true})
}

const live='https://livecall.meet4biz.com',home='https://meet4biz.com'
const roomLink=(c,role)=>live+(c.capacity>2?'/live/':'/meet/')+(role==='guest'?'?open#'+c.guest:'#'+c.host)
const validStart=(start,now)=>Number.isSafeInteger(start)&&start>now-120000&&start<now+730*day
const active="(status IN ('confirmed','block','open') OR (status='hold' AND expires>unixepoch()*1000))"
function checkout(base,ref,email){
 const u=new URL(base)
 u.searchParams.set('client_reference_id',ref)
 if(email)u.searchParams.set('prefilled_email',email)
 return reply({url:u.href})
}
async function handle(req,env){
 const u=new URL(req.url),path=u.pathname.slice('/api/coach/'.length),now=Date.now()
 if(u.hostname==='www.meet4biz.com')return Response.redirect(home+u.pathname+u.search,301)
 check([origin,home,live].includes(u.origin),'Invalid origin.',403)
 if(u.pathname==='/api/coaching')return inquiries.fetch(req,env)
 if(!u.pathname.startsWith('/api/coach/'))return page(u,env,req)
 const ip=req.headers.get('cf-connecting-ip')||'unknown'
 if(path==='stripe'&&u.origin===origin&&req.method==='POST')return verifyStripe(req,env)
 const read=['slots','receipt','dashboard','claim'].includes(path)
 check(req.method===(read?'GET':'POST'),'Invalid method.',405)
 if(!read){
  check(req.headers.get('origin')===u.origin&&req.headers.get('content-type')?.split(';')[0]==='application/json','Use the original page.',403)
  check(Number(req.headers.get('content-length'))<100000,'Too large',413)
 }
 const b=read?{}:await req.json().catch(()=>null)
 check(b&&typeof b==='object')
 const isCall=path.startsWith('room/')||path.startsWith('group/')
 const limiter=isCall?env.ROOM_LIMIT:['code','verify','book','start'].includes(path)?env.AUTH_LIMIT:env.API_LIMIT
 check((await limiter.limit({key:isCall?ip+':'+String(b.peerId||b.device||'join').slice(0,80):ip+':'+path})).success,'Please wait a minute and try again.',429)
 if(isCall){
  check(u.origin===live,'Use the meeting link.',403)
  return path.startsWith('group/')?group(path,b,env):room(path,b,env)
 }
 check(u.origin!==live,'Not available.',404)
 if(path==='slots'){
  await keepWeekly(env,now,token).catch(()=>{})
  // Open times can be booked. A paid public session, or a time someone is paying for right now, shows as booked.
  // Booked rows carry no id, name, email or topic.
  const rows=await list(env,`SELECT id,title,start,end,price,CASE WHEN status='open' OR (status='hold' AND expires<?) THEN 0 ELSE 1 END AS booked FROM calls
   WHERE owner=? AND capacity=2 AND price>0 AND start>? AND (status='open' OR status='hold' OR status='confirmed') ORDER BY start LIMIT 750`,now,env.OWNER,now)
  const slots=rows.filter(r=>r.booked||r.start>now+30*minute).map(r=>r.booked?{title:r.title,start:r.start,end:r.end,price:r.price,booked:true}:{id:r.id,title:r.title,start:r.start,end:r.end,price:r.price})
  return reply({slots,payments:!!env.COACH_URL})
 }
 if(path==='book'){
  check(u.origin===origin&&env.COACH_URL,'Payments unavailable.',503)
  const ref=token(),email=clean(b.email,254).toLowerCase()
  check(validEmail(email),'Please check the email address.')
  const hold=await get(env,"UPDATE calls SET name=?,email=?,topic=?,status='hold',updated=?,expires=?,ref=? WHERE id=? AND owner=? AND start>? AND (status='open' OR (status='hold' AND expires<?)) RETURNING id",
    clean(b.name,80),email,clean(b.topic,800),now,now+20*minute,ref,clean(b.id,80),env.OWNER,now+30*minute,now)
  check(hold,'This time has just been taken. Choose another time.',409)
  return checkout(env.COACH_URL,ref,email)
 }
 // Start a free meeting with no account: the host gives only the name people will see.
 // Limits are tied to a private hash of the network address, and the monthly free video stop still applies.
 if(path==='start'){
  check(u.origin===home,'Not available.',404)
  const hostName=clean(b.hostName,60)
  check(!/[\r\n]/.test(hostName),'Check the name.')
  if(b.kind==='paid'){
   // Pay as you go: one payment for one room, no account and no subscription. Stripe confirms it, then the links work.
   const capacity=Number(b.capacity),duration=Number(b.duration)
   check([100,200,300,400,500].includes(capacity)&&[60,120].includes(duration),'Choose a room size and length.')
   const price=(500+capacity*5)*(duration/60)
   check(env.HOST_LINKS?.[price],'Choose a different room size or length.')
   const owner='pay:'+(await hash('meet4biz-pay:'+ip)).slice(0,32)
   const today=await get(env,'SELECT count(*) AS n FROM calls WHERE owner=? AND created>?',owner,now-day)
   check(today.n<FREE.openPerDay,'Too many rooms started from this network today. Try again tomorrow.',429)
   const ref=token()
   await query(env,`INSERT INTO calls(id,owner,hostName,title,start,end,status,price,ref,expires,guest,host,created,updated,capacity,free)
     VALUES(?,?,?,?,?,?,'hold',?,?,?,?,?,?,?,?,0)`,crypto.randomUUID(),owner,hostName,'Group meeting',now,now+duration*minute,price,ref,now+hour,token(),token(),now,now,capacity).run()
   return checkout(env.HOST_LINKS[price].url,ref,'')
  }
  const group=b.kind==='group',capacity=group?FREE.groupPeople:2,duration=group?FREE.groupMinutes:FREE.oneOnOne.at(-1)
  const owner='open:'+(await hash('meet4biz-open:'+ip)).slice(0,32)
  const today=await get(env,'SELECT count(*) AS n FROM calls WHERE owner=? AND created>?',owner,now-day)
  check(today.n<FREE.openPerDay,'Too many meetings started from this network today. Try again tomorrow.',429)
  if(group){
   check(await usedMb(env,now)<FREE.pauseNewGroupsMb,'Free group rooms are paused for the rest of this month. One-on-one calls still work.',409)
   const used=await get(env,"SELECT COALESCE(SUM((end-start)/60000),0) AS n FROM calls WHERE owner=? AND free=1 AND capacity>2 AND status IN ('confirmed','complete') AND created>=?",owner,monthStart(now))
   check(used.n+duration<=FREE.groupMonthly,'This network has used this month’s 10 free group hours. One-on-one calls stay free.',409)
  }
  const id=crypto.randomUUID(),guest=token(),host=token(),title=group?'Group meeting':'Meeting with '+hostName
  await query(env,`INSERT INTO calls(id,owner,hostName,title,start,end,status,price,ref,guest,host,created,updated,capacity,free)
    VALUES(?,?,?,?,?,?,'confirmed',0,?,?,?,?,?,?,1)`,id,owner,hostName,title,now,now+duration*minute,token(),guest,host,now,now,capacity).run()
  const room=live+(group?'/live/':'/meet/')
  return reply({host:room+'#'+host,guest:room+'?open#'+guest,title,minutes:duration,group})
 }
 // After paying for a room without an account, Stripe sends the buyer back with the checkout ID, which only they hold.
 if(path==='claim'){
  check(u.origin===home,'Not available.',404)
  const id=u.searchParams.get('id')||''
  check(/^cs_(live|test)_[A-Za-z0-9_]{10,200}$/.test(id),'Check the payment link.')
  const c=await get(env,"SELECT * FROM calls WHERE invoice=? AND status='confirmed'",id)
  if(c&&!c.owner.startsWith('pay:'))return reply({state:'account'})
  if(c)return reply({state:'paid',host:roomLink(c,'host'),guest:roomLink(c,'guest'),capacity:c.capacity,end:c.end})
  const p=await get(env,'SELECT state FROM payments WHERE id=?',id)
  return reply({state:p?'review':'waiting'})
 }
 if(path==='receipt'){
  const p=await get(env,'SELECT state FROM payments WHERE id=?',u.searchParams.get('id')||'')
  return reply({confirmed:p?.state==='paid',review:!!p&&p.state!=='paid'})
 }
 const studio=u.origin===origin
 if(path==='code'||path==='verify'){
  const email=studio?env.OWNER:clean(b.email,254).toLowerCase()
  check(validEmail(email)&&!(!studio&&email===env.OWNER),'Use the coaching studio for the owner account.',403)
  if(path==='code'){
   const code=String(crypto.getRandomValues(new Uint32Array(1))[0]%100000000).padStart(8,'0')
   const row=await get(env,'INSERT INTO codes(email,proof,issued) VALUES(?,?,?) ON CONFLICT(email) DO UPDATE SET proof=excluded.proof,issued=excluded.issued,attempts=0 WHERE codes.issued<? RETURNING email',email,await hash(email+code),now,now-60000)
   if(row)try{await mail(env,email,(studio?'Titus Paine Studio':'Meet4Biz')+' sign-in code','Your sign-in code is '+code+'. It expires in ten minutes. Never share this code. If you did not request it, ignore this email.',studio?undefined:'Meet4Biz')}catch{await query(env,'DELETE FROM codes WHERE email=? AND issued=?',email,now).run();check(false,'Sign-in email could not be sent. Please retry.',503)}
   return reply({ok:true})
  }
  const code=clean(b.code,16)
  const row=await get(env,'UPDATE codes SET attempts=attempts+1 WHERE email=? AND attempts<5 AND issued>? RETURNING proof',email,now-10*minute)
  check(row&&row.proof===await hash(email+code),'Invalid or expired code.',401)
  const used=await get(env,'DELETE FROM codes WHERE email=? AND proof=? RETURNING email',email,row.proof)
  check(used,'Code already used.',401)
  const session=token()
  await query(env,'INSERT INTO sessions VALUES(?,?,?)',await hash(session),email,now+7*day).run()
  return reply({ok:true},200,session)
 }
 const ck=await hash((req.headers.get('cookie')||'').match(/(?:^|;\s*)__Host-studio=([a-f0-9]+)/)?.[1]||'')
 if(path==='logout'){await query(env,'DELETE FROM sessions WHERE token=?',ck).run();return reply({ok:true},200,'clear')}
 const auth=await get(env,'SELECT email FROM sessions WHERE token=? AND expires>?',ck,now)
 check(auth&&(auth.email===env.OWNER)===studio,'Please sign in.',401)
 const owner=auth.email
 if(path==='dashboard'){
  await sweep(env,now)
  if(studio)await keepWeekly(env,now,token).catch(()=>{})
  const [calls,leads,payments]=await Promise.all([
    list(env,'SELECT * FROM calls WHERE owner=? ORDER BY start DESC',owner),
    studio?list(env,'SELECT * FROM leads WHERE archived=0 ORDER BY created DESC'):[],
    studio?list(env,'SELECT * FROM payments ORDER BY created DESC'):list(env,'SELECT p.* FROM payments p JOIN calls c ON c.invoice=p.id WHERE c.owner=? ORDER BY p.created DESC',owner)
  ])
  const freeUsed=studio?null:await get(env,"SELECT COALESCE(SUM((end-start)/60000),0) AS n FROM calls WHERE owner=? AND free=1 AND capacity>2 AND status IN ('confirmed','complete') AND created>=?",owner,monthStart(now))
  const free=studio?null:{groupMinutesUsed:freeUsed.n,groupMinutes:FREE.groupMonthly,groupPeople:FREE.groupPeople,groupPaused:await usedMb(env,now)>=FREE.pauseNewGroupsMb,oneOnOne:FREE.oneOnOne}
  return reply({admin:studio,email:owner,calls,leads,payments,free,amounts:Object.keys(env.HOST_LINKS||{}).map(Number),pushKey:studio?env.VAPID_PUBLIC||null:null})
 }
 if(path==='push'&&studio){
  if(b.action==='subscribe'){
   check(validSubscription(b.subscription),'This device could not be registered for notifications.')
   const s=b.subscription
   await query(env,'INSERT INTO push(endpoint,p256dh,auth,email,created) VALUES(?,?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET p256dh=excluded.p256dh,auth=excluded.auth,email=excluded.email',s.endpoint,s.keys.p256dh,s.keys.auth,owner,now).run()
   return reply({ok:true})
  }
  if(b.action==='unsubscribe'){
   await query(env,'DELETE FROM push WHERE endpoint=? AND email=?',clean(b.endpoint,1024),owner).run()
   return reply({ok:true})
  }
  check(b.action==='test')
  return reply({sent:await notifyOwner(env,'Notifications are on','You will be notified here about bookings, payments and new notes.')})
 }
 if(path==='archive'&&studio){
  await query(env,'UPDATE leads SET archived=1 WHERE id=?',clean(b.id,80)).run()
  return reply({ok:true})
 }
 if(path==='create'){
  const {mode,start,duration}=b
  check(validStart(start,now),'Choose a valid future time.')
  check((studio?['confirmed','open','block']:['confirmed']).includes(mode))
  check((studio?[15,30,45,60,90,120,180,240]:[...new Set([60,120,...FREE.oneOnOne])]).includes(duration))
  if(mode==='open')check(duration===60&&start>now+30*minute,'Public times must be at least 30 minutes away.')
  const capacity=mode==='confirmed'?Number(b.capacity||2):2
  const free=!studio&&b.plan==='free'
  if(free){
   check(capacity===2?FREE.oneOnOne.includes(duration):capacity===FREE.groupPeople&&duration===FREE.groupMinutes,'Choose a free meeting length.')
   if(capacity>2){
    check(await usedMb(env,now)<FREE.pauseNewGroupsMb,'Free group rooms are paused for the rest of this month. One-on-one calls and paid rooms still work.',409)
    const used=await get(env,"SELECT COALESCE(SUM((end-start)/60000),0) AS n FROM calls WHERE owner=? AND free=1 AND capacity>2 AND status IN ('confirmed','complete') AND created>=?",owner,monthStart(now))
    check(used.n+duration<=FREE.groupMonthly,'You have used this month’s 10 free group hours. One-on-one calls stay free.',409)
   }
  }else{
   check(studio?[2,100,200,300,400,500].includes(capacity):[100,200,300,400,500].includes(capacity)||capacity===2&&[60,120].includes(duration))
   if(!studio)check([60,120].includes(duration))
  }
  const price=studio?(mode==='open'?20000:0):free?0:(500+Math.max(100,capacity)*5)*(duration/60)
  if(!studio&&!free)check(env.HOST_LINKS[price],'Choose a different session length or capacity.')
  const title=clean(b.title,80),hostName=studio?'Titus Paine':clean(b.hostName,60)
  check(!/[\r\n]/.test(title+hostName))
  const end=start+minute*duration,id=crypto.randomUUID(),ref=token()
  if(b.email)check(validEmail(b.email),'Check the email address.')
  const row=await get(env,`INSERT INTO calls(id,owner,hostName,title,start,end,status,price,name,email,topic,ref,expires,guest,host,created,updated,capacity,free)
    SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,? WHERE NOT EXISTS (SELECT 1 FROM calls WHERE owner=? AND start<? AND end>? AND ${active}) RETURNING id`,
    id,owner,hostName,title,start,end,studio?mode:free?'confirmed':'hold',price,clean(b.name||'',80,false),b.email||'',clean(b.topic||'',800,false),ref,studio||free?null:now+20*minute,token(),token(),now,now,capacity,free?1:0,owner,end,start)
  check(row,'There is already a session or hold at this time.',409)
  return studio||free?reply({id}):checkout(env.HOST_LINKS[price].url,ref,owner)
 }
 check(path==='update','Unknown action.',404)
 const id=clean(b.id,80),c=await get(env,'SELECT * FROM calls WHERE owner=? AND id=?',owner,id)
 check(c,'No matching session.',404)
 if(b.action==='transcript'){
  return reply({title:c.title,start:c.start,lines:await list(env,'SELECT name,text,created FROM captions WHERE room=? ORDER BY id',id)})
 }
 if(b.action==='assistant'){
  const address=String(b.email||'').trim().toLowerCase()
  check(!address||validEmail(address),'Enter a valid assistant address.')
  await query(env,'UPDATE calls SET assistant=?,updated=? WHERE id=?',address||null,now,id).run()
  return reply({ok:true})
 }
 if(b.action==='notes'){
  await query(env,'UPDATE calls SET notes=?,updated=? WHERE id=?',clean(b.notes||'',2000,false),now,id).run()
 }else if(b.action==='invite'){
  check(c.status==='confirmed'&&c.end>now,'Only active calls can send invitations.')
  const email=b.email||c.email
  check(validEmail(email),'Enter a valid invitation address.')
  check((await env.AUTH_LIMIT.limit({key:'invite:'+owner})).success,'Too many invitations. Retry shortly.',429)
  await invite(env,{...c,email})
  if(!c.email)await query(env,'UPDATE calls SET email=? WHERE id=?',email,id).run()
 }else if(b.action==='move'){
  const start=b.start,end=start+c.end-c.start
  check(validStart(start,now)&&c.end>now,'Choose a new time for an upcoming meeting.')
  const changed=await get(env,`UPDATE calls SET start=?,end=?,invited=NULL,reminded=NULL,updated=?,guest=?,host=? WHERE owner=? AND id=? AND status IN ('open','confirmed','block') AND NOT EXISTS (SELECT 1 FROM calls WHERE owner=? AND id<>? AND start<? AND end>? AND ${active}) RETURNING id`,start,end,now,token(),token(),owner,id,owner,id,end,start)
  check(changed,'Choose another time or refresh the calendar.',409)
 }else{
  check(['cancel','complete'].includes(b.action))
  const row=await get(env,"UPDATE calls SET status=?,updated=?,guest=NULL,host=NULL WHERE id=? AND owner=? AND status IN ('open','confirmed','block') RETURNING id",b.action==='cancel'?'cancelled':'complete',now,id,owner)
  check(row,'Refresh the calendar before trying again.',409)
 }
 return reply({ok:true})
}
// One alert to the owner's devices about an hour before each confirmed private session. Runs every ten minutes.
export async function remind(env,now=Date.now()){
 if(!env.OWNER)return 0
 const due=await list(env,"UPDATE calls SET reminded=? WHERE owner=? AND status='confirmed' AND reminded IS NULL AND start>? AND start<=? RETURNING name,email,title,start",now,env.OWNER,now,now+65*minute)
 for(const c of due)await notifyOwner(env,'Session in '+Math.max(1,Math.round((c.start-now)/minute))+' minutes',(c.name||c.email||c.title)+' · '+when(c.start))
 return due.length
}
// After a call's room closes, its transcript goes by email to the host and to the assistant address the host chose.
export async function sendTranscripts(env,now=Date.now()){
 const due=await list(env,'SELECT * FROM calls WHERE mailed IS NULL AND end<? AND end>? AND EXISTS(SELECT 1 FROM captions WHERE room=calls.id) LIMIT 20',now-15*minute,now-3*day)
 let sent=0
 for(const c of due){
  const claimed=await get(env,'UPDATE calls SET mailed=? WHERE id=? AND mailed IS NULL RETURNING id',now,c.id)
  if(!claimed)continue
  const lines=await list(env,'SELECT name,text,created FROM captions WHERE room=? ORDER BY id',c.id)
  let text=transcriptText(c,lines)
  if(text.length>180000)text=text.slice(0,180000)+'\n\n[The transcript is longer than one email. Download the full transcript from the meeting page.]'
  const meet=c.owner!==env.OWNER
  const intro='Transcript of '+c.title+'. It was made from each speaker’s own microphone while transcription was on, so it may miss or mishear some words.\n\n'
  for(const to of [...new Set([c.owner,c.assistant,c.owner.startsWith('pay:')?c.email:''].filter(validEmail))]){
   await mail(env,to,'Transcript · '+c.title,intro+text,meet?'Meet4Biz':undefined).then(()=>sent++).catch(()=>{})
  }
 }
 return sent
}
async function sweep(env,now){
 await env.DB.batch([
  query(env,'DELETE FROM codes WHERE issued<?',now-10*minute),query(env,'DELETE FROM sessions WHERE expires<?',now),
  query(env,'DELETE FROM signals WHERE created<?',now-3*minute),query(env,'DELETE FROM peers WHERE seen<?',now-2*minute),
  query(env,'DELETE FROM audience WHERE seen<?',now-3*minute),query(env,'DELETE FROM rtc WHERE created<?',now-6*hour),
  query(env,'DELETE FROM messages WHERE room IN (SELECT id FROM calls WHERE end<? OR status<>?)',now,'confirmed'),
  query(env,'DELETE FROM captions WHERE created<?',now-30*day),
  query(env,"UPDATE calls SET status='expired',guest=NULL,host=NULL WHERE owner<>? AND status='hold' AND expires<?",env.OWNER,now),
  query(env,"UPDATE calls SET status='open',name='',email='',topic='',ref=NULL,expires=NULL WHERE owner=? AND status='hold' AND expires<?",env.OWNER,now)
 ])
}
export default {
 async fetch(req,env){
  try{return await handle(req,env)}
  catch(e){return reply({error:e.status?e.message:'Could not complete this request. Please retry.'},e.status||500)}
 },
 async scheduled(event,env){const now=Date.now();await sweep(env,now);await keepWeekly(env,now,token).catch(()=>{});await remind(env,now).catch(()=>{});await sendTranscripts(env,now).catch(()=>{})}
}

async function page(u,env,req){
 if(!['GET','HEAD'].includes(req.method))return reply({error:'Method not supported.'},405)
 const p=u.pathname
 if(u.origin===origin&&p.startsWith('/host'))return Response.redirect(home+'/host/'+u.search,302)
 if(u.origin===live&&p==='/')return Response.redirect(home+'/',302)
 const assets=['/coaching/text.woff2','/coaching/display.woff2','/coaching/italic.woff2','/coaching/studio.js','/coaching/studio.css','/coaching/welcome.js','/coaching/group.js','/coaching/room.js','/coaching/transcript.js','/coaching/pq.js','/coaching/e2ee.js','/coaching/e2ee-worker.js','/coaching/check.js','/coaching/mark.svg','/coaching/m4b.svg']
 const room=u.origin===live&&['/live/','/meet/'].includes(p)
 const target=assets.includes(p)||room?p:p==='/check/'?'/check/':u.origin===home&&['/privacy/','/privacy'].includes(p)?'/meet4biz-privacy/':u.origin===home&&['/terms/','/terms'].includes(p)?'/meet4biz-terms/':u.origin===home&&p==='/'?'/welcome/':u.origin===home&&['/host/','/host','/signin','/signup'].includes(p)?'/host/':null
 if(!target)return Response.redirect(home+'/',302)
 const source=await env.WEB.fetch(new Request(origin+target,{method:req.method}))
 const headers=new Headers(source.headers)
 headers.set('Permissions-Policy',room?'camera=(self), microphone=(self), display-capture=(self), geolocation=()':'camera=(), microphone=(), geolocation=()')
 headers.set('Content-Security-Policy',"default-src 'self'; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
 headers.set('Referrer-Policy','no-referrer')
 if(!assets.includes(p))headers.set('Cache-Control','private,no-store')
 return new Response(source.body,{status:source.status,headers})
}

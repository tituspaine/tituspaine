// Run with Node 24. All state stays in memory. No external requests, mail or payments.
import api from '../server/studio.mjs'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {createHmac} from 'node:crypto'
import assert from 'node:assert/strict'
const db=new DatabaseSync(':memory:')
db.exec(readFileSync(new URL('../server/studio.sql',import.meta.url),'utf8'))
class Statement{
 constructor(sql,args=[]){this.sql=sql;this.args=args}
 bind(...args){return new Statement(this.sql,args)}
 first(){return db.prepare(this.sql).get(...this.args)||null}
 all(){return {results:db.prepare(this.sql).all(...this.args)}}
 run(){
   try {
    const obj=db.prepare(this.sql);
    if(obj.columns().length)return {results:obj.all(...this.args),meta:{changes:db.prepare('select changes() as c').get().c}}
    const r=obj.run(...this.args);return {success:true,results:[],meta:{changes:r.changes,last_row_id:r.lastInsertRowid}}
   }catch(e){console.error('Local SQL failure',this.sql,e.message);throw e}
 }
}
const DB={prepare:sql=>new Statement(sql),async batch(ops){db.exec("BEGIN");try{const r=ops.map(x=>x.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}}
const sent=[]
const owner='owner@example.org',email='guest@example.org',base='https://tituspaine.com',hour=3600000
const limiter={limit:async()=>({success:true})}
const env={DB,WEEKLY:'off',OWNER:owner,EMAIL:{send:async m=>{sent.push(m);return {messageId:'mock'}}},LIMIT:limiter,ROOM_LIMIT:limiter,AUTH_LIMIT:limiter,API_LIMIT:limiter,STRIPE_SIGNING:'local-test-only',COACH_LINK:'plink_private',COACH_URL:'https://buy.stripe.com/localonly',HOST_LINK:'plink_localhost',HOST_URL:'https://buy.stripe.com/localhostonly'}
globalThis.fetch=async (url)=>{throw Error('Unsupported external fetch in local mock')}
let currentCookie='',hostMode=false
const get=(sql,...args)=>db.prepare(sql).get(...args)
const row=(id)=>get('SELECT * FROM calls WHERE id=?',id)
const date=Math.ceil((Date.now()+day())/hour)*hour
function day(){return 24*hour}
async function request(path,body,cookie=currentCookie,header={}){
 const raw=body?JSON.stringify(body):undefined
 const src=path.startsWith('room/')||path.startsWith('group/')?'https://livecall.meet4biz.com':hostMode&&path!=='stripe'?'https://meet4biz.com':base; const req=new Request(src+'/api/coach/'+path,{method:body?'POST':'GET',headers:{cookie,origin:src,'content-type':'application/json','cf-connecting-ip':'198.51.100.48',...header},body:raw})
 const resp=await api.fetch(req,env)
 const out={status:resp.status,body:await resp.json(),cookie:(resp.headers.get('set-cookie')||'').split(';')[0]}
 return out
}
async function ok(...args){
 const r=await request(...args)
 assert.equal(r.status,200,args[0]+' '+JSON.stringify(r.body))
 return r.body
}
const stripe=(call,override={},opts={})=>{
 const event={type:'checkout.session.completed',livemode:true,data:{object:{id:'cs_test_local_123456',payment_intent:'pi_mock',payment_link:env.COACH_LINK,mode:'payment',payment_status:'paid',client_reference_id:call.ref,currency:'usd',amount_total:20000,amount_subtotal:20000,customer_details:{email},...override}},...opts}
 const t=Math.floor(Date.now()/1000)
 const sig=createHmac('sha256',env.STRIPE_SIGNING).update(t+'.'+JSON.stringify(event)).digest('hex')
 return ok('stripe',event,'',{'stripe-signature':'t='+t+',v1='+sig})
}
let id
{
 const unauth=await request('dashboard')
 assert.ok([401,403].includes(unauth.status)||!unauth.body.calls)
 const login=async email=>{
  await ok('code',{email},'')
  const code=sent.at(-1)?.text.match(/\b\d{6,10}\b/)?.[0]
  assert.ok(code,'one-time code in mock mailbox')
  const session=await request('verify',{email,code},'')
  assert.equal(session.status,200,JSON.stringify(session.body))
  assert.ok(session.cookie)
  return session.cookie
 }
 currentCookie=await login('')
 const details={title:'Sample private coaching',start:date,duration:60,mode:'open',name:'',email:'',topic:'',capacity:2}
 const view=await ok('dashboard')
 assert.equal(view.admin,true)
 const created=await ok('create',details)
 const entry=get('SELECT * FROM calls WHERE start=?',date)
 assert.ok(entry,'slot was added')
 id=entry.id
 const slotdata=await ok('slots',undefined,'')
 assert.equal(slotdata.slots.length,1)
 assert.ok(!slotdata.slots[0].email&&!slotdata.slots[0].owner)
 const booking={id,name:'Guest',email,topic:'AI coaching'}
 const paid=await ok('book',booking,'')
 assert.ok(paid.url,'checkout path enabled')
 assert.equal(row(id).status,'hold')
 assert.ok((await request('book',booking,'')).status>=400)
 const held=(await ok('slots',undefined,'')).slots
 assert.equal(held.length,1,'a time being paid for stays on the calendar')
 assert.equal(held[0].booked,true)
 assert.ok(!held[0].id&&!held[0].email&&!held[0].name&&!held[0].topic,'booked times reveal nothing about the buyer')
 const block={...details,mode:'block',duration:90,start:date+3*hour}
 await ok('create',block)
 const blockID=get('SELECT * FROM calls WHERE start=?',block.start).id
 await ok('update',{action:'move',id:blockID,start:block.start+hour})
 assert.equal(row(blockID).start,block.start+hour)
 await ok('update',{action:'notes',id:blockID,notes:'Notes for class'})
 assert.equal(row(blockID).notes,'Notes for class')
 await ok('update',{action:'cancel',id:blockID})
 assert.equal(row(blockID).status,'cancelled')
 const meeting={...details,start:date+7*hour,mode:'confirmed',name:'Sample Guest',email,topic:'Lesson'}
 await ok('create',meeting)
 const direct=get('SELECT * FROM calls WHERE start=?',meeting.start)
 await ok('update',{action:'invite',id:direct.id,email})
 assert.ok(row(direct.id).invited)
 await ok('update',{action:'complete',id:direct.id})
 assert.equal(row(direct.id).status,'complete')
 console.log('PASS block, reschedule, notes, cancellation, direct entry, manual invite and completion')
 console.log('PASS owner authentication, calendar, checkout, double-book guard')
}
let call=row(id)
await stripe(call,{amount_subtotal:18000,amount_total:18000,id:'cs_test_price',payment_intent:'pi_price'})
assert.equal(row(id).status,'hold')
assert.equal(get("select * from payments where id='cs_test_price'").state,'review')
await stripe(call)
call=row(id)
assert.equal(call.status,'confirmed')
assert.equal(call.paid,20000)
assert.ok(call.invited)
assert.equal(sent.filter(m=>m.to===email&&m.text.includes(call.guest)).length,1)
const before=sent.length
await stripe(call)
assert.equal(sent.length,before,'duplicate notifications suppressed')
assert.equal(row(id).guest,call.guest)
console.log('PASS payment, review, duplicate event, invite')
const h={token:call.host},g={token:call.guest}
assert.equal((await request('room/join',g,'')).status,403)
db.prepare('update calls set start=?,end=? where id=?').run(Date.now(),Date.now()+hour,id)
const host=await ok('room/join',h),guest=await ok('room/join',g,'')
assert.equal(host.role,'host');assert.equal(guest.role,'guest')
h.peerId=host.peerId;g.peerId=guest.peerId
const signal={type:'hello',from:h.peerId}
await ok('room/send',{...h,signal})
const poll=await ok('room/poll',{...g,after:0},'')
assert.ok(poll.online)
assert.deepEqual(poll.messages[0].signal,signal)
assert.equal((await ok('room/poll',{...h,after:0})).messages.length,0)
await ok('room/leave',g,'')
assert.ok(!(await ok('room/poll',{...h,after:0})).online)
await ok('room/leave',h)
assert.equal(get('select count(1) as n from signals').n,0)
console.log('PASS room timing, peer signaling, role separation, leave cleanup')
await stripe(call,{refunded:true},{type:'charge.refunded'})
assert.equal(row(id).status,'refunded')
assert.equal((await request('room/join',g,'')).status,403)
console.log('PASS refunded state, disabled room')
{
 const room='group', h={token:'a'.repeat(64),device:crypto.randomUUID(),name:'Sample Host'},g={token:'d'.repeat(64),device:crypto.randomUUID(),name:'Sample Guest'}
 db.prepare('INSERT INTO calls (id,owner,hostName,title,start,end,status,price,name,email,guest,host,created,updated,capacity) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(room,owner,'Titus Paine','Sample group',Date.now(),Date.now()+hour,'confirmed',1000,'Guest',email,g.token,h.token,Date.now(),Date.now(),100)
 const host=await ok('group/join',h),guest=await ok('group/join',g,'')
 assert.equal(host.role,'host');assert.equal(guest.role,'guest')
 h.id=host.id;g.id=guest.id
 await ok('group/hand',{...g,hand:true},'')
 const roster=await ok('group/state',h)
 assert.equal(roster.people.length,2)
 assert.ok(roster.people.find(p=>p.id===g.id).hand)
 await ok('group/speaker',{...h,speaker:g.id})
 await ok('group/chat',{...g,text:'Practice workshop'},'')
 let state=await ok('group/state',h)
 assert.equal(state.speaker,g.id)
 assert.equal(state.chat.at(-1).text,'Practice workshop')
 await ok('group/leave',g,'')
 assert.equal((await ok('group/state',h)).people.length,1)
 for(let i=1;i<100;i++)await ok('group/join',{name:'Member '+i,device:crypto.randomUUID(),token:g.token},'')
 assert.equal((await ok('group/state',h)).people.length,100)
 let fullRoom=await request('group/join',{name:'Late member',device:crypto.randomUUID(),token:g.token},'')
 assert.ok(fullRoom.status>=400)
 console.log('PASS mock group roster, hand, speaker, chat, leave, 100-member admission cap. No live transport.')
}

{
 const account='host@example.org'
 env.HOST_LINKS={}
 for(const amt of [1000,1500,2000,2500,3000,4000,4500,5000,6000])env.HOST_LINKS[amt]={id:'plink_'+amt,url:'https://buy.stripe.com/local'+amt}
 hostMode=true
 await ok('code',{email:account},'')
 const code=sent.at(-1).text.match(/\b\d{6,10}\b/)[0]
 const hostSession=await request('verify',{email:account,code},'')
 assert.equal(hostSession.status,200)
 currentCookie=hostSession.cookie
 let input={title:'Class',duration:60,mode:'confirmed',capacity:100,name:'',email:'',topic:'',hostName:'Instructor'}
 let count=0
 for(const duration of [60,120])for(const capacity of [100,200,300,400,500]){
  const start=date+3*hour*count++
  const booking=await ok('create',{...input,duration,capacity,start})
  const ref=new URL(booking.url).searchParams.get('client_reference_id')
  const item=get('select * from calls where ref=?',ref)
  const cents=(duration/60)*(500+capacity*5)
  assert.equal(item.price,cents)
  assert.equal(item.status,'hold')
  await stripe(item,{id:'cs_host_'+count,payment_intent:'pi_host_'+count,payment_link:'plink_'+cents,amount_total:cents,amount_subtotal:cents,customer_details:{email:account}})
  const paid=row(item.id)
  assert.equal(paid.status,'confirmed')
  assert.equal(paid.paid,cents)
  assert.ok((await ok('receipt?id=cs_host_'+count)).confirmed)
  if(count===1){
   await ok('update',{action:'invite',id:item.id,email:'guest1@example.org'})
   assert.ok(sent.at(-1).text.includes('https://livecall.meet4biz.com/live/#'+paid.guest))
  }
 }
 console.log('PASS paid host 10 tiers, customer booking references, webhook, tax-inclusive amounts, guest links, receipts')
 const dash=await ok('dashboard')
 assert.equal(dash.calls.length,10);assert.equal(dash.payments.length,10)
 assert.ok(sent.at(-1).text.includes('https://meet4biz.com/host/'))
 const reminder=sent.at(-1)
 assert.equal(reminder.to,account)
 await ok('logout',{})
 assert.equal((await request('dashboard')).status,401)
}
{
 hostMode=false
 const t=Date.now()
 for(const type of ['pre-refund','expired','mismatch']){
  const item='session_'+type,pi='pi_'+type,cs='cs_'+type
  db.prepare('INSERT INTO calls (id,owner,hostName,title,start,end,status,price,name,email,ref,expires,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(item,owner,'Titus','Private session',date+100*hour,date+101*hour,'hold',20000,'Guest',email,item,t+(type==='expired'?-hour:hour),t,t)
  if(type==='pre-refund')await stripe(row(item),{id:'ch_pre',refunded:true,payment_intent:pi},{type:'charge.refunded'})
  await stripe(row(item),{id:cs,payment_intent:pi,customer_details:{email:type==='mismatch'?'other@example.org':email}})
  assert.equal((await ok('receipt?id='+cs)).review,true)
  assert.notEqual(row(item).status,'confirmed')
 }
 await api.scheduled({},env)
 assert.equal(row('session_expired').status,'open')
 assert.equal(row('session_expired').email,'')
 console.log('PASS late payment, refund before checkout, mismatched booking email, expired hold release')
}

{
 // A bought time shows as booked to everyone and can't be bought again.
 const t=Date.now(),start=date+200*hour
 db.prepare("INSERT INTO calls (id,owner,hostName,title,start,end,status,price,name,email,ref,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)").run('open_a',owner,'Titus Paine','Private AI coaching',start,start+hour,'open',20000,'','','ref_open_a',t,t)
 const first=await ok('book',{id:'open_a',name:'First',email:'first@example.org',topic:'Agents'},'')
 assert.ok(first.url)
 const second=await request('book',{id:'open_a',name:'Second',email:'second@example.org',topic:'Agents'},'')
 assert.equal(second.status,409,'second buyer is turned away while the first pays')
 await stripe(row('open_a'),{id:'cs_open_a',payment_intent:'pi_open_a',customer_details:{email:'first@example.org'}})
 assert.equal(row('open_a').status,'confirmed')
 const shown=(await ok('slots',undefined,'')).slots.find(s=>s.start===start)
 assert.equal(shown.booked,true)
 assert.ok(!shown.id)
 assert.equal((await request('book',{id:'open_a',name:'Third',email:'third@example.org',topic:'Agents'},'')).status,409)
 // Private studio meetings (no price) never appear on the public calendar.
 db.prepare("INSERT INTO calls (id,owner,hostName,title,start,end,status,price,name,email,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run('private_m',owner,'Titus Paine','Private board call',start+5*hour,start+6*hour,'confirmed',0,'Board','b@example.org',t,t)
 assert.ok(!(await ok('slots',undefined,'')).slots.some(s=>s.title==='Private board call'))
 console.log('PASS booked times shown, no overbooking, private meetings hidden')
}
{
 // Invoices from the Orendrix invoices page: payment recorded once, other invoices ignored.
 const invoice={object:'invoice',id:'in_TESTpaid1',metadata:{source:'orendrix_education_crm'},currency:'usd',amount_paid:35000,customer_email:'Buyer@Example.org',customer_name:'Buyer',number:'ORX-0001',payment_intent:'pi_invoice1'}
 await stripe({},invoice,{type:'invoice.paid'})
 await stripe({},invoice,{type:'invoice.paid'})
 const rec=get("select * from payments where id='in_TESTpaid1'")
 assert.equal(rec.state,'paid');assert.equal(rec.amount,35000);assert.equal(rec.ref,'invoice');assert.equal(rec.email,'buyer@example.org')
 assert.equal(get("select count(1) n from payments where id='in_TESTpaid1'").n,1)
 await stripe({},{...invoice,id:'in_TESTsubscription',metadata:{}},{type:'invoice.paid'})
 assert.equal(get("select count(1) n from payments where id='in_TESTsubscription'").n,0,'Business plan invoices are not coaching payments')
 await stripe({},{...invoice,id:'in_TESTfail'},{type:'invoice.payment_failed'})
 assert.equal(get("select count(1) n from payments where id='in_TESTfail'").n,0)
 console.log('PASS invoice paid recorded once, unrelated invoices ignored')
}
{
 // One reminder per confirmed session, about an hour ahead; moving the session re-arms it.
 const t=Date.now(),soon=t+50*60000
 db.prepare("INSERT INTO calls (id,owner,hostName,title,start,end,status,price,name,email,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run('soon_1',owner,'Titus Paine','Private AI coaching',soon,soon+hour,'confirmed',20000,'Soon','soon@example.org',t,t)
 db.prepare("INSERT INTO calls (id,owner,hostName,title,start,end,status,price,name,email,created,updated) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").run('later_1',owner,'Titus Paine','Private AI coaching',t+5*hour,t+6*hour,'confirmed',20000,'Later','later@example.org',t,t)
 const {remind}=await import('../server/studio.mjs')
 assert.ok(await remind(env,t)>=1)
 assert.ok(row('soon_1').reminded)
 assert.equal(row('later_1').reminded,null)
 assert.equal(await remind(env,t),0,'no second reminder')
 console.log('PASS session reminders')
}
{
 // Meet4Biz pages on its own domains: home, host sign-in and call rooms come from the site; www and unknown paths go to meet4biz.com.
 const asked=[]
 env.WEB={fetch:async r=>{asked.push(new URL(r.url).pathname);return new Response('page',{status:200,headers:{'content-type':'text/html'}})}}
 const page=async url=>api.fetch(new Request(url),env)
 let r=await page('https://meet4biz.com/');assert.equal(r.status,200);assert.equal(asked.at(-1),'/welcome/')
 r=await page('https://meet4biz.com/host/');assert.equal(r.status,200);assert.equal(asked.at(-1),'/host/')
 r=await page('https://livecall.meet4biz.com/meet/');assert.equal(r.status,200);assert.equal(asked.at(-1),'/meet/')
 assert.match(r.headers.get('permissions-policy'),/camera=\(self\)/)
 r=await page('https://livecall.meet4biz.com/live/');assert.equal(r.status,200);assert.equal(asked.at(-1),'/live/')
 r=await page('https://www.meet4biz.com/host/?x=1');assert.equal(r.status,301);assert.equal(r.headers.get('location'),'https://meet4biz.com/host/?x=1')
 r=await page('https://livecall.meet4biz.com/');assert.equal(r.status,302);assert.equal(r.headers.get('location'),'https://meet4biz.com/')
 r=await page('https://meet4biz.com/nothing-here');assert.equal(r.status,302);assert.equal(r.headers.get('location'),'https://meet4biz.com/')
 assert.ok(!(r.headers.get('location')||'').includes('tituspaine.com'))
 r=await page('https://meet4biz.com/privacy/');assert.equal(r.status,200);assert.equal(asked.at(-1),'/meet4biz-privacy/')
 r=await page('https://meet4biz.com/coaching/m4b.svg');assert.equal(r.status,200)
 for(const f of ['welcome','meet','live','check','host','meet4biz-privacy'])assert.ok(readFileSync(new URL('../'+f+'/index.html',import.meta.url),'utf8').includes('/coaching/m4b.svg'),f+' uses the Meet4Biz icon')
 assert.ok(readFileSync(new URL('../welcome/index.html',import.meta.url),'utf8').includes('href="/privacy/"'),'home links to privacy')
 console.log('PASS Meet4Biz pages on meet4biz.com')
}
{
 // Meet4Biz free plan: free one-on-one and group rooms, monthly limits, the free video meter and its hard stops.
 const {FREE}=await import('../server/free.mjs')
 const {sendTranscripts}=await import('../server/studio.mjs')
 hostMode=true
 const signIn=async account=>{
  await ok('code',{email:account},'')
  const code=sent.at(-1).text.match(/\b\d{6,10}\b/)[0]
  const s=await request('verify',{email:account,code},'')
  assert.equal(s.status,200);currentCookie=s.cookie
 }
 db.exec('DELETE FROM usage')
 await signIn('free@example.org')
 const soon=Date.now()+60000,base={title:'Free chat',mode:'confirmed',name:'',email:'',topic:'',hostName:'Free Host',plan:'free'}
 const one=await ok('create',{...base,capacity:2,duration:1440,start:soon})
 let c=row(one.id)
 assert.equal(c.status,'confirmed');assert.equal(c.price,0);assert.equal(c.free,1);assert.equal(c.end-c.start,1440*60000)
 assert.equal((await request('create',{...base,capacity:2,duration:45,start:soon+2*day()})).status,400)
 assert.equal((await request('create',{...base,capacity:25,duration:120,start:soon+2*day()})).status,400)
 assert.equal((await request('create',{...base,capacity:100,duration:60,start:soon+2*day()})).status,400)
 const groups=[]
 for(let i=0;i<10;i++)groups.push((await ok('create',{...base,title:'Free group '+i,capacity:25,duration:60,start:soon+2*day()+i*2*hour})).id)
 const over=await request('create',{...base,capacity:25,duration:60,start:soon+5*day()})
 assert.equal(over.status,409);assert.match(over.body.error,/10 free group hours/)
 const dash=await ok('dashboard')
 assert.equal(dash.free.groupMinutesUsed,600);assert.equal(dash.free.groupPaused,false)
 // Paid hosting is unchanged.
 assert.ok((await ok('create',{...base,plan:'',capacity:100,duration:60,start:soon+7*day()})).url)
 // Group room starting now, for the meter and transcript checks.
 db.prepare("UPDATE calls SET start=?,end=? WHERE id=?").run(Date.now()-60000,Date.now()+hour,groups[0])
 console.log('PASS free one-on-one with no time limit, free group rooms of 25 for 60 minutes, 10 free group hours a month')

 // Monthly pause on new free group rooms, then the hard stop.
 db.prepare('INSERT INTO usage(month,mb) VALUES(?,?)').run(new Date().toISOString().slice(0,7),FREE.pauseNewGroupsMb)
 await signIn('second@example.org')
 const paused=await request('create',{...base,capacity:25,duration:60,start:soon+day()})
 assert.equal(paused.status,409);assert.match(paused.body.error,/paused/)
 assert.ok((await ok('create',{...base,capacity:2,duration:60,start:soon+day()})).id,'free one-on-one still works')
 assert.equal((await ok('dashboard')).free.groupPaused,true)
 hostMode=false
 const g=row(groups[0])
 assert.ok((await ok('group/join',{token:g.host,device:crypto.randomUUID(),name:'Host'})).id,'free room opens below the hard stop')
 db.exec('UPDATE usage SET mb='+FREE.hardStopMb)
 const stopped=await request('group/join',{token:g.guest,device:crypto.randomUUID(),name:'Late guest'})
 assert.equal(stopped.status,403);assert.match(stopped.body.error,/paused/)
 let relays=0
 env.TURN_ID='turn-local';env.TURN_SECRET='x'
 const realFetch=globalThis.fetch
 globalThis.fetch=async()=>{relays++;throw Error('no network in tests')}
 const f=row(one.id)
 db.prepare('UPDATE calls SET start=? WHERE id=?').run(Date.now()-60000,one.id)
 const fh=await ok('room/join',{token:f.host})
 assert.equal(relays,0,'no relay for free calls past the hard stop')
 assert.ok(fh.iceServers.every(s=>String(s.urls).startsWith('stun:')))
 db.exec('DELETE FROM usage')
 await ok('room/join',{token:f.guest})
 assert.equal(relays,1,'relay offered again under the limit')
 globalThis.fetch=realFetch;delete env.TURN_ID;delete env.TURN_SECRET
 console.log('PASS free group rooms pause at 600 GB, hard stop at 700 GB, one-on-one keeps working without the relay')

 // Meter: free calls add estimated video use; paid calls do not.
 db.exec('DELETE FROM usage')
 const fg=await ok('room/join',{token:f.guest})
 db.prepare("UPDATE peers SET seen=? WHERE room=? AND role='guest'").run(Date.now()-10000,one.id)
 const p1=await ok('room/poll',{token:f.guest,peerId:fg.peerId,after:0})
 const mb=get('SELECT mb FROM usage').mb
 assert.ok(mb>9*FREE.directMbPerSecond&&mb<=20*FREE.directMbPerSecond,'one-on-one meter '+mb)
 assert.equal(p1.transcribing,false)
 console.log('PASS free video meter')

 // One-on-one transcript: host turns it on, each side adds its own words, only the host downloads.
 const fh2=await ok('room/join',{token:f.host})
 assert.equal((await request('room/caption',{token:f.guest,peerId:fg.peerId,text:'too early'})).status,409)
 assert.equal((await request('room/transcribe',{token:f.guest,peerId:fg.peerId,on:true})).status,403)
 assert.equal((await ok('room/transcribe',{token:f.host,peerId:fh2.peerId,on:true})).transcribing,true)
 assert.equal((await ok('room/poll',{token:f.guest,peerId:fg.peerId,after:0})).transcribing,true)
 await ok('room/caption',{token:f.host,peerId:fh2.peerId,text:'Welcome to the call.'})
 await ok('room/caption',{token:f.guest,peerId:fg.peerId,text:'Thanks,\u0000 glad to be here.'})
 assert.equal((await request('room/transcript',{token:f.guest,peerId:fg.peerId})).status,403)
 const tr=await ok('room/transcript',{token:f.host,peerId:fh2.peerId})
 assert.deepEqual(tr.lines.map(l=>l.name+': '+l.text),['Free Host: Welcome to the call.','Guest: Thanks, glad to be here.'])
 console.log('PASS one-on-one transcript')

 // Group transcript: only the host or the invited speaker is transcribed.
 db.exec('DELETE FROM usage')
 const gh=await ok('group/join',{token:g.host,device:crypto.randomUUID(),name:'Group Host'})
 const gdev=crypto.randomUUID(),gg=await ok('group/join',{token:g.guest,device:gdev,name:'Listener'})
 const hostDevice=get("SELECT device FROM audience WHERE id=?",gh.id).device.slice(5)
 await ok('group/transcribe',{token:g.host,device:hostDevice,id:gh.id,on:true})
 await ok('group/caption',{token:g.host,device:hostDevice,id:gh.id,text:'Agenda first.'})
 assert.equal((await request('group/caption',{token:g.guest,device:gdev,id:gg.id,text:'side talk'})).status,403)
 assert.equal((await request('group/transcript',{token:g.guest,device:gdev,id:gg.id})).status,403)
 const st=await ok('group/state',{token:g.guest,device:gdev,id:gg.id})
 assert.equal(st.transcribing,true)
 assert.deepEqual((await ok('group/transcript',{token:g.host,device:hostDevice,id:gh.id})).lines.map(l=>l.text),['Agenda first.'])
 db.prepare('UPDATE audience SET seen=? WHERE id=?').run(Date.now()-12000,gg.id)
 await ok('group/state',{token:g.guest,device:gdev,id:gg.id})
 assert.ok(get('SELECT mb FROM usage').mb>=11*FREE.groupMbPerSecond,'group meter')
 console.log('PASS group transcript and meter')

 // Host page: download, assistant address, and the transcript email after the call.
 hostMode=true
 await signIn('free@example.org')
 assert.equal((await ok('update',{action:'transcript',id:one.id})).lines.length,2)
 assert.equal((await request('update',{action:'assistant',id:one.id,email:'not an address'})).status,400)
 await ok('update',{action:'assistant',id:one.id,email:'Notes@Example.org'})
 db.prepare('UPDATE calls SET end=? WHERE id=?').run(Date.now()-20*60000,one.id)
 const before=sent.length
 assert.equal(await sendTranscripts(env),2)
 const mails=sent.slice(before)
 assert.deepEqual(mails.map(m=>m.to).sort(),['free@example.org','notes@example.org'])
 assert.ok(mails.every(m=>m.text.includes('Free Host: Welcome to the call.')&&m.from.name==='Meet4Biz'))
 assert.equal(await sendTranscripts(env),0,'sent once')
 hostMode=false
 console.log('PASS transcript download, assistant address and email after the call')
}
{
 // The in-call transcript script must load on its own and expose its hooks (a missing semicolon once broke it).
 const vm=await import('node:vm')
 const sandbox={window:{},document:{},setInterval:()=>0}
 vm.runInNewContext(readFileSync(new URL('../coaching/transcript.js',import.meta.url),'utf8'),sandbox)
 for(const k of ['attach','state','detach'])assert.equal(typeof sandbox.window.M4BTranscript[k],'function')
 for(const page of ['meet','live'])assert.match(readFileSync(new URL('../'+page+'/index.html',import.meta.url),'utf8'),/<script src="\/coaching\/transcript\.js" defer><\/script><script src="\/coaching\/(room|group)\.js" defer>/)
 console.log('PASS transcript script loads on call pages')
}
{
 // Start a meeting with no account: the host gives only a display name; guests pick a nickname.
 const {FREE}=await import('../server/free.mjs')
 hostMode=true;db.exec('DELETE FROM usage')
 const start=body=>request('start',body,'')
 assert.equal((await start({hostName:'',kind:'one'})).status,400)
 const one=(await start({hostName:'Titus',kind:'one'})).body
 assert.match(one.host,/^https:\/\/livecall\.meet4biz\.com\/meet\/#[a-f0-9]{64}$/)
 assert.match(one.guest,/^https:\/\/livecall\.meet4biz\.com\/meet\/\?open#[a-f0-9]{64}$/)
 const c=get('SELECT * FROM calls WHERE host=?',one.host.split('#')[1])
 assert.equal(c.status,'confirmed');assert.equal(c.free,1);assert.equal(c.price,0);assert.equal(c.capacity,2);assert.ok(c.owner.startsWith('open:'))
 assert.ok(!c.owner.includes('198.51.100.48'),'network address is not stored')
 hostMode=false
 const h=await ok('room/join',{token:c.host}),g=await ok('room/join',{token:c.guest,name:'Sam\u0007'})
 assert.equal(g.hostName,'Titus');assert.equal(h.open,true)
 assert.equal(row(c.id).name,'Sam')
 assert.equal((await ok('room/poll',{token:c.host,peerId:h.peerId,after:0})).partner,'Sam')
 assert.equal((await ok('room/poll',{token:c.guest,peerId:g.peerId,after:0})).partner,'Titus')
 await ok('room/transcribe',{token:c.host,peerId:h.peerId,on:true})
 await ok('room/caption',{token:c.guest,peerId:g.peerId,text:'Hello'})
 assert.equal((await ok('room/transcript',{token:c.host,peerId:h.peerId})).lines[0].name,'Sam','host controls work without an account')
 hostMode=true
 const grp=(await start({hostName:'Titus',kind:'group'})).body
 assert.equal(grp.group,true);assert.match(grp.guest,/\/live\/\?open#/)
 const gc=get('SELECT * FROM calls WHERE host=?',grp.host.split('#')[1])
 assert.equal(gc.capacity,FREE.groupPeople);assert.equal(gc.end-gc.start,FREE.groupMinutes*60000)
 for(let i=0;i<9;i++)assert.equal((await start({hostName:'Titus',kind:'group'})).status,200)
 const capped=await start({hostName:'Titus',kind:'group'})
 assert.equal(capped.status,409);assert.match(capped.body.error,/10 free group hours/)
 db.prepare('INSERT INTO usage(month,mb) VALUES(?,?)').run(new Date().toISOString().slice(0,7),FREE.pauseNewGroupsMb)
 const paused=await request('start',{hostName:'Other',kind:'group'},'',{'cf-connecting-ip':'203.0.113.9'})
 assert.equal(paused.status,409);assert.match(paused.body.error,/paused/)
 db.exec('DELETE FROM usage')
 let n=get("SELECT count(*) n FROM calls WHERE owner=?",c.owner).n
 while(n++<FREE.openPerDay)assert.equal((await start({hostName:'Titus',kind:'one'})).status,200)
 const daily=await start({hostName:'Titus',kind:'one'})
 assert.equal(daily.status,429)
 assert.equal((await request('start',{hostName:'Titus',kind:'one'},'',{origin:'https://tituspaine.com'})).status,403)
 hostMode=false
 const home=readFileSync(new URL('../welcome/index.html',import.meta.url),'utf8')
 assert.ok(!home.includes('/host/'),'home page has no sign-in link')
 console.log('PASS meetings without an account: host name only, guest nickname, per-network limits, host controls')
}
{
 // Pay as you go: a large room bought with no account. Stripe's confirmation opens it; the checkout ID returns the links.
 hostMode=true
 const ip={'cf-connecting-ip':'192.0.2.150'}
 assert.equal((await request('start',{hostName:'Big Host',kind:'paid',capacity:150,duration:60},'',ip)).status,400)
 const go=(await request('start',{hostName:'Big Host',kind:'paid',capacity:200,duration:120},'',ip)).body
 const u=new URL(go.url),ref=u.searchParams.get('client_reference_id')
 assert.equal(u.origin+u.pathname,'https://buy.stripe.com/local3000');assert.ok(!u.searchParams.has('prefilled_email'))
 let c=get('SELECT * FROM calls WHERE ref=?',ref)
 assert.equal(c.status,'hold');assert.equal(c.price,3000);assert.equal(c.capacity,200);assert.ok(c.owner.startsWith('pay:'))
 hostMode=false
 assert.equal((await request('group/join',{token:c.host,device:crypto.randomUUID(),name:'Early'})).status,403,'unpaid room stays closed')
 hostMode=true
 assert.equal((await ok('claim?id=cs_test_paygo_123456')).state,'waiting')
 hostMode=false
 await stripe(c,{id:'cs_test_paygo_123456',payment_intent:'pi_paygo',payment_link:'plink_3000',amount_total:3000,amount_subtotal:3000,customer_details:{email:'buyer@example.org'}})
 c=row(c.id)
 assert.equal(c.status,'confirmed');assert.equal(c.email,'buyer@example.org');assert.equal(c.end-c.start,120*60000)
 const mailOut=sent.at(-1);assert.equal(mailOut.to,'buyer@example.org');assert.ok(mailOut.text.includes('/live/#'+c.host)&&mailOut.text.includes('/live/?open#'+c.guest))
 hostMode=true
 const claimed=await ok('claim?id=cs_test_paygo_123456')
 assert.equal(claimed.state,'paid');assert.equal(claimed.host,'https://livecall.meet4biz.com/live/#'+c.host);assert.equal(claimed.guest,'https://livecall.meet4biz.com/live/?open#'+c.guest)
 assert.equal((await request('claim?id=nope')).status,400)
 hostMode=false
 assert.equal((await request('claim?id=cs_test_paygo_123456')).status,404,'claim only on meet4biz.com')
 const h=await ok('group/join',{token:c.host,device:crypto.randomUUID(),name:'Big Host'})
 assert.equal(h.capacity,200)
 // A wrong amount never opens a room.
 hostMode=true
 const bad=new URL((await request('start',{hostName:'Big Host',kind:'paid',capacity:100,duration:60},'',ip)).body.url).searchParams.get('client_reference_id')
 hostMode=false
 const b=get('SELECT * FROM calls WHERE ref=?',bad)
 await stripe(b,{id:'cs_test_paygo_bad123',payment_intent:'pi_paygo_bad',payment_link:'plink_1000',amount_total:500,amount_subtotal:500,customer_details:{email:'buyer@example.org'}})
 assert.equal(row(b.id).status,'hold')
 hostMode=true;assert.equal((await ok('claim?id=cs_test_paygo_bad123')).state,'review');hostMode=false
 console.log('PASS pay as you go rooms without an account: Stripe confirms, links by checkout ID and email, wrong amounts held')
}
{
 // Group room keys: guests share a post-quantum public key; the host seals the room key to each; the server only relays sealed copies.
 hostMode=true
 const grp=(await request('start',{hostName:'Key Host',kind:'group'},'',{'cf-connecting-ip':'192.0.2.77'})).body
 hostMode=false
 const ht=grp.host.split('#')[1],gt=grp.guest.split('#')[1],hd=crypto.randomUUID(),gd=crypto.randomUUID()
 const pq='A'.repeat(1622)+'=='
 const h=await ok('group/join',{token:ht,device:hd,name:'Key Host',pq})
 const g=await ok('group/join',{token:gt,device:gd,name:'Guest',pq})
 assert.ok(!(await ok('group/join',{token:gt,device:crypto.randomUUID(),name:'Bad key',pq:'not a key'})).pq)
 let hs=await ok('group/state',{token:ht,device:hd,id:h.id,keyId:9})
 assert.ok(hs.needKey.some(m=>m.id===g.id&&m.pq===pq))
 assert.equal((await request('group/envelope',{token:gt,device:gd,id:g.id,member:g.id,keyId:9,env:'x.y.z'})).status,403,'only the host seals keys')
 await ok('group/envelope',{token:ht,device:hd,id:h.id,member:g.id,keyId:9,env:'c2VhbGVk.aXY=.Y3Q='})
 hs=await ok('group/state',{token:ht,device:hd,id:h.id,keyId:9})
 assert.ok(!hs.needKey.some(m=>m.id===g.id))
 const gs=await ok('group/state',{token:gt,device:gd,id:g.id})
 assert.deepEqual(gs.envelope,{keyId:9,env:'c2VhbGVk.aXY=.Y3Q='})
 await ok('group/chat',{token:gt,device:gd,id:g.id,text:'e1:'+'Q'.repeat(700)})
 assert.equal((await request('group/chat',{token:gt,device:gd,id:g.id,text:'x'.repeat(500)})).status,400)
 console.log('PASS group room keys sealed per person, sealed chat')
}
{
 // Frame sealing in the media encryption worker: round trip, tampering, wrong key and unsealed frames.
 const vm=await import('node:vm')
 const make=()=>{const self={postMessage(){}};vm.runInNewContext(readFileSync(new URL('../coaching/e2ee-worker.js',import.meta.url),'utf8'),{self,crypto:globalThis.crypto,TransformStream,Uint8Array,Math});return self}
 const send=make(),recv=make(),other=make()
 const key=crypto.getRandomValues(new Uint8Array(32)),wrong=crypto.getRandomValues(new Uint8Array(32))
 for(const [w,k] of [[send,key],[recv,key],[other,wrong]]){await w.onmessage({data:{op:'key',id:9,raw:k.buffer}});await w.onmessage({data:{op:'send',id:9}});await w.onmessage({data:{op:'require',on:true}})}
 async function run(worker,side,kind,frames){
  const out=[]
  let resolve;const done=new Promise(r=>resolve=r)
  const readable=new ReadableStream({start(c){for(const f of frames)c.enqueue(f);c.close()}})
  const writable=new WritableStream({write(f){out.push(f)},close(){resolve()}})
  await worker.onmessage({data:{op:'stream',side,kind,readable,writable}})
  await done
  return out
 }
 const plain=[{type:'key',data:new Uint8Array(400).map((_,i)=>i%251).buffer},{type:'delta',data:new Uint8Array([1,2,3,4,5,6,7,8,9,10,11,12]).buffer}]
 const copy=fs=>fs.map(f=>({type:f.type,data:f.data.slice(0)}))
 const sealed=await run(send,'send','video',copy(plain))
 assert.equal(sealed.length,2)
 const s0=new Uint8Array(sealed[0].data)
 assert.deepEqual([...s0.subarray(0,10)],[...new Uint8Array(plain[0].data).subarray(0,10)],'codec header stays readable')
 assert.notDeepEqual([...s0.subarray(10,40)],[...new Uint8Array(plain[0].data).subarray(10,40)],'picture data is sealed')
 assert.equal(s0.at(-1),0x51);assert.equal(s0.at(-2),9)
 const opened=await run(recv,'recv','video',copy(sealed))
 assert.deepEqual(opened.map(f=>[...new Uint8Array(f.data)]),plain.map(f=>[...new Uint8Array(f.data)]))
 assert.equal((await run(other,'recv','video',copy(sealed))).length,0,'wrong key opens nothing')
 const tampered=copy(sealed);new Uint8Array(tampered[0].data)[20]^=1
 assert.equal((await run(recv,'recv','video',tampered)).length,1,'a changed frame is dropped')
 assert.equal((await run(recv,'recv','video',copy(plain))).length,0,'unsealed frames are refused once encryption is on')
 const audio=await run(send,'send','audio',[{data:new Uint8Array([7,1,2,3,4]).buffer}])
 assert.deepEqual([...new Uint8Array((await run(recv,'recv','audio',audio))[0].data)],[7,1,2,3,4])
 console.log('PASS media frame sealing: round trip, wrong key, tampering, unsealed frames, audio')
}

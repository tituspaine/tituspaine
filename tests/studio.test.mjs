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
 console.log('PASS Meet4Biz pages on meet4biz.com')
}

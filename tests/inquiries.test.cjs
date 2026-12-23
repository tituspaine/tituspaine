const test=require('node:test')
const assert=require('node:assert/strict')
const origin='https://tituspaine.com'
const example={format:'Private coaching',name:'Sample',email:'guest@example.org',topic:'Scheduling'}
async function post(input,env,source=origin){
 const worker=(await import('../server/inquiries.mjs')).default
 const headers={'Content-Type':'application/json'}
 if(source!==undefined)headers.Origin=source
 return worker.fetch(new Request(origin+'/api/coaching',{method:'POST',headers,body:JSON.stringify(input)}),{LIMIT:{limit:async()=>({success:true})},...env})
}
test('sessions route to the configured owner and preserve the reply address',async()=>{
 for(const format of ['Group training','Private coaching','Other']){
  const sent=[]
  const result=await post({...example,format},{INBOX:'owner@example.org',EMAIL:{send:async data=>sent.push(data)}})
  assert.equal(result.status,200)
  assert.equal(sent.length,1)
  assert.equal(sent[0].to,'owner@example.org')
  assert.equal(sent[0].replyTo,example.email)
  assert.ok(sent[0].subject.includes({'Private coaching':'One-on-one hour','Group training':'Group consultation','Other':'Other'}[format]))
  assert.ok(sent[0].text.includes(example.topic))
 }
})
test('invalid requests, limits and delivery errors do not return success',async()=>{
 for(const override of [{name:''},{email:'test'},{topic:'  '},{company_url:'hidden'},{format:'unexpected'}])
  assert.equal((await post({...example,...override})).status,400)
 assert.equal((await post(example,{},'https://example.org')).status,403)
 assert.equal((await post(example,{LIMIT:{limit:async()=>({success:false})}})).status,429)
 assert.equal((await post(example,{EMAIL:{send:async()=>{throw Error()}}})).status,503)
})
test('in-app browsers that leave out the Origin header can still send a note',async()=>{
 for(const source of [undefined,'null']){
  const sent=[]
  const result=await post(example,{INBOX:'owner@example.org',EMAIL:{send:async data=>sent.push(data)}},source)
  assert.equal(result.status,200)
  assert.equal(sent.length,1)
 }
})
test('each note is saved for the dashboard with its interest',async()=>{
 const rows=[]
 const DB={prepare:sql=>({bind:(...v)=>({run:async()=>{rows.push({sql,v})}})})}
 const result=await post({...example,format:'Other'},{DB,EMAIL:{send:async()=>{throw Error()}}})
 assert.equal(result.status,200)
 assert.equal(rows.length,1)
 assert.match(rows[0].sql,/INSERT INTO leads/)
 assert.deepEqual(rows[0].v.slice(1,5),[example.name,example.email,example.topic,'Other'])
})

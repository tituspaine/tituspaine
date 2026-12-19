const test=require('node:test')
const assert=require('node:assert/strict')
const origin='https://tituspaine.com'
const example={format:'Private coaching',name:'Sample',email:'guest@example.org',topic:'Scheduling'}
async function post(input,env,source=origin){
 const worker=(await import('../server/inquiries.mjs')).default
 return worker.fetch(new Request(origin+'/api/coaching',{method:'POST',headers:{'Content-Type':'application/json',Origin:source},body:JSON.stringify(input)}),{LIMIT:{limit:async()=>({success:true})},...env})
}
test('sessions route to the configured owner and preserve the reply address',async()=>{
 for(const format of ['Group training','Private coaching']){
  const sent=[]
  const result=await post({...example,format},{INBOX:'owner@example.org',EMAIL:{send:async data=>sent.push(data)}})
  assert.equal(result.status,200)
  assert.equal(sent.length,1)
  assert.equal(sent[0].to,'owner@example.org')
  assert.equal(sent[0].replyTo,example.email)
  assert.ok(sent[0].subject.includes(format))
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

// Run with Node 24: node --test tests/weekly-push.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {zoned,weeklyStarts,keepWeekly,PRICE} from '../server/weekly.mjs'
import {encrypt,vapid,validSubscription,b64u,unb64u,notifyOwner} from '../server/push.mjs'
import api from '../server/studio.mjs'

const eastern=t=>new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'2-digit',hourCycle:'h23'}).format(t)
const token=()=>crypto.randomUUID().replaceAll('-','')

function database(){
 const db=new DatabaseSync(':memory:')
 db.exec(readFileSync(new URL('../server/studio.sql',import.meta.url),'utf8'))
 class S{constructor(sql,args=[]){this.sql=sql;this.args=args}
  bind(...a){return new S(this.sql,a)}
  first(){return db.prepare(this.sql).get(...this.args)||null}
  all(){return {results:db.prepare(this.sql).all(...this.args)}}
  run(){const st=db.prepare(this.sql);if(st.columns().length)return {results:st.all(...this.args),meta:{changes:0}};const r=st.run(...this.args);return {results:[],meta:{changes:r.changes}}}}
 return {db,DB:{prepare:sql=>new S(sql),async batch(ops){db.exec('BEGIN');try{const r=ops.map(o=>o.run());db.exec('COMMIT');return r}catch(e){db.exec('ROLLBACK');throw e}}}}
}

test('7 pm Eastern converts correctly in winter and summer',()=>{
 assert.equal(new Date(zoned(2026,12,18,19)).toISOString(),'2026-12-19T00:00:00.000Z')
 assert.equal(new Date(zoned(2027,7,2,19)).toISOString(),'2027-07-02T23:00:00.000Z')
 assert.equal(new Date(zoned(2027,3,13,19)).toISOString(),'2027-03-14T00:00:00.000Z')
 assert.equal(new Date(zoned(2027,3,19,19)).toISOString(),'2027-03-19T23:00:00.000Z')
})

test('weekly hours are only Friday and Saturday 7:00 pm Eastern, eight weeks ahead, never within 30 minutes',()=>{
 const wednesday=Date.parse('2026-12-16T15:00:00Z')
 const starts=weeklyStarts(wednesday)
 assert.ok(starts.length>=16&&starts.length<=17,String(starts.length))
 for(const s of starts)assert.match(eastern(s),/^(Fri|Sat) 19:00$/)
 assert.equal(new Date(starts[0]).toISOString(),'2026-12-19T00:00:00.000Z')
 const fridayEvening=Date.parse('2026-12-19T00:00:00Z')-20*60000
 assert.notEqual(weeklyStarts(fridayEvening)[0],Date.parse('2026-12-19T00:00:00Z'))
})

test('keeping weekly hours is idempotent, priced at $200, and never recreates a cancelled time',async()=>{
 const {db,DB}=database(),env={DB,OWNER:'owner@example.org'},now=Date.parse('2026-12-16T15:00:00Z')
 const made=await keepWeekly(env,now,token)
 assert.ok(made>=16)
 assert.equal(await keepWeekly(env,now,token),0)
 const rows=db.prepare("SELECT * FROM calls WHERE status='open'").all()
 assert.equal(rows.length,made)
 assert.ok(rows.every(r=>r.price===PRICE&&r.end-r.start===3600000&&r.owner==='owner@example.org'&&r.title==='Private AI consultation'))
 db.prepare("UPDATE calls SET status='cancelled' WHERE start=?").run(rows[0].start)
 assert.equal(await keepWeekly(env,now,token),0)
 assert.equal(db.prepare('SELECT count(*) n FROM calls WHERE start=?').get(rows[0].start).n,1)
 assert.equal(await keepWeekly({...env,WEEKLY:'off'},now+7*86400000,token),0)
})

test('weekly hours do not overlap an existing booking or block',async()=>{
 const {db,DB}=database(),env={DB,OWNER:'owner@example.org'},now=Date.parse('2026-12-16T15:00:00Z')
 const start=Date.parse('2026-12-19T00:00:00Z')
 db.prepare("INSERT INTO calls(id,owner,hostName,title,start,end,status,price,created,updated) VALUES('b','owner@example.org','Titus Paine','Busy',?,?,'block',0,0,0)").run(start-1800000,start+1800000)
 await keepWeekly(env,now,token)
 assert.equal(db.prepare("SELECT count(*) n FROM calls WHERE status='open' AND start=?").get(start).n,0)
})

test('the public slots endpoint fills the weekly hours and they can be held for checkout',async()=>{
 const {DB}=database(),lim={limit:async()=>({success:true})}
 const env={DB,OWNER:'owner@example.org',COACH_URL:'https://buy.stripe.com/test',API_LIMIT:lim,AUTH_LIMIT:lim,ROOM_LIMIT:lim}
 const slots=await (await api.fetch(new Request('https://tituspaine.com/api/coach/slots'),env)).json()
 assert.ok(slots.slots.length>=16&&slots.payments===true)
 for(const s of slots.slots)assert.match(eastern(s.start),/^(Fri|Sat) 19:00$/)
 const res=await api.fetch(new Request('https://tituspaine.com/api/coach/book',{method:'POST',headers:{origin:'https://tituspaine.com','content-type':'application/json','content-length':'200'},body:JSON.stringify({id:slots.slots[0].id,name:'Guest',email:'guest@example.org',topic:'Estimates'})}),env)
 const body=await res.json()
 assert.equal(res.status,200,JSON.stringify(body))
 assert.match(body.url,/^https:\/\/buy\.stripe\.com\/test\?client_reference_id=/)
})

async function keys(){
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify'])
 const jwk=await crypto.subtle.exportKey('jwk',pair.privateKey)
 return {VAPID_PRIVATE:jwk.d,VAPID_PUBLIC:b64u(await crypto.subtle.exportKey('raw',pair.publicKey)),pair}
}
const hkdf=async(salt,ikm,info,bits)=>new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']),bits))

test('push payloads decrypt on the receiving device (RFC 8291 aes128gcm)',async()=>{
 const ua=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits'])
 const uaPublic=new Uint8Array(await crypto.subtle.exportKey('raw',ua.publicKey)),auth=crypto.getRandomValues(new Uint8Array(16))
 const message='{"title":"Session booked and paid"}'
 const body=await encrypt(message,b64u(uaPublic),b64u(auth))
 const salt=body.slice(0,16),rs=new DataView(body.buffer).getUint32(16),idlen=body[20],as=body.slice(21,21+idlen),cipher=body.slice(21+idlen)
 assert.equal(rs,4096);assert.equal(idlen,65)
 const peer=await crypto.subtle.importKey('raw',as,{name:'ECDH',namedCurve:'P-256'},false,[])
 const shared=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:peer},ua.privateKey,256))
 const e=new TextEncoder(),cat=(...a)=>{const o=new Uint8Array(a.reduce((n,x)=>n+x.length,0));let i=0;for(const x of a){o.set(x,i);i+=x.length}return o}
 const ikm=await hkdf(auth,shared,cat(e.encode('WebPush: info\0'),uaPublic,as),256)
 const cek=await hkdf(salt,ikm,e.encode('Content-Encoding: aes128gcm\0'),128),nonce=await hkdf(salt,ikm,e.encode('Content-Encoding: nonce\0'),96)
 const plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:nonce},await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['decrypt']),cipher))
 assert.equal(plain.at(-1),2)
 assert.equal(new TextDecoder().decode(plain.slice(0,-1)),message)
})

test('VAPID authorization is a valid ES256 token for the push service origin',async()=>{
 const k=await keys()
 const header=await vapid('https://web.push.apple.com/abc',k,Date.parse('2026-12-19T00:00:00Z'))
 const [,jwt,pub]=header.match(/^vapid t=([^,]+), k=(.+)$/)
 assert.equal(pub,k.VAPID_PUBLIC)
 const [h,c,s]=jwt.split('.')
 const claims=JSON.parse(new TextDecoder().decode(unb64u(c)))
 assert.equal(claims.aud,'https://web.push.apple.com');assert.equal(claims.sub,'mailto:contact@tituspaine.com')
 assert.ok(await crypto.subtle.verify({name:'ECDSA',hash:'SHA-256'},k.pair.publicKey,unb64u(s),new TextEncoder().encode(h+'.'+c)))
})

test('only real push services are accepted as subscriptions',()=>{
 const keys={p256dh:b64u(new Uint8Array(65).fill(4)),auth:b64u(new Uint8Array(16))}
 assert.ok(validSubscription({endpoint:'https://web.push.apple.com/QW',keys}))
 assert.ok(validSubscription({endpoint:'https://fcm.googleapis.com/fcm/send/x',keys}))
 assert.ok(!validSubscription({endpoint:'https://evil.example/push',keys}))
 assert.ok(!validSubscription({endpoint:'http://fcm.googleapis.com/x',keys}))
 assert.ok(!validSubscription({endpoint:'https://fcm.googleapis.com/x',keys:{p256dh:'short',auth:keys.auth}}))
})

test('owner notifications go to saved devices and drop expired ones',async()=>{
 const {db,DB}=database(),k=await keys(),calls=[]
 const keysOf=async()=>{const ua=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits']);return [b64u(await crypto.subtle.exportKey('raw',ua.publicKey)),b64u(crypto.getRandomValues(new Uint8Array(16)))]}
 for(const [endpoint] of [['https://web.push.apple.com/live'],['https://web.push.apple.com/gone']]){const [p,a]=await keysOf();db.prepare('INSERT INTO push VALUES(?,?,?,?,?)').run(endpoint,p,a,'owner@example.org',0)}
 const original=globalThis.fetch
 globalThis.fetch=async(url,init)=>{calls.push({url,init});return new Response(null,{status:url.endsWith('gone')?410:201})}
 try{assert.equal(await notifyOwner({DB,OWNER:'owner@example.org',...k},'Session booked and paid','Guest'),1)}finally{globalThis.fetch=original}
 assert.equal(calls.length,2)
 assert.ok(calls.every(c=>c.init.headers['Content-Encoding']==='aes128gcm'&&c.init.headers.Authorization.startsWith('vapid t=')))
 assert.deepEqual(db.prepare('SELECT endpoint FROM push').all().map(r=>r.endpoint),['https://web.push.apple.com/live'])
 assert.equal(await notifyOwner({DB,OWNER:'owner@example.org'},'x','y'),0)
})

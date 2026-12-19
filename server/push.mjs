// Web Push for the owner's installed studio app (RFC 8291 aes128gcm payloads, RFC 8292 VAPID).
// Keys: VAPID_PUBLIC (base64url, uncompressed P-256 point) and VAPID_PRIVATE (base64url private scalar d).
const enc=new TextEncoder()
export const b64u=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
export const unb64u=s=>Uint8Array.from(atob(s.replaceAll('-','+').replaceAll('_','/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))
const concat=(...arrays)=>{const out=new Uint8Array(arrays.reduce((n,a)=>n+a.length,0));let i=0;for(const a of arrays){out.set(a,i);i+=a.length}return out}
const hkdf=async(salt,ikm,info,bits)=>new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info},await crypto.subtle.importKey('raw',ikm,'HKDF',false,['deriveBits']),bits))

export async function encrypt(payload,p256dh,auth,salt=crypto.getRandomValues(new Uint8Array(16))){
 const ua=unb64u(p256dh),secret=unb64u(auth)
 const local=await crypto.subtle.generateKey({name:'ECDH',namedCurve:'P-256'},true,['deriveBits'])
 const as=new Uint8Array(await crypto.subtle.exportKey('raw',local.publicKey))
 const peer=await crypto.subtle.importKey('raw',ua,{name:'ECDH',namedCurve:'P-256'},false,[])
 const shared=new Uint8Array(await crypto.subtle.deriveBits({name:'ECDH',public:peer},local.privateKey,256))
 const ikm=await hkdf(secret,shared,concat(enc.encode('WebPush: info\0'),ua,as),256)
 const cek=await hkdf(salt,ikm,enc.encode('Content-Encoding: aes128gcm\0'),128)
 const nonce=await hkdf(salt,ikm,enc.encode('Content-Encoding: nonce\0'),96)
 const key=await crypto.subtle.importKey('raw',cek,'AES-GCM',false,['encrypt'])
 const sealed=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:nonce},key,concat(enc.encode(payload),new Uint8Array([2]))))
 const header=new Uint8Array(21);header.set(salt);new DataView(header.buffer).setUint32(16,4096);header[20]=as.length
 return concat(header,as,sealed)
}

export async function vapid(endpoint,env,now=Date.now()){
 const pub=unb64u(env.VAPID_PUBLIC)
 const key=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',d:env.VAPID_PRIVATE,x:b64u(pub.slice(1,33)),y:b64u(pub.slice(33,65)),ext:true},{name:'ECDSA',namedCurve:'P-256'},false,['sign'])
 const part=o=>b64u(enc.encode(JSON.stringify(o)))
 const unsigned=part({typ:'JWT',alg:'ES256'})+'.'+part({aud:new URL(endpoint).origin,exp:Math.floor(now/1000)+12*3600,sub:'mailto:contact@tituspaine.com'})
 const signature=await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,enc.encode(unsigned))
 return 'vapid t='+unsigned+'.'+b64u(signature)+', k='+env.VAPID_PUBLIC
}

const allowedPush=host=>/(^|\.)(googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/.test(host)
export function validSubscription(s){
 if(!s||typeof s!=='object'||typeof s.endpoint!=='string'||s.endpoint.length>1024)return false
 let u;try{u=new URL(s.endpoint)}catch{return false}
 const k=s.keys||{}
 return u.protocol==='https:'&&allowedPush(u.hostname)&&typeof k.p256dh==='string'&&/^[A-Za-z0-9_-]{80,100}$/.test(k.p256dh)&&typeof k.auth==='string'&&/^[A-Za-z0-9_-]{16,32}$/.test(k.auth)
}

// Sends one notification to every saved device of the owner. Never throws.
export async function notifyOwner(env,title,body,url='/studio/'){
 if(!env.VAPID_PUBLIC||!env.VAPID_PRIVATE||!env.OWNER)return 0
 let sent=0
 try{
  const subs=(await env.DB.prepare('SELECT endpoint,p256dh,auth FROM push WHERE email=?').bind(env.OWNER).all()).results
  const payload=JSON.stringify({title:String(title).slice(0,120),body:String(body).slice(0,240),url})
  await Promise.all(subs.map(async s=>{
   try{
    const res=await fetch(s.endpoint,{method:'POST',headers:{Authorization:await vapid(s.endpoint,env),'Content-Encoding':'aes128gcm','Content-Type':'application/octet-stream',TTL:'86400',Urgency:'high'},body:await encrypt(payload,s.p256dh,s.auth)})
    if(res.status===404||res.status===410)await env.DB.prepare('DELETE FROM push WHERE endpoint=?').bind(s.endpoint).run()
    else if(res.ok)sent++
   }catch{}
  }))
 }catch{}
 return sent
}

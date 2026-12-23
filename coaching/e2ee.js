'use strict';
// Meet4Biz post-quantum call encryption, used by the call pages. Always on where the browser can do it.
// Keys: X-Wing (ML-KEM-768 + X25519) from the open-source noble library (coaching/pq.js), then HKDF-SHA-256.
// Media: each frame is sealed with AES-256-GCM in coaching/e2ee-worker.js on top of the browser's own
// WebRTC encryption. Chat is sealed the same way. Nothing here asks the person to do anything.
;(()=>{
 const enc=new TextEncoder(),dec=new TextDecoder()
 const script=!!window.RTCRtpScriptTransform
 const legacy=!script&&!!window.RTCRtpSender?.prototype?.createEncodedStreams
 const supported=!!(window.M4BPQ&&crypto?.subtle&&window.Worker&&(script||legacy))
 let worker=null,acks=0
 const waiting=new Map()
 const keys=new Map()
 function post(message,transfer){
  if(!worker){
   worker=new Worker('/coaching/e2ee-worker.js')
   worker.onmessage=({data})=>{waiting.get(data.ack)?.();waiting.delete(data.ack)}
  }
  const ack=++acks
  return new Promise(done=>{waiting.set(ack,done);worker.postMessage({...message,ack},transfer||[])})
 }
 const b64=bytes=>{let s='';for(const b of bytes)s+=String.fromCharCode(b);return btoa(s)}
 const unb64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 async function hkdf(secret,info,salt=new Uint8Array(32)){
  const base=await crypto.subtle.importKey('raw',secret,'HKDF',false,['deriveBits'])
  return new Uint8Array(await crypto.subtle.deriveBits({name:'HKDF',hash:'SHA-256',salt,info:enc.encode(info)},base,256))
 }
 async function install(id,raw){
  keys.set(id,await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt']))
  await post({op:'key',id,raw:raw.slice().buffer})
 }
 async function seal(id,text){
  const key=keys.get(id),iv=crypto.getRandomValues(new Uint8Array(12))
  const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},key,enc.encode(text)))
  const out=new Uint8Array(13+ct.length);out[0]=id;out.set(iv,1);out.set(ct,13)
  return b64(out)
 }
 async function open(payload){
  const data=unb64(payload),key=keys.get(data[0])
  if(!key)throw Error('No key')
  return dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:data.subarray(1,13)},key,data.subarray(13)))
 }
 function preferVP8(transceiver){
  // Frame sealing needs a codec whose packets don't depend on the frame contents. VP8 is supported by every current browser.
  try{
   const codecs=RTCRtpReceiver.getCapabilities('video').codecs
   const vp8=codecs.filter(c=>/vp8|rtx|red|ulpfec/i.test(c.mimeType))
   if(vp8.some(c=>/vp8/i.test(c.mimeType)))transceiver.setCodecPreferences(vp8.sort((a,b)=>/vp8/i.test(b.mimeType)-/vp8/i.test(a.mimeType)))
  }catch{}
 }
 function attach(part,side,kind){
  if(!part||part.m4b)return
  part.m4b=true
  if(script){part.transform=new RTCRtpScriptTransform(worker||(post({op:'noop'}),worker),{side,kind});return}
  const s=part.createEncodedStreams()
  post({op:'stream',side,kind,readable:s.readable,writable:s.writable},[s.readable,s.writable])
 }
 // Before a call uses the layer, this browser proves it works with a one-second test call inside the page.
 // If the test can't pass, calls fall back to the browser's standard encryption and say so on screen.
 let proven=null
 async function loopback({withKey=true,plain=false,ms=3000,need=5,onVideo}={}){
  const canvas=document.createElement('canvas');canvas.width=160;canvas.height=90
  canvas.style.cssText='position:fixed;left:-400px;top:0;width:16px;height:9px;opacity:0;pointer-events:none'
  document.body.append(canvas)
  const g=canvas.getContext('2d');let n=0
  const paint=setInterval(()=>{g.fillStyle='hsl('+(n*13%360)+' 60% 45%)';g.fillRect(0,0,160,90);g.fillStyle='#fff';g.fillText(String(n++),10,50)},50)
  const track=canvas.captureStream(15).getVideoTracks()[0]
  const a=new RTCPeerConnection(plain?{}:window.M4BE2EE.config(true)),b=new RTCPeerConnection(withKey&&!plain?window.M4BE2EE.config(true):{})
  a.onicecandidate=e=>{if(e.candidate)b.addIceCandidate(e.candidate).catch(()=>{})}
  b.onicecandidate=e=>{if(e.candidate)a.addIceCandidate(e.candidate).catch(()=>{})}
  const tx=a.addTransceiver(track,{direction:'sendonly'})
  if(!plain)window.M4BE2EE.protectSender(tx.sender,'video',tx)
  const video=document.createElement('video');video.muted=true;video.playsInline=true;video.autoplay=true
  b.ontrack=e=>{if(withKey&&!plain)window.M4BE2EE.protectReceiver(e.receiver,'video');video.srcObject=new MediaStream([e.track]);video.play().catch(()=>{})}
  const started=performance.now(),r={decoded:0,encoded:0,received:0,state:'new',shownAt:0,video}
  try{
   await a.setLocalDescription(await a.createOffer());await b.setRemoteDescription(a.localDescription)
   await b.setLocalDescription(await b.createAnswer());await a.setRemoteDescription(b.localDescription)
   while(performance.now()-started<ms){
    await new Promise(t=>setTimeout(t,200))
    for(const s of (await b.getStats()).values())if(s.type==='inbound-rtp'&&s.kind==='video'){r.decoded=s.framesDecoded||0;r.received=s.bytesReceived||0}
    for(const s of (await a.getStats()).values())if(s.type==='outbound-rtp'&&s.kind==='video')r.encoded=s.framesEncoded||0
    r.state=a.connectionState
    if(withKey&&r.decoded>=need){r.shownAt=performance.now()-started;break}
   }
  }finally{onVideo?.(video);setTimeout(()=>{clearInterval(paint);track.stop();a.close();b.close();canvas.remove()},onVideo?3000:0)}
  return r
 }
 window.M4BE2EE={
  enabled:true,
  supported,legacy,loopback,
  selfTest(){
   if(proven)return proven
   proven=(async()=>{
    try{if(sessionStorage.getItem('m4b-e2ee')==='1')return true}catch{}
    if(!supported)return false
    try{
     await this.useKeys([{id:255,raw:crypto.getRandomValues(new Uint8Array(32))}],255)
     const r=await loopback()
     const ok=r.decoded>=5
     if(ok)try{sessionStorage.setItem('m4b-e2ee','1')}catch{}
     return ok
    }catch{return false}
   })()
   return proven
  },
  config:on=>on&&legacy?{encodedInsertableStreams:true}:{},
  keypair:()=>{const k=M4BPQ.keygen();return {publicKey:b64(k.publicKey),secretKey:k.secretKey}},
  // One side encapsulates to the other's public key; both then derive the same keys.
  encapsulate:pub=>{const r=M4BPQ.encapsulate(unb64(pub));return {cipherText:b64(r.cipherText),secret:r.sharedSecret}},
  decapsulate:(ct,secretKey)=>M4BPQ.decapsulate(unb64(ct),secretKey),
  hkdf,b64,unb64,
  async useKeys(list,sendId){for(const {id,raw} of list)await install(id,raw);await post({op:'send',id:sendId});await post({op:'require',on:true})},
  async wrap(pub,raw,info){const {cipherText,secret}=this.encapsulate(pub);const k=await crypto.subtle.importKey('raw',await hkdf(secret,info),'AES-GCM',false,['encrypt']);const iv=crypto.getRandomValues(new Uint8Array(12));const ct=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},k,raw));return cipherText+'.'+b64(iv)+'.'+b64(ct)},
  async unwrap(envelope,secretKey,info){const [c,iv,ct]=envelope.split('.');const k=await crypto.subtle.importKey('raw',await hkdf(this.decapsulate(c,secretKey),info),'AES-GCM',false,['decrypt']);return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:unb64(iv)},k,unb64(ct)))},
  seal,open,has:id=>keys.has(id),
  require:()=>post({op:'require',on:true}),
  protect(transceiver,kind){
   if(kind==='video')preferVP8(transceiver)
   if(!worker)post({op:'noop'})
   attach(transceiver.sender,'send',kind)
   attach(transceiver.receiver,'recv',kind)
  },
  protectSender(sender,kind,transceiver){if(!worker)post({op:'noop'});if(transceiver&&kind==='video')preferVP8(transceiver);attach(sender,'send',kind)},
  protectReceiver(receiver,kind){if(!worker)post({op:'noop'});attach(receiver,'recv',kind)}
 }
})()

'use strict';
// Meet4Biz encryption check: a test call between two connections inside this page, with no network peer.
;(async()=>{
 const $=s=>document.querySelector(s)
 const line=(ok,text)=>{const li=document.createElement('li');li.textContent=(ok?'✓ ':'✗ ')+text;$('#steps').append(li);return ok}
 const E=window.M4BE2EE
 if(!E?.supported||!window.RTCPeerConnection){$('#result').textContent='This browser can’t run Meet4Biz post-quantum call encryption. Update Safari, Chrome, Edge or Firefox and try again.';return}
 try{
  const t0=performance.now(),kp=E.keypair(),r=E.encapsulate(kp.publicKey),back=E.decapsulate(r.cipherText,kp.secretKey)
  const keyOk=line(back.length===32&&back.every((b,i)=>b===r.secret[i]),'Post-quantum key exchange (ML-KEM-768 with X25519) finished in '+Math.round(performance.now()-t0)+' ms')
  await E.useKeys([{id:7,raw:await E.hkdf(r.secret,'meet4biz check')}],7)
  const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180
  canvas.style.cssText='width:120px;border-radius:8px;display:block;margin:8px 0'
  $('#preview').append(canvas)
  const g=canvas.getContext('2d');let n=0
  const paint=setInterval(()=>{g.fillStyle='hsl('+(n*9%360)+' 65% 45%)';g.fillRect(0,0,320,180);g.fillStyle='#fff';g.font='28px sans-serif';g.fillText('Meet4Biz '+(n++),20,100)},66)
  const track=canvas.captureStream(15).getVideoTracks()[0]
  async function call(withKey,plain=false){
   const a=new RTCPeerConnection(plain?{}:E.config(true)),b=new RTCPeerConnection(withKey&&!plain?E.config(true):{})
   a.onicecandidate=e=>{if(e.candidate)b.addIceCandidate(e.candidate).catch(()=>{})}
   b.onicecandidate=e=>{if(e.candidate)a.addIceCandidate(e.candidate).catch(()=>{})}
   const tx=a.addTransceiver(track,{direction:'sendonly'})
   if(!plain)E.protectSender(tx.sender,'video',tx)
   const video=document.createElement('video');video.muted=true;video.playsInline=true;video.autoplay=true
   b.ontrack=e=>{if(withKey&&!plain)E.protectReceiver(e.receiver,'video');video.srcObject=new MediaStream([e.track]);video.play().catch(()=>{})}
   await a.setLocalDescription(await a.createOffer())
   await b.setRemoteDescription(a.localDescription)
   await b.setLocalDescription(await b.createAnswer())
   await a.setRemoteDescription(b.localDescription)
   const started=performance.now()
   let decoded=0,shownAt=0,encoded=0,received=0
   while(performance.now()-started<8000){
    await new Promise(r=>setTimeout(r,250))
    for(const s of (await b.getStats()).values())if(s.type==='inbound-rtp'&&s.kind==='video'){decoded=s.framesDecoded||0;received=s.bytesReceived||0}
    for(const s of (await a.getStats()).values())if(s.type==='outbound-rtp'&&s.kind==='video')encoded=s.framesEncoded||0
    if(withKey&&decoded>=20&&video.videoWidth){shownAt=performance.now()-started;break}
   }
   if(withKey)$('#preview').append(video)
   setTimeout(()=>{a.close();b.close()},withKey?4000:0)
   $('#detail').textContent+=' | '+(plain?'plain':withKey?'sealed':'no key')+': '+a.connectionState+', encoded '+encoded+', received '+received+' bytes, decoded '+decoded
   return {decoded,shownAt,width:video.videoWidth}
  }
  const base=await call(true,true)
  line(base.decoded>=20,'Test call without the extra layer: '+base.decoded+' frames')
  const good=await call(true)
  const sent=line(good.decoded>=20&&good.width>0,good.decoded>=20?'Encrypted test video sent and opened ('+good.decoded+' frames, first picture after '+Math.round(good.shownAt)+' ms)':'The encrypted test video did not open ('+good.decoded+' frames)')
  const bad=await call(false)
  const sealed=line(bad.decoded<3,bad.decoded<3?'Without the key, the same video can’t be opened, so it really is encrypted':'Video opened without the key ('+bad.decoded+' frames), so it was not encrypted')
  clearInterval(paint);setTimeout(()=>track.stop(),4000)
  $('#result').textContent=keyOk&&sent&&sealed?'Post-quantum call encryption works in this browser.':'Post-quantum call encryption did not pass in this browser.'
  $('#detail').textContent=navigator.userAgent+' · '+(E.legacy?'insertable streams':'encoded transform')+$('#detail').textContent
 }catch(e){$('#result').textContent='The check could not finish: '+(e.message||e)}
})()

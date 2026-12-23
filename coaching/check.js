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
  const call=(withKey,plain=false)=>E.loopback({withKey,plain,ms:8000,need:20,onVideo:v=>{if(withKey){v.style.cssText='width:200px;border-radius:10px;background:#000;margin:8px 8px 0 0';$('#preview').append(v)}}}).then(r=>{$('#detail').textContent+=' | '+(plain?'plain':withKey?'sealed':'no key')+': '+r.state+', encoded '+r.encoded+', received '+r.received+' bytes, decoded '+r.decoded;return {...r,width:r.video.videoWidth}})
  const base=await call(true,true)
  const baseOk=line(base.decoded>=20,base.decoded>=20?'A normal test call works ('+base.decoded+' frames)':'A normal test call could not connect in this browser ('+base.state+'), so the encryption can’t be tested here')
  if(!baseOk){$('#result').textContent='This browser couldn’t make a test call, so the check can’t run here.';$('#detail').textContent=navigator.userAgent+$('#detail').textContent;return}
  const good=await call(true)
  const sent=line(good.decoded>=20&&good.width>0,good.decoded>=20?'Encrypted test video sent and opened ('+good.decoded+' frames, first picture after '+Math.round(good.shownAt)+' ms)':'The encrypted test video did not open ('+good.decoded+' frames)')
  const bad=await call(false)
  const sealed=line(bad.decoded<3,bad.decoded<3?'Without the key, the same video can’t be opened, so it really is encrypted':'Video opened without the key ('+bad.decoded+' frames), so it was not encrypted')
  $('#result').textContent=keyOk&&sent&&sealed?'Post-quantum call encryption works in this browser.':'Post-quantum call encryption did not pass in this browser.'
  $('#detail').textContent=navigator.userAgent+' · '+(E.legacy?'insertable streams':'encoded transform')+$('#detail').textContent
 }catch(e){$('#result').textContent='The check could not finish: '+(e.message||e)}
})()

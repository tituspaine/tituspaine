/* Orendrix · private two-person room. No third-party assets or conferencing scripts. */
;(() => {
'use strict'
const token = location.hash.slice(1)
const paths = {
 mic:'M9 6a3 3 0 1 1 6 0v5a3 3 0 0 1-6 0z M5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6',
 camera:'M5 6h9q2 0 2 2v8q0 2-2 2H5q-2 0-2-2V8q0-2 2-2z M16 10l5-3v10l-5-3',
 share:'M8 17H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h16q2 0 2 2v9q0 2-2 2h-4M12 21V9m-4 4 4-4 4 4',
 chat:'M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-9l-6 4V7a3 3 0 0 1 3-3zm1 5h10m-10 4h6',
 leave:'M2 14q0-4 10-4t10 4v2q0 1-1 1l-4-1q-1 0-1-1v-1q-4-1-8 0v1q0 1-1 1l-4 1q-1 0-1-1z',
 settings:'M3 7h8m4 0h6M3 17h3m4 0h11m-6-10a2 2 0 1 1-4 0 2 2 0 1 1 4 0zm-5 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0z',
 close:'M5 5l14 14M5 19 19 5',arrow:'M3 12h18m-7-7 7 7-7 7',
 lock:'M7 10V8a5 5 0 0 1 10 0v2M5 10h14v11H5zM12 14v3'
}
const icon = k => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>'
const button = (k,s) => '<button id="'+k+'" aria-label="'+s+'">'+icon(k)+'<span>'+s+'</span></button>'
document.documentElement.lang='en'
document.title='Private meeting · Meet4Biz'
document.body.innerHTML=`
<style>
@font-face{font-family:Hanken;src:url(/coaching/text.woff2);font-display:swap}
@font-face{font-family:Reader;src:url(/coaching/display.woff2);font-display:swap}
:root{color-scheme:dark;--ink:#241d19;--warm:#eda575;--paper:#fff7ec;--sub:#cbbeb3;--rule:#ffffff25}
*{box-sizing:border-box}body{margin:0;font:400 16px/1.5 Hanken,sans-serif;background:#1b1613;color:var(--paper)}
[hidden]{display:none!important}button,input,select{font:inherit;color:inherit;border:0}
button,select{cursor:pointer}button,a,select,input{touch-action:manipulation}
button{display:flex;justify-content:center;gap:.7em;align-items:center;background:#ffffff0e;padding:13px 19px;font-weight:580;border:1px solid var(--rule);border-radius:7px;line-height:1.1}
button:hover{background:#ffffff20}button:disabled{opacity:.5;cursor:auto}
button.on,.primary{color:#211710;background:var(--warm);border-color:transparent}
button.on:hover,.primary:hover{background:#ffbe90}
button.off{background:#5f3830;color:#ffdacf}button.off svg{opacity:.9}
svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-linecap:round;stroke-linejoin:round;stroke-width:1.6;flex:none}
:focus-visible{outline:3px solid #ffd49c;outline-offset:3px}
h1,h2,p{margin:0}h1,h2{font:400 clamp(40px,4.5vw,74px)/1.02 Reader,serif;letter-spacing:-.034em}
h2{font-size:33px}#app{height:100vh;height:100dvh;min-height:500px;display:grid;grid-template-rows:auto 1fr auto;gap:18px;padding:0 clamp(16px,3vw,54px) max(18px,env(safe-area-inset-bottom))}
header,footer,.row,#tools{display:flex;align-items:center;gap:12px}
header{padding:22px 0;border-bottom:1px solid var(--rule);justify-content:space-between}
.brand{display:flex;align-items:center;gap:14px;letter-spacing:.18em;font-size:14px;font-weight:700}
.brand:before{content:'';width:20px;height:20px;border:2px solid var(--warm);border-radius:50%;box-shadow:inset 0 0 0 3px #1b1613,inset 0 0 0 1px var(--warm)}
#status{overflow-wrap:anywhere;color:var(--sub);font-size:15px;display:flex;align-items:center;gap:10px;text-align:right}
#status:before{content:'';width:8px;height:8px;border-radius:50%;background:var(--warm);flex:none}
#status.live:before{background:#a5dabc}
#main{display:flex;gap:clamp(24px,5vw,90px);max-width:1470px;width:100%;align-items:center;justify-content:center;margin:auto;min-height:0}
#stage{position:relative;overflow:hidden;background:var(--ink);border-radius:15px;width:57%;height:clamp(290px,60vh,700px);isolation:isolate;border:1px solid #ffffff16}
video{width:100%;height:100%;display:block;background:#0e0d0b;object-fit:contain}
#self{position:absolute;inset:0;z-index:2;background:var(--ink);overflow:hidden}
#self video{object-fit:cover;transform:scaleX(-1)}
#self.sharing video{transform:none;object-fit:contain}
#empty,#other{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:radial-gradient(ellipse at 50% 90%,#493327 0%,#261f1a 76%);color:var(--sub);gap:16px;text-align:center;padding:0 18px}
#empty svg,#other svg{color:var(--warm);width:44px;height:44px;stroke-width:1}
#self label,#theirName,.play{position:absolute;bottom:14px;left:14px;color:#fff7ed;background:#170f0bbd;font-size:14px;border-radius:5px;padding:5px 11px;overflow-wrap:anywhere;max-width:85%}
#theirName{max-width:50%}.play{bottom:64px;padding:12px}
#intro{width:36%;max-width:458px}
.kicker{display:flex;align-items:center;letter-spacing:.16em;text-transform:uppercase;gap:9px;font-size:12px;color:var(--warm);font-weight:650;margin-bottom:26px}
#intro p,.muted{color:var(--sub)}
#intro p{margin:18px 0 26px;font-size:18px;max-width:35ch}
#intro button{width:100%;margin-top:12px;padding-block:17px}
#intro a{color:var(--sub);display:inline-block;margin-top:24px}
#tools{justify-content:center;flex-wrap:wrap;gap:9px}
footer{border-top:1px solid var(--rule);justify-content:space-between;padding-top:18px}
#meeting{font-size:17px;max-width:30%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
#clock{font-variant-numeric:tabular-nums;color:var(--sub)}
#leave{background:#9b4334;border-color:transparent}#leave:hover{background:#b9503f}
#app.active #main{max-width:none;height:100%;gap:18px}
.active #stage{width:auto;flex:1;height:100%;min-width:0}
.active #self{inset:16px 16px auto auto;width:clamp(160px,20%,340px);aspect-ratio:4/3;border-radius:9px;border:1px solid var(--rule)}
.active #self label{bottom:7px;left:7px;font-size:12px}
.active #empty{font-size:13px;gap:5px}.active #empty svg{width:28px;height:28px}
dialog,#panel{border:1px solid var(--rule);background:#2d2520;color:inherit;border-radius:14px;padding:24px}
dialog{width:min(440px,92%)}dialog::backdrop{background:#0c0907aa}
dialog label{display:block;margin-top:22px;color:var(--sub)}select,input{display:block;background:#211b17;padding:13px;border:1px solid var(--rule);border-radius:5px;min-width:0;width:100%}
select{margin-top:7px}dialog button{width:100%;margin-top:26px}
#panel{width:min(360px,38vw);display:flex;flex-direction:column;gap:14px;height:100%}
#panel .row{justify-content:space-between}#panel .muted{font-size:14px}#panel button{padding:10px}
#messages{flex:1;overflow-y:auto;overflow-wrap:anywhere}#messages p{margin:14px 0;white-space:pre-wrap}
#messages b{display:block;color:var(--warm);font-size:13px}
#chat.unread:after{content:'';width:7px;height:7px;border-radius:50%;background:var(--warm)}
#notice{position:fixed;z-index:7;bottom:105px;left:50%;transform:translateX(-50%);background:var(--paper);color:var(--ink);padding:10px 16px;box-shadow:0 2px 18px #0005;border-radius:6px;max-width:95vw;min-width:min(340px,90vw)}
@media(max-width:1050px){#meeting{display:none}#tools button{padding:13px}#app footer{justify-content:center}}
@media(max-width:780px){
 #app{gap:14px;padding-inline:14px}header{padding:16px 0}#status{font-size:13px;max-width:51%}
 #main{flex-direction:column;gap:20px;height:100%;justify-content:center}
 #intro{width:100%;text-align:center}.kicker{display:none}
 #intro p{font-size:16px;margin:10px auto 14px}#intro button{padding:12px;margin-top:9px}
 #intro a{margin:10px 0}#stage{width:100%;height:min(42vh,460px);min-height:130px}
 .active #stage{width:100%}.active #self{width:28%;min-width:108px;inset:10px 10px auto auto}
 .active #empty{font-size:0}#tools{gap:6px}
 #tools button{flex-direction:column;padding:9px 5px;font-size:11px;gap:5px;min-width:44px}
 #clock{display:none}footer{padding-top:12px}
 #panel{position:absolute;inset:0;z-index:6;width:100%;height:100dvh;border-radius:0;padding-bottom:max(env(safe-area-inset-bottom),20px)}
}
@media(max-height:550px) and (min-width:550px){
 #app{min-height:320px;gap:6px;padding-bottom:7px}header,footer{padding:6px 0}#main{flex-direction:row;gap:15px}
 #intro{max-width:46%}#intro p,.kicker{display:none}h1{font-size:31px}#intro button{padding:9px}#stage{height:100%}
}
</style>
<div id="app">
<header><div class="brand">Meet4Biz</div><div id="status" role="status">Before joining</div></header>
<main id="main">
<section id="stage" aria-label="Video">
 <video id="remote" playsinline autoplay></video>
 <div id="other">${icon('camera')}<span>Waiting for the other participant</span></div>
 <span id="theirName" hidden></span><button class="play" hidden>Play audio &amp; video</button>
 <div id="self"><video id="local" playsinline muted autoplay></video>
 <div id="empty">${icon('camera')}Camera off</div><label id="localLabel">You</label></div>
</section>
<section id="intro">
 <div class="kicker">${icon('lock')}Private meeting</div>
 <h1>Ready to join?</h1>
 <p>Check the camera and microphone first, or join with both off.</p>
 <label id="nickLabel" hidden style="display:block;margin:0 0 6px;color:var(--sub)">Your nickname<input id="nick" maxlength="50" autocomplete="nickname" placeholder="The name others will see" style="margin-top:7px"></label>
 <button id="enable">${icon('camera')}Enable camera &amp; mic</button>
 <button class="primary" id="join">Join meeting ${icon('arrow')}</button>
 <a href="/" hidden>Back to Meet4Biz</a>
</section>
<aside id="panel" hidden aria-label="Chat">
 <div class="row"><h2>Chat</h2><button aria-label="Close chat" id="closeChat">${icon('close')}</button></div>
 <p class="muted">Messages stay in this tab until the call ends.</p>
 <div id="messages" role="log" aria-live="polite"></div>
 <form class="row"><input aria-label="Message" maxlength="2000" placeholder="Write a message…" required autocomplete="off"><button type="submit" aria-label="Send message" class="primary">${icon('arrow')}</button></form>
</aside>
</main>
<footer><span id="meeting">Device check</span>
<div id="tools">${button('mic','Mic')+button('camera','Camera')+button('settings','Devices')+button('share','Present')+button('chat','Chat')+button('leave','Leave')}</div>
<span id="clock"></span></footer></div>
<div role="alert" id="notice" hidden></div>
<dialog aria-labelledby="devicesTitle"><h2 id="devicesTitle">Devices</h2>
<label>Microphone<select id="audio"></select></label><label>Camera<select id="video"></select></label>
<button class="primary">Done</button></dialog>`
const $=s=>document.querySelector(s)
const on=(s,fn)=>{$(s).onclick=fn}
const toggle=(s,show)=>{$(s).hidden=!show}
const txt=(s,t)=>{$(s).textContent=t}
let room,link,channel,partner,epoch,interval,after=0,loop,mediaVersion=0,started=0
let video,audio,screen,lastHello=0,noticeTimer,retry=0,joining=false
let senders={},device={audio:'',video:''}
// Post-quantum call encryption: always on when both browsers support it. See coaching/e2ee.js.
let E2E=null,keypair=null
const e2eReady=window.M4BE2EE?.enabled?window.M4BE2EE.selfTest().then(ok=>{if(ok)E2E=window.M4BE2EE}).catch(()=>{}):Promise.resolve()
async function useKeys(secret,epochKey,base,isHost){
 const salt=new TextEncoder().encode(epochKey)
 const hostKey=await E2E.hkdf(secret,'meet4biz call host to guest',salt),guestKey=await E2E.hkdf(secret,'meet4biz call guest to host',salt)
 await E2E.useKeys([{id:base,raw:hostKey},{id:base+1,raw:guestKey}],isHost?base:base+1)
 return isHost?base:base+1
}
function notice(message){
 clearTimeout(noticeTimer)
 txt('#notice',message);toggle('#notice',true)
 noticeTimer=setTimeout(()=>toggle('#notice',false),6000)
}
function status(value){
 txt('#status',value==='Connected'&&link?(link.pq?'Connected · post-quantum encrypted':'Connected · standard encryption'):value)
 $('#status').classList.toggle('live',value==='Connected')
}
function buttons(){
 for (const [key,track] of [['mic',audio],['camera',video],['share',screen]]){
  const b=$('#'+key)
  b.classList.toggle('off',!track&&key!=='share')
  b.classList.toggle('on',!!track&&key==='share')
  b.setAttribute('aria-pressed',String(!!track))
  const label=key==='share'?(track?'Stop share':'Present'):((key==='mic'?'Mic':'Camera')+(track?' on':' off'))
  b.querySelector('span').textContent=label
  b.setAttribute('aria-label',label)
 }
 $('#camera').disabled=!!screen
 toggle('#share',!!room && !!navigator.mediaDevices?.getDisplayMedia)
 toggle('#leave',!!room);toggle('#chat',!!room)
 toggle('#enable',!room&&(!audio||!video))
 const ready=channel?.readyState==='open'
 $('#panel input').disabled=!ready
 $('#panel button[type=submit]').disabled=!ready
 txt('#localLabel',screen?'Sharing screen':'You')
 toggle('#empty',!screen&&!video)
}
async function sync(){
 const v=screen||video
 $('#local').srcObject=v?new MediaStream([v]):null
 $('#self').classList.toggle('sharing',!!screen)
 buttons()
 try{
  await Promise.all([senders.audio?.replaceTrack(audio||null),senders.video?.replaceTrack(v||null)])
  if(channel?.readyState==='open')channel.send(JSON.stringify({camera:!!v,muted:!audio,screen:!!screen}))
 }catch{notice('Could not update the call. Rejoin to retry.')}
}
function denied(){
 notice('Device unavailable. Check browser permissions or select another device. Joining without it is possible.')
}
const pending=new Set()
async function capture(kind,enable=true,id=device[kind]){
 if (pending.has(kind))return
 const old=kind==='audio'?audio:video
 const version=mediaVersion
 pending.add(kind)
 try{
  let track=null
  if(enable){
   const constraints=kind==='video'?{width:{ideal:1280},height:{ideal:720},frameRate:{ideal:24,max:30}}:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}
   if(id)constraints.deviceId={exact:id}
   const stream=await navigator.mediaDevices.getUserMedia({[kind]:constraints})
   track=stream.getTracks()[0]
   if(version!==mediaVersion){track.stop();return}
   track.onended=()=>{if((kind==='audio'?audio:video)===track)capture(kind,false)}
   device[kind]=track.getSettings().deviceId||id
  }
  old?.stop()
  if(kind==='audio')audio=track
  else video=track
  await sync()
 }catch{denied()}finally{pending.delete(kind)}
}
on('#enable',async()=>{
 $('#enable').disabled=true
 const rev=mediaVersion
 if(!video)await capture('video')
 if(!audio&&rev===mediaVersion)await capture('audio')
 $('#enable').disabled=false
})
on('#mic',()=>capture('audio',!audio))
on('#camera',()=>capture('video',!video))
on('#share',async()=>{
 const version=mediaVersion
 if(screen){screen.stop();screen=null;await sync();return}
 try{
  const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:false})
  const track=stream.getVideoTracks()[0]
  if(version!==mediaVersion){track.stop();return}
  screen=track
  track.onended=()=>{if(track===screen){screen=null;sync()}}
  await sync()
 }catch(e){if(e.name!=='NotAllowedError')notice('Screen sharing is unavailable on this device.')}
})
on('#settings',async()=>{
 try{
  const devices=await navigator.mediaDevices.enumerateDevices()
  for(const kind of ['audio','video']){
   const el=$('#'+kind)
   el.replaceChildren(new Option('System default',''))
   devices.filter(d=>d.kind===kind+'input'&&d.deviceId).forEach((d,i)=>el.add(new Option(d.label||'Device '+(i+1),d.deviceId)))
   el.value=device[kind]
   el.disabled=kind==='video'&&!!screen
   el.onchange=async()=>{
    if(kind==='audio'?audio:video){await capture(kind,true,el.value);el.value=device[kind]}
    else device[kind]=el.value
   }
  }
  $('dialog').showModal()
 }catch{denied()}
})
on('dialog button',()=>$('dialog').close())
function chatMessage(message,mine){
 const row=document.createElement('p'),author=document.createElement('b')
 author.textContent=mine?'You':'Guest'
 if(!mine)author.textContent=partner
 row.append(author,document.createTextNode(message))
 $('#messages').append(row)
 $('#messages').scrollTop=$('#messages').scrollHeight
 if(!mine&&$('#panel').hidden)$('#chat').classList.add('unread')
}
function chat(open){
 toggle('#panel',open)
 $('#chat').classList.toggle('on',open)
 $('#chat').classList.remove('unread')
 if(open){$('#messages').scrollTop=$('#messages').scrollHeight;$('#panel input').focus()}
}
on('#chat',()=>chat($('#panel').hidden))
on('#closeChat',()=>chat(false))
$('#panel form').onsubmit=async e=>{
 e.preventDefault()
 const input=$('#panel input'),message=input.value.trim()
 if(!message)return
 try{
  channel.send(JSON.stringify(link?.pq?{sealed:await E2E.seal(link.sendId,message)}:{message}))
  chatMessage(message,true);input.value=''
 }catch{notice('The other participant is disconnected.')}
}
function bind(dc){
 channel=dc
 dc.onopen=()=>{if(dc===channel)sync()}
 dc.onclose=()=>{if(dc===channel)buttons()}
 dc.onmessage=e=>{
  if(dc!==channel||typeof e.data!=='string'||e.data.length>12000)return
  let data
  try{data=JSON.parse(e.data)}catch{return}
  if(typeof data?.sealed==='string'&&link?.pq)E2E.open(data.sealed).then(t=>{if(dc===channel)chatMessage(t.slice(0,2000),false)}).catch(()=>{})
  else if(typeof data?.message==='string'&&!link?.pq)chatMessage(data.message.slice(0,2000),false)
  if(typeof data?.camera==='boolean'){
   toggle('#other',!data.camera)
   txt('#other span','Camera off')
   txt('#theirName',partner+(data.screen?' · Presenting':'')+(data.muted?' · Muted':''))
  }
 }
}
const endpoint='/api/coach/room/'
async function api(path,body={}){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12500)
 try{
  const res=await fetch(endpoint+path,{method:'POST',cache:'no-store',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,peerId:room?.peerId,...body}),signal:controller.signal})
  const result=await res.json()
  if(!res.ok)throw Object.assign(new Error(result.error||'Meeting unavailable.'),{status:res.status})
  return result
 }finally{clearTimeout(timeout)}
}
function signal(type,data={}){
 if(!room)return Promise.resolve()
 return api('send',{signal:{type,from:room.peerId,...data}})
}
function disconnect(){
 const prev=link
 link=null;senders={};channel=null;epoch=null
 prev?.close()
 $('#remote').srcObject=null
 toggle('.play',false)
 toggle('#theirName',false)
 toggle('#other',true)
 txt('#other span','Waiting for the other participant')
 buttons()
 if(room)status('Waiting for '+partner)
}
function renderRemote(){
 $('#remote').play().then(()=>toggle('.play',false)).catch(()=>toggle('.play',true))
}
on('.play',renderRemote)
function connect(key,to,pq=false){
 disconnect()
 status('Connecting…')
 epoch=key
 const pc=link=new RTCPeerConnection({iceServers:room.iceServers||[],...(pq?E2E.config(true):{})})
 pc.pq=pq
 pc.other=to
 pc.created=Date.now()
 pc.queue=[]
 // Ensure the description reaches signaling before trickling candidates.
 pc.pendingIce=[]
 pc.trickle=candidate=>{ if(pc===link)signal('candidate',{to,key,candidate}).catch(()=>{}) }
 pc.flushIce=()=>{pc.pendingIce.forEach(pc.trickle);pc.pendingIce=null}
 pc.onicecandidate=e=>{
  if(!e.candidate||pc!==link)return
  if(pc.pendingIce)pc.pendingIce.push(e.candidate.toJSON())
  else pc.trickle(e.candidate.toJSON())
 }
 pc.onconnectionstatechange=()=>{
  if(pc!==link)return
  if(pc.connectionState==='connected'){
   status('Connected');toggle('#theirName',true)
   txt('#theirName',partner)
  }
  if(pc.connectionState==='disconnected'){pc.created=Date.now();status('Reconnecting…')}
  if(pc.connectionState==='failed')disconnect()
 }
 const remote=new MediaStream()
 pc.ontrack=({track})=>{
  if(pc!==link)return
  remote.addTrack(track)
  $('#remote').srcObject=remote
  renderRemote()
 }
 if(room.role==='host')bind(pc.createDataChannel('meeting'))
 else pc.ondatachannel=e=>{if(link===pc)bind(e.channel)}
 return pc
}
function tracks(pc,offer){
 for(const [kind,track] of [['audio',audio],['video',screen||video]]){
  const t=offer?pc.addTransceiver(kind,{direction:'sendrecv'}):pc.getTransceivers().find(t=>t.receiver.track.kind===kind)
  t.direction='sendrecv'
  senders[kind]=t.sender
  if(pc.pq)E2E.protect(t,kind)
 }
 return sync()
}
async function receive(s){
 if(!s?.from||s.from===room.peerId||(s.to&&s.to!==room.peerId))return
 const host=room.role==='host',to=s.from
 if(s.type==='hello'){
  if(host)await signal('hello',{to})
  else{
   if(E2E&&!keypair)keypair=E2E.keypair()
   await signal('welcome',{to,...(keypair?{pq:keypair.publicKey}:{})})
  }
  return
 }
 if(!s.to)return
 if(host&&s.type==='welcome'){
  if(link?.other===to&&link.connectionState!=='failed'&&link.connectionState!=='disconnected')return
  let secure=null
  if(E2E&&typeof s.pq==='string'&&s.pq.length<4000){try{const r=E2E.encapsulate(s.pq);secure={ct:r.cipherText,secret:r.secret,base:2+2*Math.floor(Math.random()*120)}}catch{}}
  const key=crypto.randomUUID(),pc=connect(key,to,!!secure)
  if(secure)pc.sendId=await useKeys(secure.secret,key,secure.base,true)
  await tracks(pc,true)
  await pc.setLocalDescription(await pc.createOffer())
  if(pc===link)await signal('offer',{to,key,sdp:pc.localDescription,...(secure?{pqct:secure.ct,pqid:secure.base}:{})})
  pc.flushIce()
  return
 }
 if(!host&&s.type==='offer'&&s.key!==epoch){
  let secret=null
  if(keypair&&typeof s.pqct==='string'&&Number.isInteger(s.pqid)&&s.pqid>=2&&s.pqid<=242&&s.pqid%2===0){try{secret=E2E.decapsulate(s.pqct,keypair.secretKey)}catch{}}
  const pc=connect(s.key,to,!!secret)
  if(secret)pc.sendId=await useKeys(secret,s.key,s.pqid,false)
  await pc.setRemoteDescription(s.sdp)
  await tracks(pc,false)
  await pc.setLocalDescription(await pc.createAnswer())
  if(pc===link)await signal('answer',{to,key:s.key,sdp:pc.localDescription})
  pc.flushIce()
  return
 }
 if(!link||s.key!==epoch||to!==link.other)return
 const pc=link
 if(host&&s.type==='answer'&&!pc.remoteDescription){
  await pc.setRemoteDescription(s.sdp)
  for(const c of pc.queue)await pc.addIceCandidate(c).catch(()=>{})
  pc.queue=[]
 }
 if(s.type==='candidate'){
  if(pc.remoteDescription)await pc.addIceCandidate(s.candidate).catch(()=>{})
  else pc.queue.push(s.candidate)
 }
}
function time(){
 if(!room)return
 const sec=Math.floor((Date.now()-started)/1000)
 txt('#clock',String(Math.floor(sec/60)).padStart(2,'0')+':'+String(sec%60).padStart(2,'0'))
 const remaining=room.end+15*60000-Date.now()
 if(remaining<=0)leave('The scheduled meeting has ended.')
 else if(remaining<=5*60000 && !room.warned){room.warned=true;notice('This room will close in less than five minutes.')}
}
async function poll(session){
 if(room!==session)return
 try{
  const result=await api('poll',{after})
  if(room!==session)return
  window.M4BTranscript?.state(result.transcribing)
  if(result.partner&&result.partner!==partner){partner=result.partner;if(room.open&&room.role==='host')txt('#meeting','Meeting with '+partner);if(!link)status('Waiting for '+partner);else if(link.connectionState==='connected')txt('#theirName',partner)}
  if(!result.online&&link)disconnect()
  for(const msg of result.messages){
   if(room!==session)return
   if(msg.id<=after)continue
   after=msg.id
   if(result.online)await receive(msg.signal)
  }
  if(room!==session)return
  if(link&&link.connectionState!=='connected'&&Date.now()-link.created>25000){
   disconnect()
   notice('Connection interrupted. Trying again…')
  }
  if(!link&&Date.now()-lastHello>5000){
   lastHello=Date.now()
   await signal('hello')
  }
  if(retry&&link?.connectionState==='connected')status('Connected')
  retry=0
 }catch(e){
  if(room!==session)return
  if([400,401,403,404,409,410].includes(e.status)){leave(e.message);return}
  retry=Math.min(retry+1,4)
  if(retry>1)status('Reconnecting…')
 }
 if(room===session)loop=setTimeout(()=>poll(session),retry?retry*1800:link?.connectionState==='connected'?3800:950)
}
function leave(message='Meeting left.'){
 const old=room
 const peerId=old?.peerId
 room=null;mediaVersion++
 window.M4BTranscript?.detach()
 clearInterval(interval);clearTimeout(loop)
 if(old)fetch(endpoint+'leave',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,peerId}),keepalive:true}).catch(()=>{})
 for(const track of [screen,audio,video])track?.stop()
 screen=video=audio=null
 $('#local').srcObject=null
 disconnect();chat(false)
 $('#messages').replaceChildren()
 $('#panel input').value=''
 $('#app').classList.remove('active')
 txt('h1','Meeting closed.')
 txt('#intro p',message)
 txt('#join','Rejoin meeting')
 txt('#meeting','Device check')
 txt('#clock','')
 toggle('#intro',true);toggle('#intro a',true)
 status('Disconnected')
 buttons()
}
async function join(){
 if(!token||joining||room)return
 joining=true
 const v=mediaVersion
 $('#join').disabled=true
 status('Checking invite…')
 try{
  const nickname=$('#nickLabel').hidden?'':$('#nick').value.trim()
  if(!$('#nickLabel').hidden&&!nickname){status('Before joining');txt('#intro p','Enter the nickname others will see.');$('#nick').focus();return}
  if(nickname)try{localStorage.setItem('m4b-name',nickname)}catch{}
  await Promise.race([e2eReady,new Promise(r=>setTimeout(r,4000))])
  if(E2E&&!keypair)keypair=E2E.keypair()
  const session=await api('join',nickname?{name:nickname}:{})
  if(v!==mediaVersion)return
  room=session
  partner=(room.role==='host'?room.name:room.hostName)||'Guest'
  window.M4BTranscript?.attach({host:room.role==='host',transcribing:room.transcribing,send:(path,body)=>api(path,body),mic:()=>!!audio&&audio.enabled&&audio.readyState==='live'})
  started=Date.now()
  after=retry=lastHello=0
  $('#app').classList.add('active')
  txt('#meeting',room.title||'Private meeting')
  status('Waiting for '+partner)
  toggle('#intro',false)
  buttons()
  interval=setInterval(time,1000)
  time()
  await poll(session)
 }catch(e){
  status('Not connected')
  txt('#intro p',e.status?e.message:'Could not open this room. Check the connection and try again.')
  toggle('#intro a',true)
 }finally{
  joining=false
  $('#join').disabled=false
 }
}
// Rooms started without an account ask the guest for a nickname.
if(new URLSearchParams(location.search).has('open')){toggle('#nickLabel',true);try{$('#nick').value=localStorage.getItem('m4b-name')||''}catch{}}
on('#join',join)
on('#leave',()=>leave('The camera and microphone are off. Rejoin while the meeting is still open.'))
window.addEventListener('pagehide',()=>leave('Rejoin to restore the call.'))
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('dialog').open)chat(false)})
buttons()
if(!token||!window.RTCPeerConnection||!window.isSecureContext){
 status('Unavailable')
 txt('h1',token?'Use a supported browser.':'Invite required.')
 txt('#intro p',token?'Open the private link in a current browser using HTTPS.':'Open the complete meeting link found in the invitation.')
 toggle('#join',false);toggle('#enable',false);toggle('#tools',false);toggle('#intro a',true)
}
})()

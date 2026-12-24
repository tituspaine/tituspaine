// Orendrix live rooms · independent publishing and receiving peer connections.
;(() => {
'use strict'
const $=id=>document.getElementById(id)
const style=document.createElement('style')
style.textContent=`
@font-face{font-family:Text;src:url(/coaching/text.woff2) format('woff2');font-weight:100 900;font-display:swap}
@font-face{font-family:Reader;src:url(/coaching/display.woff2) format('woff2');font-display:swap}
:root{color-scheme:dark;--ink:#171411;--card:#221e1b;--cream:#fff9ed;--dim:#c6bdb4;--line:#443c34;--accent:#efac80}
*{box-sizing:border-box}body{margin:0;font:16px/1.5 Text,sans-serif;color:var(--cream);background:var(--ink)}[hidden]{display:none!important}h1,h2,p{margin:0}
input,button{color:inherit;font:inherit;border:1px solid var(--line);background:#302a25;border-radius:9px;padding:10px 15px}
input{background:#151311;min-width:0}button{cursor:pointer;font-weight:580;transition:background .15s}button:hover{background:#493e35}button:disabled{opacity:.55;cursor:wait}button:focus-visible,input:focus-visible{outline:2px solid var(--accent);outline-offset:3px}
button.hot{background:var(--accent);color:#2b1b12;border-color:transparent}button.hot:hover{background:#ffbe93}
#foyer{min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:24px}#door{width:min(100%,450px);margin:auto}
.brand{font-size:13px;letter-spacing:.19em;text-transform:uppercase;display:flex;align-items:center;gap:10px;font-weight:700;color:var(--accent)}.brand:before{content:'';width:19px;height:19px;display:block;border:1px solid currentColor;border-radius:100% 10% 100% 10%;transform:rotate(-20deg);box-shadow:inset 0 0 0 4px var(--ink),inset 0 0 0 5px currentColor}
h1{font:400 clamp(44px,8vw,67px)/1 Reader,serif;margin:46px 0 14px;letter-spacing:-.04em}#door p{color:var(--dim);max-width:39ch}#door label{display:block;margin-top:28px;font-size:15px}#door input,#door button{display:block;width:100%;padding:15px 16px;margin:8px 0 15px}#door #problem{color:#ffc9b5}#door .home{color:var(--dim);font-size:14px;text-decoration:underline;text-underline-offset:3px}
#room{display:flex;flex-direction:column;gap:14px;height:100vh;height:100dvh;padding:12px clamp(14px,2vw,32px) max(14px,env(safe-area-inset-bottom))}
header,nav,.bar,.member,.tabs,#compose{display:flex;align-items:center;gap:10px}
header{gap:18px;min-height:46px}header .brand{padding-right:18px;border-right:1px solid var(--line)}header h2{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:18px;font-weight:550}
#clock{color:var(--dim);font-variant-numeric:tabular-nums;font-size:14px}
main{flex:1;min-height:0;display:flex;gap:14px;position:relative}
#stage{flex:1;min-width:0;position:relative;background:radial-gradient(ellipse at center,#352c25,#211e1a);border-radius:15px;overflow:hidden;display:grid;place-items:center}
#empty{text-align:center;max-width:90%;padding:12px;overflow-wrap:anywhere}#empty h2{font:400 clamp(30px,4.2vw,68px)/1.04 Reader,serif;letter-spacing:-.035em}
#empty p{margin-top:15px;color:var(--dim)}#stage video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#0e0d0c}
.bar{position:absolute;bottom:0;left:0;right:0;padding:16px;justify-content:space-between;background:linear-gradient(transparent,#111a);font-size:14px}#caption{background:#171411cf;padding:6px 12px;border-radius:6px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}#sound{position:absolute;top:20px}
aside{display:flex;flex-direction:column;min-height:0;border:1px solid var(--line);background:var(--card);border-radius:14px;width:clamp(300px,27vw,425px);padding:14px}
.tabs{gap:0;border-bottom:1px solid var(--line)}.tabs button{flex:1;background:none;border:0;border-radius:0;color:var(--dim);border-bottom:2px solid transparent}.tabs button[aria-pressed=true]{color:var(--accent);border-color:var(--accent)}#dismiss{flex:0;font-size:23px;line-height:1}
#messages,#roster{flex:1;overflow:auto;overflow-wrap:anywhere;padding:12px 1px;scrollbar-width:thin}#messages div{padding:8px 3px}#messages strong{font-size:14px;color:var(--accent)}#messages p{white-space:pre-wrap}.quiet{color:var(--dim);font-size:15px;margin:15px 4px}
#compose input{flex:1}#compose button,.member button{padding:10px 13px}.member{padding:12px 2px;border-bottom:1px solid var(--line)}.member div{flex:1;min-width:0}.member small{display:block;color:var(--accent)}.member button{font-size:14px}
nav{justify-content:center;flex-wrap:wrap;gap:9px}nav button{min-height:47px;display:flex;align-items:center;justify-content:center;gap:9px;font-size:15px}nav button[aria-pressed=true]{color:var(--accent);border-color:var(--accent)}#exit{background:#6a2a22;color:#ffede6;border-color:#9a4033}#exit:hover{background:#993d30}svg{width:20px;height:20px;flex:none;fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round;stroke-linejoin:round}
#notice{position:absolute;top:17px;left:50%;transform:translateX(-50%);z-index:3;border-radius:9px;padding:10px 15px;color:#281d15;background:#f9d9ba;max-width:92%;width:max-content;font-size:15px;pointer-events:none;box-shadow:0 8px 40px #0002}
@media(max-width:860px){aside{position:absolute;inset:0 0 0 auto;width:min(100%,380px);z-index:2}header .brand{font-size:11px}nav button{font-size:14px;padding:9px 13px}}
@media(max-width:620px){#room{gap:9px;padding:9px 10px max(10px,env(safe-area-inset-bottom))}header{gap:11px}header .brand{font-size:0;gap:0;border:0;padding:0}header h2{font-size:16px}#clock{font-size:12px}nav{display:grid;grid-template-columns:repeat(3,1fr);gap:7px}nav button{flex-direction:column;font-size:13px;line-height:1.2;gap:5px;padding:8px 2px}aside{width:100%;padding:10px}.bar{padding:11px;flex-wrap:wrap}#empty{max-width:95%}.tabs button{padding:8px}.member{font-size:15px}}
@media(max-width:620px) and (min-height:501px){nav:has(#hand:not([hidden])){grid-template-columns:repeat(4,1fr)}nav:has(#hand:not([hidden])):has(#mic:not([hidden])){grid-template-columns:repeat(3,1fr)}nav:has(#hand:not([hidden])):has(#mic:not([hidden])) #exit{grid-column:span 2}}
@media(max-height:500px){#room{gap:5px;padding-block:3px}header{min-height:30px}nav{display:flex;flex-wrap:nowrap}nav button{flex-direction:row;padding:5px 10px;min-height:39px}nav svg{display:none}#compose input,#compose button{padding-block:6px}.tabs button{padding-block:4px}aside{padding:6px}}
`
document.head.append(style)
const icons={
 mic:'M9 5a3 3 0 1 1 6 0v7a3 3 0 1 1-6 0z M5 10v2a7 7 0 0 0 14 0v-2 M12 19v3',
 cam:'M2 6h13v12H2z M15 10l7-4v12l-7-4',
 screen:'M3 4h18v13H3z M8 21h8 M12 17v4',
 hand:'M7 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-7a1.5 1.5 0 0 1 3 0v8-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-13 4l-4-7q0-4 3-1l2 3Z',
 people:'M10 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8M2 20a8 7 0 0 1 16 0M17 4a3 3 0 0 1 0 6 M19 14q3 1 3 5',
 chat:'M3 4h18v13H9l-6 4z M7 9h10 M7 13h6',
 exit:'M4 8h16M4 16h16M7 5l-3 3 3 3M17 13l3 3-3 3'
}
const control=(id,label)=>'<button id="'+id+'"><svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[id]+'"/></svg><span>'+label+'</span></button>'
document.body.innerHTML=`
<section id="foyer"><form id="door">
 <div class="brand">Meet4Biz</div><h1>Join the room.</h1>
 <p>Everyone in the room can see this name. The microphone and camera stay off until enabled.</p>
 <label>Your name<input id="name" required autocomplete="nickname" maxlength="50" placeholder="The name others will see"></label>
 <button class="hot" id="enter">Join meeting</button><p id="problem" role="alert"></p>
 <a class="home" href="/">Back to Meet4Biz</a>
</form></section>
<section hidden id="room">
 <header><div class="brand">Meet4Biz</div><h2 id="title"></h2><span id="clock"></span></header>
 <main>
  <section id="stage" aria-label="Live stage">
   <div id="empty"><h2 id="standby"></h2><p id="hint"></p></div>
   <video id="video" autoplay muted playsinline hidden></video>
   <audio id="presenter" autoplay></audio><audio id="participant" autoplay></audio>
   <button id="sound" hidden class="hot">Enable sound</button>
   <div class="bar"><span id="caption"></span><button id="expand">Full screen</button></div>
  </section>
  <aside hidden id="side">
   <div class="tabs"><button id="showChat">Chat</button><button id="showPeople">People</button><button id="dismiss" aria-label="Close panel">×</button></div>
   <div id="roster" hidden></div><div id="messages" role="log" aria-label="Group chat"></div>
   <form id="compose"><input id="message" required maxlength="400" aria-label="Message to everyone" placeholder="Message everyone" autocomplete="off"><button class="hot">Send</button></form>
  </aside>
  <div id="notice" hidden role="status"></div>
 </main>
 <nav aria-label="Meeting controls">${control('mic','Start mic')}${control('cam','Camera')}${control('screen','Share screen')}${control('hand','Raise hand')}${control('people','People')}${control('chat','Chat')}${control('exit','Leave')}</nav>
</section>`
const token=location.hash.slice(1)
const set=(id,text)=>{$(id).textContent=text}
const label=(id,text,active)=>{$(id).querySelector('span').textContent=text;$(id).setAttribute('aria-pressed',String(!!active))}
let device=crypto.randomUUID()
try{
 device=localStorage.getItem('ox-device')||device
 localStorage.setItem('ox-device',device)
}catch{}
let me=null,room={},timer,alertTimer,panel='',countUnread=0,lastChat=0,epoch=0,rosterKey='',chatKey='',pollFailures=0
const isHost=()=>me?.role==='host',canSpeak=()=>me&&(isHost()||me.id===room.speaker)
function notify(msg){
 set('notice',msg)
 $('notice').hidden=false
 clearTimeout(alertTimer)
 alertTimer=setTimeout(()=>$('notice').hidden=true,5200)
}
async function api(action,data={}){
 const ctl=new AbortController(),timeout=setTimeout(()=>ctl.abort(),18000)
 try{
  const res=await fetch('/api/coach/group/'+action,{method:'POST',cache:'no-store',signal:ctl.signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({token,id:me?.id,device,...data})})
  const result=await res.json().catch(()=>null)
  if(!res.ok||!result||result.error||result.errorCode)throw Object.assign(new Error(result?.error||'The connection was interrupted.'),{status:res.status})
  return result
 }finally{clearTimeout(timeout)}
}
const sfu=(path,body,method='POST')=>api('sfu',{path,method,body})
// Post-quantum call encryption, always on. The host makes a room key; each person gets it sealed to their own
// X-Wing (ML-KEM-768 + X25519) public key, so the meeting server only ever carries sealed keys. See coaching/e2ee.js.
let E2E=null
const e2eReady=window.M4BE2EE?.enabled?window.M4BE2EE.selfTest().then(ok=>{if(ok)E2E=window.M4BE2EE}).catch(()=>{}):Promise.resolve()
const sealedRoom=()=>!!(E2E&&room.sealed)
let keypair=null,roomKey=null
const readable=new Map()
async function hostRoomKey(){
 const name='m4b-room:'+token.slice(0,16)
 let saved=null
 try{saved=JSON.parse(sessionStorage.getItem(name))}catch{}
 if(!Number.isInteger(saved?.id)||typeof saved?.raw!=='string'){saved={id:1+Math.floor(Math.random()*250),raw:E2E.b64(crypto.getRandomValues(new Uint8Array(32)))};try{sessionStorage.setItem(name,JSON.stringify(saved))}catch{}}
 roomKey={id:saved.id,raw:E2E.unb64(saved.raw)}
 await E2E.useKeys([roomKey],roomKey.id)
}
async function keys(fresh){
 if(!E2E)return
 if(isHost()){
  for(const m of fresh.needKey||[]){
   try{await api('envelope',{member:m.id,keyId:roomKey.id,env:await E2E.wrap(m.pq,roomKey.raw,'meet4biz room key '+m.id)})}catch{}
  }
  return
 }
 const e=fresh.envelope
 if(e&&roomKey?.id!==e.keyId){
  try{roomKey={id:e.keyId,raw:await E2E.unwrap(e.env,keypair.secretKey,'meet4biz room key '+me.id)};await E2E.useKeys([roomKey],roomKey.id);chatKey=''}catch{}
 }
}
function shown(m){
 if(!m.text.startsWith('e1:'))return m.text
 if(readable.has(m.id))return readable.get(m.id)
 if(roomKey&&E2E)E2E.open(m.text.slice(3)).then(t=>{readable.set(m.id,t);chatKey='';render()}).catch(()=>readable.set(m.id,'Encrypted message'))
 return 'Encrypted message'
}
function peer(){
 const pc=new RTCPeerConnection({iceServers:me.iceServers?.length?me.iceServers:[{urls:'stun:stun.cloudflare.com:3478'}],...(sealedRoom()||E2E&&isHost()?E2E.config(true):{})})
 return pc
}
function waitFor(pc,event,check,ms,optional=false){
 return new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>done(optional),ms)
  const done=ok=>{clearTimeout(timeout);pc.removeEventListener(event,test);ok?resolve():reject(Error('Media connection timed out.'))}
  const test=()=>{if(check())done(true);else if(['closed','failed'].includes(pc.connectionState))done(false)}
  pc.addEventListener(event,test)
  test()
 })
}
const gather=pc=>waitFor(pc,'icegatheringstatechange',()=>pc.iceGatheringState==='complete',3200,true)
const connected=pc=>waitFor(pc,'connectionstatechange',()=>pc.connectionState==='connected',18000)
function checkResponse(r,n){
 if(!r.sessionDescription||r.tracks?.length!==n||r.tracks.some(t=>t.errorCode!=null||t.mid==null))throw Error('Media transport is unavailable.')
}
function monitor(pc,fail){
 let check
 pc.onconnectionstatechange=()=>{
  clearTimeout(check)
  if(pc.connectionState==='failed')fail()
  if(pc.connectionState==='disconnected')check=setTimeout(()=>{if(pc.connectionState==='disconnected')fail()},9000)
 }
}
let audio=null,video=null,screen=false,pub=null,revision=0
function preview(){
 if(!isHost())return
 $('video').srcObject=video?new MediaStream([video]):null
 $('video').hidden=!video
}
function updateControls(){
 $('mic').hidden=!canSpeak()
 $('cam').hidden=$('screen').hidden=!isHost()
 $('screen').hidden||=!navigator.mediaDevices?.getDisplayMedia
 $('hand').hidden=isHost()
 label('mic',audio?.enabled?'Mute':'Start mic',audio?.enabled)
 label('cam',video&&!screen?'Stop camera':'Camera',video&&!screen)
 label('screen',screen?'Stop sharing':'Share screen',screen)
 const raised=room.people?.find(p=>p.id===me.id)?.hand
 label('hand',raised?'Lower hand':'Raise hand',raised)
 const hands=room.people?.filter(p=>p.hand).length||0
 label('people',hands&&isHost()?hands+' raised':'People '+(room.people?.length||1),panel==='people')
 label('chat',countUnread?'Chat '+countUnread:'Chat',panel==='chat')
}
function stopPublication(){
 revision++
 const old=pub
 pub=null
 if(old){
  old.pc.close()
  if(old.sessionId&&me)api('publish',{sessionId:old.sessionId,tracks:[]}).catch(()=>{})
 }
}
function dropLocal(){
 stopPublication()
 audio?.stop();video?.stop()
 audio=video=null;screen=false
 preview()
}
async function publish(){
 const available=[video,audio].filter(Boolean)
 if(!available.length){stopPublication();updateControls();return}
 const previous=pub
 if(previous?.ready&&available.length===previous.senders.length&&previous.senders.every(s=>available.some(t=>t.kind===s.kind))){
  try{
   for(const s of previous.senders)await s.tx.sender.replaceTrack(available.find(t=>t.kind===s.kind))
   return
  }catch{}
 }
 const rev=++revision
 previous?.pc.close()
 const pc=peer()
 const current=pub={pc,senders:[],ready:false}
 const active=()=>rev===revision&&me
 const guard=()=>{if(!active())throw Error('Cancelled')}
 const failure=()=>{
  if(!active())return
  dropLocal();updateControls();notify('Broadcast interrupted. Start the microphone or camera to retry.')
 }
 try{
  const entries=available.map(t=>{
   const maxBitrate=t.kind==='video'?535000:30000
   const tx=pc.addTransceiver(t,{direction:'sendonly',sendEncodings:[{maxBitrate}]})
   if(sealedRoom()||E2E&&isHost())E2E.protect(tx,t.kind)
   return {tx,kind:t.kind,maxBitrate,trackName:crypto.randomUUID()}
  })
  current.senders=entries
  await pc.setLocalDescription(await pc.createOffer())
  await gather(pc)
  guard()
  const {sessionId}=await sfu('/sessions/new')
  guard()
  current.sessionId=sessionId
  const result=await sfu('/sessions/'+sessionId+'/tracks/new',{sessionDescription:pc.localDescription,tracks:entries.map(e=>({location:'local',mid:e.tx.mid,trackName:e.trackName}))})
  checkResponse(result,entries.length)
  guard()
  await pc.setRemoteDescription(result.sessionDescription)
  for(const e of entries){
   const params=e.tx.sender.getParameters()
   if(params.encodings?.length){
    for(const encoding of params.encodings)encoding.maxBitrate=e.maxBitrate
    await e.tx.sender.setParameters(params)
   }
  }
  await connected(pc)
  guard()
  await api('publish',{sessionId,tracks:entries.map(({kind,trackName})=>({kind,trackName}))})
  guard()
  current.ready=true
  monitor(pc,failure)
  notify('Broadcast connected.')
 }catch{pc.close();failure()}
}
async function input(kind){
 if(!canSpeak()||(!isHost()&&kind!=='mic'))return
 const call=me
 const button=$(kind)
 button.disabled=true
 try{
  if(kind==='mic'){
   if(audio){audio.enabled=!audio.enabled;updateControls();return}
   const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
   const t=stream.getAudioTracks()[0]
   if(call!==me||!canSpeak()){t.stop();return}
   audio=t
   t.onended=()=>{if(audio===t){audio=null;updateControls();publish()}}
  }else if(video&&screen===(kind==='screen')){
   video.stop();video=null;screen=false
  }else{
   const shared=kind==='screen'
   const stream=shared?await navigator.mediaDevices.getDisplayMedia({video:{frameRate:{ideal:8,max:12}},audio:false}):await navigator.mediaDevices.getUserMedia({video:{width:{ideal:960},height:{ideal:540},frameRate:{ideal:20,max:24}},audio:false})
   const t=stream.getVideoTracks()[0]
   if(call!==me||!isHost()){t.stop();return}
   video?.stop();video=t;screen=shared
   if(shared&&'contentHint' in t)t.contentHint='detail'
   t.onended=()=>{if(video===t){video=null;screen=false;preview();updateControls();publish()}}
  }
  preview();updateControls()
  await publish()
 }catch{
  notify(kind==='screen'?'Screen sharing was not started.':'Check browser permissions and try again.')
 }finally{button.disabled=false}
}
for(const kind of ['mic','cam','screen'])$(kind).onclick=()=>input(kind)
const incoming={}
function sound(el){
 if(!el.srcObject)return
 el.play().catch(()=>{if(el.srcObject)$('sound').hidden=false})
}
$('sound').onclick=()=>{
 $('sound').hidden=true
 sound($('presenter'));sound($('participant'))
}
function closeSub(slot){
 if(!incoming[slot])return
 incoming[slot].pc.close()
 delete incoming[slot]
 $(slot).srcObject=null
 if(slot==='presenter'&&!isHost()){
  $('video').srcObject=null;$('video').hidden=true
 }
}
async function receive(slot,p){
 const tracks=p?.tracks||[]
 const src=p?.sessionId&&p.id!==me.id&&tracks.length?p.sessionId+':'+tracks.map(t=>t.trackName).join(','):''
 if(incoming[slot]?.src===src)return
 closeSub(slot)
 if(!src)return
 const pc=peer()
 incoming[slot]={pc,src}
 const guard=()=>{if(incoming[slot]?.pc!==pc)throw Error('Cancelled')}
 const failed=()=>{
  if(incoming[slot]?.pc!==pc)return
  closeSub(slot)
  notify('Reconnecting the live stream…')
 }
 try{
  const {sessionId}=await sfu('/sessions/new')
  guard()
  const request=tracks.map(t=>({location:'remote',sessionId:p.sessionId,trackName:t.trackName}))
  const result=await sfu('/sessions/'+sessionId+'/tracks/new',{tracks:request})
  guard();checkResponse(result,tracks.length)
  const mids=new Set(result.tracks.map(t=>String(t.mid)))
  pc.ontrack=({track,transceiver})=>{
   if(incoming[slot]?.pc!==pc||!mids.has(String(transceiver.mid)))return
   if(sealedRoom())E2E.protectReceiver(transceiver.receiver,track.kind)
   const el=track.kind==='video'?$('video'):$(slot)
   el.srcObject=new MediaStream([track])
   if(track.kind==='video')el.hidden=false
   sound(el)
   track.onended=failed
  }
  await pc.setRemoteDescription(result.sessionDescription)
  await pc.setLocalDescription(await pc.createAnswer())
  await gather(pc)
  guard()
  await sfu('/sessions/'+sessionId+'/renegotiate',{sessionDescription:pc.localDescription},'PUT')
  await connected(pc)
  guard()
  monitor(pc,failed)
 }catch{failed()}
}
function tab(which){
 panel=which
 $('side').hidden=!panel
 if(which==='chat')countUnread=0
 $('showPeople').setAttribute('aria-pressed',String(panel==='people'))
 $('showChat').setAttribute('aria-pressed',String(panel==='chat'))
 $('messages').hidden=$('compose').hidden=panel!=='chat'
 $('roster').hidden=panel!=='people'
 if(which==='chat')$('messages').scrollTop=$('messages').scrollHeight
 updateControls()
}
$('dismiss').onclick=()=>tab('')
for(const k of ['people','chat']){
 $(k).onclick=()=>tab(panel===k?'':k)
 $('show'+k[0].toUpperCase()+k.slice(1)).onclick=()=>tab(k)
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&me&&panel)tab('')})
function node(type,text,cls){
 const e=document.createElement(type);e.textContent=text||''
 if(cls)e.className=cls
 return e
}
function render(){
 const people=room.people||[],chat=room.chat||[]
 const host=people.find(p=>p.role==='host'), speaker=people.find(p=>p.id===room.speaker)
 set('standby',host?.name||'Waiting for the host')
 set('hint',isHost()?'Start the camera or share a screen.':host?.tracks?.some(t=>t.kind==='video')?'Connecting to the live stage…':host?'The host’s camera is off.':'The session will appear here.')
 set('caption',(isHost()?'Host · '+(pub?.ready?'On stage':pub?'Connecting…':'Ready'):host?'Host · '+host.name:'Waiting')+(speaker?'  /  Speaker · '+speaker.name:''))
 set('clock','Ends '+new Date(me.end).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'}))
 receive('presenter',host)
 receive('participant',speaker)
 updateControls()
 const rk=JSON.stringify([people.map(p=>[p.id,p.name,p.hand]),room.speaker])
 if(rosterKey!==rk){
  rosterKey=rk
  const rows=people.slice().sort((a,b)=>Number(!!b.hand)-Number(!!a.hand)).map(p=>{
   const row=node('div','','member')
   const name=node('div',p.name+(p.id===me.id?' (you)':''))
   const talking=p.id===room.speaker
   name.append(node('small',p.role==='host'?'Host':talking?'Speaker':p.hand?'Hand raised':'Guest'))
   row.append(name)
   if(isHost()&&p.role!=='host'){
    const select=node('button',talking?'End turn':'Invite to speak')
    select.onclick=async()=>{
     select.disabled=true
     try{await api('speaker',{speaker:talking?null:p.id});refresh()}
     catch(e){notify(e.message)}
     finally{select.disabled=false}
    }
    row.append(select)
   }
   return row
  })
  $('roster').replaceChildren(...rows)
 }
 const ck=JSON.stringify(chat.map(m=>m.id))+readable.size
 if(ck!==chatKey){
  const el=$('messages')
  const end=el.scrollHeight-el.clientHeight-el.scrollTop<54
  if(panel!=='chat'&&chat.length&&chatKey&&chat.at(-1).id!==lastChat){
   countUnread+=chat.length-1-chat.findIndex(m=>m.id===lastChat)
  }
  chatKey=ck
  lastChat=chat.at(-1)?.id||0
  el.replaceChildren(...chat.map(m=>{
   const row=node('div')
   row.append(node('strong',m.name),node('p',shown(m)))
   return row
  }))
  if(!chat.length)el.append(node('p','Messages here are visible to the whole room.','quiet'))
  if(end)el.scrollTop=el.scrollHeight
  updateControls()
 }
}
$('compose').onsubmit=async e=>{
 e.preventDefault()
 const text=$('message').value.trim()
 if(!text||$('message').disabled)return
 $('message').disabled=true
 try{
  const seal=sealedRoom()||E2E&&isHost()
  if(seal&&!roomKey)throw Error('Securing the room. Try again in a moment.')
  await api('chat',{text:seal?'e1:'+await E2E.seal(roomKey.id,text):text});$('message').value='';refresh()
 }
 catch(err){notify(err.message)}
 finally{$('message').disabled=false;$('message').focus()}
}
$('hand').onclick=async()=>{
 $('hand').disabled=true
 try{await api('hand',{hand:!room.people?.find(p=>p.id===me.id)?.hand});refresh()}
 catch(e){notify(e.message)}
 finally{$('hand').disabled=false}
}
$('expand').hidden=!document.fullscreenEnabled
$('expand').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await $('stage').requestFullscreen()}
 catch{notify('Full screen is unavailable on this device.')}
}
document.addEventListener('fullscreenchange',()=>set('expand',document.fullscreenElement?'Exit full screen':'Full screen'))
let busy=false,again=false
function refresh(){
 clearTimeout(timer)
 if(busy){again=true;return}
 poll()
}
async function poll(){
 if(!me)return
 const marker=epoch
 busy=true
 try{
  const fresh=await api('state',isHost()&&roomKey?{keyId:roomKey.id}:{})
  if(marker!==epoch)return
  await keys(fresh)
  if(marker!==epoch)return
  const couldSpeak=canSpeak()
  if(fresh.sealed&&!E2E&&!room.warnedSeal){notify('This room is post-quantum encrypted, but this browser couldn’t confirm it can open it. If video doesn’t show, use a current Safari, Chrome, Edge or Firefox.')}
  fresh.warnedSeal=room.warnedSeal||fresh.sealed&&!E2E
  room=fresh
  pollFailures=0
  window.M4BTranscript?.state(fresh.transcribing)
  if(couldSpeak&&!canSpeak()){dropLocal();notify('Your turn has ended.')}
  if(!couldSpeak&&canSpeak())notify('The host invited you to speak. Select Start mic when ready.')
  render()
 }catch(e){
  if(marker!==epoch)return
  pollFailures++
  if([401,403,404,409,410].includes(e.status)||pollFailures>5){leave(e.message);return}
  notify('Reconnecting to the room…')
 }finally{
  if(marker===epoch){
   busy=false
   timer=setTimeout(refresh,again?100:Math.min(11000,2900+pollFailures*2000+Math.random()*680))
   again=false
  }
 }
}
function leave(reason=''){
 if(!me)return
 epoch++;clearTimeout(timer);busy=again=false
 const previous=me
 me=null
 window.M4BTranscript?.detach()
 dropLocal()
 closeSub('presenter');closeSub('participant')
 $('video').srcObject=null;$('video').hidden=true
 room={};lastChat=countUnread=pollFailures=0;rosterKey=chatKey=panel=''
 $('messages').replaceChildren();$('roster').replaceChildren();$('message').value=''
 $('notice').hidden=$('sound').hidden=$('room').hidden=true
 $('foyer').hidden=false
 set('problem',reason||'You left the room.')
 set('enter','Rejoin meeting')
 fetch('/api/coach/group/leave',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,id:previous.id,device}),keepalive:true}).catch(()=>{})
}
$('exit').onclick=()=>leave()
window.addEventListener('pagehide',()=>leave())
$('door').onsubmit=async e=>{
 e.preventDefault()
 const name=$('name').value.trim()
 try{if(name)localStorage.setItem('m4b-name',name)}catch{}
 if(!name){set('problem','Enter a display name.');return}
 $('enter').disabled=true
 set('problem','Connecting…')
 await Promise.race([e2eReady,new Promise(r=>setTimeout(r,4000))])
 try{
  if(E2E){keypair||=E2E.keypair();await E2E.require()}
  const membership=await api('join',E2E?{name,pq:keypair.publicKey}:{name})
  epoch++
  me=membership
  roomKey=null;readable.clear()
  if(E2E&&me.role==='host')await hostRoomKey()
  window.M4BTranscript?.attach({host:me.role==='host',transcribing:me.transcribing,send:(path,body)=>api(path,body),mic:()=>!!audio&&audio.enabled&&audio.readyState==='live'&&canSpeak()})
  set('title',me.title)
  set('standby','Connecting…');set('hint','');set('caption','')
  $('foyer').hidden=true;$('room').hidden=false
  tab(window.innerWidth>860?'chat':'')
  refresh()
 }catch(err){set('problem',err.message||'Could not join this room.')}
 finally{$('enter').disabled=false}
}
try{$('name').value||=(new URLSearchParams(location.search).get('n')||'').slice(0,50)||localStorage.getItem('m4b-name')||''}catch{}
if(!token||!window.RTCPeerConnection){
 set('problem',token?'Open the invitation in a browser that supports video calls.':'Open the complete meeting link from the host.')
 $('enter').disabled=true
}
})()

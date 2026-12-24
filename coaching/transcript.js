'use strict';
// Meet4Biz call transcripts.
// Only the host can turn transcription on or off and download the transcript. While it is on, everyone in
// the call sees a notice. Each person's own browser turns only their own unmuted microphone into text and
// sends the finished lines to the meeting, so no audio is stored and Meet4Biz pays nothing for speech-to-text.
// The page calls attach() after joining, state() with every update and detach() on leaving.
;(()=>{
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 let call=null,on=false,rec=null,running=false,blocked=false,restartAt=0,bar=null
 const el=(tag,text,attrs={})=>{const e=document.createElement(tag);if(text)e.textContent=text;Object.assign(e,attrs);return e}
 // On phones the bar folds into a small pill at the top so it never covers the meeting name, chat or stage.
 // While transcription is on, the pill stays red for everyone. A tap opens the full notice and controls.
 let open=false
 function draw(){
  bar?.remove();bar=null
  if(!call)return
  const narrow=!!window.matchMedia?.('(max-width:700px)').matches
  const words=on?'● This call is being transcribed. '+(Speech&&!blocked?'What you say with your mic on is turned into text and shared with the host.':'Your browser can’t transcribe, so what you say won’t appear in the transcript.'):(call.host?'Transcript is off.':'')
  if(!words)return
  bar=el('div','',{role:'status'})
  bar.style.cssText='position:fixed;left:0;right:0;margin:0 auto;width:max-content;top:calc(env(safe-area-inset-top) + 10px);z-index:50;max-width:min(94vw,720px);display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;padding:'+(narrow&&!open?'5px 12px':'8px 12px')+';border-radius:'+(narrow&&!open?'999px':'12px')+';font:600 13px/1.35 system-ui,sans-serif;box-shadow:0 6px 24px #0006;'+(on?'background:#7d2418;color:#fff':'background:#2f2723;color:#f3e9e2')
  const style='border:1px solid #fff8;background:#0003;color:inherit;border-radius:8px;padding:6px 10px;font:inherit;cursor:pointer'
  if(narrow&&!open){
   const pill=el('button',on?'● Transcribing':'Transcript',{type:'button','aria-expanded':'false'})
   pill.style.cssText='border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:2px 0'
   pill.onclick=()=>{open=true;draw()}
   bar.append(pill);document.body.append(bar);return
  }
  bar.append(el('span',words))
  if(call.host){
   const toggle=el('button',on?'Stop transcript':'Start transcript',{type:'button'});toggle.style.cssText=style
   toggle.onclick=async()=>{toggle.disabled=true;try{const r=await call.send('transcribe',{on:!on});open=false;state(r.transcribing)}catch(e){toggle.textContent=e.message||'Try again'}finally{toggle.disabled=false}}
   const save=el('button','Download transcript',{type:'button'});save.style.cssText=style
   save.onclick=()=>download(save)
   bar.append(toggle,save)
  }
  if(narrow){const close=el('button','Close',{type:'button'});close.style.cssText=style;close.onclick=()=>{open=false;draw()};bar.append(close)}
  document.body.append(bar)
 }
 async function download(button){
  button.disabled=true
  try{
   const r=await call.send('transcript',{})
   const at=t=>new Date(t).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'})
   const text=[r.title,new Date(r.start).toLocaleString(),'',...r.lines.map(l=>'['+at(l.created)+'] '+l.name+': '+l.text)].join('\n')
   if(!r.lines.length)button.textContent='Nothing transcribed yet'
   const a=el('a','',{href:URL.createObjectURL(new Blob([text+'\n'],{type:'text/plain'})),download:(r.title||'meeting').replace(/[^\w -]+/g,'').trim().slice(0,60)+' transcript.txt'})
   document.body.append(a);a.click();a.remove()
   setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  }catch(e){button.textContent=e.message||'Try again'}
  finally{button.disabled=false}
 }
 function stop(){
  running=false
  if(rec){rec.onend=rec.onresult=rec.onerror=null;try{rec.abort()}catch{}}
  rec=null
 }
 function start(){
  if(Date.now()<restartAt)return
  rec=new Speech()
  rec.continuous=true;rec.interimResults=false;rec.lang=navigator.language||'en-US'
  rec.onresult=e=>{
   for(let i=e.resultIndex;i<e.results.length;i++){
    const text=e.results[i].isFinal&&e.results[i][0].transcript.trim()
    if(text&&call&&on)call.send('caption',{text:text.slice(0,600)}).catch(()=>{})
   }
  }
  rec.onerror=e=>{if(['not-allowed','service-not-allowed','language-not-supported'].includes(e.error)){blocked=true;draw()}}
  rec.onend=()=>{running=false;rec=null;restartAt=Date.now()+600;setTimeout(tick,700)}
  try{rec.start();running=true}catch{running=false;rec=null;restartAt=Date.now()+3000}
 }
 function tick(){
  const want=!!(call&&on&&Speech&&!blocked&&call.mic())
  if(want&&!running)start()
  else if(!want&&running)stop()
 }
 function state(flag){
  const was=on
  on=!!flag
  if(was!==on)draw()
  tick()
 }
 window.M4BTranscript={
  attach(options){call=options;on=!!options.transcribing;draw();tick()},
  state,
  detach(){stop();call=null;on=false;draw()}
 }
 setInterval(tick,1000)
 window.matchMedia?.('(max-width:700px)').addEventListener?.('change',()=>{open=false;draw()})
})()

'use strict'
const $=selector=>document.querySelector(selector)
const node=$('main'), modal=$('dialog'), sheet=$('#sheet')
const studio=location.hostname!=='meet4biz.com'&&location.pathname.startsWith('/studio')
const zone=Intl.DateTimeFormat().resolvedOptions().timeZone
const escapeHTML=v=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;').replaceAll('>','&gt;')
const dollars=v=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(v/100)
const day=v=>new Date(v).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})
const interest=v=>({'Private coaching':'One-on-one hour','Group training':'Group consultation'})[v]||v
const time=v=>new Date(v).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})
const stamp=v=>new Date(v-new Date(v).getTimezoneOffset()*60000).toISOString().slice(0,16)
function button(op,title,style='',id=''){
 return '<button type="button" class="'+style+'" data-op="'+op+'" data-id="'+escapeHTML(id)+'">'+escapeHTML(title)+'</button>'
}
function input(label,name,value='',attrs=''){
 return '<label>'+label+'<input name="'+name+'" value="'+escapeHTML(value)+'" '+attrs+'></label>'
}
let data,current,section='Calendar',selected=Date.now(),mail='',timer
function notify(text){
 const el=modal.open?$('#problem'):$('#notice')
 el.textContent=text;el.hidden=false
 if(modal.open)el.scrollIntoView({block:'nearest'})
 else{clearTimeout(timer);timer=setTimeout(()=>el.hidden=true,5500)}
}
function panel(title,content){
 sheet.innerHTML='<h2 id="heading">'+escapeHTML(title)+'</h2>'+content
 $('#problem').hidden=true
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
async function api(action,body){
 const response=await fetch('/api/coach/'+action,{cache:'no-store',...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
 const result=await response.json().catch(()=>({error:'Could not read the reply. Please try again.'}))
 if(!response.ok||result.error){
  if(response.status===401&&action!=='verify'){login();throw Error('Sign in to continue.')}
  throw Error(result.error||'Please try again.')
 }
 return result
}
function login(code=false){
 modal.close();sheet.innerHTML='';data=null;current=null;section='Calendar';selected=Date.now();$('#account').innerHTML=''
 node.innerHTML='<section class="login"><div class="kicker">'+(studio?'Titus Paine · Owner access':'Meet4Biz · Private meetings')+'</div><h1>'+
 (code?'Check your inbox':studio?'Coaching studio':'Host a video call')+'</h1><p>'+
 (code?'Enter the sign-in code sent to '+(studio?'the owner’s inbox':escapeHTML(mail))+'.':studio?'Sign in to manage the private calendar, invitations and payments.':'You don’t need an account to meet: <a href="/">start a meeting on the home page</a>. Sign in here only to schedule meetings ahead of time and send invitations by email. Paid rooms for 100 to 500 people cost $10 to $30 an hour, tax included.')+
 '</p><form id="'+(code?'verify':'code')+'">'+(code?input('Sign-in code','code','','required inputmode="numeric" autocomplete="one-time-code"'):studio?'':input('Host email','email',mail,'required type="email" autocomplete="email"'))+
 '<button class="primary">'+(code?'Sign in':'Email a sign-in code')+'</button>'+(code?button('reset','Back to sign-in'):'')+'</form></section>'
 if(code)$('[name=code]').focus()
}
function callRow(c){
 return '<div class="entry"><time><strong>'+day(c.start)+'</strong>'+time(c.start)+' – '+time(c.end)+'</time><div><h3>'+escapeHTML(c.title)+'</h3><p class="sub">'+escapeHTML([c.name,c.status,c.paid?dollars(c.paid)+' paid':c.price?dollars(c.price):'',c.invited?'Invited':''].filter(Boolean).join(' · '))+'</p></div>'+'<div class="tools">'+(c.status==='confirmed'&&c.guest?button('copy','Copy guest link','',c.id):'')+button('details','Manage','',c.id)+'</div></div>'
}
function rows(items,view,empty){
 return items.length?'<div>'+items.map(view).join('')+'</div>':'<p class="empty">'+empty+'</p>'
}
function shift(days){
 const d=new Date(selected);d.setDate(d.getDate()+days);return d.getTime()
}
function calendar(){
 const offset=(new Date(selected).getDay()+6)%7
 const active=data.calls.filter(c=>!['cancelled','expired','refunded','disputed','complete'].includes(c.status))
 const date=new Date(selected)
 let html='<div class="row"><h2 class="month">'+date.toLocaleDateString('en-US',{month:'long',year:'numeric'})+'</h2><div class="tools">'+button('prev','‹ Week')+button('today','Today')+button('next','Week ›')+'</div></div><div class="week">'
 for(let i=0;i<7;i++){
  const t=shift(i-offset),date=new Date(t)
  html+='<button data-op="date" data-id="'+t+'" aria-label="'+day(t)+'" aria-pressed="'+(i===offset)+'" class="'+(active.some(c=>day(c.start)===day(t))?'busy':'')+'"><span>'+date.toLocaleDateString('en-US',{weekday:'short'})+'</span><b>'+date.getDate()+'</b></button>'
 }
 html+='</div><div class="row"><small>'+day(selected)+' · '+escapeHTML(zone)+'</small>'+button('new','Add to this day')+'</div>'
 html+=rows(active.filter(c=>day(c.start)===day(selected)),callRow,'Nothing scheduled on this day.')
 html+='<h3 class="key">Upcoming on other days</h3>'+rows(active.filter(c=>c.end>Date.now()&&day(c.start)!==day(selected)),callRow,'No other meetings coming up.')
 return html
}
function render(){
 const tabs=studio?['Calendar','Sessions','Requests','Clients','Income']:['Calendar','Sessions','Payments']
 $('#account').innerHTML='<small>'+escapeHTML(data.email)+'</small>'+button('reload','Refresh')+button('logout','Sign out')
 node.innerHTML='<div class="row"><div><div class="kicker">'+(studio?'Coaching studio':'Meet4Biz · Host')+'</div><h1>'+section+'</h1></div>'+'<div class="tools">'+button('new','Schedule')+button('now','Start now','primary')+'</div></div>'+(data.free?'<p class="sub">Free one-on-one calls have no time limit. Free group time this month: '+(data.free.groupMinutesUsed/60)+' of 10 hours used'+(data.free.groupPaused?'. Free group rooms are paused until next month.':'.')+'</p>':'')+'<nav>'+tabs.map(tab=>'<button data-op="tab" data-id="'+tab+'" aria-pressed="'+(section===tab)+'">'+tab+'</button>').join('')+'</nav><div id="view"></div>'
 const view=$('#view')
 if(section==='Calendar')view.innerHTML=calendar()
 else if(section==='Requests')view.innerHTML=rows(data.leads.filter(l=>!l.archived),l=>'<div class="entry"><time>'+day(l.created)+'<br>'+time(l.created)+'</time><div><h3>'+escapeHTML(l.name)+'</h3><p>'+escapeHTML(interest(l.format))+' · '+escapeHTML(l.email)+'</p><p class="sub">'+escapeHTML(l.topic)+'</p></div>'+button('lead','Review','',l.id)+'</div>','No outstanding requests.')
 else if(section==='Sessions'||section==='Clients'){
  view.innerHTML='<input type="search" aria-label="Search" placeholder="Search by name, email, title or status" class="filter"><div id="results"></div>'
  const search=()=>{
   const items=data.calls.filter(c=>(section!=='Clients'||c.email)&&[c.title,c.status,c.name,c.email].join(' ').toLowerCase().includes($('.filter').value.toLowerCase()))
   if(section==='Sessions')$('#results').innerHTML=rows(items.slice().reverse(),callRow,'No matching meetings.')
   else $('#results').innerHTML=rows([...new Set(items.map(c=>c.email))],email=>{
    const calls=data.calls.filter(c=>c.email===email)
    return '<div class="entry"><time>'+calls.length+' session'+(calls.length===1?'':'s')+'</time><div><h3>'+escapeHTML(calls.at(-1).name||email)+'</h3><p class="sub">'+escapeHTML(email)+'</p></div>'+button('client','History','',email)+'</div>'
   },'No matching clients.')
  }
  $('.filter').oninput=search;search()
 }else{
  const payments=data.payments||[]
  view.innerHTML='<p class="money">'+dollars(payments.filter(p=>p.state==='paid').reduce((n,p)=>n+p.amount,0))+'</p><p class="sub">Total of payments marked paid · Tax included · Before fees</p>'+(studio?'<p><a class="invoices" href="https://signup.orendrix.com/account/developer/customers/education" target="_blank" rel="noopener noreferrer">Create or send an invoice</a></p>':'')+'<h3 class="key">Transactions</h3>'+rows(payments,p=>'<div class="entry"><time>'+day(p.created)+'</time><div>'+escapeHTML(p.email)+'<p class="sub">'+escapeHTML(p.ref==='invoice'?'Invoice '+p.state:p.state)+' · '+escapeHTML(p.id)+'</p></div><strong>'+dollars(p.amount)+'</strong></div>','No payments yet.')
 }
}
async function load(){
 const r=await api('dashboard')
 if(studio&&!r.admin){login();return notify('This account does not manage the coaching studio.')}
 data=r;data.calls.sort((a,b)=>a.start-b.start)
 modal.close();render()
 if(!studio&&new URLSearchParams(location.search).has('start')){
  history.replaceState(null,'',location.pathname);creation(null,true)
 }
}
function creation(lead,now=false){
 const d=new Date(selected)
 d.setHours(10,0,0,0)
 const start=Math.max(d.getTime(),Math.ceil((Date.now()+300000)/900000)*900000)
 panel(now?'Start a meeting':studio?'Schedule a session':'Host a meeting','<form id="create">'+
 (studio&&!now?'<label>Calendar entry<select name="mode"><option value="confirmed">Direct invitation</option><option value="open">Public coaching slot · $200</option><option value="block">Block time</option></select></label>':studio?'':input('Host display name','hostName','','required maxlength="60"'))+
 input('Title','title',studio&&!now?'Private AI consultation':'Private meeting','required maxlength="80"')+
 (now?'<input type="hidden" name="start" value="now">':input('Starts · '+escapeHTML(zone),'start',stamp(start),'type="datetime-local" required'))+
 '<label>Length<select name="duration">'+(studio?[60,15,30,45,90,120,180,240]:[60,120]).map(n=>'<option value="'+n+'">'+n+' minutes</option>').join('')+'</select></label>'+
 '<label id="capacity">Room<select name="capacity">'+(studio?'<option value="2">One-on-one video</option>':'<option value="free-2">Free · One-on-one, no time limit</option><option value="free-25"'+(data.free?.groupPaused?' disabled':'')+'>Free · Group up to 25 people, 60 minutes</option><option value="2">Paid · One-on-one</option>')+[100,200,300,400,500].map(n=>'<option value="'+n+'">'+(studio?'':'Paid · ')+'Up to '+n+' people</option>').join('')+'</select></label>'+
 '<div id="guest">'+input('Guest name','name',lead?.name||'','maxlength="80"')+input('Email for invitation','email',lead?.email||'','type="email" maxlength="254"')+'</div>'+
 '<label id="topic">Session goals<textarea name="topic" maxlength="800">'+escapeHTML(lead?.topic)+'</textarea></label><p class="sub" id="info"></p><button class="primary" id="create-button"></button></form>')
 const form=$('#create'),f=form.elements
 function setup(){
  const mode=f.mode?.value||'confirmed',open=mode==='open',direct=mode==='confirmed'
  f.duration.disabled=open;$('#capacity').hidden=!direct
  if(open)f.duration.value='60'
  $('#guest').hidden=$('#topic').hidden=!direct||!studio
  f.name.required=f.email.required=studio&&direct&&!now&&f.capacity.value==='2'
  const free=f.capacity.value.startsWith('free'),people=Number(f.capacity.value.replace('free-',''))
  if(!studio){
   const lengths=free?(people===2?data.free.oneOnOne:[60]):[60,120],keep=Number(f.duration.value)
   f.duration.innerHTML=lengths.map(n=>'<option value="'+n+'">'+(n===1440?'All day':n<60?n+' minutes':n/60+(n===60?' hour':' hours'))+'</option>').join('')
   f.duration.value=lengths.includes(keep)?keep:lengths.includes(60)?60:lengths[0]
  }
  const total=(5+Math.max(100,people)/20)*100*Number(f.duration.value)/60
  const left=data.free?Math.max(0,data.free.groupMinutes-data.free.groupMinutesUsed)/60:0
  $('#info').textContent=studio?(now?'Guest details are optional. Copy the private guest link after starting.':direct?'Save first, then send the invitation. This entry does not collect payment.':open?'This time will appear on the public booking page.':'This time will stay private.'):free?(people===2?'Free. Video goes directly between you and your guest.':'Free. '+left+' of 10 free group hours left this month.')+' Send invitations after creating it.':'Tax included. Pay with '+data.email+'. Send invitations after payment is confirmed.'
  $('#create-button').textContent=studio?(now?'Start meeting':open?'Publish time':'Save entry'):free?(now?'Start free meeting':'Create free meeting'):'Pay '+dollars(total)+' with Stripe'
 }
 form.onchange=setup;setup()
}
function details(c){
 current=c
 const active=c.status==='confirmed',canMove=['open','block','confirmed'].includes(c.status)
 const room='https://livecall.meet4biz.com'+(c.capacity>2?'/live/#':'/meet/#')
 panel(c.title,'<p>'+day(c.start)+' · '+time(c.start)+' – '+time(c.end)+'<br><small>'+escapeHTML(zone)+' · '+escapeHTML(c.status)+' · '+(c.capacity>2?c.capacity+' people':'One-on-one')+'</small></p>'+
 '<p>'+escapeHTML(c.name)+' '+escapeHTML(c.email)+'</p><p>'+escapeHTML(c.topic)+'</p>'+
 (c.paid?'<p>'+dollars(c.paid)+' paid</p>':'')+
 (active?'<div class="tools"><a href="'+room+encodeURIComponent(c.host)+'" rel="noreferrer" target="_blank" class="btn primary">Join as host</a>'+button('copy','Copy guest link')+'</div><section><form id="invite">'+input('Send a guest invitation','email',c.email,'type="email" required')+'<button>Send invitation</button></form><small>'+(c.invited?'Last sent '+day(c.invited)+' at '+time(c.invited):'No invitation sent yet.')+'</small></section>':'')+
 (canMove?'<section class="tools">'+button('move','Reschedule')+(active?button('complete','Mark complete'):'')+button('cancel','Cancel','negative')+'</section>':'')+
 (c.status==='confirmed'||c.status==='complete'?'<section><h3 class="key">Transcript</h3><p class="sub">Turn the transcript on from inside the call. Everyone in the call sees a notice while it is on. After the call it is emailed to you'+(c.assistant?' and '+escapeHTML(c.assistant):'')+'.</p><div class="tools">'+button('transcript','Download transcript')+'</div><form id="assistant">'+input('Also send the transcript to an assistant','email',c.assistant||'','type="email" maxlength="254" placeholder="assistant@example.com"')+'<button>Save address</button></form></section>':'')+
 '<section><form id="notes"><label>Private notes<textarea maxlength="2000" rows="4" name="notes">'+escapeHTML(c.notes)+'</textarea></label><button>Save notes</button></form></section>')
}
async function update(action,body={}){
 await api('update',{action,id:current.id,...body})
 await load()
 notify(({assistant:'Assistant address saved.',invite:'Invitation sent.',move:'Time changed. Send a new invitation if needed.',cancel:'Cancelled. Notify participants separately.',notes:'Notes saved.'})[action]||'Session updated.')
}
async function click(op,id){
 const lead=data?.leads?.find(l=>l.id===id)
 switch(op){
  case 'close':return modal.close()
  case 'reset':return login()
  case 'logout':await api('logout',{});return login()
  case 'reload':return load()
  case 'tab':section=id;return render()
  case 'today':selected=Date.now();return render()
  case 'prev':case 'next':selected=shift(op==='prev'?-7:7);return render()
  case 'date':selected=Number(id);return render()
  case 'now':return creation(null,true)
  case 'new':return creation(lead)
  case 'details':return details(data.calls.find(c=>c.id===id))
  case 'lead':return panel(lead.name,'<p>'+escapeHTML(interest(lead.format))+' · '+day(lead.created)+' '+time(lead.created)+'</p><p>'+escapeHTML(lead.email)+'</p><p>'+escapeHTML(lead.topic)+'</p><div class="tools">'+button('new','Schedule','primary',id)+'<a class="btn" href="mailto:'+encodeURIComponent(lead.email).replace('%40','@')+'">Reply</a>'+button('archive','Archive','',id)+'</div>')
  case 'archive':await api('archive',{id});return load()
  case 'client':return panel(id,rows(data.calls.filter(c=>c.email===id),callRow,''))
  case 'transcript':{
   const r=await api('update',{action:'transcript',id:current.id})
   if(!r.lines.length)return notify('Nothing has been transcribed for this meeting.')
   const text=[r.title,new Date(r.start).toLocaleString(),'',...r.lines.map(l=>'['+time(l.created)+'] '+l.name+': '+l.text)].join('\n')+'\n'
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/plain'}));a.download=(r.title||'meeting').replace(/[^\w -]+/g,'').trim().slice(0,60)+' transcript.txt'
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),10000)
   return
  }
  case 'copy':{
   const room=id?data.calls.find(c=>c.id===id):current
   const text='https://livecall.meet4biz.com'+(room.capacity>2?'/live/#':'/meet/#')+room.guest
   try{await navigator.clipboard.writeText(text);notify('Guest link copied.')}catch{prompt('Copy this private guest link',text)}
   return
  }
  case 'move':return panel('Change the time','<form id="move">'+input('New start · '+escapeHTML(zone),'start',stamp(current.start),'type="datetime-local" required')+'<p class="sub">Send a fresh invitation after moving the session.</p><button class="primary">Save new time</button></form>')
  case 'cancel':if(confirm('Cancel this session and revoke access? Email guests separately. Any refund must be processed separately in Stripe.'))await update(op);return
  case 'complete':if(confirm('Mark complete and close the room?'))await update(op);return
 }
}
async function submit(form){
 const values=Object.fromEntries(new FormData(form))
 if(form.id==='code'){mail=values.email?.trim()||'';await api('code',{email:mail});return login(true)}
 if(form.id==='verify'){await api('verify',{email:mail,code:values.code.trim()});return load()}
 if(values.start)values.start=values.start==='now'?Date.now()+5000:new Date(values.start).getTime()
 if(form.id==='create'){
  if(values.start<=Date.now())throw Error('Select a future time.')
  values.mode=values.mode||'confirmed'
  if(String(values.capacity).startsWith('free-')){values.plan='free';values.capacity=values.capacity.slice(5)}
  values.capacity=values.mode==='confirmed'?Number(values.capacity):2
  values.duration=Number(values.duration||60)
  if(values.mode!=='confirmed')values.name=values.email=values.topic=''
  const result=await api('create',values)
  if(result.url){
   const u=new URL(result.url)
   if(!['https://buy.stripe.com','https://checkout.stripe.com'].includes(u.origin))throw Error('Unknown checkout address.')
   return location.assign(u.href)
  }
  section='Calendar';selected=values.start;await load()
  const added=data.calls.find(c=>c.id===result.id&&c.status==='confirmed')
  if(added)details(added);else notify('Calendar updated.')
  return
 }
 return update(form.id,values)
}
async function run(control,fn){
 $('#problem').hidden=true;control.disabled=true
 try{await fn()}catch(e){notify(e.message)}finally{control.disabled=false}
}
document.onclick=e=>{const b=e.target.closest('button[data-op]');if(b)run(b,()=>click(b.dataset.op,b.dataset.id))}
document.onsubmit=e=>{e.preventDefault();const f=e.target;run(f.querySelector('button:not([type=button])'),()=>submit(f))}
async function receipt(id,count=0){
 const el=$('#receipt');el.hidden=false
 el.textContent='Checking the payment with Stripe…'
 const r=await api('receipt?id='+encodeURIComponent(id)).catch(()=>({}))
 el.textContent=r.confirmed?'Payment confirmed. Open the meeting to invite guests.':r.review?'Payment needs review. Contact contact@tituspaine.com before paying again.':'Awaiting payment confirmation. Check back shortly before attempting another payment.'
 if(r.confirmed&&data&&!modal.open)await load()
 if(!r.confirmed&&!r.review&&count<6)setTimeout(()=>receipt(id,count+1),4000)
}
const paid=new URLSearchParams(location.search).get('paid')
if(paid&&!studio){history.replaceState(null,'',location.pathname);receipt(paid)}
load().catch(e=>{if(!$('#code')){node.innerHTML='<p>Could not open the studio.</p>'+button('reload','Try again');notify(e.message)}})

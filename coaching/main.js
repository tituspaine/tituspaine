'use strict'
const one = selector => document.querySelector(selector)
const slides = [...document.querySelectorAll('.frames img')]
const motion = matchMedia('(prefers-reduced-motion: reduce)')
const play = one('#play')
const dialog = one('#request')
let playing = !motion.matches
let index = 0
let timer
let visible = true

function schedule() {
  clearTimeout(timer)
  if (playing && visible && !document.hidden && !dialog.open) timer=setTimeout(()=>show(1),2600)
}
function show(step) {
  const previous = index
  index=(index+step+slides.length)%slides.length
  slides.forEach((slide,i)=>{
    slide.classList.toggle('on',i===index)
    slide.classList.toggle('behind',i===previous)
    slide.setAttribute('aria-hidden',String(i!==index))
  })
  one('#num').textContent=String(index+1).padStart(2,'0')
  one('.track i').style.width=((index+1)*100/slides.length)+'%'
  schedule()
}
function playback(value) {
  playing=value
  play.setAttribute('aria-label',playing?'Pause slideshow':'Play slideshow')
  one('#play path').setAttribute('d',playing?'M5 4h3v12H5zm7 0h3v12h-3z':'M5 3l12 7-12 7Z')
  schedule()
}
one('#prev').onclick=()=>show(-1)
one('#next').onclick=()=>show(1)
play.onclick=()=>playback(!playing)
motion.addEventListener('change',()=>playback(!motion.matches))
document.addEventListener('visibilitychange',schedule)
if ('IntersectionObserver' in window) new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting
  schedule()
}).observe(one('.gallery'))
let start
one('.frames').addEventListener('touchstart',e=>{start=e.touches[0]}, {passive:true})
one('.frames').addEventListener('touchend',e=>{
  if(!start)return
  const end=e.changedTouches[0]
  const dx=end.clientX-start.clientX
  if(Math.abs(dx)>45 && Math.abs(dx)>Math.abs(end.clientY-start.clientY))show(dx>0?-1:1)
  start=null
})
playback(playing)

const form=one('#request form')
const fields=form.elements
const success=one('#success')
const error=one('#error')
const send=one('button[type=submit]')
const label=send.innerHTML
function hint(){
  fields.topic.placeholder=fields.format.selectedIndex?'Group size, goals and preferred dates…':'A task, a goal, or a question…'
}
fields.format.onchange=hint
document.querySelectorAll('[data-request]').forEach(link=>link.addEventListener('click',e=>{
  if(!dialog.showModal||e.metaKey||e.ctrlKey)return
  e.preventDefault()
  if(!send.disabled){
    if(success.hidden===false)form.reset()
    success.hidden=true
    form.hidden=false
    error.hidden=true
    fields.format.selectedIndex=link.dataset.request==='group'?1:0
    hint()
  }
  dialog.showModal()
  dialog.scrollTop=0
  schedule()
}))
one('#close').onclick=one('#done').onclick=()=>dialog.close()
dialog.addEventListener('close',schedule)
dialog.onclick=e=>{
  const r=dialog.getBoundingClientRect()
  if(e.target===dialog && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))dialog.close()
}
fields.topic.oninput=()=>fields.topic.setCustomValidity('')
form.onsubmit=async e=>{
  e.preventDefault()
  if(send.disabled)return
  if(!fields.topic.value.trim()){
    fields.topic.setCustomValidity('Please include a question or task.')
    fields.topic.reportValidity()
    return
  }
  const data=Object.fromEntries(new FormData(form))
  for(const key of Object.keys(data))data[key]=data[key].trim()
  error.hidden=true
  send.disabled=true
  send.textContent='Sending…'
  const controller=new AbortController()
  const timeout=setTimeout(()=>controller.abort(),15000)
  try {
    const result=await fetch('/api/coaching',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:controller.signal})
    if(!result.ok||!(await result.json()).ok)throw Error()
    form.hidden=true
    success.hidden=false
    success.focus()
    form.reset()
  }catch{
    error.textContent='Delivery could not be confirmed. Please try again or email '
    const fallback=document.createElement('a')
    fallback.href='mailto:contact@tituspaine.com?subject='+encodeURIComponent(data.format)+'&body='+encodeURIComponent(data.topic+'\n\n'+data.name)
    fallback.textContent='contact@tituspaine.com'
    error.append(fallback,'.')
    error.hidden=false
    error.scrollIntoView({block:'nearest'})
  }finally{
    clearTimeout(timeout)
    send.disabled=false
    send.innerHTML=label
  }
}
if(new URLSearchParams(location.search).get('request')==='private'){
 history.replaceState(null,'',location.pathname)
 one('header [data-request]').click()
}

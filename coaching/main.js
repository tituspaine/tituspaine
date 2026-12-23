'use strict'
const one = selector => document.querySelector(selector)
const dialog = one('#request')
const form = one('#request form')
const fields = form.elements
const success = one('#success')
const error = one('#error')
const send = form.querySelector('button[type=submit]')
const label = send.innerHTML
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

// In-page links scroll smoothly unless the visitor prefers reduced motion.
document.querySelectorAll('a[href^="#"]').forEach(link => link.addEventListener('click', e => {
  const target = document.getElementById(link.getAttribute('href').slice(1))
  if (!target) return
  e.preventDefault()
  target.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' })
  history.replaceState(null, '', link.getAttribute('href'))
}))

function hint() {
  fields.topic.placeholder = fields.format.value === 'Group training' ? 'Group size, goals and preferred dates' : 'A task, a goal or a question'
}
fields.format.onchange = hint

function open(kind) {
  if (!send.disabled) {
    if (success.hidden === false) form.reset()
    success.hidden = true
    form.hidden = false
    error.hidden = true
    fields.format.selectedIndex = kind === 'group' ? 1 : 0
    hint()
  }
  dialog.showModal()
  dialog.scrollTop = 0
}

document.querySelectorAll('[data-request]').forEach(link => link.addEventListener('click', e => {
  if (!dialog.showModal || e.metaKey || e.ctrlKey) return
  e.preventDefault()
  open(link.dataset.request)
}))
one('#close').onclick = one('#done').onclick = () => dialog.close()
dialog.onclick = e => {
  const r = dialog.getBoundingClientRect()
  if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close()
}
fields.topic.oninput = () => fields.topic.setCustomValidity('')
form.onsubmit = async e => {
  e.preventDefault()
  if (send.disabled) return
  if (!fields.topic.value.trim()) {
    fields.topic.setCustomValidity('Please include a question or task.')
    fields.topic.reportValidity()
    return
  }
  const data = Object.fromEntries(new FormData(form))
  for (const key of Object.keys(data)) data[key] = data[key].trim()
  error.hidden = true
  send.disabled = true
  send.textContent = 'Sending…'
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 15000)
  try {
    const result = await fetch('/api/coaching', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data), signal: controller.signal })
    if (!result.ok || !(await result.json()).ok) throw Error()
    form.hidden = true
    success.hidden = false
    success.focus()
    form.reset()
  } catch {
    error.textContent = 'Your note could not be confirmed. Please try again or email '
    const fallback = document.createElement('a')
    fallback.href = 'mailto:contact@tituspaine.com?subject=' + encodeURIComponent(data.format) + '&body=' + encodeURIComponent(data.topic + '\n\n' + data.name)
    fallback.textContent = 'contact@tituspaine.com'
    error.append(fallback, '.')
    error.hidden = false
    error.scrollIntoView({ block: 'nearest' })
  } finally {
    clearTimeout(timeout)
    send.disabled = false
    send.innerHTML = label
  }
}

// The booking page links here with ?request=private when no time fits.
const asked = new URLSearchParams(location.search).get('request')
if (asked === 'private' || asked === 'group') {
  history.replaceState(null, '', location.pathname)
  open(asked)
}

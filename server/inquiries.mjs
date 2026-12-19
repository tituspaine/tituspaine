// Store inquiries only in the private coaching studio when its database is bound.
import {notifyOwner} from './push.mjs'
const origins = new Set(['https://tituspaine.com','https://www.tituspaine.com'])
const reply = (status, ok=false) => Response.json({ok},{status,headers:{'Cache-Control':'no-store'}})
export default {
  async fetch(req, env) {
    const url = new URL(req.url)
    if (url.pathname !== '/api/coaching') return reply(404)
    if (req.method !== 'POST') return reply(405)
    if (!origins.has(url.origin) || req.headers.get('origin') !== url.origin) return reply(403)
    if (req.headers.get('content-type')?.split(';')[0] !== 'application/json') return reply(415)
    if (Number(req.headers.get('content-length')) > 6000) return reply(413)
    const {success} = await env.LIMIT.limit({key:req.headers.get('cf-connecting-ip') || 'unknown'})
    if (!success) return reply(429)
    const input = await req.json().catch(()=>null)
    if (!input || input.company_url) return reply(400)
    const {name,email,format,topic} = input
    if (![name,email,format,topic].every(v=>typeof v==='string' && v.trim()) ||
        !['Private coaching','Group training'].includes(format) ||
        name.length>80 || email.length>254 || topic.length>800 ||
        /[\r\n\0]/.test(name+email) ||
        !/^[a-z0-9_+.%'-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)) return reply(400)
    let saved=false
    if(env.DB){
      try{
        await env.DB.prepare('INSERT INTO leads(id,name,email,topic,format,created) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),name,email,topic,format,Date.now()).run()
        saved=true
        await notifyOwner(env,'New note from '+name,format+': '+topic.replace(/\s+/g,' ').slice(0,140))
      }catch{}
    }
    try {
      await env.EMAIL.send({
        from:{email:'requests@coaching.tituspaine.com',name:'Titus Paine Coaching'},
        to:env.INBOX,replyTo:email,subject:'New request | '+format,
        text:[format,'Name: '+name,'Reply address: '+email,'','Session goals and availability',topic].join('\n')
      })
      return reply(200,true)
    } catch {return saved?reply(200,true):reply(503)}
  }
}

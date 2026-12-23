// Meet4Biz free plan and call transcripts.
// Free one-on-one calls go browser to browser, so they cost almost nothing. Free group rooms use the
// Cloudflare video service, which is free for the first 1,000 GB each month and then $0.05 per GB.
// Every free minute is metered here with a cautious estimate, and free group video stops well before 1,000 GB.
export const FREE={
 groupPeople:25,                       // largest free group room, host included
 groupMinutes:60,                      // length of a free group room
 groupMonthly:600,                     // free group minutes per host account each calendar month (10 hours)
 oneOnOne:[30,60,120,240,480,1440],    // free one-on-one lengths in minutes; 1440 is all day
 pauseNewGroupsMb:600*1024,            // stop creating free group rooms at 600 GB a month
 hardStopMb:700*1024,
 openPerDay:30,                        // meetings one network can start each day without an account                  // stop new free joins, and relays for free calls, at 700 GB a month
 groupMbPerSecond:1200/3600,           // 1.2 GB per person per hour in a group room (HD, rounded up)
 directMbPerSecond:200/3600            // 0.2 GB per person per hour in a one-on-one call (some calls need a relay)
}
export const month=(now=Date.now())=>new Date(now).toISOString().slice(0,7)
export const monthStart=(now=Date.now())=>Date.parse(month(now)+'-01T00:00:00Z')
export async function usedMb(env,now=Date.now()){
 const r=await env.DB.prepare('SELECT mb FROM usage WHERE month=?').bind(month(now)).first()
 return r?.mb||0
}
// Adds the estimated video use of one person for the time since they were last seen.
export function meter(env,seconds,perSecond,now=Date.now()){
 const mb=Math.min(Math.max(seconds,0),20)*perSecond
 return env.DB.prepare('INSERT INTO usage(month,mb) VALUES(?,?) ON CONFLICT(month) DO UPDATE SET mb=mb+excluded.mb').bind(month(now),mb)
}
export function cleanCaption(v){
 return typeof v==='string'?v.replace(/[\x00-\x1f\x7f]/g,' ').replace(/\s+/g,' ').trim().slice(0,600):''
}
export const MAX_LINES=20000
export function transcriptText(call,lines){
 const zone='America/New_York'
 const day=new Intl.DateTimeFormat('en-US',{dateStyle:'full',timeZone:zone}).format(call.start)
 const at=t=>new Intl.DateTimeFormat('en-US',{hour:'numeric',minute:'2-digit',timeZone:zone}).format(t)
 return [call.title,day+' (Eastern time)','',...lines.map(l=>'['+at(l.created)+'] '+l.name+': '+l.text)].join('\n')
}

// Standing weekly coaching hours. Open times are kept on the calendar for the next WEEKS weeks.
// A time that already has any row at that exact start (including one Titus cancelled) is never recreated.
export const ZONE='America/New_York'
export const WEEKLY=Object.freeze([
 Object.freeze({weekday:5,hour:19,minutes:60}), // Friday 7–8 pm Eastern
 Object.freeze({weekday:6,hour:19,minutes:60})  // Saturday 7–8 pm Eastern
])
export const WEEKS=8
export const TITLE='Private AI consultation'
export const PRICE=20000
const minute=60000,day=1440*minute
const names={Sun:0,Mon:1,Tue:2,Wed:3,Thu:4,Fri:5,Sat:6}
const parts=t=>Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:ZONE,hourCycle:'h23',weekday:'short',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(t).map(p=>[p.type,p.value]))

// UTC milliseconds for a wall-clock time in ZONE (handles daylight saving changes).
export function zoned(year,month,date,hour){
 const wanted=Date.UTC(year,month-1,date,hour)
 let t=wanted
 for(let i=0;i<3;i++){
  const p=parts(t)
  const shown=Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute)
  if(shown===wanted)break
  t+=wanted-shown
 }
 return t
}

export function weeklyStarts(now,rules=WEEKLY,weeks=WEEKS){
 const out=new Set()
 for(let i=0;i<=weeks*7;i++){
  const p=parts(now+i*day)
  for(const rule of rules)if(names[p.weekday]===rule.weekday){
   const start=zoned(+p.year,+p.month,+p.day,rule.hour)
   if(start>now+30*minute)out.add(start)
  }
 }
 return [...out].sort((a,b)=>a-b)
}

// Inserts any missing weekly open times. One read when nothing is missing.
export async function keepWeekly(env,now,token){
 if(!env.OWNER||env.WEEKLY==='off')return 0
 const starts=weeklyStarts(now)
 if(!starts.length)return 0
 const taken=new Set((await env.DB.prepare('SELECT start FROM calls WHERE owner=? AND start>=? AND start<=?').bind(env.OWNER,starts[0],starts[starts.length-1]).all()).results.map(r=>r.start))
 const length=s=>WEEKLY.find(r=>{const p=parts(s);return names[p.weekday]===r.weekday&&+p.hour===r.hour})?.minutes||60
 const missing=starts.filter(s=>!taken.has(s))
 if(!missing.length)return 0
 const result=await env.DB.batch(missing.map(start=>{
  const end=start+length(start)*minute
  return env.DB.prepare(`INSERT INTO calls(id,owner,hostName,title,start,end,status,price,ref,guest,host,created,updated,capacity)
   SELECT ?,?,'Titus Paine',?,?,?,'open',?,?,?,?,?,?,2 WHERE NOT EXISTS (SELECT 1 FROM calls WHERE owner=? AND start<? AND end>?)`)
   .bind(crypto.randomUUID(),env.OWNER,TITLE,start,end,PRICE,token(),token(),token(),now,now,env.OWNER,end,start)
 }))
 return result.reduce((n,r)=>n+(r.meta?.changes||0),0)
}

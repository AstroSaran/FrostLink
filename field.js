// The archive has no free-bed field. Only an explicit report can add stock.
const cityReport=require('./data/delhi.json')
const {check}=require('./policy')
function fieldSite(snapshot,b,now){
 const row=cityReport.rows.find(x=>x.id===b.shelter)
 check(row&&row.capacity>0,'Unknown site or no published capacity')
 const prior=snapshot.shelters.find(x=>x.id===b.shelter)
 check((prior?.revision??0)===b.revision,'Inventory changed. Reopen the report.',409)
 check(b.confirmed===true&&['Phone','On site'].includes(b.method),'A direct shelter confirmation is required')
 check(typeof b.closed==='boolean'&&typeof b.familySpace==='boolean'&&typeof b.stepFree==='boolean','Confirm intake and facilities')
 check(Number.isSafeInteger(b.observedAt)&&b.observedAt<=now&&now-b.observedAt<1800000,'The report must be from the last 30 minutes')
 check(!prior||b.observedAt>=prior.verified,'A newer confirmation already exists',409)
 const unknown=b.lat===null&&b.lng===null
 check(unknown||(Number.isFinite(b.lat)&&Number.isFinite(b.lng)&&b.lat>=28.38&&b.lat<=28.91&&b.lng>=76.81&&b.lng<=77.36),'Supply a valid Delhi coordinate pair or leave both empty')
 const reserved=snapshot.requests.filter(r=>r.shelter===b.shelter).reduce((n,r)=>n+r.people,0)
 check(Number.isInteger(b.free)&&b.free>=0&&b.free<=row.capacity-reserved,'Free places plus existing holds exceed capacity')
 check(!b.closed||b.free===0,'Enter zero free places for paused intake')
 const site={id:row.id,name:row.name,capacity:row.capacity,revision:b.revision+1,
   free:b.free,verified:b.observedAt,closed:b.closed,method:b.method,
   familySpace:b.familySpace,stepFree:b.stepFree,lat:b.lat,lng:b.lng}
 if(prior)Object.assign(prior,site)
 else snapshot.shelters.push(site)
 return site
}
function addObservations(snapshot,b,now){
 check(snapshot.field,'Choose a field desk to import reports')
 check(b.revision===snapshot.reportRevision,'Reports changed. Preview the file again.',409)
 const date=b.date
 const stamp=Date.parse(date)
 const today=new Date(now+19800000).toISOString().slice(0,10)
 const last=snapshot.imports.at(-1)?.date??cityReport.dates.at(-1)
 check(typeof date==='string'&&/^\d{4}-\d\d-\d\d$/.test(date)&&Number.isFinite(stamp)&&new Date(stamp).toISOString().slice(0,10)===date&&date>=last&&date<=today,'Use a valid report date between '+last+' and '+today)
 check(Array.isArray(b.rows)&&b.rows.length&&b.rows.length<=cityReport.rows.length,'Select one day with 1 to 383 sites')
 const same=snapshot.imports.at(-1)?.date===date
 const values={...(same?snapshot.imports.at(-1).values:{})}
 const seen=new Set()
 for(const entry of b.rows){
  check(Array.isArray(entry)&&entry.length===3,'Expected a code, day count and night count')
  const [id,day,night]=entry
  const row=cityReport.rows.find(r=>r.id===id)
  check(row&&!seen.has(id),'Unknown or duplicate shelter code')
  seen.add(id)
  check([day,night].every(x=>x===null||Number.isInteger(x)&&x>=0&&x<=10000)&&(day!==null||night!==null),'Each row needs one or two non-negative counts')
  const before=values[id]??(date===cityReport.dates.at(-1)?row.counts.slice(-2):[null,null])
  check([day,night].every((x,i)=>x===null||before[i]===null||before[i]===x),'Conflicting count for NS '+id+'. Existing values are protected.',409)
  values[id]=[day??before[0],night??before[1]]
 }
 if(same)snapshot.imports.pop()
 snapshot.imports.push({date,values,at:now})
 snapshot.imports=snapshot.imports.slice(-7)
 snapshot.reportRevision++
 return {date,count:seen.size}
}
module.exports={fieldSite,addObservations,cityReport}

// Date-scoped reporting analysis. Never mixes historical counts with operational inventory.
const pulseStats=(()=>{
 function period(rows,k){
  let total=0,reported=0,full=0,both=0,delta=0,newReports=0,lostReports=0
  for(const r of rows){
   const value=r.counts[k],before=r.counts[k-2]
   if(value!=null){
    reported++;total+=value
    if(r.capacity>0&&value>=r.capacity)full++
    if(before!=null){both++;delta+=value-before}
    else if(k>=2)newReports+=value
   }else if(before!=null)lostReports+=before
  }
  return {total:reported?total:null,reported,full,missing:rows.length-reported,both,delta:both?delta:null,newReports,lostReports}
 }
 function scope(rows,area){return area?rows.filter(r=>(r.district||'_')===area):rows}
 function week(rows,slot){return Array.from({length:7},(_,i)=>period(rows,i*2+slot))}
 // Rank within each evidence class, with one explicit option to spread calls across districts.
 function rank(rows,k,category,spread=false){
  const entries=[]
  for(const r of rows){
   const n=r.counts[k]
   const kind=n==null?'missing':r.capacity>0&&n>=r.capacity?'full':'other'
   if(category!=='all'&&category!==kind)continue
   let last=null
   for(let j=k-2;j>=0;j-=2)if(r.counts[j]!=null){last=j;break}
   const prior=last===null?null:r.counts[last]
   entries.push({id:r.id,name:r.name,area:r.district||'Unmatched',kind,capacity:r.capacity,n,prior,last})
  }
  const priority={full:0,missing:1,other:2}
  entries.sort((a,b)=>priority[a.kind]-priority[b.kind]||
    (a.kind==='missing'?((b.prior??-1)-(a.prior??-1))||((b.last??-1)-(a.last??-1)):
    a.kind==='full'?(b.n-b.capacity)-(a.n-a.capacity)||b.n-a.n:b.n-a.n)||a.id.localeCompare(b.id))
  if(!spread)return entries
  const seen=new Map()
  return entries.map(entry=>{
   const round=seen.get(entry.area)||0
   seen.set(entry.area,round+1)
   return {entry,round}
  }).sort((a,b)=>a.round-b.round).map(row=>row.entry)
 }
 function handover(entries,date,slot,source){
  const protect=s=>{
   const text=String(s??'')
   return '"'+(/^[\s]*[=+@-]/.test(text)?"'":'')+text.replaceAll('"','""')+'"'
  }
  const headings=['Source','Report date','Period','Code','Shelter','District','Reason','Recorded people','Published capacity','Previous report date','Previous people','Action']
  return [headings,...entries.map(r=>[source,date.at(-1),slot?'Night':'Day','NS '+r.id,r.name,r.area,
   r.kind==='full'?'At or above capacity':r.kind==='missing'?'Missing report':'Reported',r.n,r.capacity,r.last==null?'':date[Math.floor(r.last/2)],r.prior,'Verify directly with staff. Historical counts only.'])]
   .map(values=>values.map(protect).join(',')).join('\r\n')
 }
 // Reference pins can prioritize a phone check. They cannot authorize a hold.
 function nearby(rows,checks,place,people){
  if(!Number.isFinite(place?.lat)||!Number.isFinite(place?.lng)||!Number.isInteger(people)||people<1)return []
  const known=new Map(checks.map(r=>[r.id,r]))
  const rad=Math.PI/180
  return rows.flatMap(row=>{
   if(!row.pin||row.capacity<people)return []
   const checked=known.get(row.id)
   if(checked?.closed||checked?.age!=null&&checked.age<30)return []
   const [lat,lng]=row.pin
   if(!Number.isFinite(lat)||!Number.isFinite(lng))return []
   const a=Math.sin((lat-place.lat)*rad/2)**2+Math.cos(lat*rad)*Math.cos(place.lat*rad)*Math.sin((lng-place.lng)*rad/2)**2
   const km=12742*Math.asin(Math.sqrt(Math.min(a,1)))
   return [{row,km,expired:!!checked}]
  }).sort((a,b)=>a.km-b.km||a.row.id.localeCompare(b.row.id))
 }
 return {period,scope,week,rank,handover,nearby}
})()
if(typeof module!=='undefined')module.exports=pulseStats

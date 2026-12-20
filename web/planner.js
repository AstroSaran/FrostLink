// Search up to six groups. The limit bounds browser work, independent of server size.
function planQueue(entries,limit=50000){
 const rows=entries.slice(0,6).map(({request,matches})=>({
  request,choices:matches.filter(m=>m.allowed).sort((a,b)=>b.score-a.score||(a.distance??Infinity)-(b.distance??Infinity))
 }))
 const free=new Map()
 for(const row of rows)for(const s of row.choices)free.set(s.id,Math.min(free.get(s.id)??Infinity,s.free))
 const left=new Map(free)
 const greedy=rows.map(({choices,request:r})=>{
  const pick=choices.slice().sort((a,b)=>(a.distance??Infinity)-(b.distance??Infinity)).find(s=>left.get(s.id)>=r.people)
  if(pick)left.set(pick.id,left.get(pick.id)-r.people)
  return pick||null
 })
 function measure(picks){
  const data={urgent:0,people:0,groups:0,score:0}
  picks.forEach((s,i)=>{
   if(!s)return
   const r=rows[i].request
   if(r.urgency==='Urgent')data.urgent+=r.people
   data.people+=r.people;data.groups++;data.score+=s.score
  })
  return {...data,picks:[...picks]}
 }
 function better(a,b){
  for(const k of ['urgent','people','groups','score'])if(a[k]!==b[k])return a[k]>b[k]
  return false
 }
 const baseline=measure(greedy)
 let best=baseline,visits=0,limited=false
 const picks=[]
 function search(i){
  if(visits++>=limit){limited=true;return}
  if(i===rows.length){
   const candidate=measure(picks)
   if(better(candidate,best))best=candidate
   return
  }
  const {request:r,choices}=rows[i]
  for(const s of choices){
   const count=free.get(s.id)
   if(count<r.people)continue
   free.set(s.id,count-r.people)
   picks.push(s);search(i+1);picks.pop()
   free.set(s.id,count)
   if(limited)return
  }
  picks.push(null);search(i+1);picks.pop()
 }
 search(0)
 return {baseline,best,limited}
}
if(typeof module!=='undefined')module.exports={planQueue}

const {engine,minute,check,evaluate}=require('./policy')
const {places,shelters}=require('./data')
const {fieldSite,addObservations}=require('./field')
const directories=require('./data/cities.json')
function seed(trial,now=Date.now(),blank=false,field=false){
 if(field&&!trial)return {field:true,shelters:[],requests:[],events:[],imports:[],reportRevision:0}
 if(blank){
  return {requests:[],events:[],shelters:shelters.map(s=>({...s,free:0,verified:null,revision:0}))}
 }
 const cases=trial?[[6,1,false,false,'Standard',0],[6,1,false,false,'Standard',0]]:
  [[3,3,true,false,'Standard',22],[2,1,false,true,'Standard',15],[1,1,false,false,'Standard',9],[0,2,true,false,'Urgent',4]]
 const requests=cases.map(([place,people,family,accessible,urgency,age],i)=>({id:i+1,place,people,family,accessible,urgency,created:now-age*minute,version:0,state:'pending',shelter:null})).reverse()
 return {requests,events:requests.map(r=>({at:r.created,message:'Request #'+r.id+' opened at '+places[r.place].name})),
 shelters:shelters.map(s=>({...s,revision:0,verified:s.age===null?null:now-s.age*minute}))}
}
function actionOn(snapshot,path,b,trial,now=Date.now()){
 const {requests,shelters:inventory,events}=snapshot
 const crews=['North','Central','River','West']
 for(const r of requests){
   r.crew??=null
   r.moving??=false
 }
 for(const s of inventory){
   s.age=s.verified===null?null:Math.max(0,Math.floor((now-s.verified)/minute))
   s.status=s.closed?'Paused':s.age===null||s.age>=30?'Unverified':!s.free?'Full':s.free<=3?'Limited':'Available'
 }
 function log(message){events.unshift({at:now,message});events.splice(100)}
 const id=Number(b?.id||path.split('=')[1])
 const r=requests.find(r=>r.id===id)
 const s=inventory.find(s=>s.id===(trial?'098':b?.shelter))
 if(snapshot.field&&(path==='reserve'||path==='batch'||(path==='case'&&b.action==='reroute'))){
  check(b.accepted===true,'Confirm staff acceptance of each group before recording a local hold.')
 }
 const ranked=()=>inventory.map(s=>evaluate(s,r)).sort((a,b)=>b.score-a.score||(a.distance??Infinity)-(b.distance??Infinity))
 if(path==='state')return {...snapshot,now,places,engine,crews,requests:[...requests].sort((a,b)=>(b.urgency==='Urgent')-(a.urgency==='Urgent')||b.created-a.created)}
 if(path.startsWith('transfer?')){
   check(r&&r.state==='reserved','Reservation changed',409)
   return inventory.filter(x=>x.id!==r.shelter).map(x=>evaluate(x,{...r,state:'pending'})).sort((a,b)=>b.score-a.score||(a.distance??Infinity)-(b.distance??Infinity))
 }
 if(path.startsWith('matches?')){check(r,'Unknown request');return ranked()}
 if(path==='request'){
  b={family:false,accessible:false,urgency:'Standard',...b}
  check(requests.length<300,'Shift full. Start a fresh shift.',409)
  check(typeof b.family==='boolean'&&typeof b.accessible==='boolean'&&['Urgent','Standard'].includes(b.urgency),'Invalid requirements')
  check(Number.isInteger(b.place)&&places[b.place]&&Number.isInteger(b.people)&&b.people>=1&&b.people<=12,'Invalid group')
  const id=Math.max(0,...requests.map(x=>x.id))+1
  requests.unshift({place:b.place,people:b.people,family:b.family,accessible:b.accessible,urgency:b.urgency,id,state:'pending',version:0,shelter:null,created:now})
  log('Request #'+id+' opened at '+places[b.place].name)
  return {id}
 }
 if(path==='site-check'){
  check(snapshot.field&&!trial,'Field desk only')
  check(Object.hasOwn(directories,b.city)&&typeof b.city==='string','Unknown city')
  const row=directories[b.city].rows.find(r=>r.id===b.shelter)
  check(row,'Unknown site')
  check(b.confirmed===true&&['Phone','On site'].includes(b.method),'Check with staff first')
  check(Number.isSafeInteger(b.observedAt)&&b.observedAt<=now&&now-b.observedAt<30*minute,'Staff check expired')
  check(Number.isSafeInteger(b.capacity)&&b.capacity>0&&b.capacity<=10000,'Confirm capacity')
  check(Number.isSafeInteger(b.free)&&b.free>=0&&b.free<=b.capacity,'Invalid count')
  check(typeof b.closed==='boolean'&&(!b.closed||!b.free),'Paused sites have zero free places')
  snapshot.regional??={}
  const old=snapshot.regional[row.id]
  check((old?.revision??0)===b.revision&&(!old||b.observedAt>=old.verified),'Report changed. Refresh and check again.',409)
  snapshot.regional[row.id]={id:row.id,city:b.city,verified:b.observedAt,method:b.method,capacity:b.capacity,free:b.free,closed:b.closed,revision:b.revision+1}
  log(b.city+' / '+row.id+' / '+b.method+' / '+(b.closed?'Intake paused':b.free+' confirmed free'))
  return {revision:b.revision+1}
 }
 if(path==='observations'){
  const imported=addObservations(snapshot,b,now)
  log('Imported '+imported.count+' occupancy records for '+imported.date)
  return imported
 }
 if(path==='update'&&snapshot.field){
  const site=fieldSite(snapshot,b,now)
  log('NS '+site.id+' / '+site.method+' / '+(site.closed?'Intake paused':site.free+' confirmed free')+' / '+new Date(site.verified).toISOString())
  return {revision:site.revision}
 }
 if(path==='update'){
  check(s&&b.revision===s.revision,'Inventory changed. Reopen the shelter.',409)
  const held=requests.filter(r=>r.shelter===s.id).reduce((n,x)=>n+x.people,0)
  check(Number.isInteger(b.free)&&b.free>=0&&b.free<=s.capacity-held,'Invalid bed count')
  check(b.closed===undefined||typeof b.closed==='boolean','Invalid shelter status')
  s.closed=b.closed??s.closed??false
  s.free=b.free;s.verified=now;s.revision++
  if(s.closed)log(s.name+' paused intake. Check all reserved groups.')
  log(s.name+' confirmed '+s.free+' free beds')
  return {}
 }
 if(path==='batch'){
  check(Array.isArray(b.assignments)&&b.assignments.length>0&&b.assignments.length<=6,'Choose 1 to 6 groups')
  const seen=new Set(),totals=new Map(),bookings=[]
  for(const item of b.assignments){
   check(item&&Number.isInteger(item.id)&&!seen.has(item.id),'Duplicate or invalid request')
   seen.add(item.id)
   const group=requests.find(x=>x.id===item.id),site=inventory.find(x=>x.id===item.shelter)
   check(group&&site&&group.version===item.version&&site.revision===item.revision,'Plan changed. Refresh the queue.',409)
   const total=(totals.get(site)||0)+group.people
   check(evaluate(site,group).allowed&&site.free>=total,'Plan no longer fits. Review updated matches.',409)
   totals.set(site,total);bookings.push([group,site])
  }
  // Check the whole plan before any bed counts change.
  for(const [site,total] of totals){site.free-=total;site.revision++}
  for(const [group,site] of bookings){
   group.shelter=site.id;group.state='reserved';group.version++;group.heldAt=now
   log('#'+group.id+(snapshot.field?' staff acceptance attested, held ':' reserved ')+group.people+' at '+site.name+' · '+engine+' allowed')
  }
  return {groups:bookings.length,people:[...totals.values()].reduce((a,b)=>a+b,0)}
 }
 if(path==='case'){
  check(r&&r.version===b.version,'Reservation changed',409)
  const current=inventory.find(x=>x.id===r.shelter)
  const record=msg=>{r.version++;log('#'+id+' '+msg);return {id,state:r.state}}
  if(b.action==='cancel'){
   check(r.state==='pending','Only waiting requests may be cancelled',409)
   r.state='cancelled';return record('cancelled before assignment')
  }
  if(b.action==='depart'){
   check(r.state==='arrived'&&current,'Check-in required',409)
   if(!snapshot.field)current.free+=r.people;current.revision++
   r.lastShelter=current.id;r.shelter=null;r.state='completed'
   return record('checked out of '+current.name+' · '+r.people+(snapshot.field?' places require a new check':' beds released'))
  }
  check(r.state==='reserved'&&current,'Reservation changed',409)
  if(b.action==='assign'){
   check(!r.moving,'Cannot change crew during transport',409)
   check(b.crew===null||crews.includes(b.crew),'Unknown crew')
   check(!b.crew||!requests.some(x=>x.id!==r.id&&x.crew===b.crew&&x.state==='reserved'),'Crew already assigned',409)
   r.crew=b.crew
   return record(b.crew?'assigned to '+b.crew+' crew':'crew released')
  }
  if(b.action==='reroute'){
   check(s&&s.id!==current.id&&s.revision===b.revision,'Destination changed. Recheck alternatives.',409)
   check(evaluate(s,{...r,state:'pending'}).allowed,'Destination unavailable. Your existing beds are still held.',409)
   s.free-=r.people;s.revision++;if(!snapshot.field)current.free+=r.people;current.revision++
   r.shelter=s.id;r.heldAt=now
   return record('transferred from '+current.name+' to '+s.name+' · '+engine+' allowed')
  }
  if(b.action==='release'){
   check(!r.moving,'Use transfer while a crew is in transit',409)
   if(!snapshot.field)current.free+=r.people;current.revision++
   Object.assign(r,{state:'pending',shelter:null,heldAt:null,crew:null})
   return record('released beds at '+current.name)
  }
  check(['pickup','arrive'].includes(b.action),'Unknown status change')
  check(!current.closed&&current.age!==null&&current.age<30,'Confirm shelter availability or transfer the group.',409)
  if(snapshot.field)check(evaluate({...current,free:current.free+r.people},{...r,state:'pending'}).allowed,'Facilities changed. Confirm or transfer the group.',409)
  if(b.action==='pickup'){
   check(r.crew&&!r.moving,'Assign an available crew first',409)
   r.moving=true;return record('picked up by '+r.crew+' crew for '+current.name)
  }
  check(!r.crew||r.moving,'Confirm pickup before arrival.',409)
  r.moving=false;r.lastCrew=r.crew;r.crew=null;r.state='arrived'
  return record('checked in at '+current.name)
 }
 if(path==='reserve'||path==='attempt'){
  check(r&&s,'Unknown request or shelter')
  const m=evaluate(s,r)
  if(!m.allowed||r.version!==(trial?0:b.version)||s.revision!==(trial?0:b.revision)){
    throw Object.assign(Error(m.reasons.join(' · ')||'Inventory changed'),{status:409,detail:{alternative:ranked().find(x=>x.allowed)?.name,remaining:s.free}})
  }
  s.free-=r.people;s.revision++
  r.shelter=s.id;r.state='reserved';r.version++;r.heldAt=now
  log('#'+id+(snapshot.field?' staff acceptance attested, held ':' reserved ')+r.people+' at '+s.name+' · '+engine+' allowed')
  return {id,shelter:s.id,remaining:s.free,engine}
 }
 throw Error('Unknown operation')
}
function example(){
 const data=seed(false)
 data.requests=data.requests.slice(0,2)
 Object.assign(data.requests[0],{people:1,family:false,place:0,urgency:'Standard'})
 Object.assign(data.requests[1],{people:3,family:true,place:0})
 for(const s of data.shelters)s.free=s.id==='252'?3:s.id==='027'?1:0
 return data.requests.map(request=>({request,matches:actionOn(data,'matches?id='+request.id,{},false)}))
}
module.exports={seed,actionOn,example}

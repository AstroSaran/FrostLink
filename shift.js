const {engine,minute,check,evaluate}=require('./policy')
const {places,shelters}=require('./data')
function seed(trial){
 const now=Date.now()
 const cases=trial?[[6,1,false,false,'Standard',0],[6,1,false,false,'Standard',0]]:
  [[3,3,true,false,'Standard',22],[2,1,false,true,'Standard',15],[1,1,false,false,'Standard',9],[0,2,true,false,'Urgent',4]]
 const requests=cases.map(([place,people,family,accessible,urgency,age],i)=>({id:i+1,place,people,family,accessible,urgency,created:now-age*minute,version:0,state:'pending',shelter:null})).reverse()
 return {requests,events:requests.map(r=>({at:r.created,message:'Request #'+r.id+' opened at '+places[r.place].name})),
 shelters:shelters.map(s=>({...s,revision:0,verified:s.age===null?null:now-s.age*minute}))}
}
function actionOn(snapshot,path,b,trial){
 const {requests,shelters:inventory,events}=snapshot
 const now=Date.now()
 for(const s of inventory){
   s.age=s.verified===null?null:Math.max(0,Math.floor((now-s.verified)/minute))
   s.status=s.age===null||s.age>=30?'Unverified':!s.free?'Full':s.free<=3?'Limited':'Available'
 }
 function log(message){events.unshift({at:now,message});events.splice(100)}
 const id=Number(b?.id||path.split('=')[1])
 const r=requests.find(r=>r.id===id)
 const s=inventory.find(s=>s.id===(trial?'098':b?.shelter))
 const ranked=()=>inventory.map(s=>evaluate(s,r)).sort((a,b)=>b.score-a.score||a.distance-b.distance)
 if(path==='state')return {...snapshot,now,places,engine,requests:[...requests].sort((a,b)=>(b.urgency==='Urgent')-(a.urgency==='Urgent')||b.created-a.created)}
 if(path.startsWith('matches?')){check(r,'Unknown request');return ranked()}
 if(path==='request'){
  check(requests.length<300,'Training shift full. Start a fresh shift.',409)
  check(typeof b.family==='boolean'&&typeof b.accessible==='boolean'&&['Urgent','Standard'].includes(b.urgency),'Invalid requirements')
  check(Number.isInteger(b.place)&&places[b.place]&&Number.isInteger(b.people)&&b.people>=1&&b.people<=12,'Invalid group')
  const id=requests.length+1
  requests.unshift({place:b.place,people:b.people,family:b.family,accessible:b.accessible,urgency:b.urgency,id,state:'pending',version:0,shelter:null,created:now})
  log('Request #'+id+' opened at '+places[b.place].name)
  return {id}
 }
 if(path==='update'){
  check(s&&b.revision===s.revision,'Inventory changed. Reopen the shelter.',409)
  const held=requests.filter(r=>r.shelter===s.id).reduce((n,x)=>n+x.people,0)
  check(Number.isInteger(b.free)&&b.free>=0&&b.free<=s.capacity-held,'Invalid bed count')
  s.free=b.free;s.verified=now;s.revision++
  log(s.name+' confirmed '+s.free+' free beds')
  return {}
 }
 if(path==='case'){
  check(['release','arrive'].includes(b.action),'Unknown status change')
  check(r&&r.version===b.version&&r.state==='reserved','Reservation changed',409)
  const current=inventory.find(x=>x.id===r.shelter)
  if(b.action==='release'){
    current.free+=r.people;current.revision++
    r.state='pending';r.shelter=null
    log('#'+id+' released beds at '+current.name)
  }else{r.state='arrived';log('#'+id+' checked in at '+current.name)}
  r.version++;return {}
 }
 if(path==='reserve'||path==='attempt'){
  check(r&&s,'Unknown request or shelter')
  const m=evaluate(s,r)
  if(!m.allowed||r.version!==(trial?0:b.version)||s.revision!==(trial?0:b.revision)){
    throw Object.assign(Error('Inventory changed'),{status:409,detail:{alternative:ranked().find(x=>x.allowed)?.name,remaining:s.free}})
  }
  s.free-=r.people;s.revision++
  r.shelter=s.id;r.state='reserved';r.version++
  log('#'+id+' reserved '+r.people+' at '+s.name+' · '+engine+' allowed')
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

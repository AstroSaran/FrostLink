// Portable build only. Each operation uses a fresh IndexedDB transaction.
// Read-modify-write operations serialize across tabs on the same origin.
const dbReady=new Promise((resolve,reject)=>{
 const open=indexedDB.open('frostlink-workshop-1',1)
 open.onupgradeneeded=()=>open.result.createObjectStore('shifts')
 open.onsuccess=()=>resolve(open.result)
 open.onerror=()=>reject(open.error)
})
const shift='delhi-'+(new URL(location.href).searchParams.get('shift')||'initial')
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
  check(places[b.place]&&Number.isInteger(b.people)&&b.people>=1&&b.people<=12,'Invalid group')
  const id=requests.length+1
  requests.unshift({...b,id,state:'pending',version:0,shelter:null,created:now})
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
async function api(path,b){
 const db=await dbReady
 const trial=path==='trial'||path==='attempt'
 const key=path==='trial'?'trial-'+crypto.randomUUID():trial?b.trial:shift
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('shifts','readwrite')
   const table=tx.objectStore('shifts'),read=table.get(key)
   let answer
   tx.oncomplete=()=>resolve(answer)
   tx.onabort=()=>reject(tx.error||Error('Storage unavailable'))
   read.onsuccess=()=>{
    try{
     const data=read.result||seed(trial)
     if(path==='trial'){
       answer={id:key}
       data.started=Date.now()
       const cursor=table.openCursor()
       cursor.onsuccess=()=>{
        const c=cursor.result
        if(c){if(c.key.startsWith('trial-')&&c.value.started<Date.now()-60000)c.delete();c.continue()}
       }
     }else{
       if(trial)check(read.result&&Date.now()-data.started<60000,'Expired test')
       answer=actionOn(data,path,b,trial)
     }
     if(!read.result||b)table.put(data,key)
    }catch(err){reject(err);tx.abort()}
   }
 })
}

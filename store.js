const {DatabaseSync} = require('node:sqlite')
const cedar = require('@cedar-policy/cedar-wasm/nodejs')
const {readFileSync} = require('node:fs')
const {join}=require('node:path')
const {shelters,places}=require('./data')
const policies={staticPolicies:{confirmedSpace:readFileSync(join(__dirname,'reserve.cedar'),'utf8')}}
const engine='Cedar '+cedar.getCedarVersion()
const minute=60000
function check(ok,message,status=400) {
  if (!ok) throw Object.assign(new Error(message),{status})
}
function km(a,b){
  const rad=Math.PI/180, h=x=>Math.sin(x*rad/2)**2
  return 12742*Math.asin(Math.sqrt(h(a.lat-b.lat)+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*h(a.lng-b.lng)))
}
function evaluate(s,r){
  const context={requestOpen:r.state==='pending',places:r.people,available:s.free,
    minutesOld:s.age??-1,family:r.family,accessible:r.accessible,
    familySpace:s.familySpace,stepFree:s.stepFree}
  const answer=cedar.isAuthorized({principal:{type:'Role',id:'dispatcher'},
    action:{type:'Action',id:'reserve'},resource:{type:'Shelter',id:s.id},
    context,policies,entities:[]})
  check(answer.type==='success'&&!answer.response.diagnostics.errors.length,'Policy evaluation failed',500)
  const allowed=answer.response.decision==='allow'
  const reasons=[]
  if(!context.requestOpen) reasons.push('Request already assigned')
  if(s.age===null||s.age>=30) reasons.push('Confirmation needed')
  if(s.free<r.people) reasons.push(s.free?'Too few beds':'Full')
  if(r.family&&!s.familySpace) reasons.push('No family space')
  if(r.accessible&&!s.stepFree) reasons.push('No step-free entry')
  const distance=km(s,places[r.place])
  // Score only eligible candidates. Hard constraints must never be offset by distance.
  const components={capacity:30*Math.min(1,s.free/(r.people+4)),
    freshness:25*Math.max(0,1-(s.age??30)/30),
    proximity:25/(1+distance/2),suitability:20}
  return {...s,distance:+distance.toFixed(2),allowed,reasons,
    points:Object.fromEntries(Object.entries(components).map(([k,v])=>[k,+v.toFixed(1)])),
    score:allowed?Math.round(Object.values(components).reduce((a,b)=>a+b,0)):0}
}
function makeStore(file=':memory:',clock=Date.now,fixture=false){
  const db=new DatabaseSync(file)
  db.exec(`PRAGMA busy_timeout=4000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS inventory(id TEXT PRIMARY KEY, free INTEGER CHECK(free>=0), verified INTEGER, revision INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS cases(id INTEGER PRIMARY KEY, place INTEGER, people INTEGER, family INTEGER, accessible INTEGER, urgency TEXT, created INTEGER, shelter TEXT, state TEXT DEFAULT 'pending', version INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS logs(id INTEGER PRIMARY KEY, at INTEGER, message TEXT);`)
  const all=(q,...p)=>db.prepare(q).all(...p)
  const run=(q,...p)=>db.prepare(q).run(...p)
  function atomic(fn){
    db.exec('BEGIN IMMEDIATE')
    try { const v=fn(); db.exec('COMMIT'); return v }
    catch(e){ db.exec('ROLLBACK'); throw e }
  }
  function log(msg){run('INSERT INTO logs(at,message) VALUES(?,?)',clock(),msg)}
  function add({place,people,family=false,accessible=false,urgency='Standard'},ago=0){
    check(Number.isInteger(place)&&places[place]&&Number.isInteger(people)&&people>=1&&people<=12,'Select a landmark and 1–12 people.')
    check(typeof family==='boolean'&&typeof accessible==='boolean'&&['Urgent','Standard'].includes(urgency),'Invalid requirements')
    const id=run('INSERT INTO cases(place,people,family,accessible,urgency,created) VALUES(?,?,?,?,?,?)',
      place,people,+family,+accessible,urgency,clock()-minute*ago).lastInsertRowid
    run('INSERT INTO logs(at,message) VALUES(?,?)',clock()-minute*ago,'Request #'+id+' opened at '+places[place].name)
    return id
  }
  atomic(()=>{
    if(all('SELECT id FROM inventory LIMIT 1').length) return
    for(const s of shelters)run('INSERT INTO inventory(id,free,verified) VALUES(?,?,?)',s.id,s.free,s.age===null?null:clock()-s.age*minute)
    if(fixture){ add({place:6,people:1}); add({place:6,people:1}); return }
    add({place:3,people:3,family:true},22)
    add({place:2,people:1,accessible:true},15)
    add({place:1,people:1},9)
    add({place:0,people:2,family:true,urgency:'Urgent'},4)
  })
  function inventory(){
    return all('SELECT * FROM inventory').map(x=>{
      const age=x.verified===null?null:Math.max(0,Math.floor((clock()-x.verified)/minute))
      return {...shelters.find(s=>s.id===x.id),...x,age,
        status:age===null||age>=30?'Unverified':!x.free?'Full':x.free<=3?'Limited':'Available'}
    })
  }
  const requests=()=>all("SELECT * FROM cases ORDER BY urgency='Urgent' DESC,created DESC,id DESC").map(r=>({...r,family:!!r.family,accessible:!!r.accessible}))
  function rank(id){
    const r=requests().find(r=>r.id===id)
    check(r,'Unknown request',404)
    return inventory().map(s=>evaluate(s,r)).sort((a,b)=>b.score-a.score||a.distance-b.distance)
  }
  function reserve({id,shelter,version,revision}){
    return atomic(()=>{
      const r=requests().find(x=>x.id===id), s=inventory().find(x=>x.id===shelter)
      check(r&&s,'Unknown request or shelter')
      const match=evaluate(s,r)
      check(match.allowed,match.reasons.join(' · ')||'Denied by Cedar',409)
      check(version===r.version&&revision===s.revision,'Availability changed. Review updated matches.',409)
      const result=run('UPDATE inventory SET free=free-?,revision=revision+1 WHERE id=? AND free>=? AND revision=?',r.people,s.id,r.people,s.revision)
      check(result.changes===1,'Beds no longer available',409)
      run("UPDATE cases SET state='reserved',shelter=?,version=version+1 WHERE id=?",s.id,id)
      log('#'+id+' reserved '+r.people+' at '+s.name+' · '+engine+' allowed')
      return {id,shelter,remaining:s.free-r.people,engine}
    })
  }
  function transition({id,version,action}){
    return atomic(()=>{
      const r=requests().find(x=>x.id===id)
      check(r&&r.state==='reserved'&&version===r.version,'Reservation changed',409)
      check(['release','arrive'].includes(action),'Unknown action')
      const release=action==='release'
      if(release)run('UPDATE inventory SET free=free+?,revision=revision+1 WHERE id=?',r.people,r.shelter)
      run('UPDATE cases SET state=?,shelter=?,version=version+1 WHERE id=?',release?'pending':'arrived',release?null:r.shelter,id)
      log('#'+id+(release?' released beds at ':' checked in at ')+shelters.find(s=>s.id===r.shelter).name)
      return {id}
    })
  }
  function confirm({shelter,free,revision}){
    return atomic(()=>{
      const s=inventory().find(s=>s.id===shelter)
      check(s,'Unknown shelter')
      check(s.revision===revision,'Inventory changed. Reopen the shelter.',409)
      const held=requests().filter(r=>r.shelter===s.id).reduce((n,r)=>n+r.people,0)
      check(Number.isInteger(free)&&free>=0&&free<=s.capacity-held,'Enter 0 to '+(s.capacity-held)+' free beds, excluding assigned places.')
      run('UPDATE inventory SET free=?,verified=?,revision=revision+1 WHERE id=?',free,clock(),s.id)
      log(s.name+' confirmed '+free+' free beds')
      return {shelter}
    })
  }
  return {rank,reserve,confirm,transition,create:r=>atomic(()=>({id:add(r)})),
    snapshot:()=>atomic(()=>({engine,places,shelters:inventory(),requests:requests(),
      events:all('SELECT * FROM logs ORDER BY at DESC,id DESC LIMIT 100'),now:clock()})),
    close:()=>db.close()}
}
module.exports={makeStore,evaluate,km,engine}

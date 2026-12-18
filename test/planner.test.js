const {test}=require('node:test')
const assert=require('node:assert/strict')
const {planQueue}=require('../web/planner')
const {seed,actionOn}=require('../shift')
const desk=()=>seed(false)
test('Cedar + planner preserve the only suitable group space',()=>{
 const data=desk()
 data.requests=data.requests.slice(0,2)
 Object.assign(data.requests[0],{people:1,family:false,place:0,urgency:'Standard'})
 Object.assign(data.requests[1],{people:3,family:true,place:0})
 for(const s of data.shelters)s.free=s.id==='252'?3:s.id==='027'?1:0
 const {baseline,best}=planQueue(data.requests.map(r=>({request:r,matches:actionOn(data,'matches?id='+r.id,{},false)})))
 assert.equal(baseline.people,1)
 assert.equal(best.people,4)
 assert.deepEqual(best.picks.map(x=>x.id),['027','252'])
})
test('Urgency takes priority and a search cutoff always returns a feasible assignment',()=>{
 const match={allowed:true,id:'X',free:4,score:80,distance:1}
 const rows=[{request:{urgency:'Urgent',people:1},matches:[match]},{request:{urgency:'Standard',people:4},matches:[match]}]
 assert.equal(planQueue(rows).best.urgent,1)
 assert.equal(planQueue(rows,1).limited,true)
 assert.equal(planQueue(rows,1).best.people,1)
})
test('Empty and denied matches stay unassigned',()=>{
 const blocked=planQueue([{request:{people:2},matches:[{allowed:false,free:30}]}])
 assert.equal(blocked.best.people,0)
 assert.equal(blocked.best.picks[0],null)
})

const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createHash,randomUUID}=require('node:crypto')
const {createHandler}=require('../cloud/handler')
const {parseIntake}=require('../web/intake')
function setup(ai){
 const records=new Map()
 const store={
  async read(id){return structuredClone(records.get(id))},
  async write(id,prev,data,expires){
   // Force concurrent readers to reach the same revision before either can commit.
   await new Promise(resolve=>setImmediate(resolve))
   if(records.get(id)?.version!==prev?.version)return false
   records.set(id,{version:(prev?.version||0)+1,data:structuredClone(data),expires})
   return true
  }
 }
 const key=randomUUID(),h=createHandler(store,createHash('sha256').update(key).digest('hex'),ai)
 return async (route,body,room='desk',token=key)=>{
  const [p,id]=route.split('?id=')
  const res=await h({requestContext:{http:{method:body?'POST':'GET'}},headers:{'x-demo-key':token,'x-demo-room':room},
   rawPath:'/api/'+p,queryStringParameters:{id},body:body?JSON.stringify(body):undefined})
  return {status:res.statusCode,data:JSON.parse(res.body)}
 }
}
test('Cloud gate, separate rooms and validated request fields',async()=>{
 const call=setup()
 assert.equal((await call('state',null,'desk','wrong')).status,401)
 assert.equal((await call('state')).data.requests.length,4)
 assert.equal((await call('request',{place:0,people:1,family:false,accessible:false,urgency:'<unsafe>'})).status,400)
 assert.equal((await call('request',{place:2,people:3,family:true,accessible:true,urgency:'Urgent'})).status,200)
 assert.equal((await call('state',null,'demo-2')).data.requests.length,4)
 assert.equal((await call('state')).data.requests.length,5)
 assert.equal((await call('matches?id=5')).data[0].allowed,true)
 assert.equal((await call('extract',{phrase:'two'})).status,403)
})
test('Cloud conditional write retries re-evaluate eligibility on a competing reservation',async()=>{
 const call=setup()
 await call('state')
 for(let n=0;n<20;n++){
  const {data}=await call('trial',{})
  const results=await Promise.all([1,2].map(id=>call('attempt',{id,trial:data.id})))
  assert.deepEqual(results.map(x=>x.status).sort(),[200,409])
  const blocked=results.find(x=>x.status===409)
  assert.equal(blocked.data.remaining,0)
  assert.ok(blocked.data.alternative)
 }
 const match=(await call('matches?id=4')).data[0]
 const details={id:4,shelter:match.id,version:0,revision:match.revision}
 assert.equal((await call('reserve',details)).status,200)
 assert.equal((await call('reserve',details)).status,409)
 assert.equal((await call('case',{id:4,version:1,action:'release'})).status,200)
 assert.equal((await call('update',{shelter:match.id,revision:0,free:1})).status,409)
})
test('Extract validates optional model output and cannot set priority or create a record',async()=>{
 const call=setup(async phrase=>({place:2,people:phrase==='invalid'?44:3,accessible:false,family:true,urgency:'Urgent'}))
 await call('state')
 assert.equal((await call('extract',{phrase:'invalid'})).status,422)
 const {data}=await call('extract',{phrase:'Family of three at Red Fort'})
 assert.deepEqual(data,{place:2,people:3,accessible:false,family:true})
 assert.equal((await call('state')).data.requests.length,4)
})
test('English, Hindi, Tamil and ambiguous samples',()=>{
 for(const text of ['Three people near Red Fort, family','लाल किला के पास तीन लोग परिवार','செங்கோட்டை அருகில் மூன்று பேர் குடும்பம்','लाल किला ३ परिवार','செங்கோட்டை ௩ குடும்பம்']){
  const r=parseIntake(text)
  assert.equal(r.people,3);assert.equal(r.place,2);assert.equal(r.family,true)
 }
 assert.equal(parseIntake('Red Fort and Delhi Gate three people').place,'')
 assert.equal(parseIntake('Two people no wheelchair Old Delhi').accessible,false)
 assert.equal(parseIntake('one adult and two children at Red Fort').people,'')
})

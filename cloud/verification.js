// Private Lambda verification. Use only in an authorized, dedicated test account.
// Never place calls, publish an endpoint or accept contact details from an event.
const assert=require('node:assert/strict')
const {randomUUID}=require('node:crypto')
const {compareLandmarks}=require('../ml/compare')
const {parseIntake}=require('../web/intake')
const {example}=require('../shift')
const {engine}=require('../policy')

function verifyInference(){
 const reference=require('../ml/predictions.json')
 const candidate=require('../ml/gpu/predictions.json')
 assert.equal(reference.length,70)
 assert.equal(candidate.length,70)
 let baseCorrect=0,gpuCorrect=0
 for(const row of reference){
  const other=candidate.find(x=>x.text===row.text)
  const result=compareLandmarks(row.text)
  assert.equal(row.label,other.label)
  assert.equal(result.primary.place,row.prediction)
  assert.equal(result.candidate.place,other.prediction)
  if(result.primary.place===row.label)baseCorrect++
  if(result.candidate.place===row.label)gpuCorrect++
 }
 const sample=parseIntake('two near laal quila')
 assert.equal(sample.place,2)
 assert.equal(sample.people,2)
 assert.equal(compareLandmarks('agra fort').agree,false)
 const matches=example().map(row=>row.matches.filter(m=>m.allowed).length)
 assert.deepEqual(matches,[2,1])
 return {engine,examples:reference.length,baseCorrect,gpuCorrect,
   parity:true,eligibleSheltersPerGroup:matches,synthetic:true}
}
async function verifyDispatch(invoke){
 const room='lab-'+randomUUID().slice(0,16)
 const send=async(op,body={},id)=>invoke({op,room,body,id})
 const ok=async(...args)=>{
  const response=await send(...args)
  assert.equal(response.statusCode,200,'Unexpected '+args[0]+' result '+response.statusCode)
  return response.data
 }
 const before=await ok('state')
 assert.equal(before.requests.length,4)
 const options=await ok('matches',{},4)
 const target=options.find(x=>x.allowed)
 assert.ok(target)
 const stale=options.find(x=>x.id==='011')
 assert.equal(stale.allowed,false)
 const reserve={id:4,shelter:target.id,revision:target.revision,version:0}
 const race=await Promise.all([send('reserve',reserve),send('reserve',reserve)])
 const statuses=race.map(x=>x.statusCode).sort()
 assert.deepEqual(statuses,[200,409])
 const during=await ok('state')
 const beds=s=>s.shelters.find(x=>x.id===target.id).free
 assert.equal(beds(during),beds(before)-2)
 let version=1
 for(const action of ['assign','pickup','arrive','depart']){
  await ok('case',{action,id:4,version:version++,...(action==='assign'?{crew:'North'}:{})})
 }
 const after=await ok('state')
 assert.equal(beds(after),beds(before))
 assert.equal(after.requests.find(r=>r.id===4).state,'completed')
 assert.equal((await send('reserve',reserve)).statusCode,409)
 return {race:statuses,staleExcluded:true,initial:beds(before),held:beds(during),
         restored:beds(after),caseState:'completed',duplicateDenied:true}
}
function makeVerification(invoke){
 return async(event)=>{
  const left=Number(process.env.SESSION_ENDS_AT)-Math.floor(Date.now()/1000)
  if(!Number.isSafeInteger(left)||left<1||left>3600)return {statusCode:403}
  if(event?.op==='inference')return {statusCode:200,...verifyInference()}
  if(event?.op==='exercise')return {statusCode:200,...await verifyDispatch(invoke)}
  return {statusCode:400}
 }
}
module.exports={verifyInference,verifyDispatch,makeVerification}

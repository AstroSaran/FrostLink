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
  const context={accepting:!s.closed,requestOpen:r.state==='pending',places:r.people,available:s.free,
    minutesOld:s.age??-1,family:r.family,accessible:r.accessible,
    familySpace:s.familySpace,stepFree:s.stepFree}
  const answer=cedar.isAuthorized({principal:{type:'Role',id:'dispatcher'},
    action:{type:'Action',id:'reserve'},resource:{type:'Shelter',id:s.id},
    context,policies,entities:[]})
  check(answer.type==='success'&&!answer.response.diagnostics.errors.length,'Policy evaluation failed',500)
  const allowed=answer.response.decision==='allow'
  const reasons=[]
  if(s.closed) reasons.push('Intake paused')
  if(!context.requestOpen) reasons.push('Request already assigned')
  if(s.age===null||s.age>=30) reasons.push('Confirmation needed')
  if(s.free<r.people) reasons.push(s.free?'Too few beds':'Full')
  if(r.family&&!s.familySpace) reasons.push('No family space')
  if(r.accessible&&!s.stepFree) reasons.push('No step-free entry')
  const distance=Number.isFinite(s.lat)&&Number.isFinite(s.lng)?km(s,places[r.place]):null
  // Score only eligible candidates. Hard constraints must never be offset by distance.
  const components={capacity:30*Math.min(1,s.free/(r.people+4)),
    freshness:25*Math.max(0,1-(s.age??30)/30),
    proximity:distance===null?0:25/(1+distance/2),suitability:20}
  return {...s,distance:distance===null?null:+distance.toFixed(2),allowed,reasons,
    points:Object.fromEntries(Object.entries(components).map(([k,v])=>[k,+v.toFixed(1)])),
    score:allowed?Math.round(Object.values(components).reduce((a,b)=>a+b,0)):0}
}
module.exports={engine,minute,check,evaluate,km}

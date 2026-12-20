const {performance}=require('node:perf_hooks')
const {makeStore}=require('../store')
const {parseIntake}=require('../web/intake')
const {planQueue}=require('../web/planner')
const {serve}=require('../server')
const examples=require('../ml/predictions')
const db=makeStore()
const sets=db.snapshot().requests.map(request=>({request,matches:db.rank(request.id)}))
async function measure(n,fn){
 for(let i=0;i<10;i++)await fn(i)
 const times=[]
 for(let i=0;i<n;i++){
  const t=performance.now();await fn(i);times.push(performance.now()-t)
 }
 times.sort((a,b)=>a-b)
 return {n,p50:+times[Math.ceil(n/2)-1].toFixed(4),p95:+times[Math.ceil(.95*n)-1].toFixed(4)}
}
async function main(){
 const server=serve(db)
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 try{
 const base='http://127.0.0.1:'+server.address().port+'/api/'
 const data={runtime:process.version,unit:'ms',modelBytes:require('node:fs').statSync('web/model.js').size,
  intake:await measure(1000,i=>parseIntake(examples[i%examples.length].text)),
  cedar10:await measure(150,()=>db.rank(4)),
  planner4:await measure(150,()=>planQueue(sets)),
  stateHttp:await measure(120,async()=>{const r=await fetch(base+'state');if(!r.ok)throw Error('HTTP failure');return r.json()})}
 console.log(JSON.stringify(data))
 require('node:fs').writeFileSync('qa/benchmarks.json',JSON.stringify(data,null,2)+'\n')
 }finally{server.close();db.close()}
}
main()

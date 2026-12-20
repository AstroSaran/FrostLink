const {test}=require('node:test')
const assert=require('node:assert/strict')
const {makePrivateDispatcher}=require('../cloud/handler')
const {makeVerification}=require('../cloud/verification')
test('IAM-only test commands require explicit server configuration and no data calls for inference',async t=>{
 const env=['ENABLE_VERIFICATION','SESSION_ENDS_AT'].map(k=>[k,process.env[k]])
 t.after(()=>{for(const [key,value] of env)if(value===undefined)delete process.env[key];else process.env[key]=value})
 const run=require('../cloud/private').createPrivateHandler(()=>({}))
 process.env.SESSION_ENDS_AT=String(Math.floor(Date.now()/1000)+600)
 delete process.env.ENABLE_VERIFICATION
 assert.equal((await run({op:'inference',ENABLE_VERIFICATION:true})).statusCode,400)
 process.env.ENABLE_VERIFICATION='true'
 assert.equal((await run({op:'inference'})).parity,true)
 process.env.SESSION_ENDS_AT='0'
 assert.equal((await run({op:'inference'})).statusCode,403)
})
test('Private inference, duplicate prevention, crew transitions and closed window',async t=>{
 const initial=process.env.SESSION_ENDS_AT
 t.after(()=>{if(initial===undefined)delete process.env.SESSION_ENDS_AT
 else process.env.SESSION_ENDS_AT=initial})
 const rows=new Map()
 let conflicts=0
 const run=makeVerification(makePrivateDispatcher({
  async read(k){return structuredClone(rows.get(k))},
  async write(k,p,data,expires){
   await new Promise(resolve=>setImmediate(resolve))
   if(rows.get(k)?.version!==p?.version){conflicts++;return false}
   rows.set(k,structuredClone({version:(p?.version||0)+1,data,expires}))
   return true
  }
 }))
 process.env.SESSION_ENDS_AT='0'
 assert.equal((await run({op:'exercise'})).statusCode,403)
 process.env.SESSION_ENDS_AT=String(Math.floor(Date.now()/1000)+600)
 const scores=await run({op:'inference'})
 assert.equal(scores.baseCorrect,64)
 assert.equal(scores.gpuCorrect,59)
 assert.equal(rows.size,0)
 assert.equal((await run({op:'state'})).statusCode,400)
 const verified=await run({op:'exercise'})
 assert.equal(verified.statusCode,200)
 assert.equal(conflicts,1)
 assert.deepEqual(verified.race,[200,409])
 assert.equal(verified.initial,verified.restored)
 assert.equal(rows.size,1)
 assert.equal([...rows.values()][0].version,6)
})

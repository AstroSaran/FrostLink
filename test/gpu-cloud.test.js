const {test}=require('node:test')
const assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const fs=require('node:fs')
const {compareLandmarks}=require('../ml/compare')
const {makePrivateDispatcher}=require('../cloud/handler')
const metrics=require('../ml/gpu/metrics.json')
const rows=require('../ml/gpu/predictions.json')

test('GPU artifact integrity and held-out parity with Python for both models',()=>{
 const digest=f=>createHash('sha256').update(fs.readFileSync(require.resolve(f))).digest('hex')
 assert.equal(digest('../ml/landmarks.tsv'),metrics.source_sha256)
 assert.equal(digest('../ml/gpu/model.json'),metrics.model_sha256)
 const primary=require('../ml/predictions.json')
 assert.equal(rows.length,70)
 let correct=0,wrong=0
 for(const row of rows){
  const ref=primary.find(x=>x.text===row.text)
  assert.equal(ref.label,row.label)
  const result=compareLandmarks(row.text)
  assert.equal(result.primary.place,ref.prediction)
  assert.equal(result.candidate.place,row.prediction)
  assert.equal(result.reviewOnly,true)
  assert.equal(result.agree,ref.prediction===row.prediction)
  if(row.prediction===row.label)correct++
  else if(row.prediction!==-1)wrong++
 }
 assert.equal(correct,metrics.test.correct)
 assert.equal(wrong,metrics.test.incorrect_suggestions)
})
test('Private Lambda rejects missing, expired and overlong sessions before loading the SDK',async t=>{
 const {handler}=require('../cloud/private')
 const original=process.env.SESSION_ENDS_AT
 t.after(()=>{if(original===undefined)delete process.env.SESSION_ENDS_AT
 else process.env.SESSION_ENDS_AT=original})
 const now=Math.floor(Date.now()/1000)
 for(const expiry of [undefined,'x',now-1,now+4000]){
  if(expiry===undefined)delete process.env.SESSION_ENDS_AT
  else process.env.SESSION_ENDS_AT=String(expiry)
  assert.equal((await handler({op:'state'})).statusCode,403)
 }
})
test('Private dispatcher limits operations and keeps comparisons read-only',async()=>{
 const invoke=makePrivateDispatcher({})
 for(const event of [null,{op:'extract'},{op:'transcribe'},{op:'state',room:'../bad'},{op:'compare',body:{phrase:''}}])
  assert.equal((await invoke(event)).statusCode,400)
 const response=await invoke({op:'compare',body:{phrase:'agra fort'}})
 assert.equal(response.statusCode,200)
 assert.equal(response.data.primary.place,-1)
 assert.equal(response.data.candidate.place,2)
 assert.equal(response.data.agree,false)
 assert.equal((await invoke({op:'interpret',body:{phrase:'two near laal quila'}})).data.place,2)
})
test('Private dispatcher rechecks competing writes and isolates shifts with a simulated store',async()=>{
 const records=new Map()
 const invoke=makePrivateDispatcher({
  async read(k){return structuredClone(records.get(k))},
  async write(k,prev,data,expires){
   await new Promise(resolve=>setImmediate(resolve))
   if(records.get(k)?.version!==prev?.version)return false
   records.set(k,{version:(prev?.version||0)+1,data:structuredClone(data),expires})
   return true
  }
 })
 const {data}=await invoke({op:'state'})
 assert.equal(data.cloud.ai,false)
 assert.equal(data.cloud.speech,false)
 const match=(await invoke({op:'matches',id:4})).data[0]
 const command={op:'reserve',body:{id:4,shelter:match.id,version:0,revision:match.revision}}
 const raced=await Promise.all([invoke(command),invoke(command)])
 assert.deepEqual(raced.map(x=>x.statusCode).sort(),[200,409])
 const {data:other}=await invoke({op:'state',room:'second'})
 assert.deepEqual(other.requests.map(x=>x.version),data.requests.map(x=>x.version))
 assert.equal((await invoke(command)).statusCode,409)
})

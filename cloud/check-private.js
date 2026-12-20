// Exercise the staged handler, actual DynamoDB adapter and Cedar engine with a local SDK double.
// No CLI, credentials, network access or changes to AWS are needed.
const assert=require('node:assert/strict')
const {createPrivateHandler}=require('../.stage/cloud/private')
const {awsStore}=require('../.stage/cloud/handler')
const items=new Map()
let conflicts=0,operations=0
class GetItemCommand{constructor(input){this.input=input}}
class PutItemCommand{constructor(input){this.input=input}}
class DynamoDBClient{
 async send(command){
  operations++
  const v=command.input
  assert.equal(v.TableName,'simulated')
  if(command instanceof GetItemCommand){
   assert.equal(v.ConsistentRead,true)
   return {Item:structuredClone(items.get(v.Key.pk.S))}
  }
  assert.ok(command instanceof PutItemCommand)
  await new Promise(resolve=>setImmediate(resolve))
  const key=v.Item.pk.S
  const existing=items.get(key)
  const first=v.ConditionExpression==='attribute_not_exists(pk)'
  if(!first){
   assert.equal(v.ConditionExpression,'#rev = :old')
   assert.equal(v.ExpressionAttributeNames['#rev'],'rev')
  }
  if(first?!!existing:existing?.rev.N!==v.ExpressionAttributeValues[':old'].N){
   conflicts++
   throw Object.assign(new Error('Stale write'),{name:'ConditionalCheckFailedException'})
  }
  assert.equal(+v.Item.rev.N,Number(existing?.rev.N||0)+1)
  assert.ok(+v.Item.expires.N>Math.floor(Date.now()/1000))
  items.set(key,structuredClone(v.Item))
  return {}
 }
}
async function run(){
 process.env.TABLE_NAME='simulated'
 process.env.SESSION_ENDS_AT=String(Math.floor(Date.now()/1000)+300)
 const invoke=createPrivateHandler(()=>awsStore({DynamoDBClient,GetItemCommand,PutItemCommand}))
 const result=await invoke({op:'compare',body:{phrase:'agra fort'}})
 assert.equal(result.data.agree,false)
 assert.equal(result.data.candidate.place,2)
 assert.equal((await invoke({op:'interpret',body:{phrase:'two near laal quila'}})).data.place,2)
 assert.equal(operations,0)
 const {net,gaps}= (await invoke({op:'directory'})).data
 assert.equal(net.Chennai.rows.length,55)
 assert.equal(gaps.examples,3716)
 const room='field-regional'
 assert.ok((await invoke({op:'state',room})).data.field)
 const review={op:'site-check',room,body:{city:'Chennai',shelter:'MAA-001',method:'On site',capacity:5,free:2,observedAt:Date.now(),confirmed:true,revision:0,closed:false}}
 assert.equal((await invoke(review)).statusCode,200)
 assert.equal((await invoke(review)).statusCode,409)
 const state=(await invoke({op:'state',room})).data
 assert.equal(state.regional['MAA-001'].free,2)
 assert.equal(state.shelters.length,0)
 assert.equal((await invoke({op:'state'})).data.requests.length,4)
 const match=(await invoke({op:'matches',id:4})).data[0]
 const cmd={op:'reserve',body:{id:4,shelter:match.id,revision:match.revision,version:0}}
 const race=await Promise.all([invoke(cmd),invoke(cmd)])
 assert.deepEqual(race.map(r=>r.statusCode).sort(),[200,409])
 assert.equal(conflicts,1)
 const record=items.get('shift-desk')
 assert.equal(record.rev.N,'2')
 assert.ok(!record.payload.S.includes('agra fort'))
 process.env.ENABLE_VERIFICATION='false'
 assert.equal((await invoke({op:'exercise',ENABLE_VERIFICATION:true})).statusCode,400)
 process.env.ENABLE_VERIFICATION='true'
 const scores=await invoke({op:'inference'})
 assert.equal(scores.parity,true)
 assert.equal(scores.baseCorrect,64)
 assert.equal(scores.gpuCorrect,59)
 const check=await invoke({op:'exercise'})
 assert.deepEqual(check.race,[200,409])
 assert.equal(check.caseState,'completed')
 assert.equal(check.initial,check.restored)
 assert.equal(conflicts,2)
 assert.equal(items.size,3)
 assert.ok(items.has('shift-field-regional'))
 assert.deepEqual(items.get('shift-desk'),record)
 console.log('Staged local verification',JSON.stringify({scores,check}))
 const previous=operations
 process.env.SESSION_ENDS_AT='0'
 assert.equal((await invoke({op:'state'})).statusCode,403)
 assert.equal((await invoke({op:'exercise'})).statusCode,403)
 assert.equal(operations,previous)
 console.log('PASS staged Lambda and Cedar, comparison, conditional writes, expiry. Simulated DynamoDB calls:',operations)
}
run().catch(error=>{console.error(error);process.exitCode=1})

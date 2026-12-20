// Server-side Lambda Invoke transport. No browser keys, public endpoint or cloud fallback writes.
const {execFile}=require('node:child_process')
const {promisify}=require('node:util')
const os=require('node:os'),fs=require('node:fs/promises'),path=require('node:path')
const run=promisify(execFile)
const arnPattern=/^arn:aws:lambda:([a-z]{2}-[a-z]+-\d):\d{12}:function:[Ff]rost[Ll]ink[-a-zA-Z0-9_]{0,55}$/
const allowed={
 GET:new Set(['state','directory','matches','transfer','example']),
 POST:new Set(['site-check','update','observations','request','batch','case','reserve','trial','attempt'])
}
function providerFailure(){
 return {statusCode:503,data:{error:'Private AWS response unavailable. Check activity before retrying a write.'}}
}
async function viaCli({arn,region},input,runner=run){
 const temp=await fs.mkdtemp(path.join(os.tmpdir(),'frostlink-aws-'))
 try{
  await fs.writeFile(path.join(temp,'event.json'),JSON.stringify(input),{mode:0o600,flag:'wx'})
  const params=['lambda','invoke','--function-name',arn,'--region',region,'--invocation-type','RequestResponse',
   '--no-cli-pager','--cli-read-timeout','24','--cli-connect-timeout','4','--output','json',
   '--payload','fileb://event.json','reply.json']
  const {stdout}=await runner('aws',params,{cwd:temp,windowsHide:true,timeout:29000,maxBuffer:65536,
   env:{...process.env,AWS_MAX_ATTEMPTS:'1',AWS_IGNORE_CONFIGURED_ENDPOINT_URLS:'true',AWS_CLI_AUTO_PROMPT:'off'}})
  const metadata=JSON.parse(stdout)
  if(metadata.StatusCode!==200||metadata.FunctionError)throw Error('Lambda invocation failed')
  return JSON.parse(await fs.readFile(path.join(temp,'reply.json'),'utf8'))
 }finally{
  // Only the two files created for this invocation are removed.
  await Promise.all(['event.json','reply.json'].map(name=>fs.rm(path.join(temp,name),{force:true})))
  await fs.rmdir(temp)
 }
}
function createBridge({arn,expires,creditsChecked,limit=100,clock=Date.now,invoke=viaCli}){
 const region=typeof arn==='string'&&arnPattern.exec(arn)?.[1]
 const started=clock()
 if(!creditsChecked||!region||!Number.isSafeInteger(expires)||expires<=started||expires>started+900000||
    !Number.isInteger(limit)||limit<1||limit>100)throw Error('Private AWS requires verified coverage, a FrostLink Lambda ARN, a 1-100 call limit and a deadline within 15 minutes.')
 let attempts=0
 return async(method,op,room,id,body)=>{
  if(!allowed[method]?.has?.(op)||!/^[a-z0-9-]{1,40}$/.test(room))return {statusCode:400,data:{error:'Unsupported bridge operation'}}
  const now=clock()
  if(now<started||now>=expires)return {statusCode:403,data:{error:'Private AWS session ended. No local inventory was changed.'}}
  if(attempts>=limit)return {statusCode:429,data:{error:'Private AWS call limit reached. Automatic refresh suspended.'}}
  const event={room,op}
  if(op==='matches'||op==='transfer')event.id=id
  if(method==='POST')event.body=body
  attempts++
  try{
   const result=await invoke({arn,region},event)
   if(![200,400,403,404,409,410,413,422,429,503].includes(result?.statusCode))return providerFailure()
   if(result.statusCode!==200)return {statusCode:result.statusCode,data:result.data?.error?result.data:{error:'Private desk rejected the request. Check the session and refresh.'}}
   if(!result.data||typeof result.data!=='object')return providerFailure()
   if(op==='state'){
    if(!result.data.cloud||result.data.cloud.room!==room||!Array.isArray(result.data.requests))return providerFailure()
    result.data.secure=true
    result.data.privateAWS={expires,remaining:limit-attempts}
   }
   return {statusCode:200,data:result.data}
  }catch{return providerFailure()}
 }
}
function fromEnvironment(env=process.env){
 return createBridge({arn:env.FROSTLINK_FUNCTION_ARN,expires:Number(env.FROSTLINK_END_UTC)*1000,
   creditsChecked:env.FROSTLINK_COVERAGE_VERIFIED==='yes',limit:Number(env.FROSTLINK_CALL_LIMIT||100)})
}
module.exports={createBridge,fromEnvironment,viaCli}

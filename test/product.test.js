const {test}=require('node:test')
const assert=require('node:assert/strict')
const {predictLandmark}=require('../web/recognize')
const {parseIntake}=require('../web/intake')
const {makeStore}=require('../store')
const {serve}=require('../server')
const {sessionGate}=require('../desktop')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {createHash,randomUUID}=require('node:crypto')

test('JS model reproduces Python on every held-out phrase, including abstentions',()=>{
 const rows=require('../ml/predictions')
 for(const row of rows)assert.equal(predictLandmark(row.text).place,row.prediction)
 assert.equal(rows.length,70)
 assert.equal(rows.filter(x=>x.prediction===x.label).length,require('../ml/metrics').test.correct)
})
test('ML resolves transliteration and asks for review when unclear',()=>{
 const r=parseIntake('two near laal quila')
 assert.equal(r.place,2);assert.equal(r.people,2);assert.equal(r.method,'model')
 assert.equal(parseIntake('two people near the airport').place,'')
 assert.equal(parseIntake('Red Fort or Delhi Gate').place,'')
 assert.equal(parseIntake('two near lal qila without a wheelchair').review,true)
})
async function fixture(t,bridge=null){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'frostlink-session-'))
 const grant=path.join(dir,'grant'),file=path.join(dir,'test.sqlite')
 const db=makeStore(file)
 const server=serve(db,sessionGate(grant,!!bridge),bridge)
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const base='http://127.0.0.1:'+server.address().port
 const ticket=randomUUID().replaceAll('-','').repeat(2)
 fs.writeFileSync(grant,JSON.stringify({digest:createHash('sha256').update(ticket).digest('hex'),until:Date.now()+60000}))
 const login=()=>fetch(base+'/session',{redirect:'manual',method:'POST',headers:{origin:'null'},body:'ticket='+ticket})
 const result=await login()
 const cookie=result.headers.get('set-cookie').split(';')[0]
 const call=(route,body,headers={})=>fetch(base+'/api/'+route,{headers:{cookie,'Content-Type':'application/json',...headers},...(body?{method:'POST',body:JSON.stringify(body)}:{})})
 t.after(async()=>{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));db.close();fs.rmSync(dir,{recursive:true,force:true})})
 return {base,login,result,call}
}
test('Local login is one-use, locks on command, and rejects cross-origin and unsigned requests',async t=>{
 const {base,login,result,call}=await fixture(t)
 assert.equal(result.status,303)
 assert.equal((await login()).status,403)
 assert.equal((await fetch(base+'/api/state')).status,401)
 assert.equal((await call('state')).status,200)
 assert.equal((await call('request',{people:2,place:1},{origin:'https://invalid.example'})).status,403)
 assert.equal((await call('lock',{})).status,200)
 assert.equal((await call('state')).status,401)
})
test('Empty shifts have no assumed free beds and keep updates separate',async t=>{
 const {call}=await fixture(t)
 const h={'x-demo-room':'blank-training'}
 const data=await (await call('state',null,h)).json()
 assert.equal(data.requests.length,0);assert.ok(data.shelters.every(x=>x.free===0&&x.verified===null))
 assert.equal((await call('request',{place:1,people:2},h)).status,200)
 assert.equal((await call('update',{shelter:'252',revision:0,free:3},h)).status,200)
 assert.equal((await call('reserve',{id:1,version:0,revision:1,shelter:'252'},h)).status,200)
 assert.equal((await (await call('state')).json()).requests.length,4)
 assert.equal((await call('state',null,{'x-demo-room':'../unsafe'})).status,400)
})
test('Backend suggestions store anonymous counters only and do not create requests',async t=>{
 const {call}=await fixture(t)
 assert.equal((await (await call('interpret',{phrase:'two near laal quila'})).json()).ml.place,2)
 assert.equal((await call('interpret',{phrase:'a'.repeat(401)})).status,400)
 assert.equal((await call('interpret',{phrase:'a'.repeat(5000)})).status,413)
 assert.equal((await call('interpret',[])).status,400)
 assert.deepEqual(await (await call('metrics')).json(),{calls:1,model:1,dictionary:0,manual:0})
 const state=await (await call('state')).json()
 assert.equal(state.requests.length,4)
 assert.equal(JSON.stringify(state).includes('quila'),false)
})
test('SSE signals updates to connected dispatchers without sending any case data',async t=>{
 const {call}=await fixture(t)
 const feed=await call('events')
 const reader=feed.body.getReader()
 await reader.read()
 await call('request',{place:3,people:4})
 const next=await reader.read()
 assert.equal(Buffer.from(next.value).toString().trim(),'data: changed')
 await reader.cancel()
})
test('Network failure after a committed reservation cannot double-book on retry',()=>{
 const db=makeStore(),hold={shelter:'252',revision:0,id:4,version:0}
 db.reserve(hold)
 assert.throws(()=>db.reserve(hold),{status:409})
 assert.equal(db.snapshot().shelters.find(x=>x.id==='252').free,6)
 db.close()
})

test('Signed desktop comparison is read-only and validates text',async t=>{
 const {call,base}=await fixture(t)
 const before=await (await call('state')).json()
 const output=await (await call('compare',{phrase:'agra fort'})).json()
 assert.equal(output.agree,false)
 assert.equal(output.primary.place,-1)
 assert.equal(output.candidate.place,2)
 assert.equal((await call('compare',{phrase:' '})).status,400)
 assert.equal((await call('compare',{phrase:'x'.repeat(401)})).status,400)
 assert.equal((await fetch(base+'/api/compare',{method:'POST',body:'{}'})).status,401)
 assert.deepEqual((await (await call('state')).json()).requests,before.requests)
})

test('Signed field API exposes real reports, separates training shifts and resolves a last-place race',async t=>{
 const {call}=await fixture(t)
 const h={'x-demo-room':'field-ci'}
 const {catalog,model}=await (await call('directory',null,h)).json()
 assert.equal(catalog.rows.length,383)
 assert.equal(model.test.n,231)
 for(const asset of ['portal.css','atlas.js','boundaries.js','relief.js','studio.js','pulse.js','pulse.css']){
  const assetRes=await fetch((await call('state',null,h)).url.split('/api/')[0]+'/'+asset)
  assert.equal(assetRes.status,200)
  assert.match(assetRes.headers.get('content-type'),asset.endsWith('.css')?/css/:/javascript/)
 }
 const current=async()=>await (await call('state',null,h)).json()
 assert.equal((await current()).field,true)
 const supplement={date:'2026-12-18',revision:0,rows:[['001',2,null]]}
 assert.equal((await call('observations',supplement,h)).status,200)
 assert.equal((await call('observations',supplement,h)).status,409)
 assert.equal((await call('observations',supplement)).status,400)
 assert.equal((await current()).shelters.length,0)
 const report={shelter:'003',revision:0,confirmed:true,method:'Phone',free:1,closed:false,observedAt:Date.now(),familySpace:false,stepFree:false,lat:null,lng:null}
 assert.equal((await call('update',report,h)).status,200)
 for(let i=0;i<2;i++)await call('request',{place:0,people:1},h)
 const results=await Promise.all([1,2].map(id=>call('reserve',{id,accepted:true,version:0,shelter:'003',revision:1},h)))
 assert.deepEqual(results.map(x=>x.status).sort(),[200,409])
 assert.equal((await current()).shelters[0].free,0)
})

const {createBridge,fromEnvironment,viaCli}=require('../cloud/bridge')
const {createPrivateHandler}=require('../cloud/private')
const demoArn='arn:aws:lambda:ap-south-1:000000000000:function:frostlink-review-Desk'
test('Private desktop refuses an unverified, overlong or misdirected session',()=>{
 assert.throws(()=>fromEnvironment({}))
 const options={arn:demoArn,creditsChecked:true,expires:Date.now()+60000}
 for(const bad of [{expires:0},{creditsChecked:false},{expires:Date.now()+901000},{limit:101},{limit:0},{arn:demoArn+' /bad'},{arn:'other'}]){
  assert.throws(()=>createBridge({...options,...bad}))
 }
 assert.throws(()=>serve(null,null,createBridge(options)))
})
test('Private transport bounds calls, stops at expiry and never exposes provider messages',async()=>{
 let calls=0,now=40
 const bridge=createBridge({arn:demoArn,creditsChecked:true,expires:1000,limit:2,clock:()=>now,
  invoke:async()=>{calls++;throw Error('internal provider diagnostic')}})
 assert.equal((await bridge('POST','extract','desk')).statusCode,400)
 assert.equal((await bridge('POST','interpret','desk')).statusCode,400)
 assert.equal((await bridge('GET','state','../desk')).statusCode,400)
 const result=await bridge('GET','state','desk')
 assert.equal(result.statusCode,503)
 assert.doesNotMatch(result.data.error,/internal provider diagnostic/)
 assert.equal((await bridge('GET','state','desk')).statusCode,503)
 assert.equal((await bridge('GET','state','desk')).statusCode,429)
 now=1000
 assert.equal((await bridge('GET','state','desk')).statusCode,403)
 assert.equal(calls,2)
})
test('Lambda CLI request uses a byte payload, rejects FunctionError and clears temporary files',async()=>{
 let temp
 const event={op:'state',room:'field-delhi'}
 const options={arn:demoArn,region:'ap-south-1'}
 const result=await viaCli(options,event,async(exe,args,config)=>{
  temp=config.cwd
  assert.equal(exe,'aws')
  assert.equal(config.env.AWS_MAX_ATTEMPTS,'1')
  assert.ok(args.includes('fileb://event.json')&&args.includes('RequestResponse'))
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(temp,'event.json'))),event)
  fs.writeFileSync(path.join(temp,'reply.json'),'{"statusCode":200,"data":{}}')
  return {stdout:'{"StatusCode":200}'}
 })
 assert.equal(result.statusCode,200)
 assert.ok(!fs.existsSync(temp))
 await assert.rejects(viaCli(options,event,async(exe,args,config)=>{
  temp=config.cwd
  return {stdout:'{"FunctionError":"Unhandled","StatusCode":200}'}
 }))
 assert.ok(!fs.existsSync(temp))
})
test('Authenticated desktop dispatch through the private handler preserves conflicts and isolates free text',async t=>{
 const prev=process.env.SESSION_ENDS_AT
 t.after(()=>{if(prev===undefined)delete process.env.SESSION_ENDS_AT;else process.env.SESSION_ENDS_AT=prev})
 process.env.SESSION_ENDS_AT=String(Math.floor(Date.now()/1000)+300)
 const items=new Map(),received=[]
 const handler=createPrivateHandler(()=>({
  read:async key=>structuredClone(items.get(key)),
  write:async(key,last,data,expires)=>{
   if(items.get(key)?.version!==last?.version)return false
   items.set(key,{data:structuredClone(data),version:(last?.version||0)+1,expires});return true
  }
 }))
 let offline=false
 const bridge=createBridge({arn:demoArn,creditsChecked:true,expires:Date.now()+300000,invoke:async(target,event)=>{
  if(offline)throw Error('offline')
  received.push(event)
  return handler(event)
 }})
 const {base,call}=await fixture(t,bridge)
 assert.equal((await fetch(base+'/api/state')).status,401)
 assert.equal(received.length,0)
 const h={'x-demo-room':'field-delhi'}
 const snapshot=await (await call('state',null,h)).json()
 assert.equal(snapshot.privateAWS.remaining,99)
 assert.equal(snapshot.field,true)
 assert.equal(snapshot.shelters.length,0)
 assert.equal((await (await call('directory',null,h)).json()).catalog.rows.length,383)
 assert.equal((await (await call('interpret',{phrase:'two near laal quila'},h)).json()).place,2)
 assert.equal(received.length,2)
 assert.equal((await call('request',{place:2,people:2},h)).status,200)
 assert.equal((await (await call('state',null,h)).json()).requests.length,1)
 const practice=await (await call('state')).json()
 assert.equal(practice.requests.length,4)
 const top=(await (await call('matches?id=4')).json())[0]
 const payload={id:4,shelter:top.id,revision:top.revision,version:0}
 const race=await Promise.all([call('reserve',payload),call('reserve',payload)])
 assert.deepEqual(race.map(r=>r.status).sort(),[200,409])
 assert.equal((await call('exercise',{})).status,400)
 offline=true
 assert.equal((await call('request',{place:2,people:1},h)).status,503)
 offline=false
 assert.equal((await (await call('state',null,h)).json()).requests.length,1)
 assert.doesNotMatch(JSON.stringify(received),/quila/)
})
test('Movie and poster support HTTP range playback and the Lambda binary contract',async t=>{
 const {base}=await fixture(t)
 const file=fs.readFileSync(path.join(__dirname,'../web/delhi-night.mp4'))
 const url=base+'/delhi-night.mp4'
 const part=await fetch(url,{headers:{Range:'bytes=0-31'}})
 assert.equal(part.status,206)
 assert.equal(part.headers.get('content-type'),'video/mp4')
 assert.deepEqual(Buffer.from(await part.arrayBuffer()),file.subarray(0,32))
 const tail=await fetch(url,{headers:{Range:'bytes=-30'}})
 assert.deepEqual(Buffer.from(await tail.arrayBuffer()),file.subarray(-30))
 assert.equal((await fetch(url,{headers:{Range:'bytes=90000000-'}})).status,416)
 assert.equal((await fetch(base+'/delhi-night.jpg')).headers.get('content-type'),'image/jpeg')
 assert.equal((await fetch(base+'/night.css')).status,200)
 assert.equal((await fetch(base+'/scene.js')).status,200)
 const serveAsset=require('../cloud/handler').createHandler({},null)
 const encoded=await serveAsset({requestContext:{http:{method:'GET'}},rawPath:'/delhi-night.mp4'})
 assert.equal(encoded.isBase64Encoded,true)
 assert.ok(Buffer.byteLength(JSON.stringify(encoded))<6*1024*1024)
 assert.deepEqual(Buffer.from(encoded.body,'base64'),file)
})
test('Concurrent regional API checks create a single isolated inventory record',async t=>{
 const {base,call}=await fixture(t)
 const h={'x-demo-room':'field-cities'}
 assert.equal((await fetch(base+'/api/public-board')).status,401)
 const data=await (await call('directory',null,h)).json()
 assert.equal(data.net.Surat.rows.length,7)
 assert.equal(data.gaps.test.n,383)
 const cmd={city:'Chennai',shelter:'MAA-001',confirmed:true,method:'On site',capacity:12,free:5,observedAt:Date.now(),revision:0,closed:false}
 const responses=await Promise.all([call('site-check',cmd,h),call('site-check',cmd,h)])
 assert.deepEqual(responses.map(v=>v.status).sort(),[200,409])
 const out=await (await call('state',null,h)).json()
 assert.equal(out.regional['MAA-001'].free,5)
 assert.equal(out.shelters.length,0)
 assert.ok(!(await (await call('state',null,{'x-demo-room':'field-other'})).json()).regional?.['MAA-001'])
})

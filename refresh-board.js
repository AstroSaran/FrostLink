// Rehearse the entire authenticated HTTP read in a disposable, loopback-only instance.
// Keep only validated numeric counts. The operator must review before merging into a shift.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {randomBytes,createHash}=require('node:crypto')
const {makeStore}=require('./store')
const {serve}=require('./server')
const {sessionGate}=require('./desktop')
const assert=require('node:assert/strict')
async function refreshBoard(){
 const folder=fs.mkdtempSync(path.join(os.tmpdir(),'fl-feed-'))
 const grant=path.join(folder,'grant')
 const db=makeStore(':memory:')
 const server=serve(db,sessionGate(grant))
 try{
  await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok))
  const url='http://127.0.0.1:'+server.address().port
  assert.equal((await fetch(url+'/api/public-board')).status,401)
  const ticket=randomBytes(32).toString('hex')
  fs.writeFileSync(grant,JSON.stringify({digest:createHash('sha256').update(ticket).digest('hex'),until:Date.now()+30000}))
  const login=await fetch(url+'/session',{method:'POST',redirect:'manual',headers:{origin:'null'},body:'ticket='+ticket})
  assert.equal(login.status,303)
  const cookie=login.headers.get('set-cookie').split(';')[0]
  const read=async route=>{
   const r=await fetch(url+'/api/'+route,{headers:{cookie,'x-demo-room':'field-check'}})
   if(!r.ok)throw Error(route+' failed with HTTP '+r.status)
   return r.json()
  }
  const state=await read('state')
  assert.ok(state.local&&state.field&&!state.shelters.length)
  const data=await read('public-board')
  assert.ok(!data.stale&&!data.cached&&data.days.length===7)
  const copy=await read('public-board')
  assert.ok(copy.cached)
  assert.deepEqual(copy.days,data.days)
  assert.deepEqual((await read('state')).shelters,[])
  console.log('Authenticated board read and cache passed. Shift unchanged.',data.published)
  for(const {date,rows} of data.days){
   const night=rows.filter(row=>row[2]!==null)
   console.log(date,night.length,'night reports,',night.reduce((s,r)=>s+r[2],0),'recorded')
  }
  const file=path.join(__dirname,'data','public-board.json')
  const saved=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):null
  if(saved&&saved.days.at(-1).date>data.days.at(-1).date)throw Error('Source is older than saved data')
  fs.writeFileSync(file+'.tmp',JSON.stringify(data)+'\n')
  fs.renameSync(file+'.tmp',file)
 }finally{
  server.closeAllConnections()
  server.close()
  db.close()
  if(fs.existsSync(grant))fs.unlinkSync(grant)
  fs.rmdirSync(folder)
 }
}
refreshBoard().catch(err=>{console.error('Keeping the previous portable report.',err.message);process.exitCode=1})

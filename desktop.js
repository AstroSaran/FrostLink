// Local OS account is the trust boundary. Never print the handshake or cookie.
const fs=require('node:fs')
const path=require('node:path')
const {randomBytes,createHash}=require('node:crypto')
const {serve}=require('./server')
const {makeStore}=require('./store')
const home=path.join(__dirname,'.local')
const port=4173,base='http://127.0.0.1:'+port
const file=path.join(home,'FrostLink.html')
const grant=path.join(home,'grant')
const nonce=()=>randomBytes(32).toString('hex')
const hash=s=>createHash('sha256').update(s).digest('hex')
function sessionGate(ticketFile=grant,cloud=false){
 const keys=new Map()
 return (req,res,p)=>{
  if(p==='/health'&&req.method==='GET'){
   res.writeHead(200,{'Content-Type':'text/plain','x-frostlink-backend':cloud?'aws':'local'});res.end('FrostLink-3');return false
  }
  if(p==='/session'&&req.method==='POST'){
   let body=''
   req.on('data',buf=>{if(body.length<128)body+=buf})
   req.on('end',()=>{
    try{
     const permit=JSON.parse(fs.readFileSync(ticketFile,'utf8'))
     if(permit.until>Date.now()&&/^ticket=[0-9a-f]{64}$/.test(body)&&hash(body.slice(7))===permit.digest){
      fs.unlinkSync(ticketFile)
      const cookie=nonce()
      keys.set(hash(cookie),Date.now()+8*3600000)
      res.writeHead(303,{'Location':'/','Set-Cookie':'fl_session='+cookie+'; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800','cache-control':'no-store'})
      return res.end()
     }
    }catch{}
    res.writeHead(403);res.end('Launch expired. Reopen Start-FrostLink.cmd.')
   })
   return false
  }
  if(!p.startsWith('/api/'))return true
  const sid=hash((req.headers.cookie||'').match(/(?:^|; *)fl_session=([a-f0-9]{64})/)?.[1]||'')
  for(const [key,deadline] of keys)if(deadline<=Date.now())keys.delete(key)
  if(keys.has(sid)){
   if(p==='/api/lock'&&req.method==='POST'){keys.delete(sid);res.end('{}');return false}
   return true
  }
  res.writeHead(401,{'content-type':'application/json','cache-control':'no-store'})
  res.end(JSON.stringify({error:'Open Start-FrostLink.cmd to unlock this local desk.'}))
  return false
 }
}
async function main(){
 const useAWS=process.argv.includes('--private-aws')
 const bridge=useAWS?require('./cloud/bridge').fromEnvironment():null
 fs.mkdirSync(home,{recursive:true})
 let online=false
 try{
  const res=await fetch(base+'/health',{signal:AbortSignal.timeout(1300)})
  if((await res.text())!=='FrostLink-3'||useAWS||res.headers.get('x-frostlink-backend')==='aws')throw Error('Port already in use. Stop the other desktop session before switching backends.')
  online=true
 }catch(e){if(e.cause?.code!=='ECONNREFUSED')throw e}
 if(!online){
  const db=useAWS?null:makeStore(path.join(home,'operations.sqlite'))
  const server=serve(db,sessionGate(grant,useAWS),bridge)
  if(useAWS)server.requestTimeout=32000
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve)})
  console.log('FrostLink listening at '+base)
  const shutdown=()=>{server.closeAllConnections();server.close(()=>db?.close())}
  if(useAWS)setTimeout(shutdown,Math.max(1,Number(process.env.FROSTLINK_END_UTC)*1000-Date.now())).unref()
  process.once('SIGINT',shutdown)
  process.once('SIGTERM',shutdown)
 }
 const secret=nonce()
 fs.writeFileSync(grant,JSON.stringify({digest:hash(secret),until:Date.now()+90000}),{mode:0o600})
 fs.writeFileSync(file,'<!doctype html><title>Opening FrostLink</title><form method="post" action="'+base+'/session"><input type="hidden" name="ticket" value="'+secret+'"><button>Open dispatch</button></form><script>document.forms[0].submit()</script>',{mode:0o600})
 console.log('If your browser stays closed, open .local/FrostLink.html within 90 seconds.')
 if(!process.argv.includes('--headless')){
  const child=require('node:child_process').spawn('explorer.exe',[file],{windowsHide:true,detached:true,stdio:'ignore'})
  child.on('error',()=>console.log('Open .local/FrostLink.html to sign in.'));child.unref()
 }
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
module.exports={sessionGate,start:main}

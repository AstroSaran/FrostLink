const http=require('node:http')
const fs=require('node:fs')
const {join}=require('node:path')
const {randomUUID}=require('node:crypto')
const {makeStore}=require('./store')
const assets={'/planner.js':'web/planner.js','/intake.js':'web/intake.js','/delhi.js':'web/delhi.js','/':'web/index.html','/app.js':'web/app.js','/style.css':'web/style.css',
  '/leaflet.js':'node_modules/leaflet/dist/leaflet.js','/leaflet.css':'node_modules/leaflet/dist/leaflet.css'}
function serve(db){
  const trials=new Map()
  function trial(){
    const id=randomUUID(), t=makeStore(':memory:',Date.now,true)
    trials.set(id,t)
    setTimeout(()=>{trials.delete(id); t.close()},60000).unref()
    return {id}
  }
  const server=http.createServer(async(req,res)=>{
    const reply=(data,status=200)=>{
      res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'})
      res.end(JSON.stringify(data))
    }
    try{
      const host=req.headers.host
      if(!/^(localhost|127\.0\.0\.1):\d+$/.test(host)||(req.headers.origin&&req.headers.origin!=='http://'+host))
        return reply({error:'Local requests only'},403)
      const {pathname:p,searchParams:q}=new URL(req.url,'http://'+host)
      if(req.method==='GET'){
        if(Object.hasOwn(assets,p)){
          res.writeHead(200,{'content-type':(p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'text/html')+'; charset=utf-8',
            'cache-control':'no-cache','x-content-type-options':'nosniff',
            'content-security-policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'"})
          return res.end(fs.readFileSync(join(__dirname,assets[p])))
        }
        if(p==='/api/example')return reply(require('./shift').example())
        if(p==='/api/state') return reply(db.snapshot())
        if(p==='/api/matches') return reply(db.rank(Number(q.get('id'))))
      }
      if(req.method==='POST'&&req.headers['content-type']==='application/json'){
        let body=''
        for await(const chunk of req){body+=chunk;if(body.length>4096)return reply({error:'Payload too large'},413)}
        const b=JSON.parse(body)
        if(!b||typeof b!=='object')return reply({error:'Invalid request'},400)
        if(p==='/api/trial')return reply(trial())
        if(p==='/api/attempt'){
          const t=trials.get(b.trial)
          if(!t)return reply({error:'Expired test'},410)
          try{return reply(t.reserve({id:b.id,shelter:'098',version:0,revision:0}))}
          catch(e){
            if(e.status!==409)throw e
            return reply({error:e.message,alternative:t.rank(b.id).find(s=>s.allowed)?.name,remaining:t.snapshot().shelters.find(s=>s.id==='098').free},409)
          }
        }
        const endpoints={'/api/request':db.create,'/api/reserve':db.reserve,'/api/update':db.confirm,'/api/case':db.transition}
        if(Object.hasOwn(endpoints,p))return reply(endpoints[p](b))
      }
      reply({error:'Unknown route'},404)
    }catch(err){
      const status=err.status||(err instanceof SyntaxError?400:500)
      if(status===500)console.error(err)
      reply({error:status===500?'Internal error':err.message},status)
    }
  })
  return server
}
if(require.main===module){
  const port=Number(process.env.PORT||4173)
  const app=serve(makeStore(join(__dirname,'dispatch.sqlite')))
  app.listen(port,'127.0.0.1',()=>console.log('FrostLink demo at http://127.0.0.1:'+port))
}
module.exports={serve}

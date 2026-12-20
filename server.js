const http=require('node:http')
const fs=require('node:fs')
const {join}=require('node:path')
const {randomUUID}=require('node:crypto')
const {makeStore}=require('./store')
const assets={'/wards.js':'web/wards.js','/streets.js':'web/streets.js','/citymap.js':'web/citymap.js','/advanced.js':'web/advanced.js','/advanced.css':'web/advanced.css','/pulse.js':'web/pulse.js','/relief.js':'web/relief.js','/studio.js':'web/studio.js','/pulse.css':'web/pulse.css','/scene.js':'web/scene.js','/night.css':'web/night.css','/delhi-night.mp4':'web/delhi-night.mp4','/delhi-night.jpg':'web/delhi-night.jpg','/board.js':'web/board.js','/boundaries.js':'web/boundaries.js','/atlas.js':'web/atlas.js','/portal.css':'web/portal.css','/planner.js':'web/planner.js','/model.js':'web/model.js','/recognize.js':'web/recognize.js','/intake.js':'web/intake.js','/delhi.js':'web/delhi.js','/':'web/index.html','/app.js':'web/app.js','/style.css':'web/style.css',
  '/leaflet.js':'node_modules/leaflet/dist/leaflet.js','/leaflet.css':'node_modules/leaflet/dist/leaflet.css'}
function serve(primary,gate,privateBridge){
  const publicBoard=require('./source-feed').createFeed()
  if(privateBridge&&!gate)throw Error('Private AWS requires a desktop session gate')
  const rooms=new Map([['desk',primary]]),listeners=new Set()
  function database(name){
    if(!rooms.has(name)){
      if(rooms.size>=16){
        const old=[...rooms.keys()][1]
        rooms.get(old).close();rooms.delete(old)
      }
      rooms.set(name,primary.room(name))
    }
    return rooms.get(name)
  }
  const metrics={calls:0,model:0,dictionary:0,manual:0}
  const trials=new Map()
  function trial(){
    if(trials.size>=100)throw Object.assign(Error('Wait for previous trials to expire'),{status:429})
    const id=randomUUID(), t=makeStore(':memory:',Date.now,true)
    trials.set(id,t)
    setTimeout(()=>{trials.delete(id); t.close()},60000).unref()
    return {id}
  }
  const server=http.createServer(async(req,res)=>{
    const name=req.headers['x-demo-room']||'desk'
    const reply=(data,status=200)=>{
      if(req.method==='POST'&&status===200&&/^\/api\/(site-check|observations|case|reserve|batch|request|update)$/.test(req.url)){
        for(const peer of listeners)if(peer.name===name)peer.res.write('data: changed\n\n')
      }
      res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'})
      res.end(JSON.stringify(data))
    }
    try{
      const host=req.headers.host
      if(!/^(localhost|127\.0\.0\.1):\d+$/.test(host)||(req.headers.origin&&req.headers.origin!=='http://'+host&&!(req.url==='/session'&&req.headers.origin==='null')))
        return reply({error:'Local requests only'},403)
      const {pathname:p,searchParams:q}=new URL(req.url,'http://'+host)
      if(gate&&!gate(req,res,p))return
      if(!/^[a-z0-9-]{1,40}$/.test(name))return reply({error:'Invalid room'},400)
      const db=privateBridge?null:database(name)
      const remote=async body=>{
        const result=await privateBridge(req.method,p.slice(5),name,q.get('id'),body)
        return reply(result.data,result.statusCode)
      }
      if(p==='/api/public-board'&&req.method==='GET'){
        if(!gate)return reply({error:'Requires an authenticated desktop session'},403)
        return reply(await publicBoard())
      }
      if(privateBridge&&req.method==='GET'&&p.startsWith('/api/'))return remote()
      if(req.method==='GET'){
        if(p==='/api/events'){
          const room=q.get('room')||'desk'
          if(!/^[a-z0-9-]{1,40}$/.test(room))return reply({error:'Invalid room'},400)
          res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-cache'})
          res.write(': connected\n\n')
          const peer={name:room,res}
          listeners.add(peer)
          const timer=setTimeout(()=>res.end(),120000)
          res.on('close',()=>{listeners.delete(peer);clearTimeout(timer)})
          return
        }
        if(p==='/delhi-night.mp4'||p==='/delhi-night.jpg'){
          const file=join(__dirname,assets[p]),length=fs.statSync(file).size
          const mime=p.endsWith('.mp4')?'video/mp4':'image/jpeg'
          const head={'content-type':mime,'accept-ranges':'bytes','cache-control':'private, max-age=3600','x-content-type-options':'nosniff'}
          const range=req.headers.range
          let start=0,end=length-1
          if(range){
            const parts=/^bytes=(\d*)-(\d*)$/.exec(range)
            if(parts?.[1]){start=Number(parts[1]);if(parts[2])end=Math.min(end,Number(parts[2]))}
            else if(parts?.[2])start=Math.max(0,length-Number(parts[2]))
            else start=length
            if(start>end){res.writeHead(416,{'content-range':'bytes */'+length});return res.end()}
            head['content-range']='bytes '+start+'-'+end+'/'+length
          }
          res.writeHead(range?206:200,{...head,'content-length':end-start+1})
          const source=fs.createReadStream(file,{start,end})
          res.on('close',()=>source.destroy())
          source.on('error',()=>res.destroy());return source.pipe(res)
        }
        if(Object.hasOwn(assets,p)){
          res.writeHead(200,{'content-type':(p.endsWith('.js')?'text/javascript':p.endsWith('.css')?'text/css':'text/html')+'; charset=utf-8',
            'cache-control':'no-cache','x-content-type-options':'nosniff',
            'content-security-policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'"})
          return res.end(fs.readFileSync(join(__dirname,assets[p])))
        }
        if(p==='/api/directory')return reply({catalog:require('./data/delhi.json'),model:require('./ml/outlook.json'),net:require('./data/cities.json'),gaps:require('./ml/reporting.json')})
        if(p==='/api/metrics')return reply({...metrics})
        if(p==='/api/example')return reply(require('./shift').example())
        if(p==='/api/state') return reply({...db.snapshot(),local:true,secure:!!gate,room:name})
        if(p==='/api/transfer')return reply(db.transfer(Number(q.get('id'))))
        if(p==='/api/matches') return reply(db.rank(Number(q.get('id'))))
      }
      if(req.method==='POST'&&req.headers['content-type']==='application/json'){
        let body=''
        req.setEncoding('utf8')
        for await(const chunk of req){body+=chunk;if(body.length>(p==='/api/observations'?16384:4096))return reply({error:'Payload too large'},413)}
        const b=JSON.parse(body)
        if(!b||typeof b!=='object'||Array.isArray(b))return reply({error:'Invalid request'},400)
        if(p==='/api/interpret'||p==='/api/compare'){
          if(typeof b.phrase!=='string'||!b.phrase.trim()||b.phrase.length>400)return reply({error:'Use a short sample phrase'},400)
          if(p==='/api/compare')return reply(require('./ml/compare').compareLandmarks(b.phrase))
          const result=require('./web/intake').parseIntake(b.phrase)
          metrics.calls++;metrics[result.method]++
          return reply(result)
        }
        // Free text stays on the desktop. Only structured operations use Lambda.
        if(privateBridge)return remote(b)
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
        const endpoints={'/api/site-check':db.regional,'/api/observations':db.observations,'/api/batch':db.batch,'/api/request':db.create,'/api/reserve':db.reserve,'/api/update':db.confirm,'/api/case':db.transition}
        if(Object.hasOwn(endpoints,p))return reply(endpoints[p](b))
      }
      reply({error:'Unknown route'},404)
    }catch(err){
      const status=err.status||(err instanceof SyntaxError?400:500)
      if(status===500)console.error(err)
      reply({error:status===500?'Internal error':err.message},status)
    }
  })
  server.on('close',()=>{for(const [name,d] of rooms)if(name!=='desk')d.close()})
  return server
}
module.exports={serve}
if(require.main===module)require('./desktop').start().catch(e=>{console.error(e.message);process.exitCode=1})

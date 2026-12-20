const test=require('node:test')
const assert=require('node:assert/strict')
const {gunzipSync}=require('node:zlib')
const geo=require('../web/citymap')
const places={Delhi:require('../data/delhi'),...require('../data/cities')}
const atlas=require('../web/streets')
const {makeStore}=require('../store')
const {serve}=require('../server')
const {createHandler}=require('../cloud/handler')
for(const [name, expected, tiles] of [['Delhi',164,56],['Chennai',55,56],['Surat',7,16]]){
 test(name+' offline map contains every documented reference and decodes fully',()=>{
  const data=JSON.parse(gunzipSync(Buffer.from(atlas.cities[name],'base64')))
  const [w,n,e,s]=data.bounds
  assert.equal(data.tiles.length,tiles)
  assert.equal(new Set(data.tiles.map(t=>t.x+'/'+t.y)).size,tiles)
  assert.equal((e-w)*(s-n),tiles*atlas.ext**2)
  assert.ok(data.tiles.some(t=>t.paths.primary)&&data.tiles.some(t=>t.paths.water))
  for(const t of data.tiles){
   assert.ok(t.x*atlas.ext>=w&&t.x*atlas.ext<e&&t.y*atlas.ext>=n&&t.y*atlas.ext<s)
   for(const paths of Object.values(t.paths))assert.match(paths,/^M[0-9Ml -]+$/)
  }
  const points=[]
  for(const row of places[name].rows){
   const location=geo.coord(name,row)
   if(!location){assert.equal(name,'Delhi');assert.ok(!row.pin);continue}
   const [x,y]=geo.project(location)
   assert.ok(w<x&&x<e&&n<y&&y<s,row.id)
   points.push({x,y,row})
  }
  assert.equal(points.length,expected)
  for(const r of [1,150,4000]){
   const groups=geo.clusters(points,r)
   const before=points.map(p=>p.row.id).sort()
   assert.deepEqual(groups.flatMap(g=>g.sites.map(p=>p.id)).sort(),before)
   assert.ok(groups.every(g=>Number.isFinite(g.x+g.y)&&g.sites.length))
  }
 })
}
test('Ward references stay shared, unknown records do not acquire positions',()=>{
 assert.deepEqual(geo.coord('Chennai',places.Chennai.rows[0]),geo.coord('Chennai',places.Chennai.rows[1]))
 assert.equal(geo.coord('Surat',{id:'UNKNOWN'}),null)
 assert.equal(geo.coord('Varanasi',places.Chennai.rows[0]),null)
 assert.equal(geo.coord('Chennai',{ward:''}),null)
})
test('Map files load with JavaScript content type and match across the two HTTP handlers',async t=>{
 const db=makeStore(':memory:')
 const server=serve(db)
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 t.after(()=>{server.closeAllConnections();server.close();db.close()})
 const handler=createHandler({store:{}})
 for(const path of ['/streets.js','/wards.js','/citymap.js']){
  const res=await fetch('http://127.0.0.1:'+server.address().port+path)
  assert.equal(res.status,200)
  assert.match(res.headers.get('content-type'),/javascript/)
  const reply=await handler({requestContext:{http:{method:'GET'}},rawPath:path,headers:{}})
  assert.equal(reply.statusCode,200)
  assert.ok(Buffer.byteLength(JSON.stringify(reply))<6*1024*1024)
  assert.ok((await res.text())===reply.body)
 }
})

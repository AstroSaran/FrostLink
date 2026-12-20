// Build a small, labelled offline street atlas. Only a bounded window for each city is requested.
// OSM layers are stored separately from the DataMeet-derived ward reference points.
import {VectorTile} from '@mapbox/vector-tile'
import Pbf from 'pbf'
import {gzipSync} from 'node:zlib'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {setTimeout as delay} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const root=fileURLToPath(new URL('../../',import.meta.url))
const cache=join(root,'.local','tiles')
await mkdir(cache,{recursive:true})
const template=(await (await fetch('https://tiles.openfreemap.org/planet')).json()).tiles[0]
assert.ok(template.startsWith('https://tiles.openfreemap.org/planet/'))
const cities={Surat:[72.69,21.06,73.00,21.30],Chennai:[79.93,12.81,80.51,13.27],Delhi:[76.90,28.41,77.49,28.87]}
const zoom=12,N=2**zoom,ext=4096
const tile=(lng,lat)=>[(lng+180)/360*N,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*N]
const packed=data=>gzipSync(Buffer.from(JSON.stringify(data)),{level:9}).toString('base64')
const read=async(x,y)=>{
 const url=template.replace('{z}',zoom).replace('{x}',x).replace('{y}',y)
 const file=join(cache,template.split('/')[4]+'-'+zoom+'-'+x+'-'+y+'.pbf')
 let buf
 try{buf=await readFile(file)}catch{
  for(let i=0;i<3;i++){
   try{
    const r=await fetch(url,{signal:AbortSignal.timeout(20000)})
    assert.ok(r.ok,'Tile '+r.status+' '+x+','+y)
    buf=new Uint8Array(await r.arrayBuffer())
    assert.ok(buf.length>5)
    new VectorTile(new Pbf(buf))
    await writeFile(file,buf)
    break
   }catch(e){if(i===2)throw e;await delay(1200*(i+1))}
  }
 }
 return new VectorTile(new Pbf(buf))
}
const classified=(k,p)=>{
 const c=p.class
 if(k==='water')return 'water'
 if(k==='waterway'&&['river','canal'].includes(c))return 'stream'
 if(k==='landuse'&&['residential','commercial','retail','industrial'].includes(c))return 'built'
 if(k==='landcover'&&['grass','wood','wetland'].includes(c))return 'park'
 if(k==='transportation'){
  if(['motorway','trunk','primary'].includes(c))return 'primary'
  if(c==='secondary'||c==='tertiary')return 'road'
  if(c==='rail')return 'rail'
  if(c==='minor')return 'lane'
 }
}
function encode(x,y,t,labels){
 const paths={}
 for(const key of ['landcover','landuse','water','waterway','transportation','place']){
  const layer=t.layers[key]
  if(!layer)continue
  assert.equal(layer.extent,ext)
  for(let i=0;i<layer.length;i++){
   const f=layer.feature(i),p=f.properties
   if(key==='place'){
    const name=p['name:en']||p['name:latin']||p.name
    if(!name||name.length>32||!/[A-Za-z]/.test(name))continue
    const point=f.loadGeometry()[0][0]
    if(point.x<0||point.x>=ext||point.y<0||point.y>=ext)continue
    labels.push([name,x*ext+point.x,y*ext+point.y,p.rank||30,p.class])
    continue
   }
   const kind=classified(key,p)
   if(!kind)continue
   const chunk=paths[kind]??=[]
   for(const geom of f.loadGeometry()){
    if(geom.length<2)continue
    let last=null,d=''
    for(const a of geom){
     if(last&&geom.at(-1)!==a&&Math.abs(a.x-last.x)+Math.abs(a.y-last.y)<4)continue
     d+=last?' '+(a.x-last.x)+' '+(a.y-last.y):'m'+a.x+' '+a.y
     last=a
    }
    chunk.push(d.replace(/^m/,'M').replace(/^M(-?\d+ -?\d+) /,'M$1l'))
   }
  }
 }
 return {x,y,paths:Object.fromEntries(Object.entries(paths).map(([k,list])=>[k,list.join('')]))}
}
const catalog={template,zoom,ext,cities:{}}
for(const [city,[west,south,east,north]] of Object.entries(cities)){
 const [x0,y0]=tile(west,north).map(Math.floor),[x1,y1]=tile(east,south).map(Math.floor)
 const pending=[],tiles=[],labels=[]
 for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)pending.push([x,y])
 console.log(city,pending.length,'street tiles')
 async function getNext(){
  while(pending.length){
   const [x,y]=pending.shift()
   tiles.push(encode(x,y,await read(x,y),labels))
   await delay(160)
  }
 }
 await Promise.all([getNext(),getNext(),getNext()])
 labels.sort((a,b)=>a[3]-b[3]||a[0].localeCompare(b[0],'en')||a[1]-b[1])
 tiles.sort((a,b)=>a.x-b.x||a.y-b.y)
 const atlas={bounds:[x0*ext,y0*ext,(x1+1)*ext,(y1+1)*ext],tiles,labels}
 catalog.cities[city]=packed(atlas)
 await writeFile(join(cache,city+'.json'),JSON.stringify(labels))
 console.log(city,labels.length,'labels',catalog.cities[city].length,'encoded bytes')
}
await writeFile(join(root,'web','streets.js'),'// OpenStreetMap contributors, ODbL 1.0. OpenFreeMap / OpenMapTiles. See docs/MAPS.md.\nconst streetArchive='+JSON.stringify(catalog)+'\nif(typeof module!=="undefined")module.exports=streetArchive\n')

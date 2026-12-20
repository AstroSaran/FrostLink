import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const src='https://raw.githubusercontent.com/datameet/Municipal_Spatial_Data/master/Chennai/Wards.geojson'
const features=(await (await fetch(src)).json()).features
const {Chennai}=JSON.parse(await readFile(new URL('../../data/cities.json',import.meta.url)))
const wards={}
// Interior point at the widest intersection near the middle, never a building coordinate.
for(const row of Chennai.rows){
 const ward=parseInt(row.ward,10)
 const ring=features.find(f=>f.properties.Ward_No===ward).geometry.coordinates[0]
 const ys=ring.map(p=>p[1]),lo=Math.min(...ys),hi=Math.max(...ys)
 let best=0
 for(const t of [.5,.4,.6,.3,.7]){
  const y=lo+(hi-lo)*t,hits=[]
  for(let i=1;i<ring.length;i++){
   const [x0,y0]=ring[i-1],[x1,y1]=ring[i]
   if((y0>y)!==(y1>y))hits.push(x0+(x1-x0)*(y-y0)/(y1-y0))
  }
  hits.sort((a,b)=>a-b)
  for(let k=1;k<hits.length;k+=2){
   const score=(hits[k]-hits[k-1])*(1-Math.abs(.5-t))
   if(score>best){best=score;wards[ward]=[+y.toFixed(5),+((hits[k]+hits[k-1])/2).toFixed(5)]}
  }
 }
 assert.ok(wards[ward])
}
await writeFile(new URL('../../web/wards.js',import.meta.url),'// Derived ward centres. DataMeet India community / CC BY-SA 2.5 India. See docs/MAPS.md.\nconst wardAnchors='+JSON.stringify(wards)+'\nif(typeof module!=="undefined")module.exports=wardAnchors\n')
console.log('Chennai',Object.keys(wards).length,'ward anchors for',Chennai.rows.length,'records')

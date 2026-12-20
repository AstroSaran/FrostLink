// Offline map. Canvas uses local projected tile coordinates. No coordinates from this
// view may be used as a pickup point, dispatch destination or routing input.
const cityGeo=(()=>{
 const points={'STV-001':[21.22833,72.82889],'STV-002':[21.21894,72.79622],
 'STV-003':[21.2216,72.7887],'STV-004':[21.15578,72.80917],
 'STV-005':[21.12159,72.8611],'STV-006':[21.1968,72.8521],'STV-007':[21.1903,72.8763]}
 const zones=typeof module==='undefined'?wardAnchors:require('./wards')
 const focus={Delhi:[28.653,77.198],Chennai:[13.051,80.229],Surat:[21.181,72.832]}
 const tint={Delhi:'#71f1db',Chennai:'#ffc477',Surat:'#c3acff'}
 function coord(city,r){
  if(city==='Delhi')return r.pin||null
  if(city==='Chennai')return zones[parseInt(r.ward,10)]||null
  return city==='Surat'?points[r.id]||null:null
 }
 function project([lat,lon]){
  const s=2**24
  return [(lon+180)/360*s,(1-Math.asinh(Math.tan(lat*Math.PI/180))/Math.PI)/2*s]
 }
 function clusters(positions,radius){
  const all=[]
  for(const p of positions){
   let g=all.find(t=>Math.hypot(p.x-t.x,p.y-t.y)<radius)
   if(!g){g={x:p.x,y:p.y,sites:[]};all.push(g)}
   g.sites.push(p.row)
   g.x+=(p.x-g.x)/g.sites.length;g.y+=(p.y-g.y)/g.sites.length
  }
  return all
 }
 return {coord,project,clusters,focus,tint}
})()
if(typeof module!=='undefined')module.exports=cityGeo
const sharedStreets=new Map()
async function decodeCityStreets(name){
 if(!sharedStreets.has(name))sharedStreets.set(name,(async()=>{
  const a=Uint8Array.from(atob(streetArchive.cities[name]),c=>c.charCodeAt(0))
  const stream=new Blob([a]).stream().pipeThrough(new DecompressionStream('gzip'))
  const data=await new Response(stream).json()
  for(const tile of data.tiles)for(const [key,d] of Object.entries(tile.paths))tile.paths[key]=new Path2D(d)
  return data
 })())
 return sharedStreets.get(name)
}
function cityMap(host,{onSelect,openSite,describe}){
 const canvas=host.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:false})
 const mapLayer=host.querySelector('.pinField'),caption=host.querySelector('.mapNotice')
 const $m=s=>host.querySelector(s),pad=4096
 const run=()=>!document.querySelector('#advanced').classList.contains('still')&&!matchMedia('(prefers-reduced-motion:reduce)').matches
 let city,street,w=0,h=0,ratio=1,focus,zoom=1,startScale=1,info=[],sel='',style='sites',generation=0,animation=0,panning,signature='',lastFit=true
 let hot=null,paintFrame=0
 let suratDirectory=[]
 async function unpack(name){
  const data=await decodeCityStreets(name)
  if(name==='Surat'&&!data.labels.some(x=>x[4]==='district'))for(const row of suratDirectory){
   data.labels.unshift([row.name.split(',')[0],...cityGeo.project(cityGeo.coord('Surat',row)),6,'district'])
  }
  return data
 }
 const scale=()=>startScale*zoom
 const screen=([x,y])=>[(x-focus[0])*scale()+w/2,(y-focus[1])*scale()+h/2]
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
 function bound(){
  if(!street||!w||!h)return
  for(const i of [0,1]){
   const delta=(i?h:w)/(2*scale())
   focus[i]=clamp(focus[i],street.bounds[i]+delta,street.bounds[i+2]-delta)
  }
 }
 function fit(points=info.filter(p=>p.p)){
  if(!points.length)return {focus:cityGeo.project(cityGeo.focus[city]),zoom:1}
  const x=points.map(o=>o.p[0]),y=points.map(o=>o.p[1])
  const dx=Math.max(...x)-Math.min(...x),dy=Math.max(...y)-Math.min(...y)
  const margin=w<550?46:74
  const z=clamp(Math.min((w-margin*2)/Math.max(1,dx),(h-156)/Math.max(1,dy))/startScale,1,5.6)
  return {focus:[(Math.min(...x)+Math.max(...x))/2,(Math.min(...y)+Math.max(...y))/2],zoom:z}
 }
 function resize(){
  if(!host.clientWidth||!street||host.closest('[hidden]'))return
  w=host.clientWidth;h=host.clientHeight;ratio=Math.min(2,window.devicePixelRatio||1)
  canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio)
  const [x,y,a,b]=street.bounds
  startScale=Math.max(w/(a-x-5),h/(b-y-5))
  if(lastFit){const initial=fit();focus=initial.focus;zoom=initial.zoom}
  paint()
 }
 const paths=[['built','#1a3348'],['park','#154546'],['water','#071c31'],['stream','#0b5673',1.5],['lane','#2a455a',.72],['rail','#576277',.75],['road','#3d5a70',1.08],['primary','#1c3043',3.1],['primary','#648397',1.65]]
 function base(){
  const s=scale()
  ctx.setTransform(ratio,0,0,ratio,0,0);ctx.fillStyle='#142b40';ctx.fillRect(0,0,w,h)
  for(const t of street.tiles){
   const [x,y]=screen([t.x*pad,t.y*pad]),length=pad*s
   if(x+length<0||y+length<0||x>w||y>h)continue
   ctx.save()
   ctx.beginPath();ctx.rect(x-.2,y-.2,length+.4,length+.4);ctx.clip()
   ctx.translate(x,y);ctx.scale(s,s)
   for(const [key,color,line] of paths){
    const path=t.paths[key];if(!path)continue
    if(!line){ctx.fillStyle=color;ctx.fill(path)}
    else{
     if(key==='rail')ctx.setLineDash([4/s,3/s])
     ctx.lineWidth=line/s*clamp(Math.sqrt(s/.046),.82,1.5);ctx.strokeStyle=color;ctx.stroke(path)
     if(key==='rail')ctx.setLineDash([])
    }
   }
   ctx.restore()
  }
  const shade=ctx.createLinearGradient(0,0,0,h)
  shade.addColorStop(0,'#02101f9c');shade.addColorStop(.24,'#02142517');shade.addColorStop(.72,'#02142512');shade.addColorStop(1,'#041121a8')
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,h)
 }
 function cityLabels(groups){
  const used=groups.map(g=>[g.x-18,g.y-18,g.x+18,g.y+18])
  ctx.textAlign='center';ctx.lineJoin='round'
  for(const [name,x,y,rank,kind] of street.labels){
   let [a,b]=screen([x,y])
   const major=kind==='city'||kind==='district'||rank<=6
   if(!major&&rank>14&&scale()<.035)continue
   if(kind==='district')b+=32
   if(a<30||a>w-30||b<16||b>h-24)continue
   const title=major?name.toUpperCase():name
   ctx.font=(major?'650 13':'500 11')+'px "Segoe UI",sans-serif'
   const rad=ctx.measureText(title).width/2+7
   if(a-rad<0||a+rad>w||used.some(([l,t,r,d])=>a+rad>l&&a-rad<r&&b+10>t&&b-16<d))continue
   ctx.strokeStyle='#071b2e';ctx.lineWidth=3;ctx.strokeText(title,a,b)
   ctx.fillStyle=major?'#d3e4ee':'#9cb5c7';ctx.fillText(title,a,b)
   used.push([a-rad,b-18,a+rad,b+10])
  }
  if(city==='Chennai'){
   const [x,y]=screen(cityGeo.project([13.08,80.39]))
   ctx.font='italic 17px Georgia';ctx.fillStyle='#7196b8';ctx.fillText('Bay of Bengal',x,y)
  }
 }
 function drawPins(groups){
  const key=groups.map(g=>g.sites.map(s=>s.id).join(',')).join('|')
  if(mapLayer.dataset.pins!==key){
   mapLayer.dataset.pins=key
   mapLayer.replaceChildren(...groups.map((g,i)=>{
    const button=document.createElement('button')
    button.type='button';button.className='geoDot'
    button.style.setProperty('--delay',(i%8*42)+'ms')
    const names=g.sites.map(s=>s.id)
    const first=g.sites[0]
    button.dataset.sites=names.join(',')
    button.title=names.length>1?names.length+' listings near '+first.name:first.name+' · '+describe(first)
    button.setAttribute('aria-label',button.title)
    button.textContent=names.length>1?names.length:''
    button.classList.toggle('cluster',names.length>1)
    button.onclick=()=>{
     if(names.length===1){openSite(first);return}
     const members=info.filter(p=>names.includes(p.row.id))
     onSelect(names)
     move(fit(members))
    }
    button.onpointerenter=button.onfocus=()=>{caption.textContent=button.title;caption.hidden=false}
    button.onpointerleave=button.onblur=()=>{caption.hidden=true}
    return button
   }))
  }
  groups.forEach((g,i)=>{
   const btn=mapLayer.children[i]
   btn.style.left=g.x+'px';btn.style.top=g.y+'px'
   btn.classList.toggle('chosen',g.sites.some(r=>r.id===sel||r.id===hot))
   btn.classList.toggle('checked',g.sites.some(r=>r.checked))
   btn.classList.toggle('quiet',style==='density')
  })
 }
 function paint(){
  if(!street||!focus||w===0||host.closest('[hidden]'))return
  bound();base()
  const ps=info.filter(s=>s.p).map(s=>{const [x,y]=screen(s.p);return {x,y,row:s.row}})
  const groups=cityGeo.clusters(ps,w<500?36:42).filter(g=>g.x>=0&&g.y>=0&&g.x<=w&&g.y<=h)
  if(style==='density'){
   ctx.globalCompositeOperation='screen'
   for(const p of ps){
    const radius=w<480?46:68
    const halo=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,radius)
    halo.addColorStop(0,cityGeo.tint[city]+'83');halo.addColorStop(.49,'#2478ba35');halo.addColorStop(1,'#1244a600')
    ctx.fillStyle=halo;ctx.fillRect(p.x-radius,p.y-radius,2*radius,2*radius)
   }
   ctx.globalCompositeOperation='source-over'
  }
  cityLabels(groups);drawPins(groups)
  const metres=Math.cos(cityGeo.focus[city][0]*Math.PI/180)*40075016.686/(2**24*scale())
  const distance=[100,200,500,1000,2000,5000,10000].filter(n=>n/metres<=88).at(-1)||100
  $m('.geoScale').style.width=distance/metres+'px'
  $m('.geoScale').textContent=distance>=1000?distance/1000+' km':distance+' m'
  $m('#geoPlus').disabled=zoom>=6-.001;$m('#geoMinus').disabled=zoom<=1.001
  host.dataset.loaded=city
 }
 function queue(){if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;paint()})}
 function move(target,auto=false,duration=380){
  lastFit=auto
  cancelAnimationFrame(animation)
  const start=performance.now(),p=focus,z=zoom
  function frame(t){
   const v=run()?clamp((t-start)/duration,0,1):1
   const u=1-(1-v)**3
   focus=[0,1].map(i=>p[i]+(target.focus[i]-p[i])*u)
   zoom=z+(target.zoom-z)*u;paint()
   if(v<1)animation=requestAnimationFrame(frame)
  }
  if(street&&focus)animation=requestAnimationFrame(frame)
 }
 function buildStops(){
  const areas=new Map()
  for(const row of info){
   if(!areas.has(row.row.zone))areas.set(row.row.zone,[])
   areas.get(row.row.zone).push(row)
  }
  return [...areas].map(([zone,records])=>({zone,records,places:records.filter(r=>r.p)}))
   .filter(a=>a.places.length).sort((a,b)=>b.records.length-a.records.length||a.zone.localeCompare(b.zone,'en',{numeric:true})).slice(0,5)
 }
 let index=0,clock,paused=false,stops=[],tour=false
 function endTour(restore=true){
  if(!tour)return
  tour=false
  clearTimeout(clock)
  $m('.cityBrief').hidden=true
  $m('#walkCity').setAttribute('aria-pressed','false')
  host.classList.remove('guided')
  sel=''
  if(restore)move(fit(),true)
 }
 function step(to){
  clearTimeout(clock)
  if(to>=stops.length||to<0){endTour();return}
  index=to
  const {zone,records,places}=stops[index]
  $m('#walkStep').textContent=city.toUpperCase()+'  /  '+(index+1)+' OF '+stops.length
  $m('#walkTitle').textContent=zone+(city==='Delhi'?' district':city==='Surat'?' zone':'')
  const verified=records.filter(v=>v.row.checked).length
  $m('#walkData').textContent=records.length+' listed · '+places.length+' mapped · '+verified+' staff checked'
  $m('#walkBack').disabled=index===0
  $m('#walkNext').setAttribute('aria-label',index+1===stops.length?'End tour':'Next area')
  $m('#walkProgress').style.width=(index+1)/stops.length*100+'%'
  $m('#walkPause').setAttribute('aria-label',paused?'Resume tour':'Pause tour')
  $m('#walkPause').innerHTML=paused?$m('#walkCity svg').outerHTML:'<span aria-hidden="true">Ⅱ</span>'
  sel=places[0].row.id
  const view=fit(places)
  view.zoom=Math.min(4.7,view.zoom)
  view.focus[1]+=Math.min(44,h*.11)/(view.zoom*startScale)
  move(view,false,1020)
  if(!paused)clock=setTimeout(()=>step(index+1),4550)
 }
 $m('#walkCity').onclick=()=>{
  if(tour){endTour();return}
  if(!street)return
  stops=buildStops()
  if(!stops.length)return
  tour=true;paused=!run()
  host.classList.add('guided')
  $m('#walkCity').setAttribute('aria-pressed','true')
  caption.hidden=true
  $m('.cityBrief').hidden=false
  step(0)
 }
 $m('#walkPause').onclick=()=>{paused=!paused;step(index)}
 $m('#walkBack').onclick=()=>step(index-1)
 $m('#walkNext').onclick=()=>step(index+1)
 $m('#walkClose').onclick=()=>endTour()
 $m('#walkList').onclick=()=>{
  const ids=stops[index].records.map(s=>s.row.id)
  endTour(false);onSelect(ids)
 }
 host.addEventListener('pointerdown',e=>{if(tour&&!e.target.closest('.cityBrief,#walkCity'))endTour(false)},true)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&tour&&!paused){clearTimeout(clock);paused=true;$m('#walkPause').innerHTML=$m('#walkCity svg').outerHTML;$m('#walkPause').setAttribute('aria-label','Resume tour')}})
 document.addEventListener('keydown',e=>{if(tour&&e.key==='Escape')endTour()})
 function zoomTo(factor,dx=0,dy=0){
  if(!street)return
  const z=clamp(zoom*factor,1,6),offset=(1/zoom-1/z)/startScale
  move({focus:[focus[0]+dx*offset,focus[1]+dy*offset],zoom:z})
 }
 function locate(row){
  endTour(false)
  const p=cityGeo.coord(city,row);if(!p||!street)return false
  sel=row.id
  move({focus:cityGeo.project(p),zoom:Math.max(zoom,4.5)})
  caption.textContent=row.name+' · '+describe(row);caption.hidden=false
  return true
 }
 async function update(name,rows,force=false){
  const hash=name+':'+rows.map(s=>s.id+(s.checked?'*':'')).join(',')
  if(hash===signature&&!force)return
  endTour(false)
  signature=hash
  if(name==='Surat'&&rows.length===7)suratDirectory=rows
  info=rows.map(row=>{const c=cityGeo.coord(name,row);return {row,p:c&&cityGeo.project(c)}})
  $m('#walkCity').disabled=!info.some(i=>i.p)
  $m('#pinCount').textContent=info.filter(p=>p.p).length+' of '+rows.length+' mapped'
  caption.hidden=true;sel='';hot=null
  lastFit=true
  if(name!==city||!street){
   cancelAnimationFrame(animation)
   const current=++generation
   city=name;street=null;focus=null;host.dataset.loaded='';mapLayer.replaceChildren();delete mapLayer.dataset.pins
   $m('.mapLoading').hidden=false;$m('.mapLoading').textContent='Drawing '+name+'…'
   try{
    const data=await unpack(name)
    if(current!==generation)return
    street=data;focus=cityGeo.project(cityGeo.focus[name]);$m('.mapLoading').hidden=true
    if(run())canvas.animate([{opacity:.25,transform:'scale(1.07)'},{opacity:1,transform:'scale(1)'}],{duration:540,easing:'ease-out'})
    resize()
   }catch(e){if(current===generation){$m('.mapLoading').textContent='Map unavailable. Reopen in a current browser. The directory is still available.';console.error(e)}}
  }else if(street){if(w)move(fit(),true);else resize()}
 }
 $m('#geoPlus').onclick=()=>zoomTo(1.45)
 $m('#geoMinus').onclick=()=>zoomTo(1/1.45)
 $m('#geoReset').onclick=()=>{sel='';caption.hidden=true;move(fit(),true)}
 $m('#geoFull').onclick=()=>{
  const yes=host.classList.toggle('geoFull')
  $m('#geoFull').setAttribute('aria-pressed',yes)
  $m('#geoFull').setAttribute('aria-label',yes?'Exit expanded map':'Expand map')
  document.body.classList.toggle('fullGeo',yes)
  lastFit=true;canvas.focus({preventScroll:true})
 }
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&host.classList.contains('geoFull')&&!document.querySelector('dialog[open]'))$m('#geoFull').click()})
 host.querySelectorAll('[data-cart]').forEach(b=>b.onclick=()=>{
  style=b.dataset.cart;host.querySelectorAll('[data-cart]').forEach(el=>el.setAttribute('aria-pressed',el===b))
  $m('#mapKey').textContent=style==='density'?'Density of listings only':describe(null)
  paint()
 })
 canvas.onpointerdown=e=>{
  if(!street||e.button!==0)return
  cancelAnimationFrame(animation);canvas.setPointerCapture(e.pointerId)
  panning={x:e.clientX,y:e.clientY,p:focus.slice(),id:e.pointerId}
  caption.hidden=true
 }
 canvas.onpointermove=e=>{
  if(!panning||panning.id!==e.pointerId)return
  lastFit=false
  focus=[panning.p[0]-(e.clientX-panning.x)/scale(),panning.p[1]-(e.clientY-panning.y)/scale()];queue()
 }
 canvas.onlostpointercapture=canvas.onpointerup=canvas.onpointercancel=()=>{panning=null}
 canvas.addEventListener('wheel',e=>{
  if(!street||e.ctrlKey)return
  endTour(false)
  const r=canvas.getBoundingClientRect()
  e.preventDefault();zoomTo(e.deltaY>0?.82:1.22,e.clientX-r.left-w/2,e.clientY-r.top-h/2)
 },{passive:false})
 canvas.onkeydown=e=>{
  if(!street)return
  const k=e.key,dir={ArrowLeft:[-1,0],ArrowUp:[0,-1],ArrowRight:[1,0],ArrowDown:[0,1]}[k]
  if(dir)move({focus:focus.map((p,i)=>p+dir[i]*86/scale()),zoom})
  else if(k==='Home')$m('#geoReset').click()
  else if(['=','+','-'].includes(k))zoomTo(k==='-'?.75:1.4)
  else return
  e.preventDefault()
 }
 new ResizeObserver(resize).observe(host)
 return {update,locate,resize,stop:endTour,highlight(id){hot=id;for(const btn of mapLayer.children){const ids=btn.dataset.sites.split(',');btn.classList.toggle('chosen',ids.includes(id)||ids.includes(sel))}}}
}
// A light companion to the network view, drawn under Leaflet's field overlays.
async function addFieldStreets(map){
 const data=await decodeCityStreets('Delhi')
 const ext=streetArchive.ext
 const tones=[['built','#e0e9ed'],['park','#b2dccd'],['water','#8ecae2'],['stream','#69b2d3',1.3],['lane','#faffff',.95],['road','#b3c7d0',1.2],['primary','#89a9ba',2.4],['primary','#fffdf7',1.3]]
 const OfflineGrid=L.GridLayer.extend({
  createTile(coords){
   const tile=document.createElement('canvas'),s=Math.pow(2,coords.z-12)/16
   tile.width=tile.height=512
   const g=tile.getContext('2d')
   g.scale(2,2)
   g.fillStyle='#ecf2f3';g.fillRect(0,0,256,256)
   for(const t of data.tiles){
    const x=t.x*ext*s-coords.x*256,y=t.y*ext*s-coords.y*256,len=ext*s
    if(x>=256||y>=256||x+len<=0||y+len<=0)continue
    g.save();g.beginPath();g.rect(x,y,len,len);g.clip();g.translate(x,y);g.scale(s,s)
    for(const [name,col,width] of tones){
     if(!t.paths[name])continue
     if(width){g.lineWidth=width/s;g.strokeStyle=col;g.stroke(t.paths[name])}
     else{g.fillStyle=col;g.fill(t.paths[name])}
    }
    g.restore()
   }
   return tile
  }
 })
 new OfflineGrid({noWrap:true,maxNativeZoom:15,bounds:L.latLngBounds([[28.36,76.88],[28.9,77.5]]),attribution:'<a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> / OpenMapTiles / <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap</a>'}).addTo(map)
 map.getContainer().classList.add('mappedStreets')
}

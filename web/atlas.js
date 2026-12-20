// Visual explorer for a single archived DUSIB reporting week. No tile server or location API.
function createAtlas({root,selectDay,selectDistrict,showSite,format,esc}){
 const q=id=>root.querySelector(id)
 const path=(s,w=18)=>`<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${s}"/></svg>`
 const playIcon=path('M7 4v16l13-8z',16),pauseIcon=path('M8 5v14M16 5v14',16)
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const label=date=>new Date(date+'T12:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
 const positions=[
  ['North',0,61,77.108,28.794],['North West',0,139,77.024,28.741],['West',0,215,77.05,28.648],
  ['South West',0,292,76.974,28.584],['New Delhi',0,370,77.148,28.566],
  ['North East',1,52,77.262,28.726],['Central',1,116,77.198,28.696],['Shahdara',1,182,77.296,28.681],
  ['East',1,247,77.299,28.621],['South East',1,313,77.276,28.555],['South',1,377,77.18,28.483]
 ]
 const project=(lng,lat)=>[+(360+(lng-77.093)*730).toFixed(1),+(213-(lat-28.644)*831).toFixed(1)]
 const shape=n=>'M'+delhiPolygons[n].map(pair=>project(...pair).join(',')).join('L')+'Z'
 const districtPaths=positions.map(([name],i)=>`<path id="sector${i}" class="zone" data-zone="${name}" d="${shape(name)}"/>`).join('')
 const callouts=positions.map(([name,side,y,lng,lat],i)=>{
  const [x1,y1]=project(lng,lat),x=side?593:127,tx=side?604:116
  return `<g class="mapLabel" data-zone="${name}">
    <path d="M${x1} ${y1} L${side?562:158} ${y} H${x}" class="leader"/>
    <circle cx="${x}" cy="${y}" r="2" class="nub"/>
    <rect role="button" tabindex="0" data-zone="${name}" x="${side?572:0}" y="${y-25}" width="148" height="51" fill="transparent"/>
    <text x="${tx}" y="${y-4}" text-anchor="${side?'start':'end'}">${name}</text>
    <text x="${tx}" y="${y+15}" class="zoneN" text-anchor="${side?'start':'end'}" id="zoneCount${i}"></text></g>`
 }).join('')
 root.innerHTML=`<div class="geoHead"><div><h2>Delhi shelter network</h2><p id="atlasCount"></p></div>
  <div class="geoMode"><button id="pinMode" aria-pressed="true">Sites</button><button id="zoneMode" aria-pressed="false">Districts</button></div>
  <button id="atlasExpand" aria-label="Expand map" title="Expand map" aria-pressed="false">${path('M3 9V3h6M15 3h6v6M9 21H3v-6M15 21h6v-6')}</button></div>
 <div class="geoViewport">
  <svg class="geoSvg" viewBox="0 0 720 427" aria-label="Delhi reference map. Select a district to filter the dashboard.">
   <defs>
    <radialGradient id="zoneSea"><stop stop-color="#23518a"/><stop offset="1" stop-color="#143355"/></radialGradient>
    <pattern id="mesh" width="19" height="19" patternUnits="userSpaceOnUse"><circle cx="1.3" cy="1.3" r=".85" fill="#82b9ec" opacity=".19"/></pattern>
    <filter id="atlasSoft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="6"/></filter>
   </defs>
   <g class="geoBackdrop" fill="none" stroke="#406389" stroke-width=".7">
    ${[218,252,286,320].map((r,i)=>`<circle cx="360" cy="214" r="${r}" opacity="${.54-i*.1}" stroke-dasharray="${i%2?'2 5':'none'}"/>`).join('')}
    <path opacity=".38" d="M360 -200V600M0 214H720M100 -46l520 520M100 474 620-46"/>
   </g>
   <g id="mapField"><g id="geoBack" opacity=".36" filter="url(#atlasSoft)" fill="#359AFF" stroke="#359AFF" stroke-width="9">${positions.map((_,i)=>`<use href="#sector${i}"/>`).join('')}</g>
   <g id="zones">${districtPaths}</g>
   <g id="geoSites"></g>
   </g><g id="mapLabels">${callouts}</g>
  </svg>
  <div class="mapTools"><button id="atlasIn" aria-label="Zoom in">${path('M12 5v14M5 12h14')}</button><button id="atlasOut" aria-label="Zoom out">${path('M5 12h14')}</button><button id="atlasFit" title="Reset map" aria-label="Reset map">${path('M12 4a8 8 0 1 1 0 16 8 8 0 1 1 0-16ZM12 1v5M12 18v5M1 12h5M18 12h5')}</button></div>
  <div class="mapHint" hidden></div>
 </div>
 <div class="atlasLegend"></div>
 <div class="timeTrack"><button id="weekPlay" aria-label="Play week" title="Play week">${playIcon}<span>Play week</span></button>
 <div id="weekDays" aria-label="Select a report date"></div></div>`
 const svg=q('.geoSvg'),viewport=q('.geoViewport'),field=q('#mapField'),hint=q('.mapHint')
 let view,mode='pins',playing=false,runId,auto=false,signature='',lastK=-1,zoom=1,dx=0,dy=0,drag=null,ignore=false
 const dotStore=new Map()
 function stop(){
  if(!playing)return
  playing=false;clearTimeout(runId)
  root.classList.remove('running')
  const btn=q('#weekPlay')
  btn.innerHTML=playIcon+'<span>Play week</span>';btn.title='Play week';btn.setAttribute('aria-label',btn.title)
 }
 function start(){
  if(playing)return stop()
  if(!view)return
  playing=true;root.classList.add('running')
  const btn=q('#weekPlay')
  btn.innerHTML=pauseIcon+'<span>Pause</span>';btn.title='Pause replay';btn.setAttribute('aria-label',btn.title)
  let frame=view.selected===6?0:view.selected+1
  function step(){
   if(!playing||document.hidden||root.closest('[hidden]'))return stop()
   selectDay(frame)
   if(frame===6){runId=setTimeout(stop,1300);return}
   frame++;runId=setTimeout(step,1750)
  }
  step()
 }
 function go(i){stop();selectDay(i)}
 q('#weekPlay').onclick=start
 const daysBox=q('#weekDays')
 daysBox.onclick=e=>{const b=e.target.closest('[data-frame]');if(b)go(+b.dataset.frame)}
 daysBox.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
  e.preventDefault()
  const i=e.key==='Home'?0:e.key==='End'?6:Math.max(0,Math.min(6,view.selected+(e.key==='ArrowLeft'?-1:1)))
  go(i);daysBox.children[i].focus()
 }
 function modeTo(next){
  mode=next
  q('#pinMode').setAttribute('aria-pressed',mode==='pins')
  q('#zoneMode').setAttribute('aria-pressed',mode==='district')
  root.classList.toggle('byDistrict',mode==='district')
  root.querySelector('.atlasLegend').innerHTML=mode==='pins'?
   '<span><i></i>Reported</span><span><i></i>At capacity or above</span><span><i></i>Missing</span>':
   '<span>District reporting rate</span><span class="heatKey">0% <b></b> 100%</span>'
  signature=''
  if(view)update(view)
 }
 function expand(on){
  if(on&&document.fullscreenElement)return
  root.classList.toggle('expanded',on)
  document.body.classList.toggle('atlasOpen',on)
  const btn=q('#atlasExpand')
  btn.setAttribute('aria-pressed',on)
  btn.title=on?'Exit expanded view':'Expand map';btn.setAttribute('aria-label',btn.title)
  btn.innerHTML=on?path('M5 5l14 14M5 19 19 5'):path('M3 9V3h6M15 3h6v6M9 21H3v-6M15 21h6v-6')
 }
 q('#pinMode').onclick=()=>modeTo('pins')
 q('#zoneMode').onclick=()=>modeTo('district')
 q('#atlasExpand').onclick=()=>expand(!root.classList.contains('expanded'))
 window.addEventListener('keydown',e=>{if(e.key==='Escape'){stop();expand(false);hint.hidden=true}})
 window.addEventListener('hashchange',()=>{stop();expand(false)})
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 function transform(){
  const bound=zoom===1?0:235*zoom
  dx=Math.max(-bound,Math.min(bound,dx));dy=Math.max(-bound,Math.min(bound,dy))
  field.setAttribute('transform',`translate(${360+dx},${213+dy}) scale(${zoom}) translate(-360,-213)`)
  root.classList.toggle('magnified',zoom>1)
  q('#atlasIn').disabled=zoom>=6
  q('#atlasOut').disabled=zoom<=1
  for(const p of dotStore.values())p.node.setAttribute('transform',`translate(${p.x} ${p.y}) scale(${1/Math.pow(zoom,.72)})`)
  hint.hidden=true
 }
 function magnify(scale){
  const prev=zoom;zoom=Math.max(1,Math.min(6,scale))
  dx*=zoom/prev;dy*=zoom/prev;transform()
 }
 q('#atlasIn').onclick=()=>magnify(zoom*1.6)
 q('#atlasOut').onclick=()=>magnify(zoom/1.6)
 q('#atlasFit').onclick=()=>magnify(1)
 svg.addEventListener('pointerdown',e=>{
  ignore=false
  if(zoom<=1)return
  drag=[e.clientX,e.clientY,dx,dy]
 })
 svg.addEventListener('pointermove',e=>{
  if(!drag)return
  const [x,y,a,b]=drag,unit=1/svg.getScreenCTM().a
  if(Math.abs(x-e.clientX)+Math.abs(y-e.clientY)<4&&!ignore)return
  ignore=true;svg.setPointerCapture(e.pointerId)
  dx=a+(e.clientX-x)*unit;dy=b+(e.clientY-y)*unit
  transform()
 })
 const endDrag=()=>{drag=null}
 svg.onpointerup=svg.onpointercancel=svg.onlostpointercapture=endDrag
 svg.onpointerleave=()=>{hint.hidden=true;if(!ignore)drag=null}
 svg.addEventListener('click',e=>{
  const item=e.target.closest('[data-zone],[data-pin]')
  if(ignore||!item)return
  stop();hint.hidden=true
  if(item.dataset.pin)showSite(item.dataset.pin)
  else{
   magnify(1)
   const selected=item.dataset.zone===view.district?'':item.dataset.zone
   selectDistrict(selected)
  }
 })
 svg.onkeydown=e=>{if(['Enter',' '].includes(e.key)&&e.target.dataset.zone){e.preventDefault();e.target.dispatchEvent(new MouseEvent('click',{bubbles:true}))}}
 svg.addEventListener('pointerover',e=>{
  if(!view||drag)return
  const item=e.target.closest('[data-zone],[data-pin]')
  for(const n of root.querySelectorAll('.lit'))n.classList.remove('lit')
  if(!item){hint.hidden=true;return}
  const name=item.dataset.zone
  if(name)for(const n of root.querySelectorAll('[data-zone]'))if(n.dataset.zone===name)n.classList.add('lit')
  const s=dotStore.get(item.dataset.pin)?.row
  const meta=view.groups?.[name]
  if(!meta&&!s)return
  hint.innerHTML=s?
   `<b>NS ${s.id} · ${esc(s.name)}</b><span>${s.counts[view.k]===null?'No count reported':format(s.counts[view.k])+' recorded'} · ${s.capacity||'Unknown'} capacity</span>`:
   `<b>${esc(name)}</b><span>${meta.reported} / ${meta.size} reports · ${meta.reported?format(meta.total)+' people':'No count'}</span>`
  hint.hidden=false
  const box=viewport.getBoundingClientRect()
  hint.style.left=Math.max(4,Math.min(box.width-hint.offsetWidth-4,e.clientX-box.left+12))+'px'
  hint.style.top=Math.max(4,Math.min(box.height-hint.offsetHeight-4,e.clientY-box.top-hint.offsetHeight-15))+'px'
 })
 svg.addEventListener('pointerleave',()=>root.querySelectorAll('.lit').forEach(n=>n.classList.remove('lit')))

 function mountPins(rows){
  q('#geoSites').innerHTML=rows.filter(s=>s.pin).map((s,i)=>{
   const [x,y]=project(s.pin[1],s.pin[0])
   return `<g class="atlasDot" data-pin="${s.id}" transform="translate(${x} ${y})" style="--delay:${i%21*23}ms"><circle class="halo" r="9"/><circle class="dotCore" r="3.7"/></g>`
  }).join('')
  for(const node of q('#geoSites').children){
   const row=rows.find(s=>s.id===node.dataset.pin)
   const [x,y]=project(row.pin[1],row.pin[0])
   dotStore.set(row.id,{x,y,node,row})
  }
  transform()
 }
 function update(data){
  data.groups=view?.groups
  view=data
  const {rows,group,selected,k,days,district,revision}=data
  const stamp=days.join(',')
  if(!dotStore.size)mountPins(rows)
  if(stamp!==daysBox.dataset.dates){
   daysBox.dataset.dates=stamp
   daysBox.innerHTML=days.map((d,i)=>`<button data-frame="${i}" aria-label="Show ${label(d)}"><i></i><span>${label(d)}</span></button>`).join('')
  }
  const sig=[k,mode,stamp,district,revision,group.map(s=>s.id).join('|')].join('/')
  if(sig===signature)return
  signature=sig
  hint.hidden=true
  const groups=Object.fromEntries(positions.map(([n])=>[n,{total:0,reported:0,size:0}]))
  const inView=new Set(group.map(s=>s.id))
  for(const row of rows){
   const item=groups[row.district]
   if(!item)continue
   const n=row.counts[k]
   item.size++
   if(n!==null){item.total+=n;item.reported++}
   if(row.pin)dotStore.get(row.id).row=row
  }
  data.groups=groups
  const count=group.filter(s=>s.pin).length
  q('#atlasCount').textContent=(district&&district!=='_'?district+' · ':'')+count+' of '+group.length+' sites mapped'
  for(let i=0;i<positions.length;i++){
   const n=positions[i][0],g=groups[n],z=q('#sector'+i)
   const share=g.size?g.reported/g.size:0
   z.style.fill=mode==='pins'?'':`hsl(${215-42*share} 67% ${21+28*share}%)`
   q('#zoneCount'+i).textContent=mode==='district'?Math.round(share*100)+'%':g.reported?format(g.total):'—'
   const call=q('#zoneCount'+i).parentNode
   call.querySelector('rect').setAttribute('aria-label',n+' district, '+g.reported+' reports, '+g.total+' people')
   for(const node of [call,z]){
    node.classList.toggle('dim',!!district&&n!==district)
    node.classList.toggle('chosen',district===n)
   }
  }
  for(const [id,p] of dotStore){
   const {node,row}=p,n=row.counts[k]
   const status=n===null?'missing':row.capacity>0&&n>=row.capacity?'pressure':'known'
   node.classList.toggle('off',!inView.has(id))
   node.dataset.value=status
   if(!reduce.matches&&lastK!==k&&inView.has(id)&&n!==null){
    node.querySelector('.halo').animate([{r:'4px',opacity:.8},{r:'15px',opacity:0}],{duration:950,delay:(parseInt(id)%22)*27,easing:'ease-out'})
   }
  }
  ;[...daysBox.children].forEach((b,i)=>{
   b.setAttribute('aria-pressed',i===selected)
   b.classList.toggle('done',i<=selected)
  })
  daysBox.style.setProperty('--travel',selected/6*100+'%')
  lastK=k
  if(!auto&&location.search.includes('motion=1')&&!reduce.matches){auto=true;setTimeout(()=>{if(!playing&&!root.closest('[hidden]'))start()},1150)}
 }
 modeTo('pins')
 return {update,stop,start,modeTo,reset:()=>{stop();expand(false);magnify(1);modeTo('pins')}}
}

// Keep the same chart nodes across polling cycles so replay and keyboard focus persist.
function createTrend(el,format){
 const x=i=>6+i*48
 el.innerHTML=`<svg class="trendPlot" viewBox="0 0 300 85" preserveAspectRatio="none" aria-hidden="true">
  <defs><linearGradient id="trendInk" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#416dfa" stop-opacity=".24"/><stop offset="1" stop-color="#416dfa" stop-opacity=".005"/></linearGradient></defs>
  <path d="M6 13H294M6 43H294M6 73H294" stroke="#dde5f1" stroke-dasharray="3 4" fill="none"/>
  <path class="trendFill" fill="url(#trendInk)"/><path class="trendLine" pathLength="1" fill="none" stroke="#355ff5" stroke-width="2.6" stroke-linecap="round" vector-effect="non-scaling-stroke"/>
  <path class="trendCursor" stroke="#6084ff" stroke-dasharray="2 2"/>
  ${Array.from({length:7},(_,i)=>`<circle class="sample" cx="${x(i)}" cy="75" r="3"/>`).join('')}
  </svg><div class="chartHits">${Array.from({length:7},(_,i)=>`<button data-day="${i}"><span></span><b></b></button>`).join('')}</div>`
 const query=s=>el.querySelector(s),line=query('.trendLine'),area=query('.trendFill')
 let last='',startY=[],anim
 const nodes=[...el.querySelectorAll('.sample')],btns=[...el.querySelectorAll('[data-day]')]
 return (summary,dates,selected)=>{
  const vals=summary.map(s=>s.reported?s.total:null),vmax=Math.max(1,...vals.filter(v=>v!==null))
  const vmin=Math.min(vmax*.7,...vals.filter(v=>v!==null))
  const ys=vals.map(n=>n===null?79:70-(n-vmin)/Math.max(1,vmax-vmin)*56)
  function draw(y){
   let path='',fill=''
   y.forEach((v,i)=>{
    nodes[i].setAttribute('cy',v)
    if(vals[i]===null)return
    const prev=vals[i-1]==null
    const cmd=prev?`M${x(i)},${v}`:`C${x(i)-24},${y[i-1]} ${x(i)-24},${v} ${x(i)},${v}`
    path+=cmd;fill+=cmd
    if(vals[i+1]==null){let a=i;while(a>0&&vals[a-1]!=null)a--;fill+=`L${x(i)} 84 L${x(a)} 84Z`}
   })
   line.setAttribute('d',path)
   area.setAttribute('d',fill)
   query('.trendCursor').setAttribute('d',`M${x(selected)} 5V80`)
   startY=y
  }
  const signature=JSON.stringify(vals)
  cancelAnimationFrame(anim)
  if(last!==signature&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const start=performance.now(),from=startY.length?startY.slice():Array(7).fill(79)
   function frame(t){
    const factor=1-(1-Math.min(1,Math.max(0,(t-start)/460)))**3
    draw(ys.map((v,i)=>from[i]+(v-from[i])*factor))
    if(factor<1)anim=requestAnimationFrame(frame)
   }
   anim=requestAnimationFrame(frame)
  }else draw(ys)
  last=signature
  btns.forEach((b,i)=>{
   const date=dates[i].slice(-2),value=vals[i]===null?'Missing':format(vals[i])
   b.setAttribute('aria-label',dates[i]+', '+value+' · '+summary[i].reported+' sites')
   b.setAttribute('aria-pressed',String(i===selected))
   b.querySelector('span').textContent=date
   b.querySelector('b').textContent=value
   nodes[i].classList.toggle('chosen',i===selected)
   nodes[i].style.opacity=vals[i]===null?'0':'1'
   nodes[i].setAttribute('r',i===selected?4.8:3)
  })
 }
}

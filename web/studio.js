// Public reports, scoped comparison and a browser-local list of sites to check.
function createStudio({$,icon,toast,modal,dialog,regions,find,details,show,confirm}){
 const {scope,period,week,rank,handover}=pulseStats
 const fmt=n=>n==null?'—':Number(n).toLocaleString('en-IN')
 const signed=n=>n==null?'—':(n>0?'+':'')+fmt(n)
 const label=d=>new Date(d+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const title=area=>area==='_'?'Unmatched':area||'All Delhi'
 const mode=()=>slot?'Night':'Day'
 const front=$('#front'),buttons=$('#track'),areaInput=$('#districtPick'),layerInput=$('#metricPick')
 const zones=Object.keys(regions).sort()
 const choices='<option value="">All Delhi</option>'+[...zones,'_'].map(a=>'<option value="'+a+'">'+title(a)+'</option>').join('')
 areaInput.innerHTML=choices
 let rows,days,snapshot,series,subset,source,activeKey,layer='all',area='',day=6,slot=1,playing=false,timer,viewKey=''
 const pins=()=>rows.filter(r=>r.pin)
 const relief=createRelief($('#relief'),regions,{
  pick:a=>choose(area===a?'':a),
  open:id=>{stop();details(id)},
  describe:view=>'Delhi district map. '+title(area)+', '+label(days[day])+' '+mode()+'. '+view.sites.length+' reference locations. Use arrow keys to rotate. Home resets the angle. Use the district list to filter.'
 })
 buttons.innerHTML=Array.from({length:7},(_,i)=>'<button data-time="'+i+'"><span></span><i></i><b></b></button>').join('')
 const controls=[...buttons.children]
 function paint(){
  if(!rows)return
  const k=day*2+slot
  subset=scope(rows,area)
  series=week(subset,slot)
  const v=series[day],high=Math.max(1,...series.map(d=>d.total||0))
  $('#dayTitle').textContent=slot?'after dark.':'by day.'
  $('#frontPeople').textContent=fmt(v.total)
  $('#frontSites').textContent=fmt(subset.length)
  $('#frontReceived').textContent=fmt(v.reported)
  $('#dateFocus').textContent=label(days[day])+' '+days[day].slice(0,4)
  $('#frontDate').textContent=source
  $('#deltaText').textContent=v.both? (v.delta===0?'No change':fmt(Math.abs(v.delta))+(v.delta<0?' fewer':' more'))+' at '+fmt(v.both)+' matched sites':v.missing+' sites without a report'
  $('#compareLine').setAttribute('aria-label','Explain report change. '+$('#deltaText').textContent)
  const p=pins(),a=scope(p,area).length
  $('#sourceHint').textContent=(snapshot.privateAWS?'Private AWS · ':'')+'Historical counts · '+a+' of '+subset.length+' sites mapped · Confirm vacancies with staff'
  $('#exploreMap').title='Explore '+title(area)+' · '+label(days[day])+' · '+mode()
  for(const b of document.querySelectorAll('[data-slot]'))b.setAttribute('aria-pressed',Number(b.dataset.slot)===slot)
  for(const b of document.querySelectorAll('.mapCode button'))b.setAttribute('aria-pressed',layer===b.dataset.layer)
  areaInput.value=area;layerInput.value=layer
  for(const [i,b] of controls.entries()){
   const t=series[i],d=label(days[i]),count=t.total==null?'Missing':fmt(t.total)
   b.setAttribute('aria-pressed',i===day)
   b.setAttribute('aria-label',d+' · '+mode()+' · '+count)
   b.title=d+' · '+count+' · '+t.reported+' sites reported'
   b.querySelector('span').textContent=d
   b.querySelector('b').textContent=fmt(t.total)
   b.style.setProperty('--rise',Math.max(0,(t.total||0)/high)*100+'%')
  }
  const groups=Object.fromEntries(zones.map(name=>[name,period(scope(rows,name),k)]))
  const peak=Math.max(...Object.values(groups).map(v=>v[layer==='all'?'total':layer]||0))
  relief.update({groups,peak,area,k,layer,sites:p})
 }
 function stop(){
  clearTimeout(timer);playing=false
  $('#flowPlay').innerHTML=icon('play')
  $('#flowPlay').setAttribute('aria-label','Play report week')
 }
 function choose(next){stop();area=next;paint()}
 function play(){
  if(!rows)return
  if(playing)return stop()
  playing=true
  $('#flowPlay').innerHTML=icon('pause')
  $('#flowPlay').setAttribute('aria-label','Pause report week')
  function step(){
   if(document.hidden||front.hidden||dialog.open)return stop()
   day=(day+1)%7;paint()
   if(day===6)return stop()
   timer=setTimeout(step,1850)
  }
  step()
 }
 $('#flowPlay').onclick=play
 buttons.onclick=e=>{
  const target=e.target.closest('button')
  if(target){stop();day=+target.dataset.time;paint()}
 }
 buttons.onkeydown=e=>{
  if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return
  e.preventDefault()
  const i=e.key==='Home'?0:e.key==='End'?6:Math.max(0,Math.min(6,day+(e.key==='ArrowLeft'?-1:1)))
  controls[i].click();controls[i].focus()
 }
 $('#slotToggle').onclick=e=>{
  const b=e.target.closest('button')
  if(b){stop();slot=+b.dataset.slot;paint()}
 }
 areaInput.onchange=()=>choose(areaInput.value)
 layerInput.onchange=()=>{stop();layer=layerInput.value;paint()}
 $('.mapCode').onclick=e=>{
  const b=e.target.closest('button')
  if(b){stop();layer=b.dataset.layer;paint()}
 }
 $('#exploreMap').onclick=()=>{stop();if(rows)show(area,day,slot,layer)}
 $('#frontFind').onclick=()=>{stop();find()}
 $('#cinema').onclick=()=>{
  const active=front.classList.toggle('cinema')
  $('#cinema').setAttribute('aria-pressed',active)
  $('#cinema span').textContent=active?'Show map':'Film view'
  if(!active)requestAnimationFrame(()=>relief.resize())
 }
 window.addEventListener('hashchange',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop()})
 document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&!dialog.open&&!front.hidden){
   if(playing)stop()
   else if(front.classList.contains('cinema'))$('#cinema').click()
   else if(area)choose('')
  }
 })
 $('#reliefHelp').onclick=()=>{
  stop()
  modal('Reading the Delhi map','<p>Drag to rotate or tilt. Use the plus and minus controls to zoom. Shift-drag pans the map. With the map focused, arrow keys rotate and Home resets the view.</p>'+
   '<p>Choose a district to filter the totals and timeline. Select a light for the site record. District tags show people in Occupancy and site counts in the other layers. Darker districts have smaller totals for the selected measure.</p>'+
   '<p>Teal lights mark reported counts. Pink marks counts at or above published capacity. A short amber light means the report is missing. For reported sites, pillar height grows with the square root of the count. Positions can overlap.</p>'+
   '<p>Only sites with published coordinates have lights. Totals also include unpinned sites. District names come from the directory and may differ from historical boundaries. The grid is illustrative. This map is for review only.</p>')
 }
 $('#compareLine').onclick=()=>{
  stop()
  if(!rows)return
  const a=series[day-1],b=series[day]
  const comparable=a?.total!=null&&b.total!=null
  const parts=[['Sites reporting both dates',b.delta],['Only on '+label(days[day]),b.newReports],['Only on '+(day?label(days[day-1]):'previous date'),-b.lostReports]]
  const scale=Math.max(1,...parts.map(([,n])=>Math.abs(n||0)))
  modal('What changed?',`<div class="brief">
   <div class="briefMeta">${title(area)} · ${mode()} · ${source}</div>
   ${comparable?`<div class="compareRead"><div>${label(days[day-1])}<b>${fmt(a.total)}</b>${a.reported} sites</div>${icon('arrow')}<div>${label(days[day])}<b>${fmt(b.total)}</b>${b.reported} sites</div><div>Overall<b>${signed(b.total-a.total)}</b>people</div></div>
   <h3>Breakdown of the change</h3>
   ${parts.map(([name,n])=>`<div class="changePart"><span>${name}</span><b>${signed(n)}</b><div><i style="width:${Math.abs(n||0)*49/scale}%;${n<0?'right':'left'}:50%"></i></div></div>`).join('')}
   <p>${b.both?'The same '+b.both+' sites recorded a change of '+signed(b.delta)+' people.':'No matching reports across both dates.'} Other changes reflect which sites reported. Missing counts tell us nothing about vacancies.</p>`:
   '<p>Choose a later date with reports on both days to compare matching shelters.</p>'}
   <button class="primary" id="seeMissing">Review ${b.missing} missing reports ${icon('arrow')}</button></div>`)
  $('#seeMissing').onclick=()=>planner('missing')
 }
 let saved=new Set(),memoryOnly=false
 function loadPins(){
  try{
   const items=JSON.parse(localStorage.getItem(activeKey)||'[]')
   saved=new Set(Array.isArray(items)?items.filter(id=>rows.some(r=>r.id===id)):[])
  }catch{saved=new Set();memoryOnly=true}
 }
 function toggle(id){
  if(saved.has(id))saved.delete(id);else saved.add(id)
  try{if(!window.portalTests)localStorage.setItem(activeKey,JSON.stringify([...saved]))}
  catch{memoryOnly=true}
 }
 window.addEventListener('storage',event=>{if(activeKey&&event.key===activeKey)loadPins()})
 function planner(reason,prior){
  if(!rows)return toast('Waiting for the directory')
  stop()
  const options=prior||{zone:area,kind:reason||'missing',limit:5,spread:false,hideChecked:true}
  const k=2*day+slot,dates=days.slice(0,day+1)
  modal('Call planner',`<div class="dial">
   <div class="briefMeta">${source} · ${label(days[day])} · ${mode()} · Historical</div>
   <div class="callScope">
    <label>District<select id="callWhere">${choices}</select></label>
    <label>Review<select id="callWhy"><option value="missing">Missing reports</option><option value="full">At or over capacity</option><option value="saved">Saved sites</option></select></label>
    <label>List size<select id="callLimit"><option>5</option><option>10</option><option>20</option><option value="383">All</option></select></label>
   </div>
   <div class="callOptions"><label><input type="checkbox" id="callSpread"> Spread across districts</label><label><input type="checkbox" id="callFresh"> Hide recent staff checks</label></div>
   <div class="callHeading" role="status" id="callCounts"></div>
   <div id="callResults"></div>
   <div class="callFoot"><button id="savedSet"></button><button id="saveCall" class="primary">${icon('download')}Export CSV</button></div>
   <details class="explain"><summary>How the list is ordered</summary>
   <p>Missing sites are ordered by the last known count for the same shift, then recency and NS code. Sites without a previous count appear last. Sites at or over capacity are ordered by the excess, then recorded count. Saved sites show these two groups first. Spreading takes one site from each district in order, then repeats. Unmatched sites form a separate group.</p>
   <p>Recent means a direct check less than 30 minutes old. Saved codes are local to this browser and shift. These suggestions support staff review. They do not predict vacancies, place calls or reserve beds.</p></details>
   </div>`)
  $('#callWhere').value=options.zone;$('#callWhy').value=options.kind;$('#callLimit').value=options.limit
  $('#callSpread').checked=options.spread;$('#callFresh').checked=options.hideChecked
  let batch=[]
  function draw(){
   options.zone=$('#callWhere').value;options.kind=$('#callWhy').value;options.limit=Number($('#callLimit').value)
   options.hideChecked=$('#callFresh').checked
   $('#callSpread').disabled=!!options.zone
   options.spread=!options.zone&&$('#callSpread').checked
   const savedOnly=options.kind==='saved'
   const recent=new Set(snapshot.shelters.filter(s=>s.age!=null&&s.age<30).map(s=>s.id))
   const eligible=scope(rows,options.zone).filter(r=>(!savedOnly||saved.has(r.id))&&(!options.hideChecked||!recent.has(r.id)))
   const ordered=rank(eligible,k,savedOnly?'all':options.kind,options.spread)
   batch=ordered.slice(0,options.limit)
   const districts=new Set(batch.map(e=>e.area).filter(a=>a!=='Unmatched')).size
   $('#callCounts').textContent=batch.length+' of '+ordered.length+' sites · '+districts+' district'+(districts===1?'':'s')+(batch.some(r=>r.area==='Unmatched')?' + unmatched':'')+(memoryOnly?' · Session only':'')
   $('#callResults').innerHTML=batch.map(r=>{
    const info=r.n==null?(r.last==null?'No earlier count in this window':fmt(r.prior)+' recorded on '+label(days[Math.floor(r.last/2)])):fmt(r.n)+' recorded · '+(r.capacity?fmt(r.capacity)+' capacity':'Capacity unknown')
    return `<div class="callEntry">
     <button class="dialSite" data-inspect="${r.id}"><small>NS ${r.id} · ${esc(r.area)}${recent.has(r.id)?' · Checked':''}</small><strong>${esc(r.name)}</strong><span>${info}</span></button>
     <button title="${saved.has(r.id)?'Remove from saved':'Save site'}" aria-label="Save NS ${r.id}" class="keepCode" aria-pressed="${saved.has(r.id)}" data-keep="${r.id}">${icon(saved.has(r.id)?'check':'plus')}</button>
     ${r.capacity?'<button class="verifySite" data-check="'+r.id+'">Record check</button>':''}
    </div>`
   }).join('')||'<p class="empty">'+(savedOnly?'No saved sites match these filters. Use + beside a site to save it.':'No matching sites. Change the district or report filter.')+'</p>'
   $('#saveCall').disabled=!batch.length
   $('#savedSet').textContent=savedOnly?'Missing reports':'Saved sites ('+saved.size+')'
  }
  $('.dial').onchange=draw
  $('#savedSet').onclick=()=>{$('#callWhy').value=options.kind==='saved'?'missing':'saved';$('#callWhere').value='';draw()}
  $('#callResults').onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   if(b.dataset.keep){
    const id=b.dataset.keep
    toggle(id);draw()
    const next=$('[data-keep="'+id+'"]')||$('#savedSet')
    next.focus({preventScroll:true});return
   }
   if(b.dataset.check)confirm(b.dataset.check)
   else if(b.dataset.inspect)details(b.dataset.inspect)
   else return
   $('.modal-body').insertAdjacentHTML('afterbegin','<button class="link" id="returnList">'+icon('back')+' Call planner</button>')
   $('#returnList').onclick=()=>planner('',options)
  }
  $('#saveCall').onclick=()=>{
   if(!batch.length)return
   const csv=handover(batch,dates,slot,source)
   const url=URL.createObjectURL(new Blob(['\uFEFF'+csv],{type:'text/csv;charset=utf-8'}))
   const a=document.createElement('a');a.href=url;a.download='FrostLink-checks-'+days[day]+'-'+mode()+'.csv';a.click()
   setTimeout(()=>URL.revokeObjectURL(url),3000)
  }
  draw()
 }
 $('#deskCalls').onclick=()=>planner('missing')
 $('#checkList').onclick=()=>planner(layer==='full'?'full':'missing')
 function update(records,dates,state){
  snapshot=state
  const key=window.portalTests?'frostlink-qa.':'frostlink-site-bookmarks-v1.'+(location.protocol==='file:'?'portable.':'desk.')+(new URL(location.href).searchParams.get('shift')||'field-delhi')
  const signature=key+'|'+state.reportRevision+'|'+dates.join(',')+'|'+String(state.privateAWS!=null)
  if(signature===viewKey&&records===rows)return
  viewKey=signature
  if(rows&&rows!==records){stop();day=6}
  rows=records;days=dates
  source=state.imports.length?'Local updates':'DUSIB archive'
  if(activeKey!==key){activeKey=key;loadPins()}
  paint()
 }
 function candidates(request,reopen){
  if(!rows)return toast('Wait for the shelter directory')
  const place=snapshot.places[request.place]
  const options=pulseStats.nearby(rows,snapshot.shelters,place,request.people)
  const questions=[request.people+' people together',request.family?'family space':'',request.accessible?'step-free access':''].filter(Boolean)
  modal('Nearby staff checks',`<div class="dial">
   <div class="briefMeta">FL-${String(request.id).padStart(3,'0')} · ${esc(place.name)}</div>
   <div class="promptCall"><strong>Ask the shelter</strong><p>Can you accept ${questions[0]} now?${questions.length>1?' They need '+questions.slice(1).join(' and ')+'.':''} Please confirm intake restrictions, your location and the number of free beds after holds.</p></div>
   <p>These are public reference pins in straight-line order. Availability and eligibility are unknown. Verify before travel.</p>
   <div id="callResults">${options.slice(0,5).map(({row:r,km,expired})=>`<div class="callEntry">
    <div class="dialSite"><small>NS ${r.id} · ${esc(r.district||'Unmatched')}</small><strong>${esc(r.name)}</strong>
    <span>${km.toFixed(2)} km · ${esc(r.purpose||'Purpose unverified')} · ${expired?'Recheck needed':'No direct check'}</span></div>
    <button class="verifySite" data-near="${r.id}">Record check</button>
   </div>`).join('')||'<p class="empty">No other mapped sites to check. See the directory for sites without pins.</p>'}</div>
   <div class="callFoot"><button id="returnMatches">${icon('back')}Matches</button><button data-do="browse">Full directory</button></div>
   <details class="explain"><summary>Why these sites?</summary><p>Up to five mapped sites with enough published capacity for the whole group. The list skips paused sites and reports less than 30 minutes old. Historical occupancy never counts as available beds. Map pins are approximate.</p></details>
  </div>`)
  $('#returnMatches').onclick=reopen
  $('#callResults').onclick=e=>{
   const btn=e.target.closest('button[data-near]')
   if(!btn)return
   confirm(btn.dataset.near,{id:request.id,reopen})
   $('.modal-body').insertAdjacentHTML('afterbegin','<button id="returnList" class="link">'+icon('back')+' Nearby staff checks</button>')
   $('#returnList').onclick=()=>candidates(request,reopen)
  }
 }
 return {update,candidates}
}

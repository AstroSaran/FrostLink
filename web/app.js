const $=s=>document.querySelector(s)
const paths={
 calls:'M7 4l2.5 5-2.2 2.1a15 15 0 005.6 5.6l2.1-2.2 5 2.5v3.5c-8.7.5-17-7.8-16.5-16.5zM14 3a7 7 0 017 7M14 7a3 3 0 013 3',
 layers:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 info:'M12 21a9 9 0 110-18 9 9 0 110 18M12 11v5M12 8v.3',
 film:'M3 5h18v14H3zM3 9h18M8 5v4M15 5v4',
 minus:'M4 12h16',reset:'M4 10a8 8 0 118 10 8 8 0 01-7-4M4 4v6h6',
 sun:'M7 12a5 5 0 1010 0 5 5 0 10-10 0M12 1v2M12 21v2M1 12h2M21 12h2M4 4l1.5 1.5M18.5 18.5L20 20M4 20l1.5-1.5M18.5 5.5L20 4',
 moon:'M21 13.3A9 9 0 0110.7 3 9 9 0 1021 13.3Z',
 pause:'M8 5v14M16 5v14',back:'M15 5l-7 7 7 7',forward:'M9 5l7 7-7 7',
 overview:'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z',
 route:'m3 10 18-7-7 18-3-8-8-3Zm8 3 10-10',
 search:'M17.2 10.5a6.7 6.7 0 1 1-13.4 0 6.7 6.7 0 0 1 13.4 0ZM15.5 15.5l5 5',
 upload:'M12 15V3M7 8l5-5 5 5M4 14v5h16v-5',
 trend:'M3 20h18M4 15l5-6 4 4 7-9M15 4h5v5',
 download:'M12 3v12M7 10l5 5 5-5M4 16v4h16v-4',

 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 house:'M3 21V9l9-6 9 6v12H3z M9 21v-8h6v8',
 activity:'M2 12h5l3-9 4 18 3-9h5',pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1116 0M15 10a3 3 0 11-6 0 3 3 0 116 0',
 play:'M6 4l14 8-14 8z',plus:'M12 4v16M4 12h16',close:'M6 6l12 12M6 18 18 6',
 bed:'M3 19V6m18 13v-7a3 3 0 00-3-3h-6v6M3 15h18 M9 10.5a2 2 0 11-4 0 2 2 0 114 0',
 people:'M15 21v-2a4 4 0 00-4-4H7a4 4 0 00-4 4v2M13 7a4 4 0 11-8 0 4 4 0 118 0M17 4a4 4 0 010 7M21 21v-2a4 4 0 00-3-4',
 clock:'M21 12a9 9 0 11-18 0 9 9 0 1118 0 M12 7v5l3 2',
 check:'M9 12l2 2 5-5 M21 12a9 9 0 11-18 0 9 9 0 1118 0',
 expand:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6',
 refresh:'M20 9A8 8 0 005 7l-2 3M3 5v5h5M4 15a8 8 0 0015 2l2-3M21 19v-5h-5',
 arrow:'M4 12h16m-6-6 6 6-6 6',shield:'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 11l3 3 5-5',
 mic:'M9 5a3 3 0 116 0v6a3 3 0 11-6 0zM5 10v1a7 7 0 0014 0v-1M12 18v4'
}
const icon=k=>`<svg class="icon" viewBox="0 0 24 24" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.85" fill="none" aria-hidden="true"><path d="${paths[k]}"/></svg>`
document.querySelectorAll('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i))
let state,tab='pending',map,markers,timer,recognition,latest=0,modalRun=0
const dialog=$('#dialog')
const page=()=>['dispatch','shelters','teams','insights','activity',...(state?.field?['reports']:[])].includes(location.hash.slice(1))?location.hash.slice(1):state?.field?'reports':'dispatch'
const byId=id=>state.shelters.find(x=>x.id===id)
const person=n=>n+(n===1?' person':' people')
const ago=n=>n===null?'No report':n===0?'Just now':n<60?n+' min ago':n<1440?Math.floor(n/60)+' hr ago':Math.floor(n/1440)+' d ago'
const age=t=>ago(Math.max(0,Math.floor((state.now-t)/60000)))
const reqId=r=>'FL-'+String(r.id).padStart(3,'0')
const needs=r=>[person(r.people),r.family?'Family':'',r.accessible?'Step-free':''].filter(Boolean).join(' · ')
const tag=s=>`<span class="badge tag ${s.status}">${s.status}</span>`
const aws=document.documentElement.dataset.host==='aws'
const roomQuery=new URL(location.href).searchParams.get('shift')
let sessionKey='',room=/^[a-z0-9-]{1,40}$/.test(roomQuery||'')?roomQuery:aws?'desk':'field-delhi'
function connect(){
 latest++;sessionKey='';state=null;$('main').classList.add('locked');$('#stats').textContent='Locked'
 modal('Open shared dispatch',`<form id="access"><p>Enter the team key and a shift name. Teammates using the same shift see the same simulated reservations.</p>
 <label>Demo key<input type="password" autocomplete="off" name="key" minlength="24" required></label>
 <label>Shift name<input name="room" value="desk" pattern="[a-z0-9-]{1,40}" required></label>
 <button class="primary">Open shift</button></form>`)
 $('#access').onsubmit=async e=>{
   e.preventDefault()
   sessionKey=e.target.elements.key.value
   room=e.target.elements.room.value
   try{await refresh();dialog.close()}catch(err){sessionKey='';fail(err)}
 }
}
async function api(path,data){
 const headers={'x-demo-room':room,...(aws?{'x-demo-key':sessionKey}:{})}
 if(data)headers['Content-Type']='application/json'
 let res
 try{res=await fetch('/api/'+path,{headers,signal:AbortSignal.timeout(path==='transcribe'?19500:32000),...(data?{method:'POST',body:JSON.stringify(data)}:{})})
 }catch{
  if(path!=='public-board')networkIssue('Connection lost. Reconnect and check activity before retrying a booking.')
  throw Error('Connection lost. Check activity before retrying.')
 }
 const json=await res.json()
 if(res.status===401&&!aws){stream?.close();networkIssue(json.error);$('#stats').textContent='Locked';$('main').classList.add('locked')}
 if(!res.ok&&[403,429,503].includes(res.status)&&!aws)networkIssue(json.error)
 if(!res.ok) throw Object.assign(Error(json.error),{status:res.status,detail:json})
 return json
}
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,4000)}
function modal(title,body){
 reportTools.pause()
 modalRun++
 if(recognition)recognition.abort()
 dialog.innerHTML=`<div class="modal-head row spread"><h2 id="modalTitle">${title}</h2><button data-do="close" class="square" aria-label="Close dialog">${icon('close')}</button></div><div class="modal-body">${body}<div class="error" id="error" role="alert"></div></div>`
 if(!dialog.open) dialog.showModal()
 dialog.scrollTop=0
}
dialog.onclose=()=>{
 // close events are queued. A new dialog can already be awaiting its own API result.
 if(dialog.open)return
 modalRun++
 if(recognition)recognition.abort()
 if(needsSync){needsSync=false;setTimeout(()=>{if(!dialog.open&&state)refresh().catch(fail)},500)}
}
function fail(e){if(e.status===401&&!dialog.open&&aws){connect();return}if(dialog.open)$('#error').textContent=e.message;else toast(e.message)}
function layout(){
 const current=page()
 document.body.dataset.page=current
 $('.brand').href=state?.field?'#advanced':'#dispatch'
 scene.page(Boolean(state?.field&&location.hash==='#home'),current)
 $('#reportStamp').hidden=current!=='reports'
 $('#guide').hidden=current!=='reports'
 $('#clock').hidden=current==='reports'
 if(current!=='reports')reportTools.pause()

 $('#monitorNav').hidden=!state?.field
 $('#deskCalls').hidden=!state?.field
 $('#regionalDesk').hidden=$('#helpDesk').hidden=!state?.field
 advanced.route(Boolean(state?.field&&(!location.hash||location.hash==='#advanced')))
 $('.report-only').hidden=current!=='reports'
 $('.buttons [data-do="test"]').hidden=!!state?.field
 $('#stats').hidden=current==='reports'
 for(const k of ['reports','dispatch','shelters','teams','insights','activity']){
  $('#'+k).hidden=k!==current
  $('nav a[href="#'+k+'"]').classList.toggle('active',k===current)
 }
 if(current==='shelters'&&state?.field){
  $('#reports').hidden=false
  $('#clock').hidden=true
  $('#reportStamp').hidden=false
  $('.report-only').hidden=false
 }
 $('#title').textContent={reports:'Shelter overview',dispatch:'Dispatch desk',shelters:'Shelter directory',teams:'Team dispatch',insights:'Shift analytics',activity:'Activity log'}[current]
 if(map&&current==='dispatch')map.invalidateSize()
}
window.addEventListener('hashchange',()=>{layout();if(state)render();window.scrollTo(0,0)})
function initMap(){
 map=L.map('map',{zoomControl:false,zoomSnap:0.25,minZoom:state.field?9:11,maxZoom:17,scrollWheelZoom:false}).setView([28.655,77.231],14)
 L.control.zoom({position:'bottomright'}).addTo(map)
 map.attributionControl.setPrefix('')
 if(state.field){
  drawFieldGrid(map,delhiPolygons)
  addFieldStreets(map).catch(()=>toast('Street layer unavailable. Showing the district grid.'))
  map.on('zoomend',()=>{if(page()==='dispatch'&&markers)drawMap()})
 }else drawDelhi(map)
 markers=L.layerGroup().addTo(map)
}
function drawMap(){
 if(page()!=='dispatch')return
 if(!map)initMap()
 markers.clearLayers()
 const absent=state.shelters.filter(s=>s.lat===null).length
 const pins=referenceSites()
 $('#pinNote').hidden=!state.field
 if(state.field){
  $('#pinNote').textContent=(pins.length?pins.length+' blue dots show DUSIB reference locations only. Select one to see reports. ':'')+(absent?absent+' direct checks without verified pins. ':'')+'Historical district outlines. Verify locations before travel.'
  if(pins.length&&!map._frostInitial){
   map._frostInitial=true
   requestAnimationFrame(()=>{if(page()==='dispatch'&&!map._popup){map.invalidateSize();fit()}})
  }
  if(pins.length&&map.getZoom()<=12)districtLabels(markers,pins,map)
  for(const s of pins){
   L.circleMarker(s.pin,{radius:6,color:'#fff',weight:2,fillColor:'#325fa6',fillOpacity:0.9})
    .bindTooltip('NS '+s.id+' / '+s.name+' / Reference only').on('click',()=>reportTools.details(s.id)).addTo(markers)
  }
 }
 for(const s of state.shelters){
  if(s.lat===null)continue
  if($('#filter').value&&$('#filter').value!==s.status)continue
  const count=s.closed?'X':s.status==='Unverified'?'?':s.free
  const inner=`<div class="marker ${s.status}">${icon('bed')}${count}</div>`
  L.marker([s.lat,s.lng],{title:s.name+' / '+s.status,alt:s.name+' '+s.status,icon:L.divIcon({className:'',html:inner,iconSize:[54,32],iconAnchor:[27,37]})})
    .bindTooltip(s.name+' · '+s.status,{offset:[0,-31],direction:'top'}).on('click',()=>shelter(s.id)).addTo(markers)
 }
 for(const r of state.requests.filter(r=>r.state==='reserved'&&r.crew)){
  const p=state.places[r.place],s=byId(r.shelter)
  if(s.lat===null)continue
  if($('#filter').value&&$('#filter').value!==s.status)continue
  L.polyline([[p.lat,p.lng],[s.lat,s.lng]],{color:needsReview(r)?'#b43848':'#4464db',weight:3,dashArray:'5 7'})
    .bindTooltip(statusText(r)+' / schematic only').on('click',()=>manage(r.id)).addTo(markers)
 }
 for(const r of state.requests.filter(r=>r.state==='pending')){
  const p=state.places[r.place]
  L.marker([p.lat,p.lng],{title:p.name,zIndexOffset:200,icon:L.divIcon({className:'',html:'<span class="beacon"></span>',iconSize:[17,17]})}).bindTooltip(p.name+' · '+needs(r)).on('click',()=>matches(r.id).catch(fail)).addTo(markers)
 }
}
function referenceSites(){
 if(!state.field||$('#filter').value)return []
 return reportTools.pins().filter(s=>byId(s.id)?.lat==null)
}
function fit(){
 const points=state.shelters.filter(s=>s.lat!==null&&(!$('#filter').value||s.status===$('#filter').value))
 const bounds=points.map(s=>[s.lat,s.lng]).concat(referenceSites().map(r=>r.pin))
 if(bounds.length)map.fitBounds(bounds,{padding:state.field?[22,22]:[42,48],maxZoom:15,animate:false})
 else toast('No shelters match this filter.')
}
$('#filter').onchange=()=>{drawMap();fit()}
function queue(){
 const tabs={pending:'Pending',reserved:'Reserved',arrived:'Arrived'}
 $('#tabs').innerHTML=Object.entries(tabs).map(([k,label])=>`<button data-do="tab" data-id="${k}" class="${tab===k?'active':''}">${label}<b>${state.requests.filter(r=>r.state===k).length}</b></button>`).join('')
 $('#requests').innerHTML=state.requests.filter(r=>r.state===tab).map(r=>`
 <article class="case">
 <div class="row spread"><div class="row"><span class="badge ${r.urgency}">${r.urgency==='Urgent'?'<span class="dot"></span>':''}${r.urgency}</span><small>${reqId(r)}</small></div><small class="row subtle">${icon('clock')}${age(r.created)}</small></div>
 <h3>${state.places[r.place].name}</h3>
 ${tab==='reserved'?'<div class="subtle">'+statusText(r)+(needsReview(r)?' / Review intake':'')+'</div>':''}
 ${r.shelter?'<div class="text">'+(tab==='arrived'?'Checked in at ':'Reserved at ')+byId(r.shelter).name+'</div>':''}
 <div class="row spread"><span class="row subtle">${icon('people')}${needs(r)}</span><button class="link" data-do="${tab==='pending'?'matches':'case'}" data-id="${r.id}">${tab==='pending'?'Find shelter':tab==='reserved'?'Manage':'Details'} ${icon('arrow')}</button></div>
 </article>`).join('')||`<div class="empty">No ${tabs[tab].toLowerCase()} requests</div>`
}
function render(){
 const {shelters,requests,events,engine}=state
 if(state.privateAWS)$('#modeNote').textContent='Private AWS review. Use anonymous test cases only.'
 if(state.cloud)$('.demo').textContent='AWS demo · '+state.cloud.room
 if(state.field){
  $('.demo').textContent=state.privateAWS?'AWS review':'Field desk'
  $('.avatar').textContent='FL'
  $('.avatar').title='Local dispatch'
  $('#modeNote').textContent=state.privateAWS?'Private AWS review. Structured records are shared. Use test cases only.':'Local records only. Confirm with a shelter before travel. No booking is sent.'
 }
 const pending=requests.filter(r=>r.state==='pending')
 const count=rows=>rows.reduce((n,r)=>n+r.people,0)
 const confirmed=shelters.filter(s=>!s.closed&&s.status!=='Unverified').reduce((n,s)=>n+s.free,0)
 const ready=shelters.filter(s=>s.status==='Available'||s.status==='Limited').length
 const assigned=requests.filter(r=>r.state==='reserved')
 const metrics=[['bed','Confirmed beds',confirmed,ready+' shelters open'],['people','Waiting',count(pending),pending.length+' groups'],['clock','Urgent',pending.filter(x=>x.urgency==='Urgent').length,'Waiting groups'],['house','Beds held',count(assigned),assigned.filter(x=>x.crew).length+' crews assigned']]
 $('#stats').innerHTML=metrics.map(([i,title,n,detail])=>`<div class="stat"><div class="symbol">${icon(i)}</div><div><small>${title}</small><strong>${n}</strong><span class="stat-detail">${detail}</span></div></div>`).join('')
 $('#clock').textContent=new Date(state.now).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})+' IST'
 $('#engine').innerHTML=icon('shield')+'AWS open source · '+engine
 const flagged=requests.filter(r=>r.state==='reserved'&&needsReview(r))
 $('#alerts').hidden=!flagged.length&&confirmed>0
 $('#alerts').innerHTML=flagged.length?`Intake needs review for ${flagged.length} reserved group(s). <a href="#teams">Check reservations</a>`:'No confirmed free beds. <a href="#shelters">Review reports</a> or open Demo shift for options.'
 if(state.field){
  if(!flagged.length&&!confirmed)$('#alerts').innerHTML='No confirmed free places. <a href="#shelters">Choose a site</a> and confirm intake directly.'
  if(page()==='reports'||['shelters','insights','activity','teams'].includes(page())&&!flagged.length)$('#alerts').hidden=true
  reportTools.render()
 }
 if(page()==='insights')analytics()
 if(page()==='teams')teams()
 if(page()==='dispatch'){queue();drawMap()}
 if(page()==='shelters')$('#shelters').innerHTML=`<div class="row section-title spread"><h2>Delhi shelters</h2><button data-do="about" class="link">About this data</button></div><div class="list"><table><thead><tr><th>Shelter</th><th>Status</th><th>Free / capacity</th><th>Report age</th><th>Facilities</th><th></th></tr></thead><tbody>${shelters.map(s=>`<tr><td><b>${s.name}</b> <small>· ${s.id}</small></td><td>${tag(s)}</td><td>${s.status==='Unverified'?'—':s.free} / ${s.capacity}</td><td>${ago(s.age)}</td><td>${[s.familySpace?'Family':'',s.stepFree?'Step-free':''].filter(Boolean).join(' · ')||(state.field?'None confirmed':'General')}</td><td><button data-do="shelter" class="link" data-id="${s.id}">Details ${icon('arrow')}</button></td></tr>`).join('')}</tbody></table></div>`
 if(page()==='shelters'&&state.field){
  $('#shelters h2').textContent='Confirmed site reports'
  $('#shelters').hidden=!shelters.length
 }
 if(page()==='activity'&&!events.length){
  $('#activity').innerHTML=`<div class="empty firstLog">${icon('clock')}<h2>No local activity yet</h2><p>Staff checks and request changes will appear here.</p><a href="#shelters">Review shelters &rarr;</a></div>`
  return
 }
 if(page()==='activity')$('#activity').innerHTML=`<div class="row section-title spread"><h2>Recent activity</h2><button data-do="export" class="link">Export CSV</button></div><div class="list">${events.map(e=>`<div class="row spread line"><span>${e.message}</span><small>${age(e.at)}</small></div>`).join('')}</div>`
}
async function refresh(){
 const seq=++latest
 const next=await api('state')
 if(seq!==latest)return
 const last=state?.events?.[0]
 const switchMode=state?.field!==next.field||!state
 state=next
 if(switchMode||disconnected)layout()
 render()
 $('#offline').hidden=true;$('main').classList.remove('locked')
 $('#sync').textContent=state.privateAWS?'Private AWS / '+state.privateAWS.remaining+' calls left':state.local?'Live desk':aws?'Shared shift':'On device'
 if(disconnected)toast('Desk reconnected')
 disconnected=false
 if(last&&state.events[0]?.at>last.at&&!dialog.open)toast(state.events[0].message)
 liveSync()
}
function shelter(id){
 if(state.field)return reportTools.confirm(id)
 const s=byId(id)
 const held=state.requests.filter(r=>r.shelter===id).reduce((n,r)=>n+r.people,0)
 modal(s.name,`<div class="row spread">${tag(s)} <small>NS ${s.id} · ${ago(s.age)}</small></div>
 <div class="line row spread"><span>Published capacity</span><b>${s.capacity}</b></div>
 <div class="line row spread"><span>Occupancy on 17 Dec 2026 at night</span><b>${s.history}</b></div>
 <div class="line row spread"><span>Demo facilities</span><b>${s.familySpace?'Family · ':''}${s.stepFree?'Step-free':'General'}</b></div>
 <div class="line row spread"><span>Assigned in demo</span><b>${held}</b></div>
 <form id="update"><label><input type="checkbox" name="closed" ${s.closed?"checked":""}> Pause new reservations and arrivals</label><label>Free beds after assignments<input name="free" type="number" min="0" max="${s.capacity-held}" required value="${s.age===null?'':s.free}"></label><div class="notice">Simulate a report from shelter staff. A confirmation is valid for 30 minutes. This does not update government records.</div><button class="primary">Confirm availability</button></form>`)
 $('#update').onsubmit=async e=>{e.preventDefault();try{await api('update',{shelter:id,revision:s.revision,closed:e.target.elements.closed.checked,free:Number(e.target.elements.free.value)});dialog.close();await refresh();toast('Demo availability confirmed')}catch(err){fail(err)}}
}
function staffCheck(batch=false){
 return state.field?'<label class="acceptCheck"><input type="checkbox" required> '+(batch?'Staff at every selected shelter confirmed they can receive the assigned groups.':'Staff at this shelter confirmed they can receive this group.')+'</label>':''
}
function accepted(button){
 if(!state.field)return false
 const consent=button.previousElementSibling?.matches('.acceptCheck')&&button.previousElementSibling.querySelector('input')
 if(!consent?.checked)throw Error('Confirm staff acceptance before recording a local hold.')
 return true
}
async function matches(id,warning='',preferred=''){
 const r=state.requests.find(x=>x.id===id)
 if(!r||r.state!=='pending')return toast('This request is already assigned.')
 modal('Find shelter','Checking available beds…')
 const current=modalRun
 const rows=await api('matches?id='+id)
 if(modalRun!==current||!dialog.open)return
 const allowed=rows.filter(s=>s.allowed),blocked=rows.filter(s=>!s.allowed)
 if(preferred){
  const index=allowed.findIndex(s=>s.id===preferred)
  if(index<0)warning='Planned shelter no longer available. Review the alternatives.'
  else{allowed.unshift(allowed.splice(index,1)[0]);warning='First option follows the queue plan. Recheck other assignments after booking.'}
 }
 const nearest=rows.filter(row=>row.distance!==null).sort((a,b)=>a.distance-b.distance)[0]
 const note=!nearest||nearest.allowed?'':`<div class="notice">Closest shelter skipped · ${nearest.name} (${nearest.distance} km)<br>${nearest.reasons.join(' · ')} · ${ago(nearest.age)}</div>`
 modal('Shelter matches',`<h3>${state.places[r.place].name}</h3><p>${reqId(r)} · ${needs(r)} · Straight-line distances</p>
 ${warning?'<p class="error">'+warning+'</p>':''}${note}
 ${state.field&&allowed.length?'<div class="notice">Confirm eligibility and acceptance with site staff for this group. A hold is recorded on this desk only.</div>':''}
 ${allowed.map((s,i)=>`<div class="match ${i===0?'best':''}">
 <div class="row spread"><b>${s.name}</b><span class="score">${s.score}<small> / 100</small></span></div>
 <div class="subtle">${reportTools.distance(s)} · ${s.free} free beds · ${ago(s.age)}</div>
 <details><summary>Why this match?</summary><div class="subtle">${state.engine} allowed this request. ${Object.entries(s.points).map(([k,v])=>k+' +'+v).join(' · ')}. Rounded total.</div></details>
 ${staffCheck()}
 <button class="${i===0?'primary':''}" data-do="reserve" data-id="${s.id}" data-case="${r.id}" data-ver="${r.version}" data-rev="${s.revision}">${state.field?"Hold locally":"Reserve"} ${r.people} bed${r.people===1?'':'s'}${i===0?(s.id===preferred?' · Queue plan':' · Best match'):''}</button></div>`).join('')||'<p>No confirmed matches. Check the shelter directory for reports needing confirmation.</p>'}
 ${state.field&&!allowed.length?'<button id="nearbyReview" class="primary">'+icon('calls')+' Find nearby sites to check</button><button class="link" data-do="browse">Check the Delhi directory</button>':''}
 <details ${allowed.length?'':'open'}><summary>${blocked.length} excluded by Cedar</summary>${blocked.map(s=>`<div class="line"><b>${s.name}</b><div class="subtle">${s.reasons.join(' · ')}</div></div>`).join('')}</details>
 <details><summary>Cancel waiting request</summary><button data-do="cancel" data-id="${id}" data-ver="${r.version}">Confirm cancellation</button></details>`)
 if($('#nearbyReview'))$('#nearbyReview').onclick=()=>studio.candidates(r,()=>matches(id).catch(fail))
}
function needsReview(r){
 const s=byId(r.shelter)
 return !s||['Paused','Unverified'].includes(s.status)||(r.family&&!s.familySpace)||(r.accessible&&!s.stepFree)
}
function statusText(r){
 return r.moving?r.crew+' crew in transit':r.crew?r.crew+' crew assigned':'Awaiting pickup or walk-in'
}
function teams(){
 const held=state.requests.filter(r=>r.state==='reserved')
 const busy=held.filter(r=>r.crew)
 const cards=state.crews.map(name=>{
  const r=busy.find(x=>x.crew===name)
  return `<article class="team"><div class="row spread"><strong>${name}</strong>${icon('people')}</div>
   <div class="badge ${r?'Standard':'green'}">${!r?(state.field?'Unassigned':'Available'):r.moving?'In transit':'Assigned'}</div>
   ${r?`<p>${reqId(r)} &middot; ${person(r.people)}</p><button class="link" data-do="case" data-id="${r.id}">Manage ${icon('arrow')}</button>`:state.field?'<p>Confirm crew directly</p>':'<p>Ready for pickup</p>'}</article>`
 }).join('')
 const list=held.sort((a,b)=>Number(needsReview(b))-Number(needsReview(a))).map(r=>`
  <div class="line row spread job"><div><b>${reqId(r)} &middot; ${state.places[r.place].name} &rarr; ${byId(r.shelter).name}</b>
  <div class="subtle">${needs(r)} &middot; ${statusText(r)}</div>
  ${needsReview(r)?'<strong class="danger">Confirm intake or transfer</strong>':''}</div>
  <button data-do="case" data-id="${r.id}">Manage</button></div>`).join('')
 $('#teams').innerHTML=`<div class="section-title row spread"><h2>Field crews</h2><span class="subtle">${state.crews.length-busy.length} ${state.field?'local slots unassigned':'available'}</span></div>
  <div class="crews">${cards}</div>
  <div class="section-title row spread"><h2>Active reservations</h2><button class="link" data-do="refresh">Refresh ${icon('refresh')}</button></div>
  <div class="list">${list||'<div class="empty">Reserve beds from <a href="#dispatch">Dispatch</a> to assign a crew.</div>'}</div>`
}
function manage(id){
 const r=state.requests.find(x=>x.id===id)
 if(!r?.shelter)return toast('This group no longer holds beds.')
 const s=byId(r.shelter)
 const button=(action,label,style='primary')=>`<button class="${style}" data-do="${action}" data-id="${id}" data-ver="${r.version}">${label}</button>`
 const free=state.crews.filter(c=>!state.requests.some(x=>x.crew===c&&x.state==='reserved'&&x.id!==id))
 let body=`<h3>${state.places[r.place].name} &rarr; ${s.name}</h3><p>${needs(r)}</p>`
 if(r.state==='arrived'){
  if(state.field){
   modal(reqId(r)+' / Checked in',body+'<div class="notice">Record departure only after the group has left. Another direct check is required to count these places as free.</div>'+button('depart','Record departure'))
   return
  }
  modal(reqId(r)+' / Checked in',body+'<div class="notice">Check out only when the group has left. This returns the occupied beds to inventory.</div>'+button('depart','Check out and return beds'))
  return
 }
 body+=`<div class="row spread notice"><b>${statusText(r)}</b>${tag(s)}</div>`
 if(needsReview(r)){
  body+=`<p class="danger">Intake requires review. Beds are still held. Transfer the group or confirm the shelter report before continuing.</p>
  <button data-do="shelter" data-id="${s.id}">Review shelter</button>`
 }else if(!r.moving){
  body+=`<label>${state.field?'Local crew slot (verify directly)':'Available crew'}<select id="crew"><option value="">No crew / walk-in</option>${free.map(c=>`<option ${r.crew===c?'selected':''}>${c}</option>`).join('')}</select></label>`
  if(free.length||r.crew)body+=button('assign',r.crew?'Update crew':'Assign crew',r.crew?'':'primary')
  else body+='<p>All crews are busy.</p>'
  body+=r.crew?button('pickup','Confirm pickup'):button('arrive','Check in as walk-in','secondary')
 }else body+=button('arrive','Confirm arrival')
 body+='<div class="actions">'+button('transfer','Change shelter','link')+(r.moving?'':button('release','Release beds and reopen','link'))+'</div>'
 modal(reqId(r)+' / Reservation',body)
 if($('#crew')){
  const sync=()=>{
   const assign=$('dialog [data-do="assign"]')
   if(assign)assign.disabled=$('#crew').value===(r.crew||'')
   $('dialog [data-do="arrive"],dialog [data-do="pickup"]').disabled=$('#crew').value!==(r.crew||'')
  }
  $('#crew').onchange=sync;sync()
 }
}
async function transfers(id,version){
 const r=state.requests.find(x=>x.id===id)
 modal('Change shelter','Checking alternatives with Cedar.')
 const current=modalRun,rows=await api('transfer?id='+id)
 if(current!==modalRun||!dialog.open)return
 modal(reqId(r)+' / Change shelter',`<div class="notice">Beds at ${byId(r.shelter).name} remain held until another shelter accepts the whole group. Distances are from the original pickup.</div>
 ${rows.filter(x=>x.allowed).map(x=>`<div class="match"><b>${x.name}</b><div class="subtle">${x.free} free beds &middot; ${reportTools.distance(x)}</div>
 ${staffCheck()}<button class="primary" data-do="reroute" data-id="${id}" data-ver="${version}" data-site="${x.id}" data-rev="${x.revision}">Transfer ${person(r.people)}</button></div>`).join('')||'<p>No suitable alternative. Check shelter availability.</p>'}
 <button data-do="case" data-id="${id}">Back to reservation</button>`)
}
function exportLog(){
 const rows=state.events.map(e=>[new Date(e.at).toISOString(),e.message])
 const csv=[['Time (UTC)','Event'],...rows].map(row=>row.map(x=>'"'+x.replaceAll('"','""')+'"').join(',')).join('\r\n')
 const a=document.createElement('a')
 a.download='FrostLink-activity.csv'
 a.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}))
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
async function clipToPCM(file){
 if(!file||file.size>2000000)throw Error('Choose a short audio file under 2 MB.')
 const ctx=new OfflineAudioContext(1,16000,16000)
 const clip=await ctx.decodeAudioData(await file.arrayBuffer())
 if(clip.duration>8||clip.duration<0.5)throw Error('Choose 0.5 to 8 seconds of fictional speech.')
 const mono=new OfflineAudioContext(1,Math.round(clip.duration*16000),16000)
 const source=mono.createBufferSource()
 source.buffer=clip;source.connect(mono.destination);source.start(0)
 const samples=(await mono.startRendering()).getChannelData(0)
 const bytes=new Uint8Array(samples.length*2),view=new DataView(bytes.buffer)
 for(let i=0;i<samples.length;i++)view.setInt16(i*2,Math.round(32767*Math.max(-1,Math.min(1,samples[i]))),true)
 let binary=''
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(binary)
}
function intake(){
 modal('New request',`<div class="notice">${state.field?'Record anonymous group needs only. This desk cannot send a reservation to a shelter.':'Training only. Use fictional requests without any names or personal details.'}</div>
 <form id="newCase">
 <details open><summary>Fill from a phrase or voice</summary>
 <label>${state.field?'Request phrase':'Sample phrase'}<textarea rows="2" maxlength="400" placeholder="Two people near Red Fort, step-free entry"></textarea></label>
 <div class="row spread"><select id="lang" aria-label="Speech language"><option value="en-IN">English</option><option value="hi-IN">हिन्दी</option><option value="ta-IN">தமிழ்</option></select><button type="button" id="listen">${icon('mic')}Speak</button><button type="button" id="parse">Fill fields</button></div>
 ${state.cloud?.ai?'<p>Optional · Send only a fictional example to Amazon Bedrock for extraction. Check the result.</p><button type="button" id="nova">Suggest with Amazon Nova</button>':''}
 ${state.cloud?.speech?'<label>Fictional audio only, 0.5 to 8 seconds<input type="file" accept="audio/*" id="clip"></label><p>Choose the spoken language above. This sends the clip to Amazon Transcribe.</p><button type="button" id="transcribe">Send sample to AWS</button>':''}
 <button type="button" id="compareModels" class="link">Compare landmark models</button>
 <div id="comparison" hidden aria-live="polite"></div>
 <div id="prediction" class="notice" role="status" hidden></div><small id="voiceInfo">Speech may use your browser’s online recognition service. Phrases stay on this device in local mode. Review the fields before saving.</small>
 </details>
 <label>Pickup landmark<select name="place" required><option value="">Choose a Delhi landmark</option>${state.places.map((p,i)=>`<option value="${i}">${p.name}</option>`).join('')}</select></label>
 <label>People needing beds<input name="people" type="number" value="1" min="1" max="12" required></label>
 <label>Priority<select name="urgency"><option>Standard</option><option>Urgent</option></select></label>
 <label><input type="checkbox" name="family"> Family space required</label>
 <label><input type="checkbox" name="accessible"> Step-free entry required</label>
 <button class="primary">Save &amp; find shelter ${icon('arrow')}</button></form>`)
 const f=$('#newCase'),fields=f.elements
 function fill(suggestion){
  const info=$('#prediction')
  info.hidden=false
  info.textContent=suggestion.place===''?'No clear landmark. Choose a pickup point manually.':state.places[suggestion.place].name+' / '+(suggestion.method==='model'?'Local ML match, similarity '+suggestion.ml.score:suggestion.method==='dictionary'?'Recognized landmark':'Nova suggestion')
  fields.place.value=suggestion.place
  fields.people.value=suggestion.people
  fields.family.checked=suggestion.family
  fields.accessible.checked=suggestion.accessible
  if(suggestion.urgent)fields.urgency.value='Urgent'
  $('#voiceInfo').textContent=suggestion.review?'Ambiguous wording. Check all fields manually.':'Suggestions only. Verify all fields before saving.'
 }
 const sample=f.querySelector('textarea')
 sample.oninput=()=>{$('#comparison').hidden=true;$('#prediction').hidden=true}
 $('#compareModels').onclick=async e=>{
  const phrase=sample.value.trim(),current=modalRun,button=e.currentTarget
  if(!phrase)return fail(Error('Enter a fictional phrase before comparing.'))
  button.disabled=true;$('#error').textContent=''
  try{
   const result=await api('compare',{phrase})
   if(current!==modalRun||phrase!==sample.value.trim())return
   const pick=x=>x.place<0?'Manual review':state.places[x.place].name
   const box=$('#comparison')
   box.hidden=false
   box.innerHTML=`<div class="line row spread"><span>Nearest alias</span><b>${pick(result.primary)}</b></div>
    <div class="line row spread"><span>GPU-trained softmax</span><b>${pick(result.candidate)}</b></div>
    <small>${result.agree?'Same decision.':'Models differ. Verify the landmark.'} This comparison never changes the form.</small>`
  }catch(err){if(current===modalRun)fail(err)}finally{button.disabled=false}
 }
 $('#parse').onclick=async()=>{
  const current=modalRun,button=$('#parse'),phrase=$('textarea').value.trim()
  if(!phrase)return fail(Error('Enter a sample phrase first.'))
  button.disabled=true;$('#error').textContent=''
  try{
   const result=await api('interpret',{phrase})
   if(current===modalRun&&$('textarea').value.trim()===phrase)fill(result)
  }catch(err){if(current===modalRun)fail(err)}finally{button.disabled=false}
 }
 if($('#nova'))$('#nova').onclick=async e=>{
   const button=e.currentTarget;button.disabled=true
   const current=modalRun
   try{
    const suggestion=await api('extract',{phrase:$('textarea').value})
    if(current===modalRun)fill(suggestion)
   }catch(err){if(current===modalRun)fail(err)}finally{button.disabled=false}
 }
 if($('#transcribe'))$('#transcribe').onclick=async e=>{
   const current=modalRun,button=e.currentTarget
   button.disabled=true
   try{
    const language=$('#lang').value,audio=await clipToPCM($('#clip').files[0])
    if(current!==modalRun)return
    $('#voiceInfo').textContent='Transcribing sample...'
    const {text}=await api('transcribe',{audio,language})
    if(current===modalRun){$('#comparison').hidden=true;$('textarea').value=text;fill(parseIntake(text));$('#error').textContent=''}
   }catch(err){
    if(current===modalRun){$('#voiceInfo').textContent='Enter the sample manually or try again.';fail(err)}
   }finally{button.disabled=false}
 }
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Speech){$('#listen').hidden=true;$('#voiceInfo').textContent='Browser speech is unavailable. Enter a phrase and review the suggested fields.'}
 $('#listen').onclick=()=>{
   const info=$('#voiceInfo')
   const currentSpeech=modalRun
   recognition=new Speech();recognition.lang=$('#lang').value
   recognition.onresult=e=>{if(currentSpeech!==modalRun)return;$('#comparison').hidden=true;f.querySelector('textarea').value=e.results[0][0].transcript;f.querySelector('#parse').click()}
   recognition.onerror=()=>info.textContent='Could not transcribe. Type a phrase or use the form.'
   recognition.onend=()=>f.querySelector('#listen').disabled=false
   recognition.start();$('#listen').disabled=true;info.textContent='Listening…'
 }
 f.onsubmit=async e=>{
  e.preventDefault()
  const save=f.querySelector('.primary');save.disabled=true
  try{
   const {id}=await api('request',{place:Number(fields.place.value),people:Number(fields.people.value),family:fields.family.checked,accessible:fields.accessible.checked,urgency:fields.urgency.value})
   tab='pending';location.hash='dispatch';await refresh();await matches(id)
  }catch(err){fail(err)}finally{save.disabled=false}
 }
}
function about(){
 modal('Shift settings',`
 ${state.privateAWS?'<div class="notice">Private AWS review. Lambda processes structured records and DynamoDB stores the shared shift. Text inference stays on this desktop. Use only anonymous test data.</div>':''}
 ${!aws?`<div class="notice">${state.field?'Field desk uses official historical counts and your own confirmations. Local holds must be coordinated directly with site staff.':'This is a simulation.'}</div><button data-do="field">Open Delhi field desk</button>`:''}
 ${!aws?`<div class="notice">Current shift &middot; ${room}<br>Start a separate exercise. Existing records are preserved.</div><div class="row shifttools"><button data-do="fresh">Fresh demo shift</button><button data-do="blank">Empty shift</button>${state.secure?'<button data-do="lock">Lock</button>':''}</div>`:''}<h3>Winter shelter dispatch · Codezilla</h3><p>${state.field?'FrostLink is a local coordination tool.':'FrostLink is a training prototype.'} No request leaves this local dispatch service for an actual shelter.</p>
 <h3>Where the data comes from</h3>${state.field?'<p>Delhi Urban Shelter Improvement Board, 12 to 18 December 2026. Only sites with operator-confirmed counts are eligible. The DUSIB map provides reference locations for 164 sites. Confirm a pin before scoring proximity. Coordinates are optional. A missing pin earns no proximity points. The map is schematic.</p>':'<p>Names, capacity and historical counts are a sample from the <a href="https://www.delhishelterboard.in/occupancy-report/" target="_blank" rel="noopener">Delhi shelter board report</a> for 17 December 2026. The offline map is schematic. Pins and roads are approximate, and cannot be used for navigation. Facilities, current availability and requests are simulated. Distances are straight lines.</p>'}
 <h3>Landmark recognition</h3><p>The offline classifier compares short character sequences with 100 examples in English, Hindi and Tamil. It suggests a landmark only when the similarity and lead over the next match pass validation thresholds. The dispatcher must verify each suggestion. Try “two near laal quila”.</p>
 <h3>How matching works</h3><p>${state.engine} evaluates the open request, bed count, facilities and report age on the server. Missing reports and reports 30 minutes old or older require a new confirmation under Shelters.</p>
 <p>Eligible matches earn up to 30 points for capacity, 25 for freshness, 25 for proximity and 20 for meeting requirements. These are demo weights.</p>
 <p>${state.cloud?'DynamoDB':'SQLite'} checks the current inventory and commits each reservation with a conditional write. The conflict test runs in isolated temporary storage.</p>
 <button class="primary" data-do="test">Try the conflict test</button>${aws?'<br><button data-do="connect" class="link">Switch shift or lock this session</button>':''}`)
}
function trial(){
 modal('One bed, two volunteers',`<p>Both volunteers see the last bed at Yamuna Bazar. Send their requests together to test whether the same bed can be assigned twice.</p>
 <div class="notice">Isolated test · No changes to dispatch records</div><div id="results"></div>
 <button class="primary" data-do="race">${icon('play')}Run simultaneous requests</button>`)
}
async function race(btn){
 const panel=$('#results')
 const trial=await api('trial',{})
 const results=await Promise.allSettled([1,2].map(id=>api('attempt',{id,trial:trial.id})))
 const winner=results.filter(r=>r.status==='fulfilled'), loser=results.find(r=>r.reason?.status===409)
 const ok=winner.length===1&&winner[0].value.remaining===0&&loser?.reason.detail.remaining===0&&loser.reason.detail.alternative
 panel.innerHTML=results.map((r,i)=>`<div class="match"><div class="row spread"><b>Volunteer ${i?'B':'A'}</b><span class="badge ${r.value?'green':''}">${r.value?'200 · Reserved':r.reason.status===409?'409 · Blocked':'Error'}</span></div><div class="subtle">${r.value?'Last bed assigned · '+r.value.engine+' allowed':r.reason.detail?.alternative?'No bed left · Try '+r.reason.detail.alternative:'Unable to complete test'}</div></div>`).join('')+`<b>${ok?'Passed · 1 bed assigned, 0 double bookings':'Test incomplete'}</b>`
 btn.textContent='Run again'
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('button[data-do]')
 if(!b||b.disabled)return
 if(aws&&!sessionKey&&b.dataset.do!=='close')return connect()
 const {do:action,id,ver,rev}=b.dataset
 if((!state||$('main').classList.contains('locked'))&&action!=='refresh'&&action!=='close'&&action!=='connect')return toast('Open the desk first.')
 b.disabled=true
 try{
  switch(action){
   case 'field':location.assign(location.href.split('?')[0].split('#')[0]+'?shift=field-delhi#reports');break
   case 'locate':{
    const target=reportTools.pins().find(s=>s.id===id)
    if(!target)break
    dialog.close();location.hash='dispatch'
    $('#filter').value=''
    layout();render();map.invalidateSize()
    map.setView(target.pin,15,{animate:false})
    L.popup({offset:[0,-6]}).setLatLng(target.pin).setContent('NS '+target.id+' / '+target.name+'<br>Map reference only').openOn(map)
    break
   }
   case 'browse':dialog.close();location.hash='reports';break
   case 'import':reportTools.importCounts();break
   case 'stress':await stress();break
   case 'fresh':newShift(false);break
   case 'blank':newShift(true);break
   case 'lock':await api('lock',{});location.reload();break
   case 'plan':await showPlan(false);break
   case 'example':await showPlan(true);break
   case 'planned':await matches(+id,'',b.dataset.site);break
   case 'about':about();break
   case 'connect':connect();break
   case 'fit':fit();break
   case 'tab':tab=id;queue();$('#requests').scrollTop=0;break
   case 'refresh':await refresh();toast('Dispatch data refreshed');break
   case 'close':dialog.close();break
   case 'shelter':shelter(id);break
   case 'case':manage(+id);break
   case 'matches':await matches(+id);break
   case 'test':trial();break
   case 'race':await race(b);break
   case 'new':intake();break
   case 'reserve':{
    const request=Number(b.dataset.case)
    try{await api('reserve',{accepted:accepted(b),id:request,shelter:id,version:+ver,revision:+rev})}
    catch(err){
     if(err.status!==409)throw err
     await refresh()
     if(state.requests.find(x=>x.id===request)?.state==='pending')await matches(request,'Inventory changed. Please review the new options.')
     else{dialog.close();toast('Already assigned by another dispatcher.')}
     break
    }
    dialog.close();tab='reserved';await refresh();toast((state.field?'Local hold recorded at ':'Demo beds reserved at ')+byId(id).name);break
   }
   case 'export':exportLog();break
   case 'transfer':await transfers(+id,+ver);break
   case 'release':case 'arrive':case 'assign':case 'pickup':case 'depart':case 'cancel':case 'reroute':{
    const payload={id:+id,version:+ver,action}
    if(action==='assign')payload.crew=$('#crew').value||null
    if(action==='reroute')Object.assign(payload,{accepted:accepted(b),shelter:b.dataset.site,revision:+rev})
    const result=await api('case',payload)
    dialog.close()
    tab=['completed','cancelled'].includes(result.state)?'pending':result.state
    await refresh()
    toast({release:state.field?'Request reopened. Recheck free places.':'Beds released and request reopened',arrive:'Arrival recorded',depart:state.field?'Checked out. Recheck free places.':'Checked out and beds returned',assign:'Crew updated',pickup:'Pickup confirmed',cancel:'Request cancelled',reroute:'Transfer confirmed'}[action]);break
   }
  }
 }catch(err){
  if(err.status===409&&dialog.open&&action!=='reserve'){
   dialog.close();await refresh();toast(err.message+' Review the latest shift.')
  }else fail(err)
 }finally{b.disabled=false}
})
$('#quickFind').onclick=()=>reportTools.find()
$('#guide').onclick=()=>reportTools.tour()
const advanced=createAdvanced({$,icon,modal,dialog,api,toast,refresh,details:reportTools.details,confirm:reportTools.confirm,importCounts:reportTools.importCounts})
const studio=createStudio({$,icon,toast,modal,dialog,regions:delhiPolygons,find:reportTools.find,details:reportTools.details,show:reportTools.show,confirm:reportTools.confirm})
const scene=startNightScene($,icon,()=>reportTools.tour())
document.addEventListener('keydown',event=>{
 if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'&&!dialog.open){
  event.preventDefault()
  reportTools.find()
 }
})
queueMicrotask(()=>{layout();if(aws)connect();else refresh().catch(fail)})
setInterval(()=>{if(!disconnected&&!document.hidden&&!dialog.open&&(!aws||sessionKey)&&(!state?.privateAWS||state.privateAWS.remaining>10))refresh().catch(fail)},15000)
document.addEventListener('visibilitychange',()=>{if(!disconnected&&!document.hidden&&!dialog.open&&(!aws||sessionKey))refresh().catch(fail)})

async function showPlan(isExample){
 modal(isExample?'Why plan together?':'Queue planner','Checking all groups with Cedar…')
 const current=modalRun
 const pending=state.requests.filter(x=>x.state==='pending').sort((a,b)=>(b.urgency==='Urgent')-(a.urgency==='Urgent')||a.created-b.created)
 const inputs=isExample?await api('example'):await Promise.all(pending.slice(0,6).map(async request=>({request,matches:await api('matches?id='+request.id)})))
 if(!dialog.open||current!==modalRun)return
 const {best,baseline,limited}=planQueue(inputs)
 const total=inputs.reduce((n,x)=>n+x.request.people,0)
 const tile=(name,solution)=>`<section>${name}<strong>${solution.people} / ${total}</strong><div class="scale"><b style="width:${100*solution.people/Math.max(total,1)}%"></b></div></section>`
 const explanation=isExample?'Four beds remain. A single traveller arrives first. A family of three needs the only family room. Both requests have standard priority.':'Up to six pending groups, urgent first and then oldest first. Each group stays together.'
 modal(isExample?'Keep a family together':'Queue planner',`
 <p>${explanation}</p>
 ${inputs.length?`<h3>People with a suitable place</h3>
 <div class="compare">${tile('Nearest first',baseline)}${tile('Queue plan',best)}</div>
 ${inputs.map(({request:r},i)=>{
 const pick=best.picks[i],before=baseline.picks[i]
 return `<div class="planrow"><div class="row spread"><b>${isExample?(i?'Family of three':'Single traveller'):reqId(r)+' · '+state.places[r.place].name}</b><small>${needs(r)}</small></div>
 <div class="row spread"><span>${pick?.name||'No place available'}</span>${pick&&!isExample?`<button class="link" data-do="planned" data-id="${r.id}" data-site="${pick.id}">Review ${icon('arrow')}</button>`:''}</div>
 ${before?.id!==pick?.id?`<small>Nearest first · ${before?.name||'Unassigned'}</small>`:''}</div>`
 }).join('')}
 <div class="notice review">${isExample?'Moving one person to Kashmere Gate frees all three family beds at Dangal Maidan. This isolated example uses the actual Cedar rules and simulated stock.':'Review the plan before reserving. If any allocation fails, the whole plan stays unbooked.'} ${limited?'Search limit reached. Showing the best plan found so far.':''}</div>`:'<p>There are no pending groups.</p>'}
 <details><summary>How the planner works</summary><p>Cedar filters unsuitable options. The planner compares feasible combinations, prioritizing urgent people, total people, groups and then match scores. It checks up to 50,000 search nodes.</p></details>
  ${!isExample&&best.people?`${staffCheck(true)}<button class="primary" id="reservePlan">${state.field?"Hold locally":"Reserve"} for ${person(best.people)}</button>`:''}
 <button class="secondary" data-do="${isExample?'plan':'example'}">${isExample?'Back to current queue':'Try the four-bed example'}</button>`)

 if($('#reservePlan'))$('#reservePlan').onclick=async e=>{
  const btn=e.currentTarget
  btn.disabled=true
  const assignments=best.picks.flatMap((s,i)=>s?[{id:inputs[i].request.id,version:inputs[i].request.version,shelter:s.id,revision:s.revision}]:[])
  try{
   const booked=await api('batch',{assignments,accepted:accepted(btn)})
   dialog.close();tab='reserved';await refresh()
   toast((state.field?'Local holds for ':'Reserved beds for ')+person(booked.people))
  }catch(err){
   if(err.status===409){await refresh();await showPlan(false);$('#error').textContent='Plan changed. Review the refreshed plan.'}
   else fail(err)
  }finally{btn.disabled=false}
 }
}
function analytics(){
 const {requests,shelters}=state
 const people=rows=>rows.reduce((a,r)=>a+r.people,0)
 const statuses=[['pending','Waiting'],['reserved','In transit or reserved'],['arrived','Checked in'],['completed','Checked out'],['cancelled','Cancelled']]
 const totals=statuses.map(([k,label])=>[label,people(requests.filter(x=>x.state===k))])
 const count=people(requests)
 const ready=shelters.filter(x=>x.status==='Available'||x.status==='Limited')
 const cap=ready.reduce((a,x)=>a+x.free,0)
 const timeline=Array.from({length:6},(_,i)=>people(requests.filter(x=>{const n=Math.floor((state.now-x.created)/600000);return n===5-i})))
 const plot=(rows,max)=>rows.map(([label,value])=>`<div class="barline"><span>${label}</span><div><i style="width:${100*value/Math.max(max,1)}%"></i></div><b>${value}</b></div>`).join('')
 if(state.field)reportTools.insights()
 $('#shiftStats').innerHTML=`<div class="analysis-grid">
 <article class="panel"><h2>Requests over time</h2><p>People added in the past hour, in 10-minute intervals</p>
 <div class="histogram">${timeline.map((n,i)=>`<div><b>${n}</b><i style="height:${Math.max(2,96*n/Math.max(...timeline,1))}px"></i><small>${(6-i)*10} min</small></div>`).join('')}</div><div class="row spread subtle"><span>Earlier</span><span>Now</span></div></article>
 <article class="panel"><h2>Dispatch outcomes</h2><p>${person(count)} across ${requests.length} requests in this shift</p>${plot(totals,count)}</article>
 <article class="panel"><h2>Suitable spaces</h2><p>Confirmed beds by facility. Categories overlap.</p>${plot([['All beds',cap],['Family',ready.filter(s=>s.familySpace).reduce((n,s)=>n+s.free,0)],['Step-free',ready.filter(s=>s.stepFree).reduce((n,s)=>n+s.free,0)],['Both features',ready.filter(s=>s.familySpace&&s.stepFree).reduce((n,s)=>n+s.free,0)]],cap)}</article>
 <article class="panel"><h2>Closure impact</h2><p>Find the destinations that would leave the most people without a place if they stopped intake. This test uses the next six waiting groups.</p>
 <button class="primary" data-do="stress" ${requests.some(x=>x.state==='pending')?'':'disabled'}>Test a closure ${icon('arrow')}</button>
 <p>${requests.some(x=>x.state==='pending')?'No bookings change during this test.':'No waiting groups to test.'}</p></article></div>`
}
async function stress(){
 modal('Closure impact','Comparing available destinations...')
 const seq=modalRun
 const pending=state.requests.filter(x=>x.state==='pending').sort((a,b)=>(b.urgency==='Urgent')-(a.urgency==='Urgent')||a.created-b.created).slice(0,6)
 const inputs=await Promise.all(pending.map(async request=>({request,matches:await api('matches?id='+request.id)})))
 if(seq!==modalRun)return
 const base=planQueue(inputs)
 const results=state.shelters.filter(s=>inputs.some(i=>i.matches.some(m=>m.id===s.id&&m.allowed))).map(s=>{
  const plan=planQueue(inputs.map(i=>({...i,matches:i.matches.filter(m=>m.id!==s.id)})))
  const moves=plan.best.picks.filter((p,i)=>p&&base.best.picks[i]&&p.id!==base.best.picks[i].id).length
  return {s,places:plan.best.people,loss:base.best.people-plan.best.people,urgent:base.best.urgent-plan.best.urgent,limited:plan.limited,moves}
 }).sort((a,b)=>b.urgent-a.urgent||b.loss-a.loss||b.moves-a.moves)
 modal('Closure impact',`<p>The current plan places ${person(base.best.people)}. Each row excludes one shelter and reruns the planner.</p>
 ${results.map(({s,places,loss,urgent,moves})=>`<div class="line row spread"><div><strong>${s.name}</strong><div class="subtle">${places} placed &middot; ${moves} group${moves===1?'':'s'} redirected${urgent>0?' &middot; '+urgent+' fewer urgent places':''}</div></div><b class="${loss?'danger':''}">${loss>0?loss+' fewer':loss<0?-loss+' more':'All places kept'}</b></div>`).join('')||'<p>No eligible destinations.</p>'}
 <div class="notice">${base.limited||results.some(r=>r.limited)?'Search limit reached. Results are approximate. ':''}Hypothetical closures only. Existing reservations are unchanged.</div>
 <button class="primary" data-do="plan">Review queue plan</button>`)
}
let stream,disconnected=false,needsSync=false
function liveSync(){
 if(stream||!state.local||!window.EventSource)return
 stream=new EventSource('/api/events?room='+room)
 stream.onmessage=()=>{
  if(dialog.open){needsSync=true;return}
  if(!document.hidden)refresh().catch(fail)
 }
 stream.onerror=()=>{if(!document.hidden)$('#sync').textContent='Reconnecting'}
 stream.onopen=()=>{$('#sync').textContent='Live desk'}
}
function networkIssue(message){
 if(document.body.classList.contains('deep'))advanced.route(false)
 if(!state)scene.page(false,'dispatch')
 disconnected=true
 $('#sync').textContent='Offline'
 $('#offline').hidden=false
 $('#offlineText').textContent=message
}
function newShift(blank){
 if(aws)return connect()
 const next=(blank?'blank-':'shift-')+Date.now()
 location.assign(location.href.split('?')[0].split('#')[0]+'?shift='+next)
}

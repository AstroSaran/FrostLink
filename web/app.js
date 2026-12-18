const $=s=>document.querySelector(s)
const paths={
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
const page=()=>['shelters','activity'].includes(location.hash.slice(1))?location.hash.slice(1):'dispatch'
const byId=id=>state.shelters.find(x=>x.id===id)
const person=n=>n+(n===1?' person':' people')
const ago=n=>n===null?'No report':n===0?'Just now':n<60?n+' min ago':n<1440?Math.floor(n/60)+' hr ago':Math.floor(n/1440)+' d ago'
const age=t=>ago(Math.max(0,Math.floor((state.now-t)/60000)))
const reqId=r=>'FL-'+String(r.id).padStart(3,'0')
const needs=r=>[person(r.people),r.family?'Family':'',r.accessible?'Step-free':''].filter(Boolean).join(' · ')
const tag=s=>`<span class="badge tag ${s.status}">${s.status}</span>`
const aws=document.documentElement.dataset.host==='aws'
let sessionKey='',room='desk'
function connect(){
 sessionKey=''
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
 const headers=aws?{'x-demo-key':sessionKey,'x-demo-room':room}:{}
 if(data)headers['Content-Type']='application/json'
 const res=await fetch('/api/'+path,{headers,...(data?{method:'POST',body:JSON.stringify(data)}:{})})
 const json=await res.json()
 if(!res.ok) throw Object.assign(Error(json.error),{status:res.status,detail:json})
 return json
}
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,4000)}
function modal(title,body){
 modalRun++
 if(recognition)recognition.abort()
 dialog.innerHTML=`<div class="modal-head row spread"><h2 id="modalTitle">${title}</h2><button data-do="close" class="square" aria-label="Close dialog">${icon('close')}</button></div><div class="modal-body">${body}<div class="error" id="error" role="alert"></div></div>`
 if(!dialog.open) dialog.showModal()
 dialog.scrollTop=0
}
dialog.onclose=()=>{modalRun++;if(recognition)recognition.abort()}
function fail(e){if(e.status===401&&!dialog.open&&aws){connect();return}if(dialog.open)$('#error').textContent=e.message;else toast(e.message)}
function layout(){
 const current=page()
 for(const k of ['dispatch','shelters','activity']){
  $('#'+k).hidden=k!==current
  $('nav a[href="#'+k+'"]').classList.toggle('active',k===current)
 }
 $('#title').textContent={dispatch:'Dispatch overview',shelters:'Shelter directory',activity:'Activity log'}[current]
 if(map&&current==='dispatch')map.invalidateSize()
}
window.addEventListener('hashchange',()=>{layout();if(state)render()})
function initMap(){
 map=L.map('map',{zoomControl:false,zoomSnap:0.25,minZoom:11,maxZoom:17,scrollWheelZoom:false}).setView([28.655,77.231],14)
 L.control.zoom({position:'bottomright'}).addTo(map)
 map.attributionControl.setPrefix('')
 drawDelhi(map)
 markers=L.layerGroup().addTo(map)
}
function drawMap(){
 if(page()!=='dispatch')return
 if(!map)initMap()
 markers.clearLayers()
 for(const s of state.shelters){
  if($('#filter').value&&$('#filter').value!==s.status)continue
  const count=s.status==='Unverified'?'?':s.free
  const inner=`<div class="marker ${s.status}">${icon('bed')}${count}</div>`
  L.marker([s.lat,s.lng],{title:s.name,icon:L.divIcon({className:'',html:inner,iconSize:[54,32],iconAnchor:[27,37]})})
    .bindTooltip(s.name+' · '+s.status,{offset:[0,-31],direction:'top'}).on('click',()=>shelter(s.id)).addTo(markers)
 }
 for(const r of state.requests.filter(r=>r.state==='pending')){
  const p=state.places[r.place]
  L.marker([p.lat,p.lng],{title:p.name,zIndexOffset:200,icon:L.divIcon({className:'',html:'<span class="beacon"></span>',iconSize:[17,17]})}).bindTooltip(p.name+' · '+needs(r)).on('click',()=>matches(r.id).catch(fail)).addTo(markers)
 }
}
function fit(){
 const points=state.shelters.filter(s=>!$('#filter').value||s.status===$('#filter').value)
 if(points.length)map.fitBounds(points.map(s=>[s.lat,s.lng]),{padding:[42,48],maxZoom:15})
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
 ${r.shelter?'<div class="text">'+(tab==='arrived'?'Checked in at ':'Reserved at ')+byId(r.shelter).name+'</div>':''}
 <div class="row spread"><span class="row subtle">${icon('people')}${needs(r)}</span><button class="link" data-do="${tab==='pending'?'matches':'case'}" data-id="${r.id}">${tab==='pending'?'Find shelter':tab==='reserved'?'Manage':'Details'} ${icon('arrow')}</button></div>
 </article>`).join('')||`<div class="empty">No ${tabs[tab].toLowerCase()} requests</div>`
}
function render(){
 const {shelters,requests,events,engine}=state
 if(state.cloud)$('.demo').textContent='AWS demo · '+state.cloud.room
 const pending=requests.filter(r=>r.state==='pending')
 const count=rows=>rows.reduce((n,r)=>n+r.people,0)
 const confirmed=shelters.filter(s=>s.status!=='Unverified').reduce((n,s)=>n+s.free,0)
 const metrics=[['bed','Confirmed free beds',confirmed],['house','Shelters',shelters.length],['clock','Pending requests',pending.length],['people','People waiting',count(pending)]]
 $('#stats').innerHTML=metrics.map(([i,title,n])=>`<div class="stat"><div class="symbol">${icon(i)}</div><div><small>${title}</small><strong>${n}</strong></div></div>`).join('')
 $('#clock').textContent=new Date(state.now).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Kolkata'})+' IST'
 $('#engine').innerHTML=icon('shield')+'AWS open source · '+engine
 if(page()==='dispatch'){queue();drawMap()}
 if(page()==='shelters')$('#shelters').innerHTML=`<div class="row section-title spread"><h2>Delhi shelters</h2><button data-do="about" class="link">About this data</button></div><div class="list"><table><thead><tr><th>Shelter</th><th>Status</th><th>Free / capacity</th><th>Report age</th><th>Facilities</th><th></th></tr></thead><tbody>${shelters.map(s=>`<tr><td><b>${s.name}</b> <small>· ${s.id}</small></td><td>${tag(s)}</td><td>${s.status==='Unverified'?'—':s.free} / ${s.capacity}</td><td>${ago(s.age)}</td><td>${[s.familySpace?'Family':'',s.stepFree?'Step-free':''].filter(Boolean).join(' · ')||'General'}</td><td><button data-do="shelter" class="link" data-id="${s.id}">Details ${icon('arrow')}</button></td></tr>`).join('')}</tbody></table></div>`
 if(page()==='activity')$('#activity').innerHTML=`<div class="row section-title spread"><h2>Recent activity</h2><span class="subtle">Last 100 events</span></div><div class="list">${events.map(e=>`<div class="row spread line"><span>${e.message}</span><small>${age(e.at)}</small></div>`).join('')}</div>`
}
async function refresh(){
 const seq=++latest
 const next=await api('state')
 if(seq!==latest)return
 state=next;render()
}
function shelter(id){
 const s=byId(id)
 const held=state.requests.filter(r=>r.shelter===id).reduce((n,r)=>n+r.people,0)
 modal(s.name,`<div class="row spread">${tag(s)} <small>NS ${s.id} · ${ago(s.age)}</small></div>
 <div class="line row spread"><span>Published capacity</span><b>${s.capacity}</b></div>
 <div class="line row spread"><span>Occupancy on 17 Dec 2026 at night</span><b>${s.history}</b></div>
 <div class="line row spread"><span>Demo facilities</span><b>${s.familySpace?'Family · ':''}${s.stepFree?'Step-free':'General'}</b></div>
 <div class="line row spread"><span>Assigned in demo</span><b>${held}</b></div>
 <form id="update"><label>Free beds after assignments<input name="free" type="number" min="0" max="${s.capacity-held}" required value="${s.age===null?'':s.free}"></label><div class="notice">Simulate a report from shelter staff. A confirmation is valid for 30 minutes. This does not update government records.</div><button class="primary">Confirm availability</button></form>`)
 $('#update').onsubmit=async e=>{e.preventDefault();try{await api('update',{shelter:id,revision:s.revision,free:Number(e.target.elements.free.value)});dialog.close();await refresh();toast('Demo availability confirmed')}catch(err){fail(err)}}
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
 const nearest=[...rows].sort((a,b)=>a.distance-b.distance)[0]
 const note=nearest.allowed?'':`<div class="notice">Closest shelter skipped · ${nearest.name} (${nearest.distance} km)<br>${nearest.reasons.join(' · ')} · ${ago(nearest.age)}</div>`
 modal('Shelter matches',`<h3>${state.places[r.place].name}</h3><p>${reqId(r)} · ${needs(r)} · Straight-line distances</p>
 ${warning?'<p class="error">'+warning+'</p>':''}${note}
 ${allowed.map((s,i)=>`<div class="match ${i===0?'best':''}">
 <div class="row spread"><b>${s.name}</b><span class="score">${s.score}<small> / 100</small></span></div>
 <div class="subtle">${s.distance} km · ${s.free} free beds · ${ago(s.age)}</div>
 <details><summary>Why this match?</summary><div class="subtle">${state.engine} allowed this request. ${Object.entries(s.points).map(([k,v])=>k+' +'+v).join(' · ')}. Rounded total.</div></details>
 <button class="${i===0?'primary':''}" data-do="reserve" data-id="${s.id}" data-case="${r.id}" data-ver="${r.version}" data-rev="${s.revision}">Reserve ${r.people} bed${r.people===1?'':'s'}${i===0?(s.id===preferred?' · Queue plan':' · Best match'):''}</button></div>`).join('')||'<p>No confirmed matches. Check the shelter directory for reports needing confirmation.</p>'}
 <details ${allowed.length?'':'open'}><summary>${blocked.length} excluded by Cedar</summary>${blocked.map(s=>`<div class="line"><b>${s.name}</b><div class="subtle">${s.reasons.join(' · ')}</div></div>`).join('')}</details>`)
}
function manage(id){
 const r=state.requests.find(x=>x.id===id)
 modal(reqId(r),`<h3>${state.places[r.place].name}</h3><p>${needs(r)}</p><div class="notice">${r.state==='reserved'?'Reserved at':'Arrived at'} ${byId(r.shelter).name}</div>${r.state==='reserved'?`<button class="link" data-do="release" data-id="${id}" data-ver="${r.version}">Release beds and reopen request</button><button class="primary" data-do="arrive" data-id="${id}" data-ver="${r.version}">Confirm demo arrival</button>`:''}`)
}
function intake(){
 modal('New request',`<div class="notice">Training only. Use fictional requests without any names or personal details.</div>
 <form id="newCase">
 <details><summary>Fill from a phrase or voice</summary>
 <label>Sample phrase<textarea rows="2" placeholder="Two people near Red Fort, step-free entry"></textarea></label>
 <div class="row spread"><select id="lang" aria-label="Speech language"><option value="en-IN">English</option><option value="hi-IN">हिन्दी</option><option value="ta-IN">தமிழ்</option></select><button type="button" id="listen">${icon('mic')}Speak</button><button type="button" id="parse">Fill fields</button></div>
 ${state.cloud?.ai?'<p>Optional · Send only a fictional example to Amazon Bedrock for extraction. Check the result.</p><button type="button" id="nova">Suggest with Amazon Nova</button>':''}
 <small id="voiceInfo">Speech may use your browser’s online recognition service. By default, phrases are processed locally. Review the fields before saving.</small>
 </details>
 <label>Pickup landmark<select name="place" required><option value="">Choose a Delhi landmark</option>${state.places.map((p,i)=>`<option value="${i}">${p.name}</option>`).join('')}</select></label>
 <label>People needing beds<input name="people" type="number" value="1" min="1" max="12" required></label>
 <label>Priority<select name="urgency"><option>Standard</option><option>Urgent</option></select></label>
 <label><input type="checkbox" name="family"> Family space required</label>
 <label><input type="checkbox" name="accessible"> Step-free entry required</label>
 <button class="primary">Save &amp; find shelter ${icon('arrow')}</button></form>`)
 const f=$('#newCase'),fields=f.elements
 function fill(suggestion){
  fields.place.value=suggestion.place
  fields.people.value=suggestion.people
  fields.family.checked=suggestion.family
  fields.accessible.checked=suggestion.accessible
  fields.urgency.value=suggestion.urgent?'Urgent':'Standard'
  $('#voiceInfo').textContent=suggestion.review?'Ambiguous wording. Check all fields manually.':'Suggestions only. Verify all fields before saving.'
 }
 $('#parse').onclick=()=>fill(parseIntake($('textarea').value))
 if($('#nova'))$('#nova').onclick=async e=>{
   const button=e.currentTarget;button.disabled=true
   const current=modalRun
   try{
    const suggestion=await api('extract',{phrase:$('textarea').value})
    if(current===modalRun)fill(suggestion)
   }catch(err){if(current===modalRun)fail(err)}finally{button.disabled=false}
 }
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition
 if(!Speech){$('#listen').hidden=true;$('#voiceInfo').textContent='Speech unavailable here. Type a sample phrase and check the suggested fields.'}
 $('#listen').onclick=()=>{
   const info=$('#voiceInfo')
   recognition=new Speech();recognition.lang=$('#lang').value
   recognition.onresult=e=>{f.querySelector('textarea').value=e.results[0][0].transcript;f.querySelector('#parse').click()}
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
 modal('About this demo',`<h3>Winter shelter dispatch · Codezilla</h3><p>FrostLink is a training prototype. No request leaves this local dispatch service for an actual shelter.</p>
 <h3>Where the data comes from</h3><p>Names, capacity and historical counts are a sample from the <a href="https://www.delhishelterboard.in/occupancy-report/" target="_blank" rel="noopener">Delhi shelter board report</a> for 17 December 2026. The offline map is schematic. Pins and roads are approximate, and cannot be used for navigation. Facilities, current availability and requests are simulated. Distances are straight lines.</p>
 <h3>How matching works</h3><p>${state.engine} evaluates the open request, bed count, facilities and report age on the server. Missing reports and reports 30 minutes old or older require a new confirmation under Shelters.</p>
 <p>Eligible matches earn up to 30 points for capacity, 25 for freshness, 25 for proximity and 20 for meeting requirements. These are demo weights.</p>
 <p>${state.cloud?'DynamoDB':'SQLite'} checks the current inventory and commits each reservation with a conditional write. The conflict test runs in isolated temporary storage.</p>
 <button class="primary" data-do="test">Try the conflict test</button>${state.cloud?'<br><button data-do="connect" class="link">Switch shift or lock this session</button>':''}`)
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
 b.disabled=true
 try{
  switch(action){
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
    try{await api('reserve',{id:request,shelter:id,version:+ver,revision:+rev})}
    catch(err){
     if(err.status!==409)throw err
     await refresh()
     if(state.requests.find(x=>x.id===request)?.state==='pending')await matches(request,'Inventory changed. Please review the new options.')
     else{dialog.close();toast('Already assigned by another dispatcher.')}
     break
    }
    dialog.close();tab='reserved';await refresh();toast('Demo beds reserved at '+byId(id).name);break
   }
   case 'release':case 'arrive':
    await api('case',{id:+id,version:+ver,action})
    dialog.close();tab=action==='release'?'pending':'arrived';await refresh()
    toast(action==='release'?'Beds released · Request reopened':'Demo arrival recorded');break
  }
 }catch(err){fail(err)}finally{b.disabled=false}
})
layout();if(aws)connect();else refresh().catch(fail)
setInterval(()=>{if(!document.hidden&&!dialog.open&&(!aws||sessionKey))refresh().catch(fail)},15000)
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!dialog.open&&(!aws||sessionKey))refresh().catch(fail)})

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
 <div class="notice review">${isExample?'Moving one person to Kashmere Gate frees all three family beds at Dangal Maidan. This isolated example uses the actual Cedar rules and simulated stock.':'Suggestions only. Each booking checks inventory again. Replan after a reservation.'} ${limited?'Search limit reached. Showing the best plan found so far.':''}</div>`:'<p>There are no pending groups.</p>'}
 <details><summary>How the planner works</summary><p>Cedar filters unsuitable options. The planner compares feasible combinations, prioritizing urgent people, total people, groups and then match scores. It checks up to 50,000 search nodes.</p></details>
 <button class="primary" data-do="${isExample?'plan':'example'}">${isExample?'Back to current queue':'Try the four-bed example'}</button>`)
}

// Shared presentation helpers. All staff counts expire independently of the public archive.
const commandData=(()=>{
 const cityNames=['Delhi','Chennai','Surat']
 function status(report,now){
  if(!Number.isFinite(now)||!Number.isFinite(report?.verified)||report.verified>now||now-report.verified>=1800000)return {kind:'unknown',free:null}
  return report.closed?{kind:'paused',free:0}:report.free===0?{kind:'full',free:0}:{kind:'open',free:report.free}
 }
 function gap(site,model){
  if(site.counts.length!==14)return null
  let index=0
  for(const i of [9,11,13])index=index*2+Number(site.counts[i]!=null)
  return model.deploy[index]
 }
 function summary(rows,checks,now){
  return rows.reduce((a,r)=>{
   const item=status(checks.get(r.id),now)
   if(item.kind!=='unknown'){a.confirmed++;a.beds+=item.free}
   return a
  },{confirmed:0,beds:0})
 }
 const contact={national:'112',Delhi:'14461'}
 function line(city,which,ack){
  if(ack!==true||!cityNames.includes(city))return ''
  return which==='national'?'tel:'+contact.national:which===city&&city==='Delhi'?'tel:'+contact.Delhi:''
 }
 return {status,summary,gap,line,cityNames}
})()
if(typeof module!=='undefined')module.exports=commandData

function createAdvanced({$,icon,modal,dialog,api,toast,refresh,details,confirm,importCounts}){
 const root=$('#advanced')
 let state,delhi,net,gaps,dates,city='Delhi',active=false,focusArea='',cursor=0,lastPaint='',board=typeof portableBoard==='undefined'?null:portableBoard,fetching=false,problem=false,started=false
 let geo,group=null,directory=[],checks=new Map(),reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const now=()=>Math.max(state.now,Date.now())
 const fmt=n=>n==null?'—':n.toLocaleString('en-IN')
 const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const pretty=d=>new Date(d+'T00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'UTC'})
 const clock=t=>new Date(t).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false})
 const opt=(s,label=s)=>'<option value="'+esc(s)+'">'+esc(label)+'</option>'
 const countCity=name=>name==='Delhi'?delhi.length:net[name].rows.length
 const siteCode=id=>city==='Delhi'?'NS '+id:id
 const elm=id=>root.querySelector('#'+id)
 const source='https://www.delhishelterboard.in/occupancy-report/'
 function contacts(where){
  modal('Get help in '+where,`<div class="sosBody"><strong>Immediate danger</strong>
    <p>Dial <b>112</b> in India for police, fire or medical emergencies. Give the operator your city, exact location, a nearby landmark and what has happened. If this device cannot make calls, use a phone directly.</p>
    <a href="https://www.mha.gov.in/emergency-response-support-system-erss" target="_blank" rel="noopener noreferrer">India’s emergency response service ↗</a>
    ${where==='Delhi'?'<h3>Shelter assistance</h3><p>The Delhi shelter control room lists <b>14461</b> for shelter enquiries. Confirm availability and eligibility with staff.</p><a href="https://delhishelterboard.in/main/?page_id=3346" target="_blank" rel="noopener noreferrer">DUSIB control room ↗</a><p><a href="https://delhishelterboard.in/main/wp-content/uploads/2026/11/Rescue-Teams-2026-27.pdf" target="_blank" rel="noopener noreferrer">Official winter rescue team directory (PDF)</a></p>':''}
    <div class="sosGate"><label><input type="checkbox" id="realCall"> I need real assistance. This is outside the demo.</label>
    <div id="dialNumbers" hidden></div></div>
    <small>FrostLink does not send a location, open a case with responders or verify that a call connects.</small></div>`)
  $('#realCall').onchange=e=>{
   const target=$('#dialNumbers')
   target.replaceChildren();target.hidden=!e.target.checked
   if(target.hidden)return
   for(const which of ['national',where]){
    const uri=commandData.line(where,which,true)
    if(!uri)continue
    const link=document.createElement('a')
    link.href=uri;link.textContent='Open dialer · '+uri.slice(4)
    target.append(link)
   }
  }
 }
 $('#homeHelp').onclick=()=>contacts('Delhi')
 $('#helpDesk').onclick=()=>contacts('Delhi')
 function setup(){
  root.innerHTML=`<div class="cityFrame">
   <nav class="cityTop" aria-label="Workspace">
    <a href="#advanced" id="homeCity">${$('.brand svg').outerHTML.replaceAll('branch','netBranch')} FrostLink</a>
    <div class="geoNav"><a href="#advanced" aria-current="page">${icon('layers')}Network</a><a href="#home">${icon('film')}Delhi replay</a><a href="#insights">${icon('trend')}Delhi insights</a></div>
    <div class="toolsCity">
     <button id="pauseCity" title="Toggle motion" aria-label="Pause background motion">${icon('pause')}</button>
     <button id="helpCity" aria-label="Get emergency and shelter help">${icon('calls')}<span>Get help</span></button>
     <a href="#dispatch" class="cityDesk">Delhi dispatch ${icon('arrow')}</a>
    </div>
   </nav>
   <div class="cityTitle">
    <div class="cityIdentity"><small class="legendCity"><i></i> SHELTER NETWORK</small><h1 id="zoneHeading" tabindex="-1">Delhi</h1></div>
    <div class="cityTabs" role="group" aria-label="Switch city">${commandData.cityNames.map(n=>'<button data-city="'+n+'">'+n+'</button>').join('')}</div>
    <div class="verifiedTotals">
      <div><span>Listings</span><b id="geoNumber"></b></div>
      <button id="freshSites" title="Show sites checked within 30 minutes"><span>Staff checked</span><b></b></button>
      <button id="freshBeds" title="Show confirmed free places"><span>Free places</span><b></b></button>
    </div>
   </div>
   <div class="cityMain">
    <section class="geoPanel" aria-label="Interactive street map" id="geoPanel">
     <canvas id="streetCanvas" tabindex="0" aria-label="Street map. Drag or use arrow keys to pan, plus and minus to zoom, Home to fit."></canvas>
     <div class="pinField"></div>
     <div class="mapLoading" role="status"></div>
     <div class="mapModes"><button data-cart="sites" aria-pressed="true">${icon('pin')}Locations</button><button data-cart="density" aria-pressed="false">${icon('layers')}Density</button><button id="walkCity" aria-pressed="false" title="Take a guided tour of mapped areas">${icon('play')}Tour</button></div>
     <section class="cityBrief" hidden aria-label="Guided area tour"><div class="walkLine"><small id="walkStep"></small><button id="walkClose" aria-label="Exit tour">${icon('close')}</button></div>
      <div aria-live="polite"><h3 id="walkTitle"></h3><p id="walkData"></p></div>
      <div class="walkLine walkBtns"><button id="walkBack" aria-label="Previous area">${icon('back')}</button><button id="walkPause" aria-label="Pause tour"></button><button id="walkNext" aria-label="Next area">${icon('forward')}</button><button id="walkList">Show listings ${icon('arrow')}</button></div>
      <i id="walkProgress"></i>
     </section>
     <div class="geoTools">
       <button id="geoFull" aria-label="Expand map" title="Expand or collapse map" aria-pressed="false">${icon('expand')}</button>
       <button id="geoPlus" aria-label="Zoom in" title="Zoom in">${icon('plus')}</button><button id="geoMinus" aria-label="Zoom out" title="Zoom out">${icon('minus')}</button>
       <button id="geoReset" aria-label="Fit locations" title="Fit locations">${icon('reset')}</button>
     </div>
     <div class="mapNotice" hidden role="status"></div>
     <div class="mapLegend"><i></i><span id="mapKey"></span><span id="pinCount"></span><button id="howNet" aria-label="Map sources and guide" title="Map sources and guide">${icon('info')}</button></div>
     <div class="geoScale"></div>
     <div class="mapCredit"><a href="https://openfreemap.org/" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">© OpenStreetMap</a><span id="wardCredit"></span></div>
    </section>
    <aside class="cityList" aria-label="Shelter directory">
     <div class="geoListTitle"><h2>Directory</h2><button id="cityReset">${icon('reset')} Reset</button></div>
     <div class="citySearch"><label>${icon('search')}<input type="search" placeholder="Find a shelter, area or code" aria-label="Search regional directory" maxlength="90" id="citySearch"></label></div>
     <div class="cityFilters"><select id="zonePick" aria-label="Filter area"></select><select aria-label="Filter intake" id="statusPick">${opt('','All statuses')}${opt('open','Free places')}${opt('checked','Staff checked')}${opt('unknown','Needs check')}${opt('full','Full')}${opt('paused','Paused')}</select><select aria-label="Filter listing type" id="typePick"></select></div>
     <div id="cityResult" aria-live="polite"></div><div id="cityRows"></div>
     <div class="cityPager"><button id="cityBack">${icon('back')} Previous</button><span id="pageInfo"></span><button id="cityNext">Next ${icon('forward')}</button></div>
    </aside>
   </div>
   <div class="deskStamp"><span id="deskStatus"></span><button id="refreshNet" title="Refresh direct checks" aria-label="Refresh direct checks">${icon('refresh')}</button><span id="directoryNote"></span><button id="openSources">Data &amp; analysis ${icon('forward')}</button></div>
   <div class="cmdBottom" tabindex="-1"><section id="sourceStatus"></section><section id="modelStatus"></section></div>
   <div class="cmdFoot"><span>Only staff-confirmed places count. Checks expire after 30 minutes.</span><a href="#home">Explore Delhi's seven-night replay ${icon('arrow')}</a></div>
  </div>`
  root.querySelectorAll('[data-city]').forEach(b=>b.onclick=()=>{selectCity(b.dataset.city);if(location.hash!=='#advanced')location.hash='advanced'})
  const geoLabel=r=>city==='Delhi'?'Reference pin':city==='Chennai'?(r?'Ward '+r.ward+' area':'Ward centres'):'Locality centres'
  const openSite=r=>{
   if(elm('geoPanel').classList.contains('geoFull'))elm('geoFull').click()
   if(!elm('cityRows').querySelector('[data-detail="'+r.id+'"]')){
    group=new Set([r.id]);cursor=0;list()
   }
   elm('cityRows').querySelector('[data-detail="'+r.id+'"]')?.click()
  }
  geo=cityMap(elm('geoPanel'),{describe:geoLabel,openSite,onSelect:ids=>{
    group=new Set(ids);cursor=0;list()
    if(elm('geoPanel').classList.contains('geoFull'))elm('geoFull').click()
    if(window.innerWidth<850)root.querySelector('.cityList').scrollIntoView({block:'start'})
  }})
  elm('openSources').onclick=()=>{
   root.querySelector('.cmdBottom').focus({preventScroll:true})
   root.querySelector('.cmdBottom').scrollIntoView({block:'end',behavior:reduce.matches?'instant':'smooth'})
  }
  elm('cityRows').onpointerover=e=>geo.highlight(e.target.closest('.siteLine')?.querySelector('[data-detail]')?.dataset.detail||'')
  elm('cityRows').onpointerleave=()=>geo.highlight('')
  elm('cityRows').onfocusin=e=>geo.highlight(e.target.closest('.siteLine')?.querySelector('[data-detail]')?.dataset.detail||'')
  elm('cityRows').onfocusout=()=>geo.highlight('')
  elm('helpCity').onclick=()=>contacts(city)
  elm('refreshNet').onclick=async()=>{
   elm('refreshNet').disabled=true
   try{await refresh();toast('Staff reports refreshed')}catch(e){toast(e.message)}
   finally{elm('refreshNet').disabled=false}
  }
  elm('pauseCity').onclick=()=>{geo.stop();$('#frontMotion').click();motion()}
  const motion=()=>{
   const paused=$('#nightMovie').paused
   elm('pauseCity').innerHTML=icon(paused?'play':'pause')
   elm('pauseCity').setAttribute('aria-label',paused?'Play background motion':'Pause background motion')
   root.classList.toggle('still',paused||reduce.matches)
  }
  for(const ev of ['pause','playing'])$('#nightMovie').addEventListener(ev,motion)
  reduce.addEventListener('change',motion);motion()
  elm('citySearch').oninput=()=>{group=null;cursor=0;list()}
  for(const k of ['typePick','statusPick'])elm(k).onchange=()=>{group=null;cursor=0;list()}
  elm('zonePick').onchange=()=>area(elm('zonePick').value)
  elm('cityReset').onclick=reset
  elm('cityBack').onclick=()=>{cursor-=5;list()}
  elm('cityNext').onclick=()=>{cursor+=5;list()}
  elm('freshSites').onclick=()=>{reset();elm('statusPick').value='checked';list()}
  elm('freshBeds').onclick=()=>{reset();elm('statusPick').value='open';list()}
  elm('cityRows').onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   const site=directory.find(r=>r.id===(b.dataset.detail||b.dataset.verify||b.dataset.locate))
   if(!site)return
   if(b.dataset.locate){
    if(geo.locate(site)&&innerWidth<850)elm('geoPanel').scrollIntoView({block:'center',behavior:reduce.matches?'instant':'smooth'})
    return
   }
   if(b.dataset.verify)return city==='Delhi'?confirm(site.id):saveRegional(site)
   if(city==='Delhi')return details(site.id)
   const past=checks.get(site.id),link=net[city].sources[site.source]
   modal(esc(site.name),`<div class="regionalInfo"><p>${site.id} · ${city} · ${esc(site.zone)}${site.ward?' · Division '+esc(site.ward):''}</p><h3>${esc(site.type)}</h3>
    <p>Locality from a public directory. Check the exact address, restrictions and intake directly. The listing alone does not authorize a referral.</p>
    <p>${past?'Last check '+new Date(past.verified).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST · '+past.method:'No staff check on this desk'}</p>
    <a target="_blank" rel="noopener noreferrer" href="${esc(link)}">${net[city].publisher} ↗</a>
    <button id="recordRegional" class="primary">Record staff check</button></div>`)
   $('#recordRegional').onclick=()=>saveRegional(site)
  }
  elm('howNet').onclick=()=>modal('Reading the network',`<p>Each marker represents a shelter reference in Delhi, an electoral ward in Chennai or a locality in Surat. Numbered clusters count matching listings. Select a marker to open the listing or narrow the directory. Select Reset to clear all filters. Density shows concentrations of directory records. No marker verifies an entrance, an available bed or a route. The directory retains unmapped sites. Tour visits up to five areas with mapped results in order of listing count. Select Show listings for that area.</p>
  <p>Street layers from <a href="https://openfreemap.org/" target="_blank" rel="noopener">OpenFreeMap</a> and OpenMapTiles, <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors, ODbL</a>. Chennai ward centres derived from <a href="https://github.com/datameet/Municipal_Spatial_Data/tree/master/Chennai" target="_blank" rel="noopener">DataMeet India</a> under <a href="https://creativecommons.org/licenses/by-sa/2.5/in/" target="_blank" rel="noopener">CC BY-SA 2.5 India</a>.</p>
  <p>Chennai and Surat have reference listings and separate local staff reports. No city-wide occupancy feed is linked for those two cities. Booking, crew management and pickup remain on the Delhi desk.</p><p>The DUSIB connection verifies occupancy totals. A missing count, a forecast or a directory entry cannot create availability. Free places require a current staff confirmation. No agency receives these updates.</p>`)
  started=true
 }
 function saveRegional(site){
  const opened=Date.now(),old=checks.get(site.id),location=city
  modal('Record staff check',`<p>${location} · ${esc(site.name)} · ${esc(site.type)}</p>
  <form id="regionalCheck">
   <label>Confirmed by<select name="method" required><option value="">Select a method</option><option>Phone</option><option>On site</option></select></label>
   <label>Minutes since the check<input name="age" type="number" required min="0" max="29" step="1"></label>
   <div class="repPair"><label>Confirmed capacity<input name="capacity" type="number" min="1" max="10000" required></label>
   <label>Free places now<input name="free" type="number" min="0" max="10000" required></label></div>
   <label><input type="checkbox" name="closed"> Intake paused</label>
   <label><input type="checkbox" name="confirmed" required> I confirmed counts, site identity and restrictions directly with staff.</label>
   <small>Saved to this shift. No booking or message is sent.</small><button class="primary">Save check</button>
  </form>`)
  const form=$('#regionalCheck'),f=form.elements
  f.closed.onchange=()=>{f.free.readOnly=f.closed.checked;if(f.closed.checked)f.free.value=0}
  f.capacity.oninput=()=>{f.free.max=f.capacity.value||10000}
  form.onsubmit=async e=>{
   e.preventDefault()
   const btn=form.querySelector('button')
   btn.disabled=true
   try{
    await api('site-check',{city:location,shelter:site.id,revision:old?.revision||0,observedAt:opened-Number(f.age.value)*60000,
     capacity:+f.capacity.value,free:+f.free.value,method:f.method.value,closed:f.closed.checked,confirmed:f.confirmed.checked})
    if(form.isConnected)dialog.close()
    await refresh();toast(site.id+' · Staff check saved')
   }catch(e){if(form.isConnected)$('#error').textContent=e.message;else toast(e.message)}finally{btn.disabled=false}
  }
 }
 function area(name){focusArea=name;elm('zonePick').value=name;group=null;cursor=0;list()}
 function reset(){for(const k of ['citySearch','statusPick','typePick'])elm(k).value='';area('')}
 function selectCity(next){
  geo?.stop(false)
  city=next
  root.querySelectorAll('[data-city]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.city===city))
  root.dataset.city=city
  directory=city==='Delhi'?delhi.map(r=>({...r,zone:r.district||'Unmatched'})):net[city].rows
  const unique=key=>[...new Set(directory.map(r=>r[key]))].sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))
  elm('zonePick').innerHTML=opt('','All areas')+unique('zone').map(n=>opt(n)).join('')
  elm('typePick').innerHTML=opt('','All categories')+unique('type').map(n=>opt(n)).join('')
  elm('zoneHeading').textContent=city
  elm('directoryNote').innerHTML=city==='Delhi'?'DUSIB · Select a listing for history and the occupancy estimate.':net[city].publisher+' · '+(city==='Surat'?'Selected zones':'Directory snapshot')+' · Select a site for its source.'
  elm('geoNumber').textContent=directory.length
  elm('mapKey').textContent=elm('geoPanel').querySelector('[data-cart="density"]').getAttribute('aria-pressed')==='true'?'Density of listings only':city==='Delhi'?'Reference pins':city==='Chennai'?'Ward centres':'Locality centres'
  elm('wardCredit').innerHTML=city==='Chennai'?' / <a href="https://github.com/datameet/Municipal_Spatial_Data/tree/master/Chennai" target="_blank" rel="noopener">DataMeet</a>':''
  elm('streetCanvas').setAttribute('aria-label',city+' street map. Arrow keys pan. Plus and minus zoom. Home fits the markers.')
  reset();bottom()
  if(!reduce.matches&&!root.classList.contains('still'))elm('cityRows').animate([{opacity:.45,transform:'translateY(8px)'},{opacity:1,transform:'none'}],{duration:340})
 }
 function list(reframe=true){
  const time=now(),summary=commandData.summary(directory,checks,time)
  elm('freshSites').querySelector('b').textContent=summary.confirmed
  elm('freshBeds').querySelector('b').textContent=summary.confirmed?summary.beds:'Unknown'
  elm('deskStatus').textContent=(state.privateAWS?'AWS review':state.local?'Local server':'On this device')+' · '+clock(state.now)+' IST'
  const query=elm('citySearch').value.trim().toLowerCase(),kind=elm('statusPick').value,category=elm('typePick').value
  const rows=directory.filter(r=>{
   const item=commandData.status(checks.get(r.id),time)
   return (!group||group.has(r.id))&&(!focusArea||focusArea===r.zone)&&(!category||category===r.type)&&(!kind||kind===item.kind||kind==='checked'&&item.kind!=='unknown')&&
    [r.name,r.zone,r.type,siteCode(r.id),r.purpose||'',r.ward?'ward '+r.ward:''].join(' ').toLowerCase().includes(query)
  })
  if(active&&reframe)geo.update(city,rows.map(r=>({...r,checked:commandData.status(checks.get(r.id),time).kind!=='unknown'})))
  if(cursor>=rows.length||cursor<0)cursor=0
  elm('cityResult').textContent=rows.length+(rows.length===1?' listing':' listings')+' · '+titleZone()
  elm('cityBack').disabled=cursor===0
  elm('cityNext').disabled=cursor+5>=rows.length
  elm('pageInfo').textContent=rows.length?(cursor+1)+'–'+Math.min(rows.length,cursor+5)+' of '+rows.length:'0 results'
  const html=rows.slice(cursor,cursor+5).map((r,i)=>{
   const staff=checks.get(r.id),s=commandData.status(staff,time)
   const note=s.kind==='unknown'?(staff?'Expired':'Unchecked'):s.kind==='paused'?'Paused':s.free?fmt(s.free)+' free':'Full'
   const expiry=s.free==null?'':Math.max(1,Math.ceil((staff.verified+1800000-time)/60000))+' min left'
   const placed=cityGeo.coord(city,r)
   const where=city==='Chennai'?'Ward '+r.ward:city==='Surat'?r.zone+' zone':r.zone
   return `<div class="siteLine"  style="--at:${i*35}ms">
    <button class="pinChoice" data-locate="${r.id}" aria-label="Locate ${esc(r.name)}" title="${placed?'Show area on map':'No reference position'}" ${placed?'':'disabled'}>${icon(placed?'pin':'house')}</button>
    <button class="regName" data-detail="${r.id}" title="${esc(r.name)}"><small>${siteCode(r.id)} · ${esc(where)}</small><b>${esc(r.name)}</b><span>${esc(r.type)}</span></button>
    <div class="regStatus" data-kind="${s.kind}">${note}<small>${expiry}</small></div>
    <button class="verifyReg" data-verify="${r.id}" ${city==='Delhi'&&!r.capacity?'disabled title="Missing published capacity"':''}>${staff?'Recheck':'Verify'}</button></div>`
  }).join('')||'<div class="regEmpty">No matching records. Choose another area or reset the filters.</div>'
  if(html!==lastPaint){
   const focused=document.activeElement
   const token=focused?.dataset?.detail?'detail':focused?.dataset?.verify?'verify':''
   elm('cityRows').innerHTML=html;lastPaint=html
   if(token)elm('cityRows').querySelector('[data-'+token+'="'+CSS.escape(focused.dataset[token])+'"]')?.focus({preventScroll:true})
  }
  function titleZone(){return group?'Map selection':focusArea||'All areas'}
 }
 function bottom(){
  const del=city==='Delhi'
  const model=elm('modelStatus')
  model.innerHTML=del?`<small>REPORTING MODEL · EXPLORATORY</small><h3>Next-night gaps</h3><p>Rank sites for a follow-up using their last three reporting nights.</p><button id="reviewGaps">Review scores ${icon('arrow')}</button>`:
   '<small>LOCAL VERIFICATION</small><h3>Staff confirmation required</h3><p>There is no occupancy series for '+city+'. Delhi scores are disabled here.</p><button id="showUnknown">View unchecked sites '+icon('arrow')+'</button>'
  if(del)elm('reviewGaps').onclick=scores
  else elm('showUnknown').onclick=()=>{reset();elm('statusPick').value='unknown';list()}
  feedPanel()
  if(del&&active&&state.local&&!board&&!problem&&!fetching)fetchLatest()
 }
 function scores(){
  const areaRows=delhi.filter(r=>!focusArea||(r.district||'Unmatched')===focusArea)
  const sorted=areaRows.map(site=>({site,risk:commandData.gap(site,gaps)})).sort((a,b)=>b.risk-a.risk||a.site.id.localeCompare(b.site.id))
  modal('Missing report outlook',`<div class="brief"><div class="briefMeta">${focusArea||'All Delhi'} · after ${pretty(dates.at(-1))}</div>
   <p>Higher scores indicate a higher estimated chance of a missing report on the next night. A report gap says nothing about vacancies. Scores use the last three reporting flags, including local imports. If a reporting day is still in progress, many sites may appear missing. Recheck the board before acting.</p>
   <input id="riskQuery" type="search" placeholder="Filter by site or code" aria-label="Search model scores" maxlength="70"><div id="riskRows"></div>
   <details><summary>Model and evaluation</summary><p>Fitted on ${fmt(gaps.examples)} transitions across two Delhi snapshots. Three-night patterns are smoothed and blended with the last status. The model scored ${gaps.test.brier.toFixed(4)} on Brier loss versus ${gaps.baseline.brier.toFixed(4)} for repeating the prior night. Lower is better. Both classified ${gaps.test.correct} of ${gaps.test.n} correctly on 18 December. The comparison is exploratory because that date was inspected before adding the blend.</p></details></div>`)
  const filter=()=>{
   const q=$('#riskQuery').value.trim().toLowerCase()
   $('#riskRows').innerHTML=sorted.filter(({site:s})=>('ns '+s.id+' '+s.name).toLowerCase().includes(q)).slice(0,15).map(({site:s,risk})=>`<button data-score="${s.id}"><span>NS ${s.id} · ${esc(s.name)}</span><b>${Math.round(100*risk)}%</b></button>`).join('')||'<p>No sites matched.</p>'
  }
  $('#riskRows').onclick=e=>{const b=e.target.closest('button');if(b)details(b.dataset.score)}
  $('#riskQuery').oninput=filter;filter()
 }
 async function fetchLatest(){
  if(fetching||!state.local)return
  fetching=true;problem=false;feedPanel()
  try{board=await api('public-board');problem=!!board.stale}
  catch{problem=true}
  finally{fetching=false;if(active)feedPanel()}
 }
 function feedPanel(){
  const box=elm('sourceStatus')
  if(city!=='Delhi'){
   box.innerHTML='<small>REFERENCE DATA</small><h3>'+net[city].publisher+'</h3><p>Listings do not establish current intake. Open a site for the source by zone.</p><button id="citySource">Source links '+icon('arrow')+'</button>'
   elm('citySource').onclick=()=>modal('Municipal sources','<p>'+net[city].publisher+' · Directory records only</p>'+net[city].sources.map((url,i)=>'<p><a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+(city==='Chennai'?'Official directory PDF':net[city].rows.find(r=>r.source===i).zone+' zone')+' ↗</a></p>').join(''))
   return
  }
  const last=board?.days.at(-1),complete=board?.days.filter(d=>d.rows.length).at(-1)
  const night=last?.rows.filter(row=>row[2]!=null)||[]
  const line=last?pretty(last.date)+' · '+(night.length?night.length+' of '+delhi.length+' night reports':last.rows.length?'Day reports only':'No submissions'):'Archive through '+pretty(dates.at(-1))
  const info=board?(night.length?fmt(night.reduce((v,r)=>v+r[2],0))+' people recorded. '+(night.length<delhi.length?'Partial coverage. ':''):'')+'Board update '+board.published+' IST. '+(complete?'Last counts '+pretty(complete.date)+'.':''):'Occupancy and vacancies are separate.'
  const stamp=fetching?'CHECKING SOURCE…':problem?'SOURCE UNAVAILABLE · SAVED DATA':board&&!state.local?'DUSIB / SAVED SNAPSHOT':board?'DUSIB · '+(board.cached?'CACHED ':'FETCHED ')+clock(board.fetchedAt)+' IST':'DUSIB · ARCHIVE'
  box.innerHTML='<small>'+stamp+'</small><h3>'+line+'</h3><p>'+esc(info)+'</p><div class="feedBtns">'+
    (state.local?'<button id="pullBoard" '+(fetching?'disabled':'')+'>'+icon('refresh')+' Check board</button>':'')+
    (complete&&!problem?'<button id="inspectBoard">Preview counts</button>':'<button id="inspectBoard">Import report</button>')+ (complete&&!problem?'<button id="localImport">Import file</button>':'')+'<a href="'+source+'" target="_blank" rel="noopener noreferrer">Source ↗</a></div>'
  if(elm('localImport'))elm('localImport').onclick=()=>importCounts()
  if(elm('pullBoard'))elm('pullBoard').onclick=fetchLatest
  elm('inspectBoard').onclick=()=>importCounts(complete&&!problem?board.days:null)
 }
 function route(on){
  if(!on&&root.querySelector('.geoFull'))elm('geoFull').click()
  if(!on)geo?.stop(false)
  active=on
  root.hidden=!on
  document.body.classList.toggle('deep',on)
  if(!on&&document.title==='FrostLink | Shelter network')document.title='FrostLink | Shelter desk'
  if(on){
   document.title='FrostLink | Shelter network'
   if(!started)root.innerHTML='<p class="advancedLoading">Opening the regional desk…</p>'
   else {list();bottom();requestAnimationFrame(geo.resize);root.querySelector('h1').focus({preventScroll:true})}
  }
 }
 function update(records,week,snapshot,data,model){
  const changed=records!==delhi
  state=snapshot;delhi=records;dates=week;net=data;gaps=model
  checks=new Map([...state.shelters,...Object.values(state.regional||{})].map(s=>[s.id,s]))
  if(!started){setup();selectCity(city)}
  else if(changed)selectCity(city)
  else if(active)list()
 }
 setInterval(()=>{
  if(!active||!started||document.hidden||dialog.open)return
  list()
  if(city==='Delhi'&&state.local&&!fetching&&board&&!problem&&Date.now()-board.fetchedAt>300000)fetchLatest()
 },5000)
 return {route,update}
}

// Archive explorer and input validation shared by the portable and hosted desks.
const reportTools=(()=>{
 let atlas,trend,previousNumber,numberAnimation
 function pause(){atlas?.stop()}
 let endTour
 function tour(){
  if(!atlas||!rows.length)return toast('Wait for the directory to load.')
  if(endTour){endTour();return}
  const dock=$('#tourDock'),text=$('#tourCopy'),bar=$('#tourProgress'),toggle=$('#tourToggle')
  const choices=['#repSearch','#repDistrict','#repType','#repState'].map(s=>$(s))
  const saved={period,selected,offset,filters:choices.map(node=>node.value),top:window.scrollY,mode:$('#atlas').classList.contains('byDistrict')?'district':'pins'}
  const region='Central',summary=days.map((_,i)=>summarize(rows,i*2+1))
  const subset=rows.filter(r=>r.district===region)
  const local=summarize(subset,13),all=summary.at(-1)
  const stages=[
   [3000,'Delhi shelter network',rows.length+' sites · '+rows.filter(r=>r.pin).length+' reference locations',6,1,'pins',''],
   ...summary.map((s,i)=>[1400,labelOf(i)+' · Night',s.reported?fmt(s.total)+' people recorded across '+s.reported+' reporting sites':'No reports for this date',i,1,'pins','']),
   [3000,'Reporting coverage',all.reported+' sites reported · '+(rows.length-all.reported)+' reports missing',6,1,'district',''],
   [2700,'Central district',local.reported+' of '+subset.length+' sites reported · '+(local.reported?fmt(local.total)+' people recorded':'No count available'),6,1,'district',region],
   [2700,'Central · Day shift','Compare day and night counts for the same date',6,0,'pins',region],
   [3200,'Delhi · Night shift','Current vacancies require a direct staff check',6,1,'pins','']
  ]
  function labelOf(i){return dateLabel(days[i])}
  let i=0,paused=false,elapsed=0,then=performance.now(),frame=0
  const total=stages.reduce((n,v)=>n+v[0],0)
  const version=state.reportRevision
  const paintStep=()=>{
   const [,heading,copy,day,slot,mode,district]=stages[i]
   selected=day;period=slot;offset=0;choices.forEach(n=>n.value='')
   $('#repDistrict').value=district
   atlas.modeTo(mode)
   paint()
   text.innerHTML='<b>'+esc(heading)+'</b><span>'+esc(copy)+'</span>'
   $('#tourPrev').disabled=i===0
   $('#tourNext').disabled=i===stages.length-1
   dock.dataset.step=String(i)
   if(!matchMedia('(prefers-reduced-motion: reduce)').matches)text.animate([{opacity:.45,transform:'translateY(3px)'},{opacity:1,transform:'translateY(0)'}],{duration:280})
  }
  const tick=t=>{
   if(!endTour)return
   if(version!==state.reportRevision||page()!=='reports'||dialog.open){stop();return}
   if(!paused&&!document.hidden)elapsed+=Math.min(250,Math.max(0,t-then))
   then=t
   if(elapsed>=stages[i][0]){
    if(i===stages.length-1){stop();return}
    i++;elapsed=0;paintStep()
   }
   bar.style.width=100*(stages.slice(0,i).reduce((n,v)=>n+v[0],0)+elapsed)/total+'%'
   frame=requestAnimationFrame(tick)
  }
  function stop(){
   if(!endTour)return
   cancelAnimationFrame(frame)
   document.removeEventListener('click',interact,true)
   document.removeEventListener('keydown',keys,true)
   endTour=null;dock.hidden=true
   document.body.classList.remove('touring')
   choices.forEach((node,i)=>node.value=saved.filters[i])
   selected=saved.selected;period=saved.period;offset=saved.offset
   atlas.modeTo(saved.mode);paint()
   if(page()==='reports')window.scrollTo(0,saved.top)
   $('#guide').focus({preventScroll:true})
  }
  const interact=e=>{if(!dock.contains(e.target)&&!$('#guide').contains(e.target))stop()}
  const keys=e=>{
   if(e.key==='Escape'){e.preventDefault();stop()}
   if(e.code==='Space'&&e.target===document.body){e.preventDefault();toggle.click()}
  }
  const syncPause=()=>{
   toggle.innerHTML=icon(paused?'play':'pause')
   toggle.setAttribute('aria-label',paused?'Resume tour':'Pause tour')
  }
  $('#tourExit').onclick=stop
  $('#tourNext').onclick=()=>{if(i<stages.length-1){i++;elapsed=0;paintStep()}}
  $('#tourPrev').onclick=()=>{if(i>0){i--;elapsed=0;paintStep()}}
  toggle.onclick=()=>{paused=!paused;syncPause()}
  document.addEventListener('click',interact,true)
  document.addEventListener('keydown',keys,true)
  endTour=stop;atlas.reset()
  window.scrollTo(0,0)
  dock.hidden=false;document.body.classList.add('touring')
  syncPause();paintStep();toggle.focus({preventScroll:true});frame=requestAnimationFrame(tick)
 }
 function find(){
  if(typeof state==='undefined'||!state)return
  const sections=[...document.querySelectorAll('header nav a:not([hidden])')].map(a=>({name:a.textContent.trim(),hash:a.hash}))
  modal('Quick search',`<div id="findBox"><input id="quickQuery" type="search" placeholder="Search a page, shelter or NS code" aria-label="Search pages and shelters" autocomplete="off" maxlength="80"><div class="quickItems"></div></div>`)
  const input=$('#quickQuery'),output=$('.quickItems')
  const renderItems=()=>{
   const query=input.value.trim().toLowerCase()
   const links=sections.filter(a=>a.name.toLowerCase().includes(query)).map(a=>`<button data-jump="${a.hash}"><b>${esc(a.name)}</b><small>Page ↗</small></button>`)
   const local=state.field?rows:state.shelters
   const found=local.filter(s=>('ns '+s.id+' '+s.name+' '+(s.district||'')).toLowerCase().includes(query)).slice(0,10)
   output.innerHTML=links.join('')+found.map(s=>`<button data-quick="${s.id}"><b>${esc(s.name)}</b><small>NS ${s.id}</small></button>`).join('')||'<p class="empty">No matching page or shelter.</p>'
  }
  output.onclick=e=>{
   const b=e.target.closest('button')
   if(!b)return
   if(b.dataset.jump){dialog.close();location.hash=b.dataset.jump}
   if(b.dataset.quick){if(state.field)details(b.dataset.quick);else shelter(b.dataset.quick)}
  }
  input.oninput=renderItems
  $('#findBox').onkeydown=e=>{
   if(e.target===input&&e.key==='Enter')output.querySelector('button')?.click()
   if(['ArrowUp','ArrowDown'].includes(e.key)){
    e.preventDefault()
    const list=[input,...output.querySelectorAll('button')]
    list[(list.indexOf(document.activeElement)+(e.key==='ArrowUp'?-1:1)+list.length)%list.length].focus()
   }
  }
  renderItems();input.focus()
 }
 function animateTotal(target){
  const label=$('#repValue strong')
  if(previousNumber===target)return
  const old=previousNumber||0
  previousNumber=target;cancelAnimationFrame(numberAnimation)
  if(target===null||matchMedia('(prefers-reduced-motion: reduce)').matches||window.portalTests){label.textContent=target===null?'—':fmt(target);return}
  const start=performance.now()
  function next(t){
   const factor=Math.max(0,Math.min((t-start)/530,1))
   label.textContent=fmt(Math.round(old+(target-old)*(1-(1-factor)**3)))
   if(factor<1)numberAnimation=requestAnimationFrame(next)
  }
  numberAnimation=requestAnimationFrame(next)
 }
 let catalog,model,net,gaps,loading=false,rows=[],days=[],revision=-1,period=1,selected=6,offset=0
 const fmt=n=>n===null?'—':Number(n).toLocaleString('en-IN')
 const dateLabel=d=>new Date(d+'T00:00Z').toLocaleDateString('en-IN',{day:'numeric',month:'short',timeZone:'UTC'})
 const datePlus=(date,days)=>new Date(Date.parse(date)+86400000*days).toISOString().slice(0,10)
 const distance=s=>s.distance===null?'Distance unknown':s.distance+' km'
 const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const each=xs=>[...new Set(xs.filter(Boolean))].sort()
 function project(report,extra,fit){
  const last=extra.at(-1)?.date??report.dates.at(-1)
  const dates=Array.from({length:7},(_,i)=>datePlus(last,i-6))
  const sites=report.rows.map(r=>{
   const counts=dates.flatMap(day=>{
    const added=extra.find(x=>x.date===day)?.values[r.id]
    if(added)return added
    const i=report.dates.indexOf(day)
    return i<0?[null,null]:r.counts.slice(i*2,i*2+2)
   })
   const x=[counts[13],counts[11],counts[9]]
   const estimate=x.includes(null)||!r.capacity?null:Math.max(0,Math.round(x.reduce((s,n,i)=>s+n*fit.weights[i],fit.intercept)))
   return {...r,counts,estimate}
  })
  return {sites,dates}
 }
 // Treat saved reports strictly as text. Never render the supplied HTML or follow links.
 function readBoardFile(html,catalog){
  const clean=s=>s.replace(/<[^>]*>/g,' ').replace(/&nbsp;|&#160;|\u00a0/gi,' ').trim().replace(/\s+/g,' ')
  const source=html.replace(/<!--[\s\S]*?-->/g,'').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
  // Contact details are in a nested table inside the location cell.
  // Ignore inner rows, including all contact information.
  let depth=0
  const flat=source.split(/(<\/?table\b[^>]*>)/i).map(part=>{
   if(/^<table\b/i.test(part)){depth++;return ''}
   if(/^<\/table\b/i.test(part)){depth=Math.max(0,depth-1);return ''}
   return depth>1?'':part
  }).join('')
  const records=[]
  let dates,totals,received
  const known=new Map(catalog.rows.map(r=>[r.id,r.capacity]))
  const used=new Set()
  const numbers=xs=>xs.map(v=>{
   if(/^(NA|N\/A|-)?$/i.test(v))return null
   if(!/^\d{1,6}$/.test(v))throw Error('Unexpected value in report counts.')
   return Number(v)
  })
  for(const part of flat.split(/<tr\b[^>]*>/i)){
   const fields=part.split(/<\/tr\s*>/i,1)[0].split(/<t[hd]\b[^>]*>/i).slice(1).map(cell=>clean(cell.split(/<\/t[hd]\s*>/i,1)[0]))
   if(/NS\s*Code/i.test(fields.join(' '))){
    const raw=fields.join(' ').match(/\b\d\d\/\d\d\/\d{4}\b/g)||[]
    const parsed=raw.map(v=>v.split('/').reverse().join('-'))
    if(parsed.length===7&&parsed.every((v,i)=>Number.isFinite(Date.parse(v))&&datePlus(v,0)===v&&datePlus(parsed[0],i)===v))dates=parsed
   }
   if(fields.some(v=>/^occupancy summary$/i.test(v)))totals=numbers(fields.slice(-15))
   if(fields.some(v=>/^report received$/i.test(v)))received=numbers(fields.slice(-14))
   if(fields.length<18||!/^\d+$/.test(fields[0])||!/^\d+$/.test(fields[1]))continue
   const id=fields[1].padStart(3,'0')
   const [cap,...counts]=numbers(fields.slice(-15))
   if(used.has(id)||!known.has(id)||cap!==known.get(id))throw Error('Directory or capacity changed. Review the source before importing.')
   used.add(id)
   records.push({id,counts})
  }
  if(!dates||!totals||!received||records.length!==known.size||totals[0]!==catalog.sums[0])throw Error('Expected a complete seven-day DUSIB table with matching capacity and report totals.')
  for(let i=0;i<14;i++){
   const stat=summarize(records,i)
   if(stat.total!==totals[i+1]||stat.reported!==received[i])throw Error('Report totals did not reconcile. No update was made.')
  }
  return dates.map((date,j)=>({date,rows:records.map(r=>[r.id,...r.counts.slice(2*j,2*j+2)]).filter(([,a,b])=>a!==null||b!==null)}))
 }
 function parseCSV(input){
  const lines=input.replace(/^\uFEFF/,'').trim().split(/\r?\n/).filter(s=>s.trim())
  if(!/^date,code,day,night$/i.test(lines.shift()?.trim()))throw Error('Expected the header date,code,day,night')
  if(!lines.length||lines.length>383)throw Error('Provide 1 to 383 rows from a single date.')
  let date
  const seen=new Set()
  const result=lines.map((line,i)=>{
   const fields=line.split(',').map(x=>x.trim())
   const [day,code,...values]=fields
   if(fields.length!==4||!/^\d{4}-\d\d-\d\d$/.test(day)||!/^\d{1,3}$/.test(code)||date&&day!==date)throw Error('Check the date and code on line '+(i+2))
   date=day
   const id=code.padStart(3,'0')
   if(seen.has(id))throw Error('Duplicate code '+id)
   seen.add(id)
   const numbers=values.map(x=>{
    if(!x||/^NA$/i.test(x))return null
    if(!/^\d{1,5}$/.test(x)||+x>10000)throw Error('Invalid count on line '+(i+2))
    return Number(x)
   })
   return [id,...numbers]
  }).filter(([,day,night])=>day!==null||night!==null)
  if(!result.length)throw Error('The file has no recorded counts.')
  return {date,rows:result}
 }
 function summarize(sites,k){
  const known=sites.filter(x=>x.counts[k]!==null)
  const paired=known.filter(x=>x.counts[k-2]!=null)
  const change=paired.reduce((s,r)=>s+r.counts[k]-r.counts[k-2],0)
  return {total:known.reduce((s,r)=>s+r.counts[k],0),reported:known.length,paired:paired.length,change,
   pressure:known.filter(x=>x.capacity>0&&x.counts[k]>=x.capacity).length}
 }
 function render(){
  if(loading)return
  if(!catalog){
   loading=true
   $('#reports').innerHTML='<div class="skeleton">Reading shelter records…</div>'
   api('directory').then(data=>{
    catalog=data.catalog;model=data.model;net=data.net;gaps=data.gaps;loading=false
    render()
    if(page()==='dispatch')drawMap()
    if(page()==='insights')insights()
   }).catch(()=>{loading=false;$('#reports').innerHTML='<p class="notice">Directory unavailable. <button id="reloadDirectory">Retry</button></p>';$('#reloadDirectory').onclick=render;if(!$('#front').hidden||!location.hash||location.hash==='#advanced')location.hash='reports'})
   return
  }
  if(revision!==state.reportRevision){
   const out=project(catalog,state.imports,model)
   rows=out.sites;days=out.dates;revision=state.reportRevision;selected=6;offset=0
  }
  studio.update(rows,days,state)
  advanced.update(rows,days,state,net,gaps)
  if(!$('#reportFilters')){
   const options=values=>each(values).map(x=>`<option>${esc(x)}</option>`).join('')
   $('#reports').innerHTML=`
    <div class="repCharts">
     <div class="atlas" id="atlas"></div>
     <div class="chartStack">
      <article class="panel repMain">
       <div class="row spread"><h2>Reported occupancy</h2><div class="row mode"><button id="rDay">Day</button><button id="rNight">Night</button></div></div>
       <div id="repValue"><strong>—</strong> <span></span></div><div id="repBars"></div>
       <p id="repCompare" class="subtle"></p>
      </article>
      <article class="panel repCoverage">
       <div class="row spread"><h2>Report coverage</h2><button id="method" aria-label="How to read these reports" title="About this data">i</button></div>
       <div class="coverageBody">
        <div id="repGauge"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="42" pathLength="100"/><circle cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="0 100"/></svg><strong></strong><span>reported</span></div>
        <div id="repCounts"><button data-filter="has"><span>Reported</span><b></b></button><button data-filter="missing"><span>Missing</span><b></b></button><button data-filter="high"><span>At or over capacity</span><b></b></button></div>
       </div>
      </article>
     </div>
    </div>
    <div class="repSource"><span><b>DUSIB</b> <span id="sourceDates"></span></span><a href="https://www.delhishelterboard.in/occupancy-report/" target="_blank" rel="noopener noreferrer">View source ↗</a></div>
    <div class="panel directory"><div class="row spread dirHead"><h2 id="reportTitle">Shelter directory</h2><button class="link" id="repExport">Export CSV ↓</button></div>
    <div id="reportFilters">
     <input type="search" id="repSearch" placeholder="Search name or NS code" aria-label="Search shelter name or code" maxlength="100">
     <select id="repDistrict" aria-label="District"><option value="">All districts</option>${options(rows.map(r=>r.district))}<option value="_">Unmatched</option></select>
     <select id="repType" aria-label="Shelter type"><option value="">All structures</option>${options(rows.map(r=>r.type))}</select>
     <select id="repState" aria-label="Reporting status"><option value="">All reports</option><option value="high">At or over capacity</option><option value="missing">Missing report</option><option value="has">Reported</option><option value="outlook">Estimate available</option></select>
     <button id="repClear">Reset</button>
    </div>
    <div id="filterNote" role="status"></div>
    <div id="repResults"></div></div>`
   atlas=createAtlas({root:$('#atlas'),selectDay:i=>{selected=i;offset=0;paint()},
    selectDistrict:n=>{$('#repDistrict').value=n;$('#repSearch').value='';$('#repState').value='';$('#repType').value='';offset=0;paint()},
    showSite:details,format:fmt,esc})
   trend=createTrend($('#repBars'),fmt)
   for(const id of ['repSearch','repDistrict','repType','repState']){
    $('#'+id)[id==='repSearch'?'oninput':'onchange']=()=>{offset=0;paint()}
   }
   $('#repClear').onclick=()=>{pause();for(const e of document.querySelectorAll('#reportFilters input,#reportFilters select'))e.value='';offset=0;selected=6;period=1;paint()}
   $('#rDay').onclick=()=>{pause();period=0;offset=0;paint()}
   $('#rNight').onclick=()=>{pause();period=1;offset=0;paint()}
   $('#method').onclick=method
   $('#repExport').onclick=download
   $('#reports').onclick=e=>{
    const b=e.target.closest('button')
    if(!b)return
    if(b.dataset.day!==undefined||b.dataset.filter||b.dataset.site)pause()
    if(b.dataset.day!==undefined){selected=Number(b.dataset.day);offset=0;paint();$('#repBars [data-day="'+selected+'"]').focus({preventScroll:true})}
    if(b.dataset.site)details(b.dataset.site)
    if(b.dataset.step){offset+=Number(b.dataset.step);paint();$('#reportFilters').scrollIntoView({block:'nearest'})}
    if(b.dataset.filter){$('#repState').value=b.dataset.filter;offset=0;paint();$('#reportFilters').scrollIntoView({block:'nearest'})}
   }
  }
  paint()
 }
 function filtered(){
  const q=$('#repSearch').value.toLowerCase().trim(),district=$('#repDistrict').value,type=$('#repType').value
  return rows.filter(r=>(!q||('ns '+r.id+' '+r.name).toLowerCase().includes(q))&&(!district||(r.district||'_')===district)&&(!type||r.type===type))
 }
 const metric=(r,k)=>r.counts[k]===null||!r.capacity?null:r.counts[k]/r.capacity
 function listing(group,k){
  const filter=$('#repState').value
  return group.filter(r=>!filter||(filter==='outlook'?r.estimate!==null:filter==='high'?metric(r,k)>=1:filter==='has'?r.counts[k]!==null:r.counts[k]===null))
   .sort((a,b)=>(metric(b,k)??-1)-(metric(a,k)??-1)||a.id.localeCompare(b.id))
 }
 function paint(){
  const focus=document.activeElement?.dataset
  const group=filtered(),k=selected*2+period
  const summary=days.map((_,i)=>summarize(group,i*2+period))
  const v=summary[selected]
  const pct=group.length?Math.round(100*v.reported/group.length):0
  $('#rDay').setAttribute('aria-pressed',String(!period));$('#rNight').setAttribute('aria-pressed',String(!!period))
  const title=state.imports.length?'Local updates through '+dateLabel(days[6]):'DUSIB · 19 Dec 2026, 16:25 IST'
  $('#reportStamp').textContent=title
  $('#sourceDates').textContent=state.imports.length?'Includes local inputs · '+dateLabel(days[0])+' – '+dateLabel(days[6]):'12–18 Dec 2026 · Historical counts, not current vacancies'
  animateTotal(v.reported?v.total:null)
  $('#repValue span').textContent=dateLabel(days[selected])+' · '+(period?'Night':'Day')
  trend(summary,days,selected)
  $('#repCompare').innerHTML=v.paired?`<b>${v.change>0?'+':''}${fmt(v.change)}</b> vs ${dateLabel(days[selected-1])} · ${v.paired} sites reporting both dates`:'Select another date to compare matching sites.'
  const gauge=$('#repGauge')
  gauge.querySelector('circle:last-child').setAttribute('stroke-dasharray',pct+' 100')
  gauge.querySelector('strong').textContent=group.length?pct+'%':'—'
  gauge.querySelector('span').textContent=v.reported+' / '+group.length
  const counts=[v.reported,group.length-v.reported,v.pressure]
  ;[...$('#repCounts').children].forEach((b,i)=>{b.querySelector('b').textContent=counts[i];b.setAttribute('aria-pressed',b.dataset.filter===$('#repState').value)})
  atlas.update({rows,group,selected,k,days,district:$('#repDistrict').value,revision})
  const list=listing(group,k),size=12
  $('#filterNote').textContent=$('#repState').value?'List filter only / '+$('#repState').selectedOptions[0].textContent:''
  if(offset>=list.length)offset=0
  $('#reportTitle').textContent=(page()==='shelters'?'Public records':'Shelter directory')+' · '+list.length
  $('#repResults').innerHTML=list.length?`<div class="repGrid colLabels"><span>Shelter / NS code</span><span>District</span><span>Published capacity</span><span>${dateLabel(days[selected])} · ${period?'Night':'Day'}</span><span>Reported use</span><span></span></div>
   ${list.slice(offset,offset+size).map(r=>{
    const ratio=metric(r,k),n=r.counts[k]
    return `<button class="repGrid siteRow" data-site="${r.id}"><span><b>${esc(r.name)}</b><small>NS ${r.id} · ${r.type}${byId(r.id)?' · '+byId(r.id).status:''}</small></span><span>${esc(r.district)||'Unmatched'}</span><span><i>Capacity </i>${r.capacity||'—'}</span><span><i>Count </i>${n===null?'Missing':fmt(n)}</span><span class="repRate ${n===null?"notRated":""} ${ratio>=1?'pressure':''}">${ratio===null?'—':Math.round(ratio*100)+'%'}</span><span>→</span></button>`
   }).join('')}
   <div class="repPager row spread"><small>${offset+1}–${Math.min(offset+size,list.length)} of ${list.length}</small><div class="row"><button data-step="-12" ${offset?'':'disabled'}>Previous</button><button data-step="12" ${offset+size>=list.length?'disabled':''}>Next</button></div></div>`:'<div class="empty">No matching shelters. Clear a filter or try another code.</div>'
  for(const key of ['site','day','step','filter']){
   if(focus?.[key]!==undefined)$('#reports [data-'+key+'="'+CSS.escape(focus[key])+'"]')?.focus({preventScroll:true})
  }
 }

 function method(){
  modal('How to read the reports',`<p>The Delhi Urban Shelter Improvement Board (DUSIB) published seven days of occupancy on 19 December 2026 at 16:25 IST. The initial snapshot covers 383 sites with 20,900 listed places. These figures are frozen for review. The board updates its record as more sites report. Empty cells mean no report. Counts above capacity are preserved. One site lists zero capacity, so it has no usage percentage or booking option.</p>
  <p>District and purpose come from the <a target="_blank" rel="noopener noreferrer" href="https://delhishelterboard.in/occupancy-report/index-ag2.php">August directory</a> when both name and code match. Always confirm eligibility directly.</p>
  <p>Charts follow search, district and structure filters. Reporting status narrows the list only. Percentage is a reported count divided by published capacity. The comparison uses sites reporting both days. The atlas shows site pins only where a reference coordinate is available. District labels always show the full district totals or reporting rate. Polygons use the historical 11-district map from datta07, INDIAN-SHAPEFILES, under MIT. This map is for planning only.</p>
  <h3>Next-night estimate</h3><p>A ridge regression uses the previous three consecutive night counts. On ${model.test.n} eligible sites for 18 December the mean absolute error was ${model.test.mae.toFixed(2)} people. Repeating the prior night had an error of ${model.previousNightTest.mae.toFixed(2)}. This short benchmark does not measure unmet demand.</p>
  <p>The estimate never sets availability or determines admission. Only direct reports count toward local holds, and they expire after 30 minutes. Local imports are unverified and kept with this shift.</p>`)
 }
 function details(id){
  const r=rows.find(x=>x.id===id),current=byId(id)
  if(!r)return toast('Site unavailable')
  modal('NS '+id+' · '+esc(r.name),`
   <p>${esc(r.district)||'District unmatched'} · ${r.type} · ${esc(r.purpose)||'Purpose unverified'}</p>
   <div class="line row spread"><span>Published capacity</span><b>${r.capacity||'Needs verification'}</b></div>
   ${r.pin?'<div class="line row spread"><span><a href="https://delhishelterboard.in/night-shelter/map/" target="_blank" rel="noopener noreferrer">DUSIB map reference</a></span><b>'+r.pin.join(', ')+'</b></div>':''}
   ${r.pin?'<button type="button" data-do="locate" data-id="'+r.id+'">Locate reference on map</button>':''}
   <div class="line row spread"><span>Direct check</span><b>${current?current.status+' · '+ago(current.age):'None recorded'}</b></div>
   <div class="outlook"><small>${dateLabel(datePlus(days.at(-1),1))} · Estimated night occupancy</small><strong>${r.estimate===null?'Insufficient data':fmt(r.estimate)+' people'}</strong>
   <p>${r.estimate===null?'Needs positive capacity and three consecutive reported nights.':'Planning estimate only. No free places are inferred.'}</p></div>
   <table class="daily"><thead><tr><th>Date</th><th>Day</th><th>Night</th></tr></thead><tbody>
   ${days.map((d,i)=>`<tr><td>${dateLabel(d)}${state.imports.find(x=>x.date===d&&x.values[id])?' · Local input':''}</td><td>${fmt(r.counts[i*2])}</td><td>${fmt(r.counts[i*2+1])}</td></tr>`).join('')}</tbody></table>
   <small>— means no count was reported. Confirm the site and eligibility with staff before recording availability.</small>
   ${r.capacity?'<button class="primary" id="siteConfirm">Record direct check</button>':''}`)
  if($('#siteConfirm'))$('#siteConfirm').onclick=()=>confirmReport(id)
 }
 function confirmReport(id,returnToCase){
  const r=rows.find(x=>x.id===id)??byId(id)
  if(!r)return toast('Open Reports first')
  const prior=byId(id)
  const pin=rows.find(s=>s.id===id)?.pin
  const held=state.requests.filter(x=>x.shelter===id).reduce((sum,x)=>sum+x.people,0)
  modal('Record direct check',`<h3>NS ${r.id} · ${esc(r.name)}</h3>
   <p>${held} places already held or occupied locally. Confirm that the site accepts referrals for this desk. Check any population restrictions with staff.</p>
   <form id="siteReport"><label>How was intake confirmed?<select name="method" required><option value="">Choose a source</option><option>Phone</option><option>On site</option></select></label>
   <div class="repPair"><label>Minutes since check<input type="number" name="minutes" required min="0" max="29" step="1" placeholder="0–29"></label>
   <label>Free after holds<input type="number" name="free" required min="0" max="${r.capacity-held}" step="1" placeholder="0–${r.capacity-held}"></label></div>
   <label><input type="checkbox" name="closed"> Intake paused</label>
   <label><input type="checkbox" name="familySpace"> Family space confirmed</label>
   <label><input type="checkbox" name="stepFree"> Step-free entry confirmed</label>
   <details ${prior?.lat!=null?'open':''}><summary>Optional shelter pin</summary>${pin?'<p>Check the DUSIB map reference with staff before using it for distance.</p><button type="button" id="usePin">Use checked coordinates</button>':''}<div class="repPair">
   <label>Latitude<input type="number" step="any" min="28.38" max="28.91" name="lat" value="${prior?.lat??''}"></label>
   <label>Longitude<input type="number" step="any" min="76.81" max="77.36" name="lng" value="${prior?.lng??''}"></label></div>
   <small>Site coordinates only. A site without a pin earns no proximity points.</small></details>
   <label><input type="checkbox" required name="confirmed"> I checked these details directly with shelter staff.</label>
   <button class="primary">Save local report</button></form>`)
  const form=$('#siteReport'),f=form.elements
  if(pin)$('#usePin').onclick=()=>{f.lat.value=pin[0];f.lng.value=pin[1]}
  const openedAt=Date.now()
  f.closed.onchange=()=>{f.free.readOnly=f.closed.checked;if(f.closed.checked)f.free.value='0'}
  form.onsubmit=async e=>{
   e.preventDefault()
   const save=form.querySelector('.primary')
   save.disabled=true
   try{
    const observedAt=openedAt-Number(f.minutes.value)*60000
    await api('update',{shelter:id,revision:prior?.revision??0,free:Number(f.free.value),observedAt,method:f.method.value,
      closed:f.closed.checked,familySpace:f.familySpace.checked,stepFree:f.stepFree.checked,confirmed:f.confirmed.checked,
      lat:f.lat.value===''?null:Number(f.lat.value),lng:f.lng.value===''?null:Number(f.lng.value)})
    if(returnToCase){
     // Keep this modal in place while the same request is re-evaluated.
     await refresh()
     if(!dialog.open||!form.isConnected)return
     const pending=state.requests.some(r=>r.id===returnToCase.id&&r.state==='pending')
     dialog.close()
     location.hash='dispatch'
     if(pending)await returnToCase.reopen()
     else return toast('Check saved. The request has already changed.')
    }else{
     dialog.close();await refresh();location.hash='shelters'
    }
    toast('Saved locally · NS '+id)
   }catch(err){fail(err)}finally{save.disabled=false}
  }
 }
 function importCounts(feed=null){
  if(!catalog)return toast('Wait for the directory to load.')
  modal('Import daily counts',`<div id="fileInstructions"><p>Save the <a href="https://www.delhishelterboard.in/occupancy-report/" target="_blank" rel="noopener noreferrer">DUSIB occupancy report</a> as HTML, then select the saved page. Only codes and day/night counts are imported. The table must match the directory and published totals.</p><p>Or choose a CSV with the header <b>date,code,day,night</b>. Use YYYY-MM-DD and leave missing counts empty. No identifying information.</p></div>
   <p>Start at ${days.at(-1)} or a newer date. Published counts and previous imports cannot be overwritten. The shift keeps the latest seven imported dates. Availability stays unchanged.</p>
   <form id="csvForm"><label>Occupancy file<input id="csvPick" type="file" accept=".csv,text/csv,.html,.htm,text/html" required></label><label id="htmlDays" hidden>Report date<select id="dateChoice"></select></label><div role="status" id="preview"></div>
   <button class="primary" id="importSave" disabled>Import counts</button></form>`)
  const pick=$('#csvPick'),save=$('#importSave'),preview=$('#preview'),rev=state.reportRevision
  let parsed=null
  if(Array.isArray(feed)){$('#fileInstructions').textContent='Review the validated public board before appending counts. The source may have only partial coverage.';pick.required=false;pick.closest('label').hidden=true}
  pick.onchange=async()=>{
   parsed=null;save.disabled=true;preview.textContent='';$('#error').textContent=''
   $('#htmlDays').hidden=true
   const file=pick.files[0]
   if(!file&&!Array.isArray(feed))return
   try{
    let records=feed,isBoard=true
    if(file){
     isBoard=/\.html?$/i.test(file.name)
     if(file.size>(isBoard?8388608:65536))throw Error('Maximum file size is 8 MiB for HTML or 64 KiB for CSV.')
     const raw=await file.text()
     if(file!==pick.files[0])return
     records=isBoard?readBoardFile(raw,catalog):[parseCSV(raw)]
    }
    const choices=records.filter(x=>x.date>=days.at(-1)&&x.rows.length)
    if(!choices.length)throw Error('No reports on or after '+days.at(-1)+'.')
    const select=$('#dateChoice')
    select.replaceChildren(...choices.map(x=>new Option(x.date,x.date)))
    if(Array.isArray(feed))select.value=choices.at(-1).date
    $('#htmlDays').hidden=!isBoard
    select.onchange=()=>{
     const next=choices.find(x=>x.date===select.value)
     const active=days.at(-1)===next.date
     const fresh=[]
     parsed=null;save.disabled=true;$('#error').textContent=''
     for(const [id,a,b] of next.rows){
      const row=rows.find(r=>r.id===id)
      if(!row){preview.textContent='Unknown NS code '+id;return}
      const prior=active?row.counts.slice(-2):[null,null]
      if([a,b].some((v,k)=>v!==null&&prior[k]!==null&&prior[k]!==v)){preview.textContent='Existing counts differ at NS '+id+'. Import blocked.';return}
      if([a,b].some((v,k)=>v!==null&&prior[k]===null))fresh.push([id,a,b])
     }
     preview.textContent=fresh.length?next.date+' / '+fresh.length+' sites with new counts. Source will be marked as local input.':'No new counts for this date.'
     if(fresh.length){parsed={date:next.date,rows:fresh};save.disabled=false}
    }
    select.onchange()
   }catch(err){fail(err)}
  }
  if(Array.isArray(feed))pick.onchange()
  $('#csvForm').onsubmit=async e=>{
   e.preventDefault()
   if(!parsed)return
   save.disabled=true
   try{await api('observations',{...parsed,revision:rev});dialog.close();await refresh();toast('Counts imported. Availability unchanged.')}
   catch(err){fail(err)}finally{save.disabled=false}
  }
 }
 function download(){
  const k=selected*2+period
  const values=listing(filtered(),k).map(r=>[days[selected],r.id,r.counts[selected*2]??'',r.counts[selected*2+1]??''].join(','))
  if(!values.length)return toast('No rows to export')
  const url=URL.createObjectURL(new Blob([['date,code,day,night',...values].join('\r\n')],{type:'text/csv'}))
  const link=document.createElement('a')
  link.href=url;link.download='FrostLink-'+days[selected]+'.csv';link.click()
  setTimeout(()=>URL.revokeObjectURL(url),1200)
 }
 function insights(){
  const root=$('#networkStats')
  if(!rows.length||root.dataset.revision===String(revision))return
  root.hidden=false
  root.dataset.revision=String(revision)
  const zones=[...each(rows.map(r=>r.district)),'_']
  const all=summarize(rows,13)
  const formatChange=val=>val.paired?(val.change>0?'+':'')+fmt(val.change):'&mdash;'
  const value=val=>val.reported?fmt(val.total):'&mdash;'
  const groups=zones.map(zone=>{
   const records=rows.filter(r=>(r.district||'_')===zone)
   return {zone,count:records.length,series:days.map((d,i)=>summarize(records,i*2+1))}
  }).sort((a,b)=>a.zone==='_'?1:b.zone==='_'?-1:b.series[6].total-a.series[6].total)
  root.innerHTML=`<article class="panel historyGrid">
   <div class="row spread gh"><div><h2>Night occupancy by district</h2>
    <p>${state.imports.length?'Includes local counts':'DUSIB'} &middot; ${dateLabel(days[0])} &ndash; ${dateLabel(days[6])}. Select a count to open the map.</p></div>
    <div class="coverageKey">Reporting rate <span>0%</span><i></i><span>100%</span></div>
   </div>
   <div class="districtRow matrixHeader"><span>District</span>${days.map(d=>`<span>${d.slice(-2)}</span>`).join('')}<span>Matched change</span></div>
   ${groups.map(({zone,count,series},j)=>{
    const name=zone==='_'?'Unmatched':esc(zone),latest=series[6]
    return `<div class="districtRow" style="--ix:${j}"><strong>${name}</strong>${series.map((v,i)=>{
     const hint=name+', '+dateLabel(days[i])+', '+(v.reported?fmt(v.total)+' occupants':'no counts')+', '+v.reported+' of '+count+' sites reported'
     return `<button class="heat${Math.floor(v.reported/count*5)}" data-region="${esc(zone)}" data-night="${i}" title="${hint}" aria-label="${hint}">${value(v)}</button>`
    }).join('')}<span title="${latest.paired} sites reported both nights">${formatChange(latest)}</span></div>`
   }).join('')}
   <div class="districtRow wholeCity"><strong>All Delhi</strong>${days.map((_,i)=>`<span>${value(summarize(rows,i*2+1))}</span>`).join('')}<span>${formatChange(all)}</span></div>
   <p>Each cell counts people. Darker cells indicate more complete reporting. ${all.paired?'Across '+all.paired+' sites reporting both final nights, the total changed by '+formatChange(all)+'.':'No sites reported on both final nights.'} A dash means no report.</p>
  </article><h2 class="shiftTitle">Local shift</h2>`
  root.onclick=e=>{
   const cell=e.target.closest('button[data-region]')
   if(!cell)return
   for(const selector of ['#repSearch','#repType','#repState'])$(selector).value=''
   $('#repDistrict').value=cell.dataset.region
   selected=Number(cell.dataset.night);period=1;offset=0
   location.hash='reports'
  }
 }
 function show(area,day,slot,layer){
  pause()
  for(const sel of ['#repSearch','#repType'])$(sel).value=''
  $('#repDistrict').value=area
  $('#repState').value=layer==='full'?'high':layer==='missing'?'missing':''
  selected=day;period=slot;offset=0
  atlas.reset();paint()
 }
 return {render,pause,show,find,tour,insights,pins:()=>rows.filter(s=>s.pin),details,readBoardFile,confirm:confirmReport,distance,importCounts,project,parseCSV,summarize}
})()
if(typeof module!=='undefined')module.exports=reportTools

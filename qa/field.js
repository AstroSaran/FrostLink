// UI test build only. An isolated shift is created in the test build.
async function fieldSmoke(){
 const banner=document.createElement('div')
 document.body.prepend(banner)
 banner.style.cssText='padding:9px 4%;background:#083f45;color:white'
 const steps=[]
 const failures=[]
 const oldError=console.error
 console.error=(...args)=>{failures.push(String(args[0]));oldError(...args)}
 window.addEventListener('error',e=>failures.push(e.message))
 window.addEventListener('unhandledrejection',e=>failures.push(String(e.reason)))
 const wait=async fn=>{
  for(let i=0;i<120;i++){
   if(fn())return
   await new Promise(resolve=>setTimeout(resolve,50))
  }
  throw Error('Timeout. '+($('#error')?.textContent||''))
 }
 const click=async selector=>{
  await wait(()=>$(selector)&&!$(selector).disabled)
  $(selector).click()
 }
 const pass=label=>{steps.push(label);banner.textContent='Passed '+steps.join(' / ')}

 try{
  await wait(()=>state?.field&&$('#repGauge')?.textContent.includes('248'))
  if(state.requests.length||state.shelters.length||!$('#repValue').textContent.includes('5,164'))throw Error('Initial report mismatch')
  await wait(()=>$('#geoPanel')?.dataset.loaded==='Delhi'&&$('.geoDot'))
  if($('#advanced').hidden||!$('#pinCount').textContent.includes('164 of 383'))throw Error('Default map')
  if(document.documentElement.scrollWidth>innerWidth+2)throw Error('Network width '+document.documentElement.scrollWidth)
  await click('#geoPlus')
  await click('#geoReset')
  await click('#geoFull')
  if(!$('#geoPanel').classList.contains('geoFull'))throw Error('Expand map')
  await click('#geoFull')
  await click('[data-cart="density"]')
  if(!$('#mapKey').textContent.includes('Density'))throw Error('Density')
  await click('[data-cart="sites"]')
  await click('#walkCity')
  if(!$('#walkStep').textContent.startsWith('DELHI'))throw Error('Delhi tour')
  await click('#walkClose')
  pass('Street map, zoom, guided tour and density')
  location.hash='home'
  await wait(()=>!$('#front').hidden)
  if($('#front').hidden||$('#frontPeople').textContent!=='5,164')throw Error('Home figures')
  if(document.documentElement.scrollWidth>innerWidth+2)throw Error('Home width')
  const film=$('#nightMovie')
  if(!film.muted||!film.loop||!film.playsInline)throw Error('Movie options')
  if(film.paused)await click('#frontMotion')
  await wait(()=>film.currentTime>0&&film.videoWidth===1600)
  await click('#frontMotion')
  if(!film.paused)throw Error('Movie pause')
  await click('#frontMotion')
  await wait(()=>!film.paused)
  await studioSmoke({click,wait,pass})
  await click('#aboutReports')
  await wait(()=>dialog.open)
  dialog.close()
  location.hash=$('#exploreMap').hash
  await wait(()=>$('#front').hidden&&$('#reports').offsetWidth)
  const titleBottom=$('#title').getBoundingClientRect().bottom
  const actionTop=$('.heading .buttons').getBoundingClientRect().top
  if(innerWidth<=740&&actionTop<titleBottom)throw Error('Actions overlap the heading')
  pass('Clean field and video')
  const check=(v,msg)=>{if(!v)throw Error(msg)}
  check(document.querySelectorAll('.atlasDot').length===164&&document.querySelectorAll('.mapLabel').length===11,'Map geometry')
  await click('#zoneMode')
  check($('#atlas').classList.contains('byDistrict'),'No district mode')
  const central=$('.mapLabel[data-zone="Central"] rect')
  central.dispatchEvent(new MouseEvent('click',{bubbles:true}))
  check($('#repDistrict').value==='Central'&&$('#repValue').textContent.includes('943'),'Central totals')
  central.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))
  check($('#repDistrict').value===''&&$('#repValue').textContent.includes('5,164'),'Keyboard restore')
  await click('#pinMode')
  await click('#atlasIn')
  check($('#atlas').classList.contains('magnified'),'Zoom')
  await click('#atlasFit')
  await click('#atlasExpand')
  check($('#atlas').classList.contains('expanded'),'Expanded map')
  await click('#atlasExpand')
  await click('#weekPlay')
  check($('#repValue').textContent.includes('4,801'),'Timeline')
  await click('#weekPlay')
  await click('[data-frame="6"]')
  check($('#repValue').textContent.includes('5,164'),'Seek')
  await click('[data-day="5"]')
  check($('#repValue').textContent.includes('6,933'),'Scrub')
  await click('#guide')
  await click('#tourToggle')
  await click('#tourNext')
  check($('#repValue').textContent.includes('4,801')&&$('#tourDock').dataset.step==='1','Guided playback')
  await click('#tourExit')
  check($('#tourDock').hidden&&$('#repValue').textContent.includes('6,933'),'Tour restore')
  await click('[data-frame="6"]')
  await click('#quickFind')
  $('#quickQuery').value='NS 003'
  $('#quickQuery').dispatchEvent(new Event('input'))
  await click('[data-quick="003"]')
  check($('#modalTitle').textContent.includes('Kabool Nagar'),'Quick search')
  dialog.close()
  pass('Atlas, replay, tour and search')
  // srcdoc links resolve against the parent. Drive this iframe's own hash.
  location.hash=$('nav a[href="#shelters"]').hash
  await wait(()=>page()==='shelters'&&$('#reportTitle').textContent.includes('Public records'))
  check($('#repSearch').offsetWidth>0&&$('.repCharts').offsetWidth===0&&$('#reportTitle').textContent.includes('383'),'Public directory')
  location.hash=$('#monitorNav').hash
  await wait(()=>page()==='reports'&&$('.repCharts').offsetWidth>0)
  location.hash='insights'
  await wait(()=>!$('#insights').hidden&&$('#networkStats button'))
  check(document.querySelectorAll('#networkStats button').length===84&&$('.wholeCity').textContent.includes('5,164')&&$('.wholeCity').textContent.includes('-89'),'Coverage calculation')
  check(document.documentElement.scrollWidth<=innerWidth+2,'Insights width')
  await click('button[data-region="Central"][data-night="6"]')
  await wait(()=>!$('#reports').hidden&&$('#repValue').textContent.includes('943'))
  await click('#repClear')
  pass('Directory and district analysis')
  await click('#rDay')
  if(!$('#repValue').textContent.includes('2,893'))throw Error('Day report mismatch')
  await click('#rNight')
  await click('[data-filter="missing"]')
  if(!$('#reportTitle').textContent.includes('135'))throw Error('Missing report count')
  await click('#repClear')
  await click('.report-only')
  const transfer=new DataTransfer()
  transfer.items.add(new File(['date,code,day,night\n2026-12-18,001,0,1'],'test.csv',{type:'text/csv'}))
  $('#csvPick').files=transfer.files
  $('#csvPick').dispatchEvent(new Event('change'))
  await click('#importSave')
  await wait(()=>state.reportRevision===1&&!dialog.open)
  if(state.shelters.length||!$('#repValue').textContent.includes('5,165'))throw Error('Import changed availability or did not apply')
  pass('Filters and import')
  $('#repSearch').value='NS 003'
  $('#repSearch').dispatchEvent(new Event('input'))
  await click('[data-site="003"]')
  if(!$('.outlook').textContent.includes('15 people'))throw Error('Model inference')
  pass('Estimate')
  await click('[data-do="locate"]')
  await wait(()=>!$('#dispatch').hidden&&$('.leaflet-popup-content')?.textContent.includes('NS 003'))
  if(document.querySelectorAll('#map path.leaflet-interactive').length!==164)throw Error('Reference markers')
  location.hash='reports'
  await wait(()=>!$('#reports').hidden)
  await click('[data-site="003"]')
  check(document.querySelectorAll('#map path.fieldOutline').length===11,'District outlines')
  await wait(()=>$('#map.mappedStreets canvas.leaflet-tile'))
  pass('District and street maps')
  await click('#siteConfirm')
  const f=$('#siteReport').elements
  f.method.value='Phone';f.minutes.value='1';f.free.value='2'
  if(f.lat.value||f.lng.value)throw Error('Unconfirmed coordinates')
  await click('#siteReport summary')
  await click('#usePin')
  if(+f.lat.value!==28.677304||+f.lng.value!==77.289406)throw Error('Reversed location')
  if($('#siteReport').checkValidity())throw Error('Missing attestation')
  f.confirmed.checked=true;f.stepFree.checked=true
  await click('#siteReport .primary')
  await wait(()=>!$('#shelters').hidden&&state.shelters[0]?.free===2)
  pass('Direct check')
  await click('.buttons [data-do="new"]')
  $('textarea').value='Two people near Red Fort, step-free entry'
  await click('#parse')
  await wait(()=>!$('#prediction').hidden)
  await click('#newCase .primary')
  await wait(()=>$('#modalTitle').textContent==='Shelter matches')
  await click('[data-do="reserve"][data-id="003"]')
  await wait(()=>$('#error').textContent.includes('Confirm staff acceptance'))
  if(state.shelters[0].free!==2)throw Error('Hold without acceptance')
  await click('dialog .acceptCheck input')
  await click('[data-do="reserve"][data-id="003"]')
  await wait(()=>state.requests[0]?.state==='reserved'&&!dialog.open)
  if(state.shelters[0].free!==0)throw Error('Wrong remaining places')
  pass('Local hold')
  location.hash='teams'
  await wait(()=>!$('#teams').hidden)
  await click('#teams [data-do="case"]')
  await click('[data-do="arrive"]')
  await wait(()=>state.requests[0]?.state==='arrived')
  const fresh=await api('state')
  if(fresh.requests[0]?.state!=='arrived'||fresh.imports.length!==1||fresh.shelters[0]?.free!==0)throw Error('Storage readback')
  pass('Check-in and storage')
  await followupSmoke({click,wait,pass})
  const latestDay=portableBoard.days.filter(r=>r.rows.length).at(-1)
  if(latestDay.date>state.imports.at(-1).date){
   const inventory=state.shelters.map(r=>[r.id,r.free,r.verified])
   location.hash='advanced'
   await wait(()=>!$('#advanced').hidden)
   await click('[data-city="Delhi"]')
   await click('#inspectBoard')
   await wait(()=>!$('#importSave').disabled)
   if($('#dateChoice').value!==latestDay.date)throw Error('Newest report not selected')
   await click('#importSave')
   await wait(()=>state.imports.at(-1).date===latestDay.date&&!dialog.open)
   const stored=await api('state')
   if(Object.keys(stored.imports.at(-1).values).length!==latestDay.rows.length)throw Error('Missing site rows')
   if(JSON.stringify(stored.shelters.map(r=>[r.id,r.free,r.verified]))!==JSON.stringify(inventory))throw Error('Import changed staff checks')
   pass('Public counts imported with availability preserved')
  }
  location.hash='reports'
  await wait(()=>!$('#reports').hidden)
  if(failures.length)throw Error(failures.join('/'))
  document.title='PASS - FrostLink field tests'
 }catch(e){
  banner.textContent+=' | FAILED '+e.message
  document.title='FAIL after '+steps.at(-1)
  console.error(e)
 }
}
fieldSmoke()

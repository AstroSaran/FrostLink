// UI test build only. An isolated shift is created in the test build.
async function smoke(){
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
 const row=()=>state.requests.find(r=>r.id===4)
 const open=async()=>{await click('#teams [data-do="case"][data-id="4"]');await wait(()=>dialog.open)}
 try{
  await wait(()=>state&&$('#requests article'))
  pass('Start')
  location.hash='insights'
  await click('[data-do="stress"]')
  await wait(()=>dialog.textContent.includes('redirected'))
  dialog.close()
  location.hash='dispatch'
  await wait(()=>!$('#dispatch').hidden)
  $('#filter').value='Limited'
  $('#filter').dispatchEvent(new Event('change'))
  if(document.querySelectorAll('.marker').length!==1)throw Error('Filter mismatch')
  $('#filter').value=''
  $('#filter').dispatchEvent(new Event('change'))
  pass('Analytics and map')
  await click('[data-do="plan"]')
  await click('#reservePlan')
  await wait(()=>!dialog.open&&state.requests.filter(r=>r.state==='reserved').length===4)
  pass('Group booking')
  location.hash='teams'
  await open()
  $('#crew').value='North'
  $('#crew').dispatchEvent(new Event('change'))
  await click('[data-do="assign"]')
  await wait(()=>row().crew==='North')
  pass('Assignment')
  await open()
  await click('[data-do="pickup"]')
  await wait(()=>row().moving)
  pass('Pickup')
  const original=row().shelter
  location.hash='shelters'
  await click('#shelters [data-id="'+original+'"]')
  await click('[name="closed"]')
  await click('#update .primary')
  await wait(()=>!$('#alerts').hidden)
  pass('Closure')
  location.hash='teams'
  await open()
  await click('[data-do="transfer"]')
  await click('[data-do="reroute"]')
  await wait(()=>row().shelter!==original&&row().moving)
  pass('Transfer')
  await open()
  await click('[data-do="arrive"]')
  await wait(()=>row().state==='arrived')
  location.hash='dispatch'
  await wait(()=>!$('#dispatch').hidden)
  await click('#requests [data-do="case"][data-id="4"]')
  await click('[data-do="depart"]')
  await wait(()=>row().state==='completed')
  pass('Check-in and checkout')
  await click('.buttons [data-do="test"]')
  await click('[data-do="race"]')
  await wait(()=>$('#results').textContent.includes('Passed'))
  dialog.close()
  pass('Conflict test')
  await click('.buttons [data-do="new"]')
  $('textarea').value='Two people near Red Fort, step-free entry'
  await click('#compareModels')
  await wait(()=>!$('#comparison').hidden)
  if(!$('#comparison').textContent.includes('GPU-trained')||$('#newCase').elements.place.value!=='')throw Error('Comparison modified form')
  pass('GPU comparison')
  await click('#parse')
  await wait(()=>!$('#prediction').hidden)
  if($('#newCase').elements.people.value!=='2'||!$('#newCase').elements.accessible.checked)throw Error('Form mismatch')
  await click('#newCase .primary')
  await wait(()=>$('#modalTitle').textContent==='Shelter matches')
  dialog.close()
  pass('Intake')
  location.hash='activity'
  await wait(()=>$('#activity').textContent.includes('checked out'))
  pass('History')
  location.hash='teams'
  if(failures.length)throw Error(failures.join('/'))
  document.title='PASS - FrostLink browser tests'
 }catch(e){
  banner.textContent+=' | FAILED '+e.message
  document.title='FAIL after '+steps.at(-1)
  console.error(e)
 }
}
smoke()

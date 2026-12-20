// The video has no audio. Respect system preferences, visibility and a manual pause.
function startNightScene($,icon,startTour){
 const video=$('#nightMovie'),front=$('#front'),keys=[$('#frontMotion'),$('#deskMotion')]
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let stopped=reduce.matches,queued=false,broken=false
 const paint=()=>{
  const playing=!video.paused&&!broken
  for(const b of keys){
   const copy=broken?'Retry background video':playing?'Pause background video':'Play background video'
   b.title=copy;b.setAttribute('aria-label',copy)
   b.innerHTML=icon(playing?'pause':'play')+(b===keys[1]?'<span>'+(broken?'Retry video':playing?'Pause video':'Play video')+'</span>':'')
  }
  document.body.classList.toggle('moving',playing)
 }
 const sync=()=>{
  if(document.hidden||stopped){video.pause();paint();return}
  video.play().catch(()=>paint())
 }
 video.muted=true
 video.addEventListener('play',paint)
 video.addEventListener('pause',paint)
 video.addEventListener('error',()=>{broken=true;paint()})
 video.addEventListener('playing',()=>{broken=false;paint()})
 keys.forEach(b=>b.onclick=()=>{
  stopped=!video.paused&&!broken
  if(broken){broken=false;video.load()}
  sync()
 })
 reduce.addEventListener('change',()=>{stopped=reduce.matches;sync()})
 document.addEventListener('visibilitychange',sync)
 $('#frontBrand').insertAdjacentHTML('afterbegin',$('.brand svg').outerHTML.replaceAll('branch','crystal'))
 $('#frontTour').onclick=()=>{queued=true;location.hash='reports'}
 $('#aboutReports').onclick=()=>{if($('#method'))$('#method').click();else location.hash='reports'}
 function page(home,section){
  const was=!front.hidden
  front.hidden=!home
  document.body.classList.toggle('cover',home)
  if(was!==home){
   document.title=home?'FrostLink | Delhi winter shelters':'FrostLink | Shelter desk'
   if(home){window.scrollTo(0,0);if(location.hash==='#home')$('#front h1').focus({preventScroll:true})}
   if(was&&!home){
    $('#title').tabIndex=-1
    $('#title').focus({preventScroll:true})
   }
  }
  if(queued&&section==='reports'&&!home){
   queued=false
   requestAnimationFrame(()=>{if(location.hash==='#reports')startTour()})
  }
 }
 paint();sync()
 return {page}
}

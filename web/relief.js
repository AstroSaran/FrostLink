// Orthographic projection of the historical district boundaries.
// Pillars use published site coordinates. The grid and compass are decorative.
function createRelief(root,regions,{pick,open,describe}){
 const land=root.querySelector('#land'),lights=root.querySelector('#lights'),tip=root.querySelector('#mapTip')
 const g=land.getContext('2d'),ctx=lights.getContext('2d')
 const fix=(x,min,max)=>Math.max(min,Math.min(max,x))
 const tau=2*Math.PI
 const center={North:[77.108,28.794],'North West':[77.024,28.741],West:[77.05,28.648],'South West':[76.974,28.584],
  'New Delhi':[77.148,28.566],'North East':[77.262,28.726],Central:[77.197,28.695],Shahdara:[77.296,28.681],
  East:[77.299,28.621],'South East':[77.276,28.555],South:[77.18,28.483]}
 let angle=-.17,tilt=.74,w=0,h=0,s=0,dx=0,dy=0,ratio=1,zoom=1,drag,hover='',view,paths=[],points=[],frame=0,t0=0,prev=0
 let entrance=0
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const pos=(lng,lat)=>{
  const x=(lng-77.101)*1.83,y=(28.644-lat)*2.09,a=Math.cos(angle),b=Math.sin(angle)
  return [w*.5+s*(x*a-y*b)+dx,h*.526+s*(x*b+y*a)*tilt+dy]
 }
 const format=n=>n==null?'—':n.toLocaleString('en-IN')
 function stroke(c,pts,color,line=1){
  c.beginPath()
  pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  c.strokeStyle=color;c.lineWidth=line;c.stroke()
 }
 function circle(c,x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill()
 }
 function oval(c,r,color,thickness=1){
  c.beginPath();c.ellipse(w*.5,h*.526,r,r*tilt,0,0,tau)
  c.lineWidth=thickness;c.strokeStyle=color;c.stroke()
 }
 function labels(){
  const chosen=view.area&&view.area!=='_'?view.area:''
  const anchored=hover||chosen
  const items=anchored?[anchored]:['North West','Central','South East']
  if(!anchored&&w<440)items.splice(2,1)
  const existing=root.querySelectorAll('.flag')
  for(const [i,button] of existing.entries()){
   const name=items[i]
   if(!name||zoom>1.1&&!anchored){button.hidden=true;continue}
   const [x,y]=pos(...center[name]),stat=view.groups[name]
   const onRight=anchored?x>w/2:i===1
   if(x<6||x>w-6||y<3||y>h-4){button.hidden=true;continue}
   const value=view.layer==='missing'?stat.missing:view.layer==='full'?stat.full:stat.total
   const txt=name+' · '+format(value)
   if(button.textContent!==txt){button.querySelector('span').textContent=name+' · ';button.querySelector('b').textContent=format(value)}
   button.hidden=false;button.dataset.district=name;button.setAttribute('aria-pressed',name===chosen)
   const width=button.offsetWidth,height=button.offsetHeight
   const edge=onRight?w-width-4:4
   const top=fix(y+(anchored?-52:i===0?-56:i===1?-48:25)-height/2,7,h-height-10)
   button.style.left=edge+'px';button.style.top=top+'px'
   const end=onRight?edge:edge+width,yy=top+height/2
   stroke(g,[[x,y],[(x+end)*.5,yy],[end,yy]],'#adf5ff95',.95)
   circle(g,x,y,2.3,'#ebffff')
  }
 }
 function paint(){
  if(!view||!w||!h)return
  s=Math.min(w*.86,h*1.12)*zoom
  g.clearRect(0,0,w,h)
  g.save()
  g.translate(dx,dy)
  const r=s*.572
  oval(g,r*1.085,'#afefff22')
  g.setLineDash([2,6]);oval(g,r*.79,'#85e3ff44');g.setLineDash([])
  oval(g,r,'#83e3ee57')
  for(let i=0;i<180;i++){
   const a=(i/180)*tau+angle,b=i%15===0?10:i%5===0?6:2.5
   const p=t=>[w*.5+Math.sin(a)*t,h*.526-Math.cos(a)*t*tilt]
   stroke(g,[p(r+2),p(r+b+2)],i%15?'#98e5ff64':'#cefffdbb',i%15?1:1.6)
   if(i%45===0){
    const [x,y]=p(r+23)
    g.fillStyle='#c2ecf7';g.font='bold 10px Segoe UI';g.textAlign='center';g.fillText(['N','E','S','W'][i/45],x,y+3)
   }
  }
  g.restore()
  paths=Object.entries(regions).map(([name,pts])=>{
   const path=new Path2D()
   pts.forEach((pair,i)=>i?path.lineTo(...pos(...pair)):path.moveTo(...pos(...pair)))
   path.closePath()
   return {path,name}
  })
  const slab=new Path2D()
  for(const {path} of paths)slab.addPath(path)
  const depth=Math.min(18,s*.035)
  g.save()
  g.shadowBlur=26;g.shadowColor='#08cfffaa';g.shadowOffsetY=6
  g.fillStyle='#063a5c';g.fill(slab)
  g.restore()
  for(let j=depth;j>0;j-=1){
   g.save();g.translate(0,j);g.lineWidth=1
   g.fillStyle='#072544';g.strokeStyle=j>depth-1?'#6fdcf9aa':j%4<1?'#278aa5':'#0a415e'
   g.fill(slab);g.stroke(slab);g.restore()
  }
  const layer=view.layer
  for(const {name,path} of paths){
   const focused=hover===name||view.area===name
   const stat=view.groups[name]
   const value=layer==='missing'?stat.missing:layer==='full'?stat.full:stat.total
   const power=Math.sqrt((value||0)/Math.max(1,view.peak))
   const hue=layer==='missing'?29:layer==='full'?345:196
   const shade=focused?37:13+power*12
   const grad=g.createLinearGradient(0,h*.12,w*.85,h*.88)
   grad.addColorStop(0,'hsl('+hue+' 72% '+(shade+10)+'%)')
   grad.addColorStop(1,'hsl('+(hue+15)+' 82% '+(shade-4)+'%)')
   g.fillStyle=grad;g.fill(path)
  }
  g.save();g.clip(slab)
  g.translate(w/2+dx,h*.526+dy);g.scale(1,tilt);g.rotate(angle)
  const step=s/28
  for(let i=-22;i<=22;i++){
   const offset=i*step
   stroke(g,[[offset,-s],[offset,s]],'#9af8ff2b',.6)
   stroke(g,[[-s,offset],[s,offset]],'#9af8ff2b',.6)
   for(let j=-20;j<=20;j++){
    g.fillStyle='#a6eeff75';g.fillRect(offset-.6,j*step-.6,1.2,1.2)
   }
  }
  g.restore()
  for(const {name,path} of paths){
   const focus=hover===name||view.area===name
   g.strokeStyle=focus?'#e8ffff':layer==='all'?'#7fdef8b0':'#fff6e1b5'
   g.lineWidth=focus?2:1.1;g.stroke(path)
  }
  points=view.sites.map((row,i)=>{
   const [x,y]=pos(row.pin[1],row.pin[0]),v=row.counts[view.k]
   const high=row.capacity>0&&v!=null&&v>=row.capacity
   const visible=(!view.area||view.area===row.district)&&(layer==='all'||(layer==='missing'?v==null:high))
   const color=v==null?'255,180,87':high?'255,125,154':'96,255,230'
   const height=visible?(v==null?6:2+Math.sqrt(v)*Math.min(6.2,s/94)):0
   return {x,y,color,height,row,v,i,visible}
  }).sort((p,q)=>p.y-q.y)
  for(const p of points){
   const {x,y,color,visible}=p
   if(!visible){circle(g,x,y,1.5,'#e1f3ff49');continue}
   const halo=g.createRadialGradient(x,y,0,x,y,10)
   halo.addColorStop(0,'rgba('+color+',.37)');halo.addColorStop(1,'rgba('+color+',0)')
   circle(g,x,y,10,halo)
   g.beginPath();g.ellipse(x,y,3.2,1.9,0,0,tau);g.strokeStyle='rgba('+color+',.8)';g.stroke()
  }
  labels();schedule()
 }
 function schedule(){
  if(!frame&&view&&!root.closest('[hidden]')&&!document.hidden)frame=requestAnimationFrame(draw)
 }
 function draw(t){
  frame=0
  if(!w||!h||!view||document.hidden||root.closest('[hidden]')||!root.offsetWidth)return
  const motion=!reduce.matches&&document.body.classList.contains('moving')
  if(motion)schedule()
  if(motion&&t-prev<32)return
  prev=t
  const pct=motion?Math.min(1,(t-t0)/570):1
  ctx.clearRect(0,0,w,h)
  for(const p of points){
   if(!p.visible)continue
   const {x,y,height,color,v,i}=p,peak=y-height*(1-(1-pct)**3)
   p.top=peak
   const beam='rgba('+color+','
   stroke(ctx,[[x,y],[x,peak]],beam+'.13)',4)
   stroke(ctx,[[x,y],[x,peak]],beam+'.89)',1.35)
   if(motion&&height>12){
    const a=(t/2100+i*.212)%1
    const yy=y+(peak-y)*a
    stroke(ctx,[[x,yy],[x,yy-3]],'#fff',1.65)
   }
   const rad=v==null?2.2:Math.min(3.6,1.55+Math.sqrt(v)*.16)
   circle(ctx,x,peak,rad*1.9,beam+'.18)')
   circle(ctx,x,peak,rad,beam+'1)')
   if(v!=null)circle(ctx,x,peak,rad*.52,'white')
   if(motion&&height>28&&i%4===0){
    const a=(t/2700+i*.317)%1
    ctx.beginPath();ctx.ellipse(x,y,18*a,11*a,0,0,tau)
    ctx.lineWidth=1;ctx.strokeStyle=beam+(1-a)+')';ctx.stroke()
   }
  }
 }
 function resize(){
  if(!root.offsetWidth)return
  w=root.clientWidth;h=root.clientHeight;ratio=Math.min(2,devicePixelRatio||1)
  for(const el of [land,lights]){
   el.width=Math.round(w*ratio);el.height=Math.round(h*ratio)
   el.getContext('2d').setTransform(ratio,0,0,ratio,0,0)
  }
  paint()
 }
 const coords=e=>{const rect=lights.getBoundingClientRect();return [e.clientX-rect.left,e.clientY-rect.top]}
 function hit(x,y){
  const pin=points.filter(p=>p.visible&&Math.hypot(x-p.x,y-(p.top??p.y))<7).sort((p,q)=>Math.hypot(x-p.x,y-p.top)-Math.hypot(x-q.x,y-q.top))[0]
  const zone=paths.find(p=>g.isPointInPath(p.path,x*ratio,y*ratio))
  return {pin,area:pin?.row.district||zone?.name||''}
 }
 function reset(){angle=-.17;tilt=.74;zoom=1;dx=dy=0;hover='';tip.hidden=true;paint()}
 function changeZoom(dir){
  zoom=fix(zoom*dir,1,2.5);dx=dy=0;tip.hidden=true;paint()
  root.querySelector('#groundOut').disabled=zoom<=1
  root.querySelector('#groundIn').disabled=zoom>=2.5
 }
 function spin(a,b){
  angle=(angle+a)%tau;tilt=fix(tilt+b,.45,.95);paint()
 }
 lights.onpointerdown=e=>{
  if(e.button!==0)return
  const [x,y]=coords(e)
  lights.setPointerCapture(e.pointerId)
  drag={x,y,angle,tilt,moved:false,pan:e.shiftKey,dx,dy};tip.hidden=true
 }
 lights.onpointermove=e=>{
  const [x,y]=coords(e)
  if(drag){
   const a=x-drag.x,b=y-drag.y
   if(!drag.moved&&Math.hypot(a,b)<4)return
   drag.moved=true;hover=''
   if(drag.pan){dx=fix(drag.dx+a,-w*.4,w*.4);dy=fix(drag.dy+b,-h*.4,h*.4);paint()}
   else {angle=drag.angle;tilt=drag.tilt;spin(a*.009,b*.0025)}
   return
  }
  if(!view||e.pointerType==='touch')return
  const {area,pin}=hit(x,y)
  if(hover!==area){hover=area;paint()}
  lights.style.cursor=area?'pointer':'grab'
  tip.hidden=!pin
  if(pin){
   tip.textContent='NS '+pin.row.id+' · '+pin.row.name+' · '+(pin.v==null?'Missing':format(pin.v)+' recorded')
   tip.style.left=fix(x-tip.offsetWidth/2,2,w-tip.offsetWidth-2)+'px'
   tip.style.top=(y>85?y-tip.offsetHeight-14:y+15)+'px'
  }
 }
 lights.onpointerup=e=>{
  const still=drag&&!drag.moved
  drag=null
  if(still&&view){
   const {area,pin}=hit(...coords(e))
   hover='';tip.hidden=true
   if(pin)open(pin.row.id)
   else if(area)pick(area)
   else paint()
  }
 }
 lights.onpointerleave=()=>{if(!drag&&hover){hover='';paint()}tip.hidden=true}
 lights.onlostpointercapture=lights.onpointercancel=()=>{drag=null}
 lights.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','+','=','-'].includes(e.key))return
  e.preventDefault()
  if(e.key==='Home')root.querySelector('#groundHome').click()
  else if(e.key==='-'||e.key==='+'||e.key==='=')changeZoom(e.key==='-'?1/1.3:1.3)
  else spin(e.key==='ArrowLeft'?-.16:e.key==='ArrowRight'?.16:0,e.key==='ArrowUp'?-.06:e.key==='ArrowDown'?.06:0)
 }
 root.querySelector('#groundHome').onclick=()=>{reset();changeZoom(1)}
 root.querySelector('#groundIn').onclick=()=>changeZoom(1.3)
 root.querySelector('#groundOut').onclick=()=>changeZoom(1/1.3)
 root.querySelectorAll('.flag').forEach(b=>b.onclick=()=>{hover='';pick(b.dataset.district)})
 for(const event of ['pointerdown','keydown'])root.addEventListener(event,()=>cancelAnimationFrame(entrance),true)
 new ResizeObserver(resize).observe(root)
 document.addEventListener('visibilitychange',schedule)
 document.querySelector('#nightMovie').addEventListener('playing',schedule)
 reduce.addEventListener('change',schedule)
 return {update(next){
  const key=view?.k
  view=next
  if(key!==view.k)t0=performance.now()
  if(key===undefined&&!reduce.matches&&!window.portalTests&&!root.closest('[hidden]')){
   const start=t0
   function lift(t){
    if(drag||root.closest('[hidden]')||reduce.matches||document.hidden)return
    const pct=fix((t-start)/1080,0,1)
    angle=-.17-.54*(1-pct)**3
    tilt=.74-.28*(1-pct)**3
    paint()
    if(pct<1)entrance=requestAnimationFrame(lift)
   }
   entrance=requestAnimationFrame(lift)
  }
  lights.setAttribute('aria-label',describe(view))
  if(!w||!h)resize()
  else paint()
 },resize}
}

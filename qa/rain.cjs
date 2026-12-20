// Render a seamless camera-space rain, haze and reflection pass over a locked Delhi matte.
// node qa/rain.cjs path-to-ffmpeg path-to-matte.png web/delhi-night.mp4
const {spawn}=require('node:child_process'),{once}=require('node:events')
const [exe,matte,dest]=process.argv.slice(2)
const W=1600,H=900,F=24,T=12,tau=2*Math.PI
let seed=2701
const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const wrap=n=>n-Math.floor(n)
const lights=[[.957,.276,143],[.899,.439,83],[.876,.51,41],[.409,.491,79],[.492,.555,60],[.534,.59,43],[.928,.579,93]]
const drops=Array.from({length:2580},()=>{
 const depth=.2+rng()**2*2.85
 return {x:rng(),y:rng(),depth,fall:Math.round(22/(depth+.25)),gust:rng()*tau,tilt:.085+.04*rng()}
})
const spray=Array.from({length:420},()=>({x:rng(),y:rng()**1.4,t:rng(),n:12+Math.floor(9*rng())}))
const fog=Array.from({length:50},()=>({x:rng(),y:.45+rng()*.35,w:130+rng()*410,h:22+rng()*111,a:rng()*tau}))
const out=spawn(exe,['-nostdin','-hide_banner','-loglevel','error','-y','-loop','1','-framerate',String(F),'-i',matte,
 '-f','rawvideo','-pix_fmt','rgb24','-s',W+'x'+H,'-r',String(F),'-i','pipe:0','-filter_complex',
 '[0:v]scale=1600:900:flags=lanczos,setsar=1,format=gbrp[city];[1:v]format=gbrp[rain];[city][rain]blend=all_mode=screen:shortest=1,format=yuv420p[v]',
 '-map','[v]','-frames:v',String(F*T),'-an','-threads','4','-c:v','libx264','-preset','fast','-crf','20','-maxrate','1850k','-bufsize','2500k','-movflags','+faststart',dest],{windowsHide:true,stdio:['pipe','ignore','inherit']})
let frame
function add(x,y,r,g,b){
 if(x<0||y<0||x>=W||y>=H)return
 const i=3*(y*W+x)
 frame[i]=Math.min(255,frame[i]+r);frame[i+1]=Math.min(255,frame[i+1]+g);frame[i+2]=Math.min(255,frame[i+2]+b)
}
function glow(x,y,w,h,r,g,b){
 const left=Math.max(0,Math.floor(x-w)),right=Math.min(W,x+w)
 for(let j=Math.max(0,Math.floor(y-h));j<Math.min(H,y+h);j++){
  const s=1-((j-y)/h)**2
  for(let i=left;i<right;i++){
   const t=s-((i-x)/w)**2
   if(t>0){const k=t*t*t;add(i,j,r*k,g*k,b*k)}
  }
 }
}
async function run(){
 for(let n=0;n<F*T;n++){
  frame=Buffer.alloc(W*H*3)
  const t=n/(F*T),a=t*tau
  for(const cloud of fog){
   const k=1.3+1.15*Math.sin(a+cloud.a)
   glow(cloud.x*W+170*Math.cos(a+cloud.a),cloud.y*H+26*Math.sin(a+cloud.a),cloud.w,cloud.h,k*2,k*4.1,k*4.8)
  }
  for(const [x,y,w]of lights){
   const k=.75+.19*Math.sin(3*a+11*x)+.09*Math.sin(8*a+3*y)
   glow(x*W,y*H,w,w,88*k,50*k,16*k)
   for(let j=0;j<10;j++){
    const q=wrap(j*.1+t*3+x)
    glow(x*W+8*Math.sin(j*17+x),H*(.735+.27*q),18+q*40,2+4*q,46*Math.sin(q*3.14)*k,25*k*Math.sin(q*3.14),4)
   }
  }
  for(const p of drops){
   const z=p.depth,h=wrap(p.y+p.fall*t),y=h*(H+80)-40
   const x=wrap(p.x+t-Math.sin(a+p.gust)*.006)*(W+100)-50
   const len=1+6/z,light=1+2.1*Math.exp(-(((x-1430)/226)**2+((y-422)/234)**2))
   const strength=Math.min(105,(5+12/(z+.3))*light*(.78+.22*Math.cos(p.gust+a*3)))
   for(let j=0;j<len;j++){
    const xx=x+j*p.tilt,alpha=strength*Math.sin(Math.PI*(j+.35)/(len+.7)),left=xx-Math.floor(xx)
    const v=alpha*(1-left),w=alpha*left
    add(Math.floor(xx),Math.floor(y+j),v*.68,v*.89,v)
    add(Math.floor(xx)+1,Math.floor(y+j),w*.68,w*.89,w)
   }
  }
  for(const p of spray){
   const u=wrap(p.t+p.n*t)
   if(u>.49||p.x>.77+.3*p.y)continue
   const k=1-u*2,x=p.x*W,y=(.73+p.y*.27)*H,r=(.35+p.y)*Math.sqrt(u)*17
   for(let i=0;i<22;i++){
    const angle=i*tau/22
    add(Math.round(x+r*Math.cos(angle)),Math.round(y+.16*r*Math.sin(angle)),21*k,32*k,36*k)
   }
  }
  if(!out.stdin.write(frame))await once(out.stdin,'drain')
  if(n%72===0)console.log('Rendered '+n+' of '+F*T)
 }
 out.stdin.end()
 const [code]=await once(out,'exit')
 if(code!==0)throw Error('Video encoding failed')
}
run().catch(e=>{console.error(e.message);process.exitCode=1})

"""Build the offline, chapter-based product presentation from the team's local film."""
import base64, json, sys
from pathlib import Path
movie=Path(sys.argv[1])
field='Field' in movie.name
out=movie.with_name('FrostLink_Field_Presentation.html' if field else 'FrostLink_Presentation.html')
lines=[s for s in Path('docs/FIELD_SCRIPT.md' if field else 'docs/SCRIPT.md').read_text(encoding='utf8').splitlines() if s.startswith('00:')]
names=['The family room','Delhi dispatch desk','Multilingual intake','Model evaluation','Expired vacancy','AWS Cedar','Shelter ranking','Crew pickup','Intake paused','Protected transfer','Activity history','The last bed','Concurrent bookings','Planning the queue','Team Codezilla']
if field:names=['Reported coverage','Compare the same sites','Map references']+names
chapters=[]
for name,line in zip(names,lines):
    start,end,text=line.split(maxsplit=2)[0],line.split()[2],line.split(maxsplit=3)[3]
    h,m,s=map(int,start.split(':'))
    chapters.append(dict(name=name,time=h*3600+m*60+s,stamp=start[3:],text=text))
assert len(chapters)==len(names)==(18 if field else 15)
page="""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>FrostLink | Codezilla presentation</title>
<style>
*{box-sizing:border-box}body{margin:auto;background:#081e2d;color:#edf8fb;font:16px/1.5 'Segoe UI',sans-serif;max-width:1800px}
header,footer,.tools{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
header{padding:18px 4%;border-bottom:1px solid #274154;font-size:14px;color:#acd1d8}
header b{font-size:24px;letter-spacing:-.7px;color:white}header b span{color:#68e4c1;margin-right:8px}
main{display:grid;grid-template-columns:minmax(0,1fr) 255px;gap:26px;padding:2.5% 4%}
video{display:block;width:100%;aspect-ratio:16/9;background:#0c2b3f;border-radius:14px;outline:1px solid #2d475b}
button{font:inherit;background:#1a384a;color:white;border:1px solid #335367;padding:9px 15px;border-radius:8px;cursor:pointer}
button:hover,button:focus-visible{background:#275167;outline:2px solid #77ebce}button:disabled{opacity:.4}
#play{background:#8ae6ce;color:#0c2b3f;font-weight:650}
nav{max-height:75vh;overflow:auto;scrollbar-color:#355568 transparent}nav button{border:0;display:flex;gap:12px;background:none;padding:11px 10px;width:100%;font-size:14px;text-align:left;color:#bdcfdd}
nav button span{color:#80bbae;font-variant-numeric:tabular-nums}
nav [aria-current=true]{background:#15413f;color:white}
footer{padding:16px 0}p{margin:5px 0 14px;color:#c5dae3;max-width:82ch}h1{font-size:21px;margin:0}small{color:#a0bac9}
@media(max-width:950px){main{display:block}nav{max-height:none;display:grid;grid-template-columns:1fr 1fr}footer{padding:10px 0}button{padding:7px 10px;font-size:14px}nav button{font-size:13px}header{padding:12px 4%}}@media(max-width:450px){nav{display:block}.tools{gap:6px}}
</style><header><b><span>❄</span>FrostLink</b><span>WINTER HACKS 2026 &nbsp; / &nbsp; CODEZILLA</span></header>
<main><section><video playsinline preload="auto" aria-label="FrostLink demonstration with synthetic narration" controls src="data:video/mp4;base64,VIDEO_DATA"></video>
<footer><div class="tools"><button id="prev">Previous</button><button id="play">Play</button><button id="next">Next</button></div><button id="full">Full screen</button></footer>
<h1 id="title"></h1><p id="caption"></p><small>Use the arrow keys to present a chapter at a time. Press Space for narration. Practice shift availability and crews are simulated.</small>
</section><nav aria-label="Chapters"></nav></main><script>
const chapters=CHAPTERS,el=s=>document.querySelector(s),v=el('video')
let current=-1
chapters.forEach((x,i)=>{const b=document.createElement('button');b.innerHTML='<span>'+x.stamp+'</span>'+x.name;b.onclick=()=>jump(i);el('nav').append(b)})
function select(i){
 if(current===i)return
 current=i;document.querySelectorAll('nav button').forEach((b,k)=>b.setAttribute('aria-current',k===i))
 el('#title').textContent=String(i+1).padStart(2,'0')+' / '+chapters[i].name;el('#caption').textContent=chapters[i].text
 el('#prev').disabled=i===0;el('#next').disabled=i===chapters.length-1
}
function jump(i){if(i>=0&&i<chapters.length){v.pause();v.currentTime=chapters[i].time+1.1;select(i)}}
function toggle(){if(v.paused)v.play();else v.pause()}
el('#prev').onclick=()=>jump(current-1);el('#next').onclick=()=>jump(current+1);el('#play').onclick=toggle;el('#full').onclick=()=>v.requestFullscreen()
v.onplay=()=>el('#play').textContent='Pause';v.onpause=()=>el('#play').textContent='Play'
v.ontimeupdate=()=>select(Math.max(0,chapters.findLastIndex((x,i)=>!i||x.time+0.5<=v.currentTime)))
v.onloadedmetadata=()=>{if(v.currentTime===0)v.currentTime=.5}
document.onkeydown=e=>{if(e.target.tagName==='VIDEO')return;if(e.key==='ArrowRight')jump(current+1);if(e.key==='ArrowLeft')jump(current-1);if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();toggle()}}
select(0)
</script></html>"""
out.write_text(page.replace('VIDEO_DATA',base64.b64encode(movie.read_bytes()).decode()).replace('CHAPTERS',json.dumps(chapters)),encoding='utf8')
print(out.name,out.stat().st_size)

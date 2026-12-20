const {test}=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path'),os=require('node:os')
const {createHash}=require('node:crypto')
const {makeStore}=require('../store')
const {parseCSV,summarize,project,readBoardFile}=require('../web/board')
const source=require('../data/delhi.json')
const model=require('../ml/outlook.json')
const audit=require('../ml/occupancy_test.json')
const now=Date.parse('2026-12-19T12:00:00+05:30')
function desk(t,clock=()=>now,file=':memory:'){
 const db=makeStore(file,clock,false,'field-test')
 t.after(()=>db.close())
 return db
}
const checkIn={shelter:'003',revision:0,confirmed:true,method:'Phone',free:2,closed:false,observedAt:now,familySpace:true,stepFree:true,lat:null,lng:null}
const hold={accepted:true,id:1,shelter:'003',revision:1,version:0}
const conflict={status:409}

test('Published report matches all 14 totals, coverage, capacity, IDs and training input',()=>{
 assert.equal(source.rows.length,383)
 assert.equal(new Set(source.rows.map(x=>x.id)).size,383)
 assert.equal(source.rows.filter(x=>x.district).length,349)
 assert.equal(source.rows.reduce((n,s)=>n+s.capacity,0),20900)
 assert.equal(createHash('sha256').update(fs.readFileSync(require.resolve('../data/delhi.json'))).digest('hex'),model.sourceHash)
 for(let i=0;i<14;i++){
  const summary=summarize(source.rows,i)
  assert.equal(summary.total,source.sums[i+1])
  assert.equal(summary.reported,source.received[i])
 }
 assert.deepEqual(summarize(source.rows,13),{total:5164,reported:248,paired:238,change:-89,pressure:15})
})

test('Browser inference reproduces Python with December 18 hidden and distinguishes a missing count from zero',()=>{
 const [weights,intercept]=model.testParameters
 const data={...source,dates:source.dates.slice(0,6),rows:source.rows.map(r=>({...r,counts:r.counts.slice(0,12)}))}
 const {sites}=project(data,[],{weights,intercept})
 const observed=source.rows.flatMap((s,i)=>s.counts[13]===null||sites[i].estimate===null?[]:[{id:s.id,observed:s.counts[13],forecast:sites[i].estimate}])
 assert.deepEqual(observed,audit)
 assert.equal(observed.length,231)
 assert.equal(+(observed.reduce((n,r)=>n+Math.abs(r.observed-r.forecast),0)/231).toFixed(4),model.test.mae)
 const current=project(source,[],model).sites
 assert.equal(current.filter(s=>s.estimate!==null).length,235)
 assert.equal(current.find(s=>s.id==='831').estimate,null)
 assert.equal(current[0].estimate,null)
 const jump=project(source,[{date:'2026-12-21',values:{'003':[null,0]}}],model)
 assert.equal(jump.sites[2].estimate,null)
 assert.equal(summarize(jump.sites,13).reported,1)
 assert.equal(summarize(jump.sites,13).total,0)
})

test('CSV round trip keeps zero, skips missing pairs, rejects malformed, duplicate and mixed-day input',()=>{
 const csv='date,code,day,night\n'
 assert.deepEqual(parseCSV('\uFEFF'+csv+'2026-12-18,3,0,NA\r\n2026-12-18,5,,\n'),{date:'2026-12-18',rows:[['003',0,null]]})
 for(const row of ['2026-12-18,3,,','2026-12-18,3,-1,1','2026-12-18,3,1,1\n2026-12-18,003,0,1','2026-12-18,1,1,1\n2026-12-19,2,1,1','2026-12-18,3,=A1,1']){
  assert.throws(()=>parseCSV(csv+row))
 }
 const all=source.rows.map(r=>['2026-12-18',r.id,...r.counts.slice(-2)].join(',')).join('\n')
 assert.equal(parseCSV(csv+all).rows.length,248)
})

test('Daily imports are atomic, non-destructive, date checked and never increase free beds',t=>{
 const db=desk(t)
 const body={date:'2026-12-18',rows:[['001',0,23]],revision:0}
 assert.equal(db.snapshot().requests.length,0)
 db.create({place:0,people:2})
 assert.throws(()=>db.observations({...body,rows:[...body.rows,['003',0,1]]}),conflict)
 assert.equal(db.snapshot().imports.length,0)
 for(const date of ['2026-12-20','2026-12-17','2026-12-32'])assert.throws(()=>db.observations({...body,date}))
 db.observations(body)
 assert.throws(()=>db.observations(body),conflict)
 assert.throws(()=>db.observations({...body,revision:1,rows:[['001',2,3]]}),conflict)
 assert.deepEqual(db.rank(1),[])
 assert.deepEqual(db.snapshot().shelters,[])
 assert.deepEqual(project(source,db.snapshot().imports,model).sites[0].counts.slice(-2),[0,23])
 assert.equal(source.rows[0].counts[13],null)
})

test('Verified-only inventory, optional coordinates and thirty-minute exclusion enforced by Cedar',t=>{
 let at=now
 const db=desk(t,()=>at)
 db.create({people:2,place:0,family:true})
 for(const change of [{confirmed:false},{shelter:'831'},{method:'Archive'},{free:61},{free:1.5},{closed:true},{lat:28.6},{lat:11,lng:77},{observedAt:now+1},{observedAt:now-1800000}]){
  assert.throws(()=>db.confirm({...checkIn,...change}))
 }
 db.confirm({...checkIn,familySpace:false})
 assert.equal(db.rank(1)[0].allowed,false)
 assert.equal(db.rank(1)[0].distance,null)
 assert.equal(db.rank(1)[0].points.proximity,0)
 db.confirm({...checkIn,revision:1,lat:28.65,lng:77.21})
 assert.ok(db.rank(1)[0].points.proximity>0)
 at+=1799999
 assert.equal(db.rank(1)[0].allowed,true)
 at++
 assert.equal(db.rank(1)[0].allowed,false)
 assert.throws(()=>db.reserve({...hold,revision:2}),conflict)
})

test('Facility changes stop an existing group, and checkout requires a new free-space check',t=>{
 const db=desk(t)
 db.create({people:2,place:0,accessible:true})
 db.confirm(checkIn)
 db.reserve(hold)
 db.confirm({...checkIn,revision:2,free:0,stepFree:false})
 const arrive={id:1,version:1,action:'arrive'}
 assert.throws(()=>db.transition(arrive),conflict)
 db.confirm({...checkIn,revision:3,free:0})
 db.transition(arrive)
 db.transition({id:1,version:2,action:'depart'})
 assert.equal(db.snapshot().shelters[0].free,0)
 assert.equal(db.snapshot().requests[0].state,'completed')
})

test('Two SQLite connections share one inventory and persist the winner on reopen',t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'frostlink-field-'))
 const file=path.join(dir,'field.sqlite')
 const open=()=>makeStore(file,()=>now,false,'field-test')
 const a=open(),b=open()
 try{
  a.create({place:0,people:2})
  b.create({place:1,people:2})
  a.confirm(checkIn)
  assert.throws(()=>b.confirm(checkIn),conflict)
  a.reserve(hold)
  assert.throws(()=>b.reserve({...hold,id:2}),conflict)
 }finally{a.close();b.close()}
 const c=open()
 try{
  assert.equal(c.snapshot().requests.filter(x=>x.state==='reserved').length,1)
  assert.equal(c.snapshot().shelters[0].free,0)
 }finally{c.close();fs.rmSync(dir,{recursive:true,force:true})}
})

test('Reference coordinates are distinct, within Delhi bounds and separate from confirmed inventory',()=>{
 const rows=source.rows.filter(x=>x.pin)
 assert.equal(rows.length,164)
 assert.equal(new Set(rows.map(x=>x.pin.join(','))).size,164)
 assert.equal(new Set(rows.map(x=>x.district)).size,11)
 assert.ok(rows.every(({pin:[lat,lng]})=>lat>=28.38&&lat<=28.91&&lng>=76.81&&lng<=77.36))
 assert.deepEqual(rows.find(x=>x.id==='003').pin,[28.677304,77.289406])
})
test('HTML table import extracts counts only and rejects incomplete, changed or miscounted files',()=>{
 const tr=cells=>'<tr>'+cells.map(s=>'<td>'+(s??'NA')+'</td>').join('')+'</tr>'
 const head=tr(['S.No.','NS Code','Location','Capacity',...source.dates.map(d=>d.split('-').reverse().join('/'))])
 const body=source.rows.map((r,i)=>tr([i+1,r.id,'<a>omitted</a>',r.capacity,...r.counts]))
 const tail=tr(['','','Occupancy Summary',...source.sums])+tr(['','','Report Received','',...source.received])
 const parse=html=>readBoardFile('<html><table>'+html+'</table></html>',source)
 const full=head+body.join('')+tail
 const days=parse(full)
 assert.equal(days.length,7)
 assert.equal(days.at(-1).rows.length,248)
 assert.deepEqual(days.at(-1).rows[0],['002',16,37])
 assert.deepEqual(days.at(-1).rows[1],['003',8,15])
 assert.ok(!JSON.stringify(days).includes('omitted'))
 assert.throws(()=>parse(full.replace('20900','20899')))
 assert.throws(()=>parse(full.replace(body[0],'')))
 assert.throws(()=>parse(full.replace(body[0],body[1])))
 assert.throws(()=>parse(full.replace(tail,tail.replace('5164','5165'))))
})

test('Field desk requires staff acceptance for individual, batch and transfer, without losing the original hold',t=>{
 const db=desk(t)
 db.create({place:0,people:2})
 db.confirm(checkIn)
 db.confirm({...checkIn,shelter:'002'})
 assert.throws(()=>db.reserve({...hold,accepted:false}),/acceptance/)
 assert.throws(()=>db.batch({assignments:[hold]}),/acceptance/)
 db.batch({assignments:[hold],accepted:true})
 const cmd={action:'reroute',id:1,version:1,shelter:'002',revision:1}
 assert.throws(()=>db.transition(cmd),/acceptance/)
 assert.equal(db.snapshot().requests[0].shelter,'003')
 db.transition({...cmd,accepted:true})
 assert.equal(db.snapshot().requests[0].shelter,'002')
 assert.equal(db.snapshot().shelters[0].free,0)
})

const test=require('node:test')
const assert=require('node:assert/strict')
const {makeStore}=require('../store')
const {status,summary,gap,line}=require('../web/advanced')
const delhi=require('../data/delhi.json')
const net=require('../data/cities.json')
const model=require('../ml/reporting.json')
const {endpoint,createFeed}=require('../source-feed')
const {readBoardFile}=require('../web/board')

test('445 directory records use disjoint identifiers, municipality references and no assumed beds',()=>{
 const rows=[...delhi.rows,...net.Chennai.rows,...net.Surat.rows]
 assert.deepEqual([delhi.rows.length,net.Chennai.rows.length,net.Surat.rows.length],[383,55,7])
 assert.equal(new Set(rows.map(r=>r.id)).size,445)
 for(const directory of Object.values(net))for(const row of directory.rows){
  assert.match(directory.sources[row.source],/^https:\/\//)
  assert.ok(row.zone&&row.name&&row.type)
  assert.ok(!Object.hasOwn(row,'free'))
 }
 assert.deepEqual(summary(rows,new Map(),Date.now()),{confirmed:0,beds:0})
})
test('Direct checks require attestation and valid time, counts, city, method and revision',()=>{
 let now=Date.now()
 const db=makeStore(':memory:',()=>now,false,'field-ci')
 const report={shelter:'MAA-001',city:'Chennai',revision:0,observedAt:now,confirmed:true,free:2,capacity:4,closed:false,method:'Phone'}
 try{
  for(const change of [{city:'Delhi'},{city:'Surat'},{city:'__proto__'},{free:5},{capacity:-1},{confirmed:false},{method:'forecast'},{closed:true},{observedAt:now+1},{observedAt:now-1800000},{revision:1},{free:1.5}]){
   assert.throws(()=>db.regional({...report,...change}))
  }
  assert.equal(db.regional(report).revision,1)
  assert.throws(()=>db.regional(report),e=>e.status===409)
  assert.throws(()=>db.regional({...report,revision:1,observedAt:now-500}))
  const state=db.snapshot()
  assert.equal(state.shelters.length,0)
  assert.equal(state.requests.length,0)
  const check=state.regional[report.shelter]
  assert.equal(status(check,now+1799999).free,2)
  assert.equal(status(check,now+1800000).kind,'unknown')
  assert.equal(status(check,now-100).kind,'unknown')
  now+=1800000
  assert.equal(db.regional({...report,revision:1,observedAt:now,closed:true,free:0}).revision,2)
  assert.equal(status(db.snapshot().regional['MAA-001'],now).kind,'paused')
 }finally{db.close()}
})
test('Emergency links require deliberate acknowledgement and correct city scope',()=>{
 for(const v of [false,undefined,1,'yes'])assert.equal(line('Delhi','national',v),'')
 assert.equal(line('Delhi','Delhi',true),'tel:14461')
 for(const city of ['Surat','Chennai','Delhi'])assert.equal(line(city,'national',true),'tel:112')
 assert.equal(line('Chennai','Delhi',true),'')
 assert.equal(line('Surat','Surat',true),'')
 assert.equal(line('Other','national',true),'')
})
test('Reporting model matches the persisted probability table for all histories including zero counts',()=>{
 assert.equal(model.examples,3716)
 assert.ok(model.test.brier<model.baseline.brier)
 assert.equal(model.test.correct,316)
 const histogram=Array.from({length:8},()=>[0,0])
 for(const r of delhi.rows){
  const index=[7,9,11].reduce((s,i)=>s*2+Number(r.counts[i]!=null),0)
  histogram[index][Number(r.counts[13]==null)]++
  assert.ok(gap(r,model)>=0&&gap(r,model)<=1)
 }
 assert.deepEqual(histogram,model.testHistory)
 for(let i=0;i<8;i++){
  const counts=Array(14).fill(null)
  for(let j=0;j<3;j++)if(i&(1<<j))counts[13-2*j]=0
  assert.equal(gap({counts},model),model.deploy[i])
 }
 assert.equal(gap({counts:[]},model),null)
})
function html(){
 const row=cells=>'<tr>'+cells.map(x=>'<td>'+(x??'NA')+'</td>').join('')+'</tr>'
 const header=row(['NS Code',...delhi.dates.map(d=>d.split('-').reverse().join('/'))])
 const records=delhi.rows.map((r,i)=>row([i+1,r.id,'<table>'+row(['private-marker'])+'</table>',r.capacity,...r.counts])).join('')
 return 'Report Last Updated on Sun, 20 Dec, 2026 at 09:15:12 am<table>'+header+records+row(['Occupancy Summary',...delhi.sums])+row(['Report Received',...delhi.received])+'</table>'
}
test('Nested rows, unreconciled totals and invalid dates cannot alter verified occupancy',()=>{
 const source=html()
 const rows=readBoardFile(source,delhi)
 assert.equal(rows.length,7)
 assert.equal(rows.at(-1).rows.length,248)
 assert.equal(JSON.stringify(rows).includes('private-marker'),false)
 assert.throws(()=>readBoardFile(source.replace('5164','5165'),delhi))
 assert.throws(()=>readBoardFile(source.replace('12/12/2026','11/12/2026'),delhi))
})
test('Public feed fetches once for simultaneous reads, marks stale on failure and fails closed with no cache',async()=>{
 let calls=0,now=Date.UTC(2026,11,20)
 const source=html()
 const latest=createFeed(async (url,opts)=>{
  assert.equal(url,endpoint)
  assert.equal(opts.redirect,'error')
  if(++calls>1)throw Error('offline')
  return new Response(source,{headers:{'content-type':'text/html'}})
 },()=>now)
 const [a,b]=await Promise.all([latest(),latest()])
 assert.deepEqual(a,b)
 assert.ok((await latest()).cached)
 assert.equal(calls,1)
 now+=300001
 assert.ok((await latest()).stale)
 assert.equal(calls,2)
 const fail=createFeed(async()=>new Response('offline'))
 await assert.rejects(fail(),e=>e.status===502)
 const future=createFeed(async()=>new Response(source,{headers:{'content-type':'text/html'}}),()=>Date.UTC(2026,11,10))
 await assert.rejects(future(),e=>e.status===502)
})

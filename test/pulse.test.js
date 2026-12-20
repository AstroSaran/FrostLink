const test=require('node:test')
const assert=require('node:assert/strict')
const {period,scope,rank,week,handover,nearby}=require('../web/pulse')
const {rows,dates}=require('../data/delhi.json')
const {places}=require('../data')
test('Archive decomposes the fall into matched change and changing coverage',()=>{
 const v=period(rows,13)
 assert.deepEqual(v,{total:5164,reported:248,missing:135,both:238,full:15,delta:-89,newReports:144,lostReports:1824})
 for(const slot of [0,1]){
  for(const area of ['',...new Set(rows.map(r=>r.district||'_'))]){
   const group=scope(rows,area),d=week(group,slot)
   assert.equal(d.length,7)
   for(const [i,p] of d.entries()){
    assert.equal(p.reported+p.missing,group.length)
    if(i)assert.equal((p.delta||0)+p.newReports-p.lostReports,(p.total||0)-(d[i-1].total||0))
   }
  }
 }
 assert.equal(period(scope(rows,'Central'),13).total,943)
 assert.equal(period(scope(rows,'_'),13).total,372)
})
test('A reported zero stays distinct from missing, and zero capacity is not at capacity',()=>{
 const sample=[{counts:[20,null,0,0],capacity:0}]
 assert.equal(period(sample,1).total,null)
 assert.equal(period(sample,2).total,0)
 assert.equal(period(sample,3).full,0)
 assert.equal(period(sample,2).delta,-20)
 assert.equal(period([],1).delta,null)
})
test('Call ranking is deterministic, excludes later counts and preserves the source',()=>{
 const old=JSON.stringify(rows)
 const list=rank(rows,13,'missing')
 assert.equal(list.length,135)
 assert.equal(list[0].id,'011')
 assert.equal(list[0].prior,320)
 assert.ok(list.every(e=>e.n==null))
 assert.ok(rank(rows,1,'missing').every(e=>e.prior===null))
 assert.equal(rank(rows,13,'full')[0].id,'128')
 assert.deepEqual(rank(rows.slice().reverse(),13,'missing'),list)
 assert.equal(old,JSON.stringify(rows))
})
test('The first balanced round has at most one site per district and loses no records',()=>{
 const list=rank(rows,13,'missing',true)
 const n=new Set(list.map(a=>a.area)).size
 assert.equal(new Set(list.slice(0,n).map(a=>a.area)).size,n)
 assert.equal(new Set(list.map(r=>r.id)).size,135)
})
test('Export limits data to the selected period and neutralizes spreadsheet formulas',()=>{
 const site=rank(rows,13,'missing')[0]
 const csv=handover([{...site,name:'   =1+2, "x"'}],dates,1,'DUSIB archive')
 assert.ok(csv.includes("'   =1+2"))
 assert.ok(csv.includes('""x""'))
 assert.match(csv,/"2026-12-18","Night","NS 011"/)
 assert.match(csv,/"2026-12-17","320"/)
 assert.doesNotMatch(csv,/true|false/)
})
test('Nearby checks order reference pins, ignore occupied counts, and exclude paused or fresh sites',()=>{
 const initial=nearby(rows,[],places[2],2)
 assert.ok(initial.length>140)
 assert.ok(initial.every((e,i)=>!i||initial[i-1].km<=e.km))
 const ids=initial.map(e=>e.row.id)
 assert.deepEqual(nearby(rows.map(r=>({...r,counts:[]})),[],places[2],2).map(e=>e.row.id),ids)
 const checked=[{id:ids[0],age:29},{id:ids[1],age:100,closed:true},{id:ids[2],age:30}]
 const next=nearby(rows,checked,places[2],2)
 assert.equal(next[0].row.id,ids[2])
 assert.ok(next[0].expired)
 assert.deepEqual(nearby(rows,[],places[2],99999),[])
 assert.deepEqual(nearby(rows,[],null,3),[])
 assert.deepEqual(nearby(rows,[],places[0],-1),[])
})
test('Optional web distribution serves every new component in the Lambda GET handler',async()=>{
 const handler=require('../cloud/handler').createHandler({},null)
 for(const name of ['relief.js','studio.js','pulse.js','pulse.css']){
  const response=await handler({requestContext:{http:{method:'GET'}},rawPath:'/'+name})
  assert.equal(response.statusCode,200)
  assert.ok(response.body.length>1500)
 }
})

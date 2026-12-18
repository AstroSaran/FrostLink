const {test}=require('node:test')
const assert=require('node:assert/strict')
const {makeStore}=require('../store')
const {serve}=require('../server')
test('Cedar filters stale, missing, full and unsuitable shelters before scoring',()=>{
  const db=makeStore(),matches=db.rank(4)
  assert.match(db.snapshot().engine,/Cedar 4/)
  assert.equal(matches[0].id,'252')
  assert.ok(matches.find(s=>s.id==='011').distance<matches[0].distance)
  for(const id of ['011','176','007','027','098'])assert.ok(!matches.find(s=>s.id===id).allowed)
  assert.ok(!db.rank(2).find(x=>x.id==='025').allowed)
  db.close()
})
test('At 30 minutes a confirmation expires. Reconfirm before allocating.',()=>{
  let now=Date.now()
  const db=makeStore(':memory:',()=>now)
  now+=27*60000
  assert.throws(()=>db.reserve({id:4,shelter:'252',revision:0,version:0}),/Confirmation/)
  db.confirm({shelter:'252',free:3,revision:0})
  assert.throws(()=>db.reserve({id:4,shelter:'252',revision:0,version:0}),/changed/)
  assert.equal(db.reserve({id:4,shelter:'252',revision:1,version:0}).remaining,1)
  db.close()
})
test('Duplicate, oversized and stale mutations cannot consume or restore extra beds',()=>{
  const db=makeStore(),args={id:4,shelter:'252',revision:0,version:0}
  db.reserve(args)
  assert.throws(()=>db.reserve(args))
  assert.throws(()=>db.confirm({shelter:'252',revision:1,free:99}))
  db.transition({id:4,version:1,action:'release'})
  assert.throws(()=>db.transition({id:4,version:1,action:'release'}))
  assert.equal(db.rank(4)[0].free,8)
  db.reserve({...args,version:2,revision:2})
  db.transition({id:4,version:3,action:'arrive'})
  assert.throws(()=>db.transition({id:4,version:4,action:'release'}))
  assert.throws(()=>db.create({people:-1,place:0}))
  db.close()
})
test('Two concurrent HTTP writes for one place return 200 and 409, without changing dispatch data',async t=>{
  const db=makeStore(),server=serve(db)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  t.after(()=>{server.close();db.close()})
  const call=(path,b)=>fetch('http://127.0.0.1:'+server.address().port+'/api/'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b)})
  for(let i=0;i<20;i++){
    const trial=(await (await call('trial',{})).json()).id
    const result=await Promise.all([1,2].map(id=>call('attempt',{id,trial})))
    assert.deepEqual(result.map(x=>x.status).sort(),[200,409])
    const blocked=await result.find(r=>r.status===409).json()
    assert.ok(blocked.alternative)
    assert.equal(blocked.remaining,0)
  }
  assert.equal(db.snapshot().shelters.find(x=>x.id==='098').free,1)
})


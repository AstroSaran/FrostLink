const {DatabaseSync}=require('node:sqlite')
const {seed,actionOn}=require('./shift')

function makeStore(file=':memory:',clock=Date.now,fixture=false,name='desk'){
  const db=new DatabaseSync(file)
  db.exec('PRAGMA busy_timeout=4000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS shifts(name TEXT PRIMARY KEY,payload TEXT NOT NULL)')
  const read=db.prepare("SELECT payload FROM shifts WHERE name=?")
  const write=db.prepare("INSERT OR REPLACE INTO shifts(name,payload) VALUES(?,?)")
  function initial(now){
    const data=seed(fixture,now,name.startsWith("blank-"),name.startsWith("field-"))
    if(name!=="desk")return data
    // Import v1 in place, preserving the original tables.
    if(db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='inventory'").get()){
      const rows=db.prepare('SELECT * FROM inventory').all()
      data.shelters=data.shelters.map(s=>({...s,...rows.find(x=>x.id===s.id)}))
      data.requests=db.prepare('SELECT * FROM cases ORDER BY id DESC').all().map(r=>({...r,family:!!r.family,accessible:!!r.accessible}))
      data.events=db.prepare('SELECT at,message FROM logs ORDER BY id DESC LIMIT 100').all()
    }
    return data
  }
  function apply(path,body){
    db.exec('BEGIN IMMEDIATE')
    try{
      const row=read.get(name),now=clock()
      const data=row?JSON.parse(row.payload):initial(now)
      const result=actionOn(data,path,body,fixture,now)
      if(!row||body)write.run(name,JSON.stringify(data))
      db.exec('COMMIT')
      return result
    }catch(error){db.exec('ROLLBACK');throw error}
  }
  apply('state')
  return {room:n=>makeStore(file,clock,fixture,n),snapshot:()=>apply('state'),create:b=>apply('request',b),rank:id=>apply('matches?id='+id),
    reserve:b=>apply('reserve',b),confirm:b=>apply('update',b),transition:b=>apply('case',b),
    regional:b=>apply('site-check',b),observations:b=>apply('observations',b),batch:b=>apply('batch',b),transfer:id=>apply('transfer?id='+id),close:()=>db.close()}
}
module.exports={makeStore}

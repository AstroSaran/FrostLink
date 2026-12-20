// Portable build only. Each operation uses a fresh IndexedDB transaction.
// Read-modify-write operations serialize across tabs on the same origin.
const dbReady=new Promise((resolve,reject)=>{
 const open=indexedDB.open('frostlink-workshop-1',1)
 open.onupgradeneeded=()=>open.result.createObjectStore('shifts')
 open.onsuccess=()=>resolve(open.result)
 open.onerror=()=>reject(open.error)
})
const shift='delhi-'+(new URL(location.href).searchParams.get('shift')||'field-delhi')
async function api(path,b){
 if(path==='directory')return {catalog:cityReport,model:cityModel,net:directories,gaps:gapModel}
 if(path==='compare')return compareLandmarks(b.phrase)
 if(path==='interpret')return parseIntake(b.phrase)
 if(path==='example')return example()
 const db=await dbReady
 const trial=path==='trial'||path==='attempt'
 const key=path==='trial'?'trial-'+crypto.randomUUID():trial?b.trial:shift
 return new Promise((resolve,reject)=>{
   const tx=db.transaction('shifts','readwrite')
   const table=tx.objectStore('shifts'),read=table.get(key)
   let answer
   tx.oncomplete=()=>resolve(answer)
   tx.onabort=()=>reject(tx.error||Error('Storage unavailable'))
   read.onsuccess=()=>{
    try{
     const data=read.result||seed(trial,Date.now(),!trial&&shift.startsWith('delhi-blank-'),!trial&&shift.startsWith('delhi-field-'))
     if(path==='trial'){
       answer={id:key}
       data.started=Date.now()
       const cursor=table.openCursor()
       cursor.onsuccess=()=>{
        const c=cursor.result
        if(c){if(c.key.startsWith('trial-')&&c.value.started<Date.now()-60000)c.delete();c.continue()}
       }
     }else{
       if(trial)check(read.result&&Date.now()-data.started<60000,'Expired test')
       answer=actionOn(data,path,b,trial)
     }
     if(!read.result||b)table.put(data,key)
    }catch(err){reject(err);tx.abort()}
   }
 })
}

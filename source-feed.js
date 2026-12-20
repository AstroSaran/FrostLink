// Only the fixed public DUSIB table is requested. Never return source HTML, contacts or a remote error.
const {readBoardFile}=require('./web/board')
const catalog=require('./data/delhi.json')
const endpoint='https://www.delhishelterboard.in/occupancy-report/'
function createFeed(pull=fetch,clock=Date.now){
 let cached,inflight,retryAfter=0
 async function fetchBoard(){
  const response=await pull(endpoint,{redirect:'error',signal:AbortSignal.timeout(16000),headers:{Accept:'text/html'}})
  if(!response.ok||!/^text\/html\b/i.test(response.headers.get('content-type')||''))throw Error('Board unavailable')
  const chunks=[]
  let length=0
  for await(const chunk of response.body){
   length+=chunk.byteLength
   if(length>8388608)throw Error('Size limit')
   chunks.push(chunk)
  }
  const html=Buffer.concat(chunks).toString('utf8')
  const days=readBoardFile(html,catalog)
  const published=html.match(/Report Last Updated on\s*([A-Za-z]{3}, \d\d? [A-Za-z]{3}, \d{4} at \d\d?:\d\d:\d\d [ap]m)/i)?.[1]
  if(!published||days.at(-1).date>new Date(clock()+19800000).toISOString().slice(0,10))throw Error('Check source date')
  return {published,fetchedAt:clock(),days}
 }
 return async function latest(){
  const now=clock()
  if(cached&&now-cached.fetchedAt<300000)return {...cached,cached:true}
  if(!inflight&&now>=retryAfter){
   retryAfter=now+30000
   inflight=fetchBoard().then(data=>cached=data).catch(()=>null).finally(()=>{inflight=null})
  }
  const result=await inflight
  if(result)return {...result,cached:false}
  if(cached)return {...cached,cached:true,stale:true}
  throw Object.assign(Error('Unable to verify the public board. Retry later or use the saved report.'),{status:502})
 }
}
module.exports={createFeed,endpoint}

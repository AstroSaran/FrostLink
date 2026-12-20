// Mirrors sklearn TF-IDF and all three candidate scoring functions.
function makeRecognizer(model){
 const indices=new Map(model.features.map((s,i)=>[s,i]))
 return function predictLandmark(text){
  const norm=text.toLowerCase().normalize('NFC').replace(/[^\p{L}\p{M}]+/gu,' ').trim()
  const chars=Array.from(' '+norm+' '),tf=new Map()
  for(const k of [2,3,4])for(let i=0;i+k<=chars.length;i++){
   const j=indices.get(chars.slice(i,i+k).join(''))
   if(j!==undefined)tf.set(j,(tf.get(j)||0)+1)
  }
  let sq=0
  for(const [i,count] of tf){
   const w=count*model.idf[i]
   tf.set(i,w);sq+=w*w
  }
  const scale=Math.sqrt(sq)||1,scores=Array(10).fill(-Infinity)
  model.weights.forEach((row,i)=>{
   let dot=0
   for(const [j,x] of row)dot+=(tf.get(j)||0)*x
   const label=model.classes[i]
   scores[label]=Math.max(scores[label],dot/scale+model.bias[i])
  })
  const order=scores.map((_,i)=>i).sort((a,b)=>scores[b]-scores[a])
  const score=scores[order[0]],gap=score-scores[order[1]]
  const accept=sq>0&&score>=model.selected.minimum&&gap>=model.selected.gap
  return {place:accept?order[0]:-1,score:+score.toFixed(3),gap:+gap.toFixed(3),model:model.selected.name}
 }
}
const predictLandmark=makeRecognizer(typeof module==='undefined'?landmarkModel:require('./model'))
if(typeof module!=='undefined')module.exports={predictLandmark,makeRecognizer}

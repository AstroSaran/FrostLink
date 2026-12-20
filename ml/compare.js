// No dispatch writes. Keep uncalibrated scores from different models separate.
const recognitionRuntime=typeof module==='undefined'?{makeRecognizer,predictLandmark}:require('../web/recognize')
const predictCUDA=recognitionRuntime.makeRecognizer(typeof module==='undefined'?cudaCheckpoint:require('./gpu/model.json'))
function compareLandmarks(phrase){
 const primary=recognitionRuntime.predictLandmark(phrase)
 const candidate=predictCUDA(phrase)
 return {primary,candidate,agree:primary.place===candidate.place,reviewOnly:true}
}
if(typeof module!=='undefined')module.exports={compareLandmarks}

// No HTTP interface. Only the Lambda service authenticates the caller through IAM.
const {makePrivateDispatcher,awsStore}=require('./handler')
function createPrivateHandler(storeFactory=awsStore){
 let dispatch
 return async event=>{
  const ends=Number(process.env.SESSION_ENDS_AT)
  const now=Math.floor(Date.now()/1000)
  if(!Number.isSafeInteger(ends)||ends<=now||ends>now+3600)
    return {statusCode:403,error:'Private session is closed'}
  dispatch??=makePrivateDispatcher(storeFactory())
  if(process.env.ENABLE_VERIFICATION==='true'&&['inference','exercise'].includes(event?.op)){
   const {makeVerification}=require('./verification')
   return makeVerification(dispatch)(event)
  }
  return dispatch(event)
 }
}
exports.createPrivateHandler=createPrivateHandler
exports.handler=createPrivateHandler()

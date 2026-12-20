// Generate a portable demo with the same policy, matching engine, data and UI.
const fs=require('node:fs')
const fieldTest=process.argv.includes('--field-smoke')
const smoke=fieldTest||process.argv.includes('--smoke')
const read=p=>fs.readFileSync(p,'utf8')
const root='node_modules/@cedar-policy/cedar-wasm/web/'
const license=read('APACHE-2.0.txt')+'\n'+read('node_modules/leaflet/LICENSE')
const wasm=fs.readFileSync(root+'cedar_wasm_bg.wasm').toString('base64')
const cedarGlue=read(root+'cedar_wasm.js').replaceAll('export function','function').split('async function __wbg_init(')[0]
const policy='const policies={staticPolicies:{confirmedSpace:'+JSON.stringify(read('reserve.cedar'))+'}}'
const common=read('policy.js').split('const engine=')[1].split('module.exports=')[0]
const data=read('data.js').split('module.exports=')[0]
const ui=read('web/app.js').replace(/async function api[\s\S]*?(?=function toast)/,'')
 .replace('on the server','in this browser')
 .replace("'DynamoDB':'SQLite'","'DynamoDB':'IndexedDB'")
 .replace('separate temporary database','separate temporary test record')
 .replace('this local dispatch service','this device')
 .replace('200 · Reserved','Reserved').replace('409 · Blocked','Blocked')
const snapshot=JSON.stringify(JSON.parse(read('data/public-board.json'))).replaceAll('<','\\u003c')
const scripts=[read('web/wards.js'),read('web/streets.js'),read('web/citymap.js'),'const portableBoard='+snapshot+';'+read('web/advanced.js'),read('web/pulse.js'),read('web/relief.js'),read('web/studio.js'),read('web/scene.js'),read('web/delhi.js'),read('web/planner.js'),read('web/model.js'),read('web/recognize.js'),read('web/intake.js'),
 read('node_modules/leaflet/dist/leaflet.js').split('//# sourceMappingURL')[0],
 `(async()=>{const cedar=await (async()=>{${cedarGlue}
 const raw=Uint8Array.from(atob('${wasm}'),c=>c.charCodeAt(0))
 await initSync({module:await WebAssembly.compile(raw)})
 return {isAuthorized,getCedarVersion}
 })()
 ${policy}
 ${data}
 const engine=${common}
 const directories=${read('data/cities.json')}
 const gapModel=${read('ml/reporting.json')}
 const cityReport=${read('data/delhi.json')}
 const cityModel=${read('ml/outlook.json')}
 function fieldSite(${read('field.js').split('function fieldSite(')[1].split('module.exports=')[0]}
 function seed(${read('shift.js').split('function seed(')[1].split('module.exports=')[0]}
 ${smoke?read('browser-store.js').replace(/^const shift=.*$/m,fieldTest?"const shift='delhi-field-qa-'+crypto.randomUUID()":"const shift='qa-'+crypto.randomUUID()"):read('browser-store.js')}
 const cudaCheckpoint=${read('ml/gpu/model.json')}
 ${read('ml/compare.js')}
 ${read('web/boundaries.js')}
 ${smoke?"window.portalTests=true":""}
 ${read('web/atlas.js')}
 ${read('web/board.js')}
 ${ui}
 ${fieldTest?read('qa/studio.js')+'\n'+read('qa/field.js'):smoke?read('qa/browser.js'):''}
 })().catch(e=>{document.querySelector('#title').textContent=e.message})`
]
for (const code of scripts)new Function(code)
let html=read('web/index.html').replace(/<link rel="stylesheet"[\s\S]*?(?=<\/head>)/,()=>'<style>'+read('node_modules/leaflet/dist/leaflet.css')+'\n'+read('web/style.css')+'\n'+read('web/portal.css')+'\n'+read('web/night.css')+'\n'+read('web/pulse.css')+'\n'+read('web/advanced.css')+'</style>\n')
for(const [ext,mime] of [['jpg','image/jpeg'],['mp4','video/mp4']]){
 const name='/delhi-night.'+ext
 html=html.replace(name,()=> 'data:'+mime+';base64,'+fs.readFileSync('web'+name).toString('base64'))
}
html=html.replace('</body>',()=>'<!-- Cedar 4.12.0 · Apache-2.0 · embedded web bindings adapted for inline use. Leaflet 1.9.4 · BSD-2-Clause\n'+license+'-->\n'+scripts.map(x=>'<script>'+x.replace(/<\/script/gi,'<\\/script')+'</script>').join('\n')+'</body>')
const target=smoke?'FrostLink-QA.html':'FrostLink.html'
fs.writeFileSync(target+'.tmp',html)
fs.renameSync(target+'.tmp',target)

// Generate a portable demo with the same policy, matching engine, data and UI.
const fs=require('node:fs')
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
 .replace('<button class="primary" data-do="test">Try the conflict test</button>','<button class="primary" data-do="test">Try the conflict test</button><br><button class="link" id="newShift">Start a fresh demo shift</button>')
 +
 "\ndocument.addEventListener('click',e=>{if(e.target.id==='newShift')location.search='?shift='+Date.now()})"
const scripts=[read('web/delhi.js'),read('web/planner.js'),read('web/intake.js'),
 read('node_modules/leaflet/dist/leaflet.js').split('//# sourceMappingURL')[0],
 `(async()=>{const cedar=await (async()=>{${cedarGlue}
 const raw=Uint8Array.from(atob('${wasm}'),c=>c.charCodeAt(0))
 await initSync({module:await WebAssembly.compile(raw)})
 return {isAuthorized,getCedarVersion}
 })()
 ${policy}
 ${data}
 const engine=${common}
 function seed(${read('shift.js').split('function seed(')[1].split('module.exports=')[0]}
 ${read('browser-store.js')}
 ${ui}
 })().catch(e=>{document.querySelector('#title').textContent=e.message})`
]
for (const code of scripts)new Function(code)
let html=read('web/index.html').replace(/<link rel="stylesheet"[\s\S]*?(?=<\/head>)/,()=>'<style>'+read('node_modules/leaflet/dist/leaflet.css')+'\n'+read('web/style.css')+'</style>\n')
html=html.replace('</body>',()=>'<!-- Cedar 4.12.0 · Apache-2.0 · embedded web bindings adapted for inline use. Leaflet 1.9.4 · BSD-2-Clause\n'+license+'-->\n'+scripts.map(x=>'<script>'+x.replace(/<\/script/gi,'<\\/script')+'</script>').join('\n')+'</body>')
fs.writeFileSync('FrostLink.html',html)

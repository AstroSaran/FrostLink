const fs=require('node:fs'),path=require('node:path')
const root=path.resolve(__dirname,'..')
const files=['policy.js','reserve.cedar','data.js','shift.js','cloud/handler.js','web/index.html','web/planner.js','web/intake.js','web/delhi.js','web/app.js','web/style.css','node_modules/leaflet/LICENSE','node_modules/leaflet/dist/leaflet.css','node_modules/leaflet/dist/leaflet.js','APACHE-2.0.txt','node_modules/@cedar-policy/cedar-wasm/package.json',...['package.json','cedar_wasm.js','cedar_wasm_bg.wasm'].map(f=>'node_modules/@cedar-policy/cedar-wasm/nodejs/'+f)]
for(const f of files){
 const dest=path.join(root,'.stage',f)
 fs.mkdirSync(path.dirname(dest),{recursive:true})
 fs.copyFileSync(path.join(root,f),dest)
}
const extra=fs.readdirSync(path.join(root,'.stage'),{recursive:true,withFileTypes:true}).filter(e=>!e.isDirectory()&&!files.includes(path.relative(path.join(root,'.stage'),path.join(e.parentPath,e.name)).replaceAll('\\','/')))
if(extra.length)throw Error('Unexpected files under .stage. Use a clean checkout.')
console.log('Prepared '+files.length+' runtime files. AWS SDK v3 is provided by Lambda.')

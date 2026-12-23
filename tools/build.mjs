// Builds index.html from src/page.html, src/synth.js and src/game.js.
//   node tools/build.mjs            -> index.html with Content-Security-Policy
//   node tools/build.mjs --no-csp   -> same page without the CSP tag (for hosts that inject their own scripts)
// Every three.js module in vendor/three and every packed model in models/ gets a sha384 integrity entry in the import map,
// and every inline script is allowed in the CSP by its sha256 hash.
import fs from 'fs';import path from 'path';import crypto from 'crypto';import {execFileSync} from 'child_process';
const root=path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')),'..');
const noCsp=process.argv.includes('--no-csp'),out=process.argv.find(a=>a.startsWith('--out='))?.slice(6)||path.join(root,'index.html');
const game=fs.readFileSync(path.join(root,'src/synth.js'),'utf8')+fs.readFileSync(path.join(root,'src/game.js'),'utf8');
execFileSync(process.execPath,['--input-type=module','--check'],{input:game,stdio:['pipe','inherit','inherit']});
let page=fs.readFileSync(path.join(root,'src/page.html'),'utf8');
if(!page.includes('/*@GAME@*/'))throw new Error('placeholder missing in src/page.html');
page=page.replace('/*@GAME@*/\n',()=>game);
const integrity={},walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);
 if(e.isDirectory())walk(p);else if(p.endsWith('.js'))integrity['./'+path.relative(root,p).split(path.sep).join('/')]='sha384-'+crypto.createHash('sha384').update(fs.readFileSync(p)).digest('base64')}};
walk(path.join(root,'vendor/three'));walk(path.join(root,'models'));
const sorted=Object.fromEntries(Object.entries(integrity).sort());
page=page.replace(/<script type="importmap">(.*?)<\/script>/s,(m,j)=>{const o=JSON.parse(j);o.integrity=sorted;return '<script type="importmap">'+JSON.stringify(o)+'</script>'});
if(noCsp)page=page.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n/,'');
else{const h=[...page.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m=>"'sha256-"+crypto.createHash('sha256').update(m[1],'utf8').digest('base64')+"'");
 if(!page.includes('__CSP_HASHES__'))throw new Error('CSP placeholder missing');page=page.replace('__CSP_HASHES__',h.join(' '))}
fs.writeFileSync(out,page);
console.log('built '+path.relative(process.cwd(),out)+(noCsp?' (no CSP)':'')+': '+Object.keys(integrity).length+' pinned modules');

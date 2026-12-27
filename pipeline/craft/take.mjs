// Puts a model of the craft into the page: node pipeline/craft/take.mjs <folder>
// The folder holds what export.py and pack.py wrote, fighter.pack and fighter.json, and the pictures of the two sheets:
// hull_base.avif, hull_orm.avif, hull_bump.avif, hull_rim.webp and the same for works. A sheet that is not there is left out,
// and what it would have shown gets the page's own materials. The model is tried first (tools/test/node/craft.mjs), and nothing
// is copied when it cannot fly.
import fs from 'node:fs';import path from 'node:path';import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'../..'),from=path.resolve(process.argv[2]||'.'),to=path.join(ROOT,'assets/craft');
const has=f=>fs.existsSync(path.join(from,f)),kb=f=>(fs.statSync(f).size/1024).toFixed(0).padStart(7)+' KB';
if(!has('fighter.pack')||!has('fighter.json')){console.log('There is no fighter.pack and fighter.json in '+from);process.exit(1)}
const tried=spawnSync(process.execPath,[path.join(ROOT,'tools/test/node/craft.mjs'),from],{encoding:'utf8'});
console.log(tried.stdout.split('\n').filter(l=>!l.startsWith('ok')).join('\n').trim()+(tried.stderr?'\n'+tried.stderr:''));if(tried.status){console.log('Nothing was copied');process.exit(1)}
// The study had one sheet, with names of its own.
const OLD={'hull_base.avif':'skin.avif','hull_orm.avif':'orm.avif','hull_bump.avif':'bump.avif','hull_rim.webp':'rim.webp'};
const files=['fighter.pack','fighter.json'],pictures=['hull','works'].map(s=>['base.avif','orm.avif','bump.avif','rim.webp'].map(k=>s+'_'+k));
fs.mkdirSync(to,{recursive:true});for(const f of fs.readdirSync(to))if(/^(hull|works)_|^fighter\./.test(f))fs.unlinkSync(path.join(to,f));
for(const f of files)fs.copyFileSync(path.join(from,f),path.join(to,f));
for(const set of pictures){
 const src=set.map(f=>has(f)?f:has(OLD[f]||'')?OLD[f]:null);
 if(src.every(Boolean))set.forEach((f,i)=>{fs.copyFileSync(path.join(from,src[i]),path.join(to,f));files.push(f)});
 else if(src.some(Boolean))console.log('Left out, because the set is not complete: '+set.filter((f,i)=>src[i]).join(', '));
}
for(const f of files)console.log(kb(path.join(to,f))+'  assets/craft/'+f);

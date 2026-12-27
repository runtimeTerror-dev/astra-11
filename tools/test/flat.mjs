// All modules joined into one closure again, in the order in which they run, with the text of the sources as it is.
// The old tests that patch the page's text or run it without a browser work on that. And whatever is needed before it is
// there throws here, which it does not in the bundle.
// node tools/test/flat.mjs out.html [project folder]       then FILE=out.html node <old test>
import fs from 'node:fs';import path from 'node:path';import {simple} from 'acorn-walk';import {pathToFileURL} from 'node:url';
import {readAll,order,bindingOf} from '../names.mjs';import {sources,manifest,cutSources,late,ROOT} from '../build.mjs';
// Joins the modules of a list. taken: names that must stay free for others. Gives the text, and the code that hands out
// every name of theirs as a test build does (see handOut in build.mjs), for hook().
export function join(mods,list,{taken=new Set,files={}}={}){
 const names=new Map(),used=new Set(taken),also=new Map();
 for(const f of [...list].sort((a,b)=>late(a)-late(b)))for(const b of mods.get(f).own.values()){let n=b.name;for(let i=2;used.has(n);i++)n=b.name+'$'+i;used.add(n);names.set(b,n)}
 // Given under another name: both names are kept, for a small one could be hidden where the other is used.
 for(const f of list)for(const [out,name] of mods.get(f).exports)if(out!==name&&!used.has(out)){used.add(out);also.set(out,mods.get(f).own.get(name))}
 const parts=list.map(f=>{
  const M=mods.get(f),cut=[],short=new Set;simple(M.ast,{Property(n){if(n.shorthand)short.add(n.key.start)},ObjectPattern(n){for(const p of n.properties)if(p.shorthand)short.add(p.key.start)}});
  for(const n of M.ast.body){
   if(n.type==='ImportDeclaration'){const v=n.source.value==='virtual:assets'?'const '+n.specifiers[0].local.name+'='+JSON.stringify(files)+';':'';cut.push([n.start,M.code[n.end]==='\n'?n.end+1:n.end,v])}
   else if(n.type==='ExportNamedDeclaration'&&n.declaration)cut.push([n.start,n.declaration.start,'']);
   else if(n.type==='ExportNamedDeclaration')cut.push([n.start,n.end,n.specifiers.filter(s=>s.exported.name!==s.local.name&&also.has(s.exported.name)).map(s=>'const '+s.exported.name+'='+names.get(M.own.get(s.local.name))+';').join('')]);
   else if(n.type==='ExportDefaultDeclaration')throw Error('no default exports, please: '+f)}
  const inside=p=>cut.some(([a,b])=>p>=a&&p<b);
  for(const [n,at] of M.sites){const b=bindingOf(mods,M,n),to=b&&names.get(b)||b?.name||n;if(to!==n&&also.get(n)!==b)for(const p of at)if(!inside(p))cut.push([p,p+n.length,short.has(p)?n+':'+to:to])}
  cut.sort((a,b)=>b[0]-a[0]);let t=M.code;for(const [a,b,x] of cut)t=t.slice(0,a)+x+t.slice(b);return t.trim()});
 const given='{'+list.map(f=>{const M=mods.get(f);return JSON.stringify(f)+':{given:'+JSON.stringify([...M.exports])+',late:'+late(f)+',own:{'+[...M.own.values()].map(b=>{const n=names.get(b);return 'get '+b.name+'(){return '+n+'}'+(/^(let|var|function)$/.test(b.kind)?',set '+b.name+'(v){'+n+'=v}':'')}).join(',')+'}}'}).join(',')+'}';
 return {text:parts.join('\n')+'\n',given}}
// The bench flies a small craft of its own, assets/test/craft, so what is written down in lab/right does not change with the model. This is
// the list of assets for it, lab/page.mjs hands the files out. CRAFT=own flies the page's.
export const own=process.env.CRAFT==='own';
export const small=files=>own?files:Object.fromEntries(Object.entries(files).filter(([p])=>!p.startsWith('craft/')).flatMap(([p,v])=>p.startsWith('test/craft/')?[[p,v],[p.slice(5),v]]:[[p,v]]));
export function flat(root=ROOT,{cut=[],give=f=>f}={}){
 let texts=sources(root);if(cut.length)texts=cutSources(texts,cut);
 const {mods}=readAll('',texts),run=order(mods).filter(f=>f!=='main.js'),files=give(manifest(root)),page='page/observatory.js',fly=run.filter(f=>f!==page);
 // What the flight takes from the page or the browser must not be hidden by a small name of one of its own modules.
 const taken=new Set;for(const f of fly){const M=mods.get(f);for(const [n,t] of M.taken)if(t.from.endsWith(page))taken.add(n);for(const n of M.outer)taken.add(n)}
 const START='requestAnimationFrame(startup);',P=join(mods,[page]).text,F=join(mods,fly,{taken,files}).text;
 const SLOT=/\nlet flight=.*\n(?=function setFlight\(f\)\{flight=f\}\n)function setFlight.*\n/;
 if(!P.includes('\n'+START+'\n')||!F.includes('\nconst flight=')||!SLOT.test(P))throw Error('the page has changed its shape');
 // The two ends the old hooks hold on to: "tick,enter,exit};" and "requestAnimationFrame(startup);".
 const f2=F.replace(/\nconst flight=(\{.*\});\n/,(m,o)=>{end='return '+o+';\n';return '\n'});var end;
 const main=mods.get('main.js').code.replace(/^import .*\n/gm,'').replace(/^\/\/.*\n/gm,'').replace(/setFlight\(flight\);\n?/,'').trim();
 const js="(()=>{\n'use strict';\n"+P.replace('\n'+START+'\n','\n').replace(SLOT,'\n')+'const flight=(()=>{\n'+f2+main+'\n'+end+'})();\n'+START+'\n})();';
 const frame=fs.readFileSync(path.join(root,'src/index.html'),'utf8').replace(/\r\n/g,'\n').replace('<!--STYLE-->',()=>'<style>\n'+fs.readFileSync(path.join(root,'src/style.css'),'utf8').replace(/\r\n/g,'\n')+'</style>');
 return frame.replace('<!--SCRIPT-->',()=>'<script>\n'+js+'</script>')}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){const t=flat(process.argv[3]||ROOT,{cut:JSON.parse(process.env.CUT||'[]')});fs.writeFileSync(process.argv[2],t);console.log(process.argv[2],t.length)}

// How long is a program once every call in it is written out? So Direct3D takes it, and its time grows with about the square of that. No browser.
//   node tools/test/unfold.mjs                 the flight's programs, the longest first, and what in each stands there most often
//   node tools/test/unfold.mjs water,shape     of these every function that is copied in: how often, its words, what all copies but one come to
// A word is a name, a number or a sign. What only a constant switches off counts here as well. The true seconds: tools/test/weigh.mjs.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';
// The text as the compiler reads it: without what #if leaves out, macros in their places.
export function plain(text){
 const def=new Map,on=[],out=[],sum=e=>{try{return !!Function('return '+e.replace(/defined\s*\(?\s*(\w+)\s*\)?/g,(m,n)=>def.has(n)?1:0).replace(/[A-Za-z_]\w*/g,n=>def.get(n)?.to||0))()}catch{return true}};
 const put=l=>{for(let go=0;go<6;go++){const was=l;l=l.replace(/\b([A-Za-z_]\w*)\b(\s*\()?/g,(m,n,open,at,all)=>{const d=def.get(n);return !d||d.names&&!open?m:d.names?'\u0001'+n+'(':d.to+(open||'')});
  for(let i;(i=l.lastIndexOf('\u0001'))>=0;){const from=l.indexOf('(',i),d=def.get(l.slice(i+1,from)),args=[''];let k=from+1;for(let deep=1;k<l.length;k++){const c=l[k];if('([{'.includes(c))deep++;else if(')]}'.includes(c)&&!--deep)break;if(c===','&&deep===1)args.push('');else args[args.length-1]+=c}
   l=l.slice(0,i)+d.to.replace(/[A-Za-z_]\w*/g,w=>{const a=d.names.indexOf(w);return a<0?w:args[a]??''})+l.slice(k+1)}
  if(l===was)break}return l};
 for(const l of text.replace(/\/\*[^]*?\*\//g,'').replace(/\/\/.*/g,'').replace(/\\\r?\n/g,' ').split('\n')){
  const m=/^\s*#\s*(\w+)\s*(.*?)\s*$/.exec(l),live=on.every(o=>o.now);if(!m){if(live)out.push(l);continue}const [,k,a]=m;
  if(/^if/.test(k)){const yes=live&&(k==='ifdef'?def.has(a):k==='ifndef'?!def.has(a):sum(a));on.push({now:yes,was:yes||!live})}
  else if(k==='elif'||k==='else'){const o=on.at(-1);o.now=!o.was&&(k==='else'||sum(a));o.was||=o.now}
  else if(k==='endif')on.pop();
  else if(live&&k==='define'){const d=/^(\w+)(?:\(([^)]*)\))?\s*(.*)$/.exec(a);def.set(d[1],{names:d[2]?.split(',').map(x=>x.trim()),to:d[3]})}
 }
 return put(out.join('\n'));
}
export const pictures=text=>new Set([...plain(text).matchAll(/layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*out\b/g)].map(m=>m[1])).size||1;
// words: all of it. copies: of each function how often it stands there, its own words, and those with all that it calls.
export function unfold(text){
 const t=plain(text),fn=new Map,copies=new Map,head=/\b(?:void|bool|int|uint|float|[biu]?vec[234]|mat[234](?:x[234])?|[A-Z]\w*)\s+(\w+)\s*\(([^(){};]*)\)\s*\{/g;
 for(let m;m=head.exec(t);){
  let i=head.lastIndex;for(let d=1;d&&i<t.length;i++)d+=t[i]==='{'?1:t[i]==='}'?-1:0;
  const n=/^\s*(void)?\s*$/.test(m[2])?0:m[2].split(',').length;if(!fn.has(m[1]))fn.set(m[1],[]);fn.get(m[1]).push({name:m[1],n,at:m.index,body:t.slice(head.lastIndex,i-1)});head.lastIndex=i;
 }
 // Which of several functions of one name is meant: the number of arguments says it, else the last one that stands before the call.
 const args=(b,i)=>{let n=0,any=false;for(let d=1;i<b.length;i++){const c=b[i];if('([{'.includes(c))d++;else if(')]}'.includes(c)&&!--d)break;if(c===','&&d===1)n++;any||=/\S/.test(c)}return any?n+1:0};
 const read=f=>{if(f.calls)return f;f.own=(f.body.match(/[\w.]+|[^\s\w]/g)||[]).length;f.calls=new Map;for(const c of f.body.matchAll(/\b([A-Za-z_]\w*)\s*\(/g)){const l=fn.get(c[1])?.filter(o=>o.at<f.at);if(!l?.length)continue;const k=args(f.body,c.index+c[0].length),g=l.findLast(o=>o.n===k)||l.at(-1);f.calls.set(g,(f.calls.get(g)||0)+1)}f.all=f.own;for(const [g,k] of f.calls)f.all+=k*read(g).all;return f};
 const go=(f,k)=>{const o=copies.get(f)||copies.set(f,{name:f.name,n:0,own:f.own,all:f.all}).get(f);o.n+=k;for(const [g,q] of f.calls)go(g,k*q)};
 const main=fn.get('main')?.[0];if(!main)return {words:0,copies:[]};go(read(main),1);return {words:main.all,copies:[...copies.values()]};
}
// Every program of the flight: [name, vertex, fragment]. The page lab puts its own clock in the place of Node's, so it gets a process of its own.
export function programs(){
 const f=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'unfold-')),'jobs.json');execFileSync(process.execPath,[path.join(path.dirname(fileURLToPath(import.meta.url)),'programs.mjs'),'texts',f],{stdio:'inherit'});
 const l=JSON.parse(fs.readFileSync(f,'utf8'));fs.rmSync(path.dirname(f),{recursive:true,force:true});return l;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const want=process.argv[2]?.split(',')||[],worth=c=>(c.n-1)*c.own,all=programs().filter(([n])=>!want.length||want.includes(n)).map(([n,,f])=>({n,letters:f.length,pictures:pictures(f),...unfold(f)})).sort((a,b)=>b.words-a.words);
 if(!all.length){console.log('no such program: '+want);process.exit(1)}
 console.log('program                words  letters  pictures');
 for(const o of all){
  const l=o.copies.filter(c=>c.n>1).sort((a,b)=>worth(b)-worth(a));if(!want.length&&o.words<2500&&o.pictures<2)continue;
  console.log(o.n.padEnd(20)+String(o.words).padStart(8)+String(o.letters).padStart(9)+String(o.pictures).padStart(10)+(want.length?'':'   '+l.slice(0,4).map(c=>c.n+' x '+c.name+' of '+c.own).join(', ')));
  if(want.length)for(const c of l.filter(c=>worth(c)>40))console.log('  '+String(c.n).padStart(4)+' x '+c.name.padEnd(22)+String(c.own).padStart(6)+' words, with what it calls '+String(c.all).padStart(6)+', all copies but one '+String(worth(c)).padStart(6));
 }
}

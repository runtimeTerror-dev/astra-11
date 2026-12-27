// Finds without a browser what would only show in one: names that nobody declared or took, takes that go
// nowhere, modules that need something of another before it has run, assets that are not there.
// node tools/check.mjs [project folder]      exit code 1 if anything is wrong. Fast, uses no graphics card.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath,pathToFileURL} from 'node:url';
import {full} from 'acorn-walk';import {readAll,resolve,order,exported,loadNeeds} from './names.mjs';
// What lies in assets/: path: bytes.
export function listed(root){const dir=path.join(root,'assets'),out={},walk=d=>{for(const e of fs.readdirSync(path.join(dir,d),{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:1)){const p=d?d+'/'+e.name:e.name;if(e.name.startsWith('.')||e.name.endsWith('.md'))continue;if(e.isDirectory())walk(p);else out[p]=fs.statSync(path.join(dir,p)).size}};if(fs.existsSync(dir))walk('');return out}
// Where the page is published: `homepage` in package.json and nowhere else. The head of the page writes %HOME% for it, or a card of it would lead to
// somebody else's page. It also says nothing of its size, which changes. Copies from before that name no homepage and are let through.
export const home=root=>{const f=path.join(root,'package.json');return fs.existsSync(f)?JSON.parse(fs.readFileSync(f,'utf8')).homepage:undefined};
function head(root){
 const f=path.join(root,'src/index.html'),at=home(root);if(!fs.existsSync(f))return [];const t=fs.readFileSync(f,'utf8').split('</head>')[0],wrong=[];if(!at&&!t.includes('%HOME%'))return wrong;
 if(!/^https:\/\/[^\s"]+\/$/.test(at||''))wrong.push('package.json: homepage has to be the address of the published page, with a / at its end');
 for(const [,k,v] of t.matchAll(/<meta (?:property|name)="([^"]+)" content="([^"]*)">/g)){
  if(/:(url|image)$/.test(k)&&v!=='%HOME%'&&!(v.startsWith('%HOME%')&&fs.existsSync(path.join(root,v.slice(6)))))wrong.push('src/index.html: '+k+' is '+v+', and that is not %HOME% or a file beside the page');
  else if(/https?:\/\//.test(v))wrong.push('src/index.html: '+k+' has an address of its own, '+v);
  if(/\b(single|one)\b[^.]*\bfile\b|\d\s*[KM]B\b/i.test(v))wrong.push('src/index.html: '+k+' speaks of the size of the page, or of a single file: '+v)}
 for(const k of ['og:url','og:image','twitter:image'])if(!t.includes('="'+k+'"'))wrong.push('src/index.html: there is no '+k);
 return wrong;
}
// Functions and values that nobody takes and nobody uses. Those that a test names are left out, a test page shows it everything, and so is the page as
// it was before the flight (src/page).
function idle(mods,root){
 const taken=new Set,tests=new Set,out=[],look=d=>{if(fs.existsSync(d))for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())look(p);else if(/\.m?js$/.test(e.name))for(const w of fs.readFileSync(p,'utf8').match(/[A-Za-z_$][\w$]*/g)||[])tests.add(w)}};look(path.join(root,'tools/test'));
 for(const M of mods.values())for(const i of M.imports){const N=mods.get(resolve(M.file,i.from));for(const s of i.names){const b=N&&s.name!=='*'&&exported(mods,N,s.name);taken.add(b?b.module.file+' '+b.name:resolve(M.file,i.from)+' '+s.name)}}
 for(const M of mods.values())if(!M.file.startsWith('page/')){const used=new Set([...M.refs.values()].filter(r=>!r.write).map(r=>r.name));
  for(const [n,b] of M.own)if(!used.has(n)&&!tests.has(n)&&!taken.has(M.file+' '+n)&&!taken.has(M.file+' *'))out.push(M.file+':'+b.node.loc.start.line+' '+n+' is used by nobody')}
 return out;
}
// Functions in the texts of the shaders that no main() leads to, however the texts are put together. All functions of one name count as one, and a name
// that stands in a piece of script counts as asked for, or ends in what follows a gap in a text (name+'Look(q)'). So what is named here is surely never run.
function idleShaders(mods){
 const defs=new Map,asked=new Set(['main']),ends=new Set,words=t=>t.match(/[A-Za-z_]\w*/g)||[],out=[];
 for(const M of mods.values())full(M.ast,n=>{
  const text=n.type==='TemplateLiteral'?n.quasis.map(q=>q.value.cooked).join('\u0001'):n.type==='Literal'&&typeof n.value==='string'?n.value:'';if(!text)return;
  for(const [,w] of text.matchAll(/(?:^|\u0001)(\w+)\s*\(/g))ends.add(w);
  let t=text.replace(/\/\/[^\n]*/g,'').replace(/\/\*[\s\S]*?\*\//g,'').replace(/\b\w+\s+\w+\s*\([^(){};]*\)\s*;/g,x=>/^(return|else)\b/.test(x)?x:''),rest='',last=0,m;const re=/\b(\w+)\s+(\w+)\s*\([^(){};]*\)\s*\{/g;
  while(m=re.exec(t)){if(/^(else|return|new|function|case)$/.test(m[1])||/^(if|for|while|switch)$/.test(m[2]))continue;let k=re.lastIndex,d=1;while(d&&k<t.length){const c=t[k++];d+=c==='{'?1:c==='}'?-1:0}
   if(d)break;rest+=t.slice(last,m.index)+' ';last=re.lastIndex=k;if(!defs.has(m[2]))defs.set(m[2],{at:M.file+':'+n.loc.start.line,letters:0,calls:new Set});const f=defs.get(m[2]);f.letters+=k-m.index;for(const w of words(t.slice(m.index+m[0].length,k)))f.calls.add(w)}
  for(const w of words(rest+t.slice(last)))asked.add(w)});
 for(const n of defs.keys())for(const w of ends)if(n!==w&&n.endsWith(w))asked.add(n);
 const todo=[...asked];while(todo.length)for(const w of defs.get(todo.pop())?.calls||[])if(!asked.has(w)){asked.add(w);todo.push(w)}
 for(const [n,f] of defs)if(!asked.has(n))out.push(f.at+' the shader function '+n+' is reached from no main(), '+f.letters+' letters');
 return out;
}
export function check(root,{texts}={}){
 const {mods,errors}=readAll(path.join(root,'src'),texts),notes=[],at=(M,n)=>M.file+':'+n.loc.start.line+':'+(n.loc.start.column+1);
 for(const M of mods.values()){
  for(const [n,node] of M.free)errors.push(at(M,node)+' '+n+' is used, but neither declared nor imported');
  const used=new Set([...M.refs.values()].map(r=>r.name).concat([...M.exports.values()]));
  const once=new Set;
  for(const i of M.imports){const N=mods.get(resolve(M.file,i.from));
   if(once.has(resolve(M.file,i.from)))errors.push(at(M,i.node)+' '+i.from+' is imported a second time');once.add(resolve(M.file,i.from));
   if(!i.from.startsWith('.')){if(!i.from.startsWith('virtual:'))errors.push(at(M,i.node)+' '+i.from+' is not a file of ours');continue}
   if(!N){errors.push(at(M,i.node)+' there is no '+resolve(M.file,i.from));continue}
   for(const s of i.names){if(s.name!=='*'&&!exported(mods,N,s.name))errors.push(at(M,s.node)+' '+s.name+' is not exported by '+N.file);
    if(s.as&&!used.has(s.as))errors.push(at(M,s.node)+' '+s.as+' is imported and never used')}}
  for(const [out,name] of M.exports)if(name!=='default'&&!M.own.has(name)&&!M.taken.has(name))errors.push(M.file+' exports '+out+', which it does not have');
  for(const r of M.refs.values())if(r.write&&M.taken.has(r.name))errors.push(at(M,r.node)+' '+r.name+' belongs to '+resolve(M.file,M.taken.get(r.name).from)+' and can only be set there')}
 errors.push(...head(root));
 // Two systems of one name: a test or another module that asks for it by name gets the wrong one, and nobody hears of it. The volumes of the sky have names of their own.
 const called=new Map;for(const M of mods.values())full(M.ast,n=>{
  if(n.type!=='CallExpression'||n.callee.type!=='Identifier')return;const from=M.taken.get(n.callee.name),list=from&&resolve(M.file,from.from);if(from?.name!=='add'||!/^(base\/systems|sky\/volumes)\.js$/.test(list))return;
  const name=n.arguments[0]?.properties?.find(p=>p.key?.name==='name')?.value.value;if(typeof name!=='string')return;const key=list+' '+name;if(called.has(key))errors.push(at(M,n)+' there is a system called '+name+' already, in '+called.get(key));else called.set(key,M.file)});
 // Every asset that is named as a whole, in a call of asset() or load() or anywhere else, has to be there.
 const files=listed(root),tops=new Set(Object.keys(files).map(f=>f.split('/')[0]+'/')),same=new Map(Object.keys(files).map(f=>[f.toLowerCase(),f]));
 for(const M of mods.values())if(M.file!=='base/assets.js'){
  const asks=new Set([...M.taken].filter(([,t])=>resolve(M.file,t.from)==='base/assets.js'&&/^(asset|load|bytesOf)$/.test(t.name)).map(([n])=>n)),sure=new Set,text=n=>n.type==='Literal'&&typeof n.value==='string'?n.value:n.type==='TemplateLiteral'&&!n.expressions.length?n.quasis[0].value.cooked:null;
  full(M.ast,n=>{if(n.type==='CallExpression'&&asks.has(n.callee.name)&&n.arguments[0])for(const a of n.arguments[0].type==='ArrayExpression'?n.arguments[0].elements:[n.arguments[0]])if(a)sure.add(a)});
  full(M.ast,n=>{const p=text(n);if(p===null||files[p]!==undefined||!sure.has(n)&&!(p.length<200&&/^[\w-]+\/[^\s*]*\.\w{2,5}$/.test(p)&&tops.has(p.split('/')[0]+'/')))return;const q=same.get(p.toLowerCase());errors.push(at(M,n)+' there is no asset '+p+(q?', but '+q:''))})}
 // What runs before what. Function declarations are there from the start, everything else once its module has run.
 if(!errors.length){
  const run=order(mods),place=new Map(run.map((f,i)=>[f,i])),cache=new Map(),below=new Map();
  // All modules that f brings along.
  const reach=f=>{if(below.has(f))return below.get(f);const s=new Set,todo=[f];while(todo.length)for(const i of mods.get(todo.pop()).imports){const p=resolve(i.at,i.from);if(mods.has(p)&&!s.has(p)){s.add(p);todo.push(p)}}below.set(f,s);return s};
  for(const M of mods.values())for(const i of M.imports)i.at=M.file;
  for(const f of mods.keys())if(!place.has(f))notes.push(f+' is not reached from main.js');
  if(!texts)notes.push(...idle(mods,root),...idleShaders(mods));
  for(const f of run){const M=mods.get(f),said=new Set;for(const {by,binding:b,way} of loadNeeds(mods,M,cache)){
   if(b.kind==='function')continue;const N=b.module,line=at(M,M.ast.body[by]),how=way?' (through '+way+')':'';
   if(N===M){if(b.stmt>by)errors.push(line+' needs '+b.name+' before it is made'+how)}
   else if(place.get(N.file)>place.get(f))errors.push(line+' needs '+b.name+' of '+N.file+' while it loads, but that loads later'+how);
   // It works today, but the next import anywhere could turn the order around.
   else if(reach(N.file).has(f)&&!said.has(b)){said.add(b);errors.push(line+' needs '+b.name+' of '+N.file+' while it loads, and that brings in '+f+' again. Move '+b.name+' to a module that imports less'+how)}}}}
 return {errors,notes,mods};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const root=path.resolve(process.argv[2]||path.join(path.dirname(fileURLToPath(import.meta.url)),'..')),t=performance.now(),{errors,notes,mods}=check(root);
 for(const e of errors)console.log(e);for(const n of notes)console.log('note: '+n);
 console.log((errors.length?errors.length+' errors':'All right')+', '+mods.size+' modules, '+Math.round(performance.now()-t)+' ms');process.exitCode=errors.length?1:0}

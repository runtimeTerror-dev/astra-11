// Reads the modules and says which names they declare, take, give and use, and what each needs while it loads.
import fs from 'node:fs';import path from 'node:path';import * as acorn from 'acorn';import {analyze} from 'eslint-scope';
const isFn=n=>n&&/^(FunctionExpression|ArrowFunctionExpression|FunctionDeclaration)$/.test(n.type);
export const namesOf=p=>!p?[]:p.type==='Identifier'?[p.name]:p.type==='ObjectPattern'?p.properties.flatMap(q=>namesOf(q.value||q.argument)):p.type==='ArrayPattern'?p.elements.flatMap(namesOf):p.type==='AssignmentPattern'?namesOf(p.left):p.type==='RestElement'?namesOf(p.argument):[];
// What the browser brings along, as far as it is used here. A name that is missing in this list and nowhere declared is an error.
export const BROWSER=new Set('window document navigator location performance history screen localStorage sessionStorage innerWidth innerHeight devicePixelRatio matchMedia requestAnimationFrame cancelAnimationFrame addEventListener removeEventListener dispatchEvent getComputedStyle Image ImageData ImageBitmap createImageBitmap OffscreenCanvas HTMLCanvasElement HTMLElement Path2D AudioContext webkitAudioContext OfflineAudioContext AudioWorkletNode PeriodicWave Worker XMLHttpRequest FontFace ResizeObserver IntersectionObserver MutationObserver PerformanceObserver Event CustomEvent PointerEvent KeyboardEvent WebGL2RenderingContext VideoFrame MediaRecorder ImageDecoder'.split(' '));
const known=n=>n in globalThis||BROWSER.has(n);
// file: path below src with forward slashes.
export function read(file,code){
 const ast=acorn.parse(code,{ecmaVersion:'latest',sourceType:'module',ranges:true,locations:true}),sm=analyze(ast,{ecmaVersion:2024,sourceType:'module'}),top=sm.globalScope.childScopes[0];
 const M={file,code,ast,own:new Map(),imports:[],exports:new Map(),refs:new Map(),free:new Map(),taken:new Map(),outer:new Set()};
 const own=(n,stmt,node,kind,init)=>M.own.set(n,{module:M,name:n,stmt,node,kind,init});
 ast.body.forEach((n,i)=>{
  if(n.type==='ImportDeclaration'){M.imports.push({from:n.source.value,node:n,names:n.specifiers.map(s=>({name:s.type==='ImportSpecifier'?s.imported.name:s.type==='ImportNamespaceSpecifier'?'*':'default',as:s.local.name,node:s}))});return}
  if(n.type==='ExportAllDeclaration'){M.imports.push({from:n.source.value,node:n,names:[],all:true});return}
  if(n.type==='ExportNamedDeclaration'&&n.source)M.imports.push({from:n.source.value,node:n,names:n.specifiers.map(s=>({name:s.local.name,as:null,out:s.exported.name,node:s}))});
  const d=n.type==='ExportNamedDeclaration'?n.declaration:n.type==='ExportDefaultDeclaration'?null:n,give=n.type==='ExportNamedDeclaration'&&n.declaration;
  if(d?.type==='VariableDeclaration')for(const v of d.declarations)for(const x of namesOf(v.id)){own(x,i,v,d.kind,v.id.type==='Identifier'?v.init:null);if(give)M.exports.set(x,x)}
  else if(d?.type==='FunctionDeclaration'||d?.type==='ClassDeclaration'){own(d.id.name,i,d,d.type==='FunctionDeclaration'?'function':'class',d);if(give)M.exports.set(d.id.name,d.id.name)}
  if(n.type==='ExportNamedDeclaration'&&!n.source)for(const s of n.specifiers)M.exports.set(s.exported.name,s.local.name);
  if(n.type==='ExportDefaultDeclaration')M.exports.set('default','default')});
 for(const i of M.imports)for(const s of i.names)if(s.as)M.taken.set(s.as,{from:i.from,name:s.name,node:s.node});
 for(const scope of sm.scopes)for(const r of scope.references){
  if(r.resolved&&r.resolved.scope!==top)continue;
  const n=r.identifier.name;if(r.resolved)M.refs.set(r.identifier.range[0],{name:n,node:r.identifier,write:r.isWrite()&&!r.init});
  else{M.outer.add(n);if(!known(n))M.free.set(n,r.identifier)}}
 // Every place where a name of the module's own level stands, for renaming.
 M.sites=new Map(top.variables.map(v=>[v.name,[...new Set([...v.identifiers,...v.references.map(r=>r.identifier)].map(n=>n.range[0]))]]));
 return M;
}
export const resolve=(from,to)=>path.posix.normalize(path.posix.join(path.posix.dirname(from),to));
// All modules below src, or those of a map of texts.
export function readAll(src,texts){
 const all=new Map(),walk=d=>{for(const e of fs.readdirSync(path.join(src,d),{withFileTypes:true})){const p=d?d+'/'+e.name:e.name;if(e.isDirectory())walk(p);else if(e.name.endsWith('.js'))all.set(p,fs.readFileSync(path.join(src,p),'utf8').replace(/\r\n/g,'\n'))}};
 if(texts)for(const [f,t] of texts)all.set(f,t);else walk('');
 const mods=new Map(),errors=[];
 for(const [f,t] of all)try{mods.set(f,read(f,t))}catch(e){errors.push(f+(e.loc?':'+e.loc.line+':'+(e.loc.column+1):'')+' '+e.message)}
 return {mods,errors};
}
// The binding behind a name in a module: its own, or through the imports the one of another. null: there is none.
export function bindingOf(mods,M,name,seen=new Set){
 const o=M.own.get(name);if(o)return o;const t=M.taken.get(name);if(!t)return null;
 return exported(mods,mods.get(resolve(M.file,t.from)),t.name,seen)}
export function exported(mods,N,name,seen=new Set){
 if(!N||seen.has(N.file+' '+name))return null;seen.add(N.file+' '+name);
 if(N.exports.has(name))return bindingOf(mods,N,N.exports.get(name),seen);
 for(const i of N.imports){const s=i.names.find(s=>s.out===name);if(s)return exported(mods,mods.get(resolve(N.file,i.from)),s.name,seen);if(i.all){const b=exported(mods,mods.get(resolve(N.file,i.from)),name,seen);if(b)return b}}
 return null}
// The order in which the browser runs them, and what the entry does not reach.
export function order(mods,entry='main.js'){
 const out=[],seen=new Set,walk=f=>{if(seen.has(f))return;seen.add(f);const M=mods.get(f);if(!M)return;for(const i of M.imports)walk(resolve(f,i.from));out.push(f)};walk(entry);return out}
// Callbacks of these run later, not while the module loads.
// So does what is only put away: v=>x=v.
const setter=f=>isFn(f)&&f.params.length===1&&f.body.type==='AssignmentExpression'&&f.body.right.name===f.params[0].name;
const LATER=new Set('addEventListener removeEventListener setTimeout setInterval requestAnimationFrame queueMicrotask requestIdleCallback then catch finally toBlob observe'.split(' '));
// Names whose value is needed, and functions that run, when a piece of code runs.
function piece(mods,M,root,body){
 const needs=new Map(),runs=new Set();
 const bind=n=>{const r=M.refs.get(n.start);return r&&bindingOf(mods,M,r.name)};
 const call=b=>{const f=b?.init;if(isFn(f))runs.add(b)};
 const go=n=>{
  if(!n||typeof n.type!=='string')return;
  if(isFn(n)||n.type==='MethodDefinition')return;
  if(n.type==='Property'&&isFn(n.value)&&(n.method||n.kind!=='init'))return;
  if(n.type==='Identifier'){const b=bind(n);if(b&&!needs.has(b))needs.set(b,n);return}
  if(n.type==='CallExpression'||n.type==='NewExpression'){
   const c=n.callee,m=c.type==='MemberExpression',name=m?!c.computed&&c.property.name:c.type==='Identifier'&&c.name;
   if(isFn(c)){for(const p of c.params)go(p);go(c.body)}
   else{go(c);if(c.type==='Identifier')call(bind(c));
    else if(m&&c.object.type==='Identifier'){const o=bind(c.object),p=o?.init?.type==='ObjectExpression'&&o.init.properties.find(p=>p.key?.name===name);if(p&&isFn(p.value))runs.add({module:o.module,name:o.name+'.'+name,init:p.value})}}
   const later=LATER.has(name)||c.type==='Identifier'&&setter(bind(c)?.init);
   for(const a of n.arguments){
    if(later&&(isFn(a)||a.type==='Identifier')){if(!isFn(a))go(a);continue}
    if(isFn(a)){for(const p of a.params)go(p);go(a.body)}else{go(a);if(a.type==='Identifier')call(bind(a))}}
   return}
  for(const k in n){if(k==='loc'||k==='range'||k==='start'||k==='end')continue;const v=n[k];if(Array.isArray(v))for(const x of v)go(x);else if(v&&typeof v==='object')go(v)}};
 if(body){for(const p of root.params)go(p);go(root.body)}else go(root);
 return {needs,runs};
}
// Everything a module needs while it loads. Gives [{by: statement, binding, node, way: functions it goes through}].
export function loadNeeds(mods,M,cache=new Map){
 const out=[];
 M.ast.body.forEach((stmt,i)=>{
  if(/^(Import|ExportAll)/.test(stmt.type)||stmt.type==='ExportNamedDeclaration'&&!stmt.declaration)return;
  const d=stmt.declaration||stmt;if(d.type==='FunctionDeclaration')return;
  const start=piece(mods,M,d),seen=new Set(),got=new Set(),todo=[[start,'']];
  while(todo.length){const [p,way]=todo.pop();
   for(const [b,n] of p.needs)if(!got.has(b)){got.add(b);out.push({by:i,binding:b,node:n,way})}
   for(const f of p.runs){const k=f.init;if(seen.has(k))continue;seen.add(k);if(!cache.has(k))cache.set(k,piece(mods,f.module,k,true));todo.push([cache.get(k),way+(way?' > ':'')+f.name])}}});
 return out;
}

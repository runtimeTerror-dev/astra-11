// Puts the page together. node tools/build.mjs writes index.html and build/ into the project folder, with a folder behind it
// everything that has to be published into that one. --test: a test page. --plain: not minified. CUT works as in tests.
// build({root,test,cut,out,minify}) gives {html, script, name, map, files, errors}: html holds the script when it is a
// test build, else it asks for build/<name>. out: a folder to write to, none by default.
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';import {fileURLToPath,pathToFileURL} from 'node:url';
import esbuild from 'esbuild';import {check,home,listed} from './check.mjs';import {readAll,read,exported,resolve} from './names.mjs';
export const ROOT=path.join(path.dirname(fileURLToPath(import.meta.url)),'..');
const hash=t=>createHash('sha256').update(t).digest('hex').slice(0,8);
// What lies in assets/: path: [hash, bytes]. The hash is asked for again only when the file has changed. The craft's description goes
// into the page itself, as a third part: where its seat, its engines and its weight are has to be known even if its picture does not come.
const seen=new Map(),INSIDE=/(^|\/)craft\/fighter\.json$/;
// What lies in assets/test/ is for test pages only.
export function manifest(root=ROOT,test=true){
 return Object.fromEntries(Object.entries(listed(root)).filter(([p])=>test||!p.startsWith('test/')).map(([p,n])=>{const f=path.join(root,'assets',p),key=f+n+fs.statSync(f).mtimeMs;if(!seen.has(key))seen.set(key,hash(fs.readFileSync(f)));return [p,INSIDE.test(p)?[seen.get(key),n,fs.readFileSync(f,'utf8')]:[seen.get(key),n]]}))}
export function sources(root=ROOT){const {mods,errors}=readAll(path.join(root,'src'));if(errors.length)throw Error(errors.join('\n'));return new Map([...mods].map(([f,M])=>[f,M.code]))}
// Changes the sources on their way, as if all of them were one text: [[old,new],...], the first place each. For trying things and for tests.
export function cutSources(texts,cut,say=(...a)=>console.log(...a)){
 const out=new Map(texts),esc=t=>t.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),touched=new Set;
 for(const [old,neu] of cut){
  let hit=[...out.keys()].find(f=>out.get(f).includes(old));
  if(hit)out.set(hit,out.get(hit).replace(old,()=>neu));
  else{ // Over the start of a declaration that is exported now.
   const like=new RegExp(esc(old).replace(/\n(?=(?:async function|function|const|let|class)\b)/g,'\n(?:export )?'));hit=[...out.keys()].find(f=>like.test(out.get(f)));
   if(hit)out.set(hit,out.get(hit).replace(like,()=>neu))}
  if(hit)touched.add(hit);else say('CUT: nothing like',old)}
 return touched.size?mend(out,texts):out;
}
// Changed text may use names that its module did not take, and lose an "export". Both are put right here.
export function mend(texts,was=new Map){
 const {mods,errors}=readAll('',texts);if(errors.length)throw Error(errors.join('\n'));
 const add=new Map(),need=new Map(),give=(f,n)=>{if(!mods.get(f).exports.has(n)){if(!need.has(f))need.set(f,new Set);need.get(f).add(n)}};
 for(const M of mods.values()){
  for(const i of M.imports){const N=mods.get(resolve(M.file,i.from));if(N)for(const s of i.names)if(s.name!=='*'&&!exported(mods,N,s.name)&&N.own.has(s.name))give(N.file,s.name)}
  for(const n of M.free.keys()){
   const b=[...mods.values()].filter(N=>N.exports.has(n)||N.own.has(n)).sort((a,b)=>late(a.file)-late(b.file)||b.exports.has(n)-a.exports.has(n))[0];
   if(!b)continue;give(b.file,n);if(!add.has(M.file))add.set(M.file,new Map);const t=add.get(M.file),f=b.file;if(!t.has(f))t.set(f,new Set);t.get(f).add(n)}}
 const out=new Map(texts);
 for(const [f,s] of need)out.set(f,out.get(f)+'\nexport {'+[...s].join(',')+'};\n');
 for(const [f,t] of add)out.set(f,[...t].map(([g,s])=>{const r=path.posix.relative(path.posix.dirname(f),g);return 'import {'+[...s].join(',')+"} from '"+(r.startsWith('.')?r:'./'+r)+"';\n"}).join('')+out.get(f));
 return out;
}
// Where several modules have a name, a test or a cut that asks for it bare means the first by this: the flight, then the
// page, then the modules with many small names of their own.
const LATE=/^(craft\/(?!inside|state)|hole\/kerr|ui\/(gauges|story|instruments))/;
export const late=f=>f.startsWith('page/')?1:LATE.test(f)?2:0;
// A test build hands out every name of every module. They stay live: what a test reads is what is there now, and a variable
// or a function can be put in place of another.
export function handOut(file,code){
 const M=read(file,code),own=[...M.own.values()].map(b=>'get '+b.name+'(){return '+b.name+'}'+(/^(let|var|function)$/.test(b.kind)?',set '+b.name+'(v){'+b.name+'=v}':''));
 return code+"\nimport {names as names$} from 'virtual:names';\nnames$["+JSON.stringify(file)+']={given:'+JSON.stringify([...M.exports])+',late:'+late(file)+',own:{'+own.join(',')+'}};\n'}
// Which scripts stay in a folder when a new one comes: that one, and what the page published last asks for, because a browser may still hold that page.
// Published is what is committed there. Where nothing is, it is the page that lies there.
export function staying(out,name){
 let page='';try{page=execFileSync('git',['show','HEAD:./index.html'],{cwd:out,encoding:'utf8',stdio:['ignore','pipe','ignore'],maxBuffer:2**27})}catch{try{page=fs.readFileSync(path.join(out,'index.html'),'utf8')}catch{}}
 return [name,/build\/(astra-[0-9a-f]{8}\.js)/.exec(page)?.[1]]}
// quiet: cuts that may miss. hook: code for a test page, run once everything is there. It sees every name. give: changes the list of what lies in assets/.
export async function build({root=ROOT,test=false,cut=[],quiet=[],hook='',out=null,minify=!test,checked=true,give=f=>f}={}){
 root=path.resolve(root);const files=give(manifest(root,test));let texts=sources(root);
 if(quiet.length)texts=cutSources(texts,quiet,()=>{});if(cut.length)texts=cutSources(texts,cut);
 if(checked){const {errors}=check(root,{texts});if(errors.length)return {errors,html:'',script:'',files}}
 const src=path.join(root,'src'),rel=p=>path.relative(src,p).replaceAll('\\','/');
 const plugin={name:'astra',setup(b){
  b.onResolve({filter:/^virtual:/},a=>({path:a.path,namespace:'virtual'}));
  b.onLoad({filter:/.*/,namespace:'virtual'},a=>({contents:a.path==='virtual:assets'?'export default '+JSON.stringify(files):a.path==='virtual:names'?'export const names={};':
   "import './src/main.js';\nimport {names} from 'virtual:names';\nimport {hook} from './tools/test/hook.js';\nhook(names);",resolveDir:root,loader:'js'}));
  b.onLoad({filter:/\.js$/},a=>{const f=rel(a.path),t=texts.get(f);if(t===undefined)return null;return {contents:test?handOut(f,t):t,loader:'js'}})}};
 const r=await esbuild.build({entryPoints:[test?'virtual:entry':path.join(src,'main.js')],absWorkingDir:root,bundle:true,write:false,outfile:path.join(root,'build/astra.js'),format:'iife',target:'esnext',charset:'utf8',legalComments:'none',minify,sourcemap:'external',sourcesContent:true,logLevel:'silent',plugins:[plugin]}).catch(e=>({errors:e.errors?.length?e.errors:[{text:String(e.stack||e)}]}));
 if(r.errors?.length)return {errors:r.errors.map(e=>(e.location?e.location.file+':'+e.location.line+':'+(e.location.column+1)+' ':'')+e.text),html:'',script:'',files};
 const get=x=>r.outputFiles.find(f=>f.path.endsWith(x)).text,script=get('.js'),map=get('.js.map'),name='astra-'+hash(script)+'.js';
 const frame=fs.readFileSync(path.join(src,'index.html'),'utf8').replace(/\r\n/g,'\n').replaceAll('%HOME%',home(root)).replace('<!--STYLE-->',()=>'<style>\n'+fs.readFileSync(path.join(src,'style.css'),'utf8').replace(/\r\n/g,'\n')+'</style>');
 const html=test?frame.replace('<!--SCRIPT-->',()=>'<script>\n'+script.replaceAll('</script','<\\/script')+'</script>'+(hook?'<script>new Function("T",'+JSON.stringify('with(T){'+hook+'\n}').replaceAll('</','<\\/')+')(A.T)</script>':'')):frame.replace('<title>',()=>'<link rel="preload" href="build/'+name+'" as="script">\n<title>').replace('<!--SCRIPT-->',()=>'<script src="build/'+name+'" onerror="document.getElementById(\'loading\').className=\'lost\'"></script>');
 if(out){
  const dir=path.join(out,'build'),stay=staying(out,name);fs.mkdirSync(dir,{recursive:true});for(const f of fs.readdirSync(dir))if(/^astra-[0-9a-f]{8}\.js$/.test(f)&&!stay.includes(f))fs.unlinkSync(path.join(dir,f));
  if(!test){fs.writeFileSync(path.join(dir,name),script);
   // The map stays at home: the published page does not name it.
   const maps=path.join(root,'.maps');fs.mkdirSync(maps,{recursive:true});for(const f of fs.readdirSync(maps))if(/^astra-[0-9a-f]{8}\.js\.map$/.test(f)&&f!==name+'.map')fs.unlinkSync(path.join(maps,f));fs.writeFileSync(path.join(maps,name+'.map'),map)}
  fs.writeFileSync(path.join(out,'index.html'),html);
  if(!test&&path.resolve(out)!==root)for(const f of ['assets','mobile','preview.jpg','.nojekyll']){const a=path.join(root,f);if(fs.existsSync(a))fs.cpSync(a,path.join(out,f),{recursive:true,filter:x=>!x.endsWith('.md')&&x!==path.join(root,'assets','test')})}}
 return {errors:[],html,script,name,map,files};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const a=process.argv.slice(2),flag=n=>a.includes('--'+n),t=performance.now(),dir=a.find(x=>!x.startsWith('--'));
 const r=await build({test:flag('test'),minify:!flag('test')&&!flag('plain'),cut:JSON.parse(process.env.CUT||'[]'),out:dir?path.resolve(dir):ROOT});
 for(const e of r.errors)console.log(e);
 if(r.errors.length)process.exit(1);
 const kb=n=>(n/1024).toFixed(1)+' KB',gz=t=>kb(zlib.gzipSync(t,{level:9}).length),list=Object.entries(r.files);
 console.log('index.html '+kb(Buffer.byteLength(r.html))+' ('+gz(r.html)+' zipped)'+(flag('test')?'':', build/'+r.name+' '+kb(Buffer.byteLength(r.script))+' ('+gz(r.script)+' zipped)')+', '+list.length+' assets '+kb(list.reduce((s,[,[,n]])=>s+n,0))+', '+Math.round(performance.now()-t)+' ms');
}

// How long does Direct3D build at each program? Without the card and without a turn: Chrome's own compiler in a browser that draws on the processor.
//   node tools/test/weigh.mjs                   all of the flight's programs, the slowest first, and the table that render/programs.js needs
//   node tools/test/weigh.mjs land,water        some of them. A pattern goes as well: /^vap/
// first: beside the page, on a thread of its own. second: once more on the thread that draws, for a program that paints several pictures; that stops
// the page, the loading screen too. Seconds of processor time, so they hold while others work, about half as much on a quiet machine. The time grows
// with more than the square of the length: one great function called at two places costs more than twice. PROJECT=<another copy>. AT=6 at once.
import fs from 'node:fs';import http from 'node:http';import os from 'node:os';import path from 'node:path';import {execFileSync,spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
const want=(process.argv[2]||'/./').split(','),pick=n=>want.some(w=>w[0]==='/'?new RegExp(w.slice(1,w.lastIndexOf('/'))).test(n):w===n),AT=+(process.env.AT||6);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'weigh-')),list=path.join(dir,'jobs.json');
execFileSync(process.execPath,[path.join(path.dirname(fileURLToPath(import.meta.url)),'programs.mjs'),'texts',list],{stdio:'inherit'});
// The trace names nobody. So every program carries its number in a line that never comes true.
const jobs=JSON.parse(fs.readFileSync(list,'utf8')).filter(([n])=>pick(n)).map(([n,v,f],i)=>[n,v,f.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/g,m=>m+'if(gl_FragCoord.x==-'+(1000001+i)+'.)discard;'),f.length]);
if(!jobs.length){console.log('no such program: '+want);process.exit(1)}
const srv=http.createServer((q,r)=>{const j=q.url.includes('jobs');r.writeHead(200,{'content-type':j?'application/json':'text/html'});r.end(j?JSON.stringify(jobs):'<!doctype html><canvas id=c></canvas>')});await new Promise(d=>srv.listen(0,'127.0.0.1',d));
const port=9800+Math.floor(Math.random()*90),ch=spawn(process.env.BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+path.join(dir,'folder'),'--no-first-run','--use-gl=angle','--use-angle=d3d11-warp','--ignore-gpu-blocklist','--disable-background-networking','--disable-component-update','http://127.0.0.1:'+srv.address().port+'/'],{stdio:'ignore'});
let bad=0,page;const rest=t=>new Promise(d=>setTimeout(d,t));for(let i=0;i<300&&!page;i++){try{page=(await(await fetch('http://127.0.0.1:'+port+'/json')).json()).find(t=>t.type==='page')}catch{}if(!page)await rest(100)}
const ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(d=>ws.onopen=d);let id=0,over;const wait=new Map,events=[],done=new Promise(d=>over=d);
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){wait.get(m.id)?.(m);wait.delete(m.id)}else if(m.method==='Tracing.dataCollected')events.push(...m.params.value);else if(m.method==='Tracing.tracingComplete')over()};
const send=(method,params={})=>new Promise(d=>{const i=++id;wait.set(i,d);ws.send(JSON.stringify({id:i,method,params}))}),ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails)throw Error(JSON.stringify(r.result.exceptionDetails).slice(0,600));return r.result?.result?.value};
try{
 for(let i=0;i<100&&!await ev("document.readyState==='complete'&&!!document.getElementById('c')");i++)await rest(100);
 await send('Tracing.start',{traceConfig:{recordMode:'recordAsMuchAsPossible',includedCategories:['gpu.angle']},transferMode:'ReportEvents'});
 const wrong=await ev(`(async()=>{
  const jobs=await(await fetch('/jobs')).json(),gl=document.getElementById('c').getContext('webgl2'),x=gl.getExtension('KHR_parallel_shader_compile'),wrong=[];for(const e of ['EXT_color_buffer_float','OES_texture_float_linear'])gl.getExtension(e);
  const one=async([n,v,f])=>{
   const p=gl.createProgram(),l=[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].map(([t,s])=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);gl.attachShader(p,o);return o});gl.linkProgram(p);
   while(!gl.getProgramParameter(p,x.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,5));
   if(!gl.getProgramParameter(p,gl.LINK_STATUS)){wrong.push(n+' '+l.map(s=>gl.getShaderInfoLog(s)).join('')+gl.getProgramInfoLog(p));return}
   const kinds=[];for(const m of f.matchAll(/layout\\(location\\s*=\\s*\\d\\)\\s*out\\s+(?:(?:low|medium|high)p\\s+)?(\\w+)\\s+(\\w+)/g)){const l=gl.getFragDataLocation(p,m[2]);if(l>=0)kinds[l]=m[1]}
   if(kinds.length>1){const b=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,b);kinds.forEach((k,i)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,/^u/.test(k)?gl.RGBA32UI:/^i/.test(k)?gl.RGBA32I:gl.RGBA16F,1,1);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t,0)});gl.bindTexture(gl.TEXTURE_2D,null);
    gl.drawBuffers(kinds.map((_,i)=>gl.COLOR_ATTACHMENT0+i));gl.useProgram(p);let u=0;for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i--;){const a=gl.getActiveUniform(p,i);if(a.type>=0x8B5E&&a.type<=0x8B62||a.type>=0x8DC1&&a.type<=0x8DD7)for(let e=0;e<a.size;e++)gl.uniform1i(gl.getUniformLocation(p,a.name.replace('[0]','['+e+']')),u++)}
    gl.viewport(0,0,1,1);gl.scissor(2,2,1,1);gl.enable(gl.SCISSOR_TEST);while(gl.getError());gl.drawArrays(gl.TRIANGLES,0,3);const e=gl.getError();if(e)wrong.push(n+' was not drawn: '+e+', the target '+gl.checkFramebufferStatus(gl.FRAMEBUFFER)+', '+kinds.join());gl.disable(gl.SCISSOR_TEST);gl.deleteFramebuffer(b)}
   gl.deleteProgram(p)};
  const row=[...jobs].sort((a,b)=>b[3]-a[3]);await Promise.all(Array.from({length:${AT}},async()=>{while(row.length)await one(row.shift())}));return wrong})()`);
 for(const w of wrong){bad=1;console.log('WRONG '+w.slice(0,900))}
 await rest(300);await send('Tracing.end');await Promise.race([done,rest(30000)]);
 const threads=new Map(events.filter(e=>e.name==='thread_name').map(e=>[e.pid+' '+e.tid,e.args.name])),by=new Map(jobs.map(([n,v,f,size],i)=>[1000001+i,{n,first:0,second:0,size,kept:/\bflat\s+(out|int|uint|float|vec|uvec|ivec|highp)/.test(v),out:new Set([...f.matchAll(/layout\(location\s*=\s*(\d)\)\s*out/g)].map(m=>m[1])).size||1}]));
 for(const e of events){if(e.name!=='D3DCompile')continue;const o=by.get(Math.round(+(/gl_FragCoord\.x == -?(?:\(?-?)?([\d.]+)/.exec(e.args.source||'')?.[1])));if(o)o[threads.get(e.pid+' '+e.tid)==='CrGpuMain'?'second':'first']+=(e.tdur||e.dur)/1e6}
 const all=[...by.values()].sort((a,b)=>b.first+b.second-a.first-a.second),n2=x=>x.toFixed(2).padStart(7);
 console.log('program                 first  second  pictures  letters');for(const o of all)if(all.length<30||o.first+o.second>.25)console.log(o.n.padEnd(21)+n2(o.first)+(o.second?n2(o.second):'       ')+String(o.out).padStart(9)+String(o.size).padStart(10));
 // The table of render/programs.js: what stands above these limits goes first there. Seconds of a machine that is not busy, about .65 of these.
 if(!process.argv[2]){const n=x=>String(+(.65*x).toFixed(1)).replace(/^0/,'')||'0',k=x=>/^\w+$/.test(x)?x:"'"+x+"'";console.log('const LONG={'+all.filter(o=>o.first>1.2||o.second>.4).map(o=>k(o.n)+':['+n(o.first)+(o.second>.05?','+n(o.second):'')+']').join(',')+'};')}
 // Chrome writes down for certain only what Direct3D has to add something to at the first draw, see heavy in programs.js.
 const again=all.filter(o=>!o.kept&&o.out<2&&o.first>.2);if(again.length)console.log('every visit may have to build these again: '+again.map(o=>o.n+' '+o.first.toFixed(1)).join(', '));
 const sum=k=>all.reduce((a,o)=>a+o[k],0);console.log(all.length+' programs: '+sum('first').toFixed(1)+' s beside the page, '+sum('second').toFixed(1)+' s on the thread that draws. The longest '+Math.max(...all.map(o=>o.first)).toFixed(1)+' and '+Math.max(...all.map(o=>o.second)).toFixed(1));
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,1500))}
const ended=new Promise(d=>ch.once('exit',d));send('Browser.close');await Promise.race([ended,rest(5000)]);if(ch.exitCode===null)ch.kill();srv.close();try{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200})}catch{}process.exit(bad);

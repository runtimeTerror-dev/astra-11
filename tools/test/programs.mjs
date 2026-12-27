// Do the programs of the flight build on the real card? Errors, texture places, time to build. Takes seconds, for it needs only their text.
//   node tools/test/turn.mjs short 40 node tools/test/programs.mjs land,lava,water       names as in F.P, or a pattern: /^vap/
// PROJECT=<another copy>. PROFILE=<fresh name>: with a browser that has built none of them yet, so the times are those of a first visit.
// ONE=1 builds one after the other, for times that hold (then with turn.mjs alone). Otherwise all at once, as the page does.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFileSync} from 'node:child_process';import {fileURLToPath} from 'node:url';import {launch} from './browser.mjs';
// The page lab puts its own clock in the place of Node's, so it gets a process of its own.
if(process.argv[2]==='texts'){const {boot}=await import('./lab/page.mjs'),P=await boot({muteErrors:true});P.T.orderAll();fs.writeFileSync(process.argv[3],JSON.stringify([...P.T.works.left].map(([n,j])=>[n,String(j.vertex),String(j.fragment)])));process.exit(0)}
const want=(process.argv[2]||'/./').split(','),pick=n=>want.some(w=>w[0]==='/'?new RegExp(w.slice(1,w.lastIndexOf('/'))).test(n):w===n);
const dir=fs.mkdtempSync(path.join(os.tmpdir(),'programs-')),page=path.join(dir,'page.html'),list=path.join(dir,'jobs.json');
execFileSync(process.execPath,[fileURLToPath(import.meta.url),'texts',list],{stdio:'inherit'});
const jobs=JSON.parse(fs.readFileSync(list,'utf8')).filter(([n])=>pick(n));if(!jobs.length){console.log('no such program: '+want);process.exit(1)}
fs.writeFileSync(list,JSON.stringify(jobs));fs.writeFileSync(page,'<!doctype html><canvas id=c></canvas><script>window.ready=true</script>');
const c=await launch({file:page,raw:true,w:320,h:200});let bad=0;
try{
 for(let i=0;i<100&&!await c.ev('window.ready');i++)await c.sleep(50);
 await c.ev(`void(async()=>{const jobs=await(await fetch('jobs.json')).json(),gl=document.getElementById('c').getContext('webgl2'),x=gl.getExtension('KHR_parallel_shader_compile'),out=window.out=[],kinds=[0x8B5E,0x8B5F,0x8B60,0x8B62,0x8DC1,0x8DC4,0x8DC5,0x8DCA,0x8DCB,0x8DCC,0x8DCF,0x8DD2,0x8DD3,0x8DD4,0x8DD7];
  for(const e of ['EXT_color_buffer_float','OES_texture_float_linear','EXT_texture_filter_anisotropic'])gl.getExtension(e);
  const start=([n,a,b])=>{const p=gl.createProgram(),l=[[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]].map(([t,s])=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);gl.attachShader(p,o);return o});const t=performance.now();gl.linkProgram(p);return {n,p,l,t,size:b.length}};
  const end=async j=>{while(!gl.getProgramParameter(j.p,x.COMPLETION_STATUS_KHR)&&!gl.isContextLost())await new Promise(r=>setTimeout(r,3));const o={n:j.n,ms:Math.round(performance.now()-j.t),size:j.size};
   if(!gl.getProgramParameter(j.p,gl.LINK_STATUS))o.wrong=gl.isContextLost()?'the context is lost':(j.l.map(s=>gl.getShaderInfoLog(s)).join('')+gl.getProgramInfoLog(j.p)).slice(0,900);
   else{const l=[],m=gl.getProgramParameter(j.p,gl.ACTIVE_UNIFORMS);for(let i=0;i<m;i++){const a=gl.getActiveUniform(j.p,i);if(kinds.includes(a.type))l.push(a.size>1?a.name+' x'+a.size:a.name)}o.maps=l}out.push(o)};
  if(${!!process.env.ONE})for(const j of jobs)await end(start(j));else await Promise.all(jobs.map(start).map(end))})()`);
 for(let k=0;k<jobs.length;)for(const o of (await c.ev(`new Promise(r=>setTimeout(()=>r(window.out?.slice(${k})||[]),200))`))){k++;if(o.wrong)bad=1;console.log(o.n.padEnd(14)+(o.wrong?'WRONG '+o.wrong:String(o.ms).padStart(6)+' ms '+String(o.size).padStart(7)+' letters '+String(o.maps.length).padStart(3)+' maps: '+o.maps.join(' ')))}
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,1500))}
await c.close();fs.rmSync(dir,{recursive:true,force:true});process.exit(bad);

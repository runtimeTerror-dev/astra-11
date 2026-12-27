// Do programs of the flight build, and how long does each of them take? Their text is put together in Node and built on a small page,
// so an answer takes seconds and not the wait for the whole page.
//   node tools/test/compile.mjs volMarch,vapPlume [tools/test/scenes/volumes.mjs]     names as in F.P, or all. The second: a steps file whose hook adds systems
//   OUT=folder keeps their text. The browser keeps what it has built once: PROFILE=<empty folder> for honest times
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {spawnSync} from 'node:child_process';import {ROOT} from './shared.mjs';
if(!process.env.TURN_SLOT){
 const [what='all',steps]=process.argv.slice(2),out=path.resolve(process.env.OUT||path.join(ROOT,'.test/compile'));fs.mkdirSync(out,{recursive:true});
 const {boot}=await import('./lab/page.mjs'),P=await boot({muteErrors:true}),hook=steps&&(await import(pathToFileURL(path.resolve(steps)).href)).options?.hook;if(hook)P.ev(hook);
 const all=P.ev('({...coreJobs(),...skyJobs(),...sceneJobs(),...mapJobs()})'),names=what==='all'?Object.keys(all):what.split(',');
 for(const n of names)if(!all[n]){console.log('no program '+n+'. There are '+Object.keys(all).join(' '));process.exit(1)}
 const text=t=>typeof t==='function'?t():t,list=names.map(n=>[n,text(all[n].vertex),text(all[n].fragment)]);if(process.env.OUT)for(const [n,v,f] of list){fs.writeFileSync(path.join(out,n+'.vert'),v);fs.writeFileSync(path.join(out,n+'.frag'),f)}
 fs.writeFileSync(path.join(out,'page.html'),'<!DOCTYPE html><meta charset="utf-8"><title>programs</title><canvas id="c"></canvas><script>const list='+JSON.stringify(list).replaceAll('</','<\\/')+`;
 const gl=document.getElementById('c').getContext('webgl2'),far=gl.getExtension('KHR_parallel_shader_compile');for(const e of ['EXT_color_buffer_float','OES_texture_float_linear'])gl.getExtension(e);
 window.build=async i=>{const [n,v,f]=list[i],t0=performance.now(),p=gl.createProgram(),s=[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].map(([k,t])=>{const s=gl.createShader(k);gl.shaderSource(s,t);gl.compileShader(s);gl.attachShader(p,s);return s});gl.linkProgram(p);
  while(far&&!gl.getProgramParameter(p,far.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,8));const ok=gl.getProgramParameter(p,gl.LINK_STATUS),ms=performance.now()-t0;let maps=0;
  if(ok)for(let k=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);k--;){const a=gl.getActiveUniform(p,k);if([gl.SAMPLER_2D,gl.SAMPLER_3D,gl.SAMPLER_2D_ARRAY,gl.SAMPLER_CUBE,gl.UNSIGNED_INT_SAMPLER_2D].includes(a.type))maps+=a.size}
  const lines=f.split('\\n'),why=ok?'':s.map(x=>gl.getShaderInfoLog(x)).join('')+gl.getProgramInfoLog(p);return {n,ok,ms,maps,size:f.length+v.length,why:why.slice(0,1500),at:[...why.matchAll(/0:(\\d+):/g)].slice(0,4).map(m=>m[1]+': '+(lines[m[1]-1]||'').slice(0,200))}};window.n=list.length;window.ready=true</`+'script>');
 fs.writeFileSync(path.join(out,'steps.mjs'),`export default async c=>{const n=await c.ev('n');for(let i=0;i<n;i++){const r=await c.ev('build('+i+')');console.log((r.ok?'built ':'WRONG ')+r.n.padEnd(12)+' '+(r.ms/1000).toFixed(2)+' s, '+(r.size/1000).toFixed(0)+' kB, '+r.maps+' maps'+(r.ok?'':'\\n'+r.why+'\\n'+r.at.join('\\n')))}}`);
 const r=spawnSync(process.execPath,[path.join(ROOT,'tools/test/turn.mjs'),'short','40',process.execPath,path.join(ROOT,'tools/test/small.mjs'),path.join(out,'page.html'),path.join(out,'steps.mjs'),out],{stdio:'inherit'});process.exit(r.status??1);
}

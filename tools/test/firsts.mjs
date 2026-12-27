// What does the card still have to finish when something is painted for the first time in a flight? Every program that is drawn in a way it has not been
// drawn in before, into other kinds of surfaces, blended or not, with depth or without, is waited for and timed by itself. So one sees what the loading
// page has not touched, and what each of it costs in flight. Slow while it looks: its pictures are no measure of anything.
//   SALT=fresh PROFILE=<folder> node tools/test/turn.mjs 200 node tools/test/firsts.mjs [legs, by commas] [out.json]
import fs from 'node:fs';import path from 'node:path';
import {fly} from './fly.mjs';import {numbers} from './trace.mjs';
const [,,only='',out='.test/firsts.json']=process.argv,want=only.split(',').filter(Boolean),salt=process.env.SALT==='fresh'?Math.floor(Math.random()*8e6):+(process.env.SALT||0),W=+(process.env.W||2562),H=+(process.env.H||1398);
const SPY=`(()=>{const P=WebGL2RenderingContext.prototype,now=performance.now.bind(performance),S=window.__first={seen:new Map,list:[],leg:'load',on:true,all:0},texs=new WeakMap,fbos=new WeakMap,st={p:null,f:null,db:new WeakMap,on:new Set,blend:'',mask:''};
 const T={},wrap=(n,g)=>{const own=P[n];P[n]=function(...a){g.call(this,a);return own.apply(this,a)};return own};let bound=null,own={};
 const units=[];let unit=0;wrap('activeTexture',a=>unit=a[0]);wrap('bindTexture',a=>{units[unit+'/'+a[0]]=a[1]});
 for(const n of ['texStorage2D','texStorage3D'])wrap(n,a=>{const t=units[unit+'/'+a[0]];if(t)texs.set(t,a[2])});wrap('texImage2D',a=>{const t=units[unit+'/'+a[0]];if(t)texs.set(t,a[2])});
 wrap('useProgram',a=>st.p=a[0]);wrap('bindFramebuffer',a=>{if(a[0]!==36008)st.f=a[1]});wrap('enable',a=>st.on.add(a[0]));wrap('disable',a=>st.on.delete(a[0]));
 for(const n of ['blendFunc','blendFuncSeparate','blendEquation','blendEquationSeparate'])wrap(n,a=>st[n]=a.join());
 wrap('framebufferTexture2D',a=>{if(st.f){const o=fbos.get(st.f)||{};o[a[1]]=texs.get(a[3])||0;fbos.set(st.f,o)}});wrap('framebufferTextureLayer',a=>{if(st.f){const o=fbos.get(st.f)||{};o[a[1]]=texs.get(a[2])||0;fbos.set(st.f,o)}});wrap('framebufferRenderbuffer',a=>{if(st.f){const o=fbos.get(st.f)||{};o[a[1]]='r';fbos.set(st.f,o)}});
 wrap('drawBuffers',a=>{if(st.f)st.db.set(st.f,a[0].join())});
 let id=0;const ids=new WeakMap,px=new Uint8Array(4);let sync=null;
 const wait=gl=>{if(!sync){const t=gl.createTexture(),keep=gl.getParameter(gl.TEXTURE_BINDING_2D);own.bindTexture.call(gl,gl.TEXTURE_2D,t);own.texStorage2D.call(gl,gl.TEXTURE_2D,1,gl.RGBA8,1,1);sync=gl.createFramebuffer();own.bindFramebuffer.call(gl,gl.FRAMEBUFFER,sync);own.framebufferTexture2D.call(gl,gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);own.bindTexture.call(gl,gl.TEXTURE_2D,keep)}
  const b=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);if(b)gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);const d=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),r=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);own.bindFramebuffer.call(gl,gl.READ_FRAMEBUFFER,sync);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);own.bindFramebuffer.call(gl,gl.READ_FRAMEBUFFER,r);if(b)gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b)};
 const raw=WebGL2RenderingContext.prototype.__proto__;own.bindFramebuffer=null;
 for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements']){const draw=P[n];P[n]=function(...a){
  if(!S.on||!st.p)return draw.apply(this,a);
  if(!ids.has(st.p))ids.set(st.p,++id);const f=st.f,o=f?fbos.get(f)||{}:{canvas:1},key=ids.get(st.p)+'|'+JSON.stringify(o)+'|'+(f&&st.db.get(f)||'')+'|'+(st.on.has(3042)?'blend '+(st.blendFuncSeparate||st.blendFunc||''):'')+'|'+(st.on.has(2929)?'depth':'')+(st.on.has(2884)?' cull':'')+(st.on.has(32823)?' off':'')+'|'+a[0];
  if(S.seen.has(key))return draw.apply(this,a);S.seen.set(key,1);S.all++;
  wait(this);const t=now();const r=draw.apply(this,a);wait(this);const ms=now()-t;S.list.push([S.leg,ids.get(st.p),+ms.toFixed(1),key,st.p]);return r}}
 S.bind=()=>{own.bindFramebuffer=T.bindFramebuffer;own.bindTexture=T.bindTexture;own.texStorage2D=T.texStorage2D;own.framebufferTexture2D=T.framebufferTexture2D};S.T=T;
 S.tell=()=>{const N=A.flight.T,name=new Map([...Object.entries(N.F.P),...Object.entries(N.works?.P||{})].map(([k,p])=>[p,k]));return S.list.map(([l,i,ms,k,p])=>[l,name.get(p)||'?'+i,ms,k])};
})();`.replace("own=P[n];P[n]=function","own=T[n]=P[n];P[n]=function").replace('own.bindFramebuffer=null;','S.bind0=1;own.bindFramebuffer=T.bindFramebuffer;own.bindTexture=T.bindTexture;own.texStorage2D=T.texStorage2D;own.framebufferTexture2D=T.framebufferTexture2D;');
let f,bad=0;
const twice=async s=>{await f.keys('KeyW','ShiftLeft');await f.sleep(70);await f.keys('KeyW');await f.sleep(90);await f.keys('KeyW','ShiftLeft');await f.wait(s);await f.keys('KeyW')},double=async()=>{await f.keys('KeyW');await f.wait(.7);await twice(2);await f.wait(.8);await f.keys();await f.run('T.craft.energy=100;if(T.craft.burst)T.craft.burst.locked=false')};
const LEGS={
 async start(){await f.wait(2);await f.keys('KeyW');await f.wait(2);await f.keys('KeyW','ShiftLeft');await f.wait(2);await f.keys()},
 async valley(){await double()},
 async seat(){await f.run('T.view.seated=true');await f.wait(1.5);await double();await f.run('T.view.seated=false');await f.wait(1)},
 async near(){await f.run('T.restart(null,0,T.places.find(p=>p.name==="Black Hole"))');await f.wait(1);await f.run('T.abyssAt({r:4.2,h:.12,phi:1.2,yaw:.25,pitch:.02,sight:.05})');await f.wait(2.5)},
 async gas(){await f.run('T.abyssAt({r:3,h:.05,phi:1.2,yaw:.5,pitch:-.10})');await f.keys('KeyW');await f.wait(2);await f.keys('KeyW','ShiftLeft');await f.wait(3);await double()},
 async sea(){await f.at([139502,'+9',-54932,90,0],{speed:120,wait:.8});await double()},
 async lava(){await f.at([-10800,'+16',6300,0,0],{speed:120,wait:.8});await double()},
 async high(){await f.at([-3000,12000,-9000,40,0],{speed:200,wait:.8});await double()},
 async space(){await f.run('T.restart(null,0,T.places.find(p=>p.name==="Low Orbit"))');await f.wait(1);await double()},
 async storm(){await f.at('storm');await f.wait(2);await double()},
 async crash(){await f.at([-3000,'+60',-9000,0,-25],{speed:290,wait:.5});await f.go();await f.wait(6)},
};
try{
 f=await fly({w:W,h:H,early:numbers(salt)+';'+SPY});const c=f.c;
 for(const [n,go] of Object.entries(LEGS)){if(want.length&&!want.includes(n))continue;await c.ev(`void(__first.leg='${n}')`);try{await go()}catch(e){bad=1;console.log(n+' went wrong: '+String(e.message||e).slice(0,300))}}
 const list=JSON.parse(await c.ev('JSON.stringify(__first.tell())'));fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(list));
 for(const l of ['load',...Object.keys(LEGS)]){const L=list.filter(x=>x[0]===l);if(!L.length)continue;const s=L.reduce((a,b)=>a+b[2],0),big=L.filter(x=>x[2]>4).sort((a,b)=>b[2]-a[2]);
  console.log(l.padEnd(8)+String(L.length).padStart(5)+' ways for the first time, '+s.toFixed(0)+' ms; over 4 ms: '+big.slice(0,l==='load'?12:40).map(x=>x[1]+' '+x[2].toFixed(0)+(l==='load'?'':' ('+x[3].split('|').slice(1).join(' ').replace(/"/g,'').slice(0,110)+')')).join('; '))}
 const w=c.logs.filter(l=>/^(EXC|error|log:)/.test(l)&&!/AudioContext|pointer lock|favicon|404/i.test(l));if(w.length){bad=1;console.log('WRONG '+w.slice(0,6).join(' | ').slice(0,900))}
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,1500))}
if(f)await f.c.close();process.exit(bad);

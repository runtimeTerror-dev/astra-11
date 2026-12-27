// Which draw is it that a picture stands still for? Every draw of a leg is waited for and timed by itself. For each that takes long: the program, and which of
// its numbers had been the same in every picture until then. The driver of the card builds a program for the numbers it has seen, and once more when one of
// them changes for the first time. Slow while it looks: its pictures are no measure of anything.
//   SALT=fresh PROFILE=<folder> node tools/test/turn.mjs 200 node tools/test/slow.mjs [gas|valley|sea|high] [longer than so many ms, 25]
import {fly} from './fly.mjs';import {names,numbers} from './trace.mjs';
const [,,only='gas',least='25']=process.argv,salt=process.env.SALT==='fresh'?Math.floor(Math.random()*8e6):+(process.env.SALT||0),W=+(process.env.W||2562),H=+(process.env.H||1398);
const SPY=`(()=>{const P=WebGL2RenderingContext.prototype,now=performance.now.bind(performance),S=window.__slow={on:false,list:[],draws:0,least:${+least}},of=new WeakMap,progs=new Map,own={};let cur=null;
 for(const n of ['getUniformLocation','useProgram','bindFramebuffer','readPixels','texStorage2D'])own[n]=P[n];
 P.getUniformLocation=function(p,name){const l=own.getUniformLocation.call(this,p,name);if(l)of.set(l,name);return l};
 P.useProgram=function(p){own.useProgram.call(this,p);cur=p;if(p&&!progs.has(p))progs.set(p,{n:0,v:new Map,fresh:[]})};
 // v: name -> [values, how many pictures each number has been the same]
 const put=(l,a)=>{const r=progs.get(cur),n=l&&of.get(l);if(!r||!n)return;const o=r.v.get(n);if(!o){r.v.set(n,[Float64Array.from(a),new Uint8Array(a.length)]);return}
  for(let i=0;i<a.length&&i<o[0].length;i++)if(o[0][i]!==a[i]){if(!o[1][i]){o[1][i]=1;if(r.n>0)r.fresh.push(n+'['+i+'] '+(+o[0][i].toPrecision(4))+' -> '+(+(+a[i]).toPrecision(4)))}o[0][i]=a[i]}};
 for(const n of Object.getOwnPropertyNames(P))if(/^uniform\\d/.test(n)||/^uniformMatrix/.test(n)){const f=P[n],m=/^uniformMatrix/.test(n),v=/v$/.test(n);P[n]=function(l,...a){put(l,m?a[1]:v?(a[0].length!==undefined?a[0]:[a[0]]):a);return f.call(this,l,...a)}}
 let sync=null;const px=new Uint8Array(4),wait=gl=>{if(!sync){const t=gl.createTexture(),k=gl.getParameter(gl.TEXTURE_BINDING_2D);gl.bindTexture(gl.TEXTURE_2D,t);own.texStorage2D.call(gl,gl.TEXTURE_2D,1,gl.RGBA8,1,1);sync=gl.createFramebuffer();const f=gl.getParameter(gl.FRAMEBUFFER_BINDING);own.bindFramebuffer.call(gl,gl.FRAMEBUFFER,sync);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);own.bindFramebuffer.call(gl,gl.FRAMEBUFFER,f);gl.bindTexture(gl.TEXTURE_2D,k)}
  const b=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING),r=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);if(b)gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);own.bindFramebuffer.call(gl,gl.READ_FRAMEBUFFER,sync);own.readPixels.call(gl,0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);own.bindFramebuffer.call(gl,gl.READ_FRAMEBUFFER,r);if(b)gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b)};
 let rest=now();const time=(what,ms,r)=>{if(ms>S.least)S.list.push([now(),what,ms,cur,r?.fresh.slice(0,40)||[]])};
 for(const n of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','blitFramebuffer','generateMipmap','texSubImage2D','texStorage2D','texStorage3D','bufferData','bufferSubData','copyTexSubImage2D','invalidateFramebuffer','clear']){const f=P[n];if(!f)continue;P[n]=function(...a){
  if(!S.on){const x=f.apply(this,a);if(/^draw/.test(n)){const r=progs.get(cur);if(r){r.n++;r.fresh.length=0}}return x}
  wait(this);const t=now(),x=f.apply(this,a);wait(this);S.draws++;const r=/^draw/.test(n)?progs.get(cur):null;time(n,now()-t,r);if(r){r.n++;r.fresh.length=0}return x}}
 S.tell=()=>S.list.map(([t,n,ms,p,l])=>{const gl=document.querySelector('canvas').getContext?.('webgl2'),T=window.A?.flight?.T;let k='';if(p&&T)for(const [a,b] of Object.entries({...T.works.P,...T.F.P}))if(b===p)k=a;return [t,n,ms,k,l]})})()`;
let bad=0;const f=await fly({w:W,h:H,early:numbers(salt)+';'+SPY,args:['--enable-benchmarking','--disable-variations-seed-fetch','--disable-background-networking','--disable-component-update','--autoplay-policy=no-user-gesture-required','--mute-audio']}),c=f.c;
try{
 await c.ev('document.getElementById("bare").disabled=true');await f.wait(1);
 const GO={async gas(){await f.run('T.restart(null,0,T.places.find(p=>p.name==="Black Hole"))');await f.wait(1.5);await f.run('T.abyssAt({r:4.2,h:.12,phi:1.2,yaw:.25,pitch:.02,sight:.05})');await f.keys('KeyW');await f.wait(3);await f.run('T.abyssAt({r:3,h:.05,phi:1.2,yaw:.5,pitch:-.10})');await f.keys('KeyW');await f.wait(1.8);await c.ev('void(__slow.on=true)');await f.keys('KeyW','ShiftLeft');await f.wait(5);await f.keys()},
  async valley(){await c.ev('void(__slow.on=true)');await f.keys('KeyW');await f.wait(2);await f.keys('KeyW','ShiftLeft');await f.wait(3);await f.keys()},
  // Out of the valley over the water, as every first flight goes.
  async shore(){await f.keys('KeyW');await f.wait(3);await f.keys('KeyW','ShiftLeft');await f.wait(2.5);await c.ev('void(__slow.on=true)');await f.wait(3);await f.keys('KeyW','KeyD');await f.wait(4);await f.keys('KeyS');await f.wait(2);await f.keys()},
  async sea(){await f.at([139502,'+9',-54932,90,0],{speed:120,wait:.5});await c.ev('void(__slow.on=true)');await f.keys('KeyW','ShiftLeft');await f.wait(4);await f.keys()}};
 await GO[only]();await c.ev('void(__slow.on=false)');const l=await c.ev('__slow.tell()'),n=await c.ev('__slow.draws'),t0=l[0]?.[0]||0;console.log(n+' draws timed, '+l.length+' longer than '+least+' ms');
 for(const [t,k,ms,p,u] of l)console.log(((t-t0)/1000).toFixed(2).padStart(7)+' s  '+ms.toFixed(0).padStart(5)+' ms  '+k+' '+(p||'?')+(u.length?'   changed for the first time: '+u.join(', ').slice(0,900):''));
 console.log('at the end: '+await c.ev('astra.where(0).at'));
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,1500))}
const l=c.logs.filter(l=>/^(EXC|error|log:)/.test(l)&&!/AudioContext|pointer lock|favicon|404/i.test(l));if(l.length){bad=1;console.log('WRONG '+l.slice(0,6).join(' | ').slice(0,900))}
await c.close();process.exit(bad);

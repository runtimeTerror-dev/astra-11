// Takes plates for tools/test/jets/lab.mjs: the finished picture before the streams are laid over it, with its depth, its lens and
// all the values the shaders share. The streams can then be tried on them without the flight and without the graphics card.
//   W=1280 H=800 node tools/test/turn.mjs 170 node tools/test/fly.mjs tools/test/jets/plates.mjs .test/plates
// REAL=1 leaves the plain shells round the mouths out, for a craft that has nozzles of its own.
import fs from 'node:fs';import path from 'node:path';
import {stand} from './stand.mjs';
export default async f=>{
 if(!process.env.REAL)await stand(f);
 await f.run(`
  const J=T.systems.find(s=>s.name==='jets');J.after=J.bend=undefined;
  T.order({plate:T.flatJob('uniform sampler2D depth,now;void main(){ivec2 p=ivec2(gl_FragCoord.xy);frag=vec4(texelFetch(depth,p,0).r,texelFetch(now,p,0).a,0.,1.);}')});await T.built(['plate']);
  const half=new Float32Array(1),bits=new Uint32Array(half.buffer),toHalf=x=>{half[0]=Math.max(0,Math.min(65000,x));const b=bits[0],e=(b>>>23)-112;return e<=0?(e<-10?0:((b&0x7fffff|0x800000)>>(1-e))+0x1000>>13):e<<10|(b&0x7fffff)>>13};
  const text=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)};
  T.add({name:'plate',order:-999,after(c,e){
   if(!window.__want)return;window.__want=0;const F=T.F,w=F.w,h=F.h,a=new Float32Array(4*w*h),o={};gl.bindFramebuffer(gl.FRAMEBUFFER,T.full.f);gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,a);
   const u=new Uint16Array(3*w*h);for(let i=0,n=w*h;i<n;i++)for(let k=0;k<3;k++)u[3*i+k]=toHalf(a[4*i+k]);o.light=text(new Uint8Array(u.buffer));
   const t=T.surface(F.iw,F.ih,gl.RGBA32F),b=new Float32Array(4*F.iw*F.ih);T.flatPass(F.P.plate,t,{depth:F.depth,now:F.lit},{});gl.readPixels(0,0,F.iw,F.ih,gl.RGBA,gl.FLOAT,b);T.drop(t);
   const z=new Float32Array(F.iw*F.ih),m=new Uint8Array(F.iw*F.ih);for(let i=0;i<z.length;i++){z[i]=b[4*i];m[i]=b[4*i+1]>.5?1:0}o.depth=text(new Uint8Array(z.buffer));o.mask=text(m);
   const S={};for(const k in e.shared){const v=e.shared[k];if(v&&v.length!==undefined&&typeof v!=='string')S[k]=Array.from(v)}
   const q=F.stood||{};Object.assign(o,{w,h,iw:F.iw,ih:F.ih,shared:S,jitter:Array.from(e.jitter||[0,0]),eye:c.eye,p:q.p,axes:q.axes,gain:T.iris.gain,rho:T.craft.rho,speed:T.craft.speed,mouths:T.mouths});window.__plate=o;gl.bindFramebuffer(gl.FRAMEBUFFER,T.full.f);gl.viewport(0,0,w,h);
  }});`);
 // A message of more than four megabytes breaks the line to the browser, so long texts come in pieces.
 const long=async x=>{const n=await f.ev(x+'.length');let s='';for(let i=0;i<n;i+=2e6)s+=await f.ev(x+'.slice('+i+','+(i+2e6)+')');return Buffer.from(s,'base64')};
 const own=async name=>{
  await f.run('window.__plate=null;window.__want=1');for(let i=0;i<100&&!await f.ev('!!window.__plate');i++)await f.sleep(50);
  if(!await f.ev('!!window.__plate')){await f.wrong();throw Error('no plate '+name)}
  const a=[];for(const k of ['light','depth','mask']){a.push(await long('window.__plate.'+k));await f.run('delete window.__plate.'+k)}const o=JSON.parse(await f.ev('JSON.stringify(window.__plate)'));
  fs.writeFileSync(path.join(f.out,name+'.bin'),Buffer.concat(a));fs.writeFileSync(path.join(f.out,name+'.json'),JSON.stringify(o));await f.shot(name);console.log('  plate',name,o.w,o.h,'gain',o.gain);
 };
 await f.wrong();
 // What the lab needs once: the noise and the film.
 if(!fs.existsSync(path.join(f.out,'page.json'))){
  const o=JSON.parse(await f.run(`
   const text=u=>{let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)},n=T.CURL,out=new Uint8Array(4*n*n*n),fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
   for(let z=0;z<n;z++){gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T.vapour.curl.tex,0,z);gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,out.subarray(4*n*n*z))}gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);
   const src=p=>{const s=gl.getAttachedShaders(p);return s.map(x=>[gl.getShaderParameter(x,gl.SHADER_TYPE)===gl.VERTEX_SHADER?'vertex':'fragment',gl.getShaderSource(x)])};
   window.__curl=text(out);return JSON.stringify({n,blur:src(T.blur),final:src(T.final),params:[T.s.glow,T.s.light,T.s.tone,1],sensor:T.s.sensor,sizes:T.list.map(t=>[t.w,t.h])})`));
  fs.writeFileSync(path.join(f.out,'curl.bin'),await long('window.__curl'));fs.writeFileSync(path.join(f.out,'page.json'),JSON.stringify(o));console.log('  noise',o.n,'sizes',JSON.stringify(o.sizes));
 }
 const hold=(push,burn)=>f.run(`T.jets.hold=${push===null?'null':`{push:${push},burn:${burn}}`}`),want=(process.env.SET||'').split(',').filter(Boolean),on=n=>!want.length||want.includes(n);
 if(on('valley')){
  await f.at([0,'+7',-5330,0,0],{wait:3});await hold(0,0);await f.wait(.4);await own('chase dark');
  await hold(1,1);await f.wait(.5);await own('chase');
  await f.cam([1.6,.9,8,0,.1,2,40]);await f.wait(.4);await own('mouths');await f.cam([1.2,1.6,6.2,.9,.1,3.4,34]);await f.wait(.4);await own('close');
  await f.cam([10,1.2,3,0,0,3,52]);await f.wait(.4);await own('side');await f.cam([24,3,14,0,-.5,14,62]);await f.wait(.4);await own('wide');await f.cam([8,3.2,14,0,-.4,5,50]);await f.wait(.4);await own('quarter');await f.cam([5,1.0,-13,0,0,3,46]);await f.wait(.4);await own('ahead');
 }
 if(on('fast')){await f.cam(null);await hold(1,1);await f.at([139502,'+9',-54932,90,0],{speed:240,wait:1});await f.keys('KeyW','ShiftLeft');await f.wait(2.6);await own('fast sea');await f.keys();}
 if(on('high')){await f.cam(null);await hold(1,1);await f.at([0,9000,-5330,0,0],{wait:2.5});await own('high chase');await f.cam([24,3,14,0,-.5,14,62]);await f.wait(.4);await own('high wide')}
 if(on('orbit')){await f.cam(null);await hold(1,1);await f.at('orbit',{wait:3});await own('orbit chase');await f.cam([24,3,14,0,-.5,14,62]);await f.wait(.4);await own('orbit wide')}
 await f.cam(null);await hold(null);
};

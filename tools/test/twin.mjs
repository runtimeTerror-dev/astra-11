// The same draw with two texts: a program as it is here, and the one of that name in another copy of the project. It happens in the running flight, so
// both get the true uniforms, maps, depth and blending. Each paints a picture of its own from the same beginnings, and those are compared as numbers.
//   OLD=<another copy> TWINS=plume,hurtHull,landMap+land=land node tools/test/turn.mjs 240 node tools/test/fly.mjs tools/test/twin.mjs [out]
// TWINS  a+b=c: what a and b paint one after the other here, one program paints alone there. a>b=c: a only makes a map for b.
// AT     valley;coast:hurt;hole=3,.03,1.2,1.4,0;map=-10800,6300,4,257   where: a place as fly.mjs has them, hurt breaks the craft, seat looks from the seat,
//        hole= is r, h, phi, yaw, pitch near the hole, map= a square of the land from its generator: its corner, metres from point to point, points
// SCALE=1  TIME=12  the second takes the time of so many draws of each on the card, in turns (then with turn.mjs alone)
// A sky program is called 'sky path', one of the gas 'gas lay'. The squares of render/tiles.js are off: each draw has the whole picture.
import {execFileSync} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {harm} from './scenes/craft.mjs';
// In the page. A draw of a wanted program goes into picture a, the old one's into picture b, and then where it was meant to go.
const PAGE=`(()=>{
 const T=A.flight.T,gl=A.gl,W=window.__twin={on:false,want:new Map,groups:[],rows:[],lack:new Set,time:0,most:4},proto=WebGL2RenderingContext.prototype,UNITS=gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS);
 const KINDS=[['TEXTURE_2D','TEXTURE_BINDING_2D'],['TEXTURE_2D_ARRAY','TEXTURE_BINDING_2D_ARRAY'],['TEXTURE_3D','TEXTURE_BINDING_3D'],['TEXTURE_CUBE_MAP','TEXTURE_BINDING_CUBE_MAP']].map(([a,b])=>[gl[a],gl[b]]);
 const dim={[gl.SAMPLER_2D]:0,[gl.INT_SAMPLER_2D]:0,[gl.UNSIGNED_INT_SAMPLER_2D]:0,[gl.SAMPLER_2D_SHADOW]:0,[gl.SAMPLER_2D_ARRAY]:1,[gl.INT_SAMPLER_2D_ARRAY]:1,[gl.UNSIGNED_INT_SAMPLER_2D_ARRAY]:1,[gl.SAMPLER_3D]:2,[gl.SAMPLER_CUBE]:3};
 const SET={[gl.FLOAT]:'1fv',[gl.FLOAT_VEC2]:'2fv',[gl.FLOAT_VEC3]:'3fv',[gl.FLOAT_VEC4]:'4fv',[gl.INT]:'1iv',[gl.INT_VEC2]:'2iv',[gl.INT_VEC3]:'3iv',[gl.INT_VEC4]:'4iv',[gl.BOOL]:'1iv',[gl.UNSIGNED_INT]:'1uiv',[gl.UNSIGNED_INT_VEC2]:'2uiv',[gl.UNSIGNED_INT_VEC4]:'4uiv',[gl.FLOAT_MAT2]:'Matrix2fv',[gl.FLOAT_MAT3]:'Matrix3fv',[gl.FLOAT_MAT4]:'Matrix4fv'};
 const uniforms=p=>{const l=[];for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i--;){const a=gl.getActiveUniform(p,i);for(let e=0;e<a.size;e++)l.push([a.name.replace('[0]','['+e+']'),a.type])}return l};
 // All that a program wears now, by name: its maps with the place they are bound to, and its numbers. It is asked at its own draw, the next one changes them.
 function worn(p){
  const maps=new Map,nums=new Map,was=gl.getParameter(gl.ACTIVE_TEXTURE);
  for(const [n,t] of uniforms(p)){const l=gl.getUniformLocation(p,n);if(!l)continue;const v=gl.getUniform(p,l),d=dim[t];if(d===undefined){nums.set(n,v.length===undefined?[+v]:v);continue}gl.activeTexture(gl.TEXTURE0+v);maps.set(n,[d,gl.getParameter(KINDS[d][1]),gl.getParameter(gl.SAMPLER_BINDING)])}
  gl.activeTexture(was);return {maps,nums};
 }
 // Dresses the old program in all that the new ones wear, the last one first. Gives back a way to undo it.
 function wear(g){
  const was=gl.getParameter(gl.ACTIVE_TEXTURE),kept=[],all=[...g.worn.values()].reverse();for(let u=0;u<=UNITS;u++){gl.activeTexture(gl.TEXTURE0+u);kept.push([KINDS.map(([,b])=>gl.getParameter(b)),gl.getParameter(gl.SAMPLER_BINDING)])}
  const now=gl.getParameter(gl.CURRENT_PROGRAM);gl.useProgram(g.old);let u=0;
  for(const [n,t] of uniforms(g.old)){
   const to=gl.getUniformLocation(g.old,n);if(!to)continue;
   if(dim[t]!==undefined){const x=all.find(w=>w.maps.has(n))?.maps.get(n);gl.activeTexture(gl.TEXTURE0+u);for(const [k] of KINDS)gl.bindTexture(k,null);if(x){gl.bindTexture(KINDS[x[0]][0],x[1]);gl.bindSampler(u,x[2])}else W.lack.add(g.name+': '+n);gl.uniform1i(to,u++)}
   else{const v=all.find(w=>w.nums.has(n))?.nums.get(n),f='uniform'+SET[t];if(!v)W.lack.add(g.name+': '+n);else if(/Matrix/.test(f))gl[f](to,false,v);else gl[f](to,v)}
  }
  for(let i=gl.getProgramParameter(g.old,gl.ACTIVE_UNIFORM_BLOCKS);i--;){const n=gl.getActiveUniformBlockName(g.old,i);for(const p of [...g.worn.keys()].reverse()){const j=gl.getUniformBlockIndex(p,n);if(j!==gl.INVALID_INDEX){gl.uniformBlockBinding(g.old,i,gl.getActiveUniformBlockParameter(p,j,gl.UNIFORM_BLOCK_BINDING));break}}}
  gl.activeTexture(was);
  return ()=>{kept.forEach(([l,s],u)=>{gl.activeTexture(gl.TEXTURE0+u);l.forEach((t,k)=>gl.bindTexture(KINDS[k][0],t));gl.bindSampler(u,s)});gl.activeTexture(was);gl.useProgram(now)};
 }
 // A target like the bound one, with what is in that.
 const about=(k,q)=>gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,k,gl['FRAMEBUFFER_ATTACHMENT_'+q]);
 function format(k){
  const s=['RED_SIZE','GREEN_SIZE','BLUE_SIZE','ALPHA_SIZE'].map(q=>about(k,q)),t=about(k,'COMPONENT_TYPE'),n=s.filter(Boolean).length,c=['','R','RG','RGB','RGBA'][n];
  if(s[0]===11)return ['R11F_G11F_B10F',gl.RGBA,gl.FLOAT];if(s[0]===10)return ['RGB10_A2',gl.RGBA,gl.UNSIGNED_INT_2_10_10_10_REV];
  if(t===gl.UNSIGNED_INT||t===gl.INT)return [c+s[0]+(t===gl.INT?'I':'UI'),gl.RGBA_INTEGER,t];if(t===gl.FLOAT)return [c+s[0]+'F',gl.RGBA,gl.FLOAT];return [about(k,'COLOR_ENCODING')===gl.SRGB?'SRGB8_ALPHA8':c+s[0],gl.RGBA,gl.UNSIGNED_BYTE];
 }
 const kept=new Map;
 function likeness(which){
  const v=gl.getParameter(gl.VIEWPORT),w=v[0]+v[2],h=v[1]+v[3],from=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),cut=gl.isEnabled(gl.SCISSOR_TEST),formats=[];
  for(let i=0;i<8;i++){if(about(gl.COLOR_ATTACHMENT0+i,'OBJECT_TYPE')===gl.NONE||gl.getParameter(gl.DRAW_BUFFER0+i)===gl.NONE)continue;formats[i]=format(gl.COLOR_ATTACHMENT0+i)}
  let deep='';if(about(gl.DEPTH_ATTACHMENT,'OBJECT_TYPE')!==gl.NONE){const d=about(gl.DEPTH_ATTACHMENT,'DEPTH_SIZE'),s=about(gl.DEPTH_ATTACHMENT,'STENCIL_SIZE');deep=s?(d===32?'DEPTH32F_STENCIL8':'DEPTH24_STENCIL8'):d===32?'DEPTH_COMPONENT32F':'DEPTH_COMPONENT'+d}
  const key=[which,w,h,deep,...formats.map(f=>f&&f[0])].join();let t=kept.get(key);
  if(!t){
   t={f:gl.createFramebuffer(),w,h,formats};gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);const tex=gl.getParameter(gl.TEXTURE_BINDING_2D),rb=gl.getParameter(gl.RENDERBUFFER_BINDING);
   formats.forEach((f,i)=>{const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texStorage2D(gl.TEXTURE_2D,1,gl[f[0]],w,h);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,x,0)});
   if(deep){const r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorage(gl.RENDERBUFFER,gl[deep],w,h);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,/STENCIL/.test(deep)?gl.DEPTH_STENCIL_ATTACHMENT:gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,r)}
   gl.bindTexture(gl.TEXTURE_2D,tex);gl.bindRenderbuffer(gl.RENDERBUFFER,rb);kept.set(key,t);const e=gl.checkFramebufferStatus(gl.FRAMEBUFFER);if(e!==gl.FRAMEBUFFER_COMPLETE)W.lack.add('a target '+key+' '+e);
  }
  gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,from);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,t.f);const rb0=gl.getParameter(gl.READ_BUFFER),only=j=>gl.drawBuffers(Array.from({length:formats.length},(_,i)=>formats[i]&&(j<0||i===j)?gl.COLOR_ATTACHMENT0+i:gl.NONE));
  formats.forEach((f,i)=>{gl.readBuffer(gl.COLOR_ATTACHMENT0+i);only(i);gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.COLOR_BUFFER_BIT,gl.NEAREST)});
  if(formats.length)gl.readBuffer(rb0);if(deep)gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT|(/STENCIL/.test(deep)?gl.STENCIL_BUFFER_BIT:0),gl.NEAREST);
  if(formats.length)only(-1);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,from);if(cut)gl.enable(gl.SCISSOR_TEST);return t;
 }
 const half=(()=>{const t=new Float32Array(65536);for(let h=0;h<65536;h++){const s=h&0x8000?-1:1,e=h>>10&31,m=h&1023;t[h]=s*(e?e===31?(m?NaN:Infinity):2**(e-15)*(1+m/1024):2**-14*m/1024)}return t})();
 function look(t,i){
  const f=t.formats[i],n=4*t.w*t.h,a=f[2]===gl.FLOAT?new Float32Array(n):f[2]===gl.UNSIGNED_BYTE?new Uint8Array(n):f[2]===gl.INT?new Int32Array(n):new Uint32Array(f[2]===gl.UNSIGNED_INT?n:n/4),pack=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING),read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
  gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,t.f);gl.readBuffer(gl.COLOR_ATTACHMENT0+i);gl.readPixels(0,0,t.w,t.h,f[1],f[2],a);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack);return a;
 }
 // painted: pixels that the draw has changed at all. other: pixels in which any bit differs. most: the greatest step of any number, of: the greatest step
 // as a share of the number itself, or of a hundredth where that is less. steps: pixels with a share above .01, .1, 1 and 10 %.
 function compare(g,a,b,before){
  a.formats.forEach((f,i)=>{
   const x=look(a,i),y=look(b,i),k=x.length/(a.w*a.h),X=new Uint32Array(x.buffer),Y=new Uint32Array(y.buffer),Z=new Uint32Array(before[i].buffer),q=X.length/(a.w*a.h),halves=f[0]==='RGBA32UI';let other=0,painted=0,most=0,of=0,at=null;const steps=[0,0,0,0];
   for(let p=0,n=a.w*a.h;p<n;p++){
    let d=false,c=false;for(let j=0;j<q;j++){d||=X[p*q+j]!==Y[p*q+j];c||=X[p*q+j]!==Z[p*q+j]}
    if(c)painted++;if(!d)continue;other++;let far=0,share=0;
    for(let j=0;j<k;j++){const l=halves?[[half[x[p*k+j]&65535],half[y[p*k+j]&65535]],[half[x[p*k+j]>>>16],half[y[p*k+j]>>>16]]]:[[x[p*k+j],y[p*k+j]]];for(const [u,v] of l){if(Object.is(u,v)||u!==u&&v!==v)continue;const e=u!==u||v!==v?1e9:Math.abs(u-v),r=e/Math.max(Math.abs(u),Math.abs(v),.01);if(e>far)far=e;if(r>share)share=r}}
    if(share>1e-4)steps[0]++;if(share>1e-3)steps[1]++;if(share>.01)steps[2]++;if(share>.1)steps[3]++;if(far>most)most=far;if(share>of){of=share;at=[p%a.w,p/a.w|0,...Array.from(x.slice(p*k,p*k+k)),'old',...Array.from(y.slice(p*k,p*k+k))]}
   }
   W.rows.push({name:g.name,i,format:f[0],w:a.w,h:a.h,painted,other,most,of,steps,at});
  });
 }
 const X=gl.getExtension('EXT_disjoint_timer_query_webgl2'),clocks=[],timed=(who,draw)=>{const q=gl.createQuery();proto.beginQuery.call(gl,X.TIME_ELAPSED_EXT,q);draw();proto.endQuery.call(gl,X.TIME_ELAPSED_EXT);clocks.push([who,q])};
 function both(g,n,draw){
  g.seen.push(n);if(W.counting)return draw();const fbo=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),p=gl.getParameter(gl.CURRENT_PROGRAM);if(g.done>=W.most)return draw();g.worn.delete(p);g.worn.set(p,worn(p));
  if(!fbo||!g.names.includes(n))return draw();
  const on=f=>gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,f.f);if(!g.a){g.a=likeness('a');g.b=likeness('b');g.before=g.a.formats.map((f,i)=>look(g.a,i))}
  on(g.a);draw();
  if(W.time&&n!==g.last)for(let i=0;i<W.time;i++)timed(g.name+' ('+n+')',draw);
  if(g.names.length<2||n===g.last){
   on(g.b);let back=wear(g);draw();back();const e=gl.getError();if(e)W.lack.add(g.name+': error '+e);compare(g,g.a,g.b,g.before);
   for(let i=0;i<W.time;i++){on(g.a);timed(g.name+' ('+n+')',draw);on(g.b);back=wear(g);timed(g.name+' old',draw);back()}
   g.a=g.b=null;g.done++;
  }
  on({f:fbo});return draw();
 }
 // The craft is drawn by an extension that takes many pieces at once.
 const many=gl.getExtension('WEBGL_multi_draw');
 for(const [P,l] of [[proto,['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced','drawRangeElements']],[many&&Object.getPrototypeOf(many),['multiDrawElementsWEBGL','multiDrawArraysWEBGL']]])if(P)for(const k of l){
  const f=P[k];P[k]=function(...a){if(W.on&&(this===gl||this===many)){const n=W.of.get(gl.getParameter(gl.CURRENT_PROGRAM)),g=n&&W.want.get(n);if(g)return both(g,n,()=>f.apply(this,a))}return f.apply(this,a)}}
 W.build=async list=>{
  const jobs={};for(const [name,,,vertex,fragment] of list)jobs['old '+name]={vertex,fragment,heavy:false};T.order(jobs);await T.built(Object.keys(jobs));
  for(const [name,names,helpers] of list){const g={name,names,old:T.works.P['old '+name],worn:new Map,seen:[],done:0};for(const n of [...helpers,...names])W.want.set(n,g);W.groups.push(g)}
 };
 // Watches while something runs: so many pictures of the flight, or what is handed over. Before it, for groups, once to see which of them comes last.
 W.go=async run=>{
  W.of=new Map;for(const P of [T.works.P,T.F.P])for(const [k,p] of Object.entries(P))if(!k.startsWith('old '))W.of.set(p,k);for(const k in T.sky.programs||{})W.of.set(T.sky.programs[k],'sky '+k);for(const k in T.gas?.P||{})W.of.set(T.gas.P[k],'gas '+k);
  W.rows=[];W.lack.clear();clocks.length=0;for(const g of W.groups){g.last=null;g.seen=[];g.done=0;g.worn.clear();g.a=g.b=null}
  if(W.groups.some(g=>g.names.length>1)){W.counting=W.on=true;await run();W.counting=W.on=false;for(const g of W.groups){g.last=g.seen.filter(n=>g.names.includes(n)).at(-1);g.seen=[];g.worn.clear()}}
  // The page's own stopwatch stands still while we take the time.
  if(W.time){for(const k of ['beginQuery','endQuery'])gl[k]=()=>{};gl.getQueryParameter=()=>false;T.gov.asked.length=0}
  try{W.on=true;await run()}finally{W.on=false;for(const k of ['beginQuery','endQuery','getQueryParameter'])delete gl[k];if(W.time)for(const q of T.gov.asked.splice(0))gl.deleteQuery(q)}
  const ms={};for(let i=0;i<400&&!clocks.every(([,q])=>gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE));i++)await new Promise(r=>setTimeout(r,20));
  for(const [k,q] of clocks){(ms[k]??=[]).push(gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6);gl.deleteQuery(q)}for(const k in ms){const l=ms[k].sort((a,b)=>a-b);ms[k]=l[l.length>>1]}
  return {rows:W.rows,ms,lack:[...W.lack],not:W.groups.filter(g=>!g.seen.some(n=>g.names.includes(n))).map(g=>g.name),error:gl.getError()};
 };
 W.pictures=n=>async()=>{for(let i=0;i<n;i++)await new Promise(r=>requestAnimationFrame(()=>r()))};
})()`;
export async function twins(f,old,list,{time=0,most=4}={}){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'twin-')),file=path.join(dir,'old.json');execFileSync(process.execPath,[path.join(path.dirname(fileURLToPath(import.meta.url)),'programs.mjs'),'texts',file],{stdio:'inherit',env:{...process.env,PROJECT:old}});
 const texts=new Map(JSON.parse(fs.readFileSync(file,'utf8')).map(([n,v,g])=>[n,[v,g]]));fs.rmSync(dir,{recursive:true,force:true});
 const L=list.map(x=>{const [left,name=left]=x.split('='),steps=left.split('>');return [name,steps.pop().split('+'),steps.flatMap(s=>s.split('+')),...(texts.get(name)||[])]});for(const l of L)if(l.length<5)console.log('the old copy has no program '+l[0]);
 await f.ev(PAGE);const t=Date.now();await f.run(`T.of['render/draw.js'].tiles.off=true;__twin.time=${time};__twin.most=${most};await __twin.build(${JSON.stringify(L.filter(l=>l.length>4))})`);console.log(L.length+' old programs built in '+((Date.now()-t)/1000).toFixed(1)+' s');
 const n2=x=>x===0?'0':x<1e-3?x.toExponential(1):x.toFixed(4),bad=[];
 return {bad,
  // run: a piece of the page that makes the draws, else so many pictures of the flight pass.
  async look(label,{pictures=1,run=''}={}){
   const r=await f.ev(`(async()=>{const T=A.flight.T,gl=A.gl;return __twin.go(${run?`async()=>{${run}}`:`__twin.pictures(${pictures})`})})()`);console.log(label+(r.not.length?'   (not drawn: '+r.not.join(', ')+')':'')+(r.error?'   card error '+r.error:''));
   for(const o of r.rows){console.log('   '+o.name.padEnd(12)+(o.i+' '+o.format).padEnd(18)+(o.w+'x'+o.h).padEnd(11)+'painted '+String(o.painted).padStart(8)+(o.other?'  differ '+o.other+', greatest step '+n2(o.most)+', '+n2(100*o.of)+' % of the number; over .01/.1/1/10 %: '+o.steps.join('/')+(o.of>1e-3?'  at '+o.at.slice(0,2)+': '+o.at.slice(2).map(v=>typeof v==='number'?+v.toPrecision(5):v).join(' '):''):'  the same to the last bit'));if(o.steps[2]>20)bad.push(label+' '+o.name)}
   if(Object.keys(r.ms).length)console.log('   ms on the card: '+Object.entries(r.ms).map(([k,v])=>k+' '+v.toFixed(3)).join(', '));if(r.lack.length)console.log('   LACKS '+r.lack.join(', ').slice(0,900));return r}};
}
export default async f=>{
 if(!process.env.OLD)throw Error('OLD=<another copy of the project>');
 const t=await twins(f,process.env.OLD,(process.env.TWINS||'land').split(','),{time:+(process.env.TIME||0)}),scale=+(process.env.SCALE||1);await f.run(`T.prefs.scale=${scale};T.gov.scale=${scale}`);
 for(const said of (process.env.AT||'valley').split(';')){
  const [spot,...how]=said.split(':'),nums=spot.split('=')[1]?.split(',').map(Number);
  if(spot.startsWith('map=')){await t.look(said,{run:`T.mapOf(${nums.join()})`});continue}
  if(spot.startsWith('hole='))await f.run(`clearInterval(window.__pin);T.abyssAt({r:${nums[0]},h:${nums[1]},phi:${nums[2]},yaw:${nums[3]},pitch:${nums[4]}});T.sense(0)`);else await f.at(spot,{wait:.2});
  if(how.includes('hurt'))await f.run(harm(.35)+';T.hurt.lost=3');if(how.includes('seat'))await f.run('T.view.seated=true');await f.sleep(1500);
  await t.look(said);if(how.length)await f.run('T.resetHurt();T.view.seated=false');
 }
 if(t.bad.length)console.log(t.bad.length+' to look at: '+t.bad.join(', '));
};

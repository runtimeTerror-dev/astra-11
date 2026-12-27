// The director. A page takes ten to forty seconds to load, so whatever belongs together is tried in one go: many places, many
// lenses, many versions of a shader, and what each of them costs.
//   node tools/test/turn.mjs 150 node tools/test/fly.mjs steps.mjs [out]      steps.mjs: export default async f=>{await f.at('valley');await f.shot('a')}
//   node tools/test/turn.mjs 150 node tools/test/fly.mjs at "coast;-7300,+40,-3600,30,0" [out]      quick pictures of places
// Pictures go to the folder out (.test/fly without one), all of them together to out/sheet.jpg. W, H: size, 1600 by 900 without.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';
import {open,takeoff,ROOT} from './browser.mjs';import {PLACES} from './places.mjs';
// Before the page's own scripts: a clock that can be driven. f.clock(1/60) makes every picture one sixtieth of a second, however long it takes.
const CLOCK=`(()=>{const raf=requestAnimationFrame.bind(window),real=performance.now.bind(performance);let step=0,at=0,ahead=0,last=-1;
 performance.now=()=>step?at:real()+ahead;window.__real=real;window.__on=ms=>at+=ms;window.__clock=s=>{const t=performance.now(),was=step/1000;step=1000*s;if(step)at=t;else ahead=t-real();return was};
 window.requestAnimationFrame=f=>raf(t=>{if(step&&t!==last){last=t;at+=step}f(step?at:t+ahead)})})()`;
const LENS=`(()=>{const T=A.flight.T,V=T.view,own={p:V.p,axes:V.axes,wide:V.wide},U=v=>{const l=Math.hypot(...v)||1;return v.map(k=>k/l)},X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const beside=v=>{const q=T.F.stood;return [0,1,2].map(k=>q.p[k]+q.axes[0][k]*v[0]+q.axes[1][k]*v[1]-q.axes[2][k]*v[2])},seen=()=>{const c=window.__cam;return c&&(c.p||T.F.stood)?c:null},eye=c=>c.p||beside(c),to=c=>c.p?c.to:beside(c.slice(3));
 Object.defineProperty(V,'p',{get(){const c=seen();return c?eye(c):own.p},set(v){own.p=v}});
 Object.defineProperty(V,'axes',{get(){const c=seen();if(!c)return own.axes;const e=eye(c),F=U(to(c).map((k,i)=>k-e[i])),R=U(X([0,1,0],F));return [R,X(F,R),F]},set(v){own.axes=v}});
 Object.defineProperty(V,'wide',{get(){const c=seen();return (c&&(c.p?c.deg:c[6]))||own.wide},set(v){own.wide=v}})})()`;
export async function fly({w=+(process.env.W||1600),h=+(process.env.H||900),out='',early='',before,...more}={}){ // before(c): what has to happen in the still page, ahead of the press on the button
 out=path.resolve(out||path.join(ROOT,'.test/fly'));fs.mkdirSync(out,{recursive:true});
 const c=await open({w,h,early:CLOCK+';'+early,...more}),shots=[],told=c.logs.length;
 await before?.(c);if(!await takeoff(c)){console.log(c.logs.slice(0,12).join('\n').slice(0,3000));await c.close();throw Error('no flight')}
 await c.ev("(()=>{const s=document.createElement('style');s.id='bare';s.textContent='#brief,#hud,#toast{visibility:hidden!important}';document.head.append(s)})()");await c.ev(LENS);
 const high=y=>typeof y==='string'&&y[0]==='+'?`T.surfaceAt(x,z)+${+y.slice(1)}`:''+y;
 const f={c,out,w,h,ev:c.ev,sleep:c.sleep,
  // Something about the flight: f.T('craft.speed'). Several statements: f.run('T.x=1;return T.y').
  T:x=>c.ev(`(async()=>{const T=A.flight.T,gl=A.gl;return await (${x.replace(/^(?=[a-zA-Z_$][\w$]*)(?!T\.|gl\.|A\.|window\.|JSON\.|Math\.|\(|\[|!|await |document\.)/,'T.')})})()`),
  run:x=>c.ev(`(async()=>{const T=A.flight.T,gl=A.gl;${x}})()`),
  hud:on=>c.ev(`document.getElementById('bare').disabled=${!!on}`),
  // A name from places.mjs or [x, y, z, heading, tip in degrees]. y as '+30' is above the ground. pinned: it hangs there, else it goes on from there with so many metres a second.
  async at(where,{speed=null,wait=2}={}){
   const p=typeof where==='string'?PLACES[where]||where.split(',').map(x=>x.trim()[0]==='+'?x.trim():+x):where,[x,y,z,a=0,t=0]=p;if(p.length<3||[x,z].some(v=>!isFinite(v)))throw Error('no such place: '+where);
   await c.ev(`(async()=>{clearInterval(window.__pin);const T=A.flight.T,x=${x},z=${z},a=${a}/57.29578,t=${t}/57.29578;T.trip.on=false;T.restart(null,0,{craft:[x,${typeof y==='string'?0:y},z],heading:a,tip:t});
    const put=()=>{const k=T.craft,y=${high(y)};k.p=[x,y,z];k.yaw=k.aimYaw=a;k.pitch=k.aimPitch=t;k.last.p=[...k.p];k.last.yaw=a;k.last.pitch=t;k.v=[0,0,0]};put();window.__pin=setInterval(put,8)})()`);
   await c.sleep(1000*wait);
   if(speed!==null)await c.ev(`(()=>{clearInterval(window.__pin);const T=A.flight.T,k=T.craft,Z=T.nose(k.yaw,k.pitch,0)[2];k.v=Z.map(v=>v*${speed});k.speed=${speed}})()`);
  },
  go:()=>c.ev('clearInterval(window.__pin)'),
  // The lens beside the craft: right, up, back, looking at right, up, back (metres in its axes), degrees. null gives it back. f.lens is one that stands in the world.
  cam:v=>{if(v&&!v.p&&!(Array.isArray(v)&&v.length>5&&v.every(isFinite)))throw Error('f.cam wants [x,y,z, x,y,z of where to, degrees] beside the craft, or nothing');return c.ev('void(window.__cam='+JSON.stringify(v)+')')},
  lens:(p,to,deg=60)=>c.ev(`(()=>{const T=A.flight.T,g=(q)=>{const x=q[0],z=q[2];return typeof q[1]==='string'?[x,T.surfaceAt(x,z)+ +q[1].slice(1),z]:q};window.__cam={p:g(${JSON.stringify(p)}),to:g(${JSON.stringify(to)}),deg:${deg}}})()`),
  // These keys are down from now on and no others.
  keys:(...k)=>c.ev(`(()=>{const K=A.flight.T.input.keys;K.clear();for(const k of ${JSON.stringify(k)})K.add(k)})()`),
  clock:s=>c.ev(`__clock(${s})`),
  // Seconds of the flight's own time, which the clock may stretch.
  async wait(s){const t=await c.ev('A.flight.T.clockNow');for(let i=0;i<6000;i++){await c.sleep(Math.min(60,1000*s));if(await c.ev('A.flight.T.clockNow')>=t+s)return}},
  // On by s seconds without drawing them, ten to thirty times as fast as they last, and settle seconds that are drawn again. For whatever nobody looks at.
  // Everything that moves goes on (stages tick, before, event, force, load, hear), pictures of the past are thrown away. Steps of 1/hz s,
  // the ground read anew every so many of them: at speed it runs out of a piece of it in eight.
  async skip(s,{settle=.8,hz=60,ground=8}={}){
   await c.ev(`(async()=>{const T=A.flight.T,C=T.craft,was=__clock(${1/60}),end=T.clockNow+${s};let n=0;T.F.blind=1;
    try{while(T.clockNow<end&&A.flight.state==='fly'){const t=__real();do{A.flight.tick(__on(${1000}/${hz}));if(C.p[1]<6e4&&!T.trip.on&&++n%${ground}===0)T.groundNow(C.p[0]+C.v[0]*.06,C.p[2]+C.v[2]*.06)}while(__real()-t<20&&T.clockNow<end);await new Promise(r=>requestAnimationFrame(r))}}
    finally{T.F.blind=0;__clock(was)}})()`);if(settle)await f.wait(settle)},
  async shot(name,label=name){const file=path.join(out,name+'.jpg');await c.shot(file,93);shots.push([file,label]);await f.sick(false,name).catch(()=>{});return file},
  // n pictures dt seconds of flight apart.
  async strip(name,n,dt){for(let i=0;i<n;i++){if(i)await f.wait(dt);await f.shot(name+'_'+String(i).padStart(2,'0'),name+' '+(i*dt).toFixed(2)+' s')}},
  // Another text for one of the programs, by its name in F.P: cuts [[old,new],...]. Without cuts it is as it was.
  swap:(name,cuts=[])=>c.ev(`(async()=>{const T=A.flight.T,P=T.F.P,all=window.__jobs??=Object.assign({},T.coreJobs(),T.skyJobs(),T.sceneJobs(),T.mapJobs()),j=all[${JSON.stringify(name)}];if(!j)return 'no program '+${JSON.stringify(name)};let v=j.vertex,g=j.fragment;for(const [a,b] of ${JSON.stringify(cuts)}){if(g.includes(a))g=g.replace(a,()=>b);else if(v.includes(a))v=v.replace(a,()=>b);else return 'NOT FOUND '+a}
   const k='try '+(window.__n=(window.__n||0)+1);T.order({[k]:{vertex:v,fragment:g}});try{await T.built([k])}catch(e){T.works.left.delete(k);return String(e).slice(0,1500)}P[${JSON.stringify(name)}]=T.works.P[k];return 'ok'})()`),
  text:(name,part='fragment')=>c.ev(`(()=>{const T=A.flight.T,all=window.__jobs??=Object.assign({},T.coreJobs(),T.skyJobs(),T.sceneJobs(),T.mapJobs());return all[${JSON.stringify(name)}]?.${part}})()`),
  // Milliseconds on the card for each program, mean of n pictures. Only true when nobody else is on it: node tools/test/turn.mjs alone ...
  async cost(n=40){
   const t=await c.ev(`(async()=>{const T=A.flight.T,gl=A.gl,e=gl.getExtension('EXT_disjoint_timer_query_webgl2'),names=new Map(Object.entries({...T.works.P,...T.F.P}).map(([k,p])=>[p,k])),own={};for(const k of ['useProgram','beginQuery','endQuery','getQueryParameter'])own[k]=gl[k].bind(gl);
    const list=[];let open=null;const shut=()=>{if(open){own.endQuery(e.TIME_ELAPSED_EXT);list.push(open);open=null}};
    gl.beginQuery=()=>{};gl.endQuery=()=>{};gl.getQueryParameter=()=>false;T.gov.asked.length=0; // the page's own stopwatch stands still
    gl.useProgram=p=>{shut();own.useProgram(p);if(p){open=[names.get(p)||'the page',gl.createQuery()];own.beginQuery(e.TIME_ELAPSED_EXT,open[1])}};
    const f0=T.F.frame,t0=performance.now();while(T.F.frame<f0+${n})await new Promise(r=>requestAnimationFrame(r));shut();const wall=(performance.now()-t0)/(T.F.frame-f0),m=T.F.frame-f0;
    for(const k in own)delete gl[k];for(const q of T.gov.asked.splice(0))gl.deleteQuery(q);
    for(let i=0;i<300&&!list.every(q=>gl.getQueryParameter(q[1],gl.QUERY_RESULT_AVAILABLE));i++)await new Promise(r=>setTimeout(r,20));
    const sum={};for(const [k,q] of list){sum[k]=(sum[k]||0)+gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6/m;gl.deleteQuery(q)}
    return {ms:Object.values(sum).reduce((a,b)=>a+b,0),wall,res:T.F.res,w:T.F.iw,h:T.F.ih,each:Object.entries(sum).sort((a,b)=>b[1]-a[1]).filter(x=>x[1]>.005)}})()`);
   console.log('  cost '+t.ms.toFixed(2)+' ms at '+t.w+'x'+t.h+': '+t.each.filter(x=>x[1]>.02).map(([k,v])=>k+' '+v.toFixed(2)).join(', '));return t},
  // Milliseconds of the processor for each part of a frame, its own time without what it calls: every stage of every system by name,
  // and the great functions of the loop. Mean and worst over s seconds, what the worst frame spent its time on, and how much memory is
  // thrown away a second. more: names of further functions of the page to watch.
  async work(s=3,more=[]){
   const t=await c.ev(`(async()=>{const T=A.flight.T,now=window.__real,sum=new Map,kept=[],stack=[];let frame=new Map,worst=[0,null],n=0,all=0,first=true;
    const own=(k,f)=>function(...a){const me={at:now(),in:0};stack.push(me);try{return f.apply(this,a)}finally{const d=now()-me.at;stack.pop();if(stack.length)stack[stack.length-1].in+=d;const x=d-me.in;frame.set(k,(frame.get(k)||0)+x)}};
    const put=(o,key,name)=>{let f;try{f=o[key]}catch{return}if(typeof f!=='function')return;try{o[key]=own(name,f);kept.push(()=>{o[key]=f})}catch{}};
    for(const s of T.systems)for(const k of ['tick','force','load','event','hear','before','lit','volume','glow','bend','after'])if(s[k])put(s,k,s.name+'.'+k);
    for(const k of ['advance','sense','senseFar','hurtFrame','camera','events','render','drawHud','hear','govern','readings','drawWorld','setScene','followLand','lampsFrame','watchGround',...${JSON.stringify(more)}])put(T,k,k);
    const L=T.of['ui/flight.js'].flight,tick=L.tick;L.tick=function(...a){const at=now();frame=new Map;const r=own('the loop itself',tick).apply(this,a),d=now()-at;if(first){first=false;return r}n++;all+=d;for(const [k,v] of frame){const q=sum.get(k)||[0,0];q[0]+=v;q[1]=Math.max(q[1],v);sum.set(k,q)}if(d>worst[0])worst=[d,frame];return r};kept.push(()=>{L.tick=tick});
    const heap=()=>performance.memory?.usedJSHeapSize||0;let thrown=0,h=heap();const watch=setInterval(()=>{const x=heap();if(x>h)thrown+=x-h;h=x},50);
    await new Promise(r=>setTimeout(r,${1000*s}));clearInterval(watch);for(const f of kept.reverse())f();
    const top=m=>[...m].sort((a,b)=>b[1]-a[1]).slice(0,4);
    return {n,ms:all/Math.max(1,n),worst:worst[0],why:worst[1]?top(worst[1]):[],mb:thrown/1048576/${s},each:[...sum].map(([k,[a,b]])=>[k,a/n,b]).sort((a,b)=>b[1]-a[1])}})()`);
   console.log('  script '+t.ms.toFixed(2)+' ms a frame, worst '+t.worst.toFixed(1)+' ('+t.why.map(([k,v])=>k+' '+v.toFixed(1)).join(', ')+'), '+t.mb.toFixed(1)+' MB a second thrown away: '+t.each.filter(x=>x[1]>.004).slice(0,20).map(([k,v])=>k+' '+v.toFixed(3)).join(', '));return t},
  // How evenly pictures come, over so many seconds.
  async pace(s=4){
   const t=await c.ev(`(async()=>{const T=A.flight.T,d=[];let f=T.F.frame,last=0;const end=performance.now()+${1000*s};while(performance.now()<end){const t=await new Promise(r=>requestAnimationFrame(r));if(T.F.frame!==f){f=T.F.frame;if(last)d.push(t-last);last=t}}d.sort((a,b)=>a-b);const m=d.reduce((a,b)=>a+b,0)/d.length;return {fps:1000/m,low:1000/d[Math.floor(.99*(d.length-1))],worst:d.at(-1),card:T.gov.cost,res:T.F.res,every:T.gov.every,over:d.filter(x=>x>1.6*m).length,n:d.length}})()`);
   console.log('  pace '+t.fps.toFixed(1)+' FPS, slowest hundredth '+t.low.toFixed(1)+', longest '+t.worst.toFixed(1)+' ms, '+t.over+' late of '+t.n+', card '+t.card.toFixed(1)+' ms, scale '+t.res);return t},
  // Which program the card refuses, and what stands where it reads: asks after every single draw for s seconds. Slow, only for a search.
  async blame(s=1){
   const t=await c.ev(`(async()=>{const T=A.flight.T,gl=A.gl,names=new Map(Object.entries({...T.works.P,...T.F.P}).map(([k,p])=>[p,k])),found=new Map,kept=[];while(gl.getError());
    const kind={[gl.SAMPLER_2D]:gl.TEXTURE_BINDING_2D,[gl.UNSIGNED_INT_SAMPLER_2D]:gl.TEXTURE_BINDING_2D,[gl.INT_SAMPLER_2D]:gl.TEXTURE_BINDING_2D,[gl.SAMPLER_2D_SHADOW]:gl.TEXTURE_BINDING_2D,[gl.SAMPLER_2D_ARRAY]:gl.TEXTURE_BINDING_2D_ARRAY,[gl.UNSIGNED_INT_SAMPLER_2D_ARRAY]:gl.TEXTURE_BINDING_2D_ARRAY,[gl.SAMPLER_3D]:gl.TEXTURE_BINDING_3D,[gl.SAMPLER_CUBE]:gl.TEXTURE_BINDING_CUBE_MAP};
    const tell=p=>{const at={},was=gl.getParameter(gl.ACTIVE_TEXTURE);for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const u=gl.getActiveUniform(p,i);if(!kind[u.type])continue;const n=gl.getUniform(p,gl.getUniformLocation(p,u.name));gl.activeTexture(gl.TEXTURE0+n);(at[n]??=[]).push(u.name+(gl.getParameter(kind[u.type])?'':' (empty)'))}gl.activeTexture(was);
     return Object.entries(at).filter(([n,l])=>l.length>1||/empty/.test(l[0])).map(([n,l])=>n+': '+l.join(' + ')).join('; ')||'all textures stand'};
    for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const own=gl[k];gl[k]=function(...a){while(gl.getError());own.apply(gl,a);const e=gl.getError();if(e){const p=gl.getParameter(gl.CURRENT_PROGRAM),n=(names.get(p)||'?')+' '+e;if(!found.has(n)){let of='';if(!names.has(p)){const s=gl.getAttachedShaders(p);of=' '+(s?.length?gl.getShaderSource(s[1]||s[0]).slice(-160):'')}found.set(n,[0,tell(p)+of])}found.get(n)[0]++}};kept.push(()=>{delete gl[k]})}
    await new Promise(r=>setTimeout(r,${1000*s}));for(const f of kept)f();return [...found].map(([k,[n,x]])=>k+' '+n+' times, '+x)})()`);
   console.log(t.length?'  REFUSED '+t.join('\n          '):'  no draw is refused');return t},
  // Pixels of the lit picture that are no numbers: one is enough for a black block, because the glow carries it on. Every f.shot asks.
  // who: takes one frame apart and names the programs that wrote the first ones. That takes some seconds.
  async sick(who=false,name=''){
   const t=await c.ev(`(async()=>{const T=A.flight.T,gl=A.gl,F=T.F,look=(w,h)=>{if(w*h<1)return null;while(gl.getError());const b=new Float32Array(4*w*h);gl.readPixels(gl.getParameter(gl.VIEWPORT)[0],gl.getParameter(gl.VIEWPORT)[1],w,h,gl.RGBA,gl.FLOAT,b);if(gl.getError())return null;
     let n=0,x0=1e9,x1=-1,y0=1e9,y1=-1;for(let i=0;i<b.length;i++){const v=b[i];if(v-v!==0){const p=i>>2,x=p%w,y=p/w|0;n++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}}return n?{n,x:[x0/w,x1/w],y:[1-y1/h,1-y0/h]}:null};
    const said=r=>r.n+' values, across '+r.x.map(v=>(100*v).toFixed(0)).join(' to ')+' %, down '+r.y.map(v=>(100*v).toFixed(0)).join(' to ')+' %';
    if(!${!!who}){if(!F.lit)return '';const read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),view=gl.getParameter(gl.VIEWPORT),pack=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING),out=[];gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
     for(const [what,s,w,h] of [['the light',F.lit,F.iw,F.ih],['the finished picture',A.list[0],F.w,F.h]]){gl.bindFramebuffer(gl.READ_FRAMEBUFFER,s.f);gl.viewport(0,0,w,h);const r=look(w,h);if(r)out.push(what+': '+said(r))}
     gl.viewport(...view);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack);return out.join('; ')}
    const names=new Map(Object.entries({...T.works.P,...T.F.P}).map(([k,p])=>[p,k])),ill=new Set,out=[],kept=[];let on=false;
    for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const own=gl[k];gl[k]=function(...a){own.apply(gl,a);const f=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);if(!on||!f||ill.has(f)||out.length>7)return;const read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),v=gl.getParameter(gl.VIEWPORT),pack=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);if(v[2]*v[3]>2e7)return;const about=x=>gl.getFramebufferAttachmentParameter(gl.DRAW_FRAMEBUFFER,gl.COLOR_ATTACHMENT0,x);if(about(gl.FRAMEBUFFER_ATTACHMENT_OBJECT_TYPE)===gl.NONE||about(gl.FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE)!==gl.FLOAT)return;gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,f);const r=look(v[2],v[3]);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack);if(r){ill.add(f);out.push((names.get(gl.getParameter(gl.CURRENT_PROGRAM))||'?')+' at '+v[2]+'x'+v[3]+': '+said(r))}};kept.push(()=>{delete gl[k]})}
    const n=F.frame;while(F.frame===n)await new Promise(r=>requestAnimationFrame(r));on=true;const m=F.frame;while(F.frame===m)await new Promise(r=>requestAnimationFrame(r));for(const g of kept)g();return out.join('\\n       ')})()`);
   if(t)console.log('  SICK '+name+(name?' ':'')+t);else if(who)console.log('  every program writes numbers');return t},
  // What went wrong since the last question.
  async wrong(){const e=await c.ev('A.gl.getError()'),l=c.logs.splice(told);if(e||l.length)console.log('  WRONG',e?'card error '+e:'',l.slice(0,8).join(' | ').slice(0,2000));return !!(e||l.some(x=>/EXC|rror/.test(x)))},
  async sheet(cols=0,width=0,name='sheet',list=shots){
   if(!list.length)return;cols||=Math.min(4,Math.ceil(Math.sqrt(list.length)));width||=Math.round(2560/cols);
   const pics=list.map(([p,l])=>[fs.readFileSync(p).toString('base64'),l]);
   const jpg=await c.ev(`(async()=>{const L=${JSON.stringify(pics)},cols=${cols},w=${width},I=[];for(const [b,l] of L)I.push([await createImageBitmap(await (await fetch('data:image/jpeg;base64,'+b)).blob()),l]);
    const h=Math.round(w*I[0][0].height/I[0][0].width),k=new OffscreenCanvas(cols*w,Math.ceil(I.length/cols)*(h+22)),x=k.getContext('2d');x.fillStyle='#0c0c0c';x.fillRect(0,0,k.width,k.height);x.imageSmoothingQuality='high';x.font='14px sans-serif';x.fillStyle='#dcd2be';
    I.forEach(([i,l],n)=>{const a=n%cols*w,b=Math.floor(n/cols)*(h+22);x.drawImage(i,a,b,w,h);x.fillText(l,a+6,b+h+16)});const u=new Uint8Array(await (await k.convertToBlob({type:'image/jpeg',quality:.9})).arrayBuffer());let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(s)})()`);
   const file=path.join(out,name+'.jpg');fs.writeFileSync(file,Buffer.from(jpg,'base64'));console.log('  sheet',file);return file},
  // The next sheet begins here.
  fresh(){shots.length=0},
  async end(){await f.wrong();await f.sheet();await c.close()}};
 return f;
}
if(process.argv[1]&&path.basename(process.argv[1])==='fly.mjs'){
 const [,,what,...rest]=process.argv;let f,bad=0;
 try{
  if(what==='at'){f=await fly({out:rest[1]});for(const p of rest[0].split(';')){await f.at(p.trim());await f.shot(p.trim().replace(/[^\w+-]+/g,'_'),p)}await f.pace(2)}
  else{const m=await import(pathToFileURL(path.resolve(what)).href);f=await fly({out:rest[0],...m.options});await m.default(f)}
 }catch(e){bad=1;console.log(String(e.stack||e).slice(0,3000))}
 if(f)try{await f.end()}catch(e){bad=1;console.log(String(e).slice(0,600))}
 process.exit(bad);
}

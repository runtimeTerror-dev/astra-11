// Grains: sparks, embers, ash, dust, spray and all else that is too small and too many to be anything but a place, a speed
// and some warmth. They live on the graphics card. A frame moves them, lets new ones be born and draws them, and no number
// of them ever comes back to the processor. Places are kept in metres from an anchor near the camera.
//
//  burst('spark',40,{p:[x,y,z],v:[..],way:[0,1,0],spread:.4,fast:[4,20],life:[.4,1.6],heat:[.6,1]})        once
//  const s=source('ember',{shape:'field',r:120,soil:[1,0,0,0],land:0,fast:[1,5],lift:4,heat:[.7,1],life:[2,6],size:.02});   flows on
//  s.p=[x,0,z];s.rate=300; ... s.end()                                                                      embers wherever melt lies open
//
// A field is a piece of ground. The card looks there by itself: each grain tries six places and is born where the soil is right, on
// the ground, in the colour of what lies there. So dust, powder snow, ash and embers need no list of places. Four of them to copy from,
// embers over melt, ash on the wind, powder on ice, spray off crests: tools/test/scenes/fields.mjs.
import {gl,surface} from '../page/observatory.js';
import {air,at,drop,give,vertexArray} from './draw.js';
import {add} from '../base/systems.js';
import {level,part} from '../base/detail.js';
import {grainJobs} from './grains.glsl.js';
import {GRAINS,kindList,kindRow,KINDS} from './kinds.js';
import {iris,matrix} from './resolve.js';
import {lit} from './scene.js';
import {F} from './targets.js';
import {vapour,vapourWay} from '../sky/vapour.js';
import {land,landVars} from '../world/land.js';
import {windVars} from '../world/winds.js';

const BATCHES=96,BOXES=3*BATCHES,ORDER=12;
export const grains={on:false,anchor:[0,0,0],shift:[0,0,0],clock:0,batches:0,boxes:0,sources:new Set(),born:0,alive:0};
part('grains','Sparks, dust and spray');
const MANY=[.35,.65,1,1.4]; // how many of what a source asks for
export function setupGrains(P){
 const o=grains,n=GRAINS,nearest=t=>{gl.bindTexture(gl.TEXTURE_2D,t.tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);return t};
 const T=()=>({place:nearest(surface(n,n,gl.RGBA32F)),speed:nearest(surface(n,n,gl.RGBA16F))});
 o.a=T();o.b=T();o.kind=nearest(surface(n,n,gl.RGBA16F));o.tint=nearest(surface(n,n,gl.RGBA16F));
 const join=(...t)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);t.forEach((x,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,x.tex,0));gl.drawBuffers(t.map((_,i)=>gl.COLOR_ATTACHMENT0+i));gl.viewport(0,0,n,n);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);return f};
 for(const s of [o.a,o.b]){s.move=join(s.place,s.speed);s.birth=join(s.place,s.speed,o.kind,o.tint)}
 o.list=new Float32Array(4*ORDER*BATCHES);o.orders={tex:gl.createTexture()};gl.bindTexture(gl.TEXTURE_2D,o.orders.tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,ORDER,BATCHES);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
 o.box=new Float32Array(5*BOXES);o.rows=new Float32Array(5*2*kindList.length);o.boxBuffer=gl.createBuffer();o.vao=vertexArray([{buffer:o.boxBuffer,data:o.box,usage:gl.DYNAMIC_DRAW,attrs:[[0,4,5,0,1],[1,1,5,4,1]]}]);
 // What each kind brings along, for the shaders.
 o.vars={kindA:new Float32Array(kindRow(k=>[k.fall,k.drag,k.rise,k.cool])),kindB:new Float32Array(kindRow(k=>[k.bounce,k.grow,k.ground,k.look])),kindC:new Float32Array(kindRow(k=>[k.sea,k.thin||0,k.soft||0,k.torn||0]))};
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);o.on=true;
}
export function dropGrains(){
 const o=grains;if(!o.on)return;for(const s of [o.a,o.b]){drop(s.place);drop(s.speed);gl.deleteFramebuffer(s.move);gl.deleteFramebuffer(s.birth)}
 drop(o.kind);drop(o.tint);gl.deleteTexture(o.orders.tex);gl.deleteBuffer(o.boxBuffer);gl.deleteVertexArray(o.vao);o.on=false;
}
// Ask for n grains of a kind, once. All places are on the chart, all speeds in m/s.
// p where, was where the source was a frame ago; v its speed; way and spread (0 beam, 1 half ball, 2 all round);
// fast [least,most]; jitter; r and shape ('ball','disk','ring','rod') across or along axis; size [least,most] in metres; life [..] seconds;
// heat [..] 0..1 of white hot, or what lifts it; cover how dense; tint its own colour, vary how much that varies.
// shape 'field': ground round p, r metres half as long along axis, thick half as wide (0: round). soil: how well melt, folds, ash and ice
// suit it, land what is bare rock, sea what is water (below zero: it is frozen and powder lies on it), crest the water only where a wave stands up, 0 to 1 each. spread: 0 they fly along way, 1 away from p. lift: metres a second upward.
// rim: 1 only at the edge of the field. hue: 1 the colour of the ground, 0 their own.
const SHAPES={ball:0,disk:1,ring:2,rod:3,field:4},UP=[0,1,0],NIL=[0,0,0],WHITE=[1,1,1];
export function burst(kind,n,o,dt=0){
 const G=grains,K=KINDS[kind];n=Math.min(Math.floor(n),K.size);if(!G.on||n<1||G.batches>=BATCHES)return;
 const i=G.batches++,d=G.list,A=G.anchor,p=o.p,w=o.was||p,v=o.v||NIL,t=o.tint||WHITE,a=o.axis||UP,y=o.way||UP,s=o.soil||NIL,lo=(x,z)=>x===undefined?z:x.length?x[0]:x,hi=(x,z)=>x===undefined?z:x.length?x[1]:x;let k=4*ORDER*i;
 const put=(b,c,e,f)=>{d[k++]=b;d[k++]=c;d[k++]=e;d[k++]=f};
 put(p[0]-A[0],p[1]-A[1],p[2]-A[2],n);put(w[0]-A[0],w[1]-A[1],w[2]-A[2],dt);put(v[0],v[1],v[2],o.jitter||0);put(y[0],y[1],y[2],o.spread??2);
 put(lo(o.fast,0),hi(o.fast,0),o.r||0,SHAPES[o.shape||'ball']);put(lo(o.size,.1),hi(o.size,.1),lo(o.life,1),hi(o.life,1));put(lo(o.heat,0),hi(o.heat,0),o.cover??1,K.id);put(K.head,K.size,o.rim||0,K.row);
 put(a[0],a[1],a[2],o.thick||0);put(t[0],t[1],t[2],o.vary||0);put(s[0],s[1],s[2],s[3]||0);put(o.land??1,o.crest?1+o.crest:o.sea||0,o.hue??(o.shape==='field'?1:0),o.lift||0);
 // The ring of its kind, as at most three boxes: the rest of a row, whole rows, the start of a row.
 const from=K.head;if(from+n<=K.size)run(K,from,from+n,i);else{run(K,from,K.size,i);run(K,0,from+n-K.size,i)}
 // Marks, eight a second, say which grain is the oldest that may still be alive.
 const until=G.clock+hi(o.life,1)+.15,m=K.marks[K.marks.length-1];if(m&&G.clock-m.at<.125)m.until=Math.max(m.until,until);else K.marks.push({at:G.clock,from:K.count,until});
 K.count+=n;K.head=(from+n)%K.size;K.until=Math.max(K.until,until);G.born+=n;
}
function box(x0,y0,x1,y1,i){const G=grains;if(x1>x0&&y1>y0&&G.boxes<BOXES){const b=G.box,o=5*G.boxes++;b[o]=x0;b[o+1]=y0;b[o+2]=x1;b[o+3]=y1;b[o+4]=i}}
function run(K,a,b,i){
 const y0=Math.floor(a/GRAINS),y1=Math.floor((b-1)/GRAINS);if(y0===y1){box(a-y0*GRAINS,K.row+y0,b-y0*GRAINS,K.row+y0+1,i);return}
 box(a-y0*GRAINS,K.row+y0,GRAINS,K.row+y0+1,i);box(0,K.row+y0+1,GRAINS,K.row+y1,i);box(0,K.row+y1,b-y1*GRAINS,K.row+y1+1,i);
}
// A source that flows: set rate (grains per second), p, v and so on as it moves, end() when it is over.
export function source(kind,o){const s={kind,rate:0,owed:Math.random(),was:null,...o,end(){grains.sources.delete(s)}};grains.sources.add(s);return s}
export function resetGrains(){const o=grains;if(!o.on)return;for(const s of o.sources)s.was=null;for(const f of [o.a.birth,o.b.birth]){gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,GRAINS,GRAINS);gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}for(const K of kindList){K.head=K.count=K.n=0;K.until=-1;K.marks.length=0}o.batches=o.boxes=0;o.live=null}
// Once a frame, before anything is drawn.
export function stepGrains(eye,dt,flowIn){
 const o=grains;if(!o.on)return;const many=MANY[level('grains')];
 // The sources first, for they belong to the way flown in this frame.
 for(const s of o.sources){if(s.rate>0&&s.p){s.owed+=s.rate*many*dt;const n=Math.floor(s.owed);if(n>0){s.owed-=n;burst(s.kind,n,s,dt)}s.was??=[0,0,0];for(let i=0;i<3;i++)s.was[i]=s.p[i]}else s.was=null}
 o.clock+=dt;const old=o.anchor;let move=NIL;
 if(Math.hypot(eye[0]-old[0],eye[1]-old[1],eye[2]-old[2])>1500){o.anchor=eye.map(x=>Math.round(x/64)*64);move=old.map((x,i)=>x-o.anchor[i]);
  // What was asked for in this frame was still measured from the old one.
  for(let i=0;i<o.batches;i++)for(const k of [0,4])for(let m=0;m<3;m++)o.list[4*ORDER*i+k+m]+=move[m]}
 // From the oldest grain that may be alive to the newest: only these are moved and drawn.
 const live=o.live??=[];live.length=0;let boxes=0;o.alive=0;
 for(const K of kindList){
  while(K.marks.length&&K.marks[0].until<=o.clock)K.marks.shift();
  if(!K.marks.length){K.n=0;continue}
  K.n=Math.min(K.count-K.marks[0].from,K.size);K.start=((K.head-K.n)%K.size+K.size)%K.size;live.push(K);o.alive+=K.n;
  const y0=Math.floor(K.start/GRAINS),y1=Math.floor((K.start+K.n-1)/GRAINS),b=o.rows,add_=(a,c)=>{b[5*boxes]=0;b[5*boxes+1]=K.row+a;b[5*boxes+2]=GRAINS;b[5*boxes+3]=K.row+c;b[5*boxes+4]=0;boxes++};
  if(y1-y0+1>=K.rows)add_(0,K.rows);else if(y1<K.rows)add_(y0,y1+1);else{add_(y0,K.rows);add_(0,y1+1-K.rows)}
 }
 if(!live.length){o.batches=o.boxes=0;return}
 const at0=[o.anchor[0]-eye[0],o.anchor[1],o.anchor[2]-eye[2]],ground=landVars(eye);
 for(const c of [gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST])gl.disable(c);
 gl.bindBuffer(gl.ARRAY_BUFFER,o.boxBuffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,o.rows,0,5*boxes);gl.bindVertexArray(o.vao);gl.viewport(0,0,GRAINS,GRAINS);
 [o.a,o.b]=[o.b,o.a];gl.bindFramebuffer(gl.FRAMEBUFFER,o.a.move);
 give(F.P.grainMove,{place0:o.b.place,speed0:o.b.speed,kind0:o.kind,height:land.height,soil:land.soil,...flowIn.maps},{...air,...o.vars,...ground,...flowIn.vars,step_:[dt,...move],anchorAt:at0});
 gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,boxes);
 if(o.boxes){
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,o.orders.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,ORDER,o.batches,gl.RGBA,gl.FLOAT,o.list,0);
  gl.bufferSubData(gl.ARRAY_BUFFER,0,o.box,0,5*o.boxes);gl.bindFramebuffer(gl.FRAMEBUFFER,o.a.birth);
  give(F.P.grainBorn,{orders:o.orders,height:land.height,soil:land.soil},{...o.vars,...ground,anchorAt:at0,tick_:[F.frame%65536]});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,o.boxes);
 }
 o.batches=o.boxes=0;gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
}
// what: 'puffs' in the air, 'lights' and flakes over the picture. target only for the second.
export function drawGrains(what,c,shared,flip){
 const o=grains;if(!o.on||!o.live?.length)return;const e=c.eye,puffs_=what==='puffs';let P=null,ready=null;
 for(const K of o.live){
  if((K.look===1)!==puffs_)continue;
  if(!ready){ // once for all kinds
   const at0=[o.anchor[0]-e[0],o.anchor[1],o.anchor[2]-e[2]],b=F.before||c.now;
   ready={b,maps:{place0:o.a.place,speed0:o.a.speed,kind0:o.kind,tint0:o.tint,curls:vapour.curl,solid:F.spot,depth:F.depth,soft:vapour.soft||vapourWay().plumeWay,where:vapourWay().plumeWay,...F.skyMaps},
    vars:{...shared,...o.vars,mirror:[flip?1:0],anchorAt:at0,moved:[e[0]-b.eye[0],0,e[2]-b.eye[2],b.eye[1]],grainAir:[lit.sun,lit.open,1,puffs_?1:iris.gain],shake:[o.jitter?.[0]||0,o.jitter?.[1]||0,1/F.w,1/F.h]}};
   gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.bindVertexArray(null);
  }
  const p=F.P[puffs_?'grainPuff':K.look?'grainFlake':'grainLight'];if(p!==P){give(p,ready.maps,ready.vars);matrix(p,'beforeProj',ready.b.still);P=p}
  gl.uniform4f(at(p,'from'),K.row,K.id,(o.shutter||.5)*(K.trail||1),o.dt||1/60);gl.uniform2f(at(p,'ring'),K.start,K.size);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,K.n);
 }
 if(ready){gl.disable(gl.BLEND);gl.depthMask(true)}
}
add({name:'grains',order:10,jobs:grainJobs,reset:resetGrains,
 ready(P){setupGrains(P);grains.built=true},size(){if(grains.built&&!grains.on)setupGrains()},free:dropGrains,
 before(c,e){grains.dt=e.dt;stepGrains(c.eye,e.dt,windVars(c.eye))},
 glow(c,e){drawGrains('puffs',c,e.shared,e.flip)},
 after(c,e){grains.jitter=e.jitter;grains.shutter=e.shutter;drawGrains('lights',c,e.shared,false)}});

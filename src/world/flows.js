// Lava that runs. A volcano that runs has done so for a long time: its streams lie there, from the rim down to the plain or into the sea. One that
// explodes lets go of them later, and they come down at the speed that their slope gives them. Where they run is worked out once, over the real
// heights, in a worker (runs.js). From then on they are part of the land: they are written into its windows, height and melt, as soon as those are
// made (flows.glsl.js). So the craft can crash on their walls, the slopes stand in their light and the heat and the embers are theirs, and none of
// those has to know of them.
import {wrap} from '../base/maths.js';
import {add} from '../base/systems.js';
import {gl,pass} from '../page/observatory.js';
import {air,give} from '../render/draw.js';
import {burst} from '../render/grains.js';
import {lamp} from '../render/lamps.js';
import {flatJob,meshProgram} from '../render/programs.js';
import {flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {craft,lost} from '../fly/state.js';
import {vapour,windAt} from '../sky/vapour.js';
import {flowFragment,flowSetShape,flowVertex} from './flows.glsl.js';
import {puff} from './heap.js';
import {land,LAYERS,spacing} from './land.js';
import {runner} from './runs.js';
import {CELL,heightIn,siteNow,siteOf,ventOf} from './site.js';

const flowSat='float sat(float x){return clamp(x,0.,1.);}\n';
const NEAR=45000,GONE=75000,PER=11,CHUNK=24,HOLD=60; // metres; floats to a corner; places to a piece; seconds a place goes on changing after the front has passed
// on: those that lie on the land now. paths: what the worker has found, by volcano. seen: what each window has in it.
// running: gives the numbers of the volcanoes whose streams always lie there. The clock of the volcanoes sets it. surge: how much more comes
// down than on other days, 0 to 1 (volcano.js).
export const flows={on:[],running:null,paths:new Map(),seen:Array.from({length:LAYERS},()=>({level:-1,x:0,z:0,t:new Map()})),crew:undefined,wait:0,made:0,lay:lay,at:lifeAt,auto:true};
const LOOKS={44:{many:7,wide:1.15},0:{many:5,wide:1.3},2:{many:4,wide:1},25:{many:5,wide:.9},36:{many:2,wide:1}};
const farOf=v=>Math.hypot(v.x-craft.p[0],v.z-craft.p[2]);
function hands(){
 const W=flows;if(W.crew!==undefined)return W.crew;
 try{
  const url=URL.createObjectURL(new Blob([`const run=(${runner})();onmessage=e=>{const r=run(e.data);postMessage({id:e.data.id,runs:r},r.map(x=>x.at.buffer))}`],{type:'text/javascript'})),w=new Worker(url);
  w.onmessage=e=>take(e.data.id,e.data.runs);w.onerror=()=>{w.terminate();W.crew=null;for(const [id,p] of W.paths)if(!p.runs)W.paths.delete(id)};W.crew=w;setTimeout(()=>URL.revokeObjectURL(url),20000);
 }catch{W.crew=null}
 return W.crew;
}
// The paths of a volcano: there, or on their way. now: at once, a tenth of a second.
function pathsOf(id,now){
 const W=flows;let P=W.paths.get(id);if(P?.runs)return P;if(P&&!now)return null;
 const site=now?siteNow(id):siteOf(id);if(!site?.melt)return null;const v=site.v;
 const o={id,n:site.n,cell:CELL,h:site.h,melt:site.melt,cx:(v.x-site.x0)/CELL-.5,cz:(v.z-site.z0)/CELL-.5,rim:v.rim,seed:id+3,many:4,...LOOKS[id]};
 P={id,v,site,runs:null,used:0};W.paths.set(id,P);const w=now?null:hands();if(w)w.postMessage(o);else take(id,runner()(o));
 return P.runs?P:null;
}
function take(id,runs){
 const P=flows.paths.get(id);if(!P)return;P.runs=runs;P.used=performance.now();
 // Two corners to a place, all runs in one buffer, and boxes round pieces of them.
 let all=0;for(const r of runs)all+=r.m;const d=new Float32Array(2*PER*all);let k=0;P.pieces=[];P.ends=[];
 for(const r of runs){
  r.first=k/PER;const long=r.at[9*(r.m-1)+5];
  for(let i=0;i<r.m;i++)for(const side of [-1,1]){const q=9*i;for(let j=0;j<4;j++)d[k+j]=r.at[q+j];d[k+4]=r.at[q+4];d[k+5]=r.at[q+5];d[k+6]=r.at[q+6];d[k+7]=side;d[k+8]=r.at[q+7];d[k+9]=r.at[q+8];d[k+10]=(r.id*.377)%1;k+=PER}
  for(let i=0;i<r.m-1;i+=CHUNK){
   const e=Math.min(r.m-1,i+CHUNK),b=[1e9,1e9,-1e9,-1e9];let t0=1e9,t1=-1e9;
   for(let j=i;j<=e;j++){const q=9*j,w=1.8*r.at[q+4]+8;b[0]=Math.min(b[0],r.at[q]-w);b[1]=Math.min(b[1],r.at[q+1]-w);b[2]=Math.max(b[2],r.at[q]+w);b[3]=Math.max(b[3],r.at[q+1]+w);t0=Math.min(t0,r.at[q+6]);t1=Math.max(t1,r.at[q+6])}
   P.pieces.push({r,first:r.first+2*i,count:2*(e-i+1),b,t0,t1,wide:r.at[9*i+4]});
  }
  if(r.end==='sea'){
   // Where it goes under.
   let i=1;while(i<r.m-1&&heightIn(P.site,P.site.v.x+r.at[9*i],P.site.v.z+r.at[9*i+1])>.3)i++;const q=9*i;P.ends.push({p:[P.v.x+r.at[q],0,P.v.z+r.at[q+1]],way:[r.at[q+7],r.at[q+8]],half:r.at[q+4],t:r.at[q+6],next:Math.random()*.4,big:2+3*Math.random()});
  }
 }
 P.buffer=gl.createBuffer();P.vao=gl.createVertexArray();gl.bindVertexArray(P.vao);gl.bindBuffer(gl.ARRAY_BUFFER,P.buffer);gl.bufferData(gl.ARRAY_BUFFER,d,gl.STATIC_DRAW);
 [[0,4,0],[1,4,4],[2,3,8]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,PER*4,o*4)});gl.bindVertexArray(null);
}
function forget(P){if(P?.buffer){gl.deleteBuffer(P.buffer);gl.deleteVertexArray(P.vao)}flows.paths.delete(P.id)}
// Lets the lava of a volcano go. t: seconds since it left the rim, Infinity: it has always been there.
function lay(id,t=Infinity,now=false){
 const W=flows,o=W.on.find(o=>o.id===id);if(o){o.dying=false;return o}
 const P=pathsOf(id,now);if(!P)return null;
 // The other side of the chart's seam: the same streams at another place.
 const v=ventOf(id),a=v.x-P.v.x,b=v.z-P.v.z;if(a||b){P.v=v;for(const e of P.ends){e.p[0]+=a;e.p[2]+=b}}
 const n={id,P,v:P.v,t:t===Infinity?1e6:t,cold:0,surge:0,shown:0,far:0,dying:false};W.on.push(n);return n;
}
function lifeAt(id){const o=flows.on.find(o=>o.id===id);return o?{t:o.t,cold:o.cold,runs:o.P.runs}:null}

// ---- Into the windows.
let desk=null;
function table(){
 if(desk)return desk;const n=land.side,f=gl.createFramebuffer(),z=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,z);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,n,n);
 gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,land.draft.tex,0);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,z);return desk={f,z};
}
const NOTHING=new Float32Array(4),ONE=new Float32Array([1]),put=new Float32Array(4),when=new Float32Array(4),of=[0,0,0,0];
// A rectangle of samples of a window's own grid, cut where the tile wraps around.
function parts(x0,z0,x1,z1,f){
 const n=land.side;for(let z=z0;z<z1;){const b=wrap(z,n),dz=Math.min(z1-z,n-b);for(let x=x0;x<x1;){const a=wrap(x,n),dx=Math.min(x1-x,n-a);f(a,b,dx,dz,x,z);x+=dx}z+=dz}
}
// Pieces of a flow that touch a rectangle and still change between two moments.
function touched(o,s,x0,z0,x1,z1,from,to){
 const l=[];for(const c of o.P.pieces){if(c.t0>to||c.t1+HOLD<from)continue;const b=c.b,w=3*s;if((o.v.x+b[2]+w)/s<x0||(o.v.x+b[0]-w)/s>x1||(o.v.z+b[3]+w)/s<z0||(o.v.z+b[1]-w)/s>z1)continue;l.push(c)}
 return l;
}
function stamp(w,x0,z0,x1,z1,from=-1e9,only=null){
 const n=land.side,s=spacing(w.level),work=[];let X0=1e9,Z0=1e9,X1=-1e9,Z1=-1e9;
 for(const o of flows.on){
  if(only&&o!==only)continue;const l=touched(o,s,x0,z0,x1,z1,from,o.t);if(!l.length)continue;work.push([o,l]);
  for(const {b} of l){X0=Math.min(X0,(o.v.x+b[0])/s-3);Z0=Math.min(Z0,(o.v.z+b[1])/s-3);X1=Math.max(X1,(o.v.x+b[2])/s+3);Z1=Math.max(Z1,(o.v.z+b[3])/s+3)}
 }
 if(!work.length)return;x0=Math.max(x0,Math.floor(X0));z0=Math.max(z0,Math.floor(Z0));x1=Math.min(x1,Math.ceil(X1));z1=Math.min(z1,Math.ceil(Z1));if(x1<=x0||z1<=z0)return;
 const D=table(),P=F.P.flowLay;flows.made++;w.stale=true;
 for(const k of [gl.BLEND,gl.CULL_FACE])gl.disable(k);gl.enable(gl.SCISSOR_TEST);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);gl.colorMask(true,true,true,true);
 gl.bindFramebuffer(gl.FRAMEBUFFER,D.f);gl.viewport(0,0,n,n);
 parts(x0,z0,x1,z1,(a,b,dx,dz,x,z)=>{
  gl.scissor(a,b,dx,dz);gl.clearBufferfv(gl.COLOR,0,NOTHING);gl.clearBufferfv(gl.DEPTH,0,ONE);
  for(const [o,l] of work){
   put[0]=1/s;put[1]=o.v.x/s-x+a+.5;put[2]=o.v.z/s-z+b+.5;put[3]=1/n;when[0]=o.t;when[1]=o.cold-.16*o.surge;when[2]=s;when[3]=w.layer;
   give(P,{height:land.height,soil:land.soil},{put,when});gl.bindVertexArray(o.P.vao);
   for(let i=0;i<l.length;){let c=l[i],last=c,k=i+1;while(k<l.length&&l[k].r===c.r&&l[k].first===last.first+last.count-2)last=l[k++];gl.drawArrays(gl.TRIANGLE_STRIP,c.first,last.first+last.count-c.first);i=k}
  }
 });
 gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
 parts(x0,z0,x1,z1,(a,b,dx,dz)=>{gl.scissor(a,b,dx,dz);pass(F.P.flowSet,w.shape,{both:land.draft})});
 of[0]=w.layer;of[1]=n-1;of[2]=.5/s;parts(Math.max(w.x,x0-1),Math.max(w.z,z0-1),Math.min(w.x+n,x1+1),Math.min(w.z+n,z1+1),(a,b,dx,dz)=>{gl.scissor(a,b,dx,dz);pass(land.slopes,w.slope,{height:land.height},{of})});
 gl.disable(gl.SCISSOR_TEST);
}
// What is new in the windows gets its lava before anybody sees it. What only goes on creeping waits for its turn.
function write(){
 const W=flows,n=land.side;let spare=2;
 for(let i=0;i<LAYERS;i++){
  const w=land.windows[(land.top-i+LAYERS*4)%LAYERS]||land.windows[i],q=W.seen[w.layer];if(!w.ready||w.level<0){q.level=-1;continue}
  const s=spacing(w.level),dx=w.x-q.x,dz=w.z-q.z,fresh=q.level!==w.level||Math.abs(dx)>=n||Math.abs(dz)>=n;
  if(fresh){q.t.clear();if(W.on.length)stamp(w,w.x,w.z,w.x+n,w.z+n);for(const o of W.on)q.t.set(o,o.t)}
  else{
   if(dx||dz){
    if(dx>0)stamp(w,q.x+n,w.z,w.x+n,w.z+n);else if(dx<0)stamp(w,w.x,w.z,q.x,w.z+n);
    const x0=Math.max(w.x,q.x),x1=Math.min(w.x,q.x)+n;if(dz>0)stamp(w,x0,q.z+n,x1,w.z+n);else if(dz<0)stamp(w,x0,w.z,x1,q.z);
   }
   for(const o of W.on){
    const t=q.t.get(o);if(spare<=0)break;
    if(t===undefined||o.shown!==(q['c'+o.id]||0)){stamp(w,w.x,w.z,w.x+n,w.z+n,-1e9,o);q.t.set(o,o.t);q['c'+o.id]=o.shown;spare--}
    else if(o.t<9e5&&o.t-t>Math.max(.25,s/15)&&t<o.P.last){stamp(w,w.x,w.z,w.x+n,w.z+n,t,o);q.t.set(o,o.t);spare--}
   }
  }
  q.level=w.level;q.x=w.x;q.z=w.z;
 }
}
// ---- Where a run goes into the sea: a cloud of steam that the wind takes along, now and then a burst that throws out glowing shreds.
// Where lava runs into the sea the water boils off: a plume over the whole width of the stream, that the wind lays down, and at its foot bursts of
// steam, water and glowing rags.
function plumeOf(e,o){return {p:[e.p[0]+e.way[0]*22,0,e.p[2]+e.way[1]*22],r:Math.min(64,22+1.5*e.half),rise:330+9*e.half,drift:900+14*e.half,end:150+3*e.half,ash:.06,force:1,glow:1.1,kind:'sea',seed:(e.half*7.3+o.id*.37)%1,born:air.eye?.[3]??0}}
function meet(o,dt){
 for(const e of o.P.ends){
  if(o.t<e.t+4||o.cold>.6){if(e.plume&&!e.hush_)e.hush_=true;if(e.plume){e.plume.hush=Math.min(1,(e.plume.hush||0)+dt/20);if(e.plume.hush>=1){vapour.more.splice(vapour.more.indexOf(e.plume),1);e.plume=null}}continue}
  if(!e.plume){e.plume=plumeOf(e,o);vapour.more.push(e.plume)}
  const c=craft.p,d=Math.hypot(e.p[0]-c[0],e.p[1]-c[1],e.p[2]-c[2]);if(d>9000)continue;
  const w=windAt(e.p),out=e.half;e.next-=dt;e.big-=dt;
  if(e.next<=0&&d<6000){
   // Low and fast, gone in a few seconds: what the plume is made of.
   e.next=.5+.7*Math.random();const a=(Math.random()*2-1)*out*1.1,x=e.p[0]-e.way[1]*a+e.way[0]*18*Math.random(),z=e.p[2]+e.way[0]*a+e.way[1]*18*Math.random(),b=(Math.random()-.5)*1.6;
   for(let i=0;i<2;i++)puff({p:[x,2,z],v:[w[0]*.6+(e.way[0]+b*e.way[1])*(5+9*i),10+15*Math.random(),w[2]*.6+(e.way[1]-b*e.way[0])*(5+9*i)],r:[2.5,9+13*Math.random()],life:3.5+3*Math.random(),steam:.94,heat:.25,dense:.55,rise:5,wait:.12*i});
  }
  if(d<6000)lamp([e.p[0],14,e.p[2]],[9e4,2.4e4,4.5e3],30,1500);
  if(e.big<=0){
   e.big=2.4+5*Math.random();const a=(Math.random()*2-1)*out*.8,p=[e.p[0]-e.way[1]*a,2,e.p[2]+e.way[0]*a];lost.push({type:'hiss',p,size:.35+.5*Math.random()});
   if(d<4500){burst('ember',160,{p,way:[e.way[0]*.3,1,e.way[1]*.3],spread:.5,fast:[12,46],r:out*.25,shape:'disk',size:[.12,.6],life:[1.5,4],heat:[.6,1],cover:1});burst('steam',90,{p,way:[0,1,0],spread:.6,fast:[8,30],r:out*.4,shape:'disk',size:[3,9],life:[2,5],heat:[0,0],cover:1})}
  }
 }
}
const quiet=o=>{for(const e of o.P.ends||[])if(e.plume){const i=vapour.more.indexOf(e.plume);if(i>=0)vapour.more.splice(i,1);e.plume=null}};
function life(dt){
 const W=flows;
 for(const o of [...W.on]){
  o.far=farOf(o.v);if(o.t<9e5)o.t+=dt;o.P.last??=Math.max(...o.P.pieces.map(q=>q.t1))+HOLD+20;
  // Once nothing comes any more, what lies there goes dark, from its edges inward.
  if(o.dying)o.cold=Math.min(1,o.cold+dt/200);else if(o.cold>0)o.cold=Math.max(0,o.cold-dt/60);
  o.shown=Math.floor(o.cold*12)+.01*Math.round(o.surge*5);
  meet(o,dt);if(o.far>GONE){quiet(o);W.on.splice(W.on.indexOf(o),1);o.P.used=performance.now()}
 }
 if(W.paths.size>5){let old=null;for(const p of W.paths.values())if(p.runs&&!W.on.some(o=>o.P===p)&&(!old||p.used<old.used))old=p;if(old)forget(old)}
 // Those that always run, as soon as one comes near.
 W.wait-=dt;if(W.wait>0||!W.auto)return;W.wait=.7;let best=null,far=NEAR;
 for(const id of W.running?.()||[]){const d=farOf(ventOf(id));if(d<far&&!W.on.some(o=>o.id===id)){far=d;best=id}}
 if(best!==null&&W.on.length<4)lay(best);
}
add({name:'flows',order:-9,
 jobs:()=>({flowLay:meshProgram(flightHead+flowVertex,flightHead+flowSat+flowFragment),flowSet:flatJob(flowSetShape)}),
 // A start or a jump: who stands beside a stream wants it there at once.
 reset(why){const W=flows;W.wait=0;if(why!=='cut'||!W.auto)return;for(const id of W.running?.()||[])if(farOf(ventOf(id))<14000)W.soon=id},
 tick(dt){const W=flows;if(!F.P.flowLay||F.space>.5||craft.p[1]>90000)return;if(W.soon!==undefined){lay(W.soon,Infinity,true);W.soon=undefined}life(dt);if(W.on.length||W.had)write();W.had=W.on.length>0},
 free(){vapour.more.length=0;for(const o of flows.on)quiet(o);const W=flows;W.on.length=0;for(const p of [...W.paths.values()])forget(p);W.crew?.terminate();W.crew=undefined;for(const q of W.seen){q.level=-1;q.t.clear()}if(desk){gl.deleteFramebuffer(desk.f);gl.deleteRenderbuffer(desk.z);desk=null}}});

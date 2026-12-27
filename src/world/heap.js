// What an eruption lays over the land, on the card: the smoke of a glowing cloud (avalanche.glsl.js), single puffs as balls with a skin
// (billows.glsl.js), the dust that the blow drives before it, and the shadow of all that. What there is of the glowing cloud comes from the
// solver twice a second (current.js). All of it stands in the half-size picture of the smoke and is cut in two where the column stands: what
// lies behind it is drawn first, then the column, then the rest.
import {add} from '../base/systems.js';
import {gl,surface} from '../page/observatory.js';
import {smooth} from '../base/maths.js';
import {air,drop,give,givePose,mipmapNow,vertexArray} from '../render/draw.js';
import {bentJs} from '../render/lens.js';
import {flatJob,meshProgram} from '../render/programs.js';
import {flatHead,flightCommon,flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {vapour} from '../sky/vapour.js';
import {baseShape,BODY,domeFragment,domeVertex,FIELD,fieldShape,flowMarch,HULL,hullVertex} from './avalanche.glsl.js';
import {ballFragment,ballVertex,coreVertex,farFragment,heapLight,knobs,nearShape,RIDGE,ridgeShape,SHADE} from './billows.glsl.js';
import {boxAdd,boxFor,boxOf,column,hereOf,laid,lumpsMap,skinMap,standOf} from './column.js';
import {inView,viewPlanes} from './mesh.js';
import {volumeHead} from '../sky/volumes.js';
import {CELL,heightIn,SITE} from './site.js';
import {flowAt} from './winds.js';

export const HALF=.5; // seconds from one state of the solver to the next
const N=SITE/2,FAR=1e9,BARE=[0,0,0,0],MORE=320,SIDES=[2560,3840,5120,7680,10240,15360,20480];
// live: how many balls the solver has, puffs: those that others bring, rest: a volcano without a column that has some of them,
// turns: see billows.glsl.js, inside: 1 if the eye is in it or close over it, falls: metres a second at which the column comes down round the
// vent, show: 0 out of view, 1 all in one, 2 cut by the column.
export const heap={ready:false,live:0,many:0,puffs:[],more:new Float32Array(16*MORE),rest:null,box:null,inside:0,falls:0,show:0,far:0,layer:0,odd:0,turns:new Float32Array([0,HALF,0,1]),V:{patch_:new Float32Array(4),box_:new Float32Array(4),high_:new Float32Array(4),part_:new Float32Array(4),net:new Float32Array(4),sunny:new Float32Array(1),field:new Float32Array(4),split:new Float32Array(4),showAt:new Float32Array(4),stem_:new Float32Array(4),lean_:new Float32Array(4),sunX:new Float32Array(4),sunY:new Float32Array(4)}};
// The volcano that the picture belongs to: {p its mouth, v numbers of the column, site its land, sweep the dust of the blow}.
export const heapHost=()=>column.now||heap.rest;
// A ball by itself: the smoke where a stone has struck, dust where rock breaks off, steam where lava meets the sea. p on the chart, v metres
// a second, soon stopped by the air, r radius at first and in the end, life seconds, rise metres a second, steam and heat 0 to 1.
export function puff({p,v=[0,0,0],r,life=10,wait=0,steam=0,heat=0,dense=1,rise=steam?5:1.2}){
 const l=heap.puffs;if(l.length>=MORE)l.shift();l.push({p,v,r,life,age:-wait,steam,heat,dense,rise,luck:Math.random()*.999,spin:Math.random()*4,a:Math.random()*6.28,off:[0,0,0],air:null});
}
// What the blast finds in its way is torn up by it.
export function sweepAway(p,r){for(const q of heap.puffs)if(Math.hypot(q.p[0]-p[0],q.p[2]-p[2])<r)q.life=Math.min(q.life,Math.max(0,q.age)+.35)}
const HERE=[0,0,0];
function stepPuffs(dt){
 if(!dt)return;const H=heap,l=H.puffs,D=H.more,host=heapHost();let n=0;if(!l.length){H.many=0;return}const x=H.turns[0];H.beat=(H.beat||0)+1;
 for(let i=l.length;i--;){
  const q=l[i],a=q.age+=dt;if(a>q.life){l.splice(i,1);continue}if(a<=0||!host)continue;
  const T=q.steam?3.5:2.2,k=T*(1-Math.exp(-a/T)),e=Math.exp(-a/T),u=a/q.life,R=q.r[0]+(q.r[1]-q.r[0])*(1-Math.exp(-a/(.3*q.life))),o=16*n++;
  // Where it was a moment ago and where it will be, so that it is here now and the picture knows how it moves.
  // Every sixteenth frame each asks what the air does where it is; until then it goes on with that.
  if(!q.air||(H.beat+i&15)===0){for(let j=0;j<3;j++)HERE[j]=q.p[j]+q.off[j]+q.v[j]*k+(j===1?q.rise*a:0);q.air=flowAt(HERE,q.air||[0,0,0,0])}
  for(let j=0;j<3;j++){const w=q.air[j]*(j===1?.6:1)*(1-e);q.off[j]+=w*dt;const v=q.v[j]*e+(j===1?q.rise:0)+w,at=q.p[j]-host.p[j]+q.v[j]*k+q.off[j]+(j===1?q.rise*a+R*.35:0);D[o+j]=at-v*HALF*x;D[o+4+j]=at+v*HALF*(1-x)}
  D[o+3]=D[o+7]=R;D[o+8]=D[o+9]=q.spin+3*Math.log(1+a);D[o+10]=q.luck;D[o+11]=q.dense*Math.min(1,a*5)*(1-smooth(.5,1,u));D[o+12]=.5*Math.sin(q.a);D[o+13]=.5*Math.cos(q.a);D[o+14]=q.heat*Math.exp(-a/2.5);D[o+15]=Math.min(1,q.steam)+62;
 }
 H.many=n;
}
// A picture of several values. soft: read between its places, otherwise it keeps the nearest.
function frame(w,h,formats,soft){
 const f=gl.createFramebuffer(),k=gl.TEXTURE_2D,all=formats.map(q=>{
  const tex=gl.createTexture();gl.bindTexture(k,tex);gl.texStorage2D(k,1,q,w,h);for(const a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(k,a,soft?gl.LINEAR:gl.NEAREST);for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(k,a,gl.CLAMP_TO_EDGE);return {tex,w,h}});
 const z=soft?null:gl.createRenderbuffer();if(z){gl.bindRenderbuffer(gl.RENDERBUFFER,z);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,f);all.forEach((t,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,k,t.tex,0));if(z)gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,z);
 gl.drawBuffers(all.map((_,i)=>gl.COLOR_ATTACHMENT0+i));return {f,w,h,tex:all[0].tex,all,z};
}
const shut=t=>{if(t){for(const q of t.all)gl.deleteTexture(q.tex);if(t.z)gl.deleteRenderbuffer(t.z);gl.deleteFramebuffer(t.f)}return null};
const ONE=new Float32Array([1]),NONE=[new Float32Array([FAR,0,0,0]),new Float32Array([.12,.5,.7,1]),new Float32Array([.5,.5,.5,0])],BEFORE_SUN=new Float32Array([-FAR,0,0,0]);
function fresh(t,first){
 gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.viewport(0,0,t.w,t.h);for(const k of [gl.BLEND,gl.CULL_FACE,gl.SCISSOR_TEST])gl.disable(k);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);
 gl.clearBufferfv(gl.DEPTH,0,ONE);gl.clearBufferfv(gl.COLOR,0,first);for(let i=1;i<t.all.length;i++)gl.clearBufferfv(gl.COLOR,i,NONE[i]);
}
// Meshes are small and stay. The rest is there from the first glowing cloud until the flight is over.
function open(){
 const H=heap;
 if(!H.inst){
  const K=knobs(),four=[0,1,2,3].map(i=>[i,4,16,4*i,1]);H.inst=gl.createBuffer();
  H.edges=K.order.length;H.flat=vertexArray([{buffer:H.inst,attrs:four}]);
  H.inst2=gl.createBuffer();H.solid2=vertexArray([{buffer:H.inst2,data:H.more,usage:gl.DYNAMIC_DRAW,attrs:four},{buffer:gl.createBuffer(),data:K.at,attrs:[[4,3,3,0]]}],K.order);H.flat2=vertexArray([{buffer:H.inst2,attrs:four}]);
 }
 if(H.shade)return;
 H.shade=frame(...SHADE,[gl.R32F]);H.rock=frame(RIDGE,RIDGE,[gl.RG16F],true);H.rockOf=null;
 const k=gl.TEXTURE_2D_ARRAY,tex=gl.createTexture();gl.bindTexture(k,tex);gl.texStorage3D(k,1,gl.RGBA16F,N,N,4);for(const a of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(k,a,gl.LINEAR);for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(k,a,gl.CLAMP_TO_EDGE);
 H.veil={tex,dim:k,w:N,h:N};H.body=skinMap(BODY,BODY,gl.R16F,true);H.fields=frame(FIELD,FIELD,[gl.RGBA16F,gl.RGBA16F,gl.RGBA16F],true);
}
// Pictures of the size of the smoke's: where the march through the glowing cloud begins, and what single balls need.
function fitHull(w,h){const H=heap;if(H.hull?.w===w&&H.hull.h===h)return;shut(H.hull);H.hull=frame(w,h,[gl.R32F])}
function fit(w,h){
 const H=heap;if(H.core?.w===w&&H.core.h===h)return;loose();
 H.core=frame(w,h,[gl.R32F]);H.balls=frame(w,h,[gl.R32F,gl.RGBA8,gl.RGBA8]);H.near=surface(w,h,gl.R16F,null,false,true);gl.bindTexture(gl.TEXTURE_2D,H.near.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
}
function loose(){const H=heap;H.core=shut(H.core);H.balls=shut(H.balls);drop(H.near);H.near=null}
// Another cloud begins, or there is none any more.
export function clearHeap(){
 const H=heap;H.live=0;H.box=null;H.inside=0;H.rockOf=null;H.V.high_[0]=0;if(!H.veil)return;
 gl.bindTexture(gl.TEXTURE_2D_ARRAY,H.veil.tex);const z=new Float32Array(4*N*N);for(let i=0;i<4;i++)gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,0,0,i,N,N,1,gl.RGBA,gl.FLOAT,z);
}
// The next state. Its balls know where they were half a second before, the inside of the smoke has two layers that take turns.
export function feedHeap(s){
 const H=heap;open();H.live=s.live;gl.bindBuffer(gl.ARRAY_BUFFER,H.inst);gl.bufferData(gl.ARRAY_BUFFER,s.balls,gl.STREAM_DRAW);
 const k=H.layer=1-H.layer;H.turns[2]=1-k;H.turns[3]=k;if(!s.box)return;
 const [x,y,w,h]=s.box;gl.bindTexture(gl.TEXTURE_2D_ARRAY,H.veil.tex);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,x,y,k,w,h,1,gl.RGBA,gl.FLOAT,s.veil);gl.texSubImage3D(gl.TEXTURE_2D_ARRAY,0,x,y,k+2,w,h,1,gl.RGBA,gl.FLOAT,s.flow);H.box=s.box;H.high=s.high;
}
export function closeHeap(){const H=heap;loose();H.hull=shut(H.hull);H.fields=shut(H.fields);H.patch=null;H.shade=shut(H.shade);H.rock=shut(H.rock);drop(H.veil);drop(H.body);H.veil=H.body=null;H.V.high_[0]=0;H.rockOf=null;H.live=H.many=0;H.puffs.length=0;H.rest=null;H.box=null;H.show=0;H.inside=0}

// Two axes across the light of the disk, scaled so that the whole land round the volcano is in the picture that the disk has of it.
function sunFrame(s,site,p){
 const l=Math.max(.05,Math.hypot(s[0],s[2])),V=heap.V,wide=SITE*CELL/2*1.016,slant=s[1]/l,far=SITE*CELL/2*Math.abs(slant)*1.2,lo=-p[1]-120-far,hi=site.top-p[1]+2700+far,k=2/(hi-lo);
 V.sunX.set([s[2]/l/wide,0,-s[0]/l/wide,0]);V.sunY.set([-s[0]*slant*k,l*k,-s[2]*slant*k,-(hi+lo)/(hi-lo)]);
}
// Where in the picture each of them is, so that nothing is asked where nothing can be: single puffs, the glowing cloud, and the land on which
// their shadow and that of the column can fall.
function puffBox(c,w,h){const H=heap,D=H.more,p=heapHost().p;boxFor(c);for(let o=0;o<16*H.many;o+=16)boxAdd(p[0]+D[o],p[1]+D[o+1],p[2]+D[o+2],D[o+3]*1.3+Math.hypot(D[o+4]-D[o],D[o+5]-D[o+1],D[o+6]-D[o+2]));return boxOf(w,h)}
function landBox(c,w,h,x0,z0,x1,z1,n,up){const {site}=heapHost(),a=(x1-x0)/n,b=(z1-z0)/n,r=Math.hypot(a*.62,b*.62,up*.9);boxFor(c);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=x0+(i+.5)*a,z=z0+(j+.5)*b;boxAdd(x,heightIn(site,x,z)+up*.4,z,r)}return boxOf(w,h)}
const cloudBox=(c,w,h)=>{const b=heap.box,s=heapHost().site,k=2*CELL,x=s.x0-CELL/2,z=s.z0-CELL/2;return landBox(c,w,h,x+b[0]*k-200,z+b[1]*k-200,x+(b[0]+b[2])*k+200,z+(b[1]+b[3])*k+200,10,900)};
const both=(a,b)=>{if(!a||!b)return a||b;const x=Math.min(a[0],b[0]),y=Math.min(a[1],b[1]);return [x,y,Math.max(a[0]+a[2],b[0]+b[2])-x,Math.max(a[1]+a[3],b[1]+b[3])-y]};
// What all of its shaders want to know in this frame.
function share(c){
 const {p,v,site,sweep}=heapHost(),V=heap.V,s=standOf(p,c.eye),r=Math.hypot(s.from[0],s.from[2])||1,top=Math.max(v.cap[0],1),lean=.3/top;
 V.stand=s.stand;V.from=s.from;V.sunAt=s.sunAt;V.ember=v.ember;V.boltA=v.boltA;V.boltB=v.boltB;V.midA=v.midA;V.midB=v.midB;V.endA=v.endA;V.endB=v.endB;V.sweep=sweep||BARE;V.turns=heap.turns;
 V.field[0]=site.x0-CELL/2-p[0];V.field[1]=site.z0-CELL/2-p[2];V.field[2]=1/(SITE*CELL);V.field[3]=air.eye?.[3]||0;
 {const b=heap.box,k=2*CELL;V.high_[0]=0;if(b){V.box_[0]=V.field[0]+b[0]*k;V.box_[1]=V.field[1]+b[1]*k;V.box_[2]=V.box_[0]+b[2]*k;V.box_[3]=V.box_[1]+b[3]*k;V.high_[0]=Math.max(1,heap.high*1.5+200-p[1]);V.high_[1]=2600;V.high_[2]=-p[1]-120;
  // The picture of the body goes in steps, on whole places of its own, or its domes would swim.
  const wide=(Math.max(b[2],b[3])+3)*k,side=SIDES.find(s=>s>=wide)||SITE*CELL,e=side/BODY;V.patch_[0]=Math.round((V.box_[0]+(b[2]*k-side)/2)/e)*e;V.patch_[1]=Math.round((V.box_[1]+(b[3]*k-side)/2)/e)*e;V.patch_[2]=1/side;V.patch_[3]=1/e}}
 V.lean_[1]=heap.falls;V.split[0]=-s.from[0]/r;V.split[1]=-s.from[2]/r;V.split[2]=r;V.stem_[0]=v.stem[0];V.stem_[1]=v.stem[1];V.stem_[2]=v.cap[0];V.stem_[3]=v.lid[0]*lean;V.lean_[0]=v.lid[1]*lean;
 return V;
}
// The hull of the smoke as the disk or the eye sees it.
function over(c,V,sunny){
 const H=heap,b=V.box_,w=Math.max(b[2]-b[0],b[3]-b[1])+480,f=H.fields.all;V.sunny[0]=sunny;V.part_[0]=.74;V.part_[1]=1-sunny;V.net[0]=(b[0]+b[2]-w)/2;V.net[1]=(b[1]+b[3]-w)/2;V.net[2]=w/HULL;V.net[3]=HULL;
 givePose(F.P.heapHull,c);give(F.P.heapHull,{high:f[0],thin_:f[1],move_:f[2]},V);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,6*HULL*HULL);
}
// The heights of the cloud from above, and what the march wants to know of them.
function bodyMap(V){
 const H=heap,t=H.body,maps={soil:heapHost().site.map,veil_:H.veil,lumps:lumpsMap(),curl:vapour.curl};for(const k of [gl.BLEND,gl.CULL_FACE,gl.DEPTH_TEST,gl.SCISSOR_TEST])gl.disable(k);
 give(F.P.heapBase,maps,V);gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.viewport(0,0,t.w,t.h);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);gl.blendFunc(gl.ONE,gl.ONE);give(F.P.heapDome,maps,V);gl.bindVertexArray(H.flat);gl.drawArraysInstanced(gl.TRIANGLES,0,6,H.live);gl.bindVertexArray(null);
 gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND);mipmapNow(t);
 const f=H.fields;give(F.P.heapField,{soil:maps.soil,veil_:H.veil,body:t},V);gl.bindFramebuffer(gl.FRAMEBUFFER,f.f);gl.viewport(0,0,f.w,f.h);gl.drawArrays(gl.TRIANGLES,0,3);
}
function cores(c,V,sunny){
 const H=heap;V.sunny[0]=sunny;if(H.many){givePose(F.P.heapCore,c);give(F.P.heapCore,{},V);gl.bindVertexArray(H.solid2);gl.drawElementsInstanced(gl.TRIANGLES,H.edges,gl.UNSIGNED_SHORT,0,H.many);gl.bindVertexArray(null)}
}
// The balls of this frame: what one sees of them, and one over their distance with everything coarser. And where the glowing cloud begins.
function shapes(c,e,V){
 const H=heap,P=F.P;
 if(H.box){fitHull(vapour.w,vapour.h);fresh(H.hull,NONE[0]);over(c,V,0)}
 if(H.sees){
  fit(vapour.w,vapour.h);fresh(H.core,NONE[0]);cores(c,V,0);
  fresh(H.balls,NONE[0]);givePose(P.heapBall,c);give(P.heapBall,{depth:e.maps.depth,core:H.core,lumps:lumpsMap(),curl:e.maps.curl},{...e.vars,...V});gl.bindVertexArray(H.flat2);gl.drawArraysInstanced(gl.TRIANGLES,0,6,H.many);gl.bindVertexArray(null);
  gl.disable(gl.DEPTH_TEST);gl.enable(gl.SCISSOR_TEST);{const [x,y,w,h]=H.sees;gl.scissor(Math.max(0,x-64),Math.max(0,y-64),w+128,h+128)}give(P.heapNear,{dist:H.balls,core:H.core},{});gl.bindFramebuffer(gl.FRAMEBUFFER,H.near.f);gl.viewport(0,0,H.near.w,H.near.h);gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.SCISSOR_TEST);mipmapNow(H.near);
 }
 // Back to the picture of the smoke.
 gl.bindFramebuffer(gl.FRAMEBUFFER,vapour.both);gl.viewport(0,0,vapour.w,vapour.h);gl.disable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
}
function draw(c,e,m){
 const H=heap,P=F.P,V=H.V,n=heapHost(),some=!!H.sees;if(m.part===0&&(some||H.box))shapes(c,e,V);
 V.split[3]=H.show>1?1+m.part:0;V.showAt[0]=hereOf(c);V.showAt[1]=H.inside;V.showAt[2]=column.now?.55:0;V.showAt[3]=some?1:0;
 const s=n.site.map,t=some?{dist:H.balls,core:H.core,skin:H.balls.all[1],gait:H.balls.all[2],near_:H.near}:{dist:s,core:s,skin:s,gait:s,near_:s}; // nobody looks at those then
 const fill=()=>gl.drawArrays(gl.TRIANGLES,0,3);
 if(H.lies)laid(e,H.lies,()=>{givePose(P.heapLight,c);give(P.heapLight,{...e.maps,...t,shade:H.shade,rock:H.rock,soil:s},{...e.vars,...V});fill()});
 if(H.runs)laid(e,H.runs,()=>{const f=H.fields.all;givePose(P.heapFlow,c);give(P.heapFlow,{...e.maps,hull:H.hull,dist:t.dist,high:f[0],thin_:f[1],move_:f[2],shade:H.shade,rock:H.rock},{...e.vars,...V});fill()});
}
const all_=flightHead+flightCommon;
add({name:'heap',order:13,
 jobs:()=>({heapCore:meshProgram(all_+coreVertex,all_+farFragment),heapRidge:flatJob(ridgeShape),heapBall:meshProgram(all_+ballVertex,all_+ballFragment),heapNear:flatJob(nearShape),heapBase:flatJob(baseShape),heapDome:meshProgram(all_+domeVertex,all_+domeFragment),heapField:meshProgram(flatHead,all_+fieldShape),heapHull:meshProgram(all_+hullVertex,all_+farFragment),heapFlow:meshProgram(flatHead,all_+flowMarch(volumeHead(true))),heapLight:meshProgram(flatHead,all_+heapLight(volumeHead(true)))}),
 ready(){heap.ready=true},free:closeHeap,reset(){heap.puffs.length=0},tick:stepPuffs,
 // The picture that the disk has of it does not need the eye. Every other frame is enough for it, and the shadows of the mountains are asked for once.
 before(c){
  const H=heap,n=heapHost();H.show=0;if(!n?.site?.map||!H.ready||F.blind||hereOf(c)<=.01||!column.now&&!H.many)return;
  const {p,site}=n,x=p[0]-c.eye[0],z=p[2]-c.eye[2],m=bentJs(x,p[1]*.5-c.eye[1],z,c.eye[1]);H.far=Math.hypot(...m);if(H.far>(H.live?95000:45000)||!inView(viewPlanes(c),m,15500))return;
  // sees: where the puffs are, runs: where the cloud is, lies: where the land is that they can shade, all in the half-size picture.
  const w=F.iw>>1,h=F.ih>>1,a=site.x0-CELL/2,b=site.z0-CELL/2,wide=SITE*CELL;H.sees=H.many?puffBox(c,w,h):null;H.runs=H.box?cloudBox(c,w,h):null;H.lies=both(H.sees,column.now?landBox(c,w,h,a,b,a+wide,b+wide,12,250):null);if(!H.sees&&!H.lies&&!H.runs)return;
  H.show=column.now&&column.seen?2:1;open();const V=share(c),s=V.sunAt,o=H.rockOf,some=!!H.box||!!H.sees;
  if(H.many){gl.bindBuffer(gl.ARRAY_BUFFER,H.inst2);gl.bufferSubData(gl.ARRAY_BUFFER,0,H.more,0,16*H.many)}
  // The body in the frames in which the column does not get its new skin. Its picture lies where it lay when it was drawn.
  if(H.box){if(F.frame&1||H.bodyOf!==H.layer||!H.patch){bodyMap(V);H.bodyOf=H.layer;(H.patch||=new Float32Array(4)).set(V.patch_)}else V.patch_.set(H.patch)}
  if(some&&(H.odd^=1)||some!==H.had||!o||o.id!==site.id||Math.abs(o.s[0]-s[0])+Math.abs(o.s[1]-s[1])>.004){
   sunFrame(s,site,p);
   if(!o||o.id!==site.id||Math.abs(o.s[0]-s[0])+Math.abs(o.s[1]-s[1])>.004){H.rockOf={id:site.id,s:[...s]};for(const k of [gl.BLEND,gl.CULL_FACE,gl.DEPTH_TEST,gl.SCISSOR_TEST])gl.disable(k);give(F.P.heapRidge,{soil:site.map},V);gl.bindFramebuffer(gl.FRAMEBUFFER,H.rock.f);gl.viewport(0,0,RIDGE,RIDGE);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)}
   fresh(H.shade,BEFORE_SUN);H.had=some;if(H.box)over(c,V,1);cores(c,V,1);
   gl.disable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
  }
 },
 far(c,flip){const H=heap;if(flip<0||!H.show)return;return H.show>1?[column.far+1,column.far-1]:H.far},
 volume:draw});

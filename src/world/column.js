// The column of an eruption on the card. In every frame its billows are drawn into the picture of its skin, the skin is lit, and a march of
// its own finds it. What it looks like at a moment follows from the seconds since it began alone. One stands at a time.
import {add} from '../base/systems.js';
import {RP} from '../base/planet.js';
import {dot3,smooth} from '../base/maths.js';
import {level} from '../base/detail.js';
import {gl,pass,surface} from '../page/observatory.js';
import {drop,give,givePose,mipmap,mipmapNow} from '../render/draw.js';
import {bentJs} from '../render/lens.js';
import {pairSurface} from '../render/pair.js';
import {flatJob,meshProgram} from '../render/programs.js';
import {flatHead,flightCommon,flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {sunDir} from '../sky/turn.js';
import {globe} from './globe.js';
import {inView,viewPlanes} from './mesh.js';
import {billowFragment,billowVertex,columnMarch,EACH,HEADS,LIDS,lumpsShape,RANKS,SKIN,skinLight} from './volcano.glsl.js';
import {volumeHead,volumes} from '../sky/volumes.js';

const ROUND=4.1; // how much of the way round the stem is kept in the picture, in radians: the side that one sees, and a little more
// now: {p the mouth on the chart, v the numbers of columnOf in eruption.js, site its land, sweep the dust of the blow}, or null while no column stands.
export const column={now:null,ready:false,seen:false,V:{}};
// The vent's own axes, east, up and north, as the bent world has them, and the eye as the vent sees it. flip -1: in the world that the water shows.
export function standOf(p,eye,flip=1){
 const x=p[0]-eye[0],z=p[2]-eye[2],r=Math.hypot(x,z),a=r/RP,k=r>1?Math.sin(a)/r:1/RP,m=bentJs(x,flip*p[1]-eye[1],z,eye[1]),U=[x*k,Math.cos(a),z*k];
 const l=Math.hypot(1-U[0]*U[0],U[0]*U[1],U[0]*U[2]),X=[(1-U[0]*U[0])/l,-U[0]*U[1]/l,-U[0]*U[2]/l],Z=[X[1]*U[2]-X[2]*U[1],X[2]*U[0]-X[0]*U[2],X[0]*U[1]-X[1]*U[0]],V=[U[0]*flip,U[1]*flip,U[2]*flip],dot=q=>-(m[0]*q[0]+m[1]*q[1]+m[2]*q[2]);
 return {stand:new Float32Array([...X,...V,...Z]),from:[dot(X),dot(V),dot(Z)],sunAt:[X,U,Z].map(q=>q[0]*sunDir[0]+q[1]*sunDir[1]+q[2]*sunDir[2]),mid:m,up:U};
}
// The part of a picture that balls can touch, so that nothing is drawn where there is nothing. Begin, add each of them (a place on the
// chart and a radius), and ask for the rectangle in a picture of w by h: [x, y, wide, high], or null if none of them is in view.
const B={c:null,k:null,x0:0,y0:0,x1:0,y1:0};
export function boxFor(c){B.c=c;B.k=viewPlanes(c);B.x0=B.y0=1;B.x1=B.y1=-1}
export function boxAdd(x,y,z,r){
 const c=B.c,m=bentJs(x-c.eye[0],y-c.eye[1],z-c.eye[2],c.eye[1]);if(!inView(B.k,m,r))return;
 const d=dot3(m,c.F);if(d<r*1.05){B.x0=B.y0=-1;B.x1=B.y1=1;return}
 const a=dot3(m,c.R),b=dot3(m,c.U),n=d-r,f=d+r;
 B.x0=Math.min(B.x0,Math.min((a-r)/n,(a-r)/f)/c.tx+c.sx);B.x1=Math.max(B.x1,Math.max((a+r)/n,(a+r)/f)/c.tx+c.sx);B.y0=Math.min(B.y0,Math.min((b-r)/n,(b-r)/f)/c.ty+c.sy);B.y1=Math.max(B.y1,Math.max((b+r)/n,(b+r)/f)/c.ty+c.sy);
}
export function boxOf(w,h){
 const x0=Math.max(0,Math.floor((Math.max(B.x0,-1)*.5+.5)*w)-2),y0=Math.max(0,Math.floor((Math.max(B.y0,-1)*.5+.5)*h)-2),x1=Math.min(w,Math.ceil((Math.min(B.x1,1)*.5+.5)*w)+2),y1=Math.min(h,Math.ceil((Math.min(B.y1,1)*.5+.5)*h)+2);
 return B.x1<=B.x0||B.y1<=B.y0||x1<=x0||y1<=y0?null:[x0,y0,x1-x0,y1-y0];
}
// A long march paints its two pictures into one of whole numbers, see render/pair.js, and from there they are laid over what stands behind.
// box: the part of the picture that it can touch.
const NOTHING=new Uint32Array(4);
export function laid(e,box,march){
 const V=volumes,w=F.iw>>1,h=F.ih>>1;if(V.pair?.w!==w||V.pair.h!==h){drop(V.pair);V.pair=pairSurface(w,h)}
 gl.bindVertexArray(null);gl.viewport(0,0,w,h);gl.enable(gl.SCISSOR_TEST);gl.scissor(...box);gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);
 gl.bindFramebuffer(gl.FRAMEBUFFER,V.pair.f);gl.disable(gl.BLEND);gl.clearBufferuiv(gl.COLOR,0,NOTHING);march();
 gl.bindFramebuffer(gl.FRAMEBUFFER,e.both);gl.enable(gl.BLEND);give(F.P.pairApart,{pair:V.pair},{});gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.SCISSOR_TEST);
}
// The stem in pieces, the wide head in a grid of them, and the fog of the first blow.
function columnBox(c,flip,w,h){
 const {p,v}=column.now,cap=v.cap,top=cap[0]+cap[2],y=q=>flip*(p[1]+q),lean=q=>.75/v.blow[1]*Math.max(0,q)**(4/3),k=q=>Math.max(0,q)/(Math.max(0,q)+6000);boxFor(c);
 const ax=q=>lean(q)*(v.drift[0]+(v.drift[2]-v.drift[0])*k(q)),az=q=>lean(q)*(v.drift[1]+(v.drift[3]-v.drift[1])*k(q));
 for(let i=0;i<=8;i++){const q=top*i/8;boxAdd(p[0]+ax(q),y(q),p[2]+az(q),Math.max((v.stem[0]+v.stem[1]*q)*1.75,top/12)+60)}
 const X=p[0]+ax(cap[0])+v.lid[0],Z=p[2]+az(cap[0])+v.lid[1],R=cap[1]*1.25+cap[2]*.6,L=R*v.lid[2],C=Math.cos(v.lid[3]),S=Math.sin(v.lid[3]),r=Math.max(cap[2]*(v.blow[0]<21?2.5:1.7),.26*Math.max(R,L));
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const a=i*.36*L,b=j*.36*R;boxAdd(X+a*C-b*S,y(cap[0]),Z+a*S+b*C,r)}
 if(v.shell_[1]>0)boxAdd(p[0],y(0),p[2],v.shell_[0]*1.2+60);
 return boxOf(w,h);
}
export function skinMap(w,h,format,mips){
 const tex=gl.createTexture(),f=gl.createFramebuffer(),k=gl.TEXTURE_2D;gl.bindTexture(k,tex);gl.texStorage2D(k,mips?1+Math.floor(Math.log2(Math.max(w,h))):1,format,w,h);
 gl.texParameteri(k,gl.TEXTURE_MIN_FILTER,mips?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(k,gl.TEXTURE_MAG_FILTER,gl.LINEAR);for(const q of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(k,q,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,k,tex,0);return {f,w,h,tex};
}
// Made when the first eruption begins and kept until the flight is over.
function open(){
 const C=column,[w,h,b]=SKIN;if(C.A)return;
 C.A=skinMap(w,h,gl.R16F,true);C.B=skinMap(b,b,gl.R16F,true);C.LA=skinMap(w,h,gl.RGBA8);C.LB=skinMap(b,b,gl.RGBA8);
}
export function closeColumn(){const C=column;for(const k of ['A','B','LA','LB']){drop(C[k]);C[k]=null}C.now=C.of=null}
// Tiles that anybody may read: domes on domes on domes.
export const lumpsMap=()=>column.lumps;
function makeLumps(P){
 const t=surface(512,512,gl.RGBA8,null,true,true);pass(P.lumps,t,{},{});mipmap(t);column.lumps=t;
}
const share=(c,flip=1)=>{
 const {p,v}=column.now,s=standOf(p,c.eye,flip),{spread,...out}=v;
 return Object.assign(column.V,out,{stand:s.stand,from:s.from,sunAt:s.sunAt,look:[column.az||0,ROUND,0,0],near_:s});
};
// How large and how far: {far, seen}. The whole of it is a ball round its middle.
function reach(c,flip){
 const {p,v}=column.now,high=v.cap[0]+v.cap[2],r=Math.max(high*.5+v.cap[2],v.cap[1]*v.lid[2]+v.cap[2],v.shell_[1]>0?v.shell_[0]:0)+600,x=p[0]-c.eye[0]+v.lid[0]*.6,z=p[2]-c.eye[2]+v.lid[1]*.6,m=bentJs(x,flip*(p[1]+high*.5)-c.eye[1],z,c.eye[1]);
 return {far:Math.hypot(...m),seen:inView(viewPlanes(c),m,r)};
}
function skins(P,V,spread){
 const C=column,go=(t,on,n)=>{give(P.billow,{lumps:C.lumps},{...V,onCap:[on,spread,0,0]});gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.viewport(0,0,t.w,t.h);if(on<2){gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT)}gl.drawArraysInstanced(gl.TRIANGLES,0,6,n)};
 for(const k of [gl.CULL_FACE,gl.DEPTH_TEST,gl.SCISSOR_TEST])gl.disable(k);gl.bindVertexArray(null);
 // The outermost wins.
 gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);gl.blendFunc(gl.ONE,gl.ONE);
 go(C.A,0,EACH*RANKS+1);go(C.B,1,HEADS+1);if(spread>0)go(C.B,2,LIDS);
 gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND);
 for(const t of [C.A,C.B])mipmapNow(t);
 for(const [t,on] of [[C.LA,0],[C.LB,1]]){give(P.skinLit,{skinA:C.A,skinB:C.B},{...V,onCap:[on,spread,0,0],cell:[1/t.w,1/t.h,t.w,t.h]});gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.viewport(0,0,t.w,t.h);gl.drawArrays(gl.TRIANGLES,0,3)}
}
// From high up the planet is another drawing, and smoke in it is the plumes' business.
export const hereOf=c=>1-(globe.vars.globeAt?.[3]||0)*smooth(30000,75000,c.eye[1]);
function draw(c,e){
 const C=column,P=F.P.columnMarch,b=columnBox(c,e.flip,F.iw>>1,F.ih>>1);if(!b)return;const {near_,...V}=share(c,e.flip);
 laid(e,b,()=>{givePose(P,c);give(P,{...e.maps,skinA:C.A,skinB:C.B,lightA:C.LA,lightB:C.LB},{...e.vars,...V,showAt:[hereOf(c),e.flip<0?55:110-10*(3-level('smoke')),0,0]});gl.drawArrays(gl.TRIANGLES,0,3)});
}
add({name:'column',order:12,
 jobs:()=>({lumps:flatJob(lumpsShape),billow:meshProgram(billowVertex,flightHead+billowFragment),skinLit:flatJob(skinLight),columnMarch:meshProgram(flatHead,flightHead+flightCommon+columnMarch(volumeHead(true)))}),
 ready(P){makeLumps(P);column.ready=true},
 free:closeColumn,
 before(c){
  const C=column;C.seen=false;if(!C.now||!C.ready||F.blind)return;const q=reach(c,1);C.seen=q.seen;C.far=q.far;C.steam=hereOf(c)>.01;if(!q.seen&&q.far>4e4)return;
  open();const t=C.now.v.blow[0],s=share(c),az=Math.atan2(s.from[2],s.from[0]),texel=ROUND/SKIN[0];
  // In every other frame is enough, far away in every fourth or eighth: in one of them it rises a metre or two. A jump, another column or
  // another side of it do not wait.
  if(F.frame%(q.far>45000?8:q.far>20000?4:2)&&C.of===C.now.p&&Math.abs(t-C.at)<.1&&Math.abs(Math.sin((az-C.az)/2))<.15)return;
  // The side that is kept turns in whole steps of the picture, or the skin would swim.
  C.of=C.now.p;C.at=t;C.az=s.look[0]=Math.round(az/texel)*texel;const {near_,...V}=s;skins(F.P,V,C.now.v.spread);
 },
 far(c,flip){if(!column.now||!column.A||!column.steam)return;const q=reach(c,flip);return q.seen?q.far:undefined},
 volume:draw});

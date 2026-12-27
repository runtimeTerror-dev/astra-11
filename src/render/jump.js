// The jump. While the drives gather, a ring forms on the way ahead: the mouth of another room, round which the stars bend. The craft goes through it, or
// it over the craft. In that room the disk's own gas lies drawn out into a river of threads beside the way, the stars are lines, and the sky is squeezed
// together ahead. Then the ring comes back from ahead and closes behind.
// All of it hangs on what fly/trip.js says: charge, warp, axis, and the events gather, leap and drop. So it can be broken off at any time.
import {along,cross3,dot3,ease,mix,smooth,unit} from '../base/maths.js';
import {fromHome,HOLEAT,POLE,RP,toHome,UNIT} from '../base/planet.js';
import {add} from '../base/systems.js';
import {chart,full,gl,pass,rad,strands,surface,threadsMap} from '../page/observatory.js';
import {mouths,shape} from '../craft/state.js';
import {spotAt} from '../fly/space.js';
import {trip} from '../fly/trip.js';
import {drop,flatPass,give,mipmapNow,sharper} from './draw.js';
import {flareFragment,flareVertex,GAS,gasShape,HULL,hullShape,lineFragment,LINES,lineVertex,RIM,rimFragment,rimShape,rimVertex,shedFragment,shedVertex,sheetFragment,SHEETS,sheetVertex,threadFragment,THREADS,threadVertex} from './jump.glsl.js';
import {jump} from './jumping.js';
import {lamp} from './lamps.js';
import {flatJob,meshProgram} from './programs.js';
import {DEPTHS,flightHead,NEAR} from './shared.glsl.js';
import {F} from './targets.js';

const S=jump,OUT=1e4,own={grid:null,gas:null,hull:null,fine:null,light:0,run:0,drawn:0,shed:0,since:0};
const RHO=11,START=1.2,WIDE=7.4,NEARBY=4e4,SHED=6; // the ring in metres; its angle in degrees when it is born and when it is ready; below this height land fills the picture; how far back the light gets
const angle=()=>2*Math.atan(S.rim),half=deg=>Math.tan(deg*rad/2);
const matrixOf=(m,X,Y,Z)=>{const o=own.onto??=new Float32Array(16);for(let r=0;r<4;r++){o[r]=m[r]*X[0]+m[4+r]*X[1]+m[8+r]*X[2];o[4+r]=m[r]*Y[0]+m[4+r]*Y[1]+m[8+r]*Y[2];o[8+r]=m[r]*Z[0]+m[4+r]*Z[1]+m[8+r]*Z[2];o[12+r]=m[12+r]}return o};
function begin(q,c){
 // The river lies where the lens has down, leaning a little to the plane of the disk.
 const [x,,z]=q.p,a=trip.axis,pole=fromHome(POLE,x,z),U=c.U,k=dot3(pole,U)<0?-1:1;
 S.up=toHome(unit([0,1,2].map(i=>U[i]+.75*k*pole[i])),x,z);S.flown=4000*Math.random();S.squeeze=1;S.fast=0;S.drawn=0;S.next=false;S.near=q.p[1]<NEARBY;
 const m=trip.marks;S.strong=smooth(2.5,8,(m.drop??5)-(m.warp??0));
 // The gas as it is just now.
 pass(F.P.jumpGas,own.gas,{gas:chart},{});mipmapNow(own.gas);
}
function place(q,c,dt){
 const a=trip.axis,[x,,z]=q.p,Y0=fromHome(S.up,x,z),Y=unit(along(Y0,a,-dot3(Y0,a))),X=cross3(Y,a),from=[0,1,2].map(k=>c.eye[k]-q.p[k]);
 // The ring stands on the way of the craft, and the lens is beside that. Close by it is taken as if it were not.
 const w=angle(),far=Math.min(400,RHO/Math.max(.02,Math.tan(Math.min(w,1.45)))),off=along(from,a,-dot3(from,a)),k=smooth(20,60,far),middle=unit([0,1,2].map(i=>a[i]*far-off[i]*k*(S.stage===2&&S.rim>=OUT?0:1)));
 Object.assign(own,{X,Y,Z:a,from:[dot3(from,X),dot3(from,Y),dot3(from,a)],middle,far,ahead:-dot3(from,a),q});
}
// Hole and goal are to be seen in the sail, however full the river is. Where they stand in the squeezed sky, and how much room they get.
function clearings(q){
 const p=spotAt(...q.p),to=[[HOLEAT,.30*UNIT],[[0,0,0],RP]],o=own.clear??=new Float32Array(8);
 to.forEach(([P,size],i)=>{
  const v=fromHome([0,1,2].map(k=>P[k]-p[k]),q.p[0],q.p[2]),far=Math.hypot(...v),d=v.map(x=>x/far),z=dot3(d,own.Z),r=Math.asin(Math.min(1,size/far)),T=Math.tan(Math.acos(Math.max(-1,Math.min(1,z)))/2)/S.squeeze,w=2*Math.atan(T),l=Math.sqrt(Math.max(1e-9,1-z*z));
  const e=[dot3(d,own.X)/l,dot3(d,own.Y)/l];o.set([Math.sin(w)*e[0],Math.sin(w)*e[1],Math.cos(w),r>1?0:Math.min(.5,(r+.02)*(1+T*T)*S.squeeze/(1+T*T*S.squeeze*S.squeeze)*1.1)*smooth(.004,.012,r)],4*i);
 });
}
const ahead=()=>RHO/Math.tan(Math.max(.02,Math.min(angle(),3.1)))-own.ahead; // of the craft: where the ring is
function light(q,dt){
 // The ring lights the hull from ahead and most from its own bright side, and no longer once it has come up to the craft: from beside and behind it would take
 // every shadow out of it. The river lights it from below.
 const z=ahead(),k=own.light*(S.stage===1?1:smooth(-3,18,z)),on=(d,x,y)=>[0,1,2].map(j=>q.p[j]+own.Z[j]*d+own.X[j]*x+own.Y[j]*y);
 if(k>.01&&z<160)for(const [d,s] of [[0,1.7],[1.05,.8],[-1.05,.8],[Math.PI,.15]]){const f=2.26+own.run*.22+d;lamp(on(z,-RHO*Math.cos(f),RHO*Math.sin(f)),[150*k*s,112*k*s,78*k*s],2.5,170)}
 if(S.stage===3&&S.pulse>.02)lamp(on(60,8,14),[1500*S.pulse,1280*S.pulse,1000*S.pulse],5,300);
 const r=S.fast*(S.stage===3?1/(1+S.rim*4):1);
 if(r>.02)for(let i=0;i<3;i++){const s=S.flown/(70+37*i),v=r*mix(.45,1.25,.5+.5*Math.sin(s+2*i)*Math.sin(.37*s+i)),p=[0,1,2].map(j=>q.p[j]-own.Y[j]*24+own.X[j]*(i-1)*26+own.Z[j]*(6-8*i));lamp(p,[250*v,132*v,48*v],6,120)}
}
// The light that the craft leaves behind. Which part of the picture is craft is told by the depth, into a small picture of its own.
function shedding(c,e){
 const q=own.q;if(!q)return;const body=[0,1,2].map(k=>q.p[k]-c.eye[k]),z=dot3(body,c.F),a=own.Z,ahead=dot3(a,c.F);if(z<2)return;
 // What it leaves behind comes toward the lens and grows there.
 const M=c.still,at=i=>M[i]*body[0]+M[4+i]*body[1]+M[8+i]*body[2]+M[12+i],r=.5*(shape.half+.5*SHED)/Math.max(3,z-.6*SHED*Math.max(0,ahead)),J=[.5*e.jitter[0],.5*e.jitter[1]],w=Math.min(1.2,2*r/c.tx),h=Math.min(1.2,2*r/c.ty),box=[.5+.5*at(0)/at(3)-w/2+J[0],.5+.5*at(1)/at(3)-h/2+J[1],w,h];
 flatPass(F.P.jumpHull,own.hull,{depth:F.depth},{box,deep:[Math.log2((z+shape.half+5)/NEAR)*DEPTHS]});mipmapNow(own.hull);
 gl.bindFramebuffer(gl.FRAMEBUFFER,full.f);gl.viewport(0,0,F.w,F.h);
 give(F.P.jumpShed,{hull:own.hull,wires:strands},{viewProj:M,aim:c.stillAim,box,shift:J,shake:[...e.jitter,1/F.w,1/F.h],shed:[own.since,2*h*z*c.ty/HULL,SHED,1],plane:[...c.F,z],way:[...a,ahead],body});
 gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.disable(gl.CULL_FACE);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disable(gl.BLEND);gl.depthMask(true);
}
add({name:'jump',order:-3,
 jobs:()=>({jumpGas:flatJob(gasShape),jumpRim:flatJob(rimShape),jumpSheet:meshProgram(flightHead+sheetVertex,flightHead+sheetFragment),jumpLine:meshProgram(flightHead+lineVertex,flightHead+lineFragment),
  jumpRing:meshProgram(flightHead+rimVertex,flightHead+rimFragment),jumpThread:meshProgram(flightHead+threadVertex,flightHead+threadFragment),
  jumpFlare:meshProgram(flightHead+flareVertex,flightHead+flareFragment),jumpHull:flatJob(hullShape),jumpShed:meshProgram(flightHead+shedVertex,flightHead+shedFragment)}),
 size(){
  if(own.gas)return;const soft=(w,h,form,repeat)=>{const t=surface(w,h,form,null,repeat,true);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);return t};own.gas=soft(GAS.w,GAS.h,gl.RG8,true);own.hull=soft(HULL,HULL,gl.R8,false);
  // The page's threads are seen along their length here, so they need a filter that is long as well. Their own is left as it is.
  const k=own.fine=gl.createSampler();gl.samplerParameteri(k,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.samplerParameteri(k,gl.TEXTURE_WRAP_T,gl.REPEAT);gl.samplerParameteri(k,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.samplerParameteri(k,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  if(sharper)gl.samplerParameterf(k,sharper.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(16,gl.getParameter(sharper.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
  const {along:n,across:m}=SHEETS,ix=[];for(let i=0;i<m;i++)for(let j=0;j<n;j++){const o=i*(n+1)+j;ix.push(o,o+1,o+n+1,o+n+1,o+1,o+n+2)}
  own.count=ix.length;own.grid=gl.createVertexArray();gl.bindVertexArray(own.grid);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,own.index=gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),gl.STATIC_DRAW);gl.bindVertexArray(null);
 },
 free(){drop(own.gas);drop(own.hull);own.gas=own.hull=null;if(own.fine)gl.deleteSampler(own.fine);own.fine=null;if(own.grid){gl.deleteVertexArray(own.grid);gl.deleteBuffer(own.index);own.grid=null}},
 reset(why){if(why==='cut'&&!trip.on){Object.assign(S,{stage:0,bends:false,size:0,rim:0,squeeze:1,fast:0,drawn:0,pull:0,pulse:0});S.now=S.was=null;own.light=own.shed=0}},
 event(e,q){
  if(e.type==='leap'&&S.stage<2){S.stage=2;S.t=0}
  if(e.type==='drop')S.near=q.p[1]<NEARBY;
  if(e.type==='drop'){if(S.stage===2&&S.rim<OUT)S.next=true;else if(S.stage===2){S.stage=3;S.t=0;S.pulse=1}}
 },
 tick(dt,q,c){
  own.since+=dt;if(own.since>1.4)own.shed=0;own.q=q;
  if(!S.stage){if(!(trip.charge>.004)||!own.gas)return;S.stage=1;S.t=0;begin(q,c)}
  S.t+=dt;own.run+=dt;own.drawn+=dt*mix(.6,2.6,S.size*S.size);
  // The first ring grows with the charge, and shrinks again if nothing comes of it.
  if(S.stage===1){
   S.size+=(Math.min(1,trip.charge)-S.size)*ease(5,dt);S.rim=half(mix(START,WIDE,S.size**1.3));own.light=S.size**2;
   S.pull=S.size;if(S.size<.004&&trip.charge<.004){S.stage=0;S.bends=false;S.pull=0;S.now=S.was=null;return}
  }else{
   S.pull*=Math.exp(-15*dt);
   // It opens evenly to the eye: each tenth of a second by the same share. Behind the lens it closes.
   if(S.stage===2&&S.rim<OUT){const x=Math.min(1,S.t/.14);S.rim*=Math.exp(5.9*x*x*(3-2*x)*dt);own.light=1.6*Math.max(0,1-smooth(1.5,30,S.rim));if(S.rim>70)S.rim=OUT}
   if(S.stage===2&&S.next&&S.rim>=OUT){S.next=false;S.stage=3;S.t=0;S.pulse=1}
   if(S.stage===3){if(S.t===dt){S.rim=half(.8);own.gone=0}if(!own.gone&&S.rim>.1&&ahead()<1){own.gone=own.shed=1;own.since=0}const x=Math.min(1,S.t/.06);S.rim*=Math.exp(10.5*x*dt);own.light=2.2*Math.max(0,1-smooth(1.5,30,S.rim));if(S.rim>70){Object.assign(S,{stage:0,bends:false,squeeze:1,fast:0,drawn:0,rim:0});own.light=0;S.now=S.was=null}}
  }
  const go=S.stage===2?1:0;S.fast+=((S.stage===2?1:S.stage===3?.25:0)-S.fast)*ease(S.stage===3?3:3.2,dt);S.flown+=S.fast*mix(330,620,S.strong)*dt;
  S.drawn+=((S.stage===2?mix(.8,1.3,S.strong):0)-S.drawn)*ease(S.stage===2?3.4:16,dt);
  if(S.stage===2)S.squeeze+=(mix(1.9,3,S.strong)-S.squeeze)*ease(1.3,dt)*go;
  S.pulse=S.pulse<.004?0:S.pulse*Math.exp(-10*dt);
  if(!S.stage)return;
  place(q,c,dt);clearings(q);light(q,dt);S.bends=true;
  // Near the ground it is the finished picture that bends round a small ring. As it opens the sky takes over, and the land stays as it is.
  own.sky=!S.near||S.rim>.16;S.was=S.now;S.now={way:[...own.middle,1],ring:[own.sky?S.rim:1e-5,S.stage===3?1:S.squeeze,S.stage===3?S.squeeze:1,1]};
 },
 bend(c){
  if(!S.bends||own.sky)return;
  // The craft in the picture, as an ellipse.
  const t=F.bend,q=own.q,M=c.still,see=v=>[0,1,3].map(i=>M[i]*v[0]+M[4+i]*v[1]+M[8+i]*v[2]),d=[0,1,2].map(k=>q.p[k]-c.eye[k]),m=see(d),w=Math.max(1,m[2]);let xx=1e-5,xy=0,yy=1e-5;
  for(const [k,l] of [[0,6.5],[1,1.7],[2,6.5]]){const a=see(q.axes[k]).map(v=>v*l),x=.5*(a[0]-m[0]/w*a[2])/w*t.w/t.h,y=.5*(a[1]-m[1]/w*a[2])/w;xx+=x*x;xy+=x*y;yy+=y*y}
  const n=xx*yy-xy*xy;
  give(F.P.jumpRim,{},{jumpWay:own.middle,jumpRim:[S.rim,smooth(0,.35,S.size),t.w/t.h,0],stillProj:c.still,stillAim:c.stillAim,jumpBody:[.5+.5*m[0]/w,.5+.5*m[1]/w,0,0],jumpForm:[yy/n,-xy/n,xx/n]});gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
 },
 after(c,e){
  if(own.shed)shedding(c,e);
  if(!S.stage)return;const P=F.P,onto=matrixOf(c.still,own.X,own.Y,own.Z),px=e.shared.lens[0],shake=[...e.jitter,1/F.w,1/F.h],rimAt=S.rim>=OUT?1e4:S.rim,maps={strands:own.gas,wires:strands,yarns:threadsMap,depth:F.depth};
  const middle=[own.X,own.Y,own.Z].map(a=>dot3(own.middle,a)),mouths_=new Float32Array([rimAt,S.stage===3?0:1,S.stage===3?1:0,.09,...middle,0]),common={onto,from:own.from,mouths:mouths_,shake,clear:own.clear,flow:[S.flown,S.fast*mix(330,620,S.strong)/60*e.shutter,mix(.7,1,S.strong)*smooth(0,.12,S.stage===1?S.size-.5:1),px]};
  gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.disable(gl.CULL_FACE);
  if(S.stage>1){
   give(P.jumpSheet,maps,common);for(let i=0;i<3;i++)gl.bindSampler(i,own.fine);gl.bindVertexArray(own.grid);gl.drawElementsInstanced(gl.TRIANGLES,own.count,gl.UNSIGNED_SHORT,0,SHEETS.n);gl.bindVertexArray(null);for(let i=0;i<3;i++)gl.bindSampler(i,null);
   give(P.jumpLine,maps,{...common,drawn:[S.drawn]});gl.bindVertexArray(null);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,LINES);
  }
  if(S.pulse>.01&&S.stage===3){give(P.jumpFlare,maps,{onto,shake,middle,flare:[3.4*S.pulse**1.6*smooth(0,.03,S.t)/(1+(S.rim/.035)**2),.42,0,0]});gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
  if(own.light>.004&&S.rim<30){give(P.jumpRing,maps,{onto,shake,rim:[S.rim,own.light*(S.stage===1?.8:1),Math.max(2,own.far/Math.cos(Math.min(1.2,angle()))),px],middle,run:[own.run*.11,S.stage===1?0:smooth(.05,.6,S.rim)]});gl.drawArrays(gl.TRIANGLE_STRIP,0,2*RIM+2)}
  if(S.pull>.01){
   const q=own.q,m=own.m??=new Float32Array(16),w=own.w??=new Float32Array(16);for(let i=0;i<4;i++)for(let k=0;k<3;k++){const v=mouths.at[i],u=mouths.way[i];m[4*i+k]=q.p[k]-c.eye[k]+q.axes[0][k]*v[0]+q.axes[1][k]*v[1]+q.axes[2][k]*v[2];w[4*i+k]=q.axes[0][k]*u[0]+q.axes[1][k]*u[1]+q.axes[2][k]*u[2]}
   for(let i=0;i<4;i++)m[4*i+3]=1;
   give(P.jumpThread,maps,{viewProj:c.still,mouth:m,mouthWay:w,shake,pull:[S.pull,own.drawn,px,1.1],ring:[...own.middle,S.rim],body:[0,1,2].map(k=>q.p[k]-c.eye[k])});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*THREADS.along+2,THREADS.n);
  }
  gl.disable(gl.BLEND);gl.depthMask(true);
 },
});

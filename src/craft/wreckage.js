// The wrecks over the planet on the card. Near the hole craft/broken.js draws what has come off together with the craft, for every
// piece has one place in its table. Here one craft may lie on the ground in pieces while the next one flies on, so each set of
// pieces has a table of its own. It is made like that one and read by the same shaders, craft/broken.glsl.js.
//
// A body here is one of craft/wreck.js: parts, state {heat, burn, loose, bend} of each, mid and strain in the craft's axes when it
// came off, and at, turn where it is now. slot is its number among all of them, 0 to 39.
import {along,cross3,len3,mix,smooth,unit} from '../base/maths.js';
import {gl,surface} from '../page/observatory.js';
import {craftHurt as H} from './broken.js';
import {W4,WIDE} from './broken.glsl.js';
import {craftKit} from './craft.js';
import {COLUMNS,model,table,turned} from './model.js';
import {at,drop,feed} from '../render/draw.js';
import {bentJs} from '../render/lens.js';
import {F} from '../render/targets.js';
import {sunDir} from '../sky/turn.js';

export const SLOTS=40;
const ONE=new Float32Array([1,0,0,0,1,0,0,0,1]),TILES=4,NONE=[0,0,0,0],DARK={craftGlows:NONE,craftVolts:NONE,hullLamp:[0],craftDrawn:[0,0,1,0],craftAxes:ONE};
const act=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]],times=(a,b)=>[0,1,2,3,4,5,6,7,8].map(i=>{const r=(i/3|0)*3,c=i%3;return a[r]*b[c]+a[r+1]*b[3+c]+a[r+2]*b[6+c]});
const floats=(w,h,data)=>{const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,w,h,0,gl.RGBA,gl.FLOAT,data);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return {tex}};

export const wreckage={sets:[],lamp:null,joints:null,way:null,rows:new Float32Array(12*SLOTS),slots:new Array(SLOTS).fill(null),toward:new Float32Array(9),turn:0,drawn:0,triangles:0,moving:false};
const G=wreckage;

// What stays through a flight: the map of the lamp with a tile for each of the sixteen that show most, and how each has moved.
export function setupWreckage(fine=2048){
 if(!G.joints){G.joints=floats(COLUMNS,2,table());G.way=floats(3,SLOTS,G.rows)}
 if(G.lamp?.w!==fine){
  dropLamp();const m=G.lamp=surface(fine,fine,gl.RG16F),tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,fine,fine,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  m.deep={tex};gl.bindFramebuffer(gl.FRAMEBUFFER,m.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,tex,0);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 }
 if(!G.sets.length)G.sets.push(newSet());
}
const dropLamp=()=>{if(G.lamp){gl.deleteTexture(G.lamp.deep.tex);drop(G.lamp);G.lamp=null}};
export function dropWreckage(){for(const s of G.sets)gl.deleteTexture(s.bits.tex);G.sets.length=0;G.slots.fill(null);dropLamp();if(G.joints){gl.deleteTexture(G.joints.tex);gl.deleteTexture(G.way.tex);G.joints=G.way=F.pieces=null}}
// All pieces of one craft: whose each is, how it hung when it came off, and the table.
function newSet(){
 const n=H.n,h=n+H.panes.length+2,T=new Float32Array(W4*h);
 return {n,h,T,bits:floats(WIDE,h,T),who:new Int16Array(n).fill(-1),sit:H.sit.map(s=>({...s,a:[1,0,0],d:[0,0,1],o:[...s.o],w:0})),pose:new Float32Array(7*n),local:new Float32Array(12*n),anchor:[0,0,0],fold:0,used:0,fresh:false};
}
// A body comes in. Its pieces go into the table that has room for them; a second loss of the same piece needs another one.
export function enrol(b,place){
 let s=G.sets.find(s=>s.used&&b.parts.every(i=>s.who[i]<0)&&Math.hypot(s.anchor[0]-place[0],s.anchor[2]-place[2])<4000)||G.sets.find(s=>!s.used);
 if(!s&&G.sets.length<4)G.sets.push(s=newSet());if(!s)return false;
 if(!s.used){s.anchor=place.map(x=>Math.round(x));s.T.fill(0);s.fold=craftKit.V?.craftFold?.[0]||0}
 s.used+=b.parts.length;b.set=s;G.slots[b.slot]=b;const P=model.pose;
 for(const i of b.parts){s.who[i]=b.slot;const c=4*model.pieces[i].col,d=c+4*COLUMNS,o=7*i;for(let k=0;k<4;k++)s.pose[o+k]=P[c+k];for(let k=0;k<3;k++)s.pose[o+4+k]=P[d+k]}
 b.stale=true;return true;
}
// Something broke off b and is a body of its own now.
export function part(b,o){const s=b.set;o.set=s;G.slots[o.slot]=o;for(const i of o.parts)s.who[i]=o.slot;b.stale=o.stale=true}
export function strike(b){const s=b.set;if(!s)return;for(const i of b.parts)if(s.who[i]===b.slot){s.who[i]=-1;s.used--;s.T[W4*i+27]=0}G.slots[b.slot]=null;b.set=null;s.fresh=true}
// How each piece of b is bent and burnt, and where it sits in the wreck, from the middle of that.
function write(b){
 const s=b.set,T=s.T,L=model.pieces,own=b.parts,S=b.strain,core=own.some(i=>!s.sit[i].leaf),in_=i=>i>=0&&s.who[i]===b.slot,home=2+b.slot,mid=S?act(S,b.mid):b.mid;b.stale=false;s.fresh=true;
 for(const i of own)H.hinge(s.sit[i],L[i],b.state[i].bend);
 for(const i of own){
  const p=L[i],q=s.sit[i],t=b.state[i],o=W4*i,f=7*i,quat=[s.pose[f],s.pose[f+1],s.pose[f+2],s.pose[f+3]],u=in_(q.up)?q.up:-1;
  T[o]=q.o[0];T[o+1]=q.o[1];T[o+2]=q.o[2];T[o+3]=q.reach;T[o+4]=q.a[0];T[o+5]=q.a[1];T[o+6]=q.a[2];T[o+7]=q.w;T[o+8]=q.d[0];T[o+9]=q.d[1];T[o+10]=q.d[2];T[o+11]=u>=0&&s.sit[u].w?u:-1;
  // What it hangs on deeper than one level carries it as if rigid.
  let A=ONE,m=[0,0,0],up=u>=0?s.sit[u].up:-1;const chain=[];while(in_(up)&&chain.length<6){if(s.sit[up].w)chain.push(up);up=s.sit[up].up}
  if(chain.length){const E=[[1,0,0],[0,1,0],[0,0,1]],x=s.sit[u].seat;let y=x;for(const j of chain)y=H.curl(s.sit[j],y,E);A=[E[0][0],E[1][0],E[2][0],E[0][1],E[1][1],E[2][1],E[0][2],E[1][2],E[2][2]];m=along(y,act(A,x),-1)}
  // Then the wing as it stood, and what pressed the wreck together: the frame as a whole, the skin less, so it comes away and buckles.
  {const X=turned(quat,[1,0,0]),Y=turned(quat,[0,1,0]),Z=turned(quat,[0,0,1]),R=[X[0],Y[0],Z[0],X[1],Y[1],Z[1],X[2],Y[2],Z[2]];A=times(R,A);m=along(act(R,m),[s.pose[f+4],s.pose[f+5],s.pose[f+6]],1)}
  if(S){const k=.62+.38*q.firm,K=S.map((x,j)=>mix(ONE[j],x,k)),D=S.map((x,j)=>x-K[j]),at=along(turned(quat,p.at),[s.pose[f+4],s.pose[f+5],s.pose[f+6]],1);A=times(K,A);m=along(act(K,m),act(D,at),1)}
  const l=12*i;for(let r=0;r<3;r++){for(let k=0;k<3;k++)s.local[l+4*r+k]=A[3*r+k];s.local[l+4*r+3]=m[r]-mid[r]}
  const gap=Math.min(.9,q.w*q.reach*1.6+.45*smooth(.84,1,t.burn)+.25*t.loose);
  T[o+24]=t.heat;T[o+25]=t.burn;T[o+26]=t.loose;T[o+27]=home+.9*gap;T[o+28]=b.scorch[0];T[o+29]=b.scorch[1];T[o+30]=b.scorch[2];T[o+31]=q.leaf?core?1:2:0;
  T[o+36]=T[o+37]=T[o+38]=T[o+39]=-1;
  // Which way the soot runs over this skin.
  {const w=b.scorch,Q=H.flow,g=j=>{const a=9*i*3+9*j;let e=0;for(let r=0;r<3;r++)for(let c=0;c<3;c++)e+=w[r]*w[c]*Q[a+3*r+c];return e},a=.5*Math.atan2(2*g(1),g(0)-g(2));T[o+40]=Math.cos(a);T[o+41]=Math.sin(a)}
 }
 warm(b);
 H.holes.forEach((h,j)=>{if(s.who[h.i]!==b.slot)return;const o=W4*h.i,k=T[o+25],n=s.n;T[o+44]=h.half[0];T[o+45]=h.half[1];T[o+46]=n+j;h.at.forEach(([x,y,r,a],e)=>{const g=W4*(n+j)+4*e;T[g]=x;T[g+1]=y;T[g+2]=r*smooth(0,.16,k-.775-.015*e)+Math.max(0,k-1)*.7;T[g+3]=a})});
 b.run=null;b.cast=true;
}
// How hot each piece is, and which way it grows hotter.
export function warm(b){
 const s=b.set,T=s.T,P=b.state;
 for(const i of b.parts){
  const q=H.near[i],h=P[i].heat,o=W4*i,g=o+32,a=model.pieces[i].at,M=q.M;T[o+24]=h;T[o+25]=P[i].burn;let x=0,y=0,z=0;
  for(let j=0;j<q.to.length;j++){const k=q.to[j];if(s.who[k]!==b.slot||!P[k])continue;const e=(P[k].heat-h)*(1-.5*Math.max(P[i].loose,P[k].loose)),d=q.d[j];x+=e*d[0];y+=e*d[1];z+=e*d[2]}
  T[g]=M[0]*x+M[1]*y+M[2]*z;T[g+1]=M[3]*x+M[4]*y+M[5]*z;T[g+2]=M[6]*x+M[7]*y+M[8]*z;T[g+3]=h-T[g]*a[0]-T[g+1]*a[1]-T[g+2]*a[2];
 }
 s.fresh=true;
}
const X=[0,0,0],Y=[0,0,0],Z=[0,0,0],put=(o,v)=>{o[0]=v[0];o[1]=v[1];o[2]=v[2]};
// Where it is now: every piece of it, as the round planet shows it from the eye.
function stand(b,eye){
 const s=b.set,T=s.T,L=s.local,A=s.anchor,p=b.seen;
 put(X,turned(b.turn,[1,0,0]));put(Y,turned(b.turn,[0,1,0]));put(Z,turned(b.turn,[0,0,1]));
 for(const i of b.parts){
  const l=12*i,o=W4*i+12;
  for(let r=0;r<3;r++){const x=X[r],y=Y[r],z=Z[r],g=o+4*r;for(let k=0;k<4;k++)T[g+k]=x*L[l+k]+y*L[l+4+k]+z*L[l+8+k];T[g+3]+=p[r]+eye[r]-A[r]}
 }
 s.fresh=true;
}
// Which of its triangles there are to draw. small: whether what is less than a pixel's worth matters from here.
function gather(b,small){
 const S=H.subs,s=b.set,T=s.T,who=s.who,j=b.slot;let n=0;for(let k=0;k<S.q.length;k++)if(who[S.o[k]]===j)n++;
 const run=()=>({n:0,end:-1,at:new Int32Array(n),count:new Int32Array(n)}),R=b.run={all:run(),plain:run(),cut:run(),small,total:0};
 for(let k=0;k<S.q.length;k++){
  const i=S.o[k];if(who[i]!==j)continue;const q=S.q[k],w=S.w[k],apart=w>=0&&who[w]!==j;if((q===0||q===7)&&!small||q===4&&!apart)continue;
  H.put(R.all,S.at[k],S.n[k],0);H.put(q===4||q===2&&apart||T[W4*i+25]>.76?R.cut:R.plain,S.at[k],S.n[k],0);R.total+=S.n[k]/3;
 }
}
// Before the picture: tables, tiles of the lamp, and the way each has come since the last picture. lens: size of a pixel a metre off.
export function readyWrecks(c,foot,first){
 const all=G.slots,eye=c.eye;G.moving=false;let any=0;
 for(const b of all){
  if(!b||!b.set)continue;any++;
  if(b.stale)write(b);
  // It may lie still, but the eye goes on. High above the land a metre is a metre between lens and craft, and so it is between lens and piece: the round
  // chart there would put it a hundred times as far aside.
  const e=[b.at[0]-eye[0],b.at[1]-eye[1],b.at[2]-eye[2]],p=bentJs(e[0],e[1],e[2],eye[1]*smooth(2e4,8e3,eye[1])),d=Math.max(.5,len3(e)-b.size);b.far=d;b.pixels=2*b.size/(foot*d);for(let r=0;r<3;r++)b.seen[r]=p[r];
  if(!b.lies||b.moved||d>150||b.bends){stand(b,eye);b.bends=d>150}
  if(!b.run||b.run.small!==(foot*d<.0042))gather(b,foot*d<.0042);
 }
 F.pieces=any?G.way:null;if(!any){G.drawn=0;return}
 for(const s of G.sets)if(s.fresh){s.fresh=false;gl.bindTexture(gl.TEXTURE_2D,s.bits.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,WIDE,s.h,gl.RGBA,gl.FLOAT,s.T)}
 ways(eye,first);tiles();
}
// From where a point of each is now to where it was in the last picture, both from the eye of that moment. render/resolve.js reads it.
function ways(eye,first){
 const R=G.rows;let new_=false;
 for(let j=0;j<SLOTS;j++){
  const b=G.slots[j];if(!b||!b.set)continue;const o=12*j,q=b.was;
  if(!q||first){for(let i=0;i<12;i++)R[o+i]=i%5===0?1:0;b.was={at:[...b.seen],turn:[...b.turn]};new_=true;continue}
  const A=[1,0,0,0,1,0,0,0,1],now=[0,1,2].map(k=>turned(b.turn,[A[3*k],A[3*k+1],A[3*k+2]])),old=[0,1,2].map(k=>turned(q.turn,[A[3*k],A[3*k+1],A[3*k+2]]));
  for(let r=0;r<3;r++){let s=q.at[r];for(let k=0;k<3;k++){const m=old[0][r]*now[0][k]+old[1][r]*now[1][k]+old[2][r]*now[2][k];R[o+4*r+k]=m;s-=m*b.seen[k]}R[o+4*r+3]=s}
  if(!b.lies)G.moving=true;for(let k=0;k<3;k++)q.at[k]=b.seen[k];for(let k=0;k<4;k++)q.turn[k]=b.turn[k];new_=true;
 }
 if(new_){gl.bindTexture(gl.TEXTURE_2D,G.way.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,3,SLOTS,gl.RGBA,gl.FLOAT,R)}
}
// The lamp sees each of them by itself, for they lie far apart: a tile for those that show most, drawn anew when they have turned.
const spot=(b,R)=>{const t=b.tile,s=1/TILES,k=[(s+2*(t%TILES)*s-1)*R,(s+2*(t/TILES|0)*s-1)*R],L=G.toward,A=b.set.anchor;return [0,1,2].map(i=>b.seen[i]+G.eye[i]-A[i]-k[0]*L[i]-k[1]*L[3+i]).concat(R)};
function tiles(){
 const L=sunDir;let x=cross3([0,1,0],L);if(len3(x)<.05)x=[1,0,0];x=unit(x);G.toward.set([...x,...cross3(L,x),...L]);G.eye=null;
 const list=G.slots.filter(b=>b&&b.set&&b.pixels>14).sort((a,b)=>b.pixels*(b.tile>=0?1.3:1)-a.pixels*(a.tile>=0?1.3:1)).slice(0,TILES*TILES),keep=new Set(list),free=[];
 for(const b of G.slots)if(b&&!keep.has(b))b.tile=-1;
 for(let t=0;t<TILES*TILES;t++)if(!list.some(b=>b.tile===t))free.push(t);
 for(const b of list)if(!(b.tile>=0)){b.tile=free.pop();b.cast=true}
 G.list=list;
}
// After the tables are on the card and the eye is known. At most eight a frame: what shows less may wait for a frame.
export function castWrecks(eye){
 G.eye=eye;const list=G.list;if(!list?.length)return;let n=0;
 const P=F.P,lamp=G.lamp,t=lamp.w/TILES;
 for(const b of [...list].sort((a,c)=>(c.pixels+(c.late||0)*60)-(a.pixels+(a.late||0)*60))){
  if(!(b.cast||!b.lies&&b.pixels>20)){b.late=0;continue}if(n++>=8){b.late=(b.late||0)+1;continue}
  if(n===1){gl.bindFramebuffer(gl.FRAMEBUFFER,lamp.f);gl.viewport(0,0,lamp.w,lamp.h);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.enable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,0)}
  b.cast=false;b.late=0;b.wide=TILES*(b.size*1.25+.35);b.lit=[...b.turn];
  gl.scissor(b.tile%TILES*t,(b.tile/TILES|0)*t,t,t);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  const m={joints:G.joints,bits:b.set.bits,wear:craftKit.wear},v={craftAxes:ONE,craftLamp:G.toward,craftBox:spot(b,b.wide),craftDrawn:DARK.craftDrawn};
  if(b.run.plain.n){feed(P.hurtCast,m,v);H.solid(b.run.plain)}if(b.run.cut.n){feed(P.hurtDepth,m,v);H.solid(b.run.cut)}
 }
 if(n){gl.disable(gl.SCISSOR_TEST);gl.disable(gl.DEPTH_TEST);gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
}
// Is it before the lens? In the water's mirror it stands on its head.
function inSight(b,s){
 const M=s.viewProj,flip=s.mirror[0]>.5,p=b.seen,y=flip?-p[1]-2*s.eye[1]:p[1],r=b.size*1.2+.3,w=M[3]*p[0]+M[7]*y+M[11]*p[2]+M[15];
 for(let k=0;k<2;k++){const v=M[k]*p[0]+M[4+k]*y+M[8+k]*p[2]+M[12+k],l=Math.hypot(M[k]+0,M[4+k],M[8+k])+Math.hypot(M[3],M[7],M[11]);if(Math.abs(v)>w+r*l)return false}
 return w>-r;
}
// Into the lit picture, before clouds and smoke, with the depth of the land there. sees: how much of the disk and the sky b sees.
export function drawWrecks({flip,shared,maps},light){
 G.drawn=0;G.triangles=0;const P=F.P,K=craftKit,list=[];for(const b of G.slots)if(b&&b.set&&b.run&&b.pixels>.7&&inSight(b,shared))list.push(b);if(!list.length)return;
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.BLEND);K.face(shared);gl.disable(gl.CULL_FACE);gl.enable(gl.POLYGON_OFFSET_FILL);
 for(const s of G.sets){
  const own=list.filter(b=>b.set===s);if(!own.length)continue;
  const at0=[0,1,2].map(i=>s.anchor[i]-G.eye[i]),inputs={...maps,...K.maps(),joints:G.joints,bits:s.bits,craftMask:G.lamp,craftDeep:G.lamp.deep},vars={...shared,...DARK,craftAt:at0,craftLamp:G.toward,craftBox:[0,1e6,0,1],craftFold:[s.fold],craftAir:[1,1,0,0]};
  gl.colorMask(false,false,false,false);gl.polygonOffset(0,0);
  if(own.some(b=>b.run.plain.n)){feed(P.hurtPlain,inputs,vars);for(const b of own)H.solid(b.run.plain)}
  if(own.some(b=>b.run.cut.n)){feed(P.hurtEarly,inputs,vars);for(const b of own)H.solid(b.run.cut)}
  gl.polygonOffset(0,-8);gl.depthMask(false);feed(P.hurtHull,inputs,vars);const box=at(P.hurtHull,'craftBox'),air=at(P.hurtHull,'craftAir');let mark=null;
  for(const b of own){
   const [sun,open]=light(b),k=b.tile>=0&&b.wide?spot(b,b.wide):[0,1e6,0,1],moves=!b.lies;
   // What lies there is part of the ground for the eye that gathers pictures over time. What moves is marked by its number.
   if(moves!==mark){mark=moves;gl.colorMask(true,true,true,moves)}
   gl.uniform4f(box,k[0],k[1],k[2],k[3]);gl.uniform4f(air,sun,open,0,0);H.solid(b.run.all);G.drawn++;G.triangles+=b.run.total;
  }
  gl.colorMask(true,true,true,true);gl.depthMask(true);
 }
 gl.disable(gl.POLYGON_OFFSET_FILL);K.done();
}
// Panes lie over smoke, so they come with the glows.
export function drawPanes({flip,shared,maps}){
 const K=craftKit;for(const s of G.sets){
  if(!s.used||!H.holes.some(h=>s.who[h.i]>=0&&G.slots[s.who[h.i]]?.pixels>6))continue;
  const at0=[0,1,2].map(i=>s.anchor[i]-G.eye[i]);
  feed(F.P.hurtGlass,{...maps,...K.maps(),joints:G.joints,bits:s.bits,craftMask:G.lamp,craftDeep:G.lamp.deep,lately:F.past[0]},{...shared,...DARK,craftAt:at0,craftLamp:G.toward,craftBox:[0,1e6,0,1],craftFold:[s.fold],craftAir:[1,1,0,0]});
  K.face(shared,true);H.glass();K.face(shared);H.glass();K.done();gl.enable(gl.BLEND);
 }
}
// A point of the craft's axes on body b, where it is now in the chart.
export const onWreck=(b,x)=>{const S=b.strain,m=S?act(S,along(x,b.mid,-1)):along(x,b.mid,-1);return along(b.at,turned(b.turn,m),1)};

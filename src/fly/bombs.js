// Stones that a volcano throws. Their paths are plain formulas (world/eruption.js), so it is known where each of them strikes when it leaves.
// They draw smoke behind them, burst on the slopes, and a craft in their way is hit. Close to the mouth the air is full of them, and under the column
// it also hails small ones.
import {smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {gl} from '../page/observatory.js';
import {give,givePose,vertexArray} from '../render/draw.js';
import {burst} from '../render/grains.js';
import {lamp} from '../render/lamps.js';
import {meshProgram} from '../render/programs.js';
import {flightCommon,flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {vapour,windAt} from '../sky/vapour.js';
import {volumeHead} from '../sky/volumes.js';
import {LASTS,stoneFragment,stoneVertex,TRAIL,trailFragment,trailVertex} from '../world/bombs.glsl.js';
import {column,hereOf,standOf} from '../world/column.js';
import {salvoAfter,salvoAt,stoneAt,stoneOf,stoneSpeed,strikes} from '../world/eruption.js';
import {heapHost,puff} from '../world/heap.js';
import {heightIn} from '../world/site.js';
import {volcano} from '../world/volcano.js';
import {nose} from './sim.js';
import {craft,lost} from './state.js';

const MOST=128,FLOATS=12;
export const bombs={list:[],due,near:nearTo,data:new Float32Array(FLOATS*MOST),n:0,behind:0,hits:[],owed:0,next:.8};
const P=[0,0,0],V=[0,0,0];
// The stones of the eruption o that strike between t0 and t1 of its clock: {t, p on the chart, r}.
function due(t0,t1,o=volcano.on.find(o=>o.big)||volcano.on[0]){
 return (o?.stones?.list||[]).filter(b=>b.t+b.land>=t0&&b.t+b.land<t1).map(b=>({n:b.n,t:b.t+b.land,p:[o.p[0]+b.at[0],o.p[1]+b.at[1],o.p[2]+b.at[2]],r:b.r}));
}
// The stone in the air that is nearest to p.
function nearTo(p){
 let best=null,far=1e9;for(const o of volcano.on)for(const b of o.stones?.list||[]){const a=o.t-b.t;if(a<0||a>b.land)continue;stoneAt(b,a,P);const d=Math.hypot(o.p[0]+P[0]-p[0],o.p[1]+P[1]-p[1],o.p[2]+P[2]-p[2]);if(d<far){far=d;best={b,o,far,p:[o.p[0]+P[0],o.p[1]+P[1],o.p[2]+P[2]]}}}
 return best;
}
const own=(v,X)=>[0,1,2].map(i=>X[i][0]*v[0]+X[i][1]*v[1]+X[i][2]*v[2]);
function strike(o,b,far){
 const p=[o.p[0]+b.at[0],o.p[1]+b.at[1],o.p[2]+b.at[2]],mass=Math.round(11000*b.r**3),ground=heightIn(o.site,p[0],p[2]),r=b.r;p[1]=Math.max(0,ground);
 if(far<14000)lost.push({type:'bomb',p:[...p],mass});
 stoneSpeed(b,b.land,V);const s=Math.hypot(...V)||1;
 if(ground<.5){ // into the sea
  for(let i=0;i<3;i++)puff({p:[p[0],2,p[2]],v:[4*Math.sin(i*2+b.luck*9),9+5*i,4*Math.cos(i*2+b.luck*9)],r:[3*r,(16+8*i)*Math.sqrt(r)],life:9+3*i,steam:1,wait:.15*i});
  if(far<9000)lost.push({type:'hiss',p:[...p],size:Math.min(1,r*.5)});return;
 }
 // It bursts: glowing pieces fly on down the slope, and dust and smoke stand where it was.
 const e=heightIn(o.site,p[0]+20,p[2])-heightIn(o.site,p[0]-20,p[2]),n=heightIn(o.site,p[0],p[2]+20)-heightIn(o.site,p[0],p[2]-20),l=Math.hypot(e,40,n),up=[-e/l,40/l,-n/l],k=(V[0]*up[0]+V[1]*up[1]+V[2]*up[2])*1.35,w=[V[0]-k*up[0],V[1]-k*up[1],V[2]-k*up[2]],m=Math.hypot(...w)||1;
 burst('ember',Math.round(26+60*r),{p:[p[0]+up[0],p[1]+up[1],p[2]+up[2]],way:w.map(x=>x/m),spread:.75,fast:[.1*s,.55*s],size:[.12*r+.1,.55*r+.15],life:[1.5,6],heat:[.5,.95],r:r,cover:1});
 for(let i=0;i<6;i++){const a=i*2.4+b.luck*20,q=(1.2+1.1*i)*Math.sqrt(r)*2,h=.35+.65*Math.random();puff({p:[p[0]+up[0]*2,p[1]+up[1]*2,p[2]+up[2]*2],v:[w[0]*.08+Math.sin(a)*q,(4+9*h)*Math.sqrt(r)*1.3,w[2]*.08+Math.cos(a)*q],r:[1.4*r,(6+13*h)*Math.sqrt(r)*1.2],life:5+9*h,heat:i?.1:.8,dense:.75+.25*h,wait:.04*i})}
 burst('dust',Math.round(16+18*r),{p:[p[0]+up[0],p[1]+up[1],p[2]+up[2]],way:up,spread:1.1,fast:[3,26*Math.sqrt(r)],r:2*r,size:[.8*r+.5,2.2*r+1],life:[2,6],cover:.6,tint:[.20,.17,.145],vary:.3});
 if(far<3500)lamp([p[0]+up[0]*4,p[1]+up[1]*4,p[2]+up[2]*4],[9000*r,1800*r,300*r],3,500);
}
// Small stones, over the rim and under the column: rate a second, by how near it is and what the vent gives.
function hail(o,dt,X){
 const B=bombs,c=craft,x=c.p[0]-o.p[0]-o.vars.drift[2]*6,z=c.p[2]-o.p[2]-o.vars.drift[3]*6,r=Math.hypot(x,z),y=c.p[1]-o.p[1];
 const k=o.big&&o.t>9?Math.exp(-r/1100)*smooth(9,25,o.t)*(1-smooth(o.q.tired+40,o.q.empty,o.t))*(1-smooth(6000,9000,y)):0;if(k<.004)return;
 B.owed+=15*k*dt;
 while(B.owed>1){
  B.owed--;const u=Math.random(),m=.012+1.1*u**9,v=[-c.v[0]+6*(Math.random()-.5),-(24+30*Math.cbrt(m))-c.v[1],-c.v[2]+6*(Math.random()-.5)],w=own(v,X),l=Math.hypot(...w)||1;
  // It comes from where it flies, so it meets what looks that way.
  B.hits.push({at:[(Math.random()-.5)*5-w[0]/l*1.5,.2-w[1]/l*.9,(Math.random()-.5)*7-w[2]/l*3],v:w,mass:m,heat:500,size:.05+.12*Math.cbrt(m)});
 }
}
// Over the mouth thousands fly that nobody follows. Only those count that come by the craft: each leaves the mouth on a path of its own that leads to
// where the craft will be if it goes on as it does, or past it by some metres. Whoever turns away in time is not there any more.
function shower(o,dt){
 const B=bombs,c=craft,q=o.q;if(!o.big||o.t<1||c.down>0)return;
 const x=c.p[0]-o.p[0],y=c.p[1]-o.p[1],z=c.p[2]-o.p[2],r=Math.hypot(x,z),k=y<0?0:smooth(1,3,o.t)*(1-smooth(q.tired,q.empty,o.t))*Math.exp(-Math.max(0,r-q.vent)/420)*(1-smooth(500,1700,y));if(k<.01)return;
 B.next-=dt*k;if(B.next>0)return;B.next=.4+1.5*Math.random();
 const s=.075+.10*Math.random()+(Math.random()<.16?.25*Math.random():0),tau=5.6*Math.sqrt(s/.4)+3,w=o.stones.wind||[0,0,0],air=[w[0]*.35,w[2]*.35],a=Math.max(.85,Math.hypot(x,y,z)/(95+95*Math.random())),f=tau*(1-Math.exp(-a/tau)),u=Math.random()*6.283,m=Math.random()*q.vent*.55,off=9*Math.random(),e=Math.random()*6.283,h=2*Math.random()-1,g=Math.sqrt(1-h*h);
 const p=[Math.cos(u)*m,25,Math.sin(u)*m],to=[x+c.v[0]*a+off*g*Math.cos(e),y+c.v[1]*a+off*h,z+c.v[2]*a+off*g*Math.sin(e)],fall=[air[0],-9.81*tau,air[1]],v=[0,1,2].map(i=>fall[i]+(to[i]-p[i]-fall[i]*a)/f);if(Math.hypot(...v)>330)return;
 o.stones.list.push(strikes({n:900000+(B.count=(B.count||0)+1)%90000,t:o.t,r:s,tau,luck:Math.random(),heat:.6+.4*Math.random(),p,v,air,land:0,at:[0,0,0]},(X,Z)=>Math.max(0,heightIn(o.site,o.p[0]+X,o.p[2]+Z))-o.p[1]));
}
const all_=flightHead+flightCommon;
add({name:'bombs',order:12.5,
 jobs:()=>({trail:meshProgram(all_+trailVertex,all_+trailFragment(volumeHead())),stone:meshProgram(all_+stoneVertex,all_+stoneFragment)}),
 ready(){const B=bombs;B.buffer=gl.createBuffer();B.vao=vertexArray([{buffer:B.buffer,data:B.data,usage:gl.DYNAMIC_DRAW,attrs:[[0,4,FLOATS,0,1],[1,4,FLOATS,4,1],[2,4,FLOATS,8,1]]}])},
 tick(dt){
  const B=bombs,c=craft;B.near_=null;if(!volcano.on.length){B.n=0;return}
  const X=nose(c.yaw,c.pitch,c.roll);
  for(const o of volcano.on){
   if(o.t<0)continue;const run=o.kind==='run',own_=!run&&!o.big,S=o.stones||={list:[],n:salvoAfter(o.q,Math.max(0,o.t-22),run)};
   for(;;){
    // Those of a great one and of a fountain come by their beat, the others when somebody throws.
    const s=own_?S.extra?.shift():salvoAt(o.q,S.n,o.seed,run);if(!s||s.t>o.t)break;
    if(s.many){const w=S.wind=windAt([o.p[0],500,o.p[2]]),high=(x,z)=>Math.max(0,heightIn(o.site,o.p[0]+x,o.p[2]+z))-o.p[1];for(let j=0;j<s.many;j++)S.list.push(stoneOf(s,S.n,j,o.seed,o.v.rim,[w[0],w[2]],high))}
    S.n++;
   }
   shower(o,dt);let near=1e9;
   for(let i=S.list.length;i--;){
    const b=S.list[i],a=o.t-b.t;if(a>b.land+LASTS){S.list.splice(i,1);continue}
    if(a<0)continue;if(a>=b.land){if(!b.hit){b.hit=true;if(a<b.land+2)strike(o,b,Math.hypot(o.p[0]+b.at[0]-c.p[0],o.p[2]+b.at[2]-c.p[2]))}continue}
    // Does it meet the craft? The nearest the two come to each other within this frame.
    stoneAt(b,a,P);stoneSpeed(b,a,V);const d=[0,1,2].map(k=>o.p[k]+P[k]-c.p[k]),v=[0,1,2].map(k=>V[k]-c.v[k]),q=v[0]*v[0]+v[1]*v[1]+v[2]*v[2]||1,s=Math.max(-dt,Math.min(0,-(d[0]*v[0]+d[1]*v[1]+d[2]*v[2])/q)),e=Math.hypot(d[0]+v[0]*s,d[1]+v[1]*s,d[2]+v[2]*s),far=Math.hypot(...d);
    if(far<near){near=far;B.near_={id:'stone'+b.n,p:d.map((x,k)=>x+c.p[k]),v:[...V],size:Math.min(1,b.r/2),far}}
    if(e<b.r+2.6&&!b.met){b.met=true;const at=own(d.map((x,k)=>x+v[k]*s),X),w=own(v,X);B.hits.push({at,v:w,mass:Math.min(900,11000*b.r**3),heat:1150,size:2*b.r})}
   }
   hail(o,dt,X);
  }
 },
 load(out){for(const h of bombs.hits)out.hits.push(h);bombs.hits.length=0},
 hear(h){const n=bombs.near_;if(n&&n.far<900)h.near.push({id:n.id,cue:'fire',p:n.p,v:n.v,size:n.size,level:.8})},
 // Those behind the column first, then the others, as the smoke has it.
 before(c){
  const B=bombs,host=heapHost();B.n=B.behind=0;B.stand=null;if(!host||F.blind||hereOf(c)<=.01)return;
  const s=standOf(host.p,c.eye),r=Math.hypot(s.from[0],s.from[2]);if(r>40000)return;
  const o=volcano.on.find(o=>o.p===host.p),l=o?.stones?.list;if(!l||!l.length)return;
  const put=(b,i)=>B.data.set([b.p[0],b.p[1],b.p[2],o.t-b.t,b.v[0],b.v[1],b.v[2],b.tau,b.r,b.luck,b.land,b.heat],FLOATS*i),side=b=>{stoneAt(b,Math.min(b.land,Math.max(0,o.t-b.t-1)),P);return P[0]*s.from[0]+P[2]*s.from[2]<0};
  for(const back of [true,false]){for(const b of l)if(B.n<MOST&&(!column.seen?back:side(b)===back))put(b,B.n++);if(back)B.behind=B.n}
  B.stand=s;B.host=host;B.blown=[S0(o)[0]*.35,S0(o)[2]*.35,S0(o)[0],S0(o)[2]];
 },
 far(c,flip){const B=bombs;if(flip<0||!B.n||!B.stand)return;return column.seen?[column.far+.5,column.far-.5]:Math.hypot(...B.stand.from)},
 volume(c,e,m){
  const B=bombs,P_=F.P.trail,from=m.part?B.behind:0,to=column.seen&&!m.part?B.behind:B.n,v=B.host.v;if(to<=from)return;
  gl.bindBuffer(gl.ARRAY_BUFFER,B.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,B.data,FLOATS*from,FLOATS*(to-from));
  givePose(P_,c);give(P_,e.maps,{...e.vars,stand:B.stand.stand,from:B.stand.from,sunAt:B.stand.sunAt,ember:v.ember,boltA:v.boltA,boltB:v.boltB,midA:v.midA,midB:v.midB,endA:v.endA,endB:v.endB,blown:B.blown,showAt:[hereOf(c),0,0,0]});
  gl.disable(gl.CULL_FACE);gl.bindVertexArray(B.vao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*(TRAIL+1),to-from);gl.bindVertexArray(null);
 },
 glow(c,e){
  const B=bombs;if(e.flip||!B.n||!B.stand)return;const P_=F.P.stone;gl.bindBuffer(gl.ARRAY_BUFFER,B.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,B.data,0,FLOATS*B.n);
  givePose(P_,c);give(P_,{curl:vapour.curl},{...e.shared,stand:B.stand.stand,from:B.stand.from,blown:B.blown});
  // The depth of the picture is bound for writing here, so it is the card that compares.
  gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.bindVertexArray(B.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,6,B.n);gl.bindVertexArray(null);gl.disable(gl.BLEND);
 },
 free(){const B=bombs;B.n=0;B.hits.length=0;B.stand=B.host=null}});
const S0=o=>o.stones.wind||[0,0,0];

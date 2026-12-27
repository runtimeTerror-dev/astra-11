// What rises out of the melt: embers on the warm air, bubbles that swell under the skin and burst, small fountains, and the warm air itself. Also what
// all that does to a craft and to the ears. The card says where melt lies bare (lava.spots, world/lava.js), and everything starts at such a place.
import {ease,smooth} from '../base/maths.js';
import {level} from '../base/detail.js';
import {add} from '../base/systems.js';
import {clamp,gl,surface} from '../page/observatory.js';
import {clockNow} from '../fly/sim.js';
import {craft,lost,view} from '../fly/state.js';
import {air,drop,flatPass} from '../render/draw.js';
import {burst} from '../render/grains.js';
import {lamp} from '../render/lamps.js';
import {flightJob,meshProgram} from '../render/programs.js';
import {flightCommon,flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {drawSparks,sparkFragment,sparkVertex} from '../sky/embers.js';
import {groundAt} from './ground.js';
import {land,landVars} from './land.js';
import {lava,lavaAt} from './lava.js';
import {BUBS,GONE} from './plates.glsl.js';
import {fumeLay,fumeShade,shimmerShade} from './seethe.glsl.js';
import {winds} from './winds.js';

const FUME=1.6e-5,SWIM=1.3e-5; // red in a metre of the air over a calm river; how far a metre of hot air pushes a look aside, in heights of the picture
const rnd=(a=0,b=1)=>a+(b-a)*Math.random(),S=lava.spots,N=S.length/4;
const bubbles=Array.from({length:BUBS},()=>({on:false,p:[0,0,0],v:[0,0],r:1,t:0,T:1,seed:0,tall:.6,heal:14,burst:false,flash:0}));
// The warm air over it, as one of the columns everybody's wind knows: p, radius, metres a second, how high, how far it leans.
const lift={p:[0,0,0],r:200,v:0,high:700,lean:[0,0]};
// Floes on their way down: number, seconds, which way, how steep, where.
const falls=[0,1].map(()=>({id:0,t:0,turn:0,steep:0,r:0,p:[0,0,0],said:false}));
const state={owed:0,next:2,sink:9,spring:null,rest:14,up:[0,1,0],dip:0},near={id:'lava',cue:'lava',p:lava.mid,v:[0,0,0],size:0,level:0};
let fume=null;const NONE=new Float32Array(4); // the light in the air, a picture of half the size
export const seethe={bubbles,falls,lift,state,quiet:false,bubble:swell,spring,founder}; // quiet: for tests, nothing comes by itself
// A hot place between so many metres from the lens, or -1. Bright ones are taken rather than dull ones.
function pick(near,far,least=.12){
 let best=-1,top=0;
 for(let i=0;i<7;i++){const k=4*Math.floor(Math.random()*N),x=S[k+2];if(x<least)continue;const d=Math.hypot(S[k]-view.p[0],S[k+3]-view.p[1],S[k+1]-view.p[2]);if(d<near||d>far)continue;const w=Math.min(x,1.5)*(.4+Math.random());if(w>top){top=w;best=k}}
 return best;
}
function swell(p,r,o={}){
 const b=bubbles.find(b=>!b.on);if(!b)return null;for(const q of bubbles)if(q.on&&Math.hypot(q.p[0]-p[0],q.p[2]-p[2])<1.6*(q.r+r))return null;
 const a=lavaAt(p[0],p[2]);b.on=true;b.burst=false;b.t=b.flash=0;for(let i=0;i<3;i++)b.p[i]=p[i];b.v[0]=a.vx;b.v[1]=a.vz;b.r=r;b.seed=Math.random();b.T=o.T??(.75+.55*Math.sqrt(r))*rnd(.8,1.4);b.tall=o.tall??rnd(.42,.72);b.heal=o.heal??rnd(9,20);return b;
}
function pop(b){
 const n=Math.round((12+30*b.r)*(b.r>1?1:.8)),p=[b.p[0],b.p[1]+.3*b.r,b.p[2]],v=[b.v[0],.6,b.v[1]],hard=Math.sqrt(b.r);b.burst=true;b.flash=1;
 burst('ember',n,{p,v,way:[0,1,0],spread:.75,fast:[1.2,5.5*hard],jitter:.7,r:.75*b.r,shape:'disk',size:[.002,.011],life:[.8,3.4],heat:[.5,.78]});
 // Rags of the skin and blobs of melt: heavy, they fall back at once.
 burst('drop',Math.round(5+15*b.r),{p,v,way:[0,1,0],spread:.62,fast:[1.5,4.6*hard],jitter:.5,r:.8*b.r,shape:'ring',size:[.008,.02+.022*b.r],life:[1.5,3],heat:[.42,.72],tint:[.02,.017,.015]});
 lost.push({type:'bubble',p:[...b.p],r:b.r});
}
// A floe breaks loose, tilts, and slides under. It has to be in sight and not too far off.
function founder(){
 const o=falls.find(o=>!o.id),f=lava.floes,n=view.axes[2];if(!o)return null;let best=-1,top=0;
 for(let k=0;k<f.length;k+=4){
  if(f[k+3]<.9||falls.some(q=>q.id===f[k]))continue;const x=f[k+1]-view.p[0],z=f[k+2]-view.p[2],l=Math.hypot(x,z)||1,w=f[k+3]*(.4+Math.max(0,(x*n[0]+z*n[2])/l))/(1+(l/70)**2);if(l>5&&w>top){top=w;best=k}
 }
 if(best<0)return null;const a=lavaAt(f[best+1],f[best+2]);
 o.id=f[best];o.t=0;o.turn=rnd(0,2*Math.PI);o.r=1.5*f[best+3];o.steep=clamp(.62/o.r,.2,.42);o.p[0]=f[best+1];o.p[1]=a.y;o.p[2]=f[best+2];o.v=[a.vx,0,a.vz];o.said=false;return o;
}
function sink(dt){
 for(const o of falls)if(o.id){
  o.t+=dt;o.p[0]+=o.v[0]*dt;o.p[2]+=o.v[2]*dt;if(o.t>GONE+.5){o.id=0;continue}
  if(!o.said&&o.t>.15){o.said=true;lost.push({type:'crust',p:[...o.p]})}
  // Along the line where the melt closes over it sparks are driven out.
  const g=o.t/5;if(g>.25&&g<1.1){const s=(1.4*g-.75)*o.r*1.6,c=Math.cos(o.turn),q=Math.sin(o.turn);burst('ember',dt*26*o.r,{p:[o.p[0]+c*s,o.p[1]+.05,o.p[2]+q*s],v:o.v,way:[0,1,0],spread:.7,fast:[.5,3.6],jitter:.6,r:.7*o.r,shape:'disk',size:[.003,.014],life:[1,4.5],heat:[.6,.92]})}
 }
}
// A small fountain: it comes in thrusts for a second or three.
function spring(p,size=rnd(.25,1)){
 const a=lavaAt(p[0],p[2]);state.spring={p:[...p],v:[a.vx,0,a.vz],size,t:0,T:rnd(1.2,2.2)+1.6*size,f:rnd(0,6)};const b=swell(p,.55+1.5*size,{T:.35,tall:.7,heal:24});if(b)b.spring=true;lost.push({type:'throw',p:[...p],size:.35*size});
}
function flow(dt){
 const o=state.spring;if(!o)return;o.t+=dt;if(o.t>o.T){state.spring=null;return}
 for(const i of [0,2])o.p[i]+=o.v[i]*dt;
 const g=o.t/o.T,push=(.45+.35*Math.sin(o.t*9.1+o.f)+.25*Math.sin(o.t*17.3+2*o.f))*Math.min(1,o.t*5)*Math.sqrt(1-g);if(push<=.05)return;
 const fast=(5+8.5*Math.sqrt(o.size))*(.55+.5*push),lean=[Math.sin(o.t*1.7+o.f)*.12,1,Math.cos(o.t*1.3+2*o.f)*.12],p=[o.p[0],o.p[1]+.1,o.p[2]];
 burst('drop',dt*(170+330*o.size)*push,{p,v:o.v,way:lean,spread:.035+.05*o.size,fast:[.45*fast,fast],jitter:.5,r:.18+.3*o.size,shape:'disk',size:[.012,.035+.05*o.size],life:[1.2,3.4],heat:[.44,.70],tint:[.02,.017,.015]});
 burst('ember',dt*(60+150*o.size)*push,{p,v:o.v,way:lean,spread:.14,fast:[.3*fast,1.05*fast],jitter:1,r:.3,size:[.004,.02],life:[1,4.5],heat:[.65,.95]});
 const k=o.size*push;lamp([p[0],p[1]+.12*fast,p[2]],[90*k,20*k,3.4*k],.5,90,[p[0],p[1]+.035*fast*fast,p[2]]);
}
add({name:'seethe',order:4,
 jobs:()=>({lavaShimmer:flightJob(shimmerShade),lavaFume:flightJob(fumeShade),lavaFumeLay:flightJob(fumeLay),lavaSpark:meshProgram(flightHead+flightCommon+sparkVertex,flightHead+flightCommon+sparkFragment)}),
 reset(why){if(why!=='cut')return;for(const b of bubbles)b.on=false;for(const o of falls)o.id=0;state.spring=null;state.next=2;state.sink=rnd(4,10);state.rest=rnd(6,18);lift.v=0},
 tick(dt,q){
  for(let i=0;i<3;i++)state.up[i]=q.axes[i][1];
  const L=lava,many=level('lava'),high=view.p[1]-L.mid[1];
  if(L.plates&&!L.plates.laid)L.plates.laid=lay;
  // The column stands over the hottest of it and goes along slowly.
  const fed=L.felt?14*L.share+218*L.bare:0,want=7.4*(1-Math.exp(-Math.cbrt(8.1*fed)/7.4*1.15));lift.v+=(want-lift.v)*ease(.5,dt);const e=ease(lift.v>.2&&lift.on?.35:1e3,dt);lift.p[0]+=(L.mid[0]-lift.p[0])*e;lift.p[2]+=(L.mid[2]-lift.p[2])*e;lift.p[1]+=(L.mid[1]-lift.p[1])*e;
  lift.r+=((70+165*Math.sqrt(L.share))-lift.r)*ease(.5,dt);for(let i=0;i<2;i++)lift.lean[i]=clamp(winds.low[i]*lift.high/Math.max(lift.v,2)*.5,-420,420);
  const on=lift.v>.2,at=winds.vents.indexOf(lift);lift.on=on;if(on&&at<0)winds.vents.push(lift);else if(!on&&at>=0)winds.vents.splice(at,1);
  // Bubbles go with the stream, burst, and heal.
  for(const b of bubbles)if(b.on){
   b.t+=dt;b.p[0]+=b.v[0]*dt;b.p[2]+=b.v[1]*dt;if(!b.burst&&b.t>=b.T){if(b.spring){b.burst=true;b.spring=false;b.flash=0}else pop(b)}
   if(b.flash>.02){const k=b.flash*b.flash*b.r*b.r;lamp([b.p[0],b.p[1]+.5*b.r,b.p[2]],[26*k,5.6*k,.9*k],.6*b.r,45);b.flash*=Math.exp(-6*dt)}
   if(b.t>b.T+2.6*b.heal||Math.hypot(b.p[0]-view.p[0],b.p[2]-view.p[2])>240)b.on=false;
  }
  sink(dt);
  if(!L.felt||dt<=0||seethe.quiet||high>400){state.spring&&flow(dt);return}
  let sum=0,hot=0;for(let k=2;k<S.length;k+=4){sum+=Math.min(S[k],2);if(S[k]>.3)hot++}
  // Crumbs that fly out of the hot places before the lens and swim with the air round the craft. The embers that go up everywhere are in sky/embers.js.
  if(many>1&&high<60){
   state.owed+=dt*Math.min(260,8*sum);let n=Math.min(Math.floor(state.owed),30);state.owed-=n;
   for(let i=0;i<3&&n>0;i++){const k=pick(0,70,.08);if(k<0)break;const m=i<2?Math.min(n,Math.ceil(n*rnd(.2,.6))):n;n-=m;burst('ember',m,{p:[S[k],S[k+3]+.1,S[k+1]],v:[L.v[0],.5,L.v[1]],way:[0,1,0],spread:.6,fast:[.3,4.2],jitter:.8,r:rnd(1,6),shape:'disk',size:[.004,.018],life:[2.5,8],heat:[.45,.74]})}
  }
  state.next-=dt*Math.min(2.2,.05+.075*hot);
  if(state.next<0&&high<140){const k=pick(3,120);if(k>=0){const r=.3+1.35*Math.random()**2.2;swell([S[k],S[k+3],S[k+1]],r);state.next=rnd(.5,1.8)}else state.next=.4}
  if((state.sink-=dt)<0&&high<90)state.sink=founder()?rnd(11,21):.7;
  state.rest-=dt*Math.min(1.6,.1+.06*hot);
  if(state.rest<0&&!state.spring&&high<200){const k=pick(9,150,.3);if(k>=0){spring([S[k],S[k+3],S[k+1]]);state.rest=rnd(12,34)}else state.rest=1}
  flow(dt);
 },
 // Its light in the air, over land and sky.
 lit(c){
  const L=lava,p=L.plates,k=L.near*smooth(.003,.03,L.much),up=p&&k>.01?under(c.aim,.24):0;if(!up)return;const {crustAt,seat}=p.vars(c.eye),v=landVars(c.eye),g=L.lit.melted*k*FUME,w=F.iw>>1,h=F.ih>>1;
  if(!fume||fume.w!==w||fume.h!==h){drop(fume);fume=surface(w,h)}
  gl.disable(gl.BLEND);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,w,Math.ceil(up*h)+1);gl.bindFramebuffer(gl.FRAMEBUFFER,fume.f);gl.clearBufferfv(gl.COLOR,0,NONE);
  flatPass(F.P.lavaFume,fume,{height:land.height,soil:land.soil,spot:F.spot,crust:p.maps().crust},{...air,tiles:v.tiles,landAt:v.landAt,crustAt,seat,light:[g,.17*g,.022*g]});
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);gl.scissor(0,0,F.iw,Math.ceil(up*F.ih));flatPass(F.P.lavaFumeLay,F.under,{src:fume},air);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);
 },
 bend(c){
  const L=lava,k=level('lava')<1?0:L.near*smooth(.003,.03,L.much),up=k>.01?under(c.aim,.10):0;if(!up)return;
  const v=landVars(c.eye);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,0,F.bend.w,Math.ceil(up*F.bend.h));
  flatPass(F.P.lavaShimmer,F.bend,{height:land.height,soil:land.soil,depth:F.depth,gusts:winds.map},{...air,tiles:v.tiles,landAt:v.landAt,power:[SWIM*k]});gl.disable(gl.SCISSOR_TEST);
 },
 // Embers, over the finished picture at its full size.
 after(c,e){
  const L=lava,p=L.plates;if(!p||!(L.near>.01)||c.eye[1]-L.mid[1]>500&&c.eye[1]>groundAt(c.eye[0],c.eye[2])+500)return;
  drawSparks(c,e,p.maps(),p.vars(c.eye),winds.low,[.7,.85,1,1][level('lava')]);
 },
 // The heat from below, 4000 kW/m² to the unit of craft/hurt.js, which makes a skin of 890 K out of what rises ten metres over a lake. In the melt itself
 // nothing lasts.
 load(out,dt){
  const c=craft,q=lava.flux;if(q<1||c.p[1]-lava.mid[1]>900)return;out.light+=q/4000;for(let i=0;i<3;i++)out.wind[i]+=.02*state.up[i];
  if(c.agl>1.7||c.down>0){state.dip=0;return}
  // On a closed skin it stands as on any hot ground, some 700 K of it. Only where the melt lies bare does it burn and is spattered.
  const a=lavaAt(c.p[0],c.p[2]);if(a.melt<.5)return;const bare=smooth(.08,.4,a.heat);out.light+=a.melt*(.004+.216*bare);
  if(bare>.05&&(state.dip-=dt)<=0){state.dip=.28/Math.max(.3,bare);out.hits.push({at:[rnd(-1.6,1.6),-.4,rnd(-3,3)],v:[-c.v[0]*.2,2.5,-c.v[2]*.2],mass:rnd(15,60),heat:1350,size:.5});burst('ember',30,{p:[c.p[0],a.y+.1,c.p[2]],v:[a.vx,1,a.vz],way:[0,1,0],spread:.8,fast:[1,6],r:2,shape:'disk',size:[.002,.01],life:[.6,3],heat:[.5,.8]})}
 },
 hear(h){
  const L=lava;if(!L.felt||L.open<.003)return;const high=Math.max(0,craft.p[1]-L.mid[1]);
  near.v[0]=L.v[0];near.v[2]=L.v[1];near.size=Math.min(1,Math.sqrt(L.share));near.level=Math.min(1,.12*L.share+2.2*Math.sqrt(L.bare))*Math.exp(-high/170);h.near.push(near);h.temp=Math.max(h.temp||300,300+Math.min(120,3.4*L.flux));
 },
 free(){drop(fume);fume=null;const i=winds.vents.indexOf(lift);if(i>=0)winds.vents.splice(i,1);lift.v=0;for(const b of bubbles)b.on=false}
});
// How much of the picture, from its lower edge, has looks in it that climb no steeper than this. What lies on the ground is nowhere above that.
function under(m,steep){
 for(let j=16;j>=0;j--)for(let i=-2;i<=2;i++){const x=i/2,y=j/8-1,a=m[0]*x+m[3]*y+m[6],b=m[1]*x+m[4]*y+m[7],c=m[2]*x+m[5]*y+m[8];if(b<steep*Math.hypot(a,b,c))return Math.min(1,(j+1)/16)}
 return 0;
}
// For the ears: the bubbles that will burst between two moments of the clock of the flight. Those of fountains and what is not swelling yet are not known.
lava.due=(t0,t1)=>bubbles.filter(b=>b.on&&!b.burst&&!b.spring&&clockNow+b.T-b.t>=t0&&clockNow+b.T-b.t<t1).map(b=>{const s=b.T-b.t;return {t:clockNow+s,p:[b.p[0]+b.v[0]*s,b.p[1],b.p[2]+b.v[1]*s],r:b.r}});
// For the shaders of the skin, once the places of this step are known. o: what they are counted from.
function lay(o){
 const l=lava.plates.life;let n=0;
 for(const b of bubbles)if(b.on){l.bub[4*n]=b.p[0]-o[0];l.bub[4*n+1]=b.p[2]-o[1];l.bub[4*n+2]=b.r;l.bub[4*n+3]=b.t;l.bubHow[4*n]=b.T;l.bubHow[4*n+1]=b.seed;l.bubHow[4*n+2]=b.tall;l.bubHow[4*n+3]=b.heal;n++}
 l.bubs[0]=n;l.crest[0]=.5;for(const b of bubbles)if(b.on)l.crest[0]=Math.max(l.crest[0],.2+1.25*b.r*b.tall);
 falls.forEach((f,i)=>{l.sunk[4*i]=f.id;l.sunk[4*i+1]=f.id?f.t:-1;l.sunk[4*i+2]=f.turn;l.sunk[4*i+3]=f.steep;if(f.id&&f.t<5)l.crest[0]=Math.max(l.crest[0],.45+1.6*f.r*f.steep)});
}

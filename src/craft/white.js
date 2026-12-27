// The white fire of Double Boost at the four mouths: the breath before it, the four blows, how it flutters when little is left, and what leaves a
// mouth when it goes out. When each engine lights, stumbles and goes out the drive says (over, wind, white). What a stream looks like then is in
// jets.glsl.js, and jets.js lights the lamps by it.
import {along,cross3,smooth,unit} from '../base/maths.js';
import {add} from '../base/systems.js';
import {engineGone} from './hurt.js';
import {streams} from './streams.js';
import {drive} from '../fly/drive.js';
import {news} from '../fly/machine.js';
import {craft} from '../fly/state.js';
import {burst,source} from '../render/grains.js';

const ICE=[.52,1.02,2.15],PALE=[.74,.84,.95],FREE=1e3; // a hot grain times this is white with blue in it; vapour; metres nobody looks at
const gap=[false,false,false,false],gone=[9,9,9,9]; // it breaks off for a moment; seconds since it went out
let spent=false,S=null;
const quiet=()=>{const H=streams.white;gap.fill(false);gone.fill(9);spent=false;H.off.fill(true);H.front.fill(-9);H.end.fill(FREE);H.kick.fill(0);H.age.fill(9);H.ring.fill(9);H.amount.fill(0);H.flash.fill(0);H.wind=0;if(S)for(const s of S)s.rate=0};
const breath={p:null,v:null,way:null,fast:[9,16],spread:.05,size:[.03,.09],life:[.06,.11],cover:.08,tint:PALE,vary:.1};
// It lights: a flash, sparks of the starting charge, the first ball of gas. All of it less if it had hardly gone out.
function blow(i){
 const H=streams.white,D=drive,p=D.at[i],way=D.way[i],v=craft.v,again=gone[i]<.8,k=again?.5:1;
 H.off[i]=false;H.front[i]=.4;H.kick[i]=again?.7:1;H.age[i]=again?.06:0;gap[i]=false;gone[i]=9;
 burst('spark',24*k,{p,v,way,spread:.12,fast:[8,66],r:.30,shape:'disk',axis:way,size:[.004,.010],life:[.3,1.3],heat:[.46,.86]});burst('spark',34*k,{p,v,way,spread:.30,fast:[2,17],r:.30,shape:'disk',axis:way,size:[.002,.006],life:[.08,.5],heat:[.42,.9]});
 burst('plasma',44*k,{p:along(p,way,.5),v,way,spread:.05,fast:[34,150],jitter:4,r:.34,shape:'disk',axis:way,size:[.003,.010],life:[.08,.5],heat:[.35,1],tint:ICE});
}
// It goes out: what still burns runs off, a last ring of fire leaves the mouth, and fuel that nobody burns any more follows it.
function goOut(i,loud){
 const H=streams.white,D=drive,p=D.at[i],way=D.way[i],v=craft.v;H.off[i]=true;H.front[i]=-9;H.end[i]=0;H.ring[i]=loud?1e-3:-1e-3;gap[i]=false;gone[i]=0;
 burst('spark',loud?34:9,{p,v,way,spread:.16,fast:[6,34],r:.32,shape:'disk',axis:way,size:[.004,.009],life:[.4,1.6],heat:[.6,.95]});
}
// Once a frame, before the numbers of the streams are made. held: a test holds the drive.
export function whiteFire(dt,c,held){
 const H=streams.white,D=drive,burns=held||c.burst?.phase==='burn';H.wind=c.down?0:D.wind;
 for(let i=0;i<4;i++){if(!H.off[i]&&!gap[i])H.front[i]+=dt*140;H.end[i]=Math.min(FREE,H.end[i]+dt*(H.end[i]<FREE?130:0));H.kick[i]*=Math.exp(-dt*5);H.age[i]=Math.min(9,H.age[i]+dt);H.ring[i]=Math.max(-9,Math.min(9,H.ring[i]+(H.ring[i]<0?-dt:dt)));gone[i]=Math.min(9,gone[i]+dt)}
 for(const e of news){
  if(e.type==='over'&&(e.step==='light'||e.step==='end'))spent=e.step==='end'&&!!e.spent;
  if(e.type==='white'){if(e.on)blow(e.i);else if(!H.off[e.i])goOut(e.i,spent)}
 }
 for(let i=0;i<4;i++){
  const much=D.over[i],full=1-.65*Math.min(1,D.sick[i]);
  // One that nobody announced (a test, a restart in the middle of it) has burned for long.
  if(H.off[i]&&burns&&gone[i]>.5&&much>.3){H.off[i]=false;H.front[i]=199;H.end[i]=FREE;H.age[i]=9}
  if(!H.off[i]&&much<.01&&!burns){H.off[i]=true;H.front[i]=-9;H.end[i]=0}
  // When little is left or the engine is ill it breaks off for a moment: a gap runs down the stream, and behind it the fire catches again with a pop.
  if(!H.off[i]&&H.age[i]>.35){
   if(!gap[i]&&much<.60*full){gap[i]=true;H.front[i]=-9;H.end[i]=0}
   else if(gap[i]&&much>.66*full){gap[i]=false;H.front[i]=.4;H.kick[i]=Math.max(H.kick[i],.55);burst('spark',11,{p:D.at[i],v:c.v,way:D.way[i],spread:.2,fast:[8,40],r:.3,shape:'disk',axis:D.way[i],size:[.003,.008],life:[.2,.9],heat:[.7,1]})}
  }
  H.amount[i]=H.off[i]&&H.end[i]>=FREE||engineGone(i)?0:much;
  H.flash[i]=H.off[i]?0:H.age[i]<.165?1:Math.exp(-(H.age[i]-.165)/.09);
 }
 grit(dt,c);
}
// What flies about: air that is drawn in, hot grains in the white streams, vapour and ticks of sparks behind one that has gone out.
function grit(dt,c){
 if(!S)return;const H=streams.white,D=drive,air=Math.max(0,Math.min(1,c.rho??1)),some=Math.sqrt(air);
 for(let i=0;i<4;i++){
  const p=D.at[i],way=D.way[i],s=S[i],f=S[4+i],dead=engineGone(i)||c.down;
  s.p=along(p,way,1.2);s.v=c.v;s.way=way;s.rate=dead?0:190*Math.min(1,H.amount[i])*(H.off[i]?0:1);
  f.p=along(p,way,.4);f.v=c.v;f.way=way;f.rate=dead||gone[i]>1.6?0:(spent?330:120)*air*smooth(0,.05,gone[i])*Math.exp(-gone[i]/(spent?.55:.22));
  if(dead)continue;
  if(gone[i]<3.2&&Math.random()<dt*(spent?13:5)*Math.exp(-gone[i]/1.3))burst('spark',3+8*Math.random(),{p,v:c.v,way,spread:.35,fast:[3,16],r:.34,shape:'disk',axis:way,size:[.003,.007],life:[.3,1.1],heat:[.45,.85]});
  if(H.wind>.25&&H.off[i]&&air>.02){
   const x=unit(cross3(way,Math.abs(way[1])<.9?[0,1,0]:[1,0,0])),y=cross3(way,x);
   for(let n=0;n<3;n++){const a=6.2832*Math.random(),far=1+1.6*Math.random(),d=x.map((q,k)=>(q*Math.cos(a)+y[k]*Math.sin(a))*far+way[k]*(.3+1.4*Math.random()));breath.p=along(p,d,1);breath.v=c.v;breath.way=d.map(q=>-q);burst('mist',2+3*some,breath)}
  }
 }
}
add({name:'white',order:-4.9,free:quiet,reset(why){if(why!=='round')quiet()},
 ready(){S??=[...[0,1,2,3].map(()=>source('plasma',{spread:.030,fast:[70,150],r:.36,jitter:3,shape:'disk',size:[.003,.007],life:[.10,.50],heat:[.6,1],tint:ICE,vary:.2})),
  ...[0,1,2,3].map(()=>source('mist',{spread:.05,fast:[10,30],r:.26,jitter:1.2,size:[.28,.62],life:[.6,1.7],cover:.15,tint:PALE,vary:.06}))]}});

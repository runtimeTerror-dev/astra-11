// The fire, smoke, dust and sparks of a crash. A blow at the speed of flight tears the tanks open: what was in them burns within two
// seconds as a ball of fire that rolls up and goes black, the rock it struck flies away as dust, and later single wrecks burn on
// under a leaning column of smoke, or draw it out behind them. What is great is part of the one march of all smoke (sky/volumes.js),
// what is small are grains, and every fire is a lamp for what stands round it. The wounds of a craft that flies on burn here too.
import {along,cross3,dot3,len3,mix,smooth,unit} from '../base/maths.js';
import {level} from '../base/detail.js';
import {craftHurt} from './broken.js';
import {clamp} from '../page/observatory.js';
import {PUFFS,STREAMS} from './burning.glsl.js';
import {model} from './model.js';
import {onWreck} from './wreckage.js';
import {burst} from '../render/grains.js';
import {lamp} from '../render/lamps.js';
import {throwWater} from '../sea/drops.js';
import {ears} from '../sound/hearing.js';
import {surfaceAt} from '../world/ground.js';
import {flowAt,winds} from '../world/winds.js';

const R=Math.random,any=x=>x*(2*R()-1);
export const burning={on:false,sun:1,puffs:[],brands:[],streams:[],pools:[],wounds:[],dust:null,rise:0,light:0,batches:0};
const Q=burning,breeze=[0,0,0,0];
export function clearFire(){Q.puffs.length=Q.brands.length=Q.streams.length=Q.pools.length=0;Q.dust=null;Q.on=false;Q.light=0;if(Q.gust){const i=winds.blasts.indexOf(Q.gust);if(i>=0)winds.blasts.splice(i,1);Q.gust=null}}
// Into the half of the ball that looks away from the ground.
const off=(n,k=0)=>{const d=unit([any(1),any(1),any(1)]),s=dot3(d,n);return unit(along(d,n,(s<0?-2*s:0)+k))};
const across=(v,n)=>along(v,n,-dot3(v,n));
// The colour of what lies on the ground: dark rock, or snow.
const cold=()=>smooth(.25,.7,ears.cold||0),soil=(k=1)=>{const c=cold();return [mix(.30,.70,c)*k,mix(.25,.75,c)*k,mix(.21,.82,c)*k]};
// Grains know the ground as heights only, and coarser than the hull does: at a steep wall they begin clear of it.
const clear=(p,n,far=1.6)=>n[1]>.6?p:along(p,n,far*(1-n[1]/.6));
// Dust near the fire is black with soot.
const sooty=(p,k)=>{let d=1e9;for(const q of Q.puffs)d=Math.min(d,Math.hypot(p[0]-q.p[0],p[1]-q.p[1],p[2]-q.p[2])-q.r);return k*mix(.22,1,smooth(1,14,d))};
// Not more orders to the card than a third of what it takes in a frame: the loudest are asked for first.
const throwOut=(kind,n,o,dt)=>{if(n<1||Q.batches>40)return;Q.batches++;burst(kind,n,o,dt)};
const many=(b,k,rate,dt)=>{const o=b.owed??={},x=(o[k]??R())+rate*dt,n=Math.floor(x);o[k]=x-n;return n};

// Melt that is thrown up: each rope is one throw whose parts go nearly the same way, some slow, some fast. from r off the middle p.
function ropes(p,v,n,count,slow,fast,r,more){
 const u=unit(cross3(n,Math.abs(n[1])<.9?[0,1,0]:[1,0,0])),w=cross3(n,u),turn=6.28*R();
 for(let i=0;i<count;i++){
  const a=turn+6.283*(i+.8*R())/count,o=along(u.map(x=>x*Math.cos(a)),w,Math.sin(a)),lean=.18+.62*R()*R()+.10*R(),f=mix(slow,fast,R()*R()*(1.3-lean)),k=f/fast;
  throwOut('spark',(46+90*k)*more*Math.sqrt(r/2.4),{p:along(p,o,r*(.5+.6*R())),v,way:unit(along(n,o,lean)),spread:.0015+.004*R(),fast:[.22*f,f],jitter:.5,r:.10+.16*k,size:[.035+.02*r*k,.10+.045*r*k],life:[1.2+.02*f,1.9+.075*f],heat:[.38,.60]});
 }
}

// --- The blow itself -----------------------------------------------------------------------
export function blowUp(C){
 const n=C.n,E=clamp(C.force/310,.4,1.15),s=len3(C.v)||1,vt=across(C.v,n),g=len3(vt)/s,p=C.p,more=[.5,.75,1,1.25][level('smoke')];
 clearFire();Q.on=true;Q.seed=R()*9;C.E=E;C.g=g;Q.at=[...p];Q.way=[...n];
 if(C.on==='sea'){
  // It opens a hole in the water. The rim of that goes up as a crown, higher and farther where the thing was going, and when the hole
  // falls shut a column stands up out of its middle. Rings and foam are the shore's (sea/wash.js). Hot engines boil what they fall into.
  const k=clamp(C.force/150,.55,1.5),a0=Math.atan2(C.v[0],C.v[2]),U=Math.min(1,Math.hypot(C.v[0],C.v[2])/200);
  for(let i=0;i<9;i++){
   const a=a0+.698*i+any(.25),d=[Math.sin(a),Math.cos(a)],on=.5+.5*Math.cos(a-a0),r=(1.5+2.5*R())*k;
   throwWater([p[0]+d[0]*r,p[1],p[2]+d[1]*r],{way:d,wide:(3.6+2.6*R())*k,up:(13+7*R()+7*on*U)*k,go:(4+5*R()+15*on*U)*k,feed:.35+.3*R(),much:1.15,size:.035+.02*R(),loose:.35+.4*R(),late:.05*R(),n:4000,mist:.12});
  }
  for(let i=0;i<3;i++){const a=6.28*R();throwWater([p[0]+any(1.6),p[1],p[2]+any(1.6)],{way:[Math.sin(a),Math.cos(a)],wide:(1.7+1.5*R())*k,up:(29-5*i+4*R())*k,go:1+2*R(),feed:.7+.4*R(),much:1.3,size:.05,loose:.2+.2*R(),late:.30+.16*i,n:5000,mist:.05})}
  throwOut('mist',150*k*more,{p,v:[C.v[0]*.10,0,C.v[2]*.10],way:n,spread:.75,fast:[2,13*k],r:5*k,shape:'disk',axis:n,size:[1.6,5],life:[2.5,7],cover:.09,tint:[.74,.81,.88],vary:.2});
  throwOut('steam',12*k,{p,way:n,spread:.7,fast:[2,9],r:3.2,size:[1,2.2],life:[1.6,4],heat:[.2,.6],cover:.20,tint:[.7,.72,.76]});return;
 }
 const lava=C.on==='lava',ice=C.on==='ice',sky=C.on==='air',white=ice?1:cold();
 // Fire. The heart of it, and tongues: the fuel flies out in jets along the rock and burns on its way, then all of it rolls up into
 // one cloud, drawn out the more the more shallow the blow was. Some of it stays low, so that the fire keeps its foot on the ground.
 // Half a ton of fuel makes a ball some forty metres across that burns for two seconds.
 const u_=unit(cross3(n,Math.abs(n[1])<.9?[0,1,0]:[1,0,0])),w_=cross3(n,u_),turn_=6.28*R(),B=1.62*E;
 for(let i=0;i<8;i++){
  // The tongues go round the whole of it in turn, none of them as long as the last.
  const heart=i<2,a=turn_+2.4*i,d=heart?off(n,.6):unit(along(along(u_.map(x=>x*Math.cos(a)),w_,Math.sin(a)),n,.12+.6*R())),low=i%3===2,f=heart?6+8*R():20+44*R();
  Q.puffs.push({p:along(along(p,n,.8),d,1.4*R()*E),v:along(along(vt.map(x=>x*(.05+.30*i/7*g)),n,(low?1:5+5*R())*B),d,f*B),r:.6,most:(heart?4.8+1.6*R():2.4+2.6*R())*B,grow:heart?5+2*R():3+2.6*R(),heat:1.38+.32*R(),cool:(.78+.44*R())*(low?.7:1)*(heart?.85:1),age:0,life:8+4*R(),lift:low?3+R():11+5*R(),jet:heart?0:4.2});
 }
 // Burning scraps that fly far, each with its own trail of flame and smoke.
 if(!lava)for(let i=0;i<8;i++){const d=off(n,.15),f=(24+50*R()*R()+12*R())*E;Q.brands.push({p:along(p,n,1.2+1.8*(1-n[1])),v:along(vt.map(x=>x*(.12+.4*R())),d,f),age:0,life:1+2.2*R(),size:.10+.17*R()})}
 // What flew off the rock keeps low and runs out over the ground all round, farther where the craft went. Down a wall it comes off and sinks.
 if(!lava&&!sky){
  const up=smooth(.3,.7,n[1]);
  Q.dust={p:[...p],n:[...n],v:vt.map(x=>x*.05),way:unit(vt),long:.45*g,out:.8,wide:mix(17,ice?25:21,up)*E,high:.4,tall:mix(8,ice?5:4.4,up)*E,age:0,dense:mix(.15,ice?.42:.34,up),tone:mix(.80,.02,white),seed:R()*9,life:ice?10:8};
 }
 // What was in the tanks burns on where it was spilled, along the way that all of it went.
 if(!lava&&!sky){
  const way=g>.05?unit(vt):[0,0,0],flat=n[1]>.5,down=unit(across([.001,-1,0],n));
  for(let i=0;i<4;i++){
   // Down a wall it runs, and burns on its way.
   const q=along(along(p,way,(i*(2.5+4*R())*g+.6)*E),unit(across([any(1),any(1),any(1)],n)),(.5+2.4*R())*E);if(flat)q[1]=surfaceAt(q[0],q[2])+.05;
   Q.pools.push({at:q,go:flat?[0,0,0]:down.map(x=>x*(1.5+4*R())),wall:!flat,fire:(.95-.13*i)*(.8+.3*R()),size:(1.5-.2*i)*(.7+.6*R())*E*(flat?1:.6),slot:60+i,heat:300,age:0,last:(flat?14+26*R():4+5*R()),pool:true});
  }
 }
 if(!winds.blasts.includes(Q.gust)){Q.gust={p:[...p],front:2,thick:7,v:34*E};winds.blasts.push(Q.gust)}
 // Grains know the ground as heights only: at a steep wall they begin clear of it.
 const from=along(p,n,mix(.3,3.2,1-smooth(.35,.8,n[1])));
 const base=vt.map(x=>x*.42),out=unit(along(C.v.map(x=>x/s*.5),n,-2*dot3(C.v,n)/s*.5+.35));
 if(lava){
  // Lava is heavy and tough: it is thrown up in ropes that go dull on their way and fall back as one, with slabs of the crust that lay
  // on it. The fuel burns on it where it was spilled.
  ropes(p,vt.map(x=>x*.13),n,16,15*E,34*E,2.4*E,more);
  throwOut('chip',420*more*E,{p,v:vt.map(x=>x*.14),way:n,spread:.6,fast:[4,30*E],r:3,shape:'disk',axis:n,size:[.05,.42],life:[2.5,6],tint:[.045,.038,.034],cover:1,vary:.4});
  throwOut('spark',500*more*E,{p,v:vt.map(x=>x*.2),way:n,spread:.6,fast:[10,60*E],r:2,size:[.012,.036],life:[.8,3],heat:[.6,1]});
  for(let i=0;i<3;i++)Q.pools.push({at:along(p,[any(1),0,any(1)],2.5*E),go:[0,0,0],fire:(.95-.18*i)*(.8+.3*R()),size:(1.6-.3*i)*(.8+.4*R())*E,slot:60+i,heat:300,age:0,last:9+9*R(),pool:true});return;
 }
 const metal=ice?.45:1,field={shape:'field',hue:1,p,r:11*E,rim:.2,spread:1,fast:[5,24],lift:3.4,jitter:.9,vary:.35};
 if(!sky&&n[1]>.4){throwOut('dust',220*more*E,{...field,land:.55,soil:[0,.4,1,.2],size:[.5,1.7],life:[.9,3.2],cover:.30});throwOut('mist',160*more*E,{...field,land:0,soil:[0,0,0,1],size:[.6,1.9],life:[1.2,3.6],cover:.26})}
 // Sparks of every kind: very many that are fine and gone at once, fewer that carry farther, and some thick drops of burning metal.
 throwOut('spark',1100*more*E*metal,{p:from,v:base,way:out,spread:.95,fast:[12,190*E],r:1.2,size:[.008,.030],life:[.12,.9],heat:[.5,1]});
 throwOut('spark',420*more*E*metal,{p:from,v:base.map(x=>x*.8),way:out,spread:1,fast:[8,120*E],r:1.6,size:[.018,.060],life:[.4,2.6],heat:[.45,1]});
 throwOut('spark',70*more*E,{p:from,v:base.map(x=>x*.6),way:out,spread:1,fast:[6,70*E],r:1.6,size:[.05,.14],life:[.9,3.4],heat:[.55,.95]});
 throwOut('ember',420*more*E,{p:from,v:base.map(x=>x*.5),way:n,spread:.8,fast:[5,38*E],r:2.4,size:[.014,.06],life:[2.5,7],heat:[.6,.95]});
 if(sky)return;
 if(ice){
  throwOut('flake',6500*more*E,{p:from,v:base,way:n,spread:.7,fast:[8,96*E],r:2.4,shape:'disk',axis:n,size:[.012,.075],life:[1.6,5.5],tint:[.74,.80,.88],cover:.9,vary:.3});
  throwOut('chip',420*more*E,{p:from,v:base,way:n,spread:.6,fast:[8,58*E],r:2,size:[.03,.17],life:[3,7],tint:[.30,.38,.47],cover:1,vary:.7});
 }else{
  // Stone goes out in streaks of dirt, dark before the fire.
  throwOut('chip',1500*more*E,{p:from,v:base.map(x=>x*.5),way:out,spread:.95,fast:[8,96*E],r:1.8,size:[.012,.075],life:[2.5,7],tint:soil(.30),cover:1,vary:.9});
  throwOut('chip',150*more*E,{p:from,v:base.map(x=>x*.4),way:n,spread:.8,fast:[6,44*E],r:2.2,size:[.05,.19],life:[3,7],tint:soil(.22),cover:1,vary:.9});
 }
}
// One wreck strikes the ground, or the hull does. e: p, n, v, slip, force, mass, heat, or size for what falls into water or lava.
export function touched(e,on){
 const f=e.force??0,n=e.n||[0,1,0];let p=e.p;
 if(on==='sea'){
  const s=clamp(e.size||1,.15,6);if(e.heat>450)throwOut('steam',4+5*s,{p,way:n,spread:.6,fast:[1,5],r:.4*s,size:[.4,.7+.4*s],life:[1.2,3],heat:[.2,.6],cover:.35,tint:[.7,.72,.76]});return;
 }
 if(on==='lava'){
  const s=clamp(e.size||1,.2,6);ropes(p,(e.v||[0,0,0]).map((x,i)=>i===1?0:x*.12),n,Math.min(7,2+Math.round(1.6*s)),3+1.5*s,6+4*s,.4*s,1);
  if(s>.6&&Q.pools.length<8)Q.pools.push({at:[...p],go:[0,0,0],fire:.35+.5*Math.min(1,.3*s),size:Math.min(1.8,.55*s),slot:64+(Q.next=(Q.next||0)+1)%40,heat:300,age:0,last:3+3*R(),pool:true});return;
 }
 p=clear(p,n);const slip=e.slip||0,v=(e.v||[0,0,0]).map(x=>x*.45),d=unit(along(unit(along(e.v||n,n,1e-3)),n,.55)),big=Math.cbrt((e.mass||10)/60);
 if(on==='ice'){
  throwOut('flake',40+900*f,{p,v,way:n,spread:.8,fast:[1.5,6+34*f],r:.3*big,size:[.008,.03+.03*f],life:[.8,2.6],tint:[.74,.80,.88],cover:.85,vary:.3});
  throwOut('mist',(3+30*f)*clamp(big,.3,1.6),{p,v,way:n,spread:1,fast:[1.5,6+20*f],jitter:1.5,r:.7*big,size:[.2,.35+1.2*f*Math.min(1,big)],life:[.6,2.6],cover:.20,tint:[.70,.76,.84],vary:.3});
  if(slip>40&&e.heat!==undefined)throwOut('spark',14*f*slip/60,{p,v,way:d,spread:.3,fast:[2,.2*slip],size:[.006,.016],life:[.15,.6],heat:[.6,.95]});return;
 }
 throwOut('dust',(3+44*f)*clamp(big,.3,1.6),{p,v:v.map(x=>x*.6),way:n,spread:1,fast:[1.5,6+20*f],jitter:1.5,r:.8*big,size:[.2,.35+1.5*f*Math.min(1,big)],life:[.6,2.8],cover:.13,tint:soil(sooty(p,.7)),vary:.4});
 throwOut('chip',3+34*f,{p,v,way:n,spread:.9,fast:[1.5,5+24*f],r:.3*big,size:[.008,.03+.07*f],life:[1.4,4],tint:soil(.55),cover:1,vary:.6});
 if(slip+60*f>12)throwOut('spark',(16+150*f)*clamp((slip+40*f)/60,.1,1.6),{p,v,way:d,spread:.42,fast:[2,6+.35*slip],r:.12*big,size:[.006,.022],life:[.15,1.3],heat:[.65,1]});
}
// It scrapes along without a break. o: p and was, n, v, slide (m/s), force 0..1.
export function grind(o,on,dt){
 o.p=clear(o.p,o.n,1);o.was=clear(o.was,o.n,1);const k=clamp(o.slide/70,.08,1.8)*(.35+.65*o.force),v=o.v.map(x=>x*.62),d=unit(along(unit(o.v),o.n,.42)),B=Q.grind??={};
 if(on==='ice'){
  throwOut('flake',many(B,'a',1500*k,dt),{p:o.p,was:o.was,v,way:unit(along(o.n,d,.8)),spread:.35,fast:[1,5+.16*o.slide],r:.16,size:[.006,.030],life:[.4,1.7],tint:[.74,.80,.88],cover:.8},dt);
  throwOut('mist',many(B,'b',34*k,dt),{p:o.p,was:o.was,v:v.map(x=>x*.5),way:o.n,spread:.6,fast:[.5,4],r:.2,size:[.18,.7],life:[.5,1.9],cover:.28,tint:[.78,.83,.90]},dt);
  throwOut('spark',many(B,'c',90*k,dt),{p:o.p,was:o.was,v,way:d,spread:.12,fast:[1,.2*o.slide],size:[.005,.012],life:[.12,.5],heat:[.6,.95]},dt);return;
 }
 throwOut('spark',many(B,'c',1500*k,dt),{p:o.p,was:o.was,v,way:d,spread:.16,fast:[1,4+.30*o.slide],r:.10,size:[.005,.018],life:[.12,1.15],heat:[.66,1]},dt);
 throwOut('spark',many(B,'d',70*k,dt),{p:o.p,was:o.was,v:v.map(x=>x*.8),way:o.n,spread:.7,fast:[2,17],r:.10,size:[.012,.030],life:[.5,1.9],heat:[.8,1]},dt);
 throwOut('dust',many(B,'b',(24+1.2*o.slide)*k,dt),{p:o.p,was:o.was,v:v.map(x=>x*.55),way:o.n,spread:.6,fast:[.5,5],r:.25,size:[.2,.9],life:[.5,2.1],cover:.17,tint:soil(.85),vary:.25},dt);
 const f=.75+.25*Math.sin(Q.rise*61)*Math.sin(Q.rise*37.7);if(k>.1)lamp(along(o.p,o.n,.25),[16*k*f,8.2*k*f,2.6*k*f],.2,34);
}

// --- One frame of it --------------------------------------------------------------------------
const pull=[0,0,0],foot=q=>.35+.42*Math.min(2.4,q.size); // how wide its fire is
export function burnFrame(dt,bodies,C,c){
 Q.batches=0;Q.rise+=dt;Q.on=true;const eye=c.eye,t=Q.rise,more=[.5,.8,1,1][level('smoke')];
 // The front of the pressure runs out over the ground.
 if(Q.gust){const g=Q.gust;g.front+=dt*Math.max(20,150-90*g.front/60);g.v*=Math.exp(-dt*3.4);if(g.v<.4||g.front>130){const i=winds.blasts.indexOf(g);if(i>=0)winds.blasts.splice(i,1);Q.gust=null}}
 if(Q.gust&&C&&C.n[1]>.35&&(C.on==='rock'||C.on==='ice')&&Q.gust.front<90){
  const g=Q.gust,ice=C.on==='ice',k=1-g.front/95;
  // It lifts what lies loose there: ash, dust, powder snow, in the colour of the ground. The card looks for it.
  const o={shape:'field',hue:1,p:C.p,r:g.front,rim:.9,spread:1,fast:[4+10*k,10+26*k],lift:1+2.5*k,jitter:.8,vary:.3,size:[.35,.9+.9*k],life:[.5,2.1]};
  throwOut('dust',many(g,'a',(720+1200*k)*more,dt),{...o,land:.35,soil:[0,.3,1,.2],cover:.24*k+.05},dt);if(cold()>.05||ice)throwOut('mist',many(g,'b',(480+840*k)*more,dt),{...o,land:0,soil:[0,0,0,1],cover:.20*k+.04},dt);
 }
 const bright=pull;bright.fill(0);let hot=0;
 for(let k=Q.puffs.length-1;k>=0;k--){
  const q=Q.puffs[k];q.age+=dt;if(q.age>q.life){Q.puffs.splice(k,1);continue}
  q.r=q.most*(1-Math.exp(-q.grow*q.age))+1.4*q.age+.4;q.warm=q.heat*Math.exp(-q.cool*q.age);
  const w=flowAt(q.p,breeze),drag=1.9/Math.sqrt(1+q.r*.12)+(q.jet||0)*Math.exp(-q.age*5),k1=Math.exp(-drag*dt),lift=q.lift*(.22+.78*Math.min(1,q.warm));for(let i=0;i<3;i++)q.v[i]=w[i]+(q.v[i]-w[i])*k1;q.v[1]+=lift*dt;
  for(let i=0;i<3;i++)q.p[i]+=q.v[i]*dt;const g=surfaceAt(q.p[0],q.p[2])+.45*q.r,N=Q.way;if(!N||N[1]>.6){if(q.p[1]<g)q.p[1]+=(g-q.p[1])*(1-Math.exp(-8*dt))}
  // At a steep wall it rolls off the rock, not up out of it.
  else{const h=dot3(along(q.p,Q.at,-1),N)-.7*q.r;if(h<0)q.p=along(q.p,N,-h*(1-Math.exp(-7*dt)))}
  const h=Math.min(1.7,q.warm)**4.2*q.r*q.r;hot+=h;for(let i=0;i<3;i++)bright[i]+=q.p[i]*h;
 }
 for(let k=Q.brands.length-1;k>=0;k--){
  const b=Q.brands[k];b.age+=dt;const a=1-b.age/b.life;if(a<=0){Q.brands.splice(k,1);continue}
  const was=[...b.p],h=Math.exp(-.3*dt);for(let i=0;i<3;i++){b.v[i]*=h;b.p[i]+=b.v[i]*dt}b.v[1]-=11*dt;
  const g=surfaceAt(b.p[0],b.p[2])+.05;if(b.p[1]<g){b.p[1]=g;b.v=b.v.map(x=>x*.4);b.v[1]=Math.abs(b.v[1])*.6}
  const U=len3(b.v),z=b.size;
  // Its head glows, and what comes off it goes out behind it.
  throwOut('spark',many(b,'f',(60+1.2*U)*Math.min(1,1.5*a)*more,dt),{p:b.p,was,v:b.v.map(x=>x*.9),way:[0,1,0],spread:1,fast:[.2,.06*U+1],r:.4*z,size:[.12*z,.5*z],life:[.05,.32],heat:[.6,.98]},dt);
  throwOut('smoke',many(b,'s',(6+2.2*U)*Math.min(1,2*a)*more,dt),{p:b.p,was,v:b.v.map(x=>x*.12),way:[0,1,0],spread:1,fast:[.2,1.6],r:1.4*z,size:[1.2*z,4.6*z],life:[1,3.4],heat:[0,.10],cover:.20,tint:[.034,.031,.029],vary:.4},dt);
 }
 if(Q.dust){const d=Q.dust,t=d.age+=dt;if(t>d.life)Q.dust=null;else{
  d.out=d.wide*(1-Math.exp(-4.2*t))+1.1*t+.8;d.high=d.tall*(1-Math.exp(-4*t))+.7*t+.4;
  const w=flowAt(d.p,breeze),a=smooth(.4,4,t)*.6,k1=Math.exp(-1.6*dt);for(let i=0;i<3;i++){const x=w[i]*a*(i===1?.2:1);d.v[i]=x+(d.v[i]-x)*k1;d.p[i]+=d.v[i]*dt}
  if(d.n[1]>.5)d.p[1]+=(surfaceAt(d.p[0],d.p[2])-d.p[1])*(1-Math.exp(-6*dt));else d.v[1]-=3.4*dt;
 }}
 if(C&&C.t<9){
  // The flash, then the light of the ball of fire, which flickers as it rolls.
  const f=Math.exp(-C.t*26)*3600*(C.on==='sea'?.12:1)*C.E,b=C.on==='sea'?0:hot*(.9+2*Math.exp(-1.6*C.t))*(.86+.14*Math.sin(t*23+1)*Math.sin(t*13.7));
  const p=hot>.01?bright.map(x=>x/hot):along(C.p,C.n,2.5);Q.light=f+b;
  if(f+b>1)lamp(p[0]===p[0]?p:C.p,[f+b,f*.70+b*.27,f*.40+b*.05],clamp(Math.sqrt(hot)*.45,1.5,14),520);
 }else Q.light=0;
 // The wrecks: what flies or slides, what burns, what is only hot.
 let lamps=0;const list=[...bodies,...Q.pools].sort((a,b)=>b.fire*b.size-a.fire*a.size);
 for(const b of list){
  const d=Math.hypot(b.at[0]-eye[0],b.at[1]-eye[1],b.at[2]-eye[2]);if(d>1400)continue;
  const U=len3(b.go),far=1/(1+(d/160)**2),was=b.old||b.at,dry=!b.wet;b.old=[...b.at];
  if(dry&&b.down>0&&b.rub>5&&d<700){
   const k=clamp(b.rub/60,.05,1.6)*Math.min(1.6,Math.sqrt(b.mass/70))*(.3+.7*far)*more,g=surfaceAt(b.at[0],b.at[2]),p=[b.at[0],Math.max(g,b.at[1]-b.size*.8)+.05,b.at[2]],w=[was[0],p[1],was[2]],v=b.go.map(x=>x*.6),r=Math.min(.9,b.size*.45);
   if(b.on==='ice'){
    throwOut('flake',many(b,'a',900*k,dt),{p,was:w,v,way:[0,1,0],spread:.7,fast:[1,3+.13*b.rub],r,shape:'disk',size:[.008,.035],life:[.5,1.9],tint:[.74,.80,.88],cover:.8},dt);
    throwOut('mist',many(b,'b',22*k,dt),{p,was:w,v:v.map(x=>x*.6),way:[0,1,0],spread:.8,fast:[.5,4],r,shape:'disk',size:[.25,1.0],life:[.7,2.6],cover:.30,tint:[.78,.83,.90]},dt);
   }else{
    throwOut('dust',many(b,'b',(20+1.5*U)*k,dt),{p,was:w,v:v.map(x=>x*.55),way:[0,1,0],spread:.8,fast:[.5,4.5],jitter:1.5,r,shape:'disk',size:[.35,1.3],life:[.8,3],cover:.16,tint:soil(sooty(p,.85)),vary:.25},dt);
    throwOut('spark',many(b,'c',190*k,dt),{p,was:w,v:b.go.map(x=>x*.72),way:[0,1,0],spread:.6,fast:[1,3+.20*b.rub],r:r*.5,size:[.005,.016],life:[.10,.75],heat:[.62,1]},dt);
   }
  }
  if(b.fire>.03){
   b.fire*=Math.exp(-dt/(b.wet?1.2:b.pool?b.last:46));if(b.pool){b.age+=dt;if(b.wall)for(let i=0;i<3;i++){b.at[i]+=b.go[i]*dt;b.go[i]*=Math.exp(-.25*dt)}}
   const p=b.pool?[...b.at]:onWreck(b,model.pieces[b.root]?.at||b.mid),s=Math.min(1.7,b.size),k=Math.sqrt(b.fire),flick=.72+.28*Math.sin(t*(9+b.slot%5)+b.slot*2)*Math.sin(t*(15.3+b.slot%3));
   if(!b.wall)p[1]=Math.max(p[1],surfaceAt(p[0],p[2])+.15);
   // The greatest fires have a body in the march of all smoke. The others are too small or too many for that.
   if(!b.stream&&dry&&b.fire>.10&&d<1100&&Q.streams.length<STREAMS){b.stream={way:[0,.5,0],wind:null,time:0,run:3.6*R(),wide:foot(b),more:.235,long:1,seen:0,smoke:0};Q.streams.push(b)}
   if(d<900&&dry){
    if(!b.stream&&U<9)throwOut('flame',many(b,'f',(16+18*b.fire)*k*(.35+.65*far)*more,dt),{p,was:b.flame||p,v:b.go.map(x=>x*.72),way:[0,1,0],spread:.55,fast:[.6,2.6],r:.35*s,size:[.12*s+.06,.44*s+.12],life:[.22,.75],heat:[.42,.80],cover:.46,tint:[.05,.045,.04]},dt);
    throwOut('ember',many(b,'e',15*k*far,dt),{p,was:b.flame||p,v:b.go.map(x=>x*.6),way:[0,1,0],spread:.5,fast:[.5,4],r:.4*s,size:[.006,.016],life:[1.2,4.5],heat:[.55,.9]},dt);
    // What it leaves behind on its way hangs in the air when the piece is long gone.
    // Soot, not coals: grains that glowed there would stand as a string of beads.
    if(U>7)throwOut('smoke',many(b,'s',Math.max(24,1.5*U)*k*(.4+.6*far)*more,dt),{p,was:b.flame||p,v:b.go.map(x=>x*.30),way:[0,1,0],spread:1,fast:[.3,2.2],r:.55*s,size:[.40*s+.14,1.15*s+.35],life:[1.4,4.6],heat:[0,.10],cover:.24,tint:[.034,.031,.029],vary:.4},dt);
   }
   b.flame=p;b.lit=k*flick;
   if(lamps<4&&b.fire>.05&&d<600){lamps++;const w=11*foot(b)**2*k*flick*(b.wet?.3:1);lamp([p[0],p[1]+.5*s,p[2]],[w,w*.40,w*.085],.35*s,95)}
  }else if(b.heat>430&&dry&&d<250&&b.size>.25){
   throwOut('smoke',many(b,'s',5*far*smooth(430,800,b.heat),dt),{p:b.at,v:b.go.map(x=>x*.4),way:[0,1,0],spread:.8,fast:[.1,.7],r:.4*b.size,size:[.12,.34],life:[1,2.8],heat:[0,.10],cover:.20,tint:[.10,.10,.105]},dt);
  }
  if(b.wet==='lava'&&b.wetFor<11&&d<700){
   throwOut('smoke',many(b,'s',8*Math.min(1.4,b.size),dt),{p:[b.at[0],surfaceAt(b.at[0],b.at[2])+.5,b.at[2]],way:[0,1,0],spread:.3,fast:[.5,2],r:.7*b.size,size:[.5,1.4],life:[1.5,4],heat:[.04,.20],cover:.30,tint:[.032,.029,.027]},dt);
  }
 }
 drawOut(dt,list);
 for(let k=Q.pools.length-1;k>=0;k--)if(Q.pools[k].fire<.035)Q.pools.splice(k,1);
 if(!Q.puffs.length&&!Q.brands.length&&!Q.dust&&!Q.streams.length&&!Q.pools.length&&!bodies.length)Q.on=false;
}
// The gas that a fire gives off is left behind by what flies, rises over what lies, and the wind has it in the end. way: from the
// fire to where its smoke is gone; it grows as fast as the smoke goes and follows a turn within a moment.
function drawOut(dt,list){
 const S=Q.streams;
 for(let k=S.length-1;k>=0;k--){
  const b=S[k],x=b.stream,alive=!b.wet&&b.fire>.05&&list.includes(b);x.seen=clamp(x.seen+(alive?dt*4:-dt*2.2),0,1);if(x.seen<=0){b.stream=null;S.splice(k,1);continue}
  if(!b.flame)continue;const p=b.flame,U=len3(b.go),fast=smooth(8,50,U),go=smooth(3,16,U),f=flowAt([p[0],p[1]+12*(1-go),p[2]],breeze),a=1-Math.exp(-1.2*dt),w=x.wind??=[f[0],f[1],f[2]];for(let i=0;i<3;i++)w[i]+=(f[i]-w[i])*a;
  // The seconds that its smoke can be seen: long over what lies, a blink behind what flies.
  x.time=Math.min(x.time+1.13*dt,mix(9.3,.30,go));if(x.time>mix(9.3,.30,go))x.time+=(mix(9.3,.30,go)-x.time)*(1-Math.exp(-5*dt));
  const to=[w[0]-.8*b.go[0],7.5,w[2]-.8*b.go[2]].map((v,i)=>(v-(i===1?.8*b.go[1]*go:0))*x.time),l=len3(to),least=2.2*foot(b),most=mix(75,24,go),turn=1-Math.exp(-(2+6*go)*dt);
  for(let i=0;i<3;i++)x.way[i]+=(to[i]*Math.min(most,l)/Math.max(l,1e-3)-x.way[i])*turn;
  if(len3(x.way)<least){const u=unit(x.way);for(let i=0;i<3;i++)x.way[i]=u[i]*least+(i===1?.01:0)}
  const wide=foot(b)*mix(1,.72,fast);x.wide+=(wide-x.wide)*turn;x.more+=(mix(.235,.10,fast)-x.more)*turn;x.long+=(clamp(.085*U/(3.6*wide),1,2.8)-x.long)*turn;
  x.run=(x.run+(1.05+.10*U)*dt)%3.6;x.smoke+=((go>.5?.9:smooth(0,1.6,b.age||0))-x.smoke)*(1-Math.exp(-(1.3+3*go)*dt));
 }
}
// --- Wounds of the craft that flies on -------------------------------------------------------------
// What was torn off leaves a stump that spits sparks, burns where there was fuel in it and draws its smoke behind it, until it has
// burnt itself out. on: the piece it sat on, where: its seat, both as the file has them. An engine that has gone out smokes too.
export function wound(on,where,system,mass){
 const L=Q.wounds,engine=/^engine/.test(system),wing=system==='steer',big=clamp(Math.sqrt(mass/300),.08,1.4);
 // A small plate only sparks. Several wounds at one place are one, the greater.
 const w={on,at:[...where],system,big,fire:engine?.55+.35*big:wing?.30*big:.10*big,heat:1,age:0,life:(engine?16:wing?11:3.5)*(.8+.4*R())+6*big,mist:system==='cool'||system==='lift'?1:0,seed:R()*9};
 const near=L.find(o=>len3([o.at[0]-w.at[0],o.at[1]-w.at[1],o.at[2]-w.at[2]])<.8);
 if(near){if(near.big*(1-near.age/near.life)<w.big)Object.assign(near,w,{owed:near.owed,was:near.was,path:near.path,late:near.late});else near.age*=.7}else{L.push(w);if(L.length>6)L.splice(L.reduce((k,o,i)=>o.big*(1-o.age/o.life)<L[k].big*(1-L[k].age/L[k].life)?i:k,0),1)}
}
export function clearWounds(system){for(let i=Q.wounds.length-1;i>=0;i--)if(!system||Q.wounds[i].system===system)Q.wounds.splice(i,1)}
export function woundsBurn(dt,q,c){
 const [X,Y,Z]=q.axes,U=c.speed,more=[.5,.75,1,1][level('smoke')],air=clamp(c.rho*1.2,0,1),t=Q.on?Q.rise:Q.rise+=dt;if(!Q.on)Q.batches=0;let lamps=0;
 for(let k=Q.wounds.length-1;k>=0;k--){
  const w=Q.wounds[k];w.age+=dt;if(w.age>w.life||w.on>=0&&craftHurt.has&&!craftHurt.has(w.on)){Q.wounds.splice(k,1);continue}
  const e=w.on>=0&&craftHurt.hold?craftHurt.hold(w.on,w.at).at:w.at,p=along(along(along(q.p,X,e[0]),Y,e[1]),Z,e[2]),was=w.was&&len3(along(p,w.was,-1))<60+U*dt*2?w.was:p,v=c.v;
  // Wild at first, then it dies down; it comes back a little now and then.
  const a=1-w.age/w.life,b=w.big,gust=.70+.30*Math.sin(t*3.1+w.seed)*Math.sin(t*7.7+w.seed*2),hot=Math.exp(-w.age*.9),fire=w.fire*Math.min(1,1.5*a)*gust*smooth(.02,.25,air),s=.22+.5*b;
  const spit=(26*b+240*b*hot)*a*gust;throwOut('spark',many(w,'c',spit*more,dt),{p,was,v:v.map(x=>x*.80),way:Z.map(x=>-x),spread:.55,fast:[2,16+.10*U],r:.12*s,size:[.004,.013],life:[.10,.75],heat:[.66,1]},dt);
  if(fire>.05){
   // The wind of the flight draws the flame out and thins it.
   const long=clamp(U/90,.15,1.6);
   throwOut('flame',many(w,'f',(44+130*long)*Math.sqrt(fire)*more,dt),{p,was,v:v.map(x=>x*mix(.97,.86,Math.min(1,long))),way:Y,spread:.8,fast:[.2,1.5],r:.20*s,size:[.12*s+.04,.40*s+.07],life:[.08,.30],heat:[.50,.88],cover:.40,tint:[.05,.045,.04]},dt);
   if(lamps<2&&fire>.12){lamps++;const l=1.8*fire*(.7+.3*Math.sin(t*31+w.seed)*Math.sin(t*19.3));lamp(along(p,Z,-1.1),[l,l*.40,l*.085],.5,24)}
  }
  // Smoke is left where it was made: a trail that hangs in the air and drifts off with it. It takes a moment until it is dense, or it would
  // hide the craft from whoever flies right behind it.
  const soot=(w.system.startsWith('engine')?1:.35*b+.1)*a*air,o={v:v.map(x=>x*.10),way:Y,spread:1,tint:w.mist?[.52,.55,.60]:[.055,.050,.047],vary:.5};
  throwOut('smoke',many(w,'n',(12+.8*U)*soot*more,dt),{...o,p,was,fast:[.2,1.3],r:.16*s,size:[.18*s+.05,.5*s+.2],life:[.25,.7],heat:[0,.12*fire],cover:.12},dt);
  const T=t-Math.min(.45,8/Math.max(U,1)),L=w.path??=[];L.push([...p,t]);while(L.length>2&&L[1][3]<=T)L.shift();
  if(L[0][3]<=T&&L[1]){
   const k=clamp((T-L[0][3])/Math.max(1e-4,L[1][3]-L[0][3]),0,1),e=[0,1,2].map(i=>mix(L[0][i],L[1][i],k)),from=w.late&&len3(along(e,w.late,-1))<60+U*dt*2?w.late:e;w.late=e;
   throwOut('smoke',many(w,'s',(34+4*U)*soot*more,dt),{...o,p:e,was:from,fast:[.3,1.8],r:.30*s,size:[.32*s+.1,(.6+.9*b)*s+.5],life:[1.6,5],heat:[0,.05*fire],cover:.36*(.4+.6*soot)},dt);
  }
  w.was=p;
 }
}

// What the ear gets of it: the fires, by how far off they are.
export function fireSounds(h){
 if(!Q.on)return;for(const b of Q.streams)if(b.flame)h.near.push({id:'wreck'+b.slot,cue:'fire',p:b.flame,v:b.go,size:b.size,level:Math.sqrt(b.fire)*b.stream.seen});
}

// --- In the march of all smoke, burning.glsl.js says what it looks like ------------------------------
const V={wreckPuff:new Float32Array(4*PUFFS),wreckLook:new Float32Array(4*PUFFS),wreckGo:new Float32Array(4*PUFFS),wreckHeart:[0,0,0,0],wreckTurn:[0,0,0,0],wreckBase:new Float32Array(4*STREAMS),wreckLean:new Float32Array(4*STREAMS),wreckTail:new Float32Array(4*STREAMS),wreckMid:[0,0,0,0],wreckRun:[0,0,0,0],wreckWay:[0,1,0,0],wreckTime:[0,0,0,0]};
export function fireBounds(c){
 if(!Q.on)return null;const eye=c.eye;let a=null,b=null;
 if(Q.puffs.length||Q.dust){
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],put=(p,r,down=r)=>{for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]-(i===1?down:r));hi[i]=Math.max(hi[i],p[i]+r)}};
  let w=0;for(const q of Q.puffs)w+=q.r*1.15/Q.puffs.length;for(const q of Q.puffs)put(q.p,q.r+.92*w);if(Q.dust){const d=Q.dust,n=d.n,r=1.38*d.out*(1+d.long)+.3*d.high;for(let i=0;i<3;i++){const e=r*Math.sqrt(Math.max(0,1-n[i]*n[i]))+1.9*d.high*Math.abs(n[i]);lo[i]=Math.min(lo[i],d.p[i]-e);hi[i]=Math.max(hi[i],d.p[i]+e)}}
  if(Math.hypot((lo[0]+hi[0])/2-eye[0],(lo[2]+hi[2])/2-eye[2])<9000)a={lo,hi};
 }
 if(Q.streams.length){
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
  for(const q of Q.streams){if(!q.flame)continue;const p=q.flame,{way:w,wide,more}=q.stream,L=len3(w),R=(wide+more*L)*1.38+.12*Math.hypot(w[0],w[2])*clamp(1.6*w[1]/L,0,1);for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],p[i]-1.5*wide,p[i]+w[i]-R);hi[i]=Math.max(hi[i],p[i]+1.5*wide,p[i]+w[i]+R)}}
  if(lo[0]<hi[0])b={lo,hi};
 }
 return a||b?[a,b]:null;
}
let told=[-1,0,0];
export function fireVars(c){
 const e=c.eye;if(told[0]===Q.rise&&told[1]===e[0]&&told[2]===e[2]&&Q.on)return V;told=[Q.rise,e[0],e[2]]; // asked for many times in one frame
 for(const k of ['wreckPuff','wreckLook','wreckGo','wreckBase','wreckLean','wreckTail'])V[k].fill(0);
 // The middle of all the fire and how wide its balls are: the lumps are measured in that.
 let m=0,w=0;const at=[0,0,0],n=Math.min(PUFFS,Q.puffs.length);for(let i=0;i<n;i++){const q=Q.puffs[i],k=q.r*q.r*q.r;m+=k;w+=q.r;for(let j=0;j<3;j++)at[j]+=q.p[j]*k}
 V.wreckHeart=n?[at[0]/m-e[0],at[1]/m,at[2]/m-e[2],1.15*w/n]:[0,0,0,0];let out=0;if(n){const W=1.15*w/n;for(let i=0;i<n;i++){const q=Q.puffs[i];out=Math.max(out,Math.hypot(q.p[0]-at[0]/m,q.p[1]-at[1]/m,q.p[2]-at[2]/m)/W+q.r/W+.75)}}
 V.wreckTurn=[Q.seed||0,3.1+.10*(Q.puffs[0]?.age||0),out,Q.sun];
 for(let i=0;i<n;i++){
  const q=Q.puffs[i],o=4*i,a=1-smooth(.55,1,q.age/q.life),P=V.wreckPuff,L=V.wreckLook,G=V.wreckGo;P[o]=q.p[0]-e[0];P[o+1]=q.p[1];P[o+2]=q.p[2]-e[2];P[o+3]=q.r;
  L[o]=q.warm;L[o+1]=1.15*Math.min(1,1.5*(q.most/q.r)**2)*a;L[o+2]=smooth(.5,4.5,q.age);G[o]=q.v[0];G[o+1]=q.v[1];G[o+2]=q.v[2];
 }
 const d=Q.dust,N=Q.way||[0,1,0],at_=Q.at||[0,0,0];let much=0;V.wreckRun=[0,0,0,0];
 if(d){
  V.wreckMid=[d.p[0]-e[0],d.p[1],d.p[2]-e[2],d.out];V.wreckRun=[...d.way.map(x=>x*d.long),d.high];
  much=d.dense*(1-Math.exp(-14*d.age))*Math.exp(-d.age/2.6)*(1-smooth(.6,1,d.age/d.life));
 }
 V.wreckWay=[...N,much];V.wreckTime=[d?d.tone:0,d?d.seed:0,(at_[0]-e[0])*N[0]+at_[1]*N[1]+(at_[2]-e[2])*N[2],d?smooth(.2,4,d.age):0];
 Q.streams.forEach((q,i)=>{if(!q.flame)return;const o=4*i,p=q.flame,x=q.stream,k=Math.sqrt(q.fire)*x.seen;V.wreckBase.set([p[0]-e[0],p[1],p[2]-e[2],x.wide],o);V.wreckLean.set([...x.way,.85*k*x.smoke],o);V.wreckTail.set([x.run,x.more,x.long,k],o)});
 return V;
}

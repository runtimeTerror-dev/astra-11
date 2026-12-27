// The clock of the volcanoes. Most of them only breathe, some run, and now and then one within reach explodes: first the ground trembles,
// then there is light without a sound, a dome of fog and a column that climbs, and the blow arrives when it has come the way.
// volcano.start(id,kind,t) sets one going, t seconds after its flash (before it, if t is negative). What it does at a moment is in eruption.js.
import {mix,smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {NOX_Z,LAST,RP} from '../base/planet.js';
import {part} from '../base/detail.js';
import {F} from '../render/targets.js';
import {air} from '../render/draw.js';
import {burst,source} from '../render/grains.js';
import {lamp} from '../render/lamps.js';
import {craft,lost,view} from '../fly/state.js';
import {cloudDeck} from '../sky/clouds.js';
import {vapour,windAt} from '../sky/vapour.js';
import {boltNow,bolts} from './bolts.js';
import {column} from './column.js';
import {country} from './country.js';
import {current} from './current.js';
import {flows} from './flows.js';
import {heap,sweepAway} from './heap.js';
import {boltAt,columnOf,columnVars,frontAt,glowAt,strong,sweepOf} from './eruption.js';
import {ashFall,crumble,plumeAsh,signs,spit,tremble} from './signs.js';
import {freeSites,siteJobs,siteNow,siteOf,siteStep,ventOf} from './site.js';
import {winds} from './winds.js';

const SOUND=340,BEFORE=90; // metres a second; seconds of trembling before a blast
// ash: how much of it there is where the craft is, 0 to 1.
export const volcano={ash:0,clock:0,on:[],wait:150,auto:true,start,stop,at:lifeAt,near:nearTo};
// How each of them is. The five that one meets have a face of their own, the others go by their measures. rest: what it does between two blasts,
// 'spit' a bang every half minute, 'dome' a plug that crumbles; one with kind 'run' has its lake thrown up and its streams.
const FACES={
 2:{kind:'blast',vent:180,rise:1500,roof:8200},
 0:{kind:'run',vent:230,rise:1700,roof:9000},
 25:{kind:'blast',vent:150,rise:1250,roof:6800,rest:'spit'},
 36:{kind:'blast',vent:300,rise:2100,roof:10500,rest:'dome'},
 44:{kind:'run',vent:220,rise:1600,roof:8600},
};
const luck=(a,b)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x)};
export function faceOf(id){
 const v=country.vents[id];if(!v)return null;
 return {kind:luck(id,1)<.33?'run':'breathe',vent:Math.min(330,Math.max(60,v.rim*.42)),rise:1100+900*luck(id,2),roof:6500+3500*luck(id,3),...FACES[id]};
}
// Before the still views the sky stays as it is.
const EYES=[[0,NOX_Z],LAST];
const farOf=(v,p)=>Math.hypot(v.x-p[0],v.z-p[2]);
export const inTheWay=(x,z)=>EYES.some(([a,b])=>Math.abs(Math.atan2(x-a,z-b))<.95&&Math.hypot(x-a,z-b)<75000);
// kinds: 'blast' a column, 'fall' a column that falls back on itself, 'run' a fountain. Gives back what it has set going.
function start(id,kind='blast',t=0){
 if(!country.vents[id])return null;stop(id);
 const s=siteNow(id);if(!s)return null;const v=s.v;
 const f=faceOf(id),big=kind==='blast'||kind==='fall';
 // One column at a time.
 if(big)for(const o of [...volcano.on])if(o.big)stop(o.id);
 const o={id,kind,big,t,v,p:s.p,site:s,face:f,q:strong({...f,vent:f.vent,falls:kind==='fall'?1:0}),vars:columnVars(),told:t>0?{flash:true,blow:SOUND*t>Math.hypot(...[0,1,2].map(i=>craft.p[i]-s.p[i]))}:{},seed:id*7.3+Math.floor(volcano.clock),sweep:new Float32Array(4),sources:[]};
 volcano.on.push(o);if(o.q.falls)current.start(o,f.fall);return o;
}
function stop(id){for(const o of [...volcano.on])if(id===undefined||o.id===id){for(const s of o.sources)s.end();if(o.plume)vapour.more.splice(vapour.more.indexOf(o.plume),vapour.more.includes(o.plume)?1:0);if(o.flow){o.flow.surge=0;if(!awake().includes(o.id))o.flow.dying=true}for(const e of [o.hot,o.cold])if(winds.vents.includes(e))winds.vents.splice(winds.vents.indexOf(e),1);if(o.big){cloudDeck.torn=[0,0,1,0];if(current.on?.o===o)current.stop()}if(o.blast)winds.blasts.splice(winds.blasts.indexOf(o.blast),winds.blasts.includes(o.blast)?1:0);hush(o,0);volcano.on.splice(volcano.on.indexOf(o),1)}}
// glow of the crater, 1 a strong one; column, how high it is; flow, how fast lava leaves it; shake, how the ground trembles.
function lifeAt(id,t){
 const o=volcano.on.find(o=>o.id===id),f=faceOf(id);if(!f)return null;const T=t??o?.t,run=f.kind==='run'?.6:.15;
 if(T===undefined)return {glow:run*.5,column:0,flow:run,shake:0};
 const q=o?.q||strong(f),far=q.empty+300;
 return {glow:Math.max(run*.5,smooth(-6,0,T)*(T<0?1:glowAt(q,T))),column:T>0&&T<far?Math.min(frontAt(q,T),q.roof*1.2):0,flow:Math.max(run,smooth(0,60,T)*(1-smooth(q.empty,q.empty+600,T))),shake:T<0?smooth(-BEFORE,-4,T)**2:.9*Math.exp(-T/60)*(1-smooth(q.empty,q.empty+60,T))};
}
function nearTo(p,r=60000){let best=null,far=r;country.vents.forEach((_,id)=>{const v=ventOf(id),d=farOf(v,p);if(d<far){far=d;best={id,v,far:d}}});return best}
// The quiet plume over its lake makes way while the great one stands.
function hush(o,k){for(const e of vapour.vents)if(Math.hypot(e.p[0]-o.v.x,e.p[2]-o.v.z)<o.v.rim*1.2)e.hush=k}
// Those that always run: their streams lie there, and the lake throws up lava, as long as one is near. None as long as the planet is not laid out yet.
let run=null,look=0;const clearOf=id=>{const v=country.vents[id];return !!v&&!inTheWay(v.x,v.z)};
// The two that are busy between their blasts.
const busy=Object.keys(FACES).map(Number).filter(id=>FACES[id].rest);
const running=()=>!country.vents.length?[]:run||=country.vents.map((v,id)=>id).filter(id=>faceOf(id).kind==='run'&&clearOf(id));
// Everyone that is awake has streams from the rim downhill, also between two great blasts.
let lit=null;
const awake=()=>!country.vents.length?[]:lit||=[...new Set([...Object.keys(FACES).map(Number),...running()])].filter(clearOf);
flows.running=awake;
function keep(dt){
 if((look-=dt)>0)return;look=.8;const p=craft.p;
 for(const id of running()){
  const d=farOf(ventOf(id),p),o=volcano.on.find(o=>o.id===id);
  if(!o&&d<42000&&flows.on.some(q=>q.id===id)&&siteOf(id)){start(id,'run',1000);return}
  if(o&&!o.big&&farOf(o.v,p)>60000)stop(id);
 }
 for(const id of busy){
  if(!clearOf(id))continue;const d=farOf(ventOf(id),p),o=volcano.on.find(o=>o.id===id);
  if(!o&&d<26000&&siteOf(id)){start(id,FACES[id].rest,1000);return}
  if(o&&!o.big&&farOf(o.v,p)>34000)stop(id);
 }
}
function plan(dt){
 const V=volcano;if(!V.auto||V.on.some(o=>o.big)||view.leaving||view.hold>0||F.space>.5)return;
 V.wait-=dt;if(V.wait>0)return;
 // One in reach, not the last one again, and best one that lies ahead.
 const p=craft.p,yaw=craft.yaw,n=Math.floor(V.clock);let best=null,top=0;
 country.vents.forEach((_,id)=>{
  if(id===V.last||!clearOf(id))return;const v=ventOf(id),x=v.x-p[0],z=v.z-p[2],d=Math.hypot(x,z);if(d<7000||d>52000)return;
  const ahead=(x*Math.sin(yaw)+z*Math.cos(yaw))/d,s=(1.2+ahead)*(1-d/60000)*(.6+.4*luck(id,n));if(s>top){top=s;best=id}});
 if(best===null){V.wait=15;return}
 if(!siteOf(best)){V.wait=1.5;return} // its land is on the way
 V.last=best;V.wait=480+420*luck(n,5);start(best,luck(best,n)<.4?'fall':'blast',-BEFORE);
}
// The deck of clouds does not outlast it: the heat of the crater has eaten a hole into it by the time of the blast, the front tears it wider
// as fast as sound, and it stays open while hot air rises there. Without that one would hear of most eruptions and see none.
function tear(o){
 const t=o.t,shut=1-smooth(o.q.empty,o.q.empty+270,t),R=t<0?5200*smooth(-BEFORE,-30,t):Math.max(5200,Math.min(SOUND*t,7600)+4200*smooth(18,120,t));
 cloudDeck.torn=[.60015+o.p[0]/(2*RP),.195-o.p[2]/(2*RP),Math.max(R,1),R>200?.85*shut:0];
}
// What a column does to the air, for everybody that asks the winds: it shoots up in the middle and draws in from the sides. Round that the ash that
// has cooled comes down: a little of it while the vent gives plenty, more when it tires, and most of all where the whole column falls back.
function rise(o){
 const v=o.vars,q=o.q,H=o.hot||={p:o.p,r:q.vent*1.15,v:0,high:200,lean:[0,0]},K=o.cold||={p:o.p,r:q.vent*2.9,v:0,high:200,lean:H.lean,thick:3};for(const e of [H,K])if(!winds.vents.includes(e))winds.vents.push(e);
 H.v=o.t<0?0:120*smooth(0,3,o.t)*(1-smooth(q.tired,q.empty+20,o.t));H.high=Math.max(200,v.cap[0]||0);H.lean[0]=.3*v.lid[0];H.lean[1]=.3*v.lid[1];
 K.high=H.high*.7;K.v=o.t<0?0:-(28*smooth(12,40,o.t)+30*smooth(q.tired,q.tired+60,o.t)+1.6*(current.on?.o===o?heap.falls:0))*(1-smooth(q.empty+40,q.empty+160,o.t));
}
// What mouth and column give off, in the units of craft/hurt.js. Seen from near by the one is a floor of 1300 K; the other leaves it with 1100 K and
// mixes with cold air on its way up. What glows heats through the shield, the hot ash itself is kept off by it.
function scorch(o,out){
 const c=craft,v=o.vars,q=o.q,x=c.p[0]-o.p[0],z=c.p[2]-o.p[2],y=Math.max(0,c.p[1]-o.p[1]),r=Math.hypot(x,z);if(r>5000||c.p[1]<o.p[1]-400)return;
 if(o.sources.length&&o.sources[0].p){const R=o.v.rim,j=smooth(.13,.05,r/R)*(1-smooth(160,340,y));if(j)out.light+=.045*j} // in the fountain itself
 if(!o.big||o.t<=0)return;
 const give=(1-smooth(q.tired,q.empty+20,o.t))*smooth(0,1.5,o.t),R2=q.vent*q.vent,k=.3*Math.min(1,y/Math.max(v.cap[0],1)),b=v.stem[0]+v.stem[1]*y,in_=y<v.cap[0]?smooth(b*1.05,b*.6,Math.hypot(x-v.lid[0]*k,z-v.lid[1]*k)):0;
 const T=(300+800*in_*give/(1+y/900))/2900;out.light+=Math.max(0,T**4-2e-4)+.028*give*R2/(R2+r*r+y*y)*Math.exp(-y/900);out.heat+=.045*in_*give/(1+y/900);
}
// How full of ash the air is at a place, 0 to 1: in the column and its roof, in the glowing cloud, and thinly where it comes down again.
export function ashAt(p){
 let most=0,roof=0;
 for(const o of volcano.on)if(o.big&&o.t>0){
  const v=o.vars,q=o.q,top=Math.max(v.cap[0],1),y=p[1]-o.p[1],k=.3*Math.min(1,Math.max(0,y)/top),x=p[0]-o.p[0],z=p[2]-o.p[2],on=1-smooth(q.empty,q.empty+200,o.t);if(on<=0||y<-600)continue;
  if(y>0&&y<top){const b=v.stem[0]+v.stem[1]*y;most=Math.max(most,on*smooth(b*1.05,b*.7,Math.hypot(x-v.lid[0]*k,z-v.lid[1]*k)))}
  const u=x-v.lid[0]*.5,w=z-v.lid[1]*.5,r=Math.hypot(u,w)/Math.max(v.cap[1],1),h=(y-top)/Math.max(v.cap[2],1);
  most=Math.max(most,.9*on*smooth(1.05,.75,Math.hypot(r,h)));
  // Under the roof and on the side to which the wind blows.
  if(y<top){most=Math.max(most,.30*on*smooth(70,190,o.t)*smooth(1.15,.55,r));roof=Math.max(roof,on*smooth(1.1,.7,r)*smooth(20,60,o.t))}
 }
 if(p===craft.p)signs.shade=roof;
 const m=current.on?current.mine:null,calm=plumeAsh(p);most=Math.max(most,m&&p===craft.p?m.ash:0);if(p===craft.p)signs.quiet=smooth(.5,1.5,calm/Math.max(most,1e-3));
 return Math.max(most,calm);
}
const chartOf=(o,x,y,z)=>[o.p[0]+x,o.p[1]+y,o.p[2]+z];
// The first seconds, for whoever sees them: what is told, once each.
function tell(o,dt){
 const c=craft,d=[c.p[0]-o.p[0],c.p[1]-o.p[1],c.p[2]-o.p[2]],r=Math.max(1,Math.hypot(...d));o.far=r;
 if(o.t<0){
  o.next=(o.next??0)-dt;const k=smooth(-BEFORE,-4,o.t);
  if(o.next<=0){o.next=mix(7,1.1,k)*(.6+.8*luck(o.t,o.id));lost.push({type:'tremor',p:[...o.p],size:.15+.75*k})}
  return;
 }
 if(!o.told.flash){o.told.flash=true;lost.push({type:'eruption',p:[...o.p],size:o.q.falls?1:.85});sweepAway(o.p,o.v.rim*2.5);
  o.blast={p:[...o.p],front:0,thick:300,v:0};winds.blasts.push(o.blast);
  const hot=o.v.rim*.45;burst('ember',5000,{p:chartOf(o,0,60,0),way:[0,1,0],spread:.42,fast:[60,240],r:hot,shape:'disk',size:[.6,3.2],life:[4,14],heat:[.45,.95],cover:1});
 }
 // The blow: a front of pressed air. What it does to the craft is up to the air it brings along.
 const front=SOUND*o.t,b=o.blast;if(b){b.front=front;b.thick=60+.035*front;b.v=airOf(front);if(front>26000){winds.blasts.splice(winds.blasts.indexOf(b),1);o.blast=null}}
 if(!o.told.blow&&front>=r){o.told.blow=true;const v=airOf(r);if(v>.4)lost.push({type:'gustfront',p:[...o.p],v});view.kick=Math.min(1.6,view.kick+v*.07)}
}
// Metres a second of the air behind the front: 8000 Pa at two kilometres, 2700 at five.
export const airOf=r=>8000*(2000/Math.max(r,500))**1.185/(1.2*SOUND);
function fountain(o,dt){
 // Lava that is thrown out of the lake: before the blast in ever higher spurts, afterwards with the column.
 const run=o.kind==='run',k=run?.55+.25*Math.sin(o.t*.31)+.2*Math.sin(o.t*.83+2):o.t<0?smooth(-60,-5,o.t):.5*(1-smooth(o.q.tired,o.q.empty,o.t));
 // The jet itself, close and hot, and what it loses to all sides, which is cooler and falls slowly.
 if(!o.sources.length)o.sources.push(source('ember',{p:null,spread:.045,r:o.v.rim*.035,shape:'disk',size:[.25,1.2],life:[2,6],heat:[.55,.80]}),source('ember',{p:null,spread:.13,r:o.v.rim*.09,shape:'disk',size:[.12,.75],life:[3,9],heat:[.36,.70]}));
 const high=40+300*k,on=k>.02&&o.far<16000;
 o.sources.forEach((s,i)=>{s.p=on?chartOf(o,0,14,0):null;s.way=[.07*Math.sin(o.t*.9),1,.07*Math.sin(o.t*.7+1)];s.fast=[(i?.35:.75)*Math.sqrt(5*high),Math.sqrt(5*high)*1.25];s.rate=on?(i?1100:800)*k*(.55+.45*Math.sin(o.t*5.3+Math.sin(o.t*2.1))):0});
}
// Lightning in the column: where the ash rubs hardest, more of it while it climbs fast. Pure of the clock, so nobody has to remember any.
function storm(o){
 const out=o.vars;
 for(let i=0;i<2;i++){
  const b=boltAt(o.q,o.t,i,o.seed),t=i?out.boltB:out.boltA;boltNow(i,b,o.q,out);if(!b){t.fill(0);continue}
  const E=bolts.ends[i],m=i?out.midB:out.midA,u=i?out.endB:out.endA;for(let j=0;j<3;j++){t[j]=E[j];m[j]=E[j+3];u[j]=E[j+6]}t[3]=b.force;
  if(b.n!==o['bolt'+i]){o['bolt'+i]=b.n;lost.push({type:'bolt',p:chartOf(o,...b.p),force:.35+.5*b.size})}
  if(b.force>.02)lamp(chartOf(o,(E[0]+E[3])/2,(E[1]+E[4])/2,(E[2]+E[5])/2),[2.2e6*b.force,2.4e6*b.force,3.4e6*b.force],300,9000,null,AIR);
 }
}
// Over a plug that grows stands the gas of its joints, lit by what glows below.
function gas(o){if(!o.plume)vapour.more.push(o.plume={p:[...o.p],r:64,rise:1900,drift:3000,end:430,ash:.62,force:.8,glow:1.1,kind:'smoke',seed:.37,born:air.eye?.[3]??0})}
// Stones that are thrown at another moment than those of a great blast.
function throw_(o,n,fast){const S=o.stones||={list:[],n:0};S.extra=[...S.extra||[],{t:o.t,many:n,fast,lean:.42,big:1.5}]}
const AIR=.07; // these are a million times as strong as other lamps: the clear air beside the smoke must not glow with them from edge to edge
function step(o,dt){
 o.t+=dt;const p=o.p;tell(o,dt);
 // The wind that carries it is the great wind over the place. It turns so slowly that it can be asked in every frame.
 const a=windAt([p[0],0,p[2]]),b=windAt([p[0],1e9,p[2]]);
 if(o.big){
  hush(o,smooth(-8,3,o.t)*(1-smooth(o.q.empty+120,o.q.empty+260,o.t)));
  if(o.t>0){columnOf(o.q,o.t,[a[0],a[2]],[b[0],b[2]],o.vars);storm(o);sweepOf(o.v.rim,o.t,o.sweep);const n=column.now||={};n.p=p;n.v=o.vars;n.site=o.site;n.sweep=o.sweep}
  else column.now=null;
  if(o.t>o.q.empty+280||farOf(o.v,craft.p)>150000){stop(o.id);column.now=null;return}
 }
 if(o.big){tear(o);rise(o)}
 // Its lava needs a while until it has found the way out.
 if(o.big&&o.t>45&&!o.flow&&o.t<o.q.empty)o.flow=flows.lay(o.id,o.t-45);
 if(o.flow){if(o.t>o.q.empty&&!awake().includes(o.id))o.flow.dying=true;o.flow.surge=smooth(45,110,o.t)*(1-smooth(o.q.empty,o.q.empty+250,o.t))}
 if(o.kind==='run'||o.big)fountain(o,dt);
 if(o.kind==='spit')spit(o,dt,(n,fast)=>throw_(o,n,fast));else if(o.kind==='dome'){crumble(o,dt);gas(o)}
 if(o.big){
  tremble(o,dt,BEFORE);
  // The flash, for half a second over the whole country. Then the glowing foot of the column, half a kilometre high: from there its light falls
  // on the slopes and not along them, and it ends before the plain.
  if(o.t>0){
   const flash=1.1e8*Math.exp(-o.t/.42),k=8.5e6*glowAt(o.q,o.t),high=Math.min(520,60+.6*frontAt(o.q,o.t));
   if(flash>1e5)lamp(chartOf(o,0,o.v.deep+high,0),[flash,.55*flash,.24*flash],300,24000,null,AIR);
   if(k>2e4)lamp(chartOf(o,0,o.v.deep+high,0),[k,.23*k,.036*k],o.q.vent*1.6,5200+4500*Math.exp(-o.t/4),null,AIR);
  }
 }
 // The light of the crater. Its walls keep it from the slopes, but not from the smoke and the summit.
 // One that spits lights up with every bang.
 if(o.signs?.flash)o.signs.flash*=Math.exp(-dt/.9);
 const life=lifeAt(o.id),g=life.glow*(o.t<-6&&o.kind!=='run'?.25:1)+1.6*(o.kind==='spit'&&o.signs?.flash||0);
 if(!o.big||o.t<0){const e=o.vars.ember;e[0]=3*g;e[1]=.51*g;e[2]=.066*g;e[3]=380}
 if(g>.03)lamp(chartOf(o,0,o.v.deep*.8+150*Math.min(1.5,g),0),[2.4e6*g,.55e6*g,.10e6*g],o.v.rim*.6,o.big&&o.t>0?3600:7000,null,AIR);
}
part('smoke','Smoke');
add({name:'volcano',order:-10,jobs:siteJobs,
 tick(dt){
  const V=volcano;V.clock+=dt;siteStep();plan(dt);if(V.auto)keep(dt);
  // Before a column stands there is none.
  if(!V.on.some(o=>o.big))column.now=null;
  for(const o of [...V.on])step(o,dt);
  {const a=craft.p[1]<30000?ashAt(craft.p):0;V.ash+=(a-V.ash)*Math.min(1,(a<V.ash?4.5:3)*dt)}if(V.ash<1e-4)V.ash=0;
  if(V.ash){const o=V.on.find(o=>o.big),d=o?Math.max(300,o.far):1e9;signs.glow=Math.max(signs.fire,o&&o.t>0?glowAt(o.q,o.t)*Math.exp(-d/1500):0)}
  ashFall(V.ash,dt);
  // Without one the smoke of single stones and falls belongs to the nearest.
  let far=6e4;heap.rest=null;if(!column.now)for(const o of V.on)if(o.far<far){far=o.far;heap.rest=o.host||={p:o.p,v:o.vars,site:o.site,sweep:null}}
 },
 // The ground trembles under whoever stands on it.
 load(out){for(const o of volcano.on)scorch(o,out);for(const o of volcano.on)if(o.big&&o.told.blow&&o.blast){const x=(o.far-o.blast.front)/o.blast.thick;if(x*x<4)out.push+=airOf(o.far)*.006*Math.exp(-x*x)}},
 hear(h){
  if(volcano.ash>0)h.ash=Math.max(h.ash||0,volcano.ash);
  for(const o of volcano.on){
   const life=lifeAt(o.id);
   if(o.big&&o.t>0){const k=(1-smooth(o.q.tired,o.q.empty,o.t))*.8+.2*(1-smooth(o.q.empty,o.q.empty+200,o.t));if(k>.01)h.near.push({id:'column'+o.id,cue:'column',p:chartOf(o,0,400,0),v:[0,0,0],size:1,level:k})}
   if(life.glow>.05)h.near.push({id:'vent'+o.id,cue:'vent_hot',p:o.p,v:[0,0,0],size:Math.min(1,o.v.rim/700),level:Math.min(1,life.glow)});
  }
 },
 free(){stop();column.now=null;freeSites();volcano.wait=150}});

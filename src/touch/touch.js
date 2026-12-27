// What the hands feel. Reads what the craft and the world really do, and never a control where the machinery has a word of its own: so hand, ear and eye are
// told of the same engine at the same moment. Only while somebody flies, with the controller in his hands.
import {now} from '../base/clock.js';
import {smooth} from '../base/maths.js';
import {prefs} from '../base/prefs.js';
import {add} from '../base/systems.js';
import {feel,hurt} from '../craft/state.js';
import {newOver,overStep} from '../fly/boost.js';
import {drive} from '../fly/drive.js';
import {hand,padOf,wanted} from '../fly/hands.js';
import {graze} from '../fly/sim.js';
import {craft,view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {abyss} from '../hole/state.js';
import {seaAt} from '../sea/waves.js';
import {ears,heard} from '../sound/hearing.js';
import {paused,state} from '../ui/flight.js';
import {pad} from '../ui/pad.js';
import {winds} from '../world/winds.js';
import {desk} from './desk.js';
import {senses} from './layers.js';
import {kindOf,sender} from './send.js';

const clamp=(x,a,b)=>x<a?a:x>b?b:x,mean=a=>(a[0]+a[1]+a[2]+a[3])/4;
// Seconds between two looks at all of it: while nothing has an edge no more often than an order goes out, twice as often for what goes on in strokes. A blow has
// every picture.
const EVERY=.045,STROKES=.021;
const S=senses(),table=desk(7),out=sender(),was={v:[0,0,0],known:false,go:0,y:0,low:0,up:false,slap:9,wet:0,touch:9,sink:0,torn:0,wing:1,pass:0,on:true,heart:.1,lit:9,gone:0,acc:0};
const ofEngine=i=>i&1?1:-1;
const why=()=>!prefs.pad.feel?'Vibration is switched off':!(prefs.pad.strength>0)?'Its strength is at nought':!pad.raw?'No controller':!kindOf(pad.raw)?'This browser cannot make this controller vibrate':'';
// Another window in front: Windows takes the motors away and does not give them back, and a tenth of a second after the return they listen again.
let away=false,back=0;
const flying=()=>state==='fly'&&!paused&&!view.leaving&&hand.by==='pad'&&!document.hidden&&!away&&(!back||now()>back);
// On which side a button lies, for the finger that is on it: 6 and 7 are the triggers, 4 and 5 the buttons before them.
const sideOf=id=>{const l=padOf(id);return l.includes(7)||l.includes(5)?1:l.includes(6)||l.includes(4)?-1:0},pulls=id=>{const l=padOf(id);return l.includes(7)?1:l.includes(6)?-1:0};

// ---- What the layers are told ---------------------------------------------------------------------------------------------------
function sense(dt,q){
 const c=craft,d=drive,h=heard,A=abyss,s=S,v=c.v,w=was,B=c.burst,free=!trip.on&&!A.on,X=q.axes;
 s.push=mean(d.push);s.burn=mean(d.burn);s.ebb+=((c.boost>.02&&c.boost<s.boost*(1-.8*dt)?1:0)-s.ebb)*(1-Math.exp(-14*dt));s.boost=c.boost;s.over=c.over;s.back=mean(d.back);s.power=c.power;s.tune=d.tune;s.sick=Math.max(d.sick[0],d.sick[1],d.sick[2],d.sick[3]);for(let i=0;i<4;i++)s.rpm[i]=d.rpm[i];
 s.go=trip.on?0:hand.go;w.go+=(s.go-w.go)*(1-Math.exp(-dt/(s.go>w.go?.85:.12)));s.more=Math.max(0,s.go-w.go);s.stop=trip.on?trip.brake:hand.stop;
 // What pulls across the nose: wings, plates, gusts. Along it is the push, and that has layers of its own.
 let g=0;if(w.known&&dt>.002){const x=(v[0]-w.v[0])/dt,y=(v[1]-w.v[1])/dt,z=(v[2]-w.v[2])/dt,N=X[2],l=x*N[0]+y*N[1]+z*N[2];g=Math.hypot(x-l*N[0],y-l*N[1],z-l*N[2])/9.81;if(g>40)g=s.across}
 w.known=true;w.v[0]=v[0];w.v[1]=v[1];w.v[2]=v[2];s.across+=((free&&c.p[1]<2e5?g:A.on?Math.abs(c.yawRate)*6:0)-s.across)*(1-Math.exp(-11*dt));
 s.accel=c.accel;const close=free?Math.max(0,c.agl-2.2):99,slow=1-smooth(45,140,c.speed);s.lift=close<50?smooth(.8,8,c.climb)*Math.exp(-close/12)*slow:0;s.cushion=close<16&&!c.touch?smooth(.8,6,-c.climb)*Math.exp(-close/3.5)*slow:0;
 s.left=c.energy/100;s.low=B.low;s.burns=B.phase==='burn';s.since=s.burns?B.run??B.t:s.since+dt;s.fail=s.burns?d.fail||0:0;s.uneven=s.burns&&B.run>.4&&B.pull?-B.pull[0]:0;
 s.speed=c.speed;s.rho=c.rho;s.mach=c.speed/343;s.heat=c.heat;s.drift=c.drift;s.slip=c.slip;
 {const r=trip.on?0:Math.abs(c.spin||0);s.round=c.barrel!==null&&c.barrel!==undefined?1:smooth(2.6,4,r);s.whirl=Math.min(1.6,r/6.2832);if(r>.3)s.whirlTo=Math.sign(c.spin);const x=(c.twirl||0)/6.2832*s.whirlTo;s.turned=x-Math.floor(x)}
 const f=winds.feel;s.rough=trip.on?0:h.rough;s.tip=f.on?clamp(.35*c.rocks?.[2]||0,-1,1):0;s.warm=f.on&&!trip.on?clamp(f.warm*smooth(1,9,f.v[1]),0,1):0;s.ash=h.ash;s.stones=h.stones;s.roar=Math.min(1,h.roar*1.2);
 s.low_=free&&c.p[1]<12000?Math.exp(-Math.max(0,c.agl-2.4)/4.5):0;s.sea=h.sea;s.wallL=ears.was[0];s.wallR=ears.was[1];
 s.scrape=c.touch>0&&c.speed>3?clamp(.25+c.speed/90,0,1):0;s.scrapeAt=clamp(graze.own[0]*.5,-1,1);
 s.wing=Math.abs(d.wing-w.wing)>.0004?s.wing+dt:0;w.wing=d.wing;
 const E=hurt.engines;s.whole=hurt.whole;s.lame=Math.max(feel.engine,.8*s.sick*(s.push>.1?1:0));s.lameAt=clamp((E[0]+E[2]-E[1]-E[3])*1.2,-1,1);s.torn=w.torn=Math.max(0,w.torn-dt/3.6);s.frame=feel.frame;
 s.gas=feel.plasma;s.ram=Math.sqrt(A.on?A.load.ram:0);s.gust=feel.gust;s.gasAt=A.on&&A.wind.speed>1e-4?clamp(-2.2*A.wind.v[0]/A.wind.speed,-1,1):0;s.field=feel.field;s.tide=feel.tide;
 s.gather=trip.on?trip.charge:0;s.leapIn=trip.on&&trip.way&&trip.marks.warp!==undefined?trip.marks.warp-trip.time:9;s.warp=trip.on?trip.warp:0;
 s.gone=A.on&&A.gone;s.own=s.gone?s.own+dt:0;s.dead=hurt.dead||c.down>0;
}
// ---- What happens at a moment that nobody announces ---------------------------------------------------------------------------------
// The charge runs low: two soft beats like a heart, quicker the less there is. A breath without a blow after it is taken back.
function beat(dt,D,s,o,m){
 m.lit+=dt;if(o.phase!=='wind'&&o.phase!=='burn')D.cut('double');
 if(!s.burns||!s.low){m.heart=.12;return}
 const x=clamp(s.left/.24,0,1);if((m.heart-=dt)<=0){m.heart=.40+.48*x;D.play('heart',1-.3*x)}
}
function watch(dt){
 const c=craft,w=was;if(S.dead||trip.on||abyss.on)return;w.slap+=dt;w.wet-=w.wet*.09*dt;w.touch=c.touch?0:w.touch+dt;
 // Crests that go by under it. The water comes up at them, and each one knocks, the nearer and the faster the harder. After many of them the hand has got
 // used to it, and they are half as strong.
 if(c.agl<26&&S.sea>.1){
  const y=seaAt(c.p[0],c.p[2]).y,up=y>w.y;if(!up&&w.up&&w.slap>.15&&y-w.low>.12){const near=Math.exp(-Math.max(0,c.p[1]-y-2)/3.2),k=near*smooth(25,240,c.speed)*(.42+.5*Math.min(1,(y-w.low)/1.6));if(k>.12){table.play('slap',(.35+.70*k)*(1-.5*w.wet));w.slap=0;w.wet+=.07*(1-w.wet)}}
  if(up&&!w.up)w.low=w.y;w.up=up;w.y=y;
 }
 // Its skids find the ground. What is harder than they can take says so by itself.
 if(c.touch&&!w.on&&w.sink>.6&&w.sink<8)table.play('down',.34+.09*w.sink);w.on=c.touch>0||w.touch<.4;w.sink=Math.max(0,-c.climb);
 // Rock that stands up beside it goes by.
 if(ears.passed!==w.pass){w.pass=ears.passed;if(c.speed>45)table.play('rock',.5+.5*smooth(60,260,c.speed),ears.was[0]>ears.was[1]?-1:1)}
}
const near=(p,reach)=>{if(!p)return 1;const d=Math.hypot(p[0]-craft.p[0],p[1]-craft.p[1],p[2]-craft.p[2]);return reach/Math.max(reach,d)};
const sideTo=(p,q)=>{const x=p[0]-q.p[0],y=p[1]-q.p[1],z=p[2]-q.p[2],X=q.axes[0];return clamp(1.4*(x*X[0]+y*X[1]+z*X[2])/(Math.hypot(x,y,z)||1),-1,1)};
const struck=e=>e.at?clamp(.7*e.at[0],-1,1):e.own?clamp(.6*e.own[0],-1,1):0;
function event(e,q){
 if(!flying()||S.dead&&e.type!=='crash')return;const o=craft.burst,P=(name,k,side,after)=>table.play(name,k,side,after),fast=.4+.6*Math.min(1,craft.speed/200);
 switch(e.type){
  case 'boost':P('press',.9,sideOf('boost'));break;
  // Four of them within a tenth of a second are one blow with a rough edge: the first one is the blow. Whoever has only tapped it may be about to press once
  // more, and that blow wants still hands before it: so it is a soft one.
  case 'burner':if(e.on&&craft.over<.05&&o.phase!=='wind'&&o.phase!=='burn'&&was.lit>.4){P('burner',wanted()?1:.45);was.lit=0}break;
  // One of the four white fires by itself: they go out one after the other when the charge is used up, and an ill engine drops out and catches again.
  case 'white':if(o.phase==='fade'&&!e.on&&o.locked&&o.t<.8)P('out',1-.17*was.gone++,ofEngine(e.i));else if(o.phase==='burn'&&(o.run??o.t)>.4)P(e.on?'catch':'miss',.8,ofEngine(e.i));break;
  case 'over':switch(e.step){
   case 'wind':table.cut('',.012);P('double',.6+.4*mean(hurt.engines),0,-Math.min(o.t,.1));break;
   case 'light':if(e.again)P('again',.5+.5*Math.min(1,craft.punch));break;
   // Let go of, or used up. A strike that puts the white fire out has the hands for itself.
   case 'end':table.cut('double');was.gone=0;if(!e.hit)P(e.spent?'spent':'close',e.spent?1:.9);break;
   case 'no':P('no',1,sideOf('boost'));break;
   case 'open':P('open',1,sideOf('boost'));break;
   case 'full':P('full',1,sideOf('boost'));break;
  }break;
  case 'mach':P(craft.over>.3?'bang':'mach',1);break;
  case 'hit':P('hit',clamp(Math.pow(e.force/52,.6),.3,1),struck(e));break;
  case 'impact':P('stone',clamp(.4+.7*e.force,.4,1),struck(e));break;
  case 'crack':P('crack',.85,struck(e));break;
  // A wing or an engine is a blow and leaves the craft out of balance. A plate is a bite of metal, and at the hole they go one after the other.
  case 'break':case 'tear':if(!e.of){const f=e.force??.6;if(f>.4||e.type==='tear'){P('tear',.7+.3*f,struck(e));was.torn=Math.min(1,.5+f)}else P('plate',(.5+1.1*f)*(1+.4*(1-hurt.whole)),struck(e))}break;
  case 'crash':table.quiet();P('crash',1);break;
  case 'cough':case 'surge':P('cough',.5+.5*(e.force??.7),ofEngine(e.i));break;
  case 'engineOut':case 'flameout':P('dies',.95,ofEngine(e.i));break;
  case 'engineOn':case 'relight':P('lights',.95,ofEngine(e.i));break;
  case 'ignite':P('fires',.62+.12*e.i,ofEngine(e.i));break;
  case 'arc':P('arc',.45+.55*(e.force??.6));break;
  case 'short':P('arc',.75);break;
  case 'shield':P(e.up?'rises':'shut',.95);break;
  case 'splash':if(!e.skips&&near(e.p,6)>.5)P('splash',clamp(.35+.09*(e.size||3),.4,1)*fast);break;
  case 'skim':P('skim',clamp(.4+.6*(e.force??.5),.4,1)*fast);break;
  case 'gustfront':P('front',clamp(Math.sqrt(e.v/14),.3,1),sideTo(e.p,q));break;
  case 'tremor':P('quake',(craft.touch||craft.agl<6?1:.55)*e.size*near(e.p,2600));break;
  case 'eruption':P('quake',1.2*e.size*near(e.p,3200)*(craft.agl<12?1:.65),0,.1);break;
  case 'bomb':P('quake',near(e.p,120)*Math.min(1,.3+(e.mass||0)/4000));break;
  case 'slide':P('quake',near(e.p,900)*.8*(e.size||.5));break;
  case 'leap':P('leap',1);break;
  case 'drop':P('drop',1);break;
  case 'wingsLocked':P('lock',.9,-.7);P('lock',.9,.7,.12);break;
  case 'repair':if(e.done)P('whole',1);break;
  case 'horizon':table.quiet();break;
 }
}
// ---- In the menu -----------------------------------------------------------------------------------------------------------------------
// The same layers and blows, told of a flight that nobody flies. d: seconds, f(t,dt,s,D): what is true at t.
const S2=senses(),desk2=desk(3),RPM=[.004,-.007,.011,-.003],rpm=(s,x)=>{for(let i=0;i<4;i++)s.rpm[i]=x+RPM[i]},run=(s,to,dt,rate)=>{s.push+=(to-s.push)*(1-Math.exp(-rate*dt))};
const shows={
 engines:{name:'Engines',d:3.6,f(t,dt,s){s.go=t>.3&&t<2.6?1:0;s.more=s.go?Math.exp(-(t-.3)/.85):0;run(s,s.go?1:.2,dt,s.go?2.2:3);s.accel=s.go?Math.max(0,1-(t-.3)/2.4):0;s.speed=60;rpm(s,.74+.26*s.push)}},
 boost:{name:'Boost',d:3,f(t,dt,s,D){if(!s.x&&t>.15){s.x=1;D.play('press',.9,sideOf('boost'))}if(s.x===1&&t>.32){s.x=2;D.play('burner',1)}const on=t>.29&&t<2;s.boost+=((on?1:0)-s.boost)*(1-Math.exp(-(on?6:2.6)*dt));s.ebb=t>2?1:0;s.burn+=((on?1:0)-s.burn)*(1-Math.exp(-(on?16:8)*dt));s.push=.95;s.accel=on?2.2*Math.exp(-(t-.29)/.8):0;s.speed=250;rpm(s,1)}},
 over:{name:'Double Boost',d:5.9,f(t,dt,s,D){
  const c=s.c||={energy:58,over:0,wind:0,punch:0,burst:newOver()};overStep(c,dt,{want:t>.25&&t<9,can:true,lasts:3.6},e=>{if(e.step==='wind')D.play('double');if(e.step==='end'){D.play('spent');for(let i=0;i<4;i++)D.play('out',1-.17*i,i&1?-1:1,.01+.14*i)}});
  const o=c.burst;s.over=c.over;s.burns=o.phase==='burn';s.since=s.burns?o.t:s.since+dt;s.left=c.energy/100;s.low=o.low;beat(dt,D,s,o,s);s.fail=s.burns?smooth(.25,.02,s.left):0;s.boost=s.burn=1-.6*c.wind;s.push=1;s.speed=400;s.accel=s.burns?3*Math.exp(-Math.max(0,o.t-.5)/.6):0;rpm(s,1.05)}},
 surroundings:{name:'Air and water',d:4.4,f(t,dt,s,D){s.speed=220;s.push=0;s.power=0;s.rough=t<2.3?.95:0;s.tip=.6*Math.sin(2.4*t);if(t>2.6){s.x=(s.x||0)+dt;if(s.x>.21){s.x=0;D.play('slap',.95)}}}},
 impacts:{name:'Blows and damage',d:3.6,f(t,dt,s,D){s.power=0;const at=(n,w,...a)=>{if((s.x||0)<n&&t>w){s.x=n;D.play(...a)}};at(1,.1,'stone',.9,-1);at(2,.45,'stone',.8,1);at(3,.95,'hit',.9,1);at(4,1.7,'crack',1,-1);at(5,2.3,'tear',1,1);if(t>2.8)s.torn=Math.max(0,1-(t-2.8)/1.1)}},
};
shows.boosts={...shows.over,name:'Boosts'};shows.strength=shows.all={name:'All of it',d:2.6,f:shows.boost.f};
// One motor by itself, at full and at half strength: so that whoever tries it learns which of the four his controller has.
['strong','weak','left','right'].forEach((id,i)=>{shows[id]={name:['Left grip','Right grip','Left trigger','Right trigger'][i],d:1.1,motor:i}});
export const TRIES=['engines','boost','over','surroundings','impacts','strong','weak','left','right'].map(id=>({id,name:shows[id].name}));
const trial={show:null,name:'',t:0,at:0,timer:0},alone=[0,0,0,0];
function endTrial(){clearInterval(trial.timer);trial.timer=0;if(trial.show){trial.show=null;trial.name='';desk2.quiet();out.stop(pad.raw)}}
// Lets the hand feel one thing, with the settings as they stand. Gives the seconds it takes, 0 if there is nothing to feel.
export function touchTry(name){
 const x=shows[name];if(!x||why()||state==='fly'&&!paused)return 0;
 const T=trial;endTrial();for(const k in S2)if(!(k in S))delete S2[k];Object.assign(S2,senses());Object.assign(T,{show:x,name,t:0,at:now()/1000});
 T.timer=setInterval(()=>{
  const t=now()/1000,dt=Math.min(.05,t-T.at);T.at=t;T.t+=dt;if(T.t>x.d||why()||document.hidden||state==='fly'&&!paused){endTrial();return}if(!(dt>0))return;
  if(x.motor>=0){alone[x.motor]=T.t<.45?1:T.t<.62?0:T.t<1.05?.5:0;out.give(pad.raw,alone,t);alone[x.motor]=0}
  else{x.f(T.t,dt,S2,desk2);out.give(pad.raw,desk2.step(dt,S2,prefs.pad),t,desk2.edge,desk2.soon)}},8);
 return x.d;
}
// For a live picture of it, always the same object: does anything reach the hands (or why not), how far it reaches, and the four motors as sent and as felt.
const told={on:false,why:'',kind:'',reach:'none',sent:out.sent,now:out.sent,felt:out.felt,trying:''};
export function touchState(){told.why=why();told.on=!told.why&&(!!trial.show||flying());told.kind=pad.raw?kindOf(pad.raw):'';told.reach=told.kind==='trigger-rumble'?'triggers':told.kind?'grips':'none';told.trying=trial.name;return told}

// ---- In the frame -----------------------------------------------------------------------------------------------------------------------
function quiet(){table.quiet();was.known=false;was.acc=0;if(!trial.show)out.stop(pad.raw)}
add({name:'touch',order:40,event,try:touchTry,state:touchState,
 tick(dt,q){
  if(!(dt>0)||!flying()||why()){if(!out.still&&!trial.show)quiet();return}
  if(trial.show)endTrial();const w=was;w.acc+=dt;watch(dt);beat(dt,table,S,craft.burst,w);if(!table.busy&&w.acc<(table.quick?STROKES:EVERY))return;
  const t=w.acc;w.acc=0;sense(t,q);out.give(pad.raw,table.step(t,S,prefs.pad),now()/1000,table.edge,table.soon);
 },
 reset(why){if(why!=='round'){was.known=false;was.torn=0;was.on=true;S.goAt=pulls('go');S.stopAt=pulls('stop')}},
 free(){quiet()},
});
// A pause, the menu, the end of the flight and another device in the hands all show in the page at once, and the motors stop with them.
globalThis.MutationObserver&&new MutationObserver(()=>{S.goAt=pulls('go');S.stopAt=pulls('stop');if(!flying()&&!trial.show&&!out.still)quiet()}).observe(document.body,{attributes:true,attributeFilter:['class']});
const gone=()=>{endTrial();quiet()};addEventListener('pagehide',gone);document.addEventListener('visibilitychange',()=>{if(document.hidden)gone()});
addEventListener('blur',()=>{away=true;gone()});addEventListener('focus',()=>{away=false;back=now()+100});
export {S as sensed,table as touchDesk,out as touchOut};

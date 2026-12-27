// Flight where the hole rules. Farther out the craft flies as its drives please. From here
// on it moves through the curved space of hole/kerr.js: place and momentum in S, each step by
// the craft's own clock, with engines that have only so much force. Nothing keeps it out,
// and once it is through the horizon nothing brings it back.
//
// The drive takes hold of every atom aboard alike, so its push is not felt. What is felt is
// what differs from one end of the craft to the other: the tides, and the wind of the gas.
import {along,cross3,dot3,ease,len3,mix,smooth,unit} from '../base/maths.js';
import {ASIDE,fromHome,FRONT,HOLEAT,NOXAT,POLE,RP,toHome,UNIT} from '../base/planet.js';
import {clamp,PI,s} from '../page/observatory.js';
import {resetHurt} from '../craft/hurt.js';
import {hurt} from '../craft/state.js';
import {snapCamera} from '../fly/camera.js';
import {follow,leanTo,WEIGHT} from '../fly/hands.js';
import {LASTS} from '../fly/boost.js';
import {debt,double,goTo,nose,pace,placeCraft} from '../fly/sim.js';
import {bearing,chartOf,keepUp,moveOn,setTilt,spotAt} from '../fly/space.js';
import {craft,lost,STEERED,STEP,view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {drawnFrom,eyeOf} from './eye.js';
import {kerr} from './kerr.js';
import {abyss,gasHere} from './state.js';
import {hole,holeF,holeFar,turnSky} from '../sky/turn.js';
import {cutTo} from '../ui/flight.js';

export const REACH=4.3*UNIT,RELEASE=4.8*UNIT; // where this begins, and where it ends again on the way out
// How much of the sky is the one that is seen from here, at a distance. The place alone decides, so that nothing changes before a craft that stands.
const sightAt=r=>Math.max(smooth(2.5,2.2,r),smooth(REACH/UNIT,3.6,r));
// It gets there with the way that is flown, a whole one in WAY units, and for one who stands with the time. By the time alone it took six seconds: whoever came in with
// boost was deep in the gas by then, and had lost the shield and the first parts to a disk that still stood before him in the picture.
// Down to Nox the sky of old comes back on the way, before the flight over the planet takes over. Who passes by, or stays there, keeps the one from here.
const WAY=.6,OLD=[1.15e6,1.9e6];
export function sightNext(k,r,dt,way){
 const A=abyss,y=craft.p[1],down=A.toNox&&!A.past&&y<OLD[1],near=A.past?1:smooth(...OLD,y),to=Math.min(sightAt(r),down?near:Math.max(k,near))-k;
 // Out of a still view, and as long as it is not drawn yet, it waits.
 const up=A.waits?dt/40:(1-view.held)*Math.max(dt/6,way/WAY);
 return Math.max(down?0:smooth(2.5,2.2,r),k+clamp(to,-Math.max(dt/(down?2.5:5),way/WAY),up));
}
export const FORCE=2.5,TWICE=2,FOUR=4;    // of the drives, in light speeds per unit of time. Boost doubles it, Double Boost doubles that
const BLOW=3.2;                   // so much more of it at the blow
const HOLDS=.35;                   // so much of what the gas does to the hull the shield takes off while Double Boost burns. The speed makes two and a half times as much of it
const HELD=.5;                    // so fast the gas goes round, of the speed of a free circle, for what drifts in it
const BITE=2.5;                   // load of the gas for its density. Its mean is .3 at the bright inner ring and 1 at the thick outer one
// Past Nox. Near the planet the drives go by the height over it (pace in fly/sim.js). That sets a craft down softly, but whoever only goes by would meet a wall in the
// open sky: on the straight way from the Wide Angle to the hole the craft stuck there, was turned along the ground and sank onto it. So a way that leads clear past
// Nox is free: full speed as long as it still comes closer, and after that too, until the drives hold that by themselves again.
const CLEAR=[1.2e5,3.5e5]; // so high over the ground such a way has to stay, to be a little free and wholly free
// How free the straight way from p along d is, and whether Nox still comes closer on it.
function pastNox(p,d){
 const q=p.map((v,i)=>v-NOXAT[i]),l=len3(q),on=-dot3(q,d)/Math.max(1e-9,len3(d));
 return [smooth(...CLEAR,(on>0?Math.sqrt(Math.max(0,l*l-on*on)):l)*UNIT-RP),on>0];
}
// Between the chart and the frame of the disk.
export const inDisk=(v,x,z)=>{const h=toHome(v,x,z);return [dot3(h,ASIDE),dot3(h,FRONT),dot3(h,POLE)]};
export const fromDisk=(v,x,z)=>fromHome([0,1,2].map(i=>v[0]*ASIDE[i]+v[1]*FRONT[i]+v[2]*POLE[i]),x,z);
export const diskSpot=p=>{const P=spotAt(...p),d=[0,1,2].map(i=>(P[i]-HOLEAT[i])/UNIT);return [dot3(d,ASIDE),dot3(d,FRONT),dot3(d,POLE)]};
const homeSpot=q=>[0,1,2].map(i=>HOLEAT[i]+UNIT*(q[0]*ASIDE[i]+q[1]*FRONT[i]+q[2]*POLE[i]));
// From a to b round the hole and never past it or through it, by the part k: the direction turns, the distance goes from the one to the other, and the looks A and B
// turn along, so that the hole stays where it is in the picture. Gives the place and both looks as they are there.
export function roundHole(a,A,b,B,k){
 const p=diskSpot(a),q=diskSpot(b),m=len3(p),n=len3(q),e=cross3(p,q),l=len3(e),w=Math.atan2(l,dot3(p,q)),x=l>1e-9?along([0,0,0],e,1/l):[0,0,1];
 const turn=(v,t)=>{const c=Math.cos(t),s=Math.sin(t),y=cross3(x,v),d=dot3(x,v)*(1-c);return v.map((z,i)=>z*c+y[i]*s+x[i]*d)};
 const at=chartOf(homeSpot(turn(p,k*w).map(v=>v*mix(m,n,k)/m))),here=(L,o,t)=>L.map(v=>fromDisk(turn(inDisk(v,o[0],o[2]),t),at[0],at[2]));
 return [at,here(A,a,k*w),here(B,b,(k-1)*w)];
}
// The gas on average, after the formulas the picture is painted by. The picture itself knows
// every strand of it, and what it says goes first (see gasHere).
// Its edge follows the last stable orbit and, where that comes close to it, the horizon. Measured in the picture for spins from -.9 to .998.
export const diskEdge=()=>[Math.max(1.05*kerr.outer,.62*kerr.isco),Math.max(1.95*kerr.outer,.97*kerr.isco)],diskFall=(r,l)=>smooth(...diskEdge(),r)*(1-smooth(.88,1.44,l)),bell=x=>Math.exp(-x*x);
export function gasMean(r,h){
 const l=Math.log(Math.max(.05,r)/1.27),inner=bell(Math.max(0,l+.017)/.305),outer=bell((l-.61)/.362),v=bell(h/.031)*(1-smooth(.089,.12,Math.abs(h)));
 return {rho:diskFall(r,l)*(.26*inner+outer)*v,heat:clamp(.36*inner+.5*Math.pow(Math.max(.5,r)/.6,-.75),0,1)};
}
// How high over its middle one sees the gas end at r: as thin as where the craft is said to be out of it. 0 where there is none.
export const diskTop=r=>{const m=gasMean(r,0).rho;return m>.02?.031*r*Math.sqrt(Math.log(m/.02)):0};
export function resetAbyss(){
 Object.assign(abyss,{on:false,free:false,gone:false,S:null,past:0,fast:false,toNox:false,sight:0,slow:1,pace:1,own:0,far:0,r:9,h:0,fall:0,beta:0,hold:0,fell:0,used:0,push:[0,0,0],fate:{},pull:0,squeeze:0,frame:null,eye:null,power:1,grip:1,twist:[0,0,0]});resetHurt();
 Object.assign(abyss.wind,{v:[0,0,0],speed:0,G:1,along:0});Object.assign(abyss.gas,{rho:0,within:false,heat:0,glow:[0,0,0],rough:0,ahead:null});Object.assign(abyss.load,{ram:0,burn:0,field:0});
}
// The hole is the one of the page: its spin, or none, and its time scale.
// How far the horizon is, in metres. All that names a distance to the hole counts to there, as heights count to the ground.
export const horizonFar=()=>Math.max(0,hole.far-kerr.outer*UNIT);
const timeUnit=()=>{const x=s.kerr?s.chi:0;if(x!==kerr.chi)kerr.spin(x);abyss.R=clamp(s.rate,.2,2);return abyss.unit=kerr.clock/abyss.R};
// In or out of here? Trips and still views have a motion of their own. Near Nox the flight over the planet takes over once the sky of old is back, or at once from
// whoever comes too fast for that.
export function atThreshold(){
 const A=abyss,c=craft,free=!trip.on&&!(view.frame&&view.holdTo);
 timeUnit();
 if(!A.on){
  if(!free||hole.far>REACH||c.p[1]<1.5e6)return;
  const p=diskSpot(c.p),way=inDisk(c.v,c.p[0],c.p[2]).map(v=>v*A.unit/UNIT);
  // Distance per own time may be anything. As a part of light's speed it stays below one.
  A.S={p,u:kerr.taking(p,way),t:0};A.was=null;A.on=true;A.fast=false;A.past=0;A.gone=kerr.radius(p)<kerr.outer;A.own=A.far=A.fell=0;sense(0);
 }else if(!A.gone&&(!free||hole.far>RELEASE&&!hurt.dead||c.p[1]<1.1e6&&!A.past&&!A.fast&&(A.sight<.04||c.p[1]<6e5||c.speed>.35*c.p[1]))){A.on=A.free=A.fast=false;A.past=0;A.slow=A.pace=1;A.wind.speed=A.load.ram=A.load.burn=A.load.field=A.gas.rho=0;A.gas.within=false}
}
// Slow motion where things go too fast to be seen. It follows from how fast the craft
// falls, so whoever holds out over the horizon does so in full time. From the horizon to
// the end it is about the same time whatever the spin. fall: radius per own time.
export function slowNext(slow,r,fall,dt){
 const unit=abyss.unit,soon=Math.max(kerr.end,r-Math.max(0,-fall)*slow/unit);if(soon>=.62)return slow+(1-slow)*ease(1.2,dt); // far from it the clock goes as always
 const deep=(kerr.outer-kerr.end)/.1644,fast=soon<kerr.outer?mix(.0052,.0115,smooth(kerr.end,kerr.outer,soon))*deep:mix(.0115*Math.max(.5,deep),.11,smooth(kerr.outer,Math.max(.56,kerr.outer+.2),soon)),calm=smooth(.5,.62,soon),in_=r<kerr.outer?Math.max(.05,Math.abs(fall)):Math.max(0,-fall);
 const to=Math.max(calm,Math.min(1,fast*unit/Math.max(1e-4,in_)));return slow+(to-slow)*ease(to<slow?2.6:1.2,dt);
}
// Out where there is no gas the drives go as fast as in free flight. So much of that is left at r.
const openAt=(r,h)=>r<=2.2?0:clamp(Math.log(r/2.2)/Math.log(REACH/UNIT/2.2),0,1)*(1-smooth(.01,.1,gasMean(r,h).rho));
// The speed along the nose that the hands ask for now, at another place on the way. 0: rest.
export const askedAt=(r,h)=>{const g=abyss.asks;return g.more>1?g.go*g.more**(openAt(r,h)-g.open):g.go};
// One step. What the hand asks for becomes a wanted motion over the map, that a push in the
// axes of the craft, and that is cut to what the engines can still do.
// How much charge for Double Boost the engines and the supply can still hold, of 100. None without an engine.
export const reserve=()=>100*smooth(.03,.75,abyss.power)*mix(.5,1,hurt.electric);
export function fallOn(dt,I){
 const c=craft,A=abyss,S=A.S,y=c.p[1],x0=c.p[0],z0=c.p[2],grip=A.grip,q=dt*A.slow/A.unit;
 c.asked=!!(I.go||I.stop||I.steer||I.nose||I.lift||I.sink||I.boost||I.roll||I.hand);
 c.still=c.heave=0;c.power+=(1-c.power)*ease(2.4,dt);c.rho=0;c.cruise=1;c.hover=0;c.agl=y;
 // Turning, as anywhere else in space.
 const most=.92*mix(.3,1,grip);
 const stick=I.even;c.steer+=(I.steer-c.steer)*ease(stick?WEIGHT.stick:11,dt);c.nod+=(I.nose-c.nod)*ease(stick?WEIGHT.stick:24,dt);
 if(stick){c.due=(c.sticks?c.due:c.aimYaw-c.yaw)+I.mx;c.keyed=0}
 else{if(c.keyed&&!I.steer)c.aimYaw=c.yaw+c.yawRate*.12;c.keyed=I.steer;c.aimYaw+=c.steer*most*1.05*dt+I.mx}
 c.sticks=stick;c.aimPitch+=I.my;I.mx=I.my=0;c.auto=false;
 if(I.nose||Math.abs(c.nod)>.02||stick&&Math.abs(c.nods)>.01){const to=c.nod*.95*mix(.3,1,grip);c.nods=stick?follow(c.nods||0,to,dt):to;c.aimPitch=c.pitch+c.nods/5.2;c.nodded=true}else if(c.nodded){c.nodded=false;c.nods=0;c.aimPitch=c.pitch}
 c.aimPitch=clamp(c.aimPitch,-1.5,1.5);
 c.aimYaw=c.yaw+clamp(stick?c.steer*most/4.4+c.due:c.aimYaw-c.yaw,-.95,.95);
 const want=clamp((c.aimYaw-c.yaw)*4.4,-most,most),lean=clamp((stick?want:c.yawRate)*1.05+c.steer*.1,-1.12,1.12);
 if(stick){c.due-=clamp(c.due*4.4,-most,most)*dt;c.yawRate=follow(c.yawRate,want,dt*mix(.25,1,grip));leanTo(c,lean,dt,mix(.3,1,grip))}
 else c.yawRate+=(want-c.yawRate)*ease(9*mix(.25,1,grip),dt);c.yaw+=(c.yawRate+A.twist[0])*dt;
 if(!stick){c.tips=0;c.bank+=(clamp(c.yawRate*1.05+c.steer*.1,-1.12,1.12)-c.bank)*ease(6.5*mix(.3,1,grip),dt)}
 I.flick=0;c.barrel=null;if(I.roll)c.twirl+=I.roll*3.4*mix(.3,1,grip)*dt;else{const rest=Math.round(c.twirl/(2*PI))*2*PI;c.twirl+=(rest-c.twirl)*ease(3.2*grip,dt);if(Math.abs(c.twirl-rest)<.004)c.twirl=0}
 c.twirl+=A.twist[2]*dt;c.roll=c.bank+c.twirl;
 c.pitch=clamp(c.pitch+(clamp((c.aimPitch-c.pitch)*5.2*mix(.3,1,grip),-1.7,1.7)+A.twist[1])*dt,-1.55,1.55);
 // Boost
 const can=!A.free&&A.power>.04,phase=double(c,dt,I,can,LASTS.hole,mix(.35,1,A.power)),over=c.burst.part,punch=c.punch**3*Math.min(1,2*over),fire=(I.boost>0||phase==='burn'||phase==='wind')&&can;
 if(fire&&!c.fired&&c.boost<.3&&phase!=='wind')lost.push({type:'boost'});c.fired=fire;c.boost+=((fire?A.power**.5:0)-c.boost)*ease(fire?6:2.6,dt);
 let k=kerr.known(S.p,S.u);
 // The height over Nox tames the drives near its ground, and only there: who goes away from it is out of its reach at 1,900 km. And there is no seam where the rules of the
 // hole begin. Out there the craft is as fast as in the free flight it comes from, and that goes over into the speed of the drives here on the way in, outside the gas.
 const ways=nose(c.yaw,c.pitch,0).map(v=>inDisk(v,x0,z0)),[open,comes]=pastNox(S.p,ways[2]),was=A.past,tall=comes?y:mix(y,Math.max(y,8e6),smooth(1.5e6,1.9e6,y)),goes=f=>pace(tall,f)*(1+over)*A.unit/UNIT;
 const free=openAt(A.r,A.h),best=f=>{const m=f?2.2*(1+.55*over):.75;return m*Math.pow(Math.max(1,goes(f)/m),free)},held=1.15*goes(fire);
 A.past=open&&(comes||was&&dot3(k.way,ways[2])-A.fell>held)?Math.min(open,len3(k.way)>.05?pastNox(S.p,k.way)[0]:1):0;
 if(A.past)keepUp();
 // No faster than the height over Nox allows, on a way that leads onto the ground: braked only as hard as that is near. What counts is where the craft goes, not where
 // its nose looks for a moment. As soon as the way is free again, so is the craft. And as long as it is too fast for the drives near Nox, it is not left to them.
 // It is the engines that brake: switched off or dead they do not. Whoever takes over from a trip still has its speed, and is braked the same way, wherever it leads, at once.
 {const l=len3(k.way),top_=Math.max((1+over)*2.2,best(true)),may=mix(Math.min(top_,1.15*goes(true)),top_,A.past);A.fast=l>may&&(can||c.rush===1);
  if(!A.fast)c.rush=0;else if(c.rush!==1){const [clear,nears]=pastNox(S.p,k.way);c.rush=!A.past&&nears&&!clear?2:0}
  if(c.rush){const w=1+(may/l-1)*(1-Math.exp(-dt*Math.max(c.rush>1?0:5,2.5*l*UNIT/A.unit/Math.max(1e4,y))));S.u=kerr.taking(S.p,k.way.map(v=>v*w));k=kerr.known(S.p,S.u)}}
 const force=FORCE*(fire?mix(TWICE,FOUR,over)*(1+(BLOW-1)*punch):1)*(1-.67*c.wind)*A.power;
 let push=[0,0,0],before=len3(k.way);A.goal=null;A.most=0;A.asks={go:0,more:1,open:free};
 if(!A.free&&force>0&&q>0){
  // Close to Nox the old measure of speed still holds.
  const along_=dot3(k.way,ways[2]),most=best(fire),top=Math.min(most,mix(held,Math.max(held,most),A.past)),part=fire?1:Math.pow(I.go,.85),on=(fire||I.go>0)&&I.stop<.99;
  // What gravity gives along the nose in this step, and what it has given so far.
  let got=0;if(on){const F={p:[...S.p],u:[...S.u],t:0};kerr.go(F,q);got=dot3(kerr.known(F.p,F.u).way,ways[2])-along_}
  const fell=Math.max(0,got);A.fell=on?clamp(A.fell+got,0,Math.max(0,along_+fell)):0;
  // A brake pressed in part brakes in part, as anywhere else: a finger that only rests on the trigger costs a few hundredths. It once was a full stop, with all flames lit.
  // Who holds the brake at a standstill flies slowly backwards. The autopilot that brakes for a journey only wants rest: with the nose turned away, backwards is into the hole.
  const go=mix(on?top*part+A.fell:0,trip.first>=0?0:-.12*top,I.stop),goal=[0,1,2].map(i=>ways[2][i]*go+ways[1][i]*((I.lift?.5:0)-(I.sink?.5:0))*top);
  const rate=mix(fire?1.7+1.1*over+5*punch:I.go||I.lift||I.sink?1.7:.5,1.5,I.stop),e=ease(rate,dt),want=k.way.map((w,i)=>{w+=fell*ways[2][i];return w+(goal[i]-w)*e});A.goal=goal;A.rate=rate;A.most=force;
  if(on)A.asks={go:Math.max(0,go-A.fell),more:Math.max(1,goes(fire)/(fire?2.2*(1+.55*over):.75)),open:free};
  push=kerr.thrust(S,want,q);if(on){const b=dot3(push,ways[2]);if(b<0)push=along(push,ways[2],-b*(1-smooth(.02,.3,I.stop))*(A.gone?1:1-smooth(.02,.12,along_-top-A.fell)))} // too fast after a boost is another matter
  const l=len3(push);A.used+=(Math.min(1.6,l/force)-A.used)*ease(5,dt);if(l>force)push=push.map(x=>x*force/l);
 }else A.used*=1-ease(4,dt);
 A.push=A.axes.map(a=>dot3(a,push));
 A.was={p:[...S.p],u:[...S.u]};const r0=kerr.radius(S.p);
 // Inside the radius only shrinks, and where the calculation ends the craft goes no farther, however many steps a frame has.
 if(!A.gone||r0>kerr.end){kerr.go(S,q,A.drag?along(push,A.drag,1):push);const r1=kerr.radius(S.p);if(A.gone&&!(r1<=r0)||r1<.98*kerr.end){const o=kerr.polar(A.was.p);S.p=kerr.place(.999*kerr.end,o.h,o.phi);S.u=[...A.was.u]}}
 A.own+=dt*A.slow;
 const P=homeSpot(S.p),O=spotAt(...c.p);c.v=fromHome([0,1,2].map(i=>(P[i]-O[i])/dt),x0,z0);
 goTo(c,moveOn(c.p,c.v,dt,STEERED,1),dt);
 // The rest of what others read from the craft.
 const now=len3(kerr.known(S.p,S.u).way);c.speed=len3(c.v);c.along=dot3(c.v,nose(c.yaw,c.pitch,0)[2]);{const g=clamp((now-before)/dt*.8,-2,10);c.accel+=(g-c.accel)*ease(g>3||c.accel>3?30:6,dt)}c.slip=0;c.climb=c.v[1];
 c.thrust+=(Math.max(A.free?0:.10*A.power,fire?1:I.go*.62*A.power,Math.min(1,A.used)*.75*A.power)-c.thrust)*ease(5,dt);c.brake+=((I.sink?1:I.stop)-c.brake)*ease(8,dt);
 c.drift=c.driftTime=0;c.touch=c.stuck=0;c.hull*=Math.exp(-1.5*dt);c.ahead=99;c.air=99;c.heat+=(clamp(A.load.burn,0,1)-c.heat)*ease(2.2,dt);c.edge=0;
 const r=kerr.radius(S.p);
 if(r<kerr.outer&&!A.gone){A.gone=true;lost.push({type:'horizon'})}
}
// How the wind of the gas carries off what has no drive to hold against it.
const adrift=(S,rho,F)=>{const t=kerr.breeze(S,kerr.flow(S.p,HELD),F);return t.v.map(v=>v*1.4*rho*t.G*t.G*t.speed)};
// Such a craft some steps further on its way, dt seconds of the player each, through the gas as it is on average: for whoever wants to know when it is through the horizon.
// W: {S, r, slow, t}. Gives the seconds when it is, 0 as long as it is not.
export function drifts(W,n,dt){
 while(n-->0){
  const own=dt*W.slow/abyss.unit,was=W.r,o=kerr.polar(drawnFrom(W.S.p,abyss.sight));kerr.go(W.S,own,adrift(W.S,gasMean(o.r,o.h).rho));W.r=kerr.radius(W.S.p);W.t+=dt;
  if(W.r<=kerr.outer)return W.t-dt*(kerr.outer-W.r)/Math.max(1e-9,was-W.r);
  W.slow=slowNext(W.slow,W.r,(W.r-was)/own,dt);
 }
 return 0;
}
// Once a frame: what the place does to the craft.
let senseAt=0;
export function sense(dt){
 const A=abyss,c=craft,S=A.S;if(!A.on)return;
 const x=c.p[0],z=c.p[2],F=A.frame=kerr.frame(S.p,S.u),o=kerr.polar(S.p),k=kerr.known(S.p,S.u,undefined);
 A.axes=nose(c.yaw,c.pitch,c.roll).map(v=>inDisk(v,x,z));A.r=o.r;A.h=o.h;A.phi=o.phi;A.pace=k.rate;A.beta=len3(F.v);A.far+=dt*A.slow*k.rate;
 {const v=len3(k.way);A.toNox=v>.004&&pastNox(S.p,k.way)[1];A.sight=sightNext(A.sight,A.r,dt,v*dt*A.slow/A.unit)}
 // Wind, and which way the craft goes with respect to it.
 const b=kerr.breeze(S,kerr.flow(S.p),F),W=A.wind,turn=[-S.p[1],S.p[0],0],l=len3(turn)*len3(k.way);
 W.v=A.axes.map(a=>dot3(a,b.v));W.speed=b.speed;W.G=b.G;W.along=l>1e-6?dot3(turn,k.way)/l:0;
 const g=gasHere?.()||{...gasMean(kerr.radius(drawnFrom(S.p,A.sight)),A.h),glow:[0,0,0],rough:.3,ahead:null};Object.assign(A.gas,g);A.gas.within=A.gas.rho>(A.gas.within?.012:.02);
 const w=W.speed,G=W.G,much=BITE*A.gas.rho,held=1-HOLDS*c.burst.part;A.load.ram=held*much*G*G*w*w;A.load.burn=held*much*(G*G*w*w*w*.9+.10*g.heat);A.load.field=Math.sqrt(Math.max(0,much))*G*w;
 // In a flare the field of the gas breaks and joins anew. What it held becomes heat, and for a moment it is far stronger than the wind makes it.
 {const f=A.gas.fire=g.fire||0;A.load.burn+=f*(.2+.8*much);A.load.field+=f*Math.sqrt(.2+much)}
 // The wind carries the craft along: the push of what it stops.
 // Its pressure and its field help to hold the gas up, so on the whole it goes round slower than what only falls round. Who has no drive to hold against that loses his turn to it
 // and sinks inward with the disk, down to the hole. A wreck once stayed out there for good, or even drifted away from it.
 A.drag=A.free||A.power<=.04?adrift(S,A.gas.rho,F):b.v.map(v=>v*1.4*A.gas.rho*b.G*b.G*b.speed);
 // Tides along the craft, per second of its own time. Its ends lie six metres from its middle.
 const T=kerr.tide(S,F),n=1/A.unit/A.unit,M=A.axes.map(a=>[0,1,2].map(j=>T[0][j]*a[0]+T[1][j]*a[1]+T[2][j]*a[2]));
 A.tide=M.map(m=>A.axes.map(a=>dot3(m,a)*n));
 {let hi=[.4,.5,.76],lo=[.76,.4,.5];const s=1e-9+2*Math.max(...A.tide.flat().map(Math.abs)),at=(v,o)=>A.tide.map((m,i)=>dot3(m,v)*o+s*v[i]);for(let i=0;i<24;i++){hi=unit(at(hi,1));lo=unit(at(lo,-1))}A.stretch=hi;A.pull=(len3(at(hi,1))-s)*12/9.81;A.squeeze=(len3(at(lo,-1))-s)*12/9.81}
 if((senseAt-=dt)<=0){senseAt=.12;A.fate=kerr.fate(S);A.fall=A.fate.way||0;A.hold=kerr.hold(S.p)/(FORCE*Math.max(.001,A.power))}
 A.slow=slowNext(A.slow,A.r,A.fall,dt);
 const e=A.sight*A.sight*(3-2*A.sight);
 const a=clamp(debt/STEP,0,1),B=A.was,P=B?S.p.map((x,i)=>mix(B.p[i],x,a)):S.p,U=B?S.u.map((x,i)=>mix(B.u[i],x,a)):S.u;
 // It follows at once, but never from one picture to the next.
 const to_=eyeOf(P,U,e),was=dt>0&&A.eye?A.eye.u:to_;A.eye={p:P,u:was.map((v,i)=>v+(to_[i]-v)*ease(12,dt))};
}
// On trips and in still views: the place as it is, at rest, and the sky of old where that fits.
export function senseFar(dt){
 const A=abyss;if(A.on)return;const c=craft,back=view.leaving,at=back?view.p:c.p,far=(back?holeFar(at):hole.far)/UNIT; // on the way back to the still page the camera goes alone
 if(A.sight<=0&&(far>2.3||at[1]<1e6))return;
 // Its eye is chosen as anywhere else. At rest it cannot be close to the hole: there all light drew together to a point, and the picture was black for seconds.
 const p=diskSpot(at);A.r=kerr.radius(p);A.h=p[2]/A.r;A.eye={p,u:eyeOf(p,A.eye?A.eye.u.map(v=>v*Math.exp(-2*dt)):[0,0,0])};A.sight=clamp(A.sight-dt/(back?1.5:5),smooth(2.6,2.3,A.r),1);A.pull=A.squeeze=0;A.axes=nose(c.yaw,c.pitch,c.roll).map(v=>inDisk(v,c.p[0],c.p[2]));
}
// Put the craft somewhere near the hole at once. way: motion per own time, over right, up and nose of the disk's frame.
export function abyssAt({r=2,h=.1,phi=1.57,way=[0,0,0],yaw,pitch,sight=sightAt(r)}){
 trip.on=false;trip.first=-1;timeUnit();const p=kerr.place(r,h,phi),q=chartOf(homeSpot(p));turnSky(q[0],q[2],q[1]);setTilt(q[1]);
 const to=bearing(holeF);placeCraft(q,yaw===undefined?to[0]:to[0]+yaw,pitch===undefined?to[1]:pitch);snapCamera();cutTo();view.frame=null;view.hold=0;view.held=0;
 Object.assign(abyss,{on:true,S:{p,u:r>kerr.still*1.09?kerr.taking(p,way):[...way],t:0},was:null,past:0,fast:false,toNox:false,sight,gone:r<kerr.outer});senseAt=0;sense(0);return abyss;
}

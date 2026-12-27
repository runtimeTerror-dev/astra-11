// Hands that are not there: flies the real flight of tools/test/lab/rig.mjs with a controller in Node, keeps every order that goes to its motors, and works
// out what they do with it. So what is felt can be drawn and measured where nobody can hold it.
//   const T=world({});begin(T,0);const r=feelOut(T,{sec:6,hands:(t,H)=>{H.go=1}});  r.orders [s, ms, strong, weak, left, right], r.felt every 2 ms, r.said events
import {turn} from '../../../src/touch/motors.js';
// effects: what the browser says it can do, 'pulse' for a controller with one motor and the older way to it, [] for one without any.
export const controller=(effects=['dual-rumble','trigger-rumble'],clock=()=>0)=>{
 const orders=[],p={index:0,id:'none',vibrationActuator:effects.length?{effects,playEffect(kind,o){if(!effects.includes(kind))throw TypeError(kind);orders.push([clock(),o.duration,o.strongMagnitude,o.weakMagnitude,o.leftTrigger||0,o.rightTrigger||0,kind]);return {then(){}}},reset(){orders.push([clock(),0,0,0,0,0,'reset']);return {then(){}}}}:null};
 if(effects==='pulse'){p.vibrationActuator=null;p.hapticActuators=[{pulse(v,ms){orders.push([clock(),v?ms:0,v,0,0,0,v?'pulse':'reset']);return {then(){}}}}]}
 p.orders=orders;return p};
// What four motors do with these orders, every `dt` seconds up to `sec`: how hard they shake. slow: how much slower they are than touch/motors.js believes, late: seconds on the way.
export function motorsOf(orders,sec,{dt=.002,slow=1,late=0}={}){
 const is=[0,0,0,0],now=[0,0,0,0],out=[];let k=0,ends=-1;
 for(let t=0;t<sec;t+=dt){while(k<orders.length&&orders[k][0]+late<=t){const o=orders[k++];for(let i=0;i<4;i++)now[i]=o[2+i];ends=o[0]+late+o[1]/1000}if(t>=ends)now.fill(0);turn(is,now,dt/slow);out.push(is.map(x=>x*x))}
 return out;
}
// hands(t, hand, T) moves sticks and triggers: hand.go, stop, steer, nose, roll, and hand.down.add('boost'). each(t,T) may put the world round it.
export function feelOut(T,{sec,fps=82,hands,each,effects,settings,keep}){
 let t=0;const pad=controller(effects,()=>t),H=T.hand,dt=1/fps,want=[],lines=[],n0=T.events.length,w0=T.wall;Object.assign(T.prefs.pad,settings);H.by='pad';T.pad.raw=pad;
 while(t<sec-1e-9){hands?.(t,H,T);each?.(t,T);T.tick(dt);t+=dt;want.push([t,...T.touchDesk.want]);
  const c=T.craft;lines.push([t,c.speed,c.accel,c.over,c.energy,T.touchDesk.room,T.touchDesk.load,...(keep?keep(T):[])])}
 const said=T.events.slice(n0).map(e=>({...e,t:e.t-w0/1000}));H.by='keys';T.pad.raw=null;
 return {sec,fps,want,lines,orders:pad.orders,felt:motorsOf(pad.orders,sec),said}}
// In numbers: mean and most of each motor, share of the time above .6 and at rest, orders a second.
export function numbers(r,from=0,to=r.sec){
 const F=r.felt.filter((_,i)=>i*.002>=from&&i*.002<to),n=F.length,f=x=>+x.toFixed(3),O=r.orders.filter(o=>o[0]>=from&&o[0]<to&&o[1]);
 return {mean:[0,1,2,3].map(i=>f(F.reduce((s,x)=>s+x[i],0)/n)),most:[0,1,2,3].map(i=>f(Math.max(...F.map(x=>x[i])))),strong:f(F.filter(x=>Math.max(...x)>.6).length/n),rest:f(F.filter(x=>Math.max(...x)<.05).length/n),orders:f(O.length/(to-from))}}

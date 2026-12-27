// A damaged craft stands on Nox. (a) hands off, (b) the hand moves the mouse gently all the time to look at the damage, (c) a nudge every 2.5 s, (d) takes off while the pieces come back.
import {world,fly,keys} from './rig.mjs';
const f=(x,n=2)=>Number(x).toFixed(n);
// Trips are refused in the gas; here one is allowed, only to bring the damaged craft home.
const NOGAS=[["abyss.on&&abyss.gas.within?","0?"]];
function home(){const T=world({patch:NOGAS});T.timeUnit();T.abyssAt({r:1.6,h:0,phi:1.3});fly(T,14);T.travel(0);fly(T,60,60,t=>!(!T.trip.on&&t>1));keys(T);return T}
for(const [name,hand] of [['hands off',()=>0],['mouse 4 px a frame, 60 s',()=>4],['a nudge of 6 px every 2.5 s',(t,n)=>n%150===0?6:0]]){
 const T=home(),lost=T.hurt.lost,whole=T.hurt.whole;let n=0,at=null;const e0=T.events.length,s0=T.said.length;
 fly(T,60,60,t=>{n++;const p=hand(t,n);if(p){T.input.mx+=(n%120<60?1:-1)*p*.00135;T.input.hand+=p}if(T.events.slice(e0).some(e=>e.type==='repair'&&e.done)){at=t;return false}});
 console.log(name.padEnd(32),'lost',lost,'whole',f(whole),'-> repaired after',at===null?'NEVER (60 s)':f(at,1)+' s','| still',f(T.craft.still,1),'agl',f(T.craft.agl,1),'speed',f(T.craft.speed,2),'| said',T.said.slice(s0).join(' / ')||'nothing');
}

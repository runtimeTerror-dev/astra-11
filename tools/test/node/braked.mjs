// Somebody falls at the hole and chooses a journey away from it. The autopilot once began it with the way the craft had, took five seconds to turn that, knew nothing of the
// pull there, and led the craft through the inside of the horizon and out again. Now it brakes the fall first, with the craft's own drives, and leaves from where that is over.
//   node tools/test/node/braked.mjs [part of a name]
import {world,keys} from '../lab/rig.mjs';
const only=process.argv[2]||'',HZ=60;let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const plain=t=>t.replace(/[\u200b-\u200d\u2060-\u2064\ufeff]/g,''),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const make=chi=>{
 const T=world({chi,rate:.56});T.timeUnit();const A=T.abyss,c=T.craft,Z=T.trip,at=n=>T.places.findIndex(p=>p.name===n);
 const far=()=>{const P=T.spotAt(...c.p),d=[0,1,2].map(i=>(P[i]-T.HOLEAT[i])/T.UNIT);return T.kerr.radius([dot(d,T.ASIDE),dot(d,T.FRONT),dot(d,T.POLE)])};
 // Dives from a bit farther out, with these keys, down to r.
 const dive=({r,h=.2,yaw=0,key='ShiftLeft'})=>{T.restart(null,0,T.places[0]);T.resetTale();T.resetHurt();T.fresh();c.energy=100;T.abyssAt({r:r+1.2,h,phi:1,yaw});keys(T,key);for(let n=0;n<25*HZ&&A.r>r;n++)tick();keys(T);T.lost.length=0};
 const tick=()=>{T.hurt.shield=1;A.gas.within=false;T.tick(1/HZ)};
 // On the way until it is there. each(t): what somebody does meanwhile.
 const ride=(each,most=50)=>{const o={low:9,brakes:0,turned:9,inside:0,words:new Set()};let t=0;for(;t<most&&(Z.on||Z.first>=0);t+=1/HZ){const first=Z.first>=0;each?.(t);tick();const r=far();if(first){o.brakes=t;o.turned=r;o.words.add(plain(T.tale.word))}o.low=Math.min(o.low,r);if(r<T.kerr.outer)o.inside+=1/HZ}o.t=t;return o};
 return {T,A,c,Z,at,far,dive,tick,ride};
};
for(const [chi,r,h,yaw,key,to] of [[.9,2,.2,0,'ShiftLeft','Nox Valley'],[.9,1.2,.2,0,'ShiftLeft','Nox Valley'],[.9,1.2,.2,.4,'ShiftLeft','Disk Plane'],[.9,.9,.9,0,'ShiftLeft','Wide Angle'],[.9,.8,.2,0,'KeyW','Nox Valley'],[0,1,.2,0,'ShiftLeft','Black Hole'],[.998,.85,.2,0,'ShiftLeft','Nox Valley']]){
 const name=`spin ${chi}, ${key==='KeyW'?'by hand':'with boost'} at r ${r}${h>.5?' over the pole':''}${yaw?' beside it':''}, to ${to}`;if(!name.includes(only))continue;
 const {T,Z,at,dive,ride}=make(chi);dive({r,h,yaw,key});T.travel(at(to));const first=Z.first>=0,o=ride();
 ok(name,first&&!o.inside&&o.low>.93*o.turned&&Z.done?.name===to&&[...o.words].some(w=>/autopilot brakes the fall/.test(w))&&!T.hurt.dead,`brakes ${o.brakes.toFixed(1)} s, turned at r ${o.turned.toFixed(2)}, nearest ${o.low.toFixed(2)}${o.inside?', INSIDE THE HORIZON '+o.inside.toFixed(1)+' s':''}, there after ${o.t.toFixed(0)} s`);
}
if('hands'.includes(only)||!only){
 {const {T,c,Z,at,dive,ride}=make(.9);dive({r:1.6});T.travel(at('Nox Valley'));const o=ride(t=>keys(T,...(t>1.2?['KeyA']:[])),3),yaw=c.yaw;for(let n=0;n<30;n++)T.tick(1/HZ);ok('hands: any key takes the craft back while the autopilot brakes',Z.first<0&&!Z.on&&o.t<1.4&&Math.abs(c.yaw-yaw)>.1,`after ${o.t.toFixed(2)} s, and it turns by ${(57.3*Math.abs(c.yaw-yaw)).toFixed(0)} degrees`)}
 {const {T,A,Z,at,dive,ride}=make(.9);dive({r:1.6});T.travel(at('Nox Valley'));const o=ride(()=>keys(T,'ShiftLeft'));ok('hands: a key still held from before does not',Z.done?.name==='Nox Valley',`there after ${o.t.toFixed(0)} s`)}
 {const {T,A,Z,at,dive,ride}=make(.9);dive({r:1.4});A.free=T.gauges.free=true;for(let n=0;n<20;n++)T.tick(1/HZ);T.travel(at('Nox Valley'));const o=ride();ok('hands: with the engines off it starts them',!A.free&&!o.inside&&Z.done?.name==='Nox Valley',`turned at r ${o.turned.toFixed(2)}`)}
 {const {T,A,Z,at,dive,ride,tick}=make(.9);dive({r:1.2});keys(T,'ShiftLeft');for(let n=0;n<20*HZ&&!T.gauges.past;n++)tick();const yes=T.travel(at('Nox Valley'));ok('hands: past the last way out no journey begins',T.gauges.past&&!yes&&Z.first<0&&!Z.on,T.noWay())}
 {const {T,A,Z,at,dive,ride}=make(.9);dive({r:1.4});T.travel(at('Nox Valley'));for(let n=0;n<30;n++)T.tick(1/HZ);T.travel(at('Disk Plane'));const o=ride();ok('hands: another place chosen meanwhile is the one it goes to',Z.done?.name==='Disk Plane',`there after ${o.t.toFixed(0)} s`)}
 {const {T,A,Z,at}=make(.9);T.restart(null,0,T.places[0]);T.resetTale();T.resetHurt();T.fresh();T.abyssAt({r:3,h:.3,phi:1,yaw:2.4});keys(T);for(let n=0;n<60;n++)T.tick(1/HZ);T.travel(at('Nox Valley'));ok('hands: who does not fall leaves at once',Z.on&&Z.first<0)}
}
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);

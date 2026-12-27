// What the readings say about the gas is what one sees. Six hundred kilometres over the disk, in clear space, they told of plasma and of standing in the disk.
// Now one word says for all of them whether the craft stands in the gas (abyss.gas.within): the reading of the place, the title, the warning of a hot hull, the
// log, and whether a journey may start. How the gas blows is told in it, and when the way leads into it. node tools/test/node/within.mjs
import {world,begin,fly,keys} from '../lab/rig.mjs';
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const T=world(),A=T.abyss,c=T.craft;T.timeUnit();
// Down through the disk by hand and out below.
const down=(key,h0)=>{
 begin(T,6);T.resetHurt();T.fresh();T.abyssAt({r:1.7,h:h0,phi:1.57});const p=A.S.p,q=T.kerr.place(1.45,0,1.57),d=q.map((v,i)=>v-p[i]),l=Math.hypot(...d),b=T.bearing(T.fromDisk(d.map(v=>v/l),c.p[0],c.p[2]));c.yaw=c.aimYaw=b[0];c.pitch=c.aimPitch=b[1];keys(T,key);
 const rows=[],from=T.said.length;fly(T,key==='KeyW'?14:7,60,()=>{T.resetHurt();const t=T.trip&&T.inGas?T.inGas():'';rows.push({h:A.h*A.r*T.UNIT/1e3,rho:A.gas.rho,within:A.gas.within,wind:T.gauges.need.wind||0,plasma:T.gauges.need.plasma||0,no:!!t,meet:T.gauges.meet||0,said:T.said.slice(from).some(s=>s.startsWith('announce: The disk'))});if(!A.on||A.h*Math.sign(h0)<-.14)return false});
 return rows};
for(const [key,h0] of [['KeyW',.2],['KeyW',-.2],['ShiftLeft',.22]]){
 const R=down(key,h0),name=(h0>0?'from above':'from below')+(key==='KeyW'?', by hand':', with boost'),inside=R.filter(o=>o.within),first=inside[0],last=inside.at(-1),turns=R.filter((o,i)=>i&&o.within!==R[i-1].within).length;
 ok(name+': once into the gas and once out of it',turns===2,turns+' changes');if(!first)continue;
 ok(name+': the word begins and ends at the gas one sees',Math.abs(first.h)<520&&Math.abs(last.h)<520&&R.every(o=>o.within||o.rho<.021)&&inside.every(o=>o.rho>.011),`${first.h.toFixed(0)} to ${last.h.toFixed(0)} km from the middle, density there ${Math.max(...inside.map(o=>o.rho)).toFixed(2)}`);
 ok(name+': journeys and the title go by the same word',R.every(o=>o.no===o.within)&&!R[R.indexOf(first)-1].said&&inside.at(-1).said);
 const quiet=R.filter(o=>Math.abs(o.h)>900&&!o.meet&&R.indexOf(o)<R.indexOf(first));ok(name+': in clear space nothing is said about gas',!quiet.length||quiet.every(o=>o.wind<.02&&o.plasma<.02),quiet.length?`${quiet.length} steps, at most ${Math.max(...quiet.map(o=>o.wind)).toFixed(2)}`:'the gas is on the way all the time');
 const before=R.slice(0,R.indexOf(first)).filter(o=>o.meet>0);ok(name+': and it is told before the craft gets there',before.length>10,`${(before.length/60).toFixed(1)} s ahead`);
}
// Far over the disk, along it: no word about gas at all.
begin(T,6);T.abyssAt({r:2.6,h:.16,phi:1.57,yaw:1.4,pitch:0});keys(T,'KeyW');let most=0;fly(T,4,60,()=>{most=Math.max(most,T.gauges.need.wind||0,T.gauges.need.plasma||0)});ok('along the disk, high over it',most<.02,'at most '+most.toFixed(2)+', '+(A.h*A.r*T.UNIT/1e3).toFixed(0)+' km over it');
// Close to the hole even the thin haze over the disk costs the shield. Then the reason is told by the time a tenth of it is gone.
begin(T,T.places.findIndex(p=>p.name==='Black Hole'));T.resetHurt();T.fresh();keys(T,'ShiftLeft');let told=null;fly(T,16,60,()=>{if(T.hurt.shield<.9){told={plasma:T.gauges.need.plasma||0,wind:T.gauges.need.wind||0,r:A.r,rho:A.gas.rho,load:A.load.ram+A.load.burn};return false}});
ok('low over the disk close to the hole: the haze that costs the shield is told',told&&told.plasma>.5&&told.wind>.5,told?`at r ${told.r.toFixed(2)}, density ${told.rho.toFixed(4)}, load ${told.load.toFixed(2)}: plasma ${told.plasma.toFixed(2)}, wind ${told.wind.toFixed(2)}`:'the shield held');
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);

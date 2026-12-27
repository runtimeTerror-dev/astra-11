// Whoever holds the nose on the hole gets there, from every place of the menu at the hole, with boost or without, and nobody steering: no wall in the open sky, no
// distance at which it stops. From the Wide Angle it did, for Nox stands beside that way (see past.mjs). node tools/test/node/ways.mjs
import {world,begin,fly,keys} from '../lab/rig.mjs';
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const T=world();T.timeUnit();const A=T.abyss,c=T.craft,radius=()=>A.on?A.r:T.kerr.radius(T.diskSpot(c.p));
for(const [key,most] of [['ShiftLeft',26],['KeyW',52]])for(const from of ['Black Hole','Disk Plane','Polar View','Wide Angle','Einstein Ring','Planet Transit']){
 begin(T,T.places.findIndex(p=>p.name===from));keys(T,key);let low=9,since=0,stood=0,there=null;
 fly(T,most,30,t=>{T.resetHurt();const r=radius();if(r<low-.002){low=r;since=t}else if(t>2)stood=Math.max(stood,t-since);if(r<.6){there=t;return false}});
 ok(`${from}, ${key} held`,there!==null&&stood<1.5,there===null?`came no closer than r ${low.toFixed(2)} in ${most} s, and stood for ${stood.toFixed(0)} s`:`at r .6 after ${there.toFixed(1)} s, never more than ${stood.toFixed(1)} s without coming closer`);
}
// A finger that rests on the brake of the controller costs as much as it presses. It once was a full stop at the hole, with all flames lit.
for(const [name,boost,most,secs] of [['boost',1,1.12,30],['the trigger',0,1.12,40]]){
 const goes=b=>{begin(T,T.places.findIndex(p=>p.name==='Black Hole'));T.resetHurt();keys(T);T.letPad();T.hand.by='pad';if(boost)T.hand.down.add('boost');T.hand.go=1;T.hand.stop=b;let there=99;fly(T,secs,30,t=>{T.resetHurt();if(radius()<.6){there=t;return false}});T.letPad();return there},free=goes(0),rests=goes(.05),half=goes(.35);
 ok(`${name} held and a finger resting on the brake`,free<secs&&rests<most*free&&half>1.2*free,`at r .6 after ${free.toFixed(1)} s, with a twentieth of the brake after ${rests.toFixed(1)} s, with a third of it after ${half>98?'more than '+secs:half.toFixed(1)} s`);
}
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);

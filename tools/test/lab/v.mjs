import {world,begin,fly,keys} from './rig.mjs';
const f=(x,n=2)=>Number(x).toFixed(n);
// The trip to a place near the hole, then V while the still view is held: as built and with a cure.
const old="if(!A.on){tell('The engines rest only near the hole');return}",neu="if(!A.on&&view.holdTo&&!trip.on){view.holdTo=0;atThreshold()}if(!A.on){tell('The engines rest only near the hole');return}";
for(const [name,patch] of [['as built',[]],['cured',[[old,neu]]]])for(const i of [6,9,8,2]){
 const T=world({patch});T.timeUnit();begin(T,0);fly(T,2);T.travel(i);fly(T,60,60,t=>!(!T.trip.on&&t>1));fly(T,5);const n=T.said.length,r=T.kerr.radius(T.diskSpot(T.craft.p)),held=T.view.hold,to=T.view.holdTo;T.engineSwitch();fly(T,3);
 console.log(name.padEnd(8),'V 5 s after arriving at',T.places[i].name.padEnd(13),'r',f(r),'held',f(held),to,'->',T.said.slice(n).join(' / ')||'nothing','| engines off',T.abyss.free,'ground on',T.abyss.on,'fall',f(T.abyss.fall,3));
}

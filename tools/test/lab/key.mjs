// The key V right after a trip has arrived, and hands off near the hole without it.
import {world,begin,fly,keys,rad3,spotR} from './rig.mjs';
const f=(x,n=2)=>Number(x).toFixed(n);
for(const [name,patch] of [['build',[]]])for(const to of [6,9,8,2,0]){const T=world({patch});T.timeUnit();begin(T,to===10?4:10);fly(T,2,60);const ok=T.travel(to);fly(T,60,60,t=>!(!T.trip.on&&t>1));fly(T,5,60);const s0=T.said.length,on0=T.abyss.on;T.engineSwitch();fly(T,1,60);const free=T.abyss.free,hold=T.view.holdTo;const r0=spotR(T);let at=null;fly(T,90,60,t=>{if(T.abyss.gone){at=t;return false}});
 console.log(name.padEnd(9),T.places[to].name.padEnd(15),'trip',ok,'| r',f(r0),'ground before',on0,'| V: engines off',free,'still view held',hold,'|',T.said.slice(s0,s0+2).join(' / '),'| through the horizon',at===null?'not in 90 s, r '+f(spotR(T)):'after '+f(at,0)+' s')}
for(const r of [.6,1.2]){const T=world();T.timeUnit();T.abyssAt({r,h:.2,phi:1.3});keys(T);fly(T,60,60);console.log('hands off, engines on, from r',r,'| 60 s later r',f(spotR(T),3),'| said',T.said.join(' / ').slice(0,300))}

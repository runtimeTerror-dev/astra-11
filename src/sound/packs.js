// Which packs of recordings belong in memory right now. `first` always; the others by what is near, and while there is room, by habit.
import {MOST,READY} from './bank.js';
import {lim} from './parts.js';
const HABIT=['jump','break','canyon','sea','high','fire','hole']; // the order in which the rest comes when nothing calls for it
// Seconds of flight before that. The first minute asks for what it needs and for no more, and what may be needed soon waits until the take-off runs smoothly.
const SOON=5,CALM=60;
// 0 not needed, 1 may be needed soon, 2 now. S.packs says it outright. Where a journey ends on the ground, what is heard there is fetched on the way.
export function calls(S){
 if(S.packs)return Object.fromEntries(S.packs.map(n=>[n,2]));
 const deep=S.deep||{},storm=S.storm||0,trip=S.trip||{},alt=S.alt||0,has=c=>{for(const n of S.near||[])if(n.cue===c)return 2;return 0},low=alt<6000&&!deep.on?1:0,to=trip.on&&trip.to,there=to&&(to.rest||to.eye||[0,1e9])[1]<6000?1.7:0,hole=deep.on?2:(S.holeNear||0)>.05?1.5:0;
 return {jump:trip.on||(trip.charge||0)>0||(trip.warp||0)>0?2:0,canyon:(S.rock||0)>.1||storm>.05?2:low*.4,sea:Math.max((S.sea||0)>.01?2:0,has('surf'),there,storm>.3?1.6:0),fire:Math.max(storm>.3?1.5:0,(S.lava||0)>.02||(S.roar||0)>.02||(S.ash||0)>0?2:0,has('column'),has('lava'),has('vent_hot'),has('cloud_run'),there),
  high:alt>3500||(S.space||0)>.01||(S.storm||0)>.05||(S.heat||0)>.05?1.8:trip.on?1:0,break:Math.max(hole,storm>.3?1.4:0,(S.whole??1)<.999||(deep.whole??1)<.999?2:0,low*.6),hole};
}
export function makePacks(bank,{most=MOST,said=()=>{}}={}){
 let wait=0,busy=null,age=0;const last={};
 const fits=(name,k,C)=>{
  const need=bank.size(name);let over=bank.MB(true)+need+READY-most;if(over<=0)return true;
  const out=[];for(const p of [...bank.packs.values()].filter(p=>p.state==='there'&&p.name!=='first'&&p.name!=='music'&&p.name!==name).sort((a,b)=>(C[a.name]||0)-(C[b.name]||0))){if((C[p.name]||0)>=k-.2)break;out.push(p);over-=p.MB;if(over<=0)break}
  if(over>0&&k<2)return false;for(const p of out){bank.dropPack(p.name);said(p.name,false)}return true;
 };
 return {
  // least: fetch only what is called for as much as that
  look(S,dt,least=0){
   if(!least)age+=dt;if(busy||(wait-=dt)>0)return;wait=.5;if(bank.state('first')!=='there')return;const C=calls(S);for(const k in C){last[k]=Math.max(C[k],(last[k]||0)-.04);C[k]=last[k]}
   // How much a pack takes is only known when it is there. If it was too much, the one that matters least goes again.
   if(bank.MB(true)+READY>most+.5){const p=[...bank.packs.values()].filter(p=>p.state==='there'&&(C[p.name]??2)<2).sort((a,b)=>C[a.name]-C[b.name])[0];if(p){bank.dropPack(p.name);said(p.name,false);return}}
   C.first=2;const t=performance.now(),list=[...bank.packs.values()].filter(p=>p.name!=='music'&&(p.state==='none'||p.lost?.length&&p.again<t)).map(p=>p.name).sort((a,b)=>lim(C[b]||0,0,2)-lim(C[a]||0,0,2)||HABIT.indexOf(a)-HABIT.indexOf(b));
   for(const n of list){const k=C[n]||0;if(k<least||k<1&&age<(k>.2?SOON:CALM))break;if(!fits(n,Math.max(.1,k),C))continue;busy=n;if(k<1)wait=2;bank.loadPack(n,undefined,k<1?3:Infinity).then(ok=>{busy=null;if(ok)said(n,true)});return}
  },
  get busy(){return busy},
 };
}

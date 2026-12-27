// Three minutes with everything in the real page, flown by a controller that is not there and not drawn, so it takes half a minute: do the hands get enough
// rest, and what do they get from the real wind, water and rock?
//   node tools/test/turn.mjs 160 node tools/test/fly.mjs tools/test/scenes/touchlong.mjs [out]      writes out/long.json: legs, orders, events, what the layers knew
import fs from 'node:fs';import path from 'node:path';
import {simPad} from '../simpad.mjs';
const AIR='Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b22)'; // his, over Bluetooth
export const options={early:simPad({id:AIR})};
// Where, how fast it goes there, how long, and what the hands do: [second, button or stick, how far]
const RT=7,LT=6,A=0,LB=4,B=1,LEGS=[
 {name:'Off the ground, down the valley',at:'valley',s:26,hands:[[1.5,A,1],[3,A,0],[3.5,RT,.6],[6,RT,1],[9,'left',.35,0],[10.5,'left',-.5,0],[12,'left',.2,0],[13,'left',0,0],[14,'left',.95,0],[15.2,'left',0,0],[17,RT,0],[17.4,LT,1],[19.5,LT,0],[20.5,RT,1]]},
 {name:'Boost',at:[0,'+70',-5330,0,2],v:190,s:12,hands:[[0,RT,1],[2,LB,1],[5,LB,0]]},
 {name:'Double Boost, until it is used up',at:[0,'+90',-5330,0,3],v:190,s:26,hands:[[0,RT,1],[2,LB,1],[2.08,LB,0],[2.25,LB,1],[2.33,LB,0]]},
 {name:'Low over the sea',at:'sea',v:150,s:18,hands:[[0,RT,.75],[5,'left',0,-.28],[7,'left',0,0],[11,'left',.5,0],[13,'left',0,0]]},
 {name:'A volcano',at:'volcano0',v:200,s:18,hands:[[0,RT,.7],[6,'left',.4,0],[9,'left',-.4,0],[12,'left',0,0]]},
 {name:'A canyon',at:[44050,'+15',40600,12,0],v:130,s:16,hands:[[0,RT,.6],[5,'left',.25,0],[6.5,'left',0,0],[8,B,1],[8,'left',.7,0],[9.2,B,0],[9.2,'left',0,0]]},
 {name:'High and straight',at:[0,12000,-5330,0,2],v:600,s:28,hands:[[0,RT,.7]]},
 {name:'The disk',hole:{r:1.6,h:.05,phi:1.2,yaw:.6},s:22,hands:[[0,RT,.8],[8,RT,0]]},
 {name:'In space',at:'orbit',v:1500,s:14,hands:[[1,RT,1],[7,RT,0]]}];
export default async f=>{
 const {c}=f,out=[];
 await c.ev(`(()=>{const T=A.flight.T,L=window.__long={said:[],seen:[],hands:[],plays:[],t0:0,n:0,cost:0},s=T.systems.find(s=>s.name==='touch'),real=window.__real,tick=s.tick,event=s.event,own=navigator.getGamepads,desk=T.touchDesk,play=desk.play;
  // Every blow that was asked for, and whether it was let in
  desk.play=(...a)=>{const at=(performance.now()-L.t0)/1000;play(...a);L.plays.push([+at.toFixed(3),a[0],+(+a[1]).toFixed(2),+(a[2]||0).toFixed(2),+(a[3]||0).toFixed(2),desk.voices.some(v=>v.b&&v.name===a[0]&&v.fresh)?1:0])};
  s.event=(e,q)=>{L.said.push([(performance.now()-L.t0)/1000,e.type,e.step||'',+(+(e.force??e.size??e.v??0)||0).toFixed(2)]);const a=real();event(e,q);L.cost+=real()-a};
  s.tick=(dt,q,c)=>{const a=real();tick(dt,q,c);L.cost+=real()-a;if(L.n++%6===0){const S=T.sensed;L.seen.push([+((performance.now()-L.t0)/1000).toFixed(3),...['push','over','accel','across','speed','rough','low_','sea','wallL','wallR','warm','ash','gas','gust','tide','lift','cushion','scrape','whole','drift','mach','heat'].map(k=>+(+S[k]).toFixed(3)),+T.craft.agl.toFixed(1),+T.craft.energy.toFixed(1)])}};
  navigator.getGamepads=()=>{const t=(performance.now()-L.t0)/1000;while(L.hands.length&&L.hands[0][0]<=t){const [,w,a,b]=L.hands.shift();typeof w==='string'?__pad.stick(w,a,b):__pad.button(w,a)}return own()}})()`);
 for(const g of LEGS){
  await c.ev('__pad.rest()');if(g.hole)await f.run(`T.abyssAt(${JSON.stringify(g.hole)});return 1`);else await f.at(g.at,{speed:g.v??null,wait:1.2});if(g.hole)await f.sleep(900);
  await f.run("T.craft.energy=100;T.hand.by='pad';return 1");await f.go();
  await c.ev(`(()=>{const L=__long;L.said=[];L.seen=[];L.plays=[];L.n=L.cost=0;L.hands=${JSON.stringify(g.hands)};L.first=__pad.sent.length;L.t0=performance.now()})()`);
  await f.skip(g.s,{settle:0});
  const r=JSON.parse(await c.ev(`JSON.stringify({said:__long.said,plays:__long.plays,seen:__long.seen,cost:__long.cost/__long.n,n:__long.n,why:A.flight.T.touchState().why,state:A.flight.state,orders:__pad.sent.slice(__long.first).map(o=>[+((o[0]-__long.t0)/1000).toFixed(4),o[2].duration||0,o[2].strongMagnitude||0,o[2].weakMagnitude||0,o[2].leftTrigger||0,o[2].rightTrigger||0])})`));
  out.push({name:g.name,s:g.s,...r});console.log('  ',g.name+':',r.orders.length,'orders,',(1000*r.cost).toFixed(0),'us a picture,',r.state,r.why,[...new Set(r.said.map(e=>e[1]+(e[2]?' '+e[2]:'')))].join(', ').slice(0,300));
 }
 fs.writeFileSync(path.join(f.out,'long.json'),JSON.stringify(out));await f.wrong();
};

// What the hands feel in the real page, with a controller that is not there (tools/test/simpad.mjs): every order to its motors against the events of the flight.
//   node tools/test/turn.mjs 200 node tools/test/fly.mjs tools/test/scenes/touch.mjs [out]      writes out/tape.json: orders, events, what the layers were told
import fs from 'node:fs';import path from 'node:path';
import {simPad} from '../simpad.mjs';
// His own, over Bluetooth; WIRE=1: by cable.
export const options={early:simPad(process.env.WIRE?{}:{id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b22)'})};
export default async f=>{
 const {c}=f,say=(...a)=>console.log('  ',...a),pad=x=>c.ev('void __pad.'+x);
 await c.ev(`(()=>{const T=A.flight.T,L=window.__tape={t0:performance.now(),said:[],orders:[],seen:[],cost:0,most:0,n:0,each:[],last:0};
  const real=window.__real,s=T.systems.find(s=>s.name==='touch');
  const tick=s.tick,event=s.event;s.event=(e,q)=>{L.said.push([performance.now()-L.t0,e.type,e.step||'',+(e.force??e.size??e.v??0).toFixed?.(2)||0]);const a=real();event(e,q);L.last+=real()-a};
  s.tick=(dt,q,c)=>{const a=real();tick(dt,q,c);const d=real()-a+L.last;L.last=0;L.cost+=d;L.n++;L.each.push(d);if(d>L.most)L.most=d;const S=T.touchDesk&&T.sensed;L.seen.push([performance.now()-L.t0,...['push','burn','over','accel','across','speed','rough','low_','sea','wallL','wallR','warm','ash','gas','gust','lift','scrape','whole','cushion'].map(k=>+(+S[k]).toFixed(3)),...T.touchDesk.want.map(x=>+x.toFixed(3))])};
 })()`);
 const mark=()=>c.ev('__pad.sent.length'),since=n=>c.ev(`JSON.stringify(__pad.sent.slice(${n}).map(o=>[o[0],o[1],o[2].duration,o[2].strongMagnitude,o[2].weakMagnitude,o[2].leftTrigger,o[2].rightTrigger]))`).then(JSON.parse);
 await pad('button(0,1)');await f.sleep(60);await pad('button(7,1)');await f.sleep(1500);await pad('button(0,0)');await f.sleep(2500);
 say('off the ground and dry thrust:',await mark(),'orders',await f.T("JSON.stringify([T.hand.by,Math.round(T.craft.speed),T.touchState()])"));
 await pad('button(4,1)');await f.sleep(2200);await pad('button(4,0)');await f.sleep(900);
 await pad('tap(4,70)');await f.sleep(160);await pad('button(4,1)');await f.sleep(3200);await f.shot('double');await pad('button(4,0)');await f.sleep(1500);
 await pad("stick('left',.9,0)");await f.sleep(1800);await pad("stick('left',0,0)");await pad('button(7,0)');await pad('button(6,1)');await f.sleep(1200);await pad('button(6,0)');
 // Low over a real sea: the crests that go by, and the nose down until it touches.
 await f.at('seaHigh',{speed:150,wait:2.5});await f.go();
 // One whole roll: the right stick pushed hard to a side and let go of.
 {await pad('button(7,1)');await f.sleep(700);const n=await mark(),t=await c.ev('__tape.said.length');await pad("stick('right',1,0)");await f.sleep(90);await pad("stick('right',0,0)");await f.sleep(1300);await pad('button(7,0)');
  say('a whole roll:',await c.ev(`JSON.stringify(__tape.said.slice(${t}).map(e=>e[1]))`),JSON.stringify((await since(n)).map(o=>o.slice(3).map(x=>x||0))))}
 await f.at([139502,'+4',-54932,90,0],{speed:150,wait:.6});await f.go();{const n=await mark(),t=await c.ev('__tape.said.length');await pad('button(7,.7)');await f.sleep(5500);await pad("stick('left',0,-.45)");await f.sleep(1800);await pad("stick('left',0,0)");await f.sleep(1500);
  say('over the sea',(await since(n)).length,'orders;',await c.ev(`JSON.stringify(__tape.said.slice(${t}).map(e=>e[1]+' '+e[3]))`));await pad('button(7,0)')}
 // Everything has to stop at once: menu, keys, end of the flight.
 let n=await mark();await pad('button(7,1)');await f.sleep(700);await pad('tap(9,60)');await f.sleep(120);let o=await since(n);say('paused, last order',JSON.stringify(o.at(-1)),'state',await f.T('T.paused'));n=await mark();await f.sleep(600);say('orders in the menu',(await since(n)).length);
 say('a try in the menu:',await f.T("T.touchTry('over')"),'s');await f.sleep(1500);say('orders while it is tried',(await since(n)).length,await f.T('JSON.stringify(T.touchState())'));await f.sleep(5200);o=await since(n);say('and after it',JSON.stringify(o.at(-1)),o.length);
 await pad('tap(9,60)');await f.sleep(900);n=await mark();say('flies again',await f.T('!T.paused'));await f.sleep(900);say('orders',(await since(n)).length);await pad('button(7,0)');await f.sleep(400);await pad('button(7,1)');await f.sleep(500);
 // As long as a finger is on the controller it stays in the hands, whatever the keys do. Half a second after it has let go a key takes over.
 const key=()=>c.ev("dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',key:'w',bubbles:true}))");await key();await f.sleep(200);say('a key while the trigger is held: in the hands is',await f.T('T.hand.by'));
 await pad('button(7,0)');await f.sleep(600);n=await mark();await key();await f.sleep(120);say('a key and no finger on it: in the hands is',await f.T('T.hand.by'),'and the last order',JSON.stringify((await c.ev('JSON.stringify(__pad.sent.slice(-1).map(o=>o[1]))').then(JSON.parse))));n=await mark();await f.sleep(500);say('orders with keys',(await since(n)).length);
 const tape=JSON.parse(await c.ev(`JSON.stringify({...__tape,orders:__pad.sent.map(o=>[o[0]-__tape.t0,o[2].duration||0,o[2].strongMagnitude||0,o[2].weakMagnitude||0,o[2].leftTrigger||0,o[2].rightTrigger||0,o[1]])})`));
 fs.writeFileSync(path.join(f.out,'tape.json'),JSON.stringify(tape));{const E=tape.each.sort((a,b)=>a-b),n=E.length,part=x=>E.slice(0,Math.round(n*x)).reduce((a,b)=>a+b,0)/(n*x);say('cost of touch per picture',(tape.cost/tape.n).toFixed(4),'ms, without the hundredth in which the machine did something else',part(.99).toFixed(4),', the middle one',E[n>>1].toFixed(4),', most',tape.most.toFixed(2),'ms,',tape.n,'pictures,',tape.orders.length,'orders')}
};

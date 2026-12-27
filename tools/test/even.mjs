// How evenly do the pictures come where a flight has its dear moments? The same legs every time, so that two states of the project can be laid side by side:
// the first seconds, the first way into the gas, the way out of full screen in the menu, and Double Boosts at five places.
//   node tools/test/turn.mjs 200 node tools/test/even.mjs [legs, by commas] [out.json]
// SALT=<number>: every program is a new one for the browser and for the driver of the card, as on the first flight with a new build; with the same number and
// the same PROFILE the next run is a second visit. PLAIN=1: with the room a visitor's browser has. W, H: size, 2562 by 1398 without. TRACE=<leg>: what the thread
// that draws did in that leg. node tools/test/even.mjs read a.json b.json puts files side by side.
import fs from 'node:fs';import path from 'node:path';
import {fly} from './fly.mjs';import {numbers,traceOff,traceOn} from './trace.mjs';
const [,,only='',out='.test/even.json',...others]=process.argv,want=only.split(',').filter(Boolean),W=+(process.env.W||2562),H=+(process.env.H||1398),salt=process.env.SALT==='fresh'?Math.floor(Math.random()*8e6):+(process.env.SALT||0),PLAINLY=process.env.SALT==='no'; // SALT=no: the programs as they are, for a browser folder that knows them
if(only==='read'){for(const p of [out,...others]){console.log('\n'+p);tell(JSON.parse(fs.readFileSync(p,'utf8')))}process.exit(0)}
// Every refresh with its moment, and for every picture: what the page waited for answers of the card, what the card took, and where the boosts stood.
const WATCH=`(()=>{const T=A.flight.T,V=window.__even={beats:[],pics:[],card:[],legs:[],long:[],waits:0};let last=0,f=T.F.frame,ticked=__real(),still=0;const now=()=>__real();
 setInterval(()=>{const t=now();still=Math.max(still,t-ticked);ticked=t},4);
 const wrap=(k,g)=>{const own=T[k];T[k]=function(...a){const t=now(),r=own.apply(this,a);g(now()-t,a);return r}};
 wrap('takePost',d=>V.waits+=d);wrap('weigh',(d,a)=>V.card.push([now(),a[1]]));wrap('tick2',()=>{});
 const beat=()=>{const t=now();if(last){V.beats.push([t,t-last]);if(t-last>90){still=Math.max(still,t-ticked);const w=globalThis.astra?.where?.(last-250)||{};V.long.push([last,t-last,(w.at||'')+', '+(w.speed||'')+', '+(w.just||[]).join(', ')+' | '+(w.picture||'')+' | the page itself stood still for '+still.toFixed(0)+' ms'])}still=0}last=t;if(T.F.frame!==f){f=T.F.frame;V.pics.push([t,V.waits,T.gov.every,T.craft.over||0,T.craft.wind||0,T.gov.scale,T.craft.burst?.phase||'']);V.waits=0}requestAnimationFrame(beat)};requestAnimationFrame(beat)})()`;
let f,c,bad=0;
const leg=n=>c.ev(`(()=>{const r=A.flight.T;performance.mark('leg ${n}');__even.legs.push(['${n}',__real()])})()`);
// The second press comes .16 s after the first one has begun, and stays.
const twice=async s=>{await f.keys('KeyW','ShiftLeft');await f.sleep(70);await f.keys('KeyW');await f.sleep(90);await f.keys('KeyW','ShiftLeft');await f.wait(s);await f.keys('KeyW')};
const boosts=async(n,place)=>{for(let i=0;i<2;i++){await place(i);await f.keys('KeyW');await f.wait(1.2);await leg('double '+n+' '+(i+1));await twice(2.3);await leg('-');await f.wait(1);await f.keys();await f.run('T.craft.energy=100;if(T.craft.burst)T.craft.burst.locked=false')}};
const traced=async(n,go)=>{
 if(process.env.TRACE!==n)return go();await traceOn(c,(process.env.WITH||'toplevel').split(','));await c.ev("performance.mark('press')");await go();const t=Date.now(),ev=await traceOff(c);console.log('trace of '+ev.length+' events read in '+(Date.now()-t)+' ms');fs.writeFileSync(out.replace('.json','_trace.json'),JSON.stringify(ev));lanes(ev);
};
const LEGS={
 async start(){await leg('start');await traced('first',()=>f.wait(2));await f.wait(1);await f.keys('KeyW');await f.wait(3);await f.keys('KeyW','ShiftLeft');await f.wait(2.5);await traced('start',async()=>{await f.wait(.5);await f.keys('KeyW','KeyD');await f.wait(2);await f.keys('KeyS');await f.wait(1.5);await f.keys();await f.wait(1)})},
 // From outside down to the disk, under power, through the gas and out again on the other side.
 async gas(){await f.run('T.restart(null,0,T.places.find(p=>p.name==="Black Hole"))');await f.wait(1.5);await leg('near');await f.run('T.abyssAt({r:4.2,h:.12,phi:1.2,yaw:.25,pitch:.02,sight:.05})');await f.keys('KeyW');await f.wait(4);await leg('gas');await f.run('T.abyssAt({r:3,h:.05,phi:1.2,yaw:.5,pitch:-.10})');await f.keys('KeyW');await f.wait(2);await traced('gas',async()=>{await f.keys('KeyW','ShiftLeft');await f.wait(2)});await f.wait(3);await f.keys();await f.wait(1)},
 // A window that leaves full screen has several sizes on the way.
 async menu(){await f.run('T.abyssAt({r:3.2,h:.12,phi:1.2,yaw:.3})');await c.send('Emulation.setDeviceMetricsOverride',{width:W,height:Math.round(H*1602/1398/2)*2,deviceScaleFactor:1,mobile:false});await f.wait(2);await leg('menu');await f.run('T.pause(true)');await f.sleep(700);
  await leg('out of full screen');await traced('menu',async()=>{for(const k of [.7,.35,0]){await c.send('Emulation.setDeviceMetricsOverride',{width:W,height:Math.round(H*(1+k*(1602/1398-1))/2)*2,deviceScaleFactor:1,mobile:false});await f.sleep(45)}await f.sleep(1200)});await f.sleep(2300);await leg('on');await f.run('T.pause(false)');await f.wait(1.5)},
 async valley(){await boosts('valley',async()=>{await f.run('T.restart(null,0,T.places[0])');await f.wait(.6)})},
 async sea(){await boosts('sea',()=>f.at([139502,'+9',-54932,90,0],{speed:120,wait:.8}))},
 async lava(){await boosts('lava',()=>f.at([-10800,'+16',6300,0,0],{speed:120,wait:.8}))},
 async high(){await boosts('high',()=>f.at([-3000,12000,-9000,40,0],{speed:200,wait:.8}))},
 async disk(){await boosts('disk',async()=>{await f.run('T.abyssAt({r:2.9,h:.07,phi:1.2,yaw:.5,pitch:-.06})');await f.wait(.8)})},
};
try{
 const t0=Date.now();f=await fly({w:W,h:H,early:PLAINLY?'':numbers(salt),args:['--enable-benchmarking','--disable-variations-seed-fetch','--disable-background-networking','--disable-component-update','--autoplay-policy=no-user-gesture-required','--mute-audio'],before:async b=>{await b.sleep(2500)}});c=f.c;
 await c.ev('document.getElementById("bare").disabled=true');await c.ev(WATCH);
 for(const [n,go] of Object.entries(LEGS)){if(want.length&&!want.includes(n))continue;
  try{await go()}catch(e){bad=1;console.log(n+' went wrong: '+String(e.message||e).slice(0,300))}await leg('-');}
 const d=await c.ev('({beats:__even.beats,pics:__even.pics,card:__even.card,legs:__even.legs,long:__even.long})');d.size=[W,H];d.salt=salt;d.said=await c.ev('A.flight.T.gov.note');fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(d));tell(d);
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,1500))}
if(f){const l=c.logs.filter(l=>/^(EXC|error|log:)/.test(l)&&!/AudioContext|pointer lock|favicon|404/i.test(l));if(l.length){bad=1;console.log('WRONG '+l.slice(0,6).join(' | ').slice(0,900))}await c.close()}
process.exit(bad);
// Whatever kept a thread busy for more than 40 ms in one go, by process and thread.
function lanes(ev){
 const who=new Map,own=new Map;for(const e of ev){if(e.name==='thread_name')who.set(e.pid+' '+e.tid,e.args.name);if(e.name==='process_name')own.set(e.pid,e.args.name)}const from=ev.find(e=>e.name==='press')?.ts||0;
 for(const e of ev.filter(e=>e.dur>4e4).sort((a,b)=>a.ts-b.ts).slice(0,60))console.log('   '+((e.ts-from)/1e6).toFixed(3)+' s '+(e.dur/1000).toFixed(0).padStart(5)+' ms ('+((e.tdur||0)/1000).toFixed(0)+' at work)  '+(own.get(e.pid)||e.pid)+' / '+(who.get(e.pid+' '+e.tid)||e.tid)+': '+e.name+' '+JSON.stringify(e.args||{}).slice(0,220));
}
function tell({beats,pics,card,legs,long=[]}){
 console.log('leg'.padEnd(20)+'    s  a second  longest  over 25  over 50  1.5x neighbours  waits ms/picture (most)  card ms (most)   size and refreshes a picture took   the longest, at s after the leg begins');
 const L=[...legs,['-',Infinity]];
 for(let i=0;i<L.length-1;i++){
  const [n,a]=L[i],b=Math.min(L[i+1][1],beats.at(-1)[0]);if(n==='-'||b-a<300)continue;
  const B=beats.filter(x=>x[0]>a+30&&x[0]<=b),P=pics.filter(x=>x[0]>=a&&x[0]<=b),K=card.filter(x=>x[0]>=a&&x[0]<=b).map(x=>x[1]),gaps=P.slice(1).map((p,k)=>[P[k][0]-a,p[0]-P[k][0]]);
  // A picture that stays half as long again as those beside it, the middle of the eight around it.
  const odd=gaps.filter((g,k)=>{const near=gaps.slice(Math.max(0,k-4),k+5).map(x=>x[1]).sort((x,y)=>x-y);return g[1]>1.5*near[near.length>>1]+1}).length;
  const w=P.map(p=>p[1]),mean=l=>l.length?l.reduce((x,y)=>x+y,0)/l.length:0,most=l=>l.length?Math.max(...l):0,top=[...gaps].sort((x,y)=>y[1]-x[1]).slice(0,5);
  console.log(n.padEnd(20)+((b-a)/1000).toFixed(1).padStart(5)+(1000*P.length/(b-a)).toFixed(0).padStart(10)+most(B.map(x=>x[1])).toFixed(0).padStart(9)+String(B.filter(x=>x[1]>25).length).padStart(9)+String(B.filter(x=>x[1]>50).length).padStart(9)+String(odd).padStart(12)+'       '+(mean(w).toFixed(2)+' ('+most(w).toFixed(0)+')').padEnd(20)+(mean(K).toFixed(1)+' ('+most(K).toFixed(0)+')').padStart(14)+'   '+way(P).padEnd(34)+'   '+top.map(x=>x[1].toFixed(0)+' at '+(x[0]/1000).toFixed(1)).join(', '));
 }
 diary(long,legs);
}
// The scale and the refreshes of a picture, wherever they change, with the second.
// Every picture over 90 ms: where the craft was, and what had happened in the quarter of a second before.
function diary(long,L){for(const [t,ms,w] of long){let k=-1;for(let i=0;i<L.length&&L[i][1]<=t;i++)k=i;console.log('   '+String(ms.toFixed(0)).padStart(5)+' ms in '+(L[k]?.[0]||'?')+' at '+((t-(L[k]?.[1]||0))/1000).toFixed(1)+' s: '+w.slice(0,330))}}
function way(P){let s='',a=0,b=0;for(const p of P)if(p[5]!==a||p[2]!==b){s+=(s?', ':'')+(p[5]!==a?p[5].toFixed(2)+' ':'')+(p[2]!==b?'x'+p[2]:'')+(a?'@'+((p[0]-P[0][0])/1000).toFixed(1):'');a=p[5];b=p[2]}return s.slice(0,60)}

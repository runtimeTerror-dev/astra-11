// Is anything still built once the craft flies? A tour with the browser's trace running: engines, seat, the hole and its disk, sea, coast, lava, a great
// eruption, its ash, a jump, a crash. Every build in flight is named, with where it was and whether the picture had to wait for it.
//   node tools/test/turn.mjs 200 node tools/test/late.mjs [part of a leg's name]      PROFILE=<fresh name>: with a browser that has built nothing yet
// A first picture after a leap may come late, for the land is laid out anew. One that comes late in the middle of a leg is felt.
import {fly} from './fly.mjs';import {names,numbers,read,traceOff,traceOn} from './trace.mjs';
const want=process.argv[2]||'',f=await fly({early:numbers()}),c=f.c;
const twice=async s=>{await f.run('T.craft.energy=100;if(T.craft.burst)T.craft.burst.locked=false');await f.keys('KeyW','ShiftLeft');await f.sleep(70);await f.keys('KeyW');await f.sleep(90);await f.keys('KeyW','ShiftLeft');await f.wait(s);await f.keys('KeyW');await f.wait(1.2)};
const LEGS={
 async start(){await f.wait(3)},
 async burner(){await f.keys('KeyW');await f.wait(2);await f.keys('KeyW','ShiftLeft');await f.wait(3);await f.keys();await f.wait(1)},
// Double Boost from the breath to its end, by day over the land and over the water, in thin air, in orbit, in the gas, from the seat, and until the charge is gone.
 async double(){await f.run('T.restart(null,0,T.places[0])');await f.keys('KeyW');await f.wait(1);await twice(2.2);await f.run('T.view.seated=true');await f.wait(1);await twice(1.5);await f.run('T.view.seated=false');await f.at([139502,'+8',-54932,90,0],{speed:180,wait:.6});await twice(2.2);
  await f.at([-3000,12000,-9000,40,0],{speed:300,wait:.6});await twice(1.5);await f.run('T.restart(null,0,T.places.find(p=>p.name==="Low Orbit"))');await f.wait(.6);await twice(1.5);await f.run('T.abyssAt({r:2.9,h:.02,phi:1.2,yaw:.5,pitch:-.05})');await f.wait(.6);await twice(1.5);await f.keys();
  await f.run('T.restart(null,0,T.places[0]);T.craft.energy=22;if(T.craft.burst)T.craft.burst.locked=false');await f.keys('KeyW','ShiftLeft');await f.sleep(70);await f.keys('KeyW');await f.sleep(90);await f.keys('KeyW','ShiftLeft');await f.wait(3);await f.keys()},
 async seat(){await f.run('T.view.seated=true');await f.wait(2);await f.run('T.view.seated=false');await f.wait(1)},
 async hole(){await f.run('T.restart(null,0,T.places.find(p=>p.name==="Black Hole"))');await f.wait(1.5);for(const r of [6,3,2.2,1.6]){await f.run(`T.abyssAt({r:${r},h:.04,phi:1.2})`);await f.wait(1.5)}
  await f.run('T.abyssAt({r:3.2,h:.03,phi:1.2,yaw:.5,pitch:-.12})');await f.keys('KeyW');await f.wait(3);await f.keys()},
 async sea(){await f.at([139502,'+8',-54932,90,0],{speed:180,wait:1});await f.keys('KeyW','ShiftLeft');await f.wait(3);await f.keys()},
 async coast(){await f.at('coast');await f.wait(3)},
 async lava(){await f.at('lake');await f.wait(2);await f.at([-10800,'+10',6300,0,0],{speed:140,wait:.5});await f.wait(2)},
 async eruption(){await f.at('volcano2');await f.run(`T.volcano?.start?.(2,'blast')`);await f.wait(10);await f.skip(12);await f.wait(2)},
 async ash(){await f.run(`T.volcano?.start?.(2,'fall')`);await f.skip(38);await f.wait(4);await f.at([-26500,'+500',-1900,0,0],{speed:120,wait:.5});await f.wait(3)},
 async clouds(){await f.at('clouds');await f.wait(2);await f.at('storm');await f.wait(2)},
 async jump(){await f.run('T.restart(null,0,T.places[0])');await f.wait(1);await f.run('T.travel(3)');await f.wait(12)},
 async crash(){await f.at([-3000,'+60',-9000,0,-25],{speed:290,wait:.5});await f.go();await f.wait(8)},
};
let bad=0;
try{
 await c.ev(`(()=>{const G=window.__gaps=[];let last=0;const beat=()=>{const t=__real();if(last&&t-last>60)G.push([last,t-last]);last=t;requestAnimationFrame(beat)};requestAnimationFrame(beat);performance.mark('press')})()`);
 await traceOn(c);await c.ev("performance.mark('press')");const at=[];
 for(const [n,go] of Object.entries(LEGS)){if(!n.includes(want))continue;at.push([n,await c.ev(`(()=>{performance.mark('leg ${n}');return __real()})()`)]);await f.run('T.gov.note=""');await go().catch(e=>{bad=1;console.log(n+' went wrong: '+String(e.message||e).slice(0,300))})}
 const end=await c.ev('__real()'),gaps=JSON.parse(await c.ev('JSON.stringify(__gaps)')),{builds,marks}=read(await traceOff(c),await names(c)),legs=marks.filter(m=>m.name.startsWith('leg '));
 for(let i=0;i<at.length;i++){
  const [n,t]=at[i],to=at[i+1]?.[1]??end,G=gaps.filter(g=>g[0]>=t&&g[0]<to).sort((a,b)=>b[1]-a[1]),m=legs.find(l=>l.name==='leg '+n)?.at??0,m2=legs.find(l=>l.name==='leg '+at[i+1]?.[0])?.at??Infinity,B=builds.filter(b=>b.at>=m&&b.at<m2);
  console.log(n.padEnd(10)+((to-t)/1000).toFixed(0).padStart(4)+' s, '+G.length+' pictures over 60 ms'+(G.length?': '+G.slice(0,7).map(g=>g[1].toFixed(0)+' at '+((g[0]-t)/1000).toFixed(1)+' s').join(', '):'')+(B.length?'\n     BUILT '+B.map(b=>b.name+' '+b.ms.toFixed(0)+' ms, '+b.outs+' pictures'+(b.on?', the drawing waited':'')+' at '+((b.at-m)/1000).toFixed(1)+' s').join('; '):''));
 }
 const waited=builds.filter(b=>b.on&&b.ms>5);console.log(waited.length?'BAD  '+waited.length+' programs were built in flight on the thread that draws, '+waited.reduce((a,b)=>a+b.ms,0).toFixed(0)+' ms':'ok   nothing was built in flight that the picture had to wait for');if(waited.length)bad=1;
 const l=c.logs.filter(l=>/^(EXC|error|log:)/.test(l)&&!/AudioContext|pointer lock|favicon/i.test(l));if(l.length){bad=1;console.log('WRONG '+l.join(' | ').slice(0,900))}
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,1500))}
await c.close();process.exit(bad);

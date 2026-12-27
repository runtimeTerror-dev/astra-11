// What does the browser itself build in flight? The instruments are drawn on a canvas of two dimensions and the page lies over the picture: for every kind of
// line, filling, writing and blending that it has not had to draw before, the browser makes a program of its own, and all pictures wait for it, .1 to 1.5 s.
// This one says which kinds were drawn for the first time in flight. Each of them belongs into src/ui/inks.js, which draws all of them while the page loads.
//   node tools/test/turn.mjs 200 node tools/test/inks.mjs [legs, by commas] [out.json: the whole trace]       good: "nothing new in flight"
//   PROFILE=<a folder that is new> WITH=<categories of the trace> LEAST=<ms>: how long the browser was at it. More than these two take minutes to read.
import fs from 'node:fs';import {fly} from './fly.mjs';import {traceOff,traceOn} from './trace.mjs';
const [,,only='',out='']=process.argv,want=only.split(',').filter(Boolean),W=+(process.env.W||2562),H=+(process.env.H||1398);
const WITH=(process.env.WITH||'disabled-by-default-skia.shaders,skia.shaders').split(',');
let bad=0;const f=await fly({w:W,h:H,before:async c=>{await c.ev('void(document.head.append=()=>{})');await traceOn(c,WITH);await c.ev("performance.mark('press')")}}),c=f.c;
const twice=async s=>{await f.keys('KeyW','ShiftLeft');await f.sleep(70);await f.keys('KeyW');await f.sleep(90);await f.keys('KeyW','ShiftLeft');await f.wait(s);await f.keys('KeyW')},full='T.craft.energy=100;if(T.craft.burst)T.craft.burst.locked=false';
const LEGS={
 async start(){await f.wait(2);await f.keys('KeyW');await f.wait(3);await f.keys('KeyW','ShiftLeft');await f.wait(2);await twice(2);await f.wait(1);await f.keys('KeyS');await f.wait(1);await f.keys()},
 async empty(){await f.run('T.craft.energy=14;if(T.craft.burst)T.craft.burst.locked=false');await f.keys('KeyW');await twice(2.5);await f.wait(1);await f.keys();await f.run(full)},
 async menu(){await f.run('T.pause(true)');await f.sleep(900);await f.run('T.pause(false)');await f.wait(.8)},
 async near(){await f.run('T.restart(null,0,T.places.find(p=>p.name==="Black Hole"))');await f.wait(1.5);await f.run('T.abyssAt({r:4.2,h:.12,phi:1.2,yaw:.25,pitch:.02,sight:.05})');await f.keys('KeyW');await f.wait(3)},
 async gas(){await f.run('T.abyssAt({r:3,h:.05,phi:1.2,yaw:.5,pitch:-.10})');await f.keys('KeyW');await f.wait(2);await f.keys('KeyW','ShiftLeft');await f.wait(6);await f.keys();await f.wait(1)},
 async sea(){await f.run('T.restart(null,0,T.places[0])');await f.at([139502,'+9',-54932,90,0],{speed:120,wait:.8});await f.keys('KeyW','ShiftLeft');await f.wait(3);await f.keys()},
 async lava(){await f.at([-10800,'+16',6300,0,0],{speed:120,wait:.8});await f.keys('KeyW');await f.wait(3);await f.keys()},
 async high(){await f.at([-3000,12000,-9000,40,0],{speed:200,wait:.8});await f.keys('KeyW');await f.wait(3);await f.keys()},
 async journey(){await f.run('T.restart(null,0,T.places[0])');await f.wait(1);await f.run('T.travel(3)');await f.wait(9)},
 async crash(){await f.at([-3000,'+60',-9000,0,-25],{speed:290,wait:.5});await f.go();await f.wait(6)},
};
try{
 for(const [n,go] of Object.entries(LEGS)){if(want.length&&!want.includes(n))continue;await c.ev(`performance.mark('leg ${n}')`);try{await go()}catch(e){bad=1;console.log(n+' went wrong: '+String(e.message||e).slice(0,300))}}
 const ev=await traceOff(c);if(out)fs.writeFileSync(out,JSON.stringify(ev));const from=ev.find(e=>e.name==='press')?.ts||0,marks=ev.filter(e=>/user_timing/.test(e.cat||'')&&e.name.startsWith('leg ')).sort((a,b)=>a.ts-b.ts),leg=t=>marks.filter(m=>m.ts<=t).at(-1);
 const at=e=>{const m=leg(e.ts);return (m?m.name.slice(4)+' at '+((e.ts-m.ts)/1e6).toFixed(1):'loading at '+((e.ts-from)/1e6).toFixed(1)).padEnd(18)};
 // A kind: what it is drawn on (x4: with bent lines), the shape of it, the colour or picture, and the way it is laid over what is there.
 const kinds=new Map;for(const e of ev.filter(e=>e.name.startsWith('RP(')).sort((a,b)=>a.ts-b.ts))if(!kinds.has(e.name))kinds.set(e.name,e);
 const late=[...kinds.values()].filter(e=>leg(e.ts));console.log(kinds.size+' kinds of drawing, '+(late.length?late.length+' of them for the first time in flight:':'nothing new in flight'));for(const e of late)console.log(at(e)+' '+e.name+' '+JSON.stringify(e.args||{}).slice(0,80));
 if(process.env.LEAST)for(const e of ev.filter(e=>e.dur>process.env.LEAST*1000).sort((a,b)=>a.ts-b.ts).slice(0,160))console.log(at(e)+(e.dur/1000).toFixed(0).padStart(6)+' ms  '+e.name+' '+JSON.stringify(e.args||{}).slice(0,420));
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,1500))}
await c.close();process.exit(bad);

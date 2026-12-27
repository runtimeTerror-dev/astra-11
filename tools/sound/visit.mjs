// A whole visit as the page tells it to its ears: the page itself flies through these scenes, nobody draws them, and twenty times a second `heard`
// is written down, and every event by the same count: the clock of the page goes on between two takes. render.mjs plays that through the engine: node tools/sound/render.mjs visit/coast music=1
//   node tools/test/turn.mjs 200 node tools/sound/visit.mjs [scene ...]       writes .test/sound/visit/<scene>.br
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';import {fly} from '../test/fly.mjs';import {PLACES} from '../test/places.mjs';import {calm,flies} from './studio.mjs';
const OUT=path.join(path.dirname(fileURLToPath(import.meta.url)),'../../.test/sound/visit'),only=process.argv.slice(2);fs.mkdirSync(OUT,{recursive:true});
await calm();const f=await fly({}),eye=setInterval(()=>{if(flies()){console.log('[somebody flies: the visit ends here]');void f.c.close().finally(()=>process.exit(3))}},700);
await f.ev(`(()=>{const T=A.flight.T,flat=(k,v)=>ArrayBuffer.isView(v)?[...v]:typeof v==='number'&&!Number.isInteger(v)?+v.toPrecision(6):v,way=t=>({on:t.on,phase:t.phase,work:t.work,burn:t.burn,brake:t.brake,charge:t.charge,warp:t.warp,arrive:t.arrive,load:t.load,to:t.to&&{name:t.to.name,rest:t.to.rest,eye:t.to.eye}});
 const ear=()=>{const {ground,trip:t,near,...S}=T.heard;return JSON.stringify({...S,near:near.map(({id,cue,p,v,size,level})=>({id,cue,p,v,size,level})),trip:t.on?way(t):{on:false}},flat)};window.__said=[];window.__rows=[];T.of['sound/sound.js'].sound.event=(n,d)=>{__said.push([__beat/60,n,d&&JSON.parse(JSON.stringify(d,flat))])};
 // On by s seconds, or until something is so. Everything moves, nothing is drawn.
 window.__film=async(s,until,each)=>{const C=T.craft,was=__clock(1/60),end=T.clockNow+s-.001;let n=0,hit=false;const t0=__real();T.F.blind=1;
  try{while(T.clockNow<end&&!hit&&A.flight.state==='fly'){const t=__real();do{each?.(T);A.flight.tick(__on(1000/60));if(__beat++%3===0)__rows.push(ear());hit=!!until?.(T);if(C.p[1]<6e4&&!T.trip.on&&++n%8===0)T.groundNow(C.p[0]+C.v[0]*.06,C.p[2]+C.v[2]*.06)}while(__real()-t<40&&T.clockNow<end&&!hit);await new Promise(r=>setTimeout(r))}}
  finally{T.F.blind=0;__clock(was);__took[0]+=__real()-t0;__took[1]+=s}return __rows.length};window.__beat=0;window.__took=[0,0]})()`);
await f.run('T.volcano.auto=false;return 1');
let R=null;const film=(s,until='',each='')=>f.ev(`__film(${s},${until||'null'},${each||'null'})`),mark=async m=>R.marks.push([+((await f.ev('__rows.length'))/20).toFixed(2),m]),keys=(...k)=>f.keys(...k);
const begin=async()=>{await f.ev('void(__rows.length=__said.length=__beat=0)');R={marks:[]}};
const at=async(where,speed=0,tip)=>{const p=[...(Array.isArray(where)?where:PLACES[where])];if(tip!==undefined)p[4]=tip;await keys();await f.at(p,{speed,wait:.6});await film(.5);await begin()};
const travel=async(from,to)=>{await keys();await f.run(`T.restart(null,0,T.places[${from}]);return 1`);await film(2);await begin();await mark('rests');await film(1);await f.run(`T.travel(${to});return 1`);let was='';
 for(let i=0;i<150;i++){await film(1,"(p=>T=>(T.trip.on?T.trip.phase:'')!==p)("+JSON.stringify(was)+')');const p=await f.run("return T.trip.on?T.trip.phase:''");if(p!==was){await mark(p||'there');was=p;if(!p)break}}await film(6)};
const SCENES={
 start:async()=>{await f.run("T.restart(null,0,T.places[0]);return 1");await film(.5);await begin();await f.run("T.newCraft();return 1");await mark('enters');await film(9);await mark('W');await keys('KeyW','Space');await film(5);await keys('KeyW');await film(22);await mark('lets go');await keys();await film(6)},
 valley:async()=>{await at([0,'+60',-5330,0,0],180);await mark('W');await keys('KeyW');await film(18);await mark('turns');await keys('KeyW','KeyD');await film(5);await keys('KeyW');await film(9);await keys('KeyW','KeyA');await film(5);await keys('KeyW');await film(8);await mark('brakes');await keys('KeyS');await film(5)},
 burner:async()=>{await at([0,'+260',-5330,0,3],180);await mark('W');await keys('KeyW');await film(8);await mark('burner');await keys('KeyW','ShiftLeft');await film(14);await mark('off');await keys('KeyW');await film(10);await mark('again');await keys('KeyW','ShiftLeft');await film(5);await mark('lets go');await keys();await film(9)},
 sea:async()=>{await at([139502,'+9',-54932,90,0],160);await mark('W');await keys('KeyW');await film(26);await mark('lets go');await keys();await film(14)},
 coast:async()=>{await at('coast');await mark('hangs over the surf');await film(24);await mark('W');await keys('KeyW');await film(10)},
 lava:async()=>{await at('lakeHigh');await mark('hangs over the lava');await film(24);await mark('W');await keys('KeyW');await film(12)},
 // Round the mountain at a mile and a half, and away from it with all the engines have.
 volcano:async()=>{const [x,y,z]=await f.run("const o=T.volcano.start(2,'blast',-14);return [...o.p]");await at([x+1500,y+260,z-900,-20,0],120);await mark('before');await keys('KeyW');await film(14,"T=>T.volcano.on.some(o=>o.t>0)");await mark('eruption');await film(8);await keys('KeyW','KeyA');await film(5);await keys('KeyW');await film(8);await mark('burner');await keys('KeyW','ShiftLeft');await film(9);await mark('lets go');await keys();await film(6);await f.run("T.volcano.stop();return 1")},
 storm:async()=>{await at([-88120,3300,-124600,30,0],200);await mark('W');await keys('KeyW');await film(44)},
 climb:async()=>{await at([0,1500,-5330,0,48],250);await mark('W and burner');await keys('KeyW','ShiftLeft');await film(75);await mark('lets go');await keys();await film(8)},
 hole:async()=>{await f.run('T.abyssAt({r:1.5,h:.05,phi:1.2,yaw:.6});return 1');await film(.3);await begin();await mark('near the hole');await film(4);await mark('W');await keys('KeyW');await film(70)},
 // Into the rock beside the lake, held on its way as in live.mjs, with all it has; then it is made whole and flies on.
 crash:async()=>{const a=70/57.29578,b=-34/57.29578,v=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)].map(k=>+(k*320).toFixed(2));await at([500,'+90',1700,70,-34],0);const y=await f.run('return T.surfaceAt(500,1700)');
  await at([500-v[0]*3,y-v[1]*3,1700-v[2]*3,70,-34],320);await mark('dives');await keys('KeyW','ShiftLeft');await film(9,'T=>T.craft.down>0','T=>{const k=T.craft;if(!(k.down>0)){k.v=['+v+'];k.pitch=k.aimPitch='+b+'}}');await mark('strikes');await keys();await film(13);await mark('W');await keys('KeyW');await film(8)},
 trip_coast:()=>travel(0,1),trip_orbit:()=>travel(0,2),trip_storm:()=>travel(2,3),trip_deep:()=>travel(0,5),trip_hole:()=>travel(0,6),trip_home:()=>travel(6,0),
};
for(const k of only.length?only:Object.keys(SCENES)){
 const t=Date.now();try{await SCENES[k]()}catch(e){console.log(k,'FAILED',String(e.stack||e).slice(0,500));continue}
 await keys();const rows=JSON.parse(await f.ev("'['+__rows.splice(0).join()+']'")),said=JSON.parse(await f.ev('JSON.stringify(__said.splice(0))')),T={seconds:+(rows.length/20).toFixed(3),told:true,running:true,frames:rows.map((S,i)=>[+(i/20).toFixed(3),1/20,S]),events:said.map(([t,n,d])=>[+t.toFixed(3),n,d]),marks:R.marks};
 fs.writeFileSync(path.join(OUT,k+'.br'),zlib.brotliCompressSync(JSON.stringify(T),{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:4}}));console.log(k.padEnd(11),T.seconds+' s',T.events.length+' events',((Date.now()-t)/1000).toFixed(0)+' s of work,',await f.ev('(__took[0]/__took[1]/60).toFixed(1)'),'ms a step',JSON.stringify(T.marks).slice(0,300));
}
clearInterval(eye);await f.c.close();process.exit(0);

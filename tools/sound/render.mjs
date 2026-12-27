// Plays tapes through the engine and writes what comes out. node tools/sound/render.mjs valley [canyon ...] [stems=none] [only=engine,music] [from=0] [seconds=30] [seed=5] [tag=x]
// Writes .test/sound/<tag>/<tape>.wav (32 bit float, 48 kHz, stereo), one file per bus beside it, and <tape>.json with the marks. all: every recorded flight, held: all held states.
import {calm,studio} from './studio.mjs';import {all} from './tapes.mjs';
const o={},tapes=[];for(const x of process.argv.slice(2)){const m=x.match(/^(\w+)=(.*)$/);if(m)o[m[1]]=/^[\d.]+$/.test(m[2])?+m[2]:m[2];else if(x==='held')tapes.push(...all().filter(n=>n.startsWith('held-')));else if(x==='all')tapes.push(...all().filter(n=>!/^held-|^ten-|^events|^ramp|^burner/.test(n)));else tapes.push(x)}
if(o.only)o.only=o.only.split(',');
let c=await studio(),bad=0,turn=0;
const stands=async()=>{const mine=++turn;for(let was=-1,n=0;n<8&&mine===turn;){await c.sleep(5000);const at=await Promise.race([c.ev('window.at||0').catch(()=>was),c.sleep(5000).then(()=>was)]);n=at===was?n+1:0;was=at}};
for(const t of tapes){const name=(o.tag||'new')+'/'+t;try{
 // Chrome's offline renderer hangs once in a while. Then a new browser does it. A full machine is only slow, there the tape goes on.
 let r;for(let k=0;k<3&&!r;k++){if(k){console.log(name,'hangs, once more');await c.end(null);c=await studio()}r=await Promise.race([c.ev(`render(${JSON.stringify(t)},${JSON.stringify({...o,name})}).then(r=>JSON.stringify(r))`),stands()])}
 if(!r)throw Error('hangs');console.log(name,r)}catch(e){
 // It was shut because somebody flew. This tape begins again when they are done.
 if(c.flown){await calm();await c.end(null);c=await studio();tapes.splice(tapes.indexOf(t)+1,0,t);continue}bad++;console.log(name,'FAILED',String(e).slice(0,1500))}}
await c.end(bad?1:0);

// What do the controller, its motors and Double Boost cost the loop? Milliseconds of the processor in a picture, all of it and by its parts, in the valley with a
// controller that is not there: only flying, with boost, and with Double Boost.
//   node tools/test/turn.mjs alone 90 node tools/test/hands.mjs [seconds of each, 3]      PROJECT=<folder>: another state of the project
import {fly} from './fly.mjs';import {simPad} from './simpad.mjs';
const s=+(process.argv[2]||3),f=await fly({w:+(process.env.W||1600),h:+(process.env.H||900),early:simPad()}),c=f.c;let bad=0;
try{
 const more=['readPad','handsAt','drawGauges','expect','takePost','sendPost','plasmaEvent'];
 await c.ev("setInterval(()=>{A.flight.T.craft.energy=100},200)");
 for(const [n,go] of [['flying',async()=>{await f.ev('__pad.button(7,1)');await f.wait(1)}],['boost',async()=>{await f.ev('__pad.button(4,1)');await f.wait(1)}],['Double Boost',async()=>{for(const [b,t] of [[0,90],[1,70],[0,80],[1,900]]){await f.ev('__pad.button(4,'+b+')');await f.sleep(t)}}]]){
  await f.run('T.restart(null,0,T.places[0])');await f.wait(.3);await go();const o=await f.ev('({over:A.flight.T.craft.over||0,boost:A.flight.T.craft.boost||0,pad:A.flight.T.hand?.by})');console.log(n+' (boost '+o.boost.toFixed(2)+', over '+o.over.toFixed(2)+', '+o.pad+')');{const t=await f.work(s,more),l=t.each.filter(([k])=>/pad|hand|touch|burst|plasma|boost|expect|gauge/i.test(k));console.log('  of that: '+l.map(([k,v,w])=>k+' '+v.toFixed(3)+' (worst '+w.toFixed(1)+')').join(', '))}await f.ev('__pad.rest()');await f.wait(.4);
 }
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,1500))}
const l=c.logs.filter(l=>/^(EXC|error|log:)/.test(l)&&!/AudioContext|pointer lock|favicon|404/i.test(l));if(l.length){bad=1;console.log('WRONG '+l.slice(0,6).join(' | ').slice(0,900))}
await c.close();process.exit(bad);

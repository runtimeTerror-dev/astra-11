import {fly,hole,trail} from './lib.mjs';console.warn=()=>{};
// Halted, the world stands still. When the render scale or the window's size changes then, a second of pictures is drawn so that the new one can gather.
// Everything that every module knows is written down before and after those pictures: only what makes the picture may be different.
const GATHERS=[
 /^render\/(programs|pace|targets|squeeze|tiles)|^base\/assets|^(ui|page|sound)\//, // targets, the measure of time, the page round it
 /^sky\/state\.js sky\.|\.sky[A-Z]\w*|\.viewProj\b|draw\.js air\.home|\.pick\b|jitter|lava\.js halved/, // the slices of the sky, which of two pictures is read, where in its pixel the ray goes
 /kit\.turn$|wreck\.js turnTo$|close\.frame$|noxNet\.i$|heap\.odd$/, // counters that say whose turn it is in this picture
 /ground\.js post\.|land\.fine$|landAt|ring\.asked$|gas\.js gas\.|volumes\.(shown|side|full|now|next)|sea\.js tide\.|surface\.js own\.rests$/, // what the card is still busy with: heights, finer land, the light round the craft, sheets of gas, light in the smoke, whether any water is seen
 /^world\/winds\.js (A|B|under)\[|sky\.js bill$|close\.js beam\.|close\.nox(Dir|\.)/]; // put down and picked up again within one picture
function known(P){
 const out=new Map,seen=new Set,go=(v,p,deep)=>{
  if(v===null||typeof v!=='object'){if(typeof v!=='function')out.set(p,v);return}
  if(seen.has(v)||deep>7||v.tagName||v.nodeType||v.then)return;seen.add(v);
  if(ArrayBuffer.isView(v)&&v.length!==undefined){let a=0;for(let i=0;i<v.length;i++)a=(a*31+(Number.isFinite(v[i])?v[i]:7))%1e9;out.set(p,a);return}
  if(v instanceof Set||v instanceof Map){out.set(p+' (how many)',v.size);if(v instanceof Set)return;for(const [k,x] of v)if(typeof k!=='object')go(x,p+'.'+k,deep+1);return}
  if(Array.isArray(v)){out.set(p+' (how many)',v.length);v.forEach((x,i)=>go(x,p+'['+i+']',deep+1));return}
  for(const k of Object.keys(v)){let x;try{x=v[k]}catch{continue}go(x,p+'.'+k,deep+1)}};
 for(const [f,own] of Object.entries(P.T.of))for(const k of Object.keys(Object.getOwnPropertyDescriptors(own))){const name=f+' '+k;if(GATHERS[0].test(name))continue;let v;try{v=own[k]}catch{continue}go(v,name,0)}
 return out;
}
const P=await fly({w:960,h:540,lean:false,quiet:true}),same=(a,b)=>Object.is(a,b)||typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<=1e-9*Math.max(1,Math.abs(a));let size=.5;
async function halt(where){
 P.ev('pause(true)');await P.frame(3);size=size===.5?.68:.5;P.ev(`(()=>{const e=$('f_scale');e.value='${String(size).slice(1)}';e.onchange()})()`);
 await P.frame(1);for(let i=0;i<40&&P.ev('!!F.next||!!close.next');i++)await P.frame(1); // the surfaces for it are made one in a picture
 await P.frame(6);const a=known(P),n=P.ev('F.frame');await P.frame(70);const b=known(P),drawn=P.ev('F.frame')-n,on=new Map;
 for(const [k,v] of b)if(!same(a.get(k),v)&&!GATHERS.some(r=>r.test(k))){const g=k.replace(/\[\d+\]/g,'[]');if(!on.has(g))on.set(g,String(a.get(k)).slice(0,24)+' -> '+String(v).slice(0,24))}
 console.log(where+': '+drawn+' pictures more, '+(on.size?on.size+' things went on':'nothing went on'));for(const [k,s] of [...on].slice(0,30))console.log('   '+k+': '+s);
 const c=known(P);await P.frame(20);const d=known(P);console.log('   then '+([...d].every(([k,v])=>same(c.get(k),v))?'it rests':'something still goes on'));P.ev('pause(false)');await P.frame(2);
}
const put=(p,heading,v)=>P.ev(`(()=>{trip.on=false;restart(null,0,{craft:${JSON.stringify(p)},heading:${heading},tip:0});const k=craft,Z=nose(k.yaw,k.pitch,0)[2];k.v=Z.map(x=>x*${v});k.speed=${v}})()`);
put([139502,8,-54932],1.57,200);P.down('KeyW');await P.frame(60);await halt('low over the sea at 200 m/s');
put([1500,400,14000],0,150);P.down('ShiftLeft');await P.frame(90);await halt('toward the great volcano');P.up('ShiftLeft');
P.ev('crash(craft,9)');await P.frame(45);await halt('three quarters of a second after a crash');
await P.run(5);await hole(P,{r:3.2,h:.03,phi:1.2,yaw:.5,pitch:-.12});await P.frame(90);await halt('in the gas near the hole');
for(const e of P.errors.slice(0,5))console.log('  !! '+trail(e.err));for(const [,v] of P.softs)console.log('  soft: '+v.first);process.exit(0);

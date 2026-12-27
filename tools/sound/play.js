// The engine of the page in the studio: src/sound/engine.js, with the recordings of assets/sound.
// Beside `heard` a tape needs what came after it was recorded: the four engines (fly/drive.js runs over it), places in the world, ground.
import {createEngine} from '/src/sound/engine.js';
import {makeBank} from '/src/sound/bank.js';
import {drive,driveFrame,resetDrive} from '/src/fly/drive.js';
import {music} from './stems.js';
export const stems=()=>['engine','environment','mechanical','interface','music'];
const get=async f=>{const r=await fetch('/assets/sound/'+f);if(!r.ok)throw Error(f+' '+r.status);return r.arrayBuffer()},json=async f=>{try{return JSON.parse(new TextDecoder().decode(await get(f)))}catch{return null}};
let kept=null;
export async function theBank(o={}){
 if(kept&&!o.fresh)return kept;const B=makeBank(await json('bank.json')||{},get,{worklet:o.worklet!==0});if(!o.nopacks)await Promise.all([...B.packs.keys()].filter(p=>p!=='music').map(p=>B.loadPack(p)));return kept=B;
}
export async function make(ctx,out,o){
 const bank=await theBank(o),T=o.tape;if(o.worklet===0)Object.defineProperty(ctx,'audioWorklet',{value:null});
 // Where the tape has no ground, walls stand as far apart as its number for rock says.
 let now={},p=[0,0,0],side=[1,0,0];const ground=(x,z)=>{const r=now.rock||0;if(r<.05)return -1e4;const s=Math.abs((x-p[0])*side[0]+(z-p[2])*side[2]),w=55+90*(1-r);return p[1]-(now.agl||0)+(s>w?160*Math.min(1,(s-w)/12):0)};
 const E=await createEngine(ctx,out,{bank,random:o.random,levels:{master:o.master??.8,...o.levels},tap:o.tap,ground,solo:o.solo,force:o.force,...o.music?await music(ctx,o.random):{}});
 // What the page itself has told its ears (visit.mjs) goes in as it stands.
 if(T.told)return {E,frame(S,dt){now=S;if(S.craft&&S.ear){p=S.craft.p;side=S.ear.axes[0]}E.frame(S,dt,S.engines?undefined:false)},event:(n,d)=>E.event(n,d),info:()=>E.info()};
 const first=T.frames[0][2];resetDrive(first.power>.5?1:0,first.agl>14?1:0);if(T.running!==false)E.event('enter',{cold:first.power<.5});
 const says=[],own={v:0};
 return {
  E,
  frame(S,dt){
   const d=S.deep||{},n=S.engines||[1,1,1],v=Math.abs(S.speed||0),x=S.x,g=1+Math.abs(S.yawRate||0)*Math.min(v,500)/9.8;says.length=0;now=S;
   // Three engines on the tape, four in the craft: the middle one stands for both lower ones.
   if(S.drive)for(const k in S.drive){if(k==='pump')drive.pump??=new Float32Array(4);if(drive[k]?.fill)drive[k].fill(S.drive[k]);else drive[k]=S.drive[k]}else driveFrame(dt,{on:S.power>.2,thrust:S.thrust,boost:S.boost,power:S.power??1,health:[n[0]??1,n[1]??1,n[2]??1,n[2]??1],hover:S.hover,back:S.trip?.brake||S.back||(S.speed>15?.8*(S.brake||0):0),volts:d.on?d.volts:1,speed:v,agl:S.agl,load:g,press:.6*S.rho*v*v+(d.on?9000*d.ram:0),charge:S.trip?.charge??S.charge,warp:S.trip?.warp??S.warp},e=>says.push(e));own.v=v;
   const H={...S,down:!!S.down,hot:!!S.hot,touch:!!S.touch,drive,mach:v/340,press:.6*S.rho*v*v,near:S.near||[]};if(H.deep)for(const k of ['on','dead','gone','away'])H.deep[k]=!!H.deep[k];
   if(x){
    const A=x.axes;p=x.p;side=A[0];const f=Math.hypot(...x.v)>5&&!d.on?x.v.map(q=>q/Math.hypot(...x.v)):A[2],r=Math.hypot(f[2],f[0])||1;H.craft={p:x.p,v:x.v,axes:d.on?A:[[f[2]/r,0,-f[0]/r],[0,1,0],f]};H.ear={p:x.eye,axes:A,v:x.v};
    // Vents of the tape: 0 ash, 1 steam, 2 fire.
    if(x.vents)x.vents.forEach((q,i)=>{if(q&&q[4]>=0)H.near.push({id:'v'+i,cue:['column','vent_hot','lava'][Math.round(q[4])],p:q,v:[0,0,0],size:Math.max(3,q[3]*(q[4]<.5?1.6:1))})});
   }else H.ear={p:[0,3,-13],v:[0,0,0],axes:[[1,0,0],[0,1,0],[0,0,1]]};
   if((S.sea||0)>.05&&!H.near.some(n=>n.cue==='surf')&&x)H.near.push({id:'surf',cue:'surf',p:[x.p[0]+A0(x)[0]*170,0,x.p[2]+A0(x)[2]*170],v:[0,0,0],size:60,level:Math.min(1,2*S.sea*(1.2-S.sea))});
   for(const e of says)E.event(e.type,e);E.frame(H,dt);
  },
  event(n,d){if(n==='deep')E.event(d.type,d);else if(!['boost','zone','orbit'].includes(n))E.event(n,d)},
  info:()=>E.info(),
 };
}
const A0=x=>x.axes[0];

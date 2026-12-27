// All journeys of fly/journey.js without a page: 132 routes between the places and ten free starts, held against the limits of lab/yardstick.mjs, and the
// stick taken at 29 moments of each. What the planner is asked comes from the page itself (journey.br).
//   node tools/test/node/journey.mjs [0_3 f2_0 ...]
//   node tools/test/node/journey.mjs keep     packs journey.br again, out of what tools/test/scenes/journey.mjs wrote with KEEP=1
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {journeys} from '../../../src/fly/journey.js';import {ROOT} from '../shared.mjs';import {judge,LIMIT,track,WHAT} from '../lab/yardstick.mjs';import {ROUTES} from '../lab/starts.mjs';
const J=journeys(),FILE=path.join(path.dirname(fileURLToPath(import.meta.url)),'journey.br'),TILE=16,STEP=.5,UNKNOWN=1500,args=process.argv.slice(2);
const len=a=>Math.hypot(...a),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],less=(a,b)=>a.map((x,i)=>x-b[i]),deg=180/Math.PI;
const worldOf=(q,maps)=>J.worldOf({...q.world,maps:q.maps.map(k=>maps[k]).sort((a,b)=>a.cell-b.cell)});

// ---- The file: the questions, and of the maps only the tiles anybody looks at, as steps from height to height ----
function pack(routes,maps,used){
 const head={routes,maps:{}},parts=[];
 for(const [k,m] of Object.entries(maps)){
  const t=m.n/TILE,list=[];for(let i=0;i<t*t;i++)if(used[k]?.[i])list.push(i);if(!list.length)list.push(0);head.maps[k]={x0:m.x0,z0:m.z0,cell:m.cell,n:m.n,tiles:list};
  const lo=new Uint8Array(list.length*TILE*TILE),hi=new Uint8Array(lo.length);let o=0;
  for(const i of list){const x=i%t*TILE,y=(i/t|0)*TILE;let first=0;for(let b=0;b<TILE;b++){let was=first;for(let a=0;a<TILE;a++){const v=Math.round(m.h[(y+b)*m.n+x+a]/STEP),d=v-was&65535;lo[o]=d&255;hi[o++]=d>>8;was=v;if(!a)first=v}}}
  parts.push(lo,hi);
 }
 const j=Buffer.from(JSON.stringify(head)),n=Buffer.alloc(4);n.writeUInt32LE(j.length);const all=Buffer.concat([n,j,...parts]);
 return zlib.brotliCompressSync(all,{params:{[zlib.constants.BROTLI_PARAM_LGWIN]:24,[zlib.constants.BROTLI_PARAM_SIZE_HINT]:all.length}});
}
function open(b){
 b=zlib.brotliDecompressSync(b);const n=b.readUInt32LE(0),head=JSON.parse(b.toString('utf8',4,4+n)),maps={};let at=4+n;
 for(const [k,m] of Object.entries(head.maps)){
  const h=new Float32Array(m.n*m.n).fill(UNKNOWN),c=m.tiles.length*TILE*TILE,lo=b.subarray(at,at+c),hi=b.subarray(at+c,at+2*c),t=m.n/TILE;at+=2*c;let o=0;
  for(const i of m.tiles){const x=i%t*TILE,y=(i/t|0)*TILE;let first=0;for(let b=0;b<TILE;b++){let v=first;for(let a=0;a<TILE;a++){v=(v+(lo[o]|hi[o]<<8)&65535);o++;if(!a)first=v;h[(y+b)*m.n+x+a]=(v<<16>>16)*STEP}}}
  maps[k]={...m,h};
 }
 return {routes:head.routes,maps};
}
// Which tiles are looked at. Those beside them come along where a height lies between two.
function watched(q,maps,used){
 const W=worldOf(q,maps),g=W.ground,names=[...q.maps].sort((a,b)=>maps[a].cell-maps[b].cell);
 W.ground=P=>{const l=Math.hypot(P[0],P[2]),k=l>1e-6?Math.atan2(l,P[1])*W.R/l:0,x=P[0]*k,z=P[2]*k;
  for(const n of names){const m=maps[n],i=Math.floor((x-m.x0)/m.cell),j=Math.floor((z-m.z0)/m.cell);if(i<0||j<0||i>m.n-2||j>m.n-2)continue;const t=m.n/TILE,u=used[n]??=new Uint8Array(t*t);
   for(let a=0;a<2;a++)for(let b=0;b<2;b++)u[((j+b)/TILE|0)*t+((i+a)/TILE|0)]=1;break}
  return g(P)};
 return W;
}
if(args[0]==='keep'){
 const from=path.join(ROOT,'.test/journey'),routes={},maps={},used={};let old=null;try{old=open(fs.readFileSync(FILE))}catch{}
 const load=k=>{if(maps[k])return;const m=JSON.parse(fs.readFileSync(path.join(from,k+'.mapinfo'),'utf8')),b=fs.readFileSync(path.join(from,k+'.map'));maps[k]={...m,h:new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length))}};
 for(const r of ROUTES){const f=path.join(from,r+'.json');if(!fs.existsSync(f)){console.log('There is nothing of '+r+' in .test/journey. Fly it: KEEP=1 with tools/test/scenes/journey.mjs');process.exit(1)}routes[r]=JSON.parse(fs.readFileSync(f,'utf8'));routes[r].maps.forEach(load)}
 // Rounded heights lead to a slightly other plan, which may look elsewhere: again, until nobody looks at anything new.
 let seen=0,b=null,now=maps;
 for(let n=0;n<4;n++){for(const r of ROUTES){const W=watched(routes[r],now,used),T=J.plan(routes[r].start,routes[r].goal,W);if(T)track(J,T,W)}
  const c=Object.values(used).reduce((s,u)=>s+u.reduce((a,x)=>a+x,0),0);b=pack(routes,maps,used);console.log('round '+(n+1)+': '+c+' tiles, '+(b.length/1024).toFixed(0)+' KB');if(c===seen)break;seen=c;now=open(b).maps}
 fs.writeFileSync(FILE,b);process.exit(0);
}

// ---- The test ------------------------------------------------------------------------------------------------------
const {routes,maps}=open(fs.readFileSync(FILE)),list=args.length?args:ROUTES,seen=[],off={n:0,jump:0,slip:0,fast:0,low:1e9,gas:0,hole:9,rate:0,step:0,rest:0,end:0,turn:0},T0=performance.now();let bad=0,ms=0;
for(const r of list){
 const q=routes[r],W=worldOf(q,maps),t=performance.now(),T=J.plan(q.start,q.goal,W);ms+=performance.now()-t;if(!T){bad++;console.log(r+' BAD  no way found');continue}
 const V=judge(track(J,T,W),W,J.upward,{free:r[0]==='f',marks:T.marks});seen.push({r,V,T});if(V.bad.length){bad++;console.log(r+' BAD  '+V.bad.map(k=>WHAT[k]+' '+V[k].toFixed(3)+', not '+LIMIT[k]).join('; '))}
 // Somebody takes the stick.
 const a=T.at(0).P,b=T.at(T.time).P;
 const E=T.at(T.time),l=T.view(T.time),g=q.goal;off.end=Math.max(off.end,len(less(E.P,g.P)),g.lens?len(less(l.P,g.lens.P)):0);off.turn=Math.max(off.turn,Math.acos(Math.min(1,dot(E.N,g.N)))*deg,g.lens?Math.acos(Math.min(1,dot(l.axes[2],g.lens.axes[2])))*deg:0);
 // Who was falling sideways when he asked needs his time till the nose is in the way.
 const askew=e=>{const v=len(e.V);return v>30?Math.acos(Math.min(1,dot(e.N,e.V)/v))*deg:0};let own=0;if(r[0]==='f')while(own<6&&askew(T.at(own))>8)own+=.1;
 for(let i=1;i<30;i++){const t=T.time*i/30,e=T.leave(t),v=len(e.V),y=len(e.P)-W.R;off.n++;if(e.wait){off.jump++;off.step=Math.max(off.step,len(less(e.coast(0).P,T.at(t).P)));off.rest=Math.max(off.rest,e.wait)}
  if(t>=own)off.slip=Math.max(off.slip,askew(e));if(y>1e5)off.fast=Math.max(off.fast,v);if(y<12e3&&t>3&&t<T.time-3)off.low=Math.min(off.low,y-W.ground(e.P));
  off.gas=Math.max(off.gas,W.gas(e.P)-Math.max(W.gas(a),W.gas(b)));off.hole=Math.min(off.hole,len(less(e.P,W.hole))/W.unit);off.rate=Math.max(off.rate,len(e.w)*deg)}
}
const pc=(a,q)=>a.sort((x,y)=>x-y)[Math.floor(q*(a.length-1))],times=seen.map(x=>x.V.time);
console.log(seen.length+' journeys, '+bad+' BAD. '+pc(times,0).toFixed(1)+' to '+pc(times,1).toFixed(1)+' s, half of them under '+pc(times,.5).toFixed(1)+' s. A plan takes '+(ms/list.length).toFixed(0)+' ms.');
console.log('Limits: '+Object.keys(LIMIT).map(k=>{const v=seen.map(x=>x.V[k]);return WHAT[k]+' '+(k==='low'||k==='nox'?Math.min(...v):Math.max(...v)).toFixed(2)+' of '+LIMIT[k]}).join('; ')+'.');
const say=(what,yes,x)=>{if(!yes){bad++}return (yes?'':'BAD ')+what+' '+x};
console.log([say('Craft and lens stop where the still view has them, but for',off.end<.05,off.end.toFixed(3)+' m'),say('and',off.turn<.05,off.turn.toFixed(4)+' deg')].join(' ')+'.');
if(off.n)console.log('The stick taken '+off.n+' times, '+off.jump+' in a jump: '+[say('nose off the motion',off.slip<8,off.slip.toFixed(1)+' deg'),say('turning',off.rate<60,off.rate.toFixed(0)+' deg/s'),say('fastest in space',off.fast<2.2e6,(off.fast/1e3).toFixed(0)+' km/s'),say('lowest over ground',off.low>7.5,off.low.toFixed(1)+' m'),say('gas',off.gas<.02,off.gas.toFixed(3)),say('nearest to the hole',off.hole>1.2,off.hole.toFixed(2)+' units'),say('jump of place',off.step<.01,off.step.toFixed(4)+' m'),say('out of a jump within',off.rest<1.6,off.rest.toFixed(1)+' s')].join(', ')+'.');
console.log(((performance.now()-T0)/1000).toFixed(0)+' s');process.exitCode=bad?1:0;

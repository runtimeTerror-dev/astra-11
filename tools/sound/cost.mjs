// What the sound costs, part by part, played in a live context as in the page: share of the time the audio thread has (Chrome's render capacity).
//   node tools/sound/cost.mjs [rounds=3]
//   node tools/sound/cost.mjs scenes=visit/hole,visit/volcano      whole scenes at their own pace, with the music of the page: the worst moment and when it is
// The machine is seldom at rest, so every part is played several times in turn with silence, and the lower quarter of the readings counts.
import {studio} from './studio.mjs';import os from 'node:os';
const rounds=+(process.argv.find(a=>a.startsWith('rounds='))||'=3').split('=')[1],c=await studio();
let id=0;c.hear.push(m=>{if(m.method==='WebAudio.contextCreated'&&m.params.context.contextType==='realtime')id=m.params.context.contextId});await c.send('WebAudio.enable');
const busy=async()=>{const a=os.cpus();await c.sleep(500);const b=os.cpus();let i=0,t=0;a.forEach((x,k)=>{for(const q in x.times){const d=b[k].times[q]-x.times[q];t+=d;if(q==='idle')i+=d}});return Math.round(100-100*i/t)};
const scenes=(process.argv.find(a=>a.startsWith('scenes='))||'').slice(7).split(',').filter(Boolean);
if(scenes.length){
 await c.ev(`(async()=>{const {make}=await import('/tools/sound/play.js');window.scene=async k=>{
  const T=await (await fetch('/tape/'+k)).json(),F=T.frames,V=T.events;await window.ac?.close();clearInterval(window.tick);const ctx=window.ac=new AudioContext({latencyHint:'interactive'}),out=ctx.createGain();out.gain.value=.02;out.connect(ctx.destination);
  const E=await make(ctx,out,{tape:T,music:1,random:Math.random});let i=0,j=0,last=performance.now();const t0=ctx.currentTime,own=window.own=[];
  window.at=()=>JSON.stringify([+(ctx.currentTime-t0).toFixed(2),T.seconds,own.splice(0).reduce((a,b)=>b[0]>a[0]?b:a,[0,0]),E.info()]);
  window.tick=setInterval(()=>{const t=ctx.currentTime-t0,n=performance.now(),dt=Math.min(.1,(n-last)/1000);last=n;while(i<F.length-1&&F[i+1][0]<=t)i++;while(j<V.length&&V[j][0]<=t){E.event(V[j][1],V[j][2]||{});j++}E.frame(F[i][2],dt);own.push([performance.now()-n,t])},16);return T.seconds}})()`);
 for(const k of scenes){
  const before=await busy(),sec=await c.ev(`scene(${JSON.stringify(k)})`),got=[];let I={},own=[0,0];
  for(;;){await c.sleep(250);const q=(await c.send('WebAudio.getRealtimeData',{contextId:id})).result?.realtimeData,[t,,ms,info]=JSON.parse(await c.ev('at()'));I=info;if(ms[0]>own[0])own=ms;if(q&&t>1)got.push([q.renderCapacity*100,t]);if(t>=sec)break}
  const v=got.map(g=>g[0]).sort((a,b)=>a-b),top=got.reduce((a,b)=>b[0]>a[0]?b:a);
  console.log(k.padEnd(16),`audio thread: median ${v[v.length>>1].toFixed(1)} %, nineteen of twenty below ${v[v.length*.95|0].toFixed(1)} %, worst ${top[0].toFixed(1)} % at ${top[1].toFixed(1)} s of ${sec}; the page's own thread at most ${own[0].toFixed(1)} ms a picture (at ${own[1].toFixed(1)} s); ${I.MB} MB; processor busy with other work: before ${before} %, after ${await busy()} %`);
 }
 await c.end(0);process.exit(0);
}
await c.ev(`(async()=>{
 const {makeMixer}=await import('/src/sound/mixer.js'),{makeEngines}=await import('/src/sound/engines.js'),{makeVoices}=await import('/src/sound/voices.js'),{makeRooms}=await import('/src/sound/rooms.js'),{makePlaces}=await import('/src/sound/places.js'),{makeBed,readyBeds}=await import('/src/sound/beds.js'),{theBank}=await import('/tools/sound/play.js'),{drive}=await import('/src/fly/drive.js');
 const bank=await theBank(),beds=['air_low','air_mid','air_high','hull','wind_valley'],E={p:[0,0,0],v:[0,0,0],axes:[[1,0,0],[0,1,0],[0,0,1]]},S={craft:{p:[0,20,0]},ear:E,agl:20,air:1};
 const hiss=(ctx,to)=>{const s=ctx.createBufferSource(),b=ctx.createBuffer(2,48000,48000);for(let k=0;k<2;k++){const x=b.getChannelData(k);for(let i=0;i<48000;i++)x[i]=Math.random()*.02-.01}s.buffer=b;s.loop=true;s.connect(to);s.start()};
 const parts={
  mixer:(c,m)=>{for(const n of ['air','frame','environment','felt','glass','mechanical','cabin','interface','music'])hiss(c,m[n]);return ()=>{}},
  engines:async(c,m)=>{const e=await makeEngines(c,m,bank);return dt=>{drive.rpm.fill(1.02);drive.push.fill(1);drive.burn.fill(1);drive.open.fill(.9);e.frame(drive,dt,{})}},
  rooms:async(c,m)=>{hiss(c,m.air);const r=await makeRooms(c,m,(x,z)=>Math.abs(x)>80?200:0);return dt=>r.frame(S,dt)},
  beds:async(c,m)=>{await readyBeds(c);return parts['beds, browser'](c,m)},
  // As it is done where there are no worklets.
  'beds, browser':(c,m)=>{const b=beds.map(n=>makeBed(c,m.environment,bank.bed(n),{}));return dt=>{for(const q of b)q.set(-30,8000,1)}},
  places:async(c,m)=>{await readyBeds(c);const p=makePlaces(c,m,bank,null);return dt=>{for(let i=0;i<4;i++)p.set('a'+i,{cue:'surf',p:[30*i,0,60],v:[0,0,0],size:40,level:-20});p.frame(E,dt)}},
  voices:(c,m)=>{const v=makeVoices(c,m,bank);let t=0;return dt=>{if((t-=dt)<0){t=.1;v.say(['creak','stone','rattle','hit_light'][Math.random()*4|0],{lufs:-40,wet:-10})}}},
 };
 window.live=async names=>{
  await window.ac?.close();const ctx=window.ac=new AudioContext({latencyHint:'interactive'}),m=await makeMixer(ctx,ctx.destination,{levels:{master:.02}}),f=[];m.place({seat:.5,air:1});for(const n of names)f.push(await parts[n](ctx,m));
  clearInterval(window.tick);let last=performance.now();window.tick=setInterval(()=>{const t=performance.now(),dt=Math.min(.1,(t-last)/1000);last=t;for(const g of f)g(dt)},16);return ctx.state};
})()`);
const all=['mixer','engines','rooms','beds','places','voices'],runs=[[],['mixer'],['engines'],['rooms'],['beds'],['beds, browser'],['places'],['voices'],all],got={};console.log('processor busy with other work:',await busy()+' %');
for(let r=0;r<rounds;r++)for(const p of runs){const n=p===all?'everything':p[0]||'silent mixer';const st=await c.ev(`live(${JSON.stringify(p)})`);if(st!=='running')console.log(st);await c.sleep(1800);for(let k=0;k<6;k++){await c.sleep(400);const q=await c.send('WebAudio.getRealtimeData',{contextId:id});if(q.result?.realtimeData)(got[n]??=[]).push(q.result.realtimeData.renderCapacity*100)}}
for(const n in got){const v=got[n].sort((a,b)=>a-b);console.log(n.padEnd(14),'lower quarter',v[v.length>>2].toFixed(1).padStart(5)+' %, median',v[v.length>>1].toFixed(1).padStart(5)+' %, most',v.at(-1).toFixed(1).padStart(5)+' %')}
console.log('processor busy afterwards:',await busy()+' %');await c.end(0);

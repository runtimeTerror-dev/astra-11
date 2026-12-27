// A first visit: an empty browser folder, the button, and a clock on everything until the craft flies.
//   node tools/test/turn.mjs alone 90 node tools/test/visit.mjs [what is said, as json]
// SALT=fresh gives every program a number nobody has seen, so that the driver of the card has none of them either: somebody else's machine. A second visit gets the same ones.
// AGAIN=1 goes in a second time with the folder that the first time has left. LINE=20 brings the files over a line of so many Mbit/s with 40 ms.
// LOSE=craft/,sound/bank.json: files whose path begins so do not come: 404, or with HOW=never no answer at all. Without what the flight needs it ends at once
// and says why, without a sound it starts.
// FLY=20 flies on for so many seconds and says which pictures came late and what was still built. W, H: size. PROJECT=<another copy>, an old one as well.
// The browser's own trace says what is built, where, how long by the clock and how long by the processor. The second holds on a busy machine too.
// What the page itself knows is said as soon as it flies, the builds after that. GPU=1 also asks what else kept the drawing thread (much to read).
// PROF=1 says which functions of the page took the time, in the first two seconds after the press and in all of it.
// TRACE=0 leaves the builds out, TRACE=2 asks for those of the second visit only. A trace costs the browser nothing worth naming while it loads, but half a minute to hand over.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {open,SHARED} from './browser.mjs';import {names,numbers,read,traceOff,traceOn} from './trace.mjs';
const salt=process.env.SALT==='fresh'?Math.floor(Math.random()*8e6):0,W=+(process.env.W||1600),H=+(process.env.H||900),fly=+(process.env.FLY||0),line=+(process.env.LINE||0),s1=x=>(x/1000).toFixed(1).padStart(6),s2=x=>(x/1000).toFixed(2).padStart(6);
const EARLY=numbers(salt)+`;(()=>{const V=window.__visit={gaps:[],bar:[],marks:[]};
 let last=0;const beat=t=>{const now=performance.now();if(last&&V.on)V.gaps.push([last,now-last]);last=now;requestAnimationFrame(beat)};requestAnimationFrame(beat)})()`;
const WATCH=`(()=>{const V=__visit,T=A.flight.T,now=()=>performance.now(),bar=document.getElementById('stage'),say=document.getElementById('stageText');
 const note=()=>{const m=/scaleX\\(([\\d.e-]+)\\)/.exec(bar.style.transform);V.bar.push([now(),m?+m[1]:0,say.textContent])};new MutationObserver(note).observe(bar,{attributes:true});new MutationObserver(note).observe(say,{childList:true,characterData:true,subtree:true});
 const wrap=(k,name=k)=>{let f;try{f=T[k]}catch{return}if(typeof f!=='function')return;try{T[k]=function(...a){const t=now(),end=()=>V.marks.push([name,t,now()]);let r;try{r=f.apply(this,a)}catch(e){end();throw e}if(r?.then)return r.then(x=>{end();return x},e=>{end();throw e});end();return r}}catch{}};
 for(const k of ['prepareFlight','setupLand','setupMesh','setupProbe','setupClouds','buildScene','bakeHeaven','skyLink','skyWarm','setupVapour','setupGas','closeWarm','rehearse','warmUp'])wrap(k);
 const told=(o,k,name)=>{const f=o[k];o[k]=function(...a){const t=now(),end=()=>V.marks.push([name,t,now()]);const r=f.apply(this,a);if(r?.then)return r.then(x=>{end();return x});end();return r}};
 for(const s of T.systems||[]){if(s.ready)told(s,'ready','ready '+s.name);if(s.early)told(s.early,'make','early '+s.name)}})()`;
const PROFILE='visit-'+process.pid,wipe=()=>{for(const d of fs.readdirSync(SHARED))if(d.startsWith(PROFILE))fs.rmSync(path.join(SHARED,d),{recursive:true,force:true,maxRetries:5,retryDelay:300})};
process.env.PROFILE=PROFILE;const all=[];
// The still view builds programs of its own at the start. Nobody presses the button before it moves.
const calm=async c=>{await c.ev('void(__visit.on=true)');for(let i=0;i<24;i++){await c.sleep(500);if(i>4&&await c.ev('(()=>{const g=__visit.gaps.slice(-20);return performance.now()-g.at(-1)?.[0]<200&&g.length>19&&g.every(x=>x[1]<120)})()'))break}await c.ev('void(__visit.on=false,__visit.gaps.length=0)')};
const lose=(process.env.LOSE||'').split(',').filter(Boolean),never=process.env.HOW==='never';
async function losing(c){
 c.ws.addEventListener('message',e=>{if(!e.data.includes('Fetch.requestPaused'))return;const m=JSON.parse(e.data);if(m.method!=='Fetch.requestPaused')return;
  const id=m.params.requestId,f=new URL(m.params.request.url).pathname.replace(/^.*?\/assets\//,'');if(!lose.some(l=>f.startsWith(l)))void c.send('Fetch.continueRequest',{requestId:id});else if(!never)void c.send('Fetch.fulfillRequest',{requestId:id,responseCode:404})});
 await c.send('Fetch.enable',{patterns:[{urlPattern:'*/assets/*'}]});
}
async function visit(no){
 const c=await open({w:W,h:H,early:EARLY}),traced=(process.env.TRACE??'12').includes(no);
 try{
  await c.key('KeyN');await c.key('KeyN',false);await calm(c);await c.ev("void(A.gl.canvas.requestPointerLock=()=>Promise.reject(new Error('off in tests')))");await c.ev(WATCH);
  if(line){await c.send('Network.enable');await c.send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:line*125000,uploadThroughput:line*12500})}
  if(lose.length)await losing(c);
  if(traced)await traceOn(c,process.env.GPU?['gpu']:[]);
  if(process.env.PROF){await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:1000});await c.send('Profiler.start')}
  const idle=os.cpus(),t0=await c.ev("(()=>{performance.mark('press');console.timeStamp('press');__visit.on=true;const t=performance.now();void A.flight.enter();return t})()");
  for(let i=0;i<(process.env.SOFT?9000:1200);i++){await c.sleep(100);if(await c.ev('A.flight.state')!=='load')break}
  const state=await c.ev('A.flight.state'),t1=await c.ev("performance.now()"),busy=os.cpus().map((q,i)=>{const a=idle[i].times,b=q.times,n=b.idle-a.idle,s=Object.keys(b).reduce((x,k)=>x+b[k]-a[k],0);return 1-n/s}).reduce((a,b)=>a+b,0)/os.cpus().length;
  const V=await c.ev(`(()=>{const V=__visit;return {gaps:V.gaps.filter(g=>g[1]>50),bar:V.bar,marks:V.marks,files:performance.getEntriesByType('resource').filter(e=>e.name.includes('/assets/')).map(e=>[e.name.replace(/.*\\/assets\\//,'').replace(/\\?.*/,''),e.startTime,e.responseEnd,e.encodedBodySize]),error:A.gl.getError()}})()`);
  // The first moment that flies, as the page itself saw it, is nearer than our question ten times a second.
  const flew=V.bar.length?Math.max(...V.marks.map(m=>m[2]),V.bar.at(-1)[0]):t1;
  const r={no,state,t0,t1,ms:t1-t0,flew:flew-t0,busy,...V};tellPage(r);
  if(process.env.PROF){const p=(await c.send('Profiler.stop')).result?.profile;if(p){tellWork(p,'in the first two seconds',2e6);tellWork(p,'until it flies',Infinity)}}
  // What did not come is said in words.
  r.said='';if(lose.length){await c.sleep(state==='fly'?4800:400);r.said=await c.ev("A.flight.T.gov.note||(document.getElementById('toast').hidden?'':document.getElementById('toast').textContent)");console.log('  the page says: '+(r.said||'nothing'));if(process.env.SHOT)await c.shot(process.env.SHOT.replace('.jpg','_lost.jpg'))}
  r.late=null;if(fly&&state==='fly'){await c.ev('void(__visit.gaps.length=0)');await c.sleep(1000*fly);r.late=await c.ev('__visit.gaps.filter(g=>g[1]>34)')}
  const events=traced?await traceOff(c):[];r.trace=read(events,await names(c));all.push(r);tellBuilds(r);if(process.argv[2])fs.writeFileSync(process.argv[2],JSON.stringify(all));
  const l=c.logs.filter(l=>/^(EXC|error|log:)/.test(l)&&!/AudioContext|pointer lock|favicon/i.test(l));if(l.length)console.log('  WRONG '+l.join(' | ').slice(0,900));if(process.env.RAW)fs.writeFileSync(process.env.RAW.replace('.json',no+'.json'),JSON.stringify(events));
  if(process.env.SHOT)await c.shot(process.env.SHOT);
  // What it has written down for the next time lies in its folder.
  let n=0,b=0;const kept=path.join(SHARED,PROFILE,'Default/GPUCache');if(fs.existsSync(kept))for(const f of fs.readdirSync(kept)){n++;try{b+=fs.statSync(path.join(kept,f)).size}catch{}}console.log('  kept for the next visit: '+(b/2**20).toFixed(1)+' MB in '+n+' files');
 }finally{await c.close()}
}
// What the page saw itself.
function tellPage(r){
 console.log((r.no===1?'FIRST VISIT':'SECOND VISIT')+' '+W+'x'+H+', processor '+(100*r.busy).toFixed(0)+' % busy: '+r.state+' after '+s1(r.flew)+' s'+(lose.length?', without '+lose.join(', ')+(never?' (no answer)':' (404)'):''));
 console.log('  stages');for(const [n,a,b] of r.marks.sort((a,b)=>a[1]-b[1]))if(b-a>40)console.log('   '+n.padEnd(24)+'from '+s1(a-r.t0)+' to '+s1(b-r.t0)+'  '+s2(b-a));
 if(r.files.length){const f=r.files.map(x=>[x[0],x[1]-r.t0,x[2]-r.t0,x[3]]).filter(x=>x[2]<r.flew);console.log('  files before the flight: '+f.length+', '+(sum(f,3)/2**20).toFixed(1)+' MB, last there after '+s1(Math.max(0,...f.map(x=>x[2])))+' s')}
 let still=0,at=0;for(let i=1;i<r.bar.length;i++){const d=r.bar[i][0]-r.bar[i-1][0];if(d>still){still=d;at=r.bar[i-1][0]-r.t0}}
 const said=[];for(const [t,,w] of r.bar)if(said.at(-1)?.[1]!==w)said.push([t-r.t0,w]);console.log('  bar: longest standstill '+s1(still)+' s at '+s1(at)+'. '+said.map(([t,w])=>s1(t).trim()+' '+w).join(', '));
 // Where the bar stood at each tenth of the way: even means one tenth in each.
 console.log('  bar at each tenth of the time: '+Array.from({length:10},(_,i)=>(100*(r.bar.filter(b=>b[0]-r.t0<=(i+1)/10*r.flew).at(-1)?.[1]||0)).toFixed(0)).join(' ')+' %');
 const g=r.gaps.sort((a,b)=>b[1]-a[1]);console.log('  pictures of the page over 50 ms while it loads: '+g.length+', longest '+g.slice(0,6).map(x=>x[1].toFixed(0)+' ms at '+s1(x[0]-r.t0).trim()).join(', '));
}
// Where the page's own time went, by function: its own share, and with all that it called.
function tellWork(p,what,most){
 const by=new Map(p.nodes.map(n=>[n.id,n])),up=new Map;for(const n of p.nodes)for(const k of n.children||[])up.set(k,n.id);
 const own=new Map,all=new Map,add=(m,k,t)=>m.set(k,(m.get(k)||0)+t),name=n=>n.callFrame.functionName||'(at line '+n.callFrame.lineNumber+')';let t=0,start=-1;
 // The clock starts with the press, not with the recorder.
 for(let i=0;i<p.samples.length;i++){
  const dt=p.timeDeltas[i+1]||0;let n=by.get(p.samples[i]);const chain=new Set;for(let k=n.id;k!==undefined;k=up.get(k))chain.add(name(by.get(k)));
  if(start<0){if(chain.has('enter'))start=t;else{t+=dt;continue}}
  if(t-start>most)break;t+=dt;add(own,name(n),dt/1000);for(const k of chain)add(all,k,dt/1000);
 }
 const list=m=>[...m].filter(([k,v])=>v>15&&!/^\((root|idle)\)$/.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,22).map(([k,v])=>k+' '+v.toFixed(0)).join(', ');
 console.log('  work of the page '+what+', ms, with all it calls: '+list(all)+'\n   its own: '+list(own));
}
const sum=(l,k)=>l.reduce((a,b)=>a+b[k],0);
// What the browser's trace saw: the builds.
function tellBuilds(r){
 const B=r.trace.builds,by=new Map;for(const b of B){const o=by.get(b.name)||by.set(b.name,{name:b.name,n:0,ms:0,cpu:0,on:0,oncpu:0,end:0}).get(b.name);o.n++;if(b.on){o.on+=b.ms;o.oncpu+=b.cpu}else{o.ms+=b.ms;o.cpu+=b.cpu;o.end=Math.max(o.end,b.at+b.ms)}}
 const off=B.filter(b=>!b.on),on=B.filter(b=>b.on);
 if(B.length)console.log('  built beside the drawing: '+off.length+', processor '+s1(sum(off,'cpu'))+' s, last ready '+s1(Math.max(0,...off.map(b=>b.at+b.ms)))+' s.  On the drawing thread: '+on.length+', processor '+s1(sum(on,'cpu'))+' s, by the clock '+s1(sum(on,'ms'))+' s');
 if(B.length)console.log('  longest builds             first: clock  processor  ready at    again, on the drawing thread');
 for(const o of [...by.values()].sort((a,b)=>b.cpu+b.oncpu-a.cpu-a.oncpu).slice(0,+(process.env.TOP||24)))console.log('   '+o.name.padEnd(24)+s2(o.ms)+'   '+s2(o.cpu)+'   '+s1(o.end)+(o.on?'            '+s2(o.on)+' ('+s2(o.oncpu)+')':''));
 if(r.trace.main.length)console.log('  longest work of the drawing thread: '+r.trace.main.sort((a,b)=>b.ms-a.ms).filter(m=>!/Scheduler|ExecuteDeferred|OnAsyncFlush|PutChanged|CommandBuffer::Flush/.test(m.name)).slice(0,14).map(m=>m.name+' '+s1(m.ms).trim()+' s at '+s1(m.at).trim()).join(', '));
 if(r.late)console.log('  in '+fly+' s of flight '+r.late.length+' pictures over 34 ms: '+r.late.sort((a,b)=>b[1]-a[1]).slice(0,8).map(x=>x[1].toFixed(0)).join(' ')+' ms'+(!B.length?'':'; built in flight: '+(B.filter(b=>b.at>r.flew+300).map(b=>b.name+' '+s2(b.ms).trim()+(b.on?' ON IT':'')).join(', ')||'nothing')));
}
let bad=0;try{await visit(1);if(process.env.AGAIN)await visit(2)}catch(e){bad=1;console.log(String(e.stack||e).slice(0,2000))}
try{wipe()}catch(e){console.log('the browser folder stays: '+e.message)}process.exit(bad);

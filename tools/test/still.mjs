// Which pictures stand still in a flight, and why: a tour with all of it, and for each picture over 50 ms what was built, sent to the card, read back,
// unpacked, compiled or collected in it, on the page's thread and on the one that draws.
//   node tools/test/turn.mjs 240 node tools/test/still.mjs [legs, by commas] [out.json]
// PROFILE=<name>: the browser's folder. The first run with a new one is a first visit, the next a second. PLAIN=1: with the room a visitor's browser has.
// W, H: size of the picture, 2562 by 1398 without. LEAST=50: ms from which a picture counts. TRACE=0 without the browser's trace, PROF=0 without the profile of the page:
// then it only counts, and costs nothing. GPU=1 also says what else kept the drawing thread: much to read, only for a leg or two.
// The pointer lies on the button for .6 s before the press, as a visitor's does.
// What it saw is written down at once (out, or .test/still.json); node tools/test/still.mjs read <file> says it again without a browser.
// A frame is asked for by the page itself, so a gap is what whoever flies has seen.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {execFile} from 'node:child_process';
import {fly} from './fly.mjs';import {names,numbers,read,traceOff,traceOn} from './trace.mjs';import {SHARED} from './shared.mjs';
const [,,only='',out='.test/still.json']=process.argv,want=only.split(',').filter(Boolean),LEAST=+(process.env.LEAST||50),W=+(process.env.W||2562),H=+(process.env.H||1398),TRACE=process.env.TRACE!=='0',PROF=process.env.PROF!=='0',MOST=+(process.env.MOST||1e4),salt=process.env.SALT==='fresh'?Math.floor(Math.random()*8e6):+(process.env.SALT||0);
// Notes every call to the card that makes, sends or asks for something, every first time that a program paints into a kind of picture, and any call that took long.
const SPY=`(()=>{performance.setResourceTimingBufferSize(3000);const P=WebGL2RenderingContext.prototype,R=()=>__real(),S=window.__spy={calls:[],gaps:[],progs:[],legs:[]},G=WebGL2RenderingContext;
 const put=(t,ms,what,n=0)=>{S.calls.push([+t.toFixed(1),+ms.toFixed(1),what,n])};
 const BYTES={[G.RGBA32F]:16,[G.RGBA32UI]:16,[G.RGBA32I]:16,[G.RGBA16F]:8,[G.RGBA16UI]:8,[G.RG32F]:8,[G.R8]:1,[G.RG8]:2,[G.R16F]:2},bpp=f=>BYTES[f]||4,name={};for(const k in G)if(/^(R|RG|RGB|RGBA|DEPTH_COMPONENT|DEPTH)(8|16|24|32|4|565|5|10|9|11|1)/.test(k))name[G[k]]=k;
 let unit=0,prog=null,fb=null;const room=new WeakMap;S.card=0;const holds=(x,n)=>{if(!x)return;S.card+=n-(room.get(x)||0);room.set(x,n)};{const f=P.deleteTexture;P.deleteTexture=function(x){if(x){S.card-=room.get(x)||0;room.delete(x)}f.call(this,x)}}const bound=[],kind=new WeakMap,att=new WeakMap,sign=new WeakMap,ids=new WeakMap,first=new Set;
 const pid=p=>{let i=ids.get(p);if(i===undefined){i=S.progs.length;S.progs.push(p);ids.set(p,i)}return i};
 const slow=(t,k,n)=>{const d=R()-t;if(d>4)put(t,d,'waited in '+k,n)};
 let own=P.activeTexture;{const f=own;P.activeTexture=function(u){unit=u;f.call(this,u)}}
 {const f=P.bindTexture;P.bindTexture=function(t,x){bound[(unit<<3)^(t&7)^(t>>4&15)]=x;f.call(this,t,x)}}
 const here=t=>bound[(unit<<3)^(t&7)^(t>>4&15)];
 {const f=P.useProgram;P.useProgram=function(p){prog=p;f.call(this,p)}}
 {const f=P.bindFramebuffer;P.bindFramebuffer=function(t,x){if(t!==G.READ_FRAMEBUFFER)fb=x;f.call(this,t,x)}}
 {const f=P.framebufferTexture2D;P.framebufferTexture2D=function(t,a,b,x,l){if(fb){let q=att.get(fb);if(!q)att.set(fb,q={});q[a]=x?kind.get(x)||'?':0;sign.delete(fb)}f.call(this,t,a,b,x,l)}}
 {const f=P.framebufferTextureLayer;P.framebufferTextureLayer=function(t,a,x,l,z){if(fb){let q=att.get(fb);if(!q)att.set(fb,q={});q[a]=x?kind.get(x)||'?':0;sign.delete(fb)}f.call(this,t,a,x,l,z)}}
 const signed=()=>{if(!fb)return 'screen';let s=sign.get(fb);if(!s){const q=att.get(fb)||{};s=Object.keys(q).sort().map(k=>q[k]||'-').join('+');sign.set(fb,s)}return s};
 const met=new WeakMap;const novel=()=>{if(!prog)return '';let m=met.get(prog);if(!m)met.set(prog,m=new Set);const s=signed();if(m.has(s))return '';m.add(s);return s};
 for(const k of ['drawArrays','drawElements','drawArraysInstanced','drawElementsInstanced']){const f=P[k];P[k]=k==='drawArrays'?function(a,b,c){const s=novel(),t=R();f.call(this,a,b,c);const d=R()-t;if(s||d>4)put(t,d,(s?'first '+s:'waited in a draw'),pid(prog))}:k==='drawElements'?function(a,b,c,e){const s=novel(),t=R();f.call(this,a,b,c,e);const d=R()-t;if(s||d>4)put(t,d,(s?'first '+s:'waited in a draw'),pid(prog))}:function(...a){const s=novel(),t=R();f.apply(this,a);const d=R()-t;if(s||d>4)put(t,d,(s?'first '+s:'waited in a draw'),pid(prog))}}
 const wrap=(k,n)=>{const f=P[k];if(!f)return;P[k]=function(...a){const t=R(),r=f.apply(this,a);n(t,R()-t,a,r,this);return r}};
 wrap('texStorage2D',(t,d,a)=>{const x=here(a[0]);holds(x,a[3]*a[4]*bpp(a[2])*(a[1]>1?1.33:1)*(a[0]===G.TEXTURE_CUBE_MAP?6:1));if(x)kind.set(x,name[a[2]]||a[2]);put(t,d,'room '+(name[a[2]]||a[2])+' '+a[3]+'x'+a[4],a[3]*a[4]*bpp(a[2])*(a[1]>1?1.33:1)*(a[0]===G.TEXTURE_CUBE_MAP?6:1))});
 wrap('texStorage3D',(t,d,a)=>{const x=here(a[0]);holds(x,a[3]*a[4]*a[5]*bpp(a[2])*(a[1]>1?1.33:1));if(x)kind.set(x,name[a[2]]||a[2]);put(t,d,'room '+(name[a[2]]||a[2])+' '+a[3]+'x'+a[4]+'x'+a[5],a[3]*a[4]*a[5]*bpp(a[2])*(a[1]>1?1.33:1))});
 wrap('texImage2D',(t,d,a)=>{if(a.length>6&&a[1]===0){const x=here(a[0]);holds(x,a[3]*a[4]*bpp(a[2]));if(x)kind.set(x,name[a[2]]||a[2])}put(t,d,'image '+(a.length>6?a[3]+'x'+a[4]:'picture'),a.length>6?a[3]*a[4]*bpp(a[2]):0)});wrap('texImage3D',(t,d,a)=>{if(a[1]===0)holds(here(a[0]),a[3]*a[4]*a[5]*bpp(a[2]));put(t,d,'image '+a[3]+'x'+a[4]+'x'+a[5],a[3]*a[4]*a[5]*bpp(a[2]))});
 const pic=x=>x&&(x.width||x.videoWidth)?(x.constructor?.name||'picture')+' '+x.width+'x'+x.height:'';
 wrap('texSubImage2D',(t,d,a)=>{const x=a[a.length-1],n=a.length>8&&a[8]?.byteLength||0,q=pic(x)||pic(a[8]);if(q||n>40000||d>2)put(t,d,'send '+(q||a[4]+'x'+a[5]),n||(x?.width*x?.height*4||0))});
 wrap('texSubImage3D',(t,d,a)=>{const x=a[10],n=x?.byteLength||0,q=pic(x);if(q||n>40000||d>2)put(t,d,'send '+(q||a[5]+'x'+a[6]+'x'+a[7]),n||(x?.width*x?.height*4||0))});
 wrap('bufferData',(t,d,a)=>{const n=typeof a[1]==='number'?a[1]:a[1]?.byteLength||0;if(n>40000||d>2)put(t,d,typeof a[1]==='number'?'buffer':'send buffer',n)});
 wrap('bufferSubData',(t,d,a)=>{const n=a[2]?.byteLength||0;if(n>200000||d>2)put(t,d,'send buffer',n)});
 wrap('renderbufferStorage',(t,d,a)=>put(t,d,'room '+a[2]+'x'+a[3],0));wrap('generateMipmap',(t,d)=>put(t,d,'mipmaps'));
 wrap('compileShader',(t,d)=>put(t,d,'compile'));wrap('linkProgram',(t,d,a)=>put(t,d,'link',pid(a[0])));
 for(const k of ['getError','getParameter','checkFramebufferStatus','getProgramParameter','getProgramInfoLog','getShaderInfoLog','getShaderParameter','getBufferSubData','clientWaitSync','getSyncParameter','getQueryParameter','getUniformLocation','getAttribLocation','getActiveUniform','getFramebufferAttachmentParameter','finish','flush','fenceSync','blitFramebuffer','deleteTexture','deleteBuffer','deleteFramebuffer','copyTexSubImage2D','getUniformBlockIndex','isEnabled','getExtension','clear','readPixels','uniform1i','uniform4fv','bindBuffer','beginQuery','endQuery'])wrap(k,(t,d)=>{if(d>4)put(t,d,'waited in '+k)});
 for(const [o,k] of [[window,'createImageBitmap'],[window.BaseAudioContext?.prototype,'decodeAudioData']]){const f=o?.[k];if(f)o[k]=function(...a){const t=R(),r=f.apply(this,a);put(t,R()-t,k+' asked');r?.then?.(()=>put(t,R()-t,k+' there'),()=>{});return r}}
 const W0=window.Worker;if(W0)window.Worker=class extends W0{constructor(...a){const t=R();super(...a);put(t,R()-t,'a worker')}};
 let last=0;const beat=()=>{const t=R();if(last&&t-last>${LEAST})S.gaps.push([last,t-last,window.A?.flight?.state||'',document.hidden]);last=t;S.n=(S.n||0)+1;requestAnimationFrame(beat)};requestAnimationFrame(beat);
})()`;
if(only==='read'){const d=JSON.parse(fs.readFileSync(out,'utf8'));tell(d);process.exit(0)}
if(process.env.AGAIN)process.env.PROFILE||='profile-still-'+process.pid;const ARGS=process.env.PLAIN?['--enable-benchmarking','--disable-variations-seed-fetch','--disable-background-networking','--disable-component-update']:[];ARGS.push('--autoplay-policy=no-user-gesture-required','--mute-audio');
const T0=Date.now(),say=(...a)=>console.log(((Date.now()-T0)/1000).toFixed(0).padStart(4)+' s',...a);
let c,f,seen,bad=0,late=null,heavy=null,parts=null;const profs=[];const room=()=>{const d=path.join(SHARED,process.env.PROFILE||'','Default/GPUCache');try{return (fs.readdirSync(d).reduce((s,x)=>s+fs.statSync(path.join(d,x)).size,0)/2**20).toFixed(1)+' MB'}catch{return 'nothing'}};
if(process.env.PROFILE)say('kept from the last visit: '+room());
const leg=n=>c.ev(`(()=>{performance.mark('leg ${n}');__spy.legs.push(['${n}',__real(),__spy.n,__spy.card,performance.memory?.usedJSHeapSize])})()`);
const LEGS={
 async start(){await f.wait(4);await f.keys('KeyW');await f.wait(4);await f.keys('KeyW','ShiftLeft');await f.wait(5);await f.keys('KeyW','KeyD');await f.wait(3);await f.keys('KeyS');await f.wait(2);await f.keys();await f.wait(8)},
 async seat(){await f.run('T.view.seated=true');await f.wait(2);await f.run('T.view.seated=false');await f.wait(1)},
 async storm(){await f.run('T.travel(3)');await trip(40)},
 async sea(){await f.at([139502,'+8',-54932,90,0],{speed:180,wait:1});await f.keys('KeyW','ShiftLeft');await f.wait(4);await f.keys();await f.at('coast');await f.wait(3)},
 async lava(){await f.at('lake');await f.wait(2);await f.at([-10800,'+10',6300,0,0],{speed:140,wait:.5});await f.wait(3)},
 async volcano(){await f.at('volcano2');await f.run(`T.volcano?.start?.(2,'blast')`);await f.wait(12);await f.skip(14);await f.wait(4);await f.at([-111500,'+60',-38000,270,4],{speed:200,wait:.3});await f.wait(5)},
 async crash(){await f.at([-3000,'+60',-9000,0,-25],{speed:290,wait:.5});await f.go();await f.wait(7);await f.run('T.again()');await f.wait(4)},
 async light(){await f.run('T.restart(null,0,T.places[0])');await f.wait(1);await f.run('T.travel(1)');await trip(45)},
 async hole(){await f.run('T.travel(6)');await trip(50)},
 async near(){for(const r of [9,6,3,2.2,1.6]){await f.run(`T.abyssAt({r:${r},h:.04,phi:1.2})`);await f.wait(1.8)}await f.run('T.abyssAt({r:3.2,h:.03,phi:1.2,yaw:.5,pitch:-.12})');await f.keys('KeyW','ShiftLeft');await f.wait(4);await f.keys()},
 async back(){await f.run('T.restart(null,0,T.places[0])');await f.wait(3)},
 async detail(){for(const k of [1,2,3,4,0]){await f.run(`T.pause(true)`);await f.sleep(300);await f.run(`T.setDetail('',${k});T.pause(false)`);await f.wait(1.6)}},
 async scale(){for(const k of ['.68','1','.52','0','1']){await f.run(`T.prefs.scale=${k};T.gov.changed=0;T.gov.scale=T.F.res=+T.prefs.scale||1;T.F.stale=60`);await f.wait(1.2)}},
 async window(){for(const h of [Math.round(H*1602/1398/2)*2,H]){await c.send('Emulation.setDeviceMetricsOverride',{width:W,height:h,deviceScaleFactor:1,mobile:false});await f.wait(2)}},
 async hidden(){const l=await c.send('Target.createTarget',{url:'about:blank'});await c.send('Emulation.setFocusEmulationEnabled',{enabled:false});await c.send('Target.activateTarget',{targetId:l.result?.targetId});await f.sleep(4000);say('  hidden: '+await c.ev('document.hidden')+', paused '+await f.run('return T.paused'));
  await c.send('Target.closeTarget',{targetId:l.result?.targetId});await c.send('Emulation.setFocusEmulationEnabled',{enabled:true});await c.send('Page.bringToFront');await f.sleep(300);await f.run('T.pause(false)');await f.wait(3)},
 async again(){await f.run('T.exit()');await f.sleep(2500);await c.ev('void A.flight.enter()');for(let i=0;i<200&&await c.ev('A.flight.state')!=='fly';i++)await f.sleep(100);await f.wait(5)},
};
const trip=async most=>{for(let k=0;k<50&&!await f.run('return T.trip.on');k++)await f.sleep(100);const t=Date.now();while(Date.now()-t<1000*most&&await f.run('return T.trip.on'))await f.sleep(200);say('  on the way '+((Date.now()-t)/1000).toFixed(0)+' s, there: '+!await f.run('return T.trip.on'));await f.wait(3)};
// What the page itself has seen so far.
const DIGEST='JSON.stringify({calls:__spy.calls,gaps:__spy.gaps,legs:__spy.legs,zero:__spy.zero,files:performance.getEntriesByType("resource").filter(e=>e.name.includes("/assets/")).map(e=>[e.name.replace(/.*\\/assets\\//,"").replace(/\\?.*/,""),e.startTime,e.responseEnd,e.encodedBodySize])})';
const NAMES=`(()=>{const T=A.flight.T,m=new Map(Object.entries({...T.works.P,...T.F.P}).map(([k,p])=>[p,k]));return JSON.stringify(__spy.progs.map(p=>m.get(p)||'the page'))})()`;
const keep=async more=>{const d={S:JSON.parse(await c.ev(DIGEST)),progs:JSON.parse(await c.ev(NAMES)),profs,uses:parts?.seen||[],builds:[],main:[],press:0,...more};fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(d));return d};
if(process.env.AGAIN){const g=await fly({w:W,h:H,early:numbers(salt),args:ARGS,before:async b=>{await b.ev("document.getElementById('fly').dispatchEvent(new PointerEvent('pointerenter'))")}});await g.wait(4);await g.c.close();say('the visit before it is over')}
try{
 f=await fly({args:ARGS,w:W,h:H,early:numbers(salt)+';'+SPY,out:'',before:async b=>{c=b;parts=await watchParts(c);if(process.env.GPU)late=(async()=>{for(let i=0;i<3000&&!await c.ev('!!A.flight.T?.F?.ready');i++)await c.sleep(40);await traceOn(c,['gpu','toplevel','viz']);await c.ev("(()=>{performance.mark('late');__spy.late=__real()})()")})();else if(TRACE)await traceOn(c);if(PROF){await c.send('Profiler.enable');await c.send('Profiler.setSamplingInterval',{interval:1000});await c.send('Profiler.start')}await c.ev("(()=>{performance.mark('press');__spy.zero=__real();__spy.legs.push(['load',__real(),__spy.n]);const zeroMark=()=>{while(__real()-__spy.zero<30);};zeroMark();document.getElementById('fly').dispatchEvent(new PointerEvent('pointerenter'))})()")}});c=f.c;
 await c.ev('document.getElementById("bare").disabled=true');await f.run("T.prefs.scale=1;T.gov.scale=T.F.res=1;T.gov.changed=0");
 for(const [n,go] of Object.entries(LEGS)){if(want.length&&!want.includes(n))continue;await leg(n);try{await go()}catch(e){bad=1;say(n+' went wrong: '+String(e.message||e).slice(0,300))}say(n+(parts?', free on the machine '+Math.round(os.freemem()/2**20)+' MB, held by the browser (in memory of all): '+await parts.hold():''));if(PROF){const q=(await c.send('Profiler.stop')).result?.profile;if(q)profs.push(q);await c.send('Profiler.start')}await keep();if(late){await late;late=null;const events=await traceOff(c);say('the trace is read, '+events.length+' events');heavy=busyWith(events,await c.ev('__spy.late-__spy.zero'))}if(Date.now()-T0>1000*MOST)break}
 await leg('end');
 // First what is there, for the trace may take long to hand over.
 if(PROF){const q=(await c.send('Profiler.stop')).result?.profile;if(q)profs.push(q)}const d=await keep({heavy});parts?.end();say('written');
 if(TRACE&&!process.env.GPU){const events=await traceOff(c);d.press=events.find(e=>e.name==='press')?.ts||0;Object.assign(d,(({builds,main})=>({builds,main}))(read(events,await names(c))));fs.writeFileSync(out,JSON.stringify(d));say('the trace is read, '+events.length+' events')}
 seen=d;
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,1500));if(c&&!f)await c.close()}
if(f){const l=c.logs.filter(l=>/^(EXC|error|log:)/.test(l)&&!/AudioContext|pointer lock|favicon/i.test(l));if(l.length){bad=1;console.log('WRONG '+l.join(' | ').slice(0,900))}await c.close()}
if(process.env.PROFILE)say('kept for the next visit: '+room());if(seen)tell(seen);process.exit(bad);
// Forty times a second: how much time each of the browser's processes has had from the processor. A picture that stands while the process that draws is busy waits for
// something that it works out, a build for instance. When none of them is busy, the card or the machine is what they all wait for.
async function watchParts(c){
 const port=new URL(c.ws.url).port,w=new WebSocket((await (await fetch('http://127.0.0.1:'+port+'/json/version')).json()).webSocketDebuggerUrl),seen=[];await new Promise(d=>w.onopen=d);
 const zero=await c.ev('performance.timeOrigin');let on=true,id=0,free=true,pids=[];w.onmessage=e=>{free=true;const l=JSON.parse(e.data).result?.processInfo;if(l){const o={};for(const p of l)o[p.type]=(o[p.type]||0)+p.cpuTime*1000;seen.push([+(Date.now()-zero).toFixed(1),Math.round(o.GPU||0),Math.round(o.renderer||0),Math.round(o.browser||0),Object.entries(o).filter(([k])=>!/^(GPU|renderer|browser)$/.test(k)).reduce((s,[,v])=>s+Math.round(v),0),Math.round(os.freemem()/2**20)]);pids=l.map(p=>[p.type,p.id])}};
 const clock=setInterval(()=>{if(on&&free&&w.readyState===1){free=false;w.send(JSON.stringify({id:++id,method:'SystemInfo.getProcessInfo'}))}},25);return {seen,
 // Megabytes that each of them holds: in its hands, and altogether.
 hold:()=>new Promise(d=>execFile('powershell',['-NoProfile','-Command','Get-Process -Id '+pids.map(p=>p[1]).join(',')+' -ErrorAction SilentlyContinue|ForEach-Object{"$($_.Id) $([int]($_.WorkingSet64/1MB)) $([int]($_.PrivateMemorySize64/1MB))"}'],(e,s)=>d((s||'').trim().split(/\r?\n/).map(l=>l.split(' ').map(Number)).filter(x=>x[2]>150).map(([i,w,m])=>(pids.find(p=>p[1]===i)?.[0]||'?')+' '+w+' of '+m).join(', ')))),
 end(){on=false;clearInterval(clock);try{w.close()}catch{}}};
}
// Whatever kept one of the browser's important threads for more than 15 ms, with what the browser says of it, by the milliseconds after the press.
function busyWith(events,shift){
 const who=new Map(events.filter(e=>e.name==='thread_name').map(e=>[e.pid+' '+e.tid,e.args.name])),start=events.find(e=>e.name==='late')?.ts||0,out=[];
 for(const e of events){if(!(e.dur>15000))continue;const n=who.get(e.pid+' '+e.tid)||'?';if(!/CrGpuMain|VizCompositor|CrRendererMain|CrBrowserMain|D3D|Worker/.test(n))continue;
  const a=e.args||{},w=a.task?.posted_from||a.src_func||a.chrome_task_annotator||'';out.push({on:n,at:(e.ts-start)/1000+shift,ms:e.dur/1000,cpu:(e.tdur||0)/1000,name:e.name,more:JSON.stringify(Object.fromEntries(Object.entries(a).filter(([k])=>k!=='source'))).slice(0,220)})}
 return out.sort((x,y)=>x.at-y.at);
}
// The profile's clock and the trace's are the same one, so what stood on the page's thread in a gap can be looked up.
function tell({S,progs,prof,profs=prof?[prof]:[],uses=[],press,...t}){
 // What came over the line, by its folder, and when. The page's own clock starts a little before ours does.
 const by=new Map;for(const [n,a,b,z] of S.files||[]){const k=n.split('/').slice(0,-1).join('/'),o=by.get(k)||by.set(k,[0,0,1e9,0]).get(k);o[0]++;o[1]+=z;o[2]=Math.min(o[2],a-S.zero);o[3]=Math.max(o[3],b-S.zero)}
 if(by.size)console.log('FILES '+[...by].sort((a,b)=>a[1][2]-b[1][2]).map(([k,o])=>k+' '+o[0]+' '+(o[1]/2**20).toFixed(1)+' MB from '+(o[2]/1000).toFixed(1)+' to '+(o[3]/1000).toFixed(1)+' s').join(', '));
 const chain=new Map,flat=[];
 let from=0;for(const [no,prof] of profs.entries()){const by=new Map(prof.nodes.map(n=>[n.id,n])),up=new Map;for(const n of prof.nodes)for(const k of n.children||[])up.set(k,n.id);
  const name=n=>n.callFrame.functionName||'('+n.callFrame.url.split('/').pop()+':'+n.callFrame.lineNumber+')';for(const n of prof.nodes){const l=[];for(let k=n.id;k!==undefined;k=up.get(k))l.push(name(by.get(k)));chain.set(no+' '+n.id,l)}
  let at=prof.startTime;for(let i=0;i<prof.samples.length;i++){at+=prof.timeDeltas[i]||0;const id=no+' '+prof.samples[i];if(!from&&chain.get(id).includes('zeroMark'))from=at;flat.push([at,id])}}
 for(const x of flat)x[0]=(x[0]-(from||press))/1000;
 // How many of these milliseconds each process was at work, and what the longest rest of the one that draws was.
 const used=(a,b)=>{if(!uses.length)return '';const A=uses.filter(u=>u[0]<=a).at(-1)||uses[0],B=uses.find(u=>u[0]>=b)||uses.at(-1);return '\n         at work: the process that draws '+(B[1]-A[1])+' ms, the page\'s '+(B[2]-A[2])+', the browser\'s own '+(B[3]-A[3])+', others '+(B[4]-A[4])+', in '+(B[0]-A[0]).toFixed(0)+' ms; free on the machine '+A[5]+' to '+B[5]+' MB'};
 if(S.legs.at(-1)[0]!=='end')S.legs.push(['end',Math.max(...S.calls.map(q=>q[0]),...S.gaps.map(g=>g[0]+g[1])),NaN]);
 const mb=n=>n>1e5?' '+(n/2**20).toFixed(1)+' MB':'',G=S.gaps.filter(g=>g[0]>=S.zero-50);let lo=0;
 for(let i=0;i<S.legs.length-1;i++){
  const [n,a,p]=S.legs[i],[,,,card,heap]=S.legs[i+1],b=S.legs[i+1][1],b_=b,g=G.filter(g=>g[0]>=a&&g[0]<b);console.log('\n'+n.toUpperCase()+'  '+((b-a)/1000).toFixed(0)+' s, '+((S.legs[i+1][2]-p)/(b-a)*1000).toFixed(0)+' pictures a second, over '+LEAST+' ms: '+g.length+(card?', pictures on the card at its end '+(card/2**20).toFixed(0)+' MB'+(heap?', the page\'s own memory '+(heap/2**20).toFixed(0)+' MB':''):'')+(g.length?', longest '+Math.max(...g.map(x=>x[1])).toFixed(0)+', together '+g.reduce((s,x)=>s+x[1],0).toFixed(0)+' ms':''));
  {const q=t.builds.filter(b=>b.at>=a-S.zero&&b.at<b_-S.zero),on=q.filter(b=>b.on),off=q.filter(b=>!b.on),s=l=>(l.reduce((x,b)=>x+b.ms,0)/1000).toFixed(1)+' s';if(q.length)console.log('  built: '+off.length+' beside the drawing ('+s(off)+'), '+on.length+' on the drawing thread ('+s(on)+'): '+on.sort((x,y)=>y.ms-x.ms).slice(0,8).map(b=>b.name+' '+b.ms.toFixed(0)).join(', '))}
  for(const [at,ms,state,hid] of g.sort((x,y)=>n==='load'?y[1]-x[1]:x[0]-y[0]).slice(0,n==='load'?9:40)){
   const t0=at-S.zero,t1=t0+ms,L=S.calls.filter(q=>q[0]>=at-2&&q[0]<=at+ms),sum=new Map,add=(m,k,v)=>m.set(k,(m.get(k)||0)+v),top=(m,n)=>[...m].sort((x,y)=>y[1]-x[1]).slice(0,n);
   const made=L.filter(q=>/^first/.test(q[2])).map(q=>progs[q[3]]+(q[1]>4?' '+q[1].toFixed(0)+' ms':'')+' ('+q[2].slice(6)+')'),sent=L.filter(q=>!/^(first|waited)/.test(q[2])).sort((x,y)=>y[3]-x[3]),waits=L.filter(q=>/^waited/.test(q[2])||q[1]>4).sort((x,y)=>y[1]-x[1]);
   const B=t.builds.filter(b=>b.at+b.ms>t0&&b.at<t1),M=t.main.filter(m=>m.at+m.ms>t0&&m.at<t1&&m.name!=='D3DCompile').sort((x,y)=>y.ms-x.ms);
   const own=new Map,all=new Map;let idle=0,took=0;for(const [x,id] of flat){if(x<t0||x>t1)continue;const l=chain.get(id);took++;if(/^\(idle\)|^\(program\)/.test(l[0])){idle++;continue}add(own,l[0],1);for(const k of new Set(l))add(all,k,1)}
   console.log('  '+ms.toFixed(0).padStart(5)+' ms at '+((at-a)/1000).toFixed(1)+' s'+(hid?' HIDDEN':'')+(state!=='fly'?' '+state:'')
    +(took?'\n         page '+(took-idle)+' ms busy: '+top(all,9).filter(([k,v])=>v>4&&!/^\(root\)$/.test(k)).map(([k,v])=>k+' '+v).join(', ')+' | own '+top(own,5).filter(([,v])=>v>3).map(([k,v])=>k+' '+v).join(', '):'')
    +used(at,at+ms)
    +(waits.length?'\n         page waited: '+waits.slice(0,5).map(q=>q[2].replace('waited in ','')+' '+q[1].toFixed(0)+' ms'+(/draw|link|first/.test(q[2])?' '+progs[q[3]]:'')).join(', '):'')
    +(B.length?'\n         BUILT '+B.map(b=>b.name+' '+b.ms.toFixed(0)+(b.on?' ON THE DRAWING THREAD':'')).join(', '):'')
    +(M.length?'\n         drawing thread: '+M.slice(0,process.env.GPU?12:4).map(m=>m.name+' '+m.ms.toFixed(0)).join(', '):'')
    +(()=>{const H=(t.heavy||[]).filter(m=>m.at+m.ms>t0&&m.at<t1&&m.on==='CrGpuMain').sort((x,y)=>y.ms-x.ms).slice(0,8);return H.length?'\n         on the drawing thread: '+H.map(m=>m.name+' '+m.ms.toFixed(0)+(m.cpu<m.ms*.5?' (busy '+m.cpu.toFixed(0)+')':'')).join(', '):''})()
    +(made.length?'\n         first time: '+made.slice(0,12).join(', ')+(made.length>12?' and '+(made.length-12)+' more':''):'')
    +(sent.length?'\n         made and sent '+sent.length+':'+mb(sent.reduce((s,q)=>s+q[3],0))+': '+sent.slice(0,6).map(q=>q[2]+mb(q[3])).join(', '):''));
  }
 }
}

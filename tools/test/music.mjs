// The music in a real browser: streams, levels, crossfades, silence, and what is left when it has stopped. Nothing is drawn, so it needs no turn at the
// graphics card, and nothing is heard (--mute-audio). What comes out is written as wav files, pipeline/sound/music/heard.py measures them.
// node tools/test/music.mjs <folder> [part ...]      parts: levels fades turn dry rest canyon stop disk      in real time: about six minutes for all
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';import {pathToFileURL} from 'node:url';
import esbuild from 'esbuild';import {manifest} from '../build.mjs';import {serveFile} from '../serve.mjs';import {ROOT,SHARED} from './shared.mjs';
// Somebody may be flying: the machine is theirs then.
import {calm} from '../sound/studio.mjs';
const out=path.resolve(process.argv[2]||path.join(SHARED,'music')),only=process.argv.slice(3),want=p=>!only.length||only.includes(p);fs.mkdirSync(out,{recursive:true});
// With the desk of the flight, if it is there, or straight to the recorder.
const desk=fs.existsSync(path.join(ROOT,'src/sound/mixer.js')),files=manifest(ROOT),entry=`import {makeMusic,SCENES,sceneOf} from './src/sound/music.js';
${desk?"import {makeMixer} from './src/sound/mixer.js'":'const makeMixer=null'};
const tapCode='registerProcessor("tap",class extends AudioWorkletProcessor{constructor(){super();this.on=true;this.port.onmessage=()=>{this.on=false}}process(i){const a=i[0];if(a[0])this.port.postMessage([a[0].slice(),(a[1]||a[0]).slice()]);return this.on}})';
// Every element that is made, to stop some from the outside.
const made=[],make=document.createElement.bind(document);document.createElement=(n,...a)=>{const e=make(n,...a);if(n==='audio')made.push(new WeakRef(e));return e};
// One flight: a context, a mixer, the music, a recorder behind it, and a frame sixty times a second as in the page.
async function flight(o={}){
 const ctx=o.ctx||new AudioContext({sampleRate:48000}),bus=ctx.createGain();await (ctx.tap??=ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([tapCode],{type:'text/javascript'}))));
 const tap=new AudioWorkletNode(ctx,'tap',{numberOfOutputs:0}),got=[],marks=[],seen=[];bus.connect(tap);bus.connect(ctx.destination);tap.port.onmessage=e=>got.push(e.data);
 const mixer=makeMixer?await makeMixer(ctx,bus,{}):{music:bus},m=makeMusic(ctx,mixer,o);let was=performance.now(),on=true,n=0,most=0,cost=0,frames=0;
 const f=()=>{if(!on)return;const t=performance.now(),dt=(t-was)/1000;was=t;m.frame(dt);const c=performance.now()-t;most=Math.max(most,c);cost+=c;frames++;if(++n%6===0)seen.push([+(got.length*128/48000).toFixed(3),m.playing.map(d=>[d.stem,+d.gain.toFixed(6),+d.at.toFixed(2)])]);setTimeout(f,16)};f();
 return {ctx,m,seen,at:()=>got.length*128/48000,mark:s=>marks.push([+(got.length*128/48000).toFixed(3),s]),
  async save(name){const L=new Float32Array(got.length*256);got.forEach(([a,b],i)=>{for(let k=0;k<128;k++){L[i*256+2*k]=a[k];L[i*256+2*k+1]=b[k]}});await fetch('/save/'+name+'.f32',{method:'POST',body:L});await fetch('/save/'+name+'.json',{method:'POST',body:JSON.stringify({marks,seen,cost:cost/frames,most})})},
  async end(s=0){m.stop(s);await new Promise(d=>setTimeout(d,s*1000+150));on=false;mixer.stop?.();tap.port.onmessage=null;tap.port.postMessage(0);bus.disconnect();tap.disconnect();if(!o.ctx)await ctx.close();got.length=0}};
}
// The first throw sets the first rest: 139 s away, so that nothing here falls silent by chance.
const wait=s=>new Promise(d=>setTimeout(d,s*1000)),dice=k=>{let s=k*7919+1,n=0;return()=>n++?(s=s*16807%2147483647)/2147483647:.99};
const elements=()=>made.map(w=>w.deref()).filter(e=>e?.getAttribute('src'));
Object.assign(window,{flight,wait,elements,dice,SCENES,sceneOf,makeMusic});`;
const r=await esbuild.build({stdin:{contents:entry,resolveDir:ROOT,loader:'js'},bundle:true,write:false,format:'iife',logLevel:'error',plugins:[{name:'a',setup(b){b.onResolve({filter:/^virtual:/},a=>({path:a.path,namespace:'v'}));b.onLoad({filter:/.*/,namespace:'v'},()=>({contents:'export default '+JSON.stringify(files),loader:'js'}))}}]});
const html='<!doctype html><meta charset="utf-8"><title>Music</title><script>'+r.outputFiles[0].text.replaceAll('</script','<\\/script')+'</script>';
const wav=(f,b)=>{const h=Buffer.alloc(44);h.write('RIFF',0);h.writeUInt32LE(36+b.length,4);h.write('WAVEfmt ',8);h.writeUInt32LE(16,16);h.writeUInt16LE(3,20);h.writeUInt16LE(2,22);h.writeUInt32LE(48000,24);h.writeUInt32LE(384000,28);h.writeUInt16LE(8,32);h.writeUInt16LE(32,34);h.write('data',36);h.writeUInt32LE(b.length,40);fs.writeFileSync(f,Buffer.concat([h,b]))};
const asked=[];
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(q.url.split('?')[0]);if(u==='/'){s.writeHead(200,{'content-type':'text/html; charset=utf-8'});s.end(html);return}
 if(q.method==='POST'&&/^\/save\/[\w-]+\.(f32|json)$/.test(u)){const p=[];q.on('data',d=>p.push(d));q.on('end',()=>{const b=Buffer.concat(p),f=path.join(out,path.basename(u));u.endsWith('.f32')?wav(f.replace('.f32','.wav'),b):fs.writeFileSync(f,b);s.writeHead(204);s.end()});return}
 if(u.startsWith('/assets/')){asked.push([u,q.headers.range||'']);serveFile(ROOT,u,q,s);return}s.writeHead(u==='/favicon.ico'?204:404);s.end()});
await new Promise(d=>srv.listen(0,'127.0.0.1',d));const url='http://127.0.0.1:'+srv.address().port+'/',port=9600+Math.floor(Math.random()*300),dir=path.join(SHARED,'profile-music-'+process.pid);
await calm();const ch=spawn(process.env.BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+dir,'--no-first-run','--no-default-browser-check','--disable-gpu','--mute-audio','--autoplay-policy=no-user-gesture-required','--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','about:blank'],{stdio:'ignore'});
let list;for(let i=0;i<200;i++){try{list=(await (await fetch('http://127.0.0.1:'+port+'/json')).json()).filter(t=>t.type==='page');if(list.length)break}catch{}await new Promise(d=>setTimeout(d,150))}
const ws=new WebSocket(list[0].webSocketDebuggerUrl);await new Promise(d=>ws.onopen=d);let id=0;const calls=new Map,logs=[];
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){calls.get(m.id)?.(m);calls.delete(m.id)}else if(m.method==='Runtime.consoleAPICalled')logs.push(m.params.type+': '+m.params.args.map(a=>a.value??a.description??'').join(' '));else if(m.method==='Runtime.exceptionThrown')logs.push('EXC: '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));else if(m.method==='Log.entryAdded')logs.push('log: '+m.params.entry.text)};
const send=(method,params={})=>new Promise(d=>{const i=++id;calls.set(i,d);ws.send(JSON.stringify({id:i,method,params}))}),ev=async x=>{const r=await send('Runtime.evaluate',{expression:'(async()=>{'+x+'})()',awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails)throw Error(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text);return r.result?.result?.value};
await send('Runtime.enable');await send('Page.enable');await send('Log.enable');const open=async url=>{await send('Page.navigate',{url});for(let i=0;i<300;i++){const r=await send('Runtime.evaluate',{expression:`typeof makeMusic==='function'&&location.href===${JSON.stringify(url)}`,returnByValue:true});if(r.result?.result?.value===true)return;await new Promise(d=>setTimeout(d,100))}throw Error('the page did not load')};
await open(url);
console.log(desk?'through the desk of the flight':'without a desk');let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const left=async()=>{const n={};for(let i=0;i<3;i++)await send('HeapProfiler.collectGarbage');for(const c of ['HTMLAudioElement','MediaElementAudioSourceNode','AudioWorkletNode','GainNode']){const p=await send('Runtime.evaluate',{expression:c+'.prototype'}),q=await send('Runtime.queryObjects',{prototypeObjectId:p.result.result.objectId}),l=await send('Runtime.callFunctionOn',{objectId:q.result.objects.objectId,functionDeclaration:'function(){return this.length}',returnByValue:true});n[c]=l.result.result.value}return n};
try{
 // Every scene for 75 s, three at a time
 if(want('levels')){const all=await ev('return Object.keys(SCENES)');for(let i=0;i<all.length;i+=3)await ev(`await Promise.all(${JSON.stringify(all.slice(i,i+3))}.map(async(n,k)=>{const f=await flight({chance:dice(${i}+k+3)});f.m.scene(n,4);await wait(75);await f.save('level-'+n);await f.end()}))`);console.log('levels recorded')}
 // A flight through the scenes, 20 s each
 if(want('fades')){await ev(`const f=await flight({chance:dice(11)});for(const n of ['valley','sea','fire','high','orbit','hole','disk','end']){f.mark(n);f.m.scene(n,10);await wait(20)}await f.save('fades');await f.end()`);console.log('crossfades recorded')}
 // The stems take turns: a scene long enough for the first ones to come to their end
 if(want('turn')){await ev(`const f=await flight({chance:dice(5)});f.m.scene('orbit',4);await wait(100);await f.save('turn');await f.end()`);console.log('taking turns recorded')}
 // Elements that stand still for .6 s and then for 3 s, as on a machine with too much to do
 if(want('dry')){const n=await ev(`const f=await flight({chance:dice(8)});f.m.scene('orbit',4);await wait(16);let n=0;for(const s of [.6,3]){f.mark('dry');const E=elements();n+=E.length;for(const e of E)e.pause();await wait(s);for(const e of E)e.play();await wait(6)}await f.save('dry');await f.end();return n`);console.log('elements that stand still recorded, '+n)}
 // The shortest play and the shortest rest
 if(want('rest')){const q=await ev(`const f=await flight({chance:()=>0});f.m.scene('valley',4);let a=0,b=0,quiet=0;for(let i=0;i<1000;i++){await wait(.1);const t=f.at();if(f.m.resting&&!a)a=t;if(a&&f.m.resting&&!f.m.playing.length)quiet++;if(a&&!f.m.resting&&!b)b=t;if(b&&t>b+16)break}f.mark('rest');await f.save('rest');const n=f.m.playing.length;await f.end();return {a,b,quiet,n}`);ok('it rests after 60 s, for 15 s',Math.abs(q.a-60)<2&&Math.abs(q.b-q.a-15)<1.5&&q.quiet>30&&q.n===5,JSON.stringify(q))}
 if(want('canyon')){const q=await ev(`const f=await flight({chance:dice(2)});f.m.scene('valley',4);await wait(14);f.mark('canyon');f.m.scene('canyon',6);await wait(14);const n=f.m.playing.length,p=[...document.querySelectorAll('audio')].length;f.mark('valley');f.m.scene('valley',4);await wait(10);await f.save('canyon');const m=f.m.playing.length;await f.end();return {n,m}`);ok('in the canyon nothing plays, afterwards it does',q.n===0&&q.m===5,JSON.stringify(q))}
 // Five flights in one context, as in the page, then: what is left while the context lives on
 if(want('stop')){await ev('window.one=new AudioContext({sampleRate:48000});await one.resume()');const a=await left();for(let i=0;i<5;i++)await ev(`const f=await flight({ctx:one,chance:dice(${i}+20)});f.m.scene('disk',4);await wait(7);f.m.scene('end',4);await wait(3);await f.end(${i%2?.6:0});await wait(.5)`);const b=await left();ok('five flights leave no element and no node behind',Object.values(b).every((v,i)=>v<=Object.values(a)[i]),JSON.stringify(a)+' then '+JSON.stringify(b));
  await ev(`for(let i=0;i<3;i++){const f=await flight({ctx:one,chance:dice(i+40)});f.m.scene('valley',4);await wait(4);f.m.stop(2);await one.suspend();await wait(.3);await f.end();await one.resume();await wait(.5)}`);const c=await left();ok('and none that end while the context sleeps',Object.values(c).every((v,i)=>v<=Object.values(a)[i]),JSON.stringify(c));
  const q=await ev(`const f=await flight({chance:dice(9)});f.m.scene('disk',4);await wait(6);f.m.stop(2);const t=f.at();f.mark('stop');await wait(2.6);const n=f.m.playing.length;f.m.frame(.1);f.m.scene('sea',4);await wait(.3);const p=f.m.playing.length;await f.save('stop');await f.end();return {n,p}`);ok('stop is an end',q.n===0&&q.p===0,JSON.stringify(q))}
 if(want('stop')){const q=await ev(`const f=await flight({chance:dice(31)});f.m.scene('valley',4);await wait(4);const n=f.m.playing.length;f.m.stop(6);await f.ctx.suspend();await wait(.3);const p=f.m.playing.length;await f.end();return {n,p}`);ok('when the context goes to sleep it ends at once',q.n===5&&q.p===0,JSON.stringify(q))}
 if(want('stop'))ok('asked for in parts',asked.some(([,r])=>r&&!r.startsWith('bytes=0-')),asked.length+' requests, '+asked.filter(([,r])=>r&&!r.startsWith('bytes=0-')).length+' from the middle of a file');
 // Opened from the disk
 if(want('disk')){const f=path.join(out,'page.html');fs.writeFileSync(f,html);await open(pathToFileURL(f).href);const q=await ev(`const c=new AudioContext(),b=c.createGain(),m=makeMusic(c,{music:b});m.scene('valley',4);for(let i=0;i<30;i++){m.frame(.1);await wait(.02)}const n=m.playing.length;m.stop();return {n,p:location.protocol}`);ok('from the disk it stays silent and does not complain',q.n===0&&q.p==='file:',JSON.stringify(q))}
 const E=logs.filter(l=>/^(EXC|error|warn|log)/.test(l));ok('nobody complained',!E.length,E.slice(0,5).join(' | '));
}catch(e){bad++;console.log('BAD  '+e.message)}
try{await Promise.race([send('Browser.close'),new Promise(d=>setTimeout(d,2500))])}catch{}ch.kill();srv.close();await new Promise(d=>setTimeout(d,600));try{fs.rmSync(dir,{recursive:true,force:true})}catch{}
process.exit(bad?1:0);

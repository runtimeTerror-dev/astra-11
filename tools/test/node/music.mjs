// The music without a browser: elements and context are dummies on a clock of their own, so that hours of flight pass in a second.
// node tools/test/node/music.mjs
import esbuild from 'esbuild';import path from 'node:path';import {pathToFileURL} from 'node:url';import {ROOT} from '../shared.mjs';
const r=await esbuild.build({entryPoints:[path.join(ROOT,'src/sound/music.js')],bundle:true,write:false,format:'esm',logLevel:'silent',plugins:[{name:'a',setup(b){b.onResolve({filter:/^virtual:/},a=>({path:a.path,namespace:'v'}));b.onLoad({filter:/.*/,namespace:'v'},()=>({contents:'export default {}',loader:'js'}))}}]});
const {makeMusic,SCENES,sceneOf}=await import('data:text/javascript;base64,'+Buffer.from(r.outputFiles[0].text).toString('base64'));
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
let now=0,els=[],nodes=0,seed=1,deaf=false;const dice=()=>(seed=(seed*16807)%2147483647)/2147483647;
class Param{constructor(){this.value=1;this.to=1;this.tau=0}setTargetAtTime(v,t,tau){this.to=v;this.tau=tau}tick(dt){this.value+=(this.to-this.value)*(this.tau?1-Math.exp(-dt/this.tau):1)}}
class Node{constructor(){this.gain=new Param;this.out=new Set}connect(n){if(!this.out.size)nodes++;this.out.add(n);return n}disconnect(){if(this.out.size)nodes--;this.out.clear()}}
class El{constructor(){this.paused=true;this.currentTime=0;this.duration=NaN;this.seekable={length:0};this.playbackRate=1;this.ended=false;els.push(this)}
 set src(v){this.file=v;this.ended=false;this.currentTime=0;this.wake=now+.05;this.duration=NaN;this.seekable={length:0}}
 play(){this.paused=false;this.wake??=now+.02;return Promise.resolve()}pause(){this.paused=true}removeAttribute(){this.file=null;this.duration=NaN}load(){}
 tick(dt){if(!this.file)return;if(deaf){if(now>this.wake)this.onerror?.();return}
  if(isNaN(this.duration)&&now>this.wake){this.duration=84;this.seekable={length:1};this.onloadedmetadata?.();this.start=now+.1+.3*dice()}
  if(this.paused||isNaN(this.duration)||this.ended)return;if(this.start){if(now<this.start)return;this.start=0;this.onplaying?.()}
  this.currentTime+=dt*this.playbackRate;if(this.currentTime>=this.duration){this.currentTime=this.duration;this.ended=true}}}
globalThis.document={createElement:()=>new El};
const ctx={state:'running',get currentTime(){return now},heard:new Set,createGain(){const n=new Node;ctx.gains.add(n);return n},gains:new Set,createMediaElementSource:()=>new Node,addEventListener(n,f){ctx.heard.add(f)},removeEventListener(n,f){ctx.heard.delete(f)}};
const go=(m,s,each,dt=1/60)=>{for(let t=0;t<s;t+=dt){now+=dt;m.frame(dt);for(const e of els)e.tick(dt);for(const g of ctx.gains)g.gain.tick(dt);each?.(t)}};
const fresh=()=>{els=[];nodes=0;ctx.gains.clear();const m=makeMusic(ctx,{music:new Node},{file:n=>n+'.ogg',chance:dice});return m};
const power=(m,n)=>m.playing.filter(d=>!n||d.stem===n).reduce((s,d)=>s+d.gain**2,0),db=v=>10*Math.log10(v+1e-12);
// Every scene comes up to its level and has the stems of its row and no others.
for(const n in SCENES){const m=fresh();m.scene(n,8);go(m,20);const {lufs,...w}=SCENES[n],have=[...new Set(m.playing.filter(d=>d.gain>1e-5).map(d=>d.stem))].sort().join(),level=-23+db(power(m)-power(m,'rise'));ok('scene '+n,have===Object.keys(w).sort().join()&&Math.abs(level-lufs)<.4,level.toFixed(2)+' LUFS of '+lufs+', '+have);m.stop(0)}
// An hour in one place: the stems take turns without a hole, never more than two of one, and the music rests.
{const m=fresh();m.scene('valley',10);let low=1e9,high=-1e9,most=0,rests=[],plays=[],t0=0,was=false,start=0;
 go(m,3600,t=>{const p=m.playing;for(const n of ['floor','strings'])most=Math.max(most,p.filter(d=>d.stem===n).length);
  if(m.resting!==was){(was?rests:plays).push(t-t0);t0=t;was=m.resting}
  if(!m.resting&&t-t0>16){const v=db(power(m,'floor'))-23;low=Math.min(low,v);high=Math.max(high,v)}});
 const want=-50+SCENES.valley.floor-db(Object.entries(SCENES.valley).filter(([k])=>k!=='lufs').reduce((s,[,v])=>s+10**(v/10),0));
 ok('one after the other without a hole',high-low<.6,'floor between '+(low-want).toFixed(2)+' and '+(high-want).toFixed(2)+' dB of its level');ok('never more than two of a stem',most===2,most);
 ok('it plays 60 to 140 s',plays.every(v=>v>59&&v<141),plays.map(v=>v.toFixed(0)).join(' '));ok('it rests 15 to 40 s',rests.length>10&&rests.every(v=>v>14&&v<41),rests.map(v=>v.toFixed(0)).join(' '));m.stop(0)}
// From scene to scene the sum of the powers goes straight from one level to the other.
{const m=fresh();m.scene('valley',8);go(m,20);let worst=0,prev='valley';for(const n of ['sea','fire','high','orbit','hole','disk','sail','end']){const a=power(m);m.scene(n,12);let end;go(m,14,()=>{});end=power(m);
  // the same way again, looked at closely
  m.scene(prev,8);go(m,14);const a2=power(m);m.scene(n,12);const seen=[];go(m,12.2,()=>seen.push(power(m)));const lo=Math.min(a2,end),dip=Math.min(...seen);worst=Math.min(worst,db(dip)-db(lo));prev=n;go(m,3)}
 ok('no dip between scenes',worst>-.8,worst.toFixed(2)+' dB under the quieter of the two');m.stop(0)}
// The canyon is silent, and nothing goes on there unheard.
{const m=fresh();m.scene('valley',8);go(m,20);m.scene('canyon',8);go(m,9);ok('silence in the canyon',!m.playing.length&&els.every(e=>e.paused),els.length+' elements at rest');m.scene('valley',8);go(m,20);ok('and it comes back',m.playing.length===5);m.stop(0)}
// The edge of the planet: one wave at every arrival, also out of a rest, and the next one only after one has been down again.
{let all=0,twice=0;for(let q=0;q<12;q++){const m=fresh();let n=0,on=false;const count=()=>{const p=m.playing.some(d=>d.stem==='rise');if(p&&!on)n++;on=p};m.scene('high',8);go(m,20,count);m.scene('orbit',8);go(m,900,count);const a=n;m.scene('high',8);go(m,20,count);m.scene('orbit',8);go(m,200,count);all+=a===1&&n===2;m.stop(0)}
 for(let q=0;q<4;q++){const m=fresh();let i=0,was=false;m.scene('high',8);while(!m.resting&&i++<400)go(m,.5);m.scene('orbit',8);go(m,14);was=m.playing.some(d=>d.stem==='rise');twice+=was&&!m.resting;m.stop(0)}
 ok('one wave at every arrival in orbit, also out of a rest',all===12&&twice===4,all+' of 12, '+twice+' of 4')}
// The story does not wait for a rest to be over.
{const m=fresh();m.scene('valley',8);let i=0;while(!m.resting&&i++<200)go(m,1);go(m,12);const quiet=!m.playing.length;m.scene('hole',8);go(m,14);ok('a rest ends when the hole comes',quiet&&!m.resting&&power(m)>0,db(power(m)).toFixed(1));m.stop(0)}
// Mood leans the balance, by 6 dB at most, against strings, which no mood moves. No mood moves the loudness of a scene by more than 1.
{const m=fresh();m.scene('storm',8);go(m,20);const is=()=>db(power(m,'dark'))-db(power(m,'strings')),a=is();m.mood(0,1,1);go(m,16);const b=is();m.mood(1,0,0);go(m,16);const c=is();ok('danger lifts what is dark, calm sinks it',Math.abs(b-a-6)<.4&&Math.abs(c-a+6)<.4,(b-a).toFixed(1)+' and '+(c-a).toFixed(1)+' dB');m.stop(0)}
// A page in the background: the context sleeps and the elements with it.
{const m=fresh();m.scene('orbit',8);go(m,20);ctx.state='suspended';for(const f of ctx.heard)f();const s=els.every(e=>e.paused);ctx.state='running';for(const f of ctx.heard)f();ok('elements sleep with the context',s&&els.filter(e=>e.file).every(e=>!e.paused));m.stop(0)}
{let worst=0,at='';for(const n in SCENES){const m=fresh();m.scene(n,8);go(m,12);for(let k=0;k<8;k++){m.mood(k&1,k>>1&1,k>>2);go(m,7);const d=-23+db(power(m)-power(m,'rise'))-SCENES[n].lufs;if(m.playing.length&&!m.resting&&Math.abs(d)>Math.abs(worst)){worst=d;at=n+' '+[k&1,k>>1&1,k>>2]}}m.stop(0)}ok('and no mood moves a scene by more than 1 dB',Math.abs(worst)<1.2,worst.toFixed(1)+' in '+at)}
// A browser that waits for a hand, or a media key that stopped an element: the next key starts it.
{const keys=new Set;globalThis.addEventListener=(n,f)=>keys.add(f);globalThis.removeEventListener=(n,f)=>keys.delete(f);const m=fresh();m.scene('valley',8);go(m,20);for(const e of els)if(e.file){e.pause();e.onpause()}go(m,2);const quiet=db(power(m));for(const f of keys)f();for(const e of els)if(e.file)e.onplaying();go(m,2);ok('a key press starts what waits',quiet<-60&&db(power(m))>-30,quiet.toFixed(0)+' then '+db(power(m)).toFixed(1)+' dB');m.stop(0);ok('and nobody listens for keys afterwards',!keys.size);delete globalThis.addEventListener;delete globalThis.removeEventListener}
// Without the reserve, on a machine with too much to do: elements run dry and the audio clock goes on. What comes afterwards comes slowly.
{const m=fresh();m.scene('valley',8);go(m,20);const was=db(power(m));for(const e of els)if(e.file)e.onwaiting();go(m,1);const dry=db(power(m));for(const e of els)if(e.file)e.onplaying();go(m,.06);const soft=db(power(m));go(m,5);ok('after a hole it comes back softly',dry<-60&&soft<was-3&&Math.abs(db(power(m))-was)<.2,[dry,soft,db(power(m))].map(v=>v.toFixed(1)).join(', ')+' dB, before '+was.toFixed(1));m.stop(0)}
// Files that do not come: it gives up quietly.
{const m=fresh(),w=console.warn;let said=0;console.warn=()=>said++;deaf=true;m.scene('valley',8);go(m,60);deaf=false;console.warn=w;ok('no files, no music, no storm of tries',!m.playing.length&&said===5,said+' warnings');m.stop(0)}
// The reserve: an element that runs dry for a moment is not heard to do so, one that stands still for longer fades into what it has just played, and one that somebody has stopped ends.
{let P,q=9;const said=[];Object.assign(globalThis,{sampleRate:48000,AudioWorkletProcessor:class{constructor(){this.port={postMessage:v=>said.push(v)}}},registerProcessor:(n,c)=>{P=c}});(await import(pathToFileURL(path.join(ROOT,'src/sound/reserve.worklet.js')).href)).reserveCode();
 const p=new P({processorOptions:{s:1}}),wave=[],out=[];let i=0;for(let k=0;k<48000*30;k++)wave.push((q=q*16807%2147483647)/2147483647-.5);
 const feed=(s,dry)=>{const from=out.length;for(let k=0;k<s*375;k++){const a=new Float32Array(128),o=[new Float32Array(128),new Float32Array(128)];if(!dry)for(let j=0;j<128;j++)a[j]=wave[i++];p.process([[a,a]],[o]);for(const v of o[0])out.push(v)}return from},low=(a,b)=>{let m=9;for(let k=a;k+2400<=b;k+=2400){let s=0;for(let j=0;j<2400;j++)s+=out[k+j]**2;m=Math.min(m,10*Math.log10(s/2400*12+1e-12))}return m};
 feed(3);feed(.4,true);feed(2);feed(.3,true);feed(3);const t=out.findIndex(v=>v);let off=0;for(let k=2400;t+k<out.length;k++)off=Math.max(off,Math.abs(out[t+k]-wave[k]));ok('what runs dry for a moment is not heard to do so',off<1e-6&&said.join()==='true',(t/48000).toFixed(2)+' s behind, off by '+off.toExponential(0));
 let n=feed(3.5,true);feed(4);const quiet=low(n,out.length),last=out.slice(-960),at=wave.findIndex((v,k)=>Math.abs(v-last[0])<1e-7&&Math.abs(wave[k+1]-last[1])<1e-7);ok('standing still for 3.5 s leaves no hole, and it finds back',quiet>-2&&said.join()==='true'&&at>0&&last.every((v,k)=>Math.abs(v-wave[at+k])<1e-6),quiet.toFixed(1)+' dB at the quietest, then '+((i-at-960)/48000).toFixed(2)+' s behind');
 n=feed(9,true);const end=out.findLastIndex(v=>v)-n;feed(2);ok('what somebody has stopped ends within some seconds and comes back',end/48000>5&&end/48000<8.5&&Math.abs(out[n+end])<.001&&said.join()==='true,false,true',(end/48000).toFixed(1)+' s later');
 p.port.onmessage({data:'end'});ok('and it ends when it is told to',p.process([[]],[[new Float32Array(128),new Float32Array(128)]])===false);for(const k of ['sampleRate','AudioWorkletProcessor','registerProcessor'])delete globalThis[k]}
// The end: nothing is left.
{let left=0;for(let i=0;i<5;i++){const m=fresh();m.scene('disk',8);go(m,30+7*i);m.stop(0);m.frame(1);left+=els.filter(e=>!e.paused||e.file).length+nodes+ctx.heard.size}ok('five flights leave nothing behind',left===0,left)}
// The context goes to sleep soon after a flight: whoever is still fading out ends there and then.
{const m=fresh();m.scene('valley',8);go(m,20);const n=m.playing.length;m.stop(.05);const fading=m.playing.length;ctx.state='suspended';for(const f of [...ctx.heard])f();ok('asleep it ends at once',n===5&&fading===5&&!m.playing.length&&!ctx.heard.size&&!nodes&&els.every(e=>!e.file&&e.paused));ctx.state='running'}
{globalThis.location={protocol:'file:'};const n=ctx.gains.size,m=makeMusic(ctx,{music:new Node});m.scene('valley');m.frame(.1);m.mood(1,1,1);m.stop();ok('from the disk it stays silent',ctx.gains.size===n);delete globalThis.location}
// Which scene is it
{const h={deep:{on:false},space:0,alt:3,rock:0,agl:3,lava:0,roar:0,storm:0,sea:0},is=(o,was)=>sceneOf({...h,...o},was);ok('which scene',is({})==='valley'&&is({rock:.8})==='canyon'&&is({sea:.8})==='sea'&&is({lava:.5})==='fire'&&is({storm:.7})==='storm'&&is({alt:12000})==='high'&&is({alt:7e4,space:1})==='orbit'&&is({deep:{on:true,rho:0}})==='hole'&&is({deep:{on:true,rho:.3}})==='disk'&&is({deep:{on:true,dead:true}})==='end'&&is({trip:{warp:.5},space:1})==='sail'&&is({sea:.4},'sea')==='sea'&&is({sea:.4})==='valley')}
process.exitCode=bad?1:0;if(bad)console.log(bad+' wrong');

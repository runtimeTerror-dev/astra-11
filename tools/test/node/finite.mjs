// Nothing that is no number may leave a processor of the sound or reach a filter: one of them silences every filter behind it for good, and the whole flight with it.
// Plays the page's own processors in Node, far harder than any flight does, and hurts them on purpose.
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {ROOT} from '../shared.mjs';
import {CURVES,TRIM} from '../../../src/sound/curves.js';
import {bendOf} from '../../../src/sound/cues.js';
import {knob,lim} from '../../../src/sound/parts.js';import {makeVoices} from '../../../src/sound/voices.js';
import {grainsCode} from '../../../src/sound/grains.worklet.js';import {bedsCode} from '../../../src/sound/beds.worklet.js';import {wallsCode} from '../../../src/sound/walls.worklet.js';import {limitCode} from '../../../src/sound/limit.worklet.js';import {reserveCode} from '../../../src/sound/reserve.worklet.js';
const RATE=48000,N=128,made={},bad=[],ok=(name,yes,seen='')=>{if(!yes)bad.push(name);console.log((yes?'ok   ':'MISS ')+name+(seen!==''?'  '+seen:''))};
globalThis.sampleRate=RATE;globalThis.AudioWorkletProcessor=class{constructor(){this.said=[];this.port={postMessage:m=>this.said.push(m)}}};globalThis.registerProcessor=(n,c)=>{made[n]=c};
for(const f of [grainsCode,bedsCode,wallsCode,limitCode,reserveCode])f();
let q=7;const rnd=()=>{q=q+0x6D2B79F5|0;let t=Math.imul(q^q>>>15,1|q);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
const noise=(s,rate,k=9000)=>{const x=new Int16Array(Math.floor(s*rate));for(let i=0;i<x.length;i++)x[i]=(rnd()-.5)*2*k;return x},block=(n=1)=>Array.from({length:n},()=>new Float32Array(N)),
 fine=O=>O.every(c=>c.every(x=>{for(const v of x)if(!Number.isFinite(v))return false;return true})),loud=O=>{let s=0;for(const c of O)for(const x of c)for(const v of x)s+=v*v;return s},say=(p,data)=>p.port.onmessage({data});

// ---- the four engines ----
const bank=JSON.parse(fs.readFileSync(path.join(ROOT,'assets/sound/bank.json'),'utf8')),LAYERS=eval(fs.readFileSync(path.join(ROOT,'src/sound/engines.js'),'utf8').match(/const LAYERS=(\[[\s\S]*?\]);/)[1]);
const layers=(short=0)=>LAYERS.map(([cue,by,curve,take,band,loose=1,wild=0,soft=0])=>{const d=bank.cues[cue],n=d.kind==='ramp'?Float32Array.from(JSON.parse(fs.readFileSync(path.join(ROOT,'assets/sound',d.n.file),'utf8'))):null;
 return {name:cue+(take??'')+(short||''),kind:d.kind,by,soft,curve:CURVES[curve||cue],band,loose,wild,x:(take==null?d.seconds:[d.seconds[Math.min(take,d.seconds.length-1)]]).map(s=>noise(short||s,d.rate)),rate:d.rate,lufs:d.lufs,lift:TRIM[cue+(take??'')]??TRIM[cue]??0,n,step:d.n?.step,level:null,grain:d.grain,at:d.at,drift:d.drift??.004,pad:short?0:d.pad,cross:d.cross}});
function fly(seconds,seed,given,hard){
 const p=new made['astra-grains']({processorOptions:{seed}});say(p,{layers:given});const to={},is={};let wait=0,all=true,sum=0;
 const ask={charge:[0,1],thin:[0,1],wind:[0,1],open:[0,1],bend:hard?[.5,2]:[.94,1.06]};for(let e=0;e<4;e++){ask['n'+e]=[0,1.25];ask['push'+e]=[0,1.5];ask['burn'+e]=[0,1.5];ask['sick'+e]=[0,1];ask['over'+e]=[0,1.5];ask['pump'+e]=[0,1.25]}for(const k in ask)is[k]=to[k]=ask[k][0];is.bend=to.bend=1;
 for(let i=0;i<seconds*RATE/N;i++){
  if((wait-=N/RATE)<0){wait=.05+.6*rnd();for(const k in ask)if(rnd()<.5){const r=rnd();to[k]=k==='charge'&&r<.7?0:ask[k][0]+(ask[k][1]-ask[k][0])*(r<.25?0:r>.6?1:rnd())}}
  const P={};for(const k in ask){is[k]+=(to[k]-is[k])*(rnd()<.02?1:.02);P[k]=[is[k]]}
  const O=[0,1,2,3].map(()=>block());p.process([],O,P);if(!fine(O))all=false;sum+=loud(O);
 }
 return {p,all,sum,sick:p.said.length};
}
{
 const L=layers();for(const seed of [1,2,3]){const r=fly(12,seed,L,true);ok(`engines, dice ${seed}: every pace from half to double, any thrust, 12 s`,r.all&&!r.sick&&r.sum>0,`began anew ${r.sick} times`)}
 const r=fly(6,9,layers(.04),true);ok('recordings far too short: silence at worst',r.all,`began anew ${r.sick} times`);
 const {p}=fly(1,4,L,false),P={charge:[0],thin:[0],wind:[0],open:[1],bend:[1]};for(let e=0;e<4;e++){P['n'+e]=[.8];P['push'+e]=[.8];P['burn'+e]=[0];P['sick'+e]=[0];P['over'+e]=[0];P['pump'+e]=[.5]}
 for(const V of p.E[1].V)V.p.run=o=>{o[5]=NaN};const O=()=>{const o=[0,1,2,3].map(()=>block());p.process([],o,P);return o};let o=O();ok('one engine hurt: nothing leaves it, the others go on',fine(o)&&!loud([o[1]])&&loud([o[0]])>0&&p.said[0]==='sick');
 let s=0;for(let i=0;i<400;i++){o=O();if(!fine(o))s=NaN;s+=loud([o[1]])}ok('and it is back within a second',s>0,`${(10*Math.log10(s/400/N)).toFixed(0)} dB`);
}

// ---- what goes on ----
{
 const keep=new made['astra-keep'];say(keep,{name:'a',takes:[{x:[noise(3,24000)],rate:24000},{x:[noise(1.2,24000)],rate:24000}]});say(keep,{name:'tiny',takes:[{x:[noise(.01,24000)],rate:24000}]});let all=true,sum=0,n=0;
 for(const name of ['a','tiny'])for(const turns of [false,true]){const p=new made['astra-bed']({processorOptions:{name,width:.8,turns,loose:.05,piece:[2,5],cross:1,pad:name==='a'?512:0,seed:5}});let R=1;for(let i=0;i<4000;i++){if(rnd()<.02)R=rnd()<.1?0:.3+2*rnd();const O=[block(2)];p.process([],O,{rate:[R],go:[1]});if(!fine(O))all=false;if(name==='a')sum+=loud(O);n++}
  if(name==='a'&&!turns){for(const l of p.P)for(const v of l.V)v.p=NaN;const O=[block(2)];p.process([],O,{rate:[1],go:[1]});let s=0;for(let i=0;i<200;i++){const O=[block(2)];p.process([],O,{rate:[1],go:[1]});if(!fine(O))s=NaN;s+=loud(O)}ok('a bed that is hurt begins anew',fine(O)&&s>0)}}
 ok('beds at any pace, long and tiny',all&&sum>0,n+' blocks');
}

// ---- the walls ----
{
 const p=new made['astra-walls'],m=new Float32Array(28);for(let i=0;i<6;i++)m.set([.05+.04*i,.3,4000,i/3-1],4*i);m.set([.3,3,3000,.05],24);say(p,m);
 const run=(n,v)=>{let all=true,s=0;for(let i=0;i<n;i++){const I=[block(2),block(2)],O=[block(2),block(2)];for(const c of I)for(const x of c)for(let j=0;j<N;j++)x[j]=v??(rnd()-.5)*.2;p.process(I,O);if(!fine(O))all=false;s+=loud(O)}return [all,s/n]};
 const [a,was]=run(1500);ok('walls: echoes are there',a&&was>0);const [b]=run(3,NaN),[c,then]=run(1500);ok('no number at the door: it is stopped there',b&&c&&then>was/3,`${(10*Math.log10(then/was)).toFixed(1)} dB against before`);
 const w=m.slice();w[1]=NaN;w[24]=NaN;w[8]=Infinity;say(p,w);ok('walls that stand nowhere are left where they were',run(200)[0]&&p.m.every(Number.isFinite));
 p.far.x[3].fill(NaN);const [d]=run(4),[e,again]=run(2500);ok('hurt inside: it begins anew from silence',d&&e&&again>was/3);
}

// ---- the end of the desk ----
{
 const p=new made['astra-limit'],run=(n,f)=>{const got=[];let all=true;for(let i=0;i<n;i++){const I=[block(2)],O=[block(2)];for(let j=0;j<N;j++){I[0][0][j]=f(i*N+j);I[0][1][j]=-f(i*N+j)}p.process(I,O);if(!fine(O))all=false;got.push(...O[0][0])}return [all,got]},sine=i=>.3*Math.sin(i*.05);
 const [a,x]=run(20,sine);ok('the limiter leaves alone what is low enough',a&&Math.abs(x[2000]-sine(2000-256))<1e-6&&!p.said.length);
 const [b]=run(100,i=>i%7?sine(i):NaN);ok('no number becomes silence and is reported at once, not in every block',b&&p.said[0]==='sick'&&p.said.length<4,p.said.length+' reports in .27 s');
 const [c,y]=run(40,sine);ok('and what comes after it is whole',c&&Math.abs(y[4000]-sine(4000-256))<1e-4);
}
{
 const p=new made['astra-reserve']({processorOptions:{s:.1}});let all=true,s=0;for(let i=0;i<800;i++){const I=[block(2)],O=[block(2)];for(const x of I[0])for(let j=0;j<N;j++)x[j]=i%40===9?NaN:(rnd()-.5)*.2;p.process(I,O);if(!fine(O))all=false;s+=loud(O)}ok('the music in reserve',all&&s>0);
}

// ---- numbers on their way in, and the pitch of the craft ----
{
 let told=0;const set=knob({currentTime:0},{value:1,setTargetAtTime(){told++}});set(NaN);set(Infinity);set(-Infinity);ok('a control does not take what is no number',!told&&(set(2),told===1));ok('and a limit gives the least for it',lim(NaN,2,5)===2&&lim(9,2,5)===5&&lim(1,2,5)===2&&lim(3,2,5)===3);
 const bend=(go,d)=>bendOf({p:[0,0,d],v:[0,0,go]},{p:[0,0,0],v:[0,0,0]},d),A=[-3000,-600,-340,-100,-5,0,5,100,340,3000].map(v=>bend(v,300));
 ok('the lens that flies back to its seat makes no engine howl: a semitone at most',Math.max(...A)<=1.0601&&Math.min(...A)>=1/1.0601&&A.every((v,i)=>!i||v<=A[i-1]),A.map(v=>v.toFixed(3)).join(' '));
 ok('slow ways have their true pitch, near by there is none',Math.abs(bend(3,25)-340/343)<.0004&&Math.abs(bend(-3,25)-340/337)<.0004&&bend(100,15)===1&&bendOf(null,null,99)===1);
}
// ---- single sounds, with nodes that take note and nothing else ----
{
 const pace=[],stops=[],knobs=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){},cancelScheduledValues(){}}),node=()=>({connect:n=>n,disconnect(){},gain:knobs(),pan:knobs(),frequency:knobs(),Q:knobs(),playbackRate:{set value(v){pace.push(v)}},start(){},stop:t=>stops.push(t)});
 const ctx={currentTime:5};for(const k of ['Gain','BiquadFilter','StereoPanner','BufferSource'])ctx['create'+k]=node;
 const V=makeVoices(ctx,new Proxy({},{get:()=>node()}),{take:name=>({cue:{name,d:{bus:'mechanical',max:9}},take:{},from:0,to:2,lufs:-23,buffer:{numberOfChannels:1}})},rnd);
 const play=(name,o)=>{const v=V.say(name,o);v?.src.onended();ctx.currentTime+=90;return v};
 // A crash of 146 m/s asked for a groan at a pace of -0.13, and the whole blow broke off there.
 for(const rate of [-.13,-9,0,1e-9,NaN,Infinity,.8,1,1.2,40])play('creak '+rate,{rate,lufs:-20});
 ok('a single sound goes forward at a pace a recording can bear, whatever it is told',pace.length===10&&pace.every(v=>v>=.25&&v<=4)&&stops.every(t=>t>=5),pace.map(v=>v.toFixed(2)).join(' '));
 const was=stops.length,none=[NaN,-Infinity,undefined-1].map(lufs=>play('groan',{lufs})),all=[{lufs:Infinity},{at:NaN},{at:-9},{at:Infinity},{len:NaN},{pan:NaN,cut:NaN},{p:{gain:1,cutoff:NaN,late:NaN,pan:NaN,rate:NaN}}].map(o=>play('groan',{lufs:-20,...o}));
 ok('a level that is no number plays nothing, and the other numbers of a sound have their bounds',none.every(v=>v===null)&&all.every(v=>v)&&stops.length===was+all.length&&stops.every(Number.isFinite));
}
console.log(bad.length?bad.length+' to look at: '+bad.join('; '):'All right');process.exit(bad.length?1:0);

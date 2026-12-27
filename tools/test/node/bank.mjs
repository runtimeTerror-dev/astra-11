// The recordings without a page: whatever has come so far and whatever is missing, every cue gives something that can be played, or nothing.
// Then the players of what goes on and the limiter, block by block.
// node tools/test/node/bank.mjs
import fs from 'node:fs';
let wrong=0;const ok=(what,yes,seen='')=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+what+(seen===''?'':'  '+seen))};
// A browser that decodes at once: a file says how long it is and with how many channels. A twentieth of the rate is enough here.
const made=(n,length,sampleRate)=>{const c=Array.from({length:n},()=>new Float32Array(length));return {length,sampleRate,numberOfChannels:n,duration:length/sampleRate,getChannelData:k=>c[k]}};
globalThis.OfflineAudioContext=class{constructor(a,b,rate){this.rate=rate}createBuffer(...a){return made(...a)}async decodeAudioData(raw){return made(1,Math.round(+new TextDecoder().decode(raw)*this.rate),this.rate)}};
const {makeBank,MOST}=await import('../../../src/sound/bank.js'),{makePacks}=await import('../../../src/sound/packs.js'),{makeBed}=await import('../../../src/sound/beds.js');
const list=JSON.parse(fs.readFileSync(new URL('../../../assets/sound/bank.json',import.meta.url),'utf8')),long={};for(const d of Object.values(list.cues)){d.rate/=20;d.takes.forEach((f,i)=>long[f]=d.seconds[i])}
const names=Object.keys(list.cues),packs=[...new Set(names.map(n=>list.cues[n].pack))],revolutions=new TextEncoder().encode('[0,0,1,1]');
const said=[],fresh=(gone=()=>false,worklet=true)=>makeBank(list,async f=>{if(gone(f))throw new Error('404');return f in long?new TextEncoder().encode(String(long[f])):revolutions},{worklet,warn:t=>said.push(t)});
// A context in which nothing sounds, but which wants a buffer in every player.
let started=0;const value=()=>new Proxy({value:0},{get:(o,k)=>k in o?o[k]:()=>{}}),node=()=>({gain:value(),frequency:value(),Q:value(),pan:value(),playbackRate:value(),connect:to=>to,disconnect(){},start(){if(!this.buffer)throw new Error('a player without a buffer');started++},stop(){}});
const ctx={currentTime:0,sampleRate:48000,createGain:node,createBiquadFilter:node,createStereoPanner:node,createBufferSource:node};
function sound(B){
 const bad=[];for(const n of names){
  const c=B.take(n,Math.random);if(c&&!(c.buffer?.duration>0&&c.to>c.from))bad.push(n+' once');
  const q=B.bed(n);if(!q)continue;const s=makeBed(ctx,null,q,{});started=0;
  try{for(ctx.currentTime=0;ctx.currentTime<30;ctx.currentTime+=.25)s.set(-30)}catch(e){bad.push(n+' for long: '+e.message);continue}
  if(started<(q.d.kind==='loop'?1:6))bad.push(n+' for long: '+started+' pieces by '+q.name);s.stop();
 }return bad;
}
let B=fresh();ok('nothing there: nothing is played, nothing breaks',names.every(n=>!B.take(n,Math.random)&&!B.bed(n)));
await B.loadPack('first');let b=sound(B);ok('only the first pack there',!b.length,b.join(', '));
for(const p of packs.slice(1)){B=fresh();await B.loadPack('first');await B.loadPack(p);b=sound(B);if(b.length)ok('first and '+p,false,b.join(', '))}
B=fresh();for(const p of packs)await B.loadPack(p);b=sound(B);ok('all there',!b.length,b.join(', '));ok('every cue is itself then',names.every(n=>B.get(n)?.name===n));
const twice=names.filter(n=>{const q=list.cues[n];if(q.kind!=='one'||q.takes.length<2)return false;let was=null;for(let i=0;i<12;i++){const t=B.take(n,Math.random).take;if(t===was)return true;was=t}return false});ok('no take twice in a row',!twice.length,twice.join(' '));
for(const p of packs.slice(1))B.dropPack(p);b=sound(B);ok('packs let go of: the rest still plays',!b.length,b.join(', '));for(const p of packs.slice(1))await B.loadPack(p);b=sound(B);ok('and they come back',!b.length&&names.every(n=>B.get(n)?.name===n),b.join(', '));
for(const p of packs)B.dropPack(p);ok('all let go of: nothing stays in memory',B.MB()===0,B.MB()+' MB');
B=fresh(()=>false,false);for(const p of packs)await B.loadPack(p);b=sound(B);ok('without a worklet',!b.length,b.join(', '));
let holes=0;for(let k=0;k<30;k++){const lost=new Set(Object.keys(long).filter(()=>Math.random()<.4)),some=packs.filter(()=>Math.random()<.6);said.length=0;B=fresh(f=>lost.has(f));for(const p of some)await B.loadPack(p);b=sound(B);if(b.length||said.length>some.length*2){holes++;console.log('     '+b.join(', ')+' '+said.length+' warnings')}}
ok('two files in five missing, thirty times over',!holes);
{// The network is away while packs are fetched, first a third of it, then all of it. What has come stays, and the rest is asked for again, later and later.
 let away=f=>Object.keys(long).indexOf(f)%3===0,plus=0,asked=0;const real=performance.now.bind(performance),B=makeBank(list,async f=>{asked++;if(away(f))throw new Error('away');return f in long?new TextEncoder().encode(String(long[f])):revolutions},{warn:()=>{}}),told=[],P=makePacks(B,{said:(n,there)=>told.push(n+(there?'':' gone'))}),rest=()=>new Promise(d=>setTimeout(d,2));
 const fly=async s=>{asked=0;for(let i=0;i<s*2;i++){plus+=500;P.look({sea:1,alt:50},.5);if(i<20||P.busy)await rest();await 0}return asked},lacks=()=>[...B.packs.values()].filter(p=>p.state==='there').reduce((s,p)=>s+p.lost.length,0);
 performance.now=()=>real()+plus;await B.loadPack('first');const some=B.packs.get('first').lost.length;away=f=>!f.startsWith('first/');await fly(9);const whole=!B.packs.get('first').lost.length;await fly(15);const mended=!B.packs.get('first').lost.length,few=await fly(1200),none=B.take('surf',Math.random)?.cue.name==='surf'||B.bed('surf')?.name==='surf';
 away=()=>false;await fly(700);b=sound(B);const near=[...B.packs.values()].filter(p=>p.state==='there').map(p=>p.name);delete performance.now;
 ok('what the network has swallowed comes later: of the first pack',some>20&&!whole&&mended,some+' files');ok('and of the others',!none&&B.bed('surf')?.name==='surf'&&!lacks()&&!b.length&&near.includes('sea'),near.join(' ')+' '+b.join(', '));
 ok('while it stays away it is asked seldom',few<14*Object.keys(long).length,few+' requests in 20 minutes for '+Object.keys(long).length+' files');
 const D=makeBank(list,async()=>new TextEncoder().encode('x'),{warn:()=>{}});globalThis.OfflineAudioContext=class{async decodeAudioData(){throw new Error('cannot')}};await D.loadPack('first');ok('a browser that cannot unpack them is told from a network that is away',D.deaf&&!B.deaf&&!D.take('hit_mid',Math.random));
}
// What is near decides which packs lie in memory. Their true sizes, but nothing in them.
{const real=fresh(),there=new Map(packs.map(p=>[p,{name:p,state:'none',MB:real.size(p)*20}])),B={packs:there,state:p=>there.get(p).state,size:p=>there.get(p).MB,MB:()=>[...there.values()].reduce((s,p)=>s+(p.state==='there'?p.MB:0),0),loadPack:async p=>{there.get(p).state='there';return true},dropPack:p=>{there.get(p).state='none'}};
 const P=makePacks(B),near=(...c)=>c.map(cue=>({cue}));let most=0;const stay=async(s,S,...want)=>{let since=null;for(let t=0;t<s;t+=.5){P.look(S,.5);await 0;await 0;await 0;most=Math.max(most,B.MB());if(since===null&&want.every(p=>B.state(p)==='there'))since=t}return since};
 await B.loadPack('first');const seen=[];const at=async(what,s,S,within,...want)=>{const t=await stay(s,S,...want);seen.push(what+' '+(t===null?'never':t+' s'));return t!==null&&t<=within};
 const good=[await at('valley',55,{alt:60},9,'canyon','break')&&!['jump','sea','high','fire','hole'].some(p=>B.state(p)!=='none'),await at('after the first minute',60,{alt:60},12,'jump'),await at('on the way to the coast',20,{alt:30000,trip:{on:true,to:{rest:[0,8,0]}}},3,'jump','sea','fire'),await at('volcanic coast, damaged',60,{alt:60,sea:.5,lava:.4,whole:.8,near:near('surf','lava','column')},4,'sea','fire','break'),await at('orbit',60,{alt:260e3,space:1},9,'high'),await at('hole',60,{alt:1e7,space:1,holeNear:.5,deep:{on:true}},9,'hole','break'),await at('valley again',90,{alt:60,rock:.5},30,'canyon')];
 ok('the packs that are needed come in time',good.every(Boolean),seen.join(', '));ok('and at most '+MOST+' MB lie in memory',most<=MOST-2,most.toFixed(1)+' MB in packs');}
// The players in the worklet, block by block: noise keeps its loudness through all the seams, a machine turns without one.
const kinds={};globalThis.AudioWorkletProcessor=class{port={}};globalThis.registerProcessor=(n,c)=>kinds[n]=c;globalThis.sampleRate=48000;
(await import('../../../src/sound/beds.worklet.js')).bedsCode();const keep=new kinds['astra-keep'](),numbers=(n,f)=>Int16Array.from({length:n},(_,i)=>f(i)*32767);
const run=(o,s,pace=()=>1)=>{const p=new kinds['astra-bed']({processorOptions:{width:.8,turns:false,loose:.05,piece:[2,5],cross:1,pad:0,seed:7,...o}}),n=Math.round(s*375),L=new Float32Array(n*128),R=new Float32Array(n*128);for(let i=0;i<n;i++){const l=new Float32Array(128),r=new Float32Array(128);p.process([],[[l,r]],{rate:[pace(i/375)],go:[1]});L.set(l,i*128);R.set(r,i*128)}
 const l=new Float32Array(128);const rests=p.process([],[[l,l]],{rate:[1],go:[0]})&&l.every(v=>!v),over=p.process([],[[l,l]],{rate:[1],go:[-1]})===false;return {L,R,rests,over}};
const hand=(name,rate,x)=>keep.port.onmessage({data:{name,takes:[{x:[x],rate}]}}),loud=(x,a,b)=>{let s=0;for(let i=a;i<b;i++)s+=x[i]*x[i];return 10*Math.log10(s/(b-a))};
hand('noise',24000,numbers(24000*20,()=>.3*(Math.random()*2-1)));let o=run({name:'noise'},60);let dB=[];for(let t=1;t<59;t++)dB.push(loud(o.L,t*48000,t*48000+48000));
ok('noise in pieces is as loud all the time',Math.max(...dB)-Math.min(...dB)<1.6&&[...o.L,...o.R].every(Number.isFinite),Math.min(...dB).toFixed(1)+' to '+Math.max(...dB).toFixed(1)+' dB');ok('it rests, and it ends when it is told to',o.rests&&o.over);
o=run({name:'noise',piece:[2,20]},60,t=>1+.9*Math.sin(t/3));ok('it does not run over the end when it is played faster',[...o.L].every(Number.isFinite)&&loud(o.L,48000,57*48000)>-20,loud(o.L,48000,57*48000).toFixed(1)+' dB');
const bend=x=>{let m=0;for(let i=4800;i<x.length-2;i++)m=Math.max(m,Math.abs(x[i]-2*x[i+1]+x[i+2]));return m},turn=48000*2+1;hand('machine',16000,numbers(Math.ceil((turn+8192)/3),i=>.5*Math.sin((3*i-4096)/turn*2*Math.PI*400)));o=run({name:'machine',turns:true,pad:4096},20);
ok('a machine turns without a seam',bend(o.L)<.5*(2*Math.PI*200/48000)**2*1.2,bend(o.L).toExponential(1));
hand('short',48000,numbers(9000,()=>.3*(Math.random()*2-1)));o=run({name:'short'},20);ok('a recording shorter than a seam',[...o.L].every(Number.isFinite)&&loud(o.L,48000,900000)>-30,loud(o.L,48000,900000).toFixed(1)+' dB');
// The last thing before the ear: sparks that stand between two samples, a wave far too high, and something soft.
(await import('../../../src/sound/limit.worklet.js')).limitCode();
const through=x=>{const w=new kinds['astra-limit'](),y=new Float32Array(x.length);for(let i=0;i+128<=x.length;i+=128)w.process([[x.subarray(i,i+128)]],[[y.subarray(i,i+128)]]);return y};
// How high the wave goes between the samples, by a long sinc at the quarters.
const reach=x=>{let m=0;for(let i=64;i<x.length-64;i++){if(Math.abs(x[i])<.4&&Math.abs(x[i+1])<.4)continue;for(let q=0;q<4;q++){let s=q?0:x[i];if(q)for(let k=-31;k<=32;k++){const t=q/4-k;s+=x[i+k]*Math.sin(Math.PI*t)/(Math.PI*t)*Math.cos(Math.PI*t/66)**2}m=Math.max(m,Math.abs(s))}}return 20*Math.log10(m)};
const sparks=Float32Array.from({length:48000},(_,i)=>{const k=i%4801,f=[9000,12000,15000][i/4801%3|0];return 2.5*Math.exp(-k/40)*Math.sin(2*Math.PI*f/48000*k+i/4801)}),up=reach(sparks),down=reach(through(sparks));ok('no peak over -1 dB, not even between two samples',up>4&&down<=-1,up.toFixed(1)+' to '+down.toFixed(2)+' dB');
const soft=Float32Array.from({length:9600},(_,i)=>.7*Math.sin(i/7)),same=through(soft);ok('what stays below the ceiling is not touched',soft.every((v,i)=>i+256>=9600||Math.abs(v-same[i+256])<1e-5));
console.log(wrong?wrong+' wrong':'All right');process.exit(wrong?1:0);

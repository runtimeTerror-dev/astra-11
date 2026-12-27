// Tapes: what the ears were told during a flight, frame by frame. A recorded one lies in tapes/ as columns of small steps,
// packed; those that need no flight are made here. node tools/sound/tapes.mjs pack <tape.json ...> packs what a recorder wrote.
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {still as seen} from '../../src/sound/still.js';
import {strikes} from '../../src/sky/lightning.js';
const here=path.join(path.dirname(fileURLToPath(import.meta.url)),'tapes'),FPS=60,STEP=.05;
const flat=(o,to={},at='')=>{for(const [k,v] of Object.entries(o)){const n=at+k;if(v&&typeof v==='object')flat(v,to,n+'.');else to[n]=typeof v==='boolean'?+v:v}return to};
const raise=(o,k,v)=>{const p=k.split('.');let t=o;for(let i=0;i<p.length-1;i++)t=t[p[i]]??=/^\d+$/.test(p[i+1])?[]:{};t[p.at(-1)]=v};
// Twenty rows a second, each number in 1/4000 of its range (places to .2 m), as differences.
export function pack(T){
 const F=T.frames,rows=[];let i=0;const own=F.filter(f=>f[2].x);let j=0;
 for(let t=0;t<T.seconds;t+=STEP){while(i<F.length-1&&F[i+1][0]<=t)i++;while(j<own.length-1&&own[j+1][0]<=t)j++;const {x,...S}=F[i][2],d=S.deep;if(d&&!d.on)delete S.deep;else if(d)delete d.loose;
  const y=own[j]?.[2].x;rows.push(flat({...S,...y&&{x:{p:y.p,v:y.v,eye:y.eye,axes:y.axes,trip:y.trip&&1||0,free:y.free,vents:y.vents.map(q=>[...q[0],q[1],['ash','steam','fire'].indexOf(q[2])])}}}))}
 const keys={};for(const k of new Set(rows.flatMap(r=>Object.keys(r)))){const c=rows.map(r=>typeof r[k]==='number'?r[k]:null),on=c.filter(v=>v!==null);if(!on.length)continue;const lo=Math.min(...on),hi=Math.max(...on);
  const q=/^x\.(p|eye|vents)/.test(k)?.2:hi===lo?0:+((hi-lo)/4000).toPrecision(2);let was=0;
  // A gap (no hole near, one vent less) is written as "-".
  const d=q?c.map(v=>{if(v===null)return '-';const n=Math.round((v-lo)/q),o=n-was;was=n;return o}):0,out=[];
  if(d)for(const v of d){const l=out.at(-1);if(Array.isArray(l)&&l[0]===v)l[1]++;else if(l===v)out[out.length-1]=[v,2];else out.push(v)}
  keys[k]=q?[+lo.toPrecision(7),q,out]:[+lo.toPrecision(7)]}
 return zlib.brotliCompressSync(JSON.stringify({name:T.name,seconds:T.seconds,running:T.running,marks:T.marks,step:STEP,rows:rows.length,keys,events:T.events.filter(e=>e[1]!=='trip'||e[2]?.name||true)}),{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:11}});
}
export function unpack(b){
 const {keys,rows,step,...T}=JSON.parse(zlib.brotliDecompressSync(b)),F=Array.from({length:rows},(_,i)=>[+(i*step).toFixed(3),step,{}]);
 for(const [k,[lo,q,d]] of Object.entries(keys)){if(!q){for(const f of F)raise(f[2],k,lo);continue}let n=0,i=0;for(const e of d){const [v,m]=Array.isArray(e)?e:[e,1];for(let j=0;j<m;j++,i++)if(v!=='-')raise(F[i][2],k,lo+(n+=v)*q)}}
 return {...T,frames:F};
}
// ---- made by hand ----
const rest={speed:0,along:0,climb:0,accel:0,thrust:.1,boost:0,throttle:0,lift:0,brake:0,hover:1,agl:3.1,alt:3.1,rho:1,space:0,yawRate:0,bank:0,drift:0,slip:0,energy:100,hot:false,heat:0,ahead:99,hull:0,touch:0,down:false,seat:0,
 sea:0,ice:0,lava:0,lavaPan:0,roar:0,roarPan:0,roarPace:0,rock:0,storm:0,hole:.35,holeUp:.3,holeNear:0,power:1,dist:13.5,engines:[1,1,1]};
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)},air=s=>({...s,rho:Math.exp(-(s.alt??0)/6500),space:smooth(6000,42000,s.alt??0)}),deep={on:true,dead:false,gone:false,seat:0,r:1.44,h:0,outer:.276,last:.112,own:19,slow:1,shift:.88,fold:9,ring:[12.9,8.3],hold:.05,to:1,rho:.3,rough:1,ahead:.3,eta:.39,wind:.42,wx:.1,ram:.4,burn:.1,field:.33,pull:.05,plasma:.37,gust:.47,buzz:.24,limp:.07,jolt:.12,heave:0,shield:0,frame:.83,whole:.8,electric:.86,volts:.92,air:.6,engine:[.9,.9,.95],fire:0,firePan:0,light:0,loose:[null,null,null,null,null]};
const fly={hover:0,throttle:1,agl:40,alt:40},near=(cue,size,d,level)=>({near:[{id:1,cue,p:[0,-20,d],v:[0,0,0],size,level}],x:{p:[0,0,0],v:[0,0,0],eye:[0,3,-13],axes:[[1,0,0],[0,1,0],[0,0,1]]}});
// Held states, 64 s each. Loudness by scene (sound.md 6.10) is read from them.
export const STATES={
 cold:{power:0,agl:1.4,alt:1.4,ice:.7},idle:{agl:3.1,power:1,hover:0,ice:.7},hover:{agl:14,alt:14},cruise:{...fly,speed:182,along:182,thrust:.42},full:{...fly,speed:250,along:250,thrust:.62},
 boost:{...fly,speed:348,along:348,thrust:1,boost:1,energy:60},coast:{...fly,speed:150,along:150,throttle:0},canyon:{...fly,speed:250,along:250,thrust:.62,rock:.7,agl:20,x:{p:[0,20,0],v:[0,0,250],eye:[0,23,-13],axes:[[1,0,0],[0,1,0],[0,0,1]]}},high:{...fly,speed:700,along:700,agl:14000,alt:14000,thrust:.62},
 orbit:{hover:0,speed:1500,along:1500,agl:9e4,alt:9e4,hole:1},orbitgo:{...fly,speed:1900,along:1900,agl:9e4,alt:9e4,thrust:1,boost:1},burn60:{...fly,agl:6e4,alt:6e4,speed:1500,along:1500,thrust:.62},seat:{...fly,speed:250,along:250,thrust:.62,seat:1},
 surf:{sea:.6,hover:0,agl:30,alt:30,...near('surf',60,200,-19.5)},skim:{...fly,sea:1,agl:5,alt:5,speed:200,along:200,thrust:.5},lava:{lava:.8,hover:0,agl:45,alt:120,...near('lava',25,46,-24.5)},column:{hover:0,agl:60,alt:300,...near('column',250,1000,-8)},storm:{...fly,speed:220,along:220,agl:3300,alt:3300,thrust:.62,storm:.85},
 disk:{hover:0,throttle:1,thrust:.5,speed:2200,along:2200,agl:2e7,alt:2e7,holeNear:1,deep},
};
const still=(k,s)=>({seconds:64,running:true,frames:[[0,1/FPS,air({...rest,...s})]],events:k==='storm'?bolts():[],marks:[[0,k]]});
// In the clouds of the cyclone, 17 km from its middle, with the lightning that would be drawn there.
function bolts(){const e=[],at=[-88120,3300,-124600];for(let t=.1;t<64;t+=.1)strikes(t,[0,0],at,(p,age)=>e.push([+t.toFixed(1),'thunder',{age,p:p.map((v,i)=>v-at[i])}]));return e}
// The still views of the page by their numbers there, a minute of each, with the thunder of the one over the cyclone.
export const STILLS={valley:12,coast:0,storm:8,void:2,disk:6,orbit:1};
const view=(k,n)=>{const events=[],drive={rpm:0,push:0,burn:0,sick:0,charge:0};let S;for(let t=0;t<64;t+=.1)S={...seen(n,t,(e,d)=>events.push([+t.toFixed(1),e,d])),drive};return {seconds:64,running:false,frames:[[0,1/FPS,S]],events,marks:[[0,k]]}};
// Throttle from nothing to full and on into boost in 24 s, and back in 16, in a straight line at 60 m.
function ramp(){
 const f=[],S={...rest,agl:60,alt:60,hover:0};let v=0;
 for(let i=0;i<44*FPS;i++){const t=i/FPS,dt=1/FPS,k=t<2?0:t<26?(t-2)/24:t<28?1:Math.max(0,1-(t-28)/14),th=k<.62?k:.62+(k-.62),top=182+(348-182)*smooth(.62,1,k),go=k>.02,b=v;v+=go?(top*Math.min(1,k/.62)-v)*.55*dt:-v*.24*dt;
  Object.assign(S,{thrust:Math.max(.1,th),boost:smooth(.7,1,k),throttle:go?1:0,speed:v,along:v,accel:(v-b)/dt/60});if(i%3===0)f.push([+t.toFixed(4),STEP,{...S}])}
 return {seconds:44,running:true,frames:f,events:[],marks:[[0,'idle'],[2,'up'],[26,'full'],[28,'down'],[42,'idle']]};
}
// Idle, then boost at once, held, let go: how a burner comes and goes.
function burner(){
 const f=[],S={...rest,agl:60,alt:60,hover:0,speed:150,along:150};let v=150;
 for(let i=0;i<24*FPS;i+=3){const t=i/FPS,on=t>=8&&t<16;v+=((on?348:150)-v)*(on?.55:.3)*STEP;Object.assign(S,{thrust:on?Math.min(1,.1+(t-8)*3):Math.max(.1,t<8?.1:1-(t-16)*2),boost:on?Math.min(1,(t-8)*6):Math.max(0,t<8?0:1-(t-16)*2.6),throttle:+on,speed:v,along:v});f.push([+t.toFixed(4),STEP,{...S}])}
 return {seconds:24,running:true,frames:f,events:[[8,'boost',{}]],marks:[[0,'idle'],[8,'burner'],[16,'off']]};
}
// The engines are turned off in the air and run down until they stand.
const stop=()=>({seconds:34,running:true,frames:[[0,1/FPS,{...rest,agl:30,alt:30,hover:0,power:1}],[4,1/FPS,{...rest,agl:30,alt:30,hover:0,power:0}]],events:[],marks:[[0,'idle'],[4,'off']]});
// The throttle stands still while the craft falls from slow to fast: nothing in the engines may follow that.
function glide(){const f=[];for(let i=0;i<32*FPS;i+=3){const v=100+200*smooth(5,27,i/FPS);f.push([+(i/FPS).toFixed(4),STEP,{...rest,...fly,agl:300,alt:300,speed:v,along:v,thrust:.36}])}return {seconds:32,running:true,frames:f,events:[],marks:[[0,'slow'],[27,'fast']]}}
// The jump as the journey tells it: away, gather, leap, sail, drop, thrust against the way.
function jump(){
 const f=[],S={...rest,hover:0,agl:9e6,alt:9e6,rho:0,space:1,speed:300,along:300};
 for(let i=0;i<34*FPS;i+=3){const t=i/FPS,on=(a,b)=>t>=a&&t<b,charge=on(5,9)?(t-5)/4:0,warp=on(9,17)?1:0,brake=on(17,24)?Math.min(1,(24-t)/3):0;
  f.push([+t.toFixed(4),STEP,{...S,thrust:on(1,5)?1:.1,boost:on(1,5)?1:0,throttle:+on(1,5),trip:{on:t>.5&&t<26,phase:t<5?'leave':t<9?'charge':t<17?'warp':t<24?'near':'settle',charge,warp,brake,load:warp?0:.3}}])}
 return {seconds:34,running:true,frames:f,events:[[.5,'trip',{}],[1,'boost',{}],[5,'gather',{s:4}],[9,'leap',{}],[17,'drop',{}],[25,'arrive',{}]],marks:[[1,'away'],[5,'gather'],[9,'leap'],[17,'drop'],[25,'arrive']]};
}
// Every event alone, some seconds apart. The craft stands cold, so that nothing covers them.
const piece=(kind,size,mass)=>({id:3,kind,size,mass,area:1.2}),at=(x,z,y=0)=>({p:[x,y,z]});
const LIST=[['hot'],['ready'],['hit',{force:5,pan:-.6}],['hit',{force:16,pan:.5}],['hit',{force:45,pan:.2}],['crash',{at:[10,0,40],force:220,on:'rock'},9],['debris',{...at(20,30),mass:6,force:.15,slip:3}],['debris',{...at(-20,40),mass:420,force:.8,slip:12}],['repair',{done:false},6],['repair',{done:true}],['back'],['land',{speed:2}],['land',{speed:8}],['lift'],['boom'],['pass',{pan:-.7,size:20,speed:120,near:1}],['pass',{pan:.7,size:90,speed:300,near:1}],
 ['gate',{index:0,of:8}],['finish',{record:true}],['course'],['warn',{near:.5}],['warn',{near:.9,last:true}],['click'],['hover'],['notice'],['seat'],['open'],['close'],['yes'],['no'],['arrive',{name:'Low Orbit'}],
 ['crank',{i:0}],['ignite',{i:1}],['arm',{},2],['burner',{i:0,on:true}],['burner',{i:0,on:false}],['surge',{i:2,force:.9}],['flameout',{i:3}],['wings',{open:true},3],['wingsLocked',{open:true}],
 ['deep',{type:'impact',force:.4,pan:.4,back:.3}],['deep',{type:'crack',force:.6,pan:-.2}],['deep',{type:'arc',force:.6,pan:-.4,to:.4}],['deep',{type:'short',force:.6}],['deep',{type:'burnt',force:.8}],['deep',{type:'break',force:.6,pan:.6,piece:piece('plate',[.4,.1,1.2],20),mass:20}],['deep',{type:'tear',force:.9,pan:-.6,piece:piece('wing',[3,.2,2],400),mass:700},7],['deep',{type:'engineOut',i:1,pan:.4,back:.9}],['deep',{type:'engineOn',i:1,pan:.4}],['deep',{type:'cough',i:1,pan:.4,force:.7}],
 ['breaker',{...at(60,90),h:3,len:60},9],['bubble',{...at(20,30),r:1.5}],['crust',at(-20,30)],['throw',{...at(40,90),size:.3}],['eruption',{...at(300,900),size:.8},14],['eruption',{...at(3000,8000),size:.8},36],['bomb',{...at(-60,120),mass:900}],['slide',{...at(-150,200),size:.4},8],['bolt',at(400,700),8],['ice',at(200,300),6],['splash',{...at(5,20),size:5}],['skim',{force:.06}],['hiss',{...at(20,60),size:.6}],['tremor',{...at(300,1500),size:.7},7],['puff',{i:1,force:.8}],['gustfront',{v:25},7],['blast',{...at(40,60),size:.3},7],
 ['gather',{s:3},6],['leap',{},9],['drop',{},8],['thunder',{...at(500,800,1500)},16],['thunder',{...at(-3000,8000,1500)},44]];
const events=(()=>{const e=[],marks=[];let t=1;for(const [n,d,s=5] of LIST){e.push([+t.toFixed(3),n,d||{}]);marks.push([+t.toFixed(3),(n==='deep'?d.type:n)+(d?.force&&n==='hit'?' '+d.force:n==='land'?' '+d.speed:n==='eruption'&&d.p[0]>1000?' far':n==='debris'?' '+d.mass:n==='thunder'&&d.p[2]>4000?' far':n==='repair'&&d.done?' done':d?.on===false?' off':'')]);t+=s}
 return {seconds:+(t+1).toFixed(2),running:true,frames:[[0,1/FPS,{...rest,power:0,agl:1.4,alt:1.4,x:{p:[0,0,0],v:[0,0,0],eye:[0,3,-13],axes:[[1,0,0],[0,1,0],[0,0,1]]}}]],events:e,marks}})();
// Ten times the same hit: no two may be alike.
const ten=name=>({seconds:21,running:true,frames:[[0,1/FPS,{...rest,power:0}]],events:Array.from({length:10},(_,i)=>[.5+2*i,name,{force:20,pan:0,speed:8,i:0,on:true}]),marks:Array.from({length:10},(_,i)=>[.5+2*i,name+' '+(i+1)])});
// The same strike six times, each with the time it takes to arrive and to die away: none may lie in the tail of another.
const bolt6=(p,s)=>({seconds:6*s+1,running:true,frames:events.frames,events:Array.from({length:6},(_,i)=>[1+s*i,'thunder',p]),marks:Array.from({length:6},(_,i)=>[1+s*i,'thunder '+(i+1)])});
export const MADE={ramp,burner,stop,glide,jump,events:()=>events,'thunder-near':()=>bolt6(at(500,800,1500),26),'thunder-far':()=>bolt6(at(-3000,8000,1500),60),'ten-hit':()=>ten('hit'),'ten-land':()=>ten('land'),'ten-burner':()=>ten('burner'),...Object.fromEntries(Object.entries(STATES).map(([k,s])=>['held-'+k,()=>still(k,s)])),...Object.fromEntries(Object.entries(STILLS).map(([k,n])=>['still-'+k,()=>view(k,n)]))};
export function tape(name){
 // visit/<scene>: what visit.mjs has written.
 if(name.startsWith('visit/'))return {...JSON.parse(zlib.brotliDecompressSync(fs.readFileSync(path.join(here,'../../../.test/sound',name+'.br')))),name};
 const T=MADE[name]?MADE[name]():unpack(fs.readFileSync(path.join(here,name+'.tape')));return {...T,name}}
export const all=()=>[...fs.readdirSync(here).filter(f=>f.endsWith('.tape')).map(f=>f.slice(0,-5)),...Object.keys(MADE)];
if(process.argv[2]==='pack')for(const f of process.argv.slice(3)){const n=path.basename(f,'.json'),T=JSON.parse(fs.readFileSync(f)),b=pack(T);fs.writeFileSync(path.join(here,n+'.tape'),b);const U=unpack(b);console.log(n.padEnd(10),T.frames.length+' frames ->',U.frames.length,(b.length/1024).toFixed(0)+' kB')}

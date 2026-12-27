// The words "Last way out in 3 s. Brake now: S and Shift" are a promise. Who presses those keys before the time is up is saved, and who does it after that is lost.
// They once counted for Double Boost in the best of all directions, and whoever did what they said at one second fell in. Here somebody flies in, does what is said at
// different moments, and what comes of it is looked at. node tools/test/node/lastway.mjs [part of a name]
import {world,begin,keys} from '../lab/rig.mjs';
const only=process.argv[2]||'',HZ=60;let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const plain=t=>t.replace(/[\u200b-\u200d\u2060-\u2064\ufeff]/g,'');
function hole(chi){
 const T=world({chi,rate:.56});T.timeUnit();const A=T.abyss,c=T.craft;
 // hands(t): the keys that are down. see: what is written down on the way. ends: so long after `from` it is over.
 const run=(start,hands,{from=1e9,see,most=60}={})=>{
  typeof start==='string'?begin(T,T.places.findIndex(p=>p.name===start)):T.abyssAt(start);T.resetTale();T.resetHurt();T.fresh();c.energy=100;T.letGo();keys(T);let up=0,least=9;
  for(let n=0;n<most*HZ;n++){const t=n/HZ;keys(T,...hands(t));T.tick(1/HZ);T.hurt.shield=1;see?.(t);if(!A.on)continue;if(A.gone)return {gone:true,t,least};
   if(t>from){least=Math.min(least,A.r);if(A.fall>0&&t>from+.3){if(++up>1.5*HZ)return {turned:true,t,least}}else up=0;if(t>from+25)return {turned:A.r>least*1.02,t,least}}}
  return {t:most};
 };
 return {T,A,c,run};
}
const twice=s=>s>=.07&&s<.14||s>=.21, // Shift, pressed twice from a moment on and held then
 taps=s=>s>=.07&&s<.14||s>=.21&&s<.30; // or let go of again
// Without a name three of these flights, with one those that have it in theirs: 'spin' is all of them.
for(const [chi,start,key,always] of [[.9,'Black Hole','ShiftLeft',1],[.9,'Wide Angle','ShiftLeft'],[.9,'Disk Plane','ShiftLeft'],[.9,'Polar View','ShiftLeft',1],[.9,'Black Hole','KeyW'],[0,'Black Hole','ShiftLeft'],[.998,'Black Hole','ShiftLeft'],[-.5,'Wide Angle','ShiftLeft',1]]){
 const name=`spin ${chi}, ${start}, ${key==='KeyW'?'by hand':'with boost'}`;if(!name.includes(only)||!only&&!always)continue;
 const {T,A,run}=hole(chi),L=[];const all=run(start,()=>[key],{see:t=>L.push({t,r:A.r,word:plain(T.tale.word),past:T.gauges.past,on:A.on})});
 const said=L.filter(o=>/Last way out/.test(o.word)),boost=said.filter(o=>/Brake now: S and Shift$/.test(o.word)),over=said.filter(o=>/Double Boost: S and Shift twice/.test(o.word)),past=L.find(o=>o.past);
 if(!all.gone||!boost.length||!over.length||!past){ok(name+': it is all said on the way in',false,JSON.stringify({gone:all.gone,boost:boost.length,over:over.length,past:!!past,words:[...new Set(L.map(o=>o.word))].slice(0,8)}));continue}
 const first=n=>boost.find(o=>o.word.includes(' in '+n+' s')),b0=boost.at(-1).t,d0=over.at(-1).t;
 // Each number of seconds is as long as a second, and the words stay until it is over.
 const at=[5,4,3,2,1].map(n=>first(n)?.t);ok(name+': it counts evenly down to the end',at.every(t=>t>=0)&&at.slice(1).every((t,i)=>t-at[i]>.6&&t-at[i]<1.45)&&b0-at[4]>.7&&b0-at[4]<1.5&&over[0].t-b0<.1&&past.t-d0<.1&&said.length>.97*(d0-boost[0].t)*HZ,`5 to 1 at ${at.map(t=>t?.toFixed(2)).join(' ')} s, boost until ${b0.toFixed(2)}, Double Boost until ${d0.toFixed(2)}, past at ${past.t.toFixed(2)}`);
 const brake=(t0,f)=>run(start,t=>t<t0?[key]:['KeyS',...(f(t-t0)?['ShiftLeft']:[])],{from:t0}),held=()=>true;
 for(const [what,t0,f,want] of [['at "3 s" the brake and boost save it',first(3).t+.1,held,true],['and half a second after "1 s" they still do',first(1).t+.5,held,true],['once Double Boost is asked for they do not any more',over[0].t+.2,held,false],
  ['but Double Boost and the brake do',over[0].t+.25,twice,true],['tapped as well, as long as the brake is held',over[0].t+.2,taps,true],['and past the last way out nothing does',past.t+.05,twice,false]]){const o=brake(t0,f);ok(name+': '+what,!!o.turned===want,`pressed at ${t0.toFixed(2)} s, closest ${o.least.toFixed(3)}, ${o.turned?'turned':'fell in'}`)}
}
if('nothing to fear'.includes(only)||!only){
 // Out of the free flight with all its speed: the drives take that away by themselves on the way in, and the words know it.
 {const {T,A,run}=hole(.9),L=[];run('Polar View',()=>['ShiftLeft'],{see:t=>{if(A.on&&A.r>2.6)L.push(plain(T.tale.word))},most:6});ok('nothing to fear: no last way out far from the hole',!L.some(w=>/way out/.test(w)),L.length+' pictures')}
 // Who lets go of everything is braked by the drives: no word of it where that is enough, and where it is not the promise holds.
 {const {T,A,run}=hole(.9),L=[];let t0=0;const o=run('Black Hole',t=>{if(!t0&&A.on&&A.r<1.75)t0=t;return t0?[]:['ShiftLeft']},{see:t=>{if(t0&&t>t0+.7)L.push(plain(T.tale.word))},most:24});ok('nothing to fear: let go of in time it comes to rest, and nothing is said',!o.gone&&!L.some(w=>/way out/.test(w))&&!T.gauges.past,`closest to the hole r ${T.gauges.deep.toFixed(2)}`)}
 // While the brake works the words are gone.
 {const {T,A,run}=hole(.9),L=[];let t0=0;const o=run('Black Hole',t=>{if(!t0&&A.on&&A.r<1.2)t0=t;return t0?['KeyS','ShiftLeft']:['ShiftLeft']},{see:t=>{if(t0&&t>t0+.8)L.push(plain(T.tale.word))},most:20});ok('nothing to fear: no word of it any more while the brake turns the fall',!o.gone&&!L.some(w=>/way out/.test(w)),`closest to the hole r ${T.gauges.deep.toFixed(2)}`)}
 // Beside the hole, not into it.
 {const {T,A,run}=hole(.9),L=[];const o=run({r:3,h:.1,phi:1.57,way:[0,0,0],yaw:.75},()=>['ShiftLeft'],{see:()=>{if(A.on)L.push(plain(T.tale.word))},most:22});ok('nothing to fear: past the hole at a distance nothing is said',!o.gone&&!L.some(w=>/way out/.test(w)),`closest to the hole r ${T.gauges.deep.toFixed(2)}`)}
}
if('engines off'.includes(only)||!only){
 // In a free fall it says how to start them, and in time for that and the brake.
 const {T,A,run}=hole(.9),off=()=>{A.free=T.gauges.free=true},L=[];let fell=0;run('Black Hole',t=>{if(!fell&&A.on&&A.r<2.2){fell=t;off()}return fell?[]:['ShiftLeft']},{see:t=>{if(fell)L.push({t,r:A.r,word:plain(T.tale.word),past:T.gauges.past})}});
 const w=L.filter(o=>/Last way out.*Engines on: V$/.test(o.word)),t1=w.at(-1)?.t,past=L.find(o=>o.past)?.t;
 if(!w.length||!past)ok('engines off: the words say how to start them',false,JSON.stringify([...new Set(L.map(o=>o.word))]));
 else{
  ok('engines off: the words say how to start them, and count',w.length>3.5*HZ&&past-t1<.6,`from ${w[0].t.toFixed(2)} to ${t1.toFixed(2)} s, past at ${past.toFixed(2)} s`);
  // Half a second for the hand to go from the one key to the others.
  for(const [what,t0,want] of [['started when it says 1 s, then the brake and boost, it still turns',w.find(o=>/in 1 s/.test(o.word)).t,true],['started once it is past, it falls in',past+.1,false]]){
   fell=0;const o=run('Black Hole',t=>{if(!fell&&A.on&&A.r<2.2){fell=t;off()}if(!fell)return ['ShiftLeft'];if(t>=t0)A.free=T.gauges.free=false;return t<t0+.5?[]:['KeyS','ShiftLeft']},{from:t0+.5});ok('engines off: '+what,!!o.turned===want,`on at ${t0.toFixed(2)} s, closest ${o.least.toFixed(3)}`)}
 }
}
if('drifting'.includes(only)||!only){
 // Without engines in the gas the wind holds the craft up or takes its turn from it. How long it takes to the horizon was reckoned as if there were none.
 for(const [r,h,way] of [[2,.02,[.35,0,-.1]],[1.4,0,[0,0,0]]]){
  const {T,A}=hole(.9),G=T.gauges,L=[];T.restart(null,0,T.places[0]);T.resetTale();T.resetHurt();T.fresh();T.abyssAt({r,h,phi:1,way});keys(T);let t=0;
  for(;t<110&&!A.gone;t+=1/HZ){T.hurt.shield=1;A.free=G.free=true;T.tick(1/HZ);if(t>6&&Math.round(t*HZ)%HZ===0)L.push([t,G.hits-T.clockNow])}
  const said=L.filter(([,s])=>s<200),off=Math.max(...said.map(([a,s])=>Math.abs(s-(t-a))));ok(`drifting: without engines in the gas from r ${r} the horizon comes when the ladder says`,A.gone&&said.length>.8*L.length&&off<1,`after ${t.toFixed(0)} s, said for ${said.length} of ${L.length} s, ${off.toFixed(1)} s wrong at most`);
 }
}
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);

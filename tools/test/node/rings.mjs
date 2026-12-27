// Courses and journeys with two boosts: which list a time goes to, what a ring gives, what a journey does with the charge, and how a hand takes the craft
// back out of one straight into Double Boost.
//   node tools/test/node/rings.mjs
import {begin,fly,keys,world} from '../lab/rig.mjs';
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))},f=(x,n=2)=>(+x).toFixed(n);
// ---- Courses ----
// Six rings in a row, a kilometre apart, flown through three times: without, with Double Boost before the first ring only, and with it between two of them.
const race=(before,within)=>{
 const T=world();begin(T,0);const c=T.craft;T.prefs.keys.over=['KeyT'];T.courses.length=0;const gates=Array.from({length:6},(_,i)=>({p:[0,30,2500+i*1000],r:30,z:[0,0,1],x:[1,0,0],passed:-9}));
 T.courses.push({name:'Six',note:'',gates});T.best.Six=99;T.chooseCourse(0);c.p=[0,30,0];c.last.p=[...c.p];c.v=[0,0,300];c.speed=300;T.events.length=0;c.energy=60;
 fly(T,30,60,()=>{const z=c.p[2],over=z<1500?before:z>4000&&z<5200&&within;c.aimPitch=0;c.p[1]=30;keys(T,'KeyW','ShiftLeft',over&&'KeyT');
  return !T.events.some(e=>e.type==='finish')});
 return {T,e:T.events.find(e=>e.type==='finish'),gates:T.events.filter(e=>e.type==='gate').length};
};
{const a=race(0,0),b=race(1,0),d=race(0,1);
 ok('all six rings, three times',[a,b,d].every(q=>q.e&&q.gates===5),[a,b,d].map(q=>q.e?f(q.e.time)+' s':'none').join(', '));
 ok('without Double Boost the time goes to the list of before, and beats what stands there',a.e?.over===false&&a.e.old===99&&a.T.best.Six===a.e.time&&!('Six, double boost' in a.T.best));
 ok('burnt out before the first ring it does not count',b.e?.over===false&&b.T.best.Six===b.e.time);
 ok('with it the time has its own list, and the other stays as it was',d.e?.over===true&&d.e.old===undefined&&d.T.best.Six===99&&d.T.best['Six, double boost']===d.e.time);
 ok('and it is faster',d.e?.time<a.e?.time-.4,f(a.e?.time-d.e?.time)+' s')}
{const T=world();begin(T,0);const c=T.craft;T.courses.length=0;T.courses.push({name:'One',note:'',gates:[300,9e5].map(z=>({p:[0,30,z],r:30,z:[0,0,1],passed:-9}))});T.chooseCourse(0);c.p=[0,30,0];c.last.p=[...c.p];c.v=[0,0,300];c.energy=5;c.burst.since=0;let most=0,was=5;
 fly(T,2.4,120,()=>{keys(T,'KeyW');c.p[1]=30;c.burst.since=0;most=Math.max(most,c.energy-was);was=c.energy});ok('a ring gives a good fifth of the charge',Math.abs(most-22)<.2,f(most,1))}
// ---- Journeys ----
const T=world();begin(T,0);const c=T.craft,I=T.input.keys;T.prefs.keys.over=['KeyT'];keys(T,'KeyW','ShiftLeft','KeyT');fly(T,11.6,60);ok('used up before it starts',c.energy<1&&c.burst.locked,f(c.energy));
while(c.burst.locked)fly(T,.2,60);keys(T,'KeyW','ShiftLeft');fly(T,.2,60);keys(T,'KeyW','ShiftLeft','KeyT');fly(T,1,60);ok('it burns',c.burst.phase==='burn'&&c.over>.9);
T.events.length=0;const e0=c.energy;ok('a journey begins while it burns',T.travel(2));let kick=0,gone=null,full=null,t=0,seen=0,lit=0,end=null,v=[...c.v];
fly(T,60,120,(s)=>{t=s;I.clear();const a=Math.hypot(...c.v.map((x,i)=>x-v[i]))*120/9.81;v=[...c.v];if(T.trip.on&&s<1.5)kick=Math.max(kick,a);if(gone===null&&c.over<.02)gone=s;if(full===null&&c.energy>=99.9)full=s;if(!T.trip.on){end??=s;return}if(s>2&&(c.over>.02||c.wind))seen++;if(s>2&&T.drive.over.some(x=>x>.02))lit++});
ok('the white fire goes out within a second and a half',gone!==null&&gone<1.6,f(gone)+' s');ok('and the craft feels no blow from that',kick<30,f(kick,1)+' g');
ok('on the way it fills, 1.8 times as fast as by itself',full!==null&&full<gone+1+100/12,f(full)+' s from '+f(e0,0));ok('the autopilot never burns white',!seen&&!lit,seen+' '+lit);ok('it ends with a full charge',c.energy>99.9&&end!==null,f(end??t,0)+' s');
// Two presses in the middle of a journey: the first takes the craft back, the second is Double Boost.
{const T=world();begin(T,0);const c=T.craft;T.events.length=0;T.travel(2);fly(T,6,60,()=>keys(T));const on=T.trip.on,v0=c.speed;let say=[],least=1e9,t0=T.clockNow;
 fly(T,3,60,s=>{keys(T,s<.09||s>=.18&&'ShiftLeft',s<.09||s>=.18?'ShiftLeft':0,'KeyW');least=Math.min(least,c.speed)});say=T.events.filter(e=>e.type==='over').map(e=>e.step+' '+f(e.t-6));
 ok('two presses in the middle of one: Double Boost burns',on&&!T.trip.on&&c.burst.phase==='burn'&&c.over>.99,say.join(', ')+'; '+f(v0,0)+' to '+f(c.speed,0)+' m/s');ok('and it only got faster by that',least>.93*v0,f(least,0))}
console.log(bad?bad+' wrong':'all right');process.exit(bad?1:0);

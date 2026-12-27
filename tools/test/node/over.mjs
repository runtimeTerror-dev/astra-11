// Double Boost as forces, and that boost knows nothing of its charge: the blow is the greatest push there is, nothing steps, every engine is one by
// itself, a bend gives nothing for nothing, and what ends a flight ends it too.
//   node tools/test/node/over.mjs [-show]
import {world,begin,fly,keys} from '../lab/rig.mjs';
const show=process.argv.includes('-show'),STEP=1/120,LOG=[['debt-=STEP;gatesPassed();','debt-=STEP;gatesPassed();craft.each?.(craft);']];
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;if(!yes||show)console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
// hands(s): the keys at second s, 0 is the moment of the press that counts.
function run({before=7,after=4,high=9,speed=0,set,hands,each}){
 const T=world({patch:LOG});begin(T,0);const c=T.craft;T.prefs.keys.over=['KeyT'];if(high<1000)T.ground=()=>5;c.p=[0,5+high,0];c.last.p=[...c.p];c.v=[0,0,speed];c.speed=speed;set?.(T,c);T.events.length=0;
 const rows=[];let t=0;c.each=c=>{t+=STEP;const f=T.nose(c.yaw,c.pitch,0)[2],v=c.v;rows.push({s:t-before,v:c.speed,along:v[0]*f[0]+v[1]*f[1]+v[2]*f[2],over:c.over,wind:c.wind,punch:c.punch,phase:c.burst.phase,fire:[...c.burst.fire],burns:[...c.burst.burns],white:[...T.drive.over],yaw:c.yaw,energy:c.energy})};
 while(t<before+after-1e-9&&!c.down){keys(T,...hands(t-before).filter(Boolean));each?.(T,c,t-before);T.tick(STEP+1e-9)}
 for(let i=1;i<rows.length;i++)rows[i].g=(rows[i].along-rows[i-1].along)/STEP/9.81;rows[0].g=0;
 const past=(a,b)=>rows.filter(r=>r.s>=a&&r.s<b),most=(a,b)=>past(a,b).reduce((x,y)=>y.g>x.g?y:x),least=(a,b)=>past(a,b).reduce((x,y)=>y.g<x.g?y:x),at=s=>rows.find(r=>r.s>=s)||rows.at(-1);
 let step=0;for(let i=2;i<rows.length;i++)step=Math.max(step,Math.abs(rows[i].g-rows[i-1].g));
 return {T,c,rows,past,most,least,at,step,said:T.events.filter(e=>e.type==='over').map(e=>e.step+(e.again?' again':'')+(e.spent?' spent':'')),lit:T.events.filter(e=>e.type==='white'&&e.on).map(e=>e.t),t0:T.events.find(e=>e.step==='light')?.t};
}
const two=s=>s>=-.18&&s<-.09||s>=0,boost=run({hands:s=>['KeyW',s>=0&&'ShiftLeft']}),dry=run({hands:s=>['KeyW',two(s)&&'ShiftLeft']}),up=run({before:9,hands:s=>['KeyW',(s<-.36||two(s))&&'ShiftLeft']}),own=run({hands:s=>['KeyW',s>=0&&'KeyT']});
for(const [name,r] of [['dry thrust, two presses',dry],['boost, two presses',up],['a key of its own',own]]){
 const m=r.most(0,4),l=r.at(.165);
 ok(name+': in the breath the push is gone',l.g<=.5&&r.most(0,.1).g<12,l.g.toFixed(1)+' g just before the blow');
 ok(name+': the blow is the greatest push, soon after it is lit',m.s>.17&&m.s<.34&&m.g>3*boost.most(0,3).g,m.g.toFixed(1)+' g at '+m.s.toFixed(3)+' s, boost alone '+boost.most(0,3).g.toFixed(1));
 ok(name+': and more every moment for a second',r.at(1.2).v-r.at(.25).v>170,r.at(.25).v.toFixed(0)+' to '+r.at(1.2).v.toFixed(0)+' m/s');
 ok(name+': no push steps',r.step<16,'at most '+r.step.toFixed(1)+' g from one step to the next');
}
ok('two presses out of boost cost hardly any speed',up.at(-.4).v-up.at(0).v<20,(up.at(-.4).v-up.at(0).v).toFixed(1)+' m/s');
{const r=run({after:9,hands:s=>['KeyW',s>=0&&'KeyT']}),b=run({after:9,hands:s=>['KeyW',s>=0&&'ShiftLeft']}),q=r.at(8).v/b.at(8).v;ok('low down it is 1.6 times as fast as boost',q>1.56&&q<1.64,q.toFixed(3))}
{const [b,d]=['ShiftLeft','KeyT'].map(k=>run({before:1,after:9,high:3e5,speed:60000,hands:s=>['KeyW',s>=0&&k]}).at(8).v);ok('far out at least twice as fast',d/b>1.9,(b/1000).toFixed(0)+' and '+(d/1000).toFixed(0)+' km/s')}
// Four engines, each by itself.
{const o=own,l=o.lit.map(t=>t-o.t0).sort((a,b)=>a-b);ok('the four light one after the other, within a twentieth of a second',l.length===4&&l[3]-l[0]<.062&&l[3]-l[0]>.02,l.map(x=>(1000*x).toFixed(0)).join(' ')+' ms after the blow')}
{const r=run({before:20,after:6,hands:s=>['KeyW',s>=-11&&'KeyT',s>=-1&&'ShiftLeft']}),off=r.T.events.filter(e=>e.type==='white'&&!e.on&&e.t>r.T.events.find(x=>x.step==='end').t-.02).map(e=>e.t);
 ok('used up: they go out one after the other',Math.max(...off)-Math.min(...off)>.25,((Math.max(...off)-Math.min(...off))*1000).toFixed(0)+' ms');ok('and boost goes on as if nothing had been',Math.abs(r.at(5.9).v-boost.at(3.9).v)<6&&r.said.join()==='wind,light,low,end spent,open'||r.said.join()==='wind,light,low,end spent',r.at(5.9).v.toFixed(0)+' m/s, '+r.said.join(' '))}
const hurtTo=E=>(T,c,s)=>{T.hurt.engines=[...E]};
{const r=run({after:8,hands:s=>['KeyW',s>=0&&'KeyT'],each:hurtTo([1,1,.55,1])}),w=r.past(.3,8),out=w.filter(x=>!x.fire[2]).length/w.length;ok('an ill engine lights later, drops out and comes back',r.rows.find(x=>x.fire[2]).s-r.rows.find(x=>x.fire[1]).s>.02&&out>.03&&out<.6,(100*out).toFixed(0)+' % of the time it is out')}
{const one=[],all=[[1,1,1,1],[1,0,1,1],[1,0,1,0],[0,0,0,1]];for(const E of all){const r=run({after:5,hands:s=>['KeyW',s>=0&&'KeyT'],each:hurtTo(E)});one.push(r);ok('what is dead gives nothing: '+E.join(''),r.rows.every(x=>E.every((e,i)=>e||!x.fire[i]&&x.burns[i]<.01)));ok('and the blow is felt',r.most(0,3).g>30,r.most(0,3).g.toFixed(0)+' g')}
 ok('the fewer burn, the longer it lasts',one[3].at(4).energy>one[0].at(4).energy+8,one.map(r=>r.at(4).energy.toFixed(0)).join(' '))}
// Boost knows nothing of the charge.
{const [a,b,d]=[100,0,7].map(e=>run({after:6,set:(T,c)=>{c.energy=e;c.burst.locked=e===0},hands:s=>['KeyW',s>=0&&'ShiftLeft']}).rows.map(r=>r.v));ok('boost is the same with a full charge, with none and with a little',a.every((v,i)=>v===b[i]&&v===d[i]))}
{const T=world();begin(T,0);const c=T.craft;T.ground=()=>5;c.p=[0,40,0];c.last.p=[...c.p];keys(T,'KeyW','ShiftLeft');fly(T,20);const v=c.speed;fly(T,60,20);ok('a minute of boost and not a metre slower',Math.abs(c.speed-v)<1&&!T.events.some(e=>e.type==='over'),v.toFixed(1)+' and '+c.speed.toFixed(1)+' m/s')}
// A bend gives nothing for nothing.
for(const [name,k] of [['boost','ShiftLeft'],['Double Boost','KeyT']]){const v=['','KeyD'].map(d=>run({after:7,high:60,hands:s=>['KeyW',s>=0&&k,s>=2&&d]}).at(6.8).v);ok(name+' in a full bend is no faster than straight on',v[1]<v[0]+12,v.map(x=>x.toFixed(0)).join(' and ')+' m/s')}
// Whoever ends the flight ends it as well, and nobody has it light by itself in the next one.
{const tap=s=>s>=0&&s<.08||s>=.17&&s<.25,sure=(name,how)=>{const T=world();begin(T,0);const c=T.craft;T.ground=()=>5;c.p=[0,40,0];c.last.p=[...c.p];let t=0;const go=(sec,f)=>{const e=t+sec;while(t<e){keys(T,...f(t).filter(Boolean));T.tick(1/60);t+=1/60}};
  go(1.5,s=>['KeyW',tap(s)&&'ShiftLeft']);const on=c.burst.phase==='burn';T.events.length=0;how(T,c);const o=[c.over,c.wind,c.punch,c.burst.phase];go(2,()=>['KeyW']);const said=T.events.filter(e=>e.type==='over').map(e=>e.step);
  ok(name+': over at once, said, and it stays over',on&&!o[0]&&!o[1]&&!o[2]&&o[3]==='ready'&&said[0]==='end'&&!said.includes('light')&&!said.includes('wind')&&c.over===0,on+' '+o.join(' ')+' '+said.join(' '))};
 sure('a new flight',T=>T.restart(null,0,T.places[1]));sure('another place',(T,c)=>T.placeCraft([500,60,500],1));sure('a crash',(T,c)=>T.crash(c,200))}
// Near the hole: twice the force of boost, a blow of its own, and a way out from where boost alone has none.
{const flight=(r,fall,k,secs)=>{const T=world();begin(T,0);T.prefs.keys.over=['KeyT'];T.abyssAt({r,h:.4,phi:1.2});const A=T.abyss,c=T.craft,l=Math.hypot(...A.S.p);T.abyssAt({r,h:.4,phi:1.2,way:A.S.p.map(x=>-x/l*fall)});let t=0,most=0,at=0,late=0;
  const out=()=>{const w=T.fromDisk(A.S.p.map(x=>x/Math.hypot(...A.S.p)),c.p[0],c.p[2]);let d=Math.atan2(w[0],w[2])-c.yaw;d-=2*Math.PI*Math.round(d/2/Math.PI);return [d,Math.asin(Math.max(-1,Math.min(1,w[1])))]};
  {const [d,p]=out();c.yaw+=d;c.aimYaw=c.yaw;c.pitch=c.aimPitch=p}
  while(t<secs&&!A.gone&&!T.hurt.dead&&A.r<2.4){keys(T,'KeyW',k);const [d,p]=out();c.aimYaw=c.yaw+d;c.aimPitch=p;T.tick(1/60);t+=1/60;const f=Math.hypot(...A.push)/T.FORCE;if(f>most){most=f;at=t}if(t>1&&t<1.1)late=f}return {out:A.r>=2.4,r:A.r,t,most,at,late}};
 const b=flight(.63,.5,'ShiftLeft',20),d=flight(.63,.5,'KeyT',20);ok('from a fall at 0.63 boost no longer comes out and Double Boost does',!b.out&&d.out,b.r.toFixed(2)+' and '+d.r.toFixed(2)+' after '+d.t.toFixed(1)+' s');
 ok('it pushes twice as hard as boost, and the blow twice as hard again',b.most<2.1&&d.late>3.7&&d.late<4.6&&d.most>7&&d.at>.17&&d.at<.35,'boost '+b.most.toFixed(1)+', Double Boost '+d.late.toFixed(1)+', the blow '+d.most.toFixed(1)+' times the dry thrust at '+d.at.toFixed(2)+' s')}
// Close over water or ground the jets have something to push against.
{const blow=h=>{const T=world();begin(T,0);const c=T.craft;T.ground=()=>5;T.prefs.keys.over=['KeyT'];c.p=[0,5+h,0];c.last.p=[...c.p];c.v=[0,0,180];c.speed=180;c.fresh=9;let was=0,most=0;fly(T,4,120,t=>{c.aimPitch=0;keys(T,'KeyW',t>3&&'ShiftLeft',t>3&&'KeyT');if(t>3)most=Math.max(most,(c.speed-was)*120/9.81);was=c.speed});return most},a=blow(4),b=blow(60);
 ok('low over water or ground the blow is a fifth harder than higher up',a>1.12*b&&a<1.35*b,a.toFixed(0)+' g and '+b.toFixed(0))}
// Two presses with the engines cold: they start, and it lights as soon as they run. Nothing is refused.
{const T=world();begin(T,0);const c=T.craft;T.ground=()=>5;c.p=[0,5+T.shape.stand,0];c.last.p=[...c.p];c.v=[0,0,0];T.chill();c.still=60;keys(T);fly(T,3,60);T.events.length=0;const t0=T.clockNow;fly(T,3,60,t=>keys(T,'KeyW',(t<.09||t>=.18)&&'ShiftLeft'));
 const o=T.events.filter(e=>e.type==='over'),l=o.find(e=>e.step==='light');ok('from cold engines two presses are enough, and nobody is told no',!o.some(e=>e.step==='no')&&l&&c.over>.99,o.map(e=>e.step).join(' ')+', '+Math.round(c.speed)+' m/s after 3 s')}
// A wall that throws it round puts the white fire out and keeps the charge. Boost goes on, and only a new press lights it again.
for(const own of [false,true]){const T=world();begin(T,0);const c=T.craft;T.prefs.keys.over=['KeyT'];T.ground=()=>5;c.p=[0,900,0];c.last.p=[...c.p];c.v=[0,0,300];c.speed=300;c.fresh=9;const k=own?'KeyT':'ShiftLeft';let t=0;
 fly(T,1.2,120,()=>{c.aimPitch=0;keys(T,'KeyW',(own||t<.09||t>=.18)&&k);t+=1/120});const burned=c.burst.phase,e=c.energy;T.ground=(x,z)=>z>c.p[2]+6?1e4:5;T.events.length=0;const z=c.p[2]+30;T.ground=(x,Z)=>Z>z?900+Math.min(400,(Z-z)*1.2):5;
 fly(T,.25,120,()=>{c.aimPitch=0;keys(T,'KeyW',k)});const hit=T.events.find(q=>q.type==='hit'),end=T.events.find(q=>q.type==='over'&&q.step==='end');T.ground=()=>5;if(!c.down)fly(T,.5,120,()=>{keys(T,'KeyW',k)});
 ok('a hard strike puts the white fire out, '+(own?'its own key held':'the double press held'),burned==='burn'&&hit?.force>55&&end?.hit&&!T.events.some(q=>q.step==='light')&&(c.down||c.boost>.9)&&c.energy>e-6,'strike '+Math.round(hit?.force)+', charge '+e.toFixed(0)+' and '+c.energy.toFixed(0)+', boost '+c.boost.toFixed(2)+', over '+c.over.toFixed(2)+(c.down?', lost':''))}
// What others read as the push means the same at every height: boost stays under 4, the blow stands out.
{const most=(y,v,k)=>{const T=world();begin(T,0);const c=T.craft;T.ground=()=>5;T.prefs.keys.over=['KeyT'];c.p=[0,y,0];c.last.p=[...c.p];c.v=[0,0,v];c.speed=v;c.fresh=9;let m=0;fly(T,8,120,t=>{c.aimPitch=0;keys(T,'KeyW',t>6&&k);if(t>6)m=Math.max(m,c.accel)});return m},o=[[30,180],[12000,300],[3e5,2e4]].map(([y,v])=>[most(y,v,'ShiftLeft'),most(y,v,'KeyT')]);
 ok('the push as others read it: boost under 4 and the blow over 6, in the valley, 12 km up and in orbit',o.every(([a,b])=>a<4.2&&b>5.8&&b<=10.01),o.map(q=>q.map(x=>x.toFixed(1)).join(' and ')).join(', '))}
// Ten minutes of nothing but wishing for it: what share of the time it burns, and how long there is none after it was used up. Ill engines hold less of it.
{const {overStep,LASTS}=world(),long=(lasts,most=100,health)=>{const c={energy:most,over:0,wind:0,punch:0};let on=0,end=null,wait=0;for(let t=0;t<600;t+=1/120){if(overStep(c,1/120,{want:!c.burst?.locked,can:true,lasts,most,health},e=>{if(e.step==='end')end=t;if(e.step==='light'&&end!==null)wait=Math.max(wait,t-end)})==='burn')on+=1/6/120}return [on,wait]},near=([on,wait],a,b)=>on>a&&on<b&&wait<5.8;
 const [low,thin,space,hole]=['low','thin','space','hole'].map(k=>long(LASTS[k])),say=[low,thin,space,hole].map(x=>x[0].toFixed(0)).join(', ');
 ok('of ten minutes it burns 39 % low, 46 in thin air, 56 in space, 48 at the hole',near(low,36,42)&&near(thin,43,49)&&near(space,53,59)&&near(hole,45,51),say+' %');
 ok('and nobody waits longer than 5.8 s for the next one',Math.max(low[1],thin[1],space[1],hole[1])<5.8,low[1].toFixed(2)+' s')}
console.log(bad?bad+' not right':'all right');process.exit(bad?1:0);

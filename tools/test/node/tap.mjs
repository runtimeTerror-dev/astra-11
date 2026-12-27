// Two boosts on one key, sticks with a rest in the middle, and the charge of Double Boost: the pure parts of the controls (fly/hands.js, fly/boost.js).
//   node tools/test/node/tap.mjs [-show]
import {world,begin} from '../lab/rig.mjs';
const H=world({}),B=H,{input,prefs}=H,show=process.argv.includes('-show');
let bad=0;const right=(what,is,want)=>{const ok=JSON.stringify(is)===JSON.stringify(want);if(!ok)bad++;if(!ok||show)console.log((ok?'      ':'WRONG ')+what+': '+JSON.stringify(is)+(ok?'':', should be '+JSON.stringify(want)))};
// A line of what a finger does: [second, 'down' or 'up'], and what is wanted then at the moments asked for.
function finger(moves,asks,key='ShiftLeft'){
 H.letGo();input.keys.clear();const out=[],l=[...moves.map(m=>[m[0],0,m[1]]),...asks.map(t=>[t,1])].sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
 for(const [t,ask,what] of l)if(ask){H.handsAt(10+t);out.push(H.controls().boost)}else{if(what==='down')input.keys.add(key);else input.keys.delete(key);H.handsAt(10+t)}return out;
}
right('one press, held: boost at once and until it is let go',finger([[0,'down'],[1,'up']],[.001,.5,.99,1.01,2]),[1,1,1,0,0]);
right('held for long and pressed anew: boost again, nothing more',finger([[0,'down'],[1,'up'],[1.1,'down'],[2,'up']],[.5,1.05,1.2,2.1]),[1,0,1,0]);
right('two presses, the second held: Double Boost until it is let go',finger([[0,'down'],[.09,'up'],[.2,'down'],[3,'up']],[.05,.15,.21,1,2.9,3.1]),[1,0,2,2,2,0]);
right('two short presses: Double Boost goes on by itself, one more press ends it and is boost',finger([[0,'down'],[.08,'up'],[.18,'down'],[.27,'up'],[2,'down'],[2.4,'up']],[.2,.5,1.9,2.1,2.5]),[2,2,2,1,0]);
const W=prefs.pad.tap;right('a slow double press: what counts is the time from letting go',finger([[0,'down'],[.2,'up'],[.2+W-.01,'down'],[2,'up']],[.1,.3,.2+W,1.9,2.1]),[1,0,2,2,0]);
right('two presses too far apart: boost twice',finger([[0,'down'],[.1,'up'],[.1+W+.02,'down'],[.9,'up']],[.05,.2,.42,1]),[1,0,1,0]);
right('the rule by itself: a tap and soon again. Held too long, too late, a contact that let go',[H.twoPresses(0,.08,.2),H.twoPresses(0,.21,.21+W-.01),H.twoPresses(0,.24,.3),H.twoPresses(0,.1,.1+W+.01),H.twoPresses(0,.1,.12)],[true,true,false,false,false]);
right('looked at 25 times a second only: seen up is let go of',[H.twoPresses(0,.04,.08,.028,.028),H.twoPresses(0,.2,.2+W+.02,.028,.028)],[true,true]);
right('five quick presses: on, and the ones after the second mean the same',finger([[0,'down'],[.06,'up'],[.12,'down'],[.18,'up'],[.24,'down'],[.3,'up'],[.36,'down'],[.42,'up'],[.48,'down'],[.54,'up']],[.13,.2,.25,.31,.37,.6,3]),[2,2,2,2,2,2,2]);
right('a third press that is held takes it into the hand: it ends when he lets go',finger([[0,'down'],[.08,'up'],[.18,'down'],[.27,'up'],[.4,'down'],[2,'up']],[.3,.5,1.9,2.1]),[2,2,2,0]);
right('one that runs, asked for twice again: boost for a moment, then on',finger([[0,'down'],[.08,'up'],[.18,'down'],[.27,'up'],[3,'down'],[3.07,'up'],[3.18,'down'],[3.26,'up']],[2,3.03,3.1,3.2,4]),[2,1,0,2,2]);
right('a contact that lets go for some milliseconds: still one press',finger([[0,'down'],[1,'up'],[1.012,'down'],[1.1,'up'],[1.125,'down'],[2,'up']],[.5,1.005,1.05,1.11,1.2,1.9,2.05]),[1,0,1,0,1,1,0]);
right('the same while Double Boost is held: it never leaves',finger([[0,'down'],[.08,'up'],[.18,'down'],[1,'up'],[1.02,'down'],[2,'up']],[.2,1.01,1.03,1.9,2.05]),[2,2,2,2,0]);
right('the first press longer than a tap: no second one',finger([[0,'down'],[.24,'up'],[.3,'down'],[.7,'up']],[.1,.31]),[1,1]);
// Every key and button by itself.
{const two=(hold,tap)=>{H.letGo();input.keys.clear();input.left=false;hand_.down.clear();const set=(k,on)=>{if(k==='Mouse0')input.left=on;else if(k==='LB')on?hand_.down.add('boost'):hand_.down.delete('boost');else on?input.keys.add(k):input.keys.delete(k)},o=[];
  for(const [t,k,on] of [[0,hold,1],[1,tap,1],[1.08,tap,0],[1.2,tap,1],[1.3,tap,0],[2,tap,1],[2.1,tap,0],[3,hold,0]]){set(k,on);H.handsAt(5+t);H.handsAt(5+t+.05);o.push(H.controls().boost)}return o},hand_=H.hand;
 for(const [a,b] of [['Mouse0','ShiftLeft'],['ShiftLeft','LB'],['LB','ShiftLeft'],['ShiftLeft','Mouse0']])right('boost held with '+a+', '+b+' pressed twice: Double Boost, once more ends it, and boost stays with the one that holds it',two(a,b),[1,1,1,2,2,1,1,0]);
 right('one press here and one there: none',(()=>{H.letGo();input.keys.clear();const o=[];for(const [t,k,on] of [[0,'ShiftLeft',1],[.08,'ShiftLeft',0],[.2,'ShiftRight',1]]){on?input.keys.add(k):input.keys.delete(k);H.handsAt(5+t);o.push(H.controls().boost)}input.keys.clear();return o})(),[1,0,1])}
{const all=[];H.letGo();input.keys.clear();for(let i=0;i<40;i++){input.keys.add('ShiftLeft');H.handsAt(20+i*.033)}all.push(H.controls().boost);input.keys.clear();H.handsAt(22);all.push(H.controls().boost);right('a key that is held and asked for again and again: boost',all,[1,0])}
{H.letGo();input.keys.clear();const all=[];input.keys.add('ShiftLeft');H.handsAt(1);input.left=true;H.handsAt(1.1);all.push(H.controls().boost);input.keys.clear();H.handsAt(1.15);all.push(H.controls().boost);input.left=false;H.handsAt(1.2);all.push(H.controls().boost);right('key and mouse button together are one press',all,[1,1,0])}
{prefs.pad.over='hold';right('chosen so: it ends with the key, even after a short press',finger([[0,'down'],[.08,'up'],[.18,'down'],[.27,'up']],[.2,.32]),[2,0]);prefs.pad.over='auto'}
// What its own key has lit a press of boost leaves alone. Two presses take it over, and then one ends it.
{prefs.keys.over=['KeyT'];H.letGo();input.keys.clear();const o=[];for(const [t,k,on] of [[0,'ShiftLeft',1],[.5,'KeyT',1],[.6,'KeyT',0],[1.5,'ShiftLeft',0],[2,'ShiftLeft',1],[2.08,'ShiftLeft',0],[4,'KeyT',1],[4.1,'KeyT',0],[5,'KeyT',1],[5.1,'KeyT',0],[7,'ShiftLeft',1],[7.08,'ShiftLeft',0],[7.2,'ShiftLeft',1],[7.3,'ShiftLeft',0],[9,'ShiftLeft',1]]){on?input.keys.add(k):input.keys.delete(k);H.handsAt(5+t);H.handsAt(5+t+.05);o.push(H.controls().boost)}
 right('a key of its own beside boost: boost held or pressed leaves it burning, it ends it itself',o,[1,2,2,2,2,2,1,0,2,2,2,2,2,2,1]);input.keys.clear();delete prefs.keys.over}
{prefs.keys.over=['KeyT'];right('a key of its own, held',finger([[0,'down'],[1,'up']],[.01,.9,1.1],'KeyT'),[2,2,0]);right('a key of its own, tapped, and tapped again',finger([[0,'down'],[.1,'up'],[1,'down'],[1.1,'up']],[.05,.5,1.05,1.2],'KeyT'),[2,2,1,0]);delete prefs.keys.over}
// The accelerator: who only tapped it and lets that go wants no more of it. Who never held it keeps it.
{const run=(gas,off)=>{H.letGo();input.keys.clear();const all=[];if(gas)input.keys.add('KeyW');for(let i=0;i<300;i++){const t=30+i/100;if(i===10||i===28)input.keys.add('ShiftLeft');if(i===18||i===36)input.keys.delete('ShiftLeft');if(i===200&&off)input.keys.delete('KeyW');H.handsAt(t);const b=H.controls().boost;if([12,50,199,205,230].includes(i))all.push(b)}return all};
 right('tapped, and the accelerator let go: it ends',run(true,true),[1,2,2,2,0]);right('tapped, and the accelerator held on: it goes on',run(true,false),[1,2,2,2,2]);right('tapped without the accelerator: it goes on',run(false,false),[1,2,2,2,2])}
{H.letGo();input.keys.clear();input.keys.add('ShiftLeft');H.handsAt(1);input.keys.clear();H.handsAt(1.05);input.keys.add('ShiftLeft');H.handsAt(1.15);const a=[H.controls().boost];H.overDone();a.push(H.controls().boost);input.keys.clear();H.handsAt(3);a.push(H.controls().boost);right('used up while it is held: boost goes on',a,[2,1,0])}
// Where keys and buttons lie
{const P=prefs,show_=()=>[H.keysOf('boost').join(),H.keysOf('go').join()];right('a key that lies elsewhere: they change places',[H.setKey('boost','KeyW'),...show_()],[{ok:true,swap:'go',to:'ShiftLeft'},'KeyW,Mouse0','ShiftLeft,ArrowUp']);
 right('and back: nothing is left in the settings, the right Shift comes with the left one',[H.setKey('go','KeyW'),...show_(),Object.keys(P.keys).join()],[{ok:true,swap:'boost',to:'ShiftLeft'},'ShiftLeft,ShiftRight,Mouse0','KeyW,ArrowUp','']);
 right('X taken from the drift and given back: Ctrl stays where it is, and Double Boost does not get it',[H.setKey('over','KeyX'),H.keysOf('sink').join(),H.setKey('sink','KeyX'),H.keysOf('sink').join(),H.keysOf('over').join()],[{ok:true,swap:'sink'},'ControlLeft,ControlRight,Mouse2',{ok:true,swap:'over',lost:true},'KeyX,ControlLeft,ControlRight,Mouse2','']);H.clearMap('keys');
 right('as delivered',[Object.keys(P.keys).length,...show_()],[0,'ShiftLeft,ShiftRight,Mouse0','KeyW,ArrowUp']);
 right('no old place to give: the other has none any more',[H.setKey('over','KeyG'),H.keysOf('course').join()],[{ok:true,swap:'course',lost:true},'']);H.clearMap('keys');
 right('Esc, F5, Windows, Alt, Ctrl are refused with a reason',['Escape','F5','F11','F12','MetaLeft','AltLeft','ControlLeft'].map(c=>{const r=H.setKey('boost',c);return !r.ok&&r.why.length>10}),Array(7).fill(true));right('and the pause stays',H.setKey('pause','KeyP').ok,false);
 right('a paddle, a button that is taken',[H.setPad('over',19),H.setPad('over',0),H.padOf('over').join(),H.padOf('lift').join()],[{ok:true,swap:''},{ok:true,swap:'lift',to:19},'0','19']);right('Menu is refused',[H.setPad('over',9).ok,H.setPad('pause',3).ok],[false,false]);H.clearMap('pad');right('buttons as delivered',[H.padOf('over').join(),H.padOf('lift').join()],['5','0']);
 // However often somebody moves them about: every key does one thing at most, and none that was there gets lost but where it is said.
 let twice=0,gone=0;let s=7;const R=n=>(s=s*16807%2147483647)%n,ids=H.ACTIONS.map(a=>a.id),codes=[...new Set([...Object.values(H.KEYS).flat(),'KeyT','KeyY','Digit1'])].filter(c=>c!=='Escape'&&!/^Control/.test(c));
 for(let i=0;i<4000;i++){const id=ids[R(ids.length)],code=codes[R(codes.length)],r=H.setKey(id,code);if(r.ok&&H.keysOf(id)[0]!==code)gone++;if(r.ok&&r.swap&&!r.lost&&!H.keysOf(r.swap).length)gone++;const n=H.setPad(id,R(20));if(n.ok&&H.padOf(id).length!==1)gone++;
  const all=ids.flatMap(k=>H.keysOf(k)),but=ids.flatMap(k=>H.padOf(k));if(new Set(all).size!==all.length||new Set(but).size!==but.length)twice++;if(!H.padOf('pause').includes(9)||!H.keysOf('pause').includes('Escape'))gone++}
 right('four thousand moves: nothing lies twice, nothing is lost unsaid',[twice,gone],[0,0]);H.clearMap();
 right('sticks: a job goes to another way, and the two change places',[H.setStick('steer',2),H.stickOf('steer'),H.stickOf('roll')],[{ok:true,swap:'roll'},2,0]);H.clearMap('pad');H.swapSticks();right('both sticks swapped',['steer','nose','roll','tilt'].map(H.stickOf),[2,3,0,1]);H.clearMap('pad')}
// Sticks
const r=x=>+x.toFixed(3);
right('a stick within its rest gives nothing',H.ring(.07,-.06,.1,.96),[0,0]);
{const [x,y]=H.ring(.1001,0,.1,.96);right('and begins at nought, without a step',[x<.001,y],[true,0])}
right('all the way out is all of it, in the corners as well',[H.ring(.97,0,.1,.96),H.ring(.72,.72,.1,.96)].map(v=>r(Math.hypot(...v))),[1,1]);
right('a gentle middle leaves the ends where they are',[0,.5,1,-1].map(x=>r(H.curve(x,.45))),[0,.331,1,-1]);
right('who rolls does not look up',H.cross(.9,.3,.12,.96).map(r),[.929,0]);right('nor the other way round',H.cross(.2,-.8,.12,.96).map(r),[0,-.81]);
right('a trigger',[0,.03,.5,.95,1].map(v=>r(H.pull(v,.04,.95))),[0,0,.505,1,1]);
// The charge
function burn(want,secs,{lasts=B.LASTS.low,dt=1/120,c={energy:100,over:0,wind:0,punch:0},most=100,can=true}={}){const said=[];let used=0;for(let t=0;t<secs-1e-9;t+=dt){const p=B.overStep(c,dt,{want:want(t,c),can,most,lasts},e=>said.push([r(t),e.step+(e.again?' again':'')+(e.spent?' spent':'')]));if(p==='burn')used+=dt}return {c,said,used:+used.toFixed(2)}}
{const {said,used,c}=burn(()=>true,14);right('a full charge',[said.map(s=>s[1]),Math.abs(used-B.LASTS.low)<.05],[['wind','light','low','end spent'],true]);right('the blow comes after the breath',Math.abs(said[1][0]-B.WIND)<.02,true)}
{let off=false;const {said,c}=burn((t)=>t<12,40);right('and it comes back by itself: enough, then all of it',said.map(s=>s[1]),['wind','light','low','end spent','open','full']);right('full again after so many seconds',said.at(-1)[0]-said[3][0]>12&&said.at(-1)[0]-said[3][0]<20,true)}
{const {said}=burn(t=>t<.02,3);right('a wish that is gone before the blow still gives it, for half a second',said.map(s=>s[1]),['wind','light','end']);right('not longer',said[2][0]<B.WIND+B.LEAST+.05,true)}
{const {said}=burn(t=>t<1||t>1.4&&t<2,4);right('let go and asked for at once: it catches without a new breath',said.map(s=>s[1]),['wind','light','end','light again','end'])}
{const {said}=burn(t=>t>.5,1,{c:{energy:5,over:0,wind:0,punch:0}});right('hardly any charge: said once, and nothing burns',said.map(s=>s[1]),['no'])}
{const {said}=burn(()=>true,1,{can:false});right('no engine',said.map(s=>s[1]),['no'])}
{const a=burn(()=>true,5,{dt:1/120}).c,b=burn(()=>true,5,{dt:1/40}).c;right('the same with fewer steps',Math.abs(a.energy-b.energy)<1.5&&Math.abs(a.over-b.over)<.02,true)}
// In the air: two presses when there is none. That is boost for as long as the key is down, and nothing lights by itself seconds later when the charge has come back.
{const flight=(until,set)=>{const T=world();begin(T,0);const c=T.craft;T.ground=()=>5;c.p=[0,400,0];c.last.p=[...c.p];c.energy=1;let t=0,most=0;const o=[];
  while(t<10){T.input.keys.clear();T.input.keys.add('KeyW');if(t>=1&&t<1.08||t>=1.18&&t<until)T.input.keys.add('ShiftLeft');if(t<1)(c.burst||{}).locked=true;set?.(T,t);T.tick(1/60);t+=1/60;if(t>until+1.2)most=Math.max(most,c.boost);if(o.length<3&&t>[1.22,1.6,8.9][o.length])o.push(T.controls().boost)}
  return [o,most<.05,T.events.filter(e=>e.type==='over'&&e.step!=='open'&&e.step!=='full').map(e=>e.step)]};
 right('the charge is used up, tapped twice and let go: said once, no boost without a finger, and nothing lights later',flight(1.26),[[1,0,0],true,['no']]);
 right('the same with the second press held: boost until it is let go, although the charge comes back',flight(8),[[1,1,0],true,['no']]);
 right('no engine for a while: the same',flight(1.26,(T,t)=>{T.hurt.engines=t<3?[0,0,0,0]:[1,1,1,1];T.craft.energy=100;if(T.craft.burst)T.craft.burst.locked=false}),[[1,0,0],true,['no']])}
console.log(bad?bad+' not right':'all right');process.exit(bad?1:0);

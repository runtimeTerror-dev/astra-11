// The controller: what the browser knows of it becomes what fly/hands.js understands. Read once at the head of every picture, and every few
// milliseconds between two of them, so no short press gets lost. A reading leaves nothing behind for the collector.
import {now} from '../base/clock.js';
import {prefs,savePrefs} from '../base/prefs.js';
import {course,courses} from '../fly/course.js';
import {ACTIONS,ask,coming,doesPad,hand,handsAt,letGo,letPad,padOf,pull,sticks} from '../fly/hands.js';
import {view} from '../fly/state.js';
import {active,flyFrom,saving} from '../page/observatory.js';
import {tell} from '../render/pace.js';
import {sound} from '../sound/sound.js';
import {enter,exit,pause,paused,state} from './flight.js';
import {act} from './input.js';
import {menuPad} from './pages.js';
import {padPage} from './padpage.js';
import {tale} from './tale.js';
import {taleAct} from './story.js';

// raw: the browser's own object, value: of every button 0 to 1, axes: of the sticks as they come, at: seconds of the page when it was read last,
// awake: it is in somebody's hands, known: its layout is one the browser knows
export const pad={on:false,id:'',index:-1,raw:null,value:[],axes:[0,0,0,0],lost:false,awake:false,known:true,at:-9};
const held=new Set(),stale=new Set(); // stale: held since before it meant something, so it means nothing until it is let go
const PRESSED=.5,LET=.35,ONCE=new Set(ACTIONS.filter(a=>a.once).map(a=>a.id)),HELD=ACTIONS.filter(a=>!a.once&&!a.slide).map(a=>a.id);
const flying=()=>state==='fly'&&!paused&&!view.leaving;
const touched=p=>{for(const b of p.buttons)if(b.pressed||b.value>.5)return true;for(let i=0;i<4;i++){const a=Math.abs(p.axes[i]||0);if(a>.6&&a<1.01)return true}return false};
// Of several the one that is in somebody's hands. What has no layout that is known counts only where nothing else is there.
function pick(t){
 let l=null;try{l=navigator.getGamepads?.()}catch{}if(!l)return null;
 let mine=null,first=null,used=null,known=false,there=false;
 for(let i=0;i<l.length;i++)if(l[i]?.connected&&l[i].mapping==='standard')known=true;
 for(let i=0;i<l.length;i++){
  const p=l[i];if(!p?.connected){busy_[i]=false;continue}const is=touched(p),begun=is&&!busy_[i];busy_[i]=is;const same=p.index===pad.index&&p.id===pad.id;there||=same;if(known&&p.mapping!=='standard')continue;
  first||=p;if(same)mine=p;else if(begun)used=p;
 }
 // The one that was in the hands is gone: that is said first, before another takes over. And another only takes over when somebody lays hand on it: one that lies on its stick does not.
 if(pad.on&&!there)return null;return mine&&!(used&&t-stirred>.6)?mine:used||first;
}
const busy_=[]; // of each controller: whether something on it was held when it was looked at last

// ---- Which device the hands are on -------------------------------------------------------------------------------------------
// What the screen says to press follows hand.by. Both may be used at once and both fly; then the words stay as they are, and they never change
// more often than somebody can move his hands from one to the other.
const DWELL=.35;let padAt=-9,keysAt=-9;
function turnTo(what){if(hand.by===what)return;hand.by=what;document.body.classList.toggle('pad',what==='pad')}
// Somebody has pressed a key or moved the mouse. flies: with that he flies. A controller that has not stirred by a hair for longer than any hand can hold it
// lies on the table then, and if it lies on a stick it has nothing more to say until somebody takes it up. But a button that is down and a trigger that is pulled
// are a finger, however still it is: a knock on the desk that moves the mouse must not take the thrust away.
export function by(what,flies=true){
 const t=now()/1000;if(what==='pad'){padAt=t;if(t-keysAt>DWELL)turnTo('pad');return}
 keysAt=t;if(pad.awake&&flies&&!finger()&&t-stirred>(end_()?8:3))sleep(t);if(t-padAt>DWELL)turnTo('keys');
}
const mark=new Float64Array(6),lies=new Float64Array(6),c=[0,0,0,0],finger=()=>{for(const i of held)if(!stale.has(i))return true;return at_(4)>.06||at_(5)>.06}; // of the four ways and the two triggers: where they were when they last stirred, and where they lie while nobody holds it
const STIR=.02,WAKES=.12;let stirred=-9;
const at_=i=>i<4?pad.axes[i]:pad.value[i+2]||0,end_=()=>Math.max(Math.hypot(c[0],c[1]),Math.hypot(c[2],c[3]),at_(4),at_(5))>.93; // against its end a thumb holds still for long
function sleep(t){pad.awake=false;padAt=-9;for(let i=0;i<6;i++)lies[i]=at_(i);for(const i of held)stale.add(i);letPad();handsAt(t)}
function wake(){if(!pad.awake){pad.awake=true;stirred=now()/1000}}

// ---- The middle of the sticks ---------------------------------------------------------------------------------------------------
// No stick comes back to the same place, and an old one lies aside of nought. Where it comes to rest after it has sprung back from afar is its middle, up to MOST. A
// thumb that holds a slight bend looks much the same, but it has never let go: so without such a spring nothing is learnt.
const MOST=.15,FAR=.17,low=new Float64Array(4),high=new Float64Array(4),sum=new Float64Array(4),rests=[0,1].map(()=>({free:false,far:-9,sprang:-9,seen:0,began:-9}));let learnt=false,measure=null;
const middle=i=>prefs.pad.centre?.[i]||0,even=(x,m)=>{const d=x-m;return d>0?d/(1-m):d/(1+m)};
function freshOf(k,t){const r=rests[k];r.seen=0;r.began=t;for(let i=2*k;i<2*k+2;i++){low[i]=9;high[i]=-9;sum[i]=0}}
function fresh(t){freshOf(0,t);freshOf(1,t)}
function restingAt(t){
 let wide=0,far=0,since=-9;
 for(let k=0;k<2;k++){
  const r=rests[k],i=2*k,l=Math.hypot(pad.axes[i],pad.axes[i+1]);r.seen++;
  for(let n=i;n<i+2;n++){const a=pad.axes[n];low[n]=Math.min(low[n],a);high[n]=Math.max(high[n],a);sum[n]+=a}
  const w=Math.max(high[i]-low[i],high[i+1]-low[i+1]);wide=Math.max(wide,w);far=Math.max(far,l);since=Math.max(since,r.began);if(measure)continue;
  if(l>.5){r.far=t;r.free=false;freshOf(k,t);continue}
  if(!r.free&&l<.25&&t-r.far<.1){r.free=true;r.sprang=t;freshOf(k,t);continue}
  if(w>.05){if(t-r.sprang>.3)r.free=false;freshOf(k,t);continue}
  if(!r.free||t-r.began<.7||r.seen<20)continue;
  const x=sum[i]/r.seen,y=sum[i+1]/r.seen;if(Math.hypot(x,y)<FAR){const l=prefs.pad.centre?[...prefs.pad.centre]:[0,0,0,0];let moved=false;for(const [n,m] of [[i,x],[i+1,y]]){const o=middle(n),to=Math.max(-MOST,Math.min(MOST,m));l[n]=o+(to-o)*.5;if(Math.abs(l[n]-o)>.002)moved=true}if(moved){prefs.pad.centre=l;learnt=true}}
  freshOf(k,t);
 }
 if(!measure)return;
 if(t-measure.t<.3){fresh(t);return} // the thumb has just pressed something
 if(far>.3||wide>.12){end({ok:false,why:'A stick was moved. Let go of both and try again'});return}
 if(t-since<.8)return;end(far>.2?{ok:false,why:'A stick rests too far from its middle'}:{ok:true,why:'',rest:wide/2},.2);
}
function end(r,most){const m=measure;measure=null;if(r.ok){prefs.pad.centre=[0,1,2,3].map(i=>Math.max(-most,Math.min(most,sum[i]/rests[i>>1].seen)));savePrefs()}fresh(now()/1000);m.done(r)}
// For the menu: both sticks are let go of, a second later their middles are known. A promise of {ok, why, rest: how much they tremble}.
export function measureCentre(){
 if(!pad.on)return Promise.resolve({ok:false,why:'No controller is there. Press a button on it'});
 measure?.done({ok:false,why:'Begun anew'});return new Promise(done=>{measure={t:now()/1000,done}});
}

// ---- Buttons -------------------------------------------------------------------------------------------------------------------------
// Which actions lie on a button that is down. A trigger that gives any part of something is no button for that.
function gather(){
 hand.down.clear();if(flying())for(const i of held)if(!stale.has(i))for(const id of HELD)if(padOf(id).includes(i))hand.down.add(id);
}
// Without the focus the hands may be in another program. The first press only brings the page to the front; who presses again means it.
let front=-9;
function ours(t){if(document.hidden)return false;if(document.hasFocus())return true;const again=t-front<5;front=t;try{globalThis.focus?.()}catch{}return again||document.hasFocus()}
function down(i,t,doubt){
 if(ask.button){const f=ask.button;ask.button=null;stale.add(i);f(i);return}
 wake();by('pad');if(!ours(t)){stale.add(i);return}
 if(state==='off'){stale.add(i);if((i===0||i===9)&&flyFrom.has(active)&&!saving)enter();return}
 if(state==='load'){stale.add(i);if(i===1||i===9)exit();return}
 if(paused){stale.add(i);menuPad(i,t);return}
 if(view.leaving){stale.add(i);return}
 for(const id of doesPad(i))if(taleAct(id)){stale.add(i);return}
 for(const id of doesPad(i))if(id==='course')offers(i,t);else if(ONCE.has(id)){act(id);if(paused){stale.add(i);return}}
 gather();handsAt(t,doubt);
}
// The next course: a touch names it, HOLD seconds start it.
const HOLD=.6,offer={i:-1,t:0};
function offers(i,t){offer.i=i;offer.t=coming.at=t;coming.part=0;coming.name=courses[(course+2)%(courses.length+1)-1]?.name||'Free flight';if(!coming.drawn)tell(coming.name+'. Hold to start')}
function offered(t){
 if(offer.i<0)return;const on=held.has(offer.i)&&!stale.has(offer.i)&&flying();coming.part=on?Math.min(1,(t-offer.t)/HOLD):0;if(on)coming.at=t;
 if(!on)offer.i=-1;else if(coming.part===1){offer.i=-1;coming.name='';coming.part=0;act('course')}
}
let woke=-9;
function up(i,t,doubt){stale.delete(i);if(paused)padPage.release?.(i,1000*t);if(flying()){gather();handsAt(t,doubt)}}
// How far something is pulled that a trigger gives in parts. A button gives all of it.
function pulled(id){
 const l=padOf(id),P=prefs.pad;let m=0;for(let n=0;n<l.length;n++){const i=l[n],x=i===6||i===7?pull(pad.value[i]||0,P.slack,P.full):held.has(i)&&!stale.has(i)?1:0;if(x>m)m=x}return m;
}
export function readPad(t=now()/1000){
 const p=pick(t);if(!p){if(pad.on)gone(t);return}
 if(!pad.on||p.index!==pad.index||p.id!==pad.id)come(p,t);
 // The moment of a change is the controller's own stamp where that can be right. After a picture that took long nobody knows it better than that it lies between.
 const s=p.timestamp/1000,when=s>pad.at&&s<t?s:t,doubt=Math.max(0,when-pad.at-.012);pad.raw=p;pad.at=t;
 for(let i=0;i<p.buttons.length;i++){
  const b=p.buttons[i],x=pad.value[i]=b.value??+b,on=i===6||i===7?x>(held.has(i)?LET:PRESSED):b.pressed||x>PRESSED;
  // Pressed all the way it counts as a hand on the page for the browser, and only then sound may begin.
  if(x>.9&&sound.blocked&&t-woke>.1&&!document.hidden){woke=t;sound.start()}
  if(on!==held.has(i)){stirred=t;if(on){held.add(i);down(i,when,doubt)}else{held.delete(i);up(i,when,doubt)}}
 }
 // It may show fewer buttons all of a sudden. What was held of the others is let go of.
 if(pad.value.length>p.buttons.length){pad.value.length=p.buttons.length;for(const i of held)if(i>=p.buttons.length){held.delete(i);up(i,when)}}
 const a=pad.axes;for(let i=0;i<4;i++){a[i]=p.axes[i]||0;c[i]=even(a[i],middle(i))}
 for(let i=0;i<6;i++)if(Math.abs(at_(i)-mark[i])>(i<4?STIR:.006)){mark[i]=at_(i);stirred=t}
 restingAt(t);offered(t);
 if(ask.axis){const i=a.findIndex((x,i)=>Math.abs(x)>.7&&Math.abs(x-lies[i])>.3);if(i>=0){const f=ask.axis;ask.axis=null;f(i)}return}
 const P=prefs.pad;
 // Taken up: a trigger is pulled or a stick is moved. One that lies askew does not move.
 if(!pad.awake){
  for(let k=0;k<2;k++)if(Math.hypot(c[2*k],c[2*k+1])>(k?P.dead2:P.dead)+.05&&Math.hypot(a[2*k]-lies[2*k],a[2*k+1]-lies[2*k+1])>WAKES)wake();
  for(let k=4;k<6;k++)if(Math.abs(at_(k)-lies[k])>.03)wake();if(!pad.awake)return;
 }
 const busy=held.size>0||Math.hypot(c[0],c[1])>P.dead+.05||Math.hypot(c[2],c[3])>P.dead2+.05||at_(4)>.1||at_(5)>.1;
 if(busy)by('pad');else if(keysAt>padAt&&t-padAt>DWELL)turnTo('keys');
 if(!flying()){if(state!=='load')letPad();return}
 const h=hand,g=sticks(c,h,hand.down.has('look'));h.go=Math.max(pulled('go'),-g);h.stop=Math.max(pulled('stop'),g);
}

// ---- Coming and going -----------------------------------------------------------------------------------------------------------------
function come(p,t){
 const other=pad.on,again=pad.lost;pad.on=true;pad.id=p.id;pad.index=p.index;pad.known=p.mapping==='standard';pad.lost=pad.awake=false;pad.at=t;
 pad.value.length=0;for(const b of p.buttons)pad.value.push(b.value??+b);for(let i=0;i<4;i++)pad.axes[i]=p.axes[i]||0;for(let i=0;i<6;i++)lies[i]=mark[i]=at_(i);
 // A press that made the browser show it is a press, and so is the one that took over from another. Where it was there before, what is held as it comes means nothing.
 held.clear();stale.clear();if(again&&!other)p.buttons.forEach((b,i)=>{if(b.pressed||b.value>PRESSED){held.add(i);stale.add(i)}});letPad();handsAt(t);fresh(t);for(const r of rests)r.free=false;if(other)wake();
 if(prefs.pad.centreOf!==p.id){prefs.pad.centreOf=p.id;prefs.pad.centre=[0,0,0,0]}
 if(state==='fly'&&!other)tell(again?'Controller is back':pad.known?'Controller connected':'Controller connected. Its layout is not known, the menu can set it');beat();
}
function gone(t){
 const flew=pad.awake&&hand.by==='pad';pad.on=pad.awake=false;pad.index=-1;pad.raw=null;pad.lost=true;pad.value.fill(0);pad.axes.fill(0);c.fill(0);held.clear();stale.clear();letPad();if(flew)letGo();handsAt(t); // one that lay on the table takes nothing away from whoever flies with keys
 measure?.done({ok:false,why:'The controller is gone'});measure=null;padAt=-9;turnTo('keys');
 if(flew&&state==='fly'){tell('Controller lost. Keys and mouse still fly');if(!paused&&!view.leaving&&!tale.away)pause(true)}beat();
}
// Whatever is held when the keys are let go for it, by a pause or a window that lost the hand, waits until it is pressed anew. Triggers and sticks go on.
export function padRests(){for(const i of held)stale.add(i);hand.down.clear();if(learnt){learnt=false;savePrefs()}}
// Whoever flies with it touches neither key nor mouse, and Windows would turn the screen dark. While it flies the page asks for light, no longer.
let light=null,lit=-9;const dark=()=>{light?.release?.().catch(()=>{});light=null};
function keepLight(t){
 const want=flying()&&pad.awake&&!document.hidden;if(!want){if(light)dark();return}
 if(light||t-lit<5||!navigator.wakeLock)return;lit=t;
 navigator.wakeLock.request('screen').then(l=>{light=l;l.addEventListener('release',()=>{if(light===l)light=null})}).catch(()=>{});
}
// As long as one is there. The picture's own beat is not enough: in the still view and in the menu there may be none.
let timer=0;
function beat(){
 let want=false;try{for(const p of navigator.getGamepads?.()||[])if(p?.connected)want=true}catch{}
 if(want&&!timer)timer=setInterval(()=>{const t=now()/1000;if(t-pad.at>.003)readPad(t);keepLight(t)},4);else if(!want&&timer){clearInterval(timer);timer=0;dark()}
}
addEventListener('gamepadconnected',()=>{beat();readPad()});addEventListener('gamepaddisconnected',()=>{readPad();beat()});beat();

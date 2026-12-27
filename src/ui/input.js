// Keys and mouse in flight, and the lock on both.
import {now} from '../base/clock.js';
import {mix} from '../base/maths.js';
import {prefs,savePrefs} from '../base/prefs.js';
import {add} from '../base/systems.js';
import {$,active,canvas,clamp,flyFrom,saving} from '../page/observatory.js';
import {course,courses} from '../fly/course.js';
import {drive} from '../fly/drive.js';
import {ACTIONS,ask,doesKey,hand,handsAt,letGo} from '../fly/hands.js';
import {craft,input,view} from '../fly/state.js';
import {trip,takeOver} from '../fly/trip.js';
import {abyss} from '../hole/state.js';
import {tell} from '../render/pace.js';
import {F} from '../render/targets.js';
import {sound} from '../sound/sound.js';
import {again,announce,brief,enter,exit,pause,paused,ping,setCourse,state} from './flight.js';
import {by,padRests} from './pad.js';
import {menuBack,menuKey} from './pages.js';
import {padPage} from './padpage.js';
import {engineSwitch,newCraft,taleKey} from './story.js';
import {tale} from './tale.js';

export const locked=()=>document.pointerLockElement===canvas;
let wasLocked=false;
export async function capture(){
 if(locked()||view.leaving||tale.away)return;
 try{await canvas.requestPointerLock({unadjustedMovement:true})}catch{try{await canvas.requestPointerLock()}catch{}}
}
// Lets the mouse go on purpose. The browser reports that a moment later. By then the next flight may have begun,
// and the report must not pass for an Esc.
export function freeMouse(){if(locked()){wasLocked=false;document.exitPointerLock()}}
export function releaseKeys(){input.keys.clear();input.left=input.right=false;input.mx=input.my=input.hand=0;letGo(state==='fly'&&!view.leaving&&tale.stage==='fly'&&document.hasFocus()&&!document.hidden);padRests()}
// When the hand did it, in seconds. An event says that itself, however late the page gets round to it.
const at=e=>{const t=now(),s=e?.timeStamp;return (s>0&&s<=t&&t-s<9000?s:t)/1000};
const FLIES=new Set(ACTIONS.filter(a=>!a.once).map(a=>a.id));
// Windows sends no word when one of two Shift keys goes up while the other is down. Every event says whether any of them still is.
function shifts(e){if(!e.shiftKey&&(input.keys.has('ShiftLeft')||input.keys.has('ShiftRight'))){input.keys.delete('ShiftLeft');input.keys.delete('ShiftRight');handsAt(at(e))}}
// Five presses of Shift with no other key between them, and Windows opens a window with a question about sticky keys. The right one held for eight seconds
// brings another, about filter keys. Double Boost asks for the first, a boost without end for the second. Whoever lost the page by that is told once what it was,
// when he flies again.
let shiftsInRow=0,shiftAt=-9,longAt=-9;const asked={sticky:'',filter:''};
const SAY={sticky:['Windows asked about sticky keys','Many presses of Shift bring that up. Its settings can turn it off, and a double click does the same as Shift'],filter:['Windows asked about filter keys','The right Shift key held for eight seconds brings that up. The left one does not']};
function countShifts(e){if(!e.code.startsWith('Shift'))shiftsInRow=0;else{shiftsInRow++;shiftAt=at(e)}longAt=e.code==='ShiftRight'?at(e):-9}
function whyLost(){const t=now()/1000,k=shiftsInRow>3&&t-shiftAt<1.6?'sticky':longAt>0&&t-longAt>7.5&&t-longAt<10?'filter':'';if(k&&!asked[k])asked[k]='ask';shiftsInRow=0;longAt=-9}
add({name:'hands',tick(){if(!paused)for(const k in SAY)if(asked[k]==='ask'){asked[k]='said';announce(...SAY[k])}}});
// What happens once, when its key goes down (fly/hands.js has the names). Everything else lasts as long as it is held.
const acts={
 seat(){view.seated=!view.seated;ping('seat')},places(){pause(true,true)},pause(){pause(!paused)},again,engines:engineSwitch,wings:wingSwitch,full:fullscreen,
 course(){setCourse((course+2)%(courses.length+1)-1)},sound(){const on=sound.toggle();$('f_sound').checked=on;tell(on?'Sound on':'Sound off')},
 snap(){F.snap=true},bare(){F.bare=!F.bare;$('flight').classList.toggle('bare',!!F.bare)},
 centre(){view.swing=view.side=view.tilt=view.idle=0},act(){offerNow().go()},
};
export const act=id=>acts[id]?.();
// The one thing that this place and this moment offer, for a button that is always at hand.
export function offerNow(){
 if(tale.away||tale.stage==='hulk')return {text:'Another craft',go:newCraft};
 if(trip.on||trip.first>=0)return {text:'Take over',go:takeOver};
 if(abyss.on&&!abyss.gone)return {text:abyss.free?'Engines on':'Engines off, free fall',go:engineSwitch};
 if(courses[course])return {text:'Back to the first ring',go:again};
 return {text:craft.wings===undefined?drive.wingTo?'Fold the wings':'Open the wings':'Wings automatic',go:wingSwitch};
}
// Keys belong to the craft while flying. They never reach the simulation.
addEventListener('keydown',e=>{
 if(state==='off'){
  if(e.key==='Enter'&&!e.repeat&&flyFrom.has(active)&&!saving&&!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.target.matches?.('button,select,input')){e.preventDefault();enter()}
  return;
 }
 e.stopImmediatePropagation();
 if(e.code==='Escape'){e.preventDefault();if(e.repeat)return;if(state==='load'||view.leaving)exit();else if(!(paused&&menuBack()))pause(!paused);return}
 // Nothing on the page could take the focus now, so Tab would hand the keyboard to the browser.
 if(state!=='fly'||view.leaving){if(e.code==='Tab')e.preventDefault();return}
 if(ask.key&&!e.repeat){const f=ask.key;ask.key=null;e.preventDefault();f(e.code);return}
 if(paused){if(menuKey(e))e.preventDefault();return}
 const does=doesKey(e.code);shifts(e);if(!e.repeat)countShifts(e);
 if((held||!e.ctrlKey)&&!e.altKey&&!e.metaKey&&taleKey(e.code,e.repeat,does)){e.preventDefault();return}
 // Ctrl+W closes a tab, so Ctrl only steers once full screen has the keyboard.
 if(e.code.startsWith('Control')&&!held)return;
 if(e.metaKey||e.altKey||(e.ctrlKey&&!held)||!does.length&&!/^(Key|Digit|Arrow|Space|Tab|Shift|Control)/.test(e.code))return;
 e.preventDefault();
 if(!e.repeat){
  by('keys',does.some(id=>FLIES.has(id)));input.keys.add(e.code);handsAt(at(e));
  if(does.includes('go')&&now()-brief>1200)$('brief').classList.add('gone');
  for(const id of does)act(id);
 }
},true);
addEventListener('keyup',e=>{if(state==='off')return;e.stopImmediatePropagation();if(paused)padPage.keyUp?.(e.code,e.timeStamp??now());input.keys.delete(e.code);if(e.code==='ShiftRight')longAt=-9;shifts(e);handsAt(at(e))},true);
// The wings fold and open by themselves. Once by hand they stay the other way round, twice and they go back to that.
function wingSwitch(){
 if(tale.stage!=='fly')return;
 craft.wings=craft.wings===undefined?1-Math.round(drive.wingTo):undefined;ping('click');tell(craft.wings===undefined?'Wings automatic':craft.wings?'Wings open':'Wings folded');
}
async function fullscreen(){
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else await document.documentElement.requestFullscreen()
 }catch{}
}
// Only a locked keyboard may take Ctrl: Firefox and Safari have none.
let held=false;
export async function holdKeys(){
 const on=state==='fly'&&!!document.fullscreenElement;held=false;
 try{if(on){await navigator.keyboard.lock(['ControlLeft','ControlRight','KeyW','KeyA','KeyS','KeyD','KeyE','KeyR']);held=true}else navigator.keyboard?.unlock?.()}catch{}
}
document.addEventListener('fullscreenchange',()=>{holdKeys();releaseKeys()});
// One's own pause keeps a Double Boost that runs by itself. Who loses the window has lost the hand on it.
addEventListener('blur',()=>{if(state!=='fly')return;whyLost();letGo();pause(true)});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&state==='fly')pause(true)});
canvas.addEventListener('webglcontextlost',()=>exit());
document.addEventListener('pointerlockchange',()=>{
 const lost=wasLocked;wasLocked=locked();
 // It was asked for while somebody flew and came too late.
 if(wasLocked){if(state==='off'||paused||tale.away)freeMouse()}
 else if(lost){if(state==='fly')tale.away||pause(true);else if(state==='load'&&document.hasFocus())exit()}
 // Let go by the last flight, or by a pause, while somebody flies again.
 else if(state!=='off'&&!paused)capture();
});
document.addEventListener('mousemove',e=>{
 if(state!=='fly'||paused||tale.away||tale.stage==='hulk'||view.hold>.75&&!view.holdTo||!(locked()||document.hasFocus()))return;
 const k=.00135*prefs.sens*mix(1,.62,view.seat)*Math.min(1,view.wide/75);
 const cap=v=>clamp(v,-240,240);shifts(e);if(!moved(e)&&hand.by==='pad')return;
 input.hand+=Math.abs(e.movementX)+Math.abs(e.movementY);input.mx+=cap(e.movementX)*k;input.my-=cap(e.movementY)*k*(prefs.invert?-1:1);
});
// A controller that shakes on the table moves the mouse a little. Only a hand moves it by so much in a fifth of a second, and until then whoever flies with the
// controller does not feel it.
let way=0,wayAt=0;
function moved(e){const t=now();if(t-wayAt>200){way=0;wayAt=t}way+=Math.abs(e.movementX)+Math.abs(e.movementY);if(way>(hand.by==='pad'?60:24)){by('keys');return true}return false}
document.addEventListener('mousedown',e=>{
 if(ask.key&&state==='fly'&&paused&&!e.target.closest?.('button')){const f=ask.key;ask.key=null;e.preventDefault();f('Mouse'+e.button);return}
 if(state!=='fly'||paused||tale.away)return;
 if(!locked()&&!e.target.closest?.('button'))capture();
 by('keys');if(e.button===0)input.left=true;else if(e.button===2)input.right=true;else input.keys.add('Mouse'+e.button);handsAt(at(e));for(const id of doesKey('Mouse'+e.button))act(id);e.preventDefault();
},true);
document.addEventListener('mouseup',e=>{if(e.button===0)input.left=false;else if(e.button===2)input.right=false;else input.keys.delete('Mouse'+e.button);handsAt(at(e))},true);
// Dragging the canvas turns the observer's camera. Not while the craft is out.
for(const n of ['pointerdown','pointermove','pointerup','pointercancel','dblclick'])document.addEventListener(n,e=>{if(state!=='off'&&e.target===canvas)e.stopImmediatePropagation()},true);
document.addEventListener('contextmenu',e=>{if(state==='fly')e.preventDefault()});
document.addEventListener('wheel',e=>{if(state!=='fly'||paused)return;e.preventDefault();e.stopImmediatePropagation();if(tale.away)return;prefs.dist=clamp(prefs.dist*Math.exp(clamp(e.deltaY,-100,100)*.0011),8,30);view.dist=prefs.dist;$('f_dist').value=prefs.dist;$('v_f_dist').textContent=prefs.dist.toFixed(1)+' m';savePrefs()},{passive:false,capture:true});
// Closing the tab by accident (Ctrl+W while steering) asks first.
addEventListener('beforeunload',e=>{if(state==='fly'){e.preventDefault();e.returnValue=''}});
$('fly').onclick=()=>enter();

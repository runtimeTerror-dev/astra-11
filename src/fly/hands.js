// What the hands ask for. Keys, mouse and controller all end here; the simulation, the camera and the ears ask here and nowhere else, so none of them knows
// a device. There is no page in it, so Node can test all of it.
import {ease} from '../base/maths.js';
import {prefs,savePrefs} from '../base/prefs.js';
import {input} from './state.js';

const clamp=(x,a,b)=>x<a?a:x>b?b:x;
// What can be asked for. slide: a trigger gives any part of it. once: it happens when the key goes down, the others last as long as they are held.
export const ACTIONS=[
 {id:'go',name:'Accelerate',slide:true},{id:'stop',name:'Brake',slide:true},{id:'left',name:'Turn left'},{id:'right',name:'Turn right'},{id:'up',name:'Nose up'},{id:'down',name:'Nose down'},
 {id:'lift',name:'Take off, climb'},{id:'sink',name:'Drift, descend'},{id:'boost',name:'Boost'},{id:'over',name:'Double Boost'},
 {id:'rollLeft',name:'Roll left'},{id:'rollRight',name:'Roll right'},{id:'look',name:'Look around while held'},{id:'back',name:'Look back while held'},
 {id:'act',name:'What the place offers',once:true},{id:'seat',name:'Cockpit, outside',once:true},{id:'centre',name:'Lens back behind the craft',once:true},{id:'places',name:'Fly to a place',once:true},
 {id:'pause',name:'Pause, resume',once:true},{id:'again',name:'Back to the start',once:true},{id:'engines',name:'Engines off and on near the hole',once:true},{id:'wings',name:'Wings by hand',once:true},
 {id:'course',name:'Next course',once:true},{id:'sound',name:'Sound',once:true},{id:'bare',name:'Hide instruments',once:true},{id:'snap',name:'Save a picture',once:true},{id:'full',name:'Full screen',once:true}];
// Where everything lies as long as nobody has moved it. Mouse0 is the left button, Mouse2 the right one.
export const KEYS={go:['KeyW','ArrowUp'],stop:['KeyS','ArrowDown'],left:['KeyA','ArrowLeft'],right:['KeyD','ArrowRight'],up:[],down:[],lift:['Space'],sink:['KeyX','ControlLeft','ControlRight','Mouse2'],
 boost:['ShiftLeft','ShiftRight','Mouse0'],over:[],rollLeft:['KeyQ'],rollRight:['KeyE'],look:[],back:['KeyB'],act:[],seat:['KeyC'],centre:[],places:['Tab'],pause:['Escape'],again:['KeyR'],engines:['KeyV'],wings:['KeyN'],
 course:['KeyG'],sound:['KeyM'],bare:['KeyH'],snap:['KeyP'],full:['KeyF']};
// Buttons as the browser counts them: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB, 6 LT, 7 RT, 8 View, 9 Menu, 10 and 11 the sticks pushed in, 12 to 15 the cross up, down, left, right.
export const PADS={go:[7],stop:[6],left:[],right:[],up:[],down:[],lift:[0],sink:[1],boost:[4],over:[5],rollLeft:[],rollRight:[],look:[10],back:[13],act:[2],seat:[3],centre:[11],places:[8],pause:[9],again:[],engines:[],wings:[14],course:[15],sound:[],bare:[12],snap:[],full:[]};
const NONE=[];
export const keysOf=id=>prefs.keys?.[id]||KEYS[id]||NONE,padOf=id=>prefs.pad.map?.[id]||PADS[id]||NONE;
export const doesKey=code=>ACTIONS.filter(a=>keysOf(a.id).includes(code)).map(a=>a.id),doesPad=i=>ACTIONS.filter(a=>padOf(a.id).includes(i)).map(a=>a.id);

// ---- Moving them ----------------------------------------------------------------------------------------------------------
// setKey, setPad: this is where it lies from now on. Who lay there moves to the old place. They give {ok:true, swap: who had to move or '', to: where, lost: true when
// there was no old place for him, or none that he may have} or {ok:false, why: a sentence}. Esc and Menu stay what they are, so there is a way back from every mistake.
const THEIRS={Escape:'Esc always opens and closes this menu',F1:'F1 is the help of the browser',F3:'F3 is the search of the browser',F5:'F5 loads the page anew',F6:'F6 leaves the page for the address',F7:'F7 is a question of the browser',
 F10:'F10 is the menu of the browser',F11:'F11 is the full screen of the browser',F12:'F12 opens the tools of the browser',PrintScreen:'Windows takes pictures with that key',ContextMenu:'That key opens a menu of the browser'};
export function whyNot(code){
 if(!code||code==='Unidentified')return 'The browser does not say which key that was';if(THEIRS[code])return THEIRS[code];
 if(/^(Meta|OS)/.test(code))return 'The Windows key belongs to Windows';if(/^Alt/.test(code))return 'Alt belongs to the browser and to Windows';if(/^Control/.test(code))return 'Ctrl together with W closes the page';
 return /^(Browser|Launch|Media|Audio|Volume|Power|Sleep|Wake)/.test(code)?'That key is not for flying':'';
}
const same=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
function move(id,what,of,ours,map,mine,gives=x=>[x]){
 const keep=(id,l)=>{if(same(l,ours[id]))delete map[id];else map[id]=l},old=of(id).slice(0,1).flatMap(gives),other=ACTIONS.find(a=>a.id!==id&&of(a.id).includes(what))?.id,his=other&&of(other).flatMap(x=>x===what?old:[x]);
 keep(id,mine);if(!other)return {ok:true,swap:''};keep(other,his);const r={ok:true,swap:other};if(old.length)r.to=old[0];if(!his.length)r.lost=true;return r;
}
// The key that is shown for something is replaced, others that do the same stay, but a second Shift goes with the first, and comes with it where it is free.
// Ctrl is nobody's choice: it is not replaced and not handed on.
const both=c=>{const two={ShiftLeft:'ShiftRight',ShiftRight:'ShiftLeft'}[c];return two&&!doesKey(two).length?[c,two]:[c]};
export function setKey(id,code){
 const why=!KEYS[id]?'There is no such action':id==='pause'?THEIRS.Escape:whyNot(code);if(why)return {ok:false,why};const l=keysOf(id),map={...prefs.keys};
 const r=move(id,code,keysOf,KEYS,map,l.includes(code)?[code,...l.filter(c=>c!==code)]:[...both(code),...l.filter((c,i)=>(i||whyNot(c))&&(c!=='ShiftRight'||l[0]!=='ShiftLeft'))],c=>whyNot(c)?[]:both(c));prefs.keys=map;savePrefs();return r;
}
export function setPad(id,i){
 const why=!PADS[id]?'There is no such action':id==='pause'||i===9?'Menu always opens and closes this menu':!(i>=0)?'That is no button':'';if(why)return {ok:false,why};
 const map={...prefs.pad.map},r=move(id,i,padOf,PADS,map,[i]);prefs.pad.map=map;savePrefs();return r;
}
// Nothing lies there any more.
export function clearOne(which,id){
 const keys=which==='keys';if(id==='pause'||!KEYS[id])return {ok:false,why:keys?THEIRS.Escape:'Menu always opens and closes this menu'};
 if(keys)prefs.keys={...prefs.keys,[id]:[]};else prefs.pad.map={...prefs.pad.map,[id]:[]};savePrefs();return {ok:true,swap:''};
}
// What the ways of the sticks do: 0 and 1 are the left one sideways and up and down, 2 and 3 the right one. -1: nothing. gas: away from you accelerates, towards you brakes.
export const STICKS=[{id:'steer',name:'Turn left and right'},{id:'nose',name:'Nose up and down'},{id:'roll',name:'Roll'},{id:'tilt',name:'Look up and down'},{id:'gas',name:'Accelerate and brake'}];
const OWN={steer:0,nose:1,roll:2,tilt:3,gas:-1};
export const stickOf=id=>prefs.pad.sticks?.[id]??OWN[id];
export function setStick(id,axis){
 if(!(id in OWN)||!(axis>=-1&&axis<4))return {ok:false,why:'There is no such stick'};
 const S=prefs.pad.sticks={...OWN,...prefs.pad.sticks},old=S[id],other=axis<0?'':Object.keys(S).find(k=>k!==id&&S[k]===axis)||'';S[id]=axis;if(other)S[other]=old;savePrefs();return {ok:true,swap:other};
}
export function swapSticks(){const S=prefs.pad.sticks={...OWN,...prefs.pad.sticks};for(const k in S)if(S[k]>=0)S[k]=(S[k]+2)%4;savePrefs();return {ok:true,swap:''}}
// As delivered. which: 'keys', 'pad' for buttons and what the sticks do, or nothing for all of it.
export function clearMap(which){if(which!=='pad')prefs.keys={};if(which!=='keys'){prefs.pad.map={};prefs.pad.sticks={...OWN}}savePrefs();return {ok:true,swap:''}}

// ---- Sticks and triggers ----------------------------------------------------------------------------------------------
// A stick as a whole: nothing within the inner ring, all of it at the outer one, and between them it begins at nought, so there is no step at the edge.
// to, at: where the two numbers go, so that reading a stick leaves nothing behind.
export function ring(x,y,inner,outer=1,to=[0,0],at=0){
 const l=Math.sqrt(x*x+y*y),k=l<=inner?0:Math.min(1,(l-inner)/Math.max(.05,outer-inner))/l;to[at]=x*k;to[at+1]=y*k;return to;
}
// Each way by itself, for a stick whose two ways do different things: the weaker one gives way to the stronger, or nobody could roll without looking up.
const one=(v,inner,outer)=>{const a=Math.abs(v);return a<=inner?0:(v<0?-1:1)*Math.min(1,(a-inner)/Math.max(.05,outer-inner))};
export function cross(x,y,inner,outer=1,to=[0,0],at=0){
 const a=one(x,inner,outer),b=one(y,inner,outer),A=Math.abs(a),B=Math.abs(b);
 to[at]=A>=B||A>.55*B?A>=B?a:Math.sign(a)*(A-.55*B)/.45:0;to[at+1]=B>A||B>.55*A?B>A?b:Math.sign(b)*(B-.55*A)/.45:0;return to;
}
// A stick runs in a circle, so of both ways at once it gives seven tenths each, and a turn while climbing would be a slack one. The circle becomes a square.
// And who pulls straight back is never quite straight: what is less than an eighth of the other way is not meant. The gentle middle is that of the stick as a whole and
// comes before: of each way by itself it would make the corners steep, a third of the nose at 30 degrees from the side and all of it at 45.
const soften=(to,at,soft)=>{const x=to[at],y=to[at+1],k=1-soft+(x*x+y*y)*soft;to[at]=x*k;to[at+1]=y*k};
const SLIP=.12;
export function square(to,at=0){
 const x=to[at],y=to[at+1],A=Math.abs(x),B=Math.abs(y),m=Math.max(A,B);if(!m)return to;
 const k=Math.sqrt(x*x+y*y)/m,q=SLIP*m;to[at]=A===m?x*k:Math.sign(x)*Math.max(0,A-q)/(1-SLIP)*k;to[at+1]=B===m?y*k:Math.sign(y)*Math.max(0,B-q)/(1-SLIP)*k;return to;
}
// What both sticks ask for, into h. c: their four ways with the middles taken off, look: the view is held, then a stick turns the lens and not the craft.
// The stick that moves the nose is one thing, which way and how much. Of the other only one way at a time is meant, unless it moves the lens.
const v=[0,0,0,0];
export function sticks(c,h=hand,look=false){
 const P=prefs.pad,steer=stickOf('steer'),nose=stickOf('nose'),roll=stickOf('roll'),tilt=stickOf('tilt'),gas=stickOf('gas'),free=look?tilt>=0?tilt>>1:1:-1;
 for(let k=0;k<2;k++){const whole=nose>>1===k||free===k;(whole?ring:cross)(c[2*k],c[2*k+1],k?P.dead2:P.dead,P.edge,v,2*k);if(whole){soften(v,2*k,free===k?.25:P.soft);square(v,2*k)}}
 const of=(i,soft,much)=>i<0||i>>1===free?0:(i>>1===nose>>1?v[i]:curve(v[i],soft))*much;
 h.steer=of(steer,P.soft,P.turn);h.nose=of(nose,P.soft,P.nose)*(P.invert?-1:1);h.roll=of(roll,.7*P.soft,P.roll);
 h.lookX=free<0?0:v[2*free];h.lookY=-(free<0?of(tilt,.3,P.look):v[2*free+1]*P.look)*(P.invertLook?-1:1);return of(gas,.3,1);
}
// How the craft answers a stick, in a second's parts: `stick` smooths what the hand says (over Bluetooth a new place of it comes only every 7 to 23 ms), then comes the
// weight of the craft, `into` a turn and quicker `out` of it: a hand that lets go wants to look where the nose is now, not where it swings to. Turning and
// raising the nose weigh the same, or a slanted pull would be a bent one. `lean` is the spring that tips the craft into the turn, before the nose has gone far.
export const WEIGHT={stick:60,into:15,out:22,lean:15,calm:.85};
// top: the fastest it can turn here. Slow, it turns twice as fast, and would swing on twice as far: so it is caught twice as hard.
export const follow=(rate,want,dt,top=.92)=>rate+(want-rate)*ease(want*rate<0||Math.abs(want)<Math.abs(rate)?WEIGHT.out*Math.max(1,top/.92):WEIGHT.into,dt);
// bank and how fast it changes, towards `to`. grip: how much of this there is to be had.
export function leanTo(c,to,dt,grip=1){const w=WEIGHT.lean*grip;c.tips=((c.tips||0)+w*w*dt*(to-c.bank))/(1+2*WEIGHT.calm*w*dt+w*w*dt*dt);c.bank+=c.tips*dt}
// soft: how gentle the middle is, 0 straight. The ends stay where they are.
export const curve=(x,soft)=>x*(1-soft)+x*x*x*soft;
export const pull=(v,inner,outer=1)=>clamp((v-inner)/Math.max(.05,outer-inner),0,1);

// ---- Two boosts on one key ----------------------------------------------------------------------------------------------
// The first press is boost, at once and for as long as it is held. If that was a tap, and the same key is pressed again within `tap` seconds of letting go, it is
// Double Boost. Whoever holds that second press has it until he lets go. Whoever only taps it has it until the charge is used up, or he brakes, takes the finger off
// the accelerator, or presses once more, which is boost again. A key of its own for Double Boost needs no first press, and what it has lit only it puts out again.
// Every key and button has moments of its own: who holds boost with the mouse and taps Shift twice means it. All moments are those of the hand, not those at which
// the page got round to them. What must not happen by itself:
//  a key held for long and pressed anew is no second press, or whoever flies in long bursts would have it by surprise;
//  a release shorter than GAP was none: worn contacts and the radio lose a held button for some milliseconds, and that would look like two presses;
//  whoever goes on tapping in the heat of it, within SAME of the press that brought it, means the same and does not switch it off again.
const TAP=.22,GAP=.034,RADIO=.042,SHORT=.3,SAME=.72,OFF=.15; // seconds. RADIO: GAP for the controller, whose news is up to a fiftieth late. TAP: no longer may the first press be. SHORT: nor the second, if it is to run by itself. OFF: so long the accelerator has to be out
// The rule itself, for the place in the menu where one tries it as well: pressed at `down`, let go of at `up`, pressed `again`. a, b: by so much the letting go and the
// second press may have been earlier than they were seen, on a machine that looks seldom. Whoever may have been quick enough was.
export const twoPresses=(down,up,again,a=0,b=0,gap=GAP)=>again-up+a>=gap&&up-a-down<=TAP&&again-b-up<=prefs.pad.tap;
// One finger on one key. at: when it went down, up: when it was let go of, vague: how much earlier that may have been, first: it may be the first press of two,
// two: what it holds down now is Double Boost.
const finger=()=>({on:false,at:-9,up:-9,vague:0,first:false,two:false}),fingers=[finger()],alone=finger(); // of boost: the controller's, then one for each key. alone: of the key of its own
// boost, own: something of the kind is held. runs: Double Boost goes on without a finger, lit: its own key brought it, at: the last press that asked for it.
export const thrust={boost:false,own:false,runs:false,lit:false,at:-9,gas:false,out:-9};
const LATE=.1,asked=()=>{for(const f of fingers)if(f.two)return true;return alone.two};
// Let go of for good. Who only tapped it has it run on, who held it has it end.
function rest(f){if(!f.two)return;f.two=false;thrust.runs=prefs.pad.over!=='hold'&&f.up-f.at<SHORT;thrust.lit=thrust.runs&&f===alone}
const least=f=>f===fingers[0]?RADIO:GAP;
function settle(t){for(const f of fingers)if(!f.on&&t-f.up>least(f))rest(f);if(!alone.on&&t-alone.up>GAP)rest(alone)}
function press(f,t,doubt){
 // The contact only let go for a moment. Whoever holds Double Boost and was not looked at for a while holds it still.
 const b=thrust;f.on=true;if(f.up>=0&&(t-f.up+f.vague<least(f)||f.two&&doubt>.02)){f.up=-9;return}
 if(f.up>=0)rest(f);const heat=t-b.at<SAME&&(b.runs||asked());
 if(f===alone)f.two=!b.runs||heat;else f.two=f.first&&f.up>=0&&twoPresses(f.at,f.up,t,f.vague,doubt,least(f))||heat&&!b.lit;
 f.first=!f.two;f.at=t;f.up=-9;if(f.two)b.at=t;if(f.two||f===alone||!b.lit)b.runs=b.lit=false;
}
function release(f,t,doubt){f.on=false;f.up=t;f.vague=doubt}
// 0 nothing, 1 boost, 2 Double Boost. The key that asked for more is boost again once there is no more.
export const wanted=()=>thrust.runs||asked()?2:thrust.boost||thrust.own?1:0;
// Used up, ended by the brake, or refused: what there is none of now must not light by itself as soon as there is some again, with no finger on anything.
export function overDone(){thrust.runs=thrust.lit=alone.two=false;for(const f of fingers)f.two=false}
// keep: a pause of one's own. What runs without a finger runs on after it, and the accelerator begins anew: a key has to be pressed again then.
export function letGo(keep=false){
 const b=thrust;if(keep){for(const f of fingers)if(!f.on)rest(f);if(!alone.on)rest(alone)}else{b.runs=b.lit=false;b.at=-9}
 b.boost=b.own=b.gas=false;b.out=-9;for(const f of fingers)Object.assign(f,NEW);Object.assign(alone,NEW);
}
const NEW=finger();
// Whoever only tapped it and then lets the accelerator go wants no more of it.
function gasOff(go){
 const b=thrust;if(!b.runs&&!asked()){b.gas=false;b.out=-9;return}
 if(go>.3){b.gas=true;b.out=-9}else if(!b.runs||!b.gas||go>.05)b.out=-9;else if(b.out<0)b.out=clock;else if(clock-b.out>OFF)overDone();
}

// ---- All of it together ----------------------------------------------------------------------------------------------------
// What the controller gives, shaped, written by ui/pad.js. by: what the hands are on now, 'keys' or 'pad'.
export const hand={by:'keys',steer:0,nose:0,roll:0,go:0,stop:0,lookX:0,lookY:0,down:new Set()};
export function letPad(){const h=hand;h.steer=h.nose=h.roll=h.go=h.stop=h.lookX=h.lookY=0;h.down.clear()}
const key=c=>c==='Mouse0'?input.left:c==='Mouse2'?input.right:input.keys.has(c);
export const holding=id=>hand.down.has(id)||keysOf(id).some(key);
// t in seconds, once a frame and whenever a key changes: a press between two pictures has its own moment then. doubt: by so much a change may have been earlier,
// where the page could not look at the controller for a while. More than LATE is not believed.
let clock=0;
export function handsAt(t,doubt=0){
 const b=thrust,l=keysOf('boost');clock=t;doubt=Math.min(LATE,doubt);b.boost=false;while(fingers.length<=l.length)fingers.push(finger());
 for(let i=0;i<fingers.length;i++){const f=fingers[i],on=!!(i?i<=l.length&&key(l[i-1]):hand.down.has('boost'));if(on)b.boost=true;if(on!==f.on)(on?press:release)(f,t,doubt)}
 b.own=holding('over');if(b.own!==alone.on)(b.own?press:release)(alone,t,doubt);settle(t);
}
// The next course throws the craft to its start, so on the controller a touch only names it, and holding on starts it. name: which one, part: how much of the time is
// over, 0 to 1, at: when it was touched last. Written by ui/pad.js, drawn by the display. drawn: it is.
export const coming={name:'',part:0,at:-9,drawn:false};
// Somebody wants to know which key, button or stick it is to be from now on: ui/input.js and ui/pad.js give the next one here instead of flying with it.
export const ask={key:null,button:null,axis:null};
// go, stop 0 to 1, steer, nose, roll -1 to 1. even: a stick steers, which has its own way of beginning softly, until keys or mouse do. boost: 0, 1, 2.
// It is always the same object: read it, do not keep it.
const I={go:0,stop:0,steer:0,nose:0,lift:false,sink:false,roll:0,boost:0,even:false,mx:0,my:0,hand:false},on=id=>holding(id)?1:0;
// The stick of the roll pushed hard to a side and let go of at once: that is not a bit of a roll, it is a whole one. It stays asked for until the simulation has taken it.
// Nobody has taken it within a third of a second: then nobody wants it any more. And what the stick did on a journey is none, not even when it ends by that.
const flicks={from:-9,side:0,peak:0,at:-9,spent:false};export function noFlick(){I.flick=0;flicks.spent=flicks.side!==0}
function flick(r){
 const F=flicks,a=Math.abs(r),s=r<0?-1:1;if(a>.2&&(!F.side||F.side===s)){if(!F.side){F.side=s;F.from=clock;F.peak=0}F.peak=Math.max(F.peak,a);return 0}
 const is=F.side&&!F.spent&&F.peak>.85&&clock-F.from<.3?F.side:0;F.side=0;F.spent=false;return is;
}
export function controls(){
 const h=hand,x=on('right')-on('left'),y=on('up')-on('down');
 I.go=Math.max(on('go'),h.go);I.stop=Math.max(on('stop'),h.stop);I.steer=clamp(x+h.steer,-1,1);I.nose=clamp(y+h.nose,-1,1);I.lift=!!on('lift');I.sink=!!on('sink');I.roll=clamp(on('rollRight')-on('rollLeft')+h.roll,-1,1);
 I.even=h.steer!==0||h.nose!==0||h.roll!==0||I.even&&!x&&!y&&!input.mx&&!input.my;I.mx=I.my=0;I.hand=false;gasOff(I.go);I.boost=wanted();const f=flick(h.roll);if(f){I.flick=f;flicks.at=clock}else if(I.flick&&clock-flicks.at>.3)I.flick=0;return I;
}

// The menu of a halted flight as a thing one holds in the hand: its pages, and how one gets about in them with a controller, with keys alone or with a mouse.
//
// The cross or the left stick goes to what lies next in that direction, LB and RB turn the page, A chooses, B goes back. What is chosen stays bright, and what
// is changed is in force at once. The stick on the right moves the page itself.
import {now} from '../base/clock.js';
import {$} from '../page/observatory.js';
import {ask,padOf} from '../fly/hands.js';
import {pause,paused,ping} from './flight.js';
import {drawLists,readings} from './menu.js';
import {pad} from './pad.js';
import {padPage} from './padpage.js';
import {paint} from './widgets.js';

const PAGES=['go','set','pad','keys'];
let leaf='go',turns=0;
const tab=p=>$('t_'+p),room=()=>[...$('hold').querySelectorAll('button:not(:disabled),input,select,summary')].filter(e=>!e.closest('[inert]')&&(e.checkVisibility?e.checkVisibility():!e.closest('[hidden]')));
export function turnTo(p,quiet){
 const was=leaf;leaf=p;for(const q of PAGES){$('p_'+q).hidden=q!==p;tab(q).setAttribute('aria-selected',q===p);tab(q).tabIndex=q===p?0:-1}
 if(was!==p){$('leaf').scrollTop=0;if(!quiet)ping('click')}padPage.show(p);for(const e of $('p_'+p).querySelectorAll('input'))if(e.type==='range')paint(e);
}
$('hold').addEventListener?.('input',e=>{if(e.target.type==='range')paint(e.target)});
for(const p of PAGES)tab(p).onclick=()=>turnTo(p);
const leafBy=d=>{turnTo(PAGES[(PAGES.indexOf(leaf)+d+PAGES.length)%PAGES.length]);tab(leaf).focus({preventScroll:true})};
// What the head says: that all waits, and when the controller has gone that this is why. Whoever put it away himself and flies with keys is not told again.
const HEAD={wait:['Flight paused','Everything waits until you resume.'],lost:['Controller lost','Switch it on again, or fly on with keys and mouse.'],back:['Controller is back','Everything waits until you resume.']};
const heads={now:'wait',there:false};
function headed(t,opens){
 const h=heads.there&&!pad.on||opens&&pad.lost&&t/1000-pad.at<2?'lost':opens?'wait':heads.now==='lost'&&pad.on?'back':heads.now;heads.there=pad.on;if(h===heads.now)return;heads.now=h;
 const e=$('hold').querySelector('header');e.querySelector('h2').textContent=HEAD[h][0];e.querySelector('p').textContent=HEAD[h][1];$('hold').classList.toggle('lost',h==='lost');
}
// at: somebody wants to go somewhere, so the list of places comes up whatever was open last.
export function openMenu(at){
 drawLists();readings();padPage.back();turnTo(at?'go':leaf,true);(at?$('places').querySelector('button'):$('f_resume')).focus({preventScroll:true});
 heads.there=pad.on;headed(now(),true);const mine=++turns;let last=now();const beat=()=>{if(!paused||mine!==turns)return;const t=now();move(t,Math.min(.1,(t-last)/1000));last=t;headed(t);padPage.live(t);requestAnimationFrame(beat)};requestAnimationFrame(beat);
}
// Each page once behind the loading screen, so faint that nobody sees it: for every kind of line and letter that it has not had to draw before the browser
// builds something, and all pictures wait for that. So nothing of it is left for the first time that somebody halts the flight. Behind the last page all is put away.
export function faint(i){
 const h=$('hold'),p=PAGES[i];if(!i){drawLists();readings()}h.hidden=!p;h.inert=!!p;h.style.opacity=p?'.004':'';h.style.pointerEvents=p?'none':'';turnTo(p||'go',true);
}
// Something in front of the page is put away first: a list to choose from, or a key that is being waited for. True when there was one.
export const menuBack=()=>padPage.back();
// ---- Getting about ----
const gap=(a,b,c,d)=>Math.max(0,c-b,a-d),mid=(a,b)=>(a+b)/2;
// What lies next in that direction. What is on the same leaf goes first, or the buttons below would come before what the leaf hides under them. Sideways one
// stays in his row, up and down in his column as long as it goes on.
function toward(dx,dy){
 const l=room(),e=document.activeElement;if(!l.includes(e)){(l.find(x=>x.closest('#leaf'))||l[0])?.focus();return}
 const a=e.getBoundingClientRect(),part=x=>x.closest('header,#leaf,#g_pick,footer'),mine=part(e);let best=null,least=1e9;
 for(const n of l){
  if(n===e)continue;const b=n.getBoundingClientRect(),way=dy?(dy>0?mid(b.top,b.bottom)-mid(a.top,a.bottom):mid(a.top,a.bottom)-mid(b.top,b.bottom)):dx>0?mid(b.left,b.right)-mid(a.left,a.right):mid(a.left,a.right)-mid(b.left,b.right),aside=dy?gap(a.left,a.right,b.left,b.right):gap(a.top,a.bottom,b.top,b.bottom);
  if(way<3||dx&&(aside>40||part(n)!==mine))continue;const far=way+(dy?aside>0?190+3*aside:.05*Math.abs(mid(a.left,a.right)-mid(b.left,b.right)):4*aside)+(part(n)!==mine&&mine?.id==='leaf'?5000:0);if(far<least){least=far;best=n}
 }
 if(best)land(best);
}
function land(e){e.focus({preventScroll:true});if(e.closest('#leaf')){const L=$('leaf'),a=L.getBoundingClientRect(),b=(e.closest('label')||e).getBoundingClientRect(),d=b.top<a.top+26?b.top-a.top-26:b.bottom>a.bottom-26?b.bottom-a.bottom+26:0;if(d)L.scrollBy?.({top:d,behavior:'smooth'})}ping('hover')}
const said=(e,...names)=>{for(const n of names)e.dispatchEvent(new Event(n,{bubbles:true}))};
// Left and right change what has a value. n: how many times it has been asked for without letting go: it goes faster then. That it has been let go of is told when it has come to rest.
let rests=0;
function change(e,d,n=0){
 if(e.type==='range'){const step=+e.step||1,all=(e.max-e.min)/step,k=Math.max(1,Math.round(all/(n>12?20:n>4?40:100)));e.value=+e.value+d*k*step;said(e,'input');clearTimeout(rests);rests=setTimeout(()=>said(e,'change'),420);return true}
 if(e.tagName==='SELECT'){const i=e.selectedIndex+d;if(i>=0&&i<e.options.length){e.selectedIndex=i;said(e,'input','change')}return true}
 return false;
}
const WAYS={12:[0,-1],13:[0,1],14:[-1,0],15:[1,0]},hold={k:0,n:0,at:0};
function step(k,n){const [x,y]=WAYS[k],e=document.activeElement;if(x&&change(e,x,n))return;toward(x,y)}
// Whoever leaves the flight with a controller is asked: it lies two steps from where he begins.
let asked=0;
function sure(e){if(asked){clearTimeout(asked);asked=0;e.textContent=e.words;return true}e.words=e.textContent;e.textContent='Press again to leave';ping('hover');asked=setTimeout(()=>{asked=0;e.textContent=e.words},2600);return false}
// A button of the controller went down, or was let go of. t: seconds, of the hand.
export function menuPad(i,t=now()/1000,up=false){
 if(up){padPage.release(i,1000*t);return}
 if(i===9){if(!menuBack())pause(false);return}if(padPage.press(i,1000*t))return;if(i===1){if(!menuBack())pause(false);return}
 if(i===4||i===5){leafBy(i===5?1:-1);return}
 // What opens the map closes it again, and from every other page it leads there.
 if(i>5&&!WAYS[i]&&padOf('places').includes(i)){if(menuBack())return;if(leaf==='go')pause(false);else{turnTo('go');$('places').querySelector('button').focus({preventScroll:true})}return}
 if(i===0){const e=document.activeElement;if(!room().includes(e)||e.type==='range')return;if(e.id==='leave'&&!sure(e))return;if(e.tagName==='SELECT'){e.selectedIndex=(e.selectedIndex+1)%e.options.length;said(e,'input','change')}else e.click();return}
 if(WAYS[i]){Object.assign(hold,{k:i,n:0,at:now()+380});step(i,0)}
}
// The cross held down and the left stick go on by themselves, and the right one moves the leaf.
function move(t,dt){
 if(!pad.on||ask.button||padPage.busy()){hold.k=0;return}
 const [x,y,,v]=pad.axes,a=Math.abs(x),b=Math.abs(y),k=Math.max(a,b)>(hold.stick?.45:.6)?a>b?x<0?14:15:y<0?12:13:0;
 if(k&&(!hold.stick||hold.k!==k)){Object.assign(hold,{k,n:0,at:t+380,stick:true});step(k,0)}
 if(hold.stick?!k:!(pad.value[hold.k]>.4)){hold.k=0;hold.stick=false}
 if(hold.k&&t>hold.at){hold.at=t+(hold.n>4?70:120);step(hold.k,++hold.n)}
 if(Math.abs(v)>.2)$('leaf').scrollTop+=Math.sign(v)*(Math.abs(v)-.2)**1.5*1700*dt;
}
// A key while the flight is halted. True: it was for the menu, and the browser need not have it.
export function menuKey(e){
 const c=e.code,at=document.activeElement;if(e.type==='keyup'){padPage.keyUp(c,e.timeStamp??now());return false}if(e.ctrlKey||e.altKey||e.metaKey)return false;if(!e.repeat&&padPage.key(c,e.timeStamp??now()))return true;
 if(c==='KeyM'){if(!e.repeat)$('f_sound').click();return true}
 if(c==='KeyQ'||c==='KeyE'){if(!e.repeat)leafBy(c==='KeyE'?1:-1);return true}
 if(c==='Tab'){const l=room(),i=l.indexOf(at);if(l.length)land(l[(i+(e.shiftKey?l.length-1:1))%l.length]);return true}
 const way={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]}[c];
 if(way){if(at.tagName==='SELECT')return false;if(way[0]&&at.type==='range')return false;toward(...way);return true}
 if(c==='Enter'&&at.type==='checkbox'){at.click();return true}
 return false;
}

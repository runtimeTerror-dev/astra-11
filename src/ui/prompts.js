// What to press for something, as a sign or in words, and always for whatever is in the hands just now.
//
// press('boost') is a piece of text: the name, with marks round it that nobody sees. Whoever draws text with say() or puts it on the page with write()
// gets a sign instead, a key or a button, that goes by the hand at the moment it is drawn. So a sentence that was said three seconds ago changes over too.
import {ACTIONS,hand,keysOf,padOf} from '../fly/hands.js';
import {prefs} from '../base/prefs.js';
import {drawSign,svgOf,wideOf} from './glyphs.js';

const KEY={Space:'Space',ShiftLeft:'Shift',ShiftRight:'Shift',ControlLeft:'Ctrl',ControlRight:'Ctrl',AltLeft:'Alt',AltRight:'Alt',Tab:'Tab',Escape:'Esc',Enter:'Enter',Backspace:'Backspace',CapsLock:'Caps',Mouse0:'Left button',Mouse1:'Middle button',Mouse2:'Right button',Mouse3:'Side button',Mouse4:'Side button 2',
 ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',PageUp:'Page up',PageDown:'Page down',Insert:'Ins',Delete:'Del',Comma:',',Period:'.',Slash:'/',Backslash:'\\',Semicolon:';',Quote:"'",BracketLeft:'[',BracketRight:']',Minus:'-',Equal:'=',Backquote:'`',IntlBackslash:'<'};
export const keyName=c=>KEY[c]||c.replace(/^(Key|Digit)/,'').replace(/^Numpad/,'Num ');
export const BUTTON=['A','B','X','Y','LB','RB','LT','RT','View','Menu','Left stick','Right stick','Cross up','Cross down','Cross left','Cross right','Xbox','Share'];
export const buttonName=i=>BUTTON[i]??'Button '+(i+1);
// The ways of the sticks, by the job in prefs.pad.sticks that lies on them: which axis, 0 and 1 the left stick sideways and up, 2 and 3 the right one.
const AXIS=['x0','x1','x2','x3'],WAY=['Left stick sideways','Left stick up and down','Right stick sideways','Right stick up and down'],JOB={left:'steer',right:'steer',up:'nose',down:'nose',rollLeft:'roll',rollRight:'roll'};
// What to show for something: [[sign or key], ...], one of each kind that is enough. For what has no button of its own the one stands in that does what the place offers.
const first=(id,by)=>{
 if(by==='pad'){const b=padOf(id);if(b.length)return {k:b[0],name:buttonName(b[0])};const a=prefs.pad.sticks[JOB[id]];if(a>=0)return {k:AXIS[a],name:WAY[a]};const x=padOf('act')[0]??2;return {k:x,name:buttonName(x)}}
 const c=keysOf(id)[0]||keysOf('act')[0]||keysOf('again')[0]||'KeyR';return {key:c,name:keyName(c)};
};
// ---- In sentences ----
const EDGE='\u2063',HIDE='\u200b\u200c\u200d\u2060\u2061\u2062\ufeff\u2064',TWICE=62,mark=(n,name)=>EDGE+HIDE[n>>3]+HIDE[n&7]+name+EDGE,TOKEN=new RegExp(EDGE+'(.)(.)([^'+EDGE+']*)'+EDGE,'g');
const at=id=>ACTIONS.findIndex(a=>a.id===id),now=()=>hand.by==='pad'?'pad':'keys';
export const press=id=>mark(at(id),first(id,now()).name);
// How Double Boost goes: the key for boost, twice. Only where boost has none is it the one of its own.
const own=by=>by==='pad'?!padOf('boost').length&&padOf('over').length>0:!keysOf('boost').length&&keysOf('over').length>0;
export const pressTwice=()=>mark(TWICE,own(now())?first('over',now()).name:first('boost',now()).name+' twice');
// The words alone, for a list or a voice that reads the page.
export const plain=t=>t.replace(TOKEN,'$3');
function pieces(t,by=now()){
 const out=[];let last=0;
 for(const m of t.matchAll(TOKEN)){
  if(m.index>last)out.push(t.slice(last,m.index));last=m.index+m[0].length;const n=HIDE.indexOf(m[1])*8+HIDE.indexOf(m[2]);
  if(n===TWICE)own(by)?out.push(first('over',by)):out.push(first('boost',by),' ',first('boost',by));else out.push(ACTIONS[n]?first(ACTIONS[n].id,by):m[3]);
 }
 if(last<t.length)out.push(t.slice(last));return out;
}
export const signed=t=>typeof t==='string'&&t.includes(EDGE);const TALL=1.62;
// A line of text with signs in it on the canvas. put(t,x,key) writes a piece of it and wide(t,key) measures one, as text or as what stands on a key.
export function say(g,t,x,y,size,align,put,wide){
 const l=pieces(t),h=size*TALL,pad=size*.34,box=p=>Math.max(h*.92,wide(p.name,true)+size*.86),w=l.map(p=>typeof p==='string'?wide(p):(p.key?box(p):wideOf(p.k,h))),all=w.reduce((a,b)=>a+b,0);
 let X=align==='center'?x-all/2:align==='right'?x-all:x;const m=y-size*.35;
 l.forEach((p,i)=>{
  if(typeof p==='string')put(p,X);
  else if(p.key){const c=[g.fillStyle,g.strokeStyle,g.lineWidth],e=h*.92;g.fillStyle='rgba(13,10,8,.74)';g.strokeStyle='rgba(255,238,219,.62)';g.lineWidth=1.1;g.beginPath();cornered(g,X+.5,m-e/2,w[i]-1,e,size*.32);g.fill();g.stroke();[g.fillStyle,g.strokeStyle,g.lineWidth]=c;put(p.name,X+(w[i]-wide(p.name,true))/2,true)}
  else drawSign(g,p.k,X,m,h);
  X+=w[i];
 });
}
function cornered(g,x,y,w,h,r){g.moveTo(x+r,y);g.lineTo(x+w-r,y);g.quadraticCurveTo(x+w,y,x+w,y+r);g.lineTo(x+w,y+h-r);g.quadraticCurveTo(x+w,y+h,x+w-r,y+h);g.lineTo(x+r,y+h);g.quadraticCurveTo(x,y+h,x,y+h-r);g.lineTo(x,y+r);g.quadraticCurveTo(x,y,x+r,y);g.closePath()}
// How long such a line is, in letters of about the same width, for those who keep room for it.
export const letters=t=>signed(t)?pieces(t).reduce((n,p)=>n+(typeof p==='string'?p.length:p.key?p.name.length+2:4),0):t.length;

// ---- On the page ----
// <span class="sign" data-sign="go stop"> holds the signs of both devices one over the other, and the page shows one of them. So nothing moves when the
// hands go from one to the other. What may stand there: names of actions, 'twice' for Double Boost, 'mouse', 'wheel', or key:Esc and pad:9 for what never moves.
const esc=t=>t.replace(/&/g,'&amp;').replace(/</g,'&lt;'),kbd=n=>'<kbd>'+esc(n)+'</kbd>',MOVED=/^(Arrow|Control|ShiftRight)/;
const keysFor=id=>{const all=keysOf(id),l=all.filter(c=>!MOVED.test(c)&&c!=='Mouse0');return [...new Set((l.length?l:all).map(keyName))]};
function both(what){
 const k=[],p=[];
 for(const w of what.split(' ')){
  if(w==='mouse')k.push('Mouse');else if(w==='wheel')k.push('Mouse wheel');else if(w.startsWith('key:'))k.push(w.slice(4).replace(/_/g,' '));else if(w.startsWith('pad:')){const s=w.slice(4);p.push(isNaN(s)?s:+s)}
  else if(w==='twice'){const a=keysFor(own('keys')?'over':'boost')[0],b=padOf(own('pad')?'over':'boost')[0];if(a)k.push(...own('keys')?[a]:[a,a]);if(b!==undefined)p.push(...own('pad')?[b]:[b,b])}
  else{k.push(...keysFor(w).slice(0,2));const b=padOf(w);if(b.length)p.push(...b.slice(0,2));else{const a=prefs.pad.sticks[JOB[w]];if(a>=0&&!p.includes(AXIS[a]))p.push(AXIS[a])}}
 }
 return [k,p];
}
const nameOf=k=>typeof k==='number'?buttonName(k):WAY[AXIS.indexOf(k)]||(k==='left'?'Left stick':k==='right'?'Right stick':k==='cross'?'Cross':'');
export const html=what=>{const [k,p]=both(what);return '<span class="k">'+k.map(kbd).join('')+'</span><span class="p">'+p.map(k=>svgOf(k,nameOf(k))).join('')+'</span>'};
export function sign(what){const e=document.createElement('span');e.className='sign';e.setAttribute('data-sign',what);e.innerHTML=html(what);return e}
// A sentence on the page.
export function write(e,t){
 const all=[pieces(t,'keys'),pieces(t,'pad')],one=(l,c)=>'<span class="'+c+'">'+l.map(p=>typeof p==='string'?esc(p):p.key?kbd(p.name):svgOf(p.k,p.name)).join('')+'</span>';
 e.innerHTML=signed(t)?'<span class="sign words">'+one(all[0],'k')+one(all[1],'p')+'</span>':esc(t);
}
// Everything on the page anew, after a key or a button has moved.
export function refresh(){for(const e of document.querySelectorAll('[data-sign]'))e.innerHTML=html(e.getAttribute('data-sign'))}
refresh();

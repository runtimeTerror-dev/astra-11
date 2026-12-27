// Every action with its key and its button, and how another one is put in its place: choose it, press the new one. Also what both pages say about it.
import {ACTIONS,ask,clearMap,keysOf,padOf,setKey,setPad} from '../fly/hands.js';
import {$} from '../page/observatory.js';
import {ping} from './flight.js';
import {svgOf} from './glyphs.js';
import {pad} from './pad.js';
import {buttonName,html,keyName,refresh} from './prompts.js';
import {button,el,syncAll} from './widgets.js';

const NAME={wings:'Wings by hand, again for automatic',look:'Look around while held',act:'What the place offers'};
export const nameOf=id=>id==='twice'?'Double Boost':id==='again'?$('respawn').textContent:NAME[id]||ACTIONS.find(a=>a.id===id)?.name||'';
export const note=t=>{for(const id of ['g_said','k_said']){const e=$(id);if(e)e.textContent=t}};
// After anything has moved: the signs everywhere on the page, and the settings.
export const renew=()=>{refresh();syncAll();fillKeys()};
// What has become of it, in a sentence. r: what setKey and setPad give back.
export function told(r,id,which){
 if(!r.ok){note(r.why+'. Nothing has changed.');return}
 renew();ping('click');const pad_=which==='pad',name=pad_?buttonName:keyName,at=i=>name((pad_?padOf:keysOf)(i)[0]);
 note(nameOf(id)+' is on '+at(id)+' now.'+(r.swap?' '+nameOf(r.swap)+(r.lost?' has no '+(pad_?'button':'key')+' any more.':r.to===undefined?' stays on '+at(r.swap)+'.':' has moved to '+name(r.to)+'.'):''));
}
// ---- The new one, now ----
let waiting=null;
export const asks=()=>!!waiting;
export function stopAsking(){if(!waiting)return false;waiting();note('Nothing has changed.');return true}
export function wait(id,e,which){
 stopAsking();const key=which==='keys';e.classList.add('waits');e.innerHTML='<i>'+(key?'Press a key':'Press a button')+'</i>';ping('click');
 note(nameOf(id)+': '+(key?'press the new key. Esc keeps the old one.':pad.on?'press the new button. Menu keeps the old one.':'no controller is there. Press a button on it first.'));
 const over=()=>{waiting=null;ask.key=ask.button=null;clearTimeout(late);e.classList.remove('waits');renew();e.focus({preventScroll:true})},late=setTimeout(()=>{if(waiting===over){over();note('Nothing was pressed. Nothing has changed.')}},9000);waiting=over;
 if(key)ask.key=c=>{over();told(setKey(id,c),id,'keys')};else ask.button=i=>{over();if(i===9)note('Nothing has changed.');else told(setPad(id,i),id,'pad')};
}
// ---- The page ----
const GROUPS=[['Flying',['go','stop','left','right','up','down','rollLeft','rollRight','lift','sink']],['Boost',['boost','twice','over']],['Looking',['seat','look','back','centre','bare']],['Getting about',['places','course','act','again','pause']],['Craft',['engines','wings']],['Page',['sound','snap','full']]];
// The difference between the two, wherever they are laid.
export const TWO='Boost lasts as long as you like. Double Boost has a charge that fills again by itself.';
const STICK=/^(left|right|up|down|rollLeft|rollRight)$/;
export function buildKeys(){
 const G=GROUPS.map(([h,l])=>{
  const g=el('div','group',el('h3','',h));
  for(const id of l){const n=el('span'),k=el('button','at'),b=el('button','at');n.setAttribute('data-name',id);k.setAttribute('data-key',id);b.setAttribute('data-button',id);k.onclick=()=>wait(id,k,'keys');b.onclick=()=>wait(id,b,'pad');g.append(el('div','move',n,k,b))}
  if(h==='Boost')g.append(el('p','fine','Press boost twice quickly for Double Boost, or give it a key of its own. '+TWO));if(h==='Flying')g.append(el('div','row','Aim the nose ',el('kbd','','Mouse')));if(h==='Looking')g.append(el('div','row','Camera distance ',el('kbd','','Mouse wheel')));return g});
 const said=el('p','#k_said','Choose a key or a button to put another one in its place.');said.setAttribute('role','status');
 const back=(which,words)=>{clearMap(which);renew();note(words);ping('click')};
 $('p_keys').append(el('div','head',said,button('Keys as delivered','quiet',()=>back('keys','All keys are where they were delivered.')),button('Buttons as delivered','quiet',()=>back('pad','All buttons and sticks are where they were delivered.'))),
  el('div','groups',el('div','',G[0]),el('div','',G[1],G[2],G[4]),el('div','',G[3],G[5],el('p','fine','In full screen Ctrl descends as well, in Chrome and Edge.'))));
}
function fillKeys(){
 for(const e of document.querySelectorAll('[data-name]')){const id=e.getAttribute('data-name');e.textContent=id==='over'?'The same with one press':nameOf(id)}
 for(const e of document.querySelectorAll('[data-key]')){const id=e.getAttribute('data-key'),two=id==='twice',one=two?keysOf('boost').slice(0,1).map(keyName):[...new Set(keysOf(id).map(keyName))].slice(0,3),l=two?[...one,...one]:one;e.innerHTML=l.length?l.map(n=>'<kbd>'+n.replace('<','&lt;')+'</kbd>').join(''):'<i>none</i>';e.setAttribute('aria-label',nameOf(id)+', key '+(l.join(', ')||'none'));e.disabled=two||id==='pause'}
 for(const e of document.querySelectorAll('[data-button]')){
  const id=e.getAttribute('data-button'),two=id==='twice',one=padOf(two?'boost':id).slice(0,two?1:9),l=two?[...one,...one]:one,way=STICK.test(id)&&!l.length?html(id).match(/<span class="p">(.*)<\/span>$/)[1]:'';
  e.innerHTML=l.map(b=>svgOf(b,buttonName(b))).join('')||way||'<i>none</i>';e.setAttribute('aria-label',nameOf(id)+', button '+(l.map(buttonName).join(', ')||(way?'stick':'none')));e.disabled=two||id==='pause'}
}

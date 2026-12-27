// The page for the controller. The drawing in the middle does what the hands do, so it is the test as well, and choosing a part of it lets one lay
// something else there. Under it the sticks, the triggers, the two boosts and the vibration, each with what it does at that moment beside its setting.
import {now} from '../base/clock.js';
import {padDefaults,prefs,savePrefs} from '../base/prefs.js';
import {systems} from '../base/systems.js';
import {ACTIONS,clearOne,cross,curve,keysOf,padOf,pull,ring,setPad,setStick,STICKS,stickOf,twoPresses} from '../fly/hands.js';
import {$} from '../page/observatory.js';
import {ping} from './flight.js';
import {svgOf} from './glyphs.js';
import {buildKeys,nameOf,note,renew,stopAsking,told,TWO,wait} from './keypage.js';
import {measureCentre,pad} from './pad.js';
import {ART,moveArt} from './padart.js';
import {buttonName,pressTwice,write} from './prompts.js';
import {button,check,choice,column,drawn,el,slider,sync} from './widgets.js';

const P=()=>prefs.pad,keep=()=>savePrefs(),touch=()=>systems.find(s=>s.name==='touch'&&!s.off),clamp=(x,a,b)=>x<a?a:x>b?b:x;
const times=v=>v.toFixed(2)+'×',part=v=>Math.round(100*v)+'%';
// A setting that lies in prefs.pad under that name, and is in force at once.
const slide=(k,words,min,max,step,show,done)=>slider({id:'g_'+k,words,min,max,step,show,done,get:()=>P()[k],set:v=>{P()[k]=v;keep();drawCurve()}});
const tick=(k,words)=>check({id:'g_'+k,words,get:()=>P()[k],set:v=>{P()[k]=+v;keep();ping('click')}});

// ---- Which controller it is ----
// Their numbers: an Elite Series 2 by cable, by Bluetooth as it was and as it is, then the others that come by Bluetooth.
const ELITE=/product: *(0b00|0b05|0b22)/i,AIR=/product: *(0b22|0b05|0b13|0b20|02e0|02fd)/i;
function who(){
 const id=pad.id||'',cable=/xinput/i.test(id),elite=ELITE.test(id),xbox=/xinput|xbox|045e/i.test(id),sony=/054c|dualsense|dualshock/i.test(id),own=padOf('over')[0]??padOf('boost')[0],way=AIR.test(id)?', by Bluetooth':cable||elite?', by cable or adapter':'';
 if(!pad.on)return pad.lost?['The controller is gone','Press the Xbox button on it, or plug it in. It is found by itself.']:['No controller yet','Switch it on and press any button on it. Only then does the browser show it. For Bluetooth it has to be paired with Windows first.'];
 return [(elite?'Xbox Elite Series 2':xbox?'Xbox controller':sony?'PlayStation controller':id.replace(/\s*\(.*$/,'')||'Controller')+way,!pad.known?'The browser does not know its layout. Lay the buttons where you want them.':elite||cable?(elite?'Its paddles press':'The paddles of an Elite press')+' B and Y on the right, A and X on the left while a profile light is on.'+(own===undefined?'':' Give one of them '+buttonName(own)+' in the Xbox Accessories app, and it fires Double Boost.'):'All its buttons are known.'];
}
// What of it can be moved, or why nothing is.
function reach(){
 const s=touch()?.state?.();if(!pad.on||!s)return '';if(s.why)return s.why+'.';
 return s.reach==='triggers'?'The browser speaks to four motors here. Feel each one. When a trigger stays still nothing is lost, the grips carry all that matters.':'The browser speaks to the motors in the grips here, not to the triggers.';
}
const feel=k=>{touch()?.try?.(k)};

// ---- What a part of it does ----
const LEFTS=[6,4,'left',10,12,14,15,13,8],RIGHTS=[7,5,3,2,1,0,'right',11,9],WAYS={left:[0,1],right:[2,3]};
const jobOn=axis=>STICKS.find(s=>stickOf(s.id)===axis),SHORT={steer:'Turn',nose:'nose',roll:'Roll',tilt:'look',gas:'accelerate'};
function doing(b){
 if(WAYS[b]){const t=WAYS[b].map(i=>SHORT[jobOn(i)?.id]?.toLowerCase()).filter(Boolean).join(', ');return t?t[0].toUpperCase()+t.slice(1):'Nothing'}
 return b===9?'Pause, resume':ACTIONS.filter(a=>padOf(a.id).includes(b)).map(a=>a.id==='boost'?'Boost, twice for Double Boost':nameOf(a.id)).join(', ')||'Nothing';
}
const mark=b=>{for(const g of $('g_art').querySelectorAll('.b'))g.classList.toggle('sel',b!==null&&g.getAttribute('data-b')===String(b==='left'?10:b==='right'?11:b))};
function row(b,side){
 const e=button('','does '+side,()=>WAYS[b]?chooseStick(b,e):b===9?note('Menu always opens and closes this menu.'):chooseButton(b,e));e.setAttribute('data-does',b);
 e.onpointerenter=e.onfocus=()=>mark(b);e.onpointerleave=e.onblur=()=>mark(null);return e;
}
function fillRow(e){const k=e.getAttribute('data-does'),b=isNaN(k)?k:+k,t=doing(b),s=svgOf(b,WAYS[b]?b==='left'?'Left stick':'Right stick':buttonName(b)),w='<span>'+t+'</span>';e.innerHTML=e.classList.contains('l')?w+s:s+w;e.classList.toggle('none',t==='Nothing')}
let extra=0;
function fillSides(){
 // More buttons than the seventeen that every controller has: paddles that Windows gives to the browser, or a button to share pictures.
 const more=Math.max(0,Math.min(8,pad.value.length-17));if(more!==extra){extra=more;$('g_more').replaceChildren(...Array.from({length:more},(_,i)=>row(17+i,'r')))}
 for(const e of document.querySelectorAll('[data-does]'))fillRow(e);
}
// ---- Something else for it ----
let picking=null;
// lists: [[heading, [[words, whether it is so now, what choosing it does], ...]], ...]
// It lies over what is seen of the page, and until it is put away nothing else can be reached.
function choose(b,title,lists,from){
 const p=$('g_pick'),rest=[$('leaf'),...document.querySelectorAll('#hold header,#hold footer')],shut=()=>{p.hidden=true;for(const e of rest)e.inert=false;picking=null;mark(null);from.focus({preventScroll:true})};picking=shut;ping('click');
 p.replaceChildren(drawn('<h3>What '+svgOf(b,title)+' does</h3>'),el('div','lists',...lists.map(([h,l])=>el('div','',...(h?[el('p','fine',h)]:[]),el('div',l.length>8?'picks three':'picks',...l.map(([words,on,go])=>{const e=button(words,'',()=>{shut();go()});e.setAttribute('aria-pressed',on);return e}))))),el('p','fine','Back keeps it as it is.'));
 p.hidden=false;for(const e of rest)e.inert=true;const all=[...p.querySelectorAll('button')];(all.find(e=>e.getAttribute('aria-pressed')==='true')||all[0]).focus({preventScroll:true});
}
function chooseButton(b,from){
 const is=id=>padOf(id).includes(b),none=()=>{for(const a of ACTIONS)if(a.id!=='pause'&&is(a.id)){const l=padOf(a.id).filter(x=>x!==b);clearOne('pad',a.id);if(l.length)setPad(a.id,l[0])}renew();ping('click');note(buttonName(b)+' does nothing now.')};
 choose(b,buttonName(b),[['',[...ACTIONS.filter(a=>a.id!=='pause').map(a=>[nameOf(a.id),is(a.id),()=>told(setPad(a.id,b),a.id,'pad')]),['Nothing',doing(b)==='Nothing',none]]]],from);
}
const WHERE=['the left stick, sideways','the left stick, up and down','the right stick, sideways','the right stick, up and down'];
function chooseStick(b,from){
 const set=(id,axis)=>{const r=setStick(id,axis),name=i=>STICKS.find(s=>s.id===i).name;renew();ping('click');note(name(id)+(axis<0?' is on no stick now.':' is on '+WHERE[axis]+' now.')+(r.swap?' '+name(r.swap)+(stickOf(r.swap)<0?' is on no stick any more.':' has moved to '+WHERE[stickOf(r.swap)]+'.'):''))};
 choose(b,b==='left'?'the left stick':'the right stick',WAYS[b].map(axis=>[axis&1?'Up and down':'Sideways',[...STICKS.map(s=>[s.name,stickOf(s.id)===axis,()=>set(s.id,axis)]),['Nothing',!jobOn(axis),()=>{const j=jobOn(axis);if(j)set(j.id,-1)}]]]),from);
}
const LAYOUT={usual:{steer:0,nose:1,roll:2,tilt:3,gas:-1},other:{steer:2,nose:3,roll:0,tilt:1,gas:-1},plane:{steer:2,nose:1,roll:0,tilt:3,gas:-1}},lies=()=>Object.keys(LAYOUT).find(k=>STICKS.every(s=>LAYOUT[k][s.id]===stickOf(s.id)))||'own';

// ---- The curve, the rings, the triggers ----
const CURVE='<svg class="curve" viewBox="0 0 240 92" aria-hidden="true"><path class="h" d="M8 84H232M8 84V8M120 84V8M232 84V8M8 46H232"/><path class="line" d=""/><circle class="dot" r="3.6" cx="8" cy="84"/></svg>';
const RING=n=>'<svg class="ring" viewBox="-52 -52 104 104" aria-hidden="true" data-ring="'+n+'"><circle class="w" r="46"/><circle class="far" r="44"/><path class="h" d="M-46 0H46M0-46V46"/><circle class="near" r="5"/><circle class="raw" r="3.4"/><circle class="dot" r="3.6"/></svg>';
const PULLS='<i data-side="6"><b></b><u></u><u></u></i><i data-side="7"><b></b><u></u><u></u></i>';
function drawCurve(){
 const c=$('g_curve');if(!c)return;const S=P();let d='';for(let i=0;i<=48;i++){const x=i/48;d+=(i?'L':'M')+(8+224*x).toFixed(1)+' '+(84-76*curve(pull(x,S.dead,S.edge),S.soft)).toFixed(1)}c.querySelector('.line').setAttribute('d',d);
 for(const r of document.querySelectorAll('[data-ring]')){r.querySelector('.near').setAttribute('r',(46*(r.getAttribute('data-ring')==='0'?S.dead:S.dead2)).toFixed(1));r.querySelector('.far').setAttribute('r',(46*S.edge).toFixed(1))}
 for(const e of document.querySelectorAll('[data-side]')){const u=e.querySelectorAll('u'),way=e.getAttribute('data-side')==='6'?'right':'left';[S.slack,S.full].forEach((v,i)=>{u[i].style[way]=(100*v).toFixed(1)+'%'})}
}
// The middle that was learnt lies at nought, and both ends stay where they are.
const even=i=>{const x=pad.axes[i]||0,m=P().centre?.[i]||0,d=x-m;return d>0?d/(1-m):d/(1+m)};
let measuring=false;
async function measure(e){
 if(measuring)return;measuring=true;e.textContent='Let go of both sticks';const r=await measureCentre();measuring=false;e.textContent='Measure the middle anew';renew();ping(r.ok?'click':'warn');
 const c=P().centre||[0,0,0,0],off=k=>part(Math.hypot(c[2*k],c[2*k+1]));note(r.ok?'Measured. The left stick rests '+off(0)+' beside its middle, the right one '+off(1)+'. Both count as middle now.':r.why+'.');
}

// ---- Trying it ----
const live={on:false,test:false,moved:0,was:[],told:'',hold:0},twice={on:false,down:-1,up:-1,again:-1,till:0,key:false},LONG=.6; // LONG: seconds from end to end of the strip for the double press
function test(on){live.test=on;$('g_try').textContent=on?'Stop trying':'Try every button';$('g_try').setAttribute('aria-pressed',on);note(on?'Press, pull and turn anything. Nothing of it flies. Menu, or B held for a second, ends it.':'')}
function tryTwice(on){Object.assign(twice,{on,down:-1,up:-1,again:-1,till:now()+15e3});$('g_twice').textContent=on?'Stop trying':'Try it';$('g_twice').setAttribute('aria-pressed',on);$('g_strip').classList.toggle('on',on);say2(on?'Press '+pressTwice()+' as you do in flight.':'')}
const say2=t=>write($('g_how'),t);
// Boost has been pressed at t. The rule is that of the flight: the first press is a tap, and what counts is the time from letting go of it to the second.
function tapped(t){
 const T=twice;T.till=t+15e3;
 if(T.down<0||T.again>=0||t-Math.max(T.up,T.down)>1000*(LONG+.25)){T.down=t;T.up=T.again=-1;say2('Once is boost.');ping('hover');return}
 if(T.up<0)T.up=T.down;T.again=t;const held=(T.up-T.down)/1000,d=(t-T.up)/1000,fits=twoPresses(T.down/1000,T.up/1000,t/1000);
 say2(!fits&&d<=P().tap?'The first was held for '+held.toFixed(2)+' s. Only tap it.':d.toFixed(2)+' s between them. '+(fits?'Double Boost.':'Too slow for Double Boost. Allow more time, or be quicker.'));if(fits)feel('boosts');ping(fits?'gate':'hover');
}
const freed=t=>{const T=twice;if(T.on&&T.down>=0&&T.up<0)T.up=t};

// ---- The page, built once ----
let built=false;
function build(){
 if(built)return;built=true;
 const head=drawn('<i></i><div><b id="g_name"></b><small id="g_about"></small></div>','#g_who'),tries=button('Try every button','quiet',()=>{test(!live.test);ping('click')});tries.setAttribute('id','g_try');head.append(tries);
 const art=drawn(ART,'#g_art'),said=el('p','#g_said');said.setAttribute('role','status');art.append(said);
 art.onclick=e=>{const b=e.target.closest?.('.b')?.getAttribute('data-b');if(b)[...document.querySelectorAll('[data-does]')].find(x=>x.getAttribute('data-does')===b)?.click()};
 const middle=button('Measure the middle anew','quiet',()=>measure(middle)),go=button('Try it','quiet',()=>{tryTwice(!twice.on);ping('click')});go.setAttribute('id','g_twice');
 const own=button('','quiet own',()=>wait('over',own,'pad'));sync(()=>{own.replaceChildren('A button of its own ',padOf('over').length?drawn(svgOf(padOf('over')[0],buttonName(padOf('over')[0]))):el('i','','none'))});
 const felt=(k,words)=>el('div','feels',slide(k,words,0,1.5,.05,part,()=>feel(k)),button('Feel it','',()=>feel(k),'Feel '+words.toLowerCase()));
 const motors=el('div','#g_motors',...[['strong','Left grip'],['weak','Right grip'],['left','Left trigger'],['right','Right trigger']].map(([k,w])=>button(w,'quiet',()=>feel(k),'Feel the motor in the '+w.toLowerCase())));
 const lines=column('Sticks',choice({id:'g_sticks',words:'Layout',of:[['usual','Left stick flies'],['other','Right stick flies'],['plane','Left stick rolls, as in a plane'],['own','My own']],get:lies,set:v=>{if(LAYOUT[v]){P().sticks={...LAYOUT[v]};keep()}renew();ping('click')}}),
   slide('turn','Turning',.4,1.8,.05,times),slide('nose','Nose up and down',.4,1.8,.05,times),slide('roll','Rolling',.4,1.8,.05,times),slide('look','Looking around',.4,2,.05,times),tick('invert','Invert pitch'),tick('invertLook','Invert looking up and down'),el('p','#g_flick'));
 const zones=column('Middle and edge',drawn(CURVE,'#g_curve'),slide('soft','Soft middle',0,1,.05,part),drawn(RING(0)+RING(1),'rings'),slide('dead','Dead zone, left stick',0,.35,.01,part),slide('dead2','Dead zone, right stick',0,.35,.01,part),slide('edge','All the way out at',.7,1,.01,part),middle);
 const boost=column('Triggers',drawn(PULLS,'pulls'),slide('slack','Play before a trigger acts',0,.3,.01,part),slide('full','Trigger full at',.5,1,.01,part),el('h3','','Boost and Double Boost'),el('p','fine first',TWO),slide('tap','Time for the second press',.15,.45,.01,v=>v.toFixed(2)+' s'),
   drawn('<i></i><b></b><b></b>','#g_strip'),el('div','tryline',go,el('p','#g_how')),choice({id:'g_over',words:'A quick double press',of:[['auto','Runs on by itself'],['hold','Only while held']],get:()=>P().over,set:v=>{P().over=v;keep();ping('click')}}),own);
 const shake=column('Vibration',tick('feel','On'),felt('strength','Overall strength'),felt('engines','Engines'),felt('boosts','Boosts'),felt('surroundings','Surroundings'),felt('impacts','Impacts'),el('p','#g_reach'),motors);
 const main=el('div','#g_main',head,el('div','#g_map',el('div','side',...LEFTS.map(b=>row(b,'l'))),art,el('div','side',...RIGHTS.map(b=>row(b,'r')))),el('div','#g_more'),el('div','cols',lines,zones,boost,shake),
  button('Controller as delivered','quiet',()=>{prefs.pad=padDefaults();keep();renew();note('Everything on this page is as it was delivered.');ping('click')}));
 $('p_pad').append(main);sync(()=>{const r=stickOf('roll');$('g_flick').hidden=r<0;$('g_flick').textContent='Flick the '+(r>1?'right':'left')+' stick '+(r&1?'up or down':'to a side')+' and let go: one whole barrel roll.'});sync(fillSides);sync(drawCurve);buildKeys();
}
const ends=()=>{if(stopAsking())return true;if(picking){picking();return true}if(live.test){test(false);return true}if(twice.on){tryTwice(false);return true}return false};
const A=[0,0,0,0];
export const padPage={
 show(p){build();if(picking)picking();live.on=p==='pad';if(p==='pad'||p==='keys')renew();if(p!=='pad'){if(live.test)test(false);if(twice.on)tryTwice(false)}},
 // Puts away what stands in front of the page. True when there was something.
 back:()=>built&&ends(),
 // A button or a key while something is being tried. True: it was for that.
 press(i,t){
  if(twice.on&&padOf('boost').includes(i)){tapped(t);twice.key=false;return true}
  if(!live.test)return false;note(buttonName(i)+'. '+doing(i)+'.');return true;
 },
 // It was let go of.
 release(i,t){if(padOf('boost').includes(i))freed(t)},
 busy:()=>live.test,
 key(code,t){if(!twice.on||!keysOf('boost').includes(code))return false;tapped(t);twice.key=true;return true},
 keyUp(code,t){if(keysOf('boost').includes(code))freed(t)},
 // Once a picture while the menu is open.
 live(t){
  if(!built)return;const v=pad.value,a=pad.axes;
  for(let i=0;i<v.length;i++){if(Math.abs(v[i]-(live.was[i]||0))>.02)live.moved=t;live.was[i]=v[i]}if(a.some(x=>Math.abs(x)>.3))live.moved=t;
  if(live.test){live.hold=v[1]>.5?live.hold||t:0;if(live.hold&&t-live.hold>1000){live.hold=0;test(false)}}
  if(!live.on)return;
  const [name,about]=who(),r=reach(),all=name+about+r;if(live.told!==all){live.told=all;$('g_name').textContent=name;$('g_about').textContent=about;$('g_reach').textContent=r;$('p_pad').classList.toggle('off',!pad.on);fillSides()}
  $('g_who').querySelector('i').style.opacity=pad.on?(.45+.55*Math.max(0,1-(t-live.moved)/400)).toFixed(2):.2;
  const shakes=touch()?.state?.().now;moveArt($('g_art').firstChild,pad,shakes);
  $('g_motors').querySelectorAll('button').forEach((e,i)=>{const x=shakes?shakes[i]:0;if(e.x!==x)e.style.setProperty('--m',e.x=x)});
  // What the stick is, hollow, and what the flight gets of it.
  const S=P(),c=[0,1,2,3].map(even),L=Math.min(1,Math.hypot(c[0],c[1])),d=$('g_curve').querySelector('.dot');d.setAttribute('cx',(8+224*L).toFixed(1));d.setAttribute('cy',(84-76*curve(pull(L,S.dead,S.edge),S.soft)).toFixed(1));
  for(const e of document.querySelectorAll('[data-ring]')){
   const k=+e.getAttribute('data-ring'),w=e.querySelector('.raw'),q=e.querySelector('.dot'),put=(o,x,y)=>{o.setAttribute('cx',(46*clamp(x,-1.05,1.05)).toFixed(1));o.setAttribute('cy',(46*clamp(y,-1.05,1.05)).toFixed(1))};
   (stickOf('nose')>>1===k?ring:cross)(c[2*k],c[2*k+1],k?S.dead2:S.dead,S.edge,A,2*k);put(w,c[2*k],c[2*k+1]);put(q,curve(A[2*k],S.soft),curve(A[2*k+1],S.soft));e.classList.toggle('in',A[2*k]!==0||A[2*k+1]!==0);
  }
  for(const e of document.querySelectorAll('[data-side]')){const x=v[+e.getAttribute('data-side')]||0;e.firstChild.style.width=(100*x).toFixed(1)+'%';e.classList.toggle('in',x>S.slack)}
  if(!twice.key&&!padOf('boost').some(b=>v[b]>.4))freed(t); // in case nobody said so
  if(twice.on||twice.down>=0){
   // From letting go on the second mark runs along the strip, and stays where the second press was.
   const T=twice,s=$('g_strip').children,x=T.up<0?0:clamp(((T.again>=0?T.again:t)-T.up)/1000/LONG,0,1);s[1].style.opacity=T.down<0?0:1;s[2].style.opacity=T.up<0?0:T.again>=0?1:.6;s[2].style.left=(100*x).toFixed(1)+'%';
   if(twice.on&&t>twice.till)tryTwice(false);
  }
  $('g_strip').firstChild.style.width=(100*S.tap/LONG).toFixed(1)+'%';
 },
};

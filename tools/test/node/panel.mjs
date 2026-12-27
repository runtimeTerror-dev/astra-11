// What is set on the pages for the hands is in force at once, is there again after a reload, and goes back to how it was delivered.
//   node tools/test/node/panel.mjs [-show]
import {boot,bad} from '../lab/lib.mjs';
const show=process.argv.includes('-show');let wrong=0;const store={};
const is=(what,a,b=true)=>{a=JSON.stringify(a);b=JSON.stringify(b);const ok=a===b;if(!ok)wrong++;if(!ok||show)console.log((ok?'  ok    ':'  WRONG ')+what+(ok?'':': '+a+', should be '+b))};
const page=async()=>{const P=await boot({muteErrors:true,store});P.ev("turnTo('pad',true)");return P},E=(P,id)=>P.document.getElementById(id),kept=()=>JSON.parse(store['astra-flight']||'{}').prefs||{};
const said=P=>E(P,'k_said').textContent,words=P=>[...E(P,'hold').querySelectorAll('button')],press=(P,t)=>words(P).find(b=>b.textContent===t).onclick();
let P=await page();const DELIVERED=P.ev('JSON.stringify(prefs.pad)'),KEYS=P.ev('JSON.stringify(ACTIONS.map(a=>[a.id,keysOf(a.id),padOf(a.id)]))');
// ---- Every slider, every box, every list
const want={};
for(const k of ['turn','nose','roll','look','soft','dead','dead2','edge','slack','full','tap','strength','engines','boosts','surroundings','impacts']){
 const e=E(P,'g_'+k);if(!e){is('there is a slider for '+k,false);continue}const lo=+e.getAttribute('min'),hi=+e.getAttribute('max'),v=+(lo+.25*(hi-lo)).toFixed(2);
 is(k+' shows what it is',+e.value,P.ev('prefs.pad.'+k));e.value=v;e.oninput();want[k]=v;is(k+' is in force at once',P.ev('prefs.pad.'+k),v);is(k+' is kept',kept().pad?.[k],v);
}
for(const k of ['invert','invertLook','feel']){const e=E(P,'g_'+k),v=!P.ev('prefs.pad.'+k);e.checked=v;e.onchange();want[k]=+v;is(k+' is in force and kept',[P.ev('prefs.pad.'+k),kept().pad[k]],[+v,+v])}
{const e=E(P,'g_over');e.value='hold';e.onchange();want.over='hold';is('Double Boost only while held',kept().pad.over,'hold')}
{const e=E(P,'g_sticks');e.value='plane';e.onchange();is('sticks as in a plane',P.ev("['steer','nose','roll','tilt','gas'].map(stickOf)"),[2,1,0,3,-1]);is('and kept',kept().pad.sticks.roll,0)}
P.ev("setStick('gas',0)");P.ev('renew()');is('no layout of the list any more: it says so',E(P,'g_sticks').value,'own');
// ---- Another key, another button
const lay=(id,which,x)=>{P.ev("wait('"+id+"',document.getElementById('hold').querySelectorAll('.at').find(e=>e.getAttribute('data-"+(which==='pad'?'button':'key')+"')==='"+id+"'),'"+which+"')");P.ev(which==='pad'?'ask.button('+x+')':"ask.key('"+x+"')")};
lay('boost','keys','KeyZ');is('boost on another key',[P.ev("keysOf('boost')[0]"),said(P)],['KeyZ','Boost is on Z now.']);is('its sign has moved with it',P.ev("html('boost')").includes('<kbd>Z</kbd>'));
lay('boost','keys','Escape');is('Esc is refused',[P.ev("keysOf('boost')[0]"),/Nothing has changed/.test(said(P))],['KeyZ',true]);
lay('boost','keys','F5');is('F5 is refused with a reason',said(P).length>28&&/Nothing has changed/.test(said(P)));
lay('boost','keys','ControlLeft');is('Ctrl is refused with a reason: in a window it steers nothing, and with W it closes the page',[P.ev("keysOf('boost')[0]"),/Ctrl/.test(said(P))&&/Nothing has changed/.test(said(P))],['KeyZ',true]);
const y=P.ev("padOf('seat')[0]");lay('boost','pad',y);is('boost on a button that was taken: they change places, and it says so',[P.ev("padOf('boost')"),P.ev("padOf('seat')"),/has moved to LB/.test(said(P))],[[y],[4],true]);
lay('boost','pad',9);is('Menu stays with the pause',P.ev("padOf('boost')"),[y]);
P.ev("wait('lift',document.getElementById('hold').querySelectorAll('.at')[0],'keys')");is('while it waits, Back means the old one',[P.ev('padPage.back()'),P.ev('ask.key'),P.ev('padPage.back()')],[true,null,false]);
// ---- The place to try the double press: what counts is from letting go to the next press, by the clock of the hand
P.ev('prefs.pad.tap=.28');for(const [what,up,again,is_] of [['quick',90,250,/^0\.16 s between them\. Double Boost\.$/],['slow fingers',200,450,/Double Boost\.$/],['too slow',90,450,/^0\.36 s .*Too slow/],['held, then pressed',400,500,/held for 0\.40 s\. Only tap it/]]){
 P.ev('tryTwice(true)');const b=P.ev("padOf('boost')[0]");P.ev('menuPad('+b+',1)');P.ev('menuPad('+b+',1+'+up/1000+',true)');P.ev('menuPad('+b+',1+'+again/1000+')');const t=E(P,'g_how').textContent;is('double press, '+what+': '+t,is_.test(t));P.ev('tryTwice(false)');
}
P.ev('prefs.pad.tap='+want.tap);
// ---- The two ways to Double Boost stand in the table, and follow the keys
{const cell=(w,id)=>[...E(P,'p_keys').querySelectorAll('.at')].find(e=>e.getAttribute(w)===id),two=P.ev("keyName(keysOf('boost')[0])");is('Double Boost: the key of boost twice',cell('data-key','twice').textContent,two+two);is('the same with one press: none',cell('data-key','over').textContent,'none');is('on the controller two signs, and one of its own',['twice','over'].map(id=>cell('data-button',id).querySelectorAll('svg').length),[2,1]);}
// ---- Reload
const pad=P.ev('JSON.stringify(prefs.pad)'),keys=P.ev('JSON.stringify(ACTIONS.map(a=>[a.id,keysOf(a.id),padOf(a.id)]))');bad(P);
P=await page();is('after a reload the settings are there',P.ev('JSON.stringify(prefs.pad)'),pad);is('and the keys and buttons',P.ev('JSON.stringify(ACTIONS.map(a=>[a.id,keysOf(a.id),padOf(a.id)]))'),keys);
is('and the page shows them',[+E(P,'g_turn').value,E(P,'g_invert').checked,E(P,'g_over').value],[want.turn,true,'hold']);
// ---- As it was delivered
P.ev("turnTo('keys',true)");press(P,'Keys as delivered');press(P,'Buttons as delivered');is('keys and buttons as delivered',P.ev('JSON.stringify(ACTIONS.map(a=>[a.id,keysOf(a.id),padOf(a.id)]))'),KEYS);
P.ev("turnTo('pad',true)");press(P,'Controller as delivered');const sorted=t=>JSON.stringify(Object.entries(JSON.parse(t)).filter(([k])=>k!=='centre').sort());is('the whole page as delivered',sorted(P.ev('JSON.stringify(prefs.pad)')),sorted(DELIVERED));is('and what it shows',[+E(P,'g_turn').value,E(P,'g_sticks').value],[1,'usual']);bad(P);
// ---- The ring is drawn in every picture, so it leaves nothing behind for the collector: every colour is written once and kept
{const {dial,always}=await import('../../../src/ui/charge.js'),no=()=>{},lamp={addColorStop:no},seen=new Set,g=new Proxy({globalAlpha:1},{get:(o,k)=>k in o?o[k]:k==='createRadialGradient'?()=>lamp:no,set:(o,k,v)=>{if(k==='globalAlpha')o[k]=v;else if(typeof v==='string')seen.add(v);return true}});
 const q={energy:70,most:100,lasts:7,phase:'burn',locked:false,low:false,over:1,wind:0,punch:0,open:12,t:1,gleam:9,vain:9,there:1};
 for(let i=0;i<7200;i++){q.t=i/60;q.energy=i*.05%100;q.low=q.energy<26;q.over=Math.min(1,i%600/60);q.punch=i%300<60?1-i%300/60:0;q.phase=i%900<700?'burn':'ready';g.globalAlpha=1;dial(g,0,0,24,q,no);g.globalAlpha=1;always(g,0,0,5.6,1,1,1,q.t)}
 is('two minutes of the ring write '+seen.size+' colours, less than 2500',seen.size<2500);}
P=await page();is('also after another reload',sorted(P.ev('JSON.stringify(prefs.pad)')),sorted(DELIVERED));if(P.errors.length)wrong++;bad(P);
console.log(wrong?wrong+' WRONG':'All right');process.exit(wrong?1:0);

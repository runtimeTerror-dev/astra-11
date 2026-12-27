// The whole page with controllers that come and go, in every state it can be in. Nothing may hang, nothing may flicker, and whoever loses one flies on by hand.
//   node tools/test/node/pads.mjs [-show]
import {boot,bad,LONG,real} from '../lab/lib.mjs';
const show=process.argv.includes('-show');let wrong=0;
const P=await boot({muteErrors:true,intervals:true});P.pads=[];P.ev('mirrorVapour=drawVapour=drawEmbers=()=>{}');
const is=(what,is_,want=true)=>{const a=JSON.stringify(is_),ok=a===JSON.stringify(want);if(!ok)wrong++;if(!ok||show)console.log((ok?'  ok    ':'  WRONG ')+what+(ok?'':': '+a+', should be '+JSON.stringify(want)+'  ['+now()+']'))};
const now=()=>P.A.flight.state+(P.ev('paused')?' paused':'')+' by '+P.ev('hand.by')+' v '+P.ev('craft.speed||0').toFixed(0)+(P.errors[0]?' ERROR '+P.errors[0].err?.stack?.split('\n').slice(0,3).join(' | '):'');
const make=(index,id='Xbox 360 Controller (XInput STANDARD GAMEPAD)',mapping='standard',n=17)=>({id,index,connected:true,mapping,timestamp:P.time,axes:[0,0,0,0],buttons:Array.from({length:n},()=>({pressed:false,touched:false,value:0}))});
const set=(p,i,v)=>{p.buttons[i]={pressed:v>.1,touched:v>0,value:v};p.timestamp=P.time},stick=(p,k,x,y)=>{p.axes[2*k]=x;p.axes[2*k+1]=y;p.timestamp=P.time};
const plug=async(p,on=true)=>{const l=P.pads;if(on)l[p.index]=p;else l[p.index]=null;p.connected=on;P.fire(P.window,on?'gamepadconnected':'gamepaddisconnected',{gamepad:p},false);await P.frame(2)};
const tap=async(p,i,frames=4)=>{set(p,i,1);await P.frame(frames);set(p,i,0);await P.frame(3)},sec=s=>P.frame(Math.round(s*P.hz));
const flying=async()=>{const t=real();while(P.A.flight.state!=='fly'&&real()-t<LONG&&!P.errors.length)await P.frame();return P.A.flight.state==='fly'};
const head=()=>P.document.getElementById('hold').querySelector('header').querySelector('h2').textContent;
const T=P.T,I=()=>P.ev('(()=>{const I=controls();return {go:+I.go.toFixed(2),stop:+I.stop.toFixed(2),steer:+I.steer.toFixed(2),nose:+I.nose.toFixed(2),roll:+I.roll.toFixed(2),boost:I.boost,lift:I.lift,sink:I.sink}})()'),NIL={go:0,stop:0,steer:0,nose:0,roll:0,boost:0,lift:false,sink:false};
await P.frame(5);
// ---- One that comes while the still view is there, and its first press begins the flight
const a=make(0);set(a,9,1);await plug(a);await P.frame(4);is('Menu in the still view begins a flight',P.A.flight.state!=='off');set(a,9,0);
await P.frame(2);await plug(a,false);await P.frame(3);is('gone while it loads: it goes on loading',P.A.flight.state!=='off');await plug(a);is('it flies',await flying());await sec(1);
is('what the screen says is for the controller only once it is used',P.ev('hand.by'),'keys');await tap(a,0,20);is('and then at once',[P.ev('hand.by'),P.document.body.classList.contains('pad')],['pad',true]);
// ---- Flying
set(a,7,.5);await sec(.5);{const i=I();is('half a trigger is about half',i.go>.4&&i.go<.6)}set(a,7,1);await sec(2);is('it flies off',P.ev('craft.speed')>60);
stick(a,0,.6,0);await sec(.4);is('the stick turns it',P.ev('craft.yawRate')>.15);stick(a,0,0,0);await sec(.6);is('and lets it be',Math.abs(P.ev('craft.yawRate'))<.02);
// ---- The great moment by controller
is('LB is boost',await (async()=>{set(a,4,1);await P.frame(1);const b=I().boost;await P.frame(3);set(a,4,0);await P.frame(4);return b})(),1);
set(a,4,1);await P.frame(3);is('LB once more within the window: Double Boost',[I().boost,P.ev('craft.burst.phase')],[2,'wind']);await sec(1);is('it burns while it is held',[I().boost,P.ev('craft.burst.phase'),P.ev('craft.over')>.9],[2,'burn',true]);
// ---- Lost in the middle of it
await plug(a,false);is('unplugged in Double Boost: paused, and nothing hangs',[P.ev('paused'),I(),P.ev('hand.by')],[true,NIL,'keys']);is('the menu says why',head(),'Controller lost');await sec(.5);
P.down('Escape');P.up('Escape');await sec(1);is('it flies on by keys, without thrust',[P.ev('paused'),I()],[false,NIL]);
await plug(a);await P.frame(3);is('back again, LB and RT still held as it comes: the trigger counts once it is taken up, the button not',[I().boost,I().go],[0,0]);
set(a,4,0);set(a,7,0);await P.frame(3);set(a,7,1);await P.frame(3);is('taken up again',I().go,1);
// ---- A pause with everything held
set(a,4,1);stick(a,0,.8,.2);await P.frame(4);await tap(a,9);is('Menu pauses, and nobody is told about a loss of long ago',[P.ev('paused'),head()],[true,'Flight paused']);is('held through it',[P.ev('thrust.boost'),P.ev('hand.down.size')],[false,0]);await tap(a,9);await P.frame(3);
is('after it LB waits to be pressed anew, trigger and stick go on',[I().boost,I().go,I().steer>.5],[0,1,true]);set(a,4,0);await P.frame(2);set(a,4,1);await P.frame(2);is('pressed anew',I().boost,1);set(a,4,0);stick(a,0,0,0);await P.frame(3);
// ---- Another window
P.blur();await P.frame(3);is('another window: paused',P.ev('paused'));await tap(a,9);is('the first press only brings the page to the front',P.ev('paused'));P.unhide();await P.frame(2);set(a,7,0);await tap(a,9);is('then it goes on',P.ev('paused'),false);
// ---- Gone and back while the menu is open, and the button of the map
await tap(a,9);await plug(a,false);is('gone while the menu is open: it says so',head(),'Controller lost');await plug(a);await P.frame(2);is('and that it is back',[P.ev('paused'),head()],[true,'Controller is back']);
await tap(a,8);is('View closes the map',P.ev('paused'),false);await tap(a,8);is('and opens it',[P.ev('paused'),head()],[true,'Flight paused']);await tap(a,5);await tap(a,8);is('from another page it leads there',[P.ev('paused'),P.ev('leaf')],[true,'go']);await tap(a,8);await P.frame(3);
// ---- Both at once, and no flicker
let turns=0,was=P.ev('hand.by');const watch=async(n,f)=>{for(let i=0;i<n;i++){f?.(i);await P.frame();const b=P.ev('hand.by');if(b!==was){turns++;was=b}}};
turns=0;await watch(120,i=>{stick(a,0,.5+.01*Math.sin(i),.05);if(i%20===5)P.down('KeyE');if(i%20===12)P.up('KeyE')});is('a stick held while a key is pressed again and again: the words stay',[turns,was],[0,'pad']);is('and both fly',await (async()=>{P.down('KeyE');await P.frame(2);const i=I();P.up('KeyE');return i.roll>0&&i.steer>.2})());
stick(a,0,0,0);await sec(.6);turns=0;await watch(120,i=>P.move(i%2?1:-1,i%3-1));is('a mouse that trembles beside it is no hand',[turns,was],[0,'pad']);
turns=0;await watch(60,i=>P.move(9,2));is('one that is moved is',[turns,was],[1,'keys']);
turns=0;P.down('KeyW');await watch(30);stick(a,0,.45,0);await watch(200,i=>{});P.up('KeyW');is('the stick is taken up while W is held',[turns,was],[1,'pad']);
// ---- Laid on the table so that it lies on its stick
stick(a,0,-.5,.1);await sec(3.5);P.down('KeyD');await watch(3);is('it lies on its stick, a key is pressed: only the key flies',[I().steer,I().go],[1,0]);await sec(1);P.up('KeyD');await sec(.6);is('and it stays so',[I(),P.ev('hand.by')],[NIL,'keys']);
stick(a,0,-.1,0);set(a,7,0);await P.frame(3);stick(a,0,-.6,0);await P.frame(3);is('taken up again it flies',I().steer<-.3);stick(a,0,0,0);await sec(.5);
// ---- Held in the hand and still: a knock on the desk moves the mouse, somebody touches a key. The thrust stays.
set(a,7,1);set(a,4,1);await sec(9);for(let i=0;i<8;i++){P.move(12,3);await P.frame()}is('RT and LB held for nine seconds, the mouse is knocked: both stay',[I().go,I().boost,P.ev('hand.by')],[1,1,'pad']);set(a,4,0);set(a,7,.8);await sec(4);P.down('KeyE');await P.frame(2);P.up('KeyE');await P.frame(2);is('RT at .8 for four seconds, a key is touched: it stays',I().go>.75);set(a,7,0);await sec(.5);
set(a,7,.2);await sec(70);P.down('KeyE');await P.frame(2);P.up('KeyE');await P.frame(2);is('RT pulled a little for more than a minute, a key is touched: it stays',I().go>.1);set(a,7,0);await sec(.5);
// ---- A pause of one's own keeps a Double Boost that runs by itself, a window that is lost does not
{P.ev('craft.p[1]+=2000');const two=async()=>{P.ev('craft.energy=100;if(craft.burst)craft.burst.locked=false');set(a,7,1);await sec(.3);set(a,4,1);await sec(.08);set(a,4,0);await sec(.12);set(a,4,1);await sec(.08);set(a,4,0);await sec(.6)};
 await two();is('tapped twice: it runs',I().boost,2);await tap(a,9);await sec(1);await tap(a,9);await sec(.4);is('Menu and Menu again: it goes on',[P.ev('paused'),I().boost],[false,2]);P.blur();await sec(.3);P.unhide();await P.frame(2);await tap(a,9);await sec(.4);is('the window lost and back: it is over',[P.ev('paused'),I().boost],[false,0]);set(a,7,0);await sec(1)}
// ---- The next course: a touch says which, the hold starts it
{const c0=P.ev('course'),c=()=>P.ev('[course,coming.name,coming.part]');await tap(a,15);await sec(.3);is('the cross to the right touched: named, not started',[c()[0]===c0,c()[1].length>4,c()[2]],[true,true,0]);set(a,15,1);await sec(.3);is('held: half of it',c()[2]>.3&&c()[2]<.7);await sec(.5);is('and it starts',[P.ev('course')!==c0,c()[1]],[true,'']);set(a,15,0);await sec(.3);P.ev('setCourse(-1)');await sec(.5)}
// ---- One whole roll, the view held, the lens back
P.ev('craft.p[1]+=120');await P.frame(2);stick(a,1,1,0);await P.frame(6);stick(a,1,0,0);await P.frame(2);is('the right stick flicked: a whole roll begins',P.ev('craft.barrel!==null'));{let most=0;for(let i=0;i<70;i++){await P.frame();most=Math.max(most,Math.abs(P.ev('craft.spin')))}is('  and is over within 1.2 seconds, level',[most>7,P.ev('craft.barrel'),Math.abs(P.ev('Math.sin(craft.twirl/2)'))<.12],[true,null,true])}
stick(a,1,.9,0);await sec(.5);is('held it rolls as far as one likes',P.ev('craft.barrel===null&&Math.abs(craft.spin)>3'));stick(a,1,0,0);await sec(1.6);set(a,10,1);stick(a,1,.9,0);await sec(.6);is('left stick pushed in: the right one turns the view and not the craft',[P.ev('Math.abs(view.side)>1.5'),I().roll],[true,0]);set(a,10,0);stick(a,1,0,0);await sec(1.6);is('let go: the lens is behind the craft again',P.ev('Math.abs(view.side)<.02'));
// ---- Its middle
{const C=()=>P.ev('prefs.pad.centre'),rest=async(x,y,X,Y)=>{stick(a,0,.8,.1);stick(a,1,0,.8);await sec(.3);stick(a,0,.35,0);stick(a,1,0,.3);await P.frame(2);stick(a,0,x,y);stick(a,1,X,Y)};
 stick(a,0,.6,0);await sec(.3);for(let i=0;i<25;i++){stick(a,0,.6-.46*i/24,0);await P.frame()}await sec(6);is('a slight bend held on purpose, down from a hard one: that does not become the middle',[Math.abs(C()[0])<.01,I().steer>.02],[true,true]);
 await rest(.14,0,0,0);await sec(.3);const y0=P.ev('craft.yaw');await sec(12);const y1=P.ev('craft.yaw');await sec(4);is('a stick that has sprung back and rests .14 aside: learnt, and the craft flies straight on',[C()[0]>.12,Math.abs(P.ev('craft.yaw')-y1)<.002,Math.abs(y1-y0)*57.3<3],[true,true,true]);await rest(.055,-.03,-.04,.02)}
await sec(8);{const c=P.ev('prefs.pad.centre');is('a stick that rests aside: learnt',Math.abs(c[0]-.055)<.01&&Math.abs(c[1]+.03)<.01&&Math.abs(c[2]+.04)<.01)}
stick(a,0,.13,-.03);await P.frame(3);is('and what lies just beyond its rest gives nothing',[I().steer,I().nose],[0,0]);stick(a,0,1,0);await P.frame(3);is('all the way out is still all of it',I().steer>.98);stick(a,0,0,0);stick(a,1,0,0);
{let r=null;P.ev('measureCentre()').then(x=>r=x);await sec(1.6);is('measured anew by the menu',[r?.ok,P.ev('prefs.pad.centre').every(x=>Math.abs(x)<.001)],[true,true]);r=null;P.ev('measureCentre()').then(x=>r=x);await sec(.5);stick(a,0,.6,0);await sec(1);is('refused while somebody holds it',[r?.ok,r?.why.length>10],[false,true]);stick(a,0,0,0);await sec(.3)}
// ---- A second one
const b=make(1);await plug(b);await sec(.8);is('another one beside it: the first stays',P.ev('pad.index'),0);set(b,7,1);await sec(.3);is('until the other is taken up',[P.ev('pad.index'),I().go>.9],[1,true]);set(b,7,0);await sec(.2);await plug(b,false);await P.frame(3);is('that one gone: paused, the first is there',[P.ev('paused'),P.ev('pad.index')],[true,0]);await tap(a,9);is('and flies on',P.ev('paused'),false);
// ---- One whose layout nobody knows
await plug(a,false);await sec(.2);if(P.ev('paused')){P.down('Escape');P.up('Escape');await P.frame(3)}const u=make(2,'Unknown Gamepad (Vendor: 1234 Product: 5678)','',12);u.axes=[0,0,-1,-1];await plug(u);await sec(.3);is('one without a known layout, two of its axes at their end: nothing moves',[I(),P.ev('pad.known')],[NIL,false]);set(u,0,1);await P.frame(3);is('its buttons fly',I().lift);set(u,0,0);await plug(a);await sec(1);set(a,0,1);await P.frame(3);is('a known one goes before it',[P.ev('pad.index'),I().lift],[0,true]);set(a,0,0);await plug(u,false);
// ---- On a journey, near the hole, in the end of a craft
for(const [where,go] of [['on a journey',()=>P.ev('travel(1)')],['near the hole',()=>{P.ev('gasHere=null');P.ev('abyssAt({r:2.4,h:.3,phi:1})')}]]){
 if(P.ev('paused'))await tap(a,9);await tap(a,3);await tap(a,3);go();await sec(1.5);set(a,7,1);set(a,4,1);stick(a,0,.7,0);await sec(1);await plug(a,false);await P.frame(2);is('gone '+where+': nothing hangs',I(),NIL);if(P.ev('paused')){P.down('Escape');P.up('Escape')}await sec(.5);is('  and it goes on',[P.ev('paused'),I()],[false,NIL]);set(a,7,0);set(a,4,0);stick(a,0,0,0);await plug(a);await sec(.3)}
// ---- On a journey: what was held since before stays without meaning, what comes in takes it back
if(P.ev('trip.on')){await tap(a,0);await sec(.5)}P.ev('exit')();await sec(1);await tap(a,9);await flying();await sec(1);
{const go=async()=>{P.ev('travel(3)');await sec(.4)};set(a,7,1);await sec(3);await go();stick(a,1,1,0);await P.frame(6);stick(a,1,0,0);await P.frame(3);is('a flick in the first second of a journey is forgotten',[P.ev('trip.on'),P.ev('craft.barrel'),!!P.ev('controls().flick')],[true,null,false]);await sec(1.5);is('the trigger held since before: it goes on',P.ev('trip.on'));set(a,4,1);await P.frame(3);is('LB with the trigger still held: the craft is his again',[P.ev('trip.on&&!trip.free'),I().boost],[false,1]);set(a,4,0);await sec(.5)}
set(a,7,0);await sec(1);
// ---- Asked for a button, a way of a stick
{let got=null;P.ev('ask').button=i=>got=i;set(a,4,1);await P.frame(3);is('asked which button: told, and it does not fly',[got,I().boost],[4,0]);set(a,4,0);await P.frame(3);P.ev('ask').axis=i=>got=i;stick(a,1,0,.9);await P.frame(3);is('asked which way of a stick',got,3);stick(a,1,0,0);await P.frame(3)}
// ---- Shift and Windows: what that asks is said once, when he flies again. And a Shift that goes up without a word does not stay down.
{let seen=-9;const press=async(k,s=.07)=>{P.down(k);await sec(s);P.up(k);await sec(.07)},told=()=>{const [t,s,w]=P.ev('[titleAt,titleSmall,0]');const is=t>seen&&/Shift/.test(s)?s:'';seen=t;return is},back=async()=>{P.unhide();await P.frame(3);if(P.ev('paused')){P.down('Escape');P.up('Escape')}await sec(.4)},five=async()=>{for(let i=0;i<5;i++)await press('ShiftLeft');P.blur();await sec(.3)};
 await back();told();await five();const hush=told();await back();is('Shift five times and the window is gone: said as he flies again, not before',[hush,told().slice(0,21)],['','Many presses of Shift']);await five();await back();is('and only once',told(),'');
 P.down('ShiftRight');await sec(8.1);P.blur();await back();is('the right Shift held for eight seconds: the other question',told().slice(0,24),'The right Shift key held');await press('KeyW');P.blur();await back();is('a window lost without either: nothing is said',told(),'');
 P.down('ShiftLeft');P.down('ShiftRight');await P.frame(3);const on=I().boost;P.held.delete('ShiftLeft');P.up('ShiftRight');await sec(.1);is('both Shift keys, one goes up without a word: with the other all of it ends',[on,I().boost],[1,0])}
// ---- The sticks the other way round, in the page
P.ev('swapSticks()');stick(a,0,0,0);stick(a,1,1,0);await P.frame(4);is('both sticks changed about: the right one steers',[I().steer>.98,I().roll],[true,0]);stick(a,1,0,0);P.ev("clearMap('pad')");await P.frame(3);
// ---- What a reading costs
{const n=20000;stick(a,0,.3,.2);set(a,7,.7);P.ev('0');const f=new Function('T','n','with(T){const t=process$.hrtime.bigint();for(let i=0;i<n;i++)readPad(now()/1000);return Number(process$.hrtime.bigint()-t)/1e6/n}'.replaceAll('process$','P$'));globalThis.P$=process;f(P.T,2000);const m0=process.memoryUsage().heapUsed,ms=f(P.T,n),m=(process.memoryUsage().heapUsed-m0)/n;console.log('a reading takes '+(1000*ms).toFixed(1)+' µs, leaves '+m.toFixed(0)+' bytes behind');is('a reading takes less than .1 ms',ms<.1)}
P.ev('exit')();await sec(1);is('left: nothing goes on',I(),NIL);
bad(P,'pads');if(P.errors.length)wrong++;console.log(wrong?wrong+' wrong':'all right');process.exit(wrong?1:0);

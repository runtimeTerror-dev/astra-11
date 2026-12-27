// The flight as a mode of the page: into it, out of it, and one tick of it.
import {now} from '../base/clock.js';
import {along,dot3,len3,mix,smooth,unit} from '../base/maths.js';
import {RP} from '../base/planet.js';
import {prefs} from '../base/prefs.js';
import {each} from '../base/systems.js';
import {$,active,auto,canvas,clamp,dismiss,draw,fit,flyFrom,gl,icon,icons,motion,nextFrame,panel,PI,playing,preset,resume,s,saving,scale,setMotion,setScale,stopTour,toast,toastTimer,updateInputs,visible,waitingForClassic} from '../page/observatory.js';
import {craftKit} from '../craft/craft.js';
import {shape} from '../craft/state.js';
import {hurtFrame} from '../craft/hurt.js';
import {mist} from '../craft/mist.js';
import {plasmaEvent} from '../craft/plasma.js';
import {trails} from '../craft/trails.js';
import {camera,setFrame,snapCamera} from '../fly/camera.js';
import {chooseCourse,clock,course,courses,gateAt,setGateAt,setRaceTime} from '../fly/course.js';
import {placeNear,places,sights} from '../fly/places.js';
import {advance,clockNow,graze,nose,placeCraft,pose,shaken} from '../fly/sim.js';
import {resetDrive} from '../fly/drive.js';
import {chill} from '../fly/machine.js';
import {setTilt,spotAt} from '../fly/space.js';
import {hand,letGo} from '../fly/hands.js';
import {craft,lost,view} from '../fly/state.js';
import {breakOff,takeOver,trip} from '../fly/trip.js';
import {abyssAt,diskSpot,sense,senseFar} from '../hole/abyss.js';
import {closeAhead,closeFree,closeSizes} from '../hole/close.js';
import {abyss} from '../hole/state.js';
import {buildAhead,lastPrograms,loadFlight,render,tidyLater} from '../render/frame.js';
import {beat,expect,freshPace,gov,govern,hearScreen,readClock,tell,timeFrame} from '../render/pace.js';
import {F,freeTargets,sizeTargets} from '../render/targets.js';
import {tide} from '../sea/sea.js';
import {freeSky} from '../sky/sky.js';
import {sky} from '../sky/state.js';
import {sway,turnSky} from '../sky/turn.js';
import {freeVapour} from '../sky/vapour.js';
import {deepEvent,ears,hear,heard} from '../sound/hearing.js';
import {sound} from '../sound/sound.js';
import {drawHud,glass,hud} from './hud.js';
import {everyInk} from './inks.js';
import {capture,freeMouse,holdKeys,locked,releaseKeys} from './input.js';
import {noWay} from './instruments.js';
import {readings} from './menu.js';
import {readPad} from './pad.js';
import {faint,menuBack,openMenu} from './pages.js';
import {anew,encounter,gaugeEvent,newCraft,resetTale} from './story.js';
import {gauges,tale} from './tale.js';
import {groundAt,groundNow,surfaceAt,takePost,wetAt} from '../world/ground.js';
import {followLand} from '../world/land.js';

export let state='off',paused=false,kept=null,last=0,titleAt=-9,title='',titleSmall='',zone=0,brief=0;
export let frames=0,since=0,rate=60,busy=0;
const show=(id,on)=>{$(id).hidden=!on};
export function announce(a,b=''){title=a;titleSmall=b;titleAt=clockNow}
// What to call the country under the craft: a known place, or what it is and where.
const WINDS=['north','north-east','east','south-east','south','south-west','west','north-west'];
export const windOf=(p,q)=>WINDS[Math.round(Math.atan2(q[0]-p[0],q[2]-p[2])/(PI/4))&7];
function landfall(p){
 const home=places[0].craft,near=(q,r)=>Math.hypot(p[0]-q.craft[0],p[2]-q.craft[2])<r,known=sights.find(q=>near(q,9000))||places.find(q=>q.craft[1]<3000&&near(q,25000));
 if(known)return [known.name,known.note];
 const far=RP*Math.acos(clamp(dot3(unit(spotAt(p[0],0,p[2])),unit(spotAt(home[0],0,home[2]))),-1,1)),way=windOf(home,p),h=groundAt(p[0],p[2]);
 return [wetAt(p[0],p[2])?tide.ice>.5?'Frozen sea':'Open sea':h<350?'Lowlands':h<1100?'Highlands':'Mountains',Math.round(far/1000)+' km '+way+' of '+places[0].name];
}
export function pause(on,at){
 if(state!=='fly'||paused===on)return;
 if(on&&view.leaving){exit();return} // nothing to pause on the way out
 if(!on&&(settle||making.length)){rested();making.length=0;unveil()}paused=on;releaseKeys();while(!on&&menuBack());show('hold',on);document.body.classList.toggle('held',on);sound.hold(on);
 if(on){freeMouse();openMenu(at)}else{last=frames=0;since=now();document.activeElement?.blur();capture()}
}
export const distance=m=>m<950?Math.round(m/10)*10+' m':m<9950?(m/1000).toFixed(1)+' km':Math.round(m/1000).toLocaleString('en-US')+' km';
export const gapTo=p=>{const A=spotAt(...craft.p),B=spotAt(...p);return Math.hypot(...[0,1,2].map(i=>A[i]-B[i]))};
export const ping=(name,data)=>sound.event(name,data);
export function setCourse(i){
 const why=noWay();if(why&&!(tale.away||tale.stage==='hulk')){tell(why);return}if(why&&!courses[i]){newCraft();return}
 const away=tale.away;takeOver();chooseCourse(i);const c=courses[i];ping('course');
 announce(c?c.name:'Free flight',c?c.note:'Go anywhere');
 if(c||craft.p[1]<60000&&Math.hypot(craft.p[0],craft.p[2])<30000)restart(c&&!c.climb?c.gates[0]:null);
 if(away&&!paused)capture();
}
// Put the craft somewhere at once: a ring of a course, or a place.
export function restart(g,back=230,place=places[0]){
 trip.on=false;trip.first=-1;let p,yaw=0,pitch=0;
 if(g){const d=unit([g.z[0],0,g.z[2]]);p=[g.p[0]-d[0]*back,0,g.p[2]-d[2]*back];yaw=Math.atan2(d[0],d[2])}
 else{p=[...place.craft];yaw=place.heading;pitch=place.tip}
 turnSky(p[0],p[2],p[1]);setTilt(p[1]);
 if(p[1]<30000){followLand(p[0],p[2],60,0,1e9);groundNow(p[0],p[2]);if(p[1]<1000){const rock=surfaceAt(p[0],p[2]),low=shape.stand+1.9;p[1]=rock+(g?low:Math.max(low,p[1]-rock))}}
 placeCraft(p,yaw,pitch);resetTale();zone=p[1]>1.2e6?5:p[1]>2e5?4:0;Object.assign(ears,{airborne:p[1]>1000||p[1]-surfaceAt(p[0],p[2])>9,at:null});snapCamera();cutTo();setGateAt(0);setRaceTime(-1);view.frame=null;view.hold=0;
}
export function cutTo(why='cut'){F.jump=true;F.stood=null;sway.t=sway.k=0;sway.of=null;sway.grow=1;each('reset',why);F.before=null;fadeFrom=now()}
export let fadeFrom=0,begun=null,entries=0;
// The last picture stays over the canvas and fades, so no change of renderer shows.
function veil(){
 const v=$('veil');v.width=canvas.width;v.height=canvas.height;v.getContext('2d').drawImage(canvas,0,0);v.classList.add('on');
}
const unveil=()=>requestAnimationFrame(()=>$('veil').classList.remove('on'));
// The first pictures near the hole, and the first strokes of its instruments, would hold the flight for a
// second, because browser and graphics card build what they need for them only then. So the hole is looked
// at for a few frames while the page is still loading.
async function rehearse(over,report){
 let n=0;const on=()=>report(.94+.03*(++n/17),'Starting the engines');abyssAt({r:1.35,h:.05,phi:1.2,yaw:1.2});hud.style.opacity=.02;
 for(let i=0;i<12&&!over();i++){
  sense(1/60);const q=pose(1);camera(1e-3,q,false,true);gauges.rehearse();takePost();render(q,1/60);drawHud();if(!i)everyInk();on();await nextFrame();
 }
 closeFree(); // what the close view of the hole keeps on the card is made anew when somebody gets there
 for(const t of [1,1,3,6,14]){if(over())break;gauges.rehearseLast(t,()=>drawHud());on();await nextFrame()}
 hud.style.opacity='';
}
// What a flight shows in its first half minute: wind and dust under the craft, burners that come in, steam over its wings, trails, lamps, sparks. And the
// great moment, Double Boost, which shows more at once than all the rest: its breath, its blow, the white fire and how it goes out, over the ground, over
// the water, where there is no air, and in the gas of the hole. The card finishes each of them only when it is painted for real, and a flight that has
// begun would stand still for it, just then. So all of it is flown here while the page is still loading. Nobody hears or feels it, and restart()
// makes it undone.
const DRILL=26;
async function practise(over,report){
 const mine=['go','boost','over'],off=()=>{for(const k of mine)hand.down.delete(k);letGo();mist.hold=trails.hold=null;view.kick=0};let n=0;
 const shot=async(dt,...held)=>{
  if(over())return;for(const k of mine)hand.down[held.includes(k)?'add':'delete'](k);
  const q=pose(advance(dt));if(abyss.on)sense(dt);else senseFar(dt);hurtFrame(dt);camera(dt,q,false,false);shaken(q);each('lens',dt,q);
  for(const e of lost.splice(0)){plasmaEvent(e,q);each('event',e,q)}
  takePost();F.wind=craft.v.map(v=>-v);render(q,dt);drawHud();report(.97+.01*Math.min(1,++n/DRILL),'Starting the engines');await nextFrame();
 };
 // Asked for with a full charge, held for some pictures and let go of. The breath takes .17 s, and it burns for half a second at least.
 const double=async(burns,fades)=>{
  craft.energy=100;if(craft.burst)craft.burst.locked=false;mist.hold={skirt:.7,sheets:.7};trails.hold=.5;
  for(const dt of [.06,.06,.07,.03])await shot(dt,'go','boost','over');for(let i=0;i<burns;i++)await shot(.12,'go','boost','over');for(let i=0;i<fades;i++)await shot(.15,'go','boost');
 };
 const on=v=>{resetDrive(1,0);const Z=nose(craft.yaw,craft.pitch,0)[2];craft.v=Z.map(x=>x*v);craft.speed=v};
 hud.style.opacity=.02;
 restart(null,0,places[0]);on(40);for(let i=0;i<3;i++)await shot(.1,'go','boost');await double(4,3);off();
 if(!over()){restart(null,0,sights.find(p=>p.name==='Open Sea'));on(200);await double(1,0);off()}
 if(!over()){restart(null,0,places.find(p=>p.name==='Low Orbit'));on(200);await double(0,0);off()}
 // The surfaces of the close view go again: they are made anew when somebody gets there.
 if(!over()){abyssAt({r:2.7,h:.05,phi:1.2,yaw:.5,pitch:-.05,sight:1});await shot(.1,'go','boost');await double(1,0);off();closeFree()}
 hud.style.opacity='';
}
let soon=0;
export async function enter(){
 if(state!=='off'||saving||gl.isContextLost()||$('loading'))return;
 clearInterval(soon);if(!s.kerr&&waitingForClassic){soon=setInterval(()=>{if(s.kerr||!waitingForClassic)enter()},100);return}
 state='load';capture();sound.start();trip.done=null;
 const start=begun=places.find(p=>p.view===active)||places[0];
 // Whoever leaves while it loads and comes back at once starts a second entry. Only the last one counts.
 const mine=++entries,over=()=>state!=='load'||mine!==entries;
 requestAnimationFrame(function listen(t){if(!over()){hearScreen(t);requestAnimationFrame(listen)}});
 kept={s:{...s,...motion?.end,fade:1},scale,active,playing,auto,visible,quality:$('quality').value};$('quality').value='0'; // flight has a render scale of its own
 stopTour();panel();dismiss();setMotion(null);clearTimeout(toastTimer);$('toast').hidden=true;
 draw(.95,false,false);show('flight',true);veil();
 document.body.classList.add('flying');$('ui').inert=true;show('ready',!F.wrote||!F.ready||sky.deep!==s.deep);show('brief',false);show('hold',false);
 const began=now(),report=(t,what,note)=>{$('stage').style.transform='scaleX('+t+')';if(what)$('stageText').textContent=what;$('ready').lastElementChild.textContent=(note?note+'. ':'')+(now()-began>5000?'The first start takes the longest.':'')};
 const failed=e=>{
  console.error(e);if(mine!==entries)return;
  state='load';exit();if(!gl.isContextLost())toast(e.say||'Flight could not start. Try again, or reload the page',7000);
 };
 try{
  await nextFrame();
  await loadFlight((t,what,note)=>report(.94*t,what,note));if(over())return;
 }catch(e){failed(e);return}
 frames=0;since=now();F.res=gov.scale;freshPace();
 Object.assign(s,{fade:1,ground:0,moon:0});setScale(1);fit();
 chooseCourse(-1);view.seated=false;view.seat=0;const first=!F.wrote;
 if(first){await rehearse(over,report);if(over())return}
 try{await lastPrograms((what,note)=>report(.97,what,note))}catch(e){failed(e);return}if(over())return;
 if(first){await practise(over,report);if(over())return}
 zone=start.craft[1]>1.2e6?5:start.craft[1]>2e5?4:0;
 restart(null,0,start);fadeFrom=-1e9;setFrame(start,1);
 // On the ground the engines start cold. In space the craft sweeps in from behind the lens.
 craft.power=start.craft[1]<1000&&start===places[0]?0:1;
 if(!craft.power){chill();craftKit.move(0);craft.p[1]=craft.last.p[1]=surfaceAt(craft.p[0],craft.p[2])+shape.stand;view.lift=0}
 if(start!==places[0]){const Z=nose(craft.yaw,craft.pitch,0)[2],Y=nose(craft.yaw,craft.pitch,0)[1];const s=RP/(RP+craft.p[1]);craft.p=along(along(craft.p,[Z[0]*s,Z[1],Z[2]*s],-110),Y,-5);craft.last.p=[...craft.p];craft.v=Z.map(x=>x*62)}
 // The first pictures and the first letters take the graphics card a good half second,
 // because it builds the last parts of its programs then. That happens behind the loading screen. Every later flight has sky, land and gas of
 // its place to make in its first pictures, and does that behind the still view.
 {
  announce(start.name,'Free flight');titleAt-=1;
  const keys=$('brief'),px=new Uint8Array(4),n=first?14:5;if(first){keys.style.opacity=.02;show('brief',true)}
  for(let i=0;i<n;i++){
   if(first)faint(i);
   const q=pose(1);camera(1e-3,q,false,true);if(!i)closeAhead();takePost();render(q,1/60);drawHud(.02);report(.98+.02*(i+1)/n,'Starting the engines');
   // Reading a pixel waits until all of it is really done.
   if(i>n-5){gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px)}
   await nextFrame();if(over())break;
  }
  if(first)faint(-1);if(first&&mine===entries){keys.style.opacity='';show('brief',false)}
  if(over())return;
  F.wrote=true;
 }
 state='fly';holdKeys();paused=false;last=0;brief=now();show('ready',false);show('brief',true);$('brief').classList.remove('gone');
 announce(start.name,'Free flight');ping('enter',{cold:craft.power<.5});unveil();
 if(!document.hasFocus())pause(true);else if(!locked())capture();
}
// Back to the simulation. Near the spot of a still view the camera glides onto
// it first, so that both pictures line up when one takes over from the other.
export function leave(){
 if(state!=='fly'||view.leaving||abyss.gone||tale.stage!=='fly'||abyss.on&&abyss.r<1.5||trip.warp>.02){exit();return}
 const p=places[placeNear(craft.p,trip.done||begun)],a=view.p,b=p.eye,low=Math.max(a[1],b[1])<12000;
 let clear=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<(b[1]<1000?3000:b[1]*.6);
 // Out there it goes round the hole, up to some 50 degrees of it.
 if(!clear&&a[1]>1e6&&b[1]>1e6){const p=diskSpot(a),q=diskSpot(b);clear=len3(p.map((x,i)=>x-q[i]))<.9*Math.max(len3(p),len3(q))}
 for(let i=1;i<30&&clear&&low;i++){const t=i/30;clear=surfaceAt(mix(a[0],b[0],t),mix(a[2],b[2],t))+2<mix(a[1],b[1],t)}
 if(!clear){exit();return}
 view.leaving=true;pause(false);releaseKeys();breakOff();view.seated=false;if(view.frame===p&&(view.holdTo||gapTo(p.craft)<150)){view.holdTo=1;view.wait=0}else{setFrame(p,0);view.hold=0}
 $('flight').classList.add('bare');
}
export function exit(){
 if(state==='off')return;
 const flew=state==='fly',here=flew?(view.leaving?view.frame:abyss.gone?places.find(p=>p.view===11):places[placeNear(craft.p,trip.done||begun)]).view:12;
 if(view.leaving){view.leaving=false;$('flight').classList.toggle('bare',!!F.bare)}
 if(flew&&F.ready&&!gl.isContextLost()){render(F.stood||pose(1),1/60);veil()}
 resetTale();
 state='off';making.length=0;holdKeys();paused=false;while(menuBack());trip.on=false;trip.first=-1;releaseKeys();freeMouse();
 sound.stop();each('free');freeTargets();freeSky();freeVapour();closeFree();tidyLater();F.before=null;
 document.body.classList.remove('flying','held');$('ui').inert=!visible;
 for(const id of ['ready','brief','hold'])show(id,false);glass?.clearRect(0,0,hud.width,hud.height);
 // Hand the simulation back as it was. Its clock kept running, and it looks at
 // the place the craft was left at.
 const {time,burst}=s;if(kept){$('quality').value=kept.quality;Object.assign(s,kept.s,{time:kept.playing?time:kept.s.time,burst});setScale(kept.scale);if(flew&&here!==kept.active)preset(here,true);kept=null}
 resume();
 fit();drawPlay();
 setTimeout(()=>{unveil();setTimeout(()=>{if(state==='off')show('flight',false)},1000)},120);
}
function drawPlay(){$('play').innerHTML=icon(playing?icons.play:icons.resume)}
export function again(){
 if(anew())return;
 const c=courses[course];if(c)return restart(c.climb?null:c.gates[0]);
 const p=places[placeNear(craft.p)];restart(null,0,p);announce(p.name,'Back at the start');
}
function events(q){
 for(const e of lost.splice(0)){
  plasmaEvent(e,q);gaugeEvent(e,q);deepEvent(e,q);each('event',e,q);
  if(e.type==='hit'){view.kick=Math.min(1,view.kick+e.force/60);ping('hit',{force:e.force,pan:clamp(dot3(e.n,view.axes[0])*-1.2,-1,1)})}
  if(e.type==='crash'){view.kick=1.6;ping('crash')}
  if(e.type==='back'){snapCamera();cutTo();ping('back')}
  if(e.type==='boost'){view.kick=Math.min(1,view.kick+.55);ping('boost')}
  if(e.type==='over'){if(e.step==='light')view.kick=Math.min(1.3,view.kick+(e.again?.4:.9));ping('over',e)}
  if(e.type==='mach'){view.kick=Math.min(1,view.kick+.7);tell('Faster than sound')}
  if(e.type==='leap'||e.type==='drop'){view.kick=Math.min(1.3,view.kick+(e.type==='leap'?1.1:.8))}
  if(e.type==='gate')ping('gate',{index:gateAt-1,of:courses[course]?.gates.length||1});
  if(e.type==='trip'){$('brief').classList.add('gone');announce(e.to,e.brakes?'Autopilot. It brakes the fall first':'Autopilot. Steer at any time to take over');ping('trip')}
  if(e.type==='arrive'){announce(e.to,e.note);ping('arrive',{name:e.to})}
  if(e.type==='free'){tell('You have the craft');ping('free')}
  if(e.type==='finish'){announce(clock(e.time),e.record?(e.old===undefined?'First time on the board':'New best, by '+(e.old-e.time).toFixed(2)+' s'):'Best is '+clock(e.old));ping('finish',{record:e.record})}
 }
 const y=craft.p[1],at=y>1.2e6?5:y>180000?4:y>20000?3:y>4300?2:y>900?1:0;
 if(!trip.on){
  if(at>zone&&at>1)announce(...[0,0,['Above the storm',Math.hypot(craft.p[0],craft.p[2])<60000?'The valley lies in a clearing':'Clouds as far as the horizon'],['Edge of space',craft.pitch>.75?'Lower the nose to see the planet curve':'Drag is nearly gone. Speed is not'],['Low Orbit','The whole region lies below'],['Open space','Nox falls behind. The hole does not']][at]);
  if(at<4&&zone>4)announce('Nox','Coming home');
  if(at===0&&zone>1)announce(...landfall(craft.p));
 }
 if(at>zone||y<900||at<zone-1)zone=at;
}
// The window has got another size: into full screen or out of it, or somebody pulls at its edge. All surfaces are as large as the window, some 600 MB of
// them, and for every step on the way they were made anew while the card still held the last ones. In the menu that stood still for 1.4 s once. So there
// the last picture stays where it is, stretched a little, the old surfaces go at once, and once the window has come to rest the new ones come, a part
// in each picture. Then the new picture shows.
let settle=0;const making=[];
const rested=()=>{
 clearTimeout(settle);settle=0;making.length=0;if(state!=='fly')return;fit();
 if(paused)making.push(sizeTargets,closeSizes);
};
addEventListener('resize',e=>{
 if(state!=='fly'||!paused||!F.ready||gl.isContextLost())return;
 e.stopImmediatePropagation();
 if(!settle){if(!making.length&&F.w){render(F.stood||pose(1),0);veil()}making.length=0;freeTargets();closeFree()}
 clearTimeout(settle);settle=setTimeout(rested,240);
},true);
// One number of the craft that is none any more makes none of all the others, of the lens, the sky and the sound, and of that nothing brings the picture back but
// loading the page anew. So nobody gets to read it: what is on its way ends there, and the flight goes on at the last safe place.
const sane=()=>{const c=craft;let n=c.yaw+c.pitch+c.roll+c.twirl+c.heave+c.speed;for(let i=0;i<3;i++)n+=c.p[i]+c.v[i]+c.rock[i];return Number.isFinite(n)};
function steps(dt){
 let a=1,why='';try{a=advance(dt)}catch(e){if(sane())throw e;why=String(e.stack||e)}if(sane())return a;
 console.error('The craft was nowhere any more and goes on at the last safe place. '+why);const s=craft.safe;breakOff();lost.length=0;Object.assign(graze,{p:[0,0,0],own:[0,0,0],n:[0,1,0],v:[0,0,0],hard:0,steps:0});restart(null,0,[...s.p,s.yaw].every(Number.isFinite)?{craft:[...s.p],heading:s.yaw,tip:0}:places[0]);return 1;
}
function tick(t){
 if(state!=='fly'||gl.isContextLost()){last=0;return}
 if(!beat(t)){takePost();return}
 const raw=last?(t-last)*.001:gov.refresh*.001,dt=clamp(Math.abs(raw-gov.now*gov.refresh*.001)<.0012?gov.now*gov.refresh*.001:raw,0,.1);last=t;
 if(paused){
  if(settle);
  else if(making.length){making.shift()();if(!making.length){F.stale=60;making.done=true}}
  else{if(F.w!==canvas.width||F.h!==canvas.height)F.stale=60;if(F.stale-->0){takePost();render(F.stood||pose(1),0);drawHud();readings();if(making.done){making.done=false;unveil()}}}
  sound.frame(heard,dt);return;
 }
 const began=now();takePost();readPad();if(paused)return; // the button may have been the one for that
 const q=F.stood=pose(steps(dt));
 if(abyss.on)sense(dt);else senseFar(dt);
 hurtFrame(dt);
 s.time+=dt*mix(s.rate,abyss.R*(abyss.on?abyss.slow*abyss.pace:1),smooth(0,1,abyss.sight));
 camera(dt,q,prefs.shake,craft.still===0&&!trip.on&&craft.asked);shaken(q);each('lens',dt,q);events(q);encounter(dt,q);
 F.wind=[0,1,2].map(i=>-craft.v[i]*Math.min(1,2600/Math.max(1,craft.speed))*(1-trip.warp));
 // The picture gives way to Double Boost already in the breath before it, where it stands almost still, and not in the middle of the blow.
 if(craft.wind>0||craft.over>.01)expect('over',2.6);
 timeFrame(()=>render(q,dt));picture();if(!F.blind)drawHud();
 sound.frame(hear(dt,q),dt);readClock();
 if(view.leaving&&view.hold>=1&&sway.t>=1){exit();return}
 busy=mix(busy,Math.min(now()-began,2.5*busy+4),.1); // one picture that took half a second says nothing about the others
 if(now()-brief>11000)$('brief').classList.add('gone');
 frames++;const wait=now()-since;
 if(wait>500){rate=mix(rate,1000*frames/wait,.6);frames=0;since=now();govern(rate,busy)}
}
function picture(){
 if(F.snap){F.snap=false;canvas.toBlob(b=>{if(!b)return;const a=document.createElement('a'),u=URL.createObjectURL(b);a.href=u;a.download='Astra-flight-'+Date.now()+'.png';a.click();tell('Picture saved');setTimeout(()=>URL.revokeObjectURL(u),30000)},'image/png')}
}
for(const p of places)flyFrom.add(p.view);updateInputs();
for(const e of ['pointerenter','focus'])$('fly').addEventListener(e,buildAhead);
export const flight={get state(){return state},tick,enter,exit};
// Written from outside.
export const setTitleAt=v=>titleAt=v,setFadeFrom=v=>fadeFrom=v,setBegun=v=>begun=v;

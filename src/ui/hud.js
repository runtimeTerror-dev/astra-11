// The instruments on the screen: one 2D canvas over the scene.
import {now} from '../base/clock.js';
import {dot3,len3,mix,smooth,unit,wrapPi} from '../base/maths.js';
import {fromHome,RP} from '../base/planet.js';
import {prefs,savePrefs} from '../base/prefs.js';
import {add} from '../base/systems.js';
import {$,clamp,PI,rad} from '../page/observatory.js';
import {craftKit} from '../craft/craft.js';
import {hurt,shape} from '../craft/state.js';
import {clock,course,courses,gateAt,raceTime} from '../fly/course.js';
import {clockNow} from '../fly/sim.js';
import {pointing,spotAt} from '../fly/space.js';
import {craft,view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {horizonFar,reserve} from '../hole/abyss.js';
import {close,closeDark} from '../hole/close.js';
import {abyss} from '../hole/state.js';
import {bentJs} from '../render/lens.js';
import {gov} from '../render/pace.js';
import {F} from '../render/targets.js';
import {coming,hand} from '../fly/hands.js';
import {hole,holeF} from '../sky/turn.js';
import {sound} from '../sound/sound.js';
import {always,chevrons,dial} from './charge.js';
import {distance,rate,state,title,titleAt,titleSmall} from './flight.js';
import {drawGauges} from './gauges.js';
import {offerNow} from './input.js';
import {letters,press,pressTwice,say,signed} from './prompts.js';
import {gauges,tale} from './tale.js';

export let hud,ink,glass,hudW=0,hudH=0;
const peril={since:null,last:0};

// Instruments. One 2D canvas over the scene, in the interface's own palette.
export const tone={gold:'#ffc38a',soft:'#cbbeb2',pale:'#fff4e4',hot:'#ff7a4d',cyan:'#a9d8ff'};
function sizeHud(){
 const d=Math.min(2,devicePixelRatio||1),w=innerWidth,h=innerHeight;
 if(hudW===w&&hudH===h&&hud.dataset.d==d)return;hudW=w;hudH=h;hud.dataset.d=d;hud.width=ink.canvas.width=Math.round(w*d);hud.height=ink.canvas.height=Math.round(h*d);ink.setTransform(d,0,0,d,0,0);glass.setTransform(d,0,0,d,0,0);
}
export function text(t,x,y,size,colour,align='left',space=0,weight=400,family='"Segoe UI",sans-serif'){
 const font=weight+' '+size+'px '+family;ink.font=font;ink.fillStyle=colour;ink.textAlign=align;if('letterSpacing' in ink)ink.letterSpacing=space+'px';
 if(!signed(t)){line(t,x+(align==='center'?space/2:align==='right'?space:0),y);return}
 // With signs in it, piece by piece. What stands on a key has its own font.
 const as=(key,f)=>{if(key)ink.font='600 '+size*.8+'px '+mono;const r=f();if(key)ink.font=font;return r};
 ink.textAlign='left';say(ink,t,x,y,size,align,(p,X,key)=>as(key,()=>line(p,X,key?y-size*.06:y)),(p,key)=>as(key,()=>ink.measureText(p).width));
}
const line=(t,x,y)=>{const o=ink.strokeStyle;ink.strokeStyle='rgba(8,5,3,.5)';ink.lineWidth=3;ink.lineJoin='round';ink.strokeText(t,x,y);ink.strokeStyle=o;ink.lineWidth=1;ink.fillText(t,x,y)};
export const mono='Consolas,ui-monospace,monospace';
export function onScreen(p,dir){ // world point, or direction, to pixels
 const [X,Y,Z]=view.axes,r=dir?p:[0,1,2].map(i=>p[i]-view.p[i]),h=hudH,w=hudW,ty=Math.tan(view.wide*rad/2)*Math.max(1,1.05*h/w),tx=ty*w/h;
 if(!dir){const k=bentJs(...r,view.p[1]);r[0]=k[0];r[1]=k[1];r[2]=k[2]}
 const z=dot3(r,Z),x=dot3(r,X),y=dot3(r,Y);return {x:w/2*(1+x/Math.abs(z||1e-6)/tx),y:h/2*(1-y/Math.abs(z||1e-6)/ty),front:z>0};
}
// A far place, straight through space.
function wayTo(p){const A=spotAt(...p),B=spotAt(...view.p),d=fromHome([0,1,2].map(i=>A[i]-B[i]),view.p[0],view.p[2]);return {d:unit(d),far:len3(d)}}
const whereIs=p=>{const {d,far}=wayTo(p);return {...onScreen(d,true),far}};
// Near the hole light goes round it, and the craft runs into that light: there the marker stands where the planet is seen (hole/close.js), as far as the sky is the
// one from there, and that of a place on the planet beside it. Where another image of it becomes the large one the marker goes out and comes again over there, and
// where there is none it stays out. grown: how much larger than on the straight way.
const NOX=[0,-RP,0],noxSeen={d:null,a:1,at:0};
function whereNox(p=NOX){
 const S=noxSeen,n=wayTo(NOX),g=p===NOX?n:wayTo(p),N=close.on&&close.view?close.nox:null,by=N?N.by:0,dt=(now()-S.at)/1000;S.at=now();let d=n.d,a=1,grown=1;
 if(by>0){
  if(dot3(N.see,N.see)>0){const s=RP/n.far,u=(1-by)/s,w=by/N.way[3];d=unit(n.d.map((v,i)=>u*v+w*N.see[i]));grown=1/((u+w)*s)}else a=1-smooth(0,.3,by);
 }
 const jumps=by>0&&S.d&&dt<.3&&dot3(S.d,d)<.985;S.a=jumps?Math.max(0,S.a-5*dt):Math.min(1,S.a+4*dt);if(!jumps||!S.a)S.d=d;
 return {...onScreen(p===NOX?S.d:unit(S.d.map((v,i)=>v+(g.d[i]-n.d[i])*grown)),true),far:g.far,a:a*S.a,grown};
}
// The hole. Close to it that is the middle of the dark as it is drawn, and it is in view as long as any of the dark is.
function whereHole(){
 const D=closeDark();if(!D)return onScreen(holeF,true);
 const d=unit(holeF.map((v,i)=>mix(v,D.d[i],D.by))),Z=view.axes[2],off=Math.acos(clamp(dot3(d,Z),-1,1)),k=Math.min(off,D.by*D.half),q=onScreen(unit(d.map((v,i)=>(Math.sin(off-k)*v+Math.sin(k)*Z[i])/Math.max(1e-6,Math.sin(off)))),true);
 return {...onScreen(d,true),seen:off<1e-3||k>=off||q.front&&q.x>0&&q.x<hudW&&q.y>0&&q.y<hudH};
}
const metres=y=>y<1000?Math.round(y)+'':y<10000?(y/1000).toFixed(2):y<1e6?(y/1000).toFixed(1):Math.round(y/1000).toLocaleString('en-US');
function speedText(v){
 if(v<9000){const k=v*3.6;return [k<9950?Math.round(k).toLocaleString('en-US'):(Math.round(k/10)*10).toLocaleString('en-US'),'KM/H']}
 return [v<99500?(v/1000).toFixed(1):Math.round(v/1000).toLocaleString('en-US'),'KM/S'];
}
let dim=1;const slid={};
// Where the picture has a point of the cabin, in the craft's axes.
const inCabin=([x,y,z])=>{const {craftAxes:A,craftAt:o}=craftKit.V;return onScreen([0,1,2].map(k=>o[k]+A[k]*x+A[k+3]*y+A[k+6]*z),true)};
// The edge of the glare shield: k from 0, its left end, to 1, its right one.
const hood=k=>inCabin(shape.hood[Math.round(k*(shape.hood.length-1))]);
// The foot of the picture, or from the seat the top of the craft ahead: its own displays stand under that.
const ridge=()=>Math.min(hood(.5).y,inCabin(shape.crest).y),footing=low=>view.seat>.6?mix(low,Math.min(low,ridge()-8),smooth(.6,1,view.seat)):low;
// faint: so weak that nobody sees it, for the time behind the loading screen.
// The instruments are drawn on a sheet of their own, which then goes onto the glass with one soft shadow under all of it.
// What must have no shadow, or lies under everything, waits here until that is done.
export const onGlass=[];
function soften(){
 const g=glass;if(!hud.width||!hud.height){onGlass.length=0;return} // a window without height has nothing to draw
 g.globalAlpha=1;g.clearRect(0,0,hudW,hudH);
 // The breath before Double Boost draws the glass together, the blow throws it out, and it swings back.
 const c=craft,s=1+prefs.shake*(.02*c.punch**3*Math.cos(17*c.burst.t)*(c.burst.phase==='burn')-.007*c.wind),whole=Math.abs(s-1)<4e-4||F.bare?1:s;
 g.shadowColor='rgba(0,0,0,.85)';g.shadowBlur=7;g.drawImage(ink.canvas,hudW/2*(1-whole),hudH/2*(1-whole),hudW*whole,hudH*whole);g.shadowBlur=0;
 for(const f of onGlass){f(g);g.globalCompositeOperation='source-over'}onGlass.length=0;
}
// ---- Two boosts ----
const RING=196; // how far from the edge the ring of Double Boost has its middle: beside the longest speed
const own={open:-9,locked:false,full:true,at:0,burnt:0,times:0,was:false,since:-99,shows:0,lit:0,vain:-9,there:1};
add({name:'boosts on screen',event(e){if(e.type==='over'&&e.step==='no')own.vain=clockNow}});
// Which of the boosts burns: 0, 1 or 2.
const burns=()=>trip.on?0:craft.over>.3?2:craft.boost>.4&&craft.fired!==false?1:0;
// How the craft is, over its speed. While one of the boosts burns that is what stands there, with one chevron or two. first: this is more urgent.
export function word(t,x,y,colour,first){
 const b=first?0:burns(),two=b>1;if(!b){text(t,x,y,10.5,colour,'left',2,600);return}
 chevrons(ink,x+4.5,y-3.8,4.6,two?2:1,two?'#fff':tone.gold,1,clockNow,1);text(two?'DOUBLE BOOST':'BOOST',x+15,y,10.5,two?'#fff':tone.gold,'left',2,600);
}
function boosts(g,x,y,r,alpha,small){
 const c=craft,o=c.burst,t=clockNow,most=reserve(),full=c.energy>=most-(own.full?3:.4),q=ringNow,least=o.locked?30:12,dt=clamp(t-own.at,0,.1),shut=o.locked||o.phase==='ready'&&c.energy<Math.min(least,.9*most);if(t<own.at||t-own.at>1){own.locked=shut;own.full=full;own.open=-9}
 if(own.locked&&!shut||!own.full&&full&&most>1)own.open=t;own.locked=shut;own.full=full;own.at=t;
 // Neither can be had without an engine, and boost as long as there is one.
 const e=hurt.engines,there=!c.down&&(abyss.on?!abyss.free&&abyss.power>.04:Math.max(e[0],e[1],e[2],e[3])>.25);own.there+=((there?1:0)-own.there)*(1-Math.exp(-7*dt));
 Object.assign(q,{energy:c.energy,most,lasts:c.lasts,phase:o.phase,locked:shut,low:o.low,over:c.over,wind:c.wind,punch:c.punch,open:least,t,gleam:t-own.open,vain:t<own.vain?9:t-own.vain,there:own.there});
 alpha(gauges.boost);dial(g,x,y,r,q,(s,X,Y,size,colour)=>text(s,X,Y,size,colour,'center',0,500));
 always(g,x+r+23*small,y,5.6*small,1,trip.on||c.fired===false?0:c.boost*(1-c.over),own.there,t);
 hint(x+r+42*small,y,alpha,t,small);
}
const ringNow={};
// Whoever has flown with boost alone for a while is told how the second one goes, quietly, beside its ring and at most three times. Once it has burned nobody says it again.
function hint(x,y,alpha,t,small){
 const c=craft,b=c.boost>.5&&!trip.on,dt=clamp(t-own.last,0,.1)||0;if(prefs.knows?.over||state!=='fly'||trip.on||c.down||tale.stage!=='fly')return;
 if(c.burst.phase==='burn'&&c.burst.t>.4){prefs.knows={...prefs.knows,over:1};savePrefs();return}
 if(b&&!own.was)own.times++;if(b)own.burnt+=dt;own.was=b;own.last=t;
 const gone=t-own.since;if((gone<0||gone>45)&&own.shows<3&&(own.times>1||own.burnt>2.5)&&b&&c.energy>30&&!c.burst.locked){own.since=t;own.shows++}
 own.lit=c.burst.phase==='ready'?Math.max(0,own.lit-1.8*dt):1;const a=smooth(0,.6,t-own.since)*(1-smooth(6.5,7.5,t-own.since))*(1-own.lit);if(a>.01&&gone>=0){alpha(a*gauges.boost);text(pressTwice(),x,y-3*small,12.5,tone.pale,'left',.2);text('Double Boost',x,y+15*small,12,tone.soft,'left',.2)}
}
// What the button for this place would do, in words beside its sign: for some seconds when that has changed, and as long as the engines are off.
const offer={text:'',at:-99};
function offered(x,foot,near,alpha,t){
 if(hand.by!=='pad'||trip.on||tale.stage!=='fly'||craft.down)return;const now=offerNow().text,plain=!abyss.on&&!courses[course];
 if(now!==offer.text||t<offer.at){offer.text=now;offer.at=plain?-99:t}
 const a=abyss.on&&abyss.free?1:smooth(.8,1.4,t-offer.at)*(1-smooth(7,8,t-offer.at));if(a>.01){alpha(.95*a);text(press('act')+'  '+now,x,foot-(near?50:12),13,tone.pale,'center',.2)}
}
// The next course, named by a touch: a line under it fills while the button is held.
coming.drawn=true;
function comes(g,x,foot,near,alpha){
 const a=coming.name&&tale.stage==='fly'&&!trip.on?1-smooth(2,2.5,now()/1000-coming.at):0;if(a<.01)return false;
 const y=foot-(near?50:12),w=132;alpha(a);text(press('course')+'  '+coming.name+'. Hold to start',x,y,13,tone.pale,'center',.2);
 g.fillStyle='rgba(255,238,219,.22)';g.fillRect(x-w/2,y+9,w,2);g.fillStyle=tone.gold;g.fillRect(x-w/2,y+9,w*coming.part,2);return true;
}
export function drawHud(faint=0){
 sizeHud();const g=ink,w=hudW,h=hudH,c=craft,edge=clamp(w*.0235,16,44),small=w<900?.82:1,t=clockNow,cx=w/2,low=h-edge,R=w-edge,alpha=a=>{g.globalAlpha=a*dim};
 g.clearRect(0,0,w,h);if(F.bare){if(tale.away){dim=1;drawGauges(g,{w,h,edge,small,low,R,cx,alpha})}soften();return}
 g.shadowColor='rgba(0,0,0,.75)';g.lineWidth=1;dim=faint||1-smooth(.2,.6,view.hold);
 const alt=c.p[1],race=courses[course],next=race?.gates[gateAt],out=smooth(6e4,4e5,alt);
 // Heading, as long as there is a north
 const span=Math.min(210,w*.24),head=((view.yaw/rad)%360+360)%360,top=edge+14;
 if(out<1&&dim>0){
  const base=1-out;
  g.save();g.beginPath();g.rect(cx-span,0,span*2,edge+60);g.clip();
  for(let a=Math.ceil((head-46)/5)*5;a<=head+46;a+=5){
   const x=cx+(a-head)/45*span,k=1-Math.pow(Math.abs(x-cx)/span,2),n=(a%360+360)%360;alpha(base);g.strokeStyle='rgba(255,238,219,'+(.62*k)+')';
   g.beginPath();g.moveTo(x,top);g.lineTo(x,top+(n%15?4:9));g.stroke();
   if(n%45===0&&k>0){alpha(k*base);text(['N','NE','E','SE','S','SW','W','NW'][n/45],x,top+25,12,n?tone.soft:tone.gold,'center',0,600)}
  }
  alpha(base);
  const mark=(yaw,f)=>{const d=wrapPi(yaw-view.yaw)/rad;f(cx+clamp(d/45,-.97,.97)*span)};
  mark(Math.atan2(holeF[0],holeF[2]),x=>{g.strokeStyle=tone.gold;g.beginPath();g.arc(x,top-9,3.6,0,7);g.stroke();g.beginPath();g.ellipse(x,top-9,8,1.5,-.45,0,7);g.stroke()});
  if(next)mark(Math.atan2(next.p[0]-c.p[0],next.p[2]-c.p[2]),x=>{g.fillStyle=tone.cyan;g.beginPath();g.moveTo(x,top-3);g.lineTo(x-4.5,top-11);g.lineTo(x+4.5,top-11);g.fill()});
  g.restore();
  g.fillStyle=tone.pale;g.fillRect(cx-.5,top-2,1,14);
 }
 alpha(gauges.old);
 // Speed
 const [fast,unitName]=speedText(c.speed),kmh=c.speed*3.6;
 text(fast,edge,low-20,46*small,tone.pale,'left',-1,300);
 const hot=c.heat>.25&&!c.down&&!trip.on?(c.climb<0&&alt<4e5?'ENTRY HEATING':'HULL HEATING'):'',under=unitName+(unitName==='KM/H'&&kmh>=1235*Math.sqrt(mix(1,.8,1-c.rho))&&c.rho>.02?'  ·  MACH '+(kmh/1235).toFixed(1):'');text(under,edge+2,low-2,10.5,tone.soft,'left',1.6,500);
 // A boost keeps its word over the speed. The heat then stands beside the unit, as the gas does near the hole.
 if(hot&&burns())text(hot,edge+16+ink.measureText(under).width,low-2,10.5,tone.hot,'left',1.6,600);
 const state_=c.down?'RECOVERING':trip.on||trip.first>=0?'AUTOPILOT':hot?hot:c.power<.6?(c.still>5?'STANDBY':'STARTING ENGINES'):c.speed<3&&c.agl<shape.stand+1.1?'LANDED':c.drift>.5?'DRIFT':c.hover>.5?(c.speed>40?'LOW FLIGHT':'HOVER'):alt>1e6?'OPEN SPACE':alt>180000?(c.climb<-400?'DESCENT':'ORBIT'):alt>9000&&Math.abs(c.climb)>3?(c.climb<0?'DESCENT':'ASCENT'):'FLIGHT';
 word(state_,edge+2,low-20-50*small,hot?tone.hot:tone.gold,c.down);
 // Altitude, and beyond the planet the way to the hole
 text(metres(alt),R,low-20,46*small,tone.pale,'right',-1,300);
 text(alt<1000?'METRES':alt<1e6?'KILOMETRES':'KM FROM NOX',R,low-2,10.5,tone.soft,'right',1.6,500);
 text(alt>4e5?'HOLE '+metres(horizonFar())+' KM':c.agl<900?'GROUND '+Math.max(0,Math.round(c.agl-shape.stand))+' M':(Math.abs(c.climb)<.5?'':c.climb>0?'▲ ':'▼ ')+(Math.abs(c.climb)<9000?Math.abs(Math.round(c.climb)).toLocaleString('en-US')+' M/S':(Math.abs(c.climb)/1000).toFixed(1)+' KM/S'),R,low-20-50*small,10.5,c.agl<9&&c.hover<.5?tone.hot:tone.soft,'right',1.6,600);
 // Ladder of the atmosphere, once it matters, and gone before the one of the hole comes in the same place
 const climb=smooth(500,1600,alt)*(1-smooth(6e5,2e6,alt))*gauges.old;
 if(climb>0){
  const y0=low-120,y1=Math.max(edge+90,h*.24),at=m=>mix(y0,y1,clamp(Math.log(1+m/900)/Math.log(1+4e5/900),0,1.03));alpha(climb);
  g.strokeStyle='rgba(255,238,219,.28)';g.beginPath();g.moveTo(R-1,y0);g.lineTo(R-1,y1);g.stroke();
  for(const [m,l] of [[0,'Surface'],[3000,'Storm deck'],[20000,'Edge of space'],[180000,'Low Orbit'],[4e5,'One radius out']]){const y=at(m);g.beginPath();g.moveTo(R-7,y);g.lineTo(R-1,y);g.stroke();text(l,R-13,y+3.5,10.5,alt>=m*.98?tone.gold:tone.soft,'right',.4,500)}
  const y=at(alt);g.fillStyle=tone.pale;g.beginPath();g.moveTo(R+1,y);g.lineTo(R+8,y-4);g.lineTo(R+8,y+4);g.fill();alpha(1);
 }
 const bw=Math.min(230,w*.26),bx=cx-bw/2,foot=footing(low);boosts(g,edge+RING*small,low-41*small,24*small,alpha,small);
 // Aim and momentum
 alpha(1);
 if(!c.down&&!trip.on&&tale.stage==='fly'){
  const a=onScreen(pointing(c.aimYaw,c.hover>.5?Math.max(c.pitch,c.aimPitch*.28):c.aimPitch),true);
  if(a.front){alpha(.8);g.strokeStyle=tone.pale;g.beginPath();g.arc(a.x,a.y,7,0,7);g.stroke();g.fillStyle=tone.pale;g.fillRect(a.x-.75,a.y-.75,1.5,1.5)}
  if(c.speed>25&&c.hover<.6){const m=onScreen(unit(c.v),true);if(m.front){alpha(.55);g.strokeStyle=tone.gold;g.beginPath();g.moveTo(m.x-11,m.y);g.lineTo(m.x-4,m.y);g.moveTo(m.x+4,m.y);g.lineTo(m.x+11,m.y);g.moveTo(m.x,m.y-9);g.lineTo(m.x,m.y-4);g.stroke()}}
  alpha(1);
 }
 // Something to fly to: on the picture, or at its edge in the right direction
 // A mark at the edge keeps clear of what stands there. Each: left, top, right, bottom, and which way out of it.
 const tags=[],stand=[],keep=(...b)=>stand.push(b),note=(now()-gov.noteAt)/1000<4.5||sound.blocked,near=gauges.now>=.3,up=clamp(low-120,0,h),said=gauges.say,titled=t-titleAt<5.2,z=Math.max(.9,small);
 if(next||trip.on||out>.2){
  if(out<1&&dim>.05)keep(cx-span,0,cx+span,top+30,0,1);
  keep(R-(note?280:70),0,w,edge+(note?36:18),0,1);
  if(next||trip.on)keep(0,0,edge+210,edge+(next?66:42),0,1);if(near&&!trip.on)keep(0,0,edge+250,edge+(next?150:78),0,1);
  if(titled){const a=z*Math.max(8*title.length,3.3*titleSmall.length)+8;keep(cx-a,h*.19-34*small,cx+a,h*.19+(titleSmall?33:10),0,1)}
  if(said||c.ahead<2.2||c.edge<0){const a=said?z*Math.max((said.level>2?5.6:4.5)*letters(said.text),said.more?3.5*said.more.length:0)+8:130;keep(cx-a,h*.27-24,cx+a,h*.27+(said?.more?30:9),0,1)}
  if(climb>.02)keep(R-100,Math.max(edge+90,h*.24)-12,w,up+12,-1,0);
  keep(R-232,low-92,w,h,0,-1);keep(0,low-92,edge+(near?330:264),h,0,-1);
  const e=$('brief');if(!e.classList.contains('gone')){const r=e.getBoundingClientRect();if(r.width)keep(0,r.top,r.right,r.bottom,1,0)}
  if(near)keep(bx-12,foot-34,bx+bw+12,foot+6,0,0);
  if(view.seat>.5){ // the top of the hood, and its shoulders
   const a=hood(0),b=hood(1);keep(hood(.25).x,ridge(),hood(.75).x,h,0,-1,1);keep(a.x,Math.min(a.y,b.y),b.x,h,0,-1,1)}
 }
 const guide=(q,label,far,colour,shape,always,big=0)=>{ // big: how much of the sky it takes, as the tangent of its half width
  const m=70,half=3.1*Math.max(label.length,far.length,4)+8,off=!q.front||q.x<m||q.x>w-m||q.y<m||q.y>h-m||stand.some(b=>b[6]&&q.x>b[0]&&q.x<b[2]&&q.y-big*.7*h>b[1]);if(!off&&!always)return;
  let x=q.x,y=q.y,mine=null;
  if(off){let ax=x-w/2,ay=y-h/2;if(!q.front&&Math.hypot(ax,ay)<40)ay=h;const k=Math.min(q.front?1:99,(w/2-m)/Math.abs(ax||1),(ay>0?mix(h/2-m-90,.12*h,view.seat):h/2-m)/Math.abs(ay||1));x=w/2+ax*k;y=h/2+ay*k;
   const X=x,Y=y;let side=null,dx=0,dy=0;[x,y]=gauges.beside(x,y);
   for(let n=0;n<6;n++)for(const [a,b,c,d,u,v] of stand)if(x+half>a&&x-half<c&&y+50>b&&y-14<d){
    if(u)x=u<0?a-half:c+half;else if(v)y=v<0?b-50:d+14;
    // Two of them in the same direction must not be printed over each other.
    else if(side??=Math.abs(x-cx)/w>Math.abs(y-h/2)/h){dy||=y>h/2?-1:1;y=dy<0?b-50:d+14}else{dx||=x<(a+c)/2?-1:1;x=dx<0?a-half:c+half}
   }
   stand.push(mine=[x-half,y-14,x+half,y+50,0,0]);
   // It slides there.
   const s=slid[label]??=[0,0,0],e=1-Math.exp((s[2]-now())/90);s[0]+=(x-X-s[0])*e;s[1]+=(y-Y-s[1])*e;s[2]=now();x=X+s[0];y=Y+s[1];
  }
  g.strokeStyle=colour;g.lineWidth=1.4;g.beginPath();
  if(shape)for(const k of [0,1,2,3]){const a=k*PI/2+PI/4;g.moveTo(x+9*Math.cos(a-.5),y+9*Math.sin(a-.5));g.lineTo(x+13*Math.cos(a),y+13*Math.sin(a));g.lineTo(x+9*Math.cos(a+.5),y+9*Math.sin(a+.5))}
  else{g.arc(x,y,5,0,7)}
  g.stroke();g.lineWidth=1;
  // Its name stands under it, or over it where something else is written below. On its way past other words it has none.
  let l=y;if(stand.some(b=>b!==mine&&!b[6]&&x+half>b[0]&&x-half<b[2]&&y+(far?50:35)>b[1]&&y+18<b[3])){if(off)return;l=y-60}
  for(let n=0;n<4;n++)for(const [a,b,z] of tags)if(x+half>a&&x-half<b&&Math.abs(l-z)<32)l=y>.62*h?z-60:z+32;tags.push([x-half,x+half,l]);
  text(label,x,l+30,11.5,colour,'center',.2,500);if(far)text(far,x,l+45,11,colour,'center',0,400,mono);
 };
 if(next&&tale.stage==='fly'&&!abyss.gone){
  const d=Math.hypot(next.p[0]-c.p[0],next.p[1]-c.p[1],next.p[2]-c.p[2]);
  guide(onScreen(next.p),'Ring '+(gateAt+1),d>90?distance(d):'',tone.cyan,true,true);
  text(race.name,edge,edge+14,14,tone.pale,'left',.3,600);
  text('Ring '+(gateAt+1)+' of '+race.gates.length,edge,edge+34,12,tone.soft);
  text(raceTime<0?'Clock starts at ring 1':clock(raceTime),edge,edge+58,raceTime<0?12:20,raceTime<0?tone.soft:tone.gold,'left',0,400,raceTime<0?undefined:mono);
 }
 if(trip.on){
  // In a jump the goal is not where its light comes from.
  const q=trip.to.craft[1]<1.5e6?whereNox(trip.to.craft):whereIs(trip.to.craft),a=(q.a??1)*(1-smooth(0,.4,trip.warp));if(a>.02){alpha(a);guide(q,trip.to.name,distance(q.far),tone.cyan,true,q.far>4000);alpha(1)}
  text('Autopilot to '+trip.to.name,edge,edge+14,14,tone.pale,'left',.3,600);text(Math.max(0,Math.ceil(trip.took-trip.time))+' s left. '+(hand.by==='pad'?press('act')+' takes over':'Steer to take over'),edge,edge+34,12,tone.soft);
 }else if(out>.2&&!abyss.gone&&tale.stage==='fly'){
  const q=whereNox(),o=whereHole();if(q.a>.02){alpha(out*q.a);guide(q,'Nox',distance(Math.max(0,q.far-RP)),tone.soft,false,Math.asin(Math.min(1,RP/q.far))/rad<1.4,RP/q.far*q.grown)}
  if(!o.seen){alpha(out);guide(o,'Black hole',gauges.k>.5?'':distance(horizonFar()),tone.soft,false,false,RP/hole.far)}alpha(1);
 }
 dim=faint||1;alpha(gauges.rest);
 text(Math.round(rate)+' FPS'+(gov.scale<1?'  ·  '+Math.round(gov.scale*100)+'%':''),R,edge+12,11,tone.soft,'right',0,400,mono);
 {const age=(now()-gov.noteAt)/1000;if(age<4.5){alpha(gauges.rest*(1-smooth(3.6,4.5,age)));text(gov.note,R,edge+30,12,tone.pale,'right',.2);alpha(1)}else if(sound.blocked)text('Press any '+(hand.by==='pad'?'button':'key')+' for sound',R,edge+30,12,tone.gold,'right',.2)}
 // Warnings
 if(c.ahead<2.2&&c.speed>30){peril.last=now();peril.since??=now()}else if(now()-peril.last>500)peril.since=null;
 const warn=trip.on?'':peril.since!==null&&peril.last-peril.since>250?'Pull up':c.edge<0?'The drives lose their hold out here. The hole pulls you back':'';
 if(warn&&!c.down){alpha(warn==='Pull up'?.6+.4*Math.sign(Math.sin(t*22)):.95);text(warn,cx,h*.27,warn==='Pull up'?22:16,warn==='Pull up'?tone.hot:tone.pale,'center',.4,600);alpha(1)}
 drawGauges(g,{w,h,edge,small,low,R,cx,alpha,foot});if(!faint&&!comes(g,cx,foot,near,alpha))offered(cx,foot,near,alpha,t);
 // Chapter titles
 const age=t-titleAt;if(age<5.2){alpha(smooth(0,.6,age)*(1-smooth(4,5.2,age)));g.shadowBlur=16;text(title,cx,h*.19,30*small,tone.pale,'center',1,300);if(titleSmall)text(titleSmall,cx,h*.19+25,13.5,tone.soft,'center',.3);alpha(1)}
 g.shadowBlur=0;g.globalAlpha=1;soften();
}
hud=$('hud');glass=hud.getContext('2d');ink=document.createElement('canvas').getContext('2d');

// What the flight has to say near the hole, and the end of it.
//
// Ranked. Each speaks once and is quiet until its cause was gone for a while.
import {now} from '../base/clock.js';
import {len3,mix,smooth} from '../base/maths.js';
import {prefs} from '../base/prefs.js';
import {doesKey} from '../fly/hands.js';
import {$,canvas,clamp,PI,rad,s,views} from '../page/observatory.js';
import {resetHurt} from '../craft/hurt.js';
import {hurt} from '../craft/state.js';
import {camera,setFrame} from '../fly/camera.js';
import {chooseCourse} from '../fly/course.js';
import {endOf,places} from '../fly/places.js';
import {clockNow,pose} from '../fly/sim.js';
import {craft,lost,view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {atThreshold,FOUR,gasMean,REACH,sightNext,TWICE} from '../hole/abyss.js';
import {drawnFrom} from '../hole/eye.js';
import {kerr} from '../hole/kerr.js';
import {abyss} from '../hole/state.js';
import {gov,tell} from '../render/pace.js';
import {iris} from '../render/resolve.js';
import {F} from '../render/targets.js';
import {hole} from '../sky/turn.js';
import {afterglow} from './afterglow.js';
import {announce,gapTo,kept,pause,paused,ping,restart,setBegun,setFadeFrom,setTitleAt,titleAt} from './flight.js';
import {capture,freeMouse,releaseKeys} from './input.js';
import {FAR,fresh,LAST,noWay,one,part,soon,spare,timeLeft,watch} from './instruments.js';
import {press,pressTwice} from './prompts.js';
import {gauges as G,T} from './tale.js';

export const about=()=>{const A=abyss,W=A.wind,[x,y,z]=W.v,k=.35*W.speed,a=W.along;return a>.35&&W.speed<Math.min(.45,A.beta)&&!(z<-k&&W.speed>.2)?'with you':z<-k?a<-.35?'against you':'from ahead':z>k?'from behind':Math.abs(x)>Math.abs(y)?'from the side':y>0?'from below':'from above'};
// Seconds of the player until the gas gets dense on the way the craft has now. 0: not within the next three. The faster, the thinner the gas that counts.
export function meet(){
 const A=abyss,W=A.wind,p=[...A.S.p],own=.075*A.slow/A.unit,much=clamp(.34/Math.max(1e-6,W.G*W.speed)**2,.06,.25),at=(p,k)=>{const o=kerr.polar(drawnFrom(p,k));return gasMean(o.r,o.h).rho};
 let seen=A.sight,gains=[0,0,0];const here=Math.max(A.gas.rho,at(p,seen));
 for(let i=1;i<=40;i++){
  // What the drives will have given by then counts too: who starts from rest is there much sooner than his speed says.
  const way=kerr.known(p,A.S.u).way.map((v,j)=>v+gains[j]);
  if(A.goal){const e=1-Math.exp(-.075*A.rate),d=A.goal.map((g,j)=>(g-way[j])*e),l=len3(d),f=l>A.most*own?A.most*own/l:1;gains=gains.map((g,j)=>g+d[j]*f)}
  for(let j=0;j<3;j++)p[j]+=way[j]*own;
  const r=kerr.radius(p);if(r<kerr.outer*1.02)return 0;seen=sightNext(seen,r,.075,len3(way)*own);const n=at(p,seen);if(n>much&&n>2.2*here+.4*much)return .075*i;
 }
 return 0;
}
// What to press to turn the fall, by what is still strong enough: G.stage.
const turning=()=>{const stop=press('stop'),twice=G.stage>1;return abyss.free?'Engines on: '+press('engines'):G.nose?twice?'Double Boost: '+pressTwice():'Full boost: '+press('boost'):twice&&!G.held?'Double Boost: '+stop+' and '+pressTwice():'Brake now: '+stop+(G.held?'':' and '+press('boost'))};
// Whole seconds, that do not go back and forth.
const count=t=>{const n=clamp(Math.ceil(t),1,9);return n>G.count&&t<G.count+.35?G.count:n};
function warnings(dt){
 const A=abyss,c=craft,p=A.power,ahead=A.gas.ahead?Math.max(...A.gas.ahead.slice(4)):0,on=A.on&&T.stage==='fly'&&G.k>.5,out=on&&!A.gone&&A.fate.in,s0=soon();
 const list=[
  ['turn',out&&!G.past&&G.fall>.05&&s0<5&&p>.04,'Last way out in '+(G.count=count(s0))+' s. '+turning(),3,30],
  ['auto',on&&trip.first>=0,'The autopilot brakes the fall',4,30,'Then it leaves for '+trip.to?.name],
  ['hold',out&&!G.past&&A.hold>TWICE&&p>.04,'Boost can no longer hold this height',3,4,A.hold<FOUR&&spare()>1?'Double Boost still can, for '+Math.round(spare())+' s':''],
  ['lean',out&&!G.past&&A.hold>1&&A.hold<=TWICE&&p>.04,'Only boost can still hold this height',2,3.4],
  ['ends',out&&!G.past&&c.burst.phase==='burn'&&A.hold>TWICE&&spare()<4,'Double Boost ends in '+Math.max(1,Math.ceil(spare()))+' s',3,4,'Boost alone cannot hold this height'],
  ['none',out&&p<=.04,'No engine is left',3,3.5],
  ['heat',on&&A.load.burn>.1&&G.mean>620&&G.hot>1050,'Hull heating '+G.side,2,3.4],
  ['tide',on&&A.pull>2.5,'Tide of '+Math.round(A.pull)+' g from end to end',2,3.4],
  ['frame',on&&hurt.frame<.45,'Frame is giving way',2,3.2],
  ['gas',on&&!A.gone&&(G.meet>0||ahead>.5&&ahead>2.2*A.gas.rho+.15)&&A.wind.speed>.25,(G.need.plasma>.5?'Denser gas':'Gas')+(G.meet>.4?' in '+Math.ceil(G.meet)+' s':' ahead'),A.wind.speed>.6?2:1,2.6],
  ['cool',on&&c.burst.locked,'The charge for Double Boost is used up',1,3],
 ];
 let say=null;
 for(const [k,yes,text,level,secs,more] of list){
  const s=G.on[k]??={off:9,left:0};if(yes){if(s.off>5)s.left=secs;s.off=0;s.text=text}else{s.off+=dt;if(s.off>.6)s.left=0}
  if(s.left>0&&(!say||level>say.level))say={text:s.text,level,more,s};
 }
 // News of a loss goes before everything but the most urgent.
 for(const n of G.news)n.age+=dt;G.news=G.news.filter(n=>n.left>0&&(n.age<4||n.shown));
 const n=G.news.find(n=>n.shown)||G.news.reduce((a,n)=>!a||n.level>a.level?n:a,null);
 if(n&&on&&(!say||say.level<3||n.level>2&&say.s!==G.on.turn)){say=n;n.shown=true;n.left-=dt}else if(say)say.s.left-=dt;
 if(say&&say.text!==T.word&&say.level>2&&T.level<3)ping('warn',{near:1});
 T.word=say?.text||'';T.level=say?.level||0;G.say=say;
}
const news=(text,level=2,left=2.6)=>{if(T.stage==='fly'&&G.news.length<4&&!G.news.some(n=>n.text===text))G.news.push({text,level,left,age:0})};
export const cap=t=>t?t[0].toUpperCase()+t.slice(1):t,SIDE=['Upper left engine','Upper right engine','Lower left engine','Lower right engine'];
export function gaugeEvent(e){
 const t=e.type,fly=T.stage==='fly';
 if(t==='arc')G.shock+=.22*Math.min(1.5,e.force||1);
 if(t==='impact')G.shock+=.03*Math.min(3,e.force||1);
 if(t==='shield'){if(e.up){if(fly)tell('Shield is back')}else{news('Shield down');G.shock+=.3}}
 if(t==='engineOut'){news(SIDE[e.i]+' lost',3,3);G.shock+=.5}
 if(t==='engineOn'&&fly)tell(SIDE[e.i]+' is running again');
 if(t==='cough')news(SIDE[e.i]+' stutters',1,1.8);
 if(t==='burnt')news('Coating burnt away');
 if(t==='short'){news('Electrics failing');G.shock+=1}
 if(t==='crack')news('Frame cracked');
 if(t==='break'||t==='tear'){
  if(clockNow-(G.named??-9)>.5||clockNow<G.named){G.named=clockNow;G.loss=cap(e.name||'plate')+(t==='tear'?' torn off by the tide':' gone')}G.lossAt=clockNow;G.shock+=.12;
  if(e.system==='canopy')news('Canopy open');
 }
 if(t==='repair'){tell(e.done?'Everything is whole again':'Repairs have begun');const p=trip.due;if(e.done&&p&&craft.still>6&&gapTo(endOf(p,true))<30&&!view.frame)setFrame(p,0)}
 if(t==='horizon')G.through=abyss.own;
 if(t==='end'){G.ended=true;G.cause=e.by||'';abyss.gone?finale():hulk()}
}
// One beat of the story, once for each craft. wait: seconds that the words before it are left to be read.
function beat_(key,title,small,wait=2.8){if(G.said[key]||clockNow-titleAt<wait)return false;G.said[key]=true;announce(title,small);return true}
const ISCO='Inside the last stable orbit';let hinted=false,looked=false;
function story(){
 const A=abyss,W=A.wind,r=A.r,S=G.said,fly=T.stage==='fly';
 if(!A.on||G.k<.4)return;
 if(!A.gone){
  if(!fly)return;
  if(A.gas.within)beat_('gas','The disk',about()==='with you'?'You ride with the gas. That is the gentle way':'Plasma at '+part(W.speed)+' of light\'s speed, '+about());
  // One word at a time: what comes off can be seen now, the engines can wait.
  const read=now()-gov.noteAt;if(!looked&&hurt.lost>3&&read>2600){looked=true;tell('Hold '+press('back')+' to look back at what comes off')}
  else if(!hinted&&r<2.6&&clockNow-titleAt>7&&read>4600){hinted=true;tell(press('engines')+' turns the engines off, for a free fall')}
  if(r<kerr.isco&&G.fall>0&&!S.isco&&!G.past){S.isco=true;tell(ISCO)}
  G.past=G.fails>=3;
  if(G.past&&beat_('past','Past the last way out',A.power<=.04?'No engine is left to turn the fall':'No brake is strong enough any more to turn the fall',1.2)){G.news.length=0;for(const k in G.on)G.on[k].left=0;ping('warn',{near:1,last:true})}
  // The surface inside which space itself runs round faster than light could go back.
  if(Math.abs(kerr.a)>.02&&r<kerr.m+Math.sqrt(kerr.m**2-(kerr.a*A.h)**2))beat_('still','The still limit','From here in nothing can stand still. Space itself goes round with the hole');
  if(!G.past&&S.past&&!G.fails&&A.r>G.way*1.03){S.past=false;tell('There is a way out again')}
  if(A.slow>.9)G.told=1;const drawn='Slow motion: a second aboard takes '+Math.round(1/A.slow)+' of yours';if(A.slow<.5*G.told){G.told=A.slow;tell(drawn)}else if(gov.note.startsWith('Slow motion')){if(A.slow<.66)gov.note=drawn;else gov.noteAt=Math.min(gov.noteAt,now()-3600)}
  return;
 }
 if(beat_('in','The horizon','No force can bring you back now. Your own clock runs on',0)&&gov.note===ISCO)gov.noteAt=Math.min(gov.noteAt,now()-3600); // old news by now
 // Fewer and fewer words, by how much of the way is left.
 const x=(r-kerr.end)/(kerr.outer-kerr.end);
 if(x<.66)beat_('in1','','From far away you never cross it. They see you slow down, redden and fade');
 if(x<.38)beat_('in2','','Every way leads inward now. The light you still see fell in after you');
 if(x<.21&&x>.13&&A.pull>2.5)beat_('in3','','The tides have you now: '+one(A.pull)+' g from one end to the other');
 if(x<.085)beat_('core',kerr.inner>.02?'The inner horizon':'The singularity','Known physics ends here. What follows is extrapolation',0);
}

// ---- The end ----
const flash=x=>{F.flash=x>1e-4?[x*.80,x*.95,x*1.22]:null}; // the light of the outside, shifted toward blue
const bright=k=>{if(kept)s.light=kept.s.light*k},haze=(k,fine=1)=>{if(kept){s.glow=kept.s.glow*k;s.sensor=kept.s.sensor*fine}};
const stageIs=x=>{T.stage=x;T.t=0};
export function resetTale(){
 if(T.away){F.bare=T.bare;$('flight').classList.toggle('bare',!!F.bare);canvas.style.cursor=''}
 if(T.stage==='last')iris.gain=iris.to=1;
 Object.assign(T,{stage:'fly',t:0,away:false,word:'',level:0,work:null});flash(0);bright(1);haze(1);offer('');G.k=0;G.old=G.boost=G.rest=1;G.now=0;fresh();
}
function hulk(){
 if(T.stage!=='fly')return;stageIs('hulk');G.news.length=0;G.say=null;T.word='';T.level=0;releaseKeys();
 announce('Nothing answers','Engines, steering and shield are gone. What is left follows its fall');
}
// The end itself. What the craft was is written down, and the light it sent is worked out on the way.
function finale(skip){
 if(T.stage==='last'||T.stage==='far')return;const was=T.stage,A=abyss,o=kerr.outer;stageIs('last');if(skip)T.t=LAST-3.2;T.glare=1;T.full=null;T.from=T.t;
 G.news.length=0;G.say=null;T.word='';T.level=0;offer('',true);let l=G.line,rest=0;
 // Put here by hand: the fall that would have led here.
 if(l.length<3||l.at(-1).r>1.6*o||l[0].r<1.4*o){
  const p=kerr.place(Math.max(.62,1.7*o),clamp(A.h||0,-.9,.9),A.phi||1.3),S={p,u:kerr.taking(p,[0,0,0]),t:0};let own=0,r;l=[];
  while((r=kerr.radius(S.p))>o+.004){l.push({p:[...S.p],u:[...S.u],t:S.t,own,r});const d=Math.min(.012,.3*(r-o+.002));kerr.go(S,d);own+=d}
  rest=timeLeft(G.C||kerr.constants(A.S),o)-timeLeft(G.C||kerr.constants(A.S),A.r);const by=A.own/A.unit-rest-own;for(const q of l)q.own+=by;
 }
 const v=views[places[FAR].view];
 T.sum={was,own:A.own,through:G.through??A.own-rest*A.unit,deep:G.deep,most:G.most,lost:hurt.lost,all:hurt.parts.length,engines:hurt.engines.filter(x=>x<=.02).length,unit:A.unit};
 T.work=afterglow.follow(l,PI/2+v[2]*rad,v[1]*rad,1.5,13);T.track=[];
}
function last(dt){
 const A=abyss,t=T.t,S=T.sum;
 if(A.r<=kerr.end*1.002)A.slow=0; // here the calculation ends, and the craft goes no farther
 S.own=A.own;S.deep=Math.min(S.deep,A.r);S.most=Math.max(S.most,A.pull);S.cause=G.cause;work(2);
 // What light still comes in from outside is all there is. It grows, glare and all, until nothing else
 // is left. full: the share of the picture that is lit up already. Then it is out at once.
 const m=iris.map;let full=0;if(m)for(let i=0;i<48;i++)full+=m[4*i]/48;T.full??=full;
 const up=smooth(T.from+.2,LAST-.95,t),want=mix(T.full,.985,up*up),out=1-smooth(LAST-.72,LAST-.62,t);T.glare=clamp(T.glare*Math.exp(dt*clamp(9*(want-full),-1,4.2)),1,60);iris.gain=T.glare*(1-smooth(LAST-.86,LAST-.74,t));
 // Fine detail in the highlights would leave edges in it. The words are gone before it is at its strongest.
 haze(1+11*smooth(LAST-3,LAST-.8,t)**2,1-smooth(LAST-2,LAST-1.1,t));if(t>LAST-2.5)setTitleAt(Math.min(titleAt,clockNow-4-(t-LAST+2.5)));flash(out*(.12*smooth(LAST-1.6,LAST-.7,t)**3+9*smooth(LAST-1.02,LAST-.74,t)**3));bright(out);G.rest=1-smooth(T.from+.2,T.from+1.4,t);
 if(t>LAST-1.2&&!G.ended){G.ended=true;lost.push({type:'end',by:'rim'})}
 if(t>=LAST)farOff();
}
const work=n=>{for(;n-->0&&T.work;){const {value,done}=T.work.next();if(done)T.work=null;else if(value)T.track.push(value)}};
// To the far observer: the still view, by the renderer of the still views, and no craft in it.
function farOff(){
 const {sum,track}=T,w=T.work,bare=F.bare;
 restart(null,0,places[FAR]);setFrame(places[FAR],1);Object.assign(view,{hold:1,holdTo:1,wait:0,seated:false,seat:0});releaseKeys();setTitleAt(-9);gov.noteAt=-1e9;
 Object.assign(T,{sum,track,work:w,away:true,from:0,start:null,bare});stageIs('far');G.rest=0;
 // The still view is owed its full size.
 gov.scale=+prefs.scale||1;F.res=gov.scale;gov.sky=1;gov.changed=now();F.bare=false;$('flight').classList.remove('bare');bright(0);setFadeFrom(now()+500);idle();
 freeMouse();canvas.style.cursor='default';
 lost.push({type:'far'});camera(1e-3,pose(1),false,false);
}
const idle=()=>{const c=craft;c.power=c.thrust=c.boost=0;c.v=[0,0,0];hurt.dead=true};
function far(dt){
 idle();work(3);bright(smooth(.6,3.8,T.t));G.rest=smooth(2,4,T.t);if(T.t>.6)T.from+=dt;
 offer(T.t>5.5?'Another craft waits on Nox':'');
}
export function newCraft(){
 if(paused)pause(false);const was=T.stage;chooseCourse(-1);setBegun(places[0]);trip.done=null;restart(null,0,places[0]);setFrame(places[0],1);craft.power=0;
 announce(places[0].name,was==='fly'?'You left the other craft to its fall. This is a new one':'That craft is gone. This is another one');ping('enter',{cold:true});lost.push({type:'new'});capture();
}
// R, or the button for it. True when it cannot mean the same craft any more.
export function anew(){
 if(T.stage==='last'){T.t=Math.max(T.t,LAST-.9);return true}
 if(T.stage==='fly'&&abyss.on&&abyss.gone){finale(true);return true}
 if(!noWay())return false;
 newCraft();return true;
}
// A button of the page's own kind, for a hand that has no pointer lock.
export let key=null;
function offer(t,slow){
 if(!t){const k=key;key=null;if(k&&slow){Object.assign(k.style,{pointerEvents:'none',opacity:0});setTimeout(()=>k.remove(),900)}else k?.remove();return}
 if(!key){
  key=document.createElement('button');key.append(document.createElement('span'),document.createElement('kbd'));key.lastChild.textContent='Enter';
  key.style.cssText='position:absolute;width:auto;height:38px;padding:0 10px 0 17px;gap:12px;border-radius:20px;font-size:13px;font-weight:600;white-space:nowrap;color:#fff7ef;background:#1d140dcc;border:1px solid #ffc38a66;pointer-events:auto;opacity:0;transition:opacity .9s';
  key.onclick=()=>{if(T.stage!=='fly'&&!paused)newCraft()};$('flight').insertBefore(key,$('hold'));requestAnimationFrame(()=>{if(key)key.style.opacity=1});
 }
 if(key.firstChild.textContent!==t)key.firstChild.textContent=t;
 key.style.display=F.bare?'none':'';
}
// Keys once the craft no longer answers. True: not for the craft.
const FLIES=new Set(['go','stop','left','right','up','down','lift','sink','boost','over','rollLeft','rollRight','engines','wings']);
export function taleKey(code,again,does=doesKey(code)){
 if(T.stage==='fly')return false;
 if(code==='Enter'||does.includes('again')||does.includes('act')){if(!again)onward();return true}
 return does.some(id=>FLIES.has(id)||id==='seat'&&T.away);
}
const onward=()=>{if(T.stage==='last')anew();else if(T.t>(T.away?2.5:1.2))newCraft()};
// The same for a button of the controller, by what lies on it. The one for taking off starts the next craft as well: it is where the thumb is.
export function taleAct(id){
 if(T.stage==='fly')return false;
 if(id==='again'||id==='act'||id==='lift'){onward();return true}
 return FLIES.has(id)||id==='seat'&&T.away;
}
export function engineSwitch(){
 const A=abyss;if(T.stage!=='fly')return;
 if(!A.on&&view.frame&&view.holdTo&&!trip.on&&hole.far<=REACH&&craft.p[1]>=1.5e6){view.holdTo=0;atThreshold()}if(!A.on){tell('The engines rest only near the hole');return}
 A.free=G.free=!A.free;if(A.free)craft.boost=0;announce('',A.free?'Engines off. The craft falls freely':'Engines on');ping('click');
}
export function encounter(dt,q){
 // Whoever is put somewhere else during the far view is a new craft.
 if(T.away&&!view.frame){resetHurt();resetTale()}
 T.t+=dt;if(T.stage==='far'){far(dt);return}
 // Other parts mean another craft. A clock that starts again means another visit.
 if(hurt.parts!==G.parts)fresh();else if(abyss.own<G.own-.01)Object.assign(G,{line:[],past:false,fails:0,told:1,through:undefined});
 G.own=abyss.own;watch(dt);
 if(T.stage==='last'){last(dt);if(T.stage==='far')Object.assign(q,pose(1));return}
 story();if(T.stage==='fly')warnings(dt);
 if(abyss.on&&abyss.gone&&abyss.r<=kerr.end)finale();
 if(T.stage==='hulk')offer(T.t>2.5?'Another craft waits on Nox':'');
}

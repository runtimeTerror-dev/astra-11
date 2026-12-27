// Pace. Frames are shown for a whole number of display refreshes, always the same one, so that motion is even: as few as give 60 frames a second or
// more. The picture keeps its full size while they come on time. When they do not, things give way one after the other, in the order and by
// the arithmetic of rule.js, and in the end each takes a refresh more, all the time. The screen says so. Who asks for 60 on a display that has
// no whole number for it gets two and three refreshes in turn: fewer pictures, and each may cost more.
// refresh: milliseconds from one refresh of the display to the next.
import {now} from '../base/clock.js';
import {dot3} from '../base/maths.js';
import {detail,LEVELS} from '../base/detail.js';
import {prefs} from '../base/prefs.js';
import {each} from '../base/systems.js';
import {gl} from '../page/observatory.js';
import {view} from '../fly/state.js';
import {close} from '../hole/close.js';
import {abyss} from '../hole/state.js';
import {F} from './targets.js';
import {announce,judge,ladder,measure,moved,newRule,refreshesFor,stateOf,trial,weigh} from './rule.js';
import {cloudDeck} from '../sky/clouds.js';
import {sky} from '../sky/state.js';
import {holeF} from '../sky/turn.js';
import {volumes} from '../sky/volumes.js';
import {globe} from '../world/globe.js';

// every: refreshes a frame takes, 2.5 is two and three in turn; now: those of this one. scale, sky, gas: what has given way.
// shown, behind: frames since the last check, and those of them that came a refresh or more too late; late, many: their share and their number at that
// check. placed: when the craft was put somewhere else.
export const gov={every:1,now:1,scale:1,refresh:16.7,cost:0,first:[],odd:false,mute:0,shown:0,behind:0,late:0,many:0,cuts:0,placed:0,read:0,gaps:[],asked:[],last:-1e9,last0:0,note:'',noteAt:-1e9,changed:0,sky:1,gas:1,thin:0,thinFor:0,rule:newRule(),said:1,fps:60,busy:0,hurry:false};
const stopwatch=gl.getExtension('EXT_disjoint_timer_query_webgl2');
// What the governor does is told, but not into the words between the horizon and the end. The scale beside the frame rate stays.
const paceSays=t=>{if(!abyss.gone)tell(t)};
export function tell(t){gov.note=t;gov.noteAt=now()}
// The hole has a scale of its own. Say so when it gives way for longer, and when it is back.
// Out of sight it costs little, and is no measure of either.
function tellHole(){
 if(close.mix>0)return;
 const g=gov,seen=dot3(holeF,view.axes[2])>.35,thin=!seen?g.thin:sky.dense<.7&&sky.share<.8?1:sky.dense>.9?0:g.thin;
 if(thin===g.thin)g.thinFor=0;
 else if(++g.thinFor>3){g.thinFor=0;g.thin=thin;paceSays(thin?'Black hole drawn coarser to stay smooth':'Black hole back at full detail')}
}
// How many refreshes a frame takes when all goes well. By itself the most whole ones that give 60 frames or more. What the player has asked for is
// prefs.fps: 60 may have a half in it, 1 is every refresh as long as that holds, 0 nothing.
const even=()=>refreshesFor(58,gov.refresh,false),asked=()=>{const k=+prefs.fps;return k>1?refreshesFor(k,gov.refresh,k>=60):even()};
// The choices by their true numbers on this display, for the menu.
export function paces(){
 const say=n=>Math.floor(1000/n/gov.refresh+.2)+' a second',a=even(),b=refreshesFor(60,gov.refresh);
 return [[0,'Automatic, '+say(a)],...(b>a?[[60,'Sharper picture, '+say(b)]]:[]),[30,'Low, '+say(refreshesFor(30,gov.refresh,false))],[1,'Every refresh, '+say(1)]];
}
// Called for every refresh, also while a flight loads. For otherwise it began with a picture for every one of them, twice as many as the card can give: they
// stood in a queue, and half a second later, with the first word of the rule, everybody had waited for them once.
export function hearScreen(t){const g=gov;measure(g,t-g.last0);g.last0=t;if(!g.rule.step)g.every=asked()}
// Should this refresh be a frame?
export function beat(t){
 const g=gov;hearScreen(t);
 const n=g.every,here=n%1?g.now>n?Math.floor(n):Math.ceil(n):n;
 if(t-g.last<(here-.4)*g.refresh)return false;
 if(t-g.last<400){const late=t-g.last>(here+.6)*g.refresh;g.shown++;if(late)g.behind++;if(trial(g.rule,late,g.cost,n*g.refresh,now()/1000))g.hurry=true}
 g.last=t;g.now=here;return true;
}
export function timeFrame(draw){
 const g=gov;
 if(!stopwatch||g.asked.length>3||(g.turn=(g.turn||0)+1)%(g.every>2?2:3))return draw();
 const q=gl.createQuery();gl.beginQuery(stopwatch.TIME_ELAPSED_EXT,q);draw();gl.endQuery(stopwatch.TIME_ELAPSED_EXT);g.asked.push(q);
}
export function readClock(){
 const g=gov;if(stopwatch)while(g.asked.length&&gl.getQueryParameter(g.asked[0],gl.QUERY_RESULT_AVAILABLE)){
  const q=g.asked.shift(),ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(q);
  // Asking whether the clock was disturbed makes the page wait, so only odd times are checked.
  if(ms>.05&&ms<400&&!(Math.abs(ms-g.cost)>.5*g.cost&&gl.getParameter(stopwatch.GPU_DISJOINT_EXT))){const t=now();weigh(g,ms,Math.min(8,Math.max(.5,(t-g.read)/36)));g.read=t}
 }
 if(g.hurry){g.hurry=false;govern(g.fps,g.busy,0)}
}
// Something is about to fill the picture: a blast, the burner in the seat, a dive into a plume. Whoever makes it says so in his tick,
// a moment before and as long as it lasts: expect('blast',2.5), ms on the card at 2560 by 1600 and full scale. The picture then gives
// way before the first heavy frame and not after it. Nothing happens when there is room for it.
export function expect(name,ms){if(announce(gov.rule,name,ms*F.iw*F.ih/4.096e6,now()/1000))gov.hurry=true}
// How much there is of everything, by amount() in rule.js: less when neither the smallest picture nor a slower rhythm holds, and all of it again when
// there is room. It is written down nowhere, for nobody has asked for it: every visit and every flight begins with all of it.
const ALL=detail.auto,wholeAgain=()=>{const R=gov.rule;R.less=R.heavy=R.rest=0;detail.auto=ALL};
// A flight begins: its clock knows nothing of the last one, and neither does the rule.
export const freshPace=()=>{wholeAgain();gov.cost=gov.placed=0;gov.rule=newRule()};
const give=s=>{const g=gov;g.sky=s.sky;g.gas=s.gas;volumes.steps=s.smoke;cloudDeck.coarse=s.cloud<1;cloudDeck.half=s.high<1};
// Twice a second: what fits into how many refreshes, and at what size.
export function govern(fps,busy,dt=.5){
 const g=gov,t=now(),R=g.rule,cap=+prefs.fps,base=asked(),fixed=+prefs.scale,l=ladder(R.near,R.fixed);g.fps=fps;g.busy=busy;
 if(dt){g.late=g.shown>5?g.behind/g.shown:0;g.many=g.behind;g.shown=g.behind=0;tellHole()}
 // A size that was chosen is there at once, and stays.
 if(fixed&&g.scale!==fixed){g.scale=fixed;F.res=fixed;R.last=null;R.changed=t/1000}
 if(!R.step)g.every=base;
 // In a new place the first pictures are dear, for much is made for the first time. After a second the clock begins anew, and the rule goes by what it
 // shows then. A jump through half the sky cuts in every picture, that is one place all the way.
 const cuts=(F.cuts||0)-g.cuts;g.cuts=F.cuts||0;if(cuts>0&&cuts<4){moved(R);g.placed=t}
 if(g.placed){if(t-g.placed>1000)g.placed=g.cost=g.mute=g.first.length=0;return}
 // As a flight begins the clock comes a little later. Nothing is judged before it does.
 if(g.first.length>7||!stopwatch)g.mute=0;else if(++g.mute<9)return;
 if(view.hold>0&&view.hold<1)return;
 // Somebody has set the picture to its full size, as a flight begins: the rule goes on from there.
 const mine=stateOf(R);if(!fixed&&!R.fixed&&mine.scale!==g.scale){R.i=Math.max(0,l.findIndex(s=>s.scale<=g.scale+.001&&s.sky<=g.sky+.001));R.last=null;R.changed=t/1000;give(stateOf(R))}
 // Without a stopwatch the rate itself has to tell, and only when it is too low.
 const cost=stopwatch&&g.cost?Math.max(g.cost,busy*.9):g.late>=.1?1000/Math.max(8,fps):.7*g.refresh*g.every,was=g.scale,rays=g.gas;
 if(prefs.detail>0&&R.less)wholeAgain();
 const did=judge(R,{cost,refresh:g.refresh,base,least:cap>1?base:1,late:g.late,many:g.many,fixed:fixed>0,free:!(prefs.detail>0),sky:sky.rests?0:(F.skyTime||0)/g.sky,deck:globe.vars.globeAt?.[3]>=1?0:cloudDeck.close?1:2,smoke:volumes.shown>0,near:close.on&&close.mix>.5},t/1000,dt),s=stateOf(R);
 volumes.shown=0;g.every=R.step;if(!did&&s.sky===g.sky&&s.gas===g.gas&&(fixed||s.scale===was))return;
 g.changed=t;give(s);
 if(did==='less'||did==='more'){detail.auto=ALL-R.less;each('detail','',detail.auto);const say=LEVELS[detail.auto].toLowerCase();paceSays(did==='less'?'Detail lowered to '+say+' to stay smooth':'Detail back at '+say)}
 // An even step says how many it gives. What gives way for it is too small to be told one by one.
 if((did==='longer'||did==='shorter')&&R.step>=base)paceSays((did==='longer'?'Steady at ':'Back to ')+Math.floor(1000/R.step/g.refresh+.2)+' FPS');
 else if(did==='back'){g.shown=g.behind=0;if(g.note.startsWith('Back to '))g.noteAt=-1e9} // it was a try: nobody has to know, and its late pictures count no more
 else if(s.gas!==rays)paceSays(did==='down'?'Disk traced coarser to stay smooth':s.gas===1?'Disk back at full detail':'Disk traced finer again');
 if(fixed||s.scale===was)return;
 // Steps are small now, so not every one of them is worth a word: when it gives way, when it has gone far, when it is back.
 g.scale=s.scale;F.res=g.scale;if(did!=='longer'&&did!=='shorter'&&did!=='back'&&(g.scale===1||g.said===1||Math.abs(g.scale-g.said)>.079))paceSays(g.scale===1?'Back to full render scale':'Render scale '+(g.scale<was?'lowered':'raised')+' to '+Math.round(g.scale*100)+'%'+(g.scale<was?' to stay smooth':''));
 if(g.scale===1||g.said===1||Math.abs(g.scale-g.said)>.079)g.said=g.scale;
}

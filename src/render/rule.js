// The rule of the governor by itself, without the page and the card: numbers in, a decision out. pace.js asks it twice a second
// and carries out what it says, and Node can fly it against a made-up card, tools/test/node/pace.mjs.
//
// What counts is whether pictures come on time, and always after the same number of refreshes. The stopwatch only says how far it is from there: it
// runs on while the card waits for the page, and it does not see what the browser itself draws. What it shows when pictures begin to come late is
// learned, limit.
//
// What gives way stands on a ladder, best first, and it goes down and up on it: how often the sky is traced anew, one march of the clouds for
// nine pixels in place of four, the render scale to .76, clouds from high up at half size, the steps of the smoke, the rays of the gas close to
// the hole by a list of its own (hole/steps.js), the scale to .60. The hole itself and the sky keep every line of theirs to the end.
// A frame is taken to cost
//   fixed + pixels·scale² + sky·its share + clouds·their marches + smoke·its steps + gas·its rays²
// and what each of these is worth here is learned from what every change really brought.
// Half and more of a picture's time does not shrink with it. So the last rungs, below .68, are only taken where they save the rhythm, and where the
// whole ladder brings next to nothing the picture stays whole.
// When the ladder is not enough a picture takes one refresh more, all the time: an even 55 a second is better than 82 with holes in it. See step().
// Below that stands the detail of everything, see amount(). Whoever has chosen a size himself has the same ladder without the sizes on it.
// The sky does not go below .8: with less time than that its picture comes so rarely that sky/sky.js draws the hole coarser, and that is seen.
import {GAS} from '../hole/steps.js';
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ease=(rate,dt)=>1-Math.exp(-rate*dt);

export const FULL={sky:1,cloud:1,scale:1,high:1,smoke:1,gas:1};
const gas=GAS.steps.slice(1).map(k=>['gas',k]),scales=l=>l.map(k=>['scale',k]);
// cloud: marches for each four pixels, .444 is one for nine. high: the same above 9000 m, .25 is one for four in place of one for each.
const LADDER=[['sky',.8],['cloud',.444],...scales([.96,.92,.88,.84,.80,.76]),['high',.25],['smoke',.85],['smoke',.7],...gas,...scales([.72,.68,.64,.60])];
const rungs=(near,sized)=>{let s=FULL;const l=[s];for(const [k,v] of LADDER)if((near||k!=='gas')&&(sized||k!=='scale'))l.push(s={...s,[k]:v});return l};
const LISTS=[rungs(false,true),rungs(true,true),rungs(false,false),rungs(true,false)];
export const ladder=(near,fixed)=>LISTS[(near?1:0)+(fixed?2:0)];
const MIDDLE=l=>l.findLastIndex(s=>s.scale>=.68);
// Start values: share of what is left that goes with the pixels; of the sky's budget that is really used; ms of clouds, clouds from high up and smoke; share of the gas.
const START={pixels:.52,sky:.9,cloud:1.8,high:2.4,smoke:1.2,gas:.40},LEAST={pixels:0,sky:0,cloud:0,high:0,smoke:0,gas:.1},MOST={pixels:.93,sky:1.3,cloud:4,high:4,smoke:4,gas:.6};
const WAITS=[4,12,40,120]; // checks of half a second before it dares to go up, longer each time it had to come down again
const LATE=.10,NEVER=.025,EVEN=.012; // share of pictures that came late: too much for half a second, too much for good, and what is chance
const HIDDEN=.93; // share of the room into which things have to fit again whose absence nobody sees
const FEW=3; // one or two long pictures are a hitch of the page, however long they were, and no fault of the card
// All that is learned on the way and holds for one place only.
const HERE={...START,over:0,good:0,tries:0,limit:1,late:0,often:0,vain:0,vains:0,vainAt:0,raised:-1e9,last:null,full:0,ease:0,fails:0,bad:0,no:0,tried:0,top:0,before:0,topAt:-1e9,hurried:-1e9,longer:-1e9,came:-1e9,seen:0,from:0,was:0,missing:0,lost:false,probe:-1e9,probes:0};
export const newRule=()=>({i:0,near:false,fixed:false,step:0,base:0,changed:-1e9,loads:new Map(),less:0,heavy:0,rest:0,fell:0,grew:-1e9,fresh:false,...HERE});
// The craft stands somewhere else from one picture to the next. Nothing that was learned or has failed counts any more, and with the first numbers of the
// stopwatch the step and the rung are taken that they ask for, at once.
export const moved=r=>{Object.assign(r,HERE,{fresh:true})};
export const stateOf=r=>ladder(r.near,r.fixed)[r.i];
// The stopwatch's numbers made even, in w.cost. A flight begins with odd ones, so the first eight are judged by the one in their middle. Later on a single
// picture that is far too dear is an accident, a program that was built or somebody else on the card. Two in a row are the truth, and so are two that
// cost far less: what made the others dear is over. n: how long this one has waited for, in samples of 82 pictures a second, so that the clock is as quick
// when there are fewer.
export function weigh(w,ms,n=1){
 if(!w.cost)w.first.length=0;
 if(w.first.length<8){w.first.push(ms);w.first.sort((a,b)=>a-b);w.cost=w.first[w.first.length>>1];return}
 const far=ms>1.6*w.cost,low=ms<.8*w.cost;if(far&&!w.odd){w.odd=true;return}
 w.cost=mix(w.cost,Math.min(ms,1.6*w.cost),1-(ms>w.cost?.78:low&&w.low?.5:.88)**n);w.odd=far;w.low=low;
}
// Something is about to fill the picture. ms counts from now until the measured cost has it in it, a second later. Saying so again
// while it lasts does no harm.
export function announce(r,name,ms,now){
 const q=r.loads.get(name);if(q&&now-q.seen<2){q.seen=now;if(ms>q.top*1.3){q.ms=ms-q.top;q.top=ms;q.born=now;q.met=false}return false}
 r.loads.set(name,{ms,top:ms,born:now,seen:now,met:false});return true;
}
const coming=(r,now)=>{let sum=0;for(const [k,q] of r.loads){if(now-q.seen>2)r.loads.delete(k);else sum+=q.ms*clamp((1.2-(now-q.born))/.4,0,1)}return sum};
// The parts of a frame that costs c here. sky: ms its budget has at full share; deck: 1 clouds near by, 2 from high up; smoke: is there any.
// Clouds and smoke are drawn in pixels too, so theirs goes with the scale as well. size: the scale that was chosen, where one was.
function parts(r,c,s,{sky=0,deck=0,smoke,near}){
 const k=s.scale**2,S=Math.min(sky*r.sky,.3*c),C=deck===1?r.cloud:0,H=deck===2?r.high:0,V=smoke?r.smoke:0,G=near?r.gas*c/(r.gas*s.gas**2+1-r.gas):0;
 const rest=Math.max(.2*c,c-S*s.sky-(C*s.cloud+H*s.high+V*s.smoke)*k-G*s.gas**2),one=rest/(1-r.pixels+r.pixels*k);
 return {A:one*(1-r.pixels),B:one*r.pixels,S,C,H,V,G};
}
const costOf=(p,s)=>p.A+(p.B+p.C*s.cloud+p.H*s.high+p.V*s.smoke)*s.scale**2+p.S*s.sky+p.G*s.gas**2;
export const foresee=(r,c,s,at)=>costOf(parts(r,c,stateOf(r),at),s);
// The same ladder with or without the gas or the sizes: as far down on the new one as every single thing was on the old one. The rung that a try
// under way would go back to was one of the old ladder.
function changeList(r,near,fixed){const s=stateOf(r);r.near=near;r.fixed=fixed;r.last=null;r.from=0;r.i=ladder(near,fixed).findLastIndex(x=>Object.keys(FULL).every(k=>k==='gas'&&!near||k==='scale'&&fixed||x[k]>=s[k]));if(r.i<0)r.i=0}
// now in seconds. at: {cost, room, sky} in ms, late: share of the pictures that were, fixed: a size was chosen, and what there is to save: deck, smoke, near.
// Gives 'down', 'up', 'stuck' when it does not hold and nothing is left to give, or ''.
export function think(r,at,now,dt=.5){
 const {near,fixed}=r,list=ladder(near,fixed),end=list.length-1,here=list[r.i],load=coming(r,now),{room,late=0}=at,c=at.cost+load;
 // What the last change brought, once it shows. Most of it is believed, the rest may be the view, which has changed as well.
 if(r.last&&now-r.last.t>1.7){
  const q=r.last,got=clamp((at.cost-q.cost)/(q.want||1),0,2.2);r.last=null;
  if(Math.abs(q.want)>.15&&!load)for(const k in FULL)if(q.from[k]!==here[k]){const n=k==='scale'?'pixels':k;r[n]=clamp(mix(r[n],r[n]*got,Math.abs(q.want)>1?.8:.5),LEAST[n],MOST[n])}
 }
 // Other places are other places. Where nothing helped it is tried again when the cost is another one, or after 10 s, 20 s, 40 s ...
 if(r.vain&&(Math.abs(at.cost/r.vain-1)>.2||now-r.vainAt>10*2**r.vains)){r.vain=0;r.vains=Math.min(4,r.vains+1);r.pixels=START.pixels}
 if(!r.vain)for(const k in START)r[k]+=(START[k]-r[k])*ease(1/40,dt);
 // Late although the card has a fifth to spare: that is not its doing, and a smaller picture would not help.
 r.late=mix(r.late,late,ease(1/2,dt));
 const often=late>=LATE,behind=(often||r.late>=NEVER)&&at.cost>.85*room,even=r.late<=EVEN;
 r.often=behind?r.often+dt:0;
 r.limit=behind?r.often>=1?Math.min(r.limit,Math.max(.9,.99*at.cost/room)):r.limit:even&&now-r.changed>2.5&&at.cost>r.limit*room?Math.min(1.3,at.cost/room):r.limit+(1-r.limit)*ease(1/20,dt);
 const lim=r.limit*room,p=parts(r,c,here,at),whole=costOf(p,list[0]),vain=!fixed&&whole-costOf(p,list[end])<.12*whole;
 const go=j=>{for(const q of r.loads.values())q.met=true;r.last={from:here,cost:at.cost,want:costOf(p,list[j])-c,t:now};r.i=j;r.changed=now;r.over=r.good=r.late=0};
 if(r.raised>-1e8&&now-r.raised>9){r.tries=0;r.raised=-1e9} // it held
 // Two changes keep their distance. Only what was announced may come between, once.
 const calm=now-r.changed>=2.5,word=load>0&&[...r.loads.values()].some(q=>!q.met),mid=MIDDLE(list);
 r.over=behind?r.over+(late>.3?2:often?1:.25):word&&c>lim?2:0;
 if(r.over>1){
  r.good=0;if(!calm&&!word)return '';
  if(vain&&behind){if(!r.vain){r.vain=at.cost;r.vainAt=now}if(!r.i)return 'stuck';go(0);r.changed=now-2;r.raised=-1e9;return 'up'}
  const least=costOf(p,list[end])<=.97*lim?end:mid;
  if(r.i>=least||fixed&&costOf(p,list[end])>1.02*lim)return behind?'stuck':'';
  // What has nothing to give here is passed over: no clouds in the picture, no smoke.
  let j=r.i+1;while(j<least&&costOf(p,list[j])>.97*lim)j++;
  if(now-r.raised<9){r.tries=Math.min(WAITS.length-1,r.tries+1);r.raised=-1e9}
  if(behind){if(now-r.probe>200)r.probes=0;r.probe=now+30*2**Math.min(3,r.probes++)}
  go(j);return 'down';
 }
 if(even&&now-r.vainAt>60)r.vains=0;
 if(!behind&&r.late>=LATE&&calm){r.good=0;return 'stuck'} // the page itself is too slow for this rhythm
 // Up by the pixels it gets back, at most .12 of the scale at once. Only while pictures come on time; a single late one now and then does not count.
 // What nobody sees can wait until there is more room for it.
 const share=(a,b)=>a.scale>b.scale||costOf(p,a)-costOf(p,b)<.01?.985:a.gas>b.gas?GAS.back:HIDDEN;
 let j=r.i;while(j>0&&list[j-1].scale-here.scale<.13&&costOf(p,list[j-1])<share(list[j-1],list[j])*lim)j--;
 // The stopwatch has shown too much here before: then the next rung is worth a try, for what it shows is no measure.
 if(j===r.i&&j&&r.limit>1.02&&now>r.probe&&costOf(p,list[j-1])<1.06*lim)j--;
 if(j===r.i||load||often){r.good=0;return ''}
 if(even)r.good+=1;
 if(r.good<WAITS[r.tries]||!calm)return '';
 go(j);r.raised=now;return 'up';
}
// How many refreshes every picture takes, r.step. base: what is wanted, the most that still give sixty a second or what the player has chosen. Fewer than
// that while there is much room. More when the ladder is at its end and pictures stay late for a second: as many as the stopwatch asks for, one more
// at the most where it is wrong, and at once as high on the ladder as the new room lets it. Fewer again soon where that would do as things are; the first
// pictures in a new place are dearer than the rest, so for NEW seconds one second of it is long enough, once the stopwatch does not fall any more. Where
// something has to be given up for it, later, and only if the dearest of the last seconds would fit as well: before the hole a picture costs 13 ms now and
// 18 a few seconds later. What did not hold is tried again later and later, or when a picture costs clearly less than it did then,
// and in a size that was chosen three times as late, for there an even step is worth more than a short one.
// All of it in whole refreshes, but for a base of two and three in turn. least: fewer than this is not wanted.
const AGAIN=[2.5,20,60,180],CALM=6,CLEARLY=.96,SURELY=.92,NEW=6,LONG=2,TRIAL=10;
// The last rung for a step of n refreshes. The sizes below .68 only where they save the rhythm that is wanted.
function bottom(r,p,list,n,at,limit){const mid=r.fixed?list.length-1:MIDDLE(list),lim=.97*limit*n*at.refresh;return !r.fixed&&n<=at.base&&costOf(p,list[mid])>lim&&costOf(p,list.at(-1))<=lim?list.length-1:mid}
// The fewest refreshes, from base on, in which a picture would be done on some rung.
function fewest(r,p,list,at,limit){const top=Math.floor(at.base)+4;let n=at.base;while(n<top&&costOf(p,list[bottom(r,p,list,n,at,limit)])>.985*limit*n*at.refresh)n=Math.floor(n)+1;return n}
function take(r,n,at,now,i){
 const list=ladder(r.near,r.fixed),p=parts(r,at.cost,stateOf(r),at),end=bottom(r,p,list,n,at,r.limit),lim=.95*r.limit*n*at.refresh;
 r.step=n;r.full=r.ease=r.over=r.good=r.late=r.often=0;r.last=null;r.changed=now;
 let j=0;while(j<end&&costOf(p,list[j])>lim)j++;r.i=n<at.base?0:Math.min(list.length-1,i??j);
}
// A shorter step is on trial for TRIAL seconds, and every picture of it is looked at. Four late ones close together are enough, or eight in a second and a
// half, unless the stopwatch says that there is plenty of room: then it is lost, and with the next picture the step and the rung from before are back. room: ms that a picture may take.
export function trial(r,late,cost,room,now){
 if(!(now-r.hurried<TRIAL)||r.lost)return false;
 r.missing=r.missing*59/60+(late?1:0);return r.lost=r.missing>=3.5&&cost>.9*room;
}
function giveBack(r,now){
 r.fails=Math.min(AGAIN.length-1,r.fails+1);r.bad=r.step;r.no=r.tried;r.hurried=-1e9;r.longer=r.changed=now;r.step=r.was;r.i=Math.min(ladder(r.near,r.fixed).length-1,r.from);
 r.lost=false;r.full=r.ease=r.over=r.good=r.late=r.often=0;r.last=null;
}
export function step(r,did,at,now,dt=.5){
 const {refresh,cost,late=0,base,least=1}=at,most=Math.floor(base)+4,was=r.step,often=late>=LATE;
 const list=ladder(r.near,r.fixed),here=parts(r,cost,stateOf(r),at),asks=fewest(r,here,list,at,1);
 if(r.fresh){const i=r.i;r.fresh=false;r.came=r.topAt=now;r.top=cost;r.before=0;take(r,asks,at,now);return r.step!==was||r.i!==i}
 // The dearest of the last LONG seconds and up to as many before. What was dear on arriving is over once the stopwatch has come down.
 const fresh=now-r.came<NEW,falls=cost<.97*r.seen;r.seen=cost;
 if(fresh&&falls){r.top=cost;r.before=0;r.topAt=now}else if(now-r.topAt>=LONG){r.before=r.top;r.top=0;r.topAt=now}
 r.top=Math.max(r.top,cost);
 // Shorter steps are judged with what the pixels are worth on the average: here it may have been learned where nothing helped.
 const top=parts(r.step>base&&r.pixels<START.pixels?{...r,pixels:START.pixels}:r,Math.max(r.top,r.before),stateOf(r),at),whole=costOf(top,list[0]);
 // Faster than asked for: only with everything on, and back at the first sign.
 if(r.step<base){if(often||cost>.95*r.step*refresh){if((r.full+=dt)>=1){if(now-r.hurried<TRIAL)giveBack(r,now);else take(r,r.step+1,at,now)}}else r.full=0;return r.step!==was}
 // Where the stopwatch says that there is room it takes three times as long: then it is the page, or somebody else on the card.
 r.full=did==='stuck'?r.full+(cost>.85*r.step*refresh?dt:dt/3):Math.max(0,r.full-dt/2);
 const tried=now-r.hurried<TRIAL;
 if(r.full>=(tried&&r.step<=base?.5:1)&&r.step<most){
  if(tried){giveBack(r,now);return true}
  if(r.step<=asks){r.no=whole;r.hurried=-1e9;r.longer=now;take(r,clamp(fewest(r,here,list,at,r.limit),Math.floor(r.step)+1,Math.min(most,asks+1)),at,now);return true}
 }
 if(r.hurried>-1e8&&now-r.hurried>40){r.fails=0;r.hurried=-1e9}
 const lazy=r.fixed&&r.bad<=base,other=whole<(lazy?SURELY:CLEARLY)*r.no;if(other)r.fails=0;
 if(often||r.loads.size){r.ease=Math.max(0,r.ease-2*dt);return false}
 // plain: what would do as things are. less: with something given up for it.
 let plain=base;while(plain<r.step&&cost>.95*r.limit*plain*refresh)plain=Math.floor(plain)+1;
 const less=r.step>base?fewest(r,top,list,at,r.limit):Math.ceil(r.step)-1,quick=!r.i&&!r.less&&cost<.8*less*refresh;
 if(less<least||(r.step>base?Math.min(plain,less)>=r.step:!quick)){r.ease=0;return false}
 r.ease+=dt;const wait=n=>r.fails&&n<=r.bad?AGAIN[r.fails]*(lazy?3:1):0,go=n=>{r.hurried=now;r.missing=0;r.from=r.i;r.was=was;r.tried=whole;take(r,n,at,now);return true};
 if(r.step>base&&plain<r.step&&r.ease>=(wait(plain)||(fresh?1:now-r.longer<15&&costOf(here,list[0])>=CLEARLY*r.no?CALM:AGAIN[0]))&&!(fresh&&falls))return go(plain);
 return less<r.step&&r.ease>=(wait(less)||AGAIN[0])&&go(less);
}
// How much there is of everything, while nobody has chosen. r.less counts the levels that are gone, two at most. One goes only when there has been nothing
// left to give and less than fifty a second for HEAVY seconds, so a program that keeps the card busy for a moment takes none. One comes back when for
// REST seconds there has been room for it on the upper half of the ladder, or in the size that was chosen, later each time this did not hold.
const MOST_=2,HEAVY=8,MORE=1.22,REST=[30,120,480];
export function amount(r,did,at,now,dt=.5){
 const {cost,refresh,late=0}=at,room=r.step*refresh;
 if(r.step>r.base&&1000/room<50&&!r.ease){
  r.rest=0;if(r.less>=MOST_||(r.heavy+=dt)<HEAVY)return '';
  if(now-r.grew<90)r.fell=Math.min(REST.length-1,r.fell+1);r.heavy=0;r.less++;r.grew=-1e9;return 'less';
 }
 r.heavy=Math.max(0,r.heavy-dt);if(r.fell&&r.grew>-1e8&&now-r.grew>600)r.fell=0;
 if(!r.less)return '';
 const list=ladder(r.near,r.fixed),fits=MORE*costOf(parts(r,cost,stateOf(r),at),list[r.fixed?list.length-1:MIDDLE(list)])<=.985*r.limit*room;
 if(late>=LATE||!fits||r.step>r.base&&1000/room<50||r.loads.size){r.rest=Math.max(0,r.rest-2*dt);return ''}
 if((r.rest+=dt)<REST[r.fell])return '';
 r.rest=0;r.less--;r.grew=now;return 'more';
}
// All of it together, twice a second. at: {cost, sky, refresh} in ms, base and least in refreshes, late, many: how many that were, fixed, free: the detail
// may change, deck, smoke, near.
// Says what is new: 'down' or 'up' on the ladder, a 'longer' or a 'shorter' step, 'back' from one that did not hold, 'less' or 'more' of everything, or ''.
export function judge(r,at,now,dt=.5){
 const near=!!at.near,fixed=!!at.fixed;if(near!==r.near||fixed!==r.fixed)changeList(r,near,fixed);
 if(r.base!==at.base){r.base=r.step=at.base;r.full=r.ease=r.fails=0;r.hurried=-1e9;r.lost=false}
 if(r.lost){giveBack(r,now);return 'back'}
 if(at.many<FEW)at={...at,late:Math.min(at.late,LATE/2)};
 // A shorter step was tried a moment ago. When it does not hold it is taken back at once, without a word about sizes.
 const failed=now-r.hurried<TRIAL&&r.step>=r.base&&(at.late>=LATE||r.late>=LATE);
 const did=r.fresh?'':failed?'stuck':r.step<r.base?'':think(r,{...at,room:r.step*at.refresh},now,dt),what=at.free?amount(r,did,at,now,dt):'',was=r.step,i=r.i;
 if(step(r,did,at,now,dt))return r.step>was?'longer':r.step<was?'shorter':r.i>i?'down':'up';
 return what||(did==='stuck'?'':did);
}
// Milliseconds from one refresh of the display to the next, w.refresh, out of the gaps between the browser's calls. While the card is at its limit the
// browser calls at every second or third refresh only, for as long as that lasts. That is not another display: twice or three times what is known is
// not believed while the card is busy for more than half of it. It was once, and every step was counted in gaps twice as long.
export function measure(w,gap){
 if(!(gap>2.5&&gap<60))return;
 const L=w.gaps;L.push(gap);if(L.length>90)L.shift();if(L.length<20||(w.calls=(w.calls||0)+1)%10)return;
 const s=[...L].sort((a,b)=>a-b),usual=s[Math.min(4,L.length>>3)],near=s.filter(x=>Math.abs(x-usual)<.1*usual),k=usual/w.refresh,whole=Math.round(k);
 if(whole>1&&Math.abs(k-whole)<.08*whole&&(!w.cost||w.cost>.5*usual))return;
 w.refresh=near.reduce((a,b)=>a+b,0)/near.length;
}
// How many refreshes a frame may take, in halves, for 2.5 is two and three in turn: as many as still give the frames a second that were
// asked for. Whole ones only when both must be alike.
export const refreshesFor=(fps,refresh,half=true)=>Math.max(1,half?Math.floor(2000/fps/refresh+.06)/2:Math.floor(1000/fps/refresh+.03));

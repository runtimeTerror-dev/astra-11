// What the instruments near the hole know.
import {dot3,ease,len3,mix,smooth} from '../base/maths.js';
import {UNIT} from '../base/planet.js';
import {$,clamp} from '../page/observatory.js';
import {craftKit} from '../craft/craft.js';
import {hurt} from '../craft/state.js';
import {controls,thrust} from '../fly/hands.js';
import {clockNow} from '../fly/sim.js';
import {craft,view} from '../fly/state.js';
import {askedAt,drifts,FORCE,FOUR,slowNext,TWICE} from '../hole/abyss.js';
import {kerr} from '../hole/kerr.js';
import {abyss} from '../hole/state.js';
import {tell} from '../render/pace.js';
import {hudH} from './hud.js';
import {press} from './prompts.js';
import {meet} from './story.js';
import {gauges as G,gauges,T,tale} from './tale.js';
import {wayOut} from './wayout.js';

// Why nothing here can take the craft away any more, or ''. The autopilot has boost as well as any hand. brakes: it is just about to end the fall, with all there is.
export function noWay(brakes=false){
 const A=abyss;
 if(tale.away||tale.stage==='last')return 'That craft is gone';
 if(tale.stage==='hulk'||hurt.dead)return 'Nothing aboard answers any more';
 if(!A.on)return '';
 if(A.gone)return 'There is no way out from inside the horizon';
 if(gauges.past)return 'The last way out has passed';
 if(A.power<=.04)return 'No engine is left';
 if(A.hold>TWICE&&!brakes)return 'The engines cannot hold the craft here';
 return '';
}
export const FAR=6,LAST=5.6; // the place it is seen from in the end, and how long the end takes
export const fresh=()=>Object.assign(G,{parts:hurt.parts,own:0,said:{},line:[],C:null,ask:0,past:false,fails:0,count:9,stage:1,until:Infinity,hits:Infinity,nose:false,held:false,lo:0,hi:0,aim:0,hot:290,mean:290,side:'',sideAt:0,loss:'',lossAt:-9,shock:0,sick:0,dark:{},need:{},on:{},hull:1,told:1,left:0,news:[],say:null,most:0,deep:9,cause:'',through:undefined,ended:false,free:false,hint:-9,fall:0,beta:0,shift:1,blur:0,shade:{},near:false});
fresh();
export const km=x=>x*UNIT/1000,much=x=>x.toLocaleString('en-US'),pc=x=>Math.round(100*x)+'%',one=x=>x<9.95?x.toFixed(1):Math.round(x)+'';
export const timeOf=(t,n=1)=>Math.floor(t/60)+':'+(Math.floor(t%60*10**n)/10**n).toFixed(n).padStart(n+3,'0');
export const part=b=>b<.95?b.toFixed(2):Math.min(.999,b).toFixed(3);
export const core=()=>kerr.inner>.02?'inner horizon':'singularity';

// ---- What the instruments know ----
// Seconds that Double Boost still lasts with the engines there are, and the same in own time. Whoever has yet to ask for it has a fifth of a second less.
export const spare=()=>craft.burst.phase==='burn'?craft.lasts:!craft.burst.locked&&craft.energy>12?Math.max(0,craft.lasts-.2):0;
// The last way out. A fall can be turned with boost, and as long as there is charge for it with Double Boost. The words name one of them, the keys for it and the seconds
// that are left to press them, and all of that is reckoned for just those keys: for boost first, and for Double Boost when boost has become too weak. It once was reckoned
// for Double Boost in the best of all directions while the words asked for the brake and boost: whoever pressed them at one second was lost.
// So it flies ahead in numbers as the craft flies now, and tries the brake from there. G.stage: 1 boost, 2 Double Boost. G.until: when that has become too weak, by the
// clock of the flight. G.aim: where that is. G.hits: when the horizon comes. G.nose: the nose looks away from the hole, so thrust helps. Otherwise only the brake does:
// turning round takes longer than there is. G.held: Double Boost burns under the finger, and the brake alone does it.
const LIGHTS=.13,SPARE=.1; // seconds from the wish for Double Boost until it pushes, and so much earlier the words say it is over
// Without engines the gas on the way holds the craft up or takes its turn from it. So there the way ahead is flown with the laws of the flight itself, a few steps in each
// picture, and when it is through the horizon it begins anew from where the craft is then. hits: the last answer, by the clock of the flight.
const idle={S:null,at:0,hits:Infinity};
function drift(){
 const A=abyss,I=idle;if(!A.S||A.gone||!A.free&&A.power>.04){I.S=null;I.hits=Infinity;return}
 if(!I.S||I.t>75)Object.assign(I,{S:{p:[...A.S.p],u:[...A.S.u],t:0},r:A.r,slow:A.slow,t:0,at:clockNow},I.t>75?{hits:Infinity}:{});
 const t=drifts(I,8,.12);if(t){I.hits=I.at+t;I.S=null}
}
function foresee(){
 const A=abyss,f=FORCE*A.power,own=A.slow/A.unit,at=clockNow;G.hits=Infinity;
 if(!G.C||A.gone){G.fails=0;G.until=Infinity;return}
 const p=A.S.p,nose=A.axes[2],R=len3(p),way=kerr.known(p,A.S.u).way,back=dot3(way,nose)<-.2*len3(way),flat=Math.hypot(p[0],p[1])||1,burst=craft.burst,charge=spare();
 G.nose=dot3(nose,p)>.35*R;G.held=burst.phase==='burn'&&!thrust.runs;
 const P=wayOut.ahead(wayOut.state(A.r,G.C,A.fall>0?1:-1),{most:A.most,rate:A.rate,go:A.asks.go>0&&!back?askedAt:null,slow:A.slow,next:slowNext,unit:A.unit},22),now=P.step(0),end=P.step(P.n-1);
 if(end.y[0]<1.05*kerr.outer&&end.fall>0)G.hits=at+end.t+(end.y[0]-kerr.outer)/end.fall/Math.max(1e-4,end.slow)*A.unit;
 if(idle.hits<Infinity)G.hits=idle.hits;
 if(f<.05){G.aim=9;G.stage=1;G.until=at;G.fails=A.fate.in?G.fails+1:0;return}
 // From a state on the way, with k of the force there is: does it still turn?
 const mix_=Math.atan2((p[0]*nose[1]-p[1]*nose[0])/flat*(Math.sign(kerr.a)||1),dot3(nose,p)/R),lag=G.held?0:LIGHTS,
  ok=(stage,{y,slow},k=1)=>{const o=slow/A.unit,b=TWICE*f*k,d=FOUR*f*k,F=stage<2?()=>b:t=>t<lag*o?f*k:t<(lag+charge)*o?d:b;return wayOut.stops(y,F,1e9,1.5/o)||G.nose&&wayOut.out(y,b,stage<2?b:d,stage<2?0:charge*o,mix_)};
 const two=charge>1||G.held&&charge>.3,falls=now.fall>0;
 let stage=!falls||ok(1,now,G.stage>1||G.past?.94:1)&&!(two&&G.held)?1:two&&ok(2,now,G.past?.94:1)?2:0;
 if(stage)G.fails=0;else{G.fails=ok(two?2:1,now,1.05)?0:G.fails+1;stage=two?2:1;if(G.stage!==stage||G.until>at)G.until=at;G.stage=stage;return}
 // The first place on the way from where it does not. There is none where the way leads past the hole, or nowhere near it. As a rule it lies where it lay before.
 let a=0,b=falls&&end.fall>0&&!ok(stage,end)?P.n-1:-1;const can=x=>x>a&&x<b&&(ok(stage,P.step(x))?a=x:b=x);
 if(b>0){const x=(G.until+SPARE-at)/P.every;can(x+.4);can(x-.4);while(b-a>.2)can((a+b)/2);G.aim=P.step(b).y[0]}
 else{let lo=1.035*kerr.outer,hi=Math.max(A.r,1.1*kerr.outer);const S={y:null,slow:A.slow};for(let i=0;i<8;i++){const m=Math.sqrt(lo*hi);S.y=wayOut.fallen(m,G.C);ok(stage,S)?hi=m:lo=m}G.aim=hi}
 const until=b>0?at+P.step(a).t-SPARE-(A.free?.4:0):Infinity;
 G.until=stage===G.stage&&Math.abs(until-G.until)<1?G.until+.4*(until-G.until):until;G.stage=stage;
}
// Seconds of the player until what the words ask for is too weak to turn the fall, as the craft flies now.
export const soon=()=>G.until-clockNow;
// Own time left in a fall from r to where the known laws end.
export function timeLeft({E,L,Q,h},r){
 const {m,a,end}=kerr;if(r<=end)return 0;
 const n=26,q=(end/r)**(1/n),f=r=>{const P=E*(r*r+a*a)-a*L;return (r*r+a*a*h*h)/Math.sqrt(Math.max(1e-7,P*P-(r*r-2*m*r+a*a)*(r*r+(L-a*E)**2+Q)))};
 let t=0,b=f(r);for(let i=0;i<n;i++){const s=r*q,c=f(s);t+=(r-s)*(b+c)/2;r=s;b=c}return t;
}
// How hot the hull is, without the few thinnest pieces, and on which side.
const SIDES=[['on the left',p=>-p.out[0]],['on the right',p=>p.out[0]],['at the nose',p=>p.at[2]>2?1:p.out[2]],['at the tail',p=>-p.out[2]],['on top',p=>p.out[1]],['on the belly',p=>-p.out[1]]];
function feelHeat(){
 const P=craftKit.posed,s=SIDES.map(()=>[0,0]),all=[];let sum=0,n=0,made=0;
 hurt.parts.forEach((q,i)=>{const p=P[i];if(!p?.out)return;const a=p.area||.1;made+=a;if(!q.on)return;all.push([q.heat,a]);sum+=a*q.heat;n+=a;SIDES.forEach(([,f],k)=>{const w=a*Math.max(0,f(p)-.35);s[k][0]+=w*q.heat;s[k][1]+=w})});
 all.sort((a,b)=>b[0]-a[0]);let top=290+(P.length?0:2100*craft.heat),k=0;for(const [h,a] of all){top=h;if((k+=a)>.04*n)break}
 G.mean=n?sum/n:top;G.hull=made?n/made:1;let best=0,hi=0;s.forEach(([h,w],k)=>{const v=w?h/w:0;if(v>hi){hi=v;best=k}});
 G.hot=mix(G.hot,top,.5);G.side=hi>1.12*G.mean?SIDES[best][0]:'all over';
}
// A wide logarithmic scale for exposure, tides and the like: 0 at lo, 1 at hi.
export const scale=(x,lo,hi)=>clamp(Math.log(Math.max(1e-9,x)/lo)/Math.log(hi/lo),0,1);
export function watch(dt){
 const A=abyss,c=craft,N=G.need,W=A.wind,rho=A.gas.rho,want=(k,x,down=.7)=>{const v=N[k]||0,n=v+(clamp(x,0,1)-v)*ease(x>v?4:down,dt);N[k]=n<.004&&x<=0?0:n};
 // The one set goes before the other comes. All of the way at once, or both would be gone for as long as the craft stays between the two; and never in the blow
 // of Double Boost, when everybody looks at the speed.
 const fire=c.burst,kick=fire&&(fire.phase==='wind'||fire.phase==='burn'&&fire.t<1.2),close=A.on?smooth(.05,.35,A.sight)*(1-smooth(.2,.6,view.hold)):0;if(!kick)G.near=close>(G.near?.35:.55);
 G.k+=((G.near?1:0)-G.k)*ease(3,dt);if(G.k<.003)G.k=0;G.old=1-smooth(0,.45,G.k);G.now=smooth(.45,1,G.k);
 G.shock*=Math.exp(-2.4*dt);G.sick=clamp(1.1*(1-hurt.electric)+G.shock+.8*(1-(hurt.volts??1))+.22*smooth(.7,3,A.load.field),0,1);
 G.boost+=((T.stage==='fly'?1:0)-G.boost)*ease(3,dt);
 if(G.free&&!A.on){G.free=false;tell('Engines on')}
 if(A.on)G.there=true;else if(G.there){G.there=false;if(T.stage==='fly'&&(hurt.lost||hurt.whole<.95||hurt.skin<.9))tell('Damaged. Land on Nox and stand still to repair the craft')}
 if(hurt.needs&&c.floats&&T.stage==='fly'){G.wet=(G.wet||0)+dt;if(G.wet>3&&G.wet-dt<=3)tell('Repairs need firm ground')}else G.wet=0;
 if(!A.on||!A.S)return;
 G.C=kerr.constants(A.S);G.fall=-(A.fall||0);if(!A.gone)G.beta=wayOut.speed(A.r,G.C);
 drift();
 if((G.ask-=dt)<=0){G.ask=.1;if(A.gone)G.left=timeLeft(G.C,A.r)*A.unit;G.shift=kerr.signal(A.S).shift;G.meet=A.gone?0:meet();foresee()}
 G.blur=A.gone?0:smooth(1.5,1.02,A.r/kerr.outer);
 if((G.sideAt-=dt)<=0){G.sideAt=.25;feelHeat()}
 if(G.aim)G.way+=(G.aim-G.way)*ease(Math.abs(G.aim-G.way)>.3?2.2:7,dt);
 // Where it was, for the light it sent from there.
 const l=G.line,z=l.at(-1),r=A.r,o=kerr.outer;if(!A.gone&&(!z||A.S.t-z.t>.05||Math.abs(Math.log((r-o)/(z.r-o)))>.08)){l.push({p:[...A.S.p],u:[...A.S.u],t:A.S.t||0,own:A.own/A.unit,r});if(l.length>420)l.shift()}
 G.deep=Math.min(G.deep,r);G.most=Math.max(G.most,A.pull);
 if(A.free&&clockNow-G.hint>6){const I=controls();if(I.go||I.stop||I.boost||I.lift||I.sink){G.hint=clockNow;tell('The engines are off. '+press('engines')+' starts them')}}
 // How the gas blows is a word about gas that is there, or that the way leads into. Over the disk, in clear space, there is none. Close to the hole the last thin
 // haze of it strikes hard enough to cost the shield: so it is told by what it does as well.
 const worn=1-Math.min(hurt.shield,hurt.skin,hurt.frame),gas=Math.max(smooth(.006,.02,rho),smooth(.02,.1,A.load.ram+A.load.burn));
 want('wind',Math.max(gas,G.meet>0?.9:0));want('plasma',gas);want('shield',hurt.shield<.995?1:smooth(.01,.05,rho));want('coat',hurt.skin<.995?1:0);want('hull',smooth(330,420,G.hot));want('body',hurt.lost?1:0);want('frame',hurt.frame<.985?1:0);want('elec',hurt.electric<.97?1:0);want('tide',smooth(.04,.09,A.pull));
 // The list of keys stands where the craft's own picture goes when the window is low.
 const room=hudH>940||$('brief').classList.contains('gone')?1:0;
 want('plan',room*Math.max(N.plasma||0,smooth(0,.02,worn),smooth(.05,.12,A.pull),hurt.lost?1:0,A.free?1:0));want('hold',A.gone?0:Math.max(smooth(.08,.16,A.hold),A.free?1:0,A.power<.985?1:0));
 want('far',A.gone?0:smooth(1.06,1.16,A.pace),3);want('sent',A.gone?clamp(6-6*(1-(r-kerr.end)/(o-kerr.end))/.3,0,1):smooth(.62,.5,G.shift),1.2);want('clock',A.gone?1:Math.max(smooth(1.06,1.16,A.pace),smooth(.8,.6,A.slow)));want('slow',smooth(.85,.7,A.slow));want('in',A.gone?1:0,3);
 // The ladder shows the way that matters now: up to a bit above the craft, down past the horizon once it is there.
 const lo=A.gone?Math.max(.012,kerr.end*.93):o*.93,hi=A.gone?Math.max(1.12*o,1.25*r):clamp(1.42*r,Math.max(1.02,2.4*o),5.6),e=ease(1.1,dt);if(!G.lo){G.lo=lo;G.hi=hi}G.lo*=(lo/G.lo)**e;G.hi*=(hi/G.hi)**e;
}

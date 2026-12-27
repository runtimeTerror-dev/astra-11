// Handling. The mouse and A/D move an aim direction. The craft turns to
// follow it, and its momentum follows the nose as fast as grip allows.
import {now} from '../base/clock.js';
import {along,axes,cross3,dot3,ease,len3,mix,smooth,unit,wrapPi} from '../base/maths.js';
import {RP,UNIT} from '../base/planet.js';
import {each} from '../base/systems.js';
import {clamp,PI} from '../page/observatory.js';
import {feel,hurt,shape} from '../craft/state.js';
import {LASTS,newOver,overStep,snuff,WIND} from './boost.js';
import {course,courses,gateAt,gatesPassed} from './course.js';
import {controls,follow,handsAt,leanTo,overDone,thrust,WEIGHT} from './hands.js';
import {lean,moveOn,setTilt,tiltHere} from './space.js';
import {craft,input,lost,STEERED,STEP} from './state.js';
import {brakesFirst,ride,rollLeft,trip,tripPose} from './trip.js';
import {atThreshold,fallOn,reserve,resetAbyss} from '../hole/abyss.js';
import {abyss} from '../hole/state.js';
import {normalAt} from '../render/scene.js';
import {tide} from '../sea/sea.js';
import {seaRide} from '../sea/waves.js';
import {hole,holeF,turnSky} from '../sky/turn.js';
import {cutTo} from '../ui/flight.js';
import {groundNow,surfaceAt,wetAt} from '../world/ground.js';
import {world} from '../world/home.js';
import {followLand} from '../world/land.js';
import {carry} from '../world/winds.js';
import {lavaAt} from '../world/lava.js';

// What a player feels, in one place. Metres and seconds; a force is what it adds to the speed in one second, 10 is one g.
const ROLLS=9;         // no roll is begun or driven on below that, for half the span is 5 m
export const HANG=.36; // the thrust that carries it where it stands in the air
const PLATES=85;       // the most the lift plates press, all four engines behind them. Full speed at 20 degrees nose down is caught in the last 30 m, a dive is not
const WINGS=30;        // what the wings add to that at full dry thrust, and with the square of the speed: at full burner the ground passes twice as fast
const AHEAD=3.2;       // so far ahead along its way it sees the ground, for with a force that has an end a hill needs time
const EASY=.55;        // and with this part of the force it begins to climb for what it sees there. The rest is for what the hand does meanwhile
const TIRED=[30,70];   // with no hand on the stick the nose begins to fall below the second, and below the first the craft comes to stand on its thrusters
const GLIDE=.2;        // without engines it goes down by one in five to keep its speed
const OUTSIDE=[9,11];  // UNIT from the hole, the farthest place lies at 8.7: from the first on the drives find less to push against, from the second on nothing
const COAST=[.035,.03]; // what is left there of the speed runs out by so much a second, and by the second more with every UNIT beyond 10
const HOME=.014;       // so many UNIT a second the hole draws it back, for every UNIT beyond the first
const CLINGS=.22;      // boost always lights and always pushes, out there with this part of its push, and less again from 11 UNIT on: held for good it ends some 15 out
const EARLY=.5;       // and with half of that part at Mach 1.6, away from the ground
const LEADS=.7;       // while it climbs less than it needs to the nose goes higher by this part of what is missing
const ROOM=[4,8];      // metres of air that it wants to have under its middle there, up to 250 m/s and at Mach 1.6
const BESIDE=[6,.7];   // so many metres to the left and right it looks as well, for so many seconds: an engine hangs two metres down there, and ridges have sides
const ROUGH=4;         // more air, in metres, over ground that is broken: what lies more than .2 s ahead is known in steps of eight metres only, and ridges stand between them
const SNUFFS=55;       // a strike harder than that, m/s, puts the white fire out
const SOON=[1.1,2.4];  // boost and Double Boost bring it to their speed at this rate, in parts of what is missing a second. That speed it looks ahead with
const LEVEL=[.07,.24]; // a nose held down by more than that is meant: there it lifts itself no more, and whoever dives strikes
const SETTLE=4;        // with X held the last metres go by so much a second, until it touches
const SKIDS=7;         // so hard it may come down on its skids and nothing happens
const WAKING=2.6;      // after a crash the drives come up over so many seconds: time to see where one is, before the burner has it at the next wall
export const TORN=40;  // a blow into rock from which on what touched is torn off: a fall from 60 m
const SPENT=.45;       // a hull without wings and engines breaks at this part of what a whole craft bears
export const BROKEN=80;// and from which on the frame goes, four times the energy
// The two boosts.
const DRY=62,FIRE=130; // what the engines push without and with boost, low down
// What Double Boost adds, in parts of boost: to the speed low down, in thin air and far out, to the push, and to the push at the blow. The last of
// the speed comes slowly (late, in seconds), so that it never feels as if the push had ended.
const MORE={low:.6,thin:.85,space:1.1,push:2.1,blow:5.5,late:1.6};
const HUGS=.24;        // close over water or ground the four white jets have something to push against, and give so much more
const SAG=1.1;         // in the breath before the blow the thrust is gone, and the air takes back so much of what boost pushes at its top speed
const STIFF=60;        // no push is there at once: it comes through the frame with a time constant of a sixtieth of a second
// No faster than this part of boost's speed in one second does the air take back what the engines no longer hold, and that much later comes the full of
// it for who lets go: between two taps nobody loses the speed that the second one is to raise.
const EASES=.46,SOFT=.12;
const LEAN=9,YANK=.8;  // how hard it turns the hull, and how fast the nose goes along, when the white fire burns on one side only
const REARS=.34,SHIVER=[.34,.26,.30]; // what the blow, and each engine that catches, gives the hull to turn, rad/s. It swings back by itself
const RUB={rock:.45,ice:.07,sea:.25,lava:.6}; // what a blow takes of the way along the ground, in parts of the blow
const DRAG={rock:7,ice:1,sea:6,lava:10};      // what sliding on its belly takes in one second
export function placeCraft(p,yaw,pitch=0){
 cutOver();Object.assign(craft,{p:[...p],v:[0,0,0],yaw,pitch,roll:0,aimYaw:yaw,aimPitch:pitch,yawRate:0,bank:0,twirl:0,spin:0,veer:0,
  lift:0,thrust:0,boost:0,heave:0,drift:0,driftTime:0,slip:0,brake:0,hover:1,agl:3,rho:1,speed:0,along:0,accel:0,energy:100,over:0,wind:0,punch:0,lasts:LASTS.low,soon:[0,1,0],rough:0,burst:newOver(),nod:0,nodded:false,nods:0,due:0,tips:0,sticks:false,turned:9,sinks:0,barrel:null,
  heat:0,ahead:99,down:0,stuck:0,hull:0,steer:0,climb:0,air:0,power:1,still:0,asked:false,cruise:0,edge:0,loud:false,moved:false,perch:null,rock:[0,0,0],rocks:[0,0,0],idle:0,hung:0,lain:9,feet:9,firm:false,look:0,sits:0,floats:false,wings:undefined,fold:0,outside:0,fresh:9,tumble:[0,0,0],tumbles:[0,0,0]});
 craft.last={p:[...p],yaw,pitch,roll:0,rock:[0,0,0],tumble:[0,0,0]};resetAbyss();
 craft.safe={p:[...p],yaw};
}
// Right, up and nose. On the planet up is the ground's, far out it is the disk's.
export const nose=(yaw,pitch,roll)=>axes(yaw,pitch,roll).map(lean);
// Harder than it holds. at: the point that touched first, v: the way it came. craft/wreck.js makes of it what is seen: three
// seconds to look at it, then the dark, and the flight goes on at the last safe place.
export const DOWN=4.2;
export function crash(c,force,n=[0,1,0],at=c.p,v=c.v,air=false){
 if(c.down>0)return;
 // At such a speed it is metres deep in the rock before anybody looks. Back along its way to where it touched.
 const s=len3(v)||1;let b=0;if(!air)while(b<12&&surfaceAt(at[0]-v[0]/s*b,at[2]-v[2]/s*b)>at[1]-v[1]/s*b+.05)b+=.3;
 lost.push({type:'crash',p:along(c.p,v,-b/s),at:along(at,v,-b/s),n,v:[...v],force,air,axes:nose(c.yaw,c.pitch,c.roll)});c.down=DOWN;c.v=[0,0,0];c.speed=c.climb=0;c.boost=c.thrust=c.heave=0;cutOver();c.touch=0;
}
// The last touch of the hull: where in the world and where on the craft, against what, how it came, how hard. For sparks and loose plates.
export const graze={p:[0,0,0],own:[0,0,0],n:[0,1,0],v:[0,0,0],hard:0,steps:0,on:'rock'};
// What lies under a place. In the sea the waves have their own word (sea/slap.js).
export const groundKind=(x,z)=>wetAt(x,z)?tide.ice>.5?'ice':'sea':lavaAt(x,z).melt>.5?'lava':'rock';
// How the craft stands as it is drawn, with all that shoves it about.
export const standing=c=>nose(c.yaw+c.rock[0]+c.tumble[0],c.pitch+c.rock[1]+c.tumble[1],c.roll+c.rock[2]+c.tumble[2]);
const WHIRL=[6.5,10,6],KICK=2.6; // how hard it is to turn about right, up and nose (m2, for each kilogram), and the most a blow makes it turn, rad/s
const inside=(X,v)=>X.map(a=>dot3(a,v)),blow={at:-9,hard:0};
// The rock pushes at the point that touches. That stops the craft and turns it about its middle, as far as its lever goes: it swings
// out within a quarter of a second and back (shove), nothing of it happens in one picture.
function strike(c,n,impact,at){
 const X=standing(c),g=graze,w=c.rocks;
 for(let i=0;i<3;i++){g.p[i]=at[i];g.n[i]=n[i];g.v[i]=c.v[i]}g.own=inside(X,along(at,c.p,-1));g.hard=Math.max(0,impact);g.steps++;g.on=groundKind(at[0],at[2]);
 const o=g.own,m=inside(X,n),a=cross3(o,m),vn=dot3(c.v,n)-w[1]*a[0]+w[0]*a[1]-w[2]*a[2];
 if(vn<0){
  const give=Math.min(2.4,1+a[0]*a[0]/WHIRL[0]+a[1]*a[1]/WHIRL[1]+a[2]*a[2]/WHIRL[2]),j=-vn*(impact>10?1.25:1.02)/give;
  const slip=along(c.v,n,-dot3(c.v,n)),l=len3(slip),rub=Math.min(l,RUB[g.on]*j);
  c.v=along(c.v,n,j);if(l>.1)c.v=along(c.v,slip,-rub/l);
  // Turning force about right, up and nose. Nose up and right wing down count the other way round.
  if(impact>1.5){const T=cross3(o,l>.1?along(m.map(x=>x*j),inside(X,slip),-rub/l):m.map(x=>x*j));w[0]=clamp(w[0]+T[1]/WHIRL[1],-KICK,KICK);w[1]=clamp(w[1]-T[0]/WHIRL[0],-KICK,KICK);w[2]=clamp(w[2]-T[2]/WHIRL[2],-KICK,KICK)}
 }
 if(impact>7){
  // Several points and steps make one blow. It is told once, and again if something hits harder.
  if(clockNow-blow.at>.2||clockNow<blow.at||impact>1.25*blow.hard){blow.at=clockNow;blow.hard=impact;lost.push({type:'hit',p:at,n,force:impact,v:[...g.v],own:[...o]});if(impact>SNUFFS)snuff(c,say);c.hull=Math.min(1,c.hull+impact/60)}
  // The nose follows along the wall, so a scrape never becomes a trap.
  if(len3(c.v)>8&&Math.abs(n[1])<.8){
   const turn=wrapPi(Math.atan2(c.v[0],c.v[2])-c.yaw);if(Math.abs(turn)<1.9)c.veer=.6*turn*Math.min(1,impact/27);
  }
 }
 if(impact>BROKEN*mix(SPENT,1,Math.max(smooth(.15,.9,hurt.wings??1),Math.min(1,3*abyss.power))))crash(c,impact,n,at,g.v);
}
// What may meet rock are the points the model names for it, where the wings have them at the moment.
function collide(c){
 if(c.p[1]>12000){c.touch=0;return}
 const [X,Y,Z]=standing(c);
 let hits=0;
 for(let i=0;i<shape.touch.length;i++){
  if(shape.gone?.[i])continue;
  const h=shape.touch[i],q=along(along(along(c.p,X,h[0]),Y,h[1]),Z,h[2]),depth=surfaceAt(q[0],q[2])+shape.skin-q[1];
  // Water gives way: what only dips into it is held up and slowed by its waves (sea/slap.js).
  if(depth<=0||c.v[1]>-25&&groundKind(q[0],q[2])==='sea')continue;
  const n=normalAt(q[0],q[2]),push=Math.min(6,depth*n[1]+.01);
  // A vertical gap on a cliff is mostly horizontal overlap.
  c.p=along(c.p,n,push);hits++;
  strike(c,n,-dot3(c.v,n),q);if(c.down)return;
 }
 const floor=surfaceAt(c.p[0],c.p[2])+(c.p[1]<3&&groundKind(c.p[0],c.p[2])==='sea'?-.75*shape.belly:shape.stand-.02);
 if(c.p[1]<floor){
  // The skids take what they can, the rest is a blow.
  const n=normalAt(c.p[0],c.p[2]),hard=-dot3(c.v,n);if(hard>SKIDS)strike(c,n,hard,[c.p[0],floor-shape.stand,c.p[2]]);if(c.down)return;
  c.p[1]=floor;if(c.v[1]<0)c.v[1]=0;hits++;slide(c,X,Y,Z);
 }
 for(const a of world.arches){
  if(Math.abs(c.p[0]-a.mid[0])>a.reach||Math.abs(c.p[2]-a.mid[2])>a.reach||c.p[1]>a.top)continue;
  for(let k=0;k<shape.touch.length;k++){
   if(shape.gone?.[k])continue;const h=shape.touch[k],q=along(along(along(c.p,X,h[0]),Y,h[1]),Z,h[2]);let least=1e9,best=null;
   for(let i=0;i<a.path.length-1;i++){
    const A=a.path[i],B=a.path[i+1],d=[B.p[0]-A.p[0],B.p[1]-A.p[1],B.p[2]-A.p[2]],v=[q[0]-A.p[0],q[1]-A.p[1],q[2]-A.p[2]];
    const t=clamp(dot3(v,d)/dot3(d,d),0,1),o=[v[0]-d[0]*t,v[1]-d[1]*t,v[2]-d[2]*t],l=len3(o),r=mix(A.r,B.r,t);
    if(l-r<least){least=l-r;best={d,l,r,n:l>.01?o.map(x=>x/l):[0,1,0]}}
   }
   // The rock as it is drawn: an oval with the weather's marks in it.
   const {d,l,r,n}=best,e=unit(d),u=unit(along(a.across.map(x=>-x),e,dot3(e,a.across))),w=cross3(u,e),oval=Math.hypot(1.1*dot3(n,u),.94*dot3(n,w));
   const deep=r*oval*(.97+world.lump(along(q,n,r*oval-l)))+shape.skin-l;
   if(deep>0){c.p=along(c.p,n,Math.min(6,deep));strike(c,n,-dot3(c.v,n),q);hits++;if(c.down)return}
  }
 }
 c.touch=hits;
}
// It lies on its skids and still has way: they scrape, and the ground holds on to them.
function slide(c,X,Y,Z){
 const v=Math.hypot(c.v[0],c.v[2]);if(v<.5)return;
 let deep=-9,at=null,own=null;for(const h of [[.55,-shape.stand,-1.26],[-.55,-shape.stand,-1.26],[0,-shape.stand,4.22]]){const q=along(along(along(c.p,X,h[0]),Y,h[1]),Z,h[2]),d=surfaceAt(q[0],q[2])-q[1];if(d>deep){deep=d;at=q;own=h}}
 const g=graze,k=Math.max(0,1-DRAG[g.on=groundKind(at[0],at[2])]*STEP/v);c.v[0]*=k;c.v[2]*=k;
 for(let i=0;i<3;i++){g.p[i]=at[i];g.v[i]=c.v[i];g.own[i]=own[i]}g.n=normalAt(at[0],at[2]);g.hard=1.2;g.steps++;
}
// The most the drives give at a height. Low down air sets the limit. Beyond it
// speed grows with the distance to the ground, so far places stay in reach and
// the approach slows down by itself.
export function pace(y,fire){
 const thin=1-Math.exp(-Math.max(0,y)/6500),high=1+5.3*Math.pow(thin,1.45);
 return (fire?348:182)*high+(fire?.24:.085)*y*smooth(Math.log(2.6e4),Math.log(7e5),Math.log(Math.max(1,y)));
}
export const goTo=(c,q)=>{c.p=q};
const push={a:[0,0,0],turn:[0,0,0]};
// Gusts, warm columns, the front of a blast. a moves it, turn makes it rock about up, right and nose, and it swings back by itself.
function shove(c,dt){
 push.a.fill(0);push.turn.fill(0);each('force',c,dt,push);
 const a=push.a,t=push.turn,r=c.rock,w=c.rocks;if(a[0]||a[1]||a[2])c.v=along(c.v,a,dt);
 for(let i=0;i<3;i++){w[i]+=(clamp(t[i],-40,40)-(i===2?22:30)*r[i]-(i===2?3.4:4.6)*w[i])*dt;r[i]=clamp(r[i]+w[i]*dt,-.35,.35);if(Math.abs(r[i])+Math.abs(w[i])<1e-6)r[i]=w[i]=0}
}
// Without wings and engines nothing holds its nose into the wind: it turns over and over, each time another way. Mended, it comes
// back the short way. The lens behind it does not turn with it, whoever sits inside does.
function tumble(c,bare,wind,dt){
 const a=c.tumble,w=c.tumbles,k=bare>.6?smooth(10,90,wind):0;if(!k&&!a[0]&&!a[1]&&!a[2])return;
 for(let i=0;i<3;i++){
  const to=k?k*[.5,2.1,1.5][i]*Math.sin(clockNow*(.31+.17*i)+c.p[0]*.01+2.1*i+1.2):clamp((Math.round(a[i]/(2*PI))*2*PI-a[i])*3,-3,3);
  w[i]+=(to-w[i])*ease(k?.8:6,dt);a[i]+=w[i]*dt;if(!k&&Math.abs(wrapPi(a[i]))<.004&&Math.abs(w[i])<.02){c.last.tumble[i]-=a[i];a[i]=w[i]=0}
 }
}
// How much farther it is t seconds from now than the speed of this moment says. In the breath and under the blow the ground comes twice as fast as that, and
// whoever looks at a cliff with the old speed sees it too late.
const CALM=[0,1,0],farther=(c,v,t)=>{const [goal,k,wait]=c.soon,q=t-wait;v=Math.max(1,v);return goal>v&&q>0?1+(goal/v-1)*(q-(1-Math.exp(-k*q))/k)/t:1}; // at rest it may be asked as well: right after a wreck, with boost held
// How fast it has to climb now to come over what lies on its way, from t on as far as it looks, if it goes on pulling up with the force a.
// late: the seconds until it goes where it is told to. What is nearer than that is met with all it has.
function rising(c,a,t,late){
 let need=-1e9;const v=Math.max(1,Math.hypot(c.v[0],c.v[2])),y=c.p[1],up=c.v[1],most=Math.max(v,c.soon[0]),room=mix(...ROOM,smooth(250,550,most)),w=BESIDE[0]/v;
 while(t<=AHEAD){
  const k=.5*c.yawRate*t,s=Math.sin(k),e=Math.cos(k),X=c.v[0]*e+c.v[2]*s,Z=c.v[2]*e-c.v[0]*s,q=t*farther(c,v,t),x=c.p[0]+X*q,z=c.p[2]+Z*q,l=t-late;let h=surfaceAt(x,z);
  if(t<BESIDE[1]&&h+25>y+up*t)h=Math.max(h,surfaceAt(x+w*Z,z-w*X),surfaceAt(x-w*Z,z+w*X));h+=room;
  if(l>.12)need=Math.max(need,(h-y-up*late)/l-.5*a*l);else need=Math.max(need,h>y+up*t?up+v:(h-y)/t);
  t+=(t<1?8:14)/most;
 }
 return need;
}
// What hangs lowest on its left and on its right in a bank.
const lowest=[null,null];
function hangs(roll){
 const sr=Math.sin(roll),cr=Math.cos(roll);let a=1e9,b=1e9;lowest[0]=lowest[1]=null;
 for(let i=0;i<shape.touch.length;i++){if(shape.gone?.[i])continue;const p=shape.touch[i],y=p[1]*cr-p[0]*sr;if(p[0]<0&&y<a){a=y;lowest[0]=p}else if(p[0]>0&&y<b){b=y;lowest[1]=p}}
 return lowest;
}
// After a crash it goes on where there is room, near the last safe place, and the nose looks where the way is open, as near as may be to where
// it looked before: whoever holds W all the while would strike the same wall again and again.
function openPlace(p){
 let least=1e9,to=p;const h0=surfaceAt(p[0],p[2]),kind=groundKind(p[0],p[2]);
 for(let i=0;i<19;i++){const r=i?i<7?60:i<13?120:180:0,a=(i+(i>6&&i<13?.5:0))*PI/3,x=p[0]+Math.sin(a)*r,z=p[2]+Math.cos(a)*r,y=surfaceAt(x,z);if(Math.abs(y-h0)>.2*r||i&&groundKind(x,z)!==kind)continue;
  let walls=.0006*r;for(let k=0;k<8;k++){let up=0;for(let d=50;d<330;d*=1.6)up=Math.max(up,(surfaceAt(x+Math.sin(k*PI/4)*d,z+Math.cos(k*PI/4)*d)-y-8)/d);walls+=up/8}
  if(walls<least){least=walls;to=[x,y,z]}}
 return to;
}
function openWay(p,yaw){
 let best=1e9,to=yaw;const y=surfaceAt(p[0],p[2]);
 for(let k=0;k<17;k++){const a=yaw+(k&1?1:-1)*((k+1)>>1)*PI/8;let up=.012*k;for(let d=40;d<1000;d*=1.25)up=Math.max(up,.012*k+(surfaceAt(p[0]+Math.sin(a)*d,p[2]+Math.cos(a)*d)-y-6)/d);if(up<best){best=up;to=a}}
 return to;
}
// It hangs at its place, breathing a little. One that comes gliding keeps its height and slows down towards it as any craft in the air does. Whoever turns
// the nose away meanwhile has it wherever that leads.
function hang(c,dt){
 const P=c.perch,k=Math.exp(-1.6*dt),e=ease(2.5,dt),way=()=>{const x=P[0]-c.p[0],z=P[2]-c.p[2];return [x,z,Math.hypot(x,z)]},v=Math.hypot(c.v[0],c.v[2]);let [x,z,d]=way();
 if(v>4&&d>4&&c.v[0]*x+c.v[2]*z<.96*v*d){P[0]=c.p[0]+c.v[0]*4;P[2]=c.p[2]+c.v[2]*4;[x,z,d]=way()}
 const r=.24+1.2/(d+3);c.v=[c.v[0]+(x*r-c.v[0])*e,c.v[1]*k+(P[1]+.2*Math.sin(clockNow*.9)-c.p[1])*1.4*dt,c.v[2]+(z*r-c.v[2])*e];
}
// Double Boost, wherever the craft is: near the hole and on a journey as well.
const say=e=>{lost.push(e);if(e.step==='end'||e.step==='no')overDone();if(e.step==='light')craft.rocks[1]+=REARS*craft.punch},SIDE=[-1,1,-1,1],HIGH=[1,1,-1,-1];
// Engine i catches or loses its white fire, and the hull feels that it hangs on one corner.
export function jerk(i,f){const w=craft.rocks;w[0]-=SHIVER[0]*SIDE[i]*f;w[1]-=SHIVER[1]*HIGH[i]*f;w[2]-=SHIVER[2]*SIDE[i]*f}
export function double(c,dt,I,can,lasts,fill,wakes=false){
 // A tap of the brake ends it. But at the hole it is what the brake needs most: whoever holds the brake and then asks for it brakes with it, until the
 // brake is let go. It must not throw the craft into the hole then.
 const o=c.burst,stops=I.stop>.5,asks=I.boost>1;if(asks&&!o.wished)o.stops=stops&&abyss.on;o.wished=asks;const ends=thrust.runs&&stops!==!!o.stops;if(ends)overDone();
 const was=o.fire[0]+2*o.fire[1]+4*o.fire[2]+8*o.fire[3],phase=overStep(c,dt,{want:asks&&!ends,can,most:reserve(),lasts,fill,health:hurt.engines,wakes},say),[yaw,pitch]=o.pull;
 // Four engines that light one after the other shake the hull. One that drops out pulls it to its side until it burns again.
 for(let i=0;i<4;i++){const d=o.fire[i]-(was>>i&1);if(d)jerk(i,d*(d>0?.4+.6*c.punch:.5))}
 if(yaw||pitch){const w=c.rocks,k=LEAN*(phase==='burn'?1:.6)*dt;w[0]+=k*yaw;w[1]+=.8*k*pitch;w[2]+=.5*k*yaw;if(phase==='burn'&&Math.abs(yaw)>.03){const d=YANK*yaw*smooth(.12,.35,o.t)*dt;c.yaw+=d;c.aimYaw+=d}}
 return phase;
}
// Whatever ends it from outside, a wall, a new place: whoever heard it begin hears it end.
function cutOver(){const o=craft.burst;if(o&&(o.phase==='burn'||o.phase==='wind'))lost.push({type:'over',step:'end',spent:false,cut:true});craft.over=craft.wind=craft.punch=0;craft.burst=newOver();overDone()}
function step(dt,I){
 const c=craft;if(trip.first>=0)I=brakesFirst(dt,I);
 if(trip.on||abyss.on){c.tumble.fill(0);c.tumbles.fill(0);c.last.tumble?.fill(0);c.idle=0;c.stands=false;c.wing=trip.on?undefined:c.wings}
 if(trip.on){c.spin=0;c.hung=c.hover;if(abyss.on)atThreshold();ride(dt,I);return}
 if(c.down<=0)atThreshold();
 if(abyss.on){const t=c.twirl;c.spin=0;fallOn(dt,I);c.last.roll+=Math.round((c.twirl-t)/(2*PI))*2*PI;return}
 if(c.down>0){
  c.down-=dt;
  if(c.down<=.62&&!c.moved){c.moved=true;const g=courses[course]?.gates,ring=g&&gateAt>0&&g[gateAt-1],s=c.safe,k=c.energy,d=c.down,q=ring?ring.p:s.p;if(q[1]<30000){followLand(q[0],q[2],60,0,1e9);groundNow(q[0],q[2])}
   // On a course, start again from the last ring, already moving.
   if(ring){const to=g[gateAt].p,yaw=Math.atan2(to[0]-ring.p[0],to[2]-ring.p[2]),pitch=ring.p[1]>400?Math.atan2(to[1]-ring.p[1],Math.hypot(to[0]-ring.p[0],to[2]-ring.p[2])):0;placeCraft(ring.p,yaw);craft.pitch=craft.aimPitch=pitch;craft.v=axes(yaw,pitch,0)[2].map(x=>x*75)}
   else{const p=openPlace(s.p);placeCraft([p[0],surfaceAt(p[0],p[2])+4,p[2]],openWay(p,s.yaw));craft.fresh=0}
   craft.down=d;craft.moved=true;craft.energy=Math.max(k,45);lost.push({type:'back'})}
  // The ground there may still be coming in, finer from frame to frame. Stay on top of it.
  if(craft.moved)craft.p[1]=Math.max(craft.p[1],surfaceAt(craft.p[0],craft.p[2])+4);
  if(craft.down<=0){craft.down=0;craft.moved=false}
  return;
 }
 const y=c.p[1],rho=c.rho=Math.exp(-Math.max(0,y)/6500),thin=1-rho,cruise=c.cruise=smooth(6e4,4e5,y);
 // At rest the craft rises and falls with the sea. At speed it flies over the crests.
 const rock=y<60000?surfaceAt(c.p[0],c.p[2]):0,swell=rock>0||y>60?0:seaRide(c,dt),ground=rock+swell;c.agl=y-ground;
 // The engine wakes when it is asked for something, and idles down on the ground.
 const asked=c.asked=!!(I.go||I.stop||I.steer||I.nose||I.lift||I.sink||I.boost||I.roll||I.hand);
 // Only on something firm it rests, and only what stands there is mended (craft/hurt.js). Over water and lava the engines keep it in the air.
 const low=c.agl<shape.stand+2.7&&c.speed<3;if(!low)c.look=0;else if((c.look-=dt)<=0){c.look=.25;const on=groundKind(c.p[0],c.p[2]);c.firm=on==='rock'||on==='ice'}
 c.still=asked||!low||!c.firm?0:c.still+dt;c.stands=low&&c.firm&&(c.lain<.25||c.feet<.35);c.floats=low&&!c.firm;
 // Hurt and left alone it sits down to be mended, and stays down until somebody flies on. Looking round does not count.
 c.sits+=(((hurt.needs||c.sits>.5)&&low&&c.firm&&!(I.go||I.steer||I.nose||I.lift||I.boost||I.roll)?1:0)-c.sits)*ease(2.6,dt);
 c.power+=((c.still>7?.22:1)-c.power)*ease(asked?2.4:.9,dt);
 const speed=len3(c.v),near=1-smooth(11,36,c.agl);
 // Where a journey ended in the air the craft stands on its thrusters until somebody flies on. To look round does not count.
 if(c.perch&&(I.go||I.lift||I.sink||I.boost||I.roll||speed>45||c.agl<12))c.perch=null;
 // What is left to fly with: the engines for thrust and lift plates, the wings for the hold on the air. Either of them steers, without both
 // it is a stone. One engine of four still carries the craft, without any it glides.
 const wake=c.wake??1,plates=abyss.power*wake,live=Math.min(1,3*plates),wings=smooth(.15,.9,hurt.wings??1)*mix(1,.5,c.fold),soar=wings*smooth(12,60,speed)*rho,
  able=mix(.3,1,abyss.power)*wake*smooth(0,.08,abyss.power),steers=1-(1-live)*(1-soar);
 // It lies on the ground and nothing holds it up: then the ground says how it stands.
 c.lain=c.touch?0:c.lain+dt;const lies=live<1&&c.lain<1.2&&c.agl<shape.stand+1.5;
 // Aim
 const turnMax=mix(mix(2.0,.92,smooth(20,180,speed)),.60,smooth(190,360,speed)*rho)*(1+.55*c.drift)*mix(.45,1,abyss.grip)*steers;
 // A key is all or nothing, so what it asks for begins softly. A stick begins softly by itself, and is followed at once.
 const stick=I.even;
 // Low and fast the thumb is on the button a moment before the stick is over. So long it is no wish to come down yet.
 c.sinks=I.sink?c.sinks+dt:0;const sink=I.sink&&!(stick&&c.sinks<.15&&near>.25&&speed>60&&c.drift<.05);
 c.steer+=(I.steer-c.steer)*ease(stick?WEIGHT.stick:11,dt);c.nod+=(I.nose-c.nod)*ease(stick?WEIGHT.stick:24,dt);
 const nudged=Math.abs(I.my)>.003||!!I.nose;
 // A stick says how fast, the mouse says where to. So the stick turns the craft itself, and the nose stands when the stick does. due: what the mouse or a key had still to turn.
 if(stick){c.due=(c.sticks?c.due:c.aimYaw-c.yaw)+I.mx;c.keyed=0}
 else{if(c.keyed&&!I.steer)c.aimYaw=c.yaw+c.yawRate*.12;c.keyed=I.steer;c.aimYaw+=c.steer*turnMax*1.05*dt+I.mx}
 c.sticks=stick;c.aimPitch+=I.my;I.mx=I.my=0;
 if(I.nose||Math.abs(c.nod)>.02||stick&&Math.abs(c.nods)>.01){
  const most=mix(mix(1.5,1.05,smooth(20,180,speed)),.72,smooth(190,360,speed)*rho)*mix(.45,1,abyss.grip)*steers;c.nods=stick?follow(c.nods||0,c.nod*most,dt,most):c.nod*most;
  c.aimPitch=mix(c.pitch+c.nods/5.2,clamp(c.aimPitch+c.nods*dt,c.pitch-.35,c.pitch+.35),c.hover);c.nodded=true;
 }else if(c.nodded){c.nodded=false;c.nods=0;if(c.hover<.5)c.aimPitch=c.pitch}
 // Close to the ground nobody sees where a stick left the nose. It comes level by itself.
 else if(stick&&!I.my&&c.hover>.3&&Math.abs(c.aimPitch)<.24)c.aimPitch*=Math.exp(-1.6*c.hover*dt);
 c.aimPitch=clamp(c.aimPitch,mix(-1.35,-1.5,cruise),mix(1.4,1.5,cruise));
 // Dead engines and a lost wing pull to their side, and the hand has to hold against it.
 if(abyss.twist[0])c.aimYaw+=clamp(.55*abyss.twist[0],-.5*turnMax,.5*turnMax)*smooth(5,60,speed)*dt;
 // A held climb starts steep and flattens on the way up, as a launch does, so the
 // planet comes into view. A nose that was set by hand is left where it is.
 if(I.lift&&I.go&&speed>45){
  const to=mix(.66,.38,smooth(14000,52000,y));
  if(nudged)c.auto=false;else if(c.aimPitch<to)c.auto=true;
  c.aimPitch+=((c.auto?to:Math.max(c.aimPitch,to))-c.aimPitch)*ease(.95,dt);
 }else c.auto=false;
 // Nobody holds the stick: as the speed goes the nose falls to the horizon, and in the end the craft stands in the air on its thrusters.
 // Without engines it looks a little down instead, and glides.
 c.idle=asked?0:c.idle+dt;
 if(c.idle>.4&&!c.perch&&rho>.02&&c.agl>14){
  const dead=plates<.17,to=dead&&!lies?-GLIDE:0;c.aimPitch+=(to-c.aimPitch)*ease(.9*(1-smooth(TIRED[0]+(dead?40:0),TIRED[1]+(dead?50:0),speed)),dt);
  if(!dead&&speed<TIRED[0]&&Math.abs(c.pitch)<.06&&near<.2)c.perch=[c.p[0]+4*c.v[0],y,c.p[2]+4*c.v[2]];
 }
 c.aimYaw=c.yaw+clamp(stick?c.steer*turnMax/4.4+c.due:c.aimYaw-c.yaw,-.95,.95);
 const climb=I.lift?1:smooth(.09,.24,c.aimPitch);
 // Once it stands its skids carry it, whatever the engines do.
 const rests=c.agl<shape.stand+.6&&speed<1.5&&live<1,hold=c.perch?0:near*(1-climb)*(rests?1:smooth(.02,.2,plates));c.hung=c.perch?Math.min(1,c.hung+1.2*dt):Math.max(0,c.hung-2*dt);c.hover=Math.max(hold,c.hung);
 // The most that lifts it in one second, its weight already carried.
 const force=Math.max(rests?30:-99,PLATES*plates+rho*(WINGS*wings*(speed/180)**2-14));
 // Heading, bank and roll
 const want=clamp((c.aimYaw-c.yaw)*4.4,-turnMax,turnMax);
 if(c.veer){const d=c.veer*ease(9,dt);c.veer=Math.abs(c.veer)<1e-3?0:c.veer-d;c.yaw+=d;c.aimYaw+=d}
 if(stick){c.due-=clamp(c.due*4.4,-turnMax,turnMax)*dt;c.yawRate=follow(c.yawRate,want,dt*mix(.4,1,abyss.grip),turnMax)}else c.yawRate+=(want-c.yawRate)*ease(9*mix(.4,1,abyss.grip),dt);c.yaw+=(c.yawRate+.6*abyss.twist[0]*smooth(5,60,speed))*dt;
 const tilt=rate=>clamp(rate*1.05*smooth(6,85,speed)+c.steer*.10,-1.12,1.12)*mix(1,.56,near)+clamp(.62*abyss.twist[2]+.7*abyss.twist[0],-.6,.6)*smooth(20,90,speed)*mix(1,.4,near),lean=tilt(stick?want:c.yawRate);
 if(stick)leanTo(c,lean,dt);else{c.tips=0;c.bank+=(lean-c.bank)*ease(6.5,dt)}
 // A roll goes on with the turn it has: to the next full turn, or back where it has hardly begun. Below ROLLS nothing is added to it any more.
 // A stick pushed hard to a side and let go of at once: one whole roll, quick, and a step aside with it. barrel: how far it still goes.
 if(I.flick){if(c.agl>ROLLS&&steers>.5){const from=c.barrel??c.twirl;c.barrel=2*PI*(I.flick>0?Math.floor(from/(2*PI)+1.02):Math.ceil(from/(2*PI)-1.02));lost.push({type:'barrel',side:I.flick})}I.flick=0}
 if(c.barrel!==null&&Math.abs(c.barrel-c.twirl)<.12)c.barrel=null;
 {const b=c.barrel!==null,w=!b&&I.roll&&c.agl>ROLLS,rest=Math.round((c.twirl+.3*c.spin)/(2*PI))*2*PI,to=(b?clamp((c.barrel-c.twirl)*7,-9.5,9.5):w?I.roll*(stick?4.7:3.4):clamp((rest-c.twirl)*3.2,-3.4,3.4))*mix(.15,1,steers);
  c.spin+=(to-c.spin)*ease(b?16:w?9:11,dt);c.twirl+=c.spin*dt;
  // Full turns drop out of the count, and out of the last step as well, or the picture between the two would show a turn that nobody flew.
  if(!w&&Math.abs(c.twirl-rest)<.004&&Math.abs(c.spin)<.03){c.last.roll-=rest;c.twirl=c.spin=0}}
 c.roll=c.bank+c.twirl;
 // Pitch follows the ground while the lift plates have something to push on.
 const hx=Math.sin(c.yaw),hz=Math.cos(c.yaw),s=9;
 const rise=surfaceAt(c.p[0]+hx*s,c.p[2]+hz*s)-surfaceAt(c.p[0]-hx*s,c.p[2]-hz*s);
 const slope=clamp(Math.atan2(rise,2*s),-.62,.72);
 // Where the ground ahead comes up it lifts its nose by itself, early enough for the force it has.
 // In free flight it is the nose that has to do it, and the faster it goes the less of the force comes that way in time: so it begins earlier.
 const eased=Math.max(20,EASY*force*mix(1,mix(EARLY,1,hold),smooth(250,550,speed))),wary=c.p[1]<4000&&speed>30&&c.agl<Math.max(400,1.4*speed)&&!sink?(1-smooth(LEVEL[0],LEVEL[1],-c.aimPitch))*smooth(0,30,force):0,far=wary>.01?rising(c,eased,hold>.5?.86:.04,mix(.42,.1,hold)):-1e9;c.wary=wary;
 // It asks for more than the climb it needs while it has not got that yet, for the way follows the nose late, and it never lets the nose fall below
 // that climb: at Mach 1.6 whoever lets go for a moment is in the slope.
 const lifts=wary>.01&&far>-1e8?mix(c.aimPitch,Math.min(1.1,Math.atan2(far+LEADS*Math.max(0,far-c.v[1]),Math.hypot(c.v[0],c.v[2]))),wary):-9;
 const tip=lies?slope:mix(Math.max(c.aimPitch,lifts),.8*slope+.28*Math.min(c.aimPitch,.1)+.02*clamp(c.accel,-2,3.6),hold);
 // Without engines the wind turns the nose into the way it falls, and the fall gives it speed again.
 if(live<1&&!lies)c.pitch+=(Math.atan2(c.v[1],Math.hypot(c.v[0],c.v[2]))-c.pitch)*1.6*(1-live)*wings*smooth(6,45,speed)*rho*dt;
 c.pitch+=(clamp((tip-c.pitch)*mix(5.2,8.5,hold),-1.7,1.7)*(lies?1:steers)+.6*abyss.twist[1]*smooth(5,60,speed)*(1-hold))*dt;
 const f=nose(c.yaw,c.pitch,0),R=f[0],U=f[1],F=f[2];
 const gale=carry(c,dt); // what strong air has given it is not the wings' to take back: c.v is the way through that air until all is put together
 let vf=dot3(c.v,F),vr=dot3(c.v,R),vu=dot3(c.v,U);if(c.barrel!==null)vr+=8*c.spin*dt;
 if(c.rush){const most=pace(c.p[1],true)*(1+c.burst.part),s=Math.hypot(vf,vr,vu);if(s>most){const k=1+(most/s-1)*(1-Math.exp(-5*dt));vf*=k;vr*=k;vu*=k}else c.rush=0}
 const before=vf;
 // Drift: brake into a turn and the tail steps out.
 // A stick passes its middle from one bend into the next. The tail stays out for that moment, or the craft would sit down in the middle of it.
 c.turned=Math.abs(c.steer)+Math.abs(c.aimYaw-c.yaw)>.18?0:c.turned+dt;const sliding=sink&&near>.25&&(speed>42||stick&&c.drift>.3&&speed>34)&&(!c.turned||stick&&c.drift>.3&&c.turned<.5);
 c.drift+=((sliding?1:0)-c.drift)*ease(sliding?7:3.2,dt);
 c.driftTime=sliding?c.driftTime+dt:0;
 // To come down on its belly it folds its wings. A hand may do so at any time (N): then they hold and brake half as much.
 const down=sink&&!sliding;c.wing=c.wings??(down&&c.agl<9&&hold>.5?0:undefined);c.fold+=((c.wings===0?1:0)-c.fold)*ease(2.5,dt);c.feet=9;
 // Boost is there as long as a key asks for it and an engine runs. Double Boost has a charge of its own (fly/boost.js), and drifting fills that faster.
 const phase=double(c,dt,I,plates>.05,mix(LASTS.low,mix(LASTS.thin,LASTS.space,cruise),thin),sliding?1.8:1,wake<.9&&abyss.power>.05&&hurt.engines.some(w=>w>.25)),over=c.burst.part,fire=(I.boost>0||phase==='burn'||phase==='wind')&&plates>.03;
 if(fire&&!c.fired&&c.boost<.3&&phase!=='wind')lost.push({type:'boost'});
 c.fired=fire;
 // Far out there is less and less that the drives could push against, unless the nose points back to the hole. Nobody is stopped: what
 // speed there is carries on and runs out, and the hole draws the craft back.
 const out=y>1e6?Math.max(0,hole.far/UNIT-OUTSIDE[0]):0,weak=smooth(0,OUTSIDE[1]-OUTSIDE[0],out),bond=1-weak*(1-smooth(-.2,.5,dot3(F,holeF))),glide=mix(1,.015,smooth(0,.6,out)),clings=fire?Math.max(bond,CLINGS*Math.exp(-Math.max(0,out-2)/3)):bond;
 const woken=mix(.2,1,smooth(0,WAKING,c.fresh));c.fresh+=dt;
 // Thin air costs less. The same drives reach near-orbital speed up there.
 const high=1+5.3*Math.pow(thin,1.45),fast=pace(y,true),more=mix(mix(MORE.low,MORE.thin,thin),MORE.space,cruise)*(1-.14*Math.exp(-c.burst.run/MORE.late)),top=pace(y,fire)*(1+more*over)*able*clings,hugs=1+HUGS*near*rho*over,
  base=(fire?FIRE:DRY)*(1+2.6*thin),push=(base*(1+MORE.push*over+MORE.blow*c.punch**4*Math.min(1,2*over))*hugs+top*cruise*(1+.6*over))*able*clings*woken;
 c.soon=phase==='wind'||phase==='burn'?[fast*(1+mix(mix(MORE.low,MORE.thin,thin),MORE.space,cruise))*able*bond,SOON[1],phase==='wind'?WIND-c.burst.t:0]:fire?[fast*able*bond,SOON[0],0]:CALM;
 // A trigger pressed in part means a part of the speed. Whoever lets it out is braked no more than without it.
 const throttle=fire?1:I.go*(1-I.stop),goal=fire?top:top*Math.pow(I.go,.85);
 c.boost+=((fire?1:0)-c.boost)*ease(fire?6:2.6,dt);
 c.thrust+=((throttle?(fire?1:mix(.14,.62,throttle)):(c.perch?HANG:.10)*c.power)*abyss.power*wake*(fire?1:bond)*mix(.35,1,woken)-c.thrust)*ease(5,dt);
 // All that acts along the nose, m/s2, first what the engines and the air do, then the brake.
 let a=0;
 if(throttle&&I.stop<.99&&plates>.03){
  if(vf<goal)a=Math.min(push*Math.sqrt(throttle),(goal-vf)*mix(1.15,2.6,over)*hugs)*(1-I.stop);else if(vf>top)a=-(vf-top)*mix(mix(.15,1.9,cruise),.9,rho)*glide;
  else a=-Math.min(vf*mix(mix(.05,.55,cruise),.24,rho)*glide,(vf-goal)/dt);
 }
 if(!I.stop&&(!throttle||plates<=.03))a-=vf*(plates>.03?mix(mix(.05,.55,cruise),.24,rho)*glide:(.02+.0004*Math.abs(vf))*rho);
 {const most=pace(y,false)*able;if(vf>most&&!fire&&plates>.03)a-=(vf-most)*mix(mix(.10,1.9,cruise),.55,rho)*glide}
 a=Math.max(a,-EASES*fast*(fire?1:mix(1,SOFT,smooth(.3,1,c.boost))));if(c.wind)a=mix(a,vf>0?-SAG*base*(vf/fast)**2*(1-cruise):0,c.wind);
 if(I.stop){if(vf>2)a-=I.stop*Math.min(vf*6,66*Math.sqrt(rho)*mix(.2,1,wings)+(20*high+vf*1.6*cruise)*live*glide);else if(plates>.05&&!throttle)a-=Math.min(34*I.stop*plates*bond,(vf+36*I.stop)/dt)}
 c.heave+=(a-c.heave)*ease(STIFF,dt);vf+=c.heave*dt;
 if(sink&&!sliding)vf-=vf*mix(.3,1.15,rho)*mix(.2,1,live)*mix(1,.3,hold)*dt;
 c.brake+=((sink?1:vf>2?I.stop:0)-c.brake)*ease(8,dt);
 // Grip bends momentum toward the nose, and gives most of it back as speed.
 const bite=Math.max(.01+.99*Math.min(1,2.5*plates),soar)*glide,grip=mix(mix(mix(.9,2.1,cruise),3.6,rho),.62,c.drift)*bite,side=vr*(1-Math.exp(-grip*dt));
 // Fast as boost and faster a bend gives back no more than it took, or whoever turns would be faster than who flies straight.
 const own=vf*vf+vr*vr+vu*vu,given=(was,much)=>{const s=smooth(190,330,speed);return s?mix(much,Math.min(much,Math.max(0,Math.sqrt(Math.max(0,own-vr*vr-vu*vu))-was)),s):much};
 vr-=side;vf+=given(Math.abs(vf),Math.abs(side)*.62*(1-.55*c.drift))*Math.sign(vf||1);
 const lifted=vu*(1-Math.exp(-mix(mix(1.1,2.1,cruise),3.4,rho)*(I.lift||sink?mix(1,.3,live):1)*bite*dt));
 const free=c.perch?0:1-hold;vu-=lifted*free;vf+=given(Math.abs(vf),Math.abs(lifted)*mix(.22,.5,live)*free)*Math.sign(vf||1);
 c.v=[0,1,2].map(i=>F[i]*vf+R[i]*vr+U[i]*vu+gale[i]);
 // In a bank that bend points down as well. Close to the ground the thrusters hold against it, or every turn would cost height.
 c.v[1]+=side*R[1]*hold;
 // Weight, wings and thrusters
 const wing=smooth(16,68,Math.abs(vf))*Math.max(wings,Math.min(1,2*plates)),bare=(1-wings)*(1-live);
 if(c.perch)hang(c,dt);else c.v[1]-=14*rho*(1-hold)*(1-wing)*dt;
 // Gliding, going down is what drives it. A bare hull has the air against its side and falls at 150 m/s in the end.
 if(live<1)c.v=along(c.v,F,-14*rho*wing*(1-live)*F[1]*dt);if(bare>.5)c.v=c.v.map(x=>x*(1-.0006*rho*speed*bare*dt));
 if(I.lift&&vu<62*high+.2*top*cruise)c.v=along(c.v,cruise>0?U:[0,1,0],(38+16*thin+.3*top*cruise)*plates*dt);
 if(sink&&!sliding&&hold<.6&&vu>-74*high-.2*top*cruise)c.v=along(c.v,cruise>0?U:[0,1,0],-(34+.3*top*cruise)*plates*dt);
 if(hold>.001){
  // Look along the path and climb early enough to clear what is coming. X takes it down until it touches: on its skids, on its belly in the sea.
  const wet=down&&groundKind(c.p[0],c.p[2])==='sea';
  const up=smooth(.3,.95,Math.min(c.power,wake))*(1-smooth(0,.9,c.sits)),parked=down?shape.stand-(wet?.8:.3):shape.stand+up*(1.8+.12*Math.sin(clockNow*1.7)*(1-smooth(5,40,speed)));
  // Standing still it may come down, but no engine and no tip may end up in a slope.
  let bed=ground+parked,foot=ground+shape.stand,need=-1e9;const slow=1-smooth(4,24,speed),room=down?parked:mix(2.5,parked,slow);
  if(slow>0)for(let i=0;i<shape.touch.length;i++){const [a,h,b]=shape.touch[i];if(h<.2&&!shape.gone?.[i]){const y=surfaceAt(c.p[0]+R[0]*a+U[0]*h+F[0]*b,c.p[2]+R[2]*a+U[2]*h+F[2]*b)+swell+(down?-.1:.15)-1.5*(1-slow)-R[1]*a-U[1]*h-F[1]*b;bed=Math.max(bed,y);foot=Math.max(foot,y)}}
  c.feet=c.p[1]-foot;
  let vy=(bed-c.p[1])*5.5;
  // That is every three metres of it, further off every eight, as closely as the ground is known there: for .86 s, under the middle and under
  // what hangs lowest on either side and two metres beside it, for a tip has ground of its own under it. The way bends with the turn, and the
  // bank that the craft is going into takes the tip down further, and so does a gust that has just rolled it. A metre of air stays there.
  // The climb it asks for makes up for the time that the craft takes to follow.
  const goal=tilt(want),air=down?-.2:mix(1,.15,slow),low=hangs(goal+c.twirl+c.rock[2]),follow=Math.max(.6,12*hold),broken=ROUGH*Math.min(1,c.rough)*smooth(200,450,Math.max(speed,c.soon[0]))*(1-slow);let was=0,then=0,k8=0,bent=0;
  for(let t=0;t<.86;){
   t+=clamp((t<.25?3:8)/Math.max(speed,c.soon[0]),.005,.17);const a=.5*c.yawRate*t,sa=Math.sin(a),ca=Math.cos(a),far_=t*farther(c,speed,t),x=c.p[0]+(c.v[0]*ca+c.v[2]*sa)*far_,z=c.p[2]+(c.v[2]*ca-c.v[0]*sa)*far_;
   const roll=goal+(c.bank-goal)*Math.exp(-5*t)+c.twirl+c.rock[2]*Math.exp(-2*t),sr=Math.sin(roll),cr=Math.cos(roll),g0=surfaceAt(x,z),more=broken*smooth(.10,.25,t);let h=g0+room;
   if(t>.25){if(++k8>2)bent+=Math.min(1.5,Math.abs(g0-2*was+then));then=was;was=g0}
   for(const p of low)if(p){const r=p[0]*cr+p[1]*sr,u=p[1]*cr-p[0]*sr,k=p[2],o=Math.sign(r)*2*(1-slow),X=x+R[0]*r+U[0]*u+F[0]*k,Z=z+R[2]*r+U[2]*u+F[2]*k;h=Math.max(h,Math.max(surfaceAt(X,Z),surfaceAt(X+R[0]*o,Z+R[2]*o))+air-R[1]*r-U[1]*u-F[1]*k)}
   const s=Math.max(t,.09),late=(1-slow)*(1-Math.exp(-follow*s))/follow;need=Math.max(need,(h+more+swell-c.p[1]-c.v[1]*late)/(s-late));
  }
  if(k8>4)c.rough+=(bent/(k8-2)-c.rough)*ease(5,dt);
  vy=clamp(Math.max(vy,need,far),-48,20+.9*speed);if(down&&vy<0)vy=Math.min(vy,-SETTLE);
  // The plates give what they have and no more: a slow sink ends softly over the ground, a dive goes in.
  c.v[1]+=Math.min((vy-c.v[1])*ease(vy>c.v[1]?12:3.3,dt)*hold,force*dt);
 }
 if(out>0){
  const k=1-Math.exp(-(COAST[0]+COAST[1]*Math.max(0,out-1))*weak*dt),back=HOME*out*UNIT;c.v=c.v.map((x,i)=>x+(holeF[i]*back-x)*k);
  // Said when it begins, and again when somebody comes back and leaves again. And as long as somebody asks the drives for more and is held all the same.
  c.outside+=dt;c.edge=c.outside<9||throttle>.1&&vf<.35*pace(y,fire)*able?-1:0;
 }else{c.edge=0;c.outside=Math.max(0,Math.min(9,c.outside-dt))}
 shove(c,dt);tumble(c,bare,speed*rho,dt);
 goTo(c,moveOn(c.p,c.v,dt,STEERED),dt);
 // Three quarters round the planet home lies ahead, so go on by its own name on
 // the chart. From this height the ground is a map, and one soft cut changes it.
 {const l=Math.hypot(c.p[0],c.p[2]);if(l>1.5*PI*RP&&c.p[1]>6e4){const k=1-2*PI*RP/l;goTo(c,[c.p[0]*k,c.p[1],c.p[2]*k],0);c.last.p=[...c.p];cutTo('round')}}
 collide(c);if(c.down)return;
 // Stopped against something with the throttle open: float free.
 c.stuck=c.touch&&I.go&&len3(c.v)<5?c.stuck+dt:0;
 if(c.stuck>1.1){c.v[1]=24;c.p[1]+=.5;c.stuck=0;c.aimPitch=.3}
 c.hull*=Math.exp(-1.5*dt);
 {const now=len3(c.v),mach=now>343&&rho>.25;if(mach&&!c.loud&&c.speed<=343)lost.push({type:'mach'});c.loud=mach||c.loud&&now>300;c.speed=now}
 // The push as others read it, six g for each 1. Everyday flight ends at 3, whatever it is high up, where it is always thousands of g. What goes beyond is a
 // blow: that counts against the speed boost has at this height, so it is as much in orbit as it is in the valley.
 {const a=(vf-before)/dt/60,g=clamp(a,-2,Math.max(3,Math.min(10,a*348/fast)));c.along=vf;c.accel+=(g-c.accel)*ease(g>3||c.accel>3?30:6,dt)}c.slip=vr;c.climb=c.v[1];
 c.heat+=(clamp((rho*Math.pow(c.speed/1000,3)-.045)*2.4*smooth(500,1100,c.speed)*(c.v[1]<0?1:.45),0,1)-c.heat)*ease(2.2,dt);
 // Terrain ahead on the present course, in seconds. Where the craft lifts itself over a hill nobody is warned of it, only of what it cannot clear.
 c.ahead=99;
 const hug=c.hover>=.5;
 if((!hug||c.speed>90)&&c.p[1]<3600)for(let t=.35;t<(hug?2.3:3.6);t+=.3)if(surfaceAt(c.p[0]+c.v[0]*t,c.p[2]+c.v[2]*t)>c.p[1]+(c.v[1]+(hug?25:0)+.82*Math.min(eased,EASY*Math.max(0,force))*(c.wary||0)*t)*t-1){c.ahead=t;break}
 c.air=c.agl>40?c.air+dt:0;
 const gone=(c.p[0]-c.safe.p[0])**2+(c.p[2]-c.safe.p[2])**2;if(gone>14400&&hold>.8&&c.agl<7&&!c.touch&&Math.abs(slope)<.35||gone>2.25e6&&c.p[1]<12000&&c.ahead>3)c.safe={p:[...c.p],yaw:c.yaw};
}
export let clockNow=0,debt=0;
export function advance(dt){
 debt=Math.min(debt+dt,.1);
 handsAt(now()/1000);const I=controls();
 // What the mouse did waits for the next step: on a fast screen some frames have none.
 if(debt>=STEP){I.mx=input.mx;I.my=input.my;I.hand=input.hand>2;input.mx=input.my=input.hand=0}else I.mx=I.my=0;
 while(debt>=STEP){
  craft.last={p:[...craft.p],yaw:craft.yaw,pitch:craft.pitch,roll:craft.roll,rock:[...craft.rock],tumble:[...craft.tumble]};
  turnSky(craft.p[0],craft.p[2],craft.p[1]);tiltHere(craft.p[1]);
  clockNow+=STEP;step(STEP,I);debt-=STEP;gatesPassed();
 }
 return debt/STEP;
}
// The hull shakes in its flight, by the causes that craft/hurt.js tells apart. It is the craft
// that moves before the lens. The lens itself only feels it from the seat.
export function shaken(q){
 const [x,y,z]=feel.turn,m=feel.move;if(!(x||y||z||m[0]||m[1]||m[2]))return;
 const [X,Y,Z]=q.axes,spin=v=>{const w=[0,1,2].map(i=>x*X[i]+y*Y[i]+z*Z[i]),c=cross3(w,v);return [0,1,2].map(i=>v[i]+c[i])},f=unit(spin(Z)),r=unit(cross3(spin(Y),f));
 q.axes=[r,cross3(f,r),f];q.p=[0,1,2].map(i=>q.p[i]+m[0]*X[i]+m[1]*Y[i]+m[2]*Z[i]);
}
// The state between two physics steps, for drawing.
export function pose(a){
 if(trip.on)return tripPose(a);
 const c=craft,l=c.last,far=Math.hypot(...[0,1,2].map(i=>c.p[i]-l.p[i]))>60+c.speed*STEP*1.5;
 if(far)a=1;
 const p=[0,1,2].map(i=>mix(l.p[i],c.p[i],a));
 turnSky(p[0],p[2],p[1]);setTilt(p[1],a);
 const k=i=>mix((l.rock?.[i]||0)+(l.tumble?.[i]||0),c.rock[i]+c.tumble[i],a),roll=mix(l.roll,c.roll,a)+rollLeft(a);
 return {p,axes:nose(mix(l.yaw,c.yaw,a)+k(0),mix(l.pitch,c.pitch,a)+k(1),roll+k(2)),yaw:mix(l.yaw,c.yaw,a),pitch:mix(l.pitch,c.pitch,a),roll,over:c.tumble[0]||c.tumble[1]||c.tumble[2]?c.tumble.map((x,i)=>mix(l.tumble?.[i]||0,x,a)):null};
}

// Camera. Chase view: a sprung boom that trails the direction of travel. On a trip the lens goes the way that was planned for it.
// A still view can take hold of it, so that flight begins and ends inside one.
import {along,cross3,dot3,ease,len3,mix,put3,smooth,unit,wrapPi} from '../base/maths.js';
import {RP,SLANT,UNIT} from '../base/planet.js';
import {clamp,PI,rad,views} from '../page/observatory.js';
import {wreckPose} from '../craft/hurt.js';
import {feel,hurt,shape} from '../craft/state.js';
import {clockNow,nose} from './sim.js';
import {hand,holding} from './hands.js';
import {S5,turnBetween,turned} from './journey.js';
import {bearing,pointing} from './space.js';
import {craft,view} from './state.js';
import {lensGoes,trip,tripLens} from './trip.js';
import {inDisk,roundHole} from '../hole/abyss.js';
import {kerr} from '../hole/kerr.js';
import {abyss} from '../hole/state.js';
import {hole,holeFar,holeF,holeR,holeU,sway} from '../sky/turn.js';
import {surfaceAt} from '../world/ground.js';
import {world} from '../world/home.js';

// What Double Boost does to the lens on top of all else. Each is a weight on a spring, [where it is, how fast it goes]: wide in degrees of the field
// of view, back in metres the craft gets away, nod in radians the picture tips, press in metres the head goes into its rest. rim: how much the edges shiver.
const swung={wide:[0,0],back:[0,0],nod:[0,0],press:[0,0],rim:0};
const quiet=()=>{for(const k of ['wide','back','nod','press'])swung[k][0]=swung[k][1]=0;swung.rim=0};
// A damped spring, worked out and not stepped, so that it swings alike at 40 and at 165 pictures a second. w: radians a second. z: under 1 it goes past its place.
function spring(o,to,w,z,dt){
 const x=o[0]-to,v=o[1],d=w*Math.sqrt(1-z*z),e=Math.exp(-z*w*dt),c=Math.cos(d*dt),s=Math.sin(d*dt)/d;
 o[0]=to+e*(x*c+(v+z*w*x)*s);o[1]=e*(v*c-(w*w*x+z*w*v)*s);
}
// The breath: it leans in, quickly, and stands still. The blow: the craft tears away from it, the field springs open past its place and is settled within
// half a second. While it burns the lens has come up again, or the wide field would make the craft small. After it the world comes back in a second and a half.
function surge(dt){
 const c=craft,o=swung,b=c.burst.phase,held=b==='wind',burns=b==='burn';
 spring(o.wide,10*(burns?1:c.over)-4*c.wind*(burns?0:1),held?22:burns?18:5.5,held?.9:burns?.42:.9,dt);
 spring(o.back,4.4*c.punch-.9*c.over-1.1*c.wind,held?20:burns?14:5.5,held?.9:burns?.55:.9,dt);
 spring(o.nod,.013*c.punch-.003*c.wind,burns?12:7,.45,dt);
 spring(o.press,.055*c.punch+.028*c.over-.018*c.wind,burns?15:8,.5,dt);
 o.rim+=(c.over*(.45+.35*c.rho+.5*Math.min(1,feel.gust)+.5*Math.min(1,feel.plasma))+c.punch-o.rim)*ease(c.punch>.5?22:7,dt);if(o.rim<1e-4)o.rim=0;
}
export function snapCamera(){quiet();view.yaw=craft.yaw;view.pitch=craft.pitch*.5;view.roll=0;view.back=view.drop=view.kick=view.shake=view.swing=view.idle=view.behind=view.side=view.tilt=0;view.lift=view.sweep=view.deep=0;view.near=view.closer=1;view.way=undefined;view.slip=null}
// Whoever has moved the lens lets go of it. It goes on from where it is, and what parts it from its own place behind the craft dies down evenly.
export function carryOn(){
 const v=view,{kick,shake}=v,[u,w]=lensGoes();v.slip=null;const s={o:v.off,axes:v.bare||v.axes,shift:v.shift,hold:v.held,grow:sway.grow,u,w};
 snapCamera();Object.assign(v,{kick,shake,slip:s,hold:s.hold,holdTo:0,wait:0,fresh:true});if(!(s.hold>0))v.frame=null;
}
// k: 1 to start in the frame and leave it, 0 to ease into it.
export function setFrame(place,k){
 view.frame=place;view.hold=k;view.holdTo=k?0:1;view.wait=k?.4:0;
 if(k){const S=sway;S.of=place;[S.roll,S.side,S.up]=place.sway;S.t=S.k=1}
}
// The axes the sky is drawn with. The still views paste the hole on flat, which no
// lens can do: it leans things over, stretches them and lifts them away from the
// middle of its picture. So while the camera is held in such a frame, the sky takes
// over the mapping of that picture as it is, and lets go of it with the camera.
export const skyR=[1,0,0],skyU=[0,1,0],skyF=[0,0,1];
export const skyFrame=()=>[0,1,2].flatMap(i=>[skyR[i],skyU[i],skyF[i]]);
export function pasteSky(c){
 put3(skyR,holeR);put3(skyU,holeU);put3(skyF,holeF);
 const e=view.held,v=view.frame&&views[view.frame.view];
 if(!(e>0)||!v?.[7])return;
 // The hole as the page's own frame() has it, in heights of the picture.
 const [,,,roll,zoom,x,y]=v,w=c.tx/c.ty,thin=clamp((1.22-w)/.72,0,1),r=Math.min(w*.355,.276)*zoom,a=(roll+14)*rad,k=Math.cos(a)/r,t=Math.sin(a)/r;
 const mx=w*(1+c.sx)/2-w*(.464-.18*thin+x),my=(1+c.sy)/2-(.482-.026*thin+y),near=dot3(c.F,holeF);
 if(near<.2)return;
 // Dot products with these two give the place in the disk, times the depth.
 const P=[0,1,2].map(i=>c.R[i]*w/(2*c.tx)+mx*c.F[i]),Q=[0,1,2].map(i=>c.U[i]/(2*c.ty)+my*c.F[i]);
 const A=P.map((p,i)=>k*p+t*Q[i]),B=P.map((p,i)=>k*Q[i]-t*p),g=hole.size*Math.cos(SLANT)/near,h=hole.size*Math.sin(SLANT)/near;
 for(let i=0;i<3;i++){skyR[i]=mix(skyR[i],g*A[i]-h*B[i],e);skyU[i]=mix(skyU[i],h*A[i]+g*B[i],e);skyF[i]=mix(skyF[i],c.F[i]/near,e)}
}
// Every still view holds the hole a little off its true place. The sky moves
// there and back over many seconds, so that nobody sees it turn.
function swaySky(dt){
 const S=sway,v=view,to=v.frame&&v.holdTo?v.frame:null;
 if(to&&S.of!==to){S.t-=dt/5;if(S.t<=0){S.t=0;S.of=to;[S.roll,S.side,S.up]=to.sway}}
 else S.t=clamp(S.t+(to?dt/(v.leaving?3.2:4.2):-dt/13),0,1);
 S.k=S.t*S.t*(3-2*S.t);
}
// How much of the way from a to b no rock stands in, counted from a: the land, and
// the arches where they are.
function openWay(a,b,ribs){
 const free=t=>{
  const x=mix(a[0],b[0],t),y=mix(a[1],b[1],t),z=mix(a[2],b[2],t),room=.4+1.2*t;
  return y>surfaceAt(x,z)+room&&ribs.every(w=>w.path.every(s=>(s.p[0]-x)**2+(s.p[1]-y)**2+(s.p[2]-z)**2>(1.1*s.r+room)**2));
 };
 for(let n=2;n<=10;n++)if(!free(n/10)){let lo=(n-1)/10,hi=n/10;for(let i=0;i<4;i++){const m=(lo+hi)/2;if(free(m))lo=m;else hi=m}return lo}
 return 1;
}
// Inside the horizon: how far aside of the nose the sky begins, in radians over a level turn of the lens. Light comes in from outside
// only along rays that nothing turned back on their way.
let lightAside=0,lightAt=0;
function besideLight(yaw,pitch,dt){
 if((lightAt-=dt)>0)return lightAside;lightAt=.1;
 const A=abyss,K=kerr,S=A.S,F=K.frame(S.p,S.u),a=K.a,r0=K.radius(S.p),x=craft.p[0],z=craft.p[2];
 const seen=t=>{
  const q=K.ray(S,inDisk(nose(yaw+t,pitch,0)[2],x,z),F);if(!(q.E>1e-4)||K.outer**2+a*a-a*q.L<=0)return false;
  for(let i=1;i<=26;i++){const r=r0*Math.pow(1.5/r0,i/26),P=r*r+a*a-a*q.L;if(P*P<(r*r-2*K.m*r+a*a)*q.C)return false}
  return true;
 };
 const side=Math.sign(lightAside);
 // The side it began with keeps a small lead, so that it does not change its mind.
 for(let t=0;t<2.6;t+=.06)for(const s of side?[side,-side]:[1,-1])if(seen(s*(s===side||!side?t:Math.max(0,t-.5))))return lightAside=s*Math.max(.01,t);
 return lightAside;
}
// Behind the craft, as far as the rock allows. I: a hand is on the controls. Gives place and axes; view.fov is the lens that belongs to it.
function chase(dt,q,I){
 // Taken over from a journey: the boom stands where it would have come to rest, or its own swing would be seen on top of the change.
 const pull=view.fresh?()=>1:ease;view.fresh=false;
 const c=craft,v=view,space=smooth(9000,42000,q.p[1]);
 const travel=c.speed>22?bearing(c.v,q.yaw)[0]:q.yaw,away=wrapPi(travel-q.yaw),lead=clamp(away,-.5,.5)*(1-smooth(1.2,2.8,Math.abs(away)))*smooth(22,70,c.speed);
 const flight=1-c.hover;v.yaw+=wrapPi(q.yaw+lead*.45-v.yaw)*pull(mix(7.5,5.2,flight),dt);
 // High up the lens hangs back while the nose climbs, so that the planet curves
 // in below. The nose never leaves the picture for it, and once both no longer
 // fit the lens goes back to the nose.
 let own=q.pitch*mix(.42,.86,flight);
 const tall=smooth(4500,24000,q.p[1])*(1-smooth(7e5,2.2e6,q.p[1]))*flight*(1-abyss.past); // who only passes the planet on the way to the hole looks at the hole
 if(tall>0){
  const half=v.fov*rad/2,dip=Math.acos(RP/(RP+q.p[1])),level=Math.asin(clamp(pointing(v.yaw,0)[1],-1,1));
  const low=.78*half-dip-level,least=q.pitch-.72*half;own=mix(own,Math.min(own,Math.max(low,least)),tall*(1-smooth(.03,.25,least-low)));
 }
 v.pitch+=(own-v.pitch)*pull(mix(4.6,1.7,.6*tall),dt);
 v.roll+=(clamp(c.bank*.36+wrapPi(c.twirl)*.10,-.5,.5)-v.roll)*ease(5,dt);
 // Left alone, the camera takes a slow walk around the craft.
 v.idle=I||c.speed>6||v.holdTo||v.seated?0:v.idle+dt;
 const moves=Math.abs(c.steer)+Math.abs(wrapPi(c.aimYaw-c.yaw))+Math.abs(c.aimPitch-c.pitch),inner=abyss.on&&abyss.gone&&!v.frame&&!v.seated;
 v.calm=inner&&moves<.07?(v.calm||0)+dt:0;if(!inner)lightAside=lightAt=0;
 if(inner){
  const t=besideLight(v.yaw,v.pitch,dt),to=v.calm>.8?Math.sign(t)*Math.max(0,Math.abs(t)-.16):0;
  v.swing+=clamp((to-v.swing)*(1-Math.exp(-.9*dt)),-.16*dt,.16*dt)*(to?smooth(.8,2.2,v.calm):6);
 }else if(v.idle>9)v.swing+=.055*smooth(9,14,v.idle)*Math.cos(.06*(v.idle-9))*dt;else v.swing+=(Math.round(v.swing/(2*PI))*2*PI-v.swing)*ease(2.6,dt);
 const round=v.yaw+v.swing+v.side+PI*v.behind,flip=1-2*v.behind;
 // It is left behind when the engines push and catches up again, and never so far that the craft has less than two thirds of its size.
 v.back+=(1.1*v.pace+.5*c.boost+1.2*clamp(c.accel,-1,2)-v.back)*pull(3.4+3*c.punch,dt);
 v.drop+=(clamp(c.climb,-70,70)*-.012*(1-c.cruise)-v.drop)*pull(3,dt);
 // Close to the hole its shadow outgrows any normal lens. The lens widens with it, so that
 // the rim and the sky pressed against it stay in the picture, and moves in by as much:
 // the craft keeps its size while everything around it stretches.
 v.deep+=((abyss.on?smooth(1.35,.35,abyss.r)*abyss.sight:0)-v.deep)*ease(2.2,dt);if(v.deep<1e-4)v.deep=0;
 const boom=nose(round,clamp(v.pitch*flip-v.tilt,-1.35,1.35),0),nearer=v.closer,dist=(v.dist+v.back+swung.back[0]+3*space)*nearer;
 let p=along(along(q.p,boom[2],-dist),boom[1],(v.height+v.drop+1.4*space+1.1*c.boost*(1-space))*nearer);
 // Keep the lens and the line of sight clear of rock. Over rising ground the lens
 // swings up around the craft. Beside a wall that would throw the view about, so
 // there it comes closer instead, along its own line of sight. It feels ahead a
 // little, and only gives way at once when the rock is already there.
 if(q.p[1]<12000){
  const d=p.map((x,i)=>x-q.p[i]),flat=Math.max(.01,Math.hypot(d[0],d[2])),far=Math.hypot(flat,d[1]),a0=Math.atan2(d[1],flat),most=Math.max(0,1.5-a0),least=NEAREST/far;
  const soon=.22,on=q.p.map((x,i)=>x+c.v[i]*soon),way=round;on[1]=Math.max(on[1],surfaceAt(on[0],on[2])+2);
  v.sweep+=(clamp(wrapPi(way-(v.way??way))/Math.max(dt,.001),-4,4)-v.sweep)*ease(9,dt);v.way=way;
  const at=(o,a,turn)=>{const k=Math.cos(a)*far/flat,s=Math.sin(turn),e=Math.cos(turn);return [o[0]+(d[0]*e+d[2]*s)*k,o[1]+Math.sin(a)*far,o[2]+(d[2]*e-d[0]*s)*k]};
  const ribs=world.arches.filter(w=>Math.abs(q.p[0]-w.mid[0])<w.reach+20&&Math.abs(q.p[2]-w.mid[2])<w.reach+20&&q.p[1]<w.top+20);
  const room=a=>Math.min(openWay(q.p,at(q.p,a,0),ribs),openWay(on,at(on,a,v.sweep*soon),ribs));
  let up=0,k=room(a0);
  if(k<1){
   let best=1e9;
   for(let u=0;u<most+.06&&u<best;u+=.06){const w=Math.min(u,most),r=room(a0+w),cost=w+.9*(1-r)+6*Math.max(0,least-r)+.3*Math.abs(w-v.lift);if(cost<best){best=cost;up=w;k=r}}
  }
  v.lift+=clamp((up-v.lift)*ease(up>v.lift?9:3,dt),-1.2*dt,2.6*dt);
  k=Math.max(k,least);v.near+=(k-v.near)*ease(k<v.near?12:2.2,dt);
  if(v.lift>.0005||v.near<.9995){
   const e=at(q.p,Math.min(a0+v.lift,1.5),0);v.near=Math.min(v.near,Math.max(openWay(q.p,e,ribs),least));
   p=e.map((x,i)=>mix(q.p[i],x,v.near));
  }
  p[1]=Math.max(p[1],surfaceAt(p[0],p[2])+.6);
 }else{v.lift=0;v.near=1}
 const down=mix(.098,-.05,Math.max(space,smooth(.2,.9,Math.abs(v.pitch))));
 return [p,nose(round,clamp(v.pitch*flip-v.tilt,-1.35,1.35)+down-v.lift*.85,v.roll*flip)];
}
const NEAREST=6.2; // as close as rock may push it
// From the seat, by k. The seat of a wreck turns with the wreck. Once only the beam is left the eye goes round that, to the side it looks away from:
// nothing passes through it, and the beam does not lie across the picture for long.
// It looks as far down as it takes to have the displays whole in the picture of a craft that stands, where the lens is narrowest.
const SITS=72,FOOT=Math.atan(.95*Math.tan(SITS*Math.PI/360));
function fromSeat(p,look,k,q,dt){
 const c=craft,v=view,j=hurt.dead?hurt.bodies.findIndex(b=>b.last&&!b.gone):-1,W=j<0?null:wreckPose(j),X=W?W.axes:q.axes;
 let n=X[1],h=shape.seat[1];
 if(W&&hurt.bodies[j].parts.length<3){const w=along(q.axes[1],q.axes[2],.6);n=along(v.over||w,w,2*dt);n=unit(along(n,X[2],-dot3(n,X[2])));h+=.3*(1-dot3(n,X[1])**2)}
 v.over=W&&n;
 const s=along(along(along(W?q.p.map((x,i)=>x+W.at[i]):q.p,X[0],shape.seat[0]),n,h-.2*swung.press[0]),X[2],shape.seat[2]-swung.press[0]);
 const T=q.over||[0,0,0];let L=nose(q.yaw+T[0]+(c.aimYaw-c.yaw)*.12+clamp(.75*v.side,-2.1,2.1),clamp(q.pitch+T[1]+clamp(v.tilt,-.9,1.1),-1.5,1.5),q.roll+T[2]-.06*Math.sin(q.roll)*Math.cos(q.pitch));const up=Math.tan(shape.foot?clamp(FOOT-shape.foot,-.1,.035):.035),o=v.sits;
 // A journey counts nod, lean and gusts otherwise than the hand does. Where one takes over from the other the seat looks on as it did, seen from the
 // hull, and what parts the two dies down within half a second.
 if(o&&o.trip!==trip.on){o.left=turnBetween(L,o.own.map(a=>along(along(along([0,0,0],q.axes[0],a[0]),q.axes[1],a[1]),q.axes[2],a[2])));o.t=0}
 if(o?.left){o.t+=dt;const l=1-S5(o.t/.5);if(l>0){const r=o.left.map(x=>x*l);L=L.map(a=>turned(a,r))}else o.left=null}
 v.sits={...o,trip:trip.on,own:L.map(a=>q.axes.map(e=>dot3(e,a))),left:o?.left||null,t:o?.t||0};
 return [[0,1,2].map(i=>mix(p[i],s[i],k)),between(look,[L[0],along(L[1],L[2],-up),along(L[2],L[1],up)],k,dt)];
}
// From the lens outside to the seat's by k. Where a journey lets go of the seat the craft may roll over while the lens outside stands still. Then neither way
// round stays the shorter one, and the picture would turn over in one jerk. So what the seat sees beside that lens is carried on from picture to picture, and
// dies down with k.
const OWN=[[1,0,0],[0,1,0],[0,0,1]];
function between(A,B,k,dt){
 const o=view.sits,seen=M=>M.map(m=>A.map(a=>dot3(a,m))),world=W=>W.map(w=>[0,1,2].map(i=>A[0][i]*w[0]+A[1][i]*w[1]+A[2][i]*w[2])),R=seen(B.map(unit)),was=o.k,out=trip.on&&was>0&&k<was;let M;
 if(out){const d=turnBetween(OWN,o.W).map(x=>x*k/was),e=turnBetween(o.R,R).map(x=>x*k);o.W=OWN.map(a=>turned(turned(a,d),e));M=world(o.W)}
 else{
  M=frameMix(A,B,k);if(o.out){o.rest=turnBetween(M,world(o.W));o.since=0}
  if(o.rest){const l=1-S5((o.since+=dt)/.8);if(l>0){const r=o.rest.map(x=>x*l);M=M.map(a=>turned(a,r))}else o.rest=null}
  o.W=seen(M);
 }
 o.R=R;o.k=k;o.out=out;return M;
}
function lookRound(dt,may){
 const v=view,free=may&&holding('look'),x=may?hand.lookX:0,y=may?hand.lookY:0,far=free?2.9*x:0,up=y*(free?1.2:.55);
 v.side+=(far-v.side)*ease(free?9:5,dt);v.tilt+=(up-v.tilt)*ease(free?9:6,dt);if(!far&&Math.abs(v.side)<1e-4)v.side=0;if(!up&&Math.abs(v.tilt)<1e-4)v.tilt=0;
}
export function camera(dt,q,shakeOn,I){
 const c=craft,v=view,l=trip.on?tripLens(q):null,back=holding('back')&&!l&&!v.frame,sit=v.seated&&!back?1:0;
 // A stick looks round the craft, and lets go of it evenly.
 lookRound(dt,!l&&!v.frame);
 // B held: round to the front, and look back.
 v.behind+=((back?1:0)-v.behind)*ease(back?6:5,dt);if(Math.abs(v.behind-(back?1:0))<.002)v.behind=back?1:0;
 v.seat+=(sit-v.seat)*ease(6.5,dt);if(Math.abs(v.seat-sit)<.002)v.seat=sit;
 v.kick*=Math.exp(-2.6*dt);
 const fast=smooth(30,340,c.speed*mix(1,.35,1-c.rho)),pace=v.pace=v.frame?mix(v.pace||0,fast,ease(2.5,dt)):fast;
 // Double Boost shakes the picture once, with its blow. After that it only lets the edges shiver, see rim, so that one can fly by its middle.
 const pull=l?.10*pace*c.rho+(.12*trip.work+.30*c.boost*mix(c.rho,1,.3))*(1-trip.warp)+.12*trip.brake:(.10*pace+.42*c.boost*(1-.5*c.over)+c.punch)*mix(c.rho,1,.18*c.cruise);
 const gale=pull+(abyss.on?0:.9*c.heat)+1.5*c.hull+.55*v.kick; // near the hole feel (craft/hurt.js) shakes the lens, by its causes
 v.shake+=(gale*(1-.9*c.wind)-v.shake)*ease(c.wind>.3||c.punch>.5?20:7,dt);if(l)quiet();else surge(dt);
 let p,look,shift=0,k=0,seat=v.seat*v.seat*(3-2*v.seat);const S=v.slip;
 if(l){p=l.p;look=l.axes;v.fov=l.fov;shift=l.shift;v.frame=l.frame;v.hold=v.held=l.hold;seat*=1-l.hold}
 else{
  [p,look]=chase(dt,q,I);
  if(S){
   if(!S.r){S.o=along(S.o||[0,0,0],along(p,q.p,-1),-1);S.r=turnBetween(look,S.axes);S.t=0;S.s=clamp(2.5*len3(S.r),1.4,4.6)}
   S.t+=dt;k=1-S5(S.t/S.s);const z=S.t*(1-S5(S.t/1.4)),r=along(S.r.map(x=>x*k),S.w,z);
   p=along(along(p,S.o,k),S.u,z);look=look.map(a=>turned(a,r));shift=S.shift*k;if(q.p[1]<12000)p[1]=Math.max(p[1],surfaceAt(p[0],p[2])+.6);
   seat*=1-(S.hold||0)*k; // who takes the stick while the lens is on its way out sits down again as softly
   if(k<=0){v.slip=null;if(S.hold>0&&!v.holdTo){v.hold=0;v.frame=null}}
  }
 }
 // The lens itself, before anybody sits down or shakes it.
 v.off=along(p,q.p,-1);v.bare=look;
 if(!seat)v.over=v.sits=null;else [p,look]=fromSeat(p,look,seat,q,dt);
 const q_=shakeOn?v.shake*mix(1,.45,seat)*(1-v.hold):0,t=clockNow;
 const jx=q_*(Math.sin(t*61)+Math.sin(t*37.3+1)+.6*Math.sin(t*97+2))*.0021,jy=q_*(Math.sin(t*53+4)+Math.sin(t*41.7)+.6*Math.sin(t*89+1))*.0021;
 look=[look[0],look[1],unit(along(along(look[2],look[0],jx),look[1],jy+swung.nod[0]*(1-v.hold)))];
 // The shiver of Double Boost. The lens breathes and rolls by a hair, which leaves the middle of the picture where it is and moves its edges. In the
 // seat the head trembles against the hull: the frame of the glass and the instruments blur, the way ahead does not.
 const rim=shakeOn?swung.rim*(1-v.hold):0;
 if(rim){
  look[0]=along(look[0],look[1],rim*.0011*(Math.sin(t*71+.4)+.7*Math.sin(t*113)+.5*Math.sin(t*47.3+2)));
  if(seat)for(let i=0;i<3;i++)p[i]+=seat*rim*.0017*((Math.sin(t*88)+.6*Math.sin(t*137+1))*q.axes[0][i]+(Math.sin(t*97+2)+.6*Math.sin(t*61.7))*q.axes[1][i]+.8*Math.sin(t*109+3)*q.axes[2][i]);
 }
 // From the seat one shakes with the hull. A lens outside feels a part of it.
 if(shakeOn&&(abyss.on||hurt.lost)){
  const k=mix(.2,.8,seat)*(1-v.hold),[a,b,d]=feel.turn.map(x=>x*k),m=feel.move,z=unit(along(along(look[2],look[0],b),look[1],-a)),r0=along(look[0],look[1],d);
  p=[0,1,2].map(i=>p[i]+k*seat*(m[0]*q.axes[0][i]+m[1]*q.axes[1][i]+m[2]*q.axes[2][i]));look=[unit(along(r0,z,-dot3(r0,z))),null,z];look[1]=cross3(z,look[0]);
 }
 look[0]=unit(cross3(look[1],look[2]));look[1]=cross3(look[2],look[0]);
 // Speed opens the lens. Out in space there is one thing ahead, and as the lens opened that went away from whoever flew at it: with boost held the hole shrank by a third, and
 // only eight seconds later it was as large as before. So there it opens with the way that is flown since the craft stood, measured by how far the hole is, and from the lens of
 // the still view that was left, for as long as the craft has not flown. Then the hole grows all the way in, at least by a hundredth in a second (tools/test/node/nearer.mjs).
 const out=abyss.on||q.p[1]>1e6;if(!out)v.open=1;else if(l||v.holdTo||v.hold>.97||c.speed<2e4){v.from=v.frame?clamp(v.frame.lens[0],54,78):v.open||l?61:v.from;v.open=0}else v.open=Math.min(1,v.open+c.speed*dt/(.9*hole.far));
 let fov;const open=v.open,sits=mix(SITS,86,pace*open)+6*c.boost*open;
 // On a journey the plan says how wide it sees, and the seat goes its own way beside that, from what was seen last. So does the hand after it.
 if(l){const w=v.led?v.sees:v.wide;v.sees=w+(sits-w)*ease(3.4,dt);fov=mix(v.fov,v.sees,seat);v.led=true}
 else{
  if(v.led){v.fov=v.wide;v.led=false}
  v.fov+=(mix(mix(out?v.from:61,mix(61,73,Math.pow(pace,.8))+5*c.boost,open)+6*v.kick,sits,seat)-v.fov)*ease(3.4,dt);
  // The blow of Double Boost opened it by so much that the hole went a quarter back at every press. Out there it does so by less than half, and with the way flown.
  const sees=v.fov+swung.wide[0]*mix(1,.7,seat)*(out?.4*open:1)+rim*.06*(Math.sin(t*83)+.7*Math.sin(t*127+1)+.5*Math.sin(t*59.3+2));
  fov=mix(sees,Math.max(sees,mix(97,100,seat)),v.deep);v.closer=mix(1,Math.tan(sees*rad/2)/Math.tan(fov*rad/2),.85);
  swaySky(dt);sway.grow=1;v.held=0;
  // A still view that a trip had not quite reached, or left, lets go of the sky with the lens.
  // The lens may take its time. The rest is no slower than out of any other still view, or somebody who takes over near the hole is deep in the gas before he sees it.
  if(k>0&&S.hold>0&&!v.holdTo){v.held=v.hold=S.hold*(1-S5(Math.min(1,S.t/Math.min(S.s,1.8))));sway.grow=Math.exp(k*Math.log(S.grow))}
  else if(v.frame)[p,look,fov,shift]=still(dt,q,p,look,fov,I);
 }
 v.p=p;v.axes=look;v.wide=fov;v.shift=shift;
}
// Into the still view when we arrive, out of it as soon as a hand moves.
function still(dt,q,p,look,fov,I){
 const c=craft,v=view,f=v.frame,low=q.p[1]<12000;
 if(v.holdTo&&!v.leaving&&(I||c.speed>40))v.holdTo=0;
 // The still picture has to fade first, or two of them would lie on top of each other.
 v.wait=Math.max(0,v.wait-dt);
 const rate=v.holdTo?dt/4.2:v.wait>0?0:dt/1.8;
 v.hold=clamp(v.hold+(v.holdTo?rate:-rate),0,1);
 if(v.hold<=0&&!v.holdTo){v.frame=null;return [p,look,fov,0]}
 const k=S5(v.hold),gone=q.p.map((x,i)=>x-f.craft[i]),ahead=150*S5((v.free=v.holdTo||v.wait>0?0:(v.free||0)+dt)/1.6),pull=v.holdTo||low?0:Math.max(0,1-ahead/Math.max(1,len3(gone)));
 // The still views set the size of the hole by hand. On the way there it only
 // ever changes in one direction, whatever the lens does to everything else.
 // Whoever leaves the flight is taken back by the camera alone, while the craft stays where it is. Then the hole is as large as from there: reckoned from the craft it was
 // up to twice too large or too small in the last picture, and jumped as the still page came. It goes round the hole: a straight way led it past the hole or through it.
 const [at,from,to]=v.leaving&&!low&&p[1]>1e6&&f.eye[1]>1e6?roundHole(p,look,f.eye,f.axes,k):[[0,1,2].map(i=>mix(p[i],f.eye[i]+gone[i]*pull,k)),look,f.axes],T=a=>2*Math.tan(a*rad/2),true_=UNIT/(v.leaving?holeFar(at):hole.far),wide=mix(fov,f.lens[0],k);
 v.held=k;sway.grow=mix(true_/T(fov),f.radius,k)*T(wide)/true_;
 // In space the place it lets go of comes along, or the craft would be out of sight at once. It lets the craft go ahead bit by bit: out there one
 // picture is half a kilometre of way.
 return [at,frameMix(from,to,k),wide,f.lens[1]*k];
}
function frameMix(a,b,t){
 const f=unit(a[2].map((x,i)=>mix(x,b[2][i],t))),r=unit(cross3(a[1].map((x,i)=>mix(x,b[1][i],t)),f));return [r,cross3(f,r),f];
}

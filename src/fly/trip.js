// The autopilot. It has a journey thought out (fly/journey.js), flies it, and writes into `trip` how far it is. Engines, picture, sound and
// instruments read that and nothing else.
import {along,cross3,dot3,ease,len3,mix,smooth,unit} from '../base/maths.js';
import {fromHome,HOLEAT,POLE,RP,toHome,UNIT} from '../base/planet.js';
import {add} from '../base/systems.js';
import {clamp,gl,PI,rad,surface} from '../page/observatory.js';
import {craftKit} from '../craft/craft.js';
import {hurt,shape} from '../craft/state.js';
import {camera,carryOn,setFrame,snapCamera} from './camera.js';
import {chooseCourse} from './course.js';
import {journeys,S5,turnBetween,turned} from './journey.js';
import {noFlick,overDone,thrust} from './hands.js';
import {endOf,goalOf,places,sights} from './places.js';
import {LASTS} from './boost.js';
import {clockNow,debt,double,goTo,HANG,nose,placeCraft,pose} from './sim.js';
import {bearing,chartOf,setTilt,spotAt} from './space.js';
import {craft,lost,STEP,view} from './state.js';
import {kerr} from '../hole/kerr.js';
import {abyss} from '../hole/state.js';
import {drop} from '../render/draw.js';
import {tell} from '../render/pace.js';
import {F} from '../render/targets.js';
import {seaAt,seaRide,seaTop} from '../sea/waves.js';
import {hole,sway,turnSky} from '../sky/turn.js';
import {cutTo} from '../ui/flight.js';
import {noWay} from '../ui/instruments.js';
import {gauges} from '../ui/tale.js';
import {askFor,groundNow,surfaceAt} from '../world/ground.js';
import {world} from '../world/home.js';
import {followLand,land} from '../world/land.js';
import {runLand} from '../world/shape.js';

// on: under way to the place `to`, for `time` of `took` seconds. way: what journey.js gave, nothing while it is still being thought out.
// phase: leave, sail, charge, warp, drop, near, settle. From 0 to 1: work how hard the drives push, brake thrust against the way, charge
// the gathering before a jump, warp the jump, arrive. load in g. marks: the times at which these begin. axis: where it goes, on the chart.
// first: number of the place it will leave for as soon as the craft no longer falls at the hole, else -1. done: the place it came to last. due: that place, when the craft came there damaged.
export const trip={on:false,first:-1,to:null,way:null,time:0,shown:0,took:0,k:0,phase:'',work:0,burn:0,brake:0,charge:0,warp:0,arrive:0,load:1,marks:{},axis:[0,0,1],done:null,due:null};
const J=journeys(),own={wants:[],lift:0,rise:0,sit:0,slow:.3}; // slow: seconds a plan takes here, as far as is known
const by=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],less=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],most=(v,l)=>{const a=len3(v);return a>l?by(v,l/a):v};
const stand=p=>{turnSky(p[0],p[2],p[1]);setTilt(p[1])};

// ---- What the land is like, for whoever plans ---------------------------------------------------------------------
// Around home it is known. The rest the card tells when it is asked: behind the loading screen at once, in flight some frames later, so that
// nothing ever waits for it.
const maps={};let sheet=null,helper=null,asked=0;
function homeMap(){
 const n=1024,g=world.h,h=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const o=2*j*2*n+2*i;h[j*n+i]=Math.max(g[o],g[o+1],g[o+2*n],g[o+2*n+1])}
 return {x0:-8184,z0:-8184,cell:16,n,h};
}
function scout(name,x,z,cell,n,now,done){
 const x0=(Math.round(x/cell)-n/2)*cell,z0=(Math.round(z/cell)-n/2)*cell;if(sheet?.w!==n){drop(sheet);sheet=surface(n,n,gl.RGBA32F)}const t=sheet;
 const keep=px=>{const h=new Float32Array(n*n);for(let i=0;i<n*n;i++)h[i]=px[4*i];if(name)tellMap(name,{x0,z0,cell,n,h});done?.(h)};
 runLand(land.shape,t,{residue:land.residue},x0,z0,cell,n);
 if(now){const px=new Float32Array(4*n*n);gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,px);keep(px)}else askFor(t.f,n,n,keep);
}
const known=(x,z)=>Object.values(maps).some(m=>m.cell<100&&x>m.x0+1500&&z>m.z0+1500&&x<m.x0+m.n*m.cell-1500&&z<m.z0+m.n*m.cell-1500);
function tellMap(name,m){maps[name]=m;if(helper)helper.postMessage({map:name,m})}

// Where a journey ends on the ground, the craft floats: how high says that ground, which far away is known only roughly and so was asked
// for beforehand. The swell under it and its own breath come on top. aloft: there it hangs in the air.
const goals=[...places,...sights],aloft=p=>p.hangs||p.over,floors=new Map(),bed=p=>p.rest||p.low||(p.lens?null:p.over?p.craft:p.gate),floorAt=p=>floors.get(p)??Math.max(seaTop(bed(p)[0],bed(p)[2]),surfaceAt(bed(p)[0],bed(p)[2]));
const rests=p=>{const b=bed(p);if(!b)return;b[1]=floorAt(p)+(p.over||shape.stand+1.8);if(p.gate)p.gate[1]=p.craft[1]=b[1]};
// The same as free flight will ask for in the next moment, at rest and under way.
const bob=(p,x,z,dt)=>p.lens?(floorAt(p)>.05?0:seaAt(x,z).y)+.12*Math.sin(clockNow*1.7):(floorAt(p)>.05?0:seaRide(craft,dt))+.12*Math.sin(clockNow*1.7)*(1-smooth(5,40,craft.speed));

// ---- Thinking it out ------------------------------------------------------------------------------------------------
// That takes between a twentieth and most of a second, so it goes on beside the page. This is what the helper does, sent there as text.
const aside=f=>{const J=f(),maps={};globalThis.onmessage=({data:d})=>{
 if(d.map){maps[d.map]=d.m;return}
 let r=null,error='';try{const g=J.planning(d.start,d.goal,J.worldOf({...d.world,maps:Object.values(maps).sort((a,b)=>a.cell-b.cell)}));for(let s;!(s=g.next()).done||(r=s.value,false););}catch(e){error=String(e.stack||e)}
 globalThis.postMessage({id:d.id,r,error},r?[r.a.buffer]:[])}};
function wake(){
 if(helper!==null)return;const fail=()=>{helper=false};
 try{
  helper=new Worker(URL.createObjectURL(new Blob(['('+aside+')('+journeys+')'],{type:'text/javascript'})));
  helper.onmessage=({data:d})=>{if(d.error)console.warn(d.error);if(d.id===own.id){own.answer=d.r;own.answered=true}};helper.onerror=e=>{e.preventDefault();fail()};
 }catch{fail()}
}
const numbers=()=>({R:RP,hole:HOLEAT,unit:UNIT,pole:POLE,rig:{back:view.dist,up:view.height}});
// What it was asked last, for the tests: they ask the same thing without a page.
export const question=()=>({start:own.start,goal:own.goal,world:numbers(),maps,lift:own.lift});
// Without a helper, or when none answers, the page thinks for itself, a little in every step.
function think(){
 const o=own;if(o.answered)return;
 if(o.wants.length){if(!F.blind)return;for(const w of o.wants.splice(0))scout(...w,true)}
 const alone=F.blind||!helper||o.age>5;
 if(!alone&&!o.id)helper.postMessage({id:o.id=++asked,start:o.start,goal:o.goal,world:numbers()});
 if(!alone)return;
 if(!o.plan){o.id=++asked;o.plan=J.planning(o.start,o.goal,J.worldOf({...numbers(),maps:Object.values(maps).sort((a,b)=>a.cell-b.cell)}))}
 for(let w=0;F.blind||w<200;){const r=o.plan.next();if(r.done){o.answer=r.value;o.answered=true;o.plan=null;return}w+=r.value||100}
}

// ---- Before the journey ---------------------------------------------------------------------------------------------
// Free flight goes over the chart as if it were flat, up to 800 km. Far from home that is another way than its speed says: the one it really goes, in the
// axes of home, and the other way round the speed on the chart that takes the craft along V.
const flat=y=>1-smooth(Math.log(8e5),Math.log(2.6e6),Math.log(Math.max(1,y))),BIT=5e-4;
function goes(p,v){
 const f=flat(p[1]),s=toHome(v,p[0],p[2]);if(f<=0)return s;const at=k=>spotAt(p[0]+v[0]*k*RP/(RP+p[1]),p[1]+v[1]*k,p[2]+v[2]*k*RP/(RP+p[1])),a=at(-BIT),b=at(BIT);
 return s.map((x,i)=>mix(x,(b[i]-a[i])/(2*BIT),f));
}
function speedFor(p,V){
 const f=flat(p[1]),s=fromHome(V,p[0],p[2]);if(f<=0)return s;const P=spotAt(...p),at=k=>beside(chartOf(along(P,V,k)),p),a=at(-BIT),b=at(BIT),m=(RP+p[1])/RP;
 return s.map((x,i)=>mix(x,(b[i]-a[i])/(2*BIT)*(i===1?1:m),f));
}
// How craft and lens move, in the axes of home and evened out over a few frames: that goes on when a trip begins or ends.
function note(dt,q){
 const {p,axes}=q,home=v=>toHome(v,p[0],p[2]),V=trip.on&&own.seen?own.seen.V:goes(p,craft.v),X=axes.map(home),o=home(less(view.p,p)),L=view.axes.map(home),n=own.now,k=ease(20,dt),none=[0,0,0];
 // The push is measured by the clock of the steps, of which a picture may hold one, two or none.
 const s=n?clockNow-n.clock:0,A=!n?none:s>1e-6?less(V,n.V).map(x=>x/s):n.A;
 const to=(a,b)=>{const r=by(b,1/dt);return [0,1,2].map(i=>a[i]+(r[i]-a[i])*k)};
 own.now={at:clockNow+debt-STEP,clock:clockNow,V,A,X,o,L,...(!n?{w:none,u:none,lw:none}:dt>1e-4?{w:to(n.w,turnBetween(n.X,X)),u:to(n.u,less(o,n.o)),lw:to(n.lw,turnBetween(n.L,L))}:{w:n.w,u:n.u,lw:n.lw})};
}
// While it is thought out, whatever moves goes on evenly and gives up turning. The plan begins L seconds on, where that has ended.
const spent=(t,L)=>{const u=clamp(t/L,0,1);return Math.min(t,L)-L*u*u*u*u*(2.5-3*u+u*u)}; // of a motion that dies down over L: the way
const swell=(t,L)=>{const u=clamp(t/L,0,1);return L*L*u*u*(.5-u*u*u*(.5-.5*u+u*u/7))+(t>L?(t-L)*L/2:0)};       // of a push that does: twice summed up
function before(t){
 const g=own.glide,L=g.L,k=spent(t,L),r=by(g.w,k),l=by(g.lw,k),e=g.flee,q=e&&by(e.r,S5(t/e.L)),with_=(v,f=1)=>q?turned(v,by(q,f)):v;let P=g.still?along(g.P,g.V,k):along(along(g.P,g.V,t),g.A,swell(t,g.M)),V=g.still?by(g.V,1-S5(t/L)):along(g.V,g.A,spent(t,g.M));
 if(e){
  // Its way has no formula, so it was summed up beforehand. Between two of those places speed says how it goes.
  V=with_(V);const n=e.P.length-1,h=e.T/n,x=Math.min(n,t/h),i=Math.min(n-1,Math.floor(x)),f=x-i,f2=f*f,f3=f2*f,p=e.P[i],r=e.P[i+1];
  P=along(g.P.map((o,j)=>o+(2*f3-3*f2+1)*p[j]+(f3-2*f2+f)*h*e.V[i][j]+(3*f2-2*f3)*r[j]+(f3-f2)*h*e.V[i+1][j]),V,Math.max(0,t-e.T))}
 return {P,V,N:with_(turned(g.N,r)),U:with_(turned(g.U,r)),speed:len3(V),
  lens:{o:with_(along(g.o,g.u,k),.6),axes:g.L3.map(a=>with_(turned(a,l),.6)),fov:g.fov,shift:g.shift,hold:own.from?1:0,of:own.from?'start':null}};
}
// Low down there may be rock before the nose while the journey is still being thought out. Then the craft pulls up at once, or round it: the smallest turn
// after which the way is free for another three seconds, in which any plan can bring the nose up. p, v and push on the chart. r: the turn; L: how
// long it takes; P and V: the way so far, summed up over T seconds.
function flee(p,v,A,M,L0){
 const speed=len3(v),h0=p[1]-surfaceAt(p[0],p[2]);if(speed<25||h0>700||h0+v[1]*3>900)return null;
 const goes_=(r,L,t)=>turned(along(v,A,spent(t,M)),by(r,S5(t/L))),d=unit(v),flatly=Math.hypot(d[0],d[2]),c0=Math.asin(clamp(d[1],-1,1)),side=flatly>.05?[d[2]/flatly,0,-d[0]/flatly]:[1,0,0];let best=null,asked=0;
 // How much room is missing on the way with that turn, at the worst place. Close to where it starts it cannot ask for more than it has.
 const fly=(r,L,most)=>{
  // A turn about one axis mixes three vectors that stay the same: nothing has to be made anew on the way.
  let x=p[0],y=p[1],z=p[2],lack=0;const a=len3(r),k=a>1e-6?by(r,1/a):[0,1,0],part=u=>{const c=dot3(k,u),l=by(k,c);return [l,less(u,l),cross3(k,u)]},[v0,v1,v2]=part(v),[A0,A1,A2]=part(A),h=.1,n=Math.round(Math.max(L0,L)/h),b=6+.03*speed;let X,Y,Z,s_,el,flat_;
  for(let i=0;i<n+30;i++){const t=(i+.5)*h;asked++;
   if(i<n){const s=spent(t,M),f=a*S5(t/L),c=Math.cos(f),d=Math.sin(f);X=v0[0]+s*A0[0]+c*(v1[0]+s*A1[0])+d*(v2[0]+s*A2[0]);Y=v0[1]+s*A0[1]+c*(v1[1]+s*A1[1])+d*(v2[1]+s*A2[1]);Z=v0[2]+s*A0[2]+c*(v1[2]+s*A1[2])+d*(v2[2]+s*A2[2])}
   else{if(i===n){s_=Math.hypot(X,Y,Z);el=Math.asin(clamp(Y/s_,-1,1));flat_=Math.max(1e-3,Math.hypot(X,Z));X/=flat_;Z/=flat_}
    const e=Math.max(el,Math.min(.5,el+.42*Math.max(0,(i+.5-n)*h-.5))),c=s_*Math.cos(e);x+=h*(X*c-X);z+=h*(Z*c-Z);Y=s_*Math.sin(e)}
   x+=h*X;y+=h*Y;z+=h*Z;
   if(i<2)continue;const g=Math.max(surfaceAt(x,z),surfaceAt(x+side[0]*b,z+side[2]*b)-4,surfaceAt(x-side[0]*b,z-side[2]*b)-4),need=Math.min(10+.05*speed,.6*Math.max(3,h0)+12*(t+h/2));
   lack=Math.max(lack,g+need-y);if(lack>=most)return null}
  return {lack}};
 const now=fly([0,0,0],L0,1e9);if(now.lack<=0)return null;
 // As gently as it can be done: harder turns are looked at only where the gentle ones do not get clear.
 for(const [w,more] of [[38,0],[52,.4],[75,.9]]){if(best&&(best.lack<1.5||asked>4000))break;for(const up of [0,.12,.25,.4,.55,.75,.95,1.2])for(const yaw of [0,.2,-.2,.45,-.45,.8,-.8,1.3,-1.3]){
  // Up about the side of the way, round about the vertical.
  const c=Math.min(1.3,c0+up),to=turned([d[0]/Math.max(.05,flatly)*Math.cos(c),Math.sin(c),d[2]/Math.max(.05,flatly)*Math.cos(c)],[0,yaw,0]),x=cross3(d,to),s=len3(x),a=Math.atan2(s,dot3(d,to));if(a<.02)continue;
  const L=Math.max(.5,1.875*a/(w*rad)),cost=a+.25*Math.abs(yaw)+more;if(best&&cost>=best.cost)continue;
  const q=fly(by(x,a/s),L,best?(best.cost-cost)*8:1e9);if(q&&(!best||cost+q.lack/8<best.cost))best={r:by(x,a/s),L,lack:q.lack,cost:cost+q.lack/8}}}
 if(best){const {r,L}=best,T=best.T=Math.max(L,M),n=Math.ceil(T*60),h=T/n;best.V=Array.from({length:n+1},(_,i)=>goes_(r,L,i*h));best.P=[[0,0,0]];for(let i=0;i<n;i++){const a=best.V[i],b=goes_(r,L,(i+.5)*h),c=best.V[i+1];best.P.push(best.P[i].map((x,j)=>x+h/6*(a[j]+4*b[j]+c[j])))}}
 return best;
}
// Whoever is in the gas flies out of it by hand, with what the craft still has.
export const inGas=()=>abyss.on&&abyss.gas.within?'No trip starts inside the gas. Fly clear of it first':'';
// A journey begins with the way the craft has, takes seconds to turn it, and knows nothing of the pull of the hole. Whoever falls there would be led close to the horizon or
// through it. So the autopilot brakes the fall first, with the craft's own drives and under the laws of that place, as a hand would do it, and then it leaves.
function falls(){
 const A=abyss;if(!A.on||A.gone||!A.S||A.fall>=0)return false;
 const {way}=kerr.known(A.S.p,A.S.u),own=.1*A.slow/A.unit,low=Math.min(1.1,.9*A.r);for(let i=1;i<=40;i++)if(kerr.radius(A.S.p.map((x,j)=>x+way[j]*own*i))<low)return true;
 return false;
}
const FULL={go:0,stop:1,steer:0,nose:0,lift:false,sink:false,roll:0,even:false,mx:0,my:0,hand:false,boost:1,flick:0};
// What the hands of the autopilot do until then, in place of I. Any other hand takes the craft back.
export function brakesFirst(dt,I){
 const T=trip,o=own,why=noWay(true);o.age+=dt;o.kept&=hands(I,.5);
 if(o.age>1&&hands(I)&~o.kept){takeOver();return I}
 if(why||broken()){T.first=-1;if(why)tell(why);return I}
 if(!abyss.on||abyss.fall>-.015){const i=T.first;T.first=-1;travel(i,0,true);return I}
 // Where boost is too weak to turn the fall it takes Double Boost, as the words over the picture would say.
 FULL.boost=gauges.stage>1?2:1;return FULL;
}
// What the craft still has for a journey: how many engines run, and how hard they push, what is left of the wings, 0 to 1, and how far it hangs over to
// the side where an engine is missing.
const wing=q=>q.system==='lift'||q.kind==='vane'||q.kind==='fin';
function fit(){
 const E=hurt.engines,P=hurt.parts;let a=0,b=0;(craftKit.pieces||[]).forEach((q,i)=>{if(wing(q)&&P[i]){b+=q.area;if(P[i].on)a+=q.area*(1-Math.min(.6,.7*len3(P[i].bend)))}});
 return {engines:E.filter(e=>e>.15).length,push:(E[0]+E[1]+E[2]+E[3])/4,wings:b?a/b:1,lean:.13*(E[0]+E[2]-E[1]-E[3])};
}
// Why it does not get to that place any more, or ''. A jump asks more of a craft than a flight does.
export function cannot(p,q=fit()){
 if(!q.engines)return 'No engine is left';if(q.engines>1&&q.wings>.5||len3(less(spotAt(...craft.p),spotAt(...p.craft)))<J.RULE.leap)return '';
 return q.engines<2?'One engine is not enough for a jump':'Without its wings the craft cannot jump';
}
// i: the place by its number. After the places come the sights. braked: the fall at the hole is over, and somebody has been told of this journey.
export function travel(i,again=0,braked=false){
 const p=goals[i],c=craft,v=view,o=own,T=trip;if(!p)return false;const able=fit(),why=noWay(braked)||inGas()||cannot(p,able);if(why){T.first=-1;tell(why);if(again)takeOver();return false}
 if(!T.on&&falls()){abyss.free=gauges.free=false;Object.assign(o,{age:0,kept:511});T.first=i;T.to=p;chooseCourse(-1);lost.push({type:'trip',to:p.name,brakes:true});return true}
 T.first=-1;
 // Out of a jump it comes first, and then goes on from there.
 if(T.on&&T.way&&(T.warp>.02||o.out)){o.next=i;T.to=p;if(!o.out)takeOver();return true}
 if(c.down){const s=c.safe,[x,,z]=s.p;followLand(x,z,60,0,1e9);groundNow(x,z);placeCraft([x,surfaceAt(x,z)+4,z],s.yaw);snapCamera();cutTo()}
 chooseCourse(-1);if(thrust.runs)overDone(); // a Double Boost that was only tapped ends with the free flight
 rests(p);
 // Craft and lens as the last picture had them.
 let q=F.stood;if(!q){q=pose(1);camera(1e-3,q,false,false);note(0,q);o.now.at=clockNow}else if(!o.now)note(0,q);
 const n=o.now,[x,,z]=q.p,home=u=>toHome(u,x,z),eye=v.held>0?v.p:q.p,at=u=>toHome(u,eye[0],eye[2]),speed=len3(c.v),still=speed<25,A=most(n.A,600+12*speed),L=still?.3+.05*speed:clamp(1.25*(helper||F.blind?o.slow:Math.max(1,o.slow))+.1,.5,1.8),age=Math.max(0,clockNow-n.at);stand(q.p);const X=q.axes.map(home);
 Object.assign(o,{age,again,id:0,answered:false,answer:null,plan:null,slip:null,out:null,next:undefined,lift:0,rise:0,sit:0,over:null,said:0,kept:511,wants:[],from:v.held>0?v.frame:null,held:v.held,grow:sway.grow,
  sway:[sway.k,sway.roll*sway.k,sway.side*sway.k,sway.up*sway.k],
  // A hard brake dies down the sooner: never does it take more than two thirds of the speed.
  glide:{L,M:Math.min(L,1.2*speed/(len3(A)||1)),still,P:spotAt(...q.p),V:T.on&&o.seen?o.seen.V:along(goes(q.p,c.v),A,STEP/2-age),A,N:X[2],U:X[1],w:most(n.w,3.6),o:at(less(v.p,q.p)),u:most(n.u,40),L3:v.axes.map(at),lw:most(n.lw,1),fov:v.wide,shift:v.shift}});
 c.rock=[0,0,0];c.rocks=[0,0,0];
 if(!still&&q.p[1]<15e3){const g=o.glide,back=u=>fromHome(u,x,z),e=flee(q.p,back(g.V),back(g.A),g.M,L);if(e){e.r=home(e.r);e.P=e.P.map(home);e.V=e.V.map(home);g.flee=e;g.L=Math.max(L,e.L)}}
 const s=before(o.glide.L),l=s.lens;o.start={P:s.P,V:s.V,N:s.N,U:s.U,fit:o.fit=able,lens:{P:along(s.P,l.o,1),axes:l.axes,fov:l.fov,shift:l.shift,held:!!o.from}};o.look=clockNow+.5;
 // A damaged craft is looked after where it comes down, and that is worth seeing: the lens stays with it.
 T.due=p.lens&&p.eye[1]<1000&&(hurt.lost||hurt.whole<.995||hurt.skin<.98)?p:null;o.goal=goalOf(p,!!T.due);if(T.due)o.goal.lens=null;stand(c.p);
 const far=len3(less(o.goal.P,s.P));Object.assign(T,{on:true,to:p,way:null,time:0,took:far<4e4?20:far<3e5?24:28,k:0,marks:{},done:null});quiet();
 const look=(x,z,names)=>{if(!known(x,z))for(const [name,cell] of names){const w=[name,x,z,cell,512];o.wants.push(w);scout(...w,false,()=>{o.wants=o.wants.filter(a=>a!==w)})}};
 if(q.p[1]<15e3)look(x,z,[['wide',256],['here',32]]);if(!p.lens)look(p.craft[0],p.craft[2],[['round '+p.name,256],[p.name,32]]);
 c.still=0;c.perch=null;c.asked=false;v.holdTo=0;v.slip=o.seen=null;
 if(!again&&!braked)lost.push({type:'trip',to:p.name});return true;
}

// ---- On the way -----------------------------------------------------------------------------------------------------
// The plan takes over from what was, a little late perhaps. What is left between the two dies down evenly.
function begin(){
 const T=trip,o=own,g=o.glide;T.way=J.trip(o.answer);o.answer=null;T.took=T.way.time;T.marks=T.way.marks;T.time=g.still?0:Math.max(0,o.age-g.L);
 // Both of them just before and just after: how each of them moves, turns and is pushed at that moment.
 const e=.01,X=s=>[cross3(s.U,s.N),s.U,s.N],along_=t=>{const s=T.way.at(clamp(t,0,T.took)),l=T.way.view(clamp(t,0,T.took));return {...s,lens:{o:less(l.P,s.P),axes:l.axes,fov:l.fov}}},pair=(f,t)=>{const a=f(Math.max(0,t-e)),m=f(t),b=f(t+e),k=1/(e+Math.min(e,t));
  return {...m,A:by(less(b.V,a.V),k),w:by(turnBetween(X(a),X(b)),k),u:by(less(b.lens.o,a.lens.o),k),lw:by(turnBetween(a.lens.axes,b.lens.axes),k)}},a=pair(before,o.age),b=pair(along_,T.time),d=k=>less(a[k],b[k]);
 // Seconds until nothing is left of it, and of the push alone. The later the plan came the more there is.
 const late=Math.max(0,o.age-g.L);o.slip={age:o.age,t:T.time,all:1.4+1.6*late,push:.6+.6*late,P:d('P'),V:d('V'),A:d('A'),r:turnBetween(X(b),X(a)),w:d('w'),o:less(a.lens.o,b.lens.o),u:d('u'),l:turnBetween(b.lens.axes,a.lens.axes),lw:d('lw'),fov:a.lens.fov-b.lens.fov};
}
// Where craft and lens are, `back` seconds before the last step.
function stateAt(back,lens){
 const o=own;if(o.out){const a=o.out.coast(clamp(o.age-back-o.out.from,0,o.out.wait));return {...a,speed:len3(a.V),lens:lens&&{...a.lens,o:less(a.lens.P,a.P)}}}
 // The picture lies a little before the step in which the plan took over.
 if(!trip.way||o.age-back<o.slip.age)return before(Math.max(0,o.age-back));
 const t=clamp(trip.time-back,0,trip.took),a=trip.way.at(t),s=o.slip,y=s?t-s.t:9,x=s?y/s.all:9,k=1-S5(x);let l=null;
 if(lens){l=trip.way.view(t);l.o=less(l.P,a.P);if(x<1){const r=by(along(s.l,s.lw,y),k);l.o=along(l.o,along(s.o,s.u,y),k);l.axes=l.axes.map(a=>turned(a,r));l.fov+=s.fov*k}}
 if(x<1){
  const r=by(along(s.r,s.w,y),k),z=1-S5(y/s.push),fall=(x,d)=>x<=0||x>=1?0:-30*x*x*(1-x)*(1-x)/d;
  a.P=along(along(along(a.P,s.P,k),s.V,y*k),s.A,y*y/2*z);a.V=along(along(along(a.V,s.P,fall(x,s.all)),s.V,k+y*fall(x,s.all)),s.A,y*z+y*y/2*fall(y/s.push,s.push));a.N=turned(a.N,r);a.U=turned(a.U,r)}
 a.lens=l;return a;
}
// The chart has several names for one spot. The one next door is meant.
function beside(q,was){const l=Math.max(1,Math.hypot(q[0],q[2])),turn=2*PI*RP,m=1+turn/l*Math.round(((was[0]*q[0]+was[2]*q[2])/l-l)/turn);q[0]*=m;q[2]*=m;return q}
function put(a,dt){
 const c=craft,T=trip,p=beside(chartOf(a.P),c.p),[x,,z]=p;stand(p);c.v=fromHome(a.V,x,z);
 // The plan knows the ground only roughly. Close to it, the real one decides, looked at along the way for the next second and a half: then there is
 // time to rise as on a slow spring.
 let need=0,w=9;if(p[1]<9000){
  const left=T.way?T.took-T.time:9,room=t=>1.1+clamp(1.2*(Math.min(own.age+t,left-t)-1.2),0,4);need=Math.max(0,surfaceAt(x,z)+room(0)-p[1]);
  if(T.way&&!own.out){if(p[1]-surfaceAt(x,z)<500)for(let t=.1;t<1.55&&t<left;t+=.1){const q=beside(chartOf(T.way.at(T.time+t).P),p),l=surfaceAt(q[0],q[2])+room(t)-q[1];if(l>need){need=l;w=clamp(4/t,3,9)}}}
  else if(!own.glide.flee)need=Math.max(need,surfaceAt(x+c.v[0]*.3,z+c.v[2]*.3)+room(0)-p[1]-Math.max(0,c.v[1])*.3)}
 if(need||own.lift||own.rise){if(need<=own.lift)w=2;own.rise+=((need-own.lift)*w*w-2*w*own.rise)*Math.min(dt,.03);own.lift+=own.rise*dt;if(own.lift<1e-4&&!need)own.lift=own.rise=0}
 const last=T.way&&!own.out?T.took-T.time:9;const sat=own.sit;own.sit=last<3&&(T.due||!aloft(T.to))&&bed(T.to)?smooth(3,.4,last)*bob(T.to,x,z,dt):0;own.sinks=(own.sit-sat)/dt;p[1]+=own.lift+own.sit;goTo(c,p,dt);
 // The room it goes through in a jump holds no air.
 const U=fromHome(a.U,x,z),y=p[1],s=a.speed,was=c.speed,rho=c.rho=Math.exp(-Math.max(0,y)/6500)*(1-smooth(0,.1,T.warp));[c.yaw,c.pitch]=bearing(fromHome(a.N,x,z),c.yaw);
 const f=nose(c.yaw,c.pitch,0);c.roll=c.bank=Math.atan2(dot3(U,f[0]),dot3(U,f[1]));c.aimYaw=c.yaw;c.aimPitch=c.pitch;c.twirl=c.spin=c.yawRate=c.due=c.heave=0;c.barrel=null; // what the hand and the engines had begun does not go on at the other end
 c.speed=c.along=s;c.climb=c.v[1];c.cruise=smooth(6e4,4e5,y);c.agl=y<60000?y-surfaceAt(x,z):y;const held=aloft(T.to)&&!T.due?smooth(4,1,last):0;c.hover=Math.max(1-smooth(4,26,c.agl),held);c.power=1;
 c.thrust+=(Math.max(mix(mix(.10,.62,T.work),1,T.burn),HANG*held)-c.thrust)*ease(5,dt);{const lit=T.burn>.22;if(lit&&!c.fired)lost.push({type:'boost'});c.fired=lit}c.boost+=(T.burn-c.boost)*ease(T.burn>c.boost?8:4,dt);c.brake=T.brake;c.accel+=(clamp((s-was)/dt/60,-2,3)-c.accel)*ease(6,dt);
 c.slip=c.drift=c.driftTime=c.steer=c.touch=c.stuck=c.still=c.edge=0;c.ahead=99;double(c,dt,{boost:0,stop:0},true,LASTS.space,1.8);c.hull*=Math.exp(-1.5*dt);
 c.heat+=(clamp((rho*Math.pow(Math.min(s,2600)/1000,3)-.045)*2.4*smooth(500,1100,s)*(c.v[1]<0?1:.45),0,1)-c.heat)*ease(T.warp>0?9:2.2,dt);
 {const fast=s>343&&rho>.25;if(fast&&!c.loud&&was<=343)lost.push({type:'mach'});c.loud=fast||c.loud&&s>300}
 if(s>1)T.axis=unit(c.v);
}
const SIGNALS=['phase','work','burn','brake','charge','warp','arrive','load'];
function signals(a){
 const T=trip,o=own;if(T.way&&!o.out&&a.phase){for(const k of SIGNALS)T[k]=a[k];return}
 T.phase=o.out?'drop':'';T.arrive=0;T.load=1;T.charge=0;T.warp=o.out?a.warp:0;T.brake=o.out?.9*smooth(0,.25,o.age-o.out.from):0;T.work=o.out?0:.25*smooth(0,.8,o.age);T.burn=0;
}
function quiet(){Object.assign(trip,{phase:'',work:0,burn:0,brake:0,charge:0,warp:0,arrive:0,load:1})}
const broken=()=>hurt.dead||hurt.frame<=0;
// What happens to the craft on the way counts as well. With less of it the rest is thought out anew, or it is over, and somebody says why.
function check(){
 const T=trip,o=own;if(clockNow<o.look||o.out)return;o.look=clockNow+.5;const q=fit(),w=o.fit;if(q.engines>=w.engines&&q.push>w.push-.2&&q.wings>w.wings-.2)return;
 const why=cannot(T.to,q);if(why){o.fit=q;tell(why);takeOver()}else if(T.way){o.fit=q;if(T.warp<.02&&T.took-T.time>3)travel(goals.indexOf(T.to),1)}
}
// What the hands do, one bit for each of them. A stick that is only touched does not end a journey, nor does what was held when it began, for as long as it is held:
// somebody who keeps the trigger pulled all the while and now steers wants the craft back.
const hands=(I,k=1)=>(I.go>.25*k?1:0)|(I.stop>.25*k?2:0)|(Math.abs(I.steer)>.3*k?4:0)|(Math.abs(I.nose)>.3*k?8:0)|(I.lift?16:0)|(I.sink?32:0)|(I.boost?64:0)|(Math.abs(I.roll)>.3*k?128:0)|(Math.abs(I.mx)+Math.abs(I.my)>.02*k?256:0);
export function ride(dt,I){
 // Where the craft breaks up the journey ends, and the lens stays with what is left of it.
 if(broken()){fallApart();return}check();if(!trip.on)return;
 const T=trip,o=own,late=T.way&&!o.out?Math.max(0,T.time+dt-T.took):0;o.age+=dt;if(T.way&&!o.out)T.time=Math.min(T.took,T.time+dt);
 // From cold it waits for its engines, as anybody would.
 if(!T.way&&!o.out){if(!o.answered){think();if(o.answered&&!F.blind)o.slow=mix(o.slow,Math.min(2,o.age),o.age>o.slow?1:.3)}if(o.answered&&o.age>=o.glide.L&&(!(craft.wake<.5)||o.age>6)){if(!o.answer){tell('No way there from here');takeOver();return}
  // It took so long that the craft is somewhere else by now. Then once more, from here, with the time that it takes.
  if(!o.glide.still&&o.age-o.glide.L>.35&&o.again<3){travel(goals.indexOf(T.to),o.again+1);return}begin()}}
 // Any hand on the controls takes the craft back.
 noFlick();o.kept&=hands(I,.5);if(o.age>1&&!o.out&&hands(I)&~o.kept){takeOver();if(!T.on)return}
 I.mx=I.my=0;
 const a=stateAt(0);signals(a);T.k=T.time/T.took;put(a,dt);
 if(o.out){if(o.age-o.out.from>=o.out.wait)handOver(o.out);return}
 const m=T.marks;if(m.warp!==undefined)for(const [n,at,e] of [[1,m.charge,{type:'gather',s:m.warp-m.charge}],[2,m.warp,{type:'leap'}],[3,m.drop,{type:'drop'}]])if(o.said<n&&T.time>=at){o.said=n;lost.push(e)}
 if(T.way&&T.time>=T.took)T.to.lens?arrive():release(a.V,late);
}
function arrive(){
 const T=trip,c=craft,p=T.to,due=T.due;T.on=false;T.way=null;quiet();
 c.v=[0,0,0];c.speed=c.along=c.climb=0;c.p=[...endOf(p,due)];c.p[1]+=own.sit;c.perch=aloft(p)&&!due?[...c.p]:null;c.yaw=c.aimYaw=p.heading+2*PI*Math.round((c.yaw-p.heading)/(2*PI));c.pitch=c.aimPitch=p.tip;c.roll=c.bank=0;c.last={...c.last,p:[...c.p],yaw:c.yaw,pitch:c.pitch,roll:0};
 // The lens stands in the still view already. Nothing moves any more.
 if(due||!p.lens)carryOn();else{const {kick,shake}=view;snapCamera();Object.assign(view,{kick,shake});setFrame(p,1);view.holdTo=1;view.wait=0}
 T.done=p;lost.push({type:'arrive',to:p.name,note:p.note});
}

// At a sight the craft is given back in slow flight, and goes on just as it came. V: how it flies, late: seconds of this step that are left after the end.
function release(V,late){
 const T=trip,c=craft,p=T.to;T.on=false;T.way=null;quiet();
 c.v=speedFor(c.p,V);c.v[1]+=own.sinks;{const l=late*(1-.12*late),m=RP/(RP+c.p[1]);c.p=c.p.map((x,i)=>x+c.v[i]*l*(i===1?1:m))}c.v=by(c.v,1-.24*(late-STEP/2));c.roll=c.bank=0;c.last={...c.last,roll:0};c.perch=p.over?[...p.craft]:null;
 carryOn();T.done=p;lost.push({type:'arrive',to:p.name,note:p.note});
}

// ---- Somebody takes the stick -----------------------------------------------------------------------------------------
// The craft goes on as it flew. Out of a jump it falls back to ordinary speed first, on the way it was on.
export function takeOver(){
 const T=trip,o=own;if(T.first>=0){T.first=-1;lost.push({type:'free'});return}if(!T.on||o.out)return;if(!T.way){handOver(before(o.age));return}
 const e=T.way.leave(T.time);if(e.wait){o.out=Object.assign(e,{from:o.age});if(o.said<3){o.said=3;lost.push({type:'drop'})}}else handOver({...stateAt(0),w:e.w});
}
function handOver(e){
 const T=trip,o=own,c=craft,n=o.next;put({...e,speed:len3(e.V)},STEP);if(e.w)c.yawRate=clamp(dot3(e.w,e.U),-.9,.9);
 // It leaned as its way asked for. The wings come level evenly, whatever a hand does meanwhile.
 c.v=speedFor(c.p,e.V);const l=c.roll;c.bank=c.roll=0;c.last={...c.last,roll:0};o.over=Math.abs(l)>.02?{l,at:clockNow,s:clamp(Math.abs(l)/.8,.6,3.4)}:null;
 T.on=false;T.way=null;o.out=o.plan=null;o.wants=[];carryOn();
 if(n!==undefined){o.next=undefined;if(!broken()&&travel(n))return}
 if(broken())return;c.rush=1;lost.push({type:'free'});
}
// The same at once, for whoever ends the flight or sends the craft elsewhere.
export function breakOff(){trip.first=-1;if(trip.on){own.next=undefined;handOver(own.out||(trip.way?trip.way.leave(trip.time):before(own.age)));quiet()}}
// The end of the craft on the way. Out of a jump it falls at once. The pieces and the lens that stays with them can only go as fast as one can look at: where
// there is no air and nothing near, nobody sees that they are slower than the craft was.
function fallApart(){
 const o=own,c=craft;if(o.said===2){o.said=3;lost.push({type:'drop'})}breakOff();const v=len3(c.v),air=Math.exp(-Math.max(0,c.p[1])/6500);c.v=by(c.v,mix(Math.min(1,60/(v||1)),1,smooth(.01,.2,air)));c.speed=len3(c.v);
 // Who never touched Nox gets the next one where everybody begins, not at the foot of a place in space.
 if(c.safe.p[1]>3e4)c.safe={p:[...goals[0].craft],yaw:goals[0].heading};
}

// ---- For the picture ------------------------------------------------------------------------------------------------------
// Craft and lens at the time of the picture, which lies between two steps. The journey is known at any time, so nothing has to be mixed.
export function tripPose(a){
 trip.shown=Math.max(0,trip.time-(1-a)*STEP);
 const s=own.seen=stateAt((1-a)*STEP,true),p=beside(chartOf(s.P),craft.p),[x,,z]=p;p[1]+=own.lift+own.sit;stand(p);signals(s);
 const N=fromHome(s.N,x,z),U=fromHome(s.U,x,z),[yaw,pitch]=bearing(N,craft.yaw),f=nose(yaw,pitch,0);
 return {p,axes:[cross3(U,N),U,N],yaw,pitch,roll:Math.atan2(dot3(U,f[0]),dot3(U,f[1]))};
}
// How far the wings still lean from the last journey, where somebody took over.
export function rollLeft(a){const o=own.over;if(!o)return 0;const t=(clockNow-(1-a)*STEP-o.at)/o.s;if(t>=1||t<-.1){own.over=null;return 0}return o.l*(1-S5(t))}
// A still view's axes are those of the chart where its eye stands. The more it holds the lens, the more they count.
export function tripLens(q){
 const o=own,T=trip,l=o.seen.lens,f=l.of==='place'?T.to:l.of==='start'?o.from:null,k=f?l.hold:0,x=k?mix(q.p[0],f.eye[0],k):q.p[0],z=k?mix(q.p[2],f.eye[2],k):q.p[2];
 // The sky leaves the state it has in one still view and takes on that of the other: in the jump, or evenly on the way.
 const m=T.marks,t=T.time,h=!T.way?0:m.warp===undefined?S5((t/T.took-.15)/.7):S5((t-m.warp-.2)/(m.drop-m.warp-.3)),S=sway,w=o.sway,g=T.due||!T.to.sway?null:T.to.sway;
 S.k=mix(w[0],g?1:0,h);S.of=T.to;const n=1/Math.max(1e-6,S.k);[S.roll,S.side,S.up]=[0,1,2].map(i=>mix(w[i+1],g?g[i]:0,h)*n);S.t=.5-Math.sin(Math.asin(1-2*S.k)/3);
 const own_=UNIT/hole.far,wide=2*Math.tan(l.fov*rad/2);S.grow=!k?1:Math.exp(k*Math.log(l.of==='place'?f.radius*wide/own_:o.grow));
 const p=along(q.p,fromHome(l.o,x,z),1);p[1]-=o.sit;if(q.p[1]<9000)p[1]=Math.max(p[1],surfaceAt(p[0],p[2])+1.2*(1-k));
 return {p,axes:l.axes.map(a=>fromHome(a,x,z)),fov:l.fov,shift:l.shift,frame:f,hold:l.of==='start'?k*o.held:k};
}
// How lens and craft moved last, on the chart: for camera.js, when it takes over.
export const lensGoes=()=>{const n=own.now,p=craft.p;return n?[fromHome(n.u,p[0],p[2]),fromHome(n.lw,p[0],p[2])]:[[0,0,0],[0,0,0]]};
add({name:'trip',order:-40,
 ready(){
  wake();tellMap('home',homeMap());for(const [name,i,cell] of [['coast',1,32],['round home',0,256],['round the coast',1,256]]){const c=places[i].craft;scout(name,c[0],c[2],cell,512,true)}
  for(const p of goals)if(bed(p)){const [x,,z]=bed(p);scout('',x,z,1,16,true,h=>{floors.set(p,Math.max(seaTop(x,z),h[8*16+8]));rests(p)})}
  drop(sheet);sheet=null;
  // Two journeys nobody flies: the first one asked for is thought out twice as fast then.
  if(helper)for(const b of [1,3])helper.postMessage({id:-1,start:{...goalOf(places[0]),V:[0,0,0]},goal:goalOf(places[b]),world:numbers()});
 },
 tick(dt,q){note(dt,q);const T=trip;if(!T.on)for(const k of ['work','burn','brake','charge','warp','arrive'])T[k]=T[k]<.003?0:T[k]*Math.exp(-7*dt)},
 reset(){own.now=own.over=null},
 free(){drop(sheet);sheet=null},
});

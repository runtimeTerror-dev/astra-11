// What the craft can hear around it. Two or three heights are read per frame,
// so the picture of sea and walls fills in over a quarter of a second.
import {dot3,ease,len3,mix,smooth} from '../base/maths.js';
import {UNIT} from '../base/planet.js';
import {add,each} from '../base/systems.js';
import {clamp,gl,pass,PI,surface} from '../page/observatory.js';
import {craftKit} from '../craft/craft.js';
import {feel,hurt,mouths,shape} from '../craft/state.js';
import {drive} from '../fly/drive.js';
import {controls} from '../fly/hands.js';
import {clockNow} from '../fly/sim.js';
import {craft,view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {kerr} from '../hole/kerr.js';
import {abyss} from '../hole/state.js';
import {at} from '../render/draw.js';
import {tell} from '../render/pace.js';
import {F} from '../render/targets.js';
import {tide} from '../sea/sea.js';
import {cloudDeck} from '../sky/clouds.js';
import {strikes} from '../sky/lightning.js';
import {hole,holeF} from '../sky/turn.js';
import {vents} from '../sky/vents.js';
import {sound} from './sound.js';
import {state} from '../ui/flight.js';
import {tale} from '../ui/tale.js';
import {askFor,groundAt,wetAt} from '../world/ground.js';
import {world} from '../world/home.js';
import {FINEST,land,landVars,LAYERS} from '../world/land.js';
import {lavaAt} from '../world/lava.js';

// drive: the four engines (fly/drive.js). ground: its height, for the echo. near: what goes on sounding at a place, filled by the systems anew in every frame, as are ash, spray,
// stones, rough (0 to 1), wind (m/s) and temp (K, the air). ear: lens and craft where they stand, axes right, up, ahead. mood and scene are for a system that
// wants to lead the music. press: Pa on the nose.
const still={on:false,charge:0,warp:0,brake:0,phase:''},none=()=>({p:[0,0,0],v:[0,0,0],axes:[[1,0,0],[0,1,0],[0,0,1]]});
export const heard={drive,ground:(x,z)=>groundAt(x,z),near:[],ear:none(),craft:none(),trip:still,mach:0,press:0,ash:0,spray:0,stones:0,rough:0,wind:0,temp:0,whole:1,mood:null,scene:'',speed:0,along:0,climb:0,accel:0,thrust:0,boost:0,throttle:0,lift:0,brake:0,hover:1,agl:3,alt:3,rho:1,space:0,yawRate:0,bank:0,drift:0,slip:0,
 energy:100,hot:false,heat:0,ahead:99,hull:0,touch:0,down:false,seat:0,sea:0,ice:0,lava:0,lavaPan:0,roar:0,roarPan:0,roarPace:0,rock:0,storm:0,hole:0,holeUp:0,holeNear:0,power:1,dist:13.5,
 // Near the hole: see hearDeep. r, h, outer, last, own and hold as in hole/kerr.js and hole/abyss.js, the damage as in craft/hurt.js, the shaking as in feel.
 deep:{on:false,dead:false,gone:false,seat:0,r:9,h:0,outer:.276,last:.112,own:0,slow:1,shift:1,fold:9,ring:[12.7,8.2],hold:0,to:0,
  rho:0,rough:0,ahead:0,eta:.2,wind:0,wx:0,ram:0,burn:0,field:0,pull:0,plasma:0,gust:0,buzz:0,limp:0,jolt:0,heave:0,
  shield:1,frame:1,whole:1,electric:1,volts:1,air:1,engine:[1,1,1,1],fire:0,firePan:0,light:0,loose:[null,null,null,null,null]}};
// In space speed grows a thousandfold. The ear gets a scale that ends.
const told=v=>v<1500?v:1500+700*(1-Math.exp(-(v-1500)/9e4));
// Molten ground in eight directions, read from the land itself.
export const listenShape=()=>`uniform sampler2DArray soil;uniform vec4 tiles[${LAYERS}],landAt;
void main(){
 float a=(gl_FragCoord.x-.5)*${(Math.PI/4).toFixed(7)},best=0.,cold=0.,d=14.;vec2 way=vec2(sin(a),cos(a));
 for(int i=0;i<9;i++){
  float l=clamp(ceil(log2(d*.22/${FINEST})),landAt.x,landAt.y);vec4 t=tiles[int(mod(l,${LAYERS}.))];
  vec4 s=textureLod(soil,vec3(t.xy+way*d*t.z,mod(l,${LAYERS}.)),0.);
  best=max(best,smoothstep(.45,.8,s.r)*exp(-d/330.));cold+=smoothstep(.5,.9,s.a)/9.;d*=1.8;
 }
 frag=vec4(best,cold,0.,1.);
}`;
// The clouds leave the sky open over the valley and over Last Light, as in opening().
const openAt=(x,z)=>{let far=1e9;for(const [X,Z] of [[0,0],[240000,22000]]){const n=z-Z;far=Math.min(far,n>0?Math.hypot((x-X)/(1+n/22000),.28*n):Math.hypot(x-X,n))}return 1-smooth(9000,21000,far)};
export const ears={cold:0,fire:new Float32Array(8),frame:0,at:null,turn:0,wet:new Float32Array(8),wall:[0,0],was:[0,0],wide:[0,0],roar:0,roarPan:0,roarPace:0,list:[],passed:0,airborne:false,mach:false,hot:false,edge:0,told:-9,clock:0};
// ---- Near the hole ----
const deepEar={frame:0,turn:0};
// A direction in the craft's axes as the lens has it: right, up, ahead.
const toLens=(v,q)=>{const w=[0,1,2].map(i=>v[0]*q.axes[0][i]+v[1]*q.axes[1][i]+v[2]*q.axes[2][i]);return view.axes.map(a=>dot3(a,w))};
// Where a spot on the craft lies for the ear, left to right and front to back. From the seat it is a direction. From behind, the craft is a stage.
function earAt(at,q){
 const k=view.seat,a=toLens([0,1,2].map(i=>at[i]-k*shape.seat[i]),q),far=len3(a)||1;
 return {pan:clamp(mix(a[0]/3.6,1.2*a[0]/(far+.4),k),-1,1),back:clamp(mix(.3+.05*a[2],.5-.5*a[2]/far,k),0,1)};
}
const pieceOf=i=>{const p=craftKit.pieces?.[i];return p?{id:i,kind:p.kind,size:p.size,mass:p.mass||10,area:p.area||.1}:null};
// What the ear is told while the hole is near: the place, the wind, the damage and the shaking.
function hearDeep(dt,q){
 const A=abyss,d=heard.deep,e=deepEar,H=hurt,P=craftKit.posed;
 d.away=typeof tale==='object'&&!!tale.away;d.on=A.on||d.away;d.dead=H.dead;d.light=F.flash?Math.max(...F.flash):0;if(!A.on||!A.S||!A.frame)return;
 // Behind the horizon there is only one way. Past the singularity of a hole without spin the numbers run off.
 const back=A.gone&&d.gone&&A.own>=d.own&&!(A.r<=d.r),r=back?d.r:A.r;
 d.seat=view.seat;d.gone=A.gone;d.r=r;d.h=A.h;d.outer=kerr.outer;d.last=kerr.end;d.own=A.own;if(!back)d.slow=A.slow;d.hold=Math.min(99,A.hold);d.to=dot3(view.axes[0],holeF);
 const w=A.wind,g=A.gas,G=g.ahead;d.wind=w.speed;d.wx=w.speed>1e-4?toLens(w.v,q)[0]/w.speed:0;d.rho=g.rho;d.rough=g.rough;
 let most=g.rho,when=0;if(G)for(let i=0;i<G.length;i++){const v=G[i];if(v>most){most=v;when=(i+.5)/G.length*.4}}d.ahead=most;d.eta=when;
 d.ram=A.load.ram;d.burn=A.load.burn;d.field=A.load.field;d.pull=A.pull;
 d.plasma=feel.plasma;d.gust=feel.gust;d.buzz=feel.field;d.limp=feel.engine;d.jolt=feel.frame;d.heave=feel.tide;
 d.shield=H.shield;d.frame=H.frame;d.whole=H.whole;d.electric=H.electric;d.volts=H.volts??1;d.air=H.cabin??1;for(let i=0;i<4;i++)d.engine[i]=H.engines[i];
 if(e.frame++%8)return;
 // Light from far behind, as it arrives here. Whatever comes from outside has its pitch. It is seen until the very end, but nobody hears it then.
 const l=len3(A.S.p);d.shift=kerr.ray(A.S,A.S.p.map(v=>v/l),A.frame).seen;if(!(d.shift>0))d.shift=1;
 // The two slowest notes of the hole itself, after the fits of Berti, Cardoso and Will, and the time in which a signal from its edge fades to a third.
 const j=Math.max(1e-3,1-Math.abs(kerr.a)/kerr.m),K=kerr.outer,k=kerr.inner;d.ring[0]=2*PI*kerr.m*A.unit/(1.5251-1.1568*j**.1292);d.ring[1]=2*PI*kerr.m*A.unit/(1.8956-1.3043*j**.1818);d.fold=2*(K*K+kerr.a**2)/(K-k)*A.unit;
 // The loosest pieces, and how much of the craft is on fire.
 const L=[];let glow=0,left=0;for(let i=0;i<P.length;i++){const p=H.parts[i];if(!p||!p.on)continue;left++;if(p.heat>1500)glow+=Math.min(1,(p.heat-1500)/900);if(p.loose>.18){let n=L.length;while(n>0&&H.parts[L[n-1]].loose<p.loose)n--;if(n<5){L.splice(n,0,i);if(L.length>5)L.pop()}}}
 for(let n=0;n<5;n++){const i=L[n];if(i===undefined){d.loose[n]=null;continue}const o=d.loose[n]?.piece.id===i?d.loose[n]:{piece:pieceOf(i)},p=P[i],a=earAt(p.at,q);o.k=H.parts[i].loose;o.pan=a.pan;o.back=a.back;o.near=p.kind==='cabin'||p.kind==='glass';o.big=clamp(.3+.12*Math.log(Math.max(1,p.mass)),.3,1.1);d.loose[n]=o}
 let ill=0,side=0;for(let i=0;i<4;i++){const x=(1-H.engines[i])*(H.engines[i]>0?.38:.6);ill+=x;side+=x*earAt(mouths.at[i],q).pan}
 d.fire=clamp(.55*ill*(.25+.75*smooth(.02,.5,d.burn+A.used))+1.6*glow/Math.max(1,left),0,1);d.firePan=ill>.01?side/ill:0;
}
// What happens to the craft near the hole, as it happens.
export function deepEvent(e,q){
 const P=craftKit.posed,A=abyss,o={type:e.type,force:e.force??.5,pan:0,back:.3,i:e.i,up:e.up};
 switch(e.type){
  case 'impact':case 'crack':Object.assign(o,earAt(e.at||[0,0,0],q));break;
  case 'arc':{const a=P[e.from]?.at||[0,0,0],b=P[e.to]?.at||a;Object.assign(o,earAt(a,q));o.to=earAt(b,q).pan;break}
  case 'break':case 'tear':{
   const p=o.piece=pieceOf(e.part);if(!p)return;const w=A.wind,k=w.speed>1e-4?Math.min(1,3*A.gas.rho)*Math.min(1,2*w.speed)/w.speed:0;Object.assign(o,earAt(e.at||P[e.part].at,q));
   o.mass=(hurt.bodies[e.body]?.parts||[e.part]).reduce((s,i)=>s+(P[i]?.mass||0),0);o.way=toLens(w.v,q).map(x=>x*k);o.gas=e.type==='tear'?0:A.gas.rho*Math.min(1,2*w.speed);o.hot=smooth(900,2400,hurt.parts[e.part]?.heat||290);o.near=p.kind==='cabin'||p.kind==='glass';break}
  case 'engineOut':case 'engineOn':case 'cough':Object.assign(o,earAt(mouths.at[e.i],q));break;
  // Inside, the picture takes its time until everything is white. That is when the sound has to be there.
  case 'end':o.inside=A.gone;o.wait=A.gone&&typeof tale==='object'&&tale.stage==='last';break;
  case 'shield':case 'burnt':case 'short':case 'horizon':case 'far':break;
  default:return;
 }
 sound.event('deep',o);
}
export function hear(dt,q){
 const c=craft,h=heard,e=ears,I=controls(),y=c.p[1],sy=Math.sin(c.yaw),cy=Math.cos(c.yaw),mute=sound.why();e.clock+=dt;if(mute)tell(mute);
 h.speed=told(c.speed);h.along=c.along<0?c.along:told(c.along);h.climb=clamp(c.climb,-1500,1500);h.accel=c.accel;h.thrust=c.thrust;h.boost=c.boost;h.over=c.over;h.punch=c.punch;h.left=c.energy/100;h.lasts=c.lasts;h.burst=c.burst.phase;h.bare=!!F.bare;h.throttle=I.go;h.lift=I.lift?1:0;h.brake=c.brake;h.hover=c.hover;h.agl=c.agl;h.alt=y;h.rho=c.rho;h.space=F.space||0;
 h.yawRate=c.yawRate;h.bank=c.bank;h.drift=c.drift;h.slip=c.slip;h.energy=c.energy;h.heat=abyss.on?.4*c.heat:c.heat;h.ahead=c.ahead;h.hull=c.hull;h.down=c.down>0;h.seat=view.seat;
 // How awake the engine is, and how far the lens stands from the craft as it is drawn.
 h.engines=hurt.engines;h.power=c.power;h.dist=Math.hypot(view.p[0]-q.p[0],view.p[1]-q.p[1],view.p[2]-q.p[2]);
 // Sea: how much of the ground around lies under water.
 const k=e.turn++&7,far=70+60*(e.turn>>3&3),a=k*PI/4;e.wet[k]=c.agl<700&&wetAt(c.p[0]+far*Math.cos(a),c.p[2]+far*Math.sin(a),.5)?1:0;
 let wet=0;for(let i=0;i<8;i++)wet+=e.wet[i];h.sea+=(wet/8*(1-smooth(.2,.7,tide.ice))-h.sea)*ease(2,dt);
 // Walls: ground that stands higher than the craft, close on either side. One that appears at speed goes by with a rush.
 let near=0;
 for(let i=0;i<2;i++){
  const s=i?1:-1,up=c.agl<400?Math.max(groundAt(c.p[0]+s*24*cy,c.p[2]-s*24*sy),y+.8*(groundAt(c.p[0]+s*52*cy,c.p[2]-s*52*sy)-y))-y:-99,w=smooth(1,16,up);
  if(w>.45&&e.was[i]<.3&&c.speed>45&&e.clock-e.passed>.5){e.passed=e.clock;sound.event('pass',{pan:s*.85,size:clamp(up*2,8,140),speed:c.speed,near:1})}
  e.was[i]+=(w-e.was[i])*ease(w>e.was[i]?9:3,dt);
  // A canyon is wide. Its echo comes from walls a hundred metres off as well.
  const rise=c.agl<400?smooth(.15,.8,(groundAt(c.p[0]+s*110*cy,c.p[2]-s*110*sy)-y)/110):0;e.wide[i]+=(rise-e.wide[i])*ease(3,dt);near+=.6*Math.max(e.was[i],.8*e.wide[i]);
 }
 if(e.turn%14===3)hearVents();
 h.touch=c.touch?1:0;hearFire(h,dt);passArches();
 h.rock=Math.min(1,near);h.ice+=(e.cold*Math.exp(-c.agl/500)*.8-h.ice)*ease(2,dt);h.storm=Math.exp(-(((y-3300)/1300)**2))*.85*(1-openAt(c.p[0],c.p[2]));
 if(y<2e4)strikes(clockNow%4096,cloudDeck.gale,c.p,(p,age)=>{if(Math.hypot(p[0]-c.p[0],p[2]-c.p[2])<16e3)sound.event('thunder',{p,age})});
 const f=view.axes[2];h.hole=smooth(.35,.97,dot3(f,holeF));h.holeUp=holeF[1];h.holeNear=1-smooth(2.3*UNIT,3.1*UNIT,hole.far);
 hearDeep(dt,q);
 // Edges of the state that the simulation does not announce.
 if(c.speed>343&&c.rho>.2){if(!e.mach){e.mach=true;sound.event('boom')}}else if(c.speed<310)e.mach=false;
 if(c.edge&&!e.edge&&e.clock-e.told>5){e.told=e.clock;sound.event('notice')}e.edge=c.edge;
 if(!e.airborne&&c.agl>9&&c.climb>4){e.airborne=true;sound.event('lift')}else if(e.airborne&&c.agl<4.5&&!h.down){e.airborne=false;sound.event('land',{speed:clamp(-c.climb,1,14)})}
 h.drive=drive;h.trip=trip.on?trip:still;h.mach=c.speed/340;h.press=.6*c.rho*c.speed*c.speed;h.whole=hurt.whole;hearFrom(h,dt,q);
 h.near.length=0;h.ash=h.spray=h.stones=h.rough=h.wind=h.temp=0;h.mood=null;h.scene='';each('hear',h,dt,q);hearNear(h,dt);return h;
}
// Where lens and craft are and how they move. A cut is no movement, nor is the way of a lens that leaves a still view, goes to one or rides on a journey:
// nobody sits in it, and the world would howl.
const eye={p:null};
function hearFrom(h,dt,q){
 const E=h.ear,C=h.craft,p=view.p,was=eye.p??=[...p],jump=dt>0?Math.hypot(p[0]-was[0],p[1]-was[1],p[2]-was[2])/dt:0,cut=trip.on||!!view.frame||!!view.slip||!(jump<3*craft.speed+300),k=ease(14,dt);
 for(let i=0;i<3;i++){const v=cut||!(dt>0)?craft.v[i]:(p[i]-was[i])/dt;E.v[i]=cut?v:E.v[i]+(v-E.v[i])*k;was[i]=E.p[i]=p[i];C.p[i]=q.p[i];C.v[i]=craft.v[i]}E.axes=view.axes;C.axes=q.axes;
}
// What the world does not say by itself is taken from what is known: surf where land and water meet, lava where it glows, columns and steam from the vents.
const mine={surf:[0,1].map(i=>({id:'own surf '+i,cue:'surf',p:[0,0,0],v:[0,0,0],size:1,level:0,on:false})),lava:{id:'own lava',cue:'lava',p:[0,0,0],v:[0,0,0],size:1,level:0,on:false}};
function settle(o,x,y,z,level,dt){const k=o.on?ease(1.2,dt):1;o.p[0]+=(x-o.p[0])*k;o.p[1]+=(y-o.p[1])*k;o.p[2]+=(z-o.p[2])*k;o.level+=(level-o.level)*k;o.on=level>.01}
function hearNear(h,dt){
 const e=ears,p=craft.p,L=h.near;let surf=false,lava=false,vent=false;for(const n of L){if(n.cue==='surf')surf=true;else if(n.cue==='lava')lava=true;else if(n.cue==='column'||n.cue==='vent_hot')vent=true}
 if(!surf&&h.sea>.02&&h.sea<.98){
  let n=0;for(let i=0;i<8&&n<2;i++)if(e.wet[i]!==e.wet[i+1&7]){const a=(i+.5)*PI/4,o=mine.surf[n++];settle(o,p[0]+150*Math.cos(a),0,p[2]+150*Math.sin(a),Math.min(1,h.sea*4)*(n>1?.7:1),dt);L.push(o)}for(;n<2;n++)mine.surf[n].on=false;
 }else for(const o of mine.surf)o.on=false;
 if(!lava&&h.lava>.03){
  let k=0;for(let i=1;i<8;i++)if(e.fire[i]>e.fire[k])k=i;const d=clamp(-330*Math.log(Math.max(.02,e.fire[k])),14,900),a=k*PI/4,o=mine.lava;settle(o,p[0]+d*Math.sin(a),p[1]-craft.agl,p[2]+d*Math.cos(a),1,dt);if(o.on)L.push(o)}else mine.lava.on=false;
 if(!vent)for(const v of e.list)L.push(v);
}
// What happens to the machinery, on the journey and in the world. What also has a line on the screen or a jolt for the lens is said by ui/flight.js.
const SAID=new Set('crank ignite quiet flameout relight arm burner white surge barrel wings wingsLocked reverse puff tremor hiss gather leap drop breaker crash debris repair splash skim ice bubble crust throw eruption bomb slide bolt gustfront'.split(' '));
// What the craft strikes decides what a crash sounds like.
const struck=([x,,z])=>wetAt(x,z)?tide.ice>.5?'ice':'sea':lavaAt(x,z).melt>.5?'lava':'rock';
// While it loads the great moments are flown for the card alone (ui/flight.js): nobody hears them.
add({name:'sound',event(e){if(state!=='load'&&SAID.has(e.type))sound.event(e.type,e.type==='crash'?{...e,on:e.air?'air':struck(e.at)}:e)},ready:()=>sound.prepare()});
// Volcanoes and vents roar from where they stand, the great ones over kilometres. One that smokes all the time lies far below one that breaks out.
const PLUME=.35;
function hearVents(){
 const e=ears,p=craft.p,x=view.axes[0];let all=0,side=0,go=0;
 const near=[];
 for(const v of vents(12000)){
  const d=v.p.map((q,i)=>q-p[i]),far=Math.hypot(...d),w=Math.min(1,v.size/90)**.6*Math.exp(-far/(300+9*v.size));
  const ash=v.kind==='ash',reach=(ash?4:.7)*v.size,l=20*Math.log10(reach/Math.max(far,reach))+(ash?-19:-22);if(l>-62)near.push({l,v,reach,ash});if(far>6000+9*v.size)continue;
  all+=w;side+=w*dot3(d,x)/Math.max(1,far);go+=w*dot3(d,craft.v)/Math.max(1,far);
 }
 near.sort((a,b)=>b.l-a.l);near.length=Math.min(4,near.length);e.list=near.map(({v,reach,ash})=>({id:'vent '+Math.round(v.p[0])+' '+Math.round(v.p[2]),cue:ash?'column':'vent_hot',p:v.p,v:[0,0,0],size:Math.max(2,reach),level:ash?PLUME:1}));
 e.roar=Math.min(1,all);e.roarPan=all>.01?side/all:0;e.roarPace=all>.01?go/all/340:0;
}
function hearFire(h,dt){
 const e=ears,c=craft;
 if(F.P.listen&&e.frame++%14===0&&c.agl<1500&&c.p[1]<9000){
  e.near??=surface(8,1,gl.RGBA32F);const v=landVars(c.p),p=F.P.listen;
  gl.useProgram(p);gl.uniform4fv(at(p,'tiles'),v.tiles);pass(p,e.near,{soil:land.soil},{landAt:v.landAt});
  askFor(e.near.f,8,1,d=>{e.cold=0;for(let i=0;i<8;i++){e.fire[i]=d[4*i];e.cold+=d[4*i+1]/8}});
 }
 let most=0,side=0,all=0;
 for(let i=0;i<8;i++){const a=i*PI/4,f=e.fire[i];most=Math.max(most,f);all+=f;side+=f*(Math.sin(a)*view.axes[0][0]+Math.cos(a)*view.axes[0][2])}
 const k=ease(2.5,dt);h.lava+=(clamp(.75*most+.12*all,0,1)*Math.exp(-Math.max(0,c.agl-20)/260)-h.lava)*k;h.lavaPan+=((all>.01?side/all:0)-h.lavaPan)*k;
 // Bubbling is for what lies below. A volcano has a voice of its own, and it carries.
 h.roar+=(e.roar-h.roar)*k;h.roarPan+=(e.roarPan-h.roarPan)*k;h.roarPace+=(e.roarPace-h.roarPace)*k;
}
// An arch, or anything else that spans the way, goes over with a rush.
function passArches(){
 const e=ears,p=craft.p,was=e.at;e.at=[...p];if(!was||craft.speed<35||p[1]>400)return;
 for(const a of world.arches){
  const s=q=>(q[0]-a.mid[0])*a.across[0]+(q[2]-a.mid[2])*a.across[2],i=s(was),o=s(p);if(i*o>0||i===o||Math.abs(i-o)>400)continue;
  const l=(p[0]-a.mid[0])*a.across[2]-(p[2]-a.mid[2])*a.across[0];if(Math.abs(l)>a.reach+30||p[1]>a.top+50)continue;
  sound.event('pass',{pan:0,size:clamp(a.top,30,140),speed:craft.speed,near:p[1]<a.top?1:.6});
 }
}

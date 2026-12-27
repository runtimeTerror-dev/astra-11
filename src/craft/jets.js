// The streams of the engines in the flight: where they are, what they light up, and when they are drawn. What they look like is
// in jets.glsl.js, the numbers behind it in streams.js.
import {along,dot3,ease,mix,smooth,unit} from '../base/maths.js';
import {asPicture} from '../base/assets.js';
import {level,part} from '../base/detail.js';
import {add} from '../base/systems.js';
import {full,gl,list} from '../page/observatory.js';
import {newFlow} from './flow.js';
import {filled,hulls,layStreams} from './laid.js';
import {jetJobs} from './jets.glsl.js';
import {engineGone} from './hurt.js';
import {mouths} from './state.js';
import {gasFrom,noStream,streamAt,streams} from './streams.js';
import {whiteFire} from './white.js';
import {drive} from '../fly/drive.js';
import {news} from '../fly/machine.js';
import {clockNow} from '../fly/sim.js';
import {craft,view} from '../fly/state.js';
import {abyss} from '../hole/state.js';
import {aura,auraWanted,drawAura} from '../render/aura.js';
import {give} from '../render/draw.js';
import {burst} from '../render/grains.js';
import {lamp} from '../render/lamps.js';
import {iris} from '../render/resolve.js';
import {F} from '../render/targets.js';
import {vapour,vapourWay} from '../sky/vapour.js';

const FINE=[.5,.75,1,1.4]; // steps through a stream
part('jets','Exhaust');
export const jets={hold:null,any:false,flow:null,lamp:1,haze:.4,bright:1,round:0,points:0}; // hold: tests set numbers of the drive with it, {push:1,burn:1}. lamp: how much they light, haze: how much of the burner's light glows in the haze, bright: how much light a free stream has at its root, round: how bright the gas of the disk is on all sides, points: how many points of the picture are marched for them
const last={axes:null,turn:[0,0],side:[0,0]},SWEPT=1/(2*140);  // the gas is seen to leave at 140 m/s, so much it stays behind in a turn
const E={push:0,burn:0,idle:0,open:0,wide:0,hot:0,sick:0,fire:0,age:9,stands:0,over:0,wind:0,left:1,disk:[0,0,0,0]},beat=[0,1.7,3.1,4.4];
function place(q,dt){
 const D=drive,[X,Y,Z]=q.axes,put=v=>[0,1,2].map(k=>X[k]*v[0]+Y[k]*v[1]+Z[k]*v[2]);
 // How fast the nose swings, right and up: the stream is left behind.
 if(last.axes&&dt>0){const z=last.axes[2],a=dot3(Z,last.axes[0])/dt,b=dot3(Z,last.axes[1])/dt;if(Math.abs(a)+Math.abs(b)<12){last.turn[0]+=(a-last.turn[0])*ease(9,dt);last.turn[1]+=(b-last.turn[1])*ease(9,dt)}}
 last.axes=q.axes.map(a=>[...a]);
 for(let i=0;i<4;i++){D.at[i]=along(q.p,put(mouths.at[i]),1);D.way[i]=unit(put(mouths.way[i]))}
 D.wide=mouths.wide;
}
function fill(c,dt){
 const D=drive,S=streams,H=S.white,air=Math.max(0,Math.min(1,craft.rho??1)),[X,Y,Z]=last.axes,glow=abyss.gas.glow,low=smooth(2,26,craft.agl??99),h2=(Math.max(0,craft.agl??99)+.5)**2;jets.any=false;let flash=0,held=0; // low, h2: ground that is near would be a white wall in this light, so there is a ceiling to it
 // Deep in the gas of the disk the whole sky is as bright as a flame. Theirs is raised with it, or thrust could not be seen there.
 jets.round+=((abyss.on&&glow?Math.min(6,.25*glow[0]+.65*glow[1]+.10*glow[2]):0)-jets.round)*ease(2,dt);const R=jets.round,bright=jets.bright*(1+3.2*R/(1+.55*R)),seen_=iris.gain*jets.bright/(bright*(1+3*R)); // and what is faint is lost before it
 const top=glow?Math.max(1e-6,glow[0],glow[1],glow[2]):1;for(let k=0;k<3;k++)E.disk[k]=glow?glow[k]/top:0;E.disk[3]=bright-1;
 // The wind of the disk blows them aside, the more the thicker its gas is.
 for(let j=0;j<2;j++)last.side[j]+=((abyss.on?.0045*Math.min(1,abyss.gas.rho||0)*abyss.wind.v[j]:0)-last.side[j])*ease(4,dt);
 const bow=[0,1,2].map(k=>(-X[k]*last.turn[0]-Y[k]*last.turn[1])*SWEPT+X[k]*last.side[0]+Y[k]*last.side[1]);
 for(let i=0;i<4;i++){
  E.push=D.push[i];E.burn=D.burn[i];E.idle=D.lit[i]*Math.max(0,Math.min(1,(D.rpm[i]-.25)/.3));E.open=D.open[i];E.wide=D.wide;E.hot=D.hot[i];E.sick=D.sick[i];E.fire=S.fire[i];E.age=S.age[i];E.over=H.amount[i];E.wind=H.wind*(1-Math.min(1,H.amount[i]));E.left=D.left;E.gain=seen_;E.bright=bright;
  // As long as little is asked of it a small blue flame stands in the mouth and trembles with the shaft.
  beat[i]=(beat[i]+dt*(30+64*D.rpm[i]))%6283.1853;E.stands=E.idle*(1-.55*Math.min(1,E.push*1.6))*(1-Math.min(1,2*E.burn))*(1+.13*Math.sin(beat[i])+.10*Math.sin(beat[i]*.37+i)+.09*Math.sin(beat[i]*1.71+2*i));
  const g=gasFrom(i,E,air,dt,clockNow),on=!craft.down&&!engineGone(i),at=D.at[i],z=D.way[i];if(!on){noStream(i);continue}
  streamAt(i,i,g,along(at,c.eye,-1),z,Y,bow,D.wide,mouths.lined);jets.any=true;
  // What they light up: the ground, the hull, smoke. A flame that has just caught jumps, and a burner lights with a flash.
  const t=clockNow+3.7*i,jump=.35+1.3*Math.abs(Math.sin(t*37)*Math.sin(t*61+1)),W=Math.min(1.3,E.over)*(H.off[i]?Math.max(0,1-H.end[i]/50):1),white_=Math.min(1,1.5*W),k0=(6*E.push*E.push+.04*E.idle+.30*E.stands+150*E.burn*(1+1.5*S.kick[i])*(1-.45*E.wind)*(1-.5*white_)+95*mix(.45,1,low)*W+250*mix(.30,1,low)*H.flash[i])*(1+.1*Math.sin(t*83)*Math.sin(t*47))*mix(.45,1,Math.sqrt(air)),k=mix(k0,Math.min(k0,.30*(h2+64)*(1+1.2*H.flash[i])),white_),f=19*S.fire[i]*jump,late=smooth(.12,.5,S.age[i]),w=jets.lamp,ring=H.off[i]&&Math.abs(H.ring[i])<.6?(H.ring[i]<0?2:9)*Math.exp(-Math.abs(H.ring[i])/.13):0,len=g.L*(1-.55*white_);flash+=.25*H.flash[i]*Math.min(1,E.over)*mix(.5,1,Math.sqrt(air))*mix(.22,1,low);held+=.25*W*(1+.30*Math.sin(t*71)*Math.sin(t*23+i));
  // The burner's stands far behind the hull, or the tail would be white before the ground shows anything of it.
  if(k+f>.05)lamp(along(at,z,.7+len*mix(.08,.35-.1*white_,E.burn)+1.3*S.fire[i]),[w*(k*mix(.48,.84,white_)+f*(1-.8*late)+ring),w*(k*mix(.66,.94,white_)+f*(.46-.1*late)+.42*ring),w*(k*1.06+f*(.10+.5*late)+.10*ring)],mix(1.5,8,E.burn)+1.1*Math.min(1,S.fire[i]),110+400*E.burn+130*W+40*Math.min(1,f),along(at,z,g.L*mix(.30,.75,E.burn)),mix(1,jets.haze,E.burn));
 }
 // The blow itself: one light behind all four mouths that strikes the tail, the wings and whatever stands beside.
 // Who sits in front sees it on the frame and in the glass as long as it burns, and in space the tail stands out in it: the streams' own lamps lie
 // too far behind for that.
 const bare=1-Math.sqrt(air),more=Math.max(view.seat,.32*bare);if(flash+held*more>.01){const k=Math.min(300*flash*(1-.45*bare)+130*held*more*(1-Math.min(1,flash)),.9*(h2+5.8)+60*view.seat)*jets.lamp,at=[0,1,2].map(j=>.25*(D.at[0][j]+D.at[1][j]+D.at[2][j]+D.at[3][j])-5.5*Z[j]);lamp(at,[k*.86,k*.95,k*1.06],2.4,flash>.01?420:30,null,flash>.01?.6:0)}
 S.n=4+reverse(c,dt,air,bow);
}
// Thrust against the way: two short streams out of the sides of each mouth, forward and outward, away from the hull.
const OUT=[[-1,1],[1,1],[-1,-1],[1,-1]],SIDES=[.30,1.25]; // angles from level
function reverse(c,dt,air,bow){
 const D=drive,[X,Y,Z]=last.axes;let most=0,sum=0;for(let i=0;i<4;i++){most=Math.max(most,D.back[i]);sum+=.25*D.back[i]}
 if(craft.down||most<.015){for(let j=4;j<12;j++)noStream(j);return 0}
 Object.assign(E,{over:0,wind:0,push:.92*Math.sqrt(sum),burn:0,idle:0,open:.35,wide:D.wide*.80,hot:900,sick:0,fire:0,age:9,free:1,open_:.42,stands:0,much:Math.min(1,most*1.4)*(6+5*(1-air))});const g=gasFrom(4,E,air,dt,clockNow),w=jets.lamp;E.free=E.open_=E.much=undefined; // held by nothing, it opens at once
 for(let i=0;i<4;i++){
  const z=D.way[i],b=D.back[i];
  for(let s=0;s<2;s++){
   const x=OUT[i][0]*Math.cos(SIDES[s]),y=OUT[i][1]*Math.sin(SIDES[s]),o=[0,1,2].map(k=>X[k]*x+Y[k]*y),way=unit([0,1,2].map(k=>o[k]*.80-z[k]*.62)),at=along(along(D.at[i],o,D.wide*.92),z,-.22);
   if(b>.015)streamAt(4+2*i+s,4,g,along(at,c.eye,-1),way,o,bow,0,true,Math.min(1,b*1.4)*(6+5*(1-air)));else noStream(4+2*i+s);
   if(s===0&&b>.03){const k=9*b*b*w;lamp(along(at,way,.5),[k*.42,k*.66,k*1.08],1.2,90,along(at,way,g.L*.5))}
  }
 }
 return 8;
}
// Fuel catches: sparks that jump off the ground, a cough of soot.
function catches(i,force){
 const S=streams,D=drive,p=D.at[i],way=D.way[i],v=craft.v;S.fire[i]=force;S.age[i]=0;
 burst('spark',46*force,{p,v,way,spread:.16,fast:[4,26],r:.28,shape:'disk',axis:way,size:[.004,.011],life:[.4,1.7],heat:[.55,1]});
 burst('smoke',7*force,{p:along(p,way,.6),v,way,spread:.10,fast:[5,15],jitter:.6,r:.25,size:[.22,.42],life:[.7,1.7],cover:.34,tint:[.034,.031,.030],vary:.3});
 burst('flame',26*force,{p:along(p,way,.7),v,way,spread:.09,fast:[7,19],jitter:1.6,r:.22,size:[.035,.095],life:[.05,.17],heat:[.30,.62],cover:.35,tint:[.05,.04,.035],vary:.2});
}
const maps=()=>({curls:vapour.curl,flow:jets.flow.flow,depth:F.depth,where:vapourWay().plumeWay,soft:vapour.soft||vapourWay().plumeWay});
const vars=(shared,gain,shake,far=0)=>({...shared,gas:streams.gas,jet:streams.jet,jetAir:[gain,0,FINE[level('jets')],far],shake});
let large=false; // so many points are marched that the gas is drawn half as large
// The second picture of the film's chain is only filled when the frame is shown. Till then the gas may lie in it, and the glow in the haze with it.
add({name:'jets',order:-5,jobs:jetJobs,assets:['jets/cells.webp'],
 async ready(P,got){const b=await asPicture(got.get('jets/cells.webp'));jets.flow=newFlow(gl,P,give,b);b.close()},
 free(){jets.flow?.free()},
 tick(dt,q,c){
  // The gas carries the light of the burner out of the mouth and away again.
  const S=streams;for(let i=0;i<4;i++){S.fire[i]*=Math.exp(-dt*3.6);S.age[i]+=dt;S.kick[i]*=Math.exp(-dt*5);S.front[i]+=dt*130;S.end[i]+=dt*(S.off[i]?120:0)}
  for(const e of news){
   if(e.type==='ignite'||e.type==='relight')catches(e.i,1);
   if(e.type==='burner'){S.off[e.i]=!e.on;if(e.on){S.front[e.i]=.5;S.end[e.i]=-9;S.kick[e.i]=1;view.kick=Math.max(view.kick,Math.min(1.1,view.kick+.24))}else S.end[e.i]=0} // each of the four blows is felt
   if(e.type==='surge')S.fire[e.i]=Math.max(S.fire[e.i],.7*e.force);
  }
  if(jets.hold)for(const k in jets.hold)drive[k].fill(jets.hold[k]);
  // A burner that nobody announced (a restart in the middle of it, a test) has been burning for long.
  for(let i=0;i<4;i++)if(S.off[i]&&S.end[i]>60&&drive.burn[i]>.3){S.off[i]=false;S.end[i]=-9;S.front[i]=99}
  place(q,dt);whiteFire(dt,craft,jets.hold?.over>0);fill(c,dt);
 },
 before(c){
  if(jets.any&&!F.blind)jets.flow.bake(streams.gas);
  const n=jets.points=jets.any?filled(streams.jet,streams.n,c.F,[2*c.ty/F.h,1/F.w,1/F.h]):0;large=level('jets')<3&&n>(large?4.2e5:5.2e5);aura.along=large&&auraWanted(c);
 },
 glow(c,e){if(e.flip&&jets.any)layStreams(gl,F.P,give,maps(),vars(e.shared,1,[0,0,1/F.iw,1/F.ih]),streams.n,null,null,true)},
 bend(c,e){if(jets.any&&(craft.rho??1)>.02)hulls(gl,F.P.jetHaze,give,maps(),vars({...e.shared,aim:c.aim},1,[0,0,1/F.bend.w,1/F.bend.h],1.1),streams.n)},
 after(c,e){if(jets.any)layStreams(gl,F.P,give,maps(),vars(e.shared,iris.gain,[e.jitter?.[0]||0,e.jitter?.[1]||0,1/F.w,1/F.h]),streams.n,full,large?list[1]:null,false,aura.along?h=>drawAura(e,h.w,h.h,true):null)},
});

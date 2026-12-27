// Places, and the way between them. Every still view of the simulation is
// a spot in the same space. `eye` is where that view was taken from, `turn` how
// it looks (heading, pitch and roll), `lens` its field of view and vertical shift.
// A trip ends at `craft`, or at `rest` where the craft would be lost to the eye there. The still view of the coast has a craft of its own, before the
// bright sky. Ours takes its place and its size: `hangs` says where in the picture, and how many metres off. A damaged one comes down to `low` instead.
import {along,axes,cross3,dot3,len3,skyWrap,unit,wrapPi} from '../base/maths.js';
import {NOX_Z,RP,SLANT,toHome} from '../base/planet.js';
import {lensYaw,PI,rad,transitYaw,views} from '../page/observatory.js';
import {bearing,lean,lookout,setTilt,spotAt} from './space.js';
import {craft,START} from './state.js';
import {besides,hole,holeF,holeR,holeU,sway,turnSky} from '../sky/turn.js';

export const places=[
 {name:'Nox Valley',view:12,note:'The frozen lake under the hole',eye:[0,55,NOX_Z],turn:[0,0],lens:[56.25,-.37],craft:[...START],rest:[45,3.2,-5385],heading:0},
 {name:'Last Light',view:0,note:'The volcanic coast east of Nox Valley',eye:[240000,51,22000],turn:[0,0],lens:[48.4,-.47],hangs:[.509,.386,95],low:[240000,8.2,22270]},
 {name:'Low Orbit',view:1,note:'260 km up, over the great cyclone',eye:[-27440,260310,-375470],turn:[.39,-49.72,-7.38],lens:[20,0]},
 {name:'Eye of the Storm',view:8,note:'Looking down on the great cyclone',eye:[-70970,262990,-384110],turn:[11.91,-53.95,-8.05],lens:[20,0]},
 {name:'Crescent',view:7,note:'Nox from its night side, against the disk',behind:8.7},
 {name:'Deep Space',view:2,note:'The hole alone, 250 km over Nox'},
 {name:'Black Hole',view:11,note:'The closest of the still views'},
 {name:'Wide Angle',view:3,note:'The whole disk'},
 {name:'Einstein Ring',view:9,note:'A galaxy behind the hole, bent into a ring'},
 {name:'Disk Plane',view:5,note:'Level with the disk, edge on'},
 {name:'Polar View',view:6,note:'High over the pole of the disk'},
 {name:'Planet Transit',view:10,note:'The disk from fifteen degrees above'}
];
// What else is worth the way, down on Nox. These have no still view, and the lens stays behind the craft. The autopilot lets go at a `gate` before them, in
// slow flight. Whoever does nothing then glides on to `craft` and floats over the ground there, or hangs `over` metres above it. vent: the volcano before
// it, by its number, that breaks out soon after.
export const GLIDE={speed:32,way:128};
export const sights=[
 {name:'Ember Lake',note:'Molten rock from shore to shore',craft:[-10800,0,6300],heading:0,tip:0},
 {name:'Burning Canyon',note:'A river of lava between steep walls',craft:[21968,0,83609],heading:34*rad,tip:-.08,over:235},
 {name:'Fire Mountain',note:'The great volcano in the west. It does not sleep',craft:[-110600,0,-38000],heading:-90*rad,tip:.05,over:90,vent:2},
 {name:'Black Coast',note:'Surf against basalt cliffs',craft:[17900,0,-40680],heading:-25*rad,tip:-.05,over:32},
 {name:'Open Sea',note:'Long waves and no land in sight',craft:[139502,0,-54932],heading:0,tip:0}
];
for(const p of sights){const [x,y,z]=p.eye=p.craft;p.gate=[x-Math.sin(p.heading)*GLIDE.way,y,z-Math.cos(p.heading)*GLIDE.way]}
// The disk as it lies in the sky: its own right, its pole, and the way to it.
export function diskAxes(){const a=SLANT,c=Math.cos(a),k=Math.sin(a);return [[0,1,2].map(i=>c*holeR[i]+k*holeU[i]),[0,1,2].map(i=>c*holeU[i]-k*holeR[i]),holeF]}
const lookFrom=p=>{turnSky(p[0],p[2],p[1]);setTilt(p[1])};
// Fill in what follows from the geometry: where a view of the hole is taken
// from, and how to hold the camera so that the hole sits as in the still view.
export function survey2(){
 sway.k=0;sway.grow=1;
 for(const p of places){
  const v=views[p.view],[,pitch,yaw,roll,zoom,x=0,y=0]=v,angle=(roll+14)*rad;
  p.radius=.276*zoom; // of the hole's edge, in heights of the picture
  if(!p.turn){
   let ex=(x-.036)*16/9/.9354,ey=(y-.018)/.9354;
   if(p.behind){farShot(p,angle,pitch,zoom);continue}
   p.eye=lookout(pitch,p.view===9?lensYaw():p.view===10?transitYaw():yaw,.2951*zoom);
   lookFrom(p.eye);
   const [X,Y,F]=diskAxes(),c=Math.cos(angle),k=Math.sin(angle),R=[0,1,2].map(i=>c*X[i]-k*Y[i]),U=[0,1,2].map(i=>k*X[i]+c*Y[i]);
   const Z=unit([0,1,2].map(i=>F[i]-ex*R[i]-ey*U[i])),r=unit(along(R,Z,-dot3(R,Z)));
   p.axes=[r,cross3(Z,r),Z];p.lens=[56.25,0];p.sway=[0,0,0];p.heading=bearing(Z)[0];p.tip=bearing(Z)[1];
  }else{
   // The angles are those over the ground, also where up has begun to lean.
   lookFrom(p.eye);p.axes=axes(p.turn[0]*rad,p.turn[1]*rad,(p.turn[2]||0)*rad);
   const high=p.eye[1]>1000,[a,b]=high?bearing(p.axes[2]):[p.turn[0]*rad,0];p.heading??=a;p.tip=b;
   const t=2*Math.tan(p.lens[0]*rad/2),[R,U,Z]=p.axes,[X]=diskAxes(),[H,V]=besides(holeF),W=[0,1,2].map(i=>Z[i]+(x-.036)*16/9*t*R[i]+(y-.018-p.lens[1]/2)*t*U[i]),far=dot3(W,holeF);
   p.sway=[wrapPi(angle-Math.atan2(dot3(X,U),dot3(X,R))),dot3(W,H)/far,dot3(W,V)/far];trueSlope(p,angle,[(x-.036)*16/9,y-.018]);
  }
  if(!p.craft){const d=p.hangs?spotIn(p,...p.hangs):standOff(p);p.craft=[0,1,2].map(i=>p.eye[i]+p.axes[0][i]*d[0]+p.axes[1][i]*d[1]+p.axes[2][i]*d[2])}
 }
 // Some still views show another stretch of the gas than one sees from where they are taken.
 // `turned` says by how many degrees, `near` how far around the place that is made up for.
 for(const p of places){p.at=spotAt(...p.eye);lookFrom(p.eye);p.turned=p.view===9||p.view===10?0:skyWrap(views[p.view][2]-hole.yaw)}
 for(const p of places)p.near=.75*Math.min(...places.map(q=>q===p?1e99:len3(p.at.map((x,i)=>x-q.at[i]))));
 lookFrom(craft.p);
}
// The still views paste the hole on flat, but a lens leans things over, stretches
// them and lifts them away from the middle of its picture. Turn the sky until the
// disk has the slope of the still view, then resize and move it until the edge of
// the shadow lies where the still view has it. `at` is the hole in that picture.
const EDGE=[...Array(24).keys()].map(i=>[-.37+.93*Math.cos(i*PI/12),.05+.93*Math.sin(i*PI/12)]);
const slopeOf=([R,U,Z])=>{const [X]=diskAxes(),F=holeF,z=dot3(F,Z),k=dot3(X,Z);return Math.atan2(dot3(X,U)*z-dot3(F,U)*k,dot3(X,R)*z-dot3(F,R)*k)};
function trueSlope(p,angle,at){
 const home=[...holeF],[H,V]=besides(home),[R,U,Z]=p.axes,t=2*Math.tan(p.lens[0]*rad/2),goal=p.radius,c=Math.cos(angle),k=Math.sin(angle);
 const seen=D=>{const z=dot3(D,Z)*t;return [dot3(D,R)/z,dot3(D,U)/z+p.lens[1]/2]};
 sway.k=1;
 for(let i=0;i<9;i++){
  [sway.roll,sway.side,sway.up]=p.sway;lookFrom(p.eye);p.sway[0]=wrapPi(p.sway[0]+angle-slopeOf(p.axes));
  if(!at||i<2)continue;
  const [X,Y,F]=diskAxes(),n=EDGE.length,s=p.radius*t,mean=l=>[0,1].map(j=>l.reduce((a,q)=>a+q[j],0)/n);
  const A=EDGE.map(([a,b])=>seen(F.map((f,j)=>f+s*(a*X[j]+b*Y[j])))),B=EDGE.map(([a,b])=>[at[0]+goal*(c*a-k*b),at[1]+goal*(k*a+c*b)]),a=mean(A),b=mean(B);
  const wide=(l,m)=>l.reduce((o,q)=>o+Math.hypot(q[0]-m[0],q[1]-m[1]),0),f=seen(F),e=[f[0]+b[0]-a[0],f[1]+b[1]-a[1]-p.lens[1]/2];
  const W=Z.map((z,j)=>z+t*(e[0]*R[j]+e[1]*U[j])),far=dot3(W,home);
  p.radius*=wide(B,b)/wide(A,a);p.sway[1]=dot3(W,H)/far;p.sway[2]=dot3(W,V)/far;
 }
 sway.k=0;lookFrom(p.eye);
}
// Where the craft waits in the picture: the longer the lens, the farther off.
const standOff=p=>[-9,-9.5,24.6/Math.tan(p.lens[0]*rad/2)];
const spotIn=(p,x,y,far)=>{const t=2*Math.tan(p.lens[0]*rad/2)*far;return [(x-.5)*16/9*t,(y-.5-p.lens[1]/2)*t,far]};
export const endOf=(p,broken)=>broken&&p.low||p.gate||p.rest||p.craft;
// The crescent is taken from far behind the planet through a long lens, so that
// it hangs in front of the disk as if both were equally far. The planet stands
// where the still view has it and the hole follows by a little sway.
function farShot(p,angle,pitch,zoom){
 const a=6*rad,w=views[p.view][2]*rad,l=pitch*rad,y0=.82*Math.cos(a)-1.25*Math.sin(a),z0=-1.25*Math.cos(a)-.82*Math.sin(a);
 const px=2.3*Math.cos(w)-z0*Math.sin(w),pz=2.3*Math.sin(w)+z0*Math.cos(w),py=y0*Math.cos(l)-pz*Math.sin(l),c=Math.cos(angle),k=Math.sin(angle);
 // Around the hole until the planet stands as far to the right of it.
 let low=0,high=70;const side=yaw=>{p.eye=lookout(pitch,yaw,1/p.behind);lookFrom(p.eye);return hole.planet[0]},sign=side(30)>0?1:-1;
 for(let i=0;i<40;i++){const m=(low+high)/2;side(sign*m)<px?low=m:high=m}
 const t=2*RP/(RP+p.eye[1])/(2*.067*.276*zoom),r=.276*zoom,[X,Y]=diskAxes(),R=[0,1,2].map(i=>c*X[i]-k*Y[i]),U=[0,1,2].map(i=>k*X[i]+c*Y[i]),D=[0,-1,0];
 const Z=unit([0,1,2].map(i=>D[i]-.17*16/9*t*R[i]-.07*t*U[i])),e=unit(along(R,Z,-dot3(R,Z))),u=cross3(Z,e);
 const W=[0,1,2].map(i=>Z[i]+(.17*16/9-r*(px*c-py*k))*t*e[i]+(.07-r*(py*c+px*k))*t*u[i]),far=dot3(W,holeF),[H,V]=besides(holeF);
 p.axes=[e,u,Z];p.lens=[2*Math.atan(t/2)/rad,0];p.heading=bearing(Z)[0];p.tip=bearing(Z)[1];
 p.sway=[wrapPi(angle-Math.atan2(dot3(X,u),dot3(X,e))),dot3(W,H)/far,dot3(W,V)/far];trueSlope(p,angle);
 const d=standOff(p);p.craft=[0,1,2].map(i=>p.eye[i]+e[i]*d[0]+u[i]*d[1]+Z[i]*d[2]);
}
// Where a trip to a place ends, in the axes of home: the craft at rest there and the lens of the still view. The two are kept apart by plain
// metres of the chart, as they are drawn. High up the chart is stretched, and spotAt(eye) would be somewhere else.
export function goalOf(p,broken){
 const c=endOf(p,broken),[x,,z]=p.eye;lookFrom(c);const [,U,N]=axes(p.heading,p.tip,0).map(a=>toHome(lean(a),c[0],c[2])),P=spotAt(...c);
 if(!p.lens)return {P,N,U,speed:GLIDE.speed,lens:null};
 lookFrom(p.eye);const o=toHome(p.eye.map((v,i)=>v-c[i]),x,z);
 return {P,N,U,lens:{P:P.map((v,i)=>v+o[i]),axes:p.axes.map(a=>toHome(a,x,z)),fov:p.lens[0],shift:p.lens[1]}};
}
// Which place are we at, or closest to?
export function placeNear(p,rather){
 let best=0,least=1e99;
 const A=spotAt(...p);
 places.forEach((q,i)=>{const B=spotAt(...q.eye),d=Math.hypot(...[0,1,2].map(k=>A[k]-B[k]))/(2000+Math.min(q.eye[1],Math.max(0,p[1])));if(d<least-(q===rather?-.12:0)){least=d;best=i}});
 return best;
}

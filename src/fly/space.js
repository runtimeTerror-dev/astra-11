// One space for everything. The hole stands still, the planet hangs at its
// distance from it, and the craft can be anywhere near either. Vectors here are
// in the axes of home, from the middle of the planet, in metres.
import {along,len3,mix,smooth,unit,wrapPi} from '../base/maths.js';
import {ASIDE,fromHome,FRONT,HOLEAT,POLE,RP,toHome,UNIT} from '../base/planet.js';
import {PI,rad} from '../page/observatory.js';
import {pole,turnSky} from '../sky/turn.js';

export const FARTHEST=9*UNIT;
// The chart is an exact map of directions from the planet's middle around home.
export function spotAt(x,y,z){const l=Math.hypot(x,z),a=l/RP,k=l>1e-6?Math.sin(a)/l:1/RP,r=RP+y;return [x*k*r,Math.cos(a)*r,z*k*r]}
export function chartOf(P){
 const r=len3(P),l=Math.hypot(P[0],P[2]),a=Math.atan2(l,P[1]),k=l>1e-6?a*RP/l:0;
 return [P[0]*k,r-RP,P[2]*k];
}
// The place from which the hole is seen under the angles of a still view.
export function lookout(pitch,yaw,size){
 const p=pitch*rad,w=yaw*rad,D=UNIT/size;
 return chartOf([0,1,2].map(i=>HOLEAT[i]+D*(Math.cos(p)*(Math.cos(w)*FRONT[i]-Math.sin(w)*ASIDE[i])+Math.sin(p)*POLE[i])));
}
// Which way is up. On the planet it is the ground's own up. Far out the disk of
// the hole becomes the floor, and the change is slow enough to watch.
const tilt={k:0,m:[1,0,0,0,1,0,0,0,1]};
const leanAt=y=>smooth(Math.log(9e4),Math.log(2.6e6),Math.log(Math.max(1,y)));
// Past the planet at full speed up would turn over and back within a second. There it stays as it was farther out, and afterwards it follows slowly.
let kept=0,before=0,stays=false; // how much of that up is kept, now and one step ago
export const keepUp=()=>{kept=Math.max(kept,tilt.k);stays=true};
// step: how far between the last step and this one. Without it something is put there at once, and nothing is kept.
export function setTilt(y,step){
 if(step===undefined)kept=before=0;
 const k=tilt.k=Math.max(leanAt(y),mix(before,kept,step??1)),m=tilt.m;
 if(k<=0){m.fill(0);m[0]=m[4]=m[8]=1;return}
 const h=Math.hypot(pole[0],pole[2]),a=Math.atan2(h,pole[1])*k,s=Math.sin(a),c=Math.cos(a),ux=h>1e-6?pole[0]/h:0,uz=h>1e-6?pole[2]/h:0,o=1-c;
 // Columns: what east, up and north become.
 m[0]=1-o*ux*ux;m[1]=-s*ux;m[2]=-o*ux*uz;m[3]=s*ux;m[4]=c;m[5]=s*uz;m[6]=-o*ux*uz;m[7]=-s*uz;m[8]=1-o*uz*uz;
}
export const tiltHere=y=>{before=kept;setTilt(y,1)}; // where a step begins
export const lean=v=>{const m=tilt.m;return tilt.k?[m[0]*v[0]+m[3]*v[1]+m[6]*v[2],m[1]*v[0]+m[4]*v[1]+m[7]*v[2],m[2]*v[0]+m[5]*v[1]+m[8]*v[2]]:v};
const upright=v=>{const m=tilt.m;return tilt.k?[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]]:v};
export const pointing=(yaw,pitch)=>{const c=Math.cos(pitch);return lean([Math.sin(yaw)*c,Math.sin(pitch),Math.cos(yaw)*c])};
export const bearing=(v,near=0)=>{const u=upright(v),y=Math.atan2(u[0],u[2]);return [near+wrapPi(y-near),Math.atan2(u[1],Math.hypot(u[0],u[2]))]};
// Move over the planet and past it. Close by, level flight follows the ground.
// Far out a straight line is straight, and headings hold among the stars.
const freeAt=y=>smooth(Math.log(8e5),Math.log(2.6e6),Math.log(Math.max(1,y)));
// free: 1 for a straight line wherever it is.
export function moveOn(p,v,dt,follow,free=freeAt(p[1])){
 if(stays)stays=false;else kept=Math.max(0,kept-dt/3);
 const k=dt*RP/(RP+p[1]);
 let q=[p[0]+v[0]*k,p[1]+v[1]*dt,p[2]+v[2]*k];
 if(free>0){
  // The chart has several names for one spot. Take the one next door, or past the
  // far point of the planet the craft would be thrown right across it.
  const e=chartOf(along(spotAt(...p),toHome(v,p[0],p[2]),dt)),l=Math.max(1,Math.hypot(e[0],e[2])),turn=2*PI*RP,m=1+turn/l*Math.round(((q[0]*e[0]+q[2]*e[2])/l-l)/turn);
  e[0]*=m;e[2]*=m;q=q.map((x,i)=>mix(x,e[i],free));
 }
 const was=tilt.k,next=Math.max(leanAt(q[1]),kept);
 if(!free&&!was&&!next)return q;
 // Carry directions over to the new place, and to the new idea of up.
 const keep=follow.map(o=>pointing(o[0][o[1]],o[0][o[2]])),vectors=[v,...keep].map(d=>{
  if(!free)return d;
  const n=fromHome(toHome(d,p[0],p[2]),q[0],q[2]);return free>=1?n:[0,1,2].map(i=>mix(d[i],n[i],free));
 });
 turnSky(q[0],q[2],q[1]);setTilt(q[1],1);
 follow.forEach(([o,a,b],i)=>{const [yaw,pitch]=bearing(unit(vectors[i+1]),o[a]);o[a]=yaw;o[b]=pitch});
 const speed=len3(v),w=unit(vectors[0]);for(let i=0;i<3;i++)v[i]=w[i]*speed;
 return q;
}

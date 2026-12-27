// Where the hole and the light stand in the sky over a place.
import {cross3,dot3,len3,put3,unit} from '../base/maths.js';
import {ASIDE,fromHome,FRONT,HOLE,HOLEAT,POLE,RANGE,RP,SLANT,toHome,UNIT} from '../base/planet.js';
import {clamp,rad} from '../page/observatory.js';

export const holeF=[0,0,0],holeR=[0,0,0],holeU=[0,0,0],sunDir=[0,0,0],pole=[0,0,0];
export const hole={size:HOLE,far:RANGE,pitch:5.2,yaw:0,planet:[0,0,0]};
// The still views do not quite agree about where the hole stands and how its
// disk slopes. Inside one of them (k=1) the hole stands as it does there, and
// goes back to its true place as the camera leaves the view.
export const sway={k:0,t:0,of:null,roll:0,side:0,up:0,grow:1};
export const besides=F=>{const h=Math.hypot(F[0],F[2])||1,H=[F[2]/h,0,-F[0]/h];return [H,cross3(F,H)]};
// How far the hole is from a place on the map, without turning the sky there.
export const holeFar=p=>{const to=fromHome(HOLEAT,p[0],p[2]);to[1]-=RP+p[1];return len3(to)};
export function turnSky(x,z,y=0){
 const to=fromHome(HOLEAT,x,z);to[1]-=RP+y;
 const far=len3(to),F=to.map(a=>a/far),n=fromHome(POLE,x,z),s=clamp(-dot3(F,n),-1,1);
 // The disk's own right and its pole, as they show in the sky.
 let X=cross3(F,n);const l=len3(X);X=l>1e-4?X.map(a=>-a/l):[1,0,0];
 const Y=cross3(F,X),c=Math.cos(SLANT),k=Math.sin(SLANT),near=RANGE/far*Math.sqrt(1-s*s);
 put3(holeF,F);put3(pole,n);
 let R=[0,1,2].map(i=>c*X[i]-k*Y[i]),U=[0,1,2].map(i=>k*X[i]+c*Y[i]);
 if(sway.k>0){
  const e=sway.k,a=sway.roll*e,cr=Math.cos(a),sr=Math.sin(a),[H,V]=besides(F),r=[0,1,2].map(i=>cr*R[i]+sr*U[i]);
  put3(holeF,unit([0,1,2].map(i=>F[i]+e*(sway.side*H[i]+sway.up*V[i]))));
  R=unit([0,1,2].map(i=>r[i]-dot3(r,holeF)*holeF[i]));U=cross3(holeF,R);
 }
 put3(holeR,R);put3(holeU,U);
 put3(sunDir,unit([0,1,2].map(i=>holeF[i]+near*sway.grow*(.225*holeR[i]-.052*holeU[i]))));
 const m=toHome(F,x,z),o=[0,1,2].map(i=>-m[i]-s*POLE[i]);
 // Closer than this the sky is another one (hole/close.js).
 hole.size=UNIT/Math.max(far,2.2*UNIT)*sway.grow;hole.far=far;hole.pitch=Math.asin(s)/rad;hole.yaw=Math.atan2(-dot3(o,ASIDE),dot3(o,FRONT))/rad;
 const mid=[to[0],to[1]+RP+y,to[2]];hole.planet=[-dot3(mid,X)/UNIT,-dot3(mid,Y)/UNIT,-dot3(mid,F)/UNIT];
}
turnSky(0,0);

// The craft touches a wave. How hard the water hits goes with the square of the speed at which the wave's face and the hull meet, and water
// does not give way: half its density times that square, five times over, for a flat belly. A face of slope .1 met at 200 m/s comes up at
// 20 m/s and presses with ten bar.
//   under .3 m deep and under 6 m/s     a slap: a little speed gone, the nose thrown up, event skim {p, n, force, v}
//   under 1.2 m deep                    a hard one, which hurts the hull where it lands, event splash {p, n, size, v}
//   deeper, or as fast as a fall        the end, as against a rock
import {along,dot3,len3} from '../base/maths.js';
import {add} from '../base/systems.js';
import {knock} from '../craft/hurt.js';
import {shape} from '../craft/state.js';
import {clockNow,crash,nose} from '../fly/sim.js';
import {lost} from '../fly/state.js';
import {abyss} from '../hole/state.js';
import {wetAt} from '../world/ground.js';
import {sea} from './surface.js';
import {seaAt} from './waves.js';

const WALL=62;      // m/s against the face from which on water is a wall
const PAUSE=.24;    // seconds that belong to one touch
export const slap={at:-9,deep:0,hard:0}; // when it touched last, how deep in metres and how fast
export function meetWave(c){
 const [X,Y,Z]=nose(c.yaw,c.pitch,c.roll);let deep=0,part=null,face=null,where=null;
 for(const h of shape.touch){
  const q=along(along(along(c.p,X,h[0]),Y,h[1]),Z,h[2]),s=seaAt(q[0],q[2]),d=s.y-q[1];
  if(d>deep&&s.y!==0){deep=d;part=h;where=[q[0],s.y,q[2]];face=[s.nx,Math.sqrt(Math.max(0,1-s.nx*s.nx-s.nz*s.nz)),s.nz,s.vy]}
 }
 if(!part)return 0;
 const n=face.slice(0,3),vn=face[3]*n[1]-dot3(c.v,n),t=clockNow,again=t-slap.at<PAUSE&&t>=slap.at;
 // It rises out of the water either way, and the wave carries it along.
 c.p[1]+=Math.min(deep,again?.35:.6);
 // Whoever only lies on the water is rocked by it and hears nothing.
 if(vn<=.3){if(vn>0)c.v=along(c.v,n,vn);if(!again)slap.at=t;return deep}
 const v=[...c.v];
 if(!again&&(deep>1.2&&vn>9||vn>WALL)){slap.at=t;crash(c,vn,n,where);lost.push({type:'splash',p:where,n,size:9,v});return deep}
 c.v=along(c.v,n,vn*(vn>10?1.18:1.04));
 if(again)return deep;
 slap.at=t;slap.deep=deep;slap.hard=vn;
 const soft=deep<.3&&vn<6,force=Math.min(1,vn*vn*2.5e-3/.9),side=part[0]?-Math.sign(part[0]):0;
 c.v=c.v.map(x=>x*(1-(soft?.02:Math.min(.22,.02+.005*vn))));
 // Where it lands on the nose the nose goes up, where on one side it rolls away from there.
 c.rocks[1]+=Math.min(1.5,.12+.05*vn)*(part[2]>0?1:-.6);c.rocks[2]+=side*Math.min(1.6,.05*vn);c.aimPitch=Math.min(.6,c.aimPitch+(soft?.012:.03));
 if(soft)lost.push({type:'skim',p:where,n,force,v});
 else{
  lost.push({type:'splash',p:where,n,size:Math.min(8,1.4+.16*vn+.004*len3(v)),v});
  const hit=n.map(x=>x*vn);knock({at:part,v:[dot3(hit,X),dot3(hit,Y),dot3(hit,Z)],mass:200*Math.min(1,.25+deep),size:.6});c.hull=Math.min(1,c.hull+vn/60);
 }
 return deep;
}
add({name:'slap',force(c){if(sea.moved&&c.p[1]<22&&c.down<=0&&!abyss.on&&wetAt(c.p[0],c.p[2]))meetWave(c)}});

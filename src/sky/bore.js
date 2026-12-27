// The tunnel that Double Boost burns and blows through ash and smoke: behind the mouths of the engines nothing stands for a second or two, then it closes from the
// far end. Everything that is marched (sky/volumes.js) asks this first. Clouds stand back from the craft anyway (sky/clouds.glsl.js).
import {ease,smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {craft} from '../fly/state.js';
import {drive} from '../fly/drive.js';

// q: metres east and north of the eye, height above the sea in y, as in sky/volumes.js
export const boreShape=`
uniform vec4 boreAt,boreWay; // where it begins, half as wide as that there; the way it goes and how long it is, how much of the smoke is gone
float boreLeft(vec3 q){
 if(boreWay.w<=0.)return 1.;vec3 a=q-boreAt.xyz;float u=dot(a,boreWay.xyz)/dot(boreWay.xyz,boreWay.xyz),k=clamp(u,0.,1.),r=length(a-boreWay.xyz*k)/(boreAt.w*(1.+1.3*k));
 return 1.-boreWay.w*exp(-r*r*r)*(1.-k*k)*smoothstep(-.05,0.,u);
}
`;
export const bore={on:0,long:0,at:[0,0,0],way:[0,0,0]};const at=[0,0,0,1],way=[0,0,-1,0];
export const boreVars=c=>{const B=bore;for(let i=0;i<3;i++){at[i]=B.at[i]-(i===1?0:c.eye[i]);way[i]=B.way[i]}at[3]=13;way[3]=B.on<.01?0:B.on;return {boreAt:at,boreWay:way}};
add({name:'bore',order:3,
 reset(){bore.on=bore.long=0},
 tick(dt,q){
  const B=bore,c=craft,over=.25*(drive.over[0]+drive.over[1]+drive.over[2]+drive.over[3]),v=Math.max(c.speed,1);
  // It grows with the flight and closes when the flames are out.
  B.on+=((over>.05&&!c.down?.96*smooth(.05,.6,over):0)-B.on)*ease(over>B.on?12:1.4,dt);if(B.on<.01){B.long=0;return}
  B.long=over>.05?Math.min(B.long+v*dt,1.8*v):B.long;
  // It opens a little before the nose, for the pressed air goes ahead of the craft.
  for(let i=0;i<3;i++){B.at[i]=q.p[i]+q.axes[2][i]*16;B.way[i]=-c.v[i]/v*Math.max(B.long,30)}
 }});

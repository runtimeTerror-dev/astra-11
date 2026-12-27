// How much of the disk's light gets to a place over the water. Hills cut it off, clouds weaken it. Hills are felt out here. The clouds are
// known on the card only: once a second it draws a small map of what they leave around the lens, and that comes back a few frames later.
import {smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {drop,flatPass,air} from '../render/draw.js';
import {atlas,gl,surface} from '../page/observatory.js';
import {flightJob} from '../render/programs.js';
import {F} from '../render/targets.js';
import {overcastMaps,overcastShape,overcastVars} from '../sky/veil.js';
import {sunDir} from '../sky/turn.js';
import {askFor,surfaceAt} from '../world/ground.js';

const N=32,CELL=128;
export const shade={map:null,mid:[0,0],how:[0,0,1/(N*CELL),0]}; // mid on the chart; how: the middle from the eye, one over the width, 1 when it is there
let wait=0,got=null,era=0;
// Only their thickness is asked for, not the colour of the light.
const shape=()=>'vec3 lampLight(){return vec3(1.);}\n'+overcastShape()+`
uniform sampler2D gas;uniform vec4 box;
void main(){frag=vec4(overcast((uv-.5)*${N*CELL}.+box.xy),0.,0.,1.);}`;
function before(c,e){
 wait-=e.dt||0;const x=c.eye[0],z=c.eye[2];
 if(c.eye[1]<4000&&F.P.seaShade&&(wait<=0||Math.max(Math.abs(x-shade.mid[0]),Math.abs(z-shade.mid[1]))>.3*N*CELL)){
  wait=1;const maps=overcastMaps(),vars=overcastVars();
  if(Object.keys(maps).length){
   shade.map??=surface(N,N,gl.RGBA16F,null,false,true);const mid=shade.mid=[Math.round(x/CELL)*CELL,Math.round(z/CELL)*CELL];
   gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);flatPass(F.P.seaShade,shade.map,{gas:atlas,...maps},{...air,...vars,box:[mid[0]-x,mid[1]-z,0,0]});
   const of=era;askFor(shade.map.f,N,N,d=>{if(of===era)got={d,mid}});shade.how[3]=1;
  }
 }
 shade.how[0]=shade.mid[0]-x;shade.how[1]=shade.mid[1]-z;
}
// What the clouds leave of it, 0 to 1.
export function cloudAt(x,z){
 if(!got)return 1;const {d,mid}=got,u=Math.min(N-1.001,Math.max(0,(x-mid[0])/CELL+N/2-.5)),v=Math.min(N-1.001,Math.max(0,(z-mid[1])/CELL+N/2-.5)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=4*(j*N+i);
 return (d[k]*(1-a)+d[k+4]*a)*(1-b)+(d[k+4*N]*(1-a)+d[k+4*N+4]*a)*b;
}
// What the hills leave of it.
export function clearAt(x,y,z){
 const flat=Math.hypot(sunDir[0],sunDir[2])||1,s=sunDir[1]/flat;let k=smooth(-.10,.04,sunDir[1]);
 for(let t=4;t<4200&&k>0;t=t*1.32+3)k=Math.min(k,smooth(-.07,.10,s-(surfaceAt(x+sunDir[0]*t,z+sunDir[2]*t)-y)/(t*flat)));
 return k;
}
add({name:'shade',order:-4,jobs:()=>({seaShade:flightJob(shape())}),before,reset(){got=null;era++;wait=0;shade.how[3]=0},free(){drop(shade.map);shade.map=null;got=null;era++;shade.how[3]=0}});

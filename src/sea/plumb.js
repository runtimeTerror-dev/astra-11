// How high the sea stands at a place, for everything that is worked out off the card. The water is only on the card, so a small pass
// writes its height into two grids round the spot that matters, one of a metre a cell and one of four, and the answer comes back a few
// frames later without anybody waiting for it. Two answers tell how fast the water rises, and that carries the last one on to now.
import {seaMove,seaReach} from './roll.glsl.js';

export const PLUMB=64,CELLS=[1,4]; // cells to a side, and how many metres wide they are
const MID=PLUMB/2-1,W=2*PLUMB;
// force: the shader's answer to how much of each square stands at a place, as for the mesh.
export const plumbShape=force=>`
${force}${seaReach}${seaMove}
uniform vec4 spots; // the middles of the two grids, metres from the eye
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);bool far=p.x>=${PLUMB};float cell=far?${CELLS[1]}.:${CELLS[0]}.;
 vec2 x=(far?spots.zw:spots.xy)+(vec2(p.x%${PLUMB},p.y)-${MID}.)*cell,q=x;vec4 f=seaForce(x);vec3 D=vec3(0.);
 // Which water stands here? It has come from beside. A few steps find it.
 for(int i=0;i<=SEAFOUR;i++){D=seaShift(q,cell*.55,f);q+=.9*(x-q-D.xz);}
 frag=vec4(seaShift(q,cell*.55,f).y,D.xz,1.);
 // Two cells of the first row are free for the weather in the middle: how much of each wave, then fine slopes, foam, ice and depth.
 if(p.y==0&&p.x<2)frag=p.x==0?seaForce(spots.xy):seaMood(spots.xy);
}`;
const answers=[null,null];
// One grid of one answer at a place: height, or null outside of it. A curve through four points each way keeps the crests that
// straight lines would cut off.
const bend=(a,b,c,d,t)=>b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*(b-c)+d-a)));
function read(a,g,x,z){
 const c=CELLS[g],u=(x-a.at[2*g])/c+MID,v=(z-a.at[2*g+1])/c+MID,i=Math.floor(u),j=Math.floor(v);
 if(!(i>=1&&j>=2&&i<PLUMB-2&&j<PLUMB-2))return null;
 const p=u-i,q=v-j,d=a.d,row=k=>{const o=4*((j+k)*W+i+g*PLUMB);return bend(d[o-4],d[o],d[o+4],d[o+8],p)};
 return bend(row(-1),row(0),row(1),row(2),q);
}
const high=(a,x,z)=>a?read(a,0,x,z)??read(a,1,x,z):null;
// What came back: the heights, the two middles on the chart, and the moment they are true for.
export function plumbed(d,at,t){if(answers[0]&&t<answers[0].t)answers[1]=null;else answers[1]=answers[0];answers[0]={d,at,t}}
export function forget(){answers[0]=answers[1]=null}
export const answerAge=t=>answers[0]?t-answers[0].t:1e9;
// Height, speed upward and the x and z of the normal. One object for all who ask, so take from it at once what you need. Older than a
// quarter of a second an answer fades: better a calm sea than a wrong one.
const face={y:0,nx:0,nz:0,vy:0};
export function heightAt(x,z,t){
 const [a,b]=answers,y=high(a,x,z);face.y=face.nx=face.nz=face.vy=0;if(y===null)return face;
 const was=high(b,x,z),go=a.t-(b?.t??a.t),age=t-a.t,sure=Math.max(0,Math.min(1,1.6-Math.max(0,age)/.42));if(!(sure>0))return face;
 const v=was!==null&&go>.002&&go<.3?Math.max(-9,Math.min(9,(y-was)/go)):0,e=1.2,sx=((high(a,x+e,z)??y)-(high(a,x-e,z)??y))/(2*e),sz=((high(a,x,z+e)??y)-(high(a,x,z-e)??y))/(2*e),n=sure/Math.hypot(sx,1,sz);
 face.y=sure*(y+v*Math.max(-.1,Math.min(.2,age)));face.vy=sure*v;face.nx=-sx*n;face.nz=-sz*n;return face;
}

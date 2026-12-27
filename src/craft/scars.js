// What a crash leaves on the ground: the shadow of every piece and the dark right under it, soot where it burned, furrows where it
// slid. One pass over the shaded land, darker or lighter than it was, and another over the ice of a frozen sea. The land itself knows
// nothing of it.
import {smooth} from '../base/maths.js';
import {gl} from '../page/observatory.js';
import {wreckage} from './wreckage.js';
import {give} from '../render/draw.js';
import {flightJob} from '../render/programs.js';
import {F} from '../render/targets.js';
import {ears} from '../sound/hearing.js';

const BODIES=14,MARKS=28,TILES=4;
export const scars={n:0,marks:[]};
export function clearScars(){scars.marks.length=scars.n=0;last.clear()}
export function ageScars(dt){for(const m of scars.marks)m.age+=dt}
const last=new Map(); // whose furrow goes on
// kind: 'soot' a blot, 'crush' ice broken to powder, 'furrow' a line that goes on with its body, 'touch' where one has struck. r in metres, deep 0..1.
export function scar(kind,p,n,r,deep,who=null){
 const M=scars.marks;
 if(who!==null){
  const o=last.get(who),far=o?Math.hypot(p[0]-o.b[0],p[2]-o.b[2]):1e9;
  // A line grows until it is long or has turned aside, then the next one begins at its end.
  if(o&&far<2.5+3*r){const dx=o.b[0]-o.a[0],dz=o.b[2]-o.a[2],l=Math.hypot(dx,dz),x=p[0]-o.a[0],z=p[2]-o.a[2],off=l>.5?Math.abs(x*dz-z*dx)/l:0;
   if(off<.35*r+.2&&Math.hypot(x,z)<60){if(Math.hypot(x,z)>l){o.b=[...p]}o.deep=Math.max(o.deep*.995,deep);return}
   if(far<.3*r)return;const q={kind:1,a:[...o.b],b:[...p],r,deep,age:0,seed:o.seed};last.set(who,q);add(q);return}
  const q={kind:1,a:[...p],b:[...p],r,deep,age:0,seed:Math.random()};last.set(who,q);add(q);return;
 }
 add({kind:kind==='soot'?0:kind==='crush'?2:1,a:[...p],b:[...p],n,r,deep,age:0,seed:Math.random()});
 function add(q){
  if(M.length>=MARKS){let k=0,least=1e9;M.forEach((m,i)=>{const s=m.deep*m.r*(1+Math.hypot(m.a[0]-m.b[0],m.a[2]-m.b[2]))*(m.kind===1?1:9);if(s<least&&m!==q){least=s;k=i}});M.splice(k,1)}
  M.push(q);scars.n=M.length;
 }
}
const shape=()=>`
uniform sampler2D spot,wreckLamp;
uniform mat3 wreckToward;             // the lamp's right, up and way
uniform vec4 wreckAt[${BODIES}];      // the middle of a piece from the eye, height above the sea in y; how far it is from there to its corner
uniform vec4 wreckTurn[${BODIES}],wreckBox[${BODIES}]; // how it lies; half its size, how much of the disk is seen there
uniform vec4 wreckTile[${BODIES}];    // its tile in the map of the lamp: corner, width in metres of half a tile, half depth of the map
uniform vec4 wreckMark[${MARKS}],wreckHow[${MARKS}]; // from here to there, east and north from the eye; width, how deep, kind, a number of its own
uniform float wreckIce;                // 0 on the land, 1 on frozen water
uniform vec4 wreckIs;                 // how many pieces, how many marks, how cold the ground is, width of a texel of the map
vec3 un(vec4 q,vec3 v){vec3 c=cross(-q.xyz,v)+q.w*v;return v+2.*cross(-q.xyz,c);}
float dots(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float rough(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(dots(i),dots(i+vec2(1.,0.)),f.x),mix(dots(i+vec2(0.,1.)),dots(i+1.),f.x),f.y);}
void main(){
 vec4 s=texelFetch(spot,ivec2(gl_FragCoord.xy),0);
 // Frozen water is drawn after the land and is not in the picture of its places, but it is flat.
 if(wreckIce>.5){vec3 d=normalize(sight(uv));float t=shell(d,0.);if(s.w>0.||t<=0.||t>1500.)discard;s=vec4(d.x*t,0.,d.z*t,1.);}
 else if(s.w<=0.)discard;
 float dark=1.,under=1.;vec3 stain=vec3(1.);
 // The shadows. The disk is wide, so an edge gets soft with the way from what throws it.
 float dice=white(gl_FragCoord.xy)*6.2831853;
 for(int i=0;i<${BODIES};i++){
  if(float(i)>=wreckIs.x)break;
  vec4 a=wreckAt[i];vec3 d=vec3(s.x,s.y,s.z)-a.xyz;float far=dot(d,d);
  vec4 h=wreckBox[i];
  // Close to it the sky is shut out as well.
  if(far<a.w*a.w*6.){vec3 q=abs(un(wreckTurn[i],d))-h.xyz;float e=length(max(q,0.)),r=.30*a.w+.05;under*=1.-.62*exp(-e/r)*sat(1.6-far/(a.w*a.w*3.6));}
  vec4 t=wreckTile[i];if(t.z<=0.)continue;
  vec3 l=wreckToward*d;if(l.z>.35*a.w||max(abs(l.x),abs(l.y))>t.z*.98)continue;
  // First how far off what stands before the lamp is, then how much of the disk it covers.
  float sum=0.,n=0.,mine=l.z,wide=.05+.02*max(-l.z,0.);
  for(int j=0;j<6;j++){float f=(float(j)+.5)/6.,g_=dice+float(j)*2.3999632;vec2 u=t.xy+(l.xy+vec2(cos(g_),sin(g_))*sqrt(f)*wide*1.6)/t.z*.125+.125;float z=t.w*(1.-2.*textureLod(wreckLamp,u,0.).r);if(z>mine+.02&&z>-.99*t.w){sum+=z;n++;}}
  if(n<.5)continue;
  float gap=max(sum/n-mine,0.),pen=.012+.045*gap,lit_=0.;
  for(int j=0;j<10;j++){float f=(float(j)+.5)/10.,g_=dice*1.7+float(j)*2.3999632;vec2 u=t.xy+(l.xy+vec2(cos(g_),sin(g_))*sqrt(f)*pen)/t.z*.125+.125;float z=t.w*(1.-2.*textureLod(wreckLamp,u,0.).r);lit_+=z>mine+.02&&z>-.99*t.w?0.:1.;}
  dark=min(dark,mix(1.,lit_/10.,h.w*exp(-gap*.012)));
 }
 for(int i=0;i<${MARKS};i++){
  if(float(i)>=wreckIs.y)break;
  vec4 m=wreckMark[i],w=wreckHow[i];vec2 p=s.xz-m.xy,b=m.zw-m.xy;float l=dot(b,b),k=l>0.?clamp(dot(p,b)/l,0.,1.):0.;vec2 o=p-b*k;float r=length(o);
  if(w.z<.5){
   // Soot, in rays from where it burst.
   if(r>w.x*2.4)continue;float a=atan(o.y,o.x),ray=rough(vec2(a*5.+w.w*40.,w.w*17.))*.6+rough(vec2(a*13.,r*.4+w.w*9.))*.4,n=rough(s.xz*.9+w.w*77.+home.xz*.9)*.5+rough(s.xz*3.1)*.5;
   float c=w.y*(1.-smoothstep(.12,1.05+1.1*ray,r/w.x+.30*(n-.5)));stain*=mix(vec3(1.),vec3(.16,.15,.15),sat(c*.92));
  }else if(w.z>1.5){
   // Crushed ice is white, and so are the cracks that run out from it.
   if(r>w.x*2.6)continue;
   float n=12.+floor(w.w*6.),an=(atan(o.y,o.x)/6.2831853+.5)*n,k_=floor(an),bend=(rough(vec2(r*5./w.x+w.w*31.,k_*7.+w.w*90.))-.5)*.9+(rough(vec2(r*17./w.x,k_*3.))-.5)*.2;
   float off=abs(fract(an)-.5-bend*.5)*6.2831853*r/n,end=w.x*(1.1+1.5*dots(vec2(k_,floor(w.w*90.)))),line=(1.-smoothstep(.015,.05+.018*w.x*max(0.,1.-r/end),off))*step(r,end);
   float powder=1.-smoothstep(.20,1.05,r/w.x+.6*(rough(p*6./w.x+w.w*20.)-.5)+.35*(rough(p*21./w.x)-.5));
   stain*=mix(vec3(1.),vec3(2.5,2.15,1.9),sat(w.y*max(powder*(.45+.8*rough(p*7.)),.75*line)));
  }else{
   if(r>w.x*1.5)continue;
   // A furrow: the ground pressed in between two low walls of what was pushed aside.
   vec2 e=l>.04?b/sqrt(l):vec2(1.,0.);float side=dot(o,vec2(-e.y,e.x)),along_=dot(p,e),n=rough(vec2(along_*.7,w.w*50.))-.5,x=(abs(side)*sign(side)+n*.35*w.x)/w.x;
   float ends=1.-smoothstep(.8,1.3,length(o-vec2(-e.y,e.x)*side)/w.x),grain=rough(s.xz*7.+w.w*31.)*.6+rough(s.xz*19.)*.4;
   // How steep it is there across, and how much more or less of the low light that gets.
   float up=-x*2.2*exp(-x*x*2.6)*2.+x*1.7*exp(-(abs(x)-1.)*(abs(x)-1.)*9.);vec2 sun=vec2(wreckToward[0].z,wreckToward[2].z);
   float shine=1.-w.y*.9*up*dot(vec2(-e.y,e.x),sun)*(1.-smoothstep(1.1,1.5,abs(x)));
   float bare=exp(-x*x*3.)*(.55+.9*grain);
   stain*=mix(vec3(1.),mix(vec3(.62,.58,.55),vec3(1.06,1.08,1.12),wreckIs.z)*mix(1.,shine,.8),sat(w.y*ends*(.35+bare)));
  }
 }
 // In the shade only the sky is left, and that is blue.
 vec3 c=mix(vec3(.17,.215,.30),vec3(1.),dark)*under*stain;
 if(c.r>.996&&c.g>.996&&c.b>.996)discard;
 frag=vec4(clamp(c,0.,2.5),1.);
}`;
export const scarJobs=()=>({wreckScars:flightJob(shape())});
const A={wreckAt:new Float32Array(4*BODIES),wreckTurn:new Float32Array(4*BODIES),wreckBox:new Float32Array(4*BODIES),wreckTile:new Float32Array(4*BODIES),wreckMark:new Float32Array(4*MARKS),wreckHow:new Float32Array(4*MARKS)};
// Only the part of the picture in which any of the balls in list can be is painted: [middle from the eye, radius]. False when there is none.
export function pane(c,list){
 const [x0,y0,x1,y1]=within(c,list);if(x1<=x0||y1<=y0)return false;
 const w=F.iw,h=F.ih,X=Math.floor((x0*.5+.5)*w),Y=Math.floor((y0*.5+.5)*h),W=Math.ceil((x1*.5+.5)*w)-X,H=Math.ceil((y1*.5+.5)*h)-Y;if(W<1||H<1)return false;
 gl.enable(gl.SCISSOR_TEST);gl.scissor(X,Y,W,H);return true;
}
function within(c,list){
 let x0=1,x1=-1,y0=1,y1=-1;const M=c.vp;
 for(const [p,r] of list){
  const w=M[3]*p[0]+M[7]*p[1]+M[11]*p[2]+M[15];if(w<r*1.1)if(w<-r)continue;else return [-1,-1,1,1];
  const x=(M[0]*p[0]+M[4]*p[1]+M[8]*p[2]+M[12])/w,y=(M[1]*p[0]+M[5]*p[1]+M[9]*p[2]+M[13])/w,h=r/(w*c.ty)*1.15,a=h*c.ty/c.tx;x0=Math.min(x0,x-a);x1=Math.max(x1,x+a);y0=Math.min(y0,y-h);y1=Math.max(y1,y+h);
 }
 return [Math.max(-1,x0),Math.max(-1,y0),Math.min(1,x1),Math.min(1,y1)];
}
export function drawScars(c,e,bodies,ice){
 const G=wreckage,E=c.eye,P=F.P.wreckScars,near=bodies.filter(b=>b.pixels>3&&b.set&&Math.hypot(b.at[0]-E[0],b.at[2]-E[2])<900).sort((a,b)=>b.pixels-a.pixels).slice(0,BODIES),M=scars.marks.filter(m=>Math.hypot(m.a[0]-E[0],m.a[2]-E[2])<1200);if(!near.length&&!M.length||!P)return;
 for(const k in A)A[k].fill(0);const view=[],sun=Math.max(.12,G.toward[7]);
 near.forEach((b,i)=>{const o=4*i,p=[b.at[0]-E[0],b.at[1],b.at[2]-E[2]];A.wreckAt.set([...p,b.size],o);A.wreckTurn.set(b.turn,o);A.wreckBox.set([b.box[0]*.42,b.box[1]*.42,b.box[2]*.42,b.sun],o);
  if(b.tile>=0&&b.wide)A.wreckTile.set([b.tile%TILES/TILES,(b.tile/TILES|0)/TILES,b.wide/TILES,b.wide],o);
  // Its shadow is as long as the disk is low.
  const high=Math.min(40,Math.max(0,b.at[1]-(b.floor??b.at[1]-b.size)))+b.size,l=high/sun;view.push([[p[0],p[1]-E[1],p[2]],b.size*1.6]);if(b.sun>.05)view.push([[p[0]-G.toward[6]*l*.5,p[1]-E[1]-high*.5,p[2]-G.toward[8]*l*.5],l*.6+b.size*1.3]);});
 M.forEach((m,i)=>{const o=4*i;A.wreckMark.set([m.a[0]-E[0],m.a[2]-E[2],m.b[0]-E[0],m.b[2]-E[2]],o);A.wreckHow.set([m.r,m.deep*(m.kind===1?1:m.kind?smooth(0,.12,m.age):smooth(0,1.2,m.age)),m.kind,m.seed],o);const l=Math.hypot(m.a[0]-m.b[0],m.a[2]-m.b[2]);view.push([[(m.a[0]+m.b[0])/2-E[0],(m.a[1]+m.b[1])/2-E[1],(m.a[2]+m.b[2])/2-E[2]],l/2+m.r*(m.kind===1?1.5:2.6)])});
 if(!pane(c,view))return;
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.DST_COLOR,gl.ZERO,gl.ZERO,gl.ONE);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);
 const L=G.toward;give(P,{spot:F.spot,wreckLamp:G.lamp?G.lamp.deep:F.spot},{...e.shared,...A,wreckIce:[ice?1:0],wreckToward:new Float32Array([L[0],L[3],L[6],L[1],L[4],L[7],L[2],L[5],L[8]]),wreckIs:[near.length,M.length,smooth(.25,.7,ears.cold||0),G.lamp?1/G.lamp.w:1]});
 gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);
}

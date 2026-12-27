// Where something falls into a lake of lava its crust gives way: it breaks into plates that are pushed apart, small ones go under, and
// between them the melt lies bare. A new skin grows over it from its darker spots, torn along the same seams, until nothing is
// seen of it any more. One pass over the shaded land.
import {gl} from '../page/observatory.js';
import {give} from '../render/draw.js';
import {lamp} from '../render/lamps.js';
import {flightJob} from '../render/programs.js';
import {F} from '../render/targets.js';
import {glowShape} from '../world/lava.glsl.js';
import {pane} from './scars.js';

const MOST=5,LIFE=36;
export const holes={list:[]};
export const clearHoles=()=>{holes.list.length=0};
export function ageHoles(dt){const L=holes.list;for(let i=L.length-1;i>=0;i--)if((L[i].age+=dt)>LIFE)L.splice(i,1)}
// most: how far the crust breaks, in metres.
export function hole(p,most){
 const L=holes.list,o=L.find(h=>Math.hypot(h.p[0]-p[0],h.p[2]-p[2])<.8*h.most);
 // Into an open one: it stays open for longer.
 if(o){if(most>.3*o.most)o.age*=.6;if(most<=o.most)return}
 if(L.length>=MOST){let k=0,least=1e9;L.forEach((h,i)=>{const s=h.most*Math.exp(-h.age/9);if(s<least){least=s;k=i}});if(least>most)return;L.splice(k,1)}
 L.push({p:[...p],most,age:0,seed:Math.random()});
}
// How far one has opened by now. The break runs out fast and stops.
const wide=h=>h.most*(1-Math.exp(-(h.age+.02)*(7+16/h.most)));
// Bare melt lights what stands round it, the smoke over it and what flies out of it, until the skin is on it.
export function lightHoles(){
 for(const h of [...holes.list].sort((a,b)=>b.most*Math.exp(-b.age/7)-a.most*Math.exp(-a.age/7)).slice(0,2)){const r=.5*wide(h),k=3.4*r*r*Math.exp(-h.age/6);if(k>.6)lamp([h.p[0],h.p[1]+.4*r,h.p[2]],[k,k*.25,k*.03],.6*r,Math.min(220,40+12*h.most))}
}
export const holeText=`
uniform vec4 wreckHole[${MOST}]; // east and north from the eye, how far it has opened, how old it is
uniform vec4 wreckMelt[${MOST}]; // how high it lies over the sea, a number of its own, seconds until a skin has closed it, and until it is gone
uniform float wreckHoles;
`+glowShape+`
vec2 two(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float rough(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);return mix(mix(two(i).x,two(i+vec2(1.,0.)).x,f.x),mix(two(i+vec2(0.,1.)).x,two(i+1.).x,f.x),f.y);}
// How far to the nearest seam, and the number of the plate.
vec2 plate(vec2 x){
 vec2 n=floor(x),f=fract(x),a=vec2(0.),b=a;float m=9.,e=9.;
 for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){vec2 g=vec2(float(i),float(j)),r=g+two(n+g)-f;float d=dot(r,r);if(d<m){m=d;a=r;b=g;}}
 for(int j=-2;j<3;j++)for(int i=-2;i<3;i++){vec2 g=b+vec2(float(i),float(j)),r=g+two(n+g)-f,d=r-a;float l=dot(d,d);if(l>1.e-5)e=min(e,dot(.5*(a+r),d)/sqrt(l));}
 return vec2(e,two(n+b+7.3).x);
}
// The light that is added at q, metres from the eye, and in w how much stays of what was there. fp: width of the pixel in metres.
vec4 melted(vec2 q,float y,float fp){
 vec3 light=vec3(0.);float keep=1.;
 for(int i=0;i<${MOST};i++){
  if(float(i)>=wreckHoles)break;
  vec4 a=wreckHole[i],b=wreckMelt[i];vec2 p=q-a.xy;float R=a.z,age=a.w,r=length(p),own=b.y*61.,u=r/R*(1.+.55*(rough(p/max(r,.01)*1.7+own)-.5));if(u>2.3||abs(y-b.x)>3.)continue;
  // Plates as wide as an arm is long to as wide as a room, somewhat longer outward than across.
  float S=R*(.13+.09*min(u,1.6));vec2 w=p/S+own,rag=vec2(rough(w*1.4),rough(w*1.4+19.))-.5,c=plate(w+.42*rag);
  float away=1.-smoothstep(.15,1.2,u),some=rough(p*1.7/R+own*1.3),gap=.012+.20*away*away+.10*away*smoothstep(.45,.75,some),lost=step(c.y,1.9-2.7*u+.7*(some-.5)),soft=.04+.7*fp/S,rim=1.-smoothstep(.70,1.12,u+.5*(some-.5));
  float open=max(lost,1.-smoothstep(gap*.75-soft,gap*.75+soft,c.x))*rim;
  // Cracks that run on into the crust that held.
  float n=9.+floor(b.y*5.),an=(atan(p.y,p.x)/6.2831853+.5)*n,k=floor(an),bend=(rough(vec2(r*4./R+own,k*7.+own))-.5)*.9+(rough(vec2(r*13./R,k*3.+own))-.5)*.16;
  float off=abs(fract(an)-.5-bend*.5)*6.2831853*r/n,ends=R*(.82+.42*two(vec2(k,own)).x),fine=.009*R*max(0.,1.-r/ends);
  open=max(open,fine/(fine+.5*fp+1.e-4)*(1.-smoothstep(fine*.6,fine+fp,off))*smoothstep(.5,.85,u));
  // Its heat, and the skin that takes it.
  float spots=.6*rough(p*.55+own+vec2(age*.15,0.))+.4*rough(p*1.9-own+vec2(0.,age*.3)),skin=smoothstep(0.,.35,age/b.z-.85*spots-.08);
  // Deep down in a narrow seam it is duller than where it lies open.
  float x=mix(1.36*(.55+.70*spots)*(.55+.45*exp(-age/3.5))*mix(.50,1.,max(lost,smoothstep(.02,.22,gap))),.04+(.30+.55*smoothstep(.42,.66,some))*exp(-c.x*S/(.05+.010*R))*exp(-age/16.),skin)*exp(-age/22.),gone=1.-smoothstep(.7,1.,age/b.w);
  // The plates that float there stand askew and are lit from below at their edges.
  float shade=clamp(1.+(two(vec2(c.y*97.,own)).x-.5)*1.5*away,.35,1.8),red=.30*exp(-max(c.x-gap,0.)*S/(.08+.008*R))*away*exp(-age/7.);
  light=light*(1.-open*gone)+gone*(incandescent(x)*open+incandescent(red)*(1.-open));keep*=mix(1.,shade*(1.-open),gone);
 }
 return vec4(light,keep);
}`;
export const holeJobs=()=>({wreckMelt:flightJob(`uniform sampler2D spot;
`+holeText+`
void main(){
 vec4 s=texelFetch(spot,ivec2(gl_FragCoord.xy),0);if(s.w<=0.)discard;
 vec4 m=melted(s.xz,s.y,length(vec3(s.x,s.y-eye.y,s.z))*lens.x);if(m.w==1.&&m.r==0.)discard;
 frag=m;
}`)});
const A={wreckHole:new Float32Array(4*MOST),wreckMelt:new Float32Array(4*MOST)};
export function drawHoles(c,e){
 const E=c.eye,P=F.P.wreckMelt,L=holes.list.filter(h=>Math.hypot(h.p[0]-E[0],h.p[2]-E[2])<1600);if(!L.length||!P)return;
 L.forEach((h,i)=>{A.wreckHole.set([h.p[0]-E[0],h.p[2]-E[2],wide(h),h.age],4*i);A.wreckMelt.set([h.p[1],h.seed,9+.35*h.most,LIFE],4*i)});
 if(!pane(c,L.map(h=>[[h.p[0]-E[0],h.p[1]-E[1],h.p[2]-E[2]],2.3*h.most])))return;
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.SRC_ALPHA,gl.ZERO,gl.ONE);gl.disable(gl.DEPTH_TEST);gl.bindVertexArray(null);
 give(P,{spot:F.spot},{...e.shared,...A,wreckHoles:[L.length]});gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);
}

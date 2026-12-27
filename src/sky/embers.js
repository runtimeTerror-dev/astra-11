// Sparks that ride up on the hot air over every river and lake of lava, and the clots that the great vents throw in uneven fountains. Nothing is kept from
// frame to frame: the clock and the number of a spark say where it is, so after a jump all of them are there at once.
import {wrap} from '../base/maths.js';
import {gl} from '../page/observatory.js';
import {air,at,give,givePose} from '../render/draw.js';
import {bentJs} from '../render/lens.js';
import {iris,matrix} from '../render/resolve.js';
import {seenShape,shakeOf} from '../render/seen.js';
import {F} from '../render/targets.js';
import {landWindows} from './air.glsl.js';
import {vapour,vapourWay} from './vapour.js';
import {cloudBefore,cloudVeil} from './veil.js';
import {land,landVars} from '../world/land.js';

const SPARKS=[44,14,14]; // cells a side, metres, sparks in each
const luck=`
vec4 luck(uvec3 v){
 v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
 return vec4(vec3(v&0xffffffu)/16777216.,float((v.x^v.y)&0xffffu)/65536.);
}`;
// hold: the map of how much of the melt lies bare, and tears, see world/plates.glsl.js.
export const sparkVertex=landWindows+`
uniform sampler2D crust,tears;uniform vec2 crustAt,seat;uniform mat4 beforeProj;
uniform vec4 grid,moved,sparkAir; // corner cell from the lens, its number; how far the lens went since the last picture, its height then; wind in metres a second, shutter as a part of the frame, gain
out vec2 at;flat out vec3 glow;
vec3 bentOld(vec3 q,float alt){float r=length(q.xz),a=r/RP,h=q.y+alt,s=a<.02?.5*a:sin(.5*a);return vec3(q.x,0.,q.z)*((1.+h/RP)*(a<.02?1.-a*a/6.:sin(a)/a))+vec3(0.,q.y-2.*(RP+h)*s*s,0.);}
`+luck+`
void main(){
 int k=gl_InstanceID/${SPARKS[0]**2},c=gl_InstanceID%${SPARKS[0]**2};ivec2 i=ivec2(c%${SPARKS[0]},c/${SPARKS[0]});gl_Position=vec4(2.,2.,2.,1.);at=vec2(0.);glow=vec3(0.);
 uvec3 id=uvec3(ivec3(i+ivec2(grid.zw),k)+4096);vec4 h=luck(id);float span=3.+4.*h.x,turn=eye.w/span+h.y,a=fract(turn),t=a*span;uint life=uint(floor(turn))*7u;
 // One in nine is a flake that the hot air carries far up. It goes out slowly.
 float high=step(.89,h.z),slow=1.+1.3*high;span*=slow;turn=eye.w/span+h.y;a=fract(turn);t=a*span;life=uint(floor(turn))*7u;
 h=luck(id+uvec3(0u,0u,life+91u));vec4 e=luck(id+uvec3(17u,5u,life+91u));
 vec2 q0=grid.xy+(vec2(i)+h.xy)*${SPARKS[1]}.,q=q0;float R=${SPARKS[0]*SPARKS[1]/2}.;
 // They come in gusts, most where the melt lies bare, but out of the cracks everywhere too.
 float far=length(q);if(far>R)return;
 float hot=textureLod(crust,(seat+q+crustAt)*${(1/3072).toFixed(10)},0.).g,puff=textureLod(tears,(seat+q)/96.+floor(turn)*vec2(.37,.21),3.).b;
 if(e.y>mix(.74,1.,smoothstep(.05,.5,hot))*(.66+.8*smoothstep(.35,.62,puff))||dirt(q,2.).r<.55)return;
 float low=land(q,2.);if(low<.5)return;
 // Up on the hot air, along with the wind, and round in eddies, the large ones for all that fly beside each other.
 float lift=3.+7.*h.z*h.z+3.*high,up=lift*t*(1.-.35*a);vec2 swirl=3.*textureLod(tears,(seat+q)/192.+vec2(up/90.,.03*eye.w),2.).xy;
 q+=(sparkAir.xy*(.35+.4*h.w)+swirl)*t*(.3+a)+vec2(sin(t*2.3+h.w*40.),cos(t*1.9+e.x*40.))*(.4+1.1*a)+vec2(sin(t*5.1+e.y*90.),cos(t*4.3+e.z*40.))*.35*a;
 vec3 p=vec3(q.x,low+.3+up,q.y),go=vec3(sparkAir.x*.6+swirl.x+1.6*cos(t*2.3+h.w*40.),lift*(1.-.7*a),sparkAir.y*.6+swirl.y-1.6*sin(t*1.9+e.x*40.)),rel=bent(vec3(p.x,p.y-eye.y,p.z));
 vec4 A=onScreen(rel);float d=length(rel);if(A.w<.6)return;
 // The eye follows it for a tenth of a second, and the shutter whatever the lens does meanwhile.
 float open_=max(sparkAir.z,.05);vec3 o=p-go*(.05/open_);vec4 B=beforeProj*vec4(bentOld(vec3(o.x+moved.x,o.y-moved.w,o.z+moved.z),moved.w),1.);
 vec2 s0=A.xy/A.w,s1=B.w>.05?B.xy/B.w:s0,r=(s0-s1)*open_;float wide=lens.z/lens.y;r.x*=wide;float l=length(r);if(l>.3){r*=.3/l;l=.3;}
 float size=.035+.075*e.w*e.w+.09*pow(e.w,14.),least=d*lens.x*1.05,thin=min(size/least,1.);size=clamp(size,least,34.*least);float half_=2.*size/(A.w*lens.x)*lens.z,longer=min(l/half_,11.);
 vec2 way=l>1.e-6?r/l:vec2(0.,1.);float s=float(gl_VertexID&1)*2.-1.,u=float(gl_VertexID>>1)*2.-1.;
 // It fades toward both its ends.
 at=vec2(s,u)*2.1;vec2 w=(way*(at.y*(1.+longer)-longer)+vec2(-way.y,way.x)*at.x)*half_;w.x/=wide;gl_Position=vec4((s0+w)*A.w,A.zw);
 float heat=smoothstep(0.,.06,a)*pow(1.-a,1.4)*(.55+.45*sin(t*(9.+9.*e.x)+h.w*30.))*(1.-smoothstep(.6,1.,far/R))*(22.+28.*e.z*e.z)*smoothstep(.8,2.2,d);
 glow=mix(vec3(1.,.11,.012),vec3(1.,.46,.13),sat(heat*.12))*heat*thin*thin/sqrt(1.+longer)*sparkAir.w;
}`;
export const sparkFragment=`
in vec2 at;flat in vec3 glow;out vec4 frag;uniform sampler2D depth;uniform vec4 shake;
`+seenShape+`
void main(){
 vec2 st=gl_FragCoord.xy*shake.zw;float l=length(sight(st)),k=exp(-1.6*dot(at,at))-.0009;if(k<=0.)discard;
 seenAt(st,l);frag=vec4(glow*k*openAt(l*reachOf(gl_FragCoord.z),.4),0.);
}`;
// hold: {crust,tears} and {crustAt,seat} of the plates. wind: metres a second along x and z. many: how many of the sparks there are, 0 to 1.
export function drawSparks(c,e,maps,vars,wind,many){
 const P=F.P.lavaSpark,[n,cell,per]=SPARKS,p=c.eye,o=landVars(p),b=F.before||c.now,X=Math.floor(p[0]/cell)-n/2,Z=Math.floor(p[2]/cell)-n/2;if(!P||!(many>0))return;
 give(P,{depth:F.depth,plumeWay:vapourWay().plumeWay,height:land.height,soil:land.soil,crust:maps.crust,tears:maps.tears},{...e.shared,tiles:o.tiles,landAt:o.landAt,crustAt:vars.crustAt,seat:vars.seat,shake:shakeOf(e),
  grid:[X*cell-p[0],Z*cell-p[2],wrap(X,4096),wrap(Z,4096)],moved:[p[0]-b.eye[0],0,p[2]-b.eye[2],b.eye[1]],sparkAir:[wind[0],wind[1],e.shutter||.5,iris.gain]});matrix(P,'beforeProj',b.still);
 gl.bindVertexArray(null);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n*n*Math.round(per*many));gl.disable(gl.BLEND);
}
const THROWS=4,CLOTS=440; // vents that throw, clots of each
export const emberVertex=`
uniform vec4 nest[${2*THROWS}]; // place and size, two seeds, the height of its smoke, how much of it there is
out vec2 at;flat out vec3 glow;flat out float mouth;`+luck+`
void main(){
 int k=gl_InstanceID;vec3 p,go;float size,heat=0.;
 gl_Position=vec4(2.,2.,2.,1.);at=vec2(0.);glow=vec3(0.);mouth=1.;
 int v=k/${CLOTS};vec4 n=nest[2*v],m=nest[2*v+1];if(n.w<=0.)return;mouth=n.w;
 uint id=uint(k%${CLOTS}),seed=uint(m.x*4096.);float slow=sqrt(n.w/65.),beat=slow*(5.+4.*m.x),turn=eye.w/beat+luck(uvec3(id,2u,seed)).x,a=fract(turn);uvec3 s=uvec3(id,uint(floor(turn))+3u,seed);
 // The fountain surges and sinks, so what counts is the hour when a clot left.
 vec4 h=luck(s),e=luck(s+uvec3(9u,71u,3u));float t=a*beat,left=(eye.w-t)/slow+m.y*50.,power=.62+.24*sin(left*1.31)+.14*sin(left*2.93+1.);
 // It is thrown up and outward and falls back. It cools as it flies.
 float up=sqrt(2.*5.*m.z)*(.36+.64*h.y)*power,spread=.03+e.x*e.x*.42;vec2 out0=vec2(cos(e.y*6.2831853),sin(e.y*6.2831853));
 p=n.xyz;vec3 U=upAt(n.xz);vec3 f=vec3(out0.x,0.,out0.y);
 p+=f*(n.w*.6*e.z+up*spread*t)+U*(up*t-2.5*t*t);go=f*up*spread+U*(up-5.*t);
 if(up*t-2.5*t*t<-n.w*.1)return;
 size=n.w*(.0022+.012*e.w*e.w*e.w*e.w);heat=smoothstep(0.,.1,t)*exp(-t*.30/slow)*(9.+22.*e.z*e.z);
 vec4 c=onScreen(p);if(c.w<.4)return;
 // At least a pixel wide, and dimmer for it.
 vec4 b=onScreen(p+go*.09);vec2 r=b.xy/max(b.w,.1)-c.xy/c.w;r.x*=lens.z/lens.y;float w=length(p),least=w*lens.x*1.1,k0=min(size/least,1.);
 vec2 ahead=length(r)>1.e-6?normalize(r):vec2(0.,1.);size=max(size,least);
 float longer=1.+min(length(go)*.09/size,9.);
 at=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID>=2&&gl_VertexID!=3?1.:-1.)*1.9;
 vec2 o=(ahead*at.y*longer+vec2(-ahead.y,ahead.x)*at.x)*size/(w*lens.x)*2.;
 gl_Position=vec4(c.xy+o*lens.yz*c.w,c.zw);
 glow=mix(vec3(1.,.11,.012),vec3(1.,.46,.13),sat(heat*.12))*heat*k0*k0/sqrt(longer)*m.w;
}`;
export const emberFragment=()=>`
in vec2 at;flat in vec3 glow;flat in float mouth;out vec4 frag;uniform sampler2D depth,soft,where;
`+cloudVeil()+`
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy);if(gl_FragCoord.z>texelFetch(depth,px,0).r)discard;
 // Its own smoke hides two thirds of a clot, for it flies in the middle of that. What stands clearly before the fountain, like a river of ash, hides all of it.
 vec4 s=texelFetch(soft,px/2,0),seat=texelFetch(where,px/2,0);float z=reachOf(gl_FragCoord.z),smoke=seat.a>.01?reachOf(seat.r/seat.a):z*2.,hid=sat(max(s.a,seat.a))*mix(.66,1.,smoothstep(1.5*mouth,5.*mouth,z-smoke))*smoothstep(.95,1.01,z/smoke);
 Cloud cloud=cloudOver(px);float way=reachOf(gl_FragCoord.z)*length(sight(gl_FragCoord.xy*lens.yz));
 frag=vec4(glow*exp(-dot(at,at)*1.5)*(1.-hid)*(1.-cloud.c.a*beyond(cloud,way)),0.);
}`;
// The nearest for their size, of all vents of the country and in every picture: here too nothing may be left behind.
const nest=new Float32Array(8*THROWS),near=[],nearBy=[],spot=[0,0,0];
export function drawEmbers(c,lit,depth){
 const v=vapour,e=c.eye,P=F.P.vapEmber,hot=v.hot||[];let n=0;
 for(let i=0;i<hot.length;i++){
  const q=hot[i];if(q.hush>.97)continue;const x=q.p[0]-e[0],y=q.p[1]-e[1],z=q.p[2]-e[2],by=Math.sqrt(x*x+y*y+z*z)/q.r;if(!(by<160))continue;
  let k=n;for(;k>0&&nearBy[k-1]>by;k--)if(k<THROWS){nearBy[k]=nearBy[k-1];near[k]=near[k-1]}
  if(k<THROWS){nearBy[k]=by;near[k]=q;n=Math.min(n+1,THROWS)}
 }
 if(!n)return;nest.fill(0);
 for(let i=0;i<n;i++){const q=near[i],p=bentJs(q.p[0]-e[0],q.p[1]-e[1],q.p[2]-e[2],e[1],spot),o=8*i;nest[o]=p[0];nest[o+1]=p[1];nest[o+2]=p[2];nest[o+3]=q.r;nest[o+4]=q.seed;nest[o+5]=q.seed*7%1;nest[o+6]=q.r*2.6;nest[o+7]=1-(q.hush||0)}
 const [veil,over]=cloudBefore();givePose(P,c);gl.uniform4fv(at(P,'nest'),nest);
 give(P,{depth,soft:v.soft,where:v.where,...veil},{...air,...over});
 gl.bindFramebuffer(gl.FRAMEBUFFER,lit.f);gl.viewport(0,0,lit.w,lit.h);gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);
 gl.bindVertexArray(v.bare);gl.drawArraysInstanced(gl.TRIANGLES,0,6,CLOTS*n);gl.bindVertexArray(null);gl.disable(gl.BLEND);
}

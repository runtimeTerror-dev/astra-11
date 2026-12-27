// What stays behind in the air: cold trails of the four engines high up, where their steam freezes, and threads of vapour that spin off the
// wing tips when the craft is pulled round hard in damp air. In the jump the engines draw a road of light instead, and Double Boost leaves threads
// of glowing gas from the four streams and the four tips, that hang there for a second or two and wind about each other. Points are laid by the
// metres flown, so a trail is as long and as smooth at any frame rate. They lie in a small picture on the card, only what is new is
// written, and the ribbon is made there. Places count from the craft: what is laid lies on the chart, whose metres get longer with the height,
// and bent() makes real ones of them, while the ends at the craft are real already.
import {dot3,ease,smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {clamp,gl} from '../page/observatory.js';
import {spot,spotsOf} from './spots.js';
import {streams} from './streams.js';
import {drive} from '../fly/drive.js';
import {craft} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {give} from '../render/draw.js';
import {iris} from '../render/resolve.js';
import {seenShape,shakeOf} from '../render/seen.js';
import {lampShape} from '../render/lamps.js';
import {lit} from '../render/scene.js';
import {flightCommon,flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {airShape} from '../sky/air.glsl.js';
import {skyShade} from '../sky/trace.glsl.js';
import {vapour,vapourWay} from '../sky/vapour.js';

const N=128,LINES=16,LAP=4420,LIFE=[26,.55,0,1.9]; // points of a line; four engines and up to four tips, and the same once more for the glowing threads; seconds the four kinds last
export const trails={on:true,load:0,cold:0,road:0,clock:0,anchor:[0,0,0],at:[0,0,0],damp:null,hold:null}; // lines, marks: what is laid now. Tests set damp, how moist the air is, 0 to 1, and hold, how bright the road is
const lines=Array.from({length:LINES},(_,i)=>({kind:i>7?3:i<4?0:1,n:0,head:0,run:0,laps:0,long:0,p:[0,0,0],force:0,strong:false}));
const data=new Float32Array(8*N*LINES),state=new Float32Array(4*LINES),live=new Float32Array(4*LINES);let tex=null,old=null;
Object.assign(trails,{lines,marks:data,state});
const vertex=flightHead+flightCommon+skyShade()+airShape+`
uniform highp sampler2D marks;uniform vec4 lines[${LINES}],ends[${LINES}],trailAir;uniform vec3 trailFrom,craftFrom,roadWay;uniform float trailClock;
// how many points, where the newest lies, kind with four times the laps, metres it has run in this lap of ${LAP}; its end at the craft, how strong now; light of the disk, open sky, gain, -
out vec2 at;flat out int kind;flat out float own;out vec4 how;out float lean;out vec3 rel,sideways;flat out vec3 sunny,skyward;out vec4 air;
int n_,line,laps;
vec4 mark(int k,out vec4 b){ // place from the craft with its strength; when it was laid, metres run, in which lap
 if(kind==2){float u=float(k)/${N}.,s=520.*u*u;b=vec4(trailClock,lines[line].w+s,s,0.);return vec4(ends[line].xyz+roadWay*s,ends[line].w*exp(-s/120.)*smoothstep(0.,.05,u));}
 k=clamp(k,0,n_);if(k==0){b=vec4(trailClock,lines[line].w,laps,0.);return ends[line];}
 int i=(int(lines[line].y)-(k-1)+${2*N})%${N};b=texelFetch(marks,ivec2(2*i+1,line),0);vec4 a=texelFetch(marks,ivec2(2*i,line),0);return vec4(a.xyz+trailFrom,a.w);
}
void main(){
 line=gl_InstanceID;own=float(line)*.237;n_=int(lines[line].x);kind=int(lines[line].z)&3;laps=int(lines[line].z)>>2;int k=gl_VertexID>>1;float s=float(gl_VertexID&1)*2.-1.;
 at=vec2(0.);how=vec4(0.);lean=1.;rel=sideways=sunny=skyward=vec3(0.);air=vec4(0.);gl_Position=vec4(2.,2.,2.,1.);if(n_<1)return;
 vec4 b,b0,b1,a=mark(k,b),A=mark(max(k-1,0),b0),C=mark(k+1,b1);
 if(kind!=2){if(k>0)a.xyz=bent(a.xyz);if(k>1)A.xyz=bent(A.xyz);C.xyz=bent(C.xyz);}a.xyz+=craftFrom;A.xyz+=craftFrom;C.xyz+=craftFrom;
 vec3 t=A.xyz-C.xyz;float apart=length(t),gone=float(laps-int(b.z))*${LAP}.+lines[line].w-b.y;if(apart<.02){t=vec3(0.,0.,1.);a.w=0.;}else t/=apart; // two places that are one have no direction
 float age=trailClock-b.x,life=kind==0?${LIFE[0].toFixed(1)}:kind==3?${LIFE[3].toFixed(2)}:${LIFE[1].toFixed(2)},old=clamp(age/life,0.,1.),far=length(a.xyz);vec3 v=a.xyz/max(far,.01),x=cross(t,v);float l=length(x);x=l>1.e-4?x/l:vec3(1.,0.,0.);
 // Where the line turns back, or passes over to the other side of the lens, the ribbon would cross itself: there it is not.
 if(kind!=2&&(dot(A.xyz-a.xyz,a.xyz-C.xyz)<0.||dot(cross(t,A.xyz),x)<0.||dot(cross(t,C.xyz),x)<0.))a.w=0.;
 if(kind==1){old=max(old,clamp(gone/21.,0.,1.));a.xyz+=.20*old*vec3(sin(b.y*.83+own*9.),sin(b.y*1.27+2.),sin(b.y*.71+4.+own*5.));}
 bool tip=line>11;
 if(kind==3){
  // The four strands of the streams go round each other, those of the tips curl up. All of it drifts, each place its own way.
  vec3 up=normalize(cross(vec3(t.z,.13,-t.x),t)),over=cross(t,up);float turn=tip?b.y*.11+own*5.:b.y*.026+float(line)*1.5708,far_=tip?.5*(1.-exp(-age*3.)):2.1*(1.-exp(-gone/70.));
  a.xyz+=(up*cos(turn)+over*sin(turn))*far_+age*(.45+.9*age)*vec3(sin(b.y*.031+own*9.),.7*sin(b.y*.023+2.+own*4.),sin(b.y*.027+4.+own*5.));
 }
 float w=kind==3?(tip?min(.03+.95*(1.-exp(-age*1.7)),.03+.024*gone):min(.40+2.3*(1.-exp(-age*1.5)),.40+.030*gone)):kind==2?.26+.034*b.z:kind==0?min(.22+1.5*(1.-exp(-age*.8))+.24*age,.10+.22*gone):min(.034+.26*old+.05*age,.012+.22*gone), // and none is wider than it is long
  least=far*lens.x*.75,thin=min(1.,w/(kind==0?3.5*least:least));w=max(w,least); // a cold trail kilometres away is pale, not a bright thread
 // Seen from its end a ribbon has no width.
 // Along the road of light one sees through it: it must not stand before the lens like four bars.
 float skew=kind==3?smoothstep(.002,.02,l):kind==2?smoothstep(.02,.14,l)*(.22+.78*smoothstep(.15,.75,l)):smoothstep(.02,.14,l);
 rel=a.xyz+x*s*w;sideways=x;lean=l;at=vec2(s,kind==2?b.y:lines[line].w-gone);how=vec4(a.w*(kind==3?(tip?smoothstep(.5,5.,gone)*mix(.05,1.,smoothstep(14.,80.,gone)):smoothstep(5.,46.,gone)):thin)*skew,kind==2?b.z:age,old,w);gl_Position=onScreen(rel);
 sunny=lampLight()*trailAir.x;skyward=(heavens(vec3(0.,1.,0.),7.)*2.2+vec3(.05,.07,.11))*trailAir.y;air=airTo(rel,max(a.y+eye.y,0.));
}`;
const fragment=flightHead+flightCommon+lampShape+`
in vec2 at;flat in int kind;flat in float own;in vec4 how;in float lean;in vec3 rel,sideways;flat in vec3 sunny,skyward;in vec4 air;out vec4 frag;
uniform sampler2D depth;uniform highp sampler3D curls;uniform vec4 shake,trailAir;
`+seenShape+`
void main(){
 float far=length(rel),v=at.x,z=sqrt(max(0.,1.-v*v)),w=how.w;if(how.x<=.002)discard;vec2 st=gl_FragCoord.xy*shake.zw;seenAt(st,length(sight(st)));float open_=openAt(far,w*.7+.02);
 float foot=far*lens.x,sum,ragged;vec3 d=rel/far;
 if(kind==2){
  // Light that the drives leave behind: a bundle of threads that part and find together again, spun out of one short bright root.
  float x=v*w,s=how.y,fine=max(foot,.004);
  vec4 n=textureLod(curls,vec3(at.y/430.,x*.16/(1.+.02*s)+own,own+.3),0.),e=textureLod(curls,vec3(at.y/150.,x*.52/(1.+.02*s)+own,.6-own),0.);
  float a=abs(n.b-.5+.20*(e.a-.5)),b=abs(n.a-.5+.26*(e.b-.5)),c=abs(e.b-.5+.12*(n.a-.5)),t0=.0085+.125*fine/w,threads=1.*exp(-a*a/(t0*t0))+.75*exp(-b*b/(t0*t0*.6))+.5*exp(-c*c/(t0*t0*1.6));
  float beat=.35+1.3*smoothstep(.55,1.05,n.r*.5+e.r*.55),in_=exp(-v*v*3.4)*z,root=exp(-s/1.2);
  sum=how.x*open_*smoothstep(1.5,16.,far)*in_*(threads*beat*(.20+.80*exp(-s/34.))*.82+.04*beat+root*1.3*exp(-v*v*7.));
  frag=vec4(mix(vec3(.13,.27,1.15),vec3(.62,.84,1.18),sat(sum*.55))*sum*1.7*trailAir.z,0.);return;
 }
 if(kind==3){
  // Threads of glowing gas. The air has hold of them: each wanders its own way, curls up, crosses the others and parts from them, the more the older
  // it is. One in each line is hot, the rest are wisps round it. They cool from white through ice blue to a trace of violet and go out in pieces.
  float x=v*w,s=at.y,old=how.z,stir=1.-exp(-how.y*3.),thin=.85*foot,cool=pow(1.-old,1.5),lod=log2(96.*foot/max(lean,.06));bool tip=own>2.7;float size=tip?7.:15.;vec3 all_=vec3(0.);
  for(int i=0;i<4;i++){
   float j=float(i),a=own*17.+j*.29;vec4 n=textureLod(curls,vec3(s/230.+.23*j,a,how.y*.10),max(0.,lod-7.8)),e=textureLod(curls,vec3(s/47.+.41*j,a*1.7+.3,how.y*.33),max(0.,lod-5.5)),
    f=textureLod(curls,vec3(s/size+.37*j,x*.55/size+a*2.3,how.y*.9),max(0.,lod-log2(size)));
   float c=((j-1.5)*.20+1.5*(n.b-.5)+(.25+1.0*stir)*(e.a-.5))*w+(tip?.55:1.5)*stir*(f.a-.5),t=(tip?.006:.011)*(.3+1.5*n.a)*(i==0?1.:2.6)+(tip?.10:.24)*pow(old,.85)*(.35+1.3*e.b),y=abs(x-c),
    hot=smoothstep(.55+.22*old,1.02+.10*old,n.r*.5+e.g*.5),alive=smoothstep(.9*old,.9*old+.42,.25+.45*f.g+.55*e.g),line=exp(-y*y/max(t*t,thin*thin))*t/max(t,thin)*(.032/(.032+t))+.10*exp(-y/(.06+2.2*t+thin));
   float I=line*(.10+1.9*hot)*alive*(.45+1.1*f.r*f.r)*(i==0?1.25:.42-.07*j);all_+=mix(mix(vec3(.20,.15,.74),vec3(.24,.50,1.24),sat(cool*2.2)),vec3(.90,1.,1.12),sat(I*1.2*cool+.4*hot-.12))*I;
  }
  vec4 m=textureLod(curls,vec3(s/62.,x*.16+own,how.y*.2),max(0.,lod-6.));all_+=vec3(.16,.31,.98)*(tip?.010:.055)*exp(-v*v*2.8)*smoothstep(.45,1.02,m.g)*stir;
  all_*=1.5*how.x*open_*cool*smoothstep(1.5,7.,far)*z;if(all_.b<=.0015)discard;frag=vec4(all_*trailAir.z,0.);return;
 }
 if(kind==0){
  // Steam first tears into lumps, then smears out into a soft road.
  // The lumps grow with its age: small ones give way to large ones, but none of them slides.
  vec3 u=vec3(v*w,at.y,how.y*.5);float grown=smoothstep(.6,3.4,w),lod=log2(96.*foot/max(lean,.08));
  vec4 n=mix(textureLod(curls,u/4.+.17,max(0.,lod-2.)),textureLod(curls,u/13.+.17,max(0.,lod-3.7)),grown),e=mix(textureLod(curls,u/1.3+.5,max(0.,lod+.6)),textureLod(curls,u/4.+.6,max(0.,lod-1.)),grown);
  ragged=smoothstep(1.02,.25,abs(v)+(n.r-.72)*1.15+(e.g-.72)*.65)*(.30+1.05*smoothstep(.36,.66,textureLod(curls,vec3(at.y/260.,own,.6),0.).b+.3*(n.b-.5)));
  sum=ragged*z*how.x*(.55+.9*n.g*n.g)*2.1/(1.+.32*how.y)*smoothstep(.07,.34,how.y)*smoothstep(1.2,3.2,far/w)*(1.-smoothstep(.55,1.,how.z));
 }else{
  vec4 n=textureLod(curls,vec3(at.y/17.,v*.12+own,how.y*.3),0.),e=textureLod(curls,vec3(at.y/5.,v*.25,how.y*.7)+.4+own,1.);float s=v-.5*(n.b-.5)*sat(how.y*2.);
  ragged=exp(-s*s*5.);sum=ragged*how.x*.50*pow(.034/max(w,.034),.55)*mix(1.,.25+1.7*smoothstep(.60,1.10,n.r*.6+e.g*.45),smoothstep(.0,.25,how.z))*pow(1.-how.z,1.6);
 }
 float a=(1.-exp(-sum))*open_*smoothstep(.6,4.,far);if(a<=.002)discard;
 float f=max(0.,dot(d,sunDir)),side=dot(normalize(sideways*v-d*z),sunDir);
 vec3 c=vec3(.93,.96,1.)*(sunny*(.34+.30*side+2.6*pow(f,10.)+.5*pow(f,3.))+skyward+lampair(rel)*2.);
 frag=vec4((c*air.a+air.rgb)*a*trailAir.z,a);
}`;
function setup(){
 if(tex)return;tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,2*N,LINES);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
}
const clear=()=>{for(const l of lines)l.n=0;old=null};
// Lays point p of line i, if it is far enough from the last one.
function lay(i,p,force,gap){
 const l=lines[i],A=trails.anchor,d=l.n?Math.hypot(p[0]-l.p[0],p[1]-l.p[1],p[2]-l.p[2]):0;
 if(l.n&&d>Math.max(90,gap*7)){l.n=0}
 if(!l.n){if(force<.01)return;l.long=0}
 if(l.n&&d<gap)return;
 l.run+=d;if(l.run>=LAP){l.run-=LAP;l.laps++}l.long+=d;if(!l.kind)force*=smooth(0,260,l.long);l.head=(l.head+1)%N;l.n=Math.min(N,l.n+1);l.p[0]=p[0];l.p[1]=p[1];l.p[2]=p[2];
 const o=8*(i*N+l.head);data[o]=p[0]-A[0];data[o+1]=p[1]-A[1];data[o+2]=p[2]-A[2];data[o+3]=force;data[o+4]=trails.clock;data[o+5]=l.run;data[o+6]=l.laps;data[o+7]=0;
 gl.bindTexture(gl.TEXTURE_2D,tex);gl.texSubImage2D(gl.TEXTURE_2D,0,2*l.head,i,2,1,gl.RGBA,gl.FLOAT,data,o);
}
add({name:'trails',order:-2,jobs:()=>({craftTrails:{vertex,fragment}}),
 ready(){setup()},reset(why){if(why!=='round')clear()},free(){if(tex)gl.deleteTexture(tex);tex=null;clear()},
 tick(dt,q,c){
  const T=trails,k=craft;T.clock+=dt;if(!tex)setup();for(let i=0;i<3;i++)T.at[i]=q.p[i];
  if(T.clock>3000){clear();T.clock=0} // once in fifty minutes
  if(lines.every(l=>!l.n))T.anchor=q.p.map(x=>Math.round(x/64)*64);
  // How hard it is pulled round: the part of its acceleration that lies across its way, m/s2.
  if(old&&dt>0){const a=[0,1,2].map(i=>(k.v[i]-old[i])/dt),v=Math.max(1,k.speed),s=dot3(a,k.v)/(v*v),b=Math.hypot(a[0]-k.v[0]*s,a[1]-k.v[1]*s,a[2]-k.v[2]*s);if(b<900)T.load+=(b-T.load)*ease(7,dt)}
  old??=[0,0,0];for(let i=0;i<3;i++)old[i]=k.v[i];
  const rho=k.rho??1,y=q.p[1],away=!T.on||k.down||(trip.warp||0)>.02||k.speed>6000,damp=T.damp??smooth(.30,.85,rho);
  // High up the steam of the engines freezes, here more, there less.
  const moist=.55+.45*Math.sin(q.p[0]/5200+1.3*Math.sin(q.p[2]/7900))*Math.sin(q.p[2]/6100+.7);T.cold=away?0:smooth(5200,7400,y)*(1-smooth(14000,19000,y))*(.35+.65*moist);
  const [X,Y,Z]=q.axes,many=spotsOf('tip');
  // The white fire's threads: brightest where it was lit, faint where there is no air that would hold them.
  const W=streams.white,none=!T.on||k.down||(trip.warp||0)>.02,held=.42+.58*smooth(.004,.12,rho);let all=0;for(let i=0;i<4;i++)all+=.25*Math.min(1,W.amount[i]);
  // Near the hole nobody can lay points, so fast is it there: the white fire draws the road of light then, thinner than the jump does.
  T.road=T.hold??(k.down?0:Math.max(smooth(.02,.30,trip.warp||0),k.speed>3e5?.40*all:0));
  for(let i=0;i<LINES;i++){
   const l=lines[i],m=i&7,e=m<4?null:m-4<many?spot('tip',m-4)?.at:null;l.force=0;if(m>=4&&!e){l.n=0;state[4*i]=0;continue}
   const p=m<4?drive.at[m]:[0,1,2].map(m=>q.p[m]+X[m]*e[0]+Y[m]*e[1]+Z[m]*e[2]);
   l.force=i>7?none?0:held*smooth(30,140,k.speed)*(m<4?1.15*Math.min(1,W.amount[m])+1.6*W.kick[m]:.62*all+1.3*(k.punch||0)*all):i<4?T.cold*smooth(35,95,k.speed)*drive.lit[i]*(.35+.65*Math.min(1,drive.push[i]+drive.burn[i])):away?0:damp*smooth(45,230,T.load)*smooth(60,130,k.speed);
   const life=LIFE[l.kind],gap=clamp(k.speed*life/(N-10),i>7?1.2:i<4?5:.7,1500);
   lay(i,p,l.force,gap);
   // The last one is gone when it is too old.
   while(l.n){const o=8*(i*N+(l.head-l.n+1+N)%N);if(T.clock-data[o+4]<=life)break;l.n--}
   state[4*i]=l.n;state[4*i+1]=l.head;state[4*i+2]=l.kind+4*l.laps;state[4*i+3]=l.run+(l.n?Math.hypot(p[0]-l.p[0],p[1]-l.p[1],p[2]-l.p[2]):0);
   for(let m=0;m<3;m++)live[4*i+m]=p[m]-q.p[m];live[4*i+3]=l.force;
   if(i<4&&T.road>.004){state[4*i]=N;state[4*i+1]=0;state[4*i+2]=2;state[4*i+3]=-(T.clock*900+137*i)%8100;live[4*i+3]=T.road*(.35+.65*drive.lit[i])}
  }
 },
 after(c,e){
  if(!lines.some(l=>l.n)&&trails.road<=.004)return;const A=trails.anchor,at=trails.at;
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(false);gl.bindVertexArray(null);
  give(F.P.craftTrails,{depth:F.depth,...vapourWay(),marks:{tex},curls:vapour.curl,...F.skyMaps},{...e.shared,lines:state,ends:live,trailFrom:[A[0]-at[0],A[1]-at[1],A[2]-at[2]],craftFrom:[at[0]-c.eye[0],at[1]-c.eye[1],at[2]-c.eye[2]],trailClock:[trails.clock],roadWay:drive.way[0],trailAir:[lit.sun,lit.open,iris.gain,0],shake:shakeOf(e)});
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*N+2,LINES);gl.disable(gl.BLEND);gl.depthMask(true);
 }});

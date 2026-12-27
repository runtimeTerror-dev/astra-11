// Shaders of the sky from close up, see hole/close.js.
import {mix,smooth} from '../base/maths.js';
import {gasFlow,gasLeg,gasShape,KEPT,MORE} from './paint.glsl.js';
import {meshProgram} from '../render/programs.js';
import {flatHead,flightHead} from '../render/shared.glsl.js';
import {carve,gasSource,skyText,starKernel} from '../sky/trace.glsl.js';

// ---- The light around the craft, for whoever draws something in it. d: in the axes of the map at the
// camera. width: over what angle it is wanted.
export const closeLightShape=`
uniform sampler2D closeEnv;
vec3 closeLight(vec3 d,float width){d=normalize(d);return textureLod(closeEnv,vec2(atan(d.x,d.z)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5),log2(max(1.,width*10.2))).rgb;}
`;
const eyeHead=`
uniform mat4 eyeForm;  // 1 and a direction to energy, spin, lift and way out of the light from there
uniform mat3 eyeLook;  // pixel to direction. All around: from the axes of the map
uniform vec4 eyeAt;    // 1/r of the eye, cosine of its latitude, where its light clock starts, 1 close to the horizon and 2 inside
uniform vec4 eyeSize;  // 1: all around, scale of the way out, how open the view of the hole is, how far the plane is out of the way
float eyeIn=1.,eyeE=1.,eyeRoot=1.,eyeWide=0.;
bool eyeDark=false;
vec3 eyeWay(vec4 q){return vec3(q.y/eyeAt.y,q.z,q.w*eyeSize.y)/q.x;} // plane, and the pull inward
vec3 eyeRound(vec2 t){float a=(t.x-.5)*6.28318531,b=(t.y-.5)*3.14159265;return vec3(cos(b)*sin(a),sin(b),cos(b)*cos(a));}
vec2 eyeAim(vec2 t){
 vec4 q=eyeForm*vec4(1.,normalize(eyeLook*(eyeSize.x>.5?eyeRound(t):vec3(t*2.-1.,1.))));
 eyeDark=q.x<=1.e-4;q.x=max(q.x,1.e-4);
 vec3 a=eyeWay(q);eyeE=q.x;eyeIn=a.z>0.?1.:-1.;eyeRoot=abs(a.z);
 return a.xy;
}
`,eyeRules=`
float eyeWind(float r){float m=2.*massBH-outerH,d=outerH-m;return rotationA/max(d,1.e-3)*log(max(1.e-9,(r-outerH)/(r-m)));}
float eyeStar(float r){const float rs=2.*massBH;float m=rs-outerH;return r+rs/max(outerH-m,1.e-3)*(outerH*log(max(.00001,(r-outerH)/rs))-m*log(max(.00001,(r-m)/rs)));}
// Coordinates that pass the horizon, for an eye close to it. The far observer's own fail there.
// This goes from those to the picture's: azimuth and light time at a radius.
vec2 eyeFlat(vec2 path,float r){return eyeAt.w>.5?vec2(path.x-eyeWind(r),path.y+2.*eyeStar(r)-r):path;}
// Light that would have to come out of another world's hole. None does.
bool eyeBeyond(){return outerH*outerH+rotationA*(rotationA-axial)<=0.;}
// Pull inward at the eye.
float eyeStart(){float u=eyeAt.x,a=rotationA;return eyeIn*sqrt(max(0.,1.+u*u*(a*a-B2+u*(2.*massBH*C-a*a*carter*u))));}
// How far a path is from those that circle the hole for ever. Positive ones lead out. All around
// the eye it grows from the edge of the shadow to the point right behind it.
float eyeEdge(float b,vec2 rim,vec2 dir,float cs,float sn){
 float u=eyeAt.x,a=rotationA,m=massBH,k=dir.y*dir.y+dir.x*dir.x*sn*sn;
 float A=1.+a*a*u*u*(1.+sn*sn+2.*m*u*cs*cs+a*a*u*u*sn*sn),B=4.*m*a*u*u*u*dir.x*cs,G=u*u*(1.-2.*m*u+a*a*u*u*k);
 float most=G>1.e-5?2.*A/(B+sqrt(B*B+4.*A*G)):1.e4;
 bool outside=u*rim.y<1.;
 eyeWide=eyeIn>0.?b:min(2.*most-b,b+2.);
 if(eyeDark||u*outerH>1.&&outerH*outerH+a*a-a*dir.x*b*cs<=0.)return -1.e4;
 return outside?(eyeIn>0.?b:2.*most-b)-rim.x:rim.x-(eyeIn>0.?2.*most-b:b);
}
`,eyeDrift=`
 if((eyeAt.w>.5||du<0.)){
  float D=1.-2.*massBH*u+a*a*u*u,v=max(u,.02);
  if(eyeAt.w>.5){float X=du<0.?C*u*u/max(p-du,1.e-5):(p+du)/max(D,1.e-4);return vec2(a-a*X,a*(axial-a*(1.-z*z))+p/(v*v)+2.*massBH*X/v);}
  return vec2(-a*(p-D)/max(.0005,D),(1.+a*a*u*u)*(p-du)/(max(.0005,D)*v*v)+a*(axial-a+a*z*z));
 }
`;
// Everything about light near the hole that needs no gas: the page's own rules of motion.
export const closeRules=skyText(()=>{const g=gasSource(),a=g.indexOf('const float massBH='),b=g.indexOf('vec4 hermite(',a);return `
uniform vec4 cam,frame;uniform vec4 events;
const float pi=3.14159265,tau=6.28318531;
float sq(float x){return x*x;}
float gauss(float x){return exp(-x*x);}
mat2 rot(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
float texel;
`+eyeHead+carve(g.slice(a,b),[['vec2 drift(float u,float z,float du){\n float a=rotationA;\n float p=1.+a*(a-axial)*u*u;\n',eyeRules+'vec2 drift(float u,float z,float du){\n float a=rotationA;\n float p=1.+a*(a-axial)*u*u;'+eyeDrift]])+`
vec2 rimAt(vec2 dir){return textureLod(criticalMap,vec2((512.5+512.*dir.x)/1025.,.5),0.).rg;}
// R at the eye as a function of b: x-y*b-z*b*b.
vec3 eyePull(vec2 dir){
 float u=eyeAt.x,a=rotationA,m=massBH,cs=cos(cam.x),sn=sin(cam.x),k=dir.y*dir.y+dir.x*dir.x*sn*sn;
 return vec3(1.+a*a*u*u*(1.+sn*sn+2.*m*u*cs*cs+a*a*u*u*sn*sn),4.*m*a*u*u*u*dir.x*cs,u*u*(1.-2.*m*u+a*a*u*u*k));
}
// The angle from the way in, 0 to pi, that a path has at the eye. No motion in it.
float eyeAngle(vec2 dir,float b,float way){vec3 q=eyePull(dir);return atan(b*eyeAt.x,way*sqrt(max(0.,q.x-b*(q.y+b*q.z))));}
float eyeReach(vec2 dir,float eta){vec3 q=eyePull(dir);float s=sin(eta),c=cos(eta);return 2.*s*q.x/max(1.e-5,s*q.y+sqrt(max(0.,sq(s*q.y)+4.*(sq(eyeAt.x*c)+s*s*q.z)*q.x)));}
// Where the shadow ends in that direction.
float eyeShade(vec2 dir){vec2 r=rimAt(dir);return eyeAngle(dir,r.x,eyeAt.x*r.y<1.?1.:-1.);}
void eyePath(vec2 dir,float b,float way,out vec4 y,out vec4 v,out vec2 path){
 float a=rotationA,cs=cos(cam.x),sn=sin(cam.x);vec2 xy=b*dir;
 axial=xy.x*cs;B2=b*b-sq(a*sn);carter=sq(xy.y)+(sq(xy.x)-a*a)*sn*sn;C=carter+sq(axial-a);eyeIn=way;
 y=vec4(eyeAt.x,0.,cs,sn);v=vec4(eyeStart(),xy.x,-xy.y*sn,xy.y*cs);path=vec2(0.,eyeAt.z);
}
// One step. turned: the angle that the path turns about the hole meanwhile.
void eyeStep(float h,inout vec4 y,inout vec4 v,inout vec2 path,out float turned){
 vec4 f=accel(y),yh=y+.5*h*v,fh=accel(yh),fm=accel(yh+.25*h*h*f),fe=accel(y+h*v+.5*h*h*fh),end=y+h*v+h*h*(f+fh+fm)/6.,vel=v+h*(f+fe+2.*(fh+fm))/6.,mid=(y+end)*.5+.125*h*(v-vel);
 path+=(h/6.)*(drift(y.x,y.w,v.x)+4.*drift(mid.x,mid.w,1.5*(end.x-y.x)/h-.25*(v.x+vel.x))+drift(end.x,end.w,vel.x));
 turned=2.*asin(min(1.,.5*length(end.yzw-y.yzw)));y=end;v=vel;
}
`});
// Where paths from the eye end among the stars: by direction around the hole, and by the angle
// from the edge of the shadow, in equal steps of its logarithm. x: angle from the way to the
// hole, whole turns included. y: sine of the angle out of the plane.
export const OUT={w:256,h:256,near:.0015};
// Inside the horizon two paths may have the same angle. There the distance itself tells them apart.
const eyePart=`
float eyeSpan(float edge){return mix(pi-edge,1.5,max(0.,eyeAt.w-1.));}
float eyePart(float b,float eta,float edge,float rim){return mix(eta-edge,1.5*(1.-b/rim),max(0.,eyeAt.w-1.));}
`,eyeOuts=eyePart+`
uniform highp sampler2D eyeOut;
vec3 eyeEnds(vec2 dir,float b,float eta){
 vec2 rim=rimAt(dir);float edge=eyeAngle(dir,rim.x,eyeAt.x*rim.y<1.?1.:-1.),x=max(0.,eyePart(b,eta,edge,rim.x)),s=log(max(x/${OUT.near},1.))/log(eyeSpan(edge)/${OUT.near});
 return vec3(textureLod(eyeOut,vec2(atan(dir.y,dir.x)/tau,(clamp(s,0.,1.)*${OUT.h-1}.+.5)/${OUT.h}.),0.).xy,x);
}
`;
export const closeOuts=()=>closeRules()+eyePart+`
uniform vec4 eyeTurn; // sine and cosine of the latitude on the map, azimuth of the path over that of the map
void main(){
 float psi=uv.x*tau,edge;vec2 dir=vec2(cos(psi),sin(psi)),path,rim=rimAt(dir);edge=eyeShade(dir);
 float x=${OUT.near}*exp((gl_FragCoord.y-.5)/${OUT.h-1}.*log(eyeSpan(edge)/${OUT.near})),b,way=cos(edge+x)>0.?1.:-1.,sweep=0.,turned;
 if(eyeAt.w>1.){float lo=0.,hi=rim.x;way=-1.;for(int i=0;i<24;i++){b=.5*(lo+hi);if(eyePart(b,eyeAngle(dir,b,-1.),edge,rim.x)>x)lo=b;else hi=b;}}else b=eyeReach(dir,edge+x);
 vec4 y,v;eyePath(dir,b,way,y,v,path);
 float angle=.055+.075*smoothstep(0.,.3,x),out_=0.;
 for(int i=0;i<200;i++){
  float h=min(angle/max(.62,length(v.yzw)),.2*max(y.x,1.)/max(abs(v.x),1.e-3));
  vec4 y0=y,v0=v;vec2 was=path;eyeStep(h,y,v,path,turned);
  if(y.x<=0.&&v.x<0.){
   float t=clamp(y0.x/(y0.x-y.x),0.,1.);for(int k=0;k<2;k++){float o=1.-t,x=mix(y0.x,y.x,t*t*(3.-2.*t))+h*t*o*(o*v0.x-t*v.x);t=clamp(t-x/min(-1.e-6,h*mix(v0.x,v.x,t)),0.,1.);}
   float o=1.-t;y.yzw=normalize(mix(y0.yzw,y.yzw,t*t*(3.-2.*t))+h*t*o*(o*v0.yzw-t*v.yzw));path=mix(was,path,t);sweep+=t*turned;out_=1.;break;
  }
  sweep+=turned;
  if(y.x*outerH>=.9999&&v.x>0.)break;
 }
 vec3 n=y.yzw;n.xy=rot(path.x+eyeTurn.z)*n.xy;
 vec2 side=vec2(n.x,eyeTurn.y*n.z-eyeTurn.x*n.y);float front=-eyeTurn.y*n.y-eyeTurn.x*n.z,flat_=pi-sweep,full_=atan(dot(side,dir),front);
 frag=vec4(flat_+mod(full_-flat_+pi,tau)-pi,dot(side,vec2(-dir.y,dir.x)),b,out_);
}`;
// How much brighter light of a warmth looks when the eye's place and motion shift it by k. As the fourth
// power, as in the still views, until most of it has gone on into the ultraviolet.
export const eyeGlow=`
float eyeGlow(float T,float k){float a=min(T,5650.),b=min(T*k,5650.);return sq(sq(b/a))*(exp(22135./max(T,5650.))-1.)/(exp(22135./max(T*k,5650.))-1.);}
// The eye soon takes light that its place and motion have shifted for white. So the gas keeps its colours, and only its brightness
// follows the whole of the shift.
float eyeWhite(float k){return k>1.?1.+.25*(1.-exp(4.-4.*k)):k;}
`,glowOf=(T,k)=>(Math.min(T*k,5650)/Math.min(T,5650))**4*(Math.exp(22135/Math.max(T,5650))-1)/(Math.exp(22135/Math.max(T*k,5650))-1);
// ---- How the picture moves. For a coarse net of lines of sight and eight distances along each: where on
// screen the matter that is there now was one frame ago. Both frames are followed through the field, with
// their own eyes, so that the shift holds for every bend and every order of the image.
export const SHIFT={w:96,h:54,across:4,down:2,rows:3,first:.012,by:3.2,far:[-4.6,-2.6,-1.3,-.3,.7,2,4.5]};
// The distances: near the disk each some times the last, far out around the hole.
export const eyeMarks=r=>{const k=smooth(3,5.5,r);return [...SHIFT.far.map((o,i)=>Math.exp(mix(Math.log(SHIFT.first*SHIFT.by**i),Math.log(Math.max(.05,r+o)),k))),0]};
const eyeFlow=`
uniform highp sampler2D flow;
uniform vec4 eyeMark[2];
// The place of a distance among those that are known. Below 0: the stars.
float markOf(float far){
 if(far<0.)return ${SHIFT.across*SHIFT.down-1}.;
 int a=0;for(int k=1;k<${SHIFT.across*SHIFT.down-2};k++)if(far>eyeMark[k/4][k%4])a=k;
 // What is near moves by as much more as it is nearer.
 int b=a+1;float x=eyeMark[a/4][a%4],y=eyeMark[b/4][b%4],d=clamp(far,x,y);return float(a)+(1./x-1./d)/(1./x-1./y);
}
// Shift of the edge of the shadow. What has gone around the hole more than half a turn clings to it.
vec2 edgeFlow(vec2 at){const vec2 n=vec2(${SHIFT.w}.,${SHIFT.h}.);return textureLod(flow,(.5+clamp(at,0.,1.)*(n-1.)+n*vec2(0.,${SHIFT.down}.))/(n*vec2(${SHIFT.across}.,${SHIFT.rows}.)),0.).xy;}
// Shift on screen in one frame of what lies there.
vec2 flowAt(vec2 at,float mark){
 const vec2 n=vec2(${SHIFT.w}.,${SHIFT.h}.),all=n*vec2(${SHIFT.across}.,${SHIFT.rows}.);float a=min(floor(mark),${SHIFT.across*SHIFT.down-1}.),f=mark-a;vec2 p=.5+clamp(at,0.,1.)*(n-1.);
 vec2 A=textureLod(flow,(p+n*vec2(mod(a,${SHIFT.across}.),floor(a/${SHIFT.across}.)))/all,0.).xy;if(f<=0.)return A;
 a+=1.;return mix(A,textureLod(flow,(p+n*vec2(mod(a,${SHIFT.across}.),floor(a/${SHIFT.across}.)))/all,0.).xy,f);
}
`;
// ---- The gas on the way. The legs of a path are as long as the layers of the gas are thick, near
// the eye shorter, and outside of the gas as long as the bend of light allows.
export const closeMarch=()=>closeRules()+gasShape+eyeGlow+gasLeg+eyeFlow+`
uniform vec4 eyeWalk;  // first leg, growth with the distance, layers per leg, longest leg in log radius
uniform vec4 eyeClock; // clock at the eye, seconds per unit of light time, angle of a pixel, which sample of the pattern
uniform vec2 eyeBroad; // how many pixels a ray stands for, at rest and where the gas rushes by
uniform float eyeGain; // how far the eye is open
// What gets through the first pass at a radius. From afar the hot inner flow is thin, as in the still views.
float ringOpen(float through,float r){return r>0.?1.-(1.-through)*(1.-.87*(1.-eyeSize.z)*(1.-smoothstep(.71,1.27,r))*smoothstep(0.,.58,hole.w)):through;}
// Of what this leg has handed on: the light that would have come from it. Where there is no room for all layers the one that shows least is
// taken back, and its light comes with the rest.
float gasGone=0.;float gasShows(vec4 o){return o.r+o.g+.1*(1.-o.a);}
void eyeChoose(int had,float through,float g,float seen,inout vec3 sum){
 for(int k=had;k<${KEPT+MORE};k++){if(k>=gasCount)break;vec4 o=gasOwed[k];float T=max(o.y,1000.);gasOwed[k]=vec4(through*o.x*sq(g*g)*eyeGlow(g*T,seen)*gasWarm(g*eyeWhite(seen)*T),o.z);}
 for(int n=0;n<${MORE};n++){
  if(gasCount<=${KEPT})break;int i=0;float least=1.e9;
  for(int k=0;k<${KEPT+MORE};k++){if(k>=gasCount)break;float w=gasShows(gasOwed[k]);if(w<least){least=w;i=k;}}
  vec4 o=gasOwed[i];gasGone=max(gasGone,least);sum+=o.rgb;gasAside*=o.a;gasCount--;
  for(int k=i;k<${KEPT+MORE-1};k++){if(k>=gasCount)break;uvec4 q=gasKept[k+1];q.w=(q.w&~(255u<<11u))|uint(float(q.w>>11u&255u)*sqrt(o.a)+.5)<<11u;gasKept[k]=q;gasOwed[k]=gasOwed[k+1];}
  gasKept[gasCount]=uvec4(0u);
 }
}
// The next ray may have taken back another one. So those that show hardly more than what was taken back fade.
void eyeSettle(inout vec3 sum){
 float veil=1.;if(gasGone>0.)for(int k=0;k<${KEPT};k++){
  if(k>=gasCount)break;vec4 o=gasOwed[k];uvec4 q=gasKept[k];float s=smoothstep(1.,2.2,gasShows(o)/gasGone);
  sum+=(1.-s)*o.rgb;q.w=(q.w&~(255u<<11u|31u<<19u))|uint(float(q.w>>11u&255u)*sqrt(veil)+.5)<<11u|uint(float(q.w>>19u&31u)*s+.5)<<19u;gasKept[k]=q;veil*=1.-(1.-s)*(1.-o.a);
 }
}
void main(){
 vec2 xy=eyeAim(uv);float b=max(1.e-5,length(xy));vec2 dir=xy/b,path;
 frag=also=vec4(0.);for(int i=0;i<${KEPT+MORE};i++){gasKept[i]=uvec4(0u);gasOwed[i]=vec4(0.);}
 if(eyeDark)return;
 vec4 y,v;eyePath(dir,b,eyeIn,y,v,path);
 if(y.x*outerH>=.9999&&(v.x>0.||eyeBeyond()))return;
 float seen=1./eyeE,rim=rimAt(dir).y,far=0.,turn=0.,fired=0.,through=1.,open=-1.,w=max(length(v.yzw),.62),most=0.,where=0.,bent=0.,inside=y.x*rim>1.?1.:0.;
 // All rays walk in step: neighbours have to meet a crest in the same way, or its edge is torn.
 float leg=eyeWalk.x,room=abs(eyeAngle(dir,b,eyeIn)-eyeShade(dir))/(2.*length(eyeLook[1])*dFdy(uv.y)); // how many rays lie between this one and the edge of the shadow
 // What rushes by has no long past to be gathered from. There a ray stands for more, or thin threads would fall into dots.
 float pace=eyeSize.x>.5?0.:length(flowAt(uv,2.)*frame.xy)*eyeMark[0].z;
 gasShut=0.;float shutAt=-1.,shutBy=0.;vec3 sum=vec3(0.);vec4 f=accel(y);vec2 d0=drift(y.x,y.w,v.x),A=eyeFlat(path,1./y.x);bool gone=false;float crossed=0.;
 // How often it has gone through the plane of the disk. Where it does so far out counts as well, or neighbours would not know each other's layers.
 int planes=y.w*cam.x<0.?1:0;
 for(int i=0;i<180;i++){
  float r=1./y.x,z=abs(y.w),speed=max(abs(v.x),1.e-3),h=min(.13/w,.16*max(y.x,.12)/speed);
  bool gas=r<6.5&&z<gasTop;gasPlane=planes;
  // Light that goes round the hole close by changes too fast from ray to ray. That comes on bit by bit: over the poles the ring lies just where it began at once, and was cut in two.
  float round_=smoothstep(4.,5.8,turn);gasRay=vec2(v.x<0.?-1.:1.,eyeSize.x>.5||turn>9.?0.:mix(1.,smoothstep(2.5,7.,room),round_));gasSpread=eyeSize.x<.5?.3/max(room,1.)*round_:0.;
  if(y.x>1.)h=min(h,.11*y.x/speed);
  if(gas){
   float j=abs(gasShell(z));
   h=min(h,min(eyeWalk.z*(.0063+.0016*max(0.,j-1.))/max(abs(v.w),1.e-4),eyeWalk.w*y.x/speed));
   h=min(h,leg/(r*r*seen));
  }else{
   if(z>=gasTop&&y.w*v.w<0.)h=min(h,max(.004,z-.985*gasTop)/abs(v.w));
   if(r>=6.5&&v.x>0.)h=min(h,max(.01,1./6.4-y.x)/speed);
  }
  vec4 fh=accel(y+.5*h*v+.125*h*h*f),fe=accel(y+h*v+.5*h*h*fh),end=y+h*v+h*h*(f+2.*fh)/6.,vel=v+h*(f+fe+4.*fh)/6.;
  if(end.x<=1.e-4){gone=true;break;}
  vec4 mid=(y+end)*.5+.125*h*(v-vel);
  vec2 d1=drift(end.x,end.w,vel.x),next=path+(h/6.)*(d0+4.*drift(mid.x,mid.w,1.5*(end.x-y.x)/h-.25*(v.x+vel.x))+d1),B=eyeFlat(next,1./end.x);
  float rm=1./mid.x,ds=h*rm*rm,step_=h*seen/(y.x*end.x);
  // The ring lies behind the first pass through the disk and before all later ones.
  if(open<0.&&(crossed>0.?abs(y.w)>.1:inside<.5?end.x*rim>.94||vel.x<0.:end.x*rim<1.06||vel.x>0.))open=ringOpen(through,crossed);
  if(crossed==0.&&y.w*end.w<=0.)crossed=1./mid.x;
  if(gas||abs(end.w)<gasTop&&end.x>1./6.5){
   if(mid.x*outerH<.97){
    float r1=1./end.x,turned=atan(end.z,end.y)-atan(y.z,y.y),depth,heat;turned-=tau*floor(turned/tau+.5);vec3 light;
    float az=atan(mid.z,mid.y)+.5*(A.x+B.x),late=eyeClock.y*(.5*(A.y+B.y)-eyeStar(rm));
    int had=gasCount;float g=shiftAt(mid.x,sign(v.x));gasShift=g;gasSeen=seen;gasLight=eyeGain*sq(g*g);gasStep(vec3(rm,mid.w,az),vec3(r1-r,end.w-y.w,turned+B.x-A.x),ds,eyeClock.x-late,eyeClock.z*(far+.5*step_)*mix(eyeBroad.x,eyeBroad.y,smoothstep(2.,10.,pace/(far+.5*step_))),depth,light,heat);
    // Within the still limit there is light without energy, which this way of counting cannot follow. It ends softly: by what it covers, not by how
    // dense it is, for a thirtieth of that still hides all.
    float soft=mix(1.,smoothstep(0.,.2,eyeE),smoothstep(2.2*massBH,1.9*massBH,rm));
    if(gasCount>had)eyeChoose(had,through*soft,g,seen,sum);
    if(depth>0.){
     heat=max(heat,1000.);float c=soft*(depth<.001?depth:1.-exp(-min(depth,30.))),bright=through*sq(g*g)*eyeGlow(g*heat,seen);
     vec3 add=c*light*gasWarm(g*eyeWhite(seen)*heat)/gasWarm(heat)*bright;sum+=add;fired+=gasFired*add.r;through*=1.-c;
     // Where the most light comes from the picture is held on to.
     float lit=add.r+add.g+1.5*gasKeptLight*bright;if(lit>most){most=lit;where=far+.5*step_;bent=turn;}
     if(through<(gasRay.y>.5&&gasCount<${KEPT}?.0002:.004)){through=0.;break;}
    }
   }else gasTread=vec2(99.);
  }else gasTread=vec2(99.);
  // Beyond the disk the midplane that was passed near the eye hides more than it does within the layers. Else the second image
  // of the disk shows through it, as straight lines across the threads in front. This comes on with the height, and for lines
  // of sight that stay flat with the way since then.
  if(gasShut>0.){
   if(shutAt<0.)shutAt=far;float k=max(smoothstep(.08,.11,abs(end.w)),smoothstep(.5,1.2,(far-shutAt)*end.x)),by=min(gasShut,30.)*k;
   if(by>shutBy){through*=exp(shutBy-by);gasAside*=exp(shutBy-by);shutBy=by;}if(k>=1.){gasShut=0.;shutAt=-1.;shutBy=0.;}if(through<.004){through=0.;break;}
  }
  if(y.w*end.w<0.){if(gasPlane==planes)gasWave=0;planes++;}
  far+=step_;leg=max(leg,eyeWalk.x+eyeWalk.y*far);turn+=h*w;
  y=end;v=vel;f=accel(y);d0=d1;path=next;A=B;
  if(y.x*outerH>=.9995&&v.x>0.||turn>11.){through=0.;break;}
  if(v.x<0.&&y.x<1./6.5&&y.x<eyeAt.x*.9){gone=true;break;}
 }
 if(open<0.)open=ringOpen(through,crossed>0.?crossed:1./y.x);
 eyeSettle(sum);
 if(most>0.)turn=bent;
 // The light around the craft comes with the eye's own shift in it.
 if(eyeSize.x>.5)sum=(sum+through*vec3(.004)*eyeGlow(6500.,seen))*eyeGain;
 frag=vec4(min(sum,vec3(3.e4)),through);also=vec4(open,most>0.?where:-1.,turn,fired>.12*sum.r?-most:most);
}`;
// The stars and the ring are drawn for every pixel of every frame.
const closeStars=skyText(()=>`
uniform mat3 skyTurn;uniform vec4 skyScale;
uniform mediump sampler2DArray skyDusts;uniform highp sampler3D skyCells;uniform sampler2D sky_gas,sky_turb;
float skyFar,skyNear,skyTurned,skyCap,skySide;vec2 skyFoot,skyTwo;vec3 skyBehind,skyStepX,skyStepY;
vec4 skyDust(vec3 d,float px){
 vec4 c=textureLod(skyDusts,vec3(atan(d.x,d.z)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5,0.),log2(px*.15915494*float(textureSize(skyDusts,0).x)));
 return vec4(c.rgb*c.rgb*.25,c.a*4.);
}
vec3 sky_starDirection(vec2 dir,float angle){float k=sqrt(max(0.,1.-skySide*skySide));return skyTurn*vec3(k*sin(angle)*dir+skySide*vec2(-dir.y,dir.x),k*cos(angle));}
`+starKernel());
export const closeFlow=()=>{
 let t=closeRules();const pairs=[['mat4','eyeForm'],['mat3','eyeLook'],['vec4','eyeAt'],['vec4','eyeSize']];
 for(const [k,n] of pairs){const re=new RegExp('uniform '+k+' '+n+';');if(!re.test(t))throw Error('flow: '+n);t=t.replace(re,`uniform ${k} ${n}A,${n}B;${k} ${n};`)}
 t=t.replace('uniform vec4 cam,frame;','uniform vec4 camA,camB,frame;vec4 cam;').replace('vec2 rimAt(','void eyeTake(bool now_){if(now_){eyeForm=eyeFormA;eyeLook=eyeLookA;eyeAt=eyeAtA;eyeSize=eyeSizeA;cam=camA;}else{eyeForm=eyeFormB;eyeLook=eyeLookB;eyeAt=eyeAtB;eyeSize=eyeSizeB;cam=camB;}}\nvec2 rimAt(');
 return t+gasFlow+`
uniform vec4 eyeClock; // clock now, clock then, seconds per unit of light time
uniform vec4 markA[2],markB[2]; // the distances now and then
uniform mat3 eyeTurned; // from a line of sight now to the same one in the lens of the last frame
// The place after a distance, seen from the axis, in the frame that the gas is known in. w: light time.
// Far out only the direction counts.
// A line of sight by its way around the hole and how far it passes from it, against the edge of the shadow on that side.
vec2 eyeEdge(vec2 at){vec2 xy=eyeAim(at);float b=max(1.e-5,length(xy));return xy/max(1.e-3,rimAt(xy/b).x);}
bool eyeLost;
vec4 eyePlace(vec4 y,vec2 path){float r=1./y.x,c=length(y.yz);vec2 to=eyeFlat(path,r);float a=atan(y.z,y.y)+to.x-cam.y;return vec4(vec3(c*cos(a),c*sin(a),y.w)*r,to.y-eyeStar(r));}
vec4 eyeTrace(vec2 at,float goal,bool ends,out vec3 along){
 eyeLost=false;
 vec2 xy=eyeAim(at);float b=max(1.e-5,length(xy));vec4 y,v;vec2 path;eyePath(xy/b,b,eyeIn,y,v,path);
 if(eyeDark||y.x*outerH>=1.&&eyeBeyond()){eyeLost=true;along=vec3(1.,0.,0.);return vec4(1.,0.,0.,0.);}
 // What falls in is followed to just before the horizon.
 const float brink=.9;bool deep=y.x*outerH>=brink&&v.x>0.;
 float seen=1./eyeE,far=0.,w=max(length(v.yzw),.62),turned;vec3 was=vec3(0.),here=vec3(0.);
 for(int i=0;i<70;i++){
  if(deep){eyeLost=ends;break;}
  float h=min(.15/w,.18*max(y.x,.12)/max(abs(v.x),1.e-3)),left=(goal-far)*y.x/seen,rest=1.-left*v.x;left=rest>0.?left*y.x/rest:1.;bool last=!ends&&left<=h;if(last)h=max(left,1.e-7);
  vec4 y0=y,v0=v;vec2 p0=path;eyeStep(h,y,v,path,turned);
  if(y.x<=1.e-4){float k=clamp((y0.x-1.e-4)/(y0.x-y.x),0.,1.);y=mix(y0,y,k);path=mix(p0,path,k);break;}
  far+=h*seen/(y0.x*y.x);
  if(y.x*outerH>=brink&&v.x>0.){float k=clamp((brink/outerH-y0.x)/max(1.e-6,y.x-y0.x),0.,1.);y=mix(y0,y,k);path=mix(p0,path,k);deep=true;continue;}
  if(last)break;
 }
 y.x=max(y.x,1.e-4);vec4 P=eyePlace(y,path);
 if(ends){along=vec3(0.);return vec4(normalize(P.xyz),0.);}
 // The way of the light there, as this frame has it.
 eyeStep(.004*y.x/max(1.,abs(v.x)),y,v,path,turned);along=normalize(eyePlace(y,path).xyz-P.xyz);return P;
}
void main(){
 vec2 tile=floor(gl_FragCoord.xy/vec2(${SHIFT.w}.,${SHIFT.h}.)),at=(mod(gl_FragCoord.xy,vec2(${SHIFT.w}.,${SHIFT.h}.))-.5)/vec2(${SHIFT.w-1}.,${SHIFT.h-1}.);
 // The third row: where the line of sight was that passed the edge of the shadow in the same way.
 if(tile.y>${SHIFT.down}.-.5){
  frag=vec4(0.);if(tile.x>.5)return;
  eyeTake(true);vec2 there=eyeEdge(at);vec3 q=eyeTurned*vec3(at*2.-1.,1.);vec2 guess=q.z>.05?q.xy/q.z*.5+.5:at;if(length(guess-at)>1.5)guess=at;eyeTake(false);const float e=.003;
  for(int i=0;i<3;i++){
   vec2 o=eyeEdge(guess),dx=(eyeEdge(guess+vec2(e,0.))-o)/e,dy=(eyeEdge(guess+vec2(0.,e))-o)/e,d=there-o;float D=dx.x*dy.y-dx.y*dy.x;
   if(abs(D)>1.e-6)guess+=clamp(vec2(d.x*dy.y-d.y*dy.x,dx.x*d.y-dx.y*d.x)/D,-.2,.2);
  }
  frag=vec4(at-guess,0.,1.);return;
 }
 float k=tile.x+tile.y*${SHIFT.across}.,goal=markA[int(k)/4][int(k)%4],back=markB[int(k)/4][int(k)%4];bool ends=k>${SHIFT.across*SHIFT.down}.-1.5;
 vec3 t0,t1;eyeTake(true);vec4 P=eyeTrace(at,goal,ends,t0);bool lost=eyeLost;
 vec3 q=eyeTurned*vec3(at*2.-1.,1.);vec2 guess=q.z>.05?q.xy/q.z*.5+.5:at;
 frag=vec4(0.);if(length(guess-at)>1.5)guess=at;
 eyeTake(false);const float e=.006;
 // What falls into the hole has no place of its own. It goes along with the view.
 for(int i=0;i<2;i++){
  if(lost)break;
  vec4 X=eyeTrace(guess,back,ends,t1);vec3 Y=P.xyz;lost=lost||eyeLost;
  if(!ends){float r=length(P.xyz),turn_=tau*gasRate(log(r/1.27))*((eyeClock.x-eyeClock.z*P.w)-(eyeClock.y-eyeClock.z*X.w));Y.xy=rot(-turn_)*Y.xy;}
  vec3 dx=eyeTrace(guess+vec2(e,0.),back,ends,t0).xyz-X.xyz;lost=lost||eyeLost;vec3 dy=eyeTrace(guess+vec2(0.,e),back,ends,t0).xyz-X.xyz,d=Y-X.xyz,T=ends?X.xyz:t1;lost=lost||eyeLost;if(lost)break;
  // It was as much nearer or farther then.
  if(!ends)back=max(.3*back,back+dot(d,T)/eyeE);
  // Only what lies across the path counts, and less where the bend of light draws the picture out to a thread.
  dx-=T*dot(dx,T);dy-=T*dot(dy,T);d-=T*dot(d,T);
  float xx=dot(dx,dx),xy_=dot(dx,dy),yy=dot(dy,dy),soft=3.e-4*(xx+yy)+sq(.06*e*(ends?1.:min(goal,4.))),dp=dot(dx,d),dq=dot(dy,d);
  guess+=clamp(vec2((yy+soft)*dp-xy_*dq,(xx+soft)*dq-xy_*dp)/((xx+soft)*(yy+soft)-xy_*xy_)*e,-.25,.25);
 }
 frag=vec4(at-guess,0.,1.);
}`;
};
// Beside the shadow light goes around the hole for so long that single values may be far off. The one of nine
// neighbours that lies nearest to all of them is taken.
export const closeCalm=`
uniform highp sampler2D src;
void main(){
 const ivec2 n=ivec2(${SHIFT.w},${SHIFT.h});ivec2 p=ivec2(gl_FragCoord.xy),t=(p/n)*n;vec2 v[9];float least=1.e9;frag=vec4(0.);
 for(int k=0;k<9;k++)v[k]=texelFetch(src,clamp(p+ivec2(k%3-1,k/3-1),t,t+n-1),0).xy;
 for(int k=0;k<9;k++){float sum=0.;for(int j=0;j<9;j++)sum+=distance(v[k],v[j]);if(k==4)sum=.8*sum-1.e-7;if(sum<least){least=sum;frag.xy=v[k];}}
}`;
// ---- The gas is traced for part of the pixels, each time at other places between them. The full picture
// is gathered over the frames, along with the gas.
export const closeGather=()=>eyeFlow+`
uniform highp usampler2D low;uniform highp sampler2D past,pastAlso;
uniform vec4 lattice; // offset of this frame's samples in pixels of the trace, 1 to forget, longest memory
uniform vec4 frame; // size, exposure
uniform vec2 raysAt; // how much of low is in use
layout(location=1) out vec4 kept;
vec3 pack(vec3 c){c=max(c,vec3(0.));c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),c.r-c.b,c.g-.5*(c.r+c.b));}
vec3 open_(vec3 k){float t=k.x-.5*k.z;vec3 c=vec3(t+.5*k.y,k.x+.5*k.z,t-.5*k.y);c=max(c,vec3(0.));return c/max(1.e-3,1.-max(c.r,max(c.g,c.b)));}
vec4 recall(vec2 st){
 vec2 size=vec2(textureSize(past,0)),p=st*size,c=floor(p-.5)+.5,f=p-c;
 vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;
 vec2 a=(c-1.)/size,b=(c+w2/w)/size,e=(c+2.)/size;
 vec4 s=vec4(0.);float k,sum=0.;
 k=w.x*w0.y;s+=textureLod(past,vec2(b.x,a.y),0.)*k;sum+=k;
 k=w0.x*w.y;s+=textureLod(past,vec2(a.x,b.y),0.)*k;sum+=k;
 k=w.x*w.y;s+=textureLod(past,b,0.)*k;sum+=k;
 k=w3.x*w.y;s+=textureLod(past,vec2(e.x,b.y),0.)*k;sum+=k;
 k=w.x*w3.y;s+=textureLod(past,vec2(b.x,e.y),0.)*k;sum+=k;
 return max(s/sum,vec4(0.));
}
void main(){
 vec2 L=raysAt,p=uv*L-lattice.xy;ivec2 m=ivec2(floor(p)),top=ivec2(L)-1;
 vec4 m1=vec4(0.),m2=vec4(0.),sum=vec4(0.);float all=0.,wide=0.,sure=0.,far=0.,weigh=1.e-6,opens=0.,fired=0.,first=1.e9,last=-1.,wild=.05,around=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  uvec4 q4=texelFetch(low,clamp(m+ivec2(x,y),ivec2(0),top),0);vec4 c=vec4(unpackHalf2x16(q4.x),unpackHalf2x16(q4.y)),a=vec4(unpackHalf2x16(q4.z),unpackHalf2x16(q4.w)),k=vec4(pack(c.rgb*frame.z),c.a);
  vec2 d=vec2(m+ivec2(x,y))+.5-p;float r=dot(d,d),w=exp(-6.*r)+1.e-5;vec2 e=max(vec2(0.),1.-d*d/2.25);float g=e.x*e.y;
  m1+=g*k;m2+=g*k*k;around+=g*a.z;wide+=g;sum+=k*w;opens+=a.x*w;fired+=a.w<0.?w:0.;a.w=abs(a.w);all+=w;sure=max(sure,exp(-.75*dot(d*frame.xy/L,d*frame.xy/L)));
  if(a.y>0.){float q=w*(a.w+1.e-4);far+=q*log(a.y);weigh+=q;first=min(first,a.y);last=max(last,a.y);}
 }
 m1/=wide;vec4 dev=sqrt(max(vec4(0.),m2/wide-m1*m1)),now_=sum/all;opens/=all;float memory=mix(lattice.w,4.,fired/all);
 far=weigh>2.e-6?exp(far/weigh):-1.;
 float cling=smoothstep(4.8,5.3,around/wide);vec2 st=uv-mix(flowAt(uv,markOf(far)),edgeFlow(uv),cling);float age=0.;vec4 k=m1;
 // Where near and far lie side by side, or behind each other, the picture goes along with the one that it was made of.
 float k1=markOf(first),k2=last>0.&&cling<.5?markOf(last):0.;
 if(last>0.&&k2-k1>.08){
  vec2 s1=uv-flowAt(uv,k1),s2=uv-flowAt(uv,k2);
  float d0=distance(pack(textureLod(past,st,0.).rgb*frame.z),now_.xyz),d1=distance(pack(textureLod(past,s1,0.).rgb*frame.z),now_.xyz),d2=distance(pack(textureLod(past,s2,0.).rgb*frame.z),now_.xyz);
  if(d1<d0&&d1<=d2){st=s1;far=first;}else if(d2<d0){st=s2;far=last;}
 }
 if(lattice.z<.5&&st.x>0.&&st.y>0.&&st.x<1.&&st.y<1.){
  vec4 h=recall(st),q=textureLod(pastAlso,st,0.);age=q.y;k=vec4(pack(h.rgb*frame.z),h.a);wild=mix(q.w,max(0.,now_.x-k.x),.12);
  // At rest all of the past is right. In motion the present knows better, but where it never comes to a decision:
  // a sheet seen edge on is met by some rays only. There the past is the mean of them.
  float pace=length((uv-st)*frame.xy);vec4 box=dev*mix(1.6,.35,smoothstep(.1*cling,mix(.3,1.5,cling),pace)*(1.-smoothstep(.015,.05,q.w)*(1.-smoothstep(1.,3.,pace))))+vec4(.002+.02*m1.x,.004,.004,.01),v=(k-m1)/box;float off=max(max(abs(v.x),abs(v.w)),max(abs(v.y),abs(v.z)));
  if(off>1.){k=m1+(k-m1)/off;age=min(age,mix(12.,3.,clamp(off-1.,0.,1.)));}
  float a=clamp(max(sure/(age+sure),sure/memory),0.,1.);
  // Where the past knows nothing the present is taken softer, or the coarse net would show.
  k=mix(k,mix(now_,m1,max(smoothstep(.35,.9,a),max(.7*smoothstep(1.,5.,off),smoothstep(6.,16.,off)))),a);opens=mix(q.x,opens,a);age=min(age+sure,lattice.w);
 }else age=.35;
 frag=vec4(open_(k.xyz)/frame.z,clamp(k.w,0.,1.));kept=vec4(opens,age,cling>.5?1.e3:far,wild);
}`;
// ---- The stars and the lines of the ring, for every pixel of every frame.
export const closeShow=()=>{const g=gasSource(),part=(a,b)=>g.slice(g.indexOf(a),g.indexOf(b,g.indexOf(a)));const warmth=gasShape.slice(gasShape.indexOf('vec3 gasWarm('),gasShape.indexOf('\n',gasShape.indexOf('vec3 gasWarm('))+1);return closeRules()+eyeOuts+closeStars()+warmth+eyeGlow+part('float lineProfile(','vec3 echoLight(')+`
uniform highp sampler2D front,also;
uniform vec4 starry;  // framing of the far and of the near stars over the squeeze of the view, share of the true sky
uniform float starLight,ringLight; // how far the stars come up again where the eye has closed for the gas, share of the lines of the ring
uniform mat3 stillAim,noxBy;uniform vec3 noxSee,toHole;
struct Ending{vec2 dir;float b,edge,turn,flat_,side;};
// Where a line of sight ends among the stars.
Ending ending(vec3 way){
 Ending o;vec4 q=eyeForm*vec4(1.,way);q.x=max(q.x,1.e-4);
 vec3 p=eyeWay(q);o.b=max(1.e-5,length(p.xy));o.dir=p.xy/o.b;
 vec3 e=eyeEnds(o.dir,o.b,atan(o.b*eyeAt.x,p.z));
 o.turn=e.x;o.side=e.y;o.edge=e.z;o.flat_=atan(length(cross(way,toHole)),dot(way,toHole));return o;
}
// The old picture has a lens of its own for the stars. The true sky has none.
vec3 star(Ending o){skySide=o.side;return sky_starDirection(o.dir,atan(starry.x*sin(o.flat_),cos(o.flat_))-o.flat_+o.turn);}
void main(){
 vec3 way=normalize(eyeLook*vec3(uv*2.-1.,1.));vec2 xy=eyeAim(uv);
 float b=max(1.e-5,length(xy)),sn=sin(cam.x),cs=cos(cam.x);vec2 dir=xy/b,rim=rimAt(dir);sn=(sn>=0.?1.:-1.)*max(abs(sn),.00001);
 float d=eyeEdge(b,rim,dir,cs,sn),seen=1./max(eyeE,.02),shade=eyeShade(dir);
 // For the lines of the ring the distance counts by the angle that it has here.
 float line=(atan(b*eyeAt.x,eyeIn*eyeRoot)-shade)*rim.x/shade;vec2 slope=vec2(dFdx(line),dFdy(line));texel=1./max(1.e-6,length(slope));
 vec4 near_=texture(front,uv),more=texture(also,uv);frag=vec4(0.,0.,0.,1.);if(near_.a<=.006&&ringLight*more.x<1.e-3)return;
 vec3 c=vec3(0.);
 // The ring: the page's own lines, for this very pixel.
 float level=max(abs(sn),.03*eyeSize.w),ym=dir.y*sign(sn),dx=dir.x*min(1.,b*inversesqrt(b*b+.096)*1.16);
 vec2 projected=rot(-cam.y)*vec2(dir.x,-dir.y*sn),key=mix(dir,vec2(projected.x,-sign(sn)*projected.y),sn*sn);
 if(d>-1.e3){
  float wide=1.-eyeSize.z,hot=.6,shoulder=.86,radiant=clamp(.99-.27*key.x+.33*key.y,.37,1.61);
  float critical=7.8*lineProfile(line,0.,.00192*(1.-.34*key.x+.135*key.y)),wing=(.49*exp(-abs(line)*140.)+.039*exp(-abs(line)*15.))*mix(.36,1.,smoothstep(-.048,.014,line))*wide;
  float separation=.010+.005*(1.-key.x)+.002*key.y,thin=lineProfile(line,separation,.00143)*(.51+.47*hot)+lineProfile(line,separation*.32,.00076)*.84;
  // Where the near gas comes before it, it does not break off but runs out over a stretch.
  if(abs(line)<.03){
   vec2 along=vec2(-slope.y,slope.x);along*=1./(max(1.e-9,length(along))*frame.xy);float s0=0.,s1=0.;
   for(int i=0;i<5;i++){float k=(8.+11.*float(i))*frame.y*.000625;s0+=textureLod(also,uv+along*k,0.).x;s1+=textureLod(also,uv-along*k,0.).x;}
   float left=smoothstep(0.,1.,min(s0,s1)*.2/max(more.x,.2));critical*=left;thin*=left;wing*=mix(1.,left,1.-smoothstep(.01,.03,abs(line)));
  }
  float ring=radiant*((critical+wing)*(.53+.47*shoulder)+thin*.6);vec3 tint=mix(mix(vec3(1.,.297,.107),vec3(1.,.678,.452),smoothstep(-.46,1.,key.x)*.83),vec3(1.,.82,.57),.24*hot);
  tint+=vec3(1.,.41,.125)*.26*smoothstep(-.30,.016,ym)*(.67+.33*dx)*smoothstep(.001,.027,level)*(1.-smoothstep(.17,.42,level));
  // From close up the paths themselves show the images that this line stands for.
  float warm=mix(2000.,3300.,smoothstep(-.46,1.,key.x));c+=(seen>1.?mix(tint,vec3(1.,.8,.58)*dot(tint,vec3(.3,.6,.1)),min(.7,3.*eyeWhite(seen)-3.)):tint*gasWarm(warm*seen)/gasWarm(warm))*ring*ringLight*more.x*eyeGlow(warm,seen);
 }
 vec3 stars=vec3(0.);
 // Through gas that lets less than a hundredth pass no star is seen.
 if(d>0.&&near_.a>.006){
  vec3 wx=normalize(eyeLook*vec3((uv+vec2(1./frame.x,0.))*2.-1.,1.)),wy=normalize(eyeLook*vec3((uv+vec2(0.,1./frame.y))*2.-1.,1.));
  float px=sqrt(length(cross(wx-way,wy-way)));Ending o=ending(way),ox=ending(wx),oy=ending(wy);
  vec3 v=star(o),x=star(ox),y=star(oy);skyStepX=x-v;skyStepY=y-v;skySide=o.side;
  float base=atan(starry.x*sin(o.flat_),cos(o.flat_)),turn=base-o.flat_+o.turn,k=starry.z;
  float close_=mix(atan(starry.y*sin(o.flat_),cos(o.flat_))-.165*(base-turn),turn,k);
  skyBehind=v;skyTurned=(1.-k)*(base-turn);skyFar=turn+skyTurned;skyNear=close_+.165*skyTurned;skyCap=smoothstep(.7,1.,skyFar);
  float A=dot(skyStepX,skyStepX),B=dot(skyStepX,skyStepY),C_=dot(skyStepY,skyStepY),big=sqrt(max(1.e-16,.5*(A+C_)+sqrt(.25*(A-C_)*(A-C_)+B*B)));
  skyFoot.x=big;skyFoot.y=mix(px*starry.y/(1.+(starry.y*starry.y-1.)*sin(o.flat_)*sin(o.flat_)),.858*big,k);
  float open_=o.edge*max(3.,1./eyeAt.x);
  stars=max(sky_sky(dir,rim.x,rim.x+open_),vec3(0.));
  vec3 veil=vec3(.0028,.00255,.00275)*gauss((open_-.98)/1.18)*smoothstep(0.,.55,open_)*(.55+.52*key.y);
  stars=(stars+(1.-k)*veil)*pow(vec3(seen),vec3(-.45,0.,.45))*eyeGlow(6500.,seen)*smoothstep(.006,.015,near_.a);
 }
 vec3 e=normalize(stillAim*vec3(uv*2.-1.,1.));
 // No star shines through the planet.
 if(noxSee!=vec3(0.)){float a=dot(e,noxSee);if(a>.05)stars*=smoothstep(.98,1.02,length(noxBy*e)/a);}
 frag=vec4(min(c+near_.a*stars*starLight,vec3(3.e4)),1.);
}`};
// ---- The shutter. While it is open the gas and the stars move on, each in its own way. For a pixel of half the
// size: how far the brightest gas there moves in that time, in pixels, and its light.
export const closeWay=()=>eyeFlow+`
uniform highp sampler2D front,also;
uniform vec4 frame,shut; // shut: how much of a frame it is open, longest way, exposure, turn of the pattern
void main(){
 ivec2 p=2*ivec2(gl_FragCoord.xy),top=ivec2(frame.xy)-1;float most=-1.,far=texelFetch(also,p/2,0).z;
 if(far>0.)for(int k=0;k<4;k++)most=max(most,dot(texelFetch(front,min(p+ivec2(k%2,k/2),top),0).rgb,vec3(.3,.6,.1)));
 vec2 v=far>0.?(far>999.?edgeFlow(uv):flowAt(uv,markOf(far)))*frame.xy*shut.x:vec2(0.);v*=min(1.,shut.y/max(1.e-3,length(v)));
 frag=vec4(v,max(most,0.)*shut.z,1.);
}`,SWEEP=16;
// For a square of 16 by 16 of those: the fastest gas that sweeps across it.
export const closeSweep=()=>`
uniform highp sampler2D way;
void main(){
 ivec2 n=textureSize(way,0);vec2 mid=gl_FragCoord.xy*${SWEEP}.;float best=0.;frag=vec4(0.);
 for(int y=0;y<12;y++)for(int x=0;x<12;x++){
  vec2 o=(vec2(x,y)-5.5)*4.;ivec2 q=ivec2(mid+o);if(q.x<0||q.y<0||q.x>=n.x||q.y>=n.y)continue;
  vec3 w=texelFetch(way,q,0).xyz;float l=length(w.xy);if(l<1.)continue;
  float a=abs(dot(o,w.xy))/l,k=l*min(1.,8.*w.z);
  if(k>best&&a<.25*l+${.75*SWEEP}.&&dot(o,o)-a*a<${(.75*SWEEP)**2}.){best=k;frag.xy=w.xy;}
 }
}`;
// The picture as the eye gets it: gas and stars through the shutter, and as bright as the eye is open.
export const closeFilm=()=>closeLightShape+`
uniform highp sampler2D front,stars,flow,way,sweep,soft_;
uniform mat3 stillAim;
uniform vec4 frame,shut; // shut as in the pass above
uniform float adapt; // how far the eye adapts to each part of the view
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec4 near_=texelFetch(front,p,0);vec3 c=near_.rgb,far=texelFetch(stars,p,0).rgb;
 float n=fract(52.9829189*fract(dot(gl_FragCoord.xy+shut.w*5.588238,vec2(.06711056,.00583715))));
 const vec2 across=vec2(${SHIFT.across}.,${SHIFT.down}.),cells=vec2(${SHIFT.w}.,${SHIFT.h}.);
 // What this pixel does, what the fastest gas nearby does, and what the stars do. The second goes over from square to square: picked by
 // chance near their borders, every other pixel of a bright thread took another streak and stood there as a dark dot.
 vec2 mine=texelFetch(way,p/2,0).xy,other=textureLod(sweep,gl_FragCoord.xy/(${2*SWEEP}.*vec2(textureSize(sweep,0))),0.).xy;
 vec2 sky=textureLod(flow,(.5+uv*(cells-1.)+cells*(across-1.))/(cells*vec2(across.x,${SHIFT.rows}.)),0.).xy*frame.xy*shut.x;sky*=min(1.,shut.y/max(1.e-3,length(sky)));
 float a=length(mine),b=length(other-mine),d=length(sky);
 if(max(max(a,b),d)>.6){
  vec3 gas_=vec3(0.),sky_=vec3(0.);float own=smoothstep(.6,1.3,a),fine=1.-smoothstep(8.,14.,a);bool two=b>1.5&&length(other)>1.5;const vec3 grey=vec3(.3,.6,.1);
  for(int i=0;i<12;i++){
   // At this moment the pixel shows what comes along with its own gas, or a faster piece that is just passing.
   // Short streaks are taken from the full size.
   float t=(float(i)+n)/12.-.5;vec3 g_=near_.rgb;
   if(own>0.){vec2 q=uv-mine*t/frame.xy;vec3 m=fine>0.?textureLod(front,q,0.).rgb:vec3(0.);if(fine<1.)m=mix(textureLod(soft_,q,0.).rgb,m,fine);vec3 w=textureLod(way,q,0.).xyz;g_=mix(g_,m,own*(1.-min(1.,20.*w.z)*smoothstep(1.,2.5,length((w.xy-mine)*t)-.12*a*abs(t))));}
   if(two){
    vec2 q=uv-other*t/frame.xy;vec3 w=textureLod(way,q,0.).xyz,f=textureLod(soft_,q,0.).rgb;float l=dot(g_,grey),m=dot(f,grey);
    g_=mix(g_,f,(1.-smoothstep(1.,2.5,length((w.xy-other)*t)-.08*length(other*t)))*smoothstep(-.05,.35,(m-l)/(m+l+1.e-6)));
   }
   gas_+=g_/12.;if(d>.6)sky_+=textureLod(stars,uv-sky*t/frame.xy,0.).rgb/12.;
  }
  c=gas_;if(d>.6)far=sky_;
 }
 // The eye takes in the bright and the dark side of the disk at once: each part of the view is seen against
 // the light around it. What is brighter than film can hold is eased in, as in the still views.
 float open_=shut.z*pow(clamp(dot(closeLight(stillAim*vec3(uv*2.-1.,1.),.25),vec3(.27,.62,.11))*1.8,.4,60.),-.42*adapt);c*=open_;
 // Seen from afar only what is brightest is white, all else is red and gold. An eye that has closed for the light close by would see that
 // white as grey. So gas is no whiter than gas of the same brightness is in the still views.
 {
  const vec3 grey=vec3(.2126,.7152,.0722);float y=dot(c,grey),green=c.g/max(c.r,1.e-6),most=mix(.29,.9,smoothstep(.2,2.5,y));
  if(green>most){float g=most*pow(green/most,.4);vec3 w=vec3(c.r,c.r*g,c.b*pow(g/green,2.35));c=w*(y/max(dot(w,grey),1.e-9));}
 }
 c+=far*open_;
 float peak=max(c.r,max(c.g,c.b)),knee=mix(24.,6.,adapt),top=min(peak,knee)+.75*knee*log(1.+max(0.,peak-knee)/(.75*knee));c*=top/max(1.e-6,peak);
 frag=vec4(c,near_.a);
}`;
// How bright the picture is, in 16 by 9 parts, and in the rows above that the light from all sides.
export const closeMeter=`
uniform highp sampler2D front;uniform sampler2D env;
void main(){
 vec2 p=gl_FragCoord.xy-.5;if(p.y>8.5){frag=textureLod(env,vec2(p.x+.5,p.y-8.5)/vec2(16.,8.),2.);return;}
 frag=vec4(0.);for(int k=0;k<64;k++){float l=dot(textureLod(front,(p+(vec2(k%8,k/8)+.5)/8.)/vec2(16.,9.),0.).rgb,vec3(.27,.62,.11));frag+=vec4(vec3(l),1.)/64.;}
}`;
// Direct3D builds a program that paints two pictures twice. So the great ones pack all into whole numbers, eight
// halves to a pixel, and the like of a flat value makes the browser keep them (see WEIGHTY).
export const closeJob=(body,also,keeps=0)=>meshProgram(flatHead.replace('out vec2 uv;','out vec2 uv;flat out float nil;').replace('void main(){','void main(){nil=0.;'),flightHead+'in vec2 uv;flat in float nil;layout(location=0) out highp uvec4 packed_;'+Array.from({length:keeps},(_,i)=>`layout(location=${i+1}) out highp uvec4 keep${i};`).join('')+'vec4 frag,'+also+';\n'+body.replace('void main(){','void trace(){')+`
void main(){trace();packed_=uvec4(packHalf2x16(frag.xy),packHalf2x16(frag.zw),packHalf2x16(${also}.xy),packHalf2x16(${also}.zw)^floatBitsToUint(nil));${Array.from({length:keeps},(_,i)=>`keep${i}=gasKept[${i}];`).join('')}}`);

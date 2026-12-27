// From one frame to the next: motion, the resolve over time, exposure, and the film.
import {ease,mix,smooth} from '../base/maths.js';
import {full,gl,pass,surface} from '../page/observatory.js';
import {clockNow} from '../fly/sim.js';
import {craft,view} from '../fly/state.js';
import {at,givePose} from './draw.js';
import {jump} from './jumping.js';
import {F} from './targets.js';
import {vapourLead} from '../sky/air.glsl.js';
import {cloudLead} from '../sky/clouds.glsl.js';
import {cloudDeck} from '../sky/clouds.js';
import {strayShape} from '../sky/stray.glsl.js';
import {close} from '../hole/close.js';
import {globe} from '../world/globe.js';
import {askFor} from '../world/ground.js';

// Where a pixel was one frame ago. Ground, sky, craft and what the water shows
// all move by their own rules.
const motionShape=`
uniform sampler2D depth,spot,fine,drift; // fine: the open sky, and in its alpha how it moves by itself
uniform float sharp;    // 1: it has the pixels of the window
uniform float closeAt;  // share of the sky from close up, which needs no more gathering
uniform mat4 stillProj,beforeProj;
uniform mat3 stillAim,oldHole,craftNow,craftOld;
uniform vec3 craftAt,craftWas;
uniform vec4 moved; // how far the camera has moved over the chart, its last altitude
uniform float twin; // 1 while two pictures of the planet are mixed by chance
uniform float skews; // 1 while the sky is bent by a jump. Only its own pass knows where a pixel of it was
uniform sampler2D wreckWay;uniform float wreckOn; // three rows for each loose piece: from where a point of it is to where it was. F.pieces, from craft/wreckage.js
uniform sampler2D craftWay; // the same in the craft's axes for each of its hinges, and under those in the axes of the chart for what drifts beside it near the hole. craft/craft.js
vec3 cameFrom(int j,vec3 v){vec4 h=vec4(v,1.);return vec3(dot(texelFetch(craftWay,ivec2(0,j),0),h),dot(texelFetch(craftWay,ivec2(1,j),0),h),dot(texelFetch(craftWay,ivec2(2,j),0),h));}
uniform float ranFor; // seconds since the last picture where there is lava: on the ground drift says how fast that runs
vec3 bentAs(vec3 q,float alt){
 float r=length(q.xz),a=r/RP,h=q.y+alt,s=a<.02?.5*a:sin(.5*a);
 return vec3(q.x,0.,q.z)*((1.+h/RP)*(a<.02?1.-a*a/6.:sin(a)/a))+vec3(0.,q.y-2.*(RP+h)*s*s,0.);
}
`+cloudLead+vapourLead+strayShape+`
vec2 onto(vec4 p){vec4 c=beforeProj*p;return c.w>1.e-4?c.xy/c.w*.5+.5:vec2(-9.);}
// q: chart offset from the camera, altitude above the sea in y.
vec2 ofPlace(vec3 q){return onto(vec4(bentAs(vec3(q.x+moved.x,q.y-moved.w,q.z+moved.z),moved.w),1.));}
float onSea=0.; // 1 where the pixel shows water
float bare=0.;  // 1 where it shows open sky, with neither cloud nor smoke before it
// st: place on the undisturbed image. mark: 1 for the craft, 8 and more for what a hinge of it moves, up to a half for
// what lies on the water, frost and foam.
vec2 was(vec2 st,ivec2 px,float mark,float n){
 vec3 d=stillAim*vec3(st*2.-1.,1.);
 float z=texelFetch(depth,px,0).r;vec3 mist;
 if(mark<.5&&cloudAhead(px,normalize(d),z<1.?length(d)*reachOf(z):1.e9,mist))return ofPlace(unbent(mist));
 // Waves stand in the depth as land does. They are known by lying where the mesh of the sea has drawn them.
 vec4 w=seaMoved>.5&&z<1.&&mark<=.5?texelFetch(seaMap,px,0):vec4(0.);bool waves_=false;
 if(w.w>500.&&(w.y!=0.||w.z!=0.||seaLift(w)!=0.))waves_=abs(length(d)*reachOf(z)-w.x)<.02*w.x+.05;
 if(z<1.&&!waves_){
  vec3 rel=d*reachOf(z);
  if(mark>7.5)return onto(vec4(craftOld*cameFrom(int((mark-8.)*32.+.5),(rel-craftAt)*craftNow)+craftWas,1.));
  if(mark>1.005&&wreckOn<.5)return onto(vec4(cameFrom(255+int((mark-1.)*100.+.5),rel-craftAt)+craftWas,1.));
  if(mark>1.005){int j=int((mark-1.)*100.+.5)-1;vec4 h=vec4(rel,1.);return onto(vec4(dot(texelFetch(wreckWay,ivec2(0,j),0),h),dot(texelFetch(wreckWay,ivec2(1,j),0),h),dot(texelFetch(wreckWay,ivec2(2,j),0),h),1.));}
  if(mark>.5){vec3 l=(rel-craftAt)*craftNow;return onto(vec4(craftOld*l+craftWas,1.));}
  vec3 q=unbent(rel);if(ranFor>0.)q.xz-=texelFetch(drift,px,0).xy*ranFor;return ofPlace(q)-plumeStep(px); // lava runs
 }
 vec3 e=normalize(d);float t=skews>0.?-1.:seaAlong(e,px);
 if(t<=0.){
  vec4 veil;vec2 way;ivec2 n=textureSize(cloudWhere,0),m=textureSize(plumeWay,0);cloudOpen(texelFetch(cloudWhere,min(px/(textureSize(depth,0)/n),n-1),0),veil,way);
  bare=1.-smoothstep(.02,.25,max(veil.a,texelFetch(plumeWay,clamp((px+1-ivec2(plumePick.xy))/2,ivec2(0),m-1),0).a));
  if(twin>0.&&e.y<0.)bare*=smoothstep(1.16,1.3,(1.+eye.y/RP)*sqrt(1.-e.y*e.y));
  // The gas of the disk runs along its orbits and the stars glide round the hole, and the sky pass knows how fast.
  vec2 own,at=vec2(textureSize(fine,0));if(!strayOpen(texelFetch(fine,sharp>.5?clamp(ivec2(st*at),ivec2(0),ivec2(at)-1):px,0).a,own))return st;if(own.x>8.)return vec2(-9.);
  vec2 to=onto(vec4(e,0.));return to.x<-8.?to:mix(to-own,st,closeAt);
 }
 onSea=1.;
 // Close to the eye the water's own face leads, farther out its reflection.
 vec3 P=e*t,q=unbent(P),up=upAt(q.xz);float steep=-dot(e,up);
 // On waves one sees the waves, not an image: their faces and their glints, and those go with the water.
 if(waves_)return ofPlace(q);
 // Frost and foam move with the water's face, or they would trail copies of themselves.
 // At speed the two lie far apart. Mixed by chance they would show as dots, cut
 // at one place as a line.
 float leads=max(smoothstep(.20,.36,steep+.36*home.y),smoothstep(.15,.5,2.04*mark));vec2 face=ofPlace(q),image;if(leads>=1.)return face;
 vec4 s=texelFetch(spot,px,0);
 // What the mesh rounds off cancels in the difference of two places worked out alike.
 if(s.w<0.){vec4 c=stillProj*vec4(bentAs(vec3(s.x,imageOf(eye.y,length(s.xz),s.y)-eye.y,s.z),eye.y),1.);image=st+ofPlace(vec3(s.x,imageOf(moved.w,length(s.xz+moved.xz),s.y),s.z))-(c.xy/c.w*.5+.5);}
 else{vec3 r=reflect(e,up),k=oldHole*vec3(dot(r,holeR),dot(r,holeU),dot(r,holeF));image=onto(vec4(k-2.*dot(k,up)*up,0.));}
 return mix(image,face,leads);
}
`;
const SKYSHARE='.35',SKYEDGE='.2'; // of the newest frame in the sky, and how much the sky is sharpened
export const resolveShape=`
uniform sampler2D now,past,under;
`+motionShape+`
uniform vec4 shake; // offset of this frame's samples in clip units, out per in, 1 to forget
uniform float freshSea; // share of the newest frame on water
vec3 pack(vec3 c){c=max(c,vec3(0.));c/=1.+max(c.r,max(c.g,c.b));return vec3(dot(c,vec3(.25,.5,.25)),c.r-c.b,c.g-.5*(c.r+c.b));}
vec3 open(vec3 k){float t=k.x-.5*k.z;vec3 c=vec3(t+.5*k.y,k.x+.5*k.z,t-.5*k.y);c=max(c,vec3(0.));return c/max(1.e-3,1.-max(c.r,max(c.g,c.b)));}
// Five fetches of a Catmull-Rom filter, so that repeated reads stay sharp.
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
 return vec4(max(s.rgb/sum,vec3(0.)),textureLod(past,st,0.).a);
}
// The line of a crest, or of the horizon, runs in steps of one pixel, and it is somewhere else before many pictures could smooth it. How long the
// step is on which a pixel lies tells where the line would cut that pixel. x: how much of what lies on the other side belongs in, y: up or down.
vec2 onStep(ivec2 o,float cut,ivec2 size){
 #define FRONT(v) (texelFetch(depth,clamp(o+v,ivec2(0),size-1),0).r<cut)
 bool me=FRONT(ivec2(0));int way=FRONT(ivec2(0,1))!=me?1:FRONT(ivec2(0,-1))!=me?-1:0;if(way==0)return vec2(0.);
 vec2 end=vec2(13.),mine=vec2(0.);
 for(int i=0;i<2;i++)for(int k=1;k<13;k++){
  if(float(k)>=end[i])continue;ivec2 v=ivec2(i==0?-k:k,0);bool a=FRONT(v)!=me,b=FRONT(v+ivec2(0,way))==me;
  if(a||b){end[i]=float(k);mine[i]=a?1.:0.;}
 }
 bool left=end.x<=end.y;return vec2((left?mine.x:mine.y)>0.?max(0.,.5-(min(end.x,end.y)-.5)/(end.x+end.y-1.)):0.,float(way));
}
void main(){
 ivec2 size=textureSize(now,0);vec2 p=(uv+.5*shake.xy)*vec2(size);ivec2 mid=clamp(ivec2(p),ivec2(0),size-1);
 vec3 m1=vec3(0.),m2=vec3(0.),sum=vec3(0.),plain=vec3(0.),old;float all=0.,nearest=texelFetch(depth,mid,0).r,farthest=nearest,sure=0.,jump=-2.*nearest,mark=texelFetch(now,mid,0).a,tied=0.;ivec2 front=mid;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 o=clamp(mid+ivec2(x,y),ivec2(0),size-1);
  vec4 s=texelFetch(now,o,0);s.rgb=clamp(s.rgb,0.,65000.);vec3 k=pack(s.rgb); // what is no number becomes black here and stays one pixel: the glow would make a black block of it
  vec2 d=(vec2(o)+.5-p);float r=dot(d,d),w=exp(-2.29*r*shake.z*shake.z)+1.e-4;
  m1+=k;m2+=k*k;sum+=k*w;plain+=s.rgb*w;all+=w;sure=max(sure,w);
  float z=texelFetch(depth,o,0).r;farthest=max(farthest,z);if(x==0&&y!=0)jump+=z;if(z<nearest){nearest=z;front=o;mark=s.a;}if(s.a<.5)tied=max(tied,s.a);
 }
 m1/=9.;vec3 dev=sqrt(max(vec3(0.),m2/9.-m1*m1));vec3 c=sum/all;
 vec2 st=was((vec2(front)+.5)/vec2(size)-.5*shake.xy,front,mark>.5?mark:tied,white(gl_FragCoord.xy));
 st+=uv-((vec2(front)+.5)/vec2(size)-.5*shake.xy);
 // On open water the depth runs on evenly from row to row, however steeply. Only at a crest does it jump on one side.
 float crest=onSea*smoothstep(.003,.009,abs(jump));
 if(crest>0.){vec2 s=onStep(mid,.5*(nearest+farthest),size);if(s.x>0.)c=mix(c,pack(clamp(texelFetch(now,clamp(mid+ivec2(0,int(s.y)),ivec2(0),size-1),0).rgb,0.,65000.)),s.x*crest);}
 // The sky comes from pictures that are at rest and smooth already. A long mean would
 // only take light and fine strands from it. At full size it is drawn without the shake.
 vec3 s=vec3(0.);bool beyond_=bare>0.&&nearest>=1.;
 if(beyond_){
  // Rings and lamps before the sky are drawn with the shake. While the camera rests, only
  // the long mean keeps their edges still. In motion it would smear them, and they are
  // softened within the frame. Haze lies evenly over its surroundings: only at an edge
  // does the light before the sky differ from pixel to pixel.
  vec3 lo=vec3(1.e9),hi=vec3(-1.e9),top=vec3(0.),low=vec3(0.);vec4 fit=vec4(0.);
  for(int k=0;k<9;k++){
   ivec2 o=clamp(mid+ivec2(k%3-1,k/3-1),ivec2(0),size-1);vec3 a=texelFetch(now,o,0).rgb,u=texelFetch(under,o,0).rgb,d=a-u;
   vec2 b=vec2(o)+.5-p;float w=exp(-2.29*dot(b,b)*shake.z*shake.z)+1.e-4,g=dot(u,vec3(1.)),h=dot(a,vec3(1.));low+=w*u;fit+=w*vec4(g,h,g*g,g*h);
   lo=min(lo,d);hi=max(hi,d);top=max(top,a);
  }
  float edge=smoothstep(.02,.2,dot(hi-lo,vec3(1.))/(.05+dot(top,vec3(1.)))),rest=1.-smoothstep(.03,.25,length(vec3(moved.x,eye.y-moved.w,moved.z)));
  bare*=1.-rest*edge;
  // The small picture of the sky goes out, the fine one comes in. What lies before both stays: now = thin * under + haze for each
  // of the nine, so 'thin' is the slope between them, and the fine sky is dimmed by the haze as the small one was.
  vec4 full_=sharp>.5?texelFetch(fine,ivec2(gl_FragCoord.xy),0):vec4(0.);fit/=all;
  float thin=clamp((fit.w-fit.x*fit.y)/(fit.z-fit.x*fit.x+1.e-7),0.,1.);
  s=mix(shake.z<1.02?texelFetch(now,min(ivec2(uv*vec2(size)),size-1),0).rgb:full_.a!=0.?max(vec3(0.),plain/all+thin*(full_.rgb-low/all)):plain/all,open(sum/all),edge);
 }
 float age=0.;bool known=shake.w<.5&&all2(st);
 if(known){
  vec4 h=recall(st);vec3 k=pack(h.rgb);age=h.a*255.;
  // A stray old colour is pulled back to what its neighbours allow.
  float speed=length((st-uv)*vec2(textureSize(past,0)));
  vec3 box=dev*mix(1.35,.95,sat(speed*.05))+min(.004,.0003+.03*m1.x);
  // Nine small pixels do not hold the peak of a star or of the ring.
  if(beyond_)box=max(box,abs(pack(min(s,vec3(65000.)))-m1));
  vec3 v=(k-m1)/box;float far=max(abs(v.x),max(abs(v.y),abs(v.z)));
  if(far>1.){k=m1+(k-m1)/far;age=min(age,mix(10.,4.,sat(far-1.)));}
  old=open(k);
  float a=max(1./(age+1.),mix(.045,.09,sat(speed*.04)))*mix(1.,sat(sure*1.6),sat(age));
  // Glints and ripples live for a few hundredths of a second only, however many frames that are. A longer mean would wash them out.
  a=max(a,freshSea*onSea*(1.-.5*crest));
  c=mix(k,c,sat(a));
 }
 c=open(c);if(beyond_)c=mix(c,known?mix(old,s,max(1./(age+1.),mix(SKYSHARE,1.,closeAt))):s,bare);
 frag=vec4(min(c,vec3(300.)),min(age+1.,40.)/255.);
}`.replace('SKYSHARE',SKYSHARE).replace('all2(st)','st.x>0.&&st.y>0.&&st.x<1.&&st.y<1.');
// How bright is what the lens looks at, and how much of it is ground? The eye opens
// slowly where the hole is out of sight and walls shut out its light, and is back at
// the exposure of the still views as soon as anything bright comes into the picture.
export const gaugeShape=`
uniform sampler2D src,spot;
void main(){
 vec2 cell=1./vec2(8.,6.),at=floor(gl_FragCoord.xy)*cell;ivec2 size=textureSize(spot,0);vec2 sum=vec2(0.);
 for(int i=0;i<36;i++){
  vec2 p=at+cell*(vec2(i%6,i/6)+.5)/6.;
  sum+=vec2(min(dot(textureLod(src,p,0.).rgb,vec3(.27,.62,.11)),1.),abs(texelFetch(spot,ivec2(p*vec2(size)),0).w)>.5?1.:0.);
 }
 frag=vec4(sum/36.,0.,1.);
}`;
export const iris={gain:1,to:1,wait:0,asked:false,light:0,land:0};
export function openEye(dt){
 const e=iris;
 if(!e.asked&&--e.wait<0){
  e.wait=5;e.asked=true;e.out??=surface(8,6,gl.RGBA32F);
  pass(F.P.gauge,e.out,{src:full,spot:F.spot},{});
  askFor(e.out.f,8,6,d=>{
   let a=0,g=0;for(let i=0;i<48;i++){a+=d[4*i]/48;g+=d[4*i+1]/48}
   a/=e.used||1;e.asked=false;e.map=d;e.light=a;e.land=g;e.to=mix(1,EYE,smooth(DIM[1],DIM[0],a)*smooth(.55,.85,g)*(1-smooth(4000,12000,view.p[1])));
  });
  e.used=e.gain;
 }
 e.gain+=(e.to-e.gain)*ease(e.to>e.gain?1.5:2.4,dt);
}
const EYE=2.6,DIM=[.006,.03];
// The shutter, the shimmer behind the engines and the strain on the lens.
export const developShape=`
uniform float gain;
uniform sampler2D src,now,bend;
`+motionShape+`
uniform vec4 open;             // shutter, strain, jitter in clip units
uniform vec3 rush;             // how much longer the shutter stands open at the edge of the picture, how long a smear may get there, is there a soft picture
uniform sampler2D soft;        // the picture at half its size without the craft, see softShape
uniform vec3 flash;            // light that fills the lens, whatever it looks at
void main(){
 vec2 size=vec2(textureSize(src,0)),p=uv;ivec2 fine=textureSize(now,0);
 p+=textureLod(bend,uv,0.).xy*vec2(size.y/size.x,1.);
 #define PIXEL(q) clamp(ivec2((q+.5*open.zw)*vec2(fine)),ivec2(0),fine-1)
 // Hot air bends what is behind it, never the craft itself.
 float mine=texelFetch(now,PIXEL(uv),0).a;
 if(p!=uv&&(mine>.5||texelFetch(now,PIXEL(p),0).a>.5))p=uv;
 vec3 c=textureLod(src,p,0.).rgb;float n=white(gl_FragCoord.xy);vec2 st=was(p,PIXEL(p),mine,n);
 {vec2 e_=1./size;vec3 a_=textureLod(src,p+vec2(e_.x,0.),0.).rgb,b_=textureLod(src,p-vec2(e_.x,0.),0.).rgb,c_=textureLod(src,p+vec2(0.,e_.y),0.).rgb,d_=textureLod(src,p-vec2(0.,e_.y),0.).rgb,lo_=min(c,min(min(a_,b_),min(c_,d_))),hi_=max(c,max(max(a_,b_),max(c_,d_)));vec4 w_=1./(.05+vec4(max(a_.r,max(a_.g,a_.b)),max(b_.r,max(b_.g,b_.b)),max(c_.r,max(c_.g,c_.b)),max(d_.r,max(d_.g,d_.b))));c=clamp(c+mix(.6,SKYEDGE,bare)*(c-(a_*w_.x+b_*w_.y+c_*w_.z+d_*w_.w)/(w_.x+w_.y+w_.z+w_.w)),lo_,hi_);}
 vec2 move=vec2(0.);float l=0.;
 if(open.x>0.){
  // At speed the world runs away toward the edges. There the shutter stays open longer; the middle, and the craft wherever it is, keep the plain one.
  float edge=mine>.5||skews>0.?0.:smoothstep(.35,1.45,length((uv-.5)*vec2(size.x/size.y,1.))*2.);
  if(st.x>-8.)move=(p-st)*open.x*(1.+rush.x*edge);
  l=length(move*size);float cap=size.y*(skews>0.?.012:.05+rush.y*edge);if(l>cap){move*=cap/l;l=cap;}
 }
 if(l>.7){
  float soft_=mine>.5?0.:rush.z,long_=soft_*smoothstep(14.,34.,l),ends=soft_*.94*smoothstep(4.,13.,l),w=1.-.8*ends;vec3 sum=c*w;int N=int(clamp(l*(.5+.4*soft_),12.,26.)); // a long smear takes more looks, or a star becomes a row of dots
  for(int i=0;i<26;i++){
   if(i>=N)break;
   float u=(float(i)+n)/float(N)-.5;vec2 q=p+move*u;
   // In the longest the looks lie so far apart that a thin seam of melt is met by one pixel and missed by the next. There they are as wide as the way
   // between them, and the shutter opens and closes softly, or every seam would be a slab with square ends.
   float k=1.-ends*smoothstep(.16,.5,abs(u));
   if(fract(float(i)*.618034)<long_){vec4 s=textureLod(soft,q,0.);sum+=s.rgb*k;w+=s.a*k;}
   else{k*=mine>.5?1.:1.-step(.5,texelFetch(now,PIXEL(q),0).a);sum+=textureLod(src,q,0.).rgb*k;w+=k;}
  }
  c=sum/w;
 }
 vec3 all_=max(c*gain+flash,vec3(0.));
 // In the last glare a mere point does not outshine what is round it by much, or it would wear a grey disk.
 if(gain>3.){
  float round_=0.;for(int i=0;i<8;i++){float a_=.7854*float(i);vec3 o_=textureLod(src,p+.013*vec2(cos(a_)*size.y/size.x,sin(a_)),0.).rgb;round_+=.125*max(o_.r,max(o_.g,o_.b));}
  all_*=min(1.,mix(400.,4.+3.*gain*round_,smoothstep(3.,6.,gain))/max(1.e-6,max(all_.r,max(all_.g,all_.b))));
 }
 frag=vec4(min(all_,vec3(400.)),1.);
}`.replace('SKYEDGE',SKYEDGE);
// How far the shutter is open beyond the plain one, by what the craft does: a little in boost at full speed, far in Double Boost, and most in its blow.
const rush=[0,0,0],rushNow=()=>{const c=craft,fast=smooth(120,340,c.speed),k=(.3*c.boost*(1-c.over)+1.15*c.over+.5*c.punch)*fast;rush[0]=k;rush[1]=.055*Math.min(1,k);rush[2]=softAt.on;return rush};
// The picture at half its size, premultiplied: what of a texel is not craft stands in its alpha. Made only while long smears are drawn (render/rush.js).
export const softAt={on:0};
export const softShape=`
uniform sampler2D src,now;uniform vec4 open;
void main(){
 // Its four points in one look, and two of them asked whether they are craft.
 ivec2 p=ivec2(gl_FragCoord.xy)*2,z=textureSize(src,0),f=textureSize(now,0);vec2 e=1./vec2(z),u=(vec2(p)+.5)*e+.5*open.zw;
 float a=texelFetch(now,clamp(ivec2(u*vec2(f)),ivec2(0),f-1),0).a,b=texelFetch(now,clamp(ivec2((u+e)*vec2(f)),ivec2(0),f-1),0).a;
 frag=max(a,b)>.5?vec4(0.):vec4(min(textureLod(src,(vec2(p)+1.)*e,0.).rgb,vec3(300.)),1.);
}`;
export const halton=(i,b)=>{let f=1,r=0;while(i>0){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
export const matrix=(p,k,m)=>{const l=at(p,k);if(l)m.length===16?gl.uniformMatrix4fv(l,false,m):gl.uniformMatrix3fv(l,false,m)};
// Everything the motion rules need, for the program about to run.
export function giveMotion(p,c,q){
 const b=F.before||c.now;givePose(p,c);
 matrix(p,'stillProj',c.still);matrix(p,'stillAim',c.stillAim);matrix(p,'beforeProj',b.still);
 matrix(p,'oldHole',new Float32Array([...b.holeR,...b.holeU,...b.holeF]));
 matrix(p,'craftNow',new Float32Array(c.now.axes.flat()));matrix(p,'craftOld',new Float32Array(b.axes.flat()));
}
export function motionVars(c){
 const b=F.before||c.now,d=i=>c.eye[i]-b.eye[i],dt=b.t===undefined?1:Math.max(0,clockNow-b.t);
 const w=globe.vars.globeAt[3];
 return {rush:rushNow(),freshSea:[Math.min(.62,Math.max(.16,1-Math.exp(-dt/.030)))],twin:[w>0&&w<1?1:0],skews:[jump.bends?1:0],wreckOn:[F.pieces?1:0],sharp:[F.sharp?1:0],closeAt:[close.mix],cloudDrift:cloudDeck.drift,moved:[d(0),0,d(2),b.eye[1]],craftAt:c.now.at,craftWas:b.at};
}
export function snapshot(c,q){
 return {t:clockNow,eye:[...c.eye],still:Float32Array.from(c.still),holeF:[...c.holeF],holeR:[...c.holeR],holeU:[...c.holeU],axes:q?q.axes.map(a=>[...a]):[[1,0,0],[0,1,0],[0,0,1]],at:q?[0,1,2].map(i=>q.p[i]-c.eye[i]):[0,0,0]};
}

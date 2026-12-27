// Shaders of smoke and steam: the lumps in it, the plume over a vent, its shadow on the land.
import {airShape} from './air.glsl.js';
import {cloudVeil,overcastShape,skyPart} from './veil.js';

// Rounded lumps with sharp creases between them, bent by a slow swirl, and two
// soft fields. All of it repeats after one unit.
export const curlShape=`
uniform float slice;
vec3 hash(vec3 p){
 p=fract(p*vec3(.1031,.1030,.0973)+.173);p+=dot(p,p.yxz+33.33);
 return fract((p.xxy+p.yxx)*p.zyx);
}
float lump(vec3 p,float n){
 p*=n;vec3 i=floor(p),f=p-i;float d=1.;
 for(int k=0;k<27;k++){
  vec3 o=vec3(k%3,(k/3)%3,k/9)-1.;
  vec3 r=o+.1+.8*hash(mod(i+o,n)+n*1.7)-f;d=min(d,dot(r,r));
 }
 return 1.-d;
}
float soft(vec3 p,float n,float salt){
 p=p*n;vec3 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);float v=0.;
 for(int k=0;k<8;k++){vec3 o=vec3(k&1,(k>>1)&1,k>>2),w=mix(1.-f,f,o);v+=w.x*w.y*w.z*hash(mod(i+o,n)+salt).x;}
 return v;
}
float cloud(vec3 p,float n,float salt){return .5*soft(p,n,salt)+.27*soft(p,n*2.,salt+7.)+.15*soft(p,n*4.,salt+13.)+.08*soft(p,n*8.,salt+19.);}
void main(){
 vec3 p=vec3(uv,slice);
 p+=.05*(vec3(soft(p,4.,51.),soft(p,4.,67.),soft(p,4.,83.))-.5)+.012*(vec3(soft(p,9.,23.),soft(p,9.,31.),soft(p,9.,43.))-.5);
 float a=lump(p,4.),b=lump(p,9.),c=lump(p,19.),d=lump(p,33.);
 frag=vec4(a*.6+b*.27+c*.13,b*.58+c*.27+d*.15,cloud(p,4.,5.),cloud(p,5.,37.));
}`;
export const CURL=96;
// ---- The plume. A tube of growing radius around a line that rises fast at
// first and lies down in the wind. x runs downwind, y up, z across.
const ventBody=`
#define GAPS (1.0*(1.-smoothstep(1.,6.,p.y/body.x)))
vec2 lineAt(vec4 b,float s){return vec2(b.w*s*s*(.4+.6*s),b.z*s*(1.5-.5*s));}
vec2 lineTurn(vec4 b,float s){return vec2(b.w*s*(.8+1.8*s),b.z*(1.5-s));}
// The nearest place on that line, 0 at the vent and 1 at the far end.
// One step nearer to it from a place close by.
float follow(vec4 b,vec2 p,float s){vec2 t=lineTurn(b,s),v=p-lineAt(b,s);return clamp(s+dot(v,t)/dot(t,t),0.,1.);}
float nearest(vec4 b,vec2 p){
 float y=clamp(p.y/b.z,0.,1.),x=clamp(p.x/b.w,0.,1.),a=1.5-sqrt(2.25-2.*y),s=mix(a,pow(x,.4),smoothstep(.2,.8,a));
 for(int i=0;i<2;i++){vec2 t=lineTurn(b,s),v=p-lineAt(b,s);s=clamp(s+dot(v,t)/dot(t,t),0.,1.);}
 return s;
}
`;
export const ventVertex=ventBody+`
layout(location=0) in vec4 seat;  // vent relative to the camera on the chart, base radius
layout(location=1) in vec4 rise;  // height, drift, end radius, direction of the wind
layout(location=2) in vec4 life;  // two phases, seed, ash
layout(location=3) in vec4 force; // density, light of the lava, fade, size on screen
uniform float flip; // -1 for the mirrored world that the water shows
flat out vec4 body,age,power,hullA,hullB;flat out vec3 X,U,Z,from,flank,coil,place;flat out float climb,amid;flat out vec2 pale; // amid: how deep the eye is in it. pale: how white it is, and how white and small
void main(){
 pale.x=1.-smoothstep(.3,.9,life.w);pale.y=pale.x*(1.-smoothstep(26.,60.,seat.w));
 climb=1.08*(.055+.05*life.z)*(seat.w<20.?2.4:seat.w<60.?1.5:1.); // as in choosePlumes
 place=seat.xyz;body=vec4(seat.w,rise.z,rise.x,rise.y);age=life;power=force;
 // The way along the line is counted in radii of the tube, so that lumps stay round:
 // a parabola through the length of its first, middle and last step, over the radius.
 float wider=body.y-body.x,q0=body.x/wider,a0=1.5*body.z,a1=length(lineTurn(body,.5)),a2=length(lineTurn(body,1.)),bend=2.*(a0+a2-2.*a1),lean=4.*a1-3.*a0-a2-bend*q0;
 coil=vec3(.5*bend,lean,a0-lean*q0)/wider;
 vec3 foot=bent(vec3(seat.x,seat.y*flip-eye.y,seat.z));U=upAt(seat.xz);
 X=vec3(sin(rise.w),0.,cos(rise.w));X=normalize(X-U*dot(X,U));Z=cross(X,U);U*=flip;
 from=vec3(-dot(foot,X),-dot(foot,U),-dot(foot,Z));
 // As in placeOf, without the eddies: it is the same for all of its pixels.
 float s0=nearest(body,from.xy),r0=mix(body.x,body.y,s0)*(1.+.4*exp(-max(from.y,0.)/(.6*body.x)));vec2 t0=normalize(lineTurn(body,s0)+vec2(0.,1.e-4)),v0=from.xy-lineAt(body,s0);
 amid=smoothstep(-.55,.25,1.-(length(vec2(dot(v0,vec2(t0.y,-t0.x)),from.z))-4.*min(from.y,0.))/r0)*(1.-pale.x)*(1.-smoothstep(3.,8.,from.y/body.x));
 // The outline of the whole plume in eight directions, and its two flanks.
 float s8[8];for(int j=0;j<8;j++)s8[j]=-1.e9;
 vec2 g=normalize(lineAt(body,1.));float grow=(body.y-body.x)*1.9/length(lineAt(body,1.)),side=-1.e9,c=inversesqrt(1.+grow*grow);
 for(int i=0;i<=8;i++){
  float s=float(i)/8.,m=mix(body.x,body.y,s)*1.9;vec2 q=lineAt(body,s);
  for(int j=0;j<8;j++){float a=float(j)*.785398;s8[j]=max(s8[j],dot(q,vec2(cos(a),sin(a)))+m);}
  side=max(side,m-dot(q,g)*grow);
 }
 s8[6]=min(s8[6],body.x*.5);
 // Its neighbours must still touch the outline, or corners cross and parts are drawn twice.
 s8[5]=min(s8[5],(s8[4]+s8[6])*.70710678);s8[7]=min(s8[7],(s8[0]+s8[6])*.70710678);
 hullA=vec4(s8[0],s8[1],s8[2],s8[3]);hullB=vec4(s8[4],s8[5],s8[6],s8[7]);flank=vec3(g*grow,side);
 // Corners of that outline: 0..7 near side, 8..15 far side.
 int k=gl_VertexID%8;float a=float(k)*.785398,h0=s8[k],h1=s8[(k+1)%8];
 vec2 n=vec2(cos(a),sin(a)),t=vec2(-n.y,n.x),p=n*h0+t*(h1-h0*.70710678)/.70710678;
 float w=max(side+dot(p,flank.xy),body.x*.2)*(gl_VertexID<8?-1.:1.);
 gl_Position=onScreen(foot+X*p.x+U*p.y+Z*w);
}`;
export const ventFragment=()=>`
precision highp sampler3D;
flat in vec4 body,age,power,hullA,hullB;flat in vec3 X,U,Z,from,flank,coil,place;flat in float climb,amid;flat in vec2 pale;
layout(location=0) out vec4 frag;layout(location=1) out vec4 where;
uniform sampler2D depth,spot;uniform sampler3D curl;uniform vec4 pick;uniform float flip;
`+skyPart()+airShape+ventBody+cloudVeil()+overcastShape()+`
// Everything about one place: across the tube, along it, and how far inside.
struct Place{vec3 k;vec2 T;float s,r,edge,burst;};
Place placeOf(vec3 p,float s){
 Place o;o.s=s<0.?nearest(body,p.xy):follow(body,p.xy,s);
 vec2 c=lineAt(body,o.s),t=normalize(lineTurn(body,o.s)+vec2(0.,1.e-4)),v=p.xy-c;o.T=t;
 float r=mix(body.x,body.y,o.s),run=o.s*(coil.x*o.s+coil.y)+coil.z*log(r/body.x);
 // Ash stands over the whole width of its lake, steam comes off a wide patch of ground, thin at first, and draws together over it.
 float wide=.4*exp(-max(p.y,0.)/(.6*body.x));if(pale.x>0.)wide=mix(wide,1.15*exp(-max(p.y,0.)/(1.1*body.x))-.22*exp(-max(p.y-2.4*body.x,0.)/(2.4*body.x)),pale.x);r*=1.+wide;
 o.k=vec3(dot(v,vec2(t.y,-t.x))/r,run,p.z/r);o.burst=.5;
 if(length(o.k.xz)<2.1){
  // Slow eddies as wide as the tube push it about, and it comes in bursts. Only
  // the wide ones: small ones would cut it into slices.
  vec4 mood=textureLod(curl,vec3(age.z*3.1,(run-age.x)*.13333+age.z,age.z*7.7),3.2),ease=vec4(smoothstep(.3,7.,run));float swell=1.+(mood.r-.72)*(3.+2.4*pale.y)*ease.x;
  o.k.xz=(o.k.xz+(mood.ab-.52)*(3.2+2.6*pale.y)*ease.xy)/swell;r*=swell;o.burst=mood.g;
 }
 o.r=r;o.edge=1.-length(o.k.xz);
 // The wind tears a small one apart: between two breaths of the vent there is little left of it, and less the farther it has come.
 if(pale.y>0.)o.edge-=pale.y*(.25+1.5*o.s)*smoothstep(.56,.40,o.burst)*smoothstep(.10,.45,o.s);
 if(p.y<0.)o.edge+=4.*p.y/r;
 return o;
}
// Lumps ride up the tube. The smaller ones climb faster and slide over them.
vec3 grain(vec3 k,float f,float phase){return vec3(k.x+.23*k.y,k.y-phase,k.z+.11*k.y)*f+age.z*vec3(3.1,7.7,5.3);}
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy)*2+ivec2(pick.xy);
 vec3 w=sight((vec2(px)+.5)*lens.yz);float stretch=length(w);w/=stretch;
 float z=texelFetch(depth,px,0).r,sea=seaAlong(w,px),end=z<1.?reachOf(z)*stretch:sea>0.?sea:1.e9,rough=1.; // the sea is not in the depth
 if(flip<0.){
  // Only where there is water, and as far as the mirrored land. Waves will blur it.
  vec4 f=texelFetch(spot,px,0);if(f.w>0.||sea<=0.)discard;
  end=f.w<0.?length(bent(vec3(f.x,-f.y-eye.y,f.z))):1.e9;rough=1.7;
 }
 vec3 d=vec3(dot(w,X),dot(w,U),dot(w,Z)),o=from;
 float t0=0.,t1=end;
 for(int j=0;j<10;j++){
  float a=float(j)*.785398,h;vec3 n;
  if(j<8){n=vec3(cos(a),sin(a),0.);h=j<4?hullA[j]:hullB[j-4];}else{n=vec3(-flank.xy,j==8?1.:-1.);h=flank.z;}
  float e=dot(n,d),k=h-dot(n,o);
  if(abs(e)<1.e-6){if(k<0.)t1=-1.;}else if(e>0.)t1=min(t1,k/e);else t0=max(t0,k/e);
 }
 if(t1<=t0)discard;
 float noise=white(vec2(px)*.5+.5),t=t0;
 vec3 L=vec3(dot(sunDir,X),dot(sunDir,U)*flip,dot(sunDir,Z)),lamp=lampLight();
 float toward=dot(d,L),day=smoothstep(-.12,.06,sunDir.y),shade=overcast(place.xz);
 float ahead=exp(-6.*(1.-toward)),phase=.75+.25*toward*toward+3.2*ahead;
 vec4 sum=vec4(0.);float trans=1.,mean=0.,hid=0.;Cloud cloud=cloudOver(px);vec3 light=vec3(0.);int shown=0;
 float ash=age.w,flick=.89+.11*sin(eye.w*1.32996+age.z*9.);
 vec3 cool=mix(vec3(.052,.074,.108),vec3(.0150,.0180,.0265),ash),warm=mix(vec3(.58,.55,.53),vec3(.124,.114,.111),ash);
 vec3 fire=mix(vec3(1.05,.22,.034),vec3(1.,.17,.022),ash)*power.y*flick;
 // Inside it fills the view, and there is nothing sharp to see. Steam has no sharp edges either.
 float stride=rough*mix(1.8,1.,sat(t0/(2.*body.x)))*mix(2.,1.,smoothstep(60.,700.,power.w))*mix(1.,1.35,pale.x),s0=-1.;
 // Whoever is in it looks out of it. Low over the lake it is hot gas with torn rags in it, lit from below, and between them stand the wall of the
 // crater, its lip and the crust on the lake; the higher, the thicker.
 float in_=t0<=0.?amid:0.;
 for(int i=0;i<60;i++){
  if(t>=t1||trans<.05)break;
  vec3 p=o+d*t;Place q=placeOf(p,s0);s0=q.s;
  float foot=t*lens.x*2.*rough,old=q.s,ds;
  // All steps near the smoke are whole numbers of one unit. So the first one's dither is still
  // there when the line goes in, and neighbours do the same things at the same time.
  float unit=q.r*mix(.055,.15,old)*stride;if(i<1&&t0<=0.){t=noise*unit;continue;}
  if(q.edge<-.75){t+=max((-q.edge-.58)*.95,.18)*q.r+noise*unit;continue;}
  // Three sizes of lumps, each bent by the one before. The numbers taken off are
  // the means of the texture, so the tube keeps its girth.
  float lod=log2(max(foot,1.e-3)/q.r*.4*${CURL}.),big=mix(2.6,3.4,old),mid=mix(.55,1.2,old);
  vec4 a=textureLod(curl,grain(q.k,.4,age.x),lod);
  float e=q.edge-.5*old*old+(a.r-.75)*big-in_*GAPS;
  if(e<-.3){t+=unit*floor(2.+(-e-.3)*.8*q.r/unit);continue;}
  vec4 b=textureLod(curl,grain(q.k,1.0666667,age.y)+.08*a.bab,lod+1.415),g=textureLod(curl,grain(q.k,3.2,age.y)+.11*b.bab,lod+3.);
  float torn=smoothstep(.10,.55,old)*.75;b.r=mix(b.r,.75+.9*(b.b-.5),torn);
  e+=(b.r-.75)*mid+(g.r-.75)*mix(.28,.65,old)*(1.-.5*torn);
  ds=unit*(3.-2.*trans); // what lies deeper shows less
  if(e>0.){
   float soft=mix(mix(.34,.07,ash),1.1,old*old),rest=1.-smoothstep(.22,1.,old);
   // It leaves the vent as clear hot gas and thickens as it cools.
   float foot0=smoothstep(-.1,1.15,p.y/body.x+(a.r-.75)*2.5+(b.r-.75)*3.),rho=smoothstep(0.,soft,e)*mix(1.,.25+1.4*a.b*b.a*2.,old)*(.35+1.3*q.burst)*mix(foot0*foot0,.16+.84*smoothstep(0.,3.4,p.y/body.x),pale.x)*smoothstep(0.,1.,t/(.55*q.r+15.));
   float thick=17.*power.x*pow(body.x/q.r,.5)*rest*sqrt(rest)*mix(.26,1.,ash);
   float alpha=1.-exp(-rho*thick*ds/q.r);
   // Deeper in, two steps share one light.
   if(shown<2||(shown&1)<1){
   // The light has to cross the lump before this place, then the rest of the tube.
   vec2 l=vec2(dot(L.xy,vec2(q.T.y,-q.T.x)),L.z),c=q.k.xz;float ll=max(dot(l,l),.02),cl=dot(c,l);
   float way=(sqrt(max(0.,cl*cl+ll*(1.21-min(dot(c,c),1.2))))-cl)/ll;
   vec3 lk=vec3(l.x,dot(L.xy,q.T),l.y),up=vec3(-q.T.x,q.T.y,0.);
   float near=textureLod(curl,grain(q.k+lk*.16,.4,age.x),lod).r,past=textureLod(curl,grain(q.k+lk*.48,.4,age.x),lod+1.).r,rim=mix(textureLod(curl,grain(q.k+lk*.07,1.0666667,age.y)+.08*a.bab,lod+1.415).r,b.r,torn),above=textureLod(curl,grain(q.k+up*.18,.4,age.x),lod).r;
   float e1=1.-length(c+lk.xz*.16)-.5*old*old+(near-.75)*big+(b.r-.75)*mid,e2=1.-length(c+lk.xz*.48)-.5*old*old+(past-.75)*big;
   // How fast the smoke thins out toward the light and toward the sky is the slope of the lump.
   float c0=length(c),face=(length(c+lk.xz*.16)-c0+(a.r-near)*big)/.16,sky=(length(c+up.xz*.18)-c0+(a.r-above)*big)/.18;
   // The disk is wide, and light wanders on inside, so the dark side begins softly.
   float tau=thick*mix(1.6,1.,ash)*(.15*sat(e1/(soft+.10))+.24*sat(e2/(soft+.25))+.36*max(way-.6,0.));
   float beam=(.68*exp(-tau)+.32*exp(-.34*tau)+mix(.18,.07,ash)*exp(-.1*tau))*sat(.62+.50*face)*sat(.74+2.*(b.r-rim));
   // Creases are dark, backs of the lumps see the sky.
   float open=sat(.52+2.1*(a.r-.75)+1.*(b.r-.75)+.9*(g.r-.75));
   light=(cool*(.16+1.5*sat(.5+.28*sky)*open)+warm*lamp*day*beam*mix(shade,1.,smoothstep(1600.,3400.,p.y+place.y))*phase*(.45+.75*open))*(.72+.28*a.b+.28*g.b)*(1.+1.3*old*old*(3.-2.*old));
   // The fire below colours the undersides of what hangs over it.
   float wide=1.1*body.x+18.,lit=wide*wide/(wide*wide+p.y*p.y);
   light+=fire*(lit*lit*mix(.06+1.1*sat(.10-.30*sky+1.2*(b.r-.75)),.26-.10*sat(sky),pale.x)+.018*exp(-p.y/(.10*body.z+60.)))*(.6+.8*b.a);
   }
   shown++;
   float part=trans*alpha,far=beyond(cloud,t);sum+=part*vec4(light*(1.-cloud.c.a*far),1.);hid+=part*far;mean+=part*depthOf(t/stretch);trans*=1.-alpha;
  }else ds=unit*floor(1.+max(0.,-e)*.6*q.r/unit);
  t+=ds;
 }
 if(sum.a<.003)discard;
 float at=reachOf(mean/sum.a)*stretch;vec3 rel=w*at;rel.y*=flip;
 // The sky behind is so bright that the last parts in a hundred of it would still show.
 float alpha=1.-trans*smoothstep(.04,.4,trans),all=alpha/sum.a,k=power.z;sum*=all;mean*=all;hid*=all;
 vec4 haze=airTo(rel,max(0.,(o+d*at).y+place.y));
 frag=vec4(max(sum.rgb*haze.a+haze.rgb*(alpha-hid*cloud.c.a)+cloud.c.rgb*hid,vec3(0.))*k,alpha*k);
 // How far the smoke has climbed along its line in this frame, on the screen.
 vec3 h=o+d*at;float s=nearest(body,h.xy);vec2 T=normalize(lineTurn(body,s)+vec2(0.,1.e-4))*mix(body.x,body.y,s)*climb*pick.z;
 vec4 c0=viewProj*vec4(rel,1.),c1=viewProj*vec4(rel-X*T.x-U*T.y,1.);
 vec2 way=c1.w>.1&&c0.w>.1?clamp(.5*(c0.xy/c0.w-c1.xy/c1.w),-.05,.05):vec2(0.);
 where=vec4(mean*k,way*alpha*k,alpha*k);
}`;
// ---- The shadow a plume throws over the land: how much of it lies between a
// place on the ground and the light. Drawn as black in front of the ground.
export const shadeVertex=ventBody+`
layout(location=0) in vec4 seat;layout(location=1) in vec4 rise;layout(location=2) in vec4 life;layout(location=3) in vec4 force;
flat out vec4 body,age,power,foot;flat out vec3 X,U,Z;
void main(){
 body=vec4(seat.w,rise.z,rise.x,rise.y);age=life;power=force;
 foot=vec4(bent(vec3(seat.x,seat.y-eye.y,seat.z)),seat.y);U=upAt(seat.xz);
 X=vec3(sin(rise.w),0.,cos(rise.w));X=normalize(X-U*dot(X,U));Z=cross(X,U);
 float climb=dot(sunDir,U);vec3 flat0=sunDir-U*climb;float run=length(flat0);vec3 S=-flat0/max(run,.01),T=cross(S,U);
 climb=max(climb,.07);
 vec4 r=vec4(1.e9,-1.e9,1.e9,-1.e9);
 for(int i=0;i<=8;i++){
  float s=float(i)/8.,m=mix(body.x,body.y,s)*1.4;vec2 q=lineAt(body,s);
  vec2 g=vec2(q.x*dot(X,S)+q.y*run/climb,q.x*dot(X,T));m*=1.+.4*run/climb;
  m+=.09*q.y/climb;r=vec4(min(r.x,g.x-m),max(r.y,g.x+m),min(r.z,g.y-m),max(r.w,g.y+m));
 }
 vec3 k=vec3(gl_VertexID&1,(gl_VertexID>>1)&1,gl_VertexID>>2);
 vec3 p=foot.xyz+S*mix(r.x-900.,r.y+900.,k.x)+T*mix(r.z,r.w,k.y)+U*mix(-900.,1100.,k.z);
 gl_Position=power.w<14.||dot(sunDir,U)<.03?vec4(2.,2.,2.,1.):onScreen(p);
}`;
export const shadeFragment=()=>`
precision highp sampler3D;
flat in vec4 body,age,power,foot;flat in vec3 X,U,Z;
layout(location=0) out vec4 frag;layout(location=1) out vec4 where;
uniform sampler2D depth;uniform sampler3D curl;uniform vec4 pick;
`+ventBody+cloudVeil()+`
vec3 mark,ray;
// Distance of the line toward the light from the middle of the plume, in its radii.
// The disk is wide in the sky, so a shadow grows softer the farther it falls.
float girth(float s,float k){return mix(body.x,body.y,s)+.06*max(k,0.);}
float miss(float s){vec3 v=vec3(lineAt(body,s),0.)-mark;float k=dot(v,ray);return length(v-ray*k)/girth(s,k)+(k<0.?9.:0.);}
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy)*2+ivec2(pick.xy);float z=texelFetch(depth,px,0).r,high=1.;
 // Water mirrors the sky and hardly shows a shadow. From high up it does, and there the land has no depth either.
 if(z>=1.&&eye.y<12000.)discard;
 vec3 p=sight((vec2(px)+.5)*lens.yz)*reachOf(z);
 if(z>=1.){vec3 d=normalize(p);float t=shell(d,foot.w);if(t<=0.)discard;high=smoothstep(12000.,36000.,eye.y);p=d*t;}
 Cloud cloud=cloudOver(px);float far=beyond(cloud,length(p));p-=foot.xyz;
 mark=vec3(dot(p,X),dot(p,U),dot(p,Z));ray=vec3(dot(sunDir,X),dot(sunDir,U),dot(sunDir,Z));
 float e=1.e9,s=0.,h=.10;
 for(int i=0;i<=9;i++){float a=float(i)/9.;a*=a*.4+.6*a;float d=miss(a);if(d<e){e=d;s=a;}}
 for(int i=0;i<4;i++){float a=max(s-h,0.),b=min(s+h,1.),u=miss(a),v=miss(b);if(u<e){e=u;s=a;}if(v<e){e=v;s=b;}h*=.5;}
 if(e>1.5)discard;
 float lump=textureLod(curl,vec3(e*.3+age.z*3.1,(log(mix(body.x,body.y,s))*4.-age.x)*.13333*3.,age.z*7.7),1.).r;
 float rest=1.-smoothstep(.22,1.,s),wide=1.2+(lump-.74)*2.5,chord=2.*sqrt(max(0.,wide*wide-e*e));
 float own=mix(body.x,body.y,s),a=1.-exp(-chord*4.*power.x*pow(body.x/own,.5)*rest*sqrt(rest));
 a*=pow(own/girth(s,dot(vec3(lineAt(body,s),0.)-mark,ray)),.7);
 a*=high*mix(.38,.62,age.w)*power.z*smoothstep(14.,30.,power.w)*smoothstep(.03,.12,dot(sunDir,U));
 frag=vec4(cloud.c.rgb*far*a,a);where=vec4(0.);
}`;

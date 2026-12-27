// Smoke as one sees it from outside: a heap of round bodies that ride on a current, roll, grow and are swallowed by others. They are real
// balls in the air, so at a steep front one hangs over the one below it, and what is near is as sharp as what is far. First their cores, as
// plain meshes, tell how far one can see at most. Then every ball is drawn with the domes on its skin, and the nearest wins. Then what is
// seen is lit: by the disk, with the shadows of all of them, of the mountains and of the column, by the sky in what lies open, and by the
// glow at its foot. Places are metres east and north of the vent and above it.
import {hashes,skinOf,tone} from './volcano.glsl.js';

export const SHADE=[2048,512];
// An icosahedron on a ball of radius 1: twenty faces are enough for what nobody sees.
export function knobs(){
 const g=(1+Math.sqrt(5))/2,P=[[-1,g,0],[1,g,0],[-1,-g,0],[1,-g,0],[0,-1,g],[0,1,g],[0,-1,-g],[0,1,-g],[g,0,-1],[g,0,1],[-g,0,-1],[-g,0,1]].map(v=>{const l=Math.hypot(...v);return v.map(x=>x/l)});
 const I=[[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],[7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]].flat();
 return {at:new Float32Array(P.flat()),order:new Uint16Array(I)};
}
// What a ball brings along, sixteen numbers: place and radius a moment ago and a moment later; how far it has rolled then and later, its
// luck and twice its kind, how dense it is; where its brow looks, east and north, how hot the ground under it is, how much of it is steam and
// twice how free it stands, 0 to 31. Kinds: 0 smoke of a current, 1 what falls out of the column.
export const rides=`
layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;layout(location=3) in vec4 a3;
uniform mat3 stand;uniform vec3 from;uniform vec4 turns; // how far from the one moment to the other, seconds between them
vec4 ballNow(){vec4 b=mix(a0,a1,turns.x);b.y-=dot(b.xz,b.xz)/(2.*RP);return b;}
// No ball is quite round. An axis, and how much shorter it is along that.
vec4 axisNow(){
 vec3 v=a1.xyz-a0.xyz;float l=length(v),q=fract(a2.z*7.3);
 return q<.7||l<.5?vec4(0.,1.,0.,.80+.30*fract(a2.z*31.7)):vec4(v/l,mix(1.,.84,min(1.,l/max(turns.y,.01)/40.)));
}
vec3 longer(vec3 v,vec4 e){return v+e.xyz*((1./e.w-1.)*dot(v,e.xyz));}
`;
// The picture that the sun has of it: two axes across its light with where they begin, scaled to the frame.
export const bySun=`
uniform vec4 sunX,sunY;uniform vec3 sunAt;uniform float sunny;
vec4 toSun(vec3 p){return vec4(dot(p,sunX.xyz)+sunX.w,dot(p,sunY.xyz)+sunY.w,.5-dot(p,sunAt)*2.e-5,1.);}
`;
// ---- The cores. Whatever the domes do, they reach at least this far.
export const coreVertex=rides+bySun+`
layout(location=4) in vec3 knob;out float far_;
void main(){
 vec4 b=ballNow();gl_Position=vec4(2.,2.,2.,1.);far_=0.;if(b.w<1.||a2.w<.5)return;
 vec3 p=b.xyz+longer(knob*b.w*(sunny>.5?.82:.66),axisNow()),r=stand*(p-from);if(sunny>.5){far_=dot(p,sunAt);gl_Position=toSun(p);}else{far_=length(r);gl_Position=onScreen(r);}
}`;
export const farFragment=`in float far_;layout(location=0) out vec4 frag;void main(){frag=vec4(far_);}`;
// ---- The shadows of the mountains, once for a site: over every place of the land the height from which one sees the disk, and how wide the
// edge of the shadow is there, for the disk is no point.
export const RIDGE=384;
export const ridgeShape=`
uniform sampler2D soil;uniform vec4 field;uniform vec3 sunAt;
void main(){
 vec2 q=field.xy+uv/field.z,k=normalize(sunAt.xz);float up=sunAt.y/max(length(sunAt.xz),.05),top=-1.e4,w=30.;
 for(int i=1;i<=120;i++){
  float n=float(i),d=30.+20.*n+.95*n*n;vec2 u=(q+k*d-field.xy)*field.z;if(any(lessThan(u,vec2(0.)))||any(greaterThan(u,vec2(1.))))break;
  float h=textureLod(soil,u,0.).r-d*up;if(h>top){top=h;w=26.+.045*d;}
 }
 frag=vec4(top,w,0.,1.);
}`;
// ---- Every ball with its skin.
export const ballVertex=rides+hashes+`
flat out vec4 ball,roll,kind,axis;flat out vec3 brow,side,run;
void main(){
 gl_Position=vec4(2.,2.,2.,1.);ball=roll=kind=vec4(0.);axis=axisNow();brow=side=run=vec3(0.);
 vec4 b=ballNow();float free=floor(a3.w*.5)/31.;if(b.w<1.||a2.w*free<.04)return;
 vec3 c=b.xyz-from;float D=length(c),R=b.w*1.34*max(1.,1./axis.w);vec2 q=vec2[6](vec2(-1.,-1.),vec2(1.,-1.),vec2(-1.,1.),vec2(-1.,1.),vec2(1.,-1.),vec2(1.,1.))[gl_VertexID];
 if(R/D<lens.x*.8)return;
 // The cone that touches the ball, cut where it is nearest.
 if(D<R*1.03)gl_Position=vec4(q,0.,1.);
 else{vec3 w=c/D,x=normalize(cross(abs(w.y)<.95?vec3(0.,1.,0.):vec3(1.,0.,0.),w)),y=cross(w,x);float k=D-R;gl_Position=viewProj*vec4(stand*(w*k+(x*q.x+y*q.y)*(k*R/sqrt(D*D-R*R))),1.);gl_Position.z=0.;}
 ball=b;kind=vec4(a2.w*free,a3.z,mod(a3.w,2.),step(.99,free)*smoothstep(150.,60.,b.w));run=(a1.xyz-a0.xyz)/max(turns.y,.01);
 brow=normalize(vec3(a3.x,sqrt(max(.05,1.-dot(a3.xy,a3.xy))),a3.y));side=normalize(cross(brow,vec3(.02,.1,1.)));
 roll=vec4(mix(a2.x,a2.y,turns.x),a2.z*8.5,b.w/(D*lens.x*2.),D);
}`;
// dist: metres to the skin. skin: how high it stands between the domes, how much it looks to the sun there, heat, density. gait: which way it goes east, how dense it is, which way north, how much of it is steam.
export const ballFragment=`
layout(location=0) out vec4 dist;layout(location=1) out vec4 skin;layout(location=2) out vec4 gait;
uniform sampler2D depth,core,lumps;uniform sampler3D curl;uniform vec4 pick;uniform mat3 stand;uniform vec3 from,sunAt;
flat in vec4 ball,roll,kind,axis;flat in vec3 brow,side,run;
`+hashes+skinOf+`
float crease(float x){return max(x,.53+.25*(x-.53))-.72;}
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy)*2+ivec2(pick.xy);vec3 way=sight((vec2(px)+.5)*lens.yz);float stretch=length(way);way/=stretch;
 // In the ball's own measure it is round.
 vec3 d=way*stand,c=ball.xyz-from;d+=axis.xyz*((axis.w-1.)*dot(d,axis.xyz));c+=axis.xyz*((axis.w-1.)*dot(c,axis.xyz));
 float A=dot(d,d),b=dot(c,d)/A,m=dot(c,c)-b*b*A,R=ball.w,h=R*R*1.75-m;if(h<0.)discard;h=sqrt(h/A);
 float t=b-h,z=texelFetch(depth,px,0).r;if(b+h<0.||t>texelFetch(core,ivec2(gl_FragCoord.xy),0).r||z<1.&&t>reachOf(z)*stretch)discard;
 // Where the ray meets the ball, the skin says how far it stands out there; asked twice, for the domes are steep. And it has dents as large as itself.
 float lod=log2(512./(6.2832*max(roll.z,1.)))+.4,s=.5,r=0.;vec3 v=d*(b-sqrt(max(R*R*.96-m,0.)/A))-c;
 vec3 v_=normalize(v);float lobes=textureLod(curl,v_*.17+roll.y*vec3(.71,.13,.37),1.).b;
 // A single puff is a small cloud and no ball.
 if(kind.w>0.){vec4 g=textureLod(curl,v_*.23+roll.y*vec3(.71,.13,.37),1.);lobes+=kind.w*(1.5*(g.r-.72)+1.3*(g.b-.5));}
 R*=.80+.40*lobes;
 for(int i=0;i<3;i++){s=mix(s,skinOf(normalize(v),lod),i==0?1.:.75);r=R*(.80+.38*s);v=d*(b-sqrt(max(r*r-m,0.)/A))-c;}
 if(m>r*r)discard;
 // The outer tenth of a billow lets light through: there its places are given away by lot, another draw in every picture.
 if(sqrt(max(r*r-m,0.))<mix(.44,.86,kind.w)*r*white(gl_FragCoord.xy))discard;
 t=max(b-sqrt((r*r-m)/A),0.);v=d*t-c;
 // Smaller lumps, which hang on it, with creases between them: where the noise goes deepest it would have pits.
 float size=13.*sqrt(ball.w);vec3 g_=v/size+roll.y*vec3(.37,.71,.13);float l=log2(t*lens.x*2./size*96.);vec4 a=textureLod(curl,g_,l),e=textureLod(curl,g_*2.7+a.bab*.3,l+1.43);
 float grit=crease(a.r)+.55*crease(e.r),lit=grit-crease(textureLod(curl,g_+sunAt*.05,l).r)-.55*crease(textureLod(curl,(g_+sunAt*.05)*2.7+a.bab*.3,l+1.43).r);
 t=max(0.,t-grit*min(R*.09,22.));
 float rim=1.-exp(-sqrt(max(r*r-m,0.))/(R*.11)),left_=kind.x*1.45-.62*(1.-s)-(.45+.5*kind.w)*max(0.,.1-grit);
 // What fades is torn, and through the gaps one sees what lies behind it.
 if(left_<.02)discard;rim*=smoothstep(0.,.22,left_);
 dist=vec4(t);gl_FragDepth=clamp(t*1.e-5,0.,1.);skin=vec4(sat(s*.72+grit*.40+.1),sat(.5+lit),kind.y,rim);gait=vec4(run.x/500.+.5,kind.x,run.z/500.+.5,kind.z);
}`;
// One over the distance, for the mean of what is round a place.
export const nearShape=`uniform sampler2D dist,core;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float t=min(texelFetch(dist,p,0).r,texelFetch(core,p,0).r);frag=vec4(t<1.e8?1000./max(t,1.):0.);}`;
// How much of the disk a place has: mountains, the column, other smoke. Wants shade, rock, sunX, sunY, stem_, lean_.
export const sunShape=`
uniform sampler2D shade,rock;uniform vec4 sunX,sunY,field;
uniform vec4 stem_;  // the column: how wide at the vent, how much wider per metre, how high, its lean east per metre
uniform vec4 lean_;  // its lean north; metres a second at which it falls back round the vent
// From the pictures that the sun has of it. bias: metres.
float lookAt_(sampler2D m,vec2 u,float along,float bias,float soft_){
 vec2 s=vec2(textureSize(m,0)),p=u*s-.5,i=floor(p),f=p-i;vec4 h=vec4(texelFetch(m,ivec2(i),0).r,texelFetch(m,ivec2(i)+ivec2(1,0),0).r,texelFetch(m,ivec2(i)+ivec2(0,1),0).r,texelFetch(m,ivec2(i)+1,0).r);
 h=clamp(1.-(h-along-bias)/soft_,0.,1.);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);
}
float ridge(vec3 p){vec2 r=textureLod(rock,(p.xz-field.xy)*field.z,0.).rg;return smoothstep(-r.g,r.g,p.y-r.r);}
float sunOn(vec3 p,bool land,float bias,float soft_){
 float along=dot(p,sunAt),sh=1.;vec2 u=vec2(dot(p,sunX.xyz)+sunX.w,dot(p,sunY.xyz)+sunY.w)*.5+.5;
 if(all(greaterThan(u,vec2(.002)))&&all(lessThan(u,vec2(.998)))){sh=lookAt_(shade,u,along,bias,soft_);}
 if(!land)sh*=ridge(p);
 // The column itself.
 vec2 k=sunAt.xz;float s=-dot(p.xz,k)/max(dot(k,k),1.e-4);
 for(int i=0;i<2;i++){float y=clamp(p.y+s*sunAt.y,0.,stem_.z);s=-dot(p.xz-vec2(stem_.w,lean_.x)*y,k)/max(dot(k,k),1.e-4);}
 float y=p.y+s*sunAt.y;if(s>0.&&y>-50.&&y<stem_.z&&stem_.z>0.){vec2 e=p.xz+s*k-vec2(stem_.w,lean_.x)*max(y,0.);float w=stem_.x+stem_.y*max(y,0.),z=.12+.07*s/w;sh*=1.-.95*min(1.,1.4/z)*smoothstep(1.+z,1.-min(z,1.),length(e)/w);}
 return sh;
}
`;
// ---- Light on it. What stands behind the column and what stands before it are two draws, so the column is between them.
export const heapLight=head=>head+tone+sunShape+`
uniform sampler2D dist,core,skin,gait,near_,soil;uniform mat3 stand;uniform vec3 from;
uniform vec4 split;  // toward the vent from the eye, how far it is; 1 behind the column alone, 2 before it alone
uniform vec4 showAt; // how much of it is left from afar, nothing, how dark a shadow it throws on the land, 1 if there are balls
uniform vec4 sweep;  // the dust that the blow drives before it: metres to its front, metres a second, how dense, how high it stands there
float soilAt(vec2 q){return textureLod(soil,(q-field.xy)*field.z,0.).r;}
const float NONE=1.e8;
float distAt(ivec2 p){return showAt.w<.5?1.e9:min(texelFetch(dist,p,0).r,texelFetch(core,p,0).r);}
vec3 rayAt(ivec2 p){return normalize(sight((vec2(p*2+ivec2(pick.xy))+.5)*lens.yz))*stand;}
// Rolls that go along with the air at v metres a second: two copies, one fades in while the other goes. y: the same a step toward the disk.
vec2 dragged(vec3 p,vec2 v,float size,float foot){
 vec2 n=vec2(0.);float w0=0.;
 for(int i=0;i<2;i++){
  float f=eye.w/5.+.5*float(i),k=floor(f);f-=k;float w=smoothstep(.05,.95,1.-abs(2.*f-1.));vec3 q=vec3(p.x-v.x*(f-.5)*5.,p.y,p.z-v.y*(f-.5)*5.)/size+mod(k,64.)*vec3(.37,.71,.13)+float(i)*.43;
  vec4 a=textureLod(curl,q,log2(foot/size*96.)),b=textureLod(curl,q*2.9+a.bab*.4,log2(foot/size*280.)),c=textureLod(curl,q+sunAt*.13,log2(foot/size*96.)+1.);
  n+=w*vec2(a.r+.5*b.r-.375+.5*(a.b-.5),c.r+.5*(c.b-.5));w0+=w*w;
 }
 return (n-vec2(.78,.75))/sqrt(max(w0,.1));
}
// How much light comes to it through its own rolls.
float through(vec2 n){return .30+.95*smoothstep(-.32,.34,n.x*.6-n.y+.04);}
// Dust along the ground, dense at its front, which rolls, and thin behind it. h: metres over the land.
float dustAt(vec3 p,float h,float foot,out float open_){
 open_=1.;float r=length(p.xz),x=sweep.x-r;if(x<-520.||h>sweep.w*2.4)return 0.;
 // It does not come as a ring from a compass: it is ahead in one gully and behind on the next rib, and here and there nothing was left to take.
 vec2 way_=p.xz/max(r,1.);float a1=textureLod(curl,vec3(way_*1.15,.2),0.).b,a2=textureLod(curl,vec3(p.xz/2300.,.7),0.).b,a3=textureLod(curl,vec3(way_*4.1+3.,.6),1.).b;x+=900.*(a1-.5)+700.*(a2-.5)+520.*(a3-.5);
 float some_=smoothstep(.36,.60,.5*a2+.5*a3+.06);if(some_<=0.)return 0.;
 // It is drawn out the way it runs, into streamers.
 vec2 v=way_*sweep.y*clamp(r/sweep.x,.3,1.);vec3 u=p;u.xz-=way_*r*.62;u.y*=1.5;
 // Its rolls carry smaller ones, and it is these that have edges and shadows between them. Behind the front they come apart.
 vec2 m=dragged(u,v*.38,430.,foot),w=dragged(u+7.,v*.55,125.,foot);float n=m.x;open_=through(m)*(.18+1.05*smoothstep(-.34,.36,w.x*.8-w.y+.02))*(.40+.70*sat(h/(sweep.w*.8)));
 float head=exp(-x*x/(x<0.?9000.:90000.)),tall=max(sweep.w*(.40+.85*head)*(1.+1.5*n+1.25*w.x),4.),lip=mix(smoothstep(1.,.15,h/tall),sat((tall-h)/(5.+.16*tall)),.3+.7*head);
 return some_*sweep.z*(.42*exp(-max(x,0.)/1100.)+.9*head)*lip*sat(.50+1.6*n+1.9*w.x);
}
void dustOn(inout Sum s,vec3 o,vec3 d,float ta,float tb){
 float R=sweep.x+560.,A=dot(d.xz,d.xz),B=dot(o.xz,d.xz),C=dot(o.xz,o.xz)-R*R,D=B*B-A*C;if(D<=0.)return;D=sqrt(D);ta=max(ta,(-B-D)/A);tb=min(tb,(-B+D)/A);
 float t=ta+20.,dice=white(gl_FragCoord.xy),far=sweep.w*2.4;
 for(int i=0;i<40;i++){
  if(t>=tb||s.trans<.04)break;
  vec3 p=o+d*t;p.y+=dot(p.xz,p.xz)/(2.*RP);float h=p.y-soilAt(p.xz);
  if(h>far){t+=max((h-far)*.8,24.);continue;}
  // On the way down to the land it ends there, so the last step is short.
  float step_=min(max(26.,t*lens.x*3.)*(.7+.6*dice),max(tb-t,1.)),foot=t*lens.x*2.,open_,a=dustAt(p,max(h,0.),foot,open_);
  if(a>.0002){
   float sh=sunOn(o+d*t+vec3(0.,6.,0.),false,6.,40.),c=dot(d,sunAt);vec3 l=lampLight()*vec3(.088,.080,.074)*sh*open_*(.7+.3*c*c+1.6*exp(-5.*(1.-c)))+vec3(.0105,.0125,.0175)*(.5+.5*open_)+lampair(way*t)*vec3(.045,.038,.032);
   put(s,t,fog(a*step_),l);
  }
  t+=step_;
 }
}
void main(){
 if(!lineOfSight())discard;
 vec3 d=way*stand,o=from;ivec2 k=ivec2(gl_FragCoord.xy);fade=showAt.x;float a0=1.e9,a1=1.e9;if(showAt.w>.5){a0=texelFetch(dist,k,0).r;a1=texelFetch(core,k,0).r;}float t=min(a0,a1);
 float a=dot(d.xz,split.xy),cut=abs(a)>1.e-4?split.z/a:-1.;
 Sum s=Sum(vec4(0.),1.,0.,0.);vec3 go=vec3(0.);bool smoke=t<NONE&&t<end;
 // The part of the way that is asked for.
 float ta=0.,tb=smoke?t:end;bool mine=true;
 if(split.w>.5){bool back=cut>0.&&tb>cut;if(split.w<1.5){if(!back)discard;ta=cut;}else if(back){tb=cut;mine=false;}}
 if(sweep.z>0.)dustOn(s,o,d,ta,tb);
 if(!mine){}else if(smoke){
  vec4 f=texelFetch(skin,k,0),e=texelFetch(gait,k,0);bool deepIn=a1<a0;if(deepIn)f=vec4(.12,.5,.35*f.b,1.);
  float foot=t*lens.x*2.;vec3 p=o+d*t,X,Y;
  {float l=distAt(k-ivec2(1,0)),r=distAt(k+ivec2(1,0)),u=distAt(k+ivec2(0,1)),v=distAt(k-ivec2(0,1));X=abs(l-t)<abs(r-t)?p-(o+rayAt(k-ivec2(1,0))*l):o+rayAt(k+ivec2(1,0))*r-p;Y=abs(v-t)<abs(u-t)?p-(o+rayAt(k-ivec2(0,1))*v):o+rayAt(k+ivec2(0,1))*u-p;}
  vec3 n=cross(X,Y);n=dot(n,n)>0.?normalize(n):-d;if(dot(n,d)>0.)n=-n;
  // Light wanders some twenty metres through ash before it comes back, so what is smaller than that shows only faintly: the slope of a wider place counts most.
  if(!deepIn){int w=int(clamp(9./foot,2.,7.));float l=distAt(k-ivec2(w,0)),r=distAt(k+ivec2(w,0)),u=distAt(k+ivec2(0,w)),v=distAt(k-ivec2(0,w)),lim=foot*float(w)*5.;
   l=abs(l-t)<lim?l:abs(r-t)<lim?2.*t-r:t;r=abs(r-t)<lim?r:2.*t-l;v=abs(v-t)<lim?v:abs(u-t)<lim?2.*t-u:t;u=abs(u-t)<lim?u:2.*t-v;
   vec3 A=rayAt(k+ivec2(w,0))*r-rayAt(k-ivec2(w,0))*l,B=rayAt(k+ivec2(0,w))*u-rayAt(k-ivec2(0,w))*v,m=cross(A,B);if(dot(m,m)>0.){m=normalize(m);if(dot(m,d)>0.)m=-m;n=normalize(n*.40+m*.75);}}
  n=deepIn?normalize(vec3(0.,1.,0.)-d*.5):normalize(n-d*.06);
  // How deep it lies between what is round it, small and large.
  float deep=0.,full=0.;vec2 at=(vec2(k)+.5)/vec2(textureSize(near_,0));
  for(int i=1;i<7;i++){float q=textureLod(near_,at,float(i)+.3).r,b=q>0.?1000./q:NONE,w=foot*exp2(float(i));float x=(t-b)/(w*.55+2.);deep+=clamp(x,-.35,1.2)*(i<3?.55:1.);if(i==3)full=q*t*.001;}
  // Light finds its way into the joints between billows, off one and onto the next: they are grey and never black.
  float open=exp(-max(0.,deep+.45)*.95),lump=(f.r-.55)*.30,sh=sunOn(p+n*(4.+foot),false,6.,40.),joint=.34+.66*open;
  vec4 l=vec4(sqrt(sat(dot(n,sunAt)*.80+.20)*sh),joint,n.y*.5+.5,1.);
  float rim_=max(f.a,smoothstep(.45,.75,full)*(deepIn?1.:e.g)),al=max(rim_,a1<NONE&&a1<end?1.:0.)*smoothstep(0.,60.,t); // only at the edge of the whole does one look through the rim of a ball
  vec3 c=lightOn(l,p,d,0.,lump,(f.g-.5)*.6,0.,e.a)*mix(vec3(.50,.48,.47),vec3(1.),e.a)*(deepIn?.3:1.);
  // Not all of it is equally full of ash.
  {vec4 b=textureLod(curl,p/2600.+vec3(0.,-.004*eye.w,0.),0.);c*=mix(.62+.76*b.b,1.,e.a*.7);}
  // The smoke round it is bright where the disk shines, and that comes back into every shadow.
  // It comes from above and from the side of the disk, so a billow in the shade is still round.
  float dome=.26+.74*smoothstep(-.75,.95,n.y)+.55*sat(dot(n,normalize(vec3(sunAt.x,.25,sunAt.z))));
  c+=lampLight()*mix(vec3(.0190,.0170,.0155),vec3(.06),e.a)*1.25*dome*mix(.50,1.,open)*sat(.80+lump)*(1.-.55*sh);
  // Thin smoke lies in every joint, and what light there is all round hangs in it.
  c=mix(c,lampLight()*mix(vec3(.080,.073,.067),vec3(.20),e.a)*(.26+.74*sh)*(.7+.3*n.y)+vec3(.0080,.0098,.0140),deepIn?0.:.60*(1.-exp(-1.1*max(0.,deep-.15))));
  // Every other light that is near, first of all the crater.
  c+=lamplight(way*t,stand*n,.5)*mix(vec3(.050,.045,.042),vec3(.2),e.a)*open;
  // What is thin lets the disk through, and what is thick glows dark red at its foot.
  if(a1>=NONE||a1>end)c+=lampLight()*vec3(.17,.14,.12)*(1.-rim_)*(.4+3.*exp(-5.*(1.-dot(d,sunAt))))*sh;
  // Its foot glows between its rolls, which drift along with it: two copies, one fading in while the other goes.
  go=deepIn?vec3(0.):vec3(e.x-.5,0.,e.z-.5)*500.;
  if(f.b>.02){
   vec3 g_=p;g_.y+=dot(p.xz,p.xz)/(2.*RP);float low=max(g_.y-soilAt(g_.xz),0.),glow_=exp(-low/(12.+48.*f.b));
   if(glow_>.02){
    float g=0.;for(int i=0;i<2;i++){float u=eye.w/1.6+.5*float(i),h=floor(u);u-=h;vec3 q=(g_-go*(u-.5)*1.6)/110.+mod(h,64.)*vec3(.37,.71,.13)+float(i)*.5;g+=(1.-abs(2.*u-1.))*(textureLod(curl,q,log2(foot/110.*96.)).r+.5*textureLod(curl,q*2.7,log2(foot/110.*260.)).r);}
    g=g-1.12;c*=mix(1.,.62+1.1*sat(g+.35),glow_);
    c+=vec3(1.05,.105,.012)*f.b*f.b*glow_*(.10+1.3*smoothstep(.16,-.30,g)+.9*pow(1.-open*sat(.75+lump),2.));
   }
  }
  put(s,t,al,c);
 }else if(end<6.e4&&showAt.z>0.){
  // Its shadow on the land.
  vec3 p=o+d*end;float sh=1.-sunOn(p+vec3(0.,3.,0.),true,6.,40.);if(sh>.02)put(s,end*.9995,sh*showAt.z,vec3(0.));
 }
 if(s.c.a<=0.)discard;
 leave(s,stand*go);
}`;

// Stones out of a crater, on the card. A stone draws a trail of smoke that stays where it was left, spreads, eddies in the wind and thins
// out: a ribbon that faces the eye, lit as the round body that it stands for. The stone at its head glows and turns.
import {tone} from './volcano.glsl.js';

export const TRAIL=24,LASTS=3.4; // pieces of a trail, seconds that one is seen
const stone=`
layout(location=0) in vec4 b0; // where it was thrown, from the mouth, and how long ago
layout(location=1) in vec4 b1; // how fast, and in how many seconds the air stops it
layout(location=2) in vec4 b2; // its radius, its luck, when it strikes, how hot it is
uniform mat3 stand;uniform vec3 from;uniform vec4 blown; // the wind low down: with the stone, and with its smoke
vec3 pathAt(float a){vec3 q=vec3(blown.x,-9.81*b1.w,blown.y);return b0.xyz+q*a+(b1.xyz-q)*b1.w*(1.-exp(-a/b1.w));}
vec3 speedAt(float a){vec3 q=vec3(blown.x,-9.81*b1.w,blown.y);return q+(b1.xyz-q)*exp(-a/b1.w);}
vec3 bowed(vec3 p){p.y-=dot(p.xz,p.xz)/(2.*RP);return p;}
`;
export const trailVertex=stone+`
float dice1(float x){return fract(sin(x*127.1)*43758.5453)*2.-1.;}
vec3 wander(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(vec3(dice1(i),dice1(i+37.),dice1(i+71.)),vec3(dice1(i+1.),dice1(i+38.),dice1(i+72.)),f);}
out vec3 rel_,side_;out vec4 way_;flat out vec4 one; // way_: metres along, -1 to 1 across, how old, how wide
void main(){
 gl_Position=vec4(2.,2.,2.,1.);rel_=side_=vec3(1.,0.,0.);way_=vec4(0.);one=b2;
 // Only a big one leaves enough behind it for a trail, and each for a different while.
 float lasts=${LASTS}*(.6+.4*fract(b2.y*7.7)),now=b0.w,last=min(now,b2.z),first=max(now-lasts,0.);if(now<=.05||first>=last-.02||fract(b2.y*13.3)>smoothstep(.45,1.15,b2.x))return;
 float u=float(gl_VertexID/2)/${TRAIL}.,e=last-(last-first)*u*(.3+.7*u),old=now-e,x=(gl_VertexID&1)==1?1.3:-1.3;
 // Wide eddies carry it off to all sides. Between two of them it is drawn thin.
 vec3 p=pathAt(e)+vec3(blown.z,2.5,blown.w)*old+(wander(e*2.3+b2.y*97.)*.45+wander(e*.83+b2.y*41.)*1.9+wander(e*.31+b2.y*23.)*2.6)*pow(old,.85);
 float girth_=mix(1.,.95+.60*wander(e*1.37+b2.y*61.+7.).x+.25*wander(e*3.7+b2.y*31.).x,smoothstep(.3,2.,old));
 p=stand*(bowed(p)-from);vec3 s=cross(p,stand*speedAt(e));float l=length(s),w=b2.x*1.6+(3.2+3.6*b2.y)*sqrt(b2.x+.25)*pow(old,.80)*1.25*max(girth_,.30);s=l>1.e-4?s/l:vec3(1.,0.,0.);
 // No thinner than a pixel and a half, and fainter for it.
 float least=length(p)*lens.x*1.5,wide=max(w,least);
 way_=vec4(length(b1.xyz)*b1.w*(1.-exp(-e/b1.w))*.8+5.*b1.w*e,x,old,w);rel_=p+s*x*wide;side_=s;gl_Position=viewProj*vec4(rel_,1.);gl_Position.z=0.;
}`;
export const trailFragment=head=>head+tone+`
in vec3 rel_,side_;in vec4 way_;flat in vec4 one;uniform mat3 stand;uniform vec3 from;uniform vec4 blown,showAt;
void main(){
 if(!lineOfSight())discard;
 float t=length(rel_);if(t>end)discard;
 fade=showAt.x;float foot=t*lens.x*2.,old=way_.z,w=way_.w,x=way_.y,wide=max(w,foot*.75);
 // Its lumps are as large as it is wide, so they grow with it: two sizes of them, one going as the other comes.
 float g0=log2(max(w,2.)*3.4),g1=floor(g0),g2=g0-g1,s0=exp2(g1),s1=s0*2.;vec3 q=vec3(way_.x,x*w,0.)/s0+vec3(0.,0.,one.y*5.+old*.05+g1*.37),q1=vec3(way_.x,x*w,0.)/s1+vec3(0.,0.,one.y*5.+old*.05+g1*.37+.37);
 vec4 a=mix(textureLod(curl,q,log2(foot/s0*96.)),textureLod(curl,q1,log2(foot/s1*96.)),g2),b=mix(textureLod(curl,q*2.7+a.bab*.3,log2(foot/s0*260.)),textureLod(curl,q1*2.7+a.bab*.3,log2(foot/s1*260.)),g2);
 float aged=smoothstep(.2,2.4,old),n=(a.r-.75)+.55*(b.r-.75),edge=mix(.92,.70,aged)+n*mix(.8,2.1,aged),m=x/max(edge,.05);if(edge<.06||abs(m)>1.)discard;
 vec3 s=normalize(side_),d=way*stand;float z=sqrt(1.-m*m),up=textureLod(curl,q+vec3(.05,sign(dot(s*stand,sunAt))*.05,0.),log2(foot/s0*96.)).r;
 vec3 N=normalize(s*m-way*(z+.15))*stand;
 vec4 l=vec4(sqrt(sat(dot(N,sunAt)*.8+.2)),sat(.45+.5*z+n),N.y*.5+.5,1.);
 vec3 c=lightOn(l,from+d*t,d,0.,n*.7,a.r-up,exp(-length(from+d*t)/600.)*.6,0.);
 // What the stone has just left still glows.
 c+=vec3(3.2,.42,.045)*one.w*exp(-old/(.11+.13*one.x));
 float thick=1.5*z*z*exp(-old*.75)*(1.-smoothstep(.35,1.,old/(${LASTS}*(.6+.4*fract(one.y*7.7)))+.5*(b.b-.5)))*min(1.,w/wide)*smoothstep(0.,.10,old)*mix(1.,sat(.30+3.4*(a.b-.36)),aged);
 Sum sum=Sum(vec4(0.),1.,0.,0.);put(sum,t,fog(thick),c);if(sum.c.a<=0.)discard;leave(sum,stand*vec3(blown.z,2.5,blown.w));
}`;
// The stone itself: a lump with a dark crust that is torn open, at least a pixel wide and dimmer for it.
export const stoneVertex=stone+`
out vec2 at;flat out vec4 one,spin;flat out float dim;
void main(){
 gl_Position=vec4(2.,2.,2.,1.);at=vec2(0.);one=b2;spin=vec4(0.);dim=0.;float now=b0.w;if(now<=0.||now>=b2.z)return;
 vec3 p=stand*(bowed(pathAt(now))-from),v=stand*speedAt(now);vec4 c=onScreen(p);if(c.w<.4)return;
 vec4 b=onScreen(p+v*.02);vec2 r=b.xy/max(b.w,.1)-c.xy/c.w;r.x*=lens.z/lens.y;float w=length(p),least=w*lens.x*.8,size=max(b2.x,least);dim=min(1.,b2.x/least);dim*=dim;
 vec2 ahead=length(r)>1.e-6?normalize(r):vec2(0.,1.);float longer=1.+min(length(v)*.012/size,3.);
 at=vec2(gl_VertexID==1||gl_VertexID==2||gl_VertexID==4?1.:-1.,gl_VertexID>=2&&gl_VertexID!=3?1.:-1.)*1.25;
 vec2 o=(ahead*at.y*longer+vec2(-ahead.y,ahead.x)*at.x)*size/(w*lens.x)*2.;gl_Position=vec4(c.xy+o*lens.yz*c.w,c.zw);
 spin=vec4(now*(1.5+3.*b2.y),b2.y*7.,size/(w*lens.x),now);
}`;
export const stoneFragment=`
in vec2 at;flat in vec4 one,spin;flat in float dim;out vec4 frag;uniform sampler3D curl;
void main(){
 float m=dot(at,at);if(m>1.4)discard;float z=sqrt(max(0.,1.-m)),c=cos(spin.x),s=sin(spin.x);vec3 q=vec3(at.x*c+z*s,at.y,z*c-at.x*s)*.33+spin.y*vec3(.37,.71,.13);
 float l=log2(.33/max(spin.z,.5)*96.),n=textureLod(curl,q,l).r+.5*textureLod(curl,q*2.6,l+1.4).r-1.12,hot=one.w*exp(-spin.w/40.);
 // Dark where the crust holds, bright in its cracks. From afar only the mean of both is left.
 float open_=mix(.42,smoothstep(.10,-.22,n)+.06,smoothstep(1.5,6.,spin.z));
 vec3 e=mix(vec3(1.,.09,.008),vec3(1.,.42,.10),sat(hot*open_*1.3))*hot*(.4+7.*open_);
 frag=vec4(e*dim*smoothstep(1.25,.75,m)*2.2,smoothstep(1.1,.9,m)*dim);
}`;

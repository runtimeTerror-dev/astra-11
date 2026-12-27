// The jump: shaders. What they show and when is in render/jump.js.
import {DEPTHS,NEAR} from './shared.glsl.js';

// The sky in it. A ring stands on the way ahead, the mouth of another room. Round it the lines of sight bend toward it, so that what lies straight behind is
// smeared around its rim; within it all of the other room is seen, small. In that room the haste squeezes the sky together ahead, as it does close to the
// speed of light. t: tan of half the angle between a line of sight and the way. In these terms both are plain formulas, and so are their inverses.
export const skewShape=`
uniform vec4 jumpWay;     // unit vector to the middle of the ring; 1 while there is anything to bend
uniform vec4 jumpRing;    // t of the rim; how far the sky is squeezed within it and without; how much of that shows in colour
uniform vec3 jumpWayWas,jumpRingWas; // one picture ago
float skewT;bool skewIn;vec3 skewE;  // of the last line of sight: its t, whether it goes through the ring, and across the way toward it
// What is seen at d lies in truth where this points. grow: how much of the sky one pixel holds, away from the way and around it.
vec3 skewed(vec3 d,vec3 r,out vec2 grow){
 float z=dot(d,jumpWay.xyz);vec3 e=d-jumpWay.xyz*z;float l=max(length(e),1.e-6),t=l/max(1.+z,1.e-5),k=t/max(r.x,1.e-6),T,D;
 skewT=t;skewIn=k<1.;skewE=e/l;
 if(skewIn){float o=max(1.-k*k,1.e-4);T=r.y*t/o;D=r.y*(1.+k*k)/(o*o);}else{T=r.z*(t-r.x*r.x/t);D=r.z*(1.+r.x*r.x/(t*t));}
 grow=vec2(D,T/t)*(1.+t*t)/(1.+T*T);
 return ((1.-T*T)*jumpWay.xyz+2.*T*skewE)/(1.+T*T);
}
// Where that stood in the picture before.
vec3 unskewed(vec3 d,bool within){
 float z=dot(d,jumpWayWas),E=jumpRingWas.x;vec3 e=d-jumpWayWas*z;float l=max(length(e),1.e-6),T=l/max(1.+z,1.e-5),t;
 if(within)t=2.*T/(jumpRingWas.y+sqrt(jumpRingWas.y*jumpRingWas.y+4.*T*T/max(E*E,1.e-10)));else{float k=T/jumpRingWas.z;t=.5*(k+sqrt(k*k+4.*E*E));}
 return ((1.-t*t)*jumpWayWas+2.*t/l*e)/(1.+t*t);
}
// Ahead the light is hastened toward blue, behind it dies in red. D: the squeeze. Band by band, so that gold turns to pale gold and white to blue.
vec3 hasted(vec3 c,float t,float D,float on){
 float b=(D*D-1.)/(D*D+1.),k=2./((D+1./D)*(1.-b*(1.-t*t)/(1.+t*t)));
 return c*mix(vec3(1.),pow(vec3(k),k>1.?vec3(-.10,.20,.56):vec3(.7,1.7,2.6)),on);
}`;
// The same rim where air and ground are before the lens: there the finished picture is looked at past it. In heights of the picture.
export const rimShape=`
uniform vec3 jumpWay;uniform vec4 jumpRim; // t of the rim, how strong
uniform mat4 stillProj;uniform mat3 stillAim;
uniform vec4 jumpBody;uniform vec3 jumpForm; // where the craft is in the picture, and the inverse of its spread there
float beside(vec2 p){vec2 q=(p-jumpBody.xy)*vec2(jumpRim.z,1.);return smoothstep(1.,1.8,sqrt(jumpForm.x*q.x*q.x+2.*jumpForm.y*q.x*q.y+jumpForm.z*q.y*q.y));}
void main(){
 vec3 d=normalize(stillAim*vec3(uv*2.-1.,1.));float z=dot(d,jumpWay);vec3 e=d-jumpWay*z;float l=max(length(e),1.e-6),t=l/max(1.+z,1.e-5),k=t/jumpRim.x,T;
 // Within the ring the other room is as wide as the picture has something to show of it.
 if(k<1.){T=t*(1.+.9*k*k*k*k/(1.15-k*k));T/=sqrt(1.+4.*T*T);}else T=t-jumpRim.x*jumpRim.x/t;
 T=mix(t,T,jumpRim.y);
 vec4 c=stillProj*vec4(((1.-T*T)*jumpWay+2.*T/l*e)/(1.+T*T),0.);vec2 st=c.xy/max(c.w,1.e-3)*.5+.5;
 // Past the edge of the picture there is nothing, so there it is seen in a mirror. The craft itself is nearer than the ring and nothing beside it bends.
 st=abs(mod(st+1.,2.)-1.);
 frag=vec4(c.w>1.e-3?(st-uv)*vec2(jumpRim.z,1.)*beside(uv)*beside(st):vec2(0.),0.,0.);
}`;
// The axes of the way: x along the great river of light, y up from it, z where the craft goes. Metres from the lens.
// The river is the disk's own gas, drawn out along the way on sheets that fold and turn: its threads as the page baked them for the still views, and where it
// glows and where it is dark as its chart had it when the drives began to gather.
export const GAS={w:1024,h:576};
export const gasShape=`
uniform sampler2D gas;
void main(){vec4 k=.25*(textureLod(gas,uv+vec2(.6,.2)/vec2(2048.,1152.),1.)+textureLod(gas,uv+vec2(-.2,.6)/vec2(2048.,1152.),1.)+textureLod(gas,uv+vec2(-.6,-.2)/vec2(2048.,1152.),1.)+textureLod(gas,uv+vec2(.2,-.6)/vec2(2048.,1152.),1.));frag=vec4(sqrt(min(k.r/22.,1.)),min(k.g/6.,1.),0.,1.);}`;
export const SHEETS={n:36,along:64,across:8,step:.3,back:16};
// How much of a thing `far` metres deep in the picture is before what stands there: four neighbours of the depth picture, each with its share.
const before=`
uniform sampler2D depth;uniform vec4 shake; // jitter of the depth picture, one over the size of this one
float shown(float far){
 vec2 st=gl_FragCoord.xy*shake.zw+.5*shake.xy,n=vec2(textureSize(depth,0)),p=st*n-.5,f=fract(p);ivec2 c=ivec2(floor(p)),top=ivec2(n)-1;float z=log2(max(far,NEAR)/NEAR)*DEPTHS;vec4 k;
 for(int i=0;i<4;i++)k[i]=step(z,texelFetch(depth,clamp(c+ivec2(i&1,i>>1),ivec2(0),top),0).r);
 return mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y);
}`.replaceAll('NEAR',NEAR.toFixed(3)).replace('DEPTHS',DEPTHS.toFixed(9));
const both=`
uniform vec4 mouths[2];  // of the ring: tan of half its angle, how much of the river lies within, how much without, how softly it ends there; and where its middle is
uniform vec4 flow;       // metres flown, metres in one picture, light, tangent of a pixel
uniform vec4 clear[2];   // where the hole and the goal are seen, and how much of a clearing they have
const float tau=6.28318531;
float within(vec3 d){vec4 m=mouths[0];vec3 o=mouths[1].xyz;float t=length(cross(d,o))/max(1.+dot(d,o),1.e-4),s=step(m.y,m.z);return mix(m.y,m.z,smoothstep(m.x*(1.-m.w*(1.-s)),m.x*(1.+m.w*s)+1.e-5,t));}
// The colour of that heat, red at 1.
vec3 thermal(float T){vec3 r=vec3(1.,2.346,5.979)/(exp(22135./clamp(T,1150.,9000.)*vec3(1.,1.1861,1.4286))-1.);return r/r.r;}`;
export const sheetVertex=`
uniform mat4 onto;       // the way's axes to the picture
uniform vec3 from;       // the lens from the line the craft flies on
${both}
out vec3 rel,face;out vec2 at;out vec3 vary;flat out vec4 own;
uint mix_(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);}
float rnd(int k,int s){return float(mix_(uint(k)*0x9e3779b1u+uint(s)*0x85ebca6bu)>>8)/16777216.;}
float R,W,lean,seed;vec2 mid;
// Sheet k at s metres along the way and v from one edge to the other.
vec3 place(float s,float v){
 // Far ahead it runs straight, or the distance would crumple it.
 float q=s/R+seed,even=1./(1.+pow(max(0.,s-flow.x)/(7.*R),2.));
 vec2 c=mid+R*even*vec2(.17*sin(q*.43)+.09*sin(q*1.01+seed),.10*sin(q*.37+2.*seed)+.055*sin(q*.89+seed));
 float a=lean+.34*sin(q*.31+3.*seed)+.17*sin(q*.77+seed);vec2 w=vec2(cos(a),sin(a)),n=vec2(-w.y,w.x);
 float f=even*.085*sin(3.1*v+q*.5+seed)+even*.040*sin(6.7*v-q*.7+2.*seed);
 return vec3(c+W*(.5*v*w+f*n),s);
}
void main(){
 int k=${SHEETS.n}-1-gl_InstanceID,j=gl_VertexID%${SHEETS.along+1},i=gl_VertexID/${SHEETS.along+1};
 float x=(float(k)+.6*rnd(k,1))/${SHEETS.n}.;
 // From near the craft to far away, each as wide as it is far, so that it looks alike on every scale.
 R=34.*pow(130.,x);W=R*mix(.45,1.5,rnd(k,2)*rnd(k,13));seed=40.*rnd(k,3);
 bool stray=rnd(k,4)<.22;float p=2.*rnd(k,5)-1.;p*=1.3+1.1*p*p;
 mid=stray?R*vec2(1.3*p,.35+.6*rnd(k,6)):R*vec2(p,-.42-.70*rnd(k,6));lean=(rnd(k,7)-.5)*(stray?2.6:.55);if(stray)W*=.5;
 float ds=${SHEETS.step.toFixed(2)}*R,s0=floor(flow.x/ds),s=(s0+float(j-${SHEETS.back}))*ds,v=2.*float(i)/${SHEETS.across}.-1.;
 vec3 P=place(s,v),A=place(s+.05*R,v)-P,B=place(s,v+.05)-P;
 rel=P-vec3(0.,0.,flow.x)-from;face=cross(A,B);
 float long_=mix(24.,44.,rnd(k,8)),q=s/(R*long_);
 // Each has a strip of the chart to itself and wanders over it, so that nothing comes back.
 at=vec2(q+rnd(k,9),rnd(k,10)+q*.21*(rnd(k,11)<.5?1.:-1.)+(.5*v+.5)*W/R*.36);
 float o=s/(R*5.3)+7.*seed,open=.5+.32*sin(o)+.22*sin(2.3*o+1.7*seed)+.14*sin(5.1*o+.6*seed);
 float end=min(float(j),float(${SHEETS.along}-j));
 // Some sides of the way stay dark at every distance, and that wanders slowly round it: without such gaps it would be a broom.
 float round_=atan(rel.y,rel.x),drift=.0004*flow.x,full=clamp(.5+.40*sin(2.*round_+drift+1.3)+.22*sin(5.*round_-1.7*drift+.4),0.,1.);
 vary=vec3(v,open*mix(.3,1.3,full)-.45*(1.-smoothstep(0.,.45,full)),min(1.,end/3.));
 own=vec4(R,1./(R*long_),stray?1.:0.,rnd(k,12));
 gl_Position=onto*vec4(rel,1.);
}`;
export const sheetFragment=`
in vec3 rel,face;in vec2 at;in vec3 vary;flat in vec4 own;
layout(location=0) out vec4 frag;
uniform sampler2D strands,wires,yarns; // where it glows; the page's threads, hot, cool, knots, dust; its yarn, thick, hot, dark, winding
${both}
${before}
vec4 look(sampler2D m,vec2 p,vec2 by,vec2 gx,vec2 gy){return textureGrad(m,p*by,gx*by,gy*by);}
void main(){
 float far=length(rel);vec3 d=rel/far;float t=length(d.xy)/max(1.+d.z,1.e-4);
 // What lies within the ring and what without, see jump.js.
 float here=within(d);
 float calm=smoothstep(.02+.07*own.w,.10+.26*own.w,t)*(1.-smoothstep(5.,14.,t)),near=smoothstep(.16,.55,far/own.x)*smoothstep(9.,26.,far);
 for(int i=0;i<2;i++)here*=smoothstep(.7,1.7,length(d-clear[i].xyz)/max(clear[i].w,1.e-4));
 float on=here*calm*near*vary.z*flow.z;
 vec2 gx=dFdx(at),gy=dFdy(at);
 if(on<=.001){frag=vec4(0.);return;}
 on*=shown(1./gl_FragCoord.w);
 float run=flow.y*own.y;if(abs(gx.x)>abs(gy.x))gx.x+=sign(gx.x)*run;else gy.x+=sign(gy.x)*run;
 // A strand is at least a pixel and a half wide, or it breaks up into beads.
 gx.y*=1.6;gy.y*=1.6;
 vec4 y=look(yarns,at+.37,vec2(.6,.83),gx,gy);vec2 p=at+vec2(0.,.006*(y.a-.5));
 vec4 a=look(wires,p,vec2(1.),gx,gy),b=look(wires,p+vec2(.41,.13),vec2(2.3,2.7),gx,gy);
 float big=look(strands,at+own.w,vec2(.45,.6),gx,gy).r,edge=1.-abs(vary.x);
 // It ends in threads, not at a line, and there are gaps all along it.
 float open=smoothstep(.30,.80,vary.y*(.4+.6*min(1.,2.4*edge))+.75*(y.r-.60)+.6*(a.b-.55)+.5*(big-.35))*smoothstep(0.,.25,edge);
 // As in the disk: a few broad lanes nearly white with threads in them, dim gas between the threads, and much that stays dark. What is far is deeper red.
 float line=(.05+4.6*a.r*a.r)*exp(-1.6*a.g)*(.30+2.6*b.r)*exp(-.8*b.g),lane=smoothstep(.35,.85,look(wires,at+.31*own.w,vec2(.13,.31),gx,gy).r);lane*=lane;
 line=mix(.85*line+.8*textureGrad(wires,p+.23,8.*gx,8.*gy).r,.05+2.3*line,lane);
 // Where a pixel holds less than the threads have to give there are finer ones in them.
 float less=smoothstep(.5,-1.5,.5*log2(max(1.e-12,min(dot(gx,gx),dot(gy,gy))))+11.);
 if(less>.01){vec4 f=look(wires,p+vec2(.17,.71),vec2(5.3,8.9),gx,gy);line*=mix(1.,(.25+2.7*f.r)*exp(-.9*f.g),less);}
 float body=.12+4.8*lane+1.1*big*big,deepR=smoothstep(60.,2600.,own.x);
 float glow=line*body*mix(.5,1.5,vary.y*fract(own.w*7.)),across=abs(dot(normalize(face),d)),deep=(.35+1.1*y.r*(.4+a.b))*open/max(across,.25),thick=1.-exp(-deep);
 on*=smoothstep(.02,.16,across);
 vec3 c=thermal(1480.+640.*sqrt(min(glow,10.))-130.*deepR)*(.55*glow/(1.+.15*glow))*mix(1.,.6,deepR)*thick*mix(1.,mix(.14,1.5,smoothstep(.0,1.5,line)),min(1.,1.4*lane));
 // Ahead bluer and brighter, behind redder and darker.
 float dop=d.z;c*=mix(vec3(1.),vec3(.95,.55,.30),max(0.,-dop))*(1.+.35*dop);
 frag=vec4(c,thick*.9)*on;
}`;

// The stars that have become lines: hair-thin, at every distance, each as long as it is far and as the haste makes it.
export const LINES=900;
export const lineVertex=`
uniform mat4 onto;uniform vec3 from;uniform float drawn; // how far they are drawn out, 0 points
${both}
out vec3 rel;out float side,end;flat out vec4 own;
uint mix_(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);}
float rnd(int k,int s){return float(mix_(uint(k)*0x9e3779b1u+uint(s)*0x85ebca6bu)>>8)/16777216.;}
void main(){
 int k=gl_InstanceID;float R=30.*pow(200.,rnd(k,1)),a=tau*rnd(k,2),l=R*26.,s=(fract(rnd(k,3)-flow.x/l)-.22)*l;
 vec3 P=vec3(R*cos(a),R*sin(a),s)-vec3(from.xy,0.),Q=P+vec3(0.,0.,R*drawn*mix(.5,3.2,rnd(k,4)*rnd(k,4)));
 float e=float(gl_VertexID&1),w=float(gl_VertexID>>1)*2.-1.;vec3 M=mix(P,Q,e),n=normalize(cross(vec3(0.,0.,1.),M));
 // Never thinner than the picture can show, only fainter.
 float far=length(M),px=far*flow.w,wide=clamp(.0007*R,1.05*px,1.9*px);
 rel=M+n*w*wide*1.6;side=w*1.6;end=e;
 float f=rnd(k,5);own=vec4(.04+1.35*pow(f,11.),rnd(k,6),R,min(1.,.0007*R/(1.05*px)+.21)*smoothstep(0.,.06,fract(rnd(k,3)-flow.x/l))*smoothstep(1.,.8,fract(rnd(k,3)-flow.x/l)));
 gl_Position=onto*vec4(rel,1.);
}`;
export const lineFragment=`
in vec3 rel;in float side,end;flat in vec4 own;
layout(location=0) out vec4 frag;
${both}
${before}
void main(){
 float far=length(rel);vec3 d=rel/far;float t=length(d.xy)/max(1.+d.z,1.e-4),here=within(d);
 for(int i=0;i<2;i++)here*=smoothstep(.6,1.4,length(d-clear[i].xyz)/max(clear[i].w,1.e-4));
 float on=here*flow.z*own.w*smoothstep(.02,.10,t)*smoothstep(10.,24.,far)*exp(-1.6*side*side)*smoothstep(0.,.25,end)*smoothstep(1.,.55,end);
 if(on>.001)on*=shown(1./gl_FragCoord.w);
 vec3 c=own.y<.62?vec3(.80,.88,1.):own.y<.86?vec3(1.,.93,.80):vec3(1.,.72,.42);
 c*=mix(vec3(1.),vec3(1.,.55,.28),max(0.,-d.z));
 frag=vec4(c*own.x*on*(1.+.35*d.z),0.);
}`;

// The rim itself: threads of light round the mouth, as they lie round the shadow of the hole. One side of it comes toward the eye and is the brighter one.
export const RIM=260;
export const rimVertex=`
uniform mat4 onto;uniform vec4 rim; // t, light, how far away, tangent of a pixel
uniform vec3 middle;                // of the ring, in the axes of the way
out vec3 at;
void main(){
 float a=6.28318531*float(gl_VertexID>>1)/${RIM}.,s=float(gl_VertexID&1)*2.-1.,half_=2.*atan(rim.x),w=max(24.*rim.w,.16*min(half_,1.));
 vec3 e1=normalize(cross(middle,vec3(0.,1.,0.))),e2=cross(e1,middle),e=e1*cos(a)+e2*sin(a);float b=half_+s*w;
 vec3 rel=(middle*cos(b)+e*sin(b))*rim.z;at=vec3(a/6.28318531,s*w/rim.w,half_/rim.w);gl_Position=onto*vec4(rel,1.);
}`;
export const rimFragment=`
in vec3 at;
layout(location=0) out vec4 frag;
uniform sampler2D wires;uniform vec4 rim;uniform vec2 run; // how the threads in it go round, how wide it has opened
${before}
void main(){
 // The threads lie once round it, however small it is, or their bends would be jags.
 float x=at.y,p=6.28318531*at.x,fine_=max(1.,log2(330./at.z)),l=textureLod(wires,vec2(at.x+run.x,.31+.0009*x),fine_).r,m=textureLod(wires,vec2(at.x-.6*run.x,.62+.0016*x),fine_+.4).r;
 // Never quite round. The more it opens the more it swings.
 float swing=.55*sin(2.*p+7.*run.x)+.35*sin(3.*p-11.*run.x+1.3)+.2*sin(7.*p+9.*run.x);
 float turn=.5+.5*cos(p-2.26-2.*run.x),side=.10+1.6*turn*turn*turn,y=x+swing*mix(1.,9.,run.y),w=mix(.75,2.2,run.y);
 // A bright line, a fainter one just within it, and between and around them what the light drags along.
 float core=exp(-y*y/(w*w)),two=y+.055*at.z,inner=exp(-two*two/(w*w)),veil=exp(-abs(x+.02*at.z)/(3.+.035*at.z));
 float threads=min(1.,1.7*l),wisps=m*m*(2.2-m);
 vec3 c=mix(vec3(1.,.50,.18),vec3(1.,.90,.78),clamp(side*.7,0.,1.))*core*side*(.6+1.3*threads)*1.7+vec3(1.,.46,.15)*inner*side*(.12+.9*threads)*.5+vec3(1.,.40,.11)*veil*wisps*(.05+.34*side);
 frag=vec4(c*rim.y*shown(1./gl_FragCoord.w),0.);
}`;
// The light that comes through first when the way out opens: a soft glow round the place where the ring is born.
export const flareVertex=`
uniform mat4 onto;uniform vec3 middle;uniform vec4 flare; // light, tangent of its half width
out vec2 at;
void main(){
 at=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec3 e1=normalize(cross(middle,vec3(0.,1.,0.))),e2=cross(e1,middle);
 gl_Position=onto*vec4((middle+(e1*at.x+e2*at.y)*flare.y)*2.e4,1.);
}`;
export const flareFragment=`
in vec2 at;
layout(location=0) out vec4 frag;
uniform vec4 flare;
${before}
void main(){
 // White where it is strongest, gold around that. It is over before the ring has opened, or the goal in it would lie under a brown veil.
 float r=length(at),l=flare.x*.0042/(r*r+.0026)*(1.-smoothstep(.15,1.,r));
 frag=vec4(mix(vec3(1.,.55,.24),vec3(1.,.92,.82),smoothstep(0.,.9,l))*l*shown(1./gl_FragCoord.w),0.);
}`;
// What the drives draw out of the surroundings while they gather. Threads of pale light come in from all sides, all turning the same way, as gas falls into
// the hole, and at last round into the four mouths from behind. Lumps of light run along them, faster and faster.
export const THREADS={n:120,along:56};
export const threadVertex=`
uniform mat4 viewProj,mouth,mouthWay; // four rows: from the lens, how strongly each draws; where it looks
uniform vec4 pull;                    // how far it has got, how much light has run in, tangent of a pixel, light
uniform vec3 body;                    // the middle of the craft
uniform vec4 ring;                    // the way to the middle of the ring, and its t: before it there is nothing
out vec4 of;flat out vec2 own;
uint mix_(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^(x>>16);}
float rnd(int k,int s){return float(mix_(uint(k)*0x9e3779b1u+uint(s)*0x85ebca6bu)>>8)/16777216.;}
vec3 M,z,e,f;float far,lead,turned,wave;
// v: 1 far out, 0 in the mouth.
vec3 curve(float v){
 float r=far*pow(v,1.3),a=turned*v*v+.10*sin(5.*v+wave)*v,b=far*lead*pow(v,1.2)+2.1*sqrt(v)*exp(-5.*v);
 return M+(e*cos(a)+f*sin(a))*r+z*b;
}
void main(){
 int k=gl_InstanceID,m=k%4;float u=float(gl_VertexID>>1)/${56}.,s=float(gl_VertexID&1)*2.-1.;
 z=mouthWay[m].xyz;M=mouth[m].xyz;vec3 r0=M-body;r0=normalize(r0-z*dot(r0,z));
 float a=(rnd(k,1)+rnd(k,9)-1.)*2.6;far=mix(7.,130.,pow(rnd(k,2),2.4));lead=mix(-1.1,.45,rnd(k,3));turned=mix(.35,1.15,rnd(k,4));wave=pull.y*1.1+6.3*rnd(k,5);
 e=r0*cos(a)+cross(z,r0)*sin(a);f=cross(z,e);
 float v=pow(1.-u,1.7);vec3 p=curve(v),q=curve(max(0.,v-.012))-curve(v+.004),n=normalize(cross(q,p));
 float px=length(p)*pull.z,wide=max(1.4*px,min((.02+.012*far*pow(v,.8))*mix(.3,1.2,rnd(k,10)),3.5*px));vec3 rel=p+n*s*wide;
 // Those from far away join last. What passes close to the lens would be a cord across the picture.
 of=vec4(v,s,smoothstep(1.02,.86,v+1.25*(1.-pull.x)*(.3+.7*far/130.))*M_STRENGTH*mix(.04,.45,pow(rnd(k,11),2.5))*smoothstep(7.,42.,length(p))*mix(.12,1.,smoothstep(.9*ring.w,1.5*ring.w,length(cross(p,ring.xyz))/max(length(p)+dot(p,ring.xyz),1.e-4))),max(0.,log2(max(120.*px/wide,24.*px))));own=vec2(k,far);
 gl_Position=viewProj*vec4(rel,1.);
}`.replace('M_STRENGTH','mouth[m].w');
export const threadFragment=`
in vec4 of;flat in vec2 own;
layout(location=0) out vec4 frag;
uniform sampler2D wires;uniform vec4 pull;
${before}
void main(){
 // Each is a wisp of many threads with gaps between them, the page's own, that run together into one.
 float x=of.y,s=of.x*own.y,go=own.x*.137+pull.y*.11;vec2 p=vec2(go+s*.012,.05+own.x*.0713+mix(.02,.085,fract(own.x*.618))*x);
 vec4 a=textureLod(wires,p,of.w);float l=textureLod(wires,vec2(go*.7+s*.004,.31+own.x*.0371),4.).r;
 float line=(.03+3.6*a.r*a.r)*exp(-1.1*a.g),lump=smoothstep(.10,.55,l),in_=1.-x*x;
 // Most of the light falls in by drops, faster and faster, each with a long tail behind it.
 float drops=0.;for(int i=0;i<3;i++){float h=fract(own.x*.7548+.3819*float(i)),t=fract(own.x*.618+.333*float(i)+.11*h+pull.y*mix(.17,.33,h)),c=1.04*pow(1.-t,1.6),d=of.x-c;drops+=mix(.35,1.3,h*h)*(d>0.?exp(-d/(.012+.30*c)):exp(-d*d/((.004+.02*c)*(.004+.02*c))))*smoothstep(0.,.12,t);}
 // Nearer to the mouth it is drawn thin and bright, far out it is lost in the dark.
 float near=.022/(.03+of.x),ends=smoothstep(.75,.03,of.x);ends*=mix(.35+.65*ends,1.,ends);
 // Far out it still has the colour of what it was drawn from, the gas and the stars; the drives take that out of it.
 vec3 c=mix(vec3(1.,.60,.29),mix(vec3(.50,.60,1.),vec3(.88,.94,1.),clamp(.3*line+near,0.,1.)),smoothstep(.17,.03,of.x));
 frag=vec4(c*in_*in_*ends*(line*(.02+.85*lump*lump+4.2*drops*(.35+.65*lump))+.45*near*(.4+drops))*of.z*pull.w*shown(1./gl_FragCoord.w),0.);
}`;
// How much of the picture round the craft is craft, for its light to run off. Its smaller copies are the softer ones.
export const HULL=1024;
export const hullShape=`
uniform sampler2D depth;uniform vec4 box;uniform float deep; // the part of the picture: lower corner, size, both 0 to 1 and with the jitter of the depth picture; how deep the craft lies at most
void main(){
 vec2 n=vec2(textureSize(depth,0)),p=box.xy+uv*box.zw,q=p*n-.5,f=fract(q);ivec2 c=ivec2(floor(q)),top=ivec2(n)-1;vec4 k;
 for(int i=0;i<4;i++)k[i]=1.-step(deep,texelFetch(depth,clamp(c+ivec2(i&1,i>>1),ivec2(0),top),0).r);
 vec2 e=step(vec2(0.),p)*step(p,vec2(1.));
 frag=vec4(mix(mix(k.x,k.y,f.x),mix(k.z,k.w,f.x),f.y)*e.x*e.y,0.,0.,1.);
}`;
// The light that evaporates off the hull after the drop. It stays behind while the craft goes on: from every edge it streams back along the way, softer and
// fainter the farther it is, with the page's own threads in it, pale at first and then as embers.
export const shedVertex=`
uniform vec4 box;uniform vec2 shift;
void main(){gl_Position=vec4((box.xy-shift+vec2(gl_VertexID&1,gl_VertexID>>1)*box.zw)*2.-1.,0.,1.);}`;
export const shedFragment=`
layout(location=0) out vec4 frag;
uniform sampler2D hull,wires;
uniform mat4 viewProj;uniform mat3 aim;
uniform vec4 box;uniform vec2 shift; // the part of the picture that hull shows; jitter of the depth picture, half
uniform vec4 shake;  // jitter of the depth picture, one over the size of this one
uniform vec4 shed;   // seconds since it began, metres of one texel of hull, how many metres back the light gets, light
uniform vec4 plane;  // where the lens looks, and how far along that the middle of the craft is
uniform vec4 way;    // where the craft goes, and how much of that is where the lens looks
uniform vec3 body;   // the middle of the craft from the lens
const int N=20;
float craft(vec2 st,float soft){return textureLod(hull,(st+shift-box.xy)/box.zw,max(0.,log2(soft/shed.y))).r;}
void main(){
 vec2 st=gl_FragCoord.xy*shake.zw;vec3 look=aim*vec3(st*2.-1.,1.);look/=dot(look,plane.xyz);
 // Its threads lie along the way. How far the line of sight passes by the middle of the craft says which of them one sees, so each of them stays one line.
 vec3 n=cross(look,way.xyz);float by=dot(body,n)/max(length(n),1.e-4);
 float T=shed.x,here=smoothstep(.12,.88,craft(st,max(2.*shed.y,.12))),fine=log2(180.*shed.y),reach=mix(.45,3.4,smoothstep(0.,.5,T)),front=16.*T,sum=0.,warm=0.;
 for(int i=0;i<N;i++){
  float a=(float(i)+.5)/float(N),s=shed.z*a*a,ds=2.*shed.z*a/float(N);
  // What lies s metres behind the hull is nearer to the lens than the hull, or farther. Seen from here it let go at P.
  vec3 P=look*(plane.w-s*way.w)+way.xyz*s;vec4 c=viewProj*vec4(P,1.);vec2 q=c.xy/max(c.w,1.e-3)*.5+.5;
  float m=craft(q,.05+.24*s);if(m<=.002)continue;
  float thread=textureLod(wires,vec2(.045*s-.30*T,.055*by+.31),fine+.25*s).r,wisp=textureLod(wires,vec2(.02*s-.11*T,.031*by+.77),3.).r;
  float w=m*exp(-s/reach)*ds/reach*smoothstep(front,.45*front,s)*(.15+3.4*thread*thread+1.3*wisp);
  sum+=w;warm+=w*s;
 }
 if(sum<=1.e-4){frag=vec4(0.);return;}
 warm/=max(sum,1.e-4);
 float on=sum*(1.-.985*here)*(exp(-T/.34)+.6*exp(-T/.09))*(1.-smoothstep(.75,1.05,T))*smoothstep(0.,.04,T);
 // Much of it is pale, little of it deep gold, and it cools as it falls behind.
 vec3 tint=mix(vec3(1.,.66,.34),vec3(1.,.40,.13),clamp(.30*warm+.9*T,0.,1.))+vec3(.35,.55,.62)*min(on,1.);
 frag=vec4(tint*on*shed.w,0.);
}`;

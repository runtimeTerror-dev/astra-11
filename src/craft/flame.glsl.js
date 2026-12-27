// What the air shows round the craft: the glow of an entry, and its lamps seen from afar.
import {craftCommon} from './skin.glsl.js';

// Entry: a thin sheath of glowing air lies along everything that meets the flow first, brightest where the air stands still, and lets go of
// the craft behind in long soft streaks. Each piece of it is a line of air that is densest along its middle, and the light that comes from
// it along the ray is known without marching: soft from every side, and never a hard edge.
export const heatVertex=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
layout(location=0) in vec4 from; // one end of it, from the middle of the craft in its axes, and how wide it is there
layout(location=1) in vec4 to;
layout(location=2) in vec4 how;  // how bright at either end; how hot, 1 where the air stands still; under 0 for what clings to the craft, and then its place along the edge; else a number of its own
uniform vec3 craftAt;uniform mat3 craftAxes;
out vec3 rel;flat out vec4 a,b,look;flat out float clear;
`+craftCommon+`
void main(){
 int k=gl_VertexID;vec2 s=vec2(k==1||k==2||k==4?1.:-1.,k==2||k==4||k==5?1.:-1.);
 vec3 p=craftAt+craftAxes*from.xyz,q=craftAt+craftAxes*to.xyz;if(mirror>.5){p.y=-p.y-2.*eye.y;q.y=-q.y-2.*eye.y;}
 vec3 d=q-p,v=normalize(p+q),x=cross(d,v);float l=length(x);x=l>1.e-4*length(d)?x/l:normalize(cross(v,vec3(.31,.87,.38)));
 vec3 y=cross(v,x);y*=dot(y,d)<0.?-1.:1.;
 float w=how.w<0.?12.*(s.x<0.?from.w:to.w):s.x<0.?3.*from.w:3.*to.w+.14*length(d); // room for what wanders
 rel=(s.x<0.?p:q)+x*s.y*w+y*s.x*w;a=vec4(p,from.w);b=vec4(q,to.w);look=how;vec3 m=.5*(p+q);clear=airTo(m,(mirror>.5?-m.y-2.*eye.y:m.y)+eye.y).a;
 gl_Position=how.x+how.y<1.e-4?vec4(2.,2.,2.,1.):onScreen(rel);
}`;
export const heatFragment=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
in vec3 rel;flat in vec4 a,b,look;flat in float clear;uniform sampler2D gas;uniform vec4 craftAir;uniform vec3 craftFlow;out vec4 frag;
`+craftCommon+`
float erf_(float x){float q=x*x,k=.147*q;return sign(x)*sqrt(1.-exp(-q*(1.27324+k)/(1.+k)));}
void main(){
 vec3 d=normalize(rel),u=b.xyz-a.xyz,F=mirror>.5?craftFlow*vec3(1.,-1.,1.):craftFlow;float L=length(u);u/=L;
 // Where the ray and the line come closest: s metres along it, t from the eye.
 float c=dot(d,u),e=dot(d,a.xyz),f=dot(u,a.xyz),n=max(1.-c*c,1.e-5),m=sqrt(n),s=(c*e-f)/n,t=(e-c*f)/n,x=clamp(s/L,0.,1.),w=mix(a.w,b.w,x);
 vec3 across=cross(d,u)/m,sum=vec3(0.);float off=dot(a.xyz,across),power=mix(look.x,look.y,x),down=dot(F,across);
 if(look.w<0.){
  // A thin bright core just ahead of the edge, a wider veil that lies over it, and a breath of both behind.
  float at=.5*(x*L*.09-look.w),n1=textureLod(gas,vec2(at,eye.w*.12),3.).r,n2=textureLod(gas,vec2(at*2.7,eye.w*.31),3.).r;
  for(int i=0;i<3;i++){
   float k=float(i),v=w*(i==0?.8:i==1?2.1:4.8),D=(off+down*w*(i==0?.30:i==1?-.9:-3.))/v,g=.5*(erf_(m*(L-s)/v)+erf_(m*s/v))/m;
   g=1.5*g/(1.+.5*g)*exp(-D*D);float hot=look.z*(i==0?1.:i==1?.50:.15);
   sum+=mix(mix(vec3(.34,.105,.19),vec3(.92,.32,.17),smoothstep(0.,.45,hot)),vec3(1.16,.80,.60),smoothstep(.40,1.,hot))*g*(i==0?.95*smoothstep(.10,.80,.6*n1+.4*n2):i==1?.26*(.45+1.1*n1):.075);
  }
  power*=1.25;
 }else{
  // What has let go drifts away, wanders a little and comes apart.
  float far=x*L,n1=textureLod(gas,vec2(look.w,far*.022-eye.w*.95),3.).r,n2=textureLod(gas,vec2(look.w+.31,far*.055-eye.w*1.3),3.).r;
  vec2 n3=vec2(textureLod(gas,vec2(look.w+.63,far*.020-eye.w*.85),5.).r,textureLod(gas,vec2(look.w+.17,far*.020-eye.w*.85),5.).r)-.5;
  float D=(off+dot(vec3(n3,n3.x-n3.y),across)*.34*far*x)/w,g=.5*(erf_(m*(L-s)/w)+erf_(m*s/w))/m;
  g=1.6*g/(1.+.6*g)*exp(-D*D)*smoothstep(.20+.34*x,.52+.34*x,.62*n1+.38*n2);float hot=look.z*(1.-x)*(1.-.5*x);
  sum=mix(vec3(.34,.105,.19),mix(vec3(.92,.32,.17),vec3(1.08,.60,.38),smoothstep(.5,1.,hot)),smoothstep(0.,.5,hot))*g*(1.-x)*(1.-x);
 }
 // The part of it that is behind the eye is not seen.
 sum*=power*smoothstep(-1.,1.,t/(3.*w));
 frag=vec4(min(sum*clear,vec3(20.)),0.);
}`;
// Lamps seen from afar: glow around beacons and headlights.
export const flareVertex=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform vec3 craftAt,camX,camY;uniform mat3 craftAxes;uniform vec4 flares[12]; // where it is now, how wide; its light
out vec2 at;flat out vec4 tone;
`+craftCommon+`
void main(){
 int i=gl_InstanceID,k=gl_VertexID;at=vec2(k==1||k==2||k==4?1.:-1.,k==2||k==4||k==5?1.:-1.);
 vec4 lamp=flares[2*i];tone=flares[2*i+1];vec3 q=craftAt+craftAxes*lamp.xyz;
 float size=max(lamp.w,length(craftAt)*lens.x*9.);
 if(mirror>.5)q.y=-q.y-2.*eye.y;
 vec3 r=q;r*=1.-.25/max(length(r),1.);
 vec4 air=airTo(r,q.y+eye.y);tone.rgb*=air.a;
 gl_Position=dot(tone.rgb,vec3(1.))<.001?vec4(2.,2.,2.,1.):onScreen(r+(camX*at.x+camY*at.y)*size);
}`;
export const flareFragment=`#version 300 es
precision highp float;
in vec2 at;flat in vec4 tone;out vec4 frag;
void main(){float r=length(at);if(r>1.)discard;float e=1.-r;e*=e;float c=exp(-r*r*200.)*4.+.05/(r*r*26.+.09)*e;frag=vec4(min(tone.rgb*c,vec3(30.)),0.);}`;

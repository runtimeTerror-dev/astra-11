// What the craft throws on its surroundings, and what is baked for its skin once.
import {flightCommon} from '../render/shared.glsl.js';
import {lampShape} from '../render/lamps.js';
import {airShape} from '../sky/air.glsl.js';
import {skyShade} from '../sky/trace.glsl.js';

export const craftCommon=flightCommon+skyShade()+airShape;
// ---------------------------------------------------------------------
// What the craft does to its surroundings. Every name starts with "craft",
// so this can be added to any ground or water shader after craftCommon.
export const craftShine=lampShape+`
uniform vec3 craftAt;            // craft position from the eye
uniform mat3 craftAxes,craftLamp; // craft axes; axes of the shadow map, the last one toward the light
uniform vec4 craftBox;           // middle of the shadow map from craftAt, half its width
uniform vec4 craftOver;          // the map of its outline from above: middle, right and nose, its width, and how low the hull reaches
uniform vec4 craftGlows;         // power of the lift plates, of the headlights, of the strips; how warm an entry has made the edges
uniform vec4 craftSpots[6];      // four lift plates and two headlights: where they are now and how bright each still is
uniform sampler2D craftMask,craftPlan;
// Light from the lift plates and the headlights, per unit of albedo. What the engines give comes from the lamps.
vec3 craftGlow(vec3 q,vec3 N){
 vec3 r=q-craftAt,sum=vec3(0.);float far=dot(r,r);
 if(far>360000.)return sum;
 vec3 c=r*craftAxes,n=N*craftAxes;
 if(far<22500.&&craftGlows.x>.01)for(int i=0;i<4;i++){
  vec4 e=craftSpots[i];e.z+=clamp(c.z-e.z,-.5,.5);
  vec3 d=e.xyz-c;float k=dot(d,d),down=sat(d.y/sqrt(k));
  // The grids in the plates send their light straight down, so each leaves a pool of its own.
  sum+=vec3(.34,.62,1.)*craftGlows.x*e.w*2.7*down*down*down*down*sat(dot(n,d)/sqrt(k)*.9+.1)/(.12+k);
 }
 float both=craftSpots[4].w+craftSpots[5].w;
 if(craftGlows.y*both>.01){
  vec3 h=c-(craftSpots[4].xyz*craftSpots[4].w+craftSpots[5].xyz*craftSpots[5].w)/both;float l=length(h);vec3 d=h/max(l,.1);both*=.5;
  vec2 a=vec2(abs(d.x)-.035,d.y+.075);
  float cone=exp(-a.x*a.x*70.-a.y*a.y*130.)+.20*exp(-dot(d.xy,d.xy)*3.4);
  sum+=vec3(1.,.93,.82)*craftGlows.y*both*cone*step(0.,d.z)*sat(.10-dot(n,d))*52./(9.+l*l*.028+l)*exp(-l*.004);
  // A wide flood behind the beams, so that the walls of a dark canyon can be made out.
  float wide=sat(d.z);sum+=vec3(.92,.95,1.)*craftGlows.y*craftGlows.y*both*wide*wide*sat(.12-dot(n,d))*75./(140.+l*l*.008)*exp(-l*.003);
 }
 return sum;
}
`;
export const craftLight=craftShine+`// x: key light that gets past the craft. y: open sky left under the hull.
vec2 craftShade(vec3 q,vec3 N){
 vec3 r=q-craftAt;float far=dot(r,r);
 if(far>30000.)return vec2(1.);
 vec2 s=vec2(1.);float R=craftBox.w,fine=float(textureSize(craftMask,0).x)*.5,last=log2(2.*fine);
 vec3 p=(r-craftBox.xyz)*craftLamp;
 if(p.z<R){
  vec2 uv=p.xy/R*.5+.5;
  // Distance to whatever blocks the light sets the width of the penumbra.
  float w=.085*max(.1,-p.z),l0=clamp(log2(w/R*fine)+.6,2.,last-1.);
  vec2 b=textureLod(craftMask,uv,l0).rg;
  float gap=b.r>.002?max(0.,R-p.z-b.g/b.r):max(0.,-p.z);
  w=.010+.085*gap;
  float near=1.-smoothstep(.30*R,.62*R,w),cover=0.;
  if(near>0.){
   float l=max(0.,log2(w/R*fine)-.45),t=6.2831853*white(gl_FragCoord.xy+7.);
   vec2 a=vec2(cos(t),sin(t))*w/R*.36;
   cover=.28*textureLod(craftMask,uv,l).r+.18*(textureLod(craftMask,uv+a,l).r+textureLod(craftMask,uv-a,l).r
        +textureLod(craftMask,uv+vec2(-a.y,a.x),l).r+textureLod(craftMask,uv+vec2(a.y,-a.x),l).r);
   vec2 e=1.-smoothstep(vec2(.46),vec2(.5),abs(uv-.5));cover*=e.x*e.y;
  }
  if(near<1.){float v=w*w*.42+4.;cover=mix(textureLod(craftMask,vec2(.5),last).r*4.*R*R/(6.2831853*v)*exp(-dot(p.xy,p.xy)/(2.*v)),cover,near);}
  s.x=1.-min(1.,cover)*(1.-smoothstep(R-.4,R,p.z));
 }
 // Ambient shadow: the outline of the craft, blurred by the height above.
 vec3 c=r*craftAxes;float h=-c.y-craftOver.w+.10;
 if(h>0.&&h<16.){
  vec2 uv=(c.xz-craftOver.xy)/craftOver.z+.5;
  float l=clamp(log2(h*1.05/craftOver.z*256.),0.,7.6),k=h/craftOver.z*.55;
  float cover=.36*textureLod(craftPlan,uv,l).r+.16*(textureLod(craftPlan,uv+vec2(k,0.),l).r+textureLod(craftPlan,uv-vec2(k,0.),l).r+textureLod(craftPlan,uv+vec2(0.,k),l).r+textureLod(craftPlan,uv-vec2(0.,k),l).r);
  vec2 e=1.-smoothstep(vec2(.40),vec2(.5+.9*k),abs(uv-.5));
  // Its parts stand at different heights, so together they hide more than their outline does.
  cover=1.-(1.-cover)*(1.-cover);
  s.y=1.-.95*cover*e.x*e.y*sat(.35+.65*dot(N,craftAxes[1]))*exp(-.07*h);
 }
 return s;
}
`;
// Panorama of the light around the craft: sky, air and ground in one small
// map whose levels hold ever rougher reflections. Refreshed every frame.
export const craftGlobe=`
uniform sampler2D craftSky,craftFill;
vec2 globe(vec3 d){return vec2(atan(d.x,d.z)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5);}
vec3 around(vec3 d,float rough){return textureLod(craftSky,globe(d),clamp(5.36+2.*log2(max(rough,.05)),0.,5.)).rgb;}
vec3 filled(vec3 d){return textureLod(craftFill,globe(d),0.).rgb;}
`;
export const flatVertex=`#version 300 es
out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`;
const flatHead=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
in vec2 uv;layout(location=0) out vec4 frag;
`;
export const skyProbe=flatHead+craftCommon+`
uniform vec4 craftFloor,probe; // ground light and nearness; blur radius, lod, samples, ceiling
uniform vec2 craftSun;uniform float closeOn; // 1 where the light comes from the disk close by
uniform vec4 closeKey; // where most of it comes from, and how much of that the lamp gives instead
//:close
vec3 nearly(vec3 v,float w){vec3 c=min(closeLight(v,w),vec3(60.));return probe.x>1.5?c*(1.-closeKey.w*smoothstep(.3,.95,dot(v,closeKey.xyz))):c;}
void main(){
 vec2 a=(uv-.5)*vec2(2.*pi,pi);
 vec3 d=vec3(sin(a.x)*cos(a.y),sin(a.y),cos(a.x)*cos(a.y));
 vec3 x=normalize(cross(abs(d.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),d)),y=cross(d,x),sum=vec3(0.);
 float dip=sqrt(2.*max(eye.y,1.)/RP),w=0.,soften=probe.x>1.5?.24:max(.008,1.5*probe.x/sqrt(probe.z));
 // The skylight that turns every shadow on this ground slate blue. Matte paint gets as much of it as the ash does, see world/look.js;
 // mirrors far less, for the sky they show is black. It thins with the air and sinks with the hole.
 vec3 dome=vec3(.140,.226,.366)*exp(-max(eye.y,0.)/9000.)*(1.-lens.w)*mix(.30,1.,smoothstep(-.30,.12,holeF.y))*(probe.x>1.5?1.:.31);
 for(int i=0;i<int(probe.z);i++){
  float k=(float(i)+.5)/probe.z,t=float(i)*2.39996323,r;vec3 v;
  if(probe.x>1.5){float s=sqrt(k);v=x*cos(t)*s+y*sin(t)*s+d*sqrt(1.-k);} // cosine lobe
  else{r=probe.x*sqrt(-log(1.-k*.95));v=normalize(d+(x*cos(t)+y*sin(t))*r*step(1.5,probe.z));}
  float up=v.y+dip;vec3 c;
  if(closeOn>=1.)c=nearly(v,soften);
  else if(up>0.){
   vec4 air=airTo(v*45000.,eye.y+max(v.y,0.)*45000.);
   // Whatever hides the key light hides the disk around it as well.
   c=min(heavens(v,probe.y),vec3(probe.w))*air.a*craftSun.y*mix(1.,craftSun.x,smoothstep(.55,.86,dot(v,holeF)))+air.rgb*mix(.35,1.,craftSun.y)*mix(1.,.45+.55*craftSun.x,smoothstep(.3,.9,dot(v,holeF)))+dome*(.46+.54*v.y)*craftSun.y;
  }else{
   float far=min(3.e5,max(eye.y,1.5)/max(.004,-v.y));vec4 air=airTo(v*far,0.);
   // Low down, the craft looks at its own shadow.
   c=craftFloor.rgb*(1.-.6*craftFloor.w*smoothstep(.45,1.,-v.y))*air.a+air.rgb*mix(.35,1.,craftSun.y);
  }
  if(closeOn>0.&&closeOn<1.)c=mix(c,nearly(v,soften),closeOn);
  sum+=c;w+=1.;
 }
 frag=vec4(max(sum/w,vec3(0.)),1.);
}`;
const swing=`
vec3 swing(vec4 r,vec3 v){return v+2.*cross(r.xyz,cross(r.xyz,v)+r.w*v);}
vec3 faceOf(vec2 o){vec3 v=vec3(o,1.-abs(o.x)-abs(o.y));float t=max(-v.z,0.);v.xy+=vec2(v.x<0.?t:-t,v.y<0.?t:-t);return normalize(v);}
`;
// The corners as unpack.js lays them out.
export const craftPose=`
layout(location=0) in vec4 spot;  // place in the craft, 1 is 8 m; how far from a tear, 1 is 64 m
layout(location=1) in vec2 turn;  // where it faces, an octahedron folded flat
layout(location=2) in ivec2 laid; // place on the surface, 2048 to a metre
layout(location=3) in uvec4 kind; // material, column in the table of joints, tone, sheet and engine
layout(location=4) in vec4 open;  // direction and amount of open sky
layout(location=9) in vec4 fold;  // the same with the wings shut
layout(location=10) in vec2 leaf; // place on the sheet; on a pane metres to its edge
uniform sampler2D joints; // for each column a turn, then a shift and whether it is to be seen
uniform float craftFold;  // 1 with the wings shut
`+swing;
// How far a place lies behind the edge before it that meets the air, for the metal an entry warms.
export const behindEdge=`
uniform sampler2D ahead;uniform float aheadWide; // for each column of the table of joints how far in front the air is met, in strips this wide from the middle to the tips
out float behind;
float fromEdge(vec3 p,int j){float s=clamp(abs(p.x)/aheadWide-.5,0.,30.99);ivec2 at=ivec2(int(s),j);return max(0.,mix(texelFetch(ahead,at,0).r,texelFetch(ahead,at+ivec2(1,0),0).r,fract(s))-p.z);}
`;
export const hullVertex=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`+craftPose+`
uniform vec3 craftAt;uniform mat3 craftAxes;
out vec3 q,rel,local,here,facing,sky;
out vec4 seam;out float ao;
flat out vec4 sort;
`+behindEdge+craftCommon+`
void main(){
 int j=int(kind.y);
 vec4 r=texelFetch(joints,ivec2(j,0),0),t=texelFetch(joints,ivec2(j,1),0),sees=mix(open,fold,craftFold);
 local=spot.xyz*8.;here=swing(r,local)+t.xyz;facing=craftAxes*swing(r,faceOf(turn));
 sky=craftAxes*swing(r,sees.xyz*2.-1.);ao=sees.w;seam=vec4(vec2(laid)/2048.,leaf);sort=vec4(kind);behind=fromEdge(local,j);
 q=craftAt+craftAxes*here;
 if(mirror>.5)q.y=-q.y-2.*eye.y;
 rel=q;
 gl_Position=t.w<.5?vec4(2.,2.,2.,1.):onScreen(rel);
}`;
// Where it is and nothing else.
export const thinVertex=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`+craftPose+`
uniform vec3 craftAt;uniform mat3 craftAxes;
`+craftCommon+`
void main(){
 int j=int(kind.y);vec4 r=texelFetch(joints,ivec2(j,0),0),t=texelFetch(joints,ivec2(j,1),0);
 vec3 q=craftAt+craftAxes*(swing(r,spot.xyz*8.)+t.xyz);if(mirror>.5)q.y=-q.y-2.*eye.y;
 gl_Position=t.w<.5?vec4(2.,2.,2.,1.):onScreen(q);
}`;
export const earlyFragment=`#version 300 es
precision highp float;
void main(){}`;
export const depthVertex=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`+craftPose+`
uniform mat3 craftAxes,craftLamp;uniform vec4 craftBox;
out float deep;
void main(){
 int j=int(kind.y);
 vec4 r=texelFetch(joints,ivec2(j,0),0),t=texelFetch(joints,ivec2(j,1),0);
 vec3 p=(craftAxes*(swing(r,spot.xyz*8.)+t.xyz)-craftBox.xyz)*craftLamp;
 deep=craftBox.w-p.z;gl_Position=t.w<.5?vec4(2.,2.,2.,1.):vec4(p.xy/craftBox.w,-p.z/craftBox.w,1.);
}`;
export const depthFragment=`#version 300 es
precision highp float;
in float deep;out vec4 frag;uniform float mark; // over 0: the number of the piece in the place of its cover, in red and once more in blue
void main(){frag=vec4(mark>0.?mark:1.,deep,mark,1.);}`;
// How much of the sky each corner sees, one direction at a time, with every hinge as `joints` has it.
export const openSum=flatHead+`precision highp usampler2D;
uniform usampler2D spots;uniform sampler2D joints,craftDeep;uniform mat3 craftLamp;uniform vec4 craftBox;
`+swing+`
void main(){
 uvec4 s4=texelFetch(spots,ivec2(gl_FragCoord.xy),0);int j=int(s4.w>>8&255u);vec4 r=texelFetch(joints,ivec2(j,0),0);
 vec3 n=swing(r,faceOf(vec2(int(s4.z<<16)>>16,int(s4.z)>>16)/32767.));
 float w=max(0.,dot(n,craftLamp[2]));if(w<=0.)discard;
 vec3 p=(swing(r,vec3(int(s4.x<<16)>>16,int(s4.x)>>16,int(s4.y<<16)>>16)*(8./32767.))+texelFetch(joints,ivec2(j,1),0).xyz+n*.016+craftLamp[2]*.012-craftBox.xyz)*craftLamp;
 vec2 s=(p.xy/craftBox.w*.5+.5)*vec2(textureSize(craftDeep,0))-.5,f=fract(s);ivec2 a=ivec2(floor(s));
 float z=.5-.5*p.z/craftBox.w,v=0.;
 for(int k=0;k<4;k++){ivec2 o=ivec2(k&1,k>>1);v+=step(z,texelFetch(craftDeep,a+o,0).r)*(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y);}
 frag=vec4(swing(vec4(-r.xyz,r.w),craftLamp[2])*v*w,v*w); // the way of the light as the file has the piece
}`;
export const openPack=flatHead+`
uniform sampler2D sums;uniform vec4 total;
void main(){vec4 s=texelFetch(sums,ivec2(gl_FragCoord.xy),0);float l=length(s.xyz);frag=vec4(l>1.e-4?s.xyz/l*.5+.5:vec3(.5),min(1.,s.w/total.x));}`;
// Fine surface detail: height functions turned into slope, cavity and gloss.
// One small program per LAYER: together they compile for seconds, apart in parallel.
export const skinBake=flatHead+`
uniform sampler2D noise;
float cell(ivec2 c,int k,int o){c=((c%k)+k)%k;return texelFetch(noise,(c+ivec2(o*7,o*13))&255,0).r;}
float soft(vec2 p,int k,int o){vec2 i=floor(p*float(k)),f=p*float(k)-i;f=f*f*(3.-2.*f);ivec2 a=ivec2(i);
 return mix(mix(cell(a,k,o),cell(a+ivec2(1,0),k,o),f.x),mix(cell(a+ivec2(0,1),k,o),cell(a+1,k,o),f.x),f.y);}
float soft2(vec2 p,ivec2 k,int o){vec2 q=p*vec2(k),i=floor(q),f=q-i;f=f*f*(3.-2.*f);ivec2 a=ivec2(i);
 #define C(u) texelFetch(noise,((((u)%k)+k)%k+ivec2(o*7,o*13))&255,0).r
 return mix(mix(C(a),C(a+ivec2(1,0)),f.x),mix(C(a+ivec2(0,1)),C(a+1),f.x),f.y);}
float cloud(vec2 p,int k,int o){float s=0.,a=.5;for(int i=0;i<6;i++){s+=a*soft(p,k,o+i);k*=2;a*=.5;}return s;}
float line2(vec2 p,int k,int o){ // short random scratches
 vec2 q=p*float(k),i=floor(q);float m=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 c=ivec2(i)+ivec2(x,y);float a=cell(c,k,o)*6.283,l=.25+.75*cell(c,k,o+3);
  vec2 v=q-vec2(c)-vec2(cell(c,k,o+1),cell(c,k,o+2)),d=vec2(cos(a),sin(a));float t=dot(v,d),e=abs(dot(v,vec2(-d.y,d.x))+.12*t*t*(cell(c,k,o+4)-.5));
  m=max(m,(1.-smoothstep(.004,.016,e))*(1.-smoothstep(l*.5,l,abs(t)))*cell(c,k,o+5));}
 return m;}
// Machinery: nested rectangles at different heights, ribs and studs.
float works(vec2 p,out float cut){
 float h=0.;cut=1.;ivec2 id=ivec2(floor(p*4.));vec2 f=fract(p*4.),s=vec2(1.);
 int seed=5;float amp=.5;
 for(int i=0;i<4;i++){
  float a=cell(id*(i*2+1)+seed,64,i),b=mix(.3,.7,cell(id*(i*2+3)+seed*3,64,i+9));
  bool x=(a>.5)!=(s.x<s.y*.7);if(a>.86&&i>1)break;
  float t=x?f.x:f.y,e=min(t,1.-t)*(x?s.x:s.y);
  if(x){bool r=f.x>b;f.x=r?(f.x-b)/(1.-b):f.x/b;s.x*=r?1.-b:b;seed+=r?17:5;}
  else{bool r=f.y>b;f.y=r?(f.y-b)/(1.-b):f.y/b;s.y*=r?1.-b:b;seed+=r?29:11;}
 }
 vec2 e=min(f,1.-f)*s;float edge=min(e.x,e.y),r=cell(id+seed,64,21),w=cell(id+seed*5,64,33);
 h=.2+.8*r;float lip=smoothstep(.012,.05,edge);cut=smoothstep(.0,.03,edge);
 h=mix(0.,h,lip);
 if(w>.62&&min(s.x,s.y)>.2)h-=.35*lip*step(.5,fract((s.x>s.y?f.x*s.x:f.y*s.y)*18.))*smoothstep(.07,.09,edge);
 else if(w<.30){vec2 c=min(f,1.-f)*s-.09;h+=.35*(1.-smoothstep(.022,.034,length(c)));}
 return h;}
float height(vec2 p,out float cut){
 cut=1.;
 #if LAYER==0
 return .55*cloud(p,4,1)+.055*soft(p,128,3)+.05*soft(p,256,5)-.10*line2(p,9,20);
 #elif LAYER==1
 vec2 q=p*16.;ivec2 c=ivec2(floor(q));vec2 f=fract(q);bool over=((c.x+c.y)&3)<2;cut=over?0.:1.;
  float a=over?f.x:f.y,b=over?f.y:f.x;return .9*sqrt(max(0.,1.-pow(2.*a-1.,2.)))+.10*soft2(p,over?ivec2(1024,64):ivec2(64,1024),4)+.05*sin(b*3.1416);
 #elif LAYER==2
 return .45*soft2(p,ivec2(512,8),1)+.30*soft2(p,ivec2(256,6),7)+.25*soft2(p,ivec2(128,16),3)-.35*line2(p,7,40);
 #elif LAYER==3
 return works(p,cut);
 #else
 vec2 q=p*24.;float grain=0.;{vec2 i=floor(q),f=q-i;float d=9.,e=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 c=ivec2(i)+ivec2(x,y);vec2 v=vec2(x,y)+vec2(cell(c,24,1),cell(c,24,2))-f;float l=dot(v,v);if(l<d){e=d;d=l;}else e=min(e,l);}grain=smoothstep(.0,.22,sqrt(e)-sqrt(d));}
 cut=grain;return .55*grain+.2*soft(p,64,6);
 #endif
}
void main(){
 #if LAYER==5
  // Wear: chips, grime, streaks along the flow, scratches.
  vec2 w=uv+.03*vec2(cloud(uv,6,60),cloud(uv,6,70));
  float ridge=1.-abs(2.*cloud(w,12,2)-1.),chip=.62*cloud(w+.3,16,12)+.38*soft(w,96,9);
  float streak=.18*cloud(uv,6,44);
  for(int k=0;k<4;k++){
   // Each lane carries one run: a head where the dirt comes from, and a tail that thins out behind it.
   int lanes=k==0?23:k==1?41:k==2?67:101;vec2 u=uv+vec2(.006*(cloud(uv,5,31+k)-.5),float(k)*.37);float x=u.x*float(lanes),i=floor(x);ivec2 c=ivec2(int(i),k*31+5);
   float head=cell(c,lanes,3),far=fract(head-u.y),l=mix(.12,.55,cell(c,lanes,9)*cell(c,lanes,9)),w=mix(.10,.34,cell(c,lanes,15)),y=abs(x-i-.5)/w;
   streak=max(streak,exp(-y*y*2.)*smoothstep(0.,.012,far)*pow(max(0.,1.-far/l),1.6)*mix(.35,1.,cell(c,lanes,21)));
  }
  frag=vec4(chip,mix(cloud(uv+.5,5,15),ridge,.3),streak,max(line2(uv,11,3),max(line2(uv+.37,23,13)*.8,line2(uv+.61,37,23)*.6)));
 #else
 float cut,h=height(uv,cut);frag=vec4(h,LAYER==1?cut:h*cut,clamp(cloud(uv,7,50),0.,1.),1.);
 #endif
}`;
// Slopes from the heights that skinBake left.
export const skinSlope=flatHead+`
uniform sampler2D high;uniform float steep;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec4 s=texelFetch(high,p,0);
 #define H(x,y) texelFetch(high,(p+ivec2(x,y))&1023,0).r
 vec2 n=-vec2(H(1,0)-H(-1,0),H(0,1)-H(0,-1))*steep;n/=sqrt(1.+dot(n,n));frag=vec4(n*.5+.5,s.yz);
}`;

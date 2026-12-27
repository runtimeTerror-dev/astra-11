// What the engines blow out. How a hot supersonic stream swells, is pressed together and swells again was solved beforehand for
// seven pressures of the air round it (pipeline/jets, assets/jets/cells.webp). Every frame a small picture is made of each flow,
// along it and out from its middle: what it glows at the moment. The light is then marched through the four streams in the frame of
// their own nozzles, with torn edges, and laid over the finished picture at its full size, so that its threads stay threads.
// s runs back from the mouth, metres. Only text here: tools/test/jets/lab.html takes it as it is.
import {airShape} from '../sky/air.glsl.js';
import {flatHead,flightCommon,flightHead} from '../render/shared.glsl.js';

export const JETS=12,JETROWS=6,FLOWS=5,GASROWS=11; // streams that can be drawn, the kinds of gas they are made of, and rows of four numbers for each
export const LONG=768,BAND=32,BLURS=6;             // the picture of a flow: places along it, places out from its middle, and how far it is smeared along
export const CELLS={ratios:[1.4,2.4,4.2,7.5,13,24,42],first:[2.640,4.479,5.287,7.237,9.612,13.165,17.363],broad:[1.082,1.251,1.478,1.774,2.123,2.608,3.158],
 span:13.5,along:1.25,out:1.3,wide:2.3,w:512,h:48};
const n=CELLS.ratios.length,common=flightHead+flightCommon+`uniform vec4 skyLamp,craftAir,craftFloor;vec3 lampLight(){return skyLamp.rgb;} // craftAir: how much of the key light and of the sky the craft has, craftFloor: light off the ground
`+airShape;
// The solved strips as light, once at the start: as they are, and smeared along the stream over 2, 4 ... 32 places.
const cellsFragment=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
in vec2 uv;layout(location=0) out vec4 frag;
uniform sampler2D strips;uniform vec4 pick;
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);int k=p.y/${CELLS.h},r=p.y%${CELLS.h}+int(pick.x)*${CELLS.h},n=1<<k;vec3 sum=vec3(0.);float all_=0.;
 for(int i=0;i<64;i++){
  if(i>=2*n-1)break;int o=i-n+1;float w=float(n-abs(o));
  vec3 c=texelFetch(strips,ivec2(clamp(p.x+o,0,${CELLS.w-1}),r),0).rgb;
  sum+=w*vec3(c.r>0.?2.*exp2(14.*(c.r-1.)):0.,c.g,4.*c.b*c.b);all_+=w;
 }
 frag=vec4(sum/all_,1.);
}`;
const gasHead=`
uniform vec4 gas[${FLOWS*GASROWS}];
// 0 which strip, metres to the first shock, metres it is wide, 0 to 1 how freely it spreads. 1 how clear the cells are, light of the core, of the
// veil round it, of what burns at its edge. 2 metres the fine and the coarse threads have run, seconds, ill. 3 fire of the lighting, its age,
// push, burner. 4 kelvin of the metal, radius of the throat, length, radius of the mouth. 5 radius of the hull at the mouth, how it grows, seed, light of
// the core without the burner. 6 how far the light of the burner has run by now, how far its end has gone when it is out, force of its lighting, how thick the air is.
// 7 how much wider than its mouth it swells, metres a free one opens in a metre, the small flame that stands in the mouth of an idling engine, the white
// fire of Double Boost. 8 how far that reaches, from where on an older one still runs off, the blow that lit it, seconds since then. 9 seconds since
// the last ring of fire left the mouth, below 0 a quiet one, the breath before the blow, what is left of the charge, how bright the white fire is in this air.
// 10 colour of the gas of the disk round it, how much the light of the cores is raised there.
#define G(f,k) gas[(f)*${GASROWS}+(k)]
// How much of the white fire there is s metres behind the mouth: up to its front, and what still runs off from the last one.
float whiteAt(float s,float W,vec4 g8){return W*max(1.-smoothstep(g8.x-2.,g8.x,s),smoothstep(g8.y-2.,g8.y+1.5,s));}
`;
// The flame from behind, where the pilot sits: a body that swells behind the mouth, draws together again and ends in tongues before it has
// reached the lens. So one sees at a glance how much thrust there is. How wide it is s metres behind a mouth of radius R, and what part of its length that is.
const body=`
vec2 bodyOf(float s,float R,float push,float burn,float loose){
 float x=s/(R*mix(mix(5.+7.*push,23.,burn),mix(6.+6.*push,20.,burn),loose)),a=smoothstep(0.,.42,x)*(1.-.60*smoothstep(.45,1.05,x));
 return vec2(mix(R*(1.04+.20*burn+mix(.30,1.50,burn)*a),R*1.1+.30*s,loose),x); // nothing holds it: it opens like a bell
}
`;
// The picture of the flows: for each of them a band for the core and one for the veil. The fourth number of the core is the light of its knots
// alone, that of the veil a wide shell round it: both only for an eye that looks along the stream.
const flowFragment=`#version 300 es
precision highp float;precision highp int;precision highp sampler3D;
in vec2 uv;layout(location=0) out vec4 frag;
uniform sampler3D cells;uniform vec4 pick;
`+gasHead+body+`
float sat(float x){return clamp(x,0.,1.);}
vec3 look(vec4 g,float s,float r,float ds){
 float x=min(max(s,0.)/(g.y*${CELLS.span}),.97); // behind the last strip it is mixed and stays so

 float a=pow(x,1./${CELLS.along}),b=pow(r/(g.z*${CELLS.wide}),1./${CELLS.out});if(b>=1.)return vec3(0.);
 float k=clamp(log2(max(1.,ds*${CELLS.w}./(g.y*${CELLS.span}*${CELLS.along}*max(pow(a,.25),.02)))),0.,${BLURS-1}.),i=floor(k);
 vec3 q=vec3(a,(clamp(b*${CELLS.h}.,.5,${CELLS.h}.-.5)+${CELLS.h}.*i)/${CELLS.h*BLURS}.,(g.x+.5)/${n}.);
 return mix(textureLod(cells,q,0.).rgb,textureLod(cells,q+vec3(0.,${(1/BLURS).toFixed(7)},0.),0.).rgb,k-i);
}
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy);int band=px.y/${BAND},f=band/2;bool veil=(band&1)==1;
 vec4 g0=G(f,0),g1=G(f,1),g2=G(f,2),g3=G(f,3),g4=G(f,4),g5=G(f,5),g6=G(f,6),g7=G(f,7),g8=G(f,8),g9=G(f,9),g10=G(f,10);
 if(g1.y+g1.z+g7.w<=0.){frag=vec4(0.);return;}
 float u=gl_FragCoord.x/${LONG}.,L=g4.z,s=L*u*u,v=float(px.y%${BAND})/${BAND-1}.,r=v*(g5.x+g5.y*s),R=g4.w,h=s/L,ds=2.*L*u/${LONG}.*exp2(pick.x);
 // The cells tremble: each a little farther or nearer than a moment ago, and more so the farther back it stands.
 float c=s/(g0.y*1.1),e=g5.z*40.,t=g2.z;
 float white=whiteAt(s,g7.w,g8),w1=sat(white),pale_=sat(4.*white),ahead=g8.w<1.4&&g8.x>0.?smoothstep(g8.x-1.,g8.x+2.,s)*(1.-smoothstep(.5,1.4,g8.w)):0.,low=1.-smoothstep(0.,.24,g9.z);
 float s1=s*(1.+.24*smoothstep(3.*g4.w,9.*g4.w,g0.y)*(fract(g5.z*7.3)-.5)+(1.+(.5+2.2*low)*w1)*(.013*sin(c*1.9+t*29.+e)+.010*sin(c*3.3-t*43.+2.3*e))+.05*g2.w*sin(c*1.1-t*19.+e));
 // Mixing eats them from the outside: three or four are clear, the next ones run into each other. Without the burner there are hardly two.
 float clear=g1.x*mix(1.,mix(.10,.16,g3.w),smoothstep(mix(mix(.6,1.8,g3.w),5.,w1),mix(mix(3.6,7.5,g3.w),13.,w1),c*mix(1.,1.15,fract(g5.z*7.))));
 // Far apart in thin air the knots are pale, or they would be lamps that hang in the sky.
 float rare=smoothstep(3.*R,9.*R,g0.y),grown=1.+.020*w1*max(0.,s-9.),rh=r/(mix(1.,g7.x,smoothstep(0.,.8*g0.y,s))*grown);vec3 w=look(g0,s1,rh,ds);float knots=2.7*pow(w.z,1.35)*exp(-c/mix(4.2,9.,w1))*g1.x*(1.-.93*rare)*exp(-pow(r/(.33*R+.014*s),2.))*(1.-g0.w)+mix(1.3*exp(-s/(3.6*R))+.20*exp(-s/(13.*R)),1.2*exp(-s/(3.*R)),g0.w)*exp(-pow(r/(.35*R+.11*s*g0.w),2.))+w1*.80*mix(1.,mix(.010,.0035,g0.w),rare)*pow(w.z,1.35)*clear*exp(-c/7.)+w1*(1.5*exp(-s/(8.*R))+.9*exp(-s/(40.*R)))*exp(-pow(r/(.26*R+.008*s),2.))*(1.-g0.w);clear*=1.-.65*rare*w1;if(clear<1.)w=mix(look(g0,s1,rh,1.e3),w,clear);
 float E=w.x,Y=smoothstep(.28,.92,w.y),mixed=4.*Y*(1.-Y),end_=(1.-smoothstep(.62,1.,h))*(1.-smoothstep(.88,1.,v));
 float beat=1.+(.12*sin(c*4.1+t*23.+e*3.)+.08*sin(c*7.3-t*61.+e))*sat(c);
 // The burner's light runs out with the gas when it lights, and runs off with it when it goes out. Its front is a lump that burns rich.
 float lit=(1.-smoothstep(g6.x-1.2,g6.x,s))*smoothstep(g6.y-1.5,g6.y+1.,s),lump=g6.z*exp(-pow((s-g6.x+1.6)/1.5,2.)),core=mix(g5.w,g1.y,lit)*(1.+1.6*lump+1.1*g6.z*exp(-s/(9.*R))),skin=g1.z*mix(.4,1.,lit)*(1.+2.*lump),glare=g8.z*exp(-pow((s-g8.x+2.6)/2.4,2.));core*=1.-.93*ahead;skin*=1.-.93*ahead;core+=1.6*mix(1.,.5,g0.w)*white*g9.w*(1.+2.2*glare+1.2*g8.z*exp(-s/(14.*R)));skin+=.13*mix(1.,.30,max(g0.w,rare))*white*g9.w*7./(7.+6.*g10.w)*(1.+2.*glare);float deep=g10.w/(1.2+g10.w)*pale_;skin*=1.-.45*deep;
 // Nothing holds it any more: it opens by itself and thins out, bright only where it leaves the metal.
 float loose=R/(R+.40*s),o=r/(R*.96+.46*s),root=r/(R*.80+g7.y*s);
 if(veil){
  float late=smoothstep(.15,.75,h);
  vec3 held=(vec3(.10,.36,1.)*.40*Y*Y+mix(vec3(.27,.24,1.),vec3(.30,.32,.62),late)*.62*mixed*(.25+.75*sat(s/(3.*R))))*exp(-2.4*h)*mix(.45,1.,g6.w)+g1.w*vec3(1.,.55,.27)*(mixed*mixed*sat(.4*c)*exp(-2.*h)+.5*Y*late);
  held=mix(held,(vec3(.12,.38,1.25)*.26*Y*Y+mix(vec3(.09,.32,1.30),vec3(.22,.20,1.05),smoothstep(.12,.7,h))*.80*mixed*(.40+.60*sat(s/(2.*R))))*exp(-2.1*h)*mix(.45,1.,g6.w)/grown+.6*g2.w*vec3(1.2,.62,.20)*mixed,pale_);
  vec3 open_=mix(mix(vec3(.10,.25,1.),vec3(.22,.14,1.),sat(o)),mix(vec3(.20,.44,1.10),vec3(.24,.20,1.),sat(o)),w1)*loose*loose*exp(-2.2*o*o);open_=mix(open_,g10.rgb*dot(open_,vec3(.35,.45,.6)),.80*deep);
  vec2 b=bodyOf(s,R,g3.z,g3.w+.45*w1,g0.w);float wide=r/b.x;
  frag=vec4((mix(held*beat,open_*.55,g0.w)+lump*vec3(1.1,.62,.42)*mixed*.6)*skin*end_,(.55*exp(-2.2*wide*wide)+.62*exp(-pow((wide-.66)/.30,2.)))*(1.-.4*Y)*beat*(1.-smoothstep(.40,1.,b.y))*mix(1.,1.6*loose,g0.w)*skin*end_);
 }else{
  // The denser and hotter, the whiter.
  float x=clamp(-log2(max(E,1.e-5))/9.,0.,1.);
  vec3 tone=mix(vec3(.84,1.,1.22),vec3(.32,.55,1.36),smoothstep(0.,.36,x));tone=mix(tone,mix(vec3(.20,.24,1.10),vec3(.30,.42,1.02),sat(g0.x*.3)),smoothstep(.36,1.,x));
  // The white fire is hotter than any of this: white where it is dense, the blue of ice round that, a trace of violet where it ends. An ill engine cannot
  // burn it clean.
  vec3 pure=mix(vec3(1.06,1.07,1.10),vec3(.34,.66,1.30),smoothstep(.02,.38,x));pure=mix(pure,vec3(.22,.36,1.24),smoothstep(.40,.90,x));pure=mix(pure,vec3(1.45,.86,.30),sat(1.5*g2.w)*.8);tone=mix(tone,pure,pale_);
  float mid=rh/(g0.z*(1.+.012*s));tone=mix(tone,vec3(.30,.62,1.30),w1*(1.-g2.w)*.85*smoothstep(.12,.62,mid));tone=mix(tone,vec3(.14,.38,1.45),.85*g9.y);
  float column=Y*exp(-3.2*mid*mid)*(1.+1.2*exp(-s/(1.6*R)));
  vec3 held=(tone*(pow(E,mix(mix(.85,.6,sat(g0.x*.3)),1.05,w1))*mix(1.,mix(.10,.035,rare),w1)+.60*w.z*clear*(1.-.90*rare)*exp(-s/(3.*g0.y)))*mix(.12,1.,smoothstep(0.,.8*g0.y,s))+mix(vec3(.22,.50,1.34),vec3(.30,.44,1.),smoothstep(.2,.8,h))*column*mix(.40,.16,w1)*g6.w)*beat*exp(-1.5*h)*mix(1.,exp(-s/mix(11.,38.,w1)),sat(g0.x*.4))/grown+w1*(mix(vec3(.98,1.05,1.14),vec3(.40,.72,1.32),smoothstep(6.,32.,s))*mix(.34,2.1,smoothstep(.7,2.6,c))*(.22+5.*exp(-4.5*mid*mid))*(1.-.95*rare)*pow(w.z,1.4)*clear*exp(-c/14.)+mix(vec3(1.02,1.05,1.09),vec3(.26,.58,1.32),smoothstep(3.,20.,s))*(exp(-26.*mid*mid)*exp(-s/(mix(16.,7.,rare)*R))*4.6+exp(-mix(60.,16.,rare)*mid*mid)*exp(-s/(mix(110.,24.,rare)*R))*mix(1.1,.50,rare))*(1.-.62*rare)*(.7+.3*beat))*mix(vec3(1.),vec3(1.35,.86,.42),sat(1.5*g2.w)),open_=mix(mix(vec3(.46,.72,1.28),vec3(.86,.98,1.12),w1),mix(vec3(.15,.34,1.32),vec3(.24,.48,1.30),w1),smoothstep(0.,4.5*R,s))*pow(loose,1.5)*exp(-3.*root*root)*exp(-s/(7.5*R))+w1*mix(vec3(.90,1.02,1.16),vec3(.26,.54,1.30),smoothstep(1.,9.,s))*1.5*exp(-pow(r/(R*.30+.015*s),2.))*exp(-s/(5.*R)); // of the white fire a hard small core goes on
  // In thin air it is a long way to the first knot: till there it is seen as in the void, white where it leaves the metal.
  frag=vec4(mix(held+1.7*rare*open_,open_,g0.w)*core*end_,knots*beat*core*end_);
 }
}`;
const jetHead=gasHead+`
uniform vec4 jet[${JETS*JETROWS}]; // 0 mouth from the eye, its radius. 1 right, seed. 2 up, which gas. 3 the way it blows, length. 4 how it bows, metres sideways in a square metre; hull at the mouth and how it grows. 5 on, radius of the pipe, 1 its inside is drawn here, how much of the gas
uniform vec4 jetAir;            // light of the page; 0 its gas, 1 its gas in a picture half as large, 2 the inside of its mouth; how many steps; how much farther than the light its hot air goes
#define J(k) jet[int(which)*${JETROWS}+k]
`;
const jetVertex=jetHead+`
flat out vec3 from,sunIn,skyIn;out vec3 to;flat out float which,fat;flat out vec4 airA,airB;
void main(){
 which=float(gl_InstanceID);sunIn=skyIn=vec3(0.);vec4 m=J(0),x=J(1),y=J(2),z=J(3),b=J(4),o4=J(5);
 if(o4.x<.5||jetAir.y>1.5&&o4.z<.5){gl_Position=vec4(2.,2.,2.,1.);from=to=vec3(0.);fat=1.;airA=airB=vec4(0.);return;}
 // A stream far away is never drawn thinner than the picture can show, and gives no more light for that.
 fat=max(1.,length(m.xyz)*lens.x*1.3/m.w);
 // Sixteen sides of six corners, then two caps.
 int v=gl_VertexID,k=v%6;float c0,e,u;
 if(v<96){c0=float(v/6)+(k==1||k==2||k==4?0.:1.);e=k==2||k==4||k==5?1.:0.;u=1.;}
 else{int j=(v-96)/3,n=(v-96)%3;e=j<16?0.:1.;c0=float(j%16)+(n==(j<16?1:2)?0.:1.);u=n==0?0.:1.;}
 float a=c0*pi/8.,A=abs(G(int(y.w),9).x),A1=G(int(y.w),8).w,s=mix(jetAir.y<1.5&&jetAir.w==0.&&A1<.20?-3.1:o4.z>.5?-3.*o4.y:0.,jetAir.y>1.5?0.:max(z.w*(1.+jetAir.w),jetAir.w>0.?0.:max(A<.62?2.5+36.*pow(A,.72):0.,A1<.32?4.+75.*A1:0.)),e),W=max((b.z+(b.w+.06*jetAir.w+length(b.xy)*z.w)*max(s,0.))*1.03,jetAir.w>0.||jetAir.y>1.5?0.:s<=0.?(A1<.20?3.2:0.):max(A<.62?m.w*(1.5+3.4*min(1.,A/.45))+.8:0.,A1<.32?max(A1<.20?3.4:0.,m.w*2.+13.*A1):0.))*u*fat;
 to=vec3(cos(a)*W,sin(a)*W,s);
 vec3 q=m.xyz+x.xyz*to.x+y.xyz*to.y+z.xyz*s,o=vec3(0.,mirror>.5?-2.*eye.y:0.,0.)-m.xyz;
 from=vec3(dot(o,x.xyz),dot(o,y.xyz),dot(o,z.xyz));
 // What stands behind the craft shines into its mouths.
 sunIn=vec3(dot(sunDir,x.xyz),dot(sunDir,y.xyz),dot(sunDir,z.xyz));skyIn=(vec3(.040,.052,.076)+.036*lampLight()*craftAir.x)*craftAir.y*(.65+.35*z.y)+craftFloor.rgb*(.6-.6*z.y);
 vec3 p=m.xyz,p1=m.xyz+z.xyz*min(.4*z.w,8.);airA=airTo(p,p.y+eye.y);airB=airTo(p1,max(p1.y+eye.y,0.));
 if(mirror>.5)q.y=-q.y-2.*eye.y;
 gl_Position=onScreen(q);gl_Position.z=0.; // depth is asked for along the ray
}`;
// The part of the ray that runs through the hull, and how much of the picture's depth lets through.
const jetRay=jetHead+`
flat in vec3 from,sunIn,skyIn;in vec3 to;flat in float which,fat;flat in vec4 airA,airB;out vec4 frag;
uniform sampler2D depth,where;uniform vec4 shake; // jitter of the depth picture, one over the size of the target
vec3 eye_,d;vec4 stops,shares; // the lens and the way of the ray in the frame of the nozzle
// Four neighbours in the depth picture, each with its share, so that a rim before the flame has a smooth edge.
void seen(){
 vec2 st=gl_FragCoord.xy*shake.zw+.5*shake.xy,n=vec2(textureSize(depth,0)),p=st*n-.5,f=fract(p);ivec2 c=ivec2(floor(p)),top=ivec2(n)-1;
 if(jetAir.y>.5&&jetAir.y<1.5){c=ivec2(floor(st*n));f=vec2(0.);} // laid over the picture later, each point stands for one depth
 shares=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
 // Depth counts along the middle of the lens.
 vec3 ray=sight(gl_FragCoord.xy*shake.zw);float l=length(ray);
 for(int i=0;i<4;i++)stops[i]=l*reachOf(texelFetch(depth,clamp(c+ivec2(i&1,i>>1),ivec2(0),top),0).r);
 // So close the water at rest is a plane.
 if(mirror<.5){
  float w=-1.;if(seaMoved>.5)w=seaAlong(ray/l,clamp(c,ivec2(0),top));else if(ray.y<0.)w=eye.y*l/-ray.y;
  if(w>0.)stops=min(stops,vec4(w));
 }
}
float open_(float x){return dot(shares,step(vec4(x),stops));}
// Smoke that hangs before it: how much gas far metres away it lets through, how much of what stands there and is lit as solid, and its place in its picture.
vec2 veiled(float far,out ivec2 px){
 ivec2 n=textureSize(where,0);px=clamp(ivec2((gl_FragCoord.xy*shake.zw+.5*shake.xy)*vec2(n)),ivec2(0),n-1);vec4 w=texelFetch(where,px,0);if(w.a<=.01)return vec2(1.);
 float mid=reachOf(w.r/w.a);return 1.-w.a*vec2(.95*smoothstep(.15,1.2,far/mid),smoothstep(1.25,.95,mid/far));
}
// Between which metres the ray is inside a cone round the axis of the stream, W wide at the mouth, k more for each metre.
bool through(float W,float k,float a,float b,out vec2 t){
 float dz=abs(d.z)<1.e-4?1.e-4:d.z;t=vec2(a-eye_.z,b-eye_.z)/dz;if(t.x>t.y)t=t.yx;
 float w=W+k*eye_.z,A=dot(d.xy,d.xy)-k*k*d.z*d.z,B=dot(eye_.xy,d.xy)-k*d.z*w,C=dot(eye_.xy,eye_.xy)-w*w,D=B*B-A*C;
 if(abs(A)<1.e-6)A=1.e-6;
 if(D<0.){if(A>0.)return false;}
 else{float s=sqrt(D),x=(-B-s)/A,y=(-B+s)/A;vec2 h=vec2(min(x,y),max(x,y));if(A>0.)t=vec2(max(t.x,h.x),min(t.y,h.y));else if(k*d.z>0.)t.x=max(t.x,h.y);else t.y=min(t.y,h.x);}
 t.x=max(t.x,0.);return t.y>t.x;
}
`;
// The inside of a nozzle, for an eye that looks up into it: petals that narrow to a throat, the pipe behind it, the rings and struts that hold
// the flame, and the face of the turbine at its end. Lengths in radii of the pipe's mouth when it is wide open.
export const nozzleShape=`
vec3 glowOf(float K){ // metal that glows, from a dull cherry red to nearly white
 float t=max(K,300.),k=clamp((t-700.)/1500.,0.,1.);return vec3(1.,1.9*exp(-2650./t),2.6*exp(-5600./t))*1.9*pow(k,2.4);
}
// Where a ray from inside meets a cone round z whose radius is r0 at 0 and k more for each metre.
float coneAt(vec3 o,vec3 q,float r0,float k){
 float A=dot(q.xy,q.xy)-k*k*q.z*q.z,w=r0+k*o.z,B=dot(o.xy,q.xy)-k*q.z*w,C=dot(o.xy,o.xy)-w*w,D=B*B-A*C;
 if(D<0.)return 1.e9;D=sqrt(D);if(abs(A)<1.e-6)A=1.e-6;
 float a=(-B-D)/A,b=(-B+D)/A,lo=min(a,b),hi=max(a,b);return lo>1.e-4?lo:hi>1.e-4?hi:1.e9;
}
`;
const jetFragment=jetRay+nozzleShape+body+`
uniform highp sampler3D curls,flow;uniform sampler2D soft; // smoke of the world as it lies over the picture
// Light of the gas at a place in the picture of its flow: core and veil. far, wide: metres of the stream that one step of the ray covers, along
// it and out from its middle. What such a step runs through is asked at two places, for nothing smooths the picture after this any more:
// where the steps were scattered instead, a raster of dots lay over the flames.
vec4 core_,veil_;
void burns(int f,float s,float r,float far,float wide,float L,float H){
 float u=sqrt(sat(s/L)),k=clamp(log2(max(1.,far*${LONG}./(2.*L*max(u,.02)))),0.,${BLURS-1}.),y0=float(f*2*${BAND})+.5;
 vec3 q=vec3(u,(y0+min(abs(r-wide)/H,1.)*${BAND-1}.)/${2*FLOWS*BAND}.,(k+.5)/${BLURS}.),p=q,to=vec3(0.,${(1/(2*FLOWS)).toFixed(7)},0.);p.y=(y0+min((r+wide)/H,1.)*${BAND-1}.)/${2*FLOWS*BAND}.;
 core_=.5*(textureLod(flow,q,0.)+textureLod(flow,p,0.));veil_=.5*(textureLod(flow,q+to,0.)+textureLod(flow,p+to,0.));
}
// What shows through the mouth. o: where the ray meets its plane, q its way, w the pipe, T the throat, R the mouth.
float rings; // how much of a flame holder stands in the way
// What falls in from outside on a place p with the normal n, R the mouth: the key light as far as the rim lets it, and what the mouth shows of the sky.
// Bare metal gives most of it back at a flat angle.
vec3 cold(vec3 p,vec3 n,vec3 q,float R){
 float z=max(-p.z,0.)/R,hit=0.;if(sunIn.z>.02)hit=smoothstep(1.03,.86,length(p.xy/R+sunIn.xy*z/sunIn.z))*max(dot(n,sunIn),0.);
 float flat_=1.-abs(dot(n,q));return lampLight()*craftAir.x*hit*1.2+skyIn*(1.+2.2*flat_*flat_*flat_)/(1.+.30*z+.12*z*z);
}
vec3 inside(vec3 o,vec3 q,float w,float T,float R,vec4 g2,vec4 g3,vec2 white,float K,float px,out float t){ // white: how much of the white fire, how much of the breath before it
 rings=0.;
 float a=.72*w,b=1.25*w,zf=-1.85*w,ze=-2.8*w,B=1.08*w;vec3 fire=mix(mix(vec3(.50,.88,1.32),vec3(1.02,1.06,1.12),.8*white.x)*(1.+1.5*white.x),vec3(.22,.74,1.75),white.y)*(g3.w*2.6+g3.z*g3.z*1.5*(1.-g3.w)),col;float red=1.-.62*max(g3.w,.45*g3.z*g3.z); // the fire outshines the metal
 t=coneAt(o,q,R,(R-T)/a);vec3 p=o+q*t;
 float turn=atan(p.y,p.x)/6.2831853;
 if(p.z>-a){
  // Petals: every other one lies under its neighbours. Hottest at the throat, and scorched along the flow.
  float n=14.,c=turn*n,i=floor(c),e=abs(fract(c)-.5)*2.,under=mod(i,2.),seam=1.-smoothstep(0.,.05+px*n/(6.28*R)*1.2,1.-e),deep=-p.z/a;
  vec4 mark=textureLod(curls,vec3(turn*2.,p.z*.12/w,i*.37+o.z),1.);
  float k=K*(.42+.36*deep)*(1.-.07*under)*(.92+.18*mark.g);
  col=glowOf(k)*red*(1.-.85*seam)+fire*(.010+.23*deep*deep*deep)*(.3+.95*mark.b)*(1.-.45*under)*(1.-.9*seam);
  return col+cold(p,normalize(vec3(-p.xy,.25*w)),q,R)*vec3(.40,.365,.33)*(.45+.75*mark.g)*(1.-.30*under)*(1.-.85*seam);
 }
 float s=(-a-o.z)/q.z;p=o+q*s;t=coneAt(p,q,T+(B-T)/(b-a)*-a,-(B-T)/(b-a));vec3 h=p+q*t;
 if(h.z<-b){float s1=(-b-p.z)/q.z;vec3 p1=p+q*s1;float t1=coneAt(p1,q,B,0.);h=p1+q*t1;t=s1+t1;}
 // The flame holders stand in its way, if it comes so far.
 float tf=(zf-p.z)/q.z;vec3 pf=p+q*tf;float rf=length(pf.xy)/B;
 if(tf<t&&rf<1.){
  float an=atan(pf.y,pf.x)/6.2831853,sp=abs(fract(an*8.+.12)-.5)/8.*6.2831853*rf*B,e=px*1.2;
  float ring=min(abs(rf-.34),abs(rf-.66))*B,odd=mod(floor(an*8.+.12),2.);rings=max(1.-smoothstep(.024*w,.024*w+e,ring),(1.-smoothstep(.013*w,.013*w+e,sp))*step(.34,rf)*(rf>.66?odd:1.));
 }
 turn=atan(h.y,h.x)/6.2831853;float t_;
 if(h.z<ze){
  // The face of the turbine: a cone in the middle and vanes that slant. The burner lies behind it and makes it no hotter.
  t=(ze-p.z)/q.z;h=p+q*t;float r=length(h.xy)/B,an=atan(h.y,h.x)/6.2831853,vane=abs(fract(an*26.+r*1.7)-.5)*2.;
  float hub=smoothstep(.33,.30,r),cone=(1.-r/.33)*(.7+.3*cos(6.2831853*an+1.));
  col=glowOf(min(K,1290.)*mix(1.14,.94+.16*cone,hub))*mix(.18+.95*smoothstep(.15,.7,vane),.30+.6*cone,hub)*(.55+.45*smoothstep(1.,.5,r))+fire*.05*mix(vane,.3+cone,hub);col*=1.-.42*g3.z*g3.z*(1.-g3.w);col.r*=mix(1.,.8,g3.w);t_=t;
  col+=cold(h,normalize(vec3((vane-.5)*vec2(-h.y,h.x)/B,1.)),q,R)*vec3(.58,.55,.52)*mix(.20+.95*smoothstep(.15,.7,vane),.45+.7*cone,hub);
 }else{
  // The pipe, lined with bands of holes that cool it.
  float z=-h.z/w,rib=.5+.5*cos(z*31.),hole=smoothstep(.25,.6,abs(fract(turn*30.)-.5)*2.)*smoothstep(.2,.7,rib);
  col=glowOf(K*(.70+.05*rib))*red*(.45+.55*rib)+fire*.10*(.25+.75*rib)*(1.-.6*hole)+cold(h,normalize(vec3(-h.xy,0.)),q,R)*vec3(.34,.315,.29)*(.35+.65*rib)*(1.-.75*hole);t_=t;
 }
 if(rings>0.){float an=atan(pf.y,pf.x)/6.2831853;col=mix(col,glowOf(K*(.72+.16*textureLod(curls,vec3(an*3.,rf,o.z+.3),1.).r))*.8+fire*.02+cold(pf,vec3(0.,0.,1.),q,R)*.17,rings);t_=mix(t_,tf,step(.5,rings));}
 t=s+t_;return col;
}
// The last ring of fire that leaves a mouth when the white fire goes out: how near the ray comes to a circle round the stream, A seconds after.
vec3 lastRing(float A,float R,float B,float seed){
 float c=1.2+34.*pow(A,.72),w=R*(1.05+3.1*sat(A/.45)),k=.085+.42*A,dz=abs(d.z)<1.e-4?1.e-4:d.z,I=0.,A2=max(dot(d.xy,d.xy),1.e-6),B2=dot(eye_.xy,d.xy),D=B2*B2-A2*(dot(eye_.xy,eye_.xy)-w*w);
 vec3 all_=vec3(0.);
 for(int i=0;i<3;i++){
  float at=i==0?(c-eye_.z)/dz:D>0.?(-B2+(i==1?-1.:1.)*sqrt(D))/A2:-B2/A2;if(at<=.5||i==2&&D<=0.)continue;
  vec3 p=eye_+d*at;float r=length(p.xy);vec3 u=vec3(p.xy,p.z-c)/w;
  vec4 n=textureLod(curls,u*.21+vec3(seed*3.,seed,A*.55),1.),e=textureLod(curls,u*.62+.3*(n.b-.5)+vec3(seed,A*1.3,seed*2.),1.);
  float off=length(vec2(r-w*(1.+.9*(n.b-.5)),p.z-c-2.2*w*(n.a-.5)))+(e.r-.72)*k*2.4,x=off/k,v=exp(-x*x)*(.04+2.*smoothstep(.50,1.02,n.g*.65+e.g*.35))*open_(at)*(i==0?smoothstep(.12,.5,abs(d.z)):1.-smoothstep(.12,.5,abs(d.z)));
  all_+=mix(vec3(.62,.86,1.25),vec3(1.7,.62,.16),smoothstep(.06,.34,A+.10*x*x))*v;
 }
 return all_*k*40.*exp(-A/.15)*(1.-smoothstep(.42,.62,A));
}
// The first ball of the white fire, A seconds after the blow: it swells as it leaves the mouth, and the stream behind it tears it apart.
vec3 firstBall(float A,float R,float seed,float ill){
 float c=1.0+58.*A,w=R*1.2+8.5*A,k=.55;vec3 o=vec3(eye_.xy,(eye_.z-c)*k),q=vec3(d.xy,d.z*k),all_=vec3(0.);
 float a=dot(q,q),b=dot(o,q),D=b*b-a*(dot(o,o)-2.2*w*w);if(D<=0.)return all_;D=sqrt(D);float t0=max((-b-D)/a,.4),t1=(-b+D)/a;if(t1<=t0)return all_;
 float ds=(t1-t0)/5.,fine=max(0.,log2(96.*max(ds*.6,t0*lens.x)*.30/w));
 for(int i=0;i<5;i++){
  float at=t0+ds*(float(i)+.5);vec3 p=eye_+d*at,u=vec3(p.xy,(p.z-c)*k);
  vec4 n=textureLod(curls,vec3(p.xy,p.z-c*.93)*(.30/w)+seed*3.7,fine),e=textureLod(curls,vec3(p.xy,p.z-c*.80)*(.74/w)+seed+.35*(n.b-.5),fine+1.3);
  float v=.80-dot(u,u)/(w*w)+(n.r-.72)*3.7+(e.g-.72)*3.6-2.2*smoothstep(.05,.30,A),heat=smoothstep(.10,1.75,v);
  all_+=mix(vec3(.10,.34,1.25),mix(vec3(.98,1.05,1.14),vec3(1.5,.95,.42),ill),heat*heat)*heat*heat*open_(at)*smoothstep(.4,5.,at);
 }
 return all_*ds/(.5+w)*(30.*exp(-A/.034)+3.4*exp(-A/.10));
}
void main(){
 vec4 m=J(0),x4=J(1),y4=J(2),z4=J(3),b=J(4),o4=J(5);int f=int(y4.w);vec4 g0=G(f,0),g1=G(f,1),g2=G(f,2),g3=G(f,3),g4=G(f,4),g8=G(f,8),g9=G(f,9),g10=G(f,10);float stands=G(f,7).z,over_=G(f,7).w;
 float R=m.w,B=o4.y>0.?o4.y:R,L=z4.w,seed=x4.w,wide_=b.w+length(b.xy)*L;d=normalize(to-from);d.xy/=fat;eye_=from;eye_.xy/=fat;
 float dim=1./(fat*fat),t0=-eye_.z/(abs(d.z)<1.e-5?-1.e-5:d.z);
 if(jetAir.y>1.5&&(d.z>=-.02||eye_.z<=0.||length((eye_+d*t0).xy)>=o4.y))discard;
 if(mirror<.5)seen();else{stops=vec4(1.e9);shares=vec4(.25);}
 // In thin air the bells of all four stand between the lens and the craft: where a look ends on the hull most of their skin is left out. And of a stream in
 // which the lens itself stands nothing is seen that is nearer than some fourteen metres, or the sky would be a blue fog.
 float bare_=max(g0.w,smoothstep(3.*R,9.*R,g0.y)),reach_=length(eye_),onhull=bare_*dot(shares,1.-smoothstep(vec4(reach_+6.),vec4(reach_+13.),stops)),
  within=(1.-smoothstep(.45,1.05,length(eye_.xy-b.xy*eye_.z*eye_.z)/(b.z+b.w*max(eye_.z,0.))))*smoothstep(0.,3.,eye_.z)*(1.-smoothstep(.85*L,1.15*L,eye_.z))*step(mirror,.5);
 float last=max(max(stops.x,stops.y),max(stops.z,stops.w));vec3 sum=vec3(0.),pale=vec3(0.),shell=vec3(0.),back=vec3(0.);float cover=0.,murk=0.,hide=0.;
 // Whoever flies looks along the streams nearly all the time. So much gas stands one behind the other there that they would be bars of light
 // which hide the craft. Such a ray gets no more than one that crosses the stream, and most of it from the first length behind the mouth.
 float along=smoothstep(.70,.88,abs(d.z)),after_=smoothstep(.45,.80,abs(d.z)),lean=sqrt(max(0.,1.-d.z*d.z))*mix(1.,.70,along);
 // Where nothing holds it all its light is in the first lengths, so there is no more of it one behind the other than side by side. And without
 // the burner there is too little of it to hide anything.
 lean=mix(lean,.40+.15*g0.w+(.60-.15*g0.w)*lean,max(g0.w,.55*(1.-g3.w)));
 float thick=lean;lean*=mix(1.,mix(.34,1.,after_),sat(over_)); // the white fire is so bright that its cells would drown in it from the side
 // From behind, where the pilot sits all the time, the knots stand out of the core one by one, and round it lies a shell: blue without the
 // burner, with it violet, and where the air mixes in what is left of the fuel burns on in orange licks.
 float back_=smoothstep(.72,.92,abs(d.z))*max(g3.w,1.2*g3.z*g3.z*(1.-g3.w)),own=0.,air_=g3.w*(1.-g0.w);vec3 near_=mix(vec3(.16,.34,1.),vec3(.36,.36,1.),g3.w),rim=mix(vec3(.26,.30,.95),vec3(.58,.27,1.),g3.w),last_=mix(vec3(.24,.22,.90),vec3(1.80,.54,.20),air_);near_=mix(near_,vec3(.16,.42,1.35),g9.y);rim=mix(rim,vec3(.08,.28,1.30),g9.y);last_=mix(last_,vec3(.06,.18,1.10),g9.y);float deep=g10.w/(1.2+g10.w)*sat(4.*over_);
 // What is seen in the mouth, and the gas in the pipe before it.
 if(o4.z>.5&&d.z<-.02&&eye_.z>0.&&t0<last&&fat<1.6){
  vec3 o=eye_+d*t0;float px=t0*lens.x,M=o4.y,edge=1.-smoothstep(M-px,M,length(o.xy));
  own=edge*open_(t0)*mix(mix(.45,.66,g3.w),.25,back_*smoothstep(150.,50.,M/px)); // the gas before it: the nearer, the more of the mouth is seen through it
  if(edge>0.&&jetAir.y>1.5){
   o.z=0.;float t,T=g4.y;back=inside(o,d,M,T,M,g2,g3,vec2(sat(over_),g9.y),g4.x,px/max(.15,-d.z),t);cover=edge*open_(t0);
   vec3 gas_=vec3(0.),small_=vec3(0.),hot_=vec3(0.);float ds=t/6.;
   for(int i=0;i<6;i++){
    vec3 p=o+d*(ds*(float(i)+.5));float q=length(p.xy)/(o4.y*1.08),z=-p.z/o4.y;
    vec4 n=textureLod(curls,vec3(p.xy*.30/o4.y,(p.z-g2.x)*.10/o4.y)+seed,1.);
    float lick=.35+1.3*smoothstep(.45,.95,n.g+.25*n.r);
    // It burns behind the rings that hold it, in tongues that lean on them. Between the rings one looks on to the turbine.
    float turn=atan(p.y,p.x)/6.2831853,tongue=textureLod(curls,vec3(turn*3.,q*.8,(p.z-g2.x)*.05/o4.y)+seed,1.).g;tongue=smoothstep(.50,1.02,tongue);
    gas_+=mix(vec3(.24,.50,1.40),vec3(.80,.97,1.22),exp(-q*q*5.))*((1.55*exp(-pow((q-.34)/.060,2.))+.95*exp(-pow((q-.64)/.055,2.)))*(.18+1.35*tongue)*lick*smoothstep(1.92,1.70,z)*smoothstep(.1,1.5,z)+.050*lick*lick*exp(-q*q*3.4)+.018*exp(-q*q*1.6))*ds;
    // At full thrust without the burner what comes out of the turbine is a white core.
    hot_+=mix(vec3(.20,.44,1.30),vec3(.84,.97,1.17),exp(-q*q*9.))*exp(-q*q*5.)*(.40+1.1*lick)*ds;
    if(stands>.01)small_+=mix(vec3(.16,.36,1.20),vec3(.54,.82,1.16),exp(-q*q*13.))*(.30+1.6*mix(.45,tongue,smoothstep(.08,.40,q)))*lick*exp(-q*q*(3.4+3.*max(0.,1.9-z)))*smoothstep(2.0,1.6,z)*ds;
   }
   float dry=pow(g3.z,1.5)*(1.-g3.w);sum+=(mix(gas_,vec3(1.,1.02,1.06)*dot(gas_,vec3(.3,.4,.3)),.62*sat(over_))*(17.*(1.+1.1*over_)*g3.w+1.6*dry)+hot_*1.5*dry)*(1.-mix(.85,.70,g3.w)*rings)*cover+small_*1.05*stands*(1.-.75*rings)*cover;
  }
 }
 vec2 t;vec3 inner=sum;sum=vec3(0.);
 // What of the small flame stands out of the mouth: a tongue as long as the mouth is wide, or twice that. It is taken where the ray comes nearest to its axis.
 if(jetAir.y<1.5&&stands>.01){
  float len=R*(1.5+1.3*stands),k2=max(dot(d.xy,d.xy),1.e-5),dz=abs(d.z)<1.e-4?1.e-4:d.z,s=clamp(eye_.z-d.z*dot(eye_.xy,d.xy)/k2,0.,len),at=(s-eye_.z)/dz;if(abs(d.z)<.05)at=-dot(eye_.xy,d.xy)/k2;
  vec3 p=eye_+d*at;vec4 n=textureLod(curls,vec3(p.xy/(3.2*B),(p.z-g2.x)/(9.*B))+seed,1.);p.xy+=(n.ba-.5)*.7*R*sat(s/len);
  float u=s/(len*(.55+.75*smoothstep(.5,1.,n.g))),a=R*mix(.52,.20,min(u,1.)),r2=dot(p.xy,p.xy)/(a*a),I=exp(-r2)*min(a*1.77/sqrt(k2),.7*len)*(1.-smoothstep(.25,1.,u))*step(0.,at);
  if(I>.0005)sum+=mix(vec3(.54,.80,1.16),vec3(.15,.33,1.18),smoothstep(0.,.55,u+.35*r2))*I*2.3*stands*open_(at)*smoothstep(.3,1.5,at);
 }
 if(jetAir.y<1.5&&abs(g9.x)<.62)sum+=lastRing(abs(g9.x),R,B,seed)*(g9.x<0.?.22:1.);
 if(jetAir.y<1.5&&g8.w<.24&&over_>.01){
  // The flash itself: for an instant the mouth outshines everything round it, and the air there glows.
  float at=max(0.,-dot(eye_-vec3(0.,0.,.5),d)),w=.30+4.5*g8.w;vec3 q=eye_-vec3(0.,0.,.5)+d*at;float r2=dot(q,q)/(w*w);
  sum+=(firstBall(g8.w,R,seed,sat(1.5*g2.w))*mix(1.,.26*exp(-g8.w/.10),bare_)+(vec3(1.,1.04,1.10)*20.*exp(-1.6*r2)+vec3(.30,.62,1.30)*3.4/((1.+r2)*(1.+r2)))*smoothstep(3.,1.,length(q))*exp(-g8.w/.030)*open_(at)*smoothstep(1.,5.,at))*sat(over_*3.)*(1.-.5*onhull);
 }
 if(jetAir.y<1.5&&through(b.z,wide_,0.,L,t)){
  t.y=min(t.y,last);if(t.x<=0.)t.x=min(.5,t.y); // the nearest gas is not seen, one looks through it
  if(t.y>t.x){
   // Steps stand closest where the ray passes nearest to the middle of the stream.
   float k2=dot(d.xy,d.xy),k=sqrt(max(k2,1.e-8)),tc=-dot(eye_.xy,d.xy)/max(k2,1.e-8),near=length(eye_.xy+d.xy*clamp(tc,t.x,t.y)),beta=max(near,.45*max(R,.6*g0.z));
   float a0=(t.x-tc)*k/beta,a1=(t.y-tc)*k/beta;a0=sign(a0)*log(abs(a0)+sqrt(a0*a0+1.));a1=sign(a1)*log(abs(a1)+sqrt(a1*a1+1.));
   float big=R/(max(t.x,.5)*lens.x),need=clamp(((a1-a0)*mix(5.5,3.2,g0.w)+abs(d.z)*(t.y-t.x)/(1.2*R)*.22)*jetAir.z,5.,18.*jetAir.z)*mix(.5,1.,smoothstep(3.,22.,big))*(t.x>.5?1.:.6);
   // In the void and in thin air the gas flies on in straight lines, so what is seen of it are rays from the mouth. Which of them this is, the place says where
   // the look passes nearest to the middle; taken at every step they would mix to a fog.
   float rays=1.,torn_=1.,thin=max(g0.w,.9*smoothstep(3.*R,9.*R,g0.y)),strip=max(thin,.8*sat(over_)),bell=1.;if(strip>.01&&(back_>.01||thin>.01)){
    vec3 q=eye_+d*clamp(tc,t.x,t.y);float u=dot(q.xy,vec2(-d.y,d.x))/(k*(R*.96+.42*max(q.z,0.)));
    vec4 a=textureLod(curls,vec3(u*.62+seed,seed*3.1,g2.x*.004/B),.6),b=textureLod(curls,vec3(u*1.9,seed*1.7+.4,g2.x*.011/B),.6);
    rays=mix(1.,.07+2.6*smoothstep(.46,1.12,a.g*.72+b.g*.36)+.45*smoothstep(.26,.0,abs(abs(u)-.72)),thin*smoothstep(0.,3.*R,q.z));
    // Seen from the side the bell of the white fire is such streaks as well, and lumps that run down them, not a dome of blue glass.
    vec4 l=textureLod(curls,vec3(u*.8+seed*1.3,(q.z-g2.x*.6)*.045/B,seed*2.9),.4);bell=mix(1.,rays*(.30+1.5*smoothstep(.48,1.02,l.g*.75+l.r*.3)),thin*sat(over_));
    // The dense sheath of the white fire is torn into such streaks too, or from behind it would be milk.
    vec4 c=textureLod(curls,vec3(u*1.15+seed*2.,seed*2.3+.2,g2.x*.022/B),.6);torn_=mix(1.,.22+2.3*smoothstep(.50,1.08,c.g*.60+b.g*.46),strip*smoothstep(0.,4.*R,q.z));}
   // As many steps as it takes and a piece of one, so that no edge is seen where their number changes.
   float da=(a1-a0)/max(need,3.);
   for(int i=0;i<28;i++){
    float b0=a0+da*float(i),share=min(1.,(a1-b0)/da);if(share<=.001)break;
    float a=b0+da*share*.5,ea=exp(a),sh=.5*(ea-1./ea),ch=.5*(ea+1./ea),at=tc+beta/k*sh,ds=beta/k*ch*da*share;
    float free_=open_(at);if(free_<=0.)break;
    vec3 p=eye_+d*at;float s=p.z,H=b.z+b.w*max(s,0.);if(s<0.||s>L)continue;p.xy-=b.xy*s*s;
    float r0=length(p.xy);if(r0>H*1.25)continue;
    float far=abs(d.z)*ds,h=s/L,wave=min(.020*R+.030*s,.62*R+.012*s);
    // Threads. The fine ones stand at the edge near the mouth, the coarse ones carry the whole stream about farther back.
    // None of them is finer than a pixel or a step is long, or the single steps would be seen in it.
    // Where nothing holds the gas it flies on in straight lines, so its threads spread like rays.
    float room=B*(1.+g0.w*.55*s/R);
    vec4 n=textureLod(curls,vec3(p.xy/(7.*room),(s-g2.y)/(25.*B))+seed,max(0.,log2(96.*max(at*lens.x,.4*ds*max(k,abs(d.z)*.28))/(7.*room)))),
         e=textureLod(curls,vec3(p.xy/(mix(1.9,1.2,g0.w)*room),(s-g2.x)/(mix(18.,200.,g0.w)*B))+seed*1.7,max(0.,log2(96.*max(at*lens.x,.4*ds*max(k,abs(d.z)*.106))/(1.9*room))));
    vec2 q=p.xy+(n.ba-.5)*2.9*wave+(e.ba-.5)*1.7*min(wave,.16*R);float r=length(q);
    burns(f,s+(n.g-.72)*wave*1.2,r,far,.29*ds*abs(dot(p.xy,d.xy))/max(r0,.02),L,H);
    float rough=n.r*.9+.35*e.g,torn=smoothstep(.02,.55,h),fray=mix(1.,smoothstep(.30+.62*h*h,.75+.55*h*h,rough)*1.55,torn);
    float thread=mix(1.,.10+3.0*pow(smoothstep(.50,1.10,e.g*.8+.35*e.r),1.8),sat(.45+.55*sat(s/(2.*R)))*(1.-.15*g0.w));
    if(g3.x>.01){
     // Hard to light: tongues that are torn out of the mouth, yellow and thick with soot, blue half a second later.
     float A=g3.y,hs=s/(.9+8.*min(A,.4)),w=R*(.85+1.1*hs),late;
     vec3 u=vec3(p.xy/(4.2*B),(s-13.*A)/(10.4*B))+seed*2.3;float fine=max(1.,log2(96.*max(at*lens.x,.4*ds*max(k,abs(d.z)*.40))/(4.2*B)));vec4 c0=textureLod(curls,u,fine),c1=textureLod(curls,vec3(u.xy*2.3+.25*(c0.ba-.5),u.z*2.4-A*1.1)+.3,fine+1.2*step(1.01,fine));
     float v=1.10-.80*r0*r0/(w*w)-1.05*hs*hs+(c0.r-.72)*3.1+(c1.g-.72)*1.25-.55*smoothstep(.25,.9,A),heat=smoothstep(.34,1.35,v);
     vec3 yellow=mix(vec3(.95,.20,.025),vec3(2.4,1.38,.55),heat*heat)*heat,blue=vec3(.13,.38,1.25)*heat;
     // Thin tongues burn clean first. In between there is little light, not a mixture of both.
     late=smoothstep(.16,.46,A+.16*(.7-heat));sum+=(yellow*3.4*pow(1.-late,1.7)+blue*1.5*late*late)*g3.x*free_*ds;murk+=(1.-late*.6)*smoothstep(.02,.30,v)*(1.-smoothstep(.45,.9,v))*1.5*min(1.,g3.x*2.)*free_*ds;
    }
    free_*=mix(smoothstep(.4,4.5,at),smoothstep(1.,10.,at),after_)*mix(1.,exp(-s/mix(8.5,13.,back_)),after_)*fray*ds;float skin_=free_*mix(1.,smoothstep(4.,17.,at),within);free_*=mix(1.,smoothstep(2.,11.,at),.8*within)*(1.-.84*onhull);sum+=(core_.rgb*mix(1.,.42+.62*thread,.30+.70*sat(s/(5.*R)))*lean+mix(vec3(.92,1.,1.14),vec3(.50,.70,1.30),max(g0.w,g9.y))*core_.a*back_*mix(1.,rays,.75))*free_;
    pale+=veil_.rgb*thick*thread*bell*skin_;
    // The body of the flame. Toward its end it is torn into tongues, and fire licks at its edge. In the void it is thin near the
    // mouths, or the lower half of the craft would vanish behind it.
    if(back_>.01){float w0=whiteAt(s,over_,g8),w1=sat(w0),wc=sat(4.*w0);vec2 y=bodyOf(s,R,g3.z,g3.w+.45*w1,g0.w);float w_=r/y.x+.55*(n.g-.72),tip=smoothstep(.25,1.,y.y);
     vec3 one=mix(mix(mix(near_,vec3(.30,.66,1.20),wc),mix(rim,mix(vec3(.15,.40,1.18),vec3(1.2,.66,.22),sat(1.5*g2.w)),wc),smoothstep(.40,.85,w_)),mix(last_,mix(vec3(.21,.26,1.02),vec3(1.5,.55,.12),sat(1.5*g2.w)),wc),smoothstep(.78,1.22,w_+.28*tip+1.5*(n.g-.72)+.9*(e.g-.72)))*veil_.a*back_*mix(1.,thread,.75)*mix(rays,torn_,w1*(1.-thin))*mix(1.,1.5*smoothstep(.30+.62*tip,.62+.62*tip,rough*.86+.30*e.b),tip*(1.-g0.w))*skin_*mix(1.,.28+.72*smoothstep(R,12.*R,s),g0.w);one=mix(one,g10.rgb*dot(one,vec3(.35,.45,.45)),.80*deep);shell+=one;hide+=one.b*smoothstep(1.,9.*R,s)*(1.-.55*g0.w);}
   }
  }
 }
 // The veil is a skin: looked at lengthways it would lie over everything like milk. What is left out before the hull is left out here, after its ceiling.
 float bare1=1.-.95*onhull;
 {float p=max(pale.b,1.e-5),most=mix(.36,.15,smoothstep(.75,1.,abs(d.z)));sum+=pale*most*(1.-exp(-p/most))/p*bare1;}
 // The body of the flame hides a part of what is behind it, or before snow and before the disk its colour would be lost.
 {float p=max(shell.b,1.e-5),most=mix(.55,1.60,g3.w)+.5*sat(over_);sum+=shell*most*(1.-exp(-p/most))/p*bare1;hide=.62*(1.-exp(-hide/most))*bare1;}
 if(g2.w>.02){float bad=.9*sat(1.8*g2.w)*sat(4.*over_);sum=mix(sum,dot(sum,vec3(.34,.44,.22))*vec3(1.85,1.02,.30),bad);inner=mix(inner,dot(inner,vec3(.34,.44,.22))*vec3(1.6,1.02,.45),.7*bad);} // what does not burn clean is yellow
 sum=(sum*(1.-own)+inner)*o4.w*dim; // the eye goes through the gas into the mouth
 // Looked at lengthways it does not get brighter without end.
 float most=max(sum.b,max(sum.r,sum.g));if(most>1.e-5)sum*=34.*(1.-exp(-most/34.))/most;
 ivec2 px;vec2 clear=vec2(1.);if(mirror<.5)clear=veiled(length(m.xyz),px);vec4 a=mix(airA,airB,.35);
 sum=sum*a.a*mix(clear.x,clear.y,cover)+back*cover*airA.a*clear.y;vec3 milk=clear.y<1.?texelFetch(soft,px,0).rgb*cover:vec3(0.); // the mouth is drawn over the smoke before it, so that is given back
 float dark=1.-exp(-murk);sum*=1.-.55*dark;cover=max(max(cover,dark),hide*g3.w*o4.w*a.a*clear.x);
 frag=vec4(min((sum+a.rgb*cover*clear.y+milk)*jetAir.x+vec3(.010,.009,.008)*dark*a.a*jetAir.x,vec3(90.)),cover);
}`;
// Gas that was drawn half as large. Of its four points round a place those count that were seen as far as what stands there.
const layFragment=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
in vec2 uv;out vec4 frag;
uniform sampler2D laid,depth;uniform vec4 shake; // jitter of the depth picture, one over the size of the target
void main(){
 vec2 st=gl_FragCoord.xy*shake.zw,hs=vec2(textureSize(laid,0)),ds=vec2(textureSize(depth,0));
 vec4 a=textureLod(laid,st,0.);if(a.r+a.g+a.b+a.a<=0.)discard;
 vec2 p=st*hs-.5,f=fract(p),b=(st+.5*shake.xy)*ds-.5,e=fract(b);ivec2 c=ivec2(floor(p)),k=ivec2(floor(b));vec4 light[4];float far[4],near[4];
 for(int i=0;i<4;i++){
  ivec2 o=ivec2(i&1,i>>1),q=clamp(c+o,ivec2(0),ivec2(hs)-1);light[i]=texelFetch(laid,q,0);
  far[i]=texelFetch(depth,clamp(ivec2(floor(((vec2(q)+.5)/hs+.5*shake.xy)*ds)),ivec2(0),ivec2(ds)-1),0).r;
  near[i]=(o.x==1?f.x:1.-f.x)*(o.y==1?f.y:1.-f.y)+.004;
 }
 vec4 sum=vec4(0.);
 for(int j=0;j<4;j++){
  ivec2 o=ivec2(j&1,j>>1);float z=texelFetch(depth,clamp(k+o,ivec2(0),ivec2(ds)-1),0).r,all_=0.;vec4 one=vec4(0.);
  for(int i=0;i<4;i++){float w=near[i]/(.0006+abs(far[i]-z));one+=light[i]*w;all_+=w;}
  sum+=one/all_*(o.x==1?e.x:1.-e.x)*(o.y==1?e.y:1.-e.y);
 }
 frag=sum;
}`;
// Hot air round and behind each stream: how far the lens looks past what is there.
const hazeFragment=jetRay+`
uniform highp sampler3D curls;
void main(){
 vec4 m=J(0),z=J(3),b=J(4),o4=J(5);int f=int(J(2).w);vec4 g2=G(f,2),g3=G(f,3);float R=max(m.w,.38),seed=J(1).w;d=normalize(to-from);eye_=from;
 float L=z.w*(1.+jetAir.w);
 vec2 t;if(!through(b.z,b.w+.06*jetAir.w+length(b.xy)*z.w,0.,L,t))discard;seen();
 // Two looks into it, near and far, so that a view along the stream swims in depth. Hot air boils in lumps that get larger downstream.
 vec2 sum=vec2(0.);
 for(int i=0;i<2;i++){
  float far=mix(t.x,min(t.y,t.x+30.),i==0?.3:.75);vec3 p=eye_+d*far;float s=max(p.z,0.),h=s/L,r=length(p.xy-b.xy*s*s)/(R*1.2+.085*s);
  float k=exp(-r*r*1.4)*(1.-smoothstep(.35,1.,h))*smoothstep(-.2,.35,s)*open_(far)*smoothstep(1.5,8.,far),size=R*(2.4+.40*s);
  // The lumps grow on their way, so the way is measured on a scale that grows too. What it has run must not be divided by their size.
  vec3 u=vec3(p.xy/size,log(size/R)*.75/R-g2.y*.045/R)+seed;vec4 n=textureLod(curls,u,1.),e=textureLod(curls,u*2.6+.4,1.);
  sum+=vec2(n.b-.5+.6*(e.b-.5),n.a-.5+.6*(e.a-.5))*k*(1.+.05*s)/max(far,2.);
 }
 // Metres sideways at the stream, as a part of the picture's height.
 frag=vec4(sum*(.45+.55*g3.z+.7*g3.w+1.5*G(f,7).w)*(1.-G(f,0).w)*.13/lens.x*lens.z,0.,0.);
}`;
export const jetJobs=()=>({
 jetCells:{vertex:flatHead,fragment:cellsFragment},jetFlow:{vertex:flatHead,fragment:flowFragment},
 jet:{vertex:common+jetVertex,fragment:common+jetFragment},jetLay:{vertex:flatHead,fragment:layFragment},jetHaze:{vertex:common+jetVertex,fragment:common+hazeFragment}});

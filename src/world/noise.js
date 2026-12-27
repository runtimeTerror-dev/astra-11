// The noise all land is made of, on the processor and with the same numbers in a shader.
import {wrap} from '../base/maths.js';
import {HOME,RP} from '../base/planet.js';
import {clamp} from '../page/observatory.js';

// Noise octaves. The turn and scale of each are fixed. Its phase at a chart
// position is worked out in doubles, so the pattern never loses precision.
const octaves=[],octaveAt={};
{
 let turn=.41;
 for(const [name,wave,n] of [['warp',2900,5],['region',9000,3],['carve',430,6],['beds',1900,2],['crag',96,8],['flat',310,8],['sand',540,3],['block',61,3]]){
  octaveAt[name]=octaves.length;
  for(let k=0;k<n;k++){
   const f=2**k*(1+.017*k)/wave,i=octaves.length;turn+=.6435+.11*k;
   octaves.push([f*Math.cos(turn),f*Math.sin(turn),wrap(i*37.719,256),wrap(i*91.373+11,256)]);
  }
 }
}
const PLATE=4096; // texels of the planet's map around one radian
export function anchor(x,z,texel){
 // Everything the generator needs to know about a corner of a window.
 const phase=new Float32Array(octaves.length*4),keep=new Float32Array(octaves.length*4);
 octaves.forEach(([a,b,ox,oz],i)=>{
  phase[4*i]=wrap(a*x-b*z+ox,256);phase[4*i+1]=wrap(b*x+a*z+oz,256);phase[4*i+2]=a;phase[4*i+3]=b;
  // Detail finer than the samples can carry fades out before it aliases.
  keep[4*i]=clamp(-Math.log2(Math.hypot(a,b)*texel)-1,0,1);
 });
 // The planet's map and the country share one grid.
 const lod=clamp(Math.round(Math.log2(texel*PLATE/RP)-.6),0,6),n=PLATE>>lod,u=wrap(HOME[0]+x/RP,1)*n-.5,v=wrap(HOME[1]-z/RP,1)*n-.5;
 return {phase,keep,cell:[Math.floor(u),Math.floor(v),lod,n-1],part:[u-Math.floor(u),v-Math.floor(v),n/RP,-n/RP],home:[x,z],texel:[texel]};
}

// Random numbers with those of the three neighbours beside each, from the page's map of them.
export const lotsShape=`uniform sampler2D rng;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);frag=vec4(texelFetch(rng,p,0).r,texelFetch(rng,(p+ivec2(1,0))&255,0).r,texelFetch(rng,(p+ivec2(0,1))&255,0).r,texelFetch(rng,(p+1)&255,0).r);}`;

// ---- The shape of the land. Slopes travel with heights as (h, dh/dx, dh/dz).
export const landNoise=`
const float TAU=6.2831853,RP=400000.;
uniform sampler2D rng,gas,plates,high,kind;
uniform vec4 phase[${octaves.length}],keep[${octaves.length}];
uniform ivec4 plateCell;uniform vec4 platePart;
uniform vec2 home;uniform float texel;
const int WARP=${octaveAt.warp},REGION=${octaveAt.region},CARVE=${octaveAt.carve},BEDS=${octaveAt.beds},CRAG=${octaveAt.crag},FLAT=${octaveAt.flat},SAND=${octaveAt.sand},BLOCK=${octaveAt.block};
float sq(float a){return a*a;}
float g(float x){return exp(-x*x);}
float sat(float x){return clamp(x,0.,1.);}
float ramp(float a,float b,float x,out float d){float t=clamp((x-a)/(b-a),0.,1.);d=6.*t*(1.-t)/(b-a);return t*t*(3.-2.*t);}
// Phases wrap at 256. Whole multiples of one stay in step with it, others jump.
vec2 at(int k,vec2 q){vec4 o=phase[k];return o.xy+vec2(o.z*q.x-o.w*q.y,o.w*q.x+o.z*q.y);}
vec2 back(int k,vec2 d){vec4 o=phase[k];return vec2(o.z*d.x+o.w*d.y,o.z*d.y-o.w*d.x);}
float rnd(ivec2 c){return texelFetch(rng,c&255,0).r;}
// The number of a place and of those east, south and southeast of it. The map carries its neighbours along (lotsShape): one look instead
// of four, and Direct3D builds the land in two thirds of the time.
vec4 rnds(ivec2 c){return texelFetch(rng,c&255,0);}
// Interpolate in full precision. Eight-bit texture weights leave visible
// steps once a height field is hundreds of metres tall.
float noise2(vec2 p){
 vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec4 r=rnds(ivec2(i));
 return mix(mix(r.x,r.y,f.x),mix(r.z,r.w,f.x),f.y);
}
vec4 stone(vec2 p,float lod){
 vec2 q=p*1024.-.5,i=floor(q),f=q-i;ivec2 a=ivec2(i)&1023,b=(a+1)&1023;
 return mix(mix(texelFetch(gas,a,1),texelFetch(gas,ivec2(b.x,a.y),1),f.x),mix(texelFetch(gas,ivec2(a.x,b.y),1),texelFetch(gas,b,1),f.x),f.y);
}
// Value noise and its slope, per cell.
vec3 swell(vec2 p){
 vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);vec4 r=rnds(ivec2(i));
 float A=r.x,B=r.y,C=r.z,k=A-B-C+r.w;
 return vec3(A+(B-A)*u.x+(C-A)*u.y+k*u.x*u.y-.5,du*(vec2(B-A,C-A)+k*u.yx));
}
// Gradient noise and its slope.
vec3 slopeNoise(vec2 p){
 vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.),du=30.*f*f*(f*(f-2.)+1.);vec4 r=TAU*rnds(ivec2(i)),X=cos(r),Y=sin(r);
 vec2 ga=vec2(X.x,Y.x),gb=vec2(X.y,Y.y),gc=vec2(X.z,Y.z),gd=vec2(X.w,Y.w);
 float A=dot(ga,f),B=dot(gb,f-vec2(1.,0.)),C=dot(gc,f-vec2(0.,1.)),D=dot(gd,f-1.),k=A-B-C+D;
 return vec3(A+(B-A)*u.x+(C-A)*u.y+k*u.x*u.y,ga+u.x*(gb-ga)+u.y*(gc-ga)+u.x*u.y*(ga-gb-gc+gd)+du*(vec2(B-A,C-A)+k*u.yx));
}
float fbm(int k,vec2 q,int n){float h=0.,a=.5;for(int i=0;i<n;i++){h+=a*keep[k+i].x*(noise2(at(k+i,q))-.5);a*=.5;}return h;}
// Two at once. Swap the noise's own axes, never the offset from the corner.
vec2 fbm2(int k,vec2 q,int n){vec2 h=vec2(0.);float a=.5;for(int i=0;i<n;i++){vec2 p=at(k+i,q);h+=a*keep[k+i].x*(vec2(noise2(p),noise2(p.yx+vec2(91.3,37.7)))-.5);a*=i<1?.74:.5;}return h;}
// The country through a cubic spline: height, slope east and north, and how it
// bends, which tells a crest from a valley. bend is how much, whatever way. The
// sum alone is zero on rings around saddles. The planet's map comes with it.
// shore: the land's height and the sea bed's, each as if the other were not
// there, and how much of the surroundings is dry.
vec4 lay(vec2 q,out vec4 map,out vec4 sort,out vec3 shore,out float bend){
 vec2 t=platePart.xy+q*platePart.zw,i=floor(t),f=t-i;ivec2 c=plateCell.xy+ivec2(i);
 vec2 e=1.-f;
 vec2 w0=e*e*e/6.,w3=f*f*f/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w2=1.-w0-w1-w3;
 vec2 d0=-.5*e*e,d3=.5*f*f,d1=-2.*f+1.5*f*f,d2=-d0-d1-d3;
 vec4 wx=vec4(w0.x,w1.x,w2.x,w3.x),wy=vec4(w0.y,w1.y,w2.y,w3.y),dx=vec4(d0.x,d1.x,d2.x,d3.x),dy=vec4(d0.y,d1.y,d2.y,d3.y);
 #define H(x,y) texelFetch(high,(c+ivec2(x,y))&plateCell.w,plateCell.z).r
 #define ROW(y) vec4(H(-1,y),H(0,y),H(1,y),H(2,y))
 mat4 m=mat4(ROW(-1),ROW(0),ROW(1),ROW(2));vec4 r=wx*m,s=m*wy;
 #define DRY(k) vec4(greaterThanEqual(m[k],vec4(0.)))
 mat4 d=mat4(DRY(0),DRY(1),DRY(2),DRY(3));float dry=dot(wx*d,wy),up=dot(wx*matrixCompMult(m,d),wy),all=dot(r,wy);
 shore=vec3(up/max(dry,1.e-3),(all-up)/max(1.-dry,1.e-3),dry);
 // The same spline for the map, by way of four taps between its texels.
 float n=float(plateCell.w+1),lod=float(plateCell.z);vec2 mid=vec2(c)+.5,s1=w2+w3,s0=1.-s1,a=(mid-1.+w1/s0)/n,b=(mid+1.+w3/s1)/n;
 map=mix(mix(textureLod(plates,a,lod),textureLod(plates,vec2(b.x,a.y),lod),s1.x),mix(textureLod(plates,vec2(a.x,b.y),lod),textureLod(plates,b,lod),s1.x),s1.y);
 sort=textureLod(kind,(mid+f)/n,max(0.,lod-1.));
 // The bend is eased from cell to cell, or its corners would show as creases.
 f=f*f*(3.-2.*f);vec3 b2=vec3(mix(s.x-2.*s.y+s.z,s.y-2.*s.z+s.w,f.x),mix(r.x-2.*r.y+r.z,r.y-2.*r.z+r.w,f.y),dot(dx,m*dy)*1.4142);
 bend=length(b2)*platePart.z*platePart.z;
 return vec4(all,dot(dx,s),dot(r,dy),b2.x+b2.y)*vec4(1.,platePart.zw,platePart.z*platePart.z);
}
// Water runs straight down whatever slope it finds. Stripes lie along that
// slope, blended between jittered cells, so furrows meet and part.
vec2 furrow(vec2 p,vec2 down){
 vec2 i=floor(p),f=p-i,side=vec2(-down.y,down.x)*4.6,sum=vec2(0.);ivec2 c=ivec2(i);float all=0.;
 for(int y=-1;y<=2;y++)for(int x=-1;x<=2;x++){
  ivec2 o=c+ivec2(x,y);
  vec2 v=f-vec2(x,y)-.5*(vec2(rnd(o),rnd(o.yx+ivec2(71,29)))-.5);
  float w=max(0.,exp(-2.*dot(v,v))-.0111),t=dot(v,side);
  sum+=w*vec2(cos(t),sin(t));all+=w;
 }
 sum/=all;return sum/max(.55,length(sum));
}
// Each octave cuts along the slope left by the one before, so valleys branch.
// crest runs from -1 in a valley to 1 on a ridge. broad is the slope that all
// spacings agree on. bend: how the ground curves. Along a crest or a stream the
// way down swings round within a few steps and would wind the furrows into fine
// loops. Nothing here may have corners. Each would be a line drawn with a pen.
vec3 carve(vec3 h,vec2 lie,vec2 q,float bend,float depth,float first,float fade,out float crest,out vec2 broad){
 float hold=smoothstep(.07,.45,length(lie)),gain=first,curl=0.;vec2 fall=lie;crest=0.;broad=lie;
 for(int i=0;i<6;i++){
  float k=keep[CARVE+i].x;if(k<=0.)break;
  vec4 o=phase[CARVE+i];float cell=1./length(o.zw);
  vec2 down=normalize(fall+1.e-5),turned=vec2(o.z*down.x-o.w*down.y,o.w*down.x+o.z*down.y)*cell;
  vec2 n=furrow(at(CARVE+i,q),turned);
  float free=1./(1.+sq(.42*cell*(bend+curl)/(length(fall)+.02))),held=hold*free;
  // Slope across the stripes, back in metres.
  vec2 side=back(CARVE+i,vec2(-turned.y,turned.x)*4.6);
  // The steeper it already is, the less it is cut.
  float A=depth*cell*gain/(1.+.22*dot(fall,fall));
  // Ridges stay sharp where a pass has no hold. Valley floors fill in.
  vec3 cut=mix(vec3(crest*(.27+.15*crest),0.,0.),vec3(n.x,side*-n.y),held);
  h+=cut*A*k;if(i<2)broad=h.yz;fall-=n.y*2.7/sqrt(1.+sq(2.6*n.y))*side*A*.9*held*(2.-held);
  curl+=.6*A*k*held*dot(side,side)*n.x*n.x;crest=mix(crest,mix(crest,n.x,held),k);hold*=(1.6-.6*hold)*mix(1.,smoothstep(.17,.7,abs(n.y)),k*free);gain=i==0?fade:gain*fade;
 }
 return h;
}
// Rounded swells for open ground. The finer ones ride on the higher places.
// The first two alone come back as well.
vec2 rolling(int k,vec2 q,int n){
 float h=0.,a=.5,low=0.;
 for(int i=0;i<n;i++){if(keep[k+i].x<=0.)break;h+=a*keep[k+i].x*slopeNoise(at(k+i,q)).x*(1.+1.2*h);a*=.52;if(i<2)low=h;}
 return vec2(low,h);
}
// Hard rock parts along joints. Each block shows a face with a tilt of its own.
float blocks(vec2 p){
 vec2 i=floor(p),f=p-i;ivec2 c=ivec2(i);float h=0.,all=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 o=c+ivec2(x,y);float a=rnd(o),b=rnd(o.yx+ivec2(53,17));
  vec2 v=f-vec2(x,y)-.5-.8*(vec2(a,b)-.5);float w=exp(-15.*dot(v,v));
  h+=w*(.6*rnd(o+ivec2(29,83))-.3+dot(v,vec2(fract(a*9.),fract(b*9.))-.5)*1.5);all+=w;
 }
 return h/(all+1.e-6);
}
// Fins of rock run down from a crest, one to a cell, no two equally high.
// Before the sky they stand as needles. big, small, fine: metres, for five sizes.
float fins(vec2 q,vec2 w,vec2 down,float big,float small,float fine){
 float all=0.,l=length(down);
 for(int n=0;n<5;n++){
  int k=CRAG+1+n;if(keep[k].x<=0.)break;
  vec2 p=at(k,n<1?q+w:q),i=floor(p),f=p-i;ivec2 c=ivec2(i);vec4 o=phase[k];float h=0.;
  vec2 side=vec2(-o.w*down.x-o.z*down.y,o.z*down.x-o.w*down.y)/(length(o.zw)*l+1.e-6);
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   ivec2 e=c+ivec2(x,y);vec2 v=f-vec2(x,y)-.5-.8*(vec2(rnd(e+ivec2(9,5)),rnd(e.yx+ivec2(5,63)))-.5);
   v+=side*dot(v,side)*1.4*smoothstep(.2,.9,l);
   h=max(h,(.2+.8*sq(rnd(e+ivec2(43,13))))*sq(max(0.,1.-1.15*length(v))));
  }
  all+=(n<1?big:n<2?small:n<3?.53*small:n<4?fine:.45*fine)*(h-.12)*keep[k].x;
 }
 return all;
}
vec2 ridged(int k,vec2 q,int n){
 float h=0.,a=.5,w=1.,low=0.;
 for(int i=0;i<n;i++){
  float v=1.-min(1.,abs(slopeNoise(at(k+i,q)).x)*2.1);v*=v*w;w=sat(v*2.1);
  h+=mix(.33*w,v,keep[k+i].x)*a;a*=.5;if(i<1)low=h;
 }
 return vec2(low+.16*sat(low*4.),h);
}
`;

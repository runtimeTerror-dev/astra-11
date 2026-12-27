// What every flight shader knows. World axes: x east, y up at the camera,
// z north. Depth is logarithmic, from a hand's width to beyond the horizon.
import {seaShape} from '../sea/waves.glsl.js';

export const NEAR=.12,DEPTHS=1/Math.log2(8e6/NEAR);
export const flightCommon=`
const float RP=400000.,pi=3.14159265,NEAR=${NEAR},DEPTHS=${DEPTHS.toFixed(9)};
uniform vec4 eye;  // camera on the chart, folded to +-4096 m; y altitude; w clock
uniform vec4 home; // xz camera on the chart in metres; y 0..1 blend to space; w frame
uniform vec4 lens; // tangent per pixel, 1/width, 1/height, blend to space
uniform mat4 viewProj;uniform mat3 aim;
uniform vec3 holeF,holeR,holeU,sunDir;
uniform float mirror;
float sat(float x){return clamp(x,0.,1.);}
float g(float x){return exp(-x*x);}
mat2 rot(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
// Evenly spread noise that moves on every frame, for the resolve to average.
float white(vec2 p){p=floor(p)+5.588238*mod(home.w,64.);return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
// A chart position relative to the camera, wrapped over the planet.
vec3 bent(vec3 q){
 // sin and atan are only good to some 1e-7 on a GPU. Times RP that is a hand's
 // width, so small angles take the first terms of their series instead.
 float r=length(q.xz),a=r/RP,h=q.y+eye.y,s=a<.02?.5*a:sin(.5*a);
 return vec3(q.x,0.,q.z)*((1.+h/RP)*(a<.02?1.-a*a/6.:sin(a)/a))+vec3(0.,q.y-2.*(RP+h)*s*s,0.);
}
// And back again: chart offset in xz, altitude in y.
vec3 unbent(vec3 p){
 float l=length(p.xz),y=p.y+eye.y,r=length(vec2(l,RP+y));
 float h=(l*l+y*y+2.*RP*y)/(r+RP);
 float t=l/(RP+y);return vec3(p.xz*(t<.02?(1.-t*t/3.)*RP/(RP+y):atan(l,RP+y)*RP/l),h).xzy;
}
// Local up where a chart offset touches the planet.
vec3 upAt(vec2 q){float r=length(q),a=r/RP;return vec3(q*(sin(a)/max(r,1.)),cos(a)).xzy;}
// Distance along a ray to the shell at altitude h. Negative when it misses.
float shell(vec3 d,float h){
 float b=d.y*(RP+eye.y),c=(eye.y-h)*(2.*RP+eye.y+h),k=b*b-c;
 // From space the two terms are huge and nearly equal. Miss distance is exact.
 if(eye.y>RP){float s=(RP+eye.y)*length(d.xz);k=(RP+h-s)*(RP+h+s);}
 if(k<0.)return -1.;
 k=sqrt(k);
 return c>0.?(b<0.?c/(k-b):-1.):k-b;
}
// Height at which the sea shows the image of a place D away and h high to an eye
// e high. On a flat sea that is -h, on a round one the image is shorter. x is
// how far along the ray comes off the water: equal angles make a cubic.
float imageOf(float e,float D,float h){
 if(h<=0.)return -h;
 float c=D*D/(2.*RP),p=h+e+.5*c,q=.5*(e-h),y=q/p;
 for(int i=0;i<4;i++)y=(q-4.*c*y*y*y)/(p-6.*c*y*y);
 float x=y+.5;
 return (x-1.)*(h+e+c*(x*(3.-2.*x)-2.));
}
float depthOf(float w){return log2(max(w,NEAR)/NEAR)*DEPTHS;}
float reachOf(float z){return NEAR*exp2(z/DEPTHS);}
vec3 sight(vec2 st){return aim*vec3(st*2.-1.,1.);}
// Clip position with the same logarithmic depth. Nearer than NEAR it goes on as a straight line, so that what reaches from the picture
// to behind the lens is cut at the lens and not long before it.
vec4 onScreen(vec3 rel){
 vec4 c=viewProj*vec4(rel,1.);
 c.z=c.w>NEAR?(2.*log2(c.w/NEAR)*DEPTHS-1.)*c.w:2.88539*DEPTHS*(c.w-NEAR)-c.w;
 return c;
}
`+seaShape;
export const flightHead='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;precision highp sampler3D;\n';
export const flatHead=`#version 300 es
out vec2 uv;
void main(){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}`;
// The same, or in squares, each of which looks up whether it shows what is asked for, see render/tiles.js.
export const tileHead=`#version 300 es
precision highp float;precision highp int;
uniform highp sampler2D tileMap;
uniform vec4 tileHow; // a square as a share of the picture, squares in a row or 0 for the whole picture at once, what is asked for, below zero for those that have none of it
out vec2 uv;
void main(){
 int row=int(tileHow.z),n=gl_VertexID/6,k=gl_VertexID%6;
 if(row<1){uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);}
 else{
  ivec2 t=ivec2(n%row,n/row),is=ivec2(texelFetch(tileMap,t,0).rg*255.+.5)&int(abs(tileHow.w));
  bool none=tileHow.w<0.,four=!none&&is.y!=0,on=four?(t.x&3)==0&&(t.y&3)==0:(is.x!=0)!=none; // sixteen of them in one, drawn by the first
  uv=(vec2(t)+(four?4.:1.)*vec2(k==1||k==2||k==4,k==2||k==4||k==5))*tileHow.xy;gl_Position=on?vec4(uv*2.-1.,0.,1.):vec4(-2.,-2.,0.,1.);
 }
}`;

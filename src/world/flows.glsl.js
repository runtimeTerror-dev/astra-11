// Lava on its way down, written into the windows of the land (flows.js). A run is a ribbon along its path. It lies in the bed that it has found:
// where the ground is lower it fills it, where the ground is a little higher it has melted its way through. Molten in the middle, and on both sides
// a wall of rubble that it has built itself. Whoever asks the land afterwards, picture, light, craft or sound, gets the run.
export const flowVertex=`
layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2; // x and z from the vent, height of its surface, lean to its left;
// half its width, metres along, seconds until the front is there, side; the way it goes, luck, metres left to its end
uniform vec4 put,when; // samples to a metre, where the vent lies in this window, one over its side; seconds since it began, how cold it is, metres to a sample, layer
out vec4 bed,run_;out vec2 at;
void main(){
 float E=(1.8*a1.x+2.5*when.z+5.)*a1.w;at=a0.xy+vec2(-a2.y,a2.x)*E;gl_Position=vec4((at*put.x+put.yz)*put.w*2.-1.,0.,1.);
 bed=vec4(a0.zw,a1.x,E);run_=vec4(a1.yz,a2.zw);
}`;
export const flowFragment=`
in vec4 bed,run_;in vec2 at;layout(location=0) out vec4 frag;
uniform highp sampler2DArray height,soil;uniform vec4 put,when;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float vn(vec2 p){vec2 i=floor(p),f=p-i;i=mod(i,512.);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}
void main(){
 ivec3 p=ivec3(gl_FragCoord.xy,int(when.w));float H=texelFetch(height,p,0).r,cell=when.z;vec4 o=texelFetch(soil,p,0);
 float x=bed.w,s=run_.x,n1=vn(at/71.),n2=vn(at/23.+9.),n3=vn(at/7.3+31.),n4=cell<1.2?vn(at/2.6+57.):.5;
 // Its toe is a tongue, and it takes a while until as much lies there as will.
 float e0=abs(x)/max(bed.z,1.),age=when.x-run_.y-7.*n1-9.*e0*e0,grown=smoothstep(0.,18.,age);
 float real=bed.z*(.60+.36*n1+.18*n2+.08*n3)*mix(.6,1.,grown)*smoothstep(-40.,160.,s),W=max(real,.62*cell),e=abs(x)/W,thin=smoothstep(.25,1.,cell/max(W,1.));
 frag=vec4(0.);gl_FragDepth=.995;
 if(age>0.&&(e<1.5||thin>0.&&abs(x)<W+1.5*cell)){
  float core=mix(1.03,.76,smoothstep(8.,50.,age))+.10*(n2-.5),lava=bed.x+bed.y*x-(1.-grown)*2.6;
  // The walls beside it are heaps of cinders, two metres high and rough; outside they fall down to where the ground is.
  float wall=smoothstep(core-.04,core+.10,e)*(1.+1.9*n2*n3+.9*(n4-.5))*grown,S=lava+wall*min(1.7,.10*W)-smoothstep(1.02,1.5,e)*(5.+.16*W),cut=mix(S,max(H,S),smoothstep(.5,.85,e+.25*(n2-.5)));
  // Rock that stands higher than that stays, an island in the stream.
  if(H-lava<18.&&(e<1.06||cut>H+.01||thin>.5)){
   float r=clamp(.80+(core-e)*W/max(cell*1.2,2.2)*.12,0.,1.);
   // Seen from so far that it is thinner than a sample it has as much light as it has share.
   // And it says how far it is to its bank, over more than one sample to both sides: then the bank is a line between them and no stair.
   r=mix(r,clamp(.62+.42*(W*core-abs(x))/cell,0.,.70+.20*sat(W*core/cell)),thin);
   // The farther it has come the more of it lies under crust. From afar that must not cut it into pieces.
   r-=(.17*smoothstep(900.,5200.,s)*sat(2.*(.62*n1+.5*n2)-.25)+.05*n3)*mix(1.,.3,thin);r-=1.1*when.y;
   float bare=max(smoothstep(1.45,1.2,e+.3*(n3-.5)),step(.5,thin));r=e<core+.06||thin>.5?r:0.;
   // A grain of ice in its soil says that it is a stream and no field: lava.glsl.js lets it glow from afar.
   vec4 q=floor(clamp(mix(o,r>.3||thin<.5?vec4(r,1.,0.,.024):vec4(max(o.r,r),o.gb,.024),bare),0.,1.)*255.+.5);
   frag=vec4(cut,q.r*256.+q.g,q.b*256.+q.a,1.);gl_FragDepth=.02+.9*min(1.,e/1.5);
  }
 }
}`;
// From the draft into the window, where there is anything.
export const flowSetShape=`
uniform highp sampler2D both;layout(location=1) out vec4 soil;
void main(){
 vec4 v=texelFetch(both,ivec2(gl_FragCoord.xy),0);if(v.w<.5)discard;
 frag=vec4(v.x,0.,0.,1.);soil=vec4(floor(v.y/256.),mod(v.y,256.),floor(v.z/256.),mod(v.z,256.))/255.;
}`;
// Its light from afar, for world/lava.glsl.js. No crack of it is seen any more, but rafts of its skin are: drawn out along the slope they ride down
// on it, close together at its rims, and between them and in its middle it lies bare. u: the place in tiles of 47 m, e: how the ground lies, fp: metres to a
// pixel, r: how far it is molten.
export const streamShape=`
vec3 streamLight(vec2 u,vec2 e,float fp,float r){
 float fall=length(e),go=(3.+14.*min(fall,.6))*10./47.,t=eye.w/10.,a=fract(t),b=fract(t+.5),w=1.-abs(2.*a-1.),lod=max(5.2,log2(fp*22.)),n=0.;vec2 d=-e/max(fall,.03),A=u-d*go*(a-.5)+floor(t)*vec2(.37,.71),B=u-d*go*(b-.5)+floor(t+.5)*vec2(.53,.29)+.4;
 for(int i=0;i<6;i++){vec2 o=d*(float(i)-2.5)*.078;n+=mix(textureLod(tears,B+o,lod).b,textureLod(tears,A+o,lod).b,w);}
 n=1.25*(n/6.-.5)*inversesqrt(w*w+(1.-w)*(1.-w))+.30*(textureLod(tears,.21*u+.3,lod-2.2).b-.5)+.17*(1.-smoothstep(.76,.97,r))*smoothstep(5.,1.2,fp)-.03;
 return lightOf(clamp(.80-2.2*n,.07,1.3)*mix(1.,.38,smoothstep(-.01,.06,n)));
}
`;

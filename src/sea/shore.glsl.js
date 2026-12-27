// Waves that feel the ground. Out of the depth around the lens comes, for each of two trains of waves, when its crests reach every
// place, how high they are there and where they break. That is worked out once for a window of four kilometres (sea/shore.js). From
// then on a crest is a number, and what it does at a place is a matter of the clock: once a frame it is drawn into the same maps as
// the wake of the craft (sea/wash.glsl.js), so whoever reads those has both.
import {G} from './push.js';

// cells of so many metres; the window moves in steps; seconds between two crests, whole numbers of them in the 4096 s of the clock;
// metres from trough to crest far out
export const COAST={cells:512,cell:8,step:512,crests:[390,683],high:[1.9,.85],patch:230,least:.35};
const SPAN=COAST.cells*COAST.cell,T=COAST.crests.map(n=>4096/n),f1=x=>x.toFixed(1),f6=x=>x.toFixed(6);
// x: depth, less than 0 is land; y: how much of the floor there is melt; z: how steep the ground is that was drawn, metres to a metre; w: how
// much of the sea is free there, 0 is ice
export const bedShape=common=>common+`
uniform vec4 shoreBox;
void main(){vec2 q=(uv-.5)*${f1(SPAN)}+shoreBox.xy;Q=q;GX=vec2(${f1(COAST.cell)},0.);GY=GX.yx;frag=vec4(-groundIn(q,5.),soilIn(q,5.).r,length(leanIn(q,5.)),smoothstep(.5,.15,coldAt(q,4.5)));}`;
const wave=`
// Two pi over the length of a wave of that rate in water so deep.
float kOf(float w,float h){return w*w/${G}*pow(1.-exp(-pow(w*sqrt(max(h,${COAST.least})/${G}),2.5)),-.4);}
float runOf(float w,float k,float h){float a=2.*k*max(h,${COAST.least});return .5*(1.+a/max(1.e-4,sinh(min(20.,a))))*w/k;} // speed of its energy
`;
// One round of the solver. x: the way of the crest in radians, y: energy that flows through a metre of it, z: how much of it is broken,
// w: how much of its way goes east or west, 2 on land
export const frontShape=wave+`
uniform sampler2D was,bed,coarse;uniform vec4 at; // cells, metres to a cell, 1 the first round, 1 something coarser is there
uniform vec4 way; // unit vector of the way, rate, high
vec4 N(ivec2 p){int n=int(at.x);return p.x<0||p.y<0||p.x>=n||p.y>=n?vec4(1.e5,0.,0.,0.):texelFetch(was,p,0);}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);int n=int(at.x);float cell=at.y,w=way.z,k0=w*w/${G};vec2 q=(gl_FragCoord.xy-.5*at.x)*cell;
 float h=textureLod(bed,uv,log2(cell/${f1(COAST.cell)})).r,free=k0*dot(q,way.xy);
 if(h<=0.){frag=vec4(1.e6,0.,0.,2.);return;}
 float k=kOf(w,h),cg=runOf(w,k,h),out0=.5*w/k0;
 bool rim=c.x==0&&way.x>.01||c.x==n-1&&way.x<-.01||c.y==0&&way.y>.01||c.y==n-1&&way.y<-.01;
 if(rim||h>40.&&at.z>.5){frag=vec4(free,out0,0.,abs(way.x));return;}
 if(at.z>.5){vec4 o=texture(coarse,uv);frag=at.w>.5&&o.x<5.e5?vec4(o.xyz,min(o.w,1.)):vec4(1.e5,0.,0.,0.);return;}
 vec4 l=N(c-ivec2(1,0)),r=N(c+ivec2(1,0)),d=N(c-ivec2(0,1)),u=N(c+ivec2(0,1)),X=l.x<r.x?l:r,Y=d.x<u.x?d:u;float f=k*cell,e=X.x-Y.x;
 float p=abs(e)>=f?min(X.x,Y.x)+f:.5*(X.x+Y.x+sqrt(2.*f*f-e*e));if(h>40.)p=min(p,free);
 // What flows in through the two sides that the wave comes from flows out through the other two, less what breaks. So it thins out
 // where the wave fans out behind a cape and gathers where a shallow bends it together.
 vec2 g=vec2(max(0.,p-X.x),max(0.,p-Y.x));g/=length(g)+1.e-6;float all_=g.x+g.y+1.e-6;
 float flux=min(((g.x>1.e-4?X.w*X.y:0.)+(g.y>1.e-4?sqrt(max(0.,1.-Y.w*Y.w))*Y.y:0.))/all_,5.*out0);
 // The sea never comes from one side alone: a little of it gets round every cape, the less the longer the way round.
 flux=max(flux,.10*out0*pow(1.+.08*max(0.,p-free),-1.5));
 float H=way.w*sqrt(flux/cg),lost=0.,broken=(g.x*X.z+g.y*Y.z)/all_*exp(-cell/60.);
 // The highest of a set break where the mean of them would still pass, and go on as a roller.
 if(H>.62*h){float calm=.50*h/way.w;calm*=calm*cg;lost=clamp((flux-calm)*(1.-exp(-.20*cell/max(h,.4))),0.,flux);flux-=lost;broken=max(broken,1.);}
 frag=vec4(p,flux,broken,g.x);
}`;
// Land takes over what its neighbours in the water have, so that the last crest also runs up the rock. Slower, as it does.
export const ashoreShape=`
uniform sampler2D was;uniform vec4 at;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);frag=texelFetch(was,c,0);if(frag.x<5.e5)return;
 float best=9.e5;vec3 sum=vec3(0.);float n=0.;
 for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ivec2 p=c+ivec2(i,j);if(p.x<0||p.y<0||p.x>=${COAST.cells}||p.y>=${COAST.cells})continue;vec4 a=texelFetch(was,p,0);if(a.x>5.e5)continue;float far=length(vec2(i,j)),k=1./far;best=min(best,a.x+far*at.x);sum+=vec3(a.yz,1.)*k;}
 if(best<8.e5)frag=vec4(best,sum.xy/sum.z,2.);
}`;
// The nearest rock of every place, in cells, found by asking neighbours farther and nearer: 32 cells away, 16, 8 and so on. w: 1 if there is any.
export const nearShape=`
uniform sampler2D was,bed;uniform vec4 at; // cells to the neighbours that are asked, 1 the first round
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);if(at.y>.5){frag=texelFetch(bed,c,0).r<=0.?vec4(gl_FragCoord.xy,0.,1.):vec4(0.);return;}
 vec4 best=texelFetch(was,c,0);float far=best.w>.5?distance(best.xy,gl_FragCoord.xy):1.e5;
 for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ivec2 p=c+ivec2(i,j)*int(at.x);if(p.x<0||p.y<0||p.x>=${COAST.cells}||p.y>=${COAST.cells})continue;vec4 a=texelFetch(was,p,0);if(a.w<.5)continue;float d=distance(a.xy,gl_FragCoord.xy);if(d<far){far=d;best=a;}}
 frag=best;
}`;
// Where foam ends up. On cells twice as wide: first how fast the skin of the water goes there and how much foam is made, then, round by
// round, how it is carried on. Nothing flows into the rock, so it gathers in the bays, and in a minute or two it is gone.
export const FOAMS=COAST.cells/2;
export const driftShape=wave+`
uniform sampler2D was,bed;uniform vec4 way,wind;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy)*2;vec4 b=texelFetch(bed,c,0),a=texelFetch(was,c,0);if(b.r<=0.||a.x>5.e5||min(min(c.x,c.y),${COAST.cells}-max(c.x,c.y))<5){frag=vec4(0.,0.,0.,-1.);return;}
 vec4 l=texelFetch(was,c-ivec2(min(2,c.x),0),0),r=texelFetch(was,c+ivec2(2,0),0),d=texelFetch(was,c-ivec2(0,min(2,c.y)),0),u=texelFetch(was,c+ivec2(0,2),0);
 bool X=l.x<5.e5&&r.x<5.e5&&c.x>1&&c.x<${COAST.cells-2},Y=d.x<5.e5&&u.x<5.e5&&c.y>1&&c.y<${COAST.cells-2};vec2 n=vec2(X?r.x-l.x:0.,Y?u.x-d.x:0.);n/=length(n)+1.e-5;
 float H=way.w*sqrt(max(0.,a.y)/runOf(way.z,kOf(way.z,b.r),b.r)),rock=min(min(texelFetch(bed,c+ivec2(2,0),0).r,texelFetch(bed,c-ivec2(min(2,c.x),0),0).r),min(texelFetch(bed,c+ivec2(0,2),0).r,texelFetch(bed,c-ivec2(0,min(2,c.y)),0).r))<=0.?1.:0.;
 frag=vec4(0.,n*(.08+.50*a.z*min(1.5,H))+wind.xy,(a.z*.9+.45*rock)*min(1.6,H)*b.a);
}`;
export const gatherShape=`
uniform sampler2D was;uniform vec4 at; // seconds a round over metres a cell, what is left after a round, seconds a round
vec4 N(ivec2 p){return p.x<0||p.y<0||p.x>=${COAST.cells/2}||p.y>=${COAST.cells/2}?vec4(0.):texelFetch(was,p,0);}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);vec4 m=texelFetch(was,c,0);frag=m;if(m.w<0.)return;
 vec4 l=N(c-ivec2(1,0)),r=N(c+ivec2(1,0)),d=N(c-ivec2(0,1)),u=N(c+ivec2(0,1));
 vec4 v=.5*vec4(l.y+m.y,m.y+r.y,d.z+m.z,m.z+u.z)*vec4(greaterThanEqual(vec4(l.w,r.w,d.w,u.w),vec4(0.)));
 float in_=max(v.x,0.)*l.x+max(-v.y,0.)*r.x+max(v.z,0.)*d.x+max(-v.w,0.)*u.x,out_=max(-v.x,0.)+max(v.y,0.)+max(-v.z,0.)+max(v.w,0.);
 frag.x=(m.x+at.x*(in_-out_*m.x))*at.y+m.w*at.z;
}`;
// For reading. Two pictures of numbers that must be exact, one for each train: turns of its crests from the chart's own zero, metres from
// trough to crest, two pi over its length, how much of it is broken. Then two that need not be: depth, how steep the ground is, metres to the nearest rock,
// how much old foam there is; and how much of a wave that rock throws back, how many turns such a wave is behind the one that comes, and
// the unit vector of the way of the first train.
const fold=`uniform sampler2D was,bed;uniform vec4 way,from; // from: turns between the chart's own zero and the window's
vec4 A(sampler2D t,ivec2 p){return texelFetch(t,clamp(p,ivec2(0),ivec2(${COAST.cells-1})),0);}
float mild(sampler2D t,ivec2 c,int i){float s=0.,n=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec4 a=A(t,c+ivec2(x,y));if(a.x>5.e5)continue;float k=(x==0?2.:1.)*(y==0?2.:1.);s+=k*a[i];n+=k;}return n>0.?s/n:0.;}
`;
export const foldShape=wave+fold+`
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=A(was,c);vec2 b=texelFetch(bed,c,0).ra;float h=max(b.x,${COAST.least}),k=kOf(way.z,h);
 frag=a.x>5.e5?vec4(0.,0.,k,0.):vec4(a.x*.15915494+from.x,way.w*min(2.3,sqrt(max(0.,mild(was,c,1))/runOf(way.z,k,h)))*b.y,k,mild(was,c,2));
}`;
export const lieShape=fold+`
uniform sampler2D near,foam;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);vec4 n=texelFetch(near,c,0),b=texelFetch(bed,c,0);
 frag=vec4(b.x,b.z,n.w<.5?900.:max(0.,distance(n.xy,gl_FragCoord.xy)-.5)*${f1(COAST.cell)},1.-exp(-texture(foam,uv).r*.022));
}`;
export const placeShape=wave+fold+`
uniform sampler2D near;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);vec4 n=texelFetch(near,c,0),b=texelFetch(bed,c,0),a=A(was,c);frag=vec4(0.);if(a.x>5.e5)return;
 vec4 l=A(was,c-ivec2(1,0)),r=A(was,c+ivec2(1,0)),o=A(was,c-ivec2(0,1)),u=A(was,c+ivec2(0,1));vec2 g=vec2(l.x<r.x?a.x-l.x:r.x-a.x,o.x<u.x?a.x-o.x:u.x-a.x);g/=length(g)+1.e-5;frag.zw=g;
 if(n.w<.5)return;vec2 to=n.xy-gl_FragCoord.xy;float d=length(to);to/=max(d,.01);
 // The rock around the nearest place of it, not that place alone, or the sea would fall into sectors.
 float at_=dot(g,to),share=0.;vec2 across=vec2(-to.y,to.x)*max(1.,.16*d);
 for(int i=-2;i<3;i++){vec2 p=n.xy+across*float(i);float rock=0.,front=-A(bed,ivec2(p-to*2.4)).r;for(int j=0;j<4;j++)rock=max(rock,-A(bed,ivec2(p+to*(float(j)*1.4-1.))).r);share+=.2*smoothstep(1.,7.,rock)*smoothstep(-1.8,-8.,front);}
 frag.xy=vec2(share*smoothstep(-.15,.4,at_),2.*max(0.,d-.5)*${f1(COAST.cell)}*kOf(way.z,max(b.r,${COAST.least}))*at_*.15915494);
}`;
// Where the crests strike, one place for every four cells by four: the best of sixteen. x: which of them, and 16 times how far land closes
// in on it from all sides, 0 a cape to 7 a cleft, y: turns, z: height, w: how high the rock behind it stands in metres, 128 times how many
// metres on the way of the wave the rock begins, and that way as a part of a turn behind the point
export const PICK=128;
export const pickShape=common=>common+fold+`
uniform vec4 shoreBox;
void main(){
 ivec2 o=ivec2(gl_FragCoord.xy)*4;float best=0.;frag=vec4(-1.,0.,0.,0.);
 for(int j=0;j<4;j++)for(int i=0;i<4;i++){
  ivec2 c=o+ivec2(i,j);vec4 a=A(was,c);vec2 b=texelFetch(bed,c,0).ra;if(a.w>1.5||a.x>5.e5||b.x<=0.)continue;
  float xl=texelFetch(bed,max(c-ivec2(1,0),0),0).r,xr=texelFetch(bed,min(c+ivec2(1,0),${COAST.cells-1}),0).r,yl=texelFetch(bed,max(c-ivec2(0,1),0),0).r,yr=texelFetch(bed,min(c+ivec2(0,1),${COAST.cells-1}),0).r;
  // Rock right behind it, or the line where it begins to break.
  float low=min(min(xl,xr),min(yl,yr)),k=way.w*b.y*sqrt(max(0.,a.y)),worth=low<0.?1.+.2*min(5.,-low)+.1*k:a.z>.92?.5+.05*k:0.;
  if(worth<=best)continue;best=worth;
  vec4 l=A(was,c-ivec2(1,0)),r=A(was,c+ivec2(1,0)),d=A(was,c-ivec2(0,1)),u=A(was,c+ivec2(0,1));vec2 g=vec2(l.x<r.x?a.x-l.x:r.x-a.x,d.x<u.x?a.x-d.x:u.x-a.x);
  float w=way.z*way.z/${G}*pow(1.-exp(-pow(way.z*sqrt(max(b.x,${COAST.least})/${G}),2.5)),-.4),e=2.*w*max(b.x,.35),cg=.5*(1.+e/max(1.e-4,sinh(min(20.,e))))*way.z/w,shut=0.;
  for(int m=0;m<12;m++){float t=float(m)*.5235988;shut+=texelFetch(bed,clamp(c+ivec2(floor(vec2(cos(t),sin(t))*3.2+.5)),ivec2(0),ivec2(${COAST.cells-1})),0).r<=0.?1.:0.;}
  // The cells are eight metres wide. Where the rock begins is asked of the ground itself.
  vec2 go=g/(length(g)+1.e-5),q0=(vec2(c)+.5-${f1(COAST.cells/2)})*${f1(COAST.cell)}+shoreBox.xy;float edge=min(31.,floor(b.x*2.));if(low<0.){edge=14.;for(int m=0;m<15;m++)if(groundIn(q0+go*float(m),shoreBox.z)>.1){edge=float(m);break;}}
  frag=vec4(float(i+4*j)+16.*floor(shut*.6),a.x*.15915494,way.w*b.y*min(2.3,sqrt(max(0.,a.y)/cg)),floor(clamp(-low,0.,90.))+128.*edge+.999*fract(atan(g.x,g.y)*.15915494+1.));
 }
}`;

// ---- One picture of it. The same sums stand in sea/shore.js for whoever listens.
const setText=`
uniform sampler2DArray crests,coast;uniform vec4 shoreHow,shoreSeed; // middle of the window from the eye, how much of it is there; the middle in patches of ${COAST.patch} m, modulo 1024, and the crests between the chart's zero and the window's
uniform float clock;
float sat(float x){return clamp(x,0.,1.);}
const vec4 SEASON=vec4(${COAST.crests.map(n=>f6(n/4096)).join()},${COAST.crests.map(f1).join()}); // crests a second, crests until the clock starts over
float dice3(ivec2 c,int n){uvec3 v=uvec3(uint(c.x&1023),uint(c.y&1023),uint(n));v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;return float(v.x>>8u)/16777216.;}
// How high one crest is at a place, 1 in the mean. They come in sets, and none is equally high along its length.
float setOf(vec2 p,float id,int l){
 vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);float all_=l==0?SEASON.z:SEASON.w,n=mod(id+(l==0?shoreSeed.z:shoreSeed.w),all_);int N=int(n+.5)+1024*l;ivec2 c=ivec2(i);
 float a=mix(mix(dice3(c,N),dice3(c+ivec2(1,0),N),f.x),mix(dice3(c+ivec2(0,1),N),dice3(c+1,N),f.x),f.y),t=6.2831853*n/all_;
 float set=l==0?.5+.34*sin(t*53.)+.16*sin(t*31.+1.7):.5+.3*sin(t*97.)+.2*sin(t*61.+.6);
 return .22+.78*smoothstep(.12,.88,a)*(.55+.9*set)+.34*set;
}
// Smooth noise between 0 and 1, one number for every whole step of g.
float lumps(vec2 g,int n){vec2 i=floor(g),f=g-i;f=f*f*(3.-2.*f);ivec2 c=ivec2(i);return mix(mix(dice3(c,n),dice3(c+ivec2(1,0),n),f.x),mix(dice3(c+ivec2(0,1),n),dice3(c+1,n),f.x),f.y);}
// Where the crests of a train are just now, in lengths: whole numbers are crests, and the next one to come is the one below. Neither do
// they come at equal times, nor are they drawn with a ruler.
float turnsOf(float turns,vec2 p,int l){
 float x=turns-clock*(l==0?SEASON.x:SEASON.y),t=6.2831853*(x+(l==0?shoreSeed.z:shoreSeed.w))/(l==0?SEASON.z:SEASON.w);
 return x+(l==0?.11*sin(53.*t+1.)+.05*sin(127.*t):.11*sin(97.*t+2.)+.05*sin(211.*t))+.24*(lumps(p*3.,3000+l)-.5);
}
`;
const slapText=`
// Small waves that slap at every rock, also in the lee, each stretch of it in its own time, never in ice. x: how high the water stands in metres,
// y: how white it is, z: how high it has been, w: seconds since it came.
vec4 slapAt(vec2 p,float free){
 float x=clock*${f6(896/4096)}+3.*lumps(p*7.,5101),n=floor(x),s=x-n,a=(.14+.62*lumps(p*11.,5200+int(mod(n,896.))))*smoothstep(.002,.03,free);
 return vec4(a*smoothstep(0.,.10,s)*(1.-smoothstep(.12,.85,s)),smoothstep(.02,.32,a)*smoothstep(0.,.05,s)*exp(-1.7*s),a,s*${f6(4096/896)});
}
`;
export const surfShape=setText+slapText+`
uniform vec4 box; // the map: its middle from the eye, metres across, metres to a cell
uniform sampler2D gas;
// Foam lies on the water and not on the wave: its pattern keeps its place on the chart while the crests go through it, and only drifts a little.
// x: veins, 0 to 1, y: lumps of a few metres, z: streaks along the way of the waves, w: small lumps, the last three about 0.
vec4 laceAt(vec2 p,vec2 way){
 float lod=log2(box.w*${f6(2048/COAST.patch)});vec2 o=clock*vec2(3.,-2.)/4096.;
 #define GAS(k,d) textureLod(gas,p*k+d,max(0.,lod+log2(k)))
 vec4 W=GAS(3.,o);vec2 g=p+.030*(W.rb-vec2(.574,.518));vec4 a=textureLod(gas,g*7.-o*2.,max(0.,lod+2.8)),b=textureLod(gas,g*19.+o*3.,max(0.,lod+4.25));
 float s=0.;for(int i=0;i<4;i++)s+=textureLod(gas,g*13.+way*(float(i)-1.5)*.10,max(0.,lod+3.7)).g;
 // From afar the picture goes over to its mean, and what is near its mean would all be vein.
 float r1=mix(1.-min(1.,abs(a.g-.569)*8.),.42,smoothstep(.5,4.,lod+2.8)),r2=mix(1.-min(1.,abs(b.b-.518)*7.),.42,smoothstep(.5,4.,lod+4.25));
 return vec4(.62*r1+.38*r2,2.6*(a.b-.518)+1.6*(W.g-.569),3.6*(s*.25-.569),2.4*(b.g-.569));
}
// White water, so many seconds old: whole at first, then holes open in it, and at last only veins stand. v: veins, streaks and lumps, about 0.
float laceOf(float age,float v){return clamp(.94-.078*age+(.24+.10*age)*v,0.,1.25);}
float veins(vec4 n){return 1.7*(n.x-.42)+.8*n.z+.5*n.w;}
// u: how far ahead of a crest, in lengths; g: how much the front is pressed together, m: how sharp the crest is
float crestAt(float u,float g,float m){return pow(max(0.,.5+.5*cos(6.2831853*pow(u,g))),m);}
// w: one train as it was worked out. h: depth. x: height, y: white water, z: how thick the roller is
vec3 swellAt(int l,vec4 w,float h,vec2 p,vec4 n){
 if(w.y<.02)return vec3(0.);
 float turns=turnsOf(w.x,p,l),id=floor(turns),u=turns-id,L=6.2831853/max(.01,w.z),T=l==0?${f6(T[0])}:${f6(T[1])};
 // The crest that comes, and the one that has gone by.
 vec2 A=w.y*vec2(setOf(p,id,l),setOf(p,id+1.,l)),r=A/max(h,.3),b=smoothstep(vec2(.42),vec2(.68),r);b=max(b,w.w*smoothstep(vec2(.16),vec2(.36),r));
 A=mix(A,min(A,vec2(max(.62*h,.22))),b);
 float s=mix(smoothstep(.12,.62,r.x),smoothstep(.12,.62,r.y),u),g=mix(1.,.40,s),m=mix(1.15,5.,s),x=pow(u,g),tall=mix(A.x,A.y,smoothstep(.35,.65,x));
 // White: the face that falls over in lumps and tongues, thick right behind it, and then torn along the way the wave has gone until veins
 // are left. A crest does not break all along at once: here a lump of it has fallen already, and beside it one still stands.
 vec2 fell=max(smoothstep(vec2(.40),vec2(.74),r*(1.+.55*n.y+.40*n.z+.20*n.w)),w.w*smoothstep(vec2(.16),vec2(.36),r));
 float ahead_=u*L,gone=(1.-u)*T,part=sat(1.15+1.1*n.y);
 float front=fell.x*smoothstep(1.7*A.x*max(.15,1.+1.1*n.w+.8*n.y)+.35+1.5*box.w,.15*A.x,ahead_)*part;
 float back=max(fell.y*part*max(1.05*exp(-gone/.7),laceOf(gone,veins(n))),w.w*laceOf(gone+T,veins(n)));
 return vec3(tall*(crestAt(u,g,m)-.5*pow(m,-.44))+A.x*front*(.05+.26*n.w+.12*n.y)+.10*b.y*A.y*exp(-gone/1.5)*n.w,max(1.35*front,back),front*A.x+.4*b.y*A.y*exp(-gone/1.2));
}
void main(){
 vec2 q=(uv-.5)*box.z+box.xy,o=(q-shoreHow.xy)*${f6(1/SPAN)};float r=max(abs(o.x),abs(o.y));frag=vec4(0.);if(r>=.498)return;
 // Over a shelf the swell is all here. In deep water it comes up out of the open sea as the land comes near.
 vec4 lie=textureLod(coast,vec3(o+.5,0.),0.);float shelf_=smoothstep(26.,10.,lie.x),felt=max(shelf_,.85*smoothstep(430.,130.,lie.z))*smoothstep(.498,.44,r)*shoreHow.z;if(felt<=0.)return;
 vec2 p=shoreSeed.xy+(q-shoreHow.xy)*${f6(1/COAST.patch)};vec4 w=textureLod(crests,vec3(o+.5,0.),0.),back=textureLod(coast,vec3(o+.5,1.),0.);float h=max(lie.x,.3),small=max(smoothstep(18.,7.,lie.x),.8*smoothstep(150.,50.,lie.z));
 vec4 lace=laceAt(p,back.zw);vec3 a=swellAt(0,w,h,p,lace),b=swellAt(1,textureLod(crests,vec3(o+.5,1.),0.),h,p,lace);
 float white=max(a.y,.8*b.y*small),high=a.x+b.x*small,rough=max(a.z,b.z*small);
 // A wall throws the wave back, and where both meet the water stands up twice as high. At its foot it boils each time.
 if(w.y>.05&&lie.z<330.){
  float x=turnsOf(w.x,p,0),y=x+back.y,i=floor(y),n=y-i,A=w.y*mix(setOf(p,i,0),setOf(p,i+1.,0),n);high+=.46*A*back.x*exp(-lie.z/95.)*cos(6.2831853*n);
  // Each time it boils at the foot of it. The white water is pushed out in tongues, lies there as lace until the next one comes and longer,
  // and slides back from the rock, so rocks in the swell stand in white all the time, more after a high one.
  y=x+.5*back.y;i=floor(y);float v=veins(lace)+.45*lace.y;
  for(int j=0;j<2;j++){
   float t=(1.-y+i+float(j))*${f6(T[0])},B=w.y*setOf(p,i+1.+float(j),0),R=(1.5+4.6*B)*(1.+1.9*(1.-exp(-t/3.2))),d=lie.z/(R*max(.3,1.+.8*lace.y+.5*lace.z)),here_=smoothstep(.05,.30,B)*smoothstep(0.,.3,t);
   white=max(white,here_*max(1.35*exp(-3.*d*d-t/2.2),laceOf(.75*t,v)*smoothstep(1.25,.45,d)));
   if(j<1){float foot=min(1.5,B)*smoothstep(0.,.25,t);rough=max(rough,foot*exp(-d*1.6-t/3.));high+=foot*exp(-d*2.-t/1.6)*(.12+.8*lace.w+.5*lace.y);}
  }
 }
 // Where no swell gets to, small waves still slap at the rock. That is no surf of its own: it only tells the water at the foot when to swell.
 if(lie.z<16.)white=max(white,.26*slapAt(p,w.y).y*smoothstep(16.,5.,lie.z));
 // What is left of all that drifts about for a minute, draws together into veins and gathers in the bays.
 white=max(white,lie.w*(.16+.62*smoothstep(.25,.95,lace.x+.35*lace.y+.25*(lie.w-.5))));
 frag=vec4(high,white,min(1.2,.18*min(1.,white)+.55*rough),high)*felt;
}
`;
// The same waves on the rock, a map of its own as wide as the window. x: how high the water stands on it now, y: how white that water is,
// z: how high up the rock is still wet, w: seconds since the last one came. It is dry again after some forty seconds. A gentle slope the water runs
// up as a sheet, against a wall it can only splash, and that wets it much higher.
export const runShape=setText+slapText+`
void main(){
 vec4 w=texelFetch(crests,ivec3(ivec2(gl_FragCoord.xy),0),0),lie=texelFetch(coast,ivec3(ivec2(gl_FragCoord.xy),0),0);frag=vec4(-1.,0.,.25,10.);if(w.y<.003)return;
 vec2 p=shoreSeed.xy+(uv-.5)*${f6(SPAN/COAST.patch)};
 vec4 k=slapAt(p,w.y);float turns=turnsOf(w.x,p,0),id=floor(turns),u=turns-id,line=k.x*1.9+.5*smoothstep(0.,.1,k.x)-.5,white=.85*k.y,wet=.3+1.3*k.z,wall=smoothstep(.25,1.6,lie.y),since=(1.-u)*${f6(T[0])};
 if(w.y>=.04)for(int j=1;j<5;j++){
  // Up in a second or two, and back again until the next one comes.
  float odd=.55+.9*lumps(p*11.,7000+int(mod(id,512.))+j),A=w.y*setOf(p,id+float(j),0)*odd,R=A*mix(1.25,1.05,wall)+.1,t=(float(j)-u)*${f6(T[0])},s=t/${f6(.7*T[0])};
  if(s<1.){line=max(line,(R+.5)*smoothstep(0.,.17,s)*(1.-smoothstep(.22,1.,s))-.5);}
  if(j<3)white=max(white,exp(-t/3.6)*smoothstep(.05,.45,A));
  wet=max(wet,A*mix(1.3,3.1,wall)*(1.-t/44.));
 }
 frag=vec4(line,white,wet,mix(k.w,since,smoothstep(.04,.10,w.y)));
}
`;
// Rock by the water, over what the land has drawn there. Where a wave has just been it is black and shines, a hand above it is dull. The
// water runs up it as a sheet with a white rim and back in threads that look for the way down. frag.a is what stays of the rock below.
// Two still squares of noise make it uneven, in metres.
export const ROCKS=[[11.3,.7],[2.3,2.2]];
const lies=ROCKS.map(([size,o])=>`mat2(${[Math.cos(o),Math.sin(o),-Math.sin(o),Math.cos(o)].map(x=>(x/size).toFixed(7)).join()})`);
// The white water that the last wave has left on the rock. It covers it whole at first. Then it runs off: the film gets thin and lets the rock
// through, holes open in it, what is left draws together in hollows and on ledges, and at last there are only threads. film says how much of
// the rock is covered, and a pattern that hangs on the water and slides down with it says which part.
export const skinShape=`
struct Skin{vec4 E,Q,K,Z,S;float y,low,rise,cover,bright,thick;};
// g: the place on the rock as if it had no ribs, fall: the way down, h: metres over the water, steep: metres up for one along, wall: 0 a slope to 1, rib: metres
// by which the rock stands out here, lies: how much flatter than the wall it is, r: see runShape, fp: metres to a pixel
Skin skinOn(vec2 g,vec2 fall,float h,float steep,float wall,float rib,float lies,vec4 r,float fp){
 // A pattern unrolled along the face, k times as fine: a metre of rock is a metre of it, whichever way the face stands, or s metres where it is
 // drawn long. A metre up moves the place back into the rock, and that much is in g already.
 float back=1./max(.35,steep),face=sqrt(1.+back*back),age=1.-r.y,slide=.75*r.x-1.1*max(0.,r.w-1.2);
 #define HANG(k,s,m) (g*(k)-fall*(k)*(h*(face/(s)-back)-face/(s)*(m)))
 // How high it reaches is uneven in waves of some metres, never in teeth: what is narrower is torn, not higher.
 vec2 gx=vec2(fp,0.),hx=vec2(max(fp,1.4),0.);Skin k;k.S=noiseAt(0,HANG(.6,1.,0.),hx,hx.yx);
 float wave_=1.9*(k.S.r-.574)+1.2*(k.S.b-.518);k.y=h-wave_*(.30+.95*max(r.x,r.z));k.rise=clamp(r.x+.5,0.,1.);k.low=h-wave_*(.12+.50*k.rise);
 // The third channel has thirty grains to a tile. E are patches of a metre, Q of a third of one, Z of a hand, and K hangs in threads.
 k.E=noiseAt(0,HANG(.40,1.3,slide),gx,gx.yx);k.Q=noiseAt(0,HANG(1.1,mix(1.,1.5,age),slide),gx,gx.yx);k.K=noiseAt(0,HANG(1.7,mix(2.,5.5,age),slide),gx,gx.yx);k.Z=noiseAt(1,HANG(1.3,mix(1.,1.5,age),slide),gx,gx.yx);
 float up=max(0.,k.y)/max(.35,max(r.x+.25,r.z*mix(.80,.50,wall))),rim=(1.-wall)*exp(-pow((clamp((k.low+.5)/max(.4,r.x+.5),0.,1.)-.90-.35*(k.E.b-.518)-.25*(k.E.g-.569))/.10,2.));
 float whole=1.35*(k.E.b-.518)+1.25*(k.Q.b-.518),hung=1.5*(k.K.b-.518)+1.2*(k.E.b-.518)+.5*(k.Q.b-.518);
 // Threads need a height to hang from. What has only slapped at the foot of the rock lies there as a seam.
 float film=1.45*r.y*(1.-.80*up*up)-.12+(.5*rim+.80*exp(-max(0.,k.low)/(.18+.28*k.rise)))*min(1.,2.6*r.y),f=mix(whole,hung,smoothstep(.12,.62,age)*smoothstep(.9,2.6,r.x))+.45*(k.Z.b-.518)+.16*lies-.10*clamp(rib,-.5,.5)*wall,soft=.13+.25*smoothstep(.04,.30,fp);
 // Where it is thin it is a veil, and it is heaped up in lumps, so nowhere does it lie there in one tone like paper.
 k.thick=film-.5+f;k.cover=smoothstep(-soft,soft+mix(.16,.55,min(1.,up)),k.thick)*smoothstep(0.,.05,r.y);k.bright=clamp(.52+.55*smoothstep(-.05,1.,k.thick)+1.1*(k.Z.b-.518)+1.6*(k.Q.b-.518)+1.9*(k.E.b-.518)+1.3*(k.E.r-.574),.25,1.35);
 return k;
}
// What lights it: the disk, as much of it as gets here, and of the sky the half that the rock behind it leaves open. n: as the lumps lie.
vec3 skinLight(Skin k,vec3 n,vec3 sun,vec3 key,vec3 cool){return vec3(.80,.83,.86)*(mix(key,vec3(dot(key,vec3(.40,.45,.15))),.6)*(.06+.86*max(0.,dot(n,sun)))+cool*(.80+1.*max(0.,n.y)))*k.bright;}
`;
export const wetShape=(common,sky,airs)=>common+sky+airs+`
uniform sampler2D spot,rocks,shades;uniform vec4 shoreHow,rockLaid,shadeHow; // middle of the window from the eye, how much of it is there; where the two squares lie; the light that the clouds leave, see sea/shade.js
const mat2 LIES[2]=mat2[2](${lies.join()});
vec4 noiseAt(int i,vec2 q,vec2 gx,vec2 gy){return textureGrad(gas,(i==0?rockLaid.xy:rockLaid.zw)+LIES[i]*q,LIES[i]*gx,LIES[i]*gy);}
`+skinShape+`
// How much of what comes along a way is not hidden behind the land.
float clearTo(vec2 q,float h,vec3 d,float first,float n,float soft){
 float k=1.;vec2 to=normalize(d.xz+1.e-6);float up=d.y/max(.05,length(d.xz));
 for(int i=0;i<5;i++){float r=first*exp2(1.7*(float(i)+n));k=min(k,smoothstep(-soft,soft,up-(groundIn(q+to*r,max(3.,log2(r)+.3))-h)/r));}
 return k;
}
void main(){
 vec4 f=texelFetch(spot,ivec2(gl_FragCoord.xy),0);if(f.w<=0.||f.y>14.)discard;
 vec3 P=bent(vec3(f.x,f.y-eye.y,f.z));float far=length(P);if(far>5200.)discard;
 vec2 o=(f.xz-shoreHow.xy)*${f6(1/SPAN)};float in_=smoothstep(.498,.44,max(abs(o.x),abs(o.y)))*shoreHow.z;
 vec4 r=mix(vec4(-1.,0.,1.1,10.),textureLod(rocks,o+.5,0.),in_);if(f.y>1.7*max(r.x,r.z)+.8)discard;
 vec3 d=P/far;float fp=far*lens.x,n=white(gl_FragCoord.xy),fade=smoothstep(5200.,2600.,far);
 // The way down, from the lie of the whole slope and not of every ledge. For what lies on it as foam does, steep faces are unrolled along it.
 vec2 w=leanIn(f.xz,max(4.,log2(fp*4.))),e=leanIn(f.xz,max(landAt.x,log2(fp*4.)));float steep=length(w),wall=smoothstep(.3,1.5,steep);vec2 fall=-w/max(.05,steep),u=f.xz-fall*f.y*1.6*smoothstep(.15,.9,steep);
 vec2 gx=vec2(fp,0.),gy=vec2(0.,fp*2.);vec4 B=noiseAt(1,u,gx,gy);
 // Every rib of the wall stands out or back by half a metre. A pattern that took its place from there would be cut into upright strips, so it
 // is laid on the wall as it would be without ribs.
 float rib=(f.y-groundIn(f.xz,3.6))/max(.35,steep);vec2 g_=f.xz-fall*clamp(rib,-5.,5.)*wall;
 // The face that was really drawn there, from its neighbours in the picture.
 ivec2 px=ivec2(gl_FragCoord.xy);vec3 a1=texelFetch(spot,px+ivec2(1,0),0).xyz-f.xyz,a2=f.xyz-texelFetch(spot,px-ivec2(1,0),0).xyz,b1=texelFetch(spot,px+ivec2(0,1),0).xyz-f.xyz,b2=f.xyz-texelFetch(spot,px-ivec2(0,1),0).xyz,M=cross(dot(a1,a1)<dot(a2,a2)?a1:a2,dot(b1,b1)<dot(b2,b2)?b1:b2);
 float m_=length(M);M=m_>1.e-9?M/m_:normalize(vec3(-e.x,1.,-e.y));if(dot(M,d)>0.)M=-M;
 Skin k=skinOn(g_,fall,f.y,steep,wall,rib,clamp(1.4*(M.y-inversesqrt(1.+steep*steep)),-1.,1.)*smoothstep(.5,.1,fp),r,fp);vec4 E=k.E,Q=k.Q,K=k.K,Z=k.Z;float y=k.y;
 float soaked=smoothstep(1.05,.25,y/max(.35,r.z)+.9*(E.b-.518)+.8*(E.r-.574)+.6*(k.S.r-.574))*fade,under=smoothstep(r.x+.10+fp,r.x-.30-fp,k.low+(1.3*(E.b-.518)+1.1*(E.g-.569))*(.25+.75*k.rise))*fade;
 // Water stays where the rock is hollow, and its face lies flat.
 float reach0=max(.5,r.z),pool_=smoothstep(.42,.16,length(leanIn(f.xz,max(1.5,log2(fp*4.)))))*smoothstep(.02,.22,groundIn(f.xz,2.6)-f.y)*smoothstep(1.5*reach0+.4,1.1*reach0,f.y)*fade*(1.-under);
 float day=smoothstep(-.19,.34,sunDir.y);vec3 sun=normalize(vec3(sunDir.x,max(sunDir.y,.05),sunDir.z)),key=lampLight()*day,cool=vec3(.030,.044,.066)*(.25+.85*day);
 // Water fills the pores and lies as a skin over them. What is mirrored in it is the sky as far as the rocks around let it through.
 vec3 N=normalize(vec3(-e.x+.30*(B.r-.574)+.9*under*(K.b-.518),1.,-e.y+.30*(B.b-.518)+.9*under*(K.r-.574)));
 // The skin follows every edge of what was really drawn there, so it glints in a hundred places and nowhere lies like a sheet of glass.
 // What is smaller than that is a relief too, of the noise, and tilts it by how it rises to both sides.
 vec2 ac=vec2(-fall.y,fall.x);float o_=max(1.5*fp,.018);vec4 b3=noiseAt(1,u+ac*o_,gx,gy)-B,b4=noiseAt(1,u-fall*o_,gx,gy)-B;vec2 bump=clamp(3.2*vec2(b3.g+.6*b3.b,b4.g+.6*b4.b),-.5,.5)*(1.-.6*under);
 vec3 W=normalize(mix(N,M,.9*smoothstep(.9,.2,fp))-vec3(ac.x,0.,ac.y)*bump.x-normalize(vec3(-fall.x,steep,-fall.y))*bump.y);if(dot(W,d)>-.02)W=normalize(W-d*(dot(W,d)+.02));
 W=normalize(mix(W,vec3(.05*(B.r-.574),1.,.05*(B.b-.518)),pool_));
 vec3 R=reflect(d,W);R=normalize(R+vec3(0.,max(0.,.03-R.y),0.));
 // Rough as it is, it hides from itself most of what comes in flat, and from afar no glint is left alone.
 float F=(.02+.42*pow(1.-sat(-dot(d,W)),5.))*mix(1.,.45,smoothstep(.10,.60,fp)),open_=clearTo(f.xz,f.y,R,1.5,n,.10);
 vec3 gloss=min(heavens(R,mix(4.6,3.4,under)),vec3(7.))*F*open_;
 float cover=k.cover*fade;
 // Salt marks where the sea reaches on most days, and does not move with the waves.
 float salt=smoothstep(.2,.7,r.z)*smoothstep(1.,.2,abs(f.y+4.*(k.S.r-.574)+2.*(k.S.b-.518)-2.5)/1.2)*smoothstep(.52,.70,B.g+.5*(k.S.g-.569)+.5*(Z.g-.569))*(1.-soaked)*fade*(1.-.6*wall);
 key*=shadeHow.w>0.?textureLod(shades,(f.xz-shadeHow.xy)*shadeHow.z+.5,0.).r:1.;
 vec3 climbs=normalize(vec3(-fall.x,steep,-fall.y)),lump=normalize(mix(N,M,.4*smoothstep(.5,.1,fp))-(vec3(ac.x,0.,ac.y)*bump.x+climbs*bump.y)*1.3),white_=skinLight(k,lump,sun,key*clearTo(f.xz,f.y,sun,2.,n,.12),cool);
 float stay=mix(1.,.34,soaked);stay=mix(stay,.16,under*.6);stay=mix(stay,.10,.9*pool_);vec3 more=gloss*max(max(soaked*soaked,under),pool_)+cool*vec3(.05,.16,.2)*max(under,.5*pool_);
 // Salt and dry foam are dull and pale, a thin crust that lets the rock through.
 stay*=1.-.45*salt;more+=.45*salt*vec3(.36,.35,.33)*(key*max(0.,dot(N,sun))*.75+cool*.8);
 stay*=1.-cover;more=mix(more,white_,cover);if(stay>.999&&dot(more,vec3(1.))<1.e-4)discard;
 vec4 haze=airTo(P,f.y);frag=vec4(max(vec3(0.),more*haze.a+haze.rgb*(1.-stay)),stay);
}`;

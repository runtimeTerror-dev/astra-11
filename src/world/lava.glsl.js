// Lava. A program of its own, drawn right after the land into the same picture, mirrored land as well, over the pixels whose soil is
// molten and nowhere else. The place, the lie of the ground, the light that reaches it and the haze are worked out in main; what the melt
// looks like is world/lavalook.glsl.js, on the plates of world/plates.glsl.js.
//
// How it finds its pixels: the land knows already how far each is molten and leaves a mark in F.depth2, the depth buffer of the mirrored craft,
// which is free until that is drawn. The card's own depth test then turns away every pixel without melt before a program is asked: see shadeLava
// in world/lava.js. Where rock and melt share a pixel it is laid over the land by its share.
import {craftLight} from '../craft/skin.glsl.js';
import {airShape} from '../sky/air.glsl.js';
import {coverShape} from '../sky/clouds.glsl.js';
import {skyShade} from '../sky/trace.glsl.js';
import {crustShape} from './crust.glsl.js';
import {streamShape} from './flows.glsl.js';
import {lookShape} from './lavalook.glsl.js';
import {archShade,lieShape,meltShape} from './lie.glsl.js';
import {mapShape} from './planet.glsl.js';
import {glowShape,plateShape,readPlates,seetheShape,SHEET} from './plates.glsl.js';

export {glowShape};
// ---- where it runs
// The melt is a sheet that lies between its banks and slides down its bed. In a square around the lens a level is worked out that is as even as it
// can be where there is melt, and yet hangs on the height of the bed within some seven hundred metres. Nothing goes through a bank, so where that level
// falls the lava runs, along its bed, quicker where it is narrow, round islands and together again behind them. Where it falls away steeply it is fast,
// and in a wide lake only slow pans are left. RUN: texels, metres to a texel, texels after which the bed has its say.
export const RUN=[256,24,30];
const runBase=`
const int N=${RUN[0]};uniform vec4 from; // corner on the chart in texels, now and at the last step
ivec2 placeOf(ivec2 c,vec2 corner){ivec2 C=ivec2(corner);return C+((c-C)%N+N)%N;}
`;
// Height and melt of the ground at every place of the square.
export const bedShade=runBase+`
uniform sampler2DArray height,soil;uniform vec4 tiles[11],landAt,lensAt;
void main(){
 vec2 q=(vec2(placeOf(ivec2(gl_FragCoord.xy),from.xy))+.5)*${RUN[1]}.-lensAt.xy,s=vec2(0.);int k=int(max(5.,floor(landAt.x)))%11;
 // The height of what is molten here, not of the bank beside it.
 float high=0.,plain=0.;
 for(int i=0;i<4;i++){vec3 st=vec3(tiles[k].xy+(q+vec2(i%2,i/2)*12.-6.)*tiles[k].z,float(k));float h=textureLod(height,st,0.).r,m=smoothstep(.45,.85,textureLod(soil,st,0.).r);s+=vec2(m,m*h);plain+=.25*h;}
 frag=vec4(s.x>.01?s.y/s.x:plain,.25*s.x,0.,1.);
}`;
// One step toward that level. It leans on the step before the last as well, so it is there in a tenth of the time. x: level, y: level one step ago.
export const levelShade=runBase+`
uniform sampler2D bed,was;uniform vec4 how; // 1: begin anew
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy),w=placeOf(c,from.xy);vec2 me=texelFetch(bed,c,0).rg;
 if(how.x>.5||w!=placeOf(c,from.zw)){frag=vec4(me.x,me.x,0.,1.);return;}
 const float L=${(1/(RUN[2]*RUN[2])).toFixed(8)};vec2 p=texelFetch(was,c,0).rg;float a=L*me.x,b=L;
 for(int i=0;i<4;i++){
  ivec2 d=i<2?ivec2(2*i-1,0):ivec2(0,2*i-5),o=w+d-ivec2(from.xy);if(min(o.x,o.y)<0||max(o.x,o.y)>=N)continue;
  ivec2 e=(c+d)&(N-1);vec2 n=texelFetch(bed,e,0).rg;float g=min(me.y,n.y);
  a+=g*(w+d==placeOf(e,from.zw)?texelFetch(was,e,0).r:n.x);b+=g;
 }
 frag=vec4(p.y+${(2/(1+Math.sqrt(1-(4/(4+1/(RUN[2]*RUN[2])))**2))).toFixed(5)}*(a/b-p.y),p.x,0.,1.);
}`;
// It is not equally alive everywhere: for miles it hardly stirs under a black crust, elsewhere it boils up. P: the place on the chart.
const aliveShape=`
float knob(vec2 i){vec3 q=fract(vec3(i.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float hill(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(knob(i),knob(i+vec2(1.,0.)),f.x),mix(knob(i+vec2(0.,1.)),knob(i+1.),f.x),f.y);}
float aliveAt(vec2 P,float speed){return max(smoothstep(.22,.78,.6*hill(P/900.+3.)+.4*hill(P/310.+8.)),smoothstep(.3,2.,speed));}
// How much of it has no crust: little where it hardly stirs, half where it is alive, more where it runs. Along a bank it rests, unless the stream is fast.
// bank: 0 there to 1 in the middle.
float wetBy(float act,float speed,float bank){return min(.13+.46*act*act+.24*smoothstep(.3,4.,speed),.72)*mix(.22,1.,max(bank,smoothstep(.3,1.5,speed)));}
`;
// How fast it runs at every place, in m/s, how lively it is there, 0 to 1, and how much of it is melt. Under rock it says how pans would turn there.
export const runShade=runBase+aliveShape+`
uniform sampler2D bed,was;uniform vec4 how; // y: seconds, z: how much of the speed is wanted
const float TAU=6.2831853;
// A lake moves in great pans, each of them as one, and they turn against each other. Seams open and close between them.
vec2 pans(vec2 q){
 const float S=130.;q+=18.*vec2(hill(q/37.),hill(q/37.+9.));vec2 g=floor(q/S),v=vec2(0.);float least=1.e9;
 for(int j=0;j<9;j++){
  vec2 o=g+vec2(j%3-1,j/3-1),r=vec2(knob(o),knob(o+31.7)),c=(o+.5+.8*(r-.5))*S,e=q-c;float d=dot(e,e);
  if(d<least){least=d;float a=TAU*knob(o+7.3)+sin(how.y*.006+9.*r.x);v=.24*(.4+r.y)*vec2(cos(a),sin(a))+.0016*(knob(o+3.1)-.5)*vec2(-e.y,e.x);}
 }
 return v;
}
float eddies(vec2 q){float t=how.y*.004;return 3.4*hill(q/61.+vec2(3.7,t*1.7))+1.1*hill(q/23.+vec2(9.1-t*2.,1.));}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);vec2 P=(vec2(placeOf(c,from.xy))+.5)*${RUN[1]}.,me=texelFetch(bed,c,0).rg;float here=texelFetch(was,c,0).r;vec2 fall=vec2(0.);
 for(int i=0;i<4;i++){ivec2 d=i<2?ivec2(2*i-1,0):ivec2(0,2*i-5),e=(c+d)&(N-1);fall-=vec2(d)*min(me.y,texelFetch(bed,e,0).g)*(texelFetch(was,e,0).r-here)*${(.5/RUN[1]).toFixed(6)};}
 // Four metres of melt with a skin on it.
 float s=137.*length(fall);vec2 v=fall*137./(1.+s/13.);
 float act=aliveAt(P,s);
 v+=mix(.12,1.7,act)*(pans(P)+vec2(eddies(P+vec2(0.,.5))-eddies(P-vec2(0.,.5)),eddies(P-vec2(.5,0.))-eddies(P+vec2(.5,0.))));
 frag=vec4(v*how.z,act,me.y);
}`;
// And how the plates ask for it. Along the banks it is slower, and under the rock it rests.
export const runText=aliveShape+`
uniform sampler2D lavaRun;uniform sampler2DArray soil;uniform vec4 tiles[11],landAt,runFrom;uniform vec2 seat;
vec2 runAt(vec2 p){
 vec2 q=p-seat;int k=int(max(4.,floor(landAt.x)))%11;vec4 t=tiles[k];float m=textureLod(soil,vec3(t.xy+q*t.z,float(k)),0.).r;
 vec4 v=textureLod(lavaRun,(p+runFrom.xy)*${(1/(RUN[0]*RUN[1])).toFixed(10)},0.);return v.xy*v.w*smoothstep(.74,1.,m);
}
// The rafts deep under rock turn as if there were none. Nobody sees them there, but lava far away has the same ones again.
vec3 freeAt(vec2 p){
 vec2 q=(p+runFrom.xy)*${(1/(RUN[0]*RUN[1])).toFixed(10)};vec4 v=textureLod(lavaRun,q,0.);float w=v.w;
 for(int i=0;i<4;i++)w=max(w,textureLod(lavaRun,q+vec2(i%2*2-1,i/2*2-1)*${(2.5/RUN[0]).toFixed(6)},0.).w);
 return vec3(v.xy,1.-smoothstep(0.,.02,w));
}
vec2 homeOf(vec2 p){return p+runFrom.xy;}
float wetAt(vec2 p,vec2 v){vec4 r=textureLod(lavaRun,(p+runFrom.xy)*${(1/(RUN[0]*RUN[1])).toFixed(10)},0.);return wetBy(r.z,length(v),smoothstep(.45,1.,r.w));}
`;
// ---- what it gives off
// What the processor hears of the lava around the craft, every few frames. FELT x FELT fields so many metres wide: how much of each is melt, the red of
// its light and its heat, all as shares of the field, and its height; above them for the same fields how it runs, how lively it is and how high the
// skin lies; on top SPOTS x SPOTS places, each the brightest of some that were tried: x and z from the lens, its red, its height. There bubbles
// rise and embers fly. The last row names floes that could founder: number, x and z of the middle from the lens, how far it is to the rim, 0 if it is too young.
export const FELT=[16,32],SPOTS=[8,14],TOLD=2*FELT[0]+SPOTS[0]*SPOTS[0]/FELT[0]+1;
export const feltShade=readPlates+`
uniform sampler2DArray height,soil,relief;uniform sampler2D lavaRun;
uniform vec4 tiles[11],landAt,runFrom,sheetAt[${SHEET[1]}],sheetLag[${SHEET[1]}],middle;uniform vec3 ahead;uniform vec2 seat; // middle: the craft from the lens, the finest sheet in use, another number each time. ahead: where the places are tried, metres to a cell
const int N=${FELT[0]},M=${SPOTS[0]};const float S=${FELT[1]}.;
float meltOf(vec2 q,float l,out float h){int k=int(clamp(l,floor(landAt.x),landAt.y))%11;vec3 st=vec3(tiles[k].xy+q*tiles[k].z,float(k));h=textureLod(height,st,0.).r;return smoothstep(.72,.88,textureLod(soil,st,0.).r);}
vec4 skinOf(vec2 q,int l,float lod){return textureLod(relief,vec3((seat+q-sheetLag[l].xy)*sheetAt[l].z,float(l)),lod);}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);float h;
 if(c.y<2*N){
  bool upper=c.y>=N;vec2 o=middle.xy+(vec2(c.x,c.y%N)+.5-float(N/2))*S;vec4 sum=vec4(0.);
  for(int i=0;i<16;i++){
   vec2 q=o+(vec2(i%4,i/4)-1.5)*S*.25;float m=meltOf(q,5.,h);vec4 r=skinOf(q,${SHEET[1]-1},3.);
   if(upper){vec4 v=textureLod(lavaRun,(seat+q+runFrom.xy)*${(1/(RUN[0]*RUN[1])).toFixed(10)},0.);sum+=vec4(v.xy*v.w,v.z,r.r)*vec4(m);}else sum+=vec4(m,m*r.g,m*min(r.b/1.35,1.),h);
  }
  frag=sum/16.;return;
 }
 int n=c.x+(c.y-2*N)*N;
 if(n>=M*M){
  vec3 r=vec3(stir(uvec3(n,77,int(middle.w))))/4294967295.;vec2 p=seat+ahead.xy*(.45+.8*r.z)+(r.xy-.5)*ahead.z*7.;uint id=nearTo(0,p).x;frag=vec4(0.);if(id==0u)return;
  Plate A=plateOf(0,id,p);float wide=0.;for(int i=0;i<16;i++){float a=TAU/8.*float(i&7),l=1.4*float(1+(i>>3));if(nearTo(0,A.p+l*vec2(cos(a),sin(a))).x==id)wide+=.35/2.*float(1+(i>>3))/1.5;else if(i<8){wide=0.;break;}}
  frag=vec4(float(id),A.p-seat,min(A.age,A.skin)>60.&&meltOf(A.p-seat,3.,h)>.95?wide:0.);return;
 }
 vec2 cell=vec2(n%M,n/M)-float(M/2);frag=vec4(0.);
 for(int i=0;i<28;i++){
  vec3 r=vec3(stir(uvec3(n,i,int(middle.w))))/4294967295.;vec2 q=ahead.xy+(cell+r.xy)*ahead.z;float d=max(abs(q.x),abs(q.y));
  int l=int(clamp(ceil(log2(max(d,.01)*${(1/(SHEET[0]*.5*SHEET[2]*.94)).toFixed(6)})),middle.z,${SHEET[1]-1}.));
  float m=meltOf(q,2.,h);vec4 s=skinOf(q,l,0.);float x=m*s.g;if(x>frag.z)frag=vec4(q,x,h+s.r);
 }
}`;
// How fast the skin runs where melt is seen, metres a second over the ground: with it the resolve finds a bit of skin again in the last picture. A small
// program of its own, for Direct3D would build the large one a second time over it, at its first draw. Each plate moves as one, and which size of
// them it is matters little: floes ride along with their raft.
export const ranShade=readPlates+`
uniform sampler2D spot;uniform vec4 eye,lens;uniform vec2 seat;
void main(){
 vec4 f=texelFetch(spot,ivec2(gl_FragCoord.xy),0);vec2 p=seat+f.xz;float up=abs(eye.y-(f.w<0.?-f.y:f.y)),far=length(vec3(f.x,up,f.z));
 int k=.75*far*lens.x*sqrt(far/max(up,.03*far))<2.2&&max(abs(f.x),abs(f.z))<360.?0:1;uint id=nearTo(k,p).x;frag=vec4(0.);if(id>0u)frag.xy=speedOf(plateOf(k,id,p),p);
}`;
// Only every other pixel is worked out, like the white squares of a board, and in another picture the black ones. They are drawn close together into an
// image half as wide; this puts them where they belong and fills in between. What stands still is whole after a few pictures, for the resolve puts them
// together. halved.y: which half.
export const layShade=`
uniform sampler2D src;uniform vec2 halved;
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy);int s=(px.y+int(halved.y))&1;if(((px.x^s)&1)==0){frag=texelFetch(src,ivec2((px.x-s)>>1,px.y),0);return;}
 // Between four that are known: rather along an edge than across it.
 ivec2 l=ivec2((px.x-1-s)>>1,px.y),u=ivec2((px.x-1+s)>>1,px.y+1);
 vec4 L=texelFetch(src,l,0),R=texelFetch(src,l+ivec2(1,0),0),U=texelFetch(src,u,0),D=texelFetch(src,u-ivec2(0,2),0),on=step(vec4(1.e-4),vec4(L.a,R.a,U.a,D.a)),t=vec4(L.r,R.r,U.r,D.r)+.6*vec4(L.g,R.g,U.g,D.g);t/=.25+t;
 vec2 k=1./(vec2(t.x-t.y,t.z-t.w)*vec2(t.x-t.y,t.z-t.w)+2.e-3)*vec2(on.x*on.y,on.z*on.w)+.01;vec4 w=on*k.xxyy;float all=dot(w,vec4(1.));if(all<=0.)discard;
 frag=(w.x*L+w.y*R+w.z*U+w.w*D)/all;
}`;
// ---- what it looks like
export const lavaShade=()=>`
uniform sampler2D spot,melt,rng;uniform vec2 halved;
`+skyShade()+airShape+mapShape+coverShape+lieShape+crustShape()+plateShape+seetheShape+lookShape+meltShape+streamShape+archShade+craftLight+aliveShape+`
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy);if(halved.x>.5){px.x=2*px.x+((px.y+int(halved.y))&1);if(texelFetch(melt,px,0).r>=.5)discard;}
 // Where it is: east and north of the camera, and above the sea. The mirrored world is lit as it stands and seen from under the water.
 vec4 f=texelFetch(spot,px,0);bool below=f.w<0.;vec2 q=f.xz;float h=f.y;
 vec3 rel=bent(vec3(f.x,(below?-f.y:f.y)-eye.y,f.z));float dist=length(rel),fp=dist*lens.x;
 vec3 V=below?-normalize(vec3(f.x,f.y+eye.y,f.z)):-rel/dist;
 vec4 m;float held;vec2 e=lieOf(q,fp,m,held);vec3 N=normalize(vec3(-e.x,1.,-e.y));
 vec3 across=cross(N,V);across*=.75*fp/max(1.e-4,length(across));vec3 away=cross(across,N)/max(dot(N,V),.03);
 // The light, traced as the land does it, and how much of the pixel is melt.
 vec3 sun=normalize(vec3(sunDir.x,max(sunDir.y,.02),sunDir.z)),second=normalize(holeF*.79-holeR*.76+vec3(0.,.07,0.));second.y=max(second.y,.1);
 float n=white(vec2(px)+.5),share=molten(q,m,e,held,across.xz,away.xz);vec3 l=trace(q,h,dist,sun,second,n);spanned(q,h,sun,N,l);
 vec2 o=vec2(l.x*craftShade(vec3(q.x,h-eye.y,q.y),N).x*smoothstep(-.2,.1,sunDir.y),l.y);
 // Which way it runs out there the slope says, by the same rule as in runShade.
 vec2 H=home.xz+q,run=-137.*e;run/=1.+length(run)/13.;float speed=length(run);
 vec3 c=lavaPicture(seat+q,across.xz,away.xz,V,dist,n,sun,lampLight(),o,cloudShade(tileAt(H),restAt(sunDir,upAt(q)),fp,1.,h),H,run,wetBy(aliveAt(H,speed),speed,smoothstep(.78,1.,m.r)));
 // A narrow stream down a slope (flows.js) is torn so finely that from afar no crack of it is seen any more, only what they give together.
 float whole=smoothstep(.22,.8,length(across.xz)+length(away.xz))*smoothstep(.006,.014,m.a)*smoothstep(.05,.03,m.a);
 if(whole>0.)c+=whole*smoothstep(.40,.54,m.r)*streamLight(home.xz/47.+q/47.,e,fp,m.r);
 vec4 a=airTo(below?vec3(rel.x,-rel.y,rel.z):rel,h);
 frag=vec4(max(c*a.a+a.rgb,vec3(0.))*share,share);
}`
// The card unrolls every loop whose end it knows, and then this program takes a tenth longer. So only the page knows it.
.replace(/for\(int (\w)=0;\1<(\d+);/g,'for(int $1=0;$1<$2&&eye.w>-1.e9;');

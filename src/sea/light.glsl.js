// The look of open water. Text only: the same functions light the sea on the high seas, along a shore and between ice.
//
// A pixel of the sea is a piece of water with a slope, and with many slopes too small for it to hold. Everything here is a mean over
// all of them: what they mirror, how much of it, and how much light comes up from below. Nothing is a sample, so nothing sparkles
// that is not there, and far away the sea grows even instead of restless.
import {GRID,SQUARES,WINDTO} from './spectrum.js';

const f=(x,n=4)=>x.toFixed(n);
// Tiles that lie on the water: per metre east and north, how far one goes along each side of the tile, and how fast the pattern drifts with the
// wind in metres a second. Where they lie at the eye is worked out in doubles off the card, for every one of them apart: a phase that one
// borrows from another jumps when that one begins anew. S, C: the wind.
const S=Math.sin(WINDTO),C=Math.cos(WINDTO),turned=(size,a)=>[Math.cos(a)/size,Math.sin(a)/size,-Math.sin(a)/size,Math.cos(a)/size],blown=(across,along)=>[C/across,-S/across,S/along,C/along];
export const LAYS=[['FINE',turned(4,0),0],['LUMPS',turned(19.1,.63),0],['HEAPS',turned(83,-.41),0],['STRAND',blown(11,14),0],['LANES',blown(310,1150),0],['RIPPLE',turned(SQUARES[3]/6.13,-.64),.13],['ROPES',blown(58,150),0],['SLICKS',blown(1300,4700),0]];
export const LAYN=4;
const wrap=x=>x-Math.floor(x);
export function laysAt(x,z,t,out){LAYS.forEach(([,[a,b,c,d],go],i)=>{const X=x-S*go*t,Z=z-C*go*t;out[2*i]=wrap(a*X+b*Z+.37*i);out[2*i+1]=wrap(c*X+d*Z+.61*i)});return out}
// Foam as a tile that repeats without a seam, four metres wide where it is seen from near. Holes open in it, grow and meet, until only the strands between them are
// left, and at last the knots where strands meet. r: how long the foam holds out at a place, among holes of a hand's width to half a
// metre. g: the same among small ones, the grain of fresh foam. b: clouds, thick and thin. a: strands drawn out by the wind.
export const foamText=`
vec2 toss(vec2 p,vec2 n){p=mod(p,n);uint h=uint(p.x)*1597334677u^uint(p.y)*3812015801u^uint(n.x)*2654435769u;h^=h>>15;h*=2246822519u;h^=h>>13;h*=3266489917u;h^=h>>16;return vec2(h&65535u,h>>16)/65536.;}
float hum(vec2 p,vec2 n){float s=0.,a=.5;for(int i=0;i<5;i++){vec2 q=p*n,c=floor(q),f=q-c;f=f*f*(3.-2.*f);s+=a*mix(mix(toss(c,n).x,toss(c+vec2(1.,0.),n).x,f.x),mix(toss(c+vec2(0.,1.),n).x,toss(c+1.,n).x,f.x),f.y);n*=2.;a*=.55;}return s/1.05;}
// How far to the nearest hole, counted by how fast that hole grows.
float holes(vec2 p,vec2 n){
 vec2 q=p*n,c=floor(q),f=q-c;float a=9.;
 for(int j=-2;j<3;j++)for(int i=-2;i<3;i++){vec2 o=vec2(i,j),r=toss(c+o,n),v=toss(c+o+53.,n);a=min(a,length((o+.5+.92*(r-.5)-f)*vec2(1.,.82+.36*v.y))/(.52+.75*v.x*v.x));}
 return a;
}
void main(){
 vec2 p=uv,w=vec2(hum(p,vec2(4.)),hum(p+.37,vec2(4.)))-.5,v=vec2(hum(p+.61,vec2(16.)),hum(p+.19,vec2(16.)))-.5,a=p+.13*w+.030*v;
 float cloud=hum(p+.1*w,vec2(5.)),big=holes(a,vec2(9.)),mid=holes(a+.31,vec2(21.)),small=holes(p+.03*w+.015*v,vec2(58.)),tiny=holes(p,vec2(131.));
 float web=min(big,.34+.80*mid)+.10*(small-.6);
 float line=holes(p*vec2(1.,1.)+vec2(.05,.16)*w,vec2(16.,3.));
 frag=vec4(sat(.80*web+.35*(cloud-.5)),sat(min(.75*small,.22+.62*tiny)),cloud,sat(.8*line+.4*(hum(p,vec2(24.,6.))-.5)));
}`;
// Grain: two noises that know nothing of each other, four times as wide as high.
export const GRAINS=512;
export const grainText=`
uint stir(uint h){h^=h>>16;h*=0x7feb352du;h^=h>>15;h*=0x846ca68bu;h^=h>>16;return h;}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec2 s=vec2(0.);float all=0.;
 for(int j=-3;j<4;j++)for(int i=-11;i<12;i++){
  float w=exp(-.5*(float(i*i)/14.+float(j*j)/1.1));uvec2 q=uvec2((p+ivec2(i,j))&${GRAINS-1});uint h=stir(q.x+q.y*${GRAINS}u);
  s+=w*(vec2(h&65535u,h>>16)/65535.-.5);all+=w*w;
 }
 frag=vec4(.5+s/sqrt(all)*3.4641*.16,0.,1.);
}`;
// Light of the disk is gold, and what comes back of it out of the water is green. In the shade there is only that of the sky, and the water is blue.
export const seaShaded='vec3 shaded(float lit){return mix(vec3(.66,.84,1.34),vec3(1.),lit);}\n';
export const seaLight=seaShaded+`
uniform sampler2D foams,grains;uniform vec4 lays[${LAYN}];
${LAYS.map(([n,m])=>`const vec4 ${n}=vec4(${m.map(v=>f(v,7))});`).join('')}
vec2 laid(vec4 M,vec2 q){return vec2(dot(q,M.xy),dot(q,M.zw));}
vec4 foamed(vec4 M,vec2 at_,vec2 q,vec2 gx,vec2 gy){return textureGrad(foams,laid(M,q)+at_,laid(M,gx),laid(M,gy));}
uniform float seaTall; // the mean height of the sea at the eye
uniform float seaFine; // 0 at the lowest level: one look into the sky, no felt relief in the foam
uniform vec4 seaSteep; // mean square of the slopes each square holds as it is rolled just now
const vec4 FRESHEN=vec4(.034,.12,.144,0.),OLDEN=vec4(.054,.19,.207,0.); // foam of a whole square, on the mean
const vec2 FOLDS=vec2(.69,.625);
const float GRAIN=5.0; // two pictures of the grain together, brought to unit spread
const vec2 LEEWAY=vec2(${f(Math.sin(WINDTO),5)},${f(Math.cos(WINDTO),5)});
// What a pixel holds of the waves: their mean slope east and north, what is spread about it (squares and product), foam now and
// before, and how high the water stands in the greater waves.
// broad: the slope of the greater waves alone, swell: that of the greatest. left: mean square of the slopes that were left out.
struct Sea{vec2 slope,broad,swell;vec3 loose;float fresh,old,left;};
// One piece of one square, w of it: slope, its spread, and foam. Close by, a point of the map is wider than a pixel, and what lies between two
// points is mixed from both: that reads as a spread of its own, none on the points and most half way, and a thin light along a wave would be a row
// of dots, one for each point. Two looks, a quarter of a point to either side, find nearly the same spread everywhere. pair: how much of that.
void seaTake(int l,vec2 u,float w,float full,float pair,vec2 gx,vec2 gy,inout vec2 m,inout vec3 v,inout vec2 was){
 if(w<=0.)return;
 // The finest square makes no foam, and a little farther off nobody sees how its water runs together. The greatest folds only in a storm.
 float o=pair*${f(.25/GRID,6)};vec4 a=textureGrad(waves,vec3(u+o,float(4+l)),gx,gy);if(pair>0.)a=.5*(a+textureGrad(waves,vec3(u-o,float(4+l)),gx,gy));
 vec4 b=vec4(l==0?FRESHEN.x:0.,l==0?OLDEN.x:0.,1.,0.);if(full>0.)b=mix(b,textureGrad(waves,vec3(u,float(8+l)),gx,gy),full);float j=1./max(b.z,.05);vec2 e=a.xy*j;
 m+=w*e;v+=w*w*vec3(max(a.zw*j-e*e,vec2(0.))*(1.-.28*pair),(b.w*j-e.x*e.y)*(1.-pair));was+=w*w*b.xy;
}
// q: metres from the eye, where the water would lie at rest. ahead: the way one looks, level. wide: what the pixel covers across it,
// flat_ what it covers along it on calm water, tn the slope of the line of sight. force: how much of each square there is. loose:
// slopes too fine for the squares.
// Every slope there is, counted, would make a rough sea a dull one from a few hundred metres on: all the sky mixed into one grey. A painter
// leaves out the ripples there and keeps the waves. So does this: what is shorter than about a dozen pixels goes, a little of it stays as
// blur, and the rest is handed on to come back as flakes of light. But how far a wave that is seen bends inside one pixel is blur, all of
// it, or a thin bright line in the sky would stand on the water as a row of dots. deep_ comes back: how far the pixel reaches along the
// face of the wave it lies on. That is asked of the two greater squares and not of the triangles, or every edge between two of them would
// show.
Sea seaHere(vec2 q,vec2 ahead,float wide,float flat_,float tn,vec4 force,float loose,out float deep_){
 Sea s=Sea(vec2(0.),vec2(0.),vec2(0.),vec3(0.),0.,0.,0.);vec2 side=vec2(ahead.y,-ahead.x),gx=side*wide,gy=ahead*max(wide,min(flat_,wide*16.));deep_=flat_;
 for(int l=0;l<SEAFOUR;l++){
  if(l==2){
   float face=(tn+dot(s.broad,ahead))*inversesqrt((1.+tn*tn)*(1.+dot(s.broad,s.broad)));
   deep_=mix(min(wide/max(face,.03),max(flat_,wide*2.)),flat_,smoothstep(12.,60.,flat_));gy=ahead*max(wide,min(deep_,wide*16.));
  }
  float L=SIDE[l],k=force[l],all_=.5*seaSteep[l]*k*k;if(k<.004)continue;
  float w_=max(wide,CALM.w*deep_),seen=smoothstep(CALM.x,CALM.y,w_/L),count=mix(CALM.z,1.,seen*smoothstep(KEEN[l],.25*KEEN[l],w_));
  if(seen<=0.){s.loose.xy+=count*all_;s.left+=(1.-count)*all_;s.fresh+=FRESHEN[l]*k;s.old+=OLDEN[l]*k;continue;}
  vec2 u[3];vec3 w;seaPieces(q,l,u,w);vec2 m=vec2(0.),was=vec2(0.),X=gx/L,Y=gy/L;vec3 v=vec3(0.);
  float full=l==0?smoothstep(1.2,1.8,k):l==3?smoothstep(.03,.012,wide):1.,pair=l==0?0.:smoothstep(2.,1.,wide*${f(GRID,1)}/L);
  seaTake(l,u[0],w.x,full,pair,X,Y,m,v,was);seaTake(l,u[1],w.y,full,pair,X,Y,m,v,was);seaTake(l,u[2],w.z,full,pair,X,Y,m,v,was);
  vec3 lost=mix(vec3(all_,all_,0.),k*k*(v+(1.-seen*seen)*vec3(m*m,0.)),seen);
  s.slope+=k*seen*m;s.loose+=count*lost;s.left+=(1.-count)*.5*(lost.x+lost.y);
  if(l<3){s.fresh+=k*mix(FRESHEN[l],was.x,seen);s.old+=k*mix(OLDEN[l],was.y,seen);}
  if(l<2)s.broad+=k*seen*m;
  if(l<1)s.swell=k*seen*m;
 }
 // Ripples of a hand's breadth, for whoever is close enough to see them.
 float near=smoothstep(.05,.012,wide);
 if(near>0.){
  vec2 at_=laid(RIPPLE,q)+lays[2].zw,X=laid(RIPPLE,gx),Y=laid(RIPPLE,gy);vec4 a=textureGrad(waves,vec3(at_,7.),X,Y),b=textureGrad(waves,vec3(at_,11.),X,Y);
  float j=1./max(b.z,.05),k=near*sqrt(.72*loose/seaSteep.w)*force.w;vec2 e=a.xy*j;s.slope+=k*${f(SQUARES[3]/6.13,4)}*(e.x*RIPPLE.xy+e.y*RIPPLE.zw);s.loose+=vec3(k*k*max(vec2(0.),a.zw*j-e*e),0.);loose*=1.-.72*near*near;
 }
 float count=mix(CALM.z,1.,smoothstep(KEEN.w,.25*KEEN.w,wide));s.loose.xy+=.5*loose*count;s.left+=.5*loose*(1.-count);return s;
}
// Waves shorter than a pixel would only blur what the sea mirrors. But a pixel holds few of them, and a few facets are no mean: they
// glint. So part of what is lost comes back as grain, as deep as a pixel reaches along the sea and longer than that aside, for crests are
// long: towards the horizon thin level streaks, from high up dots. It lies still on the sea and runs with the wind, two lots of it at
// different speeds, so that it comes and goes. Sixteen directions, and sizes by twos, one passing into the next. x: slope aside, y: slope
// ahead, both of unit spread.
vec2 seaGrain(vec2 q,vec2 ahead,float wide,float deep_,float big){
 vec3 e=vec3(log2(max(FLAKE.x*deep_,.30*wide))+big,log2(FLAKE.y*deep_)+big,atan(ahead.x,ahead.y)*2.5464791+16.),c=floor(e),f=e-c;vec2 p=q+eye.xz,o=vec2(0.);
 vec4 w=vec4(1.-max(f.x,max(f.y,f.z)),0.,0.,min(f.x,min(f.y,f.z)));float mid=f.x+f.y+f.z-(1.-w.x)-w.w;w.y=1.-w.x-mid;w.z=mid-w.w;
 vec3 one=f.x>=f.y&&f.x>=f.z?vec3(1.,0.,0.):f.y>=f.z?vec3(0.,1.,0.):vec3(0.,0.,1.),low=f.z<=f.x&&f.z<=f.y?vec3(1.,1.,0.):f.y<=f.x?vec3(1.,0.,1.):vec3(0.,1.,1.);
 for(int i=0;i<SEAFOUR;i++){
  if(w[i]<.02)continue;
  vec3 k=c+(i==0?vec3(0.):i==1?one:i==2?low:vec3(1.));float a=k.z*.39269908;vec2 v=vec2(sin(a),cos(a)),L=exp2(k.xy)*${f(GRAINS,1)},st=vec2(p.x*v.y-p.y*v.x,dot(p,v))/L+fract(k.xy*vec2(.37,.61)+mod(k.z,16.)*.23);
  // A wave of such a length runs so fast.
  vec2 go=vec2(LEEWAY.x*v.y-LEEWAY.y*v.x,dot(LEEWAY,v))*eye.w*2.2*exp2(.5*k.y)/L;
  o+=w[i]*(textureLod(grains,st-fract(go),0.).xy+textureLod(grains,st*vec2(1.,-1.)+.5+fract(go*vec2(.62,-.62)),0.).yx-1.);
 }
 return o*inversesqrt(dot(w,w))*GRAIN;
}
// Slicks. Where the air holds its breath the ripples lie down and the sea is a mirror, and between such places it is ruffled and dark.
// Both are drawn out along the wind, as narrow as a street and as wide as some kilometres, and the lighter the wind, the more there is of
// the first. Without them every piece of water would gather half the sky, and from a hundred metres up nothing in it could be told.
float seaSlick(vec2 q,vec2 gx,vec2 gy,float loose){
 float U=max(0.,(loose-.003)*581.),x=foamed(SLICKS,lays[3].zw,q,gx,gy).b-.48+SLICK.w*(foamed(LANES,lays[2].xy+.07,q,gx,gy).b-.48);
 return smoothstep(-SLICK.z,SLICK.z,x-mix(SLICK.x,SLICK.y,smoothstep(2.,13.,U))-.25*smoothstep(13.,22.,U));
}
// How much of a wide sky the waves behind hide from a facet that looks up at an angle, and how much more in a trough.
float seaOpen(float rise,float spread,float high){
 float v=max(rise,1.e-3)/(1.4142*spread),k=v<1.6?(1.-1.259*v+.396*v*v)/(3.535*v+2.181*v*v):0.;
 return pow(clamp(.5+.40*high-.02*high*high*high,.04,.995),k*1.15);
}
// Foam lies where the water was folded. The pattern decides which places hold it longest, so it tears into holes and lace and never
// fades like paint, and where it blows hard the old foam is drawn out into strands with the wind. x: share of the pixel it covers, y: how
// thick it lies, z: how it rises towards the light, w: how deep in its hollows one looks, 1 on top.
vec4 seaFoam(vec2 q,Sea s,float wide,float deep_,vec2 ahead,vec2 sun,float much,float loose,float tall){
 // The great waves carry the small ones up and press them together: it is on their crests that water breaks, and on their backs that
 // the old foam lies.
 float behind=dot(s.broad,LEEWAY)*5.;
 float far=max(wide,.35*deep_),blur=smoothstep(.4,14.,far),soft=.050+.065*blur,fresh=s.fresh-FOLDS.x+much+.11*clamp(tall,-2.,2.2),old=.86*s.old-FOLDS.y+much+.055*clamp(tall,-2.,2.)+.06*clamp(behind,-1.5,1.5);
 // Pixels as wide as the caps themselves know only how much of the sea is white in such a wind.
 float U=max(0.,(loose-.003)*581.),all_=min(.5,3.84e-6*pow(U,3.41))*smoothstep(6.,40.,far);
 if(max(fresh,old)<-.34-soft*3.)return vec4(all_,.5,0.,.6);
 vec2 gx=vec2(ahead.y,-ahead.x)*wide,gy=ahead*clamp(deep_,wide,wide*12.);float blown=smoothstep(9.5,18.,U);
 // The same tile in three sizes, each turned another way, so that none is seen to repeat and foam has its holes and heaps from whatever
 // distance. Beyond that each of them is as grey as it is on the mean.
 const vec4 EVEN=vec4(.44,.44,.48,.40);vec4 k=EVEN,e=EVEN,o=EVEN;float strand=EVEN.a,rope=EVEN.a,lane=EVEN.a;vec3 show=smoothstep(vec3(1.6,7.,30.),vec3(.5,2.4,10.),vec3(far));
 if(show.x>0.)k=mix(k,foamed(FINE,lays[0].xy,q,gx,gy),show.x);
 if(show.y>0.)e=mix(e,foamed(LUMPS,lays[0].zw,q,gx,gy),show.y);
 if(show.z>0.)o=mix(o,foamed(HEAPS,lays[1].xy,q,gx,gy),show.z);
 if(blown>0.){
  if(show.x>0.)strand=mix(strand,foamed(STRAND,lays[1].zw+.05*(e.br-.48),q,gx,gy).a,show.x);
  if(show.y>0.)rope=mix(rope,foamed(ROPES,lays[3].xy+.06*(o.br-.48),q,gx,gy).a,show.y);
  if(show.z>0.)lane=mix(lane,foamed(LANES,lays[2].xy+vec2(.05,.02)*(o.br-.48),q,gx,gy).a,show.z);
 }
 float hold=.62*k.r+.30*(k.g-.44)+.50*(e.r-.44)+.40*(o.r-.44),lace=mix(.70*k.r+.45*(e.r-.44)+.12*(k.g-.44)+.45*(o.r-.44),.40*strand+.62*rope+.45*lane-.27+.25*(k.r-.44)+.12*(e.r-.44),.85*blown),x=fresh+max(0.,fresh)+.62*(hold-.36)+.06,z=old+.95*(lace-.52);
 // A thin film first, and white only where bubbles lie on bubbles.
 float a=1./(1.+exp(-x/soft)),b=1./(1.+exp(-z/(soft*.7))),film=.24*(1.-blur)*smoothstep(-.14,.12,z);
 // It is heaped up in lumps of half a metre and more, and they are rough. Both are felt out a step further towards the light, where there is any.
 float top=.80*k.r+.20*k.g,rise=0.,near=smoothstep(.30,.09,wide)*seaFine;
 if(near>0.&&max(a,b)>.03){
  float s=.024+1.8*wide,S=.20+.9*wide;vec4 c=foamed(FINE,lays[0].xy,q+sun*s,gx,gy),C=foamed(LUMPS,lays[0].zw,q+sun*S,gx,gy);
  rise=near*(.4*clamp((top-.80*c.r-.20*c.g)*.18/s,-1.1,1.1)+.6*clamp((.6*e.b+.4*e.r-.6*C.b-.4*C.r)*.20/S,-1.,1.));
 }
 float body=sat(.30+1.7*max(0.,fresh+.10)+.35*(k.g-.30)+.8*(e.b-.48)+.7*(o.b-.48));
 return vec4(max(all_,max(a*mix(.55+.45*body,1.,blur),max(.70*b,film))),a*body+.18*b,rise*max(a,b),mix(smoothstep(.10,.78,.35*e.r+.65*o.r+.5*(o.b-.48)),smoothstep(.10,.78,top+.35*(e.b-.48)),show.x));
}
// Light that comes through a crest from behind, on its way to an eye that looks against it. What the water does to it is its length:
// a hand's breadth leaves it pale, a metre green, three teal, and more than that nothing. So it is only the lip of a steep crest that
// shines. Every ripple on it bends the ray, and one that climbs sooner is sooner out. sun: where the light is, level. ripple: slope of the
// small waves towards it. fold: how far the water has run together here, by which a crest is thinner than it lies at rest. w: how thin.
vec4 seaThrough(vec2 q,vec2 sun,vec4 force,float wide,float ripple,float fold){
 // How high the water stands at eight steps towards the light. Two vectors and no list: a list that is written in a loop makes the
 // compiler unroll all of it, and that takes seconds.
 const vec4 NEAR=vec4(0.,.16,.4,.75),FAR=vec4(1.25,2.,3.2,5.);vec4 a=vec4(0.),b=vec4(0.);
 for(int l=1;l<SEAFOUR-1;l++){
  float L=SIDE[l],lod=max(0.,log2(wide*${f(GRID,1)}/L)+.3),k=float(l);vec2 u[3],v=sun/L;vec3 w;seaPieces(q,l,u,w);
  for(int i=0;i<SEAFOUR-1;i++){
   float n=(i==0?w.x:i==1?w.y:w.z)*force[l];if(n<=0.)continue;vec2 o=i==0?u[0]:i==1?u[1]:u[2];
   #define TALL(x) textureLod(waves,vec3(o+v*x,k),lod).y
   a+=n*vec4(TALL(NEAR.x),TALL(NEAR.y),TALL(NEAR.z),TALL(NEAR.w));b+=n*vec4(TALL(FAR.x),TALL(FAR.y),TALL(FAR.z),TALL(FAR.w));
  }
 }
 // The first place where the ray is out again.
 float climb=.15+.75*ripple,S=0.;vec4 c=a-a.x-climb*NEAR,d=b-a.x-climb*FAR;bool in_=true;
 #define OUT(p0,p1,x0,x1) if(in_){if(p1<=0.){S=mix(x0,x1,p0/max(1.e-4,p0-p1));in_=false;}else S=x1;}
 OUT(0.,c.y,0.,NEAR.y)OUT(c.y,c.z,NEAR.y,NEAR.z)OUT(c.z,c.w,NEAR.z,NEAR.w)OUT(c.w,d.x,NEAR.w,FAR.x)OUT(d.x,d.y,FAR.x,FAR.y)OUT(d.y,d.z,FAR.y,FAR.z)OUT(d.z,d.w,FAR.z,FAR.w)
 float enter=in_?0.:smoothstep(.0,.42,(a.z-a.x)/NEAR.z-climb);if(enter<=0.)return vec4(0.);
 S*=clamp(1.15-fold,.18,1.);float see=exp(-1.3*S);
 return vec4(exp(-vec3(.66,.170,.165)*(.25+1.5*S))*(.55*see+.55*S*exp(-1.35*S)),see)*enter;
}
`;
// What the sea mirrors. Facets that lean towards the eye show more of themselves: with a mean slope m and a spread S, those seen
// follow Y exp(-(Y-m)^2/2S^2), Y the slope over the line of sight. Up to three looks into the sky cover them, each as wide
// as the share it stands for, one where they lie close together. s, V: slope and spread ahead and aside. n: a number by lot, new in every
// frame. high: how high the water stands here.
export const seaMirror=`
vec3 seaMirrored(vec3 d,vec3 up,vec3 A,vec3 B,float tn,float level,vec2 s,vec2 V,float spread,float high,float n,float rush,vec3 hidden,out float fresnel){
 float S=sqrt(max(V.x,1.e-7)),T=sqrt(max(V.y,1.e-7)),m=tn+s.x,e=.03+.15*tn;
 // A facet that looks away is hidden by the one before it.
 m=m>4.*e?m:e*log(1.+exp(m/e));
 float z=m/S,mid=.5*S*(z+sqrt(z*z+6.2832)),dev=S*inversesqrt(1.+1.33*exp(-clamp(z,-20.,20.)));
 // Seen flat, the high ones hide the steep sides of all the others, so the far sea mirrors the low sky, where the light is.
 float flat_=mix(1.,LAIN.w,smoothstep(.25,.03,tn));mid*=flat_;dev*=flat_;
 float all=0.,span=dev*level*(.8+.4*n);vec3 sum=vec3(0.);fresnel=0.;int taps=seaFine<.5?1:span>.055?3:span>.018?2:1;
 for(int i=0;i<taps;i++){
  float o=taps>2?float(i-1)*1.35+.35*(n-.5):taps>1?float(i)*1.5-.75+.35*(n-.5):0.,Y=max(mid+dev*o,.10*mid),w=exp(-.5*o*o)*Y,nn=1.+(Y-tn)*(Y-tn)+s.y*s.y;
  vec3 R=d+2.*level*Y/nn*(up-(Y-tn)*A-s.y*B);float rise=dot(R,up);R=normalize(R+up*max(0.,.0042-rise));
  float F=.02+.98*pow(1.-min(1.,level*Y*inversesqrt(nn)),5.),open=seaOpen(rise,spread,high);
  vec2 shake=(vec2(fract(n*7.31+float(i)*.618),fract(n*3.77+float(i)*.382))-.5)*(1.-.85*rush);
  float wide=2.4*Y*T,tall=2.4*(taps>2?1.35:taps>1?1.2:1.)*dev*level;vec4 k=lookUp(R,up,wide,tall,shake);
  if(k.a<.996){vec4 veil=veilOf(R);k.rgb+=(1.-k.a)*min(heavens(R,max(1.7,log2(max(wide,1.35*dev*level)*652.)))*veil.a+veil.rgb,GLARE);}
  // What a wave hides it mirrors itself, about half as bright.
  sum+=w*F*(mix(.5,1.,open)*k.rgb+(1.-open)*hidden);fresnel+=w*F;all+=w;
 }
 all=1./max(all,1.e-9);fresnel*=all;return sum*all;
}
`;
// A piece of open water as an eye gets it, in parts, for whoever has something to add: the mirrored world and how much of the light it is,
// what comes out of the water, the foam on it, and what flies over it (light and cover). d: the way one looks, far: how many metres.
// lies: where the water stands now, q: where it would rest. high: metres over the calm sea. key: light of the disk that gets here, cool:
// light of the sky, bright: how much day it is.
// tone.x: from blue water, 0, to green, tone.y: how much of the disk's light gets here past hills and clouds, tone.z: past the hills alone.
// What clouds hold up is not lost: about half of it comes down as light of the sky.
// n: a number by lot. rush: 1 where the sea goes by so fast that no picture before this one can help.
export const seaLit=seaMirror+`
struct Lit{vec3 mirror;float share;vec3 body,froth;vec4 foam;vec2 slope;float loose;vec4 mist;};
Lit seaLit(vec3 d,float far,vec2 lies,vec2 q,float high,vec4 force,vec4 mood,vec3 key,vec3 cool,float bright,vec3 tone,float n,float rush){
 vec3 up=upAt(lies);float soft=mix(tone.z,tone.y,.5),fp=far*lens.x,down=-dot(d,up),level=sqrt(max(1.e-6,1.-down*down)),tn=down/level;
 vec2 ahead=normalize(d.xz+vec2(0.,1.e-6)),side=vec2(ahead.y,-ahead.x);
 vec3 A=normalize(d+up*down+ahead.xyy*vec3(1.e-6,0.,1.e-6)),B=cross(up,A);
 float flat_=fp/max(down,1.e-3),deep_,slick=seaSlick(q,side*fp,ahead*clamp(flat_,fp,fp*14.),mood.x);
 vec4 lain=force*mix(vec4(1.),vec4(1.,1.,mix(1.,LAIN.y,smoothstep(.02,.15,fp)),LAIN.x),slick);Sea w=seaHere(q,ahead,fp,flat_,tn,lain,mood.x*mix(1.,LAIN.z,slick),deep_);
 // Wake and surf have slopes and foam of their own.
 float mine=0.;seaTouched(q,fp,w.slope,mine);if(mine>.004)w.fresh=max(w.fresh,FOLDS.x-.34+.62*mine),w.old=max(w.old,(.46+.62*mine)*smoothstep(0.,.18,mine));
 float tall=high/max(.2,seaTall);
 vec2 s=vec2(dot(w.slope,ahead),dot(w.slope,side)),V=vec2(dot(w.loose,vec3(ahead*ahead,2.*ahead.x*ahead.y)),dot(w.loose,vec3(side*side,2.*side.x*side.y)));
 // What was left out comes back as flakes: a pixel holds few facets, and a few are no mean, they glint.
 float give_=w.left*FLAKE.w*smoothstep(.01,.20,fp);vec2 grain=vec2(0.);
 if(give_>1.e-5){grain=seaGrain(q,ahead,fp,flat_,FLAKE.z);s+=sqrt(give_)*grain.yx;V+=SOFT*give_;}
 vec2 sun=normalize(sunDir.xz+vec2(0.,1.e-6));
 vec4 foam=seaFoam(q,w,fp,deep_,ahead,sun,mood.y,mood.x,tall);
 float below_=sat(1.6*(w.old-.30))*(1.-foam.x);
 // What comes back from inside the water. The light went in through the faces turned to the hole and spreads on its way, so the waves have
 // a lit and a dark side wherever one stands, softly, and the smallest of them leave next to no trace. It gathers in the thin tops. From
 // high up a wave with two sides would make the sea look like hammered metal: there it is the wind that shows, by how rough it is.
 float aloft=smoothstep(.05,.7,fp),sunny=max(.12,normalize(sunDir).y),faced=max(0.,1.-dot(mix(1.5*w.broad+.8*(w.slope-w.broad),1.15*w.slope+1.3*w.swell,aloft),sun)/sunny);faced*=faced;
 float thin=smoothstep(-1.7,1.9,tall+4.5*s.x)+.8*smoothstep(.44,.74,w.fresh);
 // Near the coast the water is milky, down to where it lies knee-deep. It glows green in its tops, and by the light of the sky alone, so a
 // cliff takes little of that away. Where the disk reaches the floor, most of the light comes from there. What the floor and the water over
 // it give back is added by whoever knows them.
 float off_=smoothstep(8.,45.,mood.w),sunk=max(0.,mood.w),plumb=smoothstep(.2,.8,down)*(1.-off_)*(1.-.5*soft); // plumb: how steeply one looks down through it, where its floor is a dark one
 vec3 deep=mix(vec3(.0011,.0055,.0135),mix(vec3(.0036,.0445,.063),mix(vec3(.0062,.031,.078),vec3(.0062,.044,.073),tone.x),max(off_,1.-GLOW.y)),mix(.36,mix(.02,.14,off_)+mix(.95,.62,off_)*thin,smoothstep(5.,.4,fp))*mix(mix(.58,.36,plumb),.35+.65*sat(down),max(off_,.35*(1.-plumb))));
 deep*=bright*mix(1.,(.34+1.85*faced/(faced+1.5))*(1.-1.5*clamp(dot(w.slope-w.broad,sun),-.35,.35)*(1.-aloft))*mix(mix(GLOW.x,.30,off_),1.,soft),.85-.40*smoothstep(1.2,5.,fp))*mix(1.,max(.3,.35+.65*force.w),aloft);
 deep*=mix(mix(GLOW.z,GLOW.w,soft)*(1.-exp(-2.5*sunk))*mix(1.,HOLLOW.x*(1.-.35*plumb),smoothstep(HOLLOW.y,HOLLOW.z,sunk)),1.,off_)*mix(vec3(1.),shaded(soft),off_);
 float F;vec3 sky=seaMirrored(d,up,A,B,tn,level,s,V,.20,tall,n,rush,deep*1.4+cool*.05,F);
 // The light of the sky as it stands behind this water, for all that is white: foam under a grey sky is nearly as bright as that sky.
 // In a gale the air over the waves is white too and hands the light on, so foam stands out against black water under the darkest cloud.
 float gale=smoothstep(13.,26.,(mood.x-.003)*581.);vec3 dome=min(sky/max(F,.02),vec3(.16));dome=mix(cool*1.35,dome,mix(.2,.45,tone.z));dome=mix(dome,min(dome*4.5,vec3(.26)),gale);
 // What stands before the disk hides a part of the sky as well.
 dome*=shaded(tone.z)*(.6+.4*tone.z);
 deep+=vec3(.010,.038,.043)*(.35*key+dome)*below_*(1.+2.*smoothstep(12.,24.,(mood.x-.003)*581.));
 vec4 thru=vec4(0.);float faces=dot(w.slope,sun),back=smoothstep(.05,.75,dot(ahead,sun))*smoothstep(500.,220.,far)*smoothstep(.06,.12,faces)*smoothstep(-.6,-.2,tall);
 if(back>0.)thru=seaThrough(q,sun,force,fp,faces-dot(w.broad,sun),sat(w.fresh))*back;
 vec3 N=normalize(vec3(-w.slope.x,1.,-w.slope.y)),L=normalize(sunDir);float lit_=sat((dot(N,L)+foam.z+.16)/1.16),turned_=sat(.46+dot(N.xz,sun)*1.3+.5*foam.z),hollow=mix(.42+.80*foam.w,.80+.25*foam.w,smoothstep(.4,.9,foam.y));
 // Foam is white on the side of the light, blue and grey on the other, and at the lip of a crest the light comes through it.
 vec3 white_=vec3(.80,.81,.82)*(mix(key,vec3(dot(key,vec3(.40,.45,.15))),.5)*(.03+.86*lit_*hollow+.30*thru.w*LIP)+dome*(.42+1.1*turned_)*hollow*hollow)*(.42+.66*foam.y);
 // Where it blows a gale the air over the water is full of it: every crest stands before a paler one, and the last ones are gone in the
 // colour of the sky that stands behind them. The mist is as high as the waves, so from far up one looks through it.
 float mist=gale*(1.-exp(-far*min(1.,22./max(22.,eye.y))*.0022))*.92;vec3 behind=vec3(0.);
 if(mist>.01){vec4 k=lookUp(normalize(vec3(d.x,.035*level,d.z)),up,.10,.05,vec2(0.));behind=k.rgb/max(k.a,.05);}
 return Lit(sky*vec3(1.004,1.08,1.17),F,deep+key*thru.rgb*LIP,white_,foam,w.slope,w.loose.x+w.loose.y,vec4(.045*dome+.85*behind+key*(.045+.30*pow(sat(dot(d,normalize(sunDir))),9.)),mist));
}
`;
// What of the look is tried out in the small page. CALM: between which widths of a pixel, over the side of a square, its waves go and come,
// how much of what goes still blurs, and how much of a pixel's reach along the sea counts as width. KEEN: from which width of a pixel on, in
// metres, the shortest waves of each square are no longer all seen. FLAKE: how long what went comes back, aside and along, over the pixel's
// reach along the sea, how large, by twos, and how much of it. SOFT: how much of that is blur. SLICK: how rare slicks are in light wind and
// in a gale, how soft their edges, how much the finer pattern says. LAIN: what stays in them of the ripples, of waves of a few metres, and
// of the slopes too fine for the squares; w: how steep the far sea still looks. LIP: how much light comes through a crest.
// GLOW: near the coast, what a shadow leaves of the water's own light, how green that is, and how much of it there is over a floor in the
// shade and over a lit one. HOLLOW: how much of that is left over deep hollows, and between which depths it goes.
export const seaTrim='const vec4 CALM=vec4(.04,.007,.022,.03),FLAKE=vec4(.5,.36,1.2,1.),SLICK=vec4(-.2,.1,.04,.7),LAIN=vec4(.2,.5,.15,.28);const vec4 KEEN=vec4(3.,.55,.11,.045),GLOW=vec4(1.15,.85,1.2,.85);const vec3 HOLLOW=vec3(.50,2.,15.);const float LIP=.5,SOFT=.03;\n';
export const seaMain=seaLit+`
void main(){
 vec4 g=texelFetch(spot,ivec2(gl_FragCoord.xy),0);if(g.x<=0.)discard;
 vec3 d=normalize(sight(uv)),P=d*g.x;vec2 lies=unbent(P).xz,q=lies-g.yz;
 float day=smoothstep(-.19,.34,sunDir.y),bright=.25+.85*day,high=g.w-1000.*floor(g.w*.001+.5);
 vec3 key=lampLight()*day,cool=vec3(.030,.044,.066)*bright;vec4 force=seaForce(q),mood=seaMood(q);
 Lit w=seaLit(d,g.x,lies,q,high,force,mood,key,cool,bright,vec3(.4,1.,1.),white(gl_FragCoord.xy),0.);
 vec3 col=mix(mix(w.mirror+(1.-w.share)*w.body,w.froth,w.foam.x),w.mist.rgb,w.mist.a);
 if(mode>.5&&mode<1.5)col=vec3(w.foam.x);else if(mode>1.5)col=vec3(.5+.5*w.slope,0.);
 vec4 haze=airTo(P,0.);if(mode<.5)col=col*haze.a+haze.rgb;
 frag=vec4(max(col,vec3(0.)),1.);
}`;

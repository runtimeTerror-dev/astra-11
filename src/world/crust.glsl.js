// Shaders of the ground at arm's length, see world/crust.js.
export const GRAIN=1024,SKINS=7,RISE=.056; // texels, layers, height of a full tile from 0 to 1
const crustNoise=`
const float TAU=6.2831853,RISE=${RISE};
float sat(float x){return clamp(x,0.,1.);}
uvec3 stir(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 dice(ivec2 c,int k){return vec3(stir(uvec3(ivec3(c,k)+4096)))/4294967295.;}
ivec2 lap(ivec2 c,int n){return (c%n+n)%n;}
// Gradient noise that closes on itself after n cells.
float wave(vec2 p,int n,int k){
 p*=float(n);vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);ivec2 c=ivec2(i);vec4 v;
 for(int j=0;j<4;j++){ivec2 o=ivec2(j&1,j>>1);float a=TAU*dice(lap(c+o,n),k).x;v[j]=dot(vec2(cos(a),sin(a)),f-vec2(o));}
 return mix(mix(v.x,v.y,u.x),mix(v.z,v.w,u.x),u.y)*1.5;
}
float heap(vec2 p,int n,int k,int many,float fade){float s=0.,a=1.;for(int i=0;i<many;i++){s+=a*wave(p,n,k+i);a*=fade;n*=2;}return s;}
// Nearest site of a jittered grid: distance to the border and the way to the
// site, both in tiles.
vec3 cells(vec2 p,int n,int k,float loose,out ivec2 id){
 p*=float(n);vec2 i=floor(p),f=p-i,near;ivec2 c=ivec2(i),m;float d=99.,e=99.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 o=ivec2(x,y);vec2 r=vec2(o)+.5+loose*(dice(lap(c+o,n),k).xy-.5)-f;float l=dot(r,r);
  if(l<d){d=l;near=r;m=o;}
 }
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){
  ivec2 o=m+ivec2(x,y);vec2 r=vec2(o)+.5+loose*(dice(lap(c+o,n),k).xy-.5)-f,s=r-near;float l=dot(s,s);
  if(l>1.e-4)e=min(e,dot(.5*(r+near),s)/sqrt(l));
 }
 id=lap(c+m,n);return vec3(e,-near)/float(n);
}
// Angular stones, one to a cell at most: planes that lean together, cut off by
// a tilted top. Returns height and a number that belongs to the stone.
vec2 stones(vec2 p,int n,int k,float share,float tall){
 p*=float(n);vec2 i=floor(p),f=p-i,best=vec2(-9.,0.);ivec2 c=ivec2(i);
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 o=ivec2(x,y),id=lap(c+o,n);vec3 a=dice(id,k),b=dice(id,k+1);
  if(b.z>share)continue;
  vec2 v=f-vec2(o)-.5-.62*(a.xy-.5);float r=mix(.20,.56,a.z*a.z);
  if(dot(v,v)>r*r*2.2)continue;
  float t=TAU*b.x,h=tall*r*(.45+.75*b.y)+dot(v,vec2(cos(t*7.),sin(t*7.)))*.55*tall;
  for(int j=0;j<6;j++){
   float z=fract(b.x*17.3+float(j)*.618),q=t+(float(j)+.75*(z-.5))*TAU/6.;
   h=min(h,(r*(.70+.42*fract(z*9.7))-dot(v,vec2(cos(q),sin(q))))*(1.1+2.2*fract(z*5.3)));
  }
  if(h>best.x)best=vec2(h,fract(a.z*31.7+b.y));
 }
 best.x/=float(n);return best;
}
// Stone breaks along planes: a smooth noise seen through flat pieces. Each piece
// has the noise's height and lie at its own middle, so they meet in ridges and
// small ledges. n must be even. tall is the height of the noise.
float facet(vec2 p,ivec2 n,int k,float tall){
 p*=vec2(n);vec2 i=floor(p),f=p-i,site;ivec2 c=ivec2(i),m;float d=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 o=ivec2(x,y);vec2 s=vec2(o)+.5+.92*(dice(((c+o)%n+n)%n,k).xy-.5),v=f-s;float l=dot(v,v);
  if(l<d){d=l;site=s;m=o;}
 }
 vec2 w=(i+site)*.5,b=floor(w),g=w-b,u=g*g*g*(g*(g*6.-15.)+10.),du=30.*g*g*(g*(g-2.)+1.);n/=2;ivec2 e=ivec2(b);vec4 v;vec2 a[4];
 for(int q=0;q<4;q++){ivec2 o=ivec2(q&1,q>>1);float t=TAU*dice(((e+o)%n+n)%n,k+7).x;a[q]=vec2(cos(t),sin(t));v[q]=dot(a[q],g-vec2(o));}
 vec2 to=mix(mix(a[0],a[1],u.x),mix(a[2],a[3],u.x),u.y)+du*vec2(mix(v.y-v.x,v.w-v.z,u.y),mix(v.z-v.x,v.w-v.y,u.x));
 return tall*(mix(mix(v.x,v.y,u.x),mix(v.z,v.w,u.x),u.y)+dot(f-site,to)*.5);
}
// What is too small to have a shape of its own.
float grain(vec2 p){return .0011*wave(p,64,143)+.00085*wave(p,130,142)+.00055*wave(p,250,140)+.0003*wave(p,470,141);}
float pits(vec2 p,int n,int k,float share){
 p*=float(n);vec2 i=floor(p),f=p-i;ivec2 c=ivec2(i);float h=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 o=ivec2(x,y);vec3 a=dice(lap(c+o,n),k);float s=fract(a.z*13.7);if(s>share)continue;
  float r=.12+.36*a.z;h=max(h,(1.-smoothstep(r*.4,r,length(f-vec2(o)-.5-.5*(a.xy-.5))))*r);
 }
 return h/float(n);
}
`;
export const crustSkins=[
// Fractured basalt. Flows that cooled, cracked, and were pushed about: slabs
// break into slabs by straight cuts that stop at older cuts, and every piece
// has settled at its own height. Some faces are worn, some are hackly.
`vec2 skin(vec2 p){
 vec2 bend=vec2(heap(p,4,10,3,.5),heap(p,4,20,3,.5))*.020+vec2(heap(p,56,30,3,.6),heap(p,56,40,3,.6))*.0011;
 vec2 s=p+bend;ivec2 id;
 float worn=smoothstep(-.12,.38,heap(p+.31,3,50,3,.5)),h=0.,tone=0.,edge=9.;
 vec3 c=cells(s,5,1,.95,id),r=dice(id,2);
 vec2 at=c.yz,mid=vec2(0.);float size=.5/5.,turn=TAU*r.x,seed=0.;
 h=(r.y-.5)*.022+dot(at,dice(id,3).xy-.5)*.28;tone=r.z-.5;
 float ragged=.5+sat(.5+heap(p,19,60,2,.6));
 edge=c.x-.0026*ragged*smoothstep(.1,1.,r.y+.3*wave(p,9,61));int cuts=1+int(4.5*fract(r.z*7.31));
 for(int i=0;i<5;i++){
  if(i>=cuts)break;
  vec3 a=dice(id*8+ivec2(i,int(seed)),4),b;
  turn+=TAU*.25+1.1*(a.x-.5);vec2 n=vec2(cos(turn),sin(turn));
  float off=(a.y-.5)*.8*size,d=dot(at-mid,n)-off,side=d<0.?-1.:1.;
  // Most joints are closed to a hair. A few gape.
  edge=min(edge,abs(d)+.0006-.0034*pow(.75,float(i))*ragged*smoothstep(.6,1.,a.z));
  mid+=n*(off+side*size*.5);size*=.80;seed=mod(seed*2.+(side>0.?1.:0.)+3.,997.);
  a=dice(id*8+ivec2(i,int(seed)),6);b=dice(id*8+ivec2(i,int(seed)),5);
  h+=(a.x-.5)*.12*size+dot(at-mid,b.xy-.5)*.24;tone=mix(tone,a.y-.5,.4);
 }
 float gap=smoothstep(.0006,-.0009,edge),chip=1.-sat(edge/mix(.0022,.0075,worn));
 h-=.0024*chip*chip*(1.-gap);
 float hack=mix(1.,.16,worn);
 h+=.0030*heap(p,9,100,2,.45)+hack*(facet(s,ivec2(26,18),120,.0068)+facet(s,ivec2(64,48),121,.0024));
 float deep=-.013+.004*heap(p,24,110,3,.6);deep+=stones(p,120,130,.6,.7).x*.8;
 h=mix(h,min(deep,h-.0015),gap);
 h+=grain(p)*mix(1.15,.7,worn);
 return vec2(h,.5+.42*tone+.14*heap(p,14,150,4,.6)+.11*wave(p,170,153)-.22*gap);
}`,
// Clinker: angular stones of every size, heaped in drifts, half sunk in ash.
`vec2 skin(vec2 p){
 float drift=heap(p,4,10,3,.55),h=.0060*drift+.0016*heap(p,17,20,3,.5),tone=-.14;
 float ground=h;
 vec2 q=p+vec2(heap(p,40,30,2,.6),heap(p,40,40,2,.6))*.0011;
 int n=6;float share=.40;
 for(int i=0;i<6;i++){
  // Small stones lie thick where the drift is high, large ones anywhere.
  float dense=share*(i<2?1.:.35+1.15*smoothstep(-.45,.45,drift+.35*wave(p,9+4*i,50+i)));
  vec2 s=stones(q,n,60+10*i,dense,.85);
  float top=ground+s.x-.30/float(n)*(i<3?.55:.32);
  if(top>h){tone=mix(tone,(s.y-.5)*.9+.10,smoothstep(0.,.0008,top-h));h=top;}
  n=n*2+1;share=min(.9,share+.12);ground=mix(ground,h,.55);
 }
 h+=.0010*wave(p,110,140)+.0005*wave(p,240,141)+.00025*wave(p,470,142);
 return vec2(h-.004,.5+.42*tone+.07*heap(p,60,150,3,.6));
}`,
// Ropy lava. Lobes that swelled and stopped, their skin pushed into folds.
`vec2 skin(vec2 p){
 vec2 s=p+vec2(heap(p,5,10,3,.5),heap(p,5,20,3,.5))*.030+vec2(heap(p,33,30,2,.5),heap(p,33,40,2,.5))*.0022;
 ivec2 id;vec3 c=cells(s,7,1,.9,id);vec3 r=dice(id,2),b=dice(id,3);
 float t=TAU*r.x;vec2 d=vec2(cos(t),sin(t)),v=vec2(dot(c.yz,d),dot(c.yz,vec2(-d.y,d.x)));
 float swell=sqrt(sat(c.x/.045)),h=(r.y-.5)*.014+.015*swell;
 ivec2 id2;vec3 toe=cells(s+.37,19,4,.95,id2);vec3 r2=dice(id2,5);
 h+=.0050*sqrt(sat(toe.x/.013))*(.3+r2.x)+(r2.y-.5)*.0030;
 // Ropes bow downstream and bunch up toward the front of a lobe.
 float u=v.x+3.4*v.y*v.y+.011*heap(p,11,60,3,.55),many=smoothstep(-.03,.35,heap(p,6,70,2,.5)+.55*r.z-.12);
 float f=u*(118.+50.*b.x),rope=abs(fract(f)-.5)*2.;rope=1.-rope*rope;
 float at=smoothstep(.0,.012,c.x)*many;
 h+=.0021*at*(rope-.5)*(.55+.6*wave(p,23,75));
 float crack=abs(v.y+.006*heap(p,20,80,3,.6))-.0017*(1.3-b.y)*sat(1.-abs(v.x)/.05);
 float split=b.z<.55?smoothstep(.0014,-.0006,crack)*smoothstep(.055,.03,abs(v.x)):0.;
 h=mix(h,-.012+.002*heap(p,40,85,2,.5),split*.9);
 h+=.0022*heap(p,13,90,3,.5)+.00045*wave(p,130,140)+.00022*wave(p,300,141);
 h-=.35*pits(p,170,130,.25)*smoothstep(.004,.01,c.x);
 return vec2(h-.008,.46+.20*(r.z-.5)+.16*(r2.z-.5)+.10*at*(rope-.5)+.06*heap(p,40,150,3,.6));
}`,
// Ash in the wind: long low ripples, small ones on their backs, stones that
// gather a tail behind them.
`vec2 skin(vec2 p){
 vec2 s=p+vec2(heap(p,4,10,3,.5),heap(p,4,20,3,.5))*.030;
 float big=heap(p,3,30,2,.5),h=.0045*big;
 float a=fract(17.*s.x+6.*s.y+.35*wave(p,9,40)),b=fract(47.*s.x+22.*s.y+.8*wave(p,14,41)+.4*wave(p,37,42));
 // A gentle back and a steep lee.
 float r1=a<.72?a/.72:(1.-a)/.28,r2=b<.68?b/.68:(1.-b)/.32;r1=r1*r1*(3.-2.*r1);r2=r2*r2*(3.-2.*r2);
 float k1=smoothstep(-.35,.45,wave(p,5,50)+.4*wave(p,11,51)),k2=smoothstep(-.25,.45,wave(p,8,52)+.3*big);
 h+=.0024*r1*k1+.00105*r2*k2*(1.-.55*r1*k1);
 float tone=.10*(r1-.5)*k1+.10*(r2-.5)*k2;
 h+=.00035*wave(p,110,140)+.00022*wave(p,260,141)+.00016*wave(p,500,142);
 float base=h;
 int n=11;
 for(int i=0;i<5;i++){
  float dense=(i==0?.10:.06+.50*smoothstep(-.15,.5,wave(p,7+3*i,60+i)-.06*float(i)));
  vec2 g=stones(p,n,70+10*i,dense,.8);float top=base+g.x-.08/float(n);
  if(top>h){tone=mix(tone,(g.y-.5)*.30-.86,smoothstep(0.,.0004,top-h));h=top;}
  n=n*2+3;
 }
 return vec2(h-.002,.56+.5*tone+.05*heap(p,90,150,3,.6));
}`,
// The young skin of melt. It was drawn out along x while it froze: strands run that way, with long narrow windows between them that close one after the
// other, and across them lie the ridges it left each time the seam stuck and went on. Later it breaks into flakes, flakes into smaller ones.
// y says how late a place is covered: from .3 up the windows between the strands, below that how far it is to the nearest crack.
`float drawn(vec2 p,ivec2 n,int k){
 p*=vec2(n);vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);ivec2 c=ivec2(i);vec4 v;
 for(int j=0;j<4;j++){ivec2 o=ivec2(j&1,j>>1);float a=TAU*dice(((c+o)%n+n)%n,k).x;v[j]=dot(vec2(cos(a),sin(a)),f-vec2(o));}
 return mix(mix(v.x,v.y,u.x),mix(v.z,v.w,u.x),u.y)*1.5;
}
vec2 skin(vec2 p){
 vec2 s=p+vec2(heap(p,5,10,4,.55),heap(p,5,20,4,.55))*.022,zig=vec2(wave(p,31,30),wave(p,31,40))*.0040+vec2(wave(p,90,31),wave(p,90,41))*.0012;
 ivec2 i1,i2,i3;vec3 c=cells(s+zig,6,1,.95,i1),d=cells(s+zig*.8+.21,15,4,.95,i2),t=cells(s+zig*.5+.43,38,7,.95,i3);
 float rag=1.+.6*wave(p,47,50),e=min(min(c.x*rag,d.x*rag+.012+.010*wave(p,7,55)),t.x*rag+.026+.008*wave(p,11,56));
 float w1=drawn(s,ivec2(5,31),60),w2=drawn(s,ivec2(11,79),61),w3=drawn(s,ivec2(23,190),62),w4=drawn(s,ivec2(47,430),63),window=.5+.62*(w1+.62*w2+.36*w3+.2*w4)/1.25;
 float strands=.0013*(1.-abs(w1)*2.)+.0010*w2+.0006*w3+.0003*w4;
 float u=s.x*19.+.9*heap(p,5,70,2,.5)+.5*drawn(s,ivec2(4,23),71),r=fract(u);r=r<.7?r/.7:(1.-r)/.3;r=r*r*(3.-2.*r);
 float stuck=smoothstep(-.25,.45,heap(p,6,75,2,.5)),fold=smoothstep(.22,.6,heap(p,5,80,2,.5)),g=s.x*96.+2.4*heap(p,9,85,3,.5)+9.*sq(fract(s.y*4.)-.5),v=abs(fract(g)-.5)*2.;
 float h=.0055*heap(p,4,90,3,.5)+strands*(1.-.5*fold)+.0022*r*stuck+.0021*(1.-v*v)*fold;
 h+=.0042*sqrt(sat(c.x/.016))+.0018*sqrt(sat(d.x/.008))+(dice(i1,3).x-.5)*.0035+(dice(i2,5).x-.5)*.0018+grain(p)*.5-.25*pits(p,190,130,.18);
 return vec2(h-.006,min(sat(e/.05),.30+.70*sat(1.-window)));
}`,
// A broken face: planes within planes, with the odd crack. For cliffs, for big
// rock and for the grain of small.
`vec2 skin(vec2 p){
 vec2 s=p+vec2(heap(p,3,10,4,.5),heap(p,3,20,4,.5))*.030+vec2(heap(p,50,30,3,.6),heap(p,50,40,3,.6))*.0013;
 float big=facet(s,ivec2(6,4),50,.042),some=facet(s,ivec2(18,12),51,.0185),h=big+some;
 float rough=smoothstep(-.30,.30,wave(p,6,70)+.4*wave(p,15,71));
 h+=mix(.25,1.,rough)*(facet(s,ivec2(38,54),52,.0062)+facet(s,ivec2(110,84),53,.0021));
 ivec2 id;vec3 c=cells(s+.4,7,80,.95,id);float open_=smoothstep(.45,1.,dice(id,81).x+.35*wave(p,13,82));
 float gap=smoothstep(.0014*open_+.0002,-.0004,c.x-.0014*open_);
 h-=gap*(.004+.009*open_);
 h+=.0014*heap(p,28,90,2,.55)+grain(p)*mix(.75,1.15,rough)-.6*pits(p,210,135,.34*smoothstep(-.1,.5,heap(p,7,136,2,.5)))*(1.-gap);
 return vec2(h,.5+5.5*(big+1.4*some)+.17*heap(p,14,150,4,.6)+.20*wave(p,190,153)+.16*wave(p,83,154)-.2*gap);
}`,
// Melt that lies open, seen from above: hot and less hot of it drawn out along x into bands and threads, and folded over again and again by the stream.
// y: how hot, spread about .5. The height is that of the wrinkles a skin gets while it is still soft.
`float drawn(vec2 p,ivec2 n,int k){
 p*=vec2(n);vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);ivec2 c=ivec2(i);vec4 v;
 for(int j=0;j<4;j++){ivec2 o=ivec2(j&1,j>>1);float a=TAU*dice(((c+o)%n+n)%n,k).x;v[j]=dot(vec2(cos(a),sin(a)),f-vec2(o));}
 return mix(mix(v.x,v.y,u.x),mix(v.z,v.w,u.x),u.y)*1.5;
}
vec2 skin(vec2 p){
 vec2 q=p+vec2(heap(p,2,10,3,.5),heap(p,2,20,3,.5))*vec2(.10,.13);
 q+=vec2(heap(q,5,30,3,.5),heap(q,5,40,3,.5))*vec2(.035,.055);
 q+=vec2(heap(q,13,50,3,.55),heap(q,13,60,3,.55))*vec2(.010,.017);
 q+=vec2(wave(q,41,65),wave(q,41,66))*vec2(.0025,.0045);
 float a=drawn(q,ivec2(2,9),70),b=drawn(q,ivec2(4,23),71),c=drawn(q,ivec2(9,58),72),d=drawn(q,ivec2(21,150),73),e=drawn(q,ivec2(47,370),74);
 float thread=1.-2.*abs(b),m=.55*a+.45*b+.34*c+.24*d+.13*e+.12*thread;
 float fold=heap(p,5,80,2,.5),r=abs(fract(q.y*31.+1.7*heap(p,7,85,3,.5))-.5)*2.;
 float h=.0035*heap(p,6,90,3,.5)+.0012*c+.0011*d+.0006*e+.0016*(1.-r*r)*smoothstep(-.1,.4,fold)+grain(p)*.25;
 return vec2(h,.5+1.05*m);
}`];
// Heights twice as fine as the tile, so that thin cracks come out smooth.
export const crustRelief=k=>crustNoise+`float sq(float x){return x*x;}\n`+crustSkins[k]+`
void main(){vec2 a=skin(uv);float h=a.x/(.5*RISE);h*=h;a.x*=inversesqrt(sqrt(1.+h*h));frag=vec4(a,0.,1.);}`;
// Slope, height, and how much sky a texel sees times how pale it is.
export const crustFinish=`uniform sampler2D raw;uniform float skin;
const float RISE=${RISE};
float H(ivec2 p){return texelFetch(raw,p&2047,0).r;}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy)*2;
 vec4 a=vec4(H(p),H(p+ivec2(1,0)),H(p+ivec2(0,1)),H(p+1));float h=dot(a,vec4(.25)),tone=0.;
 for(int i=0;i<4;i++)tone+=.25*texelFetch(raw,(p+ivec2(i&1,i>>1))&2047,0).g;
 vec2 e=vec2(H(p+ivec2(2,0))+H(p+ivec2(2,1))-H(p-ivec2(1,0))-H(p+ivec2(-1,1)),H(p+ivec2(0,2))+H(p+ivec2(1,2))-H(p-ivec2(0,1))-H(p+ivec2(1,-1)))*(2048./6.);
 // Horizon in twelve directions, near and far.
 float open_=0.;
 for(int i=0;i<12;i++){
  float t=(float(i)+.37)*.5235988,rise=0.;vec2 d=vec2(cos(t),sin(t));
  for(int j=0;j<9;j++){float r=1.6*exp2(float(j)*.72);rise=max(rise,(H(p+ivec2(floor(d*r+.5)))-h)*2048./r*(1.-float(j)*.055));}
  open_+=1.-rise/sqrt(1.+rise*rise);
 }
 open_/=12.;
 // What sticks out is scoured pale, what lies deep stays dark.
 float round_=0.;for(int i=0;i<8;i++){float t=float(i)*.7854+.2;round_+=H(p+ivec2(floor(vec2(cos(t),sin(t))*(i%2==0?3.6:7.5)+.5)));}
 open_*=clamp(1.+(h-round_/8.)*200.,.8,1.18);
 frag=vec4(e*.25+.5,h/RISE+.5,open_*(.30+1.4*tone)*.70);
 if(skin==4.||skin==6.)frag.a=tone;
}`;
export const crustShrink=`uniform sampler2D raw;
void main(){ivec2 p=ivec2(gl_FragCoord.xy)*4;float h=0.;for(int i=0;i<16;i++)h+=texelFetch(raw,(p+ivec2(i&3,i>>2))&2047,0).r;frag=vec4(h/(16.*${RISE}),0.,0.,1.);}`;

// Where the tiles lie. Rock comes at three sizes and ash at two. Bands of a
// slow noise each cut their own piece out of a tile and turn it, so that no
// repeat is ever seen, and where two bands meet the higher stone wins. These
// are functions because the generator is spelled out before this file is read.
export function crustShape(){return `
uniform vec4 laid[5],bands[3]; // phase at the origin, turn over length
const float RISE=.056,MID=1.,FINE=.6,SOFT=1.5,HOLD=.8; // SOFT: the biggest tile is blurred this wide, in metres. HOLD: how many mips softer than its samples the land takes a tile, or edges turn into stairs
float lot(int a,int b){return texelFetch(rng,ivec2(a,b)&255,0).r;}
vec2 upon(vec4 o,vec2 q){return o.xy+vec2(o.z*q.x-o.w*q.y,o.w*q.x+o.z*q.y);}
float bandOf(int j,vec2 q){
 vec2 p=upon(bands[j],q),i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec4 r=texelFetch(rng,ivec2(i)&255,0); // the place and its neighbours, see lotsShape
 return 9.*mix(mix(r.x,r.y,f.x),mix(r.z,r.w,f.x),f.y);
}
// What band i cuts: shift, quarter turns, kind of rock.
vec4 piece(int j,float i){
 int k=int(i)*5+j*37;float r=lot(k,60+j);
 return vec4(lot(k,7),lot(k,21),floor(3.99*lot(k,43)),j==0?5.:r<.38?0.:r<.62?5.:r<.86?1.:2.);
}
vec2 turned(vec2 v,float r){return r<1.?v:r<2.?vec2(-v.y,v.x):r<3.?-v:vec2(v.y,-v.x);}
vec2 unturned(vec2 v,float r){return r<1.?v:r<2.?vec2(v.y,-v.x):r<3.?-v:vec2(-v.y,v.x);}
float bandEdge(float t,float under,float over){return smoothstep(-.12,.12,1.2*t-.6+.45*(over-under));}
// Seen from above a cliff is a line, so stones drawn from there would run down
// it like wax. The steeper the land, the less of them it takes. The shading draws
// cliffs from the side and puts back what is missing.
float laysOn(float steep){return 1.-.9*smoothstep(.8,1.8,steep);}
// Steep rock stands in crags and ledges. Flat ground, which always keeps some of
// its ash, is calm enough to set a craft down on and to see the country from.
// Ash is in the soil map, so generator and shading agree about it.
float bigOf(float ash){return mix(1.25,.28,smoothstep(.1,.36,ash));}
// The mip of the biggest tile for samples this far apart.
float bigLod(float held){return log2(max(held*1.74,SOFT)*1024.*length(laid[0].zw));}
// How high the ash stands among the stones, in metres. It lies no deeper than a
// man over the great slabs, or every gully would be a ditch in it.
float fillOf(float ash,float swell){float a=mix(-3.3,1.5,ash),b=swell+mix(-2.6,1.2,smoothstep(.15,.5,ash)),k=max(.8-abs(a-b),0.);return min(a,b)-.3125*k*k;}
// Land this steep has only part of the relief laid on from above.
float leanOf(float steep){return 1.-.55*smoothstep(.9,2.4,steep);}
`}
// The same relief as ground to stand on. h and ash are changed in place.
export function crustLand(){return crustShape()+`
uniform sampler2DArray rise;
float rockAt(int j,vec2 q){
 vec2 p=upon(laid[j],q);float b=bandOf(j,q),i=floor(b),lod=j==0?bigLod(texel)-1.:log2(texel*512.*length(laid[j].zw))+HOLD;
 vec4 k=piece(j,i),l=piece(j,i+1.);
 float u=textureLod(rise,vec3(turned(p,k.z)+k.xy,k.w),lod).r,v=textureLod(rise,vec3(turned(p,l.z)+l.xy,l.w),lod).r;
 return mix(u,v,bandEdge(smoothstep(.25,.75,b-i),u,v))*RISE/length(laid[j].zw);
}
void crust(inout float h,inout float ash,float melt,float ice,float steep,vec2 q){
 // Beaches are ground stone. Elsewhere it lies in drifts, and whole flats are
 // buried or scoured. Without that every plain would show the same patches. No
 // finer than this, or rounding in the place it is read at would move the land.
 // The shift was picked by eye, for the country around the start.
 float b=bandOf(1,q),i=floor(b);vec4 lie=textureLod(gas,upon(bands[0],q)*.59375+vec2(.24,.86),max(2.5,log2(texel*2048./2307.)));
 ash=sat(ash+.06*(b-4.5)+1.5*(lie.r-.5)+1.1*(lie.b-.5));ash=mix(ash,max(ash,.9),smoothstep(6.,1.,h)*smoothstep(.6,.2,steep))*(1.-smoothstep(.05,.45,melt));
 // It does not hold on a steep face. Said here, so that the shading, which gets
 // ash from the soil map, finds it at the same height.
 float hold=smoothstep(1.1,.55,steep);ash=sat((3.2*ash*mix(.35,1.,hold)+1.6*hold)/4.8);
 // Before a tile is small enough to be seen repeating it has to go.
 float few=(1.-smoothstep(2.,8.,texel))*laysOn(steep),swell=bigOf(ash)*rockAt(0,q),rock=swell+(few>0.?few*MID*rockAt(1,q):0.),lod=log2(texel*512.*length(laid[3].zw))+HOLD;
 vec2 p=upon(laid[3],q);
 float u=textureLod(rise,vec3(p+piece(1,i).xy,3.),lod).r,v=textureLod(rise,vec3(p+piece(1,i+1.).xy,3.),lod).r;
 float sand=fillOf(ash,swell)+few*mix(u,v,smoothstep(.25,.75,b-i))*RISE/length(laid[3].zw),d=max(.25-abs(rock-sand),0.);
 h+=(max(rock,sand)+d*d)*(1.-smoothstep(.70,.98,melt))*leanOf(steep);
}
`}

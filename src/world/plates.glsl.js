// The skin of molten rock, as plates that live. A plate is a point that rides the stream and turns with it. A power diagram of all points
// says whose skin a place is, and the border between two plates is torn by a noise that belongs to the younger of the two.
//
// Where two plates part, a new plate is born in the open seam, on either side one, with no size at all, and takes what melt freezes there.
// It is put on the line through its two parents with just the weight that leaves every border where it was, so nothing ever jumps.
// Where they are pushed together, one is eaten up and forgotten when nobody sees it any more.
//
// There are two sizes: rafts, and the floes they are broken into. Floes of one raft move as one.
//
// Each size lives in a square around the lens that closes on itself: what drifts out on one side comes in on the other as it was. So nothing has to be
// born at the rim of the known, and far away, or from high above, the same plates go on in every direction. They lie under the rock as well, at rest,
// which is why a stream shears off along its banks.
//
// Everything else follows from the borders: how fast two plates part says how long ago the skin beside the seam was melt, that says how hot it
// is, how thick, and how high it swims.
export const SIDE=256,ROWS=[236,84];        // the table: so many plates in a row, rows of floes and rows of rafts above them
export const GRID=512;                    // texels to a side of the maps that say which plates are near
export const SIZES=[[1024,5.4],[3072,32.4]]; // how wide the square is they live in, and how far apart they lie, in metres
export const WINDOWS=[[512,0],[1024,0],[3072,1]]; // the maps: how wide, and of which size. The first knows the floes near the lens better, the others go all around
export const TEAR=64;                     // metres after which the tears of the floes repeat, those of the rafts are six times as large
export const LATTICE=384;                 // the origin of all places moves in steps of this, a multiple of both
export const SHEET=[512,6,.03125];        // relief around the lens: texels, levels, the finest texel in metres
export const GONE=24;                     // seconds after which a floe that has foundered needs no more word from the processor
export const CRUST=[512,3072];            // the map that says how old the skin is: texels, metres. It closes on itself like the squares

const base=`
#define P_SIDE ${SIDE}
#define P_TALL ${ROWS[0]+ROWS[1]}
#define P_FLOES ${ROWS[0]}
#define P_GRID ${GRID}
#define P_MAPS ${WINDOWS.length}
const float TAU=6.2831853,TEAR=${TEAR}.;
float sat_(float x){return clamp(x,0.,1.);}
// Skin counts as old from here on: so many seconds since it was melt, and so many metres (of a floe) from the seam it came from. Everything a border does
// to its surroundings has died away by then.
const float OLD=50.,REACH=5.2;
float agedBy(float t,float d){float k=max(1.-t/OLD,0.)*max(1.-d/REACH,0.);return k>.0?t/k:1.e6;}
const vec2 WIDE=vec2(${SIZES[0][0]}.,${SIZES[1][0]}.),CELL=vec2(${SIZES[0][1]},${SIZES[1][1]}),COARSE=vec2(1.,6.);
mat2 turned(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
vec2 turn2(float a,vec2 v){return turned(a)*v;}
vec2 side2(vec2 v){return vec2(-v.y,v.x);}
uvec3 stir(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 dice(ivec3 c){return vec3(stir(uvec3(c+4096)))/4294967295.;}
`;
// Noise that closes on itself, for the tears.
const lapNoise=`
float sat(float x){return clamp(x,0.,1.);}
ivec2 lap(ivec2 c,int n){return (c%n+n)%n;}
float wave(vec2 p,int n,int k){
 p*=float(n);vec2 i=floor(p),f=p-i,u=f*f*f*(f*(f*6.-15.)+10.);ivec2 c=ivec2(i);vec4 v;
 for(int j=0;j<4;j++){ivec2 o=ivec2(j&1,j>>1);float a=TAU*dice(ivec3(lap(c+o,n),k)).x;v[j]=dot(vec2(cos(a),sin(a)),f-vec2(o));}
 return mix(mix(v.x,v.y,u.x),mix(v.z,v.w,u.x),u.y)*1.5;
}
float heap(vec2 p,int n,int k,int many,float fade){float s=0.,a=1.;for(int i=0;i<many;i++){s+=a*wave(p,n,k+i);a*=fade;n*=2;}return s;}
`;
// How far a border is pushed aside at a place of the skin, in units of a metre for floes. A seam in freezing melt does not wander about: it runs
// straight for a while and is then set off to the side, as the floor of an ocean is. So the noise has flat pieces with sudden steps between.
// b: where along a seam it is open now. a: strands of skin drawn across it.
export const tearShape=base+lapNoise+`
vec2 step_(vec2 p,int n,int k,float soft){
 p*=float(n);vec2 i=floor(p),f=p-i,sum=vec2(0.);ivec2 c=ivec2(i);float all=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  ivec2 o=lap(c+ivec2(x,y),n);vec3 r=dice(ivec3(o,k)),s=dice(ivec3(o,k+1));
  vec2 v=vec2(x,y)+.5+.9*(r.xy-.5)-f;float w=exp(-soft*dot(v,v));sum+=w*(s.xy-.5);all+=w;
 }
 return sum/all;
}
void main(){
 vec2 p=uv,q=p+vec2(heap(p,9,1,4,.5),heap(p,9,11,4,.5))*.012;
 vec2 v=1.9*step_(q,12,21,26.)+.8*step_(q+.31,31,25,22.);
 v+=.55*vec2(heap(p,7,31,3,.5),heap(p,7,41,3,.5));
 v+=.085*vec2(heap(p,60,51,3,.62),heap(p,60,61,3,.62));
 frag=vec4(v,.5+.62*heap(p,4,71,4,.55),.5+.5*heap(p,40,81,3,.6));
}`;

// How long ago the melt lay bare at every place around the lens. Skin rides the stream and grows older. Where melt wells up, or runs fast, it is torn again
// before it can thicken, so there lanes of bare melt stay open, and what freezes in them is drawn out down the stream. It is kept as 1/(1+t/20): so hot
// skin that mixes with old in between two texels stays hot. flow: as in movePlates, and float wetAt(vec2 p,vec2 v), how much of the melt lies bare there.
const bareShape=`
uniform sampler2D crust;uniform vec2 crustAt; // that, how much of the place stays open, and the speed there; from the corner of the map to the origin
vec4 far_=vec4(0.);float afar=0.; // the same for a place the map does not reach, and 1 at such a place
vec4 crustOf(vec2 p){return mix(textureLod(crust,(p+crustAt)*${(1/CRUST[1]).toFixed(10)},0.),far_,afar);}
float bareOf(vec2 p){return 20./max(crustOf(p).r,.01)-20.;}
`;
// Where melt lies open. It opens in fields, and in lanes between them, and a stream draws both out. Whole bays of a lake lie under crust while others glow.
// Three tiles lie turned against each other and a wide one pushes them about, or one would see from high above how they repeat. All of it closes after
// 6144 m, as the map of the stream does. H: the place on the
// chart, v: how fast it runs there, foot: how wide a pixel is, t: the clock.
export const openShape=`
float openAt(vec2 H,vec2 v,float foot,float t){
 const float W=${(1/6144).toFixed(12)};float fine=log2(max(foot,1.)),s=length(v),run=min(90.*s,260.),n=0.;H+=vec2(4128.,1368.); // so pools and crust lie well before the lens at the places everybody comes to
 vec2 A=mat2(3.,2.,-2.,3.)*H*W,push=vec2(textureLod(tears,A,max(2.,fine-.7)).b,textureLod(tears,A.yx+vec2(.37,.11),max(2.,fine-.7)).b)-.5,G=H+230.*push,way=v*(run/max(s,.01));
 for(int i=0;i<4;i++){vec2 q=G+way*(.25*float(i)-.375);n+=.32*(textureLod(tears,mat2(11.,5.,-5.,11.)*q*W,fine+1.).b-.5)+.22*(textureLod(tears,mat2(-19.,26.,-26.,-19.)*q*W+.4,fine+1.6).b-.5);}
 return .5+.185*n*(1.+.5*smoothstep(0.,160.,run))+.085*(1.-abs(textureLod(tears,mat2(14.,-8.,8.,14.)*G*W+t*vec2(2.1e-4,-1.3e-4),fine+1.4).b-.5)/.19)+.28*push.x;
}
// 1 where it stays open, less and less toward its rim, so that there the skin is older. The threshold is the one that leaves the wanted share open.
float hotAt(float n,float wet){wet=clamp(wet,.004,.9);return smoothstep(-.13,.14,n-.503-.064*log((1.-wet)/wet));}
float renewed(float hot){return .004+.30*hot*hot*hot;}
vec4 skinFar(vec2 H,vec2 v,float wet,float foot,float t){float hot=hotAt(openAt(H,v,foot,t),wet);return vec4(1./(1.+.05/renewed(hot)),hot,v);}
`;
export const crustField=flow=>base+flow+`
uniform sampler2D was,tears;uniform vec2 crustAt;uniform vec4 beat,middle,blast,blown; // beat: seconds, 1: begin anew, the clock
// blast, blown: something blows the skin off (craft/scald.js), from here to there in metres from the origin; half as wide as that, how much of it
`+openShape+`
void main(){
 const float W=${CRUST[1]}.;vec2 t=gl_FragCoord.xy*${(1/CRUST[0]).toFixed(10)},p=t*W-crustAt;p+=W*round((middle.xy-p)/W);
 vec2 v=runAt(p);
 float hot=hotAt(openAt(homeOf(p),v,1.,beat.z),wetAt(p,v)),rate=renewed(hot),age=beat.y>.5?1./rate:20./max(textureLod(was,t-v*beat.x/W,0.).r,.01)-20.;
 // It grows older by itself, and old crust takes its time to go.
 float keen=min(rate,mix(.62,.28,smoothstep(2.,9.,age)));age=1./rate+(age-1./rate)*exp(-keen*beat.x);
 if(blown.y>0.){vec2 a=p-blast.xy,b=blast.zw-blast.xy;float d=length(a-b*clamp(dot(a,b)/max(dot(b,b),1.e-3),0.,1.))/blown.x+.9*(textureLod(tears,p/173.,2.).b-.5);age=mix(age,.3,blown.y*(1.-smoothstep(.55,1.,d)));}
 frag=vec4(1./(1.+max(age,0.)/20.),hot,v);
}`;

// What the simulation keeps of a plate, and what the picture reads of it, packed into two texels, one above the other.
//  s0: place from the origin, turn of its skin, weight       s1: speed, spin, age
//  s2: which bit of skin lies at its place, how fast the seam it was born in was opening, where its front looks
//  s3: distance to that seam at its birth (-1: born in none; below, -2 less the seconds since the plate went under and its skin is new), how long
//      nobody has seen it (-1: asleep), tone, the tone of its raft
export const packPlates=base+bareShape+`
precision highp int;
uniform sampler2D s0,s1,s2,s3;layout(location=0) out uvec4 to;
uint bytes(vec4 v){uvec4 u=uvec4(clamp(v,0.,1.)*255.+.5);return u.x|u.y<<8|u.z<<16|u.w<<24;}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);bool upper=c.y>=P_TALL;if(upper)c.y-=P_TALL;vec4 a=texelFetch(s0,c,0),b=texelFetch(s1,c,0),d=texelFetch(s2,c,0),e=texelFetch(s3,c,0);
 float big=c.y<P_FLOES?1.:6.,skin=e.x<-1.5?-e.x-2.:1.e3;if(c.y<P_FLOES&&e.y>=0.&&fract(e.z*7.31+d.x*.77)>.27)skin=min(skin,bareOf(a.xy));if(e.y<0.)a.xy=vec2(1.e6); // some floes are so thick that they cross open melt as islands; what sleeps is nowhere
 uvec4 one=uvec4(floatBitsToUint(a.x),floatBitsToUint(a.y),packSnorm2x16(vec2(fract(a.z/TAU+.5)*2.-1.,a.w/(CELL.x*CELL.x*8.*big*big))),packSnorm2x16(b.xy/16.)&~0x10003u|(e.y<0.?1u:0u)|(skin<14.?2u:0u)|(b.w>OLD?0x10000u:0u)),
  two=uvec4(packSnorm2x16(vec2(b.z,d.z/8.)),floatBitsToUint(e.y<0.?-1.:b.w),packUnorm2x16(fract(d.xy/(TEAR*big))),bytes(vec4(e.z,e.w,d.w>8.?1.:.9*fract(d.w/TAU),skin<94.?(1.+254.*sqrt(max(skin,0.)/94.))/255.:0.)));
 to=upper?two:one;
}`;
export const readPlates=base+bareShape+`
precision highp usampler2D;precision highp usampler2DArray;
uniform usampler2D plateTable;uniform usampler2DArray nearest;uniform sampler2D tears;
uniform vec4 pool[P_MAPS]; // from the origin to the corner of each map, 1 over the texel, the texel
struct Plate{vec2 p;float turn,w;vec2 v;float spin,born,age,tone,look,front;bool torn;vec2 own;float skin;}; // front: 9 where it was not born in a seam; skin: seconds since the melt lay bare there
ivec2 slotOf(int k,uint id){int i=int(id-1u);return ivec2(i&(P_SIDE-1),(i>>${Math.log2(SIDE)})+k*P_FLOES);}
// The image of a place that lies nearest to p. (Reading a constant by k would cost the compiler a third of its time.)
vec2 nearer(int k,vec2 at,vec2 p){float w=k==0?${SIZES[0][0]}.:${SIZES[1][0]}.;return at+w*round((p-at)/w);}
// The plate as p sees it.
Plate plateOf(int k,uint id,vec2 p){
 ivec2 c=slotOf(k,id);uvec4 a=texelFetch(plateTable,c,0),b=texelFetch(plateTable,c+ivec2(0,P_TALL),0);
 float big=k==0?1.:6.,age=uintBitsToFloat(b.y);vec2 u=unpackSnorm2x16(a.z),s=unpackSnorm2x16(b.x);vec4 o=vec4(b.w&255u,b.w>>8&255u,b.w>>16&255u,b.w>>24)/255.;float skin=o.w*1.003937-.003937;
 return Plate(nearer(k,uintBitsToFloat(a.xy),p),u.x*TAU*.5,u.y*CELL.x*CELL.x*8.*big*big,unpackSnorm2x16(a.w)*16.,s.x,max(abs(s.y)*8.,.002),age,o.x,o.y,o.z>.95?9.:o.z/.9*TAU,s.y>0.,unpackUnorm2x16(b.z)*TEAR*big,skin>=0.?min(age,94.*skin*skin):age);
}
// Floes that founder: number, seconds since they broke loose, which way they go down, how steep. After GONE seconds the table remembers it.
uniform vec4 sunk[2];
const float GONE=${GONE}.,UNDER=5.; // UNDER: seconds until the last of it has gone under
float looseFor(int k,uint id){return k>0||id==0u?-1.:uint(sunk[0].x+.5)==id?sunk[0].y:uint(sunk[1].x+.5)==id?sunk[1].y:-1.;}
vec2 speedOf(Plate a,vec2 p){return a.v+a.spin*side2(p-a.p);}
float powerOf(Plate a,vec2 p){vec2 d=p-a.p;return dot(d,d)-a.w;}
// The map of this size that knows a place best, and the texel there.
int mapOf(int k,vec2 p,out ivec2 at){
 int m=k==0?0:2;if(k==0){vec2 t=p-pool[0].xy;t=(t-WIDE.x*floor(t/WIDE.x))*pool[0].z;at=ivec2(t);if(max(t.x,t.y)>=float(P_GRID))m=1;}
 if(m>0)at=ivec2(floor((p-pool[m].xy)*pool[m].z))&(P_GRID-1);
 return m;
}
int mapOf(int k,vec2 p){ivec2 at;return mapOf(k,p,at);}
uvec4 nearTo(int m,ivec2 at,int more){return texelFetch(nearest,ivec3(at,2*m+more),0);}
uvec4 nearTo(int k,vec2 p){ivec2 at;int m=mapOf(k,p,at);return nearTo(m,at,0);}
// Four plates at a time, as seen from a place: the way to each, and how far off each is by its weight. What sleeps or is none is far away.
// xy: the way to it, z: how far off it is
vec3 seenFrom(int k,uint id,vec2 p,out uint w){
 uvec4 t=texelFetch(plateTable,slotOf(k,max(id,1u)),0);vec2 v=nearer(k,uintBitsToFloat(t.xy),p)-p;w=t.w;
 return id>0u&&(t.w&1u)==0u?vec3(v,dot(v,v)-unpackSnorm2x16(t.z).y*(k==0?${SIZES.map(([,c])=>(c*c*8).toFixed(2)).join(":")})):vec3(1.,0.,1.e9);
}
#define PUT(ID,PX,PY,PF,PV) {vec3 o_=seenFrom(k,ID,p,PV);PX=o_.x;PY=o_.y;PF=o_.z;}
float min4(vec4 v){vec2 m=min(v.xy,v.zw);return min(m.x,m.y);}
float max4(vec4 v){vec2 m=max(v.xy,v.zw);return max(m.x,m.y);}
// The border between two plates runs on a line as far as others do not cut it short. w: the way over the line, d: how far it is from here; X, Y, D the
// same of four others. lo and hi: from where to where it runs, measured from the point of it that is nearest.
void cutShort(vec4 X,vec4 Y,vec4 D,vec2 w,float d,inout float lo,inout float hi){
 vec4 s=Y*w.x-X*w.y,r=(D-(X*w.x+Y*w.y)*d)/max(abs(s),vec4(1.e-4));
 hi=min(hi,min4(mix(vec4(1.e6),r,step(vec4(1.e-3),s))));lo=max(lo,max4(mix(vec4(-1.e6),-r,step(vec4(1.e-3),-s))));
}
`;
// One step in the life of every plate. flow: text with vec2 runAt(vec2 p), how fast it flows there, and vec2 homeOf(vec2 p), the same place on the
// lattice the skins of old plates are cut from.
export const movePlates=flow=>readPlates+flow+`
uniform sampler2D s0,s1,s2,s3,seen;
uniform vec4 beat;   // seconds, number of the frame, how far the origin has moved since
uniform vec4 middle; // of both squares, from the origin; z: 1 to begin anew
uniform float fresh; // the map that has just been drawn, or -1
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;layout(location=3) out vec4 o3;
float weigh(float r){return CELL.x*CELL.x*(1.6*r*r*r-.12);} // few are much heavier than the rest
float raftTone(vec2 p){uint id=nearTo(1,p).x;return id==0u?.5:plateOf(1,id,p).tone;}
// The stream as the plates of one size feel it. Toward the rim of their square it goes over into that at the opposite rim, for there they meet.
vec2 around(int k,vec2 p){
 float W=k==0?WIDE.x:WIDE.y;vec2 q=p-middle.xy,t=.5*smoothstep(.36,.5,abs(q)/W),o=W*sign(q),v=runAt(p);
 if(k==1){vec3 f=freeAt(p);v=mix(v,f.xy,f.z);}
 if(t.x>0.)v=mix(v,runAt(p-vec2(o.x,0.)),t.x);
 if(t.y>0.){vec2 u=runAt(p-vec2(0.,o.y));if(t.x>0.)u=mix(u,runAt(p-o),t.x);v=mix(v,u,t.y);}
 return v;
}
void sleep(){o0=vec4(0.);o1=vec4(0.);o2=vec4(0.,0.,.002,9.);o3=vec4(-1.,-1.,0.,0.);}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);int k=c.y<P_FLOES?0:1;float cell=CELL[k],wide=WIDE[k],big=COARSE[k],dt=beat.x;int now=int(beat.y);
 vec4 a=texelFetch(s0,c,0),b=texelFetch(s1,c,0),d=texelFetch(s2,c,0),e=texelFetch(s3,c,0);a.xy-=beat.zw;
 vec3 r=dice(ivec3(c,now)),r2=dice(ivec3(c,now+7919));
 if(middle.z>.5){
  // A new place: a loose grid of old plates.
  int n=int(wide/cell),i=c.x+(c.y-k*P_FLOES)*P_SIDE;ivec2 g=ivec2(i%n,i/n);if(g.y>=n){sleep();return;}
  vec2 p=middle.xy+((vec2(g)+.5+.95*(r.xy-.5))/float(n)-.5)*wide;
  o0=vec4(p,0.,big*big*weigh(r.z));o1=vec4(runAt(p).xy,0.,60.+600.*r2.x);o2=vec4(homeOf(p)+(k==1?TEAR*big*r2.yz:vec2(0.)),.002,9.);o3=vec4(-1.,0.,r2.y,k==1?r2.y:.5);return; // each raft has a skin of its own, or its tears would come again every so many metres
 }
 if(e.y>=0.){
  vec2 p=a.xy,f=around(k,p);float h=.2*cell;
  vec2 fx=around(k,p+vec2(h,0.))-around(k,p-vec2(h,0.)),fy=around(k,p+vec2(0.,h))-around(k,p-vec2(0.,h));
  vec2 to=f+(dice(ivec3(c,3)).xy-.5)*.05*big*min(1.,length(f)*6.);float spin=.5*(fx.y-fy.x)/(2.*h),hold=0.;
  if(k==0){
   // A floe goes with its raft, unless the stream pulls harder than its skin can bear.
   uint id=nearTo(1,p).x;
   if(id>0u){Plate R=plateOf(1,id,p);if(R.age>=0.){vec2 v=speedOf(R,p);hold=smoothstep(1.1,.5,length(f-v)/(.5+.12*length(f)))*smoothstep(.42,.38,max(abs(p.x-middle.x),abs(p.y-middle.y))/WIDE.x);to=mix(to,v,hold);spin=mix(spin,R.spin,hold);if(dt>.2)e.w=R.tone;}}
  }
  float ease_=1.-exp(-dt/(k==0?1.6:4.));b.xy+=(to-b.xy)*ease_;b.z+=(spin-b.z)*ease_;
  a.xy+=b.xy*dt;a.z=mod(a.z+b.z*dt+3.14159265,TAU)-3.14159265;b.w=min(b.w+dt,3000.);
  vec2 here=texelFetch(seen,c,0).rg;e.y=max(here.x,here.y)>.5?0.:e.y+dt;
  a.xy=nearer(k,a.xy,middle.xy);
  if(e.y>(b.w<9.?9.:1.5)){sleep();return;}
  if(e.x<-1.5){e.x-=dt;if(e.x<-95.)e.x=-1.;}
  if(looseFor(k,uint(c.x+(c.y-k*P_FLOES)*P_SIDE+1))>=GONE){e.x=-2.-(GONE-UNDER);d.zw=vec2(.002,9.);}
  o0=a;o1=b;o2=d;o3=e;return;
 }
 // Asleep. Is there a gap somewhere?
 sleep();int m=int(fresh);if(m<0||(m<2?0:1)!=k)return;
 if(r2.x<.1){
  vec2 p=middle.xy+(r.xy-.5)*wide;if(mapOf(k,p)!=m)return;uint id=nearTo(k,p).x;
  if(id==0u||distance(plateOf(k,id,p).p,p)>1.6*cell){o0=vec4(p,0.,big*big*weigh(r.z));o1=vec4(runAt(p),0.,60.+600.*r2.x);o2=vec4(homeOf(p),.002,9.);o3=vec4(-1.,0.,r2.y,k==1?r2.y:raftTone(p));}
  return;
 }
 // Or is it needed in a seam? Every plate is asked by one that sleeps, whether it parts from its neighbour on some side. Nobody else asks it before the
 // maps know the answer, so a seam gets one new plate on either side and not five.
 int all=P_SIDE*(k==0?P_FLOES:${ROWS[1]}),ia=(c.x+(c.y-k*P_FLOES)*P_SIDE+int(dice(ivec3(now,k,5)).x*float(all-1)))%all;Plate A=plateOf(k,uint(ia+1),middle.xy);if(A.age<0.)return;
 float turn_=TAU*r.x,far=cell*(.25+.9*r.y);vec2 p=A.p+far*vec2(cos(turn_),sin(turn_));ivec2 tex;if(mapOf(k,A.p)!=m||mapOf(k,p,tex)!=m)return;
 uvec4 ids=nearTo(m,tex,0),idm=ids.w>0u?nearTo(m,tex,1):uvec4(0u);Plate B=A;float least=1.e9;bool there=false;uint ib=0u;
 for(int j=0;j<8;j++){uint id=j<4?ids[j]:idm[j-4];if(id==0u)break;if(id==uint(ia+1)){there=true;continue;}Plate P=plateOf(k,id,p);if(P.age<0.)continue;float v=powerOf(P,p);if(v<least){least=v;B=P;ib=id;}}
 if(!there||ib==0u)return;vec2 w=B.p-A.p;float l=length(w);if(l<.05*cell)return;w/=l;
 float D=.5*(l+(A.w-B.w)/l);p+=w*(D-dot(p-A.p,w)); // on their border, if they have one here
 for(int j=0;j<8;j++){uint id=j<4?ids[j]:idm[j-4];if(id==0u)break;if(id==uint(ia+1)||id==ib)continue;Plate P=plateOf(k,id,p);if(P.age>=0.&&powerOf(P,p)<powerOf(A,p))return;}
 float u=dot(speedOf(B,p)-speedOf(A,p),w);if(u<.02*sqrt(big))return;
 // It is born when the seam begins to open, and again when so much has frozen to its edge that it is a plate of its own. Then nobody can tell them
 // apart. But where old skin was torn the rim stays.
 ivec2 ca=ivec2(ia%P_SIDE,ia/P_SIDE+k*P_FLOES);vec4 A2=texelFetch(s2,ca,0),A3=texelFetch(s3,ca,0);
 float grown=99.*cell;if(A3.x>=0.&&dot(w,turn2(A.turn+A2.w,vec2(1.,0.)))>.7)grown=D-A3.x;
 if(grown<(.35+.55*A.tone)*cell)return;
 float n=(.30+.35*r.z)*cell;vec2 P=A.p+w*(D-n);
 bool younger=B.age<A.age;float turn=younger?B.turn:A.turn,rate=max(.004,u*.5*(1.-(A.w-B.w)/(l*l)));vec2 own=(younger?B.own:A.own)+turn2(-turn,P-(younger?B.p:A.p));
 o0=vec4(nearer(k,P,middle.xy),turn,A.w-D*D+n*n);o1=vec4(speedOf(A,P),A.spin,0.);o2=vec4(own,grown>90.*cell?rate:-rate,atan(w.y,w.x)-turn);o3=vec4(n,0.,r2.y,k==1?r2.y:A.look);
}`;

// Which plates are near. Every plate marks its texel, marks jump over the map in ever shorter leaps until every texel knows the one it belongs to.
// A mark carries place and weight with it: place in 1/65536 of the square, weight, number.
export const markVertex=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`+base+`
uniform sampler2D s0,s3;uniform vec4 pool[P_MAPS];uniform float which;flat out uvec4 mark;
void main(){
 int m=int(which),k=m<2?0:1,i=gl_VertexID;ivec2 c=ivec2(i%P_SIDE,i/P_SIDE+k*P_FLOES);vec4 a=texelFetch(s0,c,0);float awake=texelFetch(s3,c,0).y;
 vec2 t=(a.xy-pool[m].xy)*pool[m].z/float(P_GRID);if(m>0)t=fract(t);gl_PointSize=1.;
 gl_Position=awake<0.||min(t.x,t.y)<=0.||max(t.x,t.y)>=1.?vec4(9.,9.,9.,1.):vec4(t*2.-1.,0.,1.);
 mark=uvec4(uvec2(t*65535.+.5),uint(clamp(a.w/(CELL[k]*CELL[k]*8.)*32767.+32768.,0.,65535.)),uint(i+1));
}`;
export const markFragment=`flat in uvec4 mark;layout(location=0) out uvec4 to;void main(){to=mark;}`;
export const jumpMarks=base+`
precision highp usampler2D;
uniform usampler2D marks;uniform float which,leap;uniform vec4 pool[P_MAPS];layout(location=0) out uvec4 to;
void main(){
 int k=int(which)<2?0:1;float texel=pool[int(which)].w,heavy=CELL[k]*CELL[k]*8./32767.;
 ivec2 c=ivec2(gl_FragCoord.xy);float least=1.e9;to=uvec4(0u);
 for(int j=0;j<9;j++){
  ivec2 o=c+ivec2(j%3-1,j/3-1)*int(leap);if(which>.5)o&=P_GRID-1;else if(min(o.x,o.y)<0||max(o.x,o.y)>=P_GRID)continue;
  uvec4 m=texelFetch(marks,o,0);if(m.w==0u)continue;vec2 v=vec2(m.xy)/65535.-gl_FragCoord.xy/float(P_GRID);if(which>.5)v-=round(v);v*=float(P_GRID)*texel;
  float d=dot(v,v)-(float(m.z)-32768.)*heavy;if(d<least){least=d;to=m;}
 }
}`;
// A plate just born in a seam is thinner than a texel, and nobody would find it. So the young ones say where they are: each paints the ground before its
// front, and the depth test keeps the nearest.
export const youngVertex=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`+base+`
uniform sampler2D s0,s1,s2,s3;uniform vec4 pool[P_MAPS];uniform float which;flat out vec3 mine;flat out uint name;
void main(){
 int m=int(which),k=m<2?0:1,i=gl_VertexID;ivec2 c=ivec2(i%P_SIDE,i/P_SIDE+k*P_FLOES);vec4 a=texelFetch(s0,c,0),e=texelFetch(s3,c,0);
 gl_PointSize=2.*.8*CELL[k]*pool[m].z;gl_Position=vec4(9.,9.,9.,1.);name=uint(i+1);mine=a.xyw;
 if(e.y<0.||e.x<0.||texelFetch(s1,c,0).w>(k==0?90.:240.))return;
 float t=a.z+texelFetch(s2,c,0).w;vec2 v=(a.xy+e.x*vec2(cos(t),sin(t))-pool[m].xy)*pool[m].z/float(P_GRID);if(m>0)v=fract(v);gl_Position=vec4(v*2.-1.,0.,1.);
}`;
export const youngFragment=base+`uniform vec4 pool[P_MAPS];uniform float which;flat in vec3 mine;flat in uint name;layout(location=0) out uvec4 to;
void main(){int m=int(which),k=m<2?0:1;vec2 d=pool[m].xy+gl_FragCoord.xy*pool[m].w-mine.xy;d-=WIDE[k]*round(d/WIDE[k]);gl_FragDepth=clamp(.5+(dot(d,d)-mine.z)/(64.*CELL[k]*CELL[k]),0.,1.);to=uvec4(name);}`;
// Of all plates around a texel the ones that matter to it: first whose skin it is, then up to seven whose border with it, or with one that may own it, for
// borders are torn and run anywhere near, comes as close as the heat of a seam reaches. The closest first. Borders that others cut off are none.
export const gatherMarks=readPlates+`
uniform usampler2D marks,young;uniform float which;
layout(location=0) out uvec4 both; // eight numbers of 16 bits, see apartMarks
#define TAKE(slot,rank) if(s>rank){float s_=rank;uint i_=slot;rank=s;slot=id;s=s_;id=i_;}
#define OWN(ID,PX,PY,PF) if(PF<oa.z){oc=ob;ob=oa;oa=vec3(PX,PY,PF);ia=ID;}else if(PF<ob.z){oc=ob;ob=vec3(PX,PY,PF);}else if(PF<oc.z)oc=vec3(PX,PY,PF);
#define LINES(X,Y,F,WX,WY,D) {vec4 a_=X-O.x,b_=Y-O.y,l_=sqrt(a_*a_+b_*b_);D=mix((F-O.z)/(2.*max(l_,vec4(.05))),vec4(1.e8),lessThan(l_,vec4(1.e-4)));l_=max(l_,vec4(.05));WX=a_/l_;WY=b_/l_;}
#define LIST(ID,RANK) {uint id=ID;float s=RANK;if(id!=ia&&s>0.){TAKE(l0.x,r0.x)TAKE(l0.y,r0.y)TAKE(l0.z,r0.z)TAKE(l0.w,r0.w)TAKE(l1.x,r1.x)TAKE(l1.y,r1.y)TAKE(l1.z,r1.z)}}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);int m=int(which),k=m<2?0:1,n=0;float big=COARSE[k],texel=pool[m].w,slack=1.3*big+.7*texel,reach=REACH*big+.7*texel;uvec4 g0=uvec4(0u),g1=g0,g2=g0,g3=g0;
 for(int j=0;j<60&&n<16;j++){
  bool fresh=j%3==2;float a=float(j)*2.399963,r=(fresh?.75:1.)*(reach/texel)*sqrt(float(j)/59.);ivec2 o=c+ivec2(round(r*vec2(cos(a),sin(a))));o=m==0?clamp(o,ivec2(0),ivec2(P_GRID-1)):o&(P_GRID-1);
  uint id;if(fresh)id=texelFetch(young,o,0).x;else id=texelFetch(marks,o,0).w;uvec4 same=uvec4(id);
  if(id>0u&&!any(equal(g0,same))&&!any(equal(g1,same))&&!any(equal(g2,same))&&!any(equal(g3,same))){n++;g3=uvec4(g2.w,g3.xyz);g2=uvec4(g1.w,g2.xyz);g1=uvec4(g0.w,g1.xyz);g0=uvec4(id,g0.xyz);}
 }
 vec2 p=pool[m].xy+gl_FragCoord.xy*texel;uint v_;vec4 X0,Y0,F0,X1,Y1,F1,X2,Y2,F2,X3,Y3,F3;
 PUT(g0.x,X0.x,Y0.x,F0.x,v_)PUT(g0.y,X0.y,Y0.y,F0.y,v_)PUT(g0.z,X0.z,Y0.z,F0.z,v_)PUT(g0.w,X0.w,Y0.w,F0.w,v_)
 PUT(g1.x,X1.x,Y1.x,F1.x,v_)PUT(g1.y,X1.y,Y1.y,F1.y,v_)PUT(g1.z,X1.z,Y1.z,F1.z,v_)PUT(g1.w,X1.w,Y1.w,F1.w,v_)
 PUT(g2.x,X2.x,Y2.x,F2.x,v_)PUT(g2.y,X2.y,Y2.y,F2.y,v_)PUT(g2.z,X2.z,Y2.z,F2.z,v_)PUT(g2.w,X2.w,Y2.w,F2.w,v_)
 PUT(g3.x,X3.x,Y3.x,F3.x,v_)PUT(g3.y,X3.y,Y3.y,F3.y,v_)PUT(g3.z,X3.z,Y3.z,F3.z,v_)PUT(g3.w,X3.w,Y3.w,F3.w,v_)
 // Whose it is, and whose it may be.
 vec3 oa=vec3(0.,0.,1.e9),ob=oa,oc=oa;uint ia=0u;
 OWN(g0.x,X0.x,Y0.x,F0.x)OWN(g0.y,X0.y,Y0.y,F0.y)OWN(g0.z,X0.z,Y0.z,F0.z)OWN(g0.w,X0.w,Y0.w,F0.w)OWN(g1.x,X1.x,Y1.x,F1.x)OWN(g1.y,X1.y,Y1.y,F1.y)OWN(g1.z,X1.z,Y1.z,F1.z)OWN(g1.w,X1.w,Y1.w,F1.w)
 OWN(g2.x,X2.x,Y2.x,F2.x)OWN(g2.y,X2.y,Y2.y,F2.y)OWN(g2.z,X2.z,Y2.z,F2.z)OWN(g2.w,X2.w,Y2.w,F2.w)OWN(g3.x,X3.x,Y3.x,F3.x)OWN(g3.y,X3.y,Y3.y,F3.y)OWN(g3.z,X3.z,Y3.z,F3.z)OWN(g3.w,X3.w,Y3.w,F3.w)
 both=uvec4(0u);if(ia==0u)return;
 vec4 R0=vec4(0.),R1=R0,R2=R0,R3=R0,r0=vec4(.0),r1=vec4(.0);uvec4 l0=uvec4(0u),l1=uvec4(0u);
 for(int o=0;o<3;o++){
  vec3 O=o==0?oa:o==1?ob:oc;if(o>0&&(O.z>1.e8||O.z-oa.z>2.*slack*max(distance(O.xy,oa.xy),.05)))break;
  vec4 A0,B0,D0,A1,B1,D1,A2,B2,D2,A3,B3,D3;LINES(X0,Y0,F0,A0,B0,D0)LINES(X1,Y1,F1,A1,B1,D1)LINES(X2,Y2,F2,A2,B2,D2)LINES(X3,Y3,F3,A3,B3,D3)
  for(int i=0;i<n;i++){
   int g=i>>2;vec4 one=vec4(equal(ivec4(i&3),ivec4(0,1,2,3)));vec2 w;float d;
   if(g==0){w=vec2(dot(A0,one),dot(B0,one));d=dot(D0,one);}else if(g==1){w=vec2(dot(A1,one),dot(B1,one));d=dot(D1,one);}else if(g==2){w=vec2(dot(A2,one),dot(B2,one));d=dot(D2,one);}else{w=vec2(dot(A3,one),dot(B3,one));d=dot(D3,one);}
   if(d>reach+slack)continue;float lo=-1.e6,hi=1.e6;cutShort(A0,B0,D0,w,d,lo,hi);cutShort(A1,B1,D1,w,d,lo,hi);if(n>8)cutShort(A2,B2,D2,w,d,lo,hi);if(n>12)cutShort(A3,B3,D3,w,d,lo,hi);
   if(hi-lo<-.6*texel)continue;float s=1.-length(vec2(max(d-slack,0.),max(abs(clamp(0.,min(lo,hi),max(lo,hi)))-slack,0.)))/reach;if(s<=0.)continue;s+=.001*float(3-o);
   if(g==0)R0=max(R0,one*s);else if(g==1)R1=max(R1,one*s);else if(g==2)R2=max(R2,one*s);else R3=max(R3,one*s);
  }
 }
 LIST(g0.x,R0.x)LIST(g0.y,R0.y)LIST(g0.z,R0.z)LIST(g0.w,R0.w)LIST(g1.x,R1.x)LIST(g1.y,R1.y)LIST(g1.z,R1.z)LIST(g1.w,R1.w)
 LIST(g2.x,R2.x)LIST(g2.y,R2.y)LIST(g2.z,R2.z)LIST(g2.w,R2.w)LIST(g3.x,R3.x)LIST(g3.y,R3.y)LIST(g3.z,R3.z)LIST(g3.w,R3.w)
 both=uvec4(ia,l0.y,l0.w,l1.y)|uvec4(l0.x,l0.z,l1.x,l1.z)<<16;
}`;
// The two maps that everybody reads. gatherMarks is long, and what paints two pictures is built twice, see render/pair.js.
export const apartMarks=`uniform highp usampler2D pair;layout(location=0) out uvec4 to;layout(location=1) out uvec4 more;
void main(){uvec4 p=texelFetch(pair,ivec2(gl_FragCoord.xy),0),a=p&65535u,b=p>>16;to=uvec4(a.x,b.x,a.y,b.y);more=uvec4(a.z,b.z,a.w,b.w);}`;
// Who is seen at all: texels of the map say so to the plate they belong to, and to the young ones that are still too thin to own any.
export const seenVertex=`#version 300 es
precision highp float;precision highp int;precision highp usampler2DArray;precision highp usampler2D;
`+base+`
uniform usampler2DArray nearest;uniform usampler2D plateTable;uniform vec4 beat;uniform float which;
void main(){
 int m=int(which),k=m<2?0:1,n=P_GRID/2,i=gl_VertexID,turn=int(beat.y),j=(i+i/n+turn)%4,rows=k==0?P_FLOES:${ROWS[1]};
 uint id=texelFetch(nearest,ivec3(i%n*2+((i/n+turn/4)&1),i/n*2+(turn/8&1),2*m),0)[j];gl_PointSize=1.;gl_Position=vec4(9.,9.,9.,1.);if(id==0u)return;
 ivec2 c=ivec2(int(id-1u)%P_SIDE,int(id-1u)/P_SIDE);if(j>0&&uintBitsToFloat(texelFetch(plateTable,ivec2(c.x,c.y+k*P_FLOES+P_TALL),0).y)>(k==0?90.:240.))return;
 gl_Position=vec4((vec2(c.x,c.y+k*P_FLOES)+.5)/vec2(P_SIDE,${ROWS[0]+ROWS[1]})*2.-1.,0.,1.);
}`;
export const seenFragment=`layout(location=0) out vec4 frag;void main(){frag=vec4(1.);}`;

// The colour of melt by its heat, 1 where it is fresh.
export const glowShape=`
vec3 incandescent(float x){return vec3(1.,.081,.005)*1.71*x+vec3(1.,.374,.045)*1.41*min(1.,x*x)+vec3(1.,.741,.262)*1.44*max(0.,x-.92);}
`;
// Heat falls with the age of the skin, fast at first and then ever more slowly: 1.35 (1+t/4)^-1.5, which is a little hotter than what was measured on
// Kilauea in the first ten seconds and the same after half a minute. It is chosen so that its light has a sum that can be written down, for then
// a pixel can take the mean over all it covers, and a seam neither flickers nor thickens with the distance.
export const plateShape=readPlates+`
const float HOT=1.35,FADE=4.;
float heatOf(float age){float k=1.+age/FADE;return HOT/(k*sqrt(k));}
const vec3 DULL=vec3(1.,.081,.005)*1.71,WARM=vec3(1.,.374,.045)*1.41,WHITE=vec3(1.,.741,.262)*1.44; // what light grows with the heat, with its square, and above .92
vec3 lightOf(float x){return x*(DULL+x*WARM)+max(0.,x-.92)*WHITE;}
// The light of all skin younger than this, added up, in seconds.
const vec3 DULLS=DULL*2.*HOT*FADE,WARMS=WARM*.5*HOT*HOT*FADE,WHITES=WHITE*2.*HOT*FADE,LATE=WHITE*.92;
vec3 lightUpTo(float age){
 float k=1.+age/FADE,white=min(age,1.165);
 return DULLS*(1.-inversesqrt(k))+WARMS*(1.-1./(k*k))+WHITES*(1.-inversesqrt(1.+white/FADE))-LATE*white;
}
// Skin that has closed grows dark sooner than what is seen in its cracks.
float cool(float age){float k=max(1.-age/OLD,0.);return k*k;}
vec3 lightBetween(float a,float b){float d=.01*(FADE+a);if(b-a<d)return lightOf(heatOf(.5*(a+b)));return (lightUpTo(b)-lightUpTo(a))/(b-a);}
// What a place of the skin is. high: metres over the old skin, lie: its slope at rims. age: seconds since it was melt, open_: how far the seam it comes
// from is torn open just here, edge: metres to the border, glow: light of the seam, vein: light of old cracks, both as the mean over the pixel.
// own, turn, front: the place on its own plate, how that lies, and which way it was drawn out when it froze. v: speed.
struct Skin{float high,age,base,edge,open_,tone,look,turn,front,wall,warm,split;vec2 own,v,lie,face;vec3 glow,vein;}; // wall: how far down a torn rim, warm: 1 where the seam under it is new, face: which way it looks; split: how far a bubble under it has drawn its cracks open; base: how old it would be without any seam
// A quick stream draws its skin out into streaks.
vec2 drawnOut(Plate a,vec2 d){float v=length(a.v);if(v<1.)return d;float k=1.-1./(1.+.34*(v-1.));return d-a.v*(dot(d,a.v)*k/(v*v));}
#define PICK(I) int j=I&3;vec2 w;float l,straight;uint id,pace;vec4 one=vec4(equal(ivec4(j),ivec4(0,1,2,3)));if(I<4){w=vec2(dot(X0,one),dot(Y0,one));l=dot(L0,one);straight=dot(D0,one);pace=v0[j];id=a[j];}else{w=vec2(dot(X1,one),dot(Y1,one));l=dot(L1,one);straight=dot(D1,one);pace=v1[j];id=b[j];}
vec4 tornAt(Plate a,Plate b,vec2 p,float big,float raw){
 // The noise belongs to the younger of the two. Near the lens it goes on into ever finer teeth.
 if(b.age<a.age)a=b;mat2 m=turned(a.turn);vec2 q=(a.own+drawnOut(a,p-a.p)*m)/(TEAR*big);vec4 n=textureLod(tears,q,max(raw,0.));
 if(raw<1.)n.xy+=sat_(2.-2.*raw)*textureLod(tears,q*9.+vec2(.37,.11),max(raw+1.8,0.)).xy*.075;n.xy=m*n.xy*big;return n;
}
float levelOf(Plate a,vec2 p,float big){return (a.look-.5)*.10+dot(vec2(fract(a.tone*7.31),fract(a.tone*13.7))-.5,clamp((p-a.p)/big,-3.,3.))*.026;}
Skin skinAt(int k,vec2 p,vec2 X,vec2 Y){
 float big=k==0?1.:6.,tall=k==0?1.:1.7;Skin s=Skin(0.,3000.,3000.,CELL[k],0.,.5,.5,0.,0.,0.,0.,0.,p,vec2(0.),vec2(0.),vec2(1.,0.),vec3(0.),vec3(0.));
 ivec2 tex;int m_=mapOf(k,p,tex);uvec4 a=nearTo(m_,tex,0),b=nearTo(m_,tex,1);if(a.x==0u)return s;
 vec4 x0,y0,f0,x1=vec4(1.),y1=vec4(0.),f1=vec4(1.e9);uvec4 v0,v1=uvec4(0u);int many=b.x>0u?8:4;
 // Where a pixel covers a good part of a tooth nobody sees whose side of the line a strip is on, nor the third seam that runs into a corner.
 float rough=(length(X)+length(Y))/big;int tries=a.y==0u?1:rough<.35?4:rough<1.2?2:1,most=rough<1.2?7:3;
 PUT(a.x,x0.x,y0.x,f0.x,v0.x)PUT(a.y,x0.y,y0.y,f0.y,v0.y)PUT(a.z,x0.z,y0.z,f0.z,v0.z)PUT(a.w,x0.w,y0.w,f0.w,v0.w)
 if(many>4){PUT(b.x,x1.x,y1.x,f1.x,v1.x)PUT(b.y,x1.y,y1.y,f1.y,v1.y)PUT(b.z,x1.z,y1.z,f1.z,v1.z)PUT(b.w,x1.w,y1.w,f1.w,v1.w)}
 // Whose would it be if borders were straight?
 float least=min(min4(f0),min4(f1));int me=f0.x==least?0:f0.y==least?1:f0.z==least?2:f0.w==least?3:f1.x==least?4:f1.y==least?5:f1.z==least?6:7;
 // The torn line decides, not the straight one. So whoever it seems to belong to looks at its neighbours one by one, and if one of them has torn that far
 // into it, all is done again from there. It has to be the one that has come farthest, or the answer would hang on the order of the list.
 float raw=log2((length(X)+length(Y))*${1024/TEAR}./big),lod=max(0.,raw),foot=length(X),lift,level,down,deep,dip,go_=-1.;uint at=0u,mine_=0u;vec2 up;Plate A;vec4 nAt;
 // How old the skin is that lies here if no plate says more. The map is coarse, so its lines are torn as well.
 float bare_=bareOf(p+(k==0?2.2:4.)*textureLod(tears,p/192.,max(0.,raw-1.6)).xy),ease_=mix(.36,.70,smoothstep(50.,190.,bare_));
 for(int go=0;go<tries;go++){
  int m4=me&3;bool h_=me<4;uint idA=h_?a[m4]:b[m4];vec3 at_=h_?vec3(x0[m4],y0[m4],f0[m4]):vec3(x1[m4],y1[m4],f1[m4]);
  A=plateOf(k,idA,p);s.v=speedOf(A,p);s.age=A.skin<A.age?A.skin:A.age+20.;s.open_=0.;go_=looseFor(k,idA);mine_=idA;s.edge=CELL[k];s.vein=vec3(0.);s.wall=s.warm=0.;s.face=vec2(1.,0.);
  // Soft skin is about as old as the place it lies at, a floe of old crust is as old as it is.
  s.age=k==0?mix(s.age,mix(clamp(bare_,.35*s.age,1.8*s.age),bare_,smoothstep(30.,12.,max(s.age,.5*bare_))),smoothstep(70.,30.,s.age)):min(s.age,bare_);
  s.base=s.age;s.open_=smoothstep(34.,16.,s.age);s.glow=lightOf(heatOf(s.age))*cool(s.age);
  lift=0.;level=levelOf(A,p,big);down=deep=dip=0.;at=0u;up=vec2(0.);float worst=0.;int other=me;
  vec4 X0=x0-at_.x,Y0=y0-at_.y,X1=x1-at_.x,Y1=y1-at_.y,L0=max(sqrt(X0*X0+Y0*Y0),vec4(.05)),L1=max(sqrt(X1*X1+Y1*Y1),vec4(.05)),D0=(f0-at_.z)/(2.*L0),D1=(f1-at_.z)/(2.*L1);X0/=L0;Y0/=L0;X1/=L1;Y1/=L1;
  // First, without a look into the table, which borders matter here at all: how much of each there is, and how far beyond its end this place is. What is
  // too far away is passed over, and so are the borders of soft floes among themselves. What is left is then taken one by one, for pixels side by side
  // work at the same time, and none should wait for a border that only its neighbour has.
  uint todo=0u;bool soft=k==0&&A.skin<14.;
  for(int i=0;i<many;i++){
   if(i==me)continue;PICK(i)
   if(straight>(REACH+1.3)*big||soft&&(pace&2u)>0u)continue;
   float lo=-1.e6,hi=1.e6;cutShort(X0,Y0,D0,w,straight,lo,hi);cutShort(X1,Y1,D1,w,straight,lo,hi);if(hi<=lo)continue;
   float off=length(vec2(max(straight-1.3*big,0.),clamp(0.,lo,hi)));if(off<1.4*big||off<REACH*big&&!((pace&0x10000u)>0u&&A.age>OLD&&off>OLD*(distance(unpackSnorm2x16(pace)*16.,A.v)+.03)))todo|=1u<<i;
  }
  for(int n=0;n<most;n++){
   if(todo==0u)break;uint low=todo&(~todo+1u);todo^=low;int i=int(log2(float(low))+.5);PICK(i)
   float lo=-1.e6,hi=1.e6;cutShort(X0,Y0,D0,w,straight,lo,hi);cutShort(X1,Y1,D1,w,straight,lo,hi);float there=sat_((hi-lo)/(.6*big)),past=clamp(0.,lo,hi);
   // What founders breaks loose all round. Its neighbours stand there with torn rims, and new skin lies where it was.
   Plate B=plateOf(k,id,p);float gone=max(go_,looseFor(k,id));bool loose=gone>=0.;
   float part=clamp(.5*(1.-(A.w-B.w)/(l*l)),.08,.92),u=dot(speedOf(B,p)-s.v,w),rate=max(u*part,0.),born=loose?max(gone-UNDER,0.):min(A.skin,B.skin);
   vec4 N=tornAt(A,B,p,big,raw);float cut=straight+dot(N.xy,w);if(cut<worst&&go<tries-1){worst=cut;other=i;if(cut<-.35*big)break;}
   float d=length(vec2(cut,past)),F=abs(dot(X,w))+abs(dot(Y,w)),pair=fract(37.*(A.tone+B.tone)),both=k==0?smoothstep(40.,16.,max(A.skin,B.skin)):0.; // both: 1 where soft skin meets soft skin, for there is no edge between them
   // Not all of a seam is open at once. What is bridged over goes on parting under its skin.
   // Near melt that lies open they are open far along, and where the crust is old and thick for a long way round most of them are shut.
   float shift=ease_+.34*sin(eye.w*.19+TAU*pair)-min(.5,.9*rate)-.5*both,open_=smoothstep(shift-.16,shift+.10,N.b),shut=(1.-open_)*(1.-open_)*(k==0?38.:17.);
   if(rate>.002){
    float t=agedBy(d/rate,d/big)/there;if(t<s.age){s.age=t;s.open_=open_;}
    float t0=max(d-.5*F,0.)/rate,t1=(d+.5*F)/rate;vec3 L=lightBetween(shut+t0,shut+t1)*(t1-t0)*rate*cool(t0)*max(1.-d/(REACH*big),0.);
    if(d<.5*F){float R=max(u*(1.-part),.002),c=(.5*F-d)/R;L+=lightBetween(shut,shut+c)*c*R;}
    s.glow+=there*L/max(F,1.e-4);
   }
   // A border the seam has left behind. Is it a rim where old skin was torn, or did the melt freeze on without a stop?
   bool mine=A.age<=B.age,born_=mine?A.front<8.:B.front<8.,torn=(mine?A.torn:B.torn)&&abs(A.age-B.age)>4.,rim=loose||A.skin>1.8*B.skin+6.;
   if(born_&&(mine||!torn)){float t=agedBy(born+d/(mine?A.born:B.born),d/big)/there;if(t<s.age){s.age=t;s.open_=0.;}}
   // Old plates of one raft are welded together along most of their border. Elsewhere it is a crack, and shows what is under it as a line of dull red.
   float press=sat_(-u*5.)*(1.-both),split=there*(1.-both)*max(born_?(torn?1.:0.):smoothstep(.56,.70,.5*N.b+.45*pair),max(press,max(sat_(u*40.),loose?sat_(gone*1.4):min(A.skin,B.skin)<min(A.age,B.age)?1.:0.))),fresh=1./(1.+born/30.),thin=(.003+.022*smoothstep(.45,.8,N.a))*big;
   s.vein+=split*(1.-press)*lightOf((.03+.33*exp(-born/25.))*smoothstep(.35,.8,N.a))*sat_((min(d+.5*F,thin)-max(d-.5*F,-thin))/max(F,1.e-4));
   // Old skin that was torn stands up at its rim, and falls off to the melt that both sides swim on. Where two are pushed together one goes under
   // and the other is lifted over it. No corner stays sharp for long: where borders meet the melt has eaten it away.
   float eaten=split*big*(.06+.80*smoothstep(.42,.80,N.b*.5+fract(pair*7.)*.5))*exp(-max(min(hi,-lo),0.)/(.42*big)),e=max(d-eaten,0.)/tall,wide=max(.13+.16*N.a,2.5*foot/tall),r=1.-sat_(e/wide),side=split*r*r,h=0.,dh=0.;bool over=A.tone>B.tone;
   if(rim){h=split*(.03+.12*N.a)*exp(-(e-.30)*(e-.30)*11.)*(.35+.65*fresh);dh=-22.*(e-.30)*h;}
   float g=there*press*(over?(.10+.34*N.a)*exp(-e*e*1.7):-.17*exp(-e/1.1)),folds=.07*there*press*exp(-e*.8),turned=e*8.+9.*N.b;h+=g+folds*sin(turned);dh+=(over?-3.4*e*g:-g/1.1)+8.*folds*cos(turned);
   lift+=h;up-=w*dh/tall;level+=.5*there*(1.-split)*(levelOf(B,p,big)-levelOf(A,p,big))*exp(-e/.7);
   if(side>down){down=side;s.wall=e>0.&&(rim||press>.3)?r*split:0.;s.warm=max(exp(-born/5.),sat_(u*8.));s.face=w;at=id;nAt=N;deep=mix(.035+.30/(1.+born/22.),.17,press);dip=e>0.?-2.*split*r/wide/tall:0.;}
   s.edge=min(s.edge,d);
  }
  if(other==me)break;me=other;
 }
 s.tone=A.tone;s.look=A.look;s.turn=A.turn;s.front=A.front>8.?0.:A.front;s.own=A.own+turn2(-A.turn,drawnOut(A,p-A.p));
 // Young skin is thin and swims low. Old plates lie as they came to lie, pushed up into low swells.
 float worn=smoothstep(6.,90.,s.age),hl=max(lod-1.,1.),hs=.6*big;vec2 hq=s.own/(TEAR*big);
 vec3 swell=vec3(textureLod(tears,hq,hl).b,textureLod(tears,hq+vec2(hs,0.)/(TEAR*big),hl).b,textureLod(tears,hq+vec2(0.,hs)/(TEAR*big),hl).b)-.5;
 level+=.34*swell.x;up+=worn*.34*turn2(A.turn,swell.yz-swell.x)/hs/tall;
 // Some rafts were pushed together into ropes while they were soft, in garlands that hang the way the melt ran.
 float ropy=k==0?worn*smoothstep(.42,.30,s.look)*smoothstep(.30,.10,foot)*smoothstep(.54,.72,textureLod(tears,s.own.yx/43.+.2,hl).b):0.;
 if(ropy>0.){
  float a=s.look*61.;vec2 f=vec2(cos(a),sin(a)),g=side2(f);float v=dot(s.own,g)/6.4,sag=fract(v+.3*swell.x)-.5,u=(dot(s.own,f)+3.4*sag*sag+2.6*swell.x)/.74,c=2.*fract(u)-1.,body=sqrt(max(1.-c*c,.02)),each_=.35+fract(floor(u)*.618);
  lift+=ropy*.085*each_*(body-.6);up+=ropy*.085*each_*turn2(A.turn,f)*clamp(-c/body,-2.2,2.2)*2./.74;
 }
 float high=-.30/(1.+s.age/22.)+lift+worn*level;
 if(go_>=0.){
  // It tilts, one side comes up and the melt runs over the other, and then it slides under.
  int i=uint(sunk[0].x+.5)==mine_?0:1;vec2 f=vec2(cos(sunk[i].z),sin(sunk[i].z));float t=go_/UNDER,lean=sunk[i].w*smoothstep(.04,.62,t),y=dot(p-A.p,f)*lean+.10*smoothstep(0.,.3,t)-(.22*t*t+1.5*pow(max(t-.42,0.),1.7));
  high+=y;up+=f*lean;
  // Where it is under, the melt has closed over it, first at the low side.
  float lies=-.25+.05*(textureLod(tears,p/64.*1.5+go_*.004,hl+1.).a-.5),under=smoothstep(-.015,.02,lies-high),young=max((lies-high)/.32,max(go_-UNDER,0.));
  if(under>0.){high=mix(high,lies,under);up*=1.-under;s.age=mix(s.age,min(s.age,1.2+1.5*young),under);s.base=mix(s.base,min(s.base,1.2+1.5*young),under);s.open_=mix(s.open_,1.,under);s.wall*=1.-under;s.vein*=1.-under;down*=1.-under;s.glow=mix(s.glow,lightOf(heatOf(young+.25)),under);}
 }
 s.high=tall*mix(high,-deep,down);s.lie=up*tall*(1.-down);
 if(at>0u&&down>.02&&foot<.05){
  // Which way the torn border runs just here.
  Plate B=plateOf(k,at,p);float h=max(.05*big,foot);vec2 w=s.face,g=-w+vec2(dot(tornAt(A,B,p+vec2(h,0.),big,raw).xy-nAt.xy,w),dot(tornAt(A,B,p+vec2(0.,h),big,raw).xy-nAt.xy,w))/h;
  s.lie+=tall*(-deep-high)*dip*g;
 }
 return s;
}
`;
// What the processor sets off in the skin (world/seethe.js): bubbles that swell under it and burst, and the hole a fountain comes out of.
export const BUBS=6;
export const seetheShape=`
uniform vec4 bub[${BUBS}],bubHow[${BUBS}];uniform float bubs; // place, radius, seconds since it began to swell; seconds it swells, a number of its own, how high it gets, seconds until it has healed
void seethe(inout Skin s,vec2 p,float foot){
 for(int i=0;i<${BUBS};i++){
  if(float(i)>=bubs)break;
  vec2 d=p-bub[i].xy;float r=bub[i].z,l=length(d);if(l>2.7*r)continue;
  float t=bub[i].w,T=bubHow[i].x,seed=bubHow[i].y,tall=bubHow[i].z;vec2 way=d/max(l,.001);l/=r;
  // It is never quite round, and it swells to one side first.
  vec4 n=textureLod(tears,(d/r*.09+vec2(seed,seed*7.3)),max(0.,log2(foot*90./r)+.5));float rag=(n.b-.5)*1.05+(n.a-.5)*.22;
  if(t<T){
   float g=t/T,up=g*g*(3.-2.*g),R=mix(.55,1.12,up)*(1.+.5*rag),x=l/R,c=max(0.,1.-x*x),in_=smoothstep(1.14,.90,x);if(in_<=0.)continue;c=.72*c+.28*sqrt(c);
   // The skin over it is lifted and cracks, from the top down, and the cracks are drawn wider and wider.
   float thin=up*up*(1.15-.75*x*x)+.25*(n.a-.5)*g,lift=c*(1.+.9*(n.b-.5))+.10*(n.a-.5);
   s.high+=in_*r*tall*up*lift;s.lie+=-way*in_*tall*up*x*(1.44+.28/max(sqrt(max(0.,1.-x*x)),.3))/R;
   // Up there in the wind it goes dark even where the melt around it still lies bare, so it is a black blister with bright cracks.
   s.split=in_*sat_(thin)*smoothstep(.15,.6,g);s.age=mix(s.age,clamp(s.age,9.+16.*g,70.),in_);s.base=mix(s.base,max(s.base,95.),in_);s.wall*=1.-in_;s.vein*=1.-in_;
   s.glow=mix(s.glow,lightOf(1.)*s.split*s.split*.6,in_);
  }else{
   // Torn open: the rags fold back into a ring, the melt under them sloshes, and from the edge inward a new skin closes over it.
   float a=t-T,heal=a/bubHow[i].w,R=1.02+.22*(1.-exp(-a*2.5))+.8*rag,x=l/R,hole=smoothstep(1.03,.93,x);
   float front=.35+1.5*(1.-exp(-a*1.1)),q=(l-front)/.24,wave=.09*r*exp(-a*1.05)*exp(-q*q),rim=(x-1.13)/.13,lip=.12*r*exp(-rim*rim)*exp(-heal*2.)*(.35+1.3*n.a);
   s.high=mix(s.high,-.16*exp(-heal)-.05*r*exp(-a*2.),hole)+wave*hole+lip;s.lie=s.lie*(1.-hole)+way*(hole*-2.*q/.24*wave/r-2.*rim/.13*lip/r);
   // Bare melt as in any pool. The wave that runs through it lifts what is hot, behind it lies what is less so.
   float young=(1.5+a*(1.+1.4*x*x*x)+90.*heal*heal*heal)*(1.-.55*exp(-q*q)*exp(-a*.7)+1.3*exp(-(q+1.7)*(q+1.7))*exp(-a*.5)),ring=exp(-rim*rim)*smoothstep(.25,.62,n.a+.25*(n.b-.5))*exp(-heal*2.6);
   s.age=mix(s.age,min(s.age,young),hole);s.base=mix(s.base,min(s.base,young),hole);s.open_=max(s.open_,hole*exp(-a*.2));s.wall*=1.-hole;s.vein*=1.-hole;
   s.glow=mix(s.glow,max(s.glow,lightOf(heatOf(young))*max(1.-heal,0.)),hole);s.warm=max(s.warm,smoothstep(.2,0.,abs(x-1.1))*exp(-a*.4));
   // What was its skin lies round it as a collar of rags, and goes dark.
   s.age=mix(s.age,max(s.age,14.+50.*heal),ring);s.base=mix(s.base,max(s.base,95.),ring);
  }
 }
}
`;
// The relief around the lens, one square of it: height, the red of its light, how fresh the skin is, and the height once more, of which the smaller
// pictures keep the highest: so a look that comes in flat knows where nothing can be in its way.
export const sheetPlates='uniform vec4 eye;\n'+plateShape+seetheShape+`
uniform vec4 from;layout(location=0) out vec4 frag; // corner, 1 over the side, texel
void main(){
 const int N=${SHEET[0]};ivec2 c=ivec2(gl_FragCoord.xy),C=ivec2(round(from.xy/from.w)),w=C+((c-C)%N+N)%N;vec2 p=(vec2(w)+.5)*from.w;
 vec2 X=vec2(from.w,0.),Y=vec2(0.,from.w);
 Skin s=skinAt(0,p,X,Y);seethe(s,p,from.w);frag=vec4(s.high,s.glow.r+s.vein.r,heatOf(s.age),s.high);
}`;
export const halveSheet=`uniform sampler2DArray src;uniform float pick;
void main(){ivec3 c=ivec3(ivec2(gl_FragCoord.xy)*2,int(pick));vec4 a=texelFetch(src,c,0),b=texelFetch(src,c+ivec3(1,0,0),0),d=texelFetch(src,c+ivec3(0,1,0),0),e=texelFetch(src,c+ivec3(1,1,0),0);frag=vec4(.25*(a+b+d+e).rgb,max(max(a.a,b.a),max(d.a,e.a)));}`;

// How the craft in pieces is drawn: one mesh, one draw call to a pass, and a small texture that says of
// every piece where it is, how it is bent, how hot and how burnt. What the pieces suffer is decided elsewhere.
import {dice,planck} from './hull.glsl.js';
import {clamp} from '../page/observatory.js';

export const WIDE=12,GLOWS=12,W4=4*WIDE; // texels to a piece; after the last piece a row of holes for each pane, and last two rows of lights on the hull
// The dice of the shaders.
export const roll=(x,y)=>{let u=Math.imul(x,1597334677)^Math.imul(y,3812015801);u=Math.imul(u^(u>>>16),2246822519);return ((u^(u>>>13))>>>8)/16777215};
// The light of hot metal, as the shaders have it.
export const emberJs=T=>{const k=clamp((T-640)/2360,0,1),t=Math.max(T,300);return [1,2.55*Math.exp(-3950/t),3.885*Math.exp(-7355/t)].map(x=>x*80*k**4.2)};
const pose=`
layout(location=5) in uvec4 part;  // its piece, the one that lies over it, what it does without that, the one it may be torn from
layout(location=6) in uvec4 lids;  // plates that keep the sky from here
layout(location=7) in vec4 share;  // and how much each of them does
layout(location=8) in vec4 bare;   // open sky with none of them left
uniform sampler2D bits;
vec4 bit(int k,int i){return texelFetch(bits,ivec2(k,i),0);}
vec3 veer(vec3 v,vec3 a,vec3 d,vec3 e,float c,float s){return a*dot(v,a)+d*(dot(v,d)*c-dot(v,e)*s)+e*(dot(v,d)*s+dot(v,e)*c);}
// Metal does not fold at a line. It curls from its seat to its free end.
void curl(int i,inout vec3 p,inout vec3 n,inout vec3 m){
 vec4 b=bit(1,i);if(b.w==0.)return;
 vec4 o=bit(0,i);vec3 d=bit(2,i).xyz,e=cross(b.xyz,d),r=p-o.xyz;
 float x=dot(r,d),y=dot(r,e),l=clamp(x,0.,o.w),f=b.w*l/o.w,h=.5*f,c=l*(abs(h)<.001?1.-h*h/6.:sin(h)/h),u=cos(f),v=sin(f),w=max(0.,x-o.w);
 p=o.xyz+b.xyz*dot(r,b.xyz)+d*(min(x,0.)+c*cos(h)+w*u-y*v)+e*(c*sin(h)+w*v+y*u);
 n=veer(n,b.xyz,d,e,u,v);m=veer(m,b.xyz,d,e,u,v);
}
// Where a point of piece i is now. False when it is not to be seen.
bool placed(int i,out vec3 p,inout vec3 n,inout vec3 m,out float home,out bool off){
 int j=int(kind.y),o=int(part.y),mode=int(part.z);
 vec4 r=texelFetch(joints,ivec2(j,0),0),t=texelFetch(joints,ivec2(j,1),0);
 home=floor(bit(6,i).w);off=o<65535&&floor(bit(6,o).w)!=home;
 p=swing(r,spot.xyz*8.)+t.xyz;n=swing(r,n);m=swing(r,m);
 curl(i,p,n,m);float u=bit(2,i).w;if(u>-.5)curl(int(u+.5),p,n,m);
 vec4 X=bit(3,i),Y=bit(4,i),Z=bit(5,i),h=vec4(p,1.);
 p=vec3(dot(X,h),dot(Y,h),dot(Z,h));n=vec3(dot(cross(Y.xyz,Z.xyz),n),dot(cross(Z.xyz,X.xyz),n),dot(cross(X.xyz,Y.xyz),n));m=vec3(dot(X.xyz,m),dot(Y.xyz,m),dot(Z.xyz,m));
 return t.w>.5&&home>.5&&(off||mode!=1&&mode!=5)&&!(off&&mode==3);
}
uint about(int i,bool off){return uint(i)|(off?part.z<<16:0u)|(part.w<65535u&&floor(bit(6,int(part.w)).w)!=floor(bit(6,i).w)?1u<<20:0u)|(bit(7,i).w>.5?1u<<21:0u)|(bit(7,i).w>1.5?1u<<22:0u);}
uint looks(){return kind.x|kind.y<<8|kind.z<<16|kind.w<<24;}
`;
// Every value that goes from the corners to the points costs time on a mesh this fine. So they travel folded up.
export const vertex=k=>`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`+k.craftPose+pose+`
uniform vec3 craftAt;uniform mat3 craftAxes;
out vec4 v0,v1,v2,v3,seam;flat out uvec2 ids;
`+k.behindEdge+k.craftCommon+planck+`
void main(){
 int i=int(part.x);float home=floor(bit(6,i).w),f=0.,glow=0.;bool off,thin=bit(7,i).w>.5;
 for(int k=0;k<4;k++){int l=int(lids[k]);if(l==65535)break;vec4 s=bit(6,l);bool gone=floor(s.w)!=home;f+=share[k]*(gone?1.:min(1.,fract(s.w)*1.1));if(!gone)glow+=share[k]*80.*pow(sat((s.x-640.)/2360.),4.2);}
 // Under a plate it is dark. Without it the light comes in, from where the plate was.
 vec4 sees=mix(open,fold,craftFold);vec3 m=sees.xyz*2.-1.,n=faceOf(turn),here;float ao=sees.w;
 if(f>0.&&!thin){m=mix(m*ao,(bare.xyz*2.-1.)*bare.w,f);ao=mix(ao,bare.w,f);}
 if(!thin)glow*=bare.w;
 bool seen=placed(i,here,n,m,home,off);
 if(bit(7,i).w>1.5){m=n;ao=1.;}
 vec3 q=craftAt+craftAxes*here;
 if(mirror>.5)q.y=-q.y-2.*eye.y;
 v0=vec4(q,ao);v1=vec4(spot.xyz*8.,glow);v2=vec4(craftAxes*n,spot.w*63.998);v3=vec4(craftAxes*m,f);seam=vec4(vec2(laid)/2048.,leaf);ids=uvec2(about(i,off),looks());behind=fromEdge(spot.xyz*8.,int(kind.y));
 gl_Position=seen?onScreen(q):vec4(2.,2.,2.,1.);
}`;
const unfold=`in vec4 v0,v1,v2,v3,seam;flat in uvec2 ids;
uniform sampler2D bits;
vec3 q,rel,local,here,facing,sky,embers;float ao;vec4 sort,cond,scorch;vec2 brim;ivec4 who; // brim: metres to the tear, how much of what covered this has gone
`,open_=` who=ivec4(ids.x&65535u,ids.x>>16&15u,ids.x>>20&1u,ids.x>>21&3u);sort=vec4(ids.y&255u,ids.y>>8&255u,ids.y>>16&255u,ids.y>>24);
 cond=texelFetch(bits,ivec2(6,who.x),0);scorch=texelFetch(bits,ivec2(7,who.x),0);
 q=rel=v0.xyz;ao=v0.w;local=v1.xyz;facing=v2.xyz;sky=v3.xyz;brim=vec2(v2.w,v3.w);
 here=(vec3(q.x,mirror>.5?-q.y-2.*eye.y:q.y,q.z)-craftAt)*craftAxes;
 embers=vec3(0.);if(v1.w>1.e-4){float t=640.+2360.*pow(v1.w/80.,.238095);embers=v1.w*vec3(1.,2.55*exp(-3950./t),3.885*exp(-7355./t));}
`;
// What is no longer there: holes in the ribs, torn edges, burnt metal, and where the tides pull it apart.
const lack=`
uniform vec4 craftDrawn; // the way the tides pull, in the craft's axes, and how much longer it has got
`+dice+`vec3 dice(ivec2 c){uint x=uint(c.x)*1597334677u^uint(c.y)*3812015801u;x=(x^(x>>16))*2246822519u;x^=x>>13;return vec3(x>>22,(x>>12)&1023u,(x>>2)&1023u)/1023.;}
// Sheet metal tears in straight runs with corners between them, so this noise is flat between its corners.
float shard(vec2 p){
 vec2 s=p+(p.x+p.y)*.36602540;ivec2 i=ivec2(floor(s));vec2 f=s-vec2(i);bool a=f.x>f.y;
 vec3 w=a?vec3(1.-f.x,f.x-f.y,f.y):vec3(1.-f.y,f.y-f.x,f.x);
 vec3 r=rolls(i.x+(a?ivec3(0,1,1):ivec3(0,0,1)),i.y+(a?ivec3(0,0,1):ivec3(0,1,1)));return r.x*w.x+r.y*w.y+r.z*w.z;
}
float frays(vec2 p){return .012+.26*shard(p*6.)*shard(p*2.7+5.)+.045*shard(p*21.+9.);}
// Above 0 where the metal has burnt through.
float eaten(vec2 p,float burn,float foot){
 if(burn<.78)return -1.;
 float l=max(0.,log2(foot/.0008)+.8),n=.5*textureLod(wear,p/1.7+.17,l).g+.32*textureLod(wear,p/.61+.6,l+1.4).g+.18*mix(.5,shard(p*44.),1.-smoothstep(.0025,.009,foot));
 return n-mix(mix(.74,.56,smoothstep(.78,1.,burn)),.25,sat(burn-1.));
}
// The tide draws it into strands. Above 0 where they have parted.
float parting(vec3 p){
 float l=craftDrawn.w;if(l<.22)return -1.;
 vec3 a=craftDrawn.xyz,x=normalize(cross(a,abs(a.y)<.8?vec3(0.,1.,0.):vec3(1.,0.,0.))),y=cross(a,x);
 vec2 c=vec2(dot(p,x),dot(p,y));float w=dot(p,a),n=.62*shard(vec2((c.x+.62*c.y)*9.,w*1.05))+.38*shard(vec2((c.y-.55*c.x)*19.,w*2.3+4.));
 return n-1.+.52*smoothstep(.15,2.4,l);
}
float rag,hole,gap; // how far the tear eats in here, and how near a hole and a gap between strands are
bool away(vec2 p,float foot){
 // Frames and castings hold out longer than sheet.
 rag=who.z>0||who.y==5?frays(p):0.;hole=eaten(p,cond.y*(who.w>0?1.:.87),foot);gap=parting(local);
 // A stub ends a little beyond the line, and what tears off a little further out.
 return who.z>0&&brim.x<rag||who.y==5&&brim.x<.35*rag||hole>0.||gap>0.;
}
`;
// Depth alone. Most of the craft can have no holes, and then nothing but the place counts.
const flat_=k=>`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
`+k.craftPose+pose,slim=`out vec4 v1;out vec2 seam;flat out uvec2 ids;
void cuts(int i,bool off){v1=vec4(spot.xyz*8.,spot.w*63.998);seam=vec2(laid)/2048.;ids=uvec2(about(i,off),looks());}
`,thin=`in vec4 v1;in vec2 seam;flat in uvec2 ids;uniform sampler2D bits,wear;
vec3 local;vec4 sort,cond;vec2 brim;ivec4 who;float sat(float x){return clamp(x,0.,1.);}
`+lack+`bool out_(float foot){
 who=ivec4(ids.x&65535u,ids.x>>16&15u,ids.x>>20&1u,ids.x>>21&3u);sort=vec4(ids.y&255u,ids.y>>8&255u,ids.y>>16&255u,ids.y>>24);
 cond=texelFetch(bits,ivec2(6,who.x),0);local=v1.xyz;brim=vec2(v1.w,0.);
 return away(seam+vec2(sort.z/255.*7.3,sort.z/255.*3.1),foot);
}
`;
export const earlyVertex=(k,cut)=>flat_(k)+`uniform vec3 craftAt;uniform mat3 craftAxes;
`+(cut?slim:'')+k.craftCommon+`
void main(){
 int i=int(part.x);vec3 h,n=vec3(0.),m=n;float home;bool off,seen=placed(i,h,n,m,home,off);
 vec3 q=craftAt+craftAxes*h;if(mirror>.5)q.y=-q.y-2.*eye.y;
 `+(cut?'cuts(i,off);':'')+`gl_Position=seen?onScreen(q):vec4(2.,2.,2.,1.);
}`;
export const early=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform vec4 lens;
`+thin+`void main(){if(out_(lens.x/gl_FragCoord.w))discard;}`;
export const depthVertex=(k,cut)=>flat_(k)+`uniform mat3 craftAxes,craftLamp;uniform vec4 craftBox;
`+(cut?slim:'')+`
void main(){
 int i=int(part.x);vec3 h,n=vec3(0.),m=n;float home;bool off,seen=placed(i,h,n,m,home,off);
 vec3 p=(craftAxes*h-craftBox.xyz)*craftLamp;
 `+(cut?'cuts(i,off);':'')+`gl_Position=seen?vec4(p.xy/craftBox.w,-p.z/craftBox.w,1.):vec4(2.,2.,2.,1.);
}`;
export const depthFragment=cut=>`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform vec4 craftBox;out vec4 frag;
`+(cut?thin:'')+`void main(){`+(cut?'if(out_(.008))discard;':'')+`frag=vec4(1.,2.*craftBox.w*gl_FragCoord.z,0.,1.);}`;
// The hull shader stays the one of the whole craft. This goes in between.
const swap=(text,pairs)=>{for(const [a,b] of pairs){const n=text.split(a).length-1;if(n!==1)throw Error('hull shader: '+n+' x '+a.slice(0,60));text=text.replace(a,()=>b)}return text};
const dried=`
// Burnt coats and scale break up like dried mud: how far from a crack, and a number for the cake.
vec2 cakes(vec2 p){
 ivec2 i=ivec2(floor(p));vec2 f=fract(p);float a=9.,b=9.,id=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 z=dice(i+ivec2(x,y));vec2 o=vec2(x,y)+z.xy-f;float d=dot(o,o);if(d<a){b=a;a=d;id=z.z;}else b=min(b,d);}
 return vec2(sqrt(b)-sqrt(a),id);
}
// Two sets of streaks along the wind. Its direction is one for the whole piece, or the pattern would tear at every triangle.
// What matters is the step across the streaks, so one look at the texture is enough where the card would take eight.
float level(vec2 a,vec2 b){return .5*log2(max(max(dot(a,a),dot(b,b)),1.e-12))+11.;}
vec2 grain(vec2 p,vec2 gx,vec2 gy,vec2 w,float seed){
 mat2 to=mat2(-w.y,w.x,w.x,w.y);p=to*p;gx=to*gx;gy=to*gy;const vec2 a=vec2(.62,.12),b=vec2(2.1,.33);
 return vec2(textureLod(wear,p*a+seed,level(gx*a,gy*a)).g,textureLod(wear,p*b+seed*3.,level(gx*b,gy*b)).g);
}
`,wound=dried+`
uniform vec4 craftVolts; // light of the displays, of the lamps, how disturbed, a number that jumps
// Oxide on hot metal: straw, bronze, violet, blue, grey.
vec3 temper(float t){
 vec3 c=mix(vec3(.95,.95,.94),vec3(1.02,.88,.62),smoothstep(.08,.28,t));c=mix(c,vec3(.88,.62,.42),smoothstep(.28,.42,t));c=mix(c,vec3(.55,.42,.70),smoothstep(.40,.54,t));
 c=mix(c,vec3(.32,.48,.86),smoothstep(.52,.66,t));return mix(c,vec3(.50,.52,.54),smoothstep(.68,.90,t));
}
`;
export const hull=k=>swap(k.hullFragment,[
 ['in vec3 q,rel,local,here,facing,sky;in vec4 seam;in float ao;flat in vec4 sort;',unfold],
 ['void main(){\n vec3 v=','void main(){\n'+open_+' vec3 v='],
 ['// base colour and roughness; metal, clear coat',lack+wound+'// base colour and roughness; metal, clear coat'],
 // The inner face of a plate has no picture of its own.
 ['vec3 Ng=normalize(facing);\n int m0=int(sort.x+.5),page=int(sort.w+.5)&3,','vec3 Ng=normalize(facing);bool back=!gl_FrontFacing;if(back)Ng=-Ng;\n int m0=int(sort.x+.5),page=back?0:int(sort.w+.5)&3,'],
 [' int m=m0<23?',' if(back)m0=m0==0?30:m0<3?29:m0==5?9:m0;int m=m0<23?'],
 [' float e=9.,near=',' if(away(st,lens.x/gl_FragCoord.w))discard;\n float e=9.,near='],
 ['tilt=vec3(0.),glow=vec3(0.);',`tilt=vec3(0.),glow=vec3(0.);
 float home=floor(cond.w),burn=cond.y,seed=fract(float(who.x)*.61803);
 // The back of a plate looks into the dark, unless its neighbours have gone or it has itself.
 if(back){lean=Ng;open=who.w>1?1.:who.w>0?.75*sat(brim.y*1.4+fract(cond.w)*1.5):open*.6;}`],
 // What has come off gets nothing from its engine any more.
 [' vec2 slope=baked?',' if(home>1.5){push=blaze=0.;hot=290.;}\n vec2 slope=baked?'],
 [' N=normalize(Ng+T*slope.x+U*slope.y);\n // Curvature',`
 float lamps=craftVolts.y*(home>1.5?0.:1.);
 {
  // The ledge that a plate leaves: sealant, holes where screws were, a cleaner tone than around it
  if(who.y==4){
   float in1=smoothstep(-.001,.002+foot*.5,e),line=exp(-pow((e-.004)/.0045,2.));
   base=mix(base,vec3(.205,.205,.165),in1*.94);metal*=1.-.8*in1;clear*=1.-in1;rough=mix(rough,.74,in1);slope*=1.-.92*in1;tilt*=1.-.7*in1;
   float r=length(vec2(e-.022,(fract((seam.x+seam.y)/.062)-.5)*.062));
   base=mix(base,vec3(.42,.40,.36),(1.-smoothstep(.0050,.0062+foot,r))*.8);base=mix(base,vec3(.004),1.-smoothstep(.0032,.0036+foot*.7,r));
   base=mix(base,mix(vec3(.30,.115,.02),vec3(.05,.045,.04),worn.g),line*.8*smoothstep(.35,.55,grit.g));
  }
  // Loose and bent sheet buckles, and cracks run out from where it was held
  float slack=who.w>1?.55:sat(max(cond.z*1.2-.22,fract(cond.w)*1.5-.12)),thin=exp(-max(e,0.)/.014);bool sheet=m0<3||m==9||m==3||m==12||m==18||m0>28;
  if(sheet&&slack>0.){
   vec2 g=st/4.7+seed*3.;float l=max(3.8,log2(max(foot,1.e-5)*436.)),s0=textureLod(wear,g,l).g;slope-=vec2(textureLod(wear,g+vec2(.010,0.),l).g-s0,textureLod(wear,g+vec2(0.,.010),l).g-s0)*9.*slack;
   float n1=shard(st*3.1+seed*9.),d1=abs(n1-.5)/3.6,on=smoothstep(1.02-.62*slack,1.08-.62*slack,shard(st*1.35+seed*4.)+.30*thin),w=.0009;
   float line=on*w/(w+foot*.5)*(1.-smoothstep(w,w*1.6+foot*.8,d1)),chip1=on*(1.-smoothstep(0.,.010,d1-.012*shard(st*47.)))*step(.45,shard(st*31.+2.))*near;
   base=mix(base,m0==0?vec3(.09):vec3(.40,.385,.36),chip1*.75);clear*=1.-chip1;metal=mix(metal,m0==0?0.:.85,chip1*.75);base*=1.-.93*line;clear*=1.-line;metal*=1.-line;slope.y+=sign(n1-.5)*line*.5;thin=max(thin,line);
  }
  // The gas eats the coat from where it blows
  vec4 pull=texelFetch(bits,ivec2(8,who.x),0);float heat=max(290.,pull.w+dot(pull.xyz,local)),crust=0.,patchy=.55,thread=.55,into=0.;vec2 cake=vec2(1.,.5);
  if((burn>.002||heat>600.)&&m!=11&&m!=6&&m!=7&&m!=8){
   vec2 lines=grain(st,ux,uy,texelFetch(bits,ivec2(10,who.x),0).xy,seed);into=-dot(Ng,craftAxes*scorch.xyz);
   float streak=lines.x;thread=lines.y;patchy=textureLod(wear,st/2.7+seed*5.,level(ux,uy)-1.43).g;
   float amp=smoothstep(0.,.22,burn),x=burn*1.18+amp*(1.9*(streak-.55)+1.3*(patchy-.55)+.9*(thread-.55)+.45*(grit.r-.5)+.12*into+.10*thin),soft=.010+foot*3.,mud=1.-smoothstep(.0022,.0075,foot);
   if(back)x-=.30*amp;
   float coal=m<3?smoothstep(.28,.46,x):0.,hold=x-.60-.30*(grit.g-.5)-.10*(crease(st*26.).x)*near,off=smoothstep(0.,soft,hold);
   if(mud>0.&&(coal>0.&&off<1.||heat>700.&&sheet))cake=cakes(st*vec2(37.,31.)+vec2(worn.g,grit.g)*4.);
   if(m<3){
    float dry=smoothstep(.02,.20,x),brown=smoothstep(.16,.34,x);
    float split=(1.-smoothstep(.03,.10+foot*30.,cake.x))*mud*coal;
    base=mix(base,base*vec3(.86,.66,.40),dry*.85);base=mix(base,vec3(.070,.040,.021)*(.6+.8*grit.g),brown*.92);
    base=mix(base,mix(vec3(.012,.011,.011),vec3(.040,.036,.033),smoothstep(.45,.85,grit.b+.45*(cake.y-.5)))*(1.-.8*split),coal);
    clear*=1.-smoothstep(.03,.22,x);rough=mix(rough,mix(.62,.86,cake.y),smoothstep(.10,.35,x));
    // Blisters rise before it chars
    float up=smoothstep(.10,.26,x)*(1.-smoothstep(.62,.80,x))*(1.-smoothstep(.002,.007,foot));
    if(up>0.){vec2 g=st/.105;float l=log2(max(foot,1.e-5)*2048.)+3.3,s0=textureLod(wear,g,l).r;slope+=vec2(textureLod(wear,g+vec2(.006,0.),l).r-s0,textureLod(wear,g+vec2(0.,.006),l).r-s0)*-9.*up;}
    slope+=(vec2(roll(ivec2(int(cake.y*8191.),3)),roll(ivec2(int(cake.y*8191.),7)))-.5)*.34*mud*coal*(1.-off);
    if(m==0){ // the resin has gone, the cloth stays
     vec3 cloth=mix(vec3(.030,.030,.031),vec3(.088,.086,.083),smoothstep(.36,.74,.6*thread+.4*patchy))*(.6+.8*fine.b);base=mix(base,cloth,off);rough=mix(rough,.70,off);slope*=1.+2.*off;
    }else{
     float primer=1.-smoothstep(.03,.13,hold),t=.12+.75*(patchy-.30)+.55*smoothstep(600.,1500.,heat)+.22*thin+.18*into;
     vec3 plain=mix(vec3(.43,.42,.40)*temper(t),vec3(.19,.185,.14),primer*.75);
     base=mix(base,plain*(.82+.35*grit.g),off);metal=mix(metal,mix(.92,.25,primer),off);rough=mix(rough,mix(.38,.62,primer)+.14*(grit.g-.5),off);
     float s1=smoothstep(.55,.85,streak+.25*(thread-.5))*off*(1.-.5*sat(into));base=mix(base,vec3(.020,.018,.017),s1*.65);metal*=1.-.6*s1;rough=mix(rough,.8,s1);
    }
    float lip=(1.-smoothstep(.0,.030,abs(hold)))*coal*near;base=mix(base,vec3(.34,.32,.29),lip*.5*(1.-off));
    crust=coal*(1.-off);
   }else if(m==9||m==3||m==12||m==15||m==18||m==5){
    float t=.10+.8*(patchy-.35)+.5*burn+.2*thin+.35*smoothstep(700.,1500.,heat);
    base*=mix(vec3(1.),temper(t),amp*.9);float s1=m==5?0.:smoothstep(.35,.95,x);cake.y=mix(.5,cake.y,.2);base=mix(base,mix(vec3(.030,.027,.025),vec3(.16,.115,.085),grit.g*grit.g),s1*.75);metal*=1.-.55*s1;rough=mix(rough,.78,s1*.8);crust=s1*.7;
    if(m0==25){float ash=smoothstep(.10,.55,burn)*(1.-.55*smoothstep(.74,.86,grit.r+.3*(patchy-.5)));base=mix(base,vec3(.030,.026,.023)*(.5+grit.g),ash);metal*=1.-.96*ash;rough=mix(rough,.86,ash);slope*=1.-.80*ash;}
   }else{float s1=smoothstep(.05,.75,x);base=mix(base,vec3(.018,.016,.015)*(.6+.9*grit.g),s1*.92);metal*=1.-.8*s1;clear*=1.-s1;rough=mix(rough,.85,s1);crust=s1*.8;}
   // Smoke lies where the gas did not wash it off
   float smoke=amp*sat(.35-into)*smoothstep(.30,.75,streak);base*=1.-.72*smoke;clear*=1.-.8*smoke;
  }
  // Torn edges: bare and bright at the tear, the paint has sprung off behind it
  float tear=9.;if(who.z>0)tear=brim.x-rag;if(who.y==5)tear=min(tear,brim.x-.35*rag);
  if(gap>-.5)tear=min(tear,-gap*.10);
  if(who.w>1)tear=min(tear,max(e,0.)+.012*shard(st*17.));
  if(tear<.2){
   float raw=1.-smoothstep(.0015,.0045+foot*.6+.010*shard(st*33.),tear),sprung=1.-smoothstep(0.,.012,tear-.075*shard(st*19.+3.)*shard(st*7.));
   vec3 shine=m==0||m0==30?vec3(.10,.10,.10):m0>22?vec3(.52,.50,.47):vec3(.62,.61,.59);float mm=m==0||m0==30?0.:.95;
   if(m<3||m0>28){base=mix(base,mix(vec3(.23,.22,.18),shine*.7,shard(st*41.)),sprung*(1.-burn*.6));clear*=1.-sprung;metal=mix(metal,mm*.6,sprung);rough=mix(rough,.5,sprung);}
   base=mix(base,shine,raw*(1.-.6*sat(burn)));metal=mix(metal,mm,raw);rough=mix(rough,.34,raw);thin=max(thin,exp(-max(tear,0.)/.02));
  }
  if(hole>-.10&&burn>.78){float r=exp(hole/.018);base=mix(base,vec3(.030,.026,.024),r*.8);thin=max(thin,r*1.3);rough=mix(rough,.6,r);}
  // Hot metal shines by itself: most at thin edges and where the gas hits, least over the frames that lead the heat away.
  if(heat>600.&&m!=11&&m!=6&&m!=7&&m!=8){
   float rib=0.,scale=smoothstep(760.,1150.,heat);if(m0<3){float c=(fract(seam.y/.31+tone)-.5)*.31,d=e-.026;rib=max(exp(-c*c/.0006),e<8.?exp(-d*d/.0003):0.);}
   heat*=(1.+.62*(patchy-.55)+.05*(thread-.55)+.09*min(thin,1.3)+.05*exp(-max(e,0.)/.06)+.09*into-.06*rib-(m0==25||m0==26?.10:0.)-(back?.02:0.))*mix(m==5?.74:.84,1.04,sqrt(open));
   // Under plates that are still there the frame is out of the gas.
   if(who.w==0)heat*=mix(.80,1.05,sat(brim.y));
   // Scale: grey skin that lifts off in flakes. It is cooler than the bare metal, and that shows bright in the cracks.
   float split=cake.x<1.?(1.-smoothstep(.02,.09+foot*16.,cake.x))*(1.-smoothstep(.003,.006,foot)):0.,flake=.55*grit.g+.45*worn.g+.10*(cake.y-.5)+.06*(grit.r-.5)*near-.575;flake=m==5?0.:smoothstep(0.,.035+foot*4.,flake)*(.35+.65*smoothstep(0.,.16,flake))*(1.-crust);
   heat*=1.+split*(m<3?.07*crust+.03*scale*smoothstep(.45,.70,worn.g):.05*scale*smoothstep(.55,.72,worn.g))-crust*(.14+.10*cake.y)-.10*scale*flake;
   base=mix(base,mix(vec3(.105,.090,.082),vec3(.026,.023,.022),flake)*(.8+.4*grit.g),scale*(1.-crust)*.80);metal*=1.-.65*scale;rough=mix(rough,mix(.55,.80,flake),scale*.8);clear*=1.-scale;
   vec3 lit=ember(heat)*mix(.62,.95,max(crust,scale*.7));
   // White hot all over, the screen would show one flat patch. So the piece as a whole gains less than what differs on it.
   float whole=80.*pow(sat((cond.x-640.)/2360.),4.2);if(whole>5.)lit*=pow(whole/5.,-.5)*pow(max(lit.r,.01)/whole,1.1*smoothstep(5.,18.,whole));
   glow+=lit;
  }
 }
 N=normalize(Ng+T*slope.x+U*slope.y);
 // Curvature`],
 [' c+=key;\n',` c+=key;
 if(who.w==0||back)c+=(albedo+F0*.3)*embers*(1.-.6*sat(brim.y));
 {
  // What glows or sparks on the hull lights what lies around it
  int row=textureSize(bits,0).y-2;vec3 n=N*craftAxes;vec4 list=texelFetch(bits,ivec2(9,who.x),0);
  for(int k=0;k<4;k++){
   int j=int(list[k]);if(j<0)break;vec4 L=texelFetch(bits,ivec2(j,row),0),t=texelFetch(bits,ivec2(j,row+1),0);
   vec3 d=L.xyz-here;float l=dot(d,d);c+=t.rgb*(albedo+F0*.35)*sat(dot(n,d)/sqrt(l+1.e-4)*.85+.15)/(L.w+l)*(.25+.75*open);
  }
 }
`],
 ['c+=s*hullLamp*','c+=s*craftVolts.y*hullLamp*'],
 ['if(m==11)c=dial(int(four(dials,int(sort.z+.5))+.5),seam.xy,dFdx(seam.x),dFdy(seam.y))+c*.35;',`if(m==11){
  // Displays on a failing supply lose lines, then whole pictures, then everything
  int id=int(sort.z+.5);vec2 u=seam.xy;float g=craftVolts.z,row=floor(u.y*44.+craftVolts.w*9.),j=roll(ivec2(int(row),int(craftVolts.w*977.)+id*31));
  if(g>.01){u.x+=step(1.-.5*g,j)*(roll(ivec2(int(row)+7,int(craftVolts.w*331.)))-.5)*.34*g;u.y=fract(u.y+step(.80,roll(ivec2(id,int(craftVolts.w*613.))))*g*(roll(ivec2(id+9,int(craftVolts.w*613.)))-.5));}
  float on=smoothstep(.02,.30,craftVolts.x-(1.-craftVolts.x)*.9*roll(ivec2(id+3,int(eye.w*2.3))));
  vec3 d=dial(int(four(dials,id)+.5),u,dFdx(seam.x),dFdy(seam.y));
  if(g>.05){vec2 b=floor(vec2(u.x*13.,u.y*9.));float k=roll(ivec2(int(b.x)+id*17+int(craftVolts.w*241.)*3,int(b.y)));d=mix(d,k>.5?vec3(.03,.16,.30)*k:vec3(0.),step(1.-.33*g*g,roll(ivec2(int(b.y)*5+id,int(b.x)+int(craftVolts.w*421.)))));d*=1.-.35*g*roll(ivec2(int(row),7));}
  c=d*on+c*(.35+.12*(1.-on)*smoothstep(.45,.70,worn.g))+glow;
 }`],
 ['c+=albedo*s;','c+=craftVolts.x*albedo*s;'],
 ['*heat*(.10+1.3*tube*tube);','*heat*(.10+1.3*tube*tube)*(m==7?(home>1.5?0.:1.):lamps);'],
 ['if(m==16)c+=','if(m==16)c+=lamps*'],
 ['if(m==8)c=c*.3+vec3(.34,.62,1.)*craftGlows.x*','if(m==8)c=c*(1.-.7*lamps)+vec3(.34,.62,1.)*lamps*craftGlows.x*'],
 ['vec3(60.)),sort.y<.5||mirror>.5?1.:','vec3(60.)),mirror>.5?1.:home>1.5?1.+.01*(home-1.):sort.y<.5?1.:'],
]);
// The canopy cracks in stars round every hit, soils with soot, and goes in shards.
export const glass=k=>swap(k.glassFragment,[
 ['in vec3 q,rel,local,here,facing,sky;in vec4 seam;in float ao;flat in vec4 sort;',unfold+'uniform vec3 craftAt;'],
 ['void main(){\n vec3 v=-normalize(rel);',lack+planck+dried+`uniform vec4 craftVolts;
// Rays from a hit and rings between them. The way to the nearest crack, which splinter this is, and how near the crack's end is.
// bend: how the rays wander.
vec4 star(vec2 p,float R,int s,float bend){
 float r=length(p);if(r>R)return vec4(9.,0.,-1.,0.);
 float a=atan(p.y,p.x)*.15915494+.5+bend*smoothstep(0.,.12,r),n=14.,k=a*n,i=floor(k),d=9.,id=i,end=1.,free=9.,g=0.;vec2 at=vec2(0.);bool ring=false,held=false;vec3 z;
 // The two rays on either side. A ring needs one that has come as far, and runs out before the other if that has not.
 for(int j=0;j<2;j++){
  z=dice(ivec2(int(mod(i+g+n,n)),s));float u=i+g+.1+.8*z.x,e=(u-k)/n*6.2831853*r,l=R*min(1.,.40+.75*z.y)-r;at[j]=k-u;
  if(l<=0.)free=min(free,abs(e));else{held=true;if(abs(e)<abs(d)){d=e;end=l/.11;}}
  if(j==0){g=k<u?-1.:1.;if(k<u)id=mod(i-1.+n,n);}
 }
 if(r<R*.34){float k2=a*23.;z=dice(ivec2(int(k2)+71,s));float e=(.25+.5*z.y-fract(k2))/23.*6.2831853*r;if(r<R*.34*z.x*z.x&&abs(e)<abs(d)){d=e;end=(R*.34*z.x*z.x-r)/.05;}}
 z=dice(ivec2(int(id)+131,s));vec4 y=vec4(z,fract(dot(z,vec3(7.,3.,5.))));float f=1.+.35*(max(at.x,at.y)/max(abs(at.x-at.y),.01)-.5)*(y.z-.5);
 if(held)for(int j=0;j<4;j++){float e=R*(.07+.23*float(j)*(.75+.5*y[j]))*f-r;if(y[j]>.20+.12*float(j)&&abs(e)<abs(d)){d=e;ring=true;end=min(1.-r/R,free)/.09;}}
 p/=max(r,1.e-5);return vec4((ring?p:vec2(-p.y,p.x))*d,id+17.*floor(r/R*3.),sat(end));
}
// Molten glass opens in a few round holes. They stretch down the wind w, run together and leave threads across.
// Metres to the rim, below 0 in a hole, and which way that grows. bead: how thick the rim has drawn together.
float bead;
vec3 molten(vec2 p,vec2 w){
 const float k=.018;float sum=1.e-12,t=9.,h=0.,s=float(who.x);vec2 g=vec2(0.),gt=g,n=vec2(-w.y,w.x);int row=int(texelFetch(bits,ivec2(11,who.x),0).z+.5);
 p+=.013*sin(p.yx*vec2(17.,21.)+s)+.004*sin(p.yx*vec2(57.,49.)+s*3.);
 for(int i=0;i<11;i++){
  vec4 H=texelFetch(bits,ivec2(i,row),0);float r=H.z,a=H.w;if(r<.003)break;
  vec2 o=p-H.xy;float u=dot(o,w),v=dot(o,n),z=u>0.?.55:.95;vec2 q=vec2(u*z,v);float l=length(q);if(l>r+.17)continue;float e=exp((r-l)/k);
  sum+=e;g+=e*(w*q.x*z+n*q.y)/max(l,1.e-4);
  if(l<r+.02&&a>.25)for(int j=0;j<2;j++){
   float m=.62*r*(2.*roll(ivec2(i+57,who.x+j*9))-1.)+.05*r*sin(u*24.+a*20.+float(j)*2.),b=.0009+.0011*roll(ivec2(i+5,j+71))+.022*r/.1*pow(min(l/r,1.),6.),c=abs(v-m)-b;
   if(c<t&&roll(ivec2(i+91,j+who.x))>.3){t=c;h=b;gt=-n*sign(v-m);}
  }
 }
 float d=-k*log(sum);g/=max(length(g),1.e-9);bead=.0055+.0095*sat(dot(g,w));
 if(d<0.&&t<0.){bead=h;return vec3(-t,gt);}
 return vec3(d,g);
}
// Pits, and what the wind has dragged out behind them. x: tail, y: pit.
vec2 comets(vec2 p,vec2 w,float foot,float some){
 vec2 o=vec2(dot(p,vec2(-w.y,w.x)),dot(p,w));vec2 best=vec2(0.);
 for(int j=0;j<2;j++){
  vec2 c=o/vec2(.052,.31)+float(j)*vec2(.47,.33);ivec2 i=ivec2(floor(c))+j*77;vec3 z=dice(i);vec2 f=(fract(c)-vec2(.3+.4*z.x,.06+.12*z.y))*vec2(.052,.31);
  float big=z.z;if(big>some)continue;big=1.-big/some;
  float u=max(f.y,0.),r=.0003+.0009*big*big+foot*.30,W=.0008+foot*.4+.034*u*(.4+.6*big);
  best.x=max(best.x,exp(-f.x*f.x/(W*W))*smoothstep(-.001,.003,f.y)*exp(-u/(.05+.13*big))*(1.-smoothstep(.20,.27,u)));best.y=max(best.y,(1.-smoothstep(r*.6,r,length(f)))*min(1.,.0009/(foot+.0003)));
 }
 return best;
}
void main(){
`+open_+` vec3 v=-normalize(rel);`],
 ['vec3 R=reflect(-v,N),c;',`float foot=length(rel)*lens.x,home=floor(cond.w),slack=cond.z,crack=0.,chip=1.;vec2 P=seam.xy+vec2(sort.z/255.*7.3,sort.z/255.*3.1),ux=dFdx(seam.xy),uy=dFdy(seam.xy);
 float lip=0.,brink=9.;vec4 pane=texelFetch(bits,ivec2(11,who.x),0);vec2 wd=texelFetch(bits,ivec2(10,who.x),0).xy;if(wd.y*scorch.z<0.)wd=-wd;if(parting(local)>0.)discard;
 // How a step in space goes over into one on the sheet
 vec3 ax=dFdx(rel),ay=dFdy(rel),bx=cross(ay,N),by=cross(N,ax);bx/=dot(ax,bx);by/=dot(ay,by);float band=0.,deep_=0.,veil=0.,dust_=0.;vec2 side=vec2(1.,0.);
 // Where it has melted through it has drawn together into a round rim, thickest down the wind.
 if(cond.y>.775){
  vec3 M=molten(seam.xy,wd);if(M.x<0.)discard;brink=M.x;
  float t=M.x/bead;vec3 g=bx*dot(ux,M.yz)+by*dot(uy,M.yz);lip=exp(-.45*min(t*t,99.));if(lip>.002)N=normalize(N-g/max(length(g),1.e-6)*(1.-t)*lip*1.5);
 }
 if(slack>.04||home>1.5){
  // The pane is as thick as a finger. pass: how far the ray gets along the sheet while it is inside
  vec3 r_=refract(-v,N,.66);float dn=-dot(r_,N);r_=(r_+N*dn)/dn*.0060;vec2 pass=ux*dot(r_,bx)+uy*dot(r_,by);
  float k=home>1.5?1.:slack,bend=.020*(shard(seam.xy*6.+7.)-.5)+.006*(shard(seam.xy*31.)-.5);
  for(int i=0;i<3;i++){
   float on=smoothstep(.04+.27*float(i),.40+.27*float(i),k);if(on<=0.)break;
   vec2 h=seam.xy-(vec2(roll(ivec2(i,who.x)),roll(ivec2(i+9,who.x)))-.5)*pane.xy*1.2;vec4 o=star(h,mix(.10,i==0?1.05:.78-.12*float(i),on),who.x*7+i*331,i==1?-bend:bend);if(o.z<0.)continue;
   float r=length(h),d=length(o.xy),w=max(.00055*mix(2.,.7,sat(r*2.2)),foot*.55),thin=mix(1.,.30,sat(foot*300.-.15)),W=dot(pass,o.xy)/max(d,1.e-6)*sqrt(o.w),c=(1.-smoothstep(w*.6,w*1.9,d))*thin*(.35+.65*o.w),m=r/(.001+.014*on);
   // The face of a crack shows from its line on this side to its line on the other
   if(W>0.){float b=sat((min(d+.5*foot,W)-max(d-.5*foot,0.))/foot);if(b>band){band=b;side=o.xy/d;deep_=d/W;}c=max(c,(1.-smoothstep(w*.6,w*1.9,abs(d-W)))*thin*.4*sat(W/foot-1.));}
   if(c>0.){float g=shard(seam.xy*34.+o.z*.7);crack=max(crack,c*(.42+.85*g*g));}
   if(m<1.6){float s=(1.-smoothstep(.20,1.5,m+.7*shard(h*190.)))*(.30+.7*shard(h*330.));crack=max(crack,s);dust_=max(dust_,s);}
   // Every splinter stands a little askew
   vec3 t=dice(ivec2(int(o.z),i+who.x))-.5;N=normalize(N+(craftAxes[0]*t.x+craftAxes[1]*t.y)*.13*on);veil=max(veil,on*(.35+t.z)*(.12*exp(-d/.10)+exp(-d/.012)));
   if(home>1.5&&t.z>.12)discard;
  }
 }
 {float in_=smoothstep(-.004,.004,seam.z);crack*=in_;band*=in_;veil*=in_;} // under the frame there is nothing to see
 nv=sat(dot(N,v));f=.04+.96*pow(1.-nv,5.);
 vec3 R=reflect(-v,N),c;`],
 ['vec3 lamp=lampLight()*craftAir.x;',`float smut=smoothstep(.02,.70,cond.y);
 vec3 lamp=lampLight()*craftAir.x;`],
 [' frag=vec4(min(max(frag.rgb,vec3(0.)),vec3(60.)),sat(frag.a));',` {
  float pit=0.;
  if(smut>.004){
   // The clear sheet turns brown and milky. Soot lies on it in streaks down the wind and deep along the frame, crackles, and flakes off.
   float e=seam.z,burn=min(cond.y,1.);vec2 lines=grain(seam.xy,ux,uy,wd,float(who.x)*.37),tail=comets(seam.xy,wd,foot,.75*smut);
   float edge=exp(-max(e,0.)/mix(.018,.085,burn)),x=burn*.95+(1.7*(lines.x-.55)+1.5*(lines.y-.55)+.5*(fine.g-.5))*smoothstep(0.,.3,burn)+edge*(.35+.75*lines.y)*smoothstep(.05,.4,burn),thick=smoothstep(.22,1.22,x);
   thick+=tail.x*(.62-thick)*.85*smoothstep(.05,.35,burn);
   float mud=smoothstep(.42,.70,burn)*(1.-smoothstep(.0025,.007,foot));
   if(mud>0.&&thick>.2){
    vec2 z=vec2(dot(seam.xy,vec2(-wd.y,wd.x)),dot(seam.xy,wd)),warp=(vec2(worn.g,fine.g)-.5)*3.4,cake=cakes(z*vec2(25.,15.)+warp);
    float some=smoothstep(.46,.66,.55*lines.y+.45*worn.g),line=foot*22.,split=1.-smoothstep(.008,.030+line,cake.x),n=shard(z*vec2(41.,27.)+warp*2.+cake.y*9.),hair=(1.-smoothstep(.010,.034+line*2.,abs(n-.5)))*some;
    float gone=smoothstep(.0,.03+line,cake.x)*step(cake.y,.10+.55*some*burn)*step(.62,roll(ivec2(int(cake.y*9973.),who.x)));
    thick*=1.-mud*max(gone*.88*smoothstep(.35,.7,thick),max(split*mix(.22,.72,some),hair*.42)*smoothstep(.2,.6,thick));
   }
   // The heat at a rim burns the soot off again
   thick*=smoothstep(.2,1.,brink/(.018+.030*worn.g))*(1.-lip);pit=tail.y*smut;
   vec3 all_=filled(-v),soot=(filled(N)*.6+all_*.4+lamp*.25*sat(dot(N,sunDir)))*vec3(.034,.024,.017)*(.35+1.1*fine.r*lines.y),milk=(all_*.55+lamp*.10*pow(ahead,3.))*vec3(.56,.44,.30);
   frag=mix(frag,vec4(milk,.75),smut*(.05+.20*smoothstep(.40,.75,lines.x)+.16*burn*exp(-brink/.05)));frag=mix(frag,vec4(soot,.985),sat(thick));
   frag=mix(frag,vec4(all_*vec3(.62,.58,.52)+lamp*.12*sat(dot(N,sunDir)),.9),pit*.8);
  }
  if(lip>.02){
   // A bead of glass: a lens that turns the world round, and a mirror at its flanks
   float f1=.045+.955*pow(1.-sat(dot(N,v)),5.);vec3 r=reflect(-v,N),bent=around(refract(-v,N,.66),.06);
   float deep=lip*sat(1.6-1.1*abs(1.-brink/bead));vec3 rim=bent*mix(vec3(.80,.66,.48),vec3(.42,.27,.14),deep)*.75+around(r,.05)*(f1*1.5+.02)+lamp*(pow(sat(dot(r,sunDir)),90.)*2.4+.06*pow(ahead,6.));
   frag=mix(frag,vec4(rim,mix(.52,.86,deep)),smoothstep(.02,.40,lip));
  }
  if(band>.004){
   // It is a mirror that stands in the pane, with ripples from when it ran
   vec3 m=normalize(bx*dot(ux,side)+by*dot(uy,side));float way=dot(seam.xy,vec2(-side.y,side.x)),wave=shard(vec2(way*70.,deep_*1.3+way*9.)),fan=shard(vec2(way*300.,deep_*2.+7.));
   vec3 see=normalize(reflect(-v,normalize(m+N*(wave-.5)*.5+cross(m,N)*(fan-.5)*.25)));
   // Most of it is clear. It flashes where a ripple turns it toward something brighter than the rest.
   vec3 in_=around(see,.06);float mean=dot(filled(v)+filled(-v),vec3(.17))+.002,flash=smoothstep(.75,1.7,dot(in_,vec3(.33))/mean*(.25+1.5*wave*wave))*(.45+.55*fan);
   frag=mix(frag,vec4(in_*vec3(.84,.97,.95)*mix(.25,1.5,flash)+lamp*(pow(sat(dot(see,sunDir)),24.)*1.6+.05*pow(ahead,4.)),.80),band*mix(.12,.85,flash)*(1.-.35*deep_)*(1.-.6*smut));
  }
  // On either side of a crack the pane mirrors a little of everything, every splinter from elsewhere
  if(veil>.004){frag=mix(frag,vec4(mirrored(reflect(-v,N))*.9,.7),sat(veil)*.20*(1.-smut));veil=0.;}
  // Beside a crack the pane mirrors a little of everything, on every splinter from elsewhere
  if(veil>.004)frag=mix(frag,vec4(around(reflect(-v,N),.12)*.9,.7),sat(veil)*.20*(1.-smut));
  // A crack gathers light from all sides and lets little through
  if(crack>.004){
   vec3 edge=around(refract(-v,N,.66),.5)*.55+filled(v)*.35+lamp*(.10+1.3*pow(ahead,18.)+.35*pow(sat(dot(reflect(-v,normalize(N+crease2(seam.xy)*.9)),sunDir)),12.));
   float lit=max(smoothstep(.52,.86,shard(seam.xy*vec2(23.,19.)+5.)*.75+.35*shard(seam.xy*131.)),.75*dust_);
   frag=mix(frag,vec4(edge*vec3(.86,1.,.97)*mix(.12,1.35,lit),.85),sat(crack*1.15)*(1.-.6*smut)*mix(.80,1.,lit));
  }
  // It takes light away as well. From half on the picture counts as craft and does not smear with what runs by outside.
  frag.a=max(frag.a,.52*smoothstep(.08,.30,crack));
  if(cond.x>600.){vec4 pull=texelFetch(bits,ivec2(8,who.x),0);float e=seam.z,heat=(pull.w+dot(pull.xyz,local))*(1.+.45*(textureLod(wear,seam.xy/2.7+.2,level(ux,uy)-1.43).g-.55)+.10*exp(-max(e,0.)/.05)+.05*crack+.10*lip);vec3 e3=ember(heat);frag.rgb+=e3*min(1.,2.5/max(e3.r,.01))*(.003+.030*pow(1.-nv,4.)+.16*crack+.030*smut*pow(sat(worn.g*1.35-.30),3.)+.10*lip*lip*(.35+1.1*fine.g));frag.a=max(frag.a,.12*smoothstep(1300.,2300.,heat));}
  int row=textureSize(bits,0).y-2;vec4 list=texelFetch(bits,ivec2(9,who.x),0);
  for(int k=0;k<4;k++){int j=int(list[k]);if(j<0)break;vec4 L=texelFetch(bits,ivec2(j,row),0),t=texelFetch(bits,ivec2(j,row+1),0);vec3 d=L.xyz-here;frag.rgb+=t.rgb*(.004+.10*crack+.012*dust)/(L.w+dot(d,d));}
 }
 frag=vec4(min(max(frag.rgb,vec3(0.)),vec3(60.)),sat(frag.a));`],
 ['// Rays from a hit','vec3 crease2(vec2 p){return vec3(shard(p*63.),shard(p*63.+3.),shard(p*63.+7.))-.5;}\n// Rays from a hit'],
]);

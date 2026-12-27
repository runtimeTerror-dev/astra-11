// The passes that raise the sea on the card, and the functions with which anybody reads it. Text only.
//
// Four squares of waves, each about five times finer than the last, are summed anew in every frame by a transform. They lie two by
// two in one picture while they are made. What comes out is one stack of twelve layers with mips:
//   0..3  move    metres sideways, height, metres sideways, J (how much of its room the water keeps: 1 at rest, 0 where it folds)
//   4..7  lean    slope east and north, their squares, all times J
//   8..11 froth   how hard the water was folded here lately and some time ago, J, slope east times north times J
// Everything lies where the water was at rest, so foam stays on the water that carries it while the waves pass under it. The
// slopes are those of the sea as it stands. They are weighed by J, so that a mean over a wide pixel is a mean over the sea.
import {SPAN,PATCH} from './rings.js';
import {GRAV,GRID,LAP,SQUARES,WINDTO} from './spectrum.js';

const f=(x,n=4)=>x.toFixed(n),N=GRID;
// How far the water runs together under a crest, for each square, and how far a crest runs ahead of its foot. In nature the first is 1.
export const CHOP=[1.1,1.25,1.3,1.1],AHEAD=[.10,.26,.24,0.];
export const rollText=`
layout(location=1) out vec4 more;uniform sampler2D seed,gale;uniform vec4 side;uniform vec2 lap;uniform float storm; // the clock as a share of its lap, coarse and fine; how much of the other sea there is
vec2 mul(vec2 a,vec2 b){return vec2(a.x*b.x-a.y*b.y,a.x*b.y+a.y*b.x);}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy),c=p&${N-1};vec4 a=texelFetch(seed,p,0);if(storm>0.)a=mix(a,texelFetch(gale,p,0),storm);
 frag=more=vec4(0.);if(a==vec4(0.))return;
 vec2 n=vec2(c)-vec2(greaterThanEqual(c,ivec2(${N/2})))*${N}.,K=n*6.283185307/side[p.x/${N}+2*(p.y/${N})];
 float k=max(length(K),1.e-6),m=max(1.,round(sqrt(${GRAV}*k)*${f(LAP/2/Math.PI,6)})),t=6.283185307*fract(fract(m*lap.x)+m*lap.y);
 vec2 e=vec2(cos(t),-sin(t)),h=mul(a.xy,e)+mul(a.zw,vec2(e.x,-e.y)),i=vec2(-h.y,h.x);
 vec2 Dx=i*K.x/k,Dz=i*K.y/k,sx=i*K.x,sz=i*K.y,xx=-h*K.x*K.x/k,zz=-h*K.y*K.y/k,xz=-h*K.x*K.y/k;
 // Two pictures of real numbers ride in one of complex ones.
 frag=vec4(Dx+vec2(-Dz.y,Dz.x),h+vec2(-xz.y,xz.x));more=vec4(sx+vec2(-sz.y,sz.x),xx+vec2(-zz.y,zz.x));
}`;
// The transform, four at a time: four passes one way, four the other. Each place looks up the four it is made of.
export const turnText=`
layout(location=1) out vec4 more;uniform sampler2D a,b;uniform vec4 step_; // how far it has come, down the columns or along the rows
vec4 turn(vec4 v,float c,float s){return vec4(v.x*c-v.y*s,v.x*s+v.y*c,v.z*c-v.w*s,v.z*s+v.w*c);}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy),c=p&${N-1},o=p-c;bool down=step_.y>.5;
 int i=down?c.y:c.x,n=int(step_.x),j=(i/(4*n))*n+(i&(n-1));float f=6.283185307*float(i&(4*n-1))/float(4*n);
 vec4 A=vec4(0.),B=vec4(0.);
 for(int q=0;q<4;q++){int s=j+q*${N/4};ivec2 t=o+(down?ivec2(c.x,s):ivec2(s,c.y));float x=f*float(q),k=cos(x),l=sin(x);A+=turn(texelFetch(a,t,0),k,l);B+=turn(texelFetch(b,t,0),k,l);}
 frag=A;more=B;
}`;
const standText=`
uniform sampler2D a,b;uniform vec4 tall; // mean height of each square, metres
const vec4 CHOP=vec4(${CHOP.map(x=>f(x)).join()}),AHEAD=vec4(${AHEAD.map(x=>f(x)).join()});
const vec2 LEE=vec2(${f(Math.sin(WINDTO),5)},${f(Math.cos(WINDTO),5)});
// One place of one square. Water runs together under the crests and apart in the troughs, which makes the ones narrow and the others
// wide. And the higher it stands, the farther the wind has pushed it on: the front of a wave is steeper than its back.
void stand(int l,out vec4 move,out vec4 lean,out float J,out float xz){
 ivec2 o=ivec2(gl_FragCoord.xy)+ivec2(l&1,l>>1)*${N};vec4 u=texelFetch(a,o,0),v=texelFetch(b,o,0);
 float x=max(0.,u.z/tall[l]),c=CHOP[l],up=AHEAD[l]*tall[l]*x*x/(1.+.12*x),go=AHEAD[l]*(2.*x+.12*x*x)/((1.+.12*x)*(1.+.12*x));
 vec2 X=vec2(1.+c*v.z,c*u.w)+LEE.x*go*v.xy,Z=vec2(c*u.w,1.+c*v.w)+LEE.y*go*v.xy; // how far east and north a step to the east and to the north leads
 J=X.x*Z.y-X.y*Z.x;float k=1./max(J,.16);vec2 s=vec2(v.x*Z.y-v.y*Z.x,v.y*X.x-v.x*X.y)*k;
 // A face steeper than about sixty degrees would break.
 s*=min(1.,1.7/max(1.e-4,length(s)));
 move=vec4(c*u.x+LEE.x*up,u.z,c*u.y+LEE.y*up,J);float w=clamp(J,.06,3.);lean=vec4(s,s*s)*w;xz=s.x*s.y*w;
}`;
export const moveText=`
layout(location=1) out vec4 m1;layout(location=2) out vec4 m2;layout(location=3) out vec4 m3;
${standText}
void main(){vec4 l;float J,x;stand(0,frag,l,J,x);stand(1,m1,l,J,x);stand(2,m2,l,J,x);stand(3,m3,l,J,x);}`;
// Foam: how hard the water was folded, and how long that lasts. Fresh foam is thick and gone in seconds, the lace it leaves lies on
// the water for longer and spreads a little.
export const leanText=`
layout(location=1) out vec4 l1;layout(location=2) out vec4 l2;layout(location=3) out vec4 l3;
layout(location=4) out vec4 f0;layout(location=5) out vec4 f1;layout(location=6) out vec4 f2;layout(location=7) out vec4 f3;
uniform sampler2DArray was;uniform vec2 fade; // what is left of fresh foam and of old after this frame
${standText}
vec4 froth(int l,float J,float xz){
 vec3 at_=vec3(uv,float(8+l));float old=mix(textureLod(was,at_,0.).y,textureLod(was,at_,1.5).y,.04),fold=max(0.,1.-J);
 return vec4(max(fold,textureLod(was,at_,0.).x*fade.x),max(fold,old*fade.y),clamp(J,.06,3.),xz);
}
void main(){vec4 m;float J,x;stand(0,m,frag,J,x);f0=froth(0,J,x);stand(1,m,l1,J,x);f1=froth(1,J,x);stand(2,m,l2,J,x);f2=froth(2,J,x);stand(3,m,l3,J,x);f3=froth(3,J,x);}`;
// Mips of the stack, several layers at a time. from: the first of them, and the level that is read.
export const halveText=n=>`
${Array.from({length:n-1},(_,i)=>`layout(location=${i+1}) out vec4 o${i+1};`).join('')}
uniform sampler2DArray src;uniform vec2 from;
vec4 mean(float l){ivec3 p=ivec3(ivec2(gl_FragCoord.xy)*2,int(from.x+l));int m=int(from.y);return .25*(texelFetch(src,p,m)+texelFetch(src,p+ivec3(1,0,0),m)+texelFetch(src,p+ivec3(0,1,0),m)+texelFetch(src,p+ivec3(1,1,0),m));}
void main(){frag=mean(0.);${Array.from({length:n-1},(_,i)=>`o${i+1}=mean(${i+1}.);`).join('')}}`;

// ---- What a reader needs. q is metres on the chart from the eye.
// Over a few kilometres one square would be seen to repeat. Pieces of it are laid over the sea three deep, each from another part of
// it, and where one ends the next takes over. Their places are worked out in doubles off the card (raft, raftId).
export const seaReach=`
uniform sampler2DArray waves;uniform vec4 raft[4];uniform ivec2 raftId[4];
// Four, and the compiler cannot know it. Loops up to it stay loops. Unrolled, a program of the sea takes ten seconds to build.
#define SEAFOUR (4+min(0,int(eye.w)))
const float SIDE[4]=float[4](${SQUARES.map(x=>f(x,3)).join()});
vec2 seaToss(ivec2 c,int l){
 uint n=uint(c.x&65535)*1597334677u^uint(c.y&65535)*3812015801u^uint(l)*2654435769u;
 n^=n>>15;n*=2246822519u;n^=n>>13;n*=3266489917u;n^=n>>16;return vec2(n&4095u,(n>>12)&4095u)/4096.;
}
// The three pieces that lie here: where in the square each is read, and its share. The shares are chosen so that the sea keeps its force.
void seaPieces(vec2 q,int l,out vec2 at_[3],out vec3 w){
 float L=SIDE[l];vec4 o=raft[l];vec2 u=o.xy+q/L,s=o.zw+vec2(q.x-.57735027*q.y,1.15470054*q.y)/(L*${f(PATCH,3)}),i=floor(s),f=s-i;ivec2 c=ivec2(i)+raftId[l];
 bool far=f.x+f.y>1.;w=far?vec3(f.x+f.y-1.,1.-f.x,1.-f.y):vec3(1.-f.x-f.y,f.y,f.x);
 // One piece rules over most of its ground. Everywhere mixed, the waves would lose their edge. What has next to no share gets none: half
 // of all places need one piece only.
 w*=w;w*=w;w=max(vec3(0.),w-.10*max(w.x,max(w.y,w.z)));w*=inversesqrt(dot(w,w));
 at_[0]=u+seaToss(c+(far?ivec2(1):ivec2(0)),l);at_[1]=u+seaToss(c+ivec2(0,1),l);at_[2]=u+seaToss(c+ivec2(1,0),l);
}
`;
// Metres sideways and up from where the water rests. cell: the width of what asks, waves shorter than some of it are left out.
export const seaMove=`
uniform float seaRise; // 1, and less the farther up one is, till the water lies level
vec3 seaShift(vec2 q,float cell,vec4 force){
 vec3 D=vec3(0.);if(seaRise<=0.)return D;
 for(int l=0;l<SEAFOUR-1;l++){
  float e=log2(cell*${N}./SIDE[l])+.35;if(e>7.||force[l]<.004)continue;
  e=max(0.,e);vec2 u[3];vec3 w;seaPieces(q,l,u,w);float k=float(l);
  vec3 sum=w.x>0.?w.x*textureLod(waves,vec3(u[0],k),e).xyz:vec3(0.);if(w.y>0.)sum+=w.y*textureLod(waves,vec3(u[1],k),e).xyz;if(w.z>0.)sum+=w.z*textureLod(waves,vec3(u[2],k),e).xyz;
  D+=sum*force[l]*vec3(1./max(1.,.55+.45*force[l]),1.,1./max(1.,.55+.45*force[l]));
 }
 seaPushed(q,cell,D);return D*seaRise;
}
`;

// ---- The mesh. After flightCommon. force: how much of each square stands at a place, from whoever knows the weather there.
export const seaVertex=force=>`
layout(location=0) in vec4 node; // corner of the block from the eye, size of a cell, level
uniform vec2 slide;              // where a ring gives way to the next, in cells
out vec3 rel,way;
${force}${seaReach}${seaMove}
void main(){
 ivec2 ij=ivec2(gl_VertexID%${SPAN+1},gl_VertexID/${SPAN+1}),odd=ij&1;
 float s=node.z;vec2 p=node.xy+vec2(ij)*s;
 float k=sat((max(abs(p.x),abs(p.y))/s-slide.x)/slide.y);p-=vec2(odd)*s*k;
 vec3 D=seaShift(p,s*(1.+k),seaForce(p));
 way=D;rel=bent(vec3(p.x+D.x,D.y-eye.y,p.y+D.z));gl_Position=onScreen(rel);
}`;
export const seaFragment=`
in vec3 rel,way;layout(location=0) out vec4 frag;
void main(){frag=vec4(length(rel),way.x,way.z,way.y+1000.);}`;

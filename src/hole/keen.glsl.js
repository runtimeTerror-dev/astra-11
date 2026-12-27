// The gas for every pixel. The march of close.glsl.js follows only some rays, since the bend of light changes little from one to the
// next. Of each it hands on the layers that it meets first, front to back: where on the gas, how late, how far. Here the
// place is found between the rays for this very pixel, and the layer is painted there with all of its threads. Nothing of it has
// to be gathered over time, so it stays as sharp in motion as at rest. What lies deeper comes from the march, seen through the gaps.
import {closeRules,eyeGlow} from './close.glsl.js';
import {gasFlare,gasShape,KEPT} from './paint.glsl.js';

const four=f=>[0,1,2,3].map(f).join('');
// How each layer that a ray has met goes on to the rays beside it, once for all pixels around: how its place on the gas, and how far the threads
// have drifted there, change from ray to ray, across and up. From the rays on both sides, at its rim from the one that has met it as well.
export const LEAN=Array.from({length:KEPT},(_,i)=>(i?`layout(location=${i}) out `:'')+'highp uvec4 lean'+i).join(';');
export const closeLean=`
uniform highp usampler2DArray kept;uniform vec4 frame,lattice;uniform vec2 raysAt; // size of the picture, the angle of a pixel, and how much of kept is in use
const uint NONE=255u;const vec2 TURN=vec2(6.2831853,1.);
vec4 placeOf(uvec4 h){vec2 d=.5*unpackSnorm2x16(h.z);return vec4(uintBitsToFloat(h.xy)-d,d);}
// From a ray to the same layer in the one beside it. i: where in the list it was there. Among the waves of the far rim the lists of two rays differ by up
// to four places: looked for in the next one only, a layer that all had met was alone in each, and stood there as strings of beads and little rings.
bool stepTo(ivec2 p,uvec4 a,int i,out vec4 by){
 bool met=false,in_=p==clamp(p,ivec2(0),ivec2(raysAt)-1);by=vec4(0.);
 for(int k=0;k<9&&in_&&!met;k++){
  int j=(k&1)==1?i+(k+1)/2:i-k/2;uvec4 h=j<0||j>=${KEPT}?uvec4(0u):texelFetch(kept,ivec3(p,j),0);
  if(((h.w^a.w)&NONE)==0u){
   vec4 d=placeOf(h)-placeOf(a);d.x-=floor(d.x+.5);if(((h.w^a.w)&1024u)!=0u)d.zw=vec2(0.);
   // A crest and the wave behind it have the same name.
   if(abs(float(h.w>>19u&31u)-float(a.w>>19u&31u))<=9.3||length(d.xy*TURN)<=.02){by=d;met=true;}
  }
 }
 return met;
}
// How it goes on along a line of rays. n: how many of the two beside it have met it.
vec4 along(ivec2 p,ivec2 d,uvec4 h,int i,out float n){vec4 a,b;bool A=stepTo(p-d,h,i,a),B=stepTo(p+d,h,i,b);n=float(A)+float(B);return (b-a)/max(n,1.);}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec2 cell=frame.xy/raysAt;uvec4 o[${KEPT}];for(int i=0;i<${KEPT};i++)o[i]=uvec4(0u);
 // Where none of the rays beside it has met a layer there is only a guess: as the last one goes on, or the first one that is known.
 vec4 X=vec4(0.),Y=X;vec2 known=vec2(0.);
 for(int i=0;i<${KEPT};i++){
  uvec4 h=texelFetch(kept,ivec3(p,i),0);if((h.w&NONE)==0u)break;
  float x_,y_;vec4 x=along(p,ivec2(1,0),h,i,x_),y=along(p,ivec2(0,1),h,i,y_);if(known.x==0.&&x_>0.){X=x;known.x=1.;}if(known.y==0.&&y_>0.){Y=y;known.y=1.;}if(known.x*known.y>0.)break;
 }
 for(int i=0;i<${KEPT};i++){
  uvec4 h=texelFetch(kept,ivec3(p,i),0);if((h.w&NONE)==0u)break;
  float x_,y_;vec4 x=along(p,ivec2(1,0),h,i,x_),y=along(p,ivec2(0,1),h,i,y_);
  // A guess is drawn twice as soft, or it would show as bars (third number 250). Much softer, and each ray that has met a layer alone stood there as a
  // bead of one colour, a string of them along the rim of a strand. Where not even a guess is known up and down, the threads are drawn out by the
  // way from here to where the sheet falls away behind its own horizon, and the place is not followed by that (230).
  if(x_>0.)X=x;else x=vec4(2.*X.xy,250.,0.);
  if(y_>0.)Y=y;else{
   vec2 f=x.xy*TURN/cell.x,g=Y.xy*TURN/cell.y;float has_=length(g),reach_=x_>0.?.1*length(f)/lattice.z:0.;
   bool none=has_<1.e-7;g=none?vec2(-f.y,f.x)*(reach_/max(length(f),1.e-9)):2.*g;y=vec4(g*cell.y/TURN,none?230.:250.,0.);
  }
  x.xy=clamp(x.xy,-250.,250.);y.xy=clamp(y.xy,-250.,250.);o[i]=uvec4(packHalf2x16(256.*x.xy),packHalf2x16(256.*x.zw),packHalf2x16(256.*y.xy),packHalf2x16(256.*y.zw));
 }
 ${Array.from({length:KEPT},(_,i)=>`lean${i}=o[${i}];`).join('')}
}`;
export const closeKeen=()=>closeRules()+gasShape+gasFlare+eyeGlow+`
uniform highp usampler2DArray kept;   // for each ray and layer what paint.glsl.js says at gasKept
uniform highp usampler2DArray lean;   // and how that goes on to the rays beside it: closeLean
uniform vec2 raysAt;                  // how much of both is in use
uniform highp sampler2D rest;         // all else, gathered
uniform vec4 lattice; // offset of the rays in pixels of the trace
const uint NONE=255u;
// A layer of one set of maps with its threads, and in plain what it covers without them. at: turns and log radius, and how far the threads have
// drifted. da, db: how that changes from pixel to pixel. known: the drift is that of this set.
vec3 layer(float j,vec4 at,float rate,float way,float set,vec4 da,vec4 db,bool known,out float plain){
 float L=at.y,age=set<.5?gasSets.x:gasSets.y,x=fract(at.x-age*rate);vec2 shear=vec2(1.5*gasTau*age*rate/(1.+gasHole.x*.30652*exp(-1.5*L)),0.),a=da.xy+shear*da.y,b=db.xy+shear*db.y,e=vec2(1./gasTau,gasSpan.y),pull;
 // One call of the cloth for both cases, and in main one of this for whichever set stands alone: each more is a second of Direct3D's time.
 vec2 q=vec2(x,L),qa=a,qb=b;if(known){q+=at.zw;qa+=da.zw;qb+=db.zw;}else{mat2 s;q+=gasDrifted(x,L,set,s);qa+=s*a;qb+=s*b;}
 vec3 f=gasWoven(j,q,set,qa,qb,pull);
 // Drawn large, the cells of a map show. The eddies of the threads carry them as well. Where they are many pixels long but not high they
 // would stand there as rows of soft dots, so they are drawn out along the way of the gas.
 a*=e;b*=e;pull*=.4*(1.-smoothstep(.02,.2,4.1943e6*max(dot(a,a),dot(b,b))));
 float wide=max(abs(a.x),abs(b.x)),long_=.00195*(1.-smoothstep(5.e-5,2.4e-4,wide));if(abs(a.x)>=abs(b.x))a.x=(a.x<0.?-1.:1.)*max(wide,long_);else b.x=(b.x<0.?-1.:1.)*max(wide,long_);
 vec2 m=gasMapOf(j,x+pull.x,way,set);vec3 c=gasTake(textureGrad(gasSheets,vec3(m.x,(L+pull.y-gasSpan.x)*gasSpan.y,m.y),a,b).rgb);plain=c.z;
 return vec3(c.x*f.x,c.y*f.z,c.z*f.y);
}
void main(){
 vec4 back=textureLod(rest,uv,0.);frag=back;
 vec2 xy=eyeAim(uv);if(eyeDark)return;
 {float b=max(1.e-5,length(xy)),sn=sin(cam.x),a=rotationA;axial=xy.x*cos(cam.x);B2=b*b-sq(a*sn);carter=sq(xy.y)+(sq(xy.x)-a*a)*sn*sn;C=carter+sq(axial-a);}
 float seen=1./eyeE;ivec2 size=ivec2(raysAt);vec2 p=uv*vec2(size)-lattice.xy-.5,cell=frame.xy/vec2(size);ivec2 m=clamp(ivec2(floor(p)),ivec2(0),size-2);vec2 g=p-vec2(m),f=clamp(g,0.,1.); // at the border of the picture it goes on from the last two rays
 // Of the four rays around: where each stands in its list, and what it has there.
 int n[4];uvec4 h[4];${four(k=>`n[${k}]=0;h[${k}]=texelFetch(kept,ivec3(m+ivec2(${k&1},${k>>1}),0),0);`)}
 const vec4 TURN=vec4(gasTau,1.,gasTau,1.);vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
 vec3 sum=vec3(0.);vec4 open=vec4(1.),plain=vec4(1.),shown=vec4(1.),meant=vec4(1.); // for each of the four rays: what gets through all layers so far, and in plain. The same for what all else can lose by them
 for(int i=0;i<${4*KEPT};i++){
  // The next layer that any of the four has met. The lists of all of them are in the same order. Far out, where they lie a wide way apart on
  // the gas, hardly any is in two of them, and what is left over here would be missing as black dashes.
  uvec4 all4=uvec4(h[0].w,h[1].w,h[2].w,h[3].w),id=all4&NONE;id+=NONE*uvec4(equal(id,uvec4(0u)));uint first=min(min(id.x,id.y),min(id.z,id.w));if(first==NONE)break;
  bvec4 has=equal(id,uvec4(first));vec4 shows=vec4(all4>>19u&31u)/31.*vec4(has),W=w*(shows+.001)*vec4(has);
  // The one that has it and counts most. It must have it even where its weight is nought (a pixel right on the line between two rays): measured by a ray
  // that has not met it, all the others would be turned away, no list would go on, and whatever lies behind would stay black. So each turn of the
  // loop takes at least one layer off a list, and it ends with them.
  int one=has.x?0:has.y?1:has.z?2:3;if(W.y>W[one])one=1;if(W.z>W[one])one=2;if(W.w>W[one])one=3;
  uvec4 best=one<1?h[0]:one<2?h[1]:one<3?h[2]:h[3];vec2 p0=uintBitsToFloat(best.xy)-.5*unpackSnorm2x16(best.z),off=vec2(0.),wx=off,wy=off;float s0=float(best.w>>19u&31u)/31.;
  // Each of them tells where on the gas this pixel looks, by its own place (turns and log radius, and how far the threads have drifted) and by how
  // that goes on from there. Half of the way the mean of all is followed: together that is right even where the picture bends between them.
  vec4 v=vec4(0.),ax=v,ay=v,q=v;float all=0.,out_=0.,late=0.,mine=0.;
  ${four(k=>`if(id[${k}]==first){
   uvec4 a=h[${k}];ivec2 at=m+ivec2(${k&1},${k>>1});vec2 d=.5*unpackSnorm2x16(a.z);vec4 V=vec4(uintBitsToFloat(a.xy)-d-p0,d);V.x-=floor(V.x+.5);
   // Where a wave ends one ray meets its crest and the next one the wave behind, both by the same name. These are two layers, and each has its turn.
   if(abs(shows[${k}]-s0)>.3&&length(V.xy*vec2(gasTau,1.))>.02)shows[${k}]=0.;
   else{
    float e=w[${k}]*shows[${k}];
    if(e>0.){
     uvec4 s=texelFetch(lean,ivec3(at,n[${k}]),0);vec4 X=vec4(unpackHalf2x16(s.x),unpackHalf2x16(s.y))/256.,Y=vec4(unpackHalf2x16(s.z),unpackHalf2x16(s.w))/256.;vec2 o=g-vec2(${k&1}.,${k>>1}.);
     wx+=e*X.xy;wy+=e*Y.xy;if(X.z>200.)X=vec4(.5*X.xy,0.,0.);if(Y.z>200.)Y=vec4(Y.z>240.?.5*Y.xy:vec2(0.),0.,0.);v+=e*(V+.5*(o.x*X+o.y*Y));ax+=e*X;ay+=e*Y;off+=e*o;
     q[${k}]=sq(float(a.w>>11u&255u)/255.);out_+=e*q[${k}]*(1.-2.*float(a.w>>9u&1u));late+=e*float(a.w>>24u);mine+=e*float(a.w>>10u&1u);all+=e;
    }
    n[${k}]++;h[${k}]=n[${k}]<${KEPT}?texelFetch(kept,ivec3(at,n[${k}]),0):uvec4(0u);
   }
  }`)}
  if(all<.004)continue;
  v=(v+.5*(ax*off.x+ay*off.y)/all)/all;v.xy+=p0;W=w*shows;float reach=dot(W,q)/all;late/=17.*all;mine/=all;
  // How far the threads have drifted changes little from ray to ray only where those lie close together on the gas.
  if(max(max(abs(wx.x),abs(wy.x)),.3*max(abs(wx.y),abs(wy.y)))>.001*all)mine=.5;
  vec4 da=vec4(wx,ax.zw)*TURN/(all*cell.x),db=vec4(wy,ay.zw)*TURN/(all*cell.y);
  v.y=max(v.y,gasSpan.x+.02);int code=int(first)-1;bool back_=(code&16)!=0;float side=(best.w&256u)!=0u?-1.:1.,serial=float(code&15),j=side*(back_?7.-serial:serial),way=back_?-side:side,L=v.y,r=1.27*exp(L),rate=gasRate(L);
  float bare,set=gasShare(v.x-gasSets.xy*rate,L);vec3 c;
  bool second=set>=1.;c=layer(j,v,rate,way,second?1.:0.,da,db,second?mine>=1.:mine<=0.,bare);
  if(set>0.&&!second){float bare2;vec3 d=layer(j,v,rate,way,1.,da,db,mine>=1.,bare2);c=gasMixed(c,d,set);bare=mix(bare,bare2,set);}
  if(gasFlares(r))gasLit(c,j,v.x-late*rate,L,late);
  // Right at the eye a sheet fades, so that it does not flip from below to above. Within the still limit there is light without energy. It ends softly.
  // What it covers and what it shines fade together, and there by what is left of it: it is so dense that a thirtieth of it would still hide all.
  c.xz*=smoothstep(0.,2.5e-6,r*sqrt(max(dot(da.xy,da.xy),dot(db.xy,db.xy))));
  float soft=mix(1.,smoothstep(0.,.2,eyeE),smoothstep(2.2*massBH,1.9*massBH,r)),g=shiftAt(1./r,out_<0.?-1.:1.),T=max(c.y,1000.),shut=exp(-min(c.z,30.)),lost=soft*(c.z<.001?c.z:1.-shut);
  sum+=dot(W,open)*min(1.,reach)*lost/max(c.z,1.e-9)*c.x*gasWarm(g*eyeWhite(seen)*T)*sq(g*g)*eyeGlow(g*T,seen);
  vec4 cover=shows*lost,less=shows*soft*(1.-exp(-min(bare,30.)));open*=1.-cover;plain*=1.-less;shown*=1.-cover*q;meant*=1.-less*q;if(dot(w,open)<.006)break;
 }
 // Through its gaps more is seen of what lies behind than the march has counted on, and less through its knots. Of all else only that
 // share can lie behind a layer that the rest before it lets through: without that a knot deep in the haze was a dark dash on it.
 float bared=dot(w,meant),through=clamp(dot(w,shown)/max(bared,1.e-4),0.,6.);
 frag=vec4(min(sum+back.rgb*mix(1.,through,smoothstep(.02,.2,bared)),vec3(3.e4)),clamp(back.a*clamp(dot(w,open)/max(dot(w,plain),1.e-4),0.,6.),0.,1.));
}`;

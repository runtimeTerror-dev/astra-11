// The shaders of the grains: how they are born, how they move, how they look.
import {craftCommon} from '../craft/skin.glsl.js';
import {lampShape,LAMPS} from './lamps.js';
import {DEPTHS,flightCommon,flightHead} from './shared.glsl.js';
import {meshProgram} from './programs.js';
import {seaRest} from '../sea/waves.glsl.js';
import {airFlow} from '../world/winds.js';
import {GRAINS,kindList} from './kinds.js';

const grainHead=`
const int GRAINS=${GRAINS};
uniform vec4 kindA[${kindList.length}],kindB[${kindList.length}],kindC[${kindList.length}]; // fall, drag, rise, cool; bounce, grow, ground, look; what water takes, how wet and white, -, -
uvec3 stir(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 luck(uint a,uint b,uint c){return vec3(stir(uvec3(a,b,c))>>8u)/16777216.;}
`;
// The ground under a place, q: chart offset from the eye. Its height, below the sea too, and what lies there: melt, folds, ash, ice.
const underfoot=`
uniform sampler2DArray height,soil;uniform vec4 tiles[11],landAt;uniform vec3 anchorAt; // anchor from the eye, height as it is
int layerOf(vec2 q){return int(floor(clamp(max(1.,log2(max(1.,max(abs(q.x),abs(q.y)))/landAt.w)+1.),landAt.x,landAt.y)+.5));}
float groundOf(vec2 q){int l=layerOf(q)%11;vec4 t=tiles[l];return textureLod(height,vec3(t.xy+q*t.z,float(l)),0.).r;}
vec4 soilOf(vec2 q){int l=layerOf(q)%11;vec4 t=tiles[l];return textureLod(soil,vec3(t.xy+q*t.z,float(l)),0.);}
`;
// Boxes of grains in the state textures. Each box carries the number of the batch it belongs to.
const boxVertex=`
layout(location=0) in vec4 box;layout(location=1) in float of;flat out int batch;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);batch=int(of);gl_Position=vec4(mix(box.xy,box.zw,c)/${GRAINS}.*2.-1.,0.,1.);}`;
// The birth of a batch: where, how fast, how warm. Spread evenly over the way its source went since the last frame.
const bornFragment=grainHead+seaRest+underfoot+`
flat in int batch;uniform sampler2D orders;uniform float tick_;
layout(location=0) out vec4 place;layout(location=1) out vec4 speed;layout(location=2) out vec4 kind;layout(location=3) out vec4 tint;
vec4 O(int i){return texelFetch(orders,ivec2(i,batch),0);}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);vec4 a=O(0),b=O(1),s=O(2),w=O(3),e=O(4),l=O(5),h=O(6),z=O(7),n=O(8),k=O(9);
 int size=int(z.y),i=(c.x+(c.y-int(z.w))*GRAINS-int(z.x)+size)%size;
 uint id=uint(c.x+c.y*GRAINS),t=uint(tick_);vec3 r=luck(id,t,1u),q=luck(id,t,2u),u=luck(id,t,3u);
 // a.w of them this frame, b.w seconds long.
 float f=(float(i)+r.x)/a.w,back=f*b.w;
 vec3 ball=normalize(vec3(q.xy*2.-1.,u.x*2.-1.)+1.e-4),way=normalize(w.xyz+1.e-6);
 // An even spread over a cap of the ball round the way: w.w 0 is a beam, 1 half of the ball, 2 all of it.
 float up=1.-q.x*w.w,round_=6.2831853*q.y,side=sqrt(max(0.,1.-up*up));
 vec3 x=normalize(abs(way.y)<.9?cross(way,vec3(0.,1.,0.)):cross(way,vec3(1.,0.,0.))),y=cross(way,x),d=way*up+(x*cos(round_)+y*sin(round_))*side;
 vec3 N=normalize(n.xyz+1.e-6),X=normalize(abs(N.y)<.9?cross(N,vec3(0.,1.,0.)):cross(N,vec3(1.,0.,0.))),Y=cross(N,X);
 vec3 at=mix(a.xyz,b.xyz,f),out_=vec3(0.),own=vec3(1.);
 int shape=int(e.w);float R=e.z,up_=0.;
 if(shape==4){
  // Out of the ground: up to six places are tried, and what lies there decides.
  vec4 S=O(10),L=O(11);vec3 A=normalize(vec3(n.x,0.,n.z)+vec3(1.e-5,0.,0.)),B=vec3(-A.z,0.,A.x);float W=n.w>0.?n.w:R,G=0.,sea=0.;bool frozen=L.y<0.;vec4 m=vec4(0.);bool found=false;
  for(int j=0;j<6;j++){
   vec3 d3=luck(id,t,5u+uint(j));float p=6.2831853*d3.x,far=mix(sqrt(d3.y),.86+.14*d3.y,z.z);out_=A*cos(p)*far*R+B*sin(p)*far*W;
   vec2 on=(at+out_+anchorAt).xz;G=groundOf(on);m=soilOf(on);sea=seaHigh(on);float wet=abs(L.y);
   if(L.y>1.)wet=(L.y-1.)*smoothstep(.05,.40,sea-.25*(seaHigh(on+vec2(5.,0.))+seaHigh(on-vec2(5.,0.))+seaHigh(on+vec2(0.,5.))+seaHigh(on-vec2(0.,5.)))); // where a wave stands above the water round it
   if(d3.z<(G<=sea?wet:clamp(L.x+dot(S,m),0.,1.))){found=true;break;}
  }
  if(!found){place=speed=kind=tint=vec4(0.);return;}
  vec2 on=(at+out_+anchorAt).xz;vec3 N3=normalize(vec3(groundOf(on-vec2(.7,0.))-groundOf(on+vec2(.7,0.)),1.4,groundOf(on-vec2(0.,.7))-groundOf(on+vec2(0.,.7))));if(G<=sea)N3=vec3(0.,1.,0.);
  d=normalize(mix(way,normalize(out_+vec3(1.e-4)),w.w)+ball*.22);d=normalize(d-N3*(dot(d,N3)-.05));up_=L.w*(.35+.65*u.z);
  at.y=max(G,sea)-anchorAt.y+.03;out_.y=0.;
  // Dust is always lighter than what it comes from.
  own=G<=sea?(frozen?vec3(.72,.80,.90):vec3(.50,.57,.62)):mix(mix(vec3(.32,.275,.23),vec3(.25,.232,.215),m.b),vec3(.72,.80,.90),m.a);own=mix(vec3(1.),own,L.z);
 }
 if(shape==4){}
 else if(shape==0)out_=ball*R*pow(u.y,.3333);                                      // ball
 else if(shape==1){float p=6.2831853*u.y;out_=(X*cos(p)+Y*sin(p))*R*sqrt(u.z);}     // disk across n
 else if(shape==2){float p=6.2831853*u.y;out_=X*cos(p)+Y*sin(p);d=normalize(out_*w.w+N*(1.-w.w)*(.4+.6*q.x)+ball*.12);out_*=R*(.92+.16*u.z);} // ring, flying outward
 else out_=N*R*(u.y*2.-1.)+ball*n.w;                                               // rod along n, n.w thick
 float v=mix(e.x,e.y,shape==2?u.x:u.x*u.x);
 place=vec4(at+out_,mix(l.z,l.w,u.z));speed=vec4(s.xyz+d*v+vec3(0.,up_,0.)+ball*s.w,mix(h.x,h.y,q.z));
 // It has flown for a part of the frame already.
 int K=int(h.w);float drag=kindA[K].y;place.xyz+=speed.xyz*back;
 kind=vec4(mix(l.x,l.y,r.y*r.y),place.w,h.w,r.z);tint=vec4(k.rgb*own*(1.+(r.y-.5)*k.w),h.z);
}`;
// One step of all grains that are alive. The air carries them, their weight pulls, the ground stops them.
const moveFragment=()=>flightCommon+grainHead+airFlow+underfoot+`
flat in int batch;uniform sampler2D place0,speed0,kind0;
uniform vec4 step_; // step in seconds, shift of the anchor
layout(location=0) out vec4 place;layout(location=1) out vec4 speed;
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);place=texelFetch(place0,c,0);if(place.w<=0.){speed=vec4(0.);return;}
 speed=texelFetch(speed0,c,0);vec4 k=texelFetch(kind0,c,0);int K=int(k.z);vec4 A=kindA[K],B=kindB[K];float dt=step_.x;
 place.xyz+=step_.yzw;place.w-=dt;if(place.w<=0.||dot(place.xyz,place.xyz)>4.e8){place.w=0.;return;}
 vec3 q=place.xyz+anchorAt;float warm;vec3 wind=flowAt(vec3(q.x,q.y,q.z),k.w,warm);
 // Exact for a steady wind, however long the step. A bigger puff is held by more air.
 float drag=A.y*mix(1.,.75+.5*k.w,.8),hold=exp(-drag*dt),far=(1.-hold)/max(drag,1.e-3);vec3 pull=vec3(0.,A.z*(speed.w+warm)-A.x,0.),end=wind+pull/max(drag,1.e-3);
 vec3 v=end+(speed.xyz-end)*hold;place.xyz+=end*dt+(speed.xyz-end)*far;speed.xyz=v;speed.w*=exp(-A.w*dt);
 if(B.z>0.){
  float y=place.y+anchorAt.y,low=seaHigh(q.xz),g=max(low,groundOf(q.xz));bool sea=g<=low;
  // Far under it: at a steep wall the map of the ground is wider than the rock. It flies on, and rock that is really there hides it.
  if(y<g&&g-y<2.5+1.5*dt*length(speed.xyz)){
   // Water takes it, and so does melt.
   if(B.z<1.5||sea&&kindC[K].x>.5||!sea&&soilOf(q.xz).r>.6){place.w=0.;return;}
   vec3 n=normalize(vec3(groundOf(q.xz-vec2(.5,0.))-groundOf(q.xz+vec2(.5,0.)),1.,groundOf(q.xz-vec2(0.,.5))-groundOf(q.xz+vec2(0.,.5))));
   place.xyz+=n*((g-y)*n.y+.01);float into=dot(speed.xyz,n); // off a steep wall, not up along it
   if(B.z>3.5){speed.xyz-=n*min(0.,into);return;} // it slides over it
   if(B.z<2.5&&into<-.6){speed.xyz-=n*into*(1.+B.x);speed.xyz*=.55+.35*k.w;speed.w*=.8;}else if(into<.6){speed.xyz=vec3(0.);speed.w*=exp(-.8*dt);} // what flies out of it flies on
  }
 }
}`;
// How they look. Lights and flakes are drawn over the finished picture at its full size, each as the streak it leaves while
// the shutter is open, so they stay as crisp and as bright as they are. Puffs belong to the air and are drawn with the
// smoke, before the picture is gathered over time.
const grainSight=`
uniform sampler2D place0,speed0,kind0,tint0;uniform vec2 ring;uniform vec4 from,grainAir; // oldest of the living, room of its kind; row of the kind, its number, shutter as a part of the frame, seconds of a frame; light of the disk, open sky, fade, gain
uniform vec3 anchorAt;uniform mat4 beforeProj;uniform vec4 moved;
vec3 bentOld(vec3 q,float alt){float r=length(q.xz),a=r/RP,h=q.y+alt,s=a<.02?.5*a:sin(.5*a);return vec3(q.x,0.,q.z)*((1.+h/RP)*(a<.02?1.-a*a/6.:sin(a)/a))+vec3(0.,q.y-2.*(RP+h)*s*s,0.);}
// Glow of a body: 0 is dark, 1 white hot. Red comes first and stays longest.
vec3 glowOf(float h){h=sat(h);return vec3(1.,.13+.55*h,.015+.42*h*h)*h*h*(6.+58.*h*h);}
// Light on something small and rough that hangs in the air. ahead: how far it scatters forward.
vec3 airLight(vec3 rel,float ahead){float f=max(0.,dot(normalize(rel),sunDir));return lampLight()*grainAir.x*(.42+ahead*pow(f,mix(6.,14.,sat(ahead*.25))))+(heavens(vec3(0.,1.,0.),7.)*2.2+vec3(.05,.07,.11))*grainAir.y;}
`;
const streakVertex=grainHead+grainSight+`
out vec2 at;flat out vec4 tone;flat out vec2 long_;out float far;
void main(){
 int i=(gl_InstanceID+int(ring.x))%int(ring.y)+int(from.x)*GRAINS;ivec2 c=ivec2(i%GRAINS,i/GRAINS);gl_Position=vec4(2.,2.,2.,1.);at=vec2(0.);tone=vec4(0.);long_=vec2(0.);far=0.;
 vec4 p=texelFetch(place0,c,0);if(p.w<=0.)return;
 vec4 v=texelFetch(speed0,c,0),k=texelFetch(kind0,c,0),t=texelFetch(tint0,c,0);int K=int(from.y);vec3 q=p.xyz+anchorAt;
 if(mirror>.5)q.y=-q.y;
 vec3 rel=bent(vec3(q.x,q.y-eye.y,q.z));vec4 A=onScreen(rel);if(A.w<.25)return;
 vec3 vel=v.xyz;if(mirror>.5)vel.y=-vel.y;vec3 o=q-vel*from.w;vec4 B=beforeProj*vec4(bentOld(vec3(o.x+moved.x,o.y-moved.w,o.z+moved.z),moved.w),1.);
 vec2 a=A.xy/A.w,b=B.w>.05?B.xy/B.w:a;float wide=lens.z/lens.y; // height over width of a pixel's step
 vec2 r=(a-b)*from.z;r.x*=wide;float l=length(r),cap=.22;if(l>cap){r*=cap/l;l=cap;}
 float d=length(rel),old=1.-p.w/k.y,size=k.x,least=d*lens.x*.62,thin=min(1.,size/least);size=max(size,least);
 #ifndef FLAKE
 size=min(size,max(least,d*.0011)); // right before the lens a spark is still a line
 #endif
 float half_=2.*size/(A.w*lens.x)*lens.z; // half its width in the picture, whose height is 2
 vec2 way=l>1.e-6?r/l:vec2(0.,1.);l*=.5;
 float s=float(gl_VertexID&1)*2.-1.,u=float(gl_VertexID>>1)*2.-1.;at=vec2(s,u*(1.+l/half_))*1.9;long_=vec2(1.9*l/half_,K==0?.72:0.);
 vec2 e=-r*.5+way*u*(half_*1.9+l)+vec2(-way.y,way.x)*s*half_*1.9;e.x/=wide;
 gl_Position=vec4((a+e)*A.w,A.zw);far=d;
 vec4 air=airTo(rel,q.y);float born=min(1.,(k.y-p.w)*30.),gone=smoothstep(0.,.25,p.w/k.y);
 // The longer the way in one picture, the fainter each point of it.
 // One that is smaller than a pixel keeps more light than its size gives it: to the eye a glowing speck is a point, however small.
 float share=pow(thin,1.45)/(1.+.55*l/half_);
 vec3 hot=glowOf(v.w)*(K==1?.55+.45*sin(eye.w*(9.+14.*k.w)+40.*k.w):1.);
 if(from.y<-.5)hot=vec3(0.);
 vec3 light=vec3(0.);float cover=0.;
 #ifdef FLAKE
 light=t.rgb*(airLight(rel,3.4)+lampair(q-vec3(0.,eye.y,0.))*2.2)*(.55+.9*pow(abs(sin(eye.w*(4.+15.*k.w)+60.*k.w)),6.));cover=t.a*thin/(1.+.4*l/half_)*born*gone;
 tone=vec4((light*air.a+air.rgb)*cover+hot*share*air.a*born,cover);
 #else
 tone=vec4(hot*t.rgb*share*air.a*born*gone,0.);
 #endif
 tone*=grainAir.z;tone.rgb*=grainAir.w;
}`;
const streakFragment=`
in vec2 at;flat in vec4 tone;flat in vec2 long_;in float far;out vec4 frag;
uniform sampler2D depth,soft,where;uniform vec4 lens;uniform vec4 shake;
void main(){
 vec2 st=gl_FragCoord.xy*shake.zw;ivec2 n=textureSize(depth,0),px=clamp(ivec2((st+.5*shake.xy)*vec2(n)),ivec2(0),n-1);
 float z=texelFetch(depth,px,0).r;if(gl_FragCoord.z>z)discard;
 // Where it was a moment ago it is dimmer and thinner.
 float y=max(0.,abs(at.y)-long_.x),now_=smoothstep(-long_.x-1.,long_.x+1.,at.y),slim=long_.y>0.?mix(.34,1.,now_):1.,r2=at.x*at.x/(slim*slim)+y*y,k=(exp(-r2*1.25)-.011)*(1.-long_.y*(1.-now_));if(k<=0.)discard;
 // Smoke before it takes most of it away.
 vec4 s=texelFetch(soft,min(px/2,textureSize(soft,0)-1),0),w=texelFetch(where,min(px/2,textureSize(where,0)-1),0);
 float over=w.a>.01?smoothstep(.95,1.01,exp2((gl_FragCoord.z-w.r/w.a)/DEPTHS)):0.;
 frag=min(tone*k*(1.-.8*w.a*over),vec4(200.,200.,200.,1.));
}`.replace('/DEPTHS','*'+(1/DEPTHS).toFixed(6));
const puffVertex=grainHead+grainSight+`
out vec2 at;flat out vec4 tone;flat out vec4 more,form;flat out vec3 sunIn,fill,lampIn;flat out vec2 spin;out float far,high;
void main(){
 int i=(gl_InstanceID+int(ring.x))%int(ring.y)+int(from.x)*GRAINS;ivec2 c=ivec2(i%GRAINS,i/GRAINS);gl_Position=vec4(2.,2.,2.,1.);at=vec2(0.);tone=more=form=vec4(0.);sunIn=fill=lampIn=vec3(0.);spin=vec2(1.,0.);far=high=0.;
 vec4 p=texelFetch(place0,c,0);if(p.w<=0.)return;
 vec4 v=texelFetch(speed0,c,0),k=texelFetch(kind0,c,0),t=texelFetch(tint0,c,0);vec4 B=kindB[int(from.y)];float wet=kindC[int(from.y)].y;vec3 q=p.xyz+anchorAt;if(mirror>.5)q.y=-q.y;
 vec3 rel=bent(vec3(q.x,q.y-eye.y,q.z));float d=length(rel),age=k.y-p.w,old=age/k.y,size=k.x*(1.+B.y*age);
 // One that fills the view helps nobody, one that is a pixel wide shows nothing.
 // An old one is wide and as good as gone: it ends before it covers half the picture with nothing.
 float near=smoothstep(.7,2.9,d/size),seen=near*smoothstep(.4,1.5,size/(d*lens.x)),dense=t.a*seen*min(1.,age*14.)*pow(1.-old,1.3)*grainAir.z,rest=min(.028,.16*t.a);if(dense<=rest)return;dense=(dense-rest)*t.a/(t.a-rest);
 vec3 view=rel/d,X=normalize(cross(vec3(0.,1.,1.e-3),view)),Y=cross(view,X);float turn=6.2831853*k.w+(k.w-.5)*age*1.2,torn=kindC[int(from.y)].w;vec3 X0=X*cos(turn)+Y*sin(turn);
 // Blown along by its own speed, it is longer than wide. Its lumps stay where they are in it, those of a flame are drawn out with it.
 vec3 go=v.xyz;if(mirror>.5)go.y=-go.y;go-=view*dot(go,view);float l=length(go);if(l>.5){Y=go/l;X=cross(Y,view);}
 if(torn<.5)spin=vec2(dot(X,X0),dot(Y,X0));
 float long_=1.+min(mix(1.6,3.2,torn),max(0.,l-4.)*mix(.014,.030,torn)/size);
 at=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
 vec4 air=airTo(rel,q.y);
 vec3 lit=lampLight()*grainAir.x,sky=(heavens(vec3(0.,1.,0.),7.)*2.6+vec3(.05,.07,.11))*grainAir.y;float f=max(0.,dot(view,sunDir));
 lit*=.40+mix(1.3,3.6,wet)*pow(f,mix(5.,9.,wet));
 // Light of flames comes from their side.
 vec3 near_=lampair(q-vec3(0.,eye.y,0.))*1.6,to=vec3(0.);for(int j=0;j<${LAMPS};j++){if(float(j)>=lampsOn)break;vec3 e=lampPoint(j,q-vec3(0.,eye.y,0.));float g=dot(e,e);if(g<lampAt[j].w*lampAt[j].w)to+=normalize(e+1.e-4)*dot(lampTint[j].rgb,vec3(1.))*lampFall(j,g);}
 to=normalize(to+vec3(0.,1.e-4,0.));
 tone=vec4(t.rgb*lit*air.a,dense);fill=t.rgb*sky*air.a+air.rgb;lampIn=t.rgb*near_*air.a;
 more=vec4(k.w,wet,v.w,old);form=vec4(size,torn>.5?.42:long_,max(0.,log2(96.*.21*d*lens.x/size)),from.y>9.5?1.:-kindC[int(from.y)].z);
 sunIn=vec3(dot(sunDir,X),dot(sunDir,Y),-dot(sunDir,view));far=d;
 // Where the light of flames comes from goes along in the shades of the two colours: its share from above is told by the fill.
 lampIn*=1.;float side=dot(to,Y);fill+=lampIn*.45;lampIn*=.55*(1.+side*.0);
 vec3 out_=X*at.x*size+Y*at.y*size*long_;high=q.y+out_.y;rel+=out_;gl_Position=onScreen(rel);
}`;
const puffFragment=`
in vec2 at;flat in vec4 tone,more,form;flat in vec3 sunIn,fill,lampIn;flat in vec2 spin;in float far,high;out vec4 frag;
uniform sampler2D solid;uniform sampler3D curls;uniform vec4 lens,eye;uniform float mirror;
void main(){
 float r2=dot(at,at);if(r2>1.)discard;float z=sqrt(1.-r2);vec4 S=texelFetch(solid,ivec2(gl_FragCoord.xy),0);if(mirror>.5&&S.a>.5)discard; // its image shows in water only
 // A lump cut out of a field that nobody else is cut from. It turns inside out slowly as it ages.
 vec2 w=at*vec2(1.,form.y);vec3 p=vec3(spin.x*w.x+spin.y*w.y,spin.x*w.y-spin.y*w.x,z*.6),off=vec3(spin.x*sunIn.x+spin.y*sunIn.y,spin.x*sunIn.y-spin.y*sunIn.x,sunIn.z)*.045,u=p*.21+more.x*vec3(3.1,7.7,5.3)+vec3(0.,0.,more.w*.35);
 vec4 a=textureLod(curls,u,form.z),b=textureLod(curls,u*2.7+.31+.25*vec3(a.ba-.5,0.),form.z+1.4);
 float soft=max(0.,-form.w),rag=mix(1.15,1.7,more.y)*(1.-.35*soft),body=1.-smoothstep(.02-.30*soft,1.,length(at+soft*1.1*(a.ba-.5)+soft*.55*(b.ba-.5))+rag*(.74-a.r)+.75*(1.-.45*soft)*(.74-b.g)+.38*more.w),dens=body*mix(1.,body,soft)*(.30+.95*b.r)*z*1.7;
 // Nearer to the ground than it is thick, it lies on it and is not cut off.
 dens*=clamp(S.a>0.?(length(vec3(S.x,S.y-eye.y,S.z))-far)/(form.x*.6)+.15:high/(form.x*.35)+.15,0.,1.);
 if(dens<=.003)discard;
 // What stands toward the light is thinner or thicker than here: that is its shade.
 float n1=textureLod(curls,u+off,form.z).r,lit=clamp(.42+3.2*(1.-.6*soft)*(a.r-n1)+.34*(1.-.4*soft)*dot(vec3(at,z),sunIn),0.,1.);lit=mix(lit,1.,.35*more.y*(1.-body));
 float c0=1.-exp(-dens*tone.a*2.1),crease=mix(.55+.45*smoothstep(.45,.95,b.r),.9,soft);vec3 c=(tone.rgb*lit*1.25+(fill+lampIn)*crease)*c0;
 if(form.w>.5){float hot=clamp(more.z*(1.35*body+1.6*(b.g-.72)+1.1*(a.g-.72)),0.,1.);c+=c0*(vec3(1.,.21,.03)*pow(hot,1.6)*7.+vec3(1.,.6,.22)*pow(hot,4.5)*24.);}
 frag=vec4(min(c,vec3(120.)),c0);
}`;
export const grainJobs=()=>({grainBorn:meshProgram(flightHead+boxVertex,flightHead+bornFragment),grainMove:meshProgram(flightHead+boxVertex,flightHead+moveFragment()),
 grainLight:meshProgram(flightHead+craftCommon+lampShape+streakVertex,flightHead+streakFragment),grainFlake:meshProgram(flightHead+'#define FLAKE\n'+craftCommon+lampShape+streakVertex,flightHead+streakFragment),
 grainPuff:meshProgram(flightHead+craftCommon+lampShape+puffVertex,flightHead+puffFragment)});

// A throw of water: what stands up over a rock when a wave strikes it, what a falling crest flings ahead, what a craft knocks out of the
// sea. None of it is kept anywhere. The card knows from the throw alone how high it stands along its foot, how torn it is and where the
// wind has it by now; and every drop that flies off it knows from its number when it left, how fast and which way, and how much the air
// holds it back. Water does not leave as a cloud. It goes up like a fan, highest at one place, in tongues that are fast at their tips.
// They tear, what is heavy comes down as stones do, and what is fine stays behind and goes with the wind.
const tongues=`
const float FAN=.26; // metres to the side for every metre up, at its ends
float hash1(float x){return fract(sin(x*127.1)*43758.5453);}
float slow1(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(hash1(i),hash1(i+1.),f);}
float seedOf(float all_){return mod(all_,977.)*1.37;}
// How strong the throw is s metres along the rock: strongest at one place, less to both sides (x is 1 at its end), with broad tongues on that and
// narrow ones on them.
// Haze has no tongues, it stands in low heaps, and one throw of it goes over into the next.
float tongueAt(float s,float x,float seed,float up,float haze,float narrow){float a=slow1(s/((.8+.16*up)*(1.+1.2*haze))+seed),b=slow1(s/(.25+.045*up)+seed*2.),c=(x-.9*(hash1(seed*.713)-.5))/.55;return mix(.40+.60/(1.+1.6*c*c),.86,haze)*(.54+.42*a+haze*(.20-.28*a)+.22*narrow*(b-.5)*(1.-.8*haze));}
// How it leans to the side, metres for every metre it rises.
float leanAt(float s,float seed,float up){return .30*(slow1(s/(1.5+.25*up)+seed*5.)-.5);}
// The same towards the rock and away from it.
float tiltAt(float s,float seed,float up){return .34*(slow1(s/(1.7+.25*up)+seed*3.)-.5)-.12;}
// Which part of its speed water has that leaves after p of the time.
float slower(float p){return 1.-.80*p*(1.6-.6*p);}
`;
// Wants from whoever uses it: dropAt(chart metres from the eye, with the height over the sea) and dropOn(that) on the screen, sprayLight(...),
// eye, lens, sat(), and dryLand(): is this mirrored water before rock? See sea/drops.js.
export const dropVertex=tongues+`
uniform vec4 thrown[4]; // foot from the eye, its height, seconds since it began; way as a unit vector, half its width across it, metres a second along it; metres a second up, seconds it is fed, seed, how much; size of a drop, how much of the body is mist from the first, seconds a metre by which it runs along, how loose
uniform float stand; // how many each one stands for
uniform vec4 dropWind; // metres a second east and north, seconds the shutter is open, 1 where nothing is sharp
out vec2 at;flat out vec4 tone;
uvec3 stir(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 luck(uint a,uint b,uint c){return vec3(stir(uvec3(a,b,c))>>8u)/16777216.;}
void main(){
 vec4 A=thrown[0],B=thrown[1],C=thrown[2],D=thrown[3];uint i=uint(gl_InstanceID),s=uint(C.z);
 gl_Position=vec4(2.,2.,2.,1.);at=vec2(0.);tone=vec4(0.);
 // Water tears into threads before it tears into drops: two in three fly one behind the other, fourteen in a row, the big ones ahead.
 uint row_=i/14u,m=i%14u;vec3 own=luck(i,s,5u);float strung=D.y>.6?0.:step(luck(row_,s,6u).x,.68),late=strung*float(m);if(strung>.5)i=row_+70000u;
 vec3 a=luck(i,s,1u),b=luck(i,s,2u),c=luck(i,s,3u),k=luck(i,s,4u);
 float x=k.z*2.-1.,seed=seedOf(C.z),along=x*B.z,loose=D.w,wild=step(.72,c.z),f=tongueAt(along,x,seed,C.x,D.y,1.)*smoothstep(1.,.55,abs(x));
 // Most leave with the tips, some are flung wide.
 float out_=C.y*a.x*sqrt(a.x)+late*(.006+.016*k.y),t=A.w-B.z*abs(D.z)*(1.+sign(D.z)*x)-.16*C.y*slow1(along/3.1+seed)-out_;if(t<=0.)return;
 float v=C.x*f*slower(min(1.,out_/C.y))*mix(.86+.30*a.y,.92+.50*a.y*a.y,strung),hold=mix(.16,2.4,a.z*a.z*a.z),e=(1.-exp(-hold*t))/hold;
 vec2 w=B.xy,X=vec2(w.y,-w.x),wind=dropWind.xy;if(B.w<0.)wind-=w*.8*max(0.,dot(wind,w));
 vec3 V=vec3(0.,v,0.);V.xz+=w*(B.w+(tiltAt(along,seed,C.x)+(k.x-.5)*(.12+.30*strung+loose))*v)+X*((FAN*x+leanAt(along,seed,C.x))*(1.+loose)+(k.y-.5)*(.14+.42*strung+loose))*v;V+=(b.yzx-.5)*v*mix(.06,.62,max(wild,.7*strung*step(.45,c.z)))+strung*(own-.5)*v*(.012+.0035*late);
 vec3 q=vec3(A.x,A.y,A.z);q.xz+=X*(along+(c.x-.5)*.4)+w*(c.y-.5)*(.5+.03*C.x);
 q+=V*e;q.xz+=wind*(t-e);q.y-=9.81/hold*(t-e);
 float old=t/mix(3.,5.,a.z*a.z);if(old>=1.||q.y<-.8)return;
 vec3 go=V*(1.-hold*e);go.xz+=wind*hold*e;go.y-=9.81*e;
 vec3 rel=dropAt(q);float d=length(rel);vec3 see=rel/d;
 float size=D.x*mix(.22+1.1*b.x*b.x*b.x*b.x,(.35+1.9*own.x*own.x*own.x)*(1.5-.075*late),strung),much=min(1.,C.w)*(1.-smoothstep(.45,1.,old))*min(1.,t*20.)/(1.+.25*t*t);
 float least=d*lens.x*.60,thin=min(1.,size/least);size=max(size,least);float near=smoothstep(2.,8.,d/size)*smoothstep(.6,2.5,d);if(near*much<=.002)return;
 vec3 across=go-see*dot(go,see);float pace=length(across);vec3 Y=pace>.05?across/pace:normalize(cross(see,vec3(1.,0.,.01))),Z=normalize(cross(Y,see));
 // Drawn out by the shutter, and in the first moment because it is still a thread.
 float long_=1.+min(9.,(pace*dropWind.z*.5+D.x*(1.+4.*k.z*b.y)*exp(-1.1*t))/size);
 at=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
 vec3 lit,fill;vec4 air;sprayLight(q,lit,fill,air);
 float cover=near*min(1.,much*thin*thin*stand/mix(1.,long_,.35));tone=vec4((lit*(.55+.75*k.y)+fill*.8)*air.a+air.rgb,cover);
 gl_Position=dropOn(rel+Z*at.x*size+Y*at.y*size*long_);
}`;
export const dropFragment=`
in vec2 at;flat in vec4 tone;out vec4 frag;
void main(){float r=dot(at,at);if(r>1.||dryLand())discard;float a=sat((exp(-2.6*r)-.074)*tone.a);if(a<.004)discard;frag=vec4(tone.rgb*a,a);}`;

// ---- What the eye takes for the splash itself: air full of water, thick where it leaves the sea, torn at its rim, and at last a mist
// that sinks and goes with the wind. It is marched through, a few steps, in a box around the throw, in the half-size picture of the smoke
// (sky/volumes.js), so it stands among the ash and before the clouds, and the water shows it. The pattern is laid on the water that has
// left, so it is drawn out as the throw goes up.
export const PLUME={steps:12,haze:6};
export const plumeVertex=tongues+`
uniform vec4 thrown[4],dropWind;
flat out vec3 from_,lit,fill,lo,hi,sun_,go_;flat out vec4 carry,laid;flat out vec2 skew;
void main(){
 vec4 A=thrown[0],B=thrown[1],C=thrown[2],D=thrown[3];vec2 w=B.xy,X=vec2(w.y,-w.x);float flip=mirror>.5?-1.:1.;
 float t=A.w,T=C.x/9.81,s=min(t,T),bank=step(.6,D.y),tall=(C.x*s-4.905*s*s)*mix(1.24,.88,bank)+1.,d=(1.2+.28*tall+1.05*t)*(1.+.7*bank)+2.*bank;
 vec2 wind=vec2(dot(dropWind.xy,X),dot(dropWind.xy,w));if(B.w<0.)wind.y=min(wind.y,.2*abs(wind.y)); // no wind goes through the rock that was struck
 float held=mix(.5,2.4,D.y);carry=vec4(wind*max(0.,t-.25),B.w*(1.-exp(-held*t))/held,tall); // the air holds haze back sooner
 // How the pattern lies on the water that has left: one height and one length for all of it, or it would be bent wherever a tongue is higher.
 float V=.85*C.x,tb=max(.05,t-B.z*abs(D.z)-.08*C.y),sb=min(tb,V/9.81),qb=max(0.,tb-V/9.81);laid=vec4(1./max(.5,.3+V*sb-4.905*sb*sb),max(.6,.75*V*min(tb,C.y)),.8*qb+2.2*qb*qb,0.);
 float fan=(FAN+.15)*tall;lo=vec3(-B.z-.5-fan+min(0.,carry.x),-1.8,-d+min(0.,carry.y+carry.z));hi=vec3(B.z+.5+fan+max(0.,carry.x),tall,d+max(0.,carry.y+carry.z));
 vec2 a=vec2(9.),b=vec2(-9.);float near_=1.e9,far_=-1.e9;
 for(int i=0;i<8;i++){
  vec3 k=mix(lo,hi,vec3(i&1,(i>>1)&1,i>>2)),r=dropAt(vec3(A.x+X.x*k.x+w.x*k.z,A.y+k.y,A.z+X.y*k.x+w.y*k.z));float z=dot(r,camZ);near_=min(near_,z);far_=max(far_,z);
  if(z<.3){a=min(a,vec2(-1.));b=max(b,vec2(1.));}else{vec4 p=dropOn(r);a=min(a,p.xy/p.w);b=max(b,p.xy/p.w);}
 }
 vec2 n=mix(max(a,-1.),min(b,1.),vec2(gl_VertexID&1,gl_VertexID>>1));
 vec3 r=dropAt(vec3(A.x,A.y,A.z));from_=-vec3(dot(r.xz,X),flip*r.y,dot(r.xz,w));sun_=vec3(dot(sunDir.xz,X),max(sunDir.y,.04),dot(sunDir.xz,w));
 vec3 to_=vec3(0.,tall*.4,0.)-from_;skew=to_.xy/((to_.z<0.?-1.:1.)*max(abs(to_.z),.7*length(to_.xy)+.01));
 go_=vec3(dropWind.x,clamp(.6*(C.x-9.81*t),-3.,20.),dropWind.y);go_.xz+=w*B.w*exp(-held*t);
 vec4 air;sprayLight(vec3(A.x,A.y+tall*.4,A.z),lit,fill,air);gl_Position=far_<.3||a.x>1.||a.y>1.||b.x<-1.||b.y<-1.?vec4(2.,2.,2.,1.):vec4(n,0.,1.);
}`;
// Wants what volumeHead() of sky/volumes.js gives: lineOfSight, put and leave.
export const plumeFragment=tongues+`
flat in vec3 from_,lit,fill,lo,hi,sun_,go_;flat in vec4 carry,laid;flat in vec2 skew; // how far to the side and up one looks for every metre through its depth
uniform sampler2D gas;uniform vec4 thrown[4];
// How much water is in a metre of air. p: along the rock, up, ahead. wide: what a pixel covers there. fine: 0 for a look towards the light.
// The body of it is torn at its rim. Around it, before and after it, hangs what is too fine to fall.
float heap(vec3 p,float wide,float fine){
 vec4 B=thrown[1],C=thrown[2],D=thrown[3];float under=p.y;p.y=max(0.,p.y);float over=sat(p.y/carry.w);p.xz-=vec2(carry.x,carry.y)*over;p.z-=carry.z*(.4+.6*over);
 // It leaves like a fan: what stands at the side leans to the side. So the way is followed back to the foot.
 float seed=seedOf(C.z);p.x/=1.+FAN*p.y/max(B.z,.3*carry.w);p.x-=p.y*leanAt(p.x,seed,C.x);
 float x=p.x/B.z,t=thrown[0].w-B.z*abs(D.z)*(1.+sign(D.z)*clamp(x,-1.,1.))-.16*C.y*slow1(p.x/3.1+seed);if(t<=0.||abs(x)>=1.)return 0.;
 float ripe=thrown[0].w*9.81/C.x,v=C.x*tongueAt(p.x,x,seed,C.x,D.y,1.-.8*smoothstep(.6,1.4,ripe))*smoothstep(1.,.55,abs(x)),T=v/9.81+.1,s=min(t,T),q=max(0.,t-T),top=.3+v*s-4.905*s*s,there=top-mix(1.8,.4,D.y)*q-mix(2.7,.5,D.y)*q*q,h=max(.25,there),H=max(.6,1.10*top+.5-.5*q),u=p.y/h,U=p.y/H;if(U>1.3)return 0.;
 // Haze is no wall, or it would stand there like cut paper: its foot runs crooked, it is as deep as it is high, and it thins out upward instead of
 // ending in an edge.
 float bank=step(.6,D.y),bow=bank<.5?0.:2.8*(slow1(p.x/5.3+seed*13.)-.5)+1.1*(slow1(p.x/1.7+seed*17.)-.5);
 float d=(.35+.09*min(h,6.*B.z)+.28*t*(.4+.6*u))*(1.+bank)+.5*bank,z=p.z-p.y*tiltAt(p.x,seed,C.x)-bow,g=z/d,G=z/((.6+.15*H+.6*t)*(1.+.7*bank));if(abs(G)>1.8)return 0.;
 float misty=sat(D.y+.75*smoothstep(.05,.9,u)+smoothstep(.1,1.4,q));q*=mix(1.,.45,D.y);
 float fine_=clamp(C.x/14.,.22,1.),old=D.y>.6?1.:smoothstep(.55,1.15,ripe),fall=2.2*max(0.,thrown[0].w-.55*C.x/9.81);vec2 o=vec2(seed*.37,seed*.61);float lod=log2(max(wide,.004)*2048./fine_),n=0.,N=0.,A=.5,BB=.5,A2=.5,B2=.5;
 #define TAP(P,a,b,k) textureLod(gas,P*vec2(a,b)+o*k,max(0.,lod+log2(a)))
 // The noise is flat and goes on through the depth of the throw. It does so the way one looks, or every look through it would smear it into lines.
 vec2 at_=p.xy-z*skew;
 // While it rises the pattern is drawn out along the way up. Old water has fallen to pieces that come down, haze was never anything else.
 if(old<1.){
  vec2 P=vec2(at_.x+.06*z,(1.-(at_.y+laid.z)*laid.x)*laid.y+.07*z+2.8*slow1(p.x/1.9+seed*7.)+1.1*slow1(p.x/.47+seed*11.))/fine_;vec2 k1=vec2(-.13,-.03)*z/fine_,k2=vec2(-.03,-.13)*z/fine_;vec4 a=TAP(P,.041,.019,1.),b=TAP((P+k1),.145,.066,2.3);A=a.g;BB=b.b;n=1.7*(a.g-.569)+1.5*(b.b-.518);
  if(fine>0.){vec4 c=TAP((P+k2),.50,.26,3.1),e=TAP((P+k1),1.9,1.1,5.7);n+=1.15*(c.g-.569)+.80*(e.b-.518);}
 }
 if(old>0.){
  vec2 P=vec2(at_.x+.06*z,at_.y+fall+.07*z)/fine_,k1=vec2(-.13,-.03)*z/fine_,k2=vec2(-.03,-.13)*z/fine_;vec4 a=TAP(P,.043,.039,1.7),b=TAP((P+k1),.139,.121,2.9);A2=a.g;B2=b.b;N=1.7*(a.g-.569)+1.5*(b.b-.518);
  if(fine>0.){vec4 c=TAP((P+k2),.47,.41,3.7);N+=1.5*(c.g-.569);}
 }
 n=mix(n,N,old);A=mix(A,A2,old);BB=mix(BB,B2,old);
 float k=1.-1.15*mix(u*u,u,bank)-.80*g*g-.55*smoothstep(.1,1.6,q)+n*mix(.8,mix(1.9,1.2,bank),sat(u)),body=smoothstep(-.10,mix(1.05,1.8,misty),k)*mix(2.3,.60,misty)*exp(-1.1*q-.5*q*q);
 body*=mix(1.,smoothstep(-.12,.50,u+.7*n),D.y*sat(t*2.))*mix(1.,smoothstep(0.,.10,t),D.y)*mix(1.,.70,bank);
 float veil=mix(mix(.17,.24,D.y),.13,bank)*sat(1.25-U*U*1.2)*exp(-1.2*G*G)*sat(.42+mix(2.6,1.2,sat(q*.5))*(A-.569)+mix(2.2,.8,sat(q*.5))*(BB-.518))*smoothstep(0.,.7,t)*exp(-.55*q);
 // Where nothing has come up yet, or all is down again, nothing stands on the water either.
 return (body*smoothstep(.25,1.1,there)+veil)*C.w*smoothstep(-1.8,-.6,under)*smoothstep(1.,.80,abs(x));
}
void main(){
 if(!lineOfSight())discard;
 vec2 W=thrown[1].xy,X=vec2(W.y,-W.x);vec3 d=vec3(dot(way.xz,X),flip*way.y,dot(way.xz,W)),k=1./(d+vec3(lessThan(abs(d),vec3(1.e-5)))*1.e-5),a=(lo-from_)*k,b=(hi-from_)*k,c=min(a,b),e=max(a,b);
 float t0=max(.3,max(c.x,max(c.y,c.z))),t1=min(min(e.x,min(e.y,e.z)),end+.3);vec3 L=normalize(sun_);
 // It stands like a wall that leans. The steps lie close together where the ray goes through the middle of it.
 float lean=(.6*carry.z+carry.y)/carry.w-.12,off=from_.z-.4*carry.z-lean*from_.y,to=d.z-lean*d.y,thick=(1.8*(.9+.165*carry.w+.6*thrown[0].w)*(thrown[3].y>.6?1.7:1.)+.17*carry.w+(thrown[3].y>.6?1.9:0.))/max(abs(to),1.e-4),mid=-off/(abs(to)<1.e-4?1.e-4:to);
 t0=max(t0,mid-thick);t1=min(t1,mid+thick);float all_=t1-t0;if(all_<=0.)discard;
 // Haze has nothing fine in it: half the steps and one look at the light will do.
 bool haze=thrown[3].y>.6;float n_=haze?${PLUME.haze}.:${PLUME.steps}.,s=clamp((mid-t0)/all_,.001,.999),at_=white(gl_FragCoord.xy);Sum sum=Sum(vec4(0.),1.,0.,0.);
 for(int i=0;i<${PLUME.steps};i++){
  if(float(i)>=n_||sum.trans<.02)break;
  float k_=(float(i)+at_)/n_,x=k_<s?(s-k_)/s:(k_-s)/(1.-s),r=k_<s?t0+all_*s*(1.-pow(x,1.7)):t1-all_*(1.-s)*(1.-pow(x,1.7)),step_=all_/n_*(.02+1.7*pow(x,.7));
  // The place itself and its looks towards the light, in one loop: each copy of the heap would be half a second more to build, twice.
  vec3 p=from_+d*r;float w=r*lens.x*2.,reach=.35+.05*carry.w,n=0.,near_=0.;
  for(int j=0;j<(haze?2:3);j++){
   float x_=heap(p+L*reach*(j<1?0.:haze?1.5:j<2?1.:3.),j<1?w:max(w,haze||j>1?.1:.05),j<1&&!haze?1.:0.);
   if(j<1){n=x_;if(n<=.004)break;}else near_+=(haze?2.6:j<2?1.8:1.4)*reach*x_;
  }
  if(n>.004){
   float shade=exp(-near_);
   put(sum,r,1.-exp(-n*step_*1.3),lit*(.07+.93*shade)+fill*(.35+.65*shade)*(.5+.5*sat(p.y/carry.w+.3)));
  }
 }
 leave(sum,go_);
}`;

// The smoke of an eruption. A column of ash is so thick that one sees its skin, not its inside. So its skin is what is kept: how far it
// reaches from the axis, for every way round and every height. Billows draw themselves into it as round bodies, the outermost wins, and
// that is where the hard dark clefts between them come from. Each comes up out of the column, rides with it, grows, rolls over and is
// swallowed by larger ones. Then the skin is lit by itself, and a short march through the air finds it.

// Cauliflower: domes that carry domes that carry domes. One tile, made once. R all three, G the two small ones, B and A two soft fields.
export const lumpsShape=`
vec3 hash(vec2 p,float s){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973)+s*.0137);q+=dot(q,q.yxz+33.33);return fract((q.xxy+q.yxx)*q.zyx);}
// The highest dome over p: its height, the place on it from its middle, and who it is.
float domes(vec2 p,float n,float s,float fat,out vec2 on,out vec3 who){
 vec2 i=floor(p),f=p-i;float best=0.;on=vec2(0.);who=vec3(0.);
 for(int k=0;k<25;k++){
  vec2 o=vec2(k%5,k/5)-2.;vec2 c=i+o;if(n>0.)c=mod(c,n);
  vec3 h=hash(c,s);float R=fat*(.72+.62*h.z);vec2 r=f-(o+.5+.85*(h.xy-.5));float d=R*R-dot(r,r);
  if(d>0.){d=sqrt(d);if(d>best){best=d;on=r/R;who=h;}}
 }
 return best/(fat*1.2);
}
float soft(vec2 p,float n,float s){p*=n;vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(hash(mod(i,n),s).x,hash(mod(i+vec2(1.,0.),n),s).x,f.x),mix(hash(mod(i+vec2(0.,1.),n),s).x,hash(mod(i+1.,n),s).x,f.x),f.y);}
float cloud(vec2 p,float s){return .5*soft(p,3.,s)+.28*soft(p,7.,s+3.)+.14*soft(p,15.,s+5.)+.08*soft(p,31.,s+9.);}
void main(){
 vec2 on;vec3 a,b,c;float x=domes(uv*5.,5.,3.,.92,on,a),k=sqrt(max(0.,1.-dot(on,on)));
 vec2 p=on/(k+.45)*2.1+a.xy*37.;float y=domes(p,0.,7.+floor(a.z*19.),.9,on,b),m=sqrt(max(0.,1.-dot(on,on)));
 vec2 q=on/(m+.45)*2.2+b.xy*41.;float z=domes(q,0.,31.+floor(b.z*19.),.9,on,c);
 y*=.35+.65*k;z*=.35+.65*m;
 frag=vec4((x+.50*y+.24*z*(.4+.6*k))/1.55,(y+.4*z)/1.35,cloud(uv,51.),cloud(uv,87.));
}`;

// Where things are. The vent is the origin, x east, y up, z north, in metres.
export const columnShape=`
uniform vec4 blow;  // seconds since it began, strength of the rise, when the vent grows tired, when it is empty
uniform vec4 stem;  // radius at the vent, how much wider per metre, the first over the second, height of the picture of the skin
uniform vec4 cap;   // the head: height of its middle, half width, half height, height where the stem ends
uniform vec4 lid;   // how far the wind has carried the head, how much longer than wide it is, whereto the wind blows
uniform vec4 drift; // wind low and high
uniform vec4 look;  // the side of the stem that is kept: way round of its middle, how much of the round
const float SLANT=.45,BODY=.8,SLOW=.72;
#define sat(x) clamp(x,0.,1.)
float ageAt(float y){return pow(max(y,1.),1.3333333)*.75/blow.y;}
float heightAt(float a){return pow(max(a,0.)*1.3333333*blow.y,.75);}
float girth(float y){return stem.x+stem.y*max(y,0.);}
vec2 axisAt(float y){return ageAt(y)*mix(drift.xy,drift.zw,max(y,0.)/(max(y,0.)+6000.));}
vec3 capAt(){vec2 a=axisAt(cap.x);return vec3(a.x+lid.x,cap.x,a.y+lid.y);}
// The head is what lies within half its height of a flat disc: a ball when it is young, a loaf, at last a wide lid. Its skin is counted from
// that disc: straight up over it, round its rim, straight down below it. s runs from the middle of the top over the rim to the middle beneath.
vec3 lidTurn(vec3 v,float k){float c=cos(lid.w),q=sin(lid.w)*k;return vec3(v.x*c-v.z*q,v.y,v.x*q+v.z*c);}
vec2 disc(){return max(cap.y-cap.z,.02*cap.z)*vec2(lid.z,1.);}
float skirt(){return 2.*disc().y+pi*cap.z;}
// Its rim is not round, and it is thinner there.
float lobe(vec2 m){float a=m.x*(4.*m.x*m.x-3.),b=m.y*(16.*m.y*m.y*m.y*m.y-20.*m.y*m.y+5.);return 1.+sat(disc().y/cap.z*.5)*(.10*a+.07*b+.05*m.x*b);}
float loaf(float s){float R=disc().y,x=min(s,skirt()-s)/max(R,.5*cap.z);return mix(1.,1.12-.42*smoothstep(.2,1.,x),sat(R/cap.z*.5));}
vec3 lidRay(vec2 m,float s,out vec3 way){ // m: way round, in the wind's frame
 vec2 T=disc();float R=T.y;T*=lobe(m);
 if(s<R){way=vec3(0.,1.,0.);return vec3(m*T*(s/R),0.).xzy;}
 if(s>R+pi*cap.z){way=vec3(0.,-1.,0.);return vec3(m*T*max(0.,(2.*R+pi*cap.z-s)/R),0.).xzy;}
 float b=(s-R)/cap.z;way=vec3(m.x*sin(b),cos(b),m.y*sin(b));return vec3(m*T,0.).xzy;
}
// The skin of the stem is counted along lines that lead outward and up, so that a billow may hang over the one below it.
// uv: way round, and height in steps that grow with the column. b: its radius there.
vec3 stemRay(vec2 uv,out vec3 way,out float b){
 float y=stem.z*(exp(uv.y*stem.w)-1.),a=look.x+(uv.x-.5)*look.y;b=girth(y);vec2 c=axisAt(y);way=vec3(cos(a),SLANT,sin(a));
 return vec3(c.x,y-SLANT*BODY*b,c.y);
}
vec2 stemSpot(vec3 p,out float r,out float b){
 vec2 v=p.xz-axisAt(p.y),w=vec2(cos(look.x),sin(look.x));r=length(v);v=vec2(dot(v,w),v.y*w.x-v.x*w.y);
 float y=max(0.,(p.y-SLANT*r+BODY*SLANT*stem.x)/(1.-BODY*SLANT*stem.y));b=girth(y);
 return vec2(atan(v.y,v.x)/look.y+.5,log(y/stem.z+1.)/stem.w);
}
// The picture of the head: the middle of the top in its middle, the middle beneath all along its edge.
vec3 capRay(vec2 uv,out vec3 way){vec2 q=uv*2.-1.;float l=length(q);vec3 o=lidRay(q/max(l,1.e-5),min(l,1.)*skirt(),way);way=lidTurn(way,1.);return lidTurn(o,1.);}
vec2 capSpot(vec3 p,out float r){
 vec3 v=lidTurn(p-capAt(),-1.);vec2 T=disc(),m=v.xz/T;float R=T.y,k=max(length(m),1.e-5),s,c=lobe(m/k);T*=c;m/=c;k/=c;
 if(k<1.){r=abs(v.y);s=v.y>0.?k*R:2.*R+pi*cap.z-k*R;m/=k;}
 else{
  m/=k;float l=length(v.xz),e=l-length(m*T);m=normalize(v.xz/(T+e));e=max(0.,l-length(m*T));
  r=length(vec2(e,v.y));s=R+cap.z*atan(e,v.y);
 }
 return .5+.5*m*(s/skirt());
}
// What the vent gave when the air of an age left it: bursts, then less, then nothing. And how the stem ends in a dome.
// At first it is a burst to all sides, and a jet only after that.
float feed(float t){return (1.+.10*sin(t*.71+1.)+.07*sin(t*1.93))*(1.+.34*(1.-smoothstep(10.,36.,blow.x)))*mix(1.,.70,smoothstep(blow.z,blow.z+60.,t))*(1.-.5*smoothstep(blow.w-60.,blow.w,t));}
// And how thick it was.
float dense(float t){return mix(1.,.16,smoothstep(blow.z+20.,blow.w-60.,t))*(1.-smoothstep(blow.w-60.,blow.w,t));}
float dome(float y){float w=1.3*girth(cap.w),x=max(0.,(y-cap.w+w)/w);return sqrt(max(0.,1.-x*x));}
`;
export const hashes=`
vec4 h4(vec2 p){vec4 q=fract(vec4(p.xyxy)*vec4(.1031,.1030,.0973,.1099));q+=dot(q,q.wzxy+33.33);return fract((q.xxyz+q.yzzw)*q.zywx);}
`;
// EACH billows a rank of the stem; the head has HEADS that come from its middle and LIDS that lie on it when it has become wide.
export const EACH=110,RANKS=8,HEADS=130,LIDS=420,SKIN=[512,1024,512];
// ---- One billow. It is a ball at c with radius R; its surface streams from its brow, which looks out and up, to its rim.
export const billowVertex=`#version 300 es
precision highp float;precision highp int;
const float pi=3.14159265;
uniform vec4 onCap; // 0 the stem, 1 the head, 2 the billows on the wide head; seconds since it began to spread, thickness when it did
`+columnShape+hashes+`
flat out vec4 ball,roll;flat out vec3 brow,side;out vec2 at;
void main(){
 int id=gl_InstanceID;vec2 corner=vec2[6](vec2(0.,0.),vec2(1.,0.),vec2(0.,1.),vec2(0.,1.),vec2(1.,0.),vec2(1.,1.))[gl_VertexID];
 gl_Position=vec4(2.,2.,2.,1.);ball=vec4(0.);roll=vec4(0.);brow=side=vec3(0.);at=vec2(0.);
 if(onCap.x<.5){
  if(id==0){at=corner;gl_Position=vec4(at*2.-1.,0.,1.);return;} // what is left where no billow is: the dark core
  id--;
  // Rank r lives while the air is between half and three times its age. The next one is twice as old, as large and as rare.
  int r=id/${EACH},j=id%${EACH};float P=.5*exp2(float(r)),gap=P*2.5/float(${EACH}),i=floor(blow.x/gap)-float(j),born=i*gap,a=blow.x-born,u=a/P;
  if(i<0.||u<.5||u>3.||born>blow.w)return;
  vec4 h=h4(vec2(i,float(r)*7.+1.)),k=h4(vec2(i+.5,float(r)*3.+91.));
  float late=P*(.5+SLOW*(u-.5)),y=heightAt(late),b=girth(y)*feed(blow.x-late/SLOW)*dome(y),grow=smoothstep(.45,1.15,u),gone=smoothstep(1.6,3.,u);
  if(b<3.)return;
  // Every third is a large one. They come in bursts.
  float big=step(.64,h.x),puff=.5+.5*sin(born/P*5.3+float(r)*2.1)*sin(born/P*2.9+1.3);
  float R=b*mix(.13+.13*h.y,.33+.22*h.y*h.y+.10*puff,big)*mix(.3,1.,grow)*pow(u,-.28),o=b*(mix(.3,mix(.86,.62,big)+.14*(puff-.5),smoothstep(.5,1.5,u))-.34*gone)*(.86+.28*h.z);
  if(o+R<.62*b)return;
  float f=i*2.39996+(h.w-.5)*.9+float(r)*1.7,df=mod(f-look.x+pi,2.*pi)-pi,wide=R*1.27,half_=o>wide?asin(wide/o):pi;
  if(abs(df)-half_>.5*look.y)return;
  vec2 c=axisAt(y);vec3 e=vec3(cos(f),0.,sin(f));
  ball=vec4(vec3(c.x,y,c.y)+e*o,R);
  brow=normalize(e+vec3(0.,.55+.5*(k.x-.5),0.)+.35*(k.y-.5)*vec3(-e.z,0.,e.x));side=normalize(cross(brow,vec3(0.,1.,0.)));
  roll=vec4(log2(max(u,.01))*.9+k.z,k.w*17.+float(r),R/girth(y)*${SKIN[0].toFixed(1)}/look.y,1.);
  // The part of the picture that it can touch.
  float w=min(half_,pi)/look.y,yy=y-SLANT*(o-BODY*girth(y)),tall=wide*${Math.sqrt(1+.45*.45).toFixed(4)};
  at=vec2(df/look.y+.5+(corner.x*2.-1.)*w,log(mix(max(0.,yy-tall),max(1.,yy+tall*1.12),corner.y)/stem.z+1.)/stem.w);
 }else{
  float al,f,R,o,u;vec4 h,k;
  if(onCap.x<1.5){
   if(id==0){at=corner;gl_Position=vec4(at*2.-1.,0.,1.);return;}
   id--;
   // They come at even steps of the logarithm of time, because everything about the head grows alike.
   float gap=.93/float(${HEADS}),l=log(max(blow.x,.05)*20.),i=floor(l/gap)-float(id);u=l/gap-i;u*=1./float(${HEADS});if(i<0.||u>1.)return;
   // The first of them go in threes, one behind the other and smaller towards the tip: fingers of ash that shoot out of it before the rest.
   float three=floor(i/3.),nth=i-3.*three;bool finger=exp(i*gap)<78.&&fract(three*.5)<.25;
   h=h4(vec2(finger?three+.3:i,5.));k=h4(vec2(i+.5,77.));float small=step(.34,h.x),grow=smoothstep(0.,.35,u),gone=smoothstep(.62,1.,u);
   // Even over what one sees of it: s is the way from the middle of the top.
   al=acos(1.-1.45*h.y)*.86+u*(.45+.35*h.w);f=(finger?three*1.618:i)*2.39996+(h.z-.5)*.8;float D=disc().y;al=al*(cap.z+D*.8);
   R=cap.y*mix(.44+.14*k.x,.15+.13*k.x,small)*mix(.3,1.,grow)*(1.-.25*gone);o=mix(.34,mix(.60,.90,small),smoothstep(0.,.5,u))-.4*gone;
   R=min(R,cap.z*mix(.62,.40,small));
   // Blunt cones, or they would be chimneys. They are out in a second, the air stops them, and the head that swells behind them takes them in again.
   if(finger){float back=smoothstep(.22,.62,u),L=(.30+.85*h.w)*smoothstep(0.,.18,u)*(1.-back);R=cap.z*(nth<.5?.42:nth<1.5?.31:.20)*mix(.5,1.,grow)*(1.-.35*back);o=(nth<.5?.70+.10*L:nth<1.5?.84+.26*L:.96+.46*L)-back*(.15+.12*nth)-.3*gone;}
  }else{
   // On the wide head they lie side by side, ride outward with it and sink back.
   float life=70.,gap=life/float(${LIDS}),i=floor(onCap.y/gap)-float(id);u=(onCap.y-i*gap)/life;if(i<-40.||u>1.)return;
   h=h4(vec2(i,15.));k=h4(vec2(i+.5,37.));float grow=smoothstep(0.,.35,u),gone=smoothstep(.6,1.,u);
   // Top, rim and underside get as many as they have room for.
   float D=disc().y,top=D*D,rim=2.*D*pi*cap.z+4.*cap.z*cap.z,x=h.y*(2.*top+rim);
   al=x<top?sqrt(x):x<top+rim?D+cap.z*pi*(x-top)/rim:2.*D+pi*cap.z-sqrt(2.*top+rim-x);f=i*2.39996+(h.z-.5)*.8;
   R=cap.z*(.42+.50*k.x*k.x)*mix(.5,1.,grow)*smoothstep(0.,30.,onCap.y);o=mix(.25,.66-.30*k.x*k.x+.10*k.y,grow)-.35*gone;
   // Beneath it they are shallow bags that hang side by side.
   {float under=smoothstep(1.75,2.6,(al-D)/cap.z);R*=1.+.25*under;o*=1.-.75*under;}
  }
  vec2 m=vec2(cos(f),sin(f)),t=vec2(-m.y,m.x);vec3 n,c=lidRay(m,al,n);
  R*=loaf(al);c=lidTurn(c+n*o*cap.z*loaf(al),1.);n=lidTurn(n,1.);
  ball=vec4(c,R);brow=normalize(n+.3*vec3(k.y-.5,.5*sign(n.y+.3),k.z-.5));side=normalize(cross(brow,vec3(.02,1.,.01)));
  roll=vec4(u*1.9+k.w,k.z*17.,R/skirt()*${SKIN[2]}.*.5,1.);
  // Where the ball lies in the picture: near the rim of the head and beneath it the way round is longer there than in the world.
  float S=skirt(),D=disc().y,q=R*1.27,w=max(q,cap.z*(q<o*cap.z?asin(q/(o*cap.z)):1.7)),out_=al<D?al:al<D+pi*cap.z?D+cap.z*sin((al-D)/cap.z):S-al;
  // The ball reaches round the middle of the head by an angle, and in the picture that is a piece of a ring: a box round all of it, or its
  // side would be cut off straight. One that lies over the middle itself goes all the way round.
  float k_=w/max(out_,1.),c_=k_<1.?sqrt(1.-k_*k_):-1.,s_=k_<1.?k_:1.,most=al+w,least=c_<0.?-most:max(al-w,0.)*c_;
  at=(m*mix(least,most,corner.x)+t*(corner.y*2.-1.)*most*s_)/S*.5+.5;
 }
 gl_Position=vec4(at*2.-1.,0.,1.);
}`;
// The domes on a billow. It wants lumps, h4 and the four flat values of a billow.
export const skinOf=`
float hitBall(vec3 o,vec3 d,float R){vec3 v=ball.xyz-o;float a=dot(d,d),b=dot(v,d),k=b*b-a*(dot(v,v)-R*R);return k<0.?-1.:(b+sqrt(k))/a;}
// The pattern streams outward from the brow and grows as it goes. Two of them, one fading in small while the other goes, so it never ends.
// They are not mixed but pushed through each other, and stay sharp.
float skinOf(vec3 n,float lod){
 vec3 up=cross(side,brow);vec3 q=vec3(dot(n,side),dot(n,up),dot(n,brow));vec2 s=q.xy/(1.+max(q.z,-.35));float best=0.;
 vec4 bend=textureLod(lumps,s*.31+roll.y*.173,max(lod-1.7,2.));s+=(bend.ba-.5)*.55;
 for(int i=0;i<2;i++){
  float f=roll.x+.5*float(i),k=floor(f);f-=k;vec4 h=h4(vec2(k+roll.y,float(i)*13.+roll.y*3.));float z=.86*exp2(-f),w=1.-abs(2.*f-1.);
  vec2 g=s*z;g=vec2(g.x*cos(h.z*6.)-g.y*sin(h.z*6.),g.x*sin(h.z*6.)+g.y*cos(h.z*6.))+h.xy;
  best=max(best,textureLod(lumps,g,lod+log2(z)).r*(.62+.38*f)-(1.-smoothstep(0.,.55,w))*.55);
 }
 return best;
}
`;
export const billowFragment=`
const float pi=3.14159265;
uniform vec4 onCap;uniform sampler2D lumps;
`+columnShape+hashes+`
flat in vec4 ball,roll;flat in vec3 brow,side;in vec2 at;layout(location=0) out vec4 frag;
`+skinOf+`void main(){
 vec3 o,d;float b=1.;
 if(onCap.x<.5)o=stemRay(at,d,b);else{o=capRay(at,d);b=cap.z;}
 if(ball.w<=0.){
  // The core.
  float h=0.;
  if(onCap.x>.5){
   vec2 g=(o.xz+d.xz*cap.z)/(cap.z*2.3)+(d.y<0.?.37:0.);float l=log2(max(blow.x,.05))*1.1;
   for(int i=0;i<2;i++){float f=l+.5*float(i),k=floor(f);f-=k;float w=1.-abs(2.*f-1.);h=max(h,textureLod(lumps,g*1.25*exp2(-f)+h4(vec2(k,float(i))).xy,1.).r*(.62+.38*f)-(1.-smoothstep(0.,.55,w))*.55);}
   float s=length(at*2.-1.)*skirt();h=mix(.62+.48*h,.80+.14*h,smoothstep(1.75,2.6,(s-disc().y)/cap.z))*loaf(s);
  }else{float y=stem.z*(exp(at.y*stem.w)-1.);h=.60*feed(blow.x-ageAt(y)/SLOW)*dome(y);}
  frag=vec4(h,0.,0.,1.);return;
 }
 float h=hitBall(o,d,ball.w*1.26);if(h<0.)discard;
 float m=hitBall(o,d,ball.w);vec3 v=o+d*max(m<0.?h*.93:m,0.)-ball.xyz;
 h=hitBall(o,d,ball.w*(.74+.52*skinOf(normalize(v),log2(512./(6.2832*max(roll.z,1.)))+.4)));if(h<0.)discard;
 frag=vec4(h/b,0.,0.,1.);
}`;
// How far a place is outside of the smoke, in metres, and where it is on the skin. Below 0 it is inside.
export const skinShape=columnShape+`
uniform sampler2D skinA,skinB;
float stemGap(vec3 p,out vec2 uv){float r,b;uv=stemSpot(p,r,b);return max(r-textureLod(skinA,uv,0.).r*b,p.y-cap.w);}
float capGap(vec3 p,out vec2 uv){float r;uv=capSpot(p,r);return r-textureLod(skinB,uv,0.).r*cap.z;}
`;
// ---- Light on the skin, once for every place of it. R the disk with the shadows of other billows, G how open it lies, B how much it looks
// up, A how much it looks north, for lamps.
export const skinLight=`
const float pi=3.14159265;
uniform vec4 onCap;uniform vec3 sunAt;uniform vec4 cell;
`+skinShape+`
vec3 placeOf(vec2 uv,float h){vec3 d;float b;if(onCap.x<.5){vec3 o=stemRay(uv,d,b);return o+d*h*b;}vec3 o=capRay(uv,d);return capAt()+o+d*h*cap.z;}
float skin(vec2 uv,float l){return onCap.x<.5?textureLod(skinA,uv,l).r:textureLod(skinB,uv,l).r;}
void main(){
 vec2 at=gl_FragCoord.xy*cell.xy,e=cell.xy;float h=skin(at,0.);
 vec3 p=placeOf(at,h),x=placeOf(at+vec2(e.x,0.),skin(at+vec2(e.x,0.),0.))-placeOf(at-vec2(e.x,0.),skin(at-vec2(e.x,0.),0.)),y=placeOf(at+vec2(0.,e.y),skin(at+vec2(0.,e.y),0.))-placeOf(at-vec2(0.,e.y),skin(at-vec2(0.,e.y),0.));
 vec3 n=normalize(cross(x,y)),w0;float b0;if(onCap.x<.5)stemRay(at,w0,b0);else capRay(at,w0);if(dot(n,w0)<0.)n=-n;
 // How deep it lies between its neighbours, small and large.
 float deep=0.;for(int i=1;i<7;i++){float m=skin(at,float(i)+.3);deep+=clamp((m-h)*(13.-1.7*float(i)),-.35,1.2);}
 float open=exp(-max(0.,deep+.45)*1.05);
 float R=onCap.x<.5?girth(p.y):cap.z*1.2,sh=1.,s=.03*R;vec3 q=p+n*.015*R;vec2 u;
 for(int i=0;i<13;i++){vec3 w=q+sunAt*s;float g=min(w.y<cap.w?stemGap(w,u):1.e9,capGap(w,u));sh=min(sh,sat(.60+g/(s*.30+.010*R)));if(sh<=0.)break;s*=1.36;}
 float l=dot(n,sunAt);
 l=sat((l+.22)/1.22);frag=vec4(sqrt(l*mix(l,1.,.55)*sh),open,n.y*.5+.5,n.z*.5+.5);
}`;
// ---- The way through the air to the skin and a little below it.
// head: lineOfSight, Sum, put and leave of sky/volumes.js.
// Light on ash as the eye gets it, the same for the column and for what creeps over the ground.
export const tone=`
uniform vec4 ember; // light out of the crater, how far up it reaches
uniform vec4 boltA,boltB,midA,midB,endA,endB; // lightning within: where it begins and how strong it is, its middle, where it ends
uniform vec3 sunAt;
float fog(float x){return 1.-exp(-x);}
// It shines out of the joints from within, and what lies beside its way is lit by it from outside.
float off(vec3 p,vec3 a,vec3 b){vec3 w=b-a,v=p-a;v-=w*sat(dot(v,w)/max(dot(w,w),1.));return dot(v,v);}
vec3 spark(vec4 b,vec3 m,vec3 e,vec3 p,float open){
 if(b.w<=0.)return vec3(0.);
 float k=min(off(p,b.xyz,m),off(p,m,e)),f=1./(1.+k/(240.*240.));return vec3(.64,.73,1.)*b.w*((.03+1.1*(1.-open)*(1.-open))*f*f+1.7*(.3+.7*open)/(1.+k/(75.*75.)));
}
// s: light of the disk, how open, how much it looks up; near: 1 at the fire of the crater; pale: 0 ash, 1 steam, below 0 ash so thick that it is nearly black.
vec3 lightOn(vec4 s,vec3 p,vec3 d,float deep,float lump,float face,float near,float pale){
 float c=dot(d,sunAt),pit=sat(.66+1.7*lump),sun=s.r*s.r*sat(.70+2.6*face)*(.4+.6*pit),up=s.b*2.-1.;s.g*=pit;
 vec3 cool=mix(vec3(.0150,.0180,.0265),vec3(.045,.058,.080),pale),warm=mix(vec3(.166,.153,.148),vec3(.52,.50,.49),pale);
 vec3 l=warm*lampLight()*sun*(.35+.65*s.g)*(.80+.25*c*c+1.6*exp(-6.*(1.-c)))*6.+cool*s.g*s.g*(1.1+.5*up);
 l+=ember.rgb*(near*(.05+.95*sat(.42-.75*up))*(.08+.92*s.g)*(.55+.9*pit)*.17+near*near*near*pow(1.-s.g,3.)*1.3);
 l+=spark(boltA,midA.xyz,endA.xyz,p,s.g)+spark(boltB,midB.xyz,endB.xyz,p,s.g);
 return l*exp(-max(0.,deep)*9.);
}
`;
export const columnMarch=head=>head+skinShape+tone+`
uniform sampler2D lightA,lightB;uniform mat3 stand;uniform vec3 from; // from: the eye as the vent sees it
uniform vec4 shell_;         // the first blow: radius, strength of its cloud
uniform float lid_;
uniform vec4 showAt; // how much of it is left from afar, steps at most
// Small lumps that the map of the skin cannot hold. They hang on the air itself: where it is across the column and when it left the
// vent. That number spreads out as the column grows, so there are two scales of it, one going as the other comes.
const float GRAIN=.62;
vec4 grainAt(vec3 p,bool on,float lod,vec3 sh){
 vec4 a,b;float f;
 if(on){
  vec3 v=(p-capAt())/(cap.z*1.2)+sh;float l=log2(max(blow.x,.05))*1.2,k=floor(l);f=l-k;v*=exp2(-f)/GRAIN*1.1;
  a=textureLod(curl,v+k*vec3(.37,.71,.13),lod);b=textureLod(curl,v*2.+(k+1.)*vec3(.37,.71,.13),lod+1.);
 }else{
  float g=girth(p.y),old=max(ageAt(p.y)/SLOW,.05),l=log2(old),k=floor(l),t0=blow.x-old,s0=.75/(stem.y*GRAIN*SLOW)*exp2(-k);f=l-k;
  vec2 v=(p.xz-axisAt(p.y))/(g*GRAIN);v+=sh.xz/GRAIN;float y=sh.y/GRAIN;
  a=textureLod(curl,vec3(v.x,t0*s0*-1.+y,v.y)+k*vec3(.37,.71,.13),lod);b=textureLod(curl,vec3(v.x,t0*s0*-.5+y,v.y)+(k+1.)*vec3(.37,.71,.13),lod);
 }
 f=smoothstep(.15,.85,f);vec4 m=mix(a,b,f)-vec4(.75,.75,.5,.5);return m/sqrt(f*f+(1.-f)*(1.-f));
}
// Fog where the air has been pressed and lets go again: in layers, for not all of them are moist, and in curtains, torn as it dries up.
// p: a place in the skin, path: metres through it. The fire within shines through it, the disk lights it from its side.
vec4 skinFog(vec3 p,vec3 d,float path){
 vec3 n=normalize(p);vec4 a=textureLod(curl,vec3(n.x,n.y*.30,n.z)*.62+.13,1.),b=textureLod(curl,vec3(p.x*.10,p.y,p.z*.10)/3400.+.37,1.),c=textureLod(curl,n*1.9+a.bab*.25,1.);
 float x=a.b*.62+b.a*.90+(c.r-.72)*.22-.76,thick=sat(x*1.5+.62-shell_.z*1.5)*smoothstep(-.10,.35,n.y);thick*=thick*(3.-2.*thick)*(1.-.6*shell_.z);
 float lit_=sat(.38+.62*dot(n,sunAt)),k=dot(d,sunAt);
 vec3 l=lampLight()*vec3(.80,.81,.84)*lit_*(.75+.25*k*k+1.2*exp(-6.*(1.-k)))*(.80+.28*c.r)+vec3(.026,.033,.046)*(.7+.3*n.y);
 l+=ember.rgb*shell_.w*(.42+1.5*exp(-9.*(1.+dot(n,d))))*(.7+.4*c.r);
 return vec4(l,fog(shell_.y*thick*sqrt(path*220.)*.0036)); // the root, for the edge of a ball of glass is what it must not have
}
void main(){
 if(!lineOfSight())discard;
 vec3 d=way*stand,o=from;fade=showAt.x;
 // Between the flanks of a cylinder round everything, then of the head and of the stem by themselves.
 float top=max(cap.x+cap.z*(blow.x<21.?2.4:1.6),cap.w),t0=0.,t1=end;
 if(abs(d.y)>1.e-5){float a=(-60.-o.y)/d.y,b=(top-o.y)/d.y;t0=max(t0,min(a,b));t1=min(t1,max(a,b));}else if(o.y>top)t1=0.;
 {vec2 c=capAt().xz*.5,e=o.xz-c;float R=max(cap.y*lid.z+cap.z*(blow.x<21.?1.9:1.),girth(cap.w)*1.8)+length(c),A=dot(d.xz,d.xz),B=dot(e,d.xz),C=dot(e,e)-R*R,D=B*B-A*C;if(D<0.)t1=0.;else{D=sqrt(D);t0=max(t0,(-B-D)/A);t1=min(t1,(-B+D)/A);}}
 Sum s=Sum(vec4(0.),1.,0.,0.);
 // The cloud of the first blow: fog in a thick skin of a growing ball, once on this side of it and once on the other.
 float s1=1.e9;vec3 veil=vec3(0.);float va=0.;
 if(shell_.y>0.){
  // It is no perfect ball: how far it has come differs from side to side.
  float B=dot(o,d),C=dot(o,o),R=shell_.x*(.80+.36*textureLod(curl,normalize(o-d*B)*.42+.71,2.).b),D=B*B-C+R*R;
  if(D>0.){
   float ri=R*.72-20.,b=sqrt(D),a=sqrt(max(0.,ri*ri-C+B*B)),m=.5*(a+b),rim_=smoothstep(0.,.55,D/(R*R));rim_*=rim_*(b-a);vec4 q=skinFog(o+d*(-B+m),d,rim_);s1=-B+m;va=q.a;veil=q.rgb;
   if(-B-m>0.&&-B-m<end){q=skinFog(o+d*(-B-m),d,rim_);put(s,-B-m,q.a,q.rgb);}
  }
 }
 vec3 go=vec3(0.);
 if(t0<t1){
 float t=t0+4.,dither=white(gl_FragCoord.xy);
 for(int i=0;i<110;i++){
  if(float(i)>showAt.y)break;
  vec3 p=o+d*t;p.y+=dot(p.xz,p.xz)/(2.*RP);
  if(t>s1){if(s1<end)put(s,s1,va,veil);s1=1.e9;}
  vec2 ua,ub;float a=p.y<cap.w?stemGap(p,ua):1.e9,b=capGap(p,ub);bool on=b<a;float gap=on?b:a,size=on?cap.z*1.2:girth(p.y),edge=size*.030+t*lens.x*.7;
  if(p.y<-40.)gap=max(gap,-40.-p.y);
  float step_=max((gap-size*.05)*.42,edge*.5);
  if(gap<edge+size*.07){
   float lod=max(0.,log2(t*lens.x*2./(size*GRAIN)*96.));vec4 n=grainAt(p,on,lod,vec3(0.));float lump=n.r+.42*n.g*sat(.55+3.*n.b);gap-=size*.24*lump;
   if(gap<edge){
    float thick=sat((edge-gap)/(2.*edge)),al=fog(thick*thick*step_/edge*3.2*(on?lid_:dense(blow.x-ageAt(p.y)/SLOW)));vec4 l=on?textureLod(lightB,ub,0.):textureLod(lightA,ua,0.);
    // Under the roof all light has come a long way through smoke, so there it is soft and lies in every joint.
    if(on&&l.b<.46){float under=smoothstep(.46,.20,l.b),e=.017;vec4 w=.25*(textureLod(lightB,ub+vec2(e,e*.4),0.)+textureLod(lightB,ub+vec2(-e*.4,e),0.)+textureLod(lightB,ub-vec2(e,e*.4),0.)+textureLod(lightB,ub-vec2(-e*.4,e),0.));w.g=.35+.5*w.g;l=mix(l,w,.8*under);lump*=1.-.6*under;}
    vec4 m=grainAt(p,on,lod+.5,sunAt*.035);float face=lump-m.r-.42*m.g*sat(.55+3.*n.b);
    put(s,t,al,lightOn(l,p,d,-gap/size,lump,face,exp(-max(p.y,0.)/ember.w),-.36*exp(-(on?blow.x:ageAt(p.y)/SLOW)/6.)));
    if(s.trans<.02)break;
   }
  }
  t+=step_*(.85+.3*dither);if(t>t1)break;
 }
 }
 if(s.trans>.02&&s1<end)put(s,s1,va,veil);
 {float t=reachOf(s.mean/max(s.c.a,1.e-4))*stretch,y=max(o.y+d.y*t,30.);go=stand*vec3(0.,min(blow.y*SLOW*pow(y,-.3333333),260.),0.);}
 leave(s,go);
}`;

// The gas of the disk as one field in space, at every scale. The sky from close up is made of
// it, the probe that tells the craft how thick the gas is asks it, and effects follow it.
//
// How. The page paints the disk in sheets: the disk itself, seven shells over each of its
// faces, and upright curtains of filaments for the view along the plane. Here the same code
// paints each of them once more on a map of its own, in the frame of the gas and at rest.
// In space they stand as thin layers of hot gas, bent by the swell of the disk. A ray that
// crosses one takes its light and its cover, from any side and at any angle. So from afar it
// is the disk of the still views, and it is the same gas wherever one looks from.
// Closer up, threads, knots and gaps of the same kind go on inside the layers (hole/cloth.glsl.js).
//
// The maps are painted anew every few seconds and ride with the gas in between.
import {sceneKerrBase} from '../page/observatory.js';
import {carve} from '../sky/trace.glsl.js';
import {clothShape} from './cloth.glsl.js';

export const GAS={w:2048,h:1024,sheets:17,first:-1,top:.18};
// Of the map of the flares: its tiles, the radii they span over that of the flares, and by how many units of light time the way around the hole is longer.
export const GLOW={w:768,h:256,tiles:16,from:.32,to:2.15,round:3.1};
// ---- The painter. The page's own functions, asked for one sheet at the place of a texel.
const gasCut=(t,from,to,by)=>{const a=t.indexOf(from),b=t.indexOf(to,a);if(a<0||b<0)throw Error('gas source: '+(a<0?from:to).slice(0,60));return t.slice(0,a)+by+t.slice(b+to.length)};
// Where a texel lies, and how the picture sees it. gasLook.x 1: as from infinitely far, at the
// tilt and turn of cam. 0: as from nowhere in particular, the same all around.
const gasPlace=()=>gasFlow+`
#define gasSoft .05
uniform vec4 gasSheet; // which one (0 the disk, from 1 the shells), its height, height of the curtains, 1/their number in a map. Of the shells: -1 for the far side of the disk, set of the relief
uniform sampler2D gasOver; // cover of the shells above
uniform vec4 gasLand;  // log radius of the first row, height of the map in it, bias of the level, seconds from the time of the set to that of the painter
uniform vec4 gasPane;  // the part of the map to paint: corner and size, as parts of it
uniform vec4 gasLook,gasFree; // see above. Without an eye: rise of the shells, share of the disk's threads in them, rise of the disk, swell round whoever flies there
vec2 spot;float spotTurn,spotDepth=0.,spotAir=0.,spotHeight=0.,spotReach=0.,spotFace=0.,spotRing=0.,spotPlace=0.,spotSwell=1.;vec3 spotLight=vec3(0.),spotGlow=vec3(0.);
float spotRise(){return mix(gasFree.z,abs(sin(cam.x)),gasLook.x);}
uniform sampler2D gasBent;uniform highp sampler2DArray gasLays;
// The direction to a place as if light went without the hole's turn, and the gas had waited for it.
// dir: where on the screen it shows, from above (side 1) or from below. A place behind the hole and
// under the line of sight shows its first image below the hole, every other one there is a second image.
vec3 spotWay(float a,float r,float h,float side,out vec4 bent,out vec2 dir){
 float lie=(log(r)+1.60944)/3.49651,s=sqrt(1.-h*h),turn=0.,sn=max(abs(sin(cam.x)),.00001),cs=cos(cam.x),moved=6.28318531*gasRate(log(r/1.27))*gasHole.w;vec3 n;
 for(int i=0;i<5;i++){
  n=vec3(s*cos(a+turn),s*sin(a+turn),h);dir=vec2(n.x+1.e-6,n.z*cs-n.y*sn);float ct=dot(n,vec3(0.,cs,sn)),second=side<0.&&!(ct<0.&&dir.y<0.)?1.:0.;
  // Right behind the hole one place shows all around it. There a small error must not turn the direction.
  float soft=gasSoft*smoothstep(-.8,-.97,ct);dir.y=(dir.y<0.?-1.:1.)*sqrt(dir.y*dir.y+soft*soft);dir=normalize(dir)*(1.-2.*second);
  bent=textureLod(gasBent,vec2(acos(clamp(ct,-1.,1.))/3.14159265,.5*(clamp(lie,.008,.992)+second)),0.);turn=gasLook.x*(gasHole.x*bent.y-moved*bent.z);
 }
 return n;
}
`;
export const gasShellPaint=()=>{
 const t=sceneKerrBase(),cut=(a,b)=>t.slice(t.indexOf(a),t.indexOf(b));
 let u=t.slice(0,t.indexOf('// The stellar populations and intervening dust'))+cut('// Kerr coordinate flight time with','// Reimage the emitting annuli at each return');
 u=gasCut(u,' for(int i=0;i<int(counts.x);i++){\n  float j=float(6-i);','  float az=(ref.z+dh*(axial/(1.-sq(alt*.5))-bias.x)-cam.y)/tau;\n',` for(int i=0;i<1;i++){
  float j=gasSheet.x-1.,alt=gasSheet.y,t=spotTurn,inv=spot.x,r=1./inv,l=log(r/1.27),az=spot.y;vec2 layerRay=vec2(inv,0.);
  // Every shell has its own swell, as in the page.
  float material=az-launchTime*.014,radial=log(inv);vec4 relief=textureLod(turb,vec2(6.*material+.13*radial,.34*radial+.29*alt),lod+.57+.57*arcAA)-.5;
  float lift_=.024*sin(tau*(14.*material+.81*radial)+3.7*relief.g+.27*launchTime)+.065*relief.a+.048*relief.r;
  alt*=mix(spotSwell,1.+sideOn*clamp(lift_*mix(18.,11.,smoothstep(0.,1.65,arcAA)),-.56,.76),gasLook.x);
`);
 const d=u.indexOf('vec4 disk(float inv');u=u.slice(0,d)+u.slice(d).replaceAll('abs(sin(cam.x))','spotRise()').replaceAll('cos(cam.x)','sqrt(1.-sq(spotRise()))').replaceAll('sign(sin(cam.x))','1.');
 return carve(u,[
  ['const float pi=3.14159265,tau=6.28318531;','const float pi=3.14159265,tau=6.28318531;'+gasPlace()],
  [' vec4 ref=side>0.?h1:h2;\n if(ref.x<=.0||amp<.003||impact>6.5)return underneath;',''],
  [' sideOn*=mix(.64,1.,min(1.,effects.x));',' sideOn*=mix(.64,1.,min(1.,effects.x))*gasLook.x;'],
  // At rest. The shift of the light comes on the way to the eye.
  ['  float g=shiftAt(inv,sign(vel-dh*fm));','  float g=1.;'],
  [' float g=shiftAt(inv,1.-2.*smoothstep(-.008,.008,theta-turnAngle));',' float g=1.;'],
  [' float gRel=shiftAt(inv,1.-2.*smoothstep(-.008,.008,hitAngle-turnAngle));',' float gRel=1.;'],
  // Flares are too quick for these maps. They have one of their own: see gasGlowPaint.
  [' float flare=radiateAt(az,r,0.,stamp);',' float flare=0.;'],
  ['  if(r<2.32 && events.y>0.){','  if(false){'],
  ['  sum+=tr*alpha*emit;\n  tr*=1.-alpha;','  spotLight=emit*alpha;spotDepth=optical;'],
  // Seen along the plane the waves stand across the flow. From everywhere they trail, as the shear has wound them.
  ...[['4.*lane+.32*lift,.176*l',1.4,'.176*l'],['6.*lane+.013*puffs.r,.47*l',2.2,'.47*l'],['tau*(11.*lane+.964*l)',6.5,'.964*l'],['lon+.061*l+.43*hemi,.257*l',1.1,'.257*l'],['tau*(8.*lon+.74*l)',4.7,'.74*l'],['tau*(19.*lon-.54*l)',-11.2,'-.54*l']].map(([a,n,k])=>[a,a.replace(k,`${k[0]==='-'?'+':''}mix(${n.toFixed(1)},${k.slice(0,-2)},gasLook.x)*l`)]),
 ])+`#endif
void main(){
 vec2 place=gasPane.xy+uv*gasPane.zw;float l=gasLand.x+place.y*gasLand.y,r=1.27*exp(l),sn=max(abs(sin(cam.x)),.00001),cs=cos(cam.x),x=place.x+gasLand.w*.0123*rateAt(l),a=x*tau+cam.y,h=gasSheet.y;
 // The swell lifts the shells, and they glow by their height.
 spotSwell=1.+textureLod(gasLays,vec3(place,gasSheet.w),0.).x;h*=spotSwell;
 float side=mix(1.,gasSheet.z,step(.5,gasLook.x));vec4 bent;vec2 dir;vec3 n=spotWay(a,r,side*h,side,bent,dir);float ct=dot(n,vec3(0.,cs,sn));
 impact=max(.02,mix(r,bent.x,gasLook.x));
 dir=normalize(mix(vec2(.98,.2),dir,gasLook.x));sn=mix(gasFree.x,sn,gasLook.x);cs=sqrt(1.-sn*sn);
 axial=0.;turnAngle=15.;spot=vec2(1./r,x);spotTurn=mix(1.4,acos(clamp(ct,-1.,1.)),gasLook.x);stamp=spin.x;lag=0.;
 float lod=max(0.,log2(290./cam.w))+gasLand.z,dx=dir.x*min(1.,impact*inversesqrt(impact*impact+.096)*1.16);
 if(gasSheet.x<.5){
  vec4 c=disk(1./r,a,side,dx,side*dir.y,lod+(side<0.?.6:0.));c.rgb+=transient(1./r,x*tau,side<0.?pi:0.,lod+(side<0.?.47:0.),side<0.?.72:1.);
  spotDepth=-log(1.-clamp(c.a,0.,.985));spotLight=c.rgb;
 }else{
  skin(vec4(0.),dir,0.,spotTurn,sn,cs,side,lod+(side<0.?.4:0.));
  // The threads of the disk go on in the layers over it, leaning.
  if(gasLook.x<1.){
   vec4 c=disk(exp(-.007*gasSheet.x)/r,a+.012*gasSheet.x,1.,dx,dir.y,lod);float d=-log(1.-clamp(c.a,0.,.985)),k=(1.-gasLook.x)*gasFree.y*(1.-.11*gasSheet.x);
   vec3 e=(spotDepth>.0001?spotDepth/(1.-exp(-spotDepth)):1.)*spotLight+k*(d>.0001?d/(1.-exp(-d)):1.)*c.rgb;spotDepth+=k*d;spotLight=e*(spotDepth>.0001?(1.-exp(-spotDepth))/spotDepth:1.);
  }
 }
 // The hot inner flow is thin: it shines and hides little of what is behind the disk. Its own layers
 // still show as if they hid each other: what the shells above took is taken here.
 float thin=gasLook.y*(1.-smoothstep(.71,1.27,r))*smoothstep(.0,.58,hole.w);spotDepth*=1.-thin;spotLight*=exp(-thin*textureLod(gasOver,place,0.).r);
 spotDepth=max(spotDepth,min(.004,spotLight.r));if(spotDepth>.0001)spotLight*=spotDepth/(1.-exp(-spotDepth));
 // Measured against the page: what half the resolution takes from the lower shells, and the view from the pole.
 spotLight*=mix(1.,(side<0.&&gasSheet.x>.5?1.25:1.)*(1.+.14*smoothstep(.105,.62,abs(sin(cam.x)))),gasLook.x);
 frag=vec4(min(spotLight,vec3(6.e4)),spotDepth);
}`;
};
// Its whole cover, before it was made thin.
export const gasOverPaint=`
uniform sampler2D src;
uniform vec4 gasLand,gasLook,hole;
void main(){float r=1.27*exp(gasLand.x+uv.y*gasLand.y);frag=vec4(textureLod(src,uv,0.).a/(1.-gasLook.y*(1.-smoothstep(.71,1.27,r))*smoothstep(.0,.58,hole.w)));}`;
// The corona and the thin air of the view along the plane, on upright cylinders. Two of them share a map.
export const gasVeilPaint=()=>{
 let t='#define AIR_PASS\n'+sceneKerrBase();t=t.slice(0,t.lastIndexOf('void main(){'));
 const from=(x,a,b,by)=>{const i=t.lastIndexOf(x);if(i<0)throw Error('gas source: '+x);t=t.slice(0,i)+gasCut(t.slice(i),a,b,by)};
 from('vec4 atmosphere(',' const float H=.083;','  float az=(atan(cs*ct-dir.y*sn*st,dir.x*st)+weakDrag(t,b)-cam.y)/tau;\n',` vec3 sum=vec3(0.);float T=1.,visible=smoothstep(.002,.042,abs(sn));const float jitter=.5;
 for(int i=0;i<1;i++){
  float r=spotRing,u=1./r,h=spotHeight/.044,ct=spotFace,speed=stamp*.00424,gRel=1.,doppler=transfer(gRel,u)*1.32,az=spotPlace;
  if(abs(h)>=1.87)break;
`);
 from('vec4 corona(',' for(int k=0;k<int(counts.y);k++){','  float w=rateAt(log(r/1.27));',` for(int k=0;k<1;k++){
  float j=gasSheet.x,r=spotRing,d=spotReach,ct=spotFace,st=sqrt(max(0.,1.-ct*ct)),height=spotHeight,az=spotPlace*tau;if(d>1.01||abs(height)>.179)continue;
  float w=rateAt(log(r/1.27));`);
 return carve(t,[
  ['const float pi=3.14159265,tau=6.28318531;','const float pi=3.14159265,tau=6.28318531;'+gasPlace()],
  [' if(a>.56||b>5.2||abs(xy.y)>.86+4.7*a)return c;\n',''],
  ['  float g=shiftAt(1./r,1.);\n  float luminous=','  float g=1.;\n  float luminous='],
  ['smoothstep(-.46,.27,flip*h)','smoothstep(-.46,.27,mix(abs(h),flip*h,gasLook.x))'],
  ['float upper=mix(h,alt*sign(sn),visible);','float upper=mix(abs(alt),mix(h,alt*sign(sn),visible),gasLook.x);'],
  ['  float delta=sweep*r/max(.00001,b)*1.72/float(N);\n  float opacity=1.-exp(-density*delta);','  float delta=1.,opacity=density;spotAir=density;'],
  // A ring of equal arches is a coil spring to an eye that stands beside it. They are of all sizes, and nowhere evenly spaced.
  ['  float pulse=angle*(12.+mod(j*5.,13.))','  float odd=angle+.19*sin(angle*3.+j*2.3)+.11*sin(angle*8.-j*4.1),big=.5+.5*sin(angle*5.+j*1.9+2.*sin(angle*2.-j));\n  float pulse=odd*(12.+mod(j*5.,13.))'],
  ['  archHeight+=.47*loop*','  archHeight+=(.08+1.05*big*big)*loop*'],
  ['  T*=1.-opacity;\n  if(T<.006)break;\n',''],
  [' return vec4(sum*grazingView,mix(1.,T,grazingView));',' spotGlow=sum*grazingView;spotAir*=grazingView;return vec4(0.);'],
  [' float mask=1.-exp(-depth*.69*strength);',' spotDepth=depth*.69*strength;float mask=0.;'],
 ])+`
void main(){
 float y=uv.y/gasSheet.w,j=gasSheet.x+floor(y),r=1.52+.113*j+.0072*j*j;spotPlace=uv.x+gasLand.w*.0123*rateAt(log(r/1.27));float a=spotPlace*tau+cam.y,sn=max(abs(sin(cam.x)),.00001),cs=cos(cam.x);
 spotHeight=(2.*fract(y)-1.)*gasSheet.z;spotRing=r;
 vec4 bent;vec2 dir;vec3 n=spotWay(a,r,spotHeight,1.,bent,dir);float ct=dot(n,vec3(0.,cs,sn));
 spotFace=mix(.6,ct,gasLook.x);spotReach=mix(.3,ct>0.?bent.x/r:9.,gasLook.x);
 sn=mix(.1,sn,gasLook.x);cs=sqrt(1.-sn*sn);stamp=spin.x;lag=0.;impact=1.;axial=0.;
 frag=vec4(0.);if(spotFace<=0.)return;
 dir=vec2(1.,0.);float lod=max(0.,log2(290./cam.w))+gasLand.z,span=(.113+.0144*j)*1.72/r*.76;
 atmosphere(.5,dir,1.,sn,cs,lod);
 vec4 c=corona(vec4(0.),dir,dir,.5,1.,sn,cs,lod);
 vec3 e=c.rgb+spotGlow*span;
 frag=vec4(min(e,vec3(6.e4)),max(spotDepth+spotAir*span,min(.004,e.r)));
}
#endif
`;
};
// Turns per second of the page's clock, by log radius over 1.27, as the page has it.
export const gasFlow=`
uniform vec4 gasHole;   // spin, last stable orbit and horizon in units, how much of light's delay shows
float gasRate(float l){float v=exp(-1.5*l);return .0123*v/max(.38,1.+gasHole.x*.30652*v);}
`;
// The lie of the layers: how the swell lifts them, and how the great eddies carry the fibres.
export const gasLayPaint=()=>gasFlow+`
uniform sampler2D turb,macroFlow;
uniform vec4 gasLand,gasLook,gasFree,cam;
uniform vec2 gasSpot; // where the eye is: turns on the map, radius
uniform vec3 spin;
const float tau=6.28318531;
// The sheets rise and sink only round the eye, where it flies through them. From afar they lie flat, as in the still views.
float swellAt(float x,float r){float a=x-gasSpot.x,b=r*2.*sin(.5*tau*(a-floor(a+.5)));return gasFree.w*(1.-smoothstep(.15,.45,length(vec2(b,r-gasSpot.y))/r));}
// Without the small creases, for eyes that come close.
vec4 calm(sampler2D t,vec2 p,vec2 e,float lod){vec4 s=vec4(0.);float all=0.;for(int i=-4;i<=4;i++)for(int j=-4;j<=4;j++){float w=exp(-.16*float(i*i+j*j));s+=w*textureLod(t,p+vec2(i,j)*e,lod);all+=w;}return s/all;}
void main(){
 float l=gasLand.x+uv.y*gasLand.y,x=uv.x+gasLand.w*gasRate(l),sn=max(abs(sin(cam.x)),.00001),cs=cos(cam.x),y=sin(x*tau+cam.y);
 float facing=-sn*y/sqrt(max(1.e-6,1.-y*y*cs*cs)),show=mix(smoothstep(.0001,.031,sn),1.,smoothstep(.0,.13,facing));
 float sideOn=mix(1.4*swellAt(uv.x,1.27*exp(l)),pow(1.-smoothstep(.032,.375,sn),2.)*smoothstep(-.052,.22,facing)*show,gasLook.x);
 float material=x-spin.x*.014,radial=-log(1.27)-l;
 vec2 at=vec2(6.*material+.13*radial,mix(2.4,.34,gasLook.x)*radial+.29*.03);vec4 relief=mix(calm(turb,at,vec2(.011),3.5),textureLod(turb,at,.8),gasLook.x)-.5;
 float swell=sin(tau*(14.*material+mix(8.3,.81,gasLook.x)*radial)+3.7*relief.g+.27*spin.x),lift=.024*swell+.065*relief.a+.048*relief.r;
 vec4 flow=calm(macroFlow,vec2(x,(l+1.735)/3.36),vec2(.0039,.0069),0.);
 frag=vec4(sideOn*clamp(lift*18.,-.56,.76),flow.xyw);
}`;
// A smooth reading of that map, for what is close. The card's own filter knows 256 places between two cells: too few,
// near threads would get teeth.
const gasSmooth=`
uniform highp sampler2DArray gasLays;
vec4 gasSpline(vec2 p,float set){
 ivec2 n=textureSize(gasLays,0).xy;vec2 q=p*vec2(n),c=floor(q),f=q-c-.5,a=.5-f,b=.5+f;ivec2 i=ivec2(c);vec3 X=vec3(.5*a.x*a.x,.75-f.x*f.x,.5*b.x*b.x),Y=vec3(.5*a.y*a.y,.75-f.y*f.y,.5*b.y*b.y);
 ivec3 x=(i.x+ivec3(-1,0,1))&(n.x-1),y=clamp(i.y+ivec3(-1,0,1),0,n.y-1);int k=int(set);
 return Y.x*(X.x*texelFetch(gasLays,ivec3(x.x,y.x,k),0)+X.y*texelFetch(gasLays,ivec3(x.y,y.x,k),0)+X.z*texelFetch(gasLays,ivec3(x.z,y.x,k),0))
  +Y.y*(X.x*texelFetch(gasLays,ivec3(x.x,y.y,k),0)+X.y*texelFetch(gasLays,ivec3(x.y,y.y,k),0)+X.z*texelFetch(gasLays,ivec3(x.z,y.y,k),0))
  +Y.z*(X.x*texelFetch(gasLays,ivec3(x.x,y.z,k),0)+X.y*texelFetch(gasLays,ivec3(x.y,y.z,k),0)+X.z*texelFetch(gasLays,ivec3(x.z,y.z,k),0));
}
`;
// The swell alone, so fine that it can be read plainly.
export const gasRisePaint=gasSmooth+`
uniform vec4 gasLook,pick;
void main(){frag=vec4(gasLook.x>.5?textureLod(gasLays,vec3(uv,pick.x),0.).x:gasSpline(uv,pick.x).x,0.,0.,1.);}`;
// How the great eddies carry the threads, so fine that it can be read plainly: turns and log radius.
export const gasDriftPaint=gasSmooth+`
uniform vec4 pick;
void main(){vec4 s=gasSpline(uv,pick.x);frag=vec4(s.y,pick.y*s.z,0.,1.);}`;
// Light over four decades, warmth and cover in four bytes. The means of the levels are taken
// before, in true light.
export const gasPackPaint=`
uniform sampler2D src,gasTone;
uniform vec4 pick; // which level, 1 to bring the light to that of the still views
float noise(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
 vec4 c=textureLod(src,uv,pick.x);float T=4120./log(2.346/clamp(c.g/max(c.r,1.e-6),.0001,2.2));
 if(pick.y>.5){vec2 k=textureLod(gasTone,uv,0.).rg;c.r*=k.x;T+=(k.y-1.)*min(T,3000.);}
 vec3 k=vec3(sqrt(sqrt(clamp(c.r/64.,0.,1.))),clamp((T-1000.)/7000.,0.,1.),pow(clamp(c.a/6.,0.,1.),1./3.));
 frag=vec4(k+(noise(gl_FragCoord.xy)-.5)/1023.,1.);
}`;
// How bright and how warm the gas is at large, seen from above through all of its sheets: what a map of one look shows, and out of two of them by how much
// the light of the near look has to grow or fall to be that of the still views. The bands of the disk then lie where they lay from afar.
export const gasSumPaint=`
uniform sampler2D src;
void main(){vec4 c=textureLod(src,uv,0.);float shut=exp(-min(c.a,30.));frag=vec4(c.rg*(c.a<.001?1.:(1.-shut)/c.a),0.,shut);}`; // red and green, which tell the warmth
export const gasTonePaint=`
uniform sampler2D far_,own_;
uniform vec4 pick; // how wide the look round is: turns, height of the map. The least and the most
void main(){
 vec4 s=vec4(0.);for(int i=-6;i<=6;i++)for(int j=-6;j<=6;j++){vec2 o=vec2(i,j)/3.,p=uv+o*pick.xy;float w=exp(-.5*dot(o,o));s+=w*vec4(textureLod(far_,p,1.).rg,textureLod(own_,p,1.).rg);}
 s+=vec4(1.e-5,2.e-6,1.e-5,2.e-6);vec2 T=1./log(2.346/clamp(s.yw/s.xz,.01,2.));frag=vec4(clamp(s.x/s.z,pick.z,pick.w),clamp(T.x/T.y,.75,1.45),0.,1.);
}`;
// ---- The field. It needs the maps of gasMaps() and the values of gasVars().
//
// gasLeg is made for marching: one leg of a ray, from at-way/2 to at+way/2 (radius, sine of the
// latitude over the disk, azimuth), ds long. Every layer the leg crosses counts in full and is looked up where the
// leg meets it, so legs may be long. Set gasTread=vec2(99.) where a ray begins or legs are left out.
// It hands the first layers that a ray meets on to hole/keen.glsl.js, which paints them for every pixel, and
// gives the optical depth of the leg and the light of all else in it at rest.
// gasAt is the same gas for those who only have a point: its density in a cube of a given size.
export const gasShape=gasFlow+gasSmooth+clothShape+`
uniform highp sampler2DArray gasSheets,gasRises,gasDrift;
uniform vec4 gasSpan;   // log radius of the first row, 1/height of the maps in it, the page's clock, turn of the gas against the axes of the disk
uniform vec4 gasSets;   // seconds since the two sets were painted, share of the second, 1/width of a map
uniform vec4 gasPass;   // how far the change from one to the other has come, 1 if the second comes in, share of it that a place takes
uniform vec4 gasSeeds;  // where the threads of each set begin on the cloth
const float gasTop=.18,gasTau=6.28318531;
uniform vec4 gasFine;   // where the swell of the layers begins and is full by width of a pixel over radius
uniform vec4 gasFall[5]; // the fall from the edge to the horizon: see gasPlunge
uniform vec4 gasThinly;  // depth per unit of what falls and of what hangs over the disk, light and warmth of it
uniform highp sampler2DArray gasGlow; // the flares: see gasGlowPaint
uniform vec4 gasGlare; // log radius of its first row, 1/height in it, how late the light is that shows the second set, radius of the flares while one burns
float gasShell(float h){float x=abs(h);return sign(h)*(x<.005?x*200.:1.+(sqrt(3.969e-5+.00324*(x-.005))-.0063)/.00162);}
float gasHeight(float j){float x=abs(j);return sign(j)*(x<1.?.005*x:.005+(x-1.)*(.0063+.00081*(x-1.)));}
float gasVeil(float r){return (sqrt(.012769+.0288*(max(r,1.08)-1.52))-.113)/.0144;}
float gasRing(float k){return 1.52+k*(.113+.0072*k);}
vec3 gasWarm(float T){vec3 x=vec3(1.,2.346,5.979)/(exp((22135./clamp(T,1150.,11200.))*vec3(1.,650./548.,650./455.))-1.);return x/x.r;}
vec3 gasTake(vec3 c){return vec3(64.*c.r*c.r*c.r*c.r,1000.+7000.*c.g,6.*c.b*c.b*c.b);} // red light, warmth, cover
vec3 gasMixed(vec3 a,vec3 b,float k){float s=mix(a.x,b.x,k);return vec3(s,mix(a.x*a.y,b.x*b.y,k)/max(s,1.e-6),mix(a.z,b.z,k));}
// How much of the second set shows at a place. x: turns on the maps of both. A new set comes in strand by strand, long ones that lie along the
// way of the gas as its own threads do, so that it never changes everywhere at once and no patch shows. Where only one shows the other is not read.
float gasShare(vec2 x,float L){
 float p=gasPass.x,on=gasPass.y;if(p<=0.||p>=1.)return p>=1.?on:1.-on;
 float q=on>.5?x.y:x.x,a=sin(gasTau*(5.*q+17.*L)+2.1*sin(gasTau*(4.*q-6.1*L))+1.2*sin(gasTau*(13.*q+9.7*L))),b=sin(gasTau*(-7.*q+31.*L)+1.9*sin(gasTau*(6.*q+8.3*L))+1.3*sin(gasTau*(17.*q-12.7*L))),t=(.5+.25*(a+b))*(1.-gasPass.z),k=smoothstep(t,t+gasPass.z,p);
 return on>.5?k:1.-k;
}
// A curtain. x: turns, for each set of maps. The second one follows the first by 17 layers.
vec3 gasDrape(vec2 x,float y,float k,float lod,float set){vec3 a=vec3(0.),b=a;if(set<1.)a=gasTake(textureLod(gasSheets,vec3(x.x,y,k),lod).rgb);if(set>0.)b=gasTake(textureLod(gasSheets,vec3(x.y,y,k+17.),lod).rgb);return set<=0.?a:set>=1.?b:gasMixed(a,b,set);}
// Where on the maps the layer at height j of one set is, seen by light that goes to way: turns and which map. The disk has two faces, the
// sheets under it are those over it, a piece farther round.
vec2 gasMapOf(float j,float x,float way,float set){float k=floor(abs(j)+.5);return vec2(k>.5&&j<0.?x+.37:x,(k<.5&&way>0.?16.:k)+17.*set);}
vec3 gasOne(float j,float x,float y,float lod,float way,float set){vec2 m=gasMapOf(j,x,way,set);return gasTake(textureLod(gasSheets,vec3(m.x,y,m.y),lod).rgb);}
vec3 gasBoth(float j,vec2 x,float y,float lod,float way,float set){vec3 a=vec3(0.),b=a;if(set<1.)a=gasOne(j,x.x,y,lod,way,0.);if(set>0.)b=gasOne(j,x.y,y,lod,way,1.);return set<=0.?a:set>=1.?b:gasMixed(a,b,set);}
float gasRise(vec2 x,float y,float set){float a=0.,b=0.;if(set<1.)a=textureLod(gasRises,vec3(x.x,y,0.),0.).r;if(set>0.)b=textureLod(gasRises,vec3(x.y,y,1.),0.).r;return mix(a,b,set);}
// The same without the steps of the map: for what is handed on, where a hair's breadth of height moves the threads by pixels.
float gasRiseBy(vec2 x,float y,float set){float a=0.,b=0.;if(set<1.)a=gasSpline(vec2(fract(x.x),y),0.).x;if(set>0.)b=gasSpline(vec2(fract(x.y),y),1.).x;return mix(a,b,set);}
float gasGround(float x,float late,float L){vec2 m=x-(gasSets.xy-late)*gasRate(L);return gasRise(m,(L-gasSpan.x)*gasSpan.y,gasShare(m,L));}
// How far the great eddies have carried the threads of one set from where they were, in turns and log radius, at x turns and log radius L.
vec2 gasDrifted(float x,float L,float set,out mat2 s){
 vec2 e=vec2(1./gasTau,gasSpan.y)*vec2(2048.,1024.),p=vec2(x,(L-gasSpan.x)*gasSpan.y)*vec2(2048.,1024.)-.5;ivec2 i=ivec2(floor(p)),k=ivec2((i.x+1)&2047,clamp(i.y+1,0,1023));vec2 f=p-vec2(i);i=ivec2(i.x&2047,clamp(i.y,0,1023));int n=int(set);
 vec2 A=texelFetch(gasDrift,ivec3(i,n),0).xy,B=texelFetch(gasDrift,ivec3(k.x,i.y,n),0).xy,C=texelFetch(gasDrift,ivec3(i.x,k.y,n),0).xy,D=texelFetch(gasDrift,ivec3(k,n),0).xy;
 s=mat2(mix(B-A,D-C,f.y)*vec2(gasTau,1.)*e.x,mix(C-A,D-B,f.x)*vec2(gasTau,1.)*e.y);return clamp(mix(mix(A,B,f.x),mix(C,D,f.x),f.y),-.5,.5);
}
// The threads of one set in the layer at height j. q: turns and log radius, with the drift in them.
vec3 gasWoven(float j,vec2 q,float set,vec2 a,vec2 b,out vec2 pull){return clothAt(q,clothKind(j),(set<.5?gasSeeds.xy:gasSeeds.zw)+vec2(.599,.149)*(j+8.),a,b,pull);}
vec3 gasThread(float j,float x,float L,float set,vec2 a,vec2 b,out vec2 pull){mat2 s;vec2 q=vec2(x,L)+gasDrifted(x,L,set,s);return gasWoven(j,q,set,a+s*a,b+s*b,pull);}
// What is left of it over the disk and between its edge and the horizon: hot, and so thin that it hides nothing.
// Only its threads show, there is no haze. Inside it runs along the lines of the fall. p: radius, height, azimuth less the turn of the gas.
vec2 gasFallen(float r){
 float x=log(clamp((r-gasFall[3].x)*gasFall[3].y,.004,1.)),x2=x*x;
 return vec2(gasFall[0].x+x*gasFall[0].y+x2*(gasFall[0].z+x*gasFall[0].w+x2*(gasFall[1].x+x*gasFall[1].y)),gasFall[1].z+x*gasFall[1].w+x2*(gasFall[2].x+x*gasFall[2].y+x2*(gasFall[2].z+x*gasFall[2].w)));
}
vec2 gasLine(vec3 p,float late){
 vec2 f=gasFallen(p.x);float past=-late*gasFall[4].y-f.x,round_=(p.z-f.y-gasFall[3].z*past-gasFall[3].w)/gasTau;
 return vec2(gasFall[4].x+.21*past+2.*round_,5.*round_+1.7*p.y);
}
vec2 gasThin(vec3 from,vec3 to,vec3 mid,vec2 lates,float ds,float wide,float crest){
 float r=mid.x,q=(r-gasFall[3].x)*gasFall[3].y,in_=1.-smoothstep(.35,.95,q),h=mid.y,H=h*h,n=ds*in_*exp(-110.*H)*smoothstep(0.,.05,q);
 // Over the disk it is a veil that hangs on the crests of the waves.
 vec2 all=vec2(ds*gasThinly.y*smoothstep(.035,.08,abs(h))*exp(-150.*H)*(1.-smoothstep(.09,.128,abs(h)))*smoothstep(.7,1.,r)*(1.-smoothstep(3.6,5.,r))*(1.-in_)*crest);
 if(n>1.e-5){vec2 A=gasLine(from,lates.x),B=gasLine(to,lates.y),d=B-A,C=gasLine(mid,.5*(lates.x+lates.y));vec2 x=textureGrad(gasCloth,vec3(C,2.),d,vec2(-d.y,d.x)/max(length(d),1.e-6)*max(wide,2.e-4)).xy;all+=n*gasThinly.x*max(vec2(0.),x-vec2(1.1,.8));}
 return all;
}
// The gas in a cube around a point: every sheet stands for the room up to the middle between it and its neighbours.
void gasAt(float r,float h,float az,float time,float size,out float rho,out vec3 light,out float heat){
 rho=0.;light=vec3(0.);heat=2000.;
 float L=log(max(r,.05)/1.27),y=(L-gasSpan.x)*gasSpan.y,rate=gasRate(L),late=gasHole.w*max(0.,gasSpan.z-time),wide=size/r,lod=max(0.,log2(wide/(gasTau*gasSets.w)));late/=1.+late*late/400.;
 vec2 x=(az-gasSpan.w)/gasTau-(gasSets.xy-late)*rate,sum=vec2(0.);vec2 pull;float share=gasShare(x,L),set=share>.5?1.:0.,up=1.+gasRise(x,y,share),g=h/up,z=gasShell(g),reach=.5*max(wide/up,gasHeight(z+.5)-gasHeight(z-.5)),low=floor(gasShell(g-reach)+.5),top=gasShell(g+reach);
 for(float i=0.;i<15.;i+=1.){
  float j=low+i,a=gasHeight(j-.5),b=gasHeight(j+.5),n=max(0.,min(b,g+reach)-max(a,g-reach))/(b-a);if(a>g+reach)break;if(n<=0.||abs(j)>7.4)continue;
  vec3 c=gasBoth(j,x,y,lod,1.,share),f=gasThread(j,fract(set>.5?x.y:x.x),L,set,vec2(wide,0.),vec2(0.,wide),pull);
  c*=vec3(n*f.x,1.,n*f.y);sum+=c.x*vec2(1.,c.y);rho+=c.z;
 }
 if(sum.x>0.){heat=sum.y/sum.x;light=gasWarm(heat)*sum.x/max(rho,1.e-4);}rho/=2.*reach*up*r;
}
`;
// What a flare adds to a layer. c: its light, warmth and cover. Gives the share of the flare in its light.
export const gasFlare=`
float gasLit(inout vec3 c,float j,float x,float L,float late){
 float tile=min(floor(abs(j)+.5),7.);vec3 q=textureLod(gasGlow,vec3(x,(L-gasGlare.x)*gasGlare.y,tile+8.*step(gasGlare.z,late)),0.).rgb;
 float y=c.x*q.r*(c.z+(tile<.5?.7:0.))/(c.x+q.b*c.z+1.e-6);c.y=(c.x*c.y+y*q.g)/(c.x+y+1.e-9);c.x+=y;return y/(c.x+1.e-9);
}
bool gasFlares(float r){return r>gasGlare.w*${GLOW.from}&&r<gasGlare.w*${GLOW.to};}
`;
export const KEPT=7,MORE=3; // so many layers of a ray are handed on: the card takes eight pictures at once. So many more it may meet in one leg
export const gasLeg=gasFlare+`
// Each layer: turns and log radius with the drift of its threads in them, that drift, and in one number its name (8 bits), 1 if it lies under the
// disk, 1 if the light comes from farther in, which set of maps the drift is from, what gets through to it (8 bits), how much of it shows (5) and how late it is (8).
uvec4 gasKept[${KEPT+MORE}];vec4 gasOwed[${KEPT+MORE}]; // of each its light, warmth and what it lets through, should it have to be taken back
int gasCount=0,gasPlane=0,gasWave=0,gasLast=0; // how many, how often the ray has gone through the disk, 1 from the second wave on that it meets there, name of the last one
vec2 gasRay=vec2(0.);  // for what is handed on: 1 or -1 as the light comes from outside or from farther in, 1 to hand on
float gasAside=1.;     // what gets through all that is not handed on
float gasKeptLight=0.; // light of what this leg handed on
float gasLight=1.,gasShift=1.,gasSeen=1.; // how bright light from here is to the eye: the share that its shift and the open eye have in it, the shift, that of the whole view
float gasFired=0.;     // share of flares in the light of the last leg
float gasSpread=0.;    // light that goes round the hole: how far the places of neighbours lie apart there, in radians
float gasShown(vec3 c){return c.x*gasLight*eyeGlow(gasShift*max(c.y,1000.),gasSeen);}
vec2 gasTread=vec2(99.);vec4 gasFoot;vec3 gasThen;float gasShut=0.; // where the last leg ended: in layers (and whether the rest is known), in space, with the width of the pixel, and how late (there, in the middle of the leg, its length). How much the midplane near by hides of what lies beyond the disk
void gasStep(vec3 at,vec3 way,float ds,float time,float size,out float depth,out vec3 light,out float heat){
 depth=0.;light=vec3(0.);heat=2000.;gasKeptLight=0.;
 // The path is bent. Its legs meet end to end, and the middle of each tells how far it bows out.
 // A first leg this short starts at the eye.
 bool on=gasTread.y<90.,eye=ds<.0025;vec3 from=on?gasFoot.xyz:at-.5*way,to=from+way,bow=at-.5*(from+to);bow.z-=gasTau*floor(bow.z/gasTau+.5);bow*=4.;
 float s0=on?gasFoot.w:eye?0.:size,s1=max(0.,2.*size-s0),past=max(0.,gasSpan.z-time),p0=on?gasThen.x:eye&&past<8.*ds?0.:past,p1=max(0.,on?past+ds*(past-gasThen.y)/(ds+gasThen.z):2.*past-p0);gasFoot=vec4(to,s1);gasThen=vec3(p1,past,ds);
 // No sheet rises higher than this.
 if(from.y*to.y>0.&&min(abs(from.y),abs(to.y))>.128){gasTread=vec2(99.,0.);return;}
 vec2 lates=gasHole.w*vec2(p0,p1);lates/=1.+lates*lates/400.;float r=at.x;
 // Half of the leg's length is not where its middle lies: skew tells how the clock runs along it.
 vec3 round_=vec3(1.,r,r);float skew=clamp(dot(bow*round_,way*round_)/max(dot(way*round_,way*round_),1.e-12),-.9,.9);
 float fine=log2(size/(gasTau*r*gasSets.w)),lod=max(0.,fine),near=1.-smoothstep(gasFine.y,gasFine.x,size/r);
 vec2 sum=vec2(0.);float open=1.,fired=0.;bool lit=gasFlares(r);gasFired=0.;
 // The layers over and under the disk. The ground of the leg's end serves the next leg as well.
 // Among the waves a leg may pass through the crest of a sheet and come out of it again. A parabola through its ends and its
 // middle tells where it turns: line.x*t*t+line.y*t+z0. How deep it is inside there is looked up, for that is where the sheet ends.
 // (Written as a loop over these four places Direct3D builds a program that puts every layer at the ends of the legs: seen, and not to be tried again.)
 float l0=log(max(from.x,.05)/1.27),l1=log(max(to.x,.05)/1.27),z0=gasTread.x,rise=gasGround((to.z-gasSpan.w)/gasTau,lates.y,l1),z1=gasShell(to.y/(1.+rise));
 if(z0>90.)z0=gasShell(from.y/(1.+gasGround((from.z-gasSpan.w)/gasTau,lates.x,l0)));
 gasTread=vec2(z1,0.);
 vec2 line=vec2(0.,z1-z0);float hollow=1.,tip=-1.e3,over=9.;
 if(near>0.){
  float zm=gasShell(at.y/(1.+gasGround((at.z-gasSpan.w)/gasTau,mix(lates.x,lates.y,.5+.25*skew),log(max(r,.05)/1.27))));line=vec2(2.*(z0+z1-2.*zm),4.*zm-3.*z0-z1);
  if(abs(line.x)>1.e-4){
   over=-.5*line.y/line.x;hollow=line.x>0.?1.:-1.;tip*=hollow;
   if(abs(over-.5)<1.1){vec3 q=from+way*over+bow*over*(1.-over);tip=gasShell(q.y/(1.+gasGround((q.z-gasSpan.w)/gasTau,mix(lates.x,lates.y,over+skew*over*(1.-over)),log(max(q.x,.05)/1.27))));}
  }
 }
 bool turns=over>0.&&over<1.;float zt=turns?tip:z1,n0=abs(floor(zt)-floor(z0)),n1=abs(floor(z1)-floor(zt));
 for(float i=0.;i<15.;i+=1.){
  if(i>=n0+n1)break;
  bool second=i>=n0;float za=second?zt:z0,turn=second?z1-zt:zt-z0,j=turn>0.?floor(za)+1.+(second?i-n0:i):floor(za)-(second?i-n0:i),off=0.,go;if(abs(j)>7.4)continue;
  vec3 p;float L,rate,late,x,y,share;vec2 m;
  // Where the leg meets it, first on the parabola. What the waves do beside that is found there and counted in, twice where the
  // layer is close: a hair's breadth of height moves its threads by pixels.
  float far_=smoothstep(4.e-5,4.e-4,size/r);bool mid_=abs(j)<.5,fine_=far_<1.;int tries=near>0.&&!mid_?2:0;
  for(int k=0;;k++){
   // The plane of the disk itself has no waves, there the path alone counts. A crest of the sheets over it tells nothing of where the path meets it.
   vec3 c=mid_?200.*vec3(-bow.y,way.y+bow.y,from.y):vec3(line,z0+off-j);
   float h=c.z,w=sqrt(max(0.,c.y*c.y-4.*c.x*h)),q=-.5*(c.y+(c.y<0.?-w:w)),t1=abs(c.x)>1.e-4?q/c.x:9.,t2=abs(q)>1.e-9?h/q:over;
   go=clamp(turns&&(!mid_||min(t1,t2)>=0.&&max(t1,t2)<=1.)?(second?max(t1,t2):min(t1,t2)):abs(t2-.5)<=abs(t1-.5)?t2:t1,0.,1.);
   p=from+way*go+bow*go*(1.-go);L=max(gasSpan.x,log(max(p.x,.05)/1.27));rate=gasRate(L);late=mix(lates.x,lates.y,go+skew*go*(1.-go));x=(p.z-gasSpan.w)/gasTau+late*rate;y=(L-gasSpan.x)*gasSpan.y;m=x-gasSets.xy*rate;if(k==0)share=gasShare(m,L);
   if(k>=tries)break;
   off+=clamp(gasShell(p.y/(1.+(fine_?gasRiseBy(m,y,share):gasRise(m,y,share))))-j,-.5,.5);
  }
  // Where a wave turns away from the ray its edge would show, and only as finely as the rays lie. It fades there.
  float soft=abs(j)<.5||near<=0.?1.:smoothstep(0.,18.,hollow*(j-tip)*(.0063+.00162*(abs(j)-1.))*r/size);if(soft<=0.)continue;
  // A ray stands for all that lies between it and the next ones, and that is a long piece of a sheet that it only grazes. One place in it would
  // give single bright cells. So it reads the mean, but for light that has gone round the hole and is drawn out to threads.
  float graze=length(way*vec3(1.,r,r))/max(abs(way.y)*r,1.e-6);
  vec3 c=gasBoth(j,m,y,gasRay.y>.5?clamp(fine+1.6+log2(clamp(graze,1.9,40.)),0.,9.):clamp(max(lod,log2(max(gasSpread,1.e-6)/(gasTau*gasSets.w))),0.,9.),way.y,share);
  // The name of a layer is its place in the order in which rays meet them: from the disk outward, back to it, through it, and so on.
  // Neighbours know the same layer by it. After the crest of a wave the next one may follow. From the third on they count as all else does.
  bool own=abs(j)<.5,back=own||j*turn<0.;int place=own?55:int(back?23.-abs(j):abs(j))+32*gasWave,name=gasPlane*64+place+1;if(name<=gasLast&&gasWave<1){gasWave=1;name+=32;}
  bool first=name>gasLast;gasLast=max(gasLast,name);if(own){gasPlane++;gasWave=0;}
  // Most sheets are all but empty at most places: only what shows is handed on. Neighbours have to agree, or bright places fall
  // into dots: so it is not the place alone that counts but as much round it as lies between the rays.
  bool hand=gasRay.y>0.&&first&&name<255&&gasCount<${KEPT+MORE};
  // What hangs close before the eye is drawn large, and soft spots would show there. A sheet that runs along the way of sight between two
  // rows of rays is known to one of them alone, and has to stay with the rest. All of this comes on softly, or a bright knot in a sheet that
  // is empty round it would be handed on by a single ray and stand there as a dot.
  float shows=gasRay.y;if(hand&&!own)shows*=(1.-smoothstep(.16,.45,4.*size/r*graze))*smoothstep(.4,1.,max(c.z/mix(.02,.18,far_),gasShown(c)/mix(.01,.05,far_)));hand=hand&&shows>.016;
  c.xz*=soft;float shut=exp(-min(c.z,30.)),e=open*(c.z<.001?1.:(1.-shut)/c.z)*c.x;
  if(hand){
   mat2 s;bool two=share>.5;vec2 drift_=gasDrifted(fract(two?m.y:m.x),L,two?1.:0.,s);
   gasKept[gasCount]=uvec4(floatBitsToUint(x+drift_.x),floatBitsToUint(L+drift_.y),packSnorm2x16(2.*drift_),uint(name)|((own?turn>0.:j<0.)?256u:0u)|(gasRay.x<0.?512u:0u)|(two?1024u:0u)|uint(255.*sqrt(clamp(gasAside,0.,1.))+.5)<<11u|uint(31.*soft*shows+.5)<<19u|uint(min(late,15.)*17.+.5)<<24u);
   gasOwed[gasCount]=vec4(e*shows,c.y,1.-(1.-shut)*shows,0.);gasCount++;gasKeptLight+=e*shows;
   if(shows<1.){sum+=e*(1.-shows)*vec2(1.,c.y);gasAside*=1.-(1.-shut)*(1.-shows);}
  }else{
   if(lit){float l=c.x;fired=max(fired,gasLit(c,j,(p.z-gasSpan.w)/gasTau,L,late));e*=c.x/max(l,1.e-9);}
   sum+=e*vec2(1.,c.y);gasAside*=shut;
  }
  // As much as if the hot inner flow had not been made thin.
  if(abs(j)<.5)gasShut+=5.*near*c.z/(1.-.6*(1.-smoothstep(.71,1.27,p.x))*smoothstep(0.,.1116,gasHole.x));
  open*=shut;depth+=c.z;
 }
 // The curtains. Who looks down on them sees nothing of them.
 if(near<1.&&r>1.2&&r<5.4&&abs(at.y)<gasTop){
  float q=max(abs(way.x),1.e-6),v0=floor(gasVeil(r-.5*q)),k=floor(gasVeil(r+.5*q)),m=k-v0,c0=min(1.,q/ds);
  if(m>0.&&k>-1.5&&k<14.5){
   m*=(1.-smoothstep(.86,1.01,sqrt(1.-c0*c0)))*(1.-near);
   vec3 p=at+way*clamp((gasRing(k)-r)*sign(way.x)/q,-.5,.5);float x=k+1.;
   float L=log(max(p.x,.05)/1.27);vec2 q_=(p.z-gasSpan.w)/gasTau-(gasSets.xy-mix(lates.x,lates.y,.5))*gasRate(L);
   vec3 c=m*gasDrape(q_,.5*(mod(x,2.)+.5+.5*clamp(p.y/gasTop,-.99,.99)),8.+floor(.5*x),lod,gasShare(q_,L));
   c.y/=m;float shut=exp(-min(c.z,30.));sum+=open*(c.z<.001?1.:(1.-shut)/c.z)*c.x*vec2(1.,c.y);open*=shut;depth+=c.z;gasAside*=shut;
  }
 }
 if(gasThinly.z>0.){vec3 o=vec3(0.,0.,gasSpan.w);float crest=clamp(1.4*rise+.15,0.,1.);vec2 x=gasThin(from-o,to-o,at-o,lates,ds,size/r,crest*crest);if(x.y>0.){sum+=open*x.x*gasThinly.z*vec2(1.,gasThinly.w);open*=1.-min(x.y,.5);depth+=x.y;gasAside*=1.-min(x.y,.5);}}
 if(sum.x>0.){gasFired=fired;heat=sum.y/sum.x;light=gasWarm(heat)*(sum.x/(depth<.001?max(depth,1.e-6):1.-open));}
}
`;
// ---- The maps on the card.
// The flares, by the page's own rule (ignition and heating there), on a map of their own that is painted for every frame. Every ten units
// of the clock one ignites at the inner edge: a kernel that swells, fronts that run out of it, streams that wind about it, and a loop that
// rises and sinks. The map has a tile for the disk and one for each shell over it, azimuth across and radius up, each place as the eye sees
// it by the time its light takes. A second set of tiles is for light that has gone around the hole and shows the same flare later. Red: how
// much more light a layer gives at most, green: how warm, blue: at what glow of its own half as much.
export const gasGlowPaint=`
uniform vec4 gasFlares[2]; // the one of the clock and the one that was asked for: when, azimuth and radius at the start, 0 while nothing of it is to be seen
uniform vec4 gasGlare;
uniform vec4 eyeThere; // the eye: radius, sine of the latitude, azimuth, and what a unit of light time is on the clock
uniform vec4 pick;     // the clock, how much later this light comes, how high the layer is in scales of the shells, how thin the hot inner flow is made
const float turn_=6.28318531;
float bell(float x){return exp(-x*x);}
void main(){
 float a=uv.x*turn_,r=1.27*exp(gasGlare.x+uv.y*${Math.log(GLOW.to/GLOW.from).toFixed(6)}),s=sqrt(1.-eyeThere.y*eyeThere.y),both=eyeThere.x+r,f=0.;
 float d=length(eyeThere.x*vec3(s*cos(eyeThere.z),s*sin(eyeThere.z),eyeThere.y)-r*vec3(cos(a),sin(a),0.)),time=pick.x-eyeThere.w*(d+.3849*log((both+d)/max(both-d,.001))+pick.y);
 for(int i=0;i<2;i++){
  vec4 F=gasFlares[i];float age=time-F.x,t=max(0.,age),dr=r-F.z+.052*t;if(F.w<=0.||age<-.53||age>4.||abs(dr)>1.3)continue;
  float x=a-F.y-.091*age-.018*t*t;x-=turn_*floor(x/turn_+.5);float da=x+dr*(.42+.32*t),dist=length(vec2(dr,da*.82));if(dist>1.3)continue;
  float front=dist-.33*t+.012*sin(x*43.+24.*dr),braid=dr+.106*sin(da*18.+t*4.32)+.027*cos(da*46.-t*3.),lift=(.052+.82*(1.-exp(-3.3*(t+.14)))*exp(-.47*t))*max(0.,1.-da*da/.018769);
  f+=F.w*smoothstep(-.53,-.03,age)*exp(-t*1.41)*(1.-smoothstep(2.8,4.,age))*(.74*bell(da/(.066+.063*t))*bell(dr/(.098+.038*t))+.045*bell(dist/.3)
   +.259*(bell(front/(.016+.028*t))+.45*bell((front+.054)/.021))*exp(-2.74*dist)
   +1.51*bell((pick.z-lift)/.184)*bell(da/.165)*bell(dr/.078)+.81*(bell(braid/.019)+.53*bell((braid+.042)/.014))*bell(da/.177));
 }
 float B=1.02+1.96*smoothstep(.28,.94,1./r),thin=pick.w*(1.-smoothstep(.71,1.27,r));
 frag=pick.z>0.?vec4(6.16*B*f/(1.-thin),2790.+1750.*sqrt(f),.6*B,1.):vec4(17.1*B*f,2690.+2460.*sqrt(f),B,1.);
}`;

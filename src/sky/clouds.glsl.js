// Shaders of the cloud deck: its weather, its maps, the march through it.
import {airShape} from './air.glsl.js';
import {skyShade,skyShape} from './trace.glsl.js';
import {globeShapeHead,ownClock} from '../world/globe.glsl.js';
import {mapShape} from '../world/planet.glsl.js';

// Weather of the low-orbit view. weatherSource computes it as the original does.
// Outside the two cyclones it only drifts, so it is kept as one mip-mapped sheet,
// and the cyclones turn in windows of their own. One lookup then stands in for
// three and their trigonometry.
const weatherSource=`
uniform sampler2D weatherMap;
vec2 cyclone(vec2 p,vec2 center,float radius,float hand,float time,out float ring,out float eyeMask){
 vec2 d=fract(p-center+.5)-.5;
 float r=length(d)/radius;
 // Beyond the storm both the winding and central cut are exactly
 // neutral, retain the very faint outer glow of the ring.
 if(r>7.){ring=0.;eyeMask=1.;return p+d-d;}
 float pull=1.-smoothstep(.0,2.05,r);
 float phase=hand*(5.21/(.75+r)+.72*sin(.025*time))*pull;
 vec2 v=rot(phase)*d;
 float turn=atan(v.y,v.x);
 ring=(.66+.31*sin(turn*3.+.47)+.114*sin(5.*turn+1.88)+.049*sin(11.*turn-.4))*g((r-.46)/.64);
 ring+=.66*g((r-.235)/.131);
 eyeMask=smoothstep(.069,.196,r);
 return p+v-d;
}
// The original's map does not meet itself at its edges, and flight repeats them
// every 100 km. Near an edge a copy shifted by half a tile takes over.
vec4 woven(vec2 p,float lod,float calm){
 vec2 w=calm*smoothstep(.95,1.,abs(fract(p)-.5)*2.);vec4 c=textureLod(weatherMap,p,lod);
 if(w.x>0.)c=mix(c,textureLod(weatherMap,p+vec2(.5,0.),lod),w.x);
 if(w.y>0.){vec4 d=textureLod(weatherMap,p+vec2(0.,.5),lod);if(w.x>0.)d=mix(d,textureLod(weatherMap,p+.5,lod),w.x);c=mix(c,d,w.y);}
 return c;
}
// p: drifting coordinates. y of the result is the towering ring of the cyclones.
vec2 weatherFrom(vec2 p,float t,float lod){
 // The cyclones stay as the still views show them.
 vec2 far=abs(fract(p-vec2(.49,.372)+.5)-.5),off=abs(fract(p-vec2(.699,.493)+.5)-.5);
 float calm=smoothstep(.086,.11,max(far.x,far.y))*smoothstep(.07,.09,max(off.x,off.y));
 vec4 turbulence=woven(p*8.+.098,lod+1.12,calm);
 p+=.0049*(turbulence.rg-.5);
 float core,cut,tail,cutB;
 vec2 q=cyclone(p,vec2(.49,.372),.041,1.,t,core,cut);
 q=cyclone(q,vec2(.699,.493),.033,-1.,t,tail,cutB);
 vec4 cloud=woven(q*2.,lod+.47,calm);
 vec4 f=woven(q*6.+.61+.009*cloud.rg,lod+1.66,calm);
 float large=cloud.r*.88+.21*f.b+.16*cloud.g+.18*cloud.a;
 float structure=(.32*cloud.g+.24*f.g+.14*f.a+.12*cloud.b);
 float whorl=(core+.82*tail)*(.245+.53*structure);
 return vec2(sat((large-.436)*1.57+whorl+.17*(turbulence.r-.5))*cut*cutB,core+tail);
}
`;
const weatherLookup=`
uniform sampler2D deckMap;
uniform highp sampler2DArray stormMap;
// The winding packs the cells of a cyclone closer than the original's choice of mip
// allows for, and it shows them all the same. So do the windows.
vec2 skies(vec2 p,float lod){
 vec2 a=fract(p-vec2(.49,.372)+.5)-.5,b=fract(p-vec2(.699,.493)+.5)-.5;
 float n=max(abs(a.x),abs(a.y)),m=max(abs(b.x),abs(b.y));
 if(n<.086)return textureLod(stormMap,vec3(a/.172+.5,0.),max(0.,lod-.6)).rg;
 if(m<.07)return textureLod(stormMap,vec3(b/.14+.5,1.),max(0.,lod-.3)).rg;
 return vec2(textureLod(deckMap,p,lod).r,0.);
}
`;
// How much cloud there is, and what it leaves of the light on the ground.
const coverCore=`
uniform vec4 gale; // xy: drift of the deck, z: size of the clearing over home
uniform vec4 torn; // where an eruption has torn it open: place on the sheet, metres to the edge, how thoroughly
// Nox and Last Light lie under open sky, and each opening reaches farther
// toward the hole.
float opening(vec2 loc){
 float far=1.e9;
 for(int i=0;i<2;i++){vec2 d=(loc-(i<1?vec2(.60015,.195):vec2(.90015,.1675)))*2.*RP;far=min(far,length(d.y<0.?vec2(d.x/(1.-d.y/22000.),d.y*.28):d));}
 return gale.z*(1.-smoothstep(9000.,21000.,far));
}
vec2 cover(vec2 loc,float lod){vec2 w=skies(loc+gale.xy,lod);w.x-=.8*opening(loc);if(torn.w>0.)w.x-=torn.w*(1.-smoothstep(.62,1.,length((loc-torn.xy)*2.*RP)/torn.z));return w;}
float weather(vec2 loc,float lod){return cover(loc,lod).x;}
// How much of the light reaches the ground under the deck.
float deckShade(vec2 loc,vec2 lee,float lod){
 float low=weather(loc+lee*.0054,lod+.37),middle=weather(loc+lee*.011,lod+.73);
 return 1.-.64*smoothstep(.24,.84,low*.74+middle*.49);
}
// The original weather repeats every two tiles. Shifted by one, the storms of
// the low-orbit view stand where its camera would see them from the south.
vec2 skyMap(vec2 G){return (G+vec2(.566,-.582))*.5;}
float cloudLod(float foot,float face){return clamp(log2(max(1.e-4,foot)/(342.319*(.33+1.22*face))),0.,5.);}
// h: height of the ground. Peaks above the deck stay in the light.
float cloudShade(vec2 G,vec3 L,float foot,float face,float h){
 return mix(deckShade(skyMap(G),leeward(L),cloudLod(foot,face)),1.,smoothstep(1600.,3400.,h));
}
`;
const crownShape=`
// ROUGH is the most that the cells may add to a crown, so that nothing is cut off.
const float SEA=.33,ROUGH=.33;
// Height of the cloud tops for a cover w. They level out under the calm air above.
float crown(float w){float x=(w-SEA)/.54;return x<.6?x:.92-.32*exp((.6-x)/.32);}
`;
const cloudCore=`
uniform sampler2D weatherMap;
uniform highp sampler3D billows;
// Scattered electrical light remains inside the cloud deck.
float stormLight(vec2 p,float time){
 vec2 relative=fract(p+gale.xy-vec2(.49,.372)+.5)-.5;
 if(dot(relative,relative)>.006)return 0.;
 float t=.82*time,lum=0.;
 for(int i=0;i<4;i++){
  float j=float(i);
  float tick=t*(.51+.073*j)+2.71*j;
  float a=floor(tick)*2.42+j*1.703;
  vec2 hit=vec2(cos(a),sin(a))*(.024+.009*sin(6.28*a));
  float k=fract(tick);
  float flash=g((k-.37)/.029)+.64*g((k-.457)/.048);
  float r=length(relative-hit);
  lum+=flash*(.52*g(r/.0031)+.18*g(r/.0086));
 }
 return lum;
}
// Light that is the same for a whole line of sight.
struct Deck{vec3 zenith,sky,key,L;vec2 lee;float band,day,direct,path,far,flash,glow,lava,halo;};
Deck deckAt(vec2 c,float lod,vec2 lee,vec3 L,float path,float front,vec3 arc){
 Deck d;d.lee=lee;d.path=path;d.L=L;
 d.day=smoothstep(-.19,.34,L.y);
 d.far=weather(c+lee*.0051,lod+.72);
 float core=length(fract(c+gale.xy-vec2(.49,.372)+.5)-.5);
 d.band=g((core-.017)/.022);
 float relight=g((L.y+.11)/.233),ambient=.2+.59*d.day+.32*d.band;
 d.direct=(path+front)*(.18+.89*d.day+.87*relight);
 d.key=vec3(.576,.347,.198)+.29*arc;
 d.zenith=vec3(.301,.628,1.)*(.042+.242*ambient);
 d.sky=vec3(.357,.621,1.02)*(d.band*.44+.26*d.day+.043);
 d.flash=stormLight(c,eye.w);
 d.glow=0.;d.lava=0.;d.halo=0.;
 return d;
}
// Light of a cloud where its potential is k and its mass is given. ahead and shadow
// are the cover toward the light, ice and millet the small cells of the cloud.
vec3 cloudLight(float k,float z,float mass,float ahead,float shadow,float grad,float shut,vec4 ice,vec4 millet,Deck d){
 float side=(k-ahead)*1.14+(k-shadow)*.48+grad*.74+.13*(millet.a-.5);
 float light=sat(.46+.69*(z-.7)+side+.15*ice.b);
 float depth=max(0.,ahead-.36-z*.48)*1.98+max(0.,shadow-.34-z*.63)*1.63+max(0.,d.far-.35-z*.65)*.86;
 float beam=light*light*exp(-depth-shut);
 float silver=g((mass-.16)/.22)*z;
 vec3 albedo=d.zenith*(.087+.27*z+.64*beam)*(.68+.47*ice.a);
 albedo+=d.sky*beam;
 // Warm crests, with cooler multiple scattering in the shadow of an updraft.
 float heightLight=smoothstep(.62,.94,z)*(.51+ice.a)*light;
 albedo+=d.key*(.184+.076*d.band)*heightLight*(.38+.93*d.path);
 albedo*=.88+.17*ice.g+.071*millet.g;
 albedo+=d.key*d.direct*(.016+.79*beam+.29*silver);
 albedo+=vec3(1.,.124,.018)*d.glow*d.glow*(1.12+2.*d.lava)*(1.-z);
 albedo+=vec3(.38,.64,1.35)*d.flash*(.18+ice.g)*(.38+1.4*(1.-z));
 return albedo;
}
float massAt(float k,float z){return smoothstep(.0,.382,k-.185-z*.54)*smoothstep(.122,.61,k);}
// One sample of the deck at relative height z, w: its cover. optics: thickness of
// the step in the original's layers. near: how much closer than low orbit the eye
// is, in octaves. Returns the light of the cloud and its opacity.
vec4 puff(vec2 tc,float w,float z,float lod,float near,float optics,Deck d){
 vec2 cell=tc*10.+vec2(.0011*eye.w,.31)+vec2(-.0026,.0041)*z;
 vec4 ice=textureLod(weatherMap,cell,max(0.,lod+1.11-near));
 vec4 millet=textureLod(weatherMap,tc*vec2(16.,19.)+vec2(.52-.009*z,.016*z),max(0.,lod+1.86-near));
 float k=w+.14*(ice.g-.5)+.21*(ice.a-.5)+.166*(millet.a-.5)+.19*(millet.g-.5);
 float mass=massAt(k,z),alpha=1.-exp(-mass*optics);
 if(alpha<.002)return vec4(0.);
 float ahead=weather(tc+d.lee*.00113,lod+.19);
 float shadow=weather(tc+d.lee*.00327,lod+.48);
 vec4 edgeIce=textureLod(weatherMap,cell+d.lee*.005,max(0.,lod+1.16-near));
 float grad=.48*(ice.g-edgeIce.g)+.45*(ice.a-edgeIce.a);
 return vec4(cloudLight(k,z,mass,ahead,shadow,grad,0.,ice,millet,d),alpha);
}
// The same clouds for a camera close by. Their cover and light follow the deck
// above, the shapes are carved in depth. q: metres on the map and altitude.
// The result is the room above the cloud's surface, in units of the deck, and
// negative inside. a and b return the cells it was carved from.
// Every set of cells lies at its own slant, or their rows would show.
const mat3 slant=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
// fine: 0..1, how much of the smallest cells the eye can see. back: how far the
// clouds stand back here to leave room for the craft. The wall that opens up is
// carved and lit like any other surface. The caller adds back to the result.
// faraway: 0..1 from five to twenty six kilometres. There the cells are a few pixels
// wide, and with full contrast a bank of clouds would look like crumbs.
float back=0.,faraway=0.;
float carve(vec3 q,float w,float z,float sharp,float fine,out vec4 a,out vec4 b){
 float lively=mix(.8,1.85,smoothstep(-.02,.42,w))*(1.-.42*smoothstep(.7,1.,w)),top=crown(w)-back;
 a=textureLod(billows,q/3400.,sharp-4.73);b=vec4(.49);
 float rise=(.4*(a.r-.5)+.16*(a.g-.489))*lively;
 top+=rise<.1?rise:.2-.1*exp((.1-rise)/.1);
 // Smaller cells matter only near the surface. They fade with depth, a sharp end
 // would show as contour lines.
 float part=max(smoothstep(-.25,-.1,z-top),1.-smoothstep(.2,.3,z-back/1.3));
 if(top+.13<z||part<=0.)return z-top-back;
 b=mix(b,textureLod(billows,slant*q/760.+a.a*.13,sharp-2.57),part);
 top+=(.08*(b.r-.5)+.048*(b.g-.489)+.026*(b.b-.499))*lively;
 part=fine*(1.-smoothstep(.04,.09,abs(z-top)));
 if(part>0.){
  vec4 c=textureLod(billows,q*slant/170.+b.g*.21,sharp-.41);
  top+=part*(.034*(c.r-.5)+.024*(c.g-.489)+.016*(c.b-.499));b.a=mix(b.a,c.g,.5*part);
 }
 top+=back;
 if(top>.82)top=1.08-.26*exp((.82-top)/.26);
 // The base hangs in soft folds. The cells of the tops would be round holes in it.
 // It stays above the floor of the deck, which would cut the folds off flat.
 a.b=mix(a.b,.27+.8*(a.a-.5)-.3*(a.b-.27)+.9*exp(-20.*max(0.,z)),1.-smoothstep(.15,.5,z));
 float sag=textureLod(billows,vec3(q.x,q.z,7000.)/21000.,0.).r;
 return max(z-top,.17+.40*(a.b-.27)+.14*(b.g-.489)+.70*(sag-.5)-1.3*z);
}
vec3 billowLight(vec2 tc,vec3 q,float w,float z,float room,float lod,float sharp,vec4 a,vec4 b,Deck d){
 float open=.54*back,ahead=weather(tc+d.lee*.00113,lod+.19)-open;
 float shadow=weather(tc+d.lee*.00327,lod+.48)-open;w-=open;d.far-=open;
 vec4 c=textureLod(billows,slant*(q+d.L*70.)/760.+a.a*.13,sharp-2.1);
 float grad=(1.2*(b.r-c.r)+.7*(b.g-c.g)+.4*(b.b-c.b))*mix(1.,.7,faraway);
 c=textureLod(billows,(q+d.L*340.)/3400.,sharp-4.2);
 float mid=mix(w,ahead,.36)+.4*(c.r-.5)+.16*(c.g-.489)-SEA-(z+340.*d.L.y/1900.)*.54;
 float shut=1.9*smoothstep(-.03,.12,mid)-.1;
 float k=SEA+(z-room)*.54;
 d.glow*=.75*exp(-3.*max(0.,z));d.sky*=.55;
 // A slope in full light still has to show its cells. What the rest of the light in
 // cloudLight has beyond .8 gives way to them.
 grad=grad*.8+(k-SEA-mid)*.5;
 grad-=max(0.,.69*sat(z)-.023+(k-ahead)*1.14+(k-shadow)*.48+.37*(k-SEA-mid)+.15*a.a-.8)/.74;
 vec3 light=cloudLight(k,sat(z),massAt(k,z),ahead,shadow,grad,shut,a.gbar,b.arrg,d);
 // The disk shines through thin edges.
 light+=d.key*d.halo*exp(room*9.-2.*max(0.,shut)-3.*max(0.,ahead-.5));
 // From below the deck is as bright as it is thin.
 light+=(d.zenith*.42+d.key*(.03+.16*d.path)*(.3+d.day))*exp(-5.2*max(0.,w-SEA)-2.6*max(0.,z)-3.*(a.r-.5))*(.4+1.2*a.b);
 // The sky does not reach into the creases between the cells.
 float nook=smoothstep(.24,.70,.5*b.r+.27*b.g+.2*a.r+.03+.16*(b.a-.5)),made=sat(3.*back);
 light*=mix(mix(.32,.55,faraway)+.2*made,mix(1.22,1.08,faraway),nook);
 // Around the craft the deck is open, and light from all sides fills it.
 light+=made*(d.zenith*.2+d.key*(.014+.055*d.day)*(.5+.5*d.path))*(.3+.9*nook);
 // Under a high sun nothing shades the flanks but the cloud itself.
 float noon=smoothstep(.25,.9,d.L.y);
 return light*(.86-noon*(.44-.5*smoothstep(.1,1.05,z)*(.35+1.3*b.g)));
}
// The upper veil drifts independently. near: as in puff. Closer than low orbit it
// would be a smooth film, so it comes apart into fibres and grows thin.
vec3 veilLight(vec2 c,float lod,float near,Deck d){
 vec4 thin=textureLod(weatherMap,c*vec2(2.56,4.2)+.31+vec2(.00048*eye.w,.0),lod+.55);
 float veil=smoothstep(.51,.961,thin.b+.26*(thin.a-.5))*(.35+.64*thin.g);
 vec3 tint=mix(vec3(.038,.071,.142),d.key*.29,d.path);
 if(near>0.){
  vec4 comb=textureLod(weatherMap,c*vec2(7.7,31.)+.17+.03*thin.gr+vec2(.0015*eye.w,0.),max(0.,lod+3.-near));
  near=min(1.,near*.6);veil*=mix(1.,(.12+1.5*smoothstep(.42,.86,comb.b+.3*(comb.a-.5)))*.62,near);
  tint=mix(tint,vec3(dot(tint,vec3(.3,.5,.2))),.45*near);
 }
 return tint*veil*(.42+d.day);
}
// Glow and lava of the ground at G, found as orbitSurface finds them. From orbit the
// thin clouds pass on the sharp lines below them, on the same pixels.
vec2 lavaAt(vec2 G,vec2 toEye,float face,float lod){
 vec4 dust=textureLod(plates,G*6.,lod+1.78);
 G+=.00089*(dust.ar-.5);
 G-=toEye*(max(.0,textureLod(plates,G,lod+.78).r-.471)*.0047*smoothstep(.043,.25,face));
 vec4 surf=textureLod(plates,G,lod+.08),ridge=textureLod(plates,G*3.+.05,lod+1.19);
 float heat=surf.g*surf.g*(.17+2.51*smoothstep(.44,.79,dust.b))+.29*ridge.g*ridge.g*smoothstep(.43,.88,surf.a);
 float cut=smoothstep(.245,.69,.47+.35*ridge.b);
 return vec2(textureLod(plates,G,4.55).g,heat*(.139+smoothstep(.27,.89,surf.a)*1.356)*(.37+ridge.b)*(.36+.81*cut));
}
const float BASE=1500.,DEEP=1900.;
uniform sampler2D clearMap;
// The cyclones tower over the rest of the deck. How much, near one line of sight.
float towers(vec2 at,vec2 way,float from,float to){
 float tall=0.;
 for(int i=0;i<2;i++){
  vec2 c=(i<1?vec2(.49,.372):vec2(.699,.493))-gale.xy;
  c=c*2.-vec2(1.2003,.39);c=vec2(c.x,-c.y)*RP-at;
  c-=2.*RP*floor(c/(2.*RP)+.5);
  tall=max(tall,1.-smoothstep(38000.,62000.,length(c-way*clamp(dot(c,way),from,to))));
 }
 return tall;
}
// Noise whose average over successive frames settles faster than that of white().
float dither(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715)))+mod(home.w,1024.)*.618034);}
// Clouds along a line of sight, up to a surface tMax away. noise: 0..1, new each
// frame. Light is premultiplied, tMean the distance at which most of it stands.
// The line starts at from, chart position and altitude, after light has already
// come gone metres. dir and key, the way to the light, are in the frame there.
vec4 cloudsFrom(vec3 from,float gone,vec3 key,vec3 dir,float tMax,float noise,out float tMean){
 tMean=tMax;
 float r0=RP+from.y,m=r0*dir.y,C0=from.y*(2.*RP+from.y),l=length(dir.xz);
 vec2 way=l<1.e-4?vec2(0.):dir.xz/l;
 // From space the deck lies closer to the ground, as in the low-orbit view,
 // and thins into the haze of the limb.
 float dive=(C0-m*m)/(sqrt(max(0.,r0*r0-m*m))+RP);
 float hug=mix(1.,mix(.55,.12,smoothstep(-9000.,0.,dive)),lens.w);
 float base=BASE*hug,deep=DEEP*hug,lift=.95-.6*lens.w,sole=base-360.*(1.-lens.w);
 float reach=l*(from.y>5500.||m>0.?-m+sqrt(max(0.,m*m-(from.y-3400.)*(r0+RP+3400.))):60000.);
 float tall=lift*towers(from.xz,way,0.,min(l*tMax,max(0.,from.y>5500.?l*2.*from.y/max(.02,-dir.y):reach)));
 float top=base+deep*1.12*(1.+tall);
 float Ct=(from.y-top)*(r0+RP+top),Cb=(from.y-sole)*(r0+RP+sole);
 float a=0.,b,high=sqrt(max(0.,m*m-Ct)),low=sqrt(max(0.,m*m-Cb));
 bool under=m*m>Cb&&m<0.;
 if(from.y>top){
  if(m>=0.||m*m<=Ct)return vec4(0.);
  a=-high-m;b=under?-low-m:high-m;
 }else if(from.y<sole){a=low-m;b=high-m;}
 else b=under?-low-m:high-m;
 b=min(b,tMax);
 // A line that dips under the deck comes up into it again farther on, where the
 // planet has curved away.
 bool again=under&&from.y>=sole&&from.y<9000.;float next=low-m,end=min(high-m,tMax);
 if(again&&b<=a+1.){a=next;b=end;again=false;}
 // Nothing to look for inside the clearing.
 float along=dot(from.xz,way),inside=8.1e7*gale.z-dot(from.xz,from.xz);
 if(inside>0.)a=max(a,(sqrt(along*along+inside)-along)/max(l,1.e-4));
 if(b<=a){if(!again)return vec4(0.);a=max(a,next);b=end;again=false;if(b<=a)return vec4(0.);}
 vec4 sum=vec4(0.);float trans=1.,mean=0.,weight=0.,set=-1.,lit=-1.,inner=0.,before=0.,behind=0.,outside=0.,inside0=0.;vec3 last=vec3(0.);int seek=0;
 Deck d;
 float even=(b-a)/11.,t=a+noise*min(even,30.+.02*a),ds=min(even,30.+.02*a),was=0.,till=b;
 float remote=smoothstep(8000.,25000.,eye.y),veiled=lens.w;
 // Within the deck there would be nothing but grey. The clouds stand back from
 // the craft, and it flies between their walls.
 float hollow=.62*smoothstep(base-500.,base+100.,from.y)*(1.-smoothstep(3300.,4200.,from.y))*(1.-remote);
 float dim=1.-smoothstep(4000.,9000.,eye.y);
 // Lines that skim the tops need many looks. They lengthen the later the look, or the
 // clouds would end before the horizon does.
 for(int i=0;i<96;i++){
  // Where a line meets the deck twice, each stretch has strides of its own.
  if(b!=till){till=b;even=(b-t)/11.;}
  // From space the deck is cut into even layers. Close by, strides follow the
  // room above the clouds and shorten at their edge.
  float c1=2.*m*t+t*t+C0,y=c1/(sqrt(c1+RP*RP)+RP),z=(y-base)/deep;
  float face=abs(m+t)/(RP+y),foot=(gone+t)*lens.x,lod=cloudLod(foot,face);
  float crisp=1.-smoothstep(34000.,110000.,gone+t)*remote;
  if(i==0&&crisp<1.){t=a+noise*even;ds=even;}
  vec2 chart=from.xz+way*RP*atan(t*l,r0+t*dir.y),at=skyMap(tileAt(chart));
  // The cells travel with the deck, so clouds drift instead of boiling.
  vec3 q=vec3(chart.x+gale.x*2.*RP,y,chart.y-gale.y*2.*RP);
  // The far deck has no height of its own. Where it is seen from the side and spans more
  // than a few pixels, it would hang like a curtain and end in a flat cut. So the wind
  // shears it.
  float side=crisp<1.?smoothstep(5.,14.,900.*lens.z*deep/foot)*(1.-smoothstep(.3,.6,face)):0.;
  at+=side*.0005*sin(vec2(y*.0083+q.z*.0031,y*.0069-q.x*.0027)+1.7*sin(y*.0031+q.x*.0011));
  vec2 sky=cover(at,lod);
  float w=sky.x,fine=1.-smoothstep(1.4,5.,foot);
  float late=1.+.05*max(0.,float(i-30)),least=(mix(45.,22.,fine)+.012*t)*late,stride=even;
  if(tall>0.)z/=1.+lift*sat(sky.y);
  w-=side*.5*smoothstep(.72,1.,z);
  // The map has specks one pixel wide. Up close each would be a pole of cloud, so a cloud
  // only grows where there is some cover all around it.
  if(crisp>0.)w-=crisp*2.5*max(0.,SEA-cover(at,lod+2.3).x);
  float room=z-crown(w)-ROUGH+hollow*(1.-smoothstep(150.,1300.,t));
  vec4 p=vec4(0.);
  back=room-(z-crown(w)-ROUGH); // nothing, unless the game has added some room
  float near=clamp(log2(150./foot),0.,2.);
  if(room<.2||crisp<1.||veiled>0.){
   if(set<0.||abs(t-set)>150.+.03*t){
    set=t;vec3 L=restAt(key,normalize(dir*t+vec3(0.,r0,0.)));
    float path=mix(exp(12.*(dot(dir,key)-1.)),toward(dir,key,narrow()),smoothstep(500.,6000.,t))*litAt(L.y);
    d=deckAt(at,lod,leeward(L),L,path,((.36-.14*crisp)*(1.-dot(dir,key))+.34*smoothstep(.3,.95,L.y))*litAt(L.y),arcLight());
    // Close by the lava below a cloud lights it, from orbit the lava behind it.
    vec2 fire=vec2(0.);
    if(crisp>0.){fire=vec2(textureLod(plates,tileAt(chart),4.55).g,textureLod(plates,tileAt(chart),2.5).g);fire.y*=fire.y;}
    if(crisp<1.){
     float to=tMax<1.e8?tMax:t,steep=min(1.,abs(m+to)/RP);
     vec2 G=tileAt(from.xz+way*RP*atan(to*l,r0+to*dir.y));
     fire=mix(lavaAt(G,vec2(-way.x,way.y)*smoothstep(0.,.5,sqrt(1.-steep*steep)),steep,cloudLod((gone+to)*lens.x,steep)),fire,crisp);
    }
    d.glow=fire.x;d.lava=fire.y;d.halo=.35*exp(9.*(dot(dir,key)-1.))*litAt(L.y);
    if(veiled>0.){sum.rgb+=veilLight(at,lod,near,d)*veiled;veiled=0.;}
   }
   if(crisp<1.&&w+.353>.185+z*.54&&z<1.)p=puff(at,w,z,lod,near,ds/deep*face*11.*(.63+.27*(1.-face)),d);
  }
  if(crisp>0.){
   vec4 c=vec4(0.);
   if(room<0.){
    vec4 e,f;float sharp=log2(max(foot,.01))-.4;faraway=smoothstep(5000.,26000.,t);sharp+=.7*faraway;
    room=carve(q,w,z,sharp,fine,e,f)+hollow*(1.-smoothstep(150.,1300.,t));
    if(room<0.&&seek<1&&!(was>0.&&crisp>=1.)){
     // Deeper samples hardly show and keep the light of the one before.
     if(lit<0.||(trans>.2&&t-lit>30.+.008*t)){
      vec3 here=billowLight(at,q,w,z,room,lod,sharp,e,f,d);
      last=lit<0.?here:mix(last,here,smoothstep(.2,.5,trans));lit=t;
     }
     inner+=1.;
     // Crisp where a cloud really ends, mist where it only makes room for the craft.
     float firm=fine*(1.-smoothstep(.02,.22,back));
     c=vec4(last,1.-exp(-(.12+.13*firm+smoothstep(0.,mix(.10,.022,firm),-room)*(.5+1.2*f.r))*ds/mix(80.,30.,firm)));
     c.a*=1.-dim*smoothstep(8.e4,1.5e5,t);
    }
   }
   // Go back to where the surface was crossed. Two more looks close in on it, one guess
   // would be off by more for longer strides and leave a seam where their number
   // changes. Samples then start at a fixed depth below it, which keeps distant clouds
   // calm. Only mist around the craft needs a random one, or it shows contour lines.
   if(crisp>=1.&&(seek>0||room<0.&&was>0.)){
    if(seek<1){seek=3;before=t-ds;outside=was;}
    if(room>0.){before=t;outside=room;}else{behind=t;inside0=room;}
    t=mix(before,behind,outside/(outside-inside0));
    if(--seek<1){t+=least*mix(.5,fract(noise+.618*float(i)),max(sat(4.*back),.3-.3*smoothstep(1500.,4500.,t)));was=-1.;ds=least;inner=0.;lit=-1.;if(abs(t-set)>40.)set=-1.;}
    continue;
   }
   was=room;
   // Longer strides would step over wisps, and draw contour lines on them.
   stride=mix(even,min(even*2.,room>0.?max(least,room*deep*late*(z<.12?min(.85,.7/(.2+abs(dir.y))):.42)):least*(1.+.42*inner)),crisp);
   // Where no cloud within reach is tall enough to meet the line, one look goes far.
   // Without that, lines near the horizon end long before the clouds do.
   if(crisp>=1.&&room>.2){
    vec4 far=vec4(1500.,3900.,10000.,25000.),tops=texelFetch(clearMap,ivec2(fract(at+gale.xy)*1024.),0)*1.25;
    tops+=4.*step(1.24,tops); // a cyclone, or as good as
    far*=step(tops,max(vec4(0.),z+min(0.,m+t)/(RP+y)/deep*far));
    stride=max(stride,max(max(far.x,far.y),max(far.z,far.w)));
   }
   p=vec4(mix(p.rgb*p.a,c.rgb*c.a,crisp)/max(1.e-4,mix(p.a,c.a,crisp)),mix(p.a,c.a,crisp));
  }
  if(p.a>0.){
   sum.rgb+=trans*p.a*p.rgb;mean+=trans*p.a*t;weight+=trans*p.a;
   trans*=1.-p.a;
   if(trans<.05)break;
  }
  ds=stride;t+=ds;
  if(t>=b){if(!again||next>=end)break;again=false;b=end;t=next+noise*min((b-next)/11.,30.+.02*next);was=0.;set=-1.;}
 }
 if(weight>0.)tMean=mean/weight;
 else if(veiled==lens.w)return vec4(0.);
 // Nothing of the disk may leak through a closed deck, it is too bright.
 if(trans<.2){float thin=trans*smoothstep(.05,.2,trans);sum.rgb*=(1.-thin)/(1.-trans);trans=thin;}
 float at=weight>0.?tMean:a,c1=2.*m*at+at*at+C0,y=c1/(sqrt(c1+RP*RP)+RP);
 vec4 air=airFrom(from.y,dir,y*(1.-lens.w),max(.01,at));
 return vec4(sum.rgb*air.a+air.rgb*(1.-trans),1.-trans);
}
vec4 clouds(vec3 dir,float tMax,float noise,out float tMean){return cloudsFrom(vec3(home.x,eye.y,home.z),0.,sunDir,dir,tMax,noise,tMean);}
`;
// For the ground: float cloudShade(...). For the clouds themselves, which include it.
export const coverShape=weatherLookup+coverCore,cloudShape=coverShape+crownShape+cloudCore;
// ---- The maps. Cells of rising air: inverted distance to scattered points, a finer
// set in each channel, and a soft drift in the last. Periodic in all three axes.
export const cloudCells=`
vec3 hash(vec3 p){
 p=fract(p*vec3(.1031,.1030,.0973)+.071);p+=dot(p,p.yxz+33.33);
 return fract((p.xxy+p.yxx)*p.zyx);
}
float cell(vec3 p,float n){
 // A soft minimum rounds the creases, which would show the voxels otherwise.
 p*=n;vec3 i=floor(p),f=p-i;float s=0.;
 for(int k=0;k<27;k++){
  vec3 o=vec3(k%3,(k/3)%3,k/9)-1.;
  s+=exp(-15.*length(o+hash(mod(i+o,n)+n)-f));
 }
 return clamp(1.+log(s)/15.,0.,1.);
}
float soft(vec3 p,float n){
 p*=n;vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);float v=0.;
 for(int k=0;k<8;k++){
  vec3 o=vec3(k&1,(k>>1)&1,k>>2),w=mix(1.-f,f,o);
  v+=w.x*w.y*w.z*hash(mod(i+o,n)+91.).x;
 }
 return v;
}
void main(){
 vec2 tile=floor(gl_FragCoord.xy/128.);
 vec3 p=vec3(mod(gl_FragCoord.xy,128.),tile.x+tile.y*16.+.5)/128.;
 float a=cell(p,4.),b=cell(p,9.),c=cell(p,19.),d=cell(p,39.);
 frag=vec4(a*.68+b*.24+c*.08,b*.66+c*.25+d*.09,c*.72+d*.28,.6*soft(p,5.)+.4*soft(p+.37,11.));
}`;
export const cloudBake=`
float g(float x){return exp(-x*x);}
float sat(float x){return clamp(x,0.,1.);}
mat2 rot(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
`+weatherSource+`
uniform vec4 part; // centre, half width, clock
uniform float keen;
uniform sampler2D raw;
// Reading between texels dampens the finest cells. Sharpening makes up for it.
vec2 honed(ivec2 p){
 ivec2 n=textureSize(raw,0)-1,o=ivec2(1,0);vec2 c=texelFetch(raw,p,0).rg;
 return c+keen*(4.*c-texelFetch(raw,min(p+o,n),0).rg-texelFetch(raw,max(p-o,ivec2(0)),0).rg-texelFetch(raw,min(p+o.yx,n),0).rg-texelFetch(raw,max(p-o.yx,ivec2(0)),0).rg);
}
void main(){
 vec2 w=keen>0.?honed(ivec2(gl_FragCoord.xy)):weatherFrom(part.z>0.?part.xy+(uv*2.-1.)*part.z:uv,part.w,0.);
 frag=vec4(w,0.,1.);
}`;
// Clear air: the tallest crown within 1.5, 4, 10 and 25 km. The cyclones turn, no line
// may take a leap in their windows.
export const cloudClear=crownShape+`
uniform sampler2D raw;
uniform float turn; // 0: the thickest cover of a block of the sheet, 1: of a row, 2: of a column
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec4 most=vec4(0.);
 if(turn<.5){
  for(int k=0;k<36;k++)most=max(most,vec4(texelFetch(raw,(p*4+ivec2(k%6,k/6)-1)&4095,0).r));
  vec2 a=abs(fract(uv-vec2(.49,.372)+.5)-.5),b=abs(fract(uv-vec2(.699,.493)+.5)-.5);
  if(max(a.x,a.y)<.088||max(b.x,b.y)<.072)most=vec4(1.);
 }else{
  for(int k=-32;k<33;k++)most=max(most,texelFetch(raw,(p+(turn<1.5?ivec2(k,0):ivec2(0,k)))&1023,0)*step(vec4(abs(k)),vec4(2.,5.,13.,32.)));
  if(turn>1.5)for(int i=0;i<4;i++){float h=crown(most[i])+ROUGH;most[i]=most[i]>.997?1.:h<0.?0.:min(.98,h/1.25+.004);}
 }
 frag=most;
}`;
// ---- The pass. From high up every pixel gets its own march. Near the deck, where
// clouds are soft and cost the most, one march serves four pixels. It wanders over
// them from frame to frame, so the resolve over time still finds them all.
export const cloudPacked=`
// Two halves to a float: light below, and one plus something above.
vec4 cloudPack(vec4 c,float end,float at){return uintBitsToFloat(uvec4(packHalf2x16(vec2(c.r,1.+end)),packHalf2x16(vec2(c.g,1.+at)),packHalf2x16(vec2(c.b,1.+c.a)),packHalf2x16(vec2(0.,1.))));}
void cloudOpen(vec4 p,out vec4 c,out vec2 way){uvec4 u=floatBitsToUint(p);vec2 r=unpackHalf2x16(u.x),g=unpackHalf2x16(u.y),b=unpackHalf2x16(u.z);c=vec4(r.x,g.x,b.x,b.y-1.);way=vec2(r.y,g.y)-1.;}
`;
const cloudEnds=cloudPacked+`
uniform sampler2D depth,spot;
uniform vec4 pick; // the pixel out of every block, pixels along a block, 1 for the sky in the water
// Where a line of sight ends. In the water it is the mirrored one, and none is below 0.
float endOf(ivec2 px,out vec3 d,out float sea){
 d=sight((vec2(px)+.5)*lens.yz);float k=length(d),end=1.e9;d/=k;sea=seaAlong(d,px);
 if(pick.w>.5){
  vec4 f=texelFetch(spot,px,0);
  if(sea<=0.||f.w>0.)return -1.;
  return f.w<0.?max(1.,length(bent(vec3(f.x,-f.y-eye.y,f.z)))-sea):end;
 }
 float z=texelFetch(depth,px,0).r;
 if(z<1.)end=reachOf(z)*k;
 return sea>0.?min(end,sea):end;
}
`;
export const cloudMarch=()=>globeShapeHead+cloudEnds+`
`+(typeof skyShade==='function'?skyShade():typeof skyShape==='function'?skyShape():skyShape)+airShape+mapShape+ownClock(cloudShape)+`
uniform float again; // 1: only where the craft or what flies about it has come before what stood there at the first march
void main(){
 ivec2 px=min(ivec2(gl_FragCoord.xy)*int(pick.z)+ivec2(pick.xy),textureSize(depth,0)-1);
 vec3 d;float sea,at=0.,end=endOf(px,d,sea),n=dither(gl_FragCoord.xy);
 vec4 c=vec4(0.);
 if(again>.5){vec4 f=texelFetch(spot,px,0);if(end>.98*(f.w>0.?length(bent(vec3(f.x,f.y-eye.y,f.z))):sea>0.?sea:1.e8))discard;}
 // One march for the sky and for its mirror: written down twice, Direct3D needs four times as long to build it.
 vec3 from=vec3(home.x,eye.y,home.z),key=sunDir,way=d;float gone=0.;bool some=true;
 if(pick.w>.5){
  some=end>0.;
  if(some){vec3 q=unbent(d*sea),up=upAt(q.xz);from=vec3(home.x+q.x,0.,home.z+q.z);gone=sea;key=restAt(sunDir,up);way=restAt(reflect(d,up),up);}
 }
 if(some)c=cloudsFrom(from,gone,key,way,end,n,at);
 frag=cloudPack(max(c,vec4(0.)),log2(1.+max(end,0.)),log2(1.+at));
}`;
export const cloudJoin=globeShapeHead+cloudEnds+`
uniform sampler2D mist;
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy),last=textureSize(mist,0)-1;
 vec3 d;float sea,end=endOf(px,d,sea),all=0.;vec4 c;vec2 way;
 if(end<0.)discard;
 end=log2(1.+end);
 // The craft was not there yet when the clouds were marched. What has come before them since then hides them.
 if(pick.z<1.5){cloudOpen(texelFetch(mist,px,0),c,way);if(end<way.x-.3&&end<way.y)discard;frag=c*(1.-globeAt.w);return;}
 vec2 p=(vec2(px)-pick.xy)/pick.z,m=floor(p+.5),f=p-m;
 // Where all nine have found nothing there is nothing to do, and that is most of a clear sky.
 bool any=false;for(int j=0;j<9;j++)any=any||texelFetch(mist,clamp(ivec2(m)+ivec2(j%3-1,j/3-1),ivec2(0),last),0).z!=uintBitsToFloat(0x3c000000u);
 if(!any)discard;
 vec4 sum=vec4(0.),edge=vec4(0.),lo=vec4(1.e9),hi=vec4(0.);float calm=1.;
 // A soft brush over nine marches: every pixel gets nearly the same grain. With fewer
 // the marched ones stand out as a grid while the view moves. Only marches that ended
 // where this pixel does may speak for it, and none for clouds behind what it shows.
 // Alone it would blur, so what a brush that keeps the marches sharp has beyond it is
 // added, where all nine agree on what they show.
 for(int j=0;j<9;j++){
  vec2 o=vec2(j%3,j/3)-1.,b=mix(.75-f*f,.5*(.5+o*f)*(.5+o*f),abs(o));
  ivec2 s=clamp(ivec2(m+o),ivec2(0),last);
  cloudOpen(texelFetch(mist,s,0),c,way);
  float w=(b.x*b.y+.004)*(exp(-8.*abs(way.x-end))+1.e-4);
  vec4 had=sum;
  if(way.y<end)sum+=w*c;
  all+=w;
  vec2 h=b+.7*(.25-.375*abs(o));had=(sum-had)/w;
  edge+=(h.x*h.y-b.x*b.y)*had;lo=min(lo,had);hi=max(hi,had);
  calm=min(calm,w/(b.x*b.y+.004));
 }
 sum=clamp(sum/all+edge*smoothstep(.5,.9,calm),lo,hi)*all;
 frag=sum/all*(1.-globeAt.w);
}`;
// For the motion rules, after a depth map of that name: clouds that hide most of
// what is behind them lead their pixels. d: direction, end: distance of the solid.
export const cloudLead=cloudPacked+`
uniform sampler2D cloudWhere;
uniform vec3 cloudDrift; // metres the deck has moved since the last frame, or nothing
bool cloudAhead(ivec2 px,vec3 d,float end,out vec3 rel){
 ivec2 n=textureSize(cloudWhere,0),k=textureSize(depth,0)/n;
 vec4 c;vec2 way;cloudOpen(texelFetch(cloudWhere,min(px/k,n-1),0),c,way);float t=exp2(way.y)-1.;
 rel=d*t-cloudDrift;return c.a>.5&&t<end;
}
`;

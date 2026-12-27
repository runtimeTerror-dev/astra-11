// The shape of the land.
//
// Last Light. The coast of the first still view is a place on the planet.
// Its rock follows the still view's own recipe, by bearing and distance from
// where that picture was taken, so the skyline is the same skyline.
import {HOME,LAST,NEARBY,NOX_EYE,NOX_S,NOX_UP,WEST} from '../base/planet.js';
import {atlas,gl,locations,noxShape,pass,plates,surface} from '../page/observatory.js';
import {drop} from '../render/draw.js';
import {F} from '../render/targets.js';
import {country,ventsNear} from './country.js';
import {crustLand} from './crust.glsl.js';
import {crustMaps,dressCrust} from './crust.js';
import {land,SIDE} from './land.js';
import {anchor,landNoise} from './noise.js';

const coastField=`
float coastRidge(vec2 p){float sum=0.,amp=.54,trap=1.;for(int i=0;i<8;i++){float r=1.-abs(2.*noise2(p)-1.),layer=r*r*trap;sum+=layer*amp;trap=clamp(.26+layer*1.94,.2,1.);p=mat2(1.64,1.25,-1.25,1.64)*p+3.723;amp*=.516;}return sum;}
// Height in units of the view, folds, strata, and the volcano's fire.
vec4 coastAt(float a,float dist){
 float y=log(dist);
 // Seen from above, the far ridges would lie in rings around the eye. Moved to and fro
 // along the line of sight they do not, and the skyline stays what it is.
 vec2 far0=dist*vec2(sin(a),cos(a));
 y+=smoothstep(2.,2.6,y)*smoothstep(.5,1.,length(vec2(a+.184,y-2.976)*vec2(4.,2.)))*(.8*noise2(far0*.13+3.7)+.3*noise2(far0*.33)-.55);
 vec2 local=vec2(a,y);
 vec4 t=textureLod(gas,local*.135+.41,0.),fine=textureLod(gas,local*.74+.017*t.rg,0.);
 vec2 w=local+.055*(t.rg-.5)+.016*(fine.ra-.5);float u=w.x,v=w.y;
 float headland=g((v-.68-.094*sin(19.*u))/.29)*smoothstep(.54,.99,abs(u+.034));
 float west=g((v-1.37-.123*sin(u*11.))/.39)*(.064*smoothstep(.31,.59,-u)+.218*g((u+.645)/.173)+.162*g((u+.807)/.064)+.082*g((u+.412)/.091));
 float east=g((v-1.68+.155*cos(u*13.))/.298)*(.154*smoothstep(.41,.68,u)+.118*g((u-.655)/.164)+.077*g((u-.542)/.091));
 float mid=g((v-2.28-.12*sin(9.*u))/.38)*(.147*smoothstep(.085,.48,abs(u-.046))+.148*g((u+.419)/.085)+.094*g((u-.483)/.098));
 float far=g((v-3.18+.12*cos(12.*u))/.27)*(.053+.045*smoothstep(.026,.39,abs(u))+.073*g((u-.24)/.102)+.086*g((u+.32)/.131));
 float last=.064*g((v-3.81+.103*cos(u*25.))/.24);
 float volcano=.19*pow(max(0.,1.-length((w-vec2(-.184,2.976))*vec2(6.6,3.2))),1.42);
 float base=headland*.225+west+east+mid+far+last;
 float large=coastRidge(w*vec2(6.,4.5)+4.61),strata=coastRidge(w*vec2(29.,13.)+vec2(v*4.6,2.)),ribs=coastRidge(local*vec2(101.,47.)+t.gr*.4);
 float mass=base*(.326+.204*large+.115*strata)+volcano*.66;
 float h=mass+(.0035+.016*mass)*(ribs-.42)+.009*(t.r-.5)-.009;
 h+=.0013*sin(245.*h+4.*u+3.*large)*smoothstep(.01,.1,mass);
 h*=1.-.22*g((u+.184)/.019)*g((v-2.976)/.062);
 h-=.00022*dist;
 // The crater holds fire, and one stream of it runs down toward the water.
 float bowl=g((a+.184)/.021)*g((y-2.985)/.05),stream=g((a+.183+.016*sin(h*9.3)-.012*sin(y*12.)+.006*(t.g-.5))/.0024)*smoothstep(2.45,2.6,y)*smoothstep(3.02,2.94,y);
 return vec4(h*dist,large,strata,max(smoothstep(.35,.7,bowl),smoothstep(.45,.8,stream)));
}
`;
const coastLaid=`
// Returns how much of the ground there follows the recipe.
float lastLight(vec2 P,float crag,float soft,inout float h,inout float melt,inout float folds,inout float ash,inout float ice){
 vec2 v=P-vec2(${LAST[0]}.,${LAST[1]}.);float d=length(v)/260.;if(d>70.)return 0.;
 float a=atan(v.x,v.y),inA=1.-smoothstep(.90,1.50,abs(a)+.5*(soft-.5)),inD=smoothstep(.9,1.15,d)*(1.-smoothstep(38.,60.,d+8.*soft)),k=inA*inD;
 // Open water where the picture was taken, and a fjord that leads there from
 // the south. Its sides rise at the slope loose rock keeps.
 vec2 e=v/260.;float out0=min(length(e*vec2(1.15,1.))-4.5,max(e.y,abs(e.x+1.6*sin(e.y*.23)+.7*sin(e.y*.61))-.4-3.*smoothstep(-20.,-3.,e.y)));
 out0+=2.2*soft;float bay=1.-smoothstep(-.4,.9,out0);
 h=min(h,-9.+max(0.,out0)*112.+(crag-.42)*min(70.,60.*max(0.,out0)));melt*=smoothstep(2.,5.,out0);
 if(k>0.){
  vec4 c=texelFetch(early,ivec2(gl_FragCoord.xy),0);
  // Seen from above, every dip far behind the first hills would be a lake. There the ground stays just dry.
  // Low land and lifted dips have to meet in one surface, or they would part in sheer walls.
  float dry=smoothstep(9.,13.,d-3.*soft),bed=.02+.05*crag;bed=.5*(c.x+bed+sqrt((c.x-bed)*(c.x-bed)+.0006));
  h=mix(h,mix(c.x<0.?c.x*7.:c.x,bed,dry)*260.,k);
  melt=mix(melt,c.w,k);folds=mix(folds,c.y,k);ash=mix(ash,0.,k);
 }
 ice*=1.-max(k,bay);return k;
}
`;
// The still view's valley: the same peaks before the same sky. There they were
// painted for one eye. Here crests run from peak to peak, sharp on top, with
// spurs coming down from them. East, north, height, and how far the flanks
// reach. A reach below zero begins another crest.
export const PEAKS=[
 -368,-5066,28,-120, -415,-5058,55,130, -464,-5049,111,180, -526,-5060,180,260, -571,-4979,235,300, -590,-4890,400,270, -639,-4865,356,260, -695,-4818,307,260,
 -784,-4750,393,330, -782,-4565,250,330, -737,-4354,130,240, -734,-4151,30,150, -590,-4890,400,-270, -570,-4865,367,250, -536,-4829,287,240, -546,-4752,147,190,
 -548,-4695,153,190, -586,-4584,287,220, -564,-4570,219,190, -535,-4563,64,160, -514,-4545,21,130, -476,-4491,20,120, -586,-4584,287,-220, -619,-4436,180,280,
 -572,-4346,90,220, -575,-4227,15,150, -784,-4750,393,-330, -806,-4757,391,330, -862,-4797,270,340, -964,-4803,150,280, -1050,-4879,40,190, -526,-5060,180,-260,
 -613,-5129,150,280, -583,-5307,110,280, -653,-5434,60,240, -583,-5307,110,-280, -460,-5308,85,200, -376,-5251,54,170, -357,-5235,46,140, -351,-5216,27,120,
 -349,-5193,16,110, -347,-5161,6,110, -351,-5101,-7,100, -452,-4662,30,-90, -399,-4695,102,85, -369,-4711,31,80, -376,-5300,95,-150, -262,-5340,78,130, -215,-5352,58,120, -180,-5365,35,100, -140,-5400,4,80,
 -1480,-1960,250,-600, -1190,-1930,330,620, -1040,-1900,370,640, -880,-1890,362,620, -717,-1880,335,560, -541,-1870,255,480, -387,-1860,150,330,
 -1040,-1900,370,-560, -960,-2080,270,420, -905,-2250,150,330, -860,-2400,40,240, -1190,-1930,330,-560, -1290,-2160,260,430, -1330,-2380,170,340, -1270,-2580,60,250,
 465,-3210,15,-130, 558,-3318,180,200, 642,-3428,537,390, 709,-3475,406,370, 771,-3530,474,310, 811,-3681,98,190, 825,-3825,312,250, 734,-3989,256,260,
 795,-4067,237,280, 833,-4122,287,300, 875,-4160,388,350, 917,-4214,409,380, 964,-4257,351,360, 1012,-4269,413,380, 1067,-4286,345,350, 1133,-4291,241,320,
 1178,-4286,194,300, 1322,-4390,230,360, 1475,-4350,260,420, 642,-3428,537,-390, 592,-3538,285,300, 550,-3630,120,230, 508,-3705,20,150, 771,-3530,474,-310,
 835,-3508,300,310, 896,-3503,205,290, 962,-3407,140,260, 1100,-3406,60,220, 917,-4214,409,-380, 868,-4323,250,340, 774,-4362,160,290, 676,-4472,80,230,
 564,-4502,15,150, 1012,-4269,413,-380, 1051,-4403,190,330, 1029,-4587,150,300, 1041,-4727,110,280, 936,-4878,40,210, 1012,-4269,413,-380, 1108,-4150,290,350,
 1166,-4003,220,330, 1288,-3862,130,300, 1352,-3710,50,220, 290,-5190,6,-110, 315,-5219,13,120, 332,-5249,45,140, 341,-5273,57,160, 393,-5285,100,210,
 473,-5298,130,230, 606,-5281,240,320, 715,-5269,155,290, 795,-5210,290,370, 896,-5134,185,340, 1017,-5057,320,430, 606,-5281,240,-320, 570,-5175,130,230,
 574,-5084,40,150, 795,-5210,290,-370, 838,-5090,170,280, 793,-4982,60,190, 795,-5210,290,-370, 818,-5316,160,270, 829,-5368,60,190, 393,-5285,100,-190, 285,-5300,83,130, 224,-5305,52,110, 180,-5320,22,95, 130,-5360,2,80];
// The still view's ground is a formula, sampled on rings that lie far apart. A
// steep ridge that crosses them aslant breaks into teeth between two of them.
// So its larger forms are worked out anew for every place, without the finest
// octaves, and only what is left of the samples is read between the rings.
const noxForms=noxShape.replace('float striae(vec2 p){','float striae(vec2 p,int most){').replace('k<7;','k<most;')
 .replace('vec2(17.,5.3))','vec2(17.,5.3),4)').replace('2.24*m.rg)','2.24*m.rg,2)').replace('.23*b.rg)','.23*b.rg,1)').replace('+4.84)','+4.84,5)');
export const restShape=landNoise+noxForms+`
uniform sampler2D from;
// What is left, and the highest sight line between this ring and the one before.
// A ridge that is only looked for on the rings has gaps to see through.
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);float u=((float(p.x)+.5)/2048.-.5)*3.64,h[7],z[7],most=-9.;
 for(int i=0;i<7;i++){z[i]=exp2((float(p.y)+.5-float(i)/6.)/512.*7.8-1.82);h[i]=noxField(u,z[i]).x;}
 float a=texelFetch(from,p,0).r-h[0],b=p.y>0?texelFetch(from,p-ivec2(0,1),0).r-h[6]:a;
 for(int i=0;i<7;i++)most=max(most,(max(h[i]+mix(a,b,float(i)/6.),0.)-${NOX_UP})/z[i]);
 frag=vec4(a,most,0.,1.);
}`;
// What depends on nothing but the place is worked out before, in two small programs, and read here. Direct3D's time grows faster than the
// square of a program's length: with all of it in one text the land took it 14 s of processor, now the three take 7 together.
const slotOf='uniform ivec4 slot; // the corner of the window inside its tile, tile mask\n';
// The ground of the two still views. x: its height by the start, y, z: the sight lines, w: how steep; by Last Light what coastAt gives.
export const fixedShape=landNoise+slotOf+coastField+noxForms+`
uniform sampler2D still,rest;
// The still view's own ground: height, the highest sight line up to there, the
// calm one below it, and the backs of what is in sight. What the formula leaves
// out follows a curve through the four nearest rows and columns. steep is the lie
// of the land around.
vec4 stillAt(vec2 v,out float steep){
 vec2 st=vec2(v.x/(3.64*v.y)+.5,(log2(v.y)+1.82)/7.8),p=st*vec2(2048.,512.)-.5,i=floor(p),f=p-i;vec4 s=vec4(noxField(v.x/v.y,v.y).x,textureLod(still,st,0.).gba);
 mat2x4 w;for(int k=0;k<2;k++){float x=f[k];w[k]=vec4(((-.5*x+1.)*x-.5)*x,(1.5*x-2.5)*x*x+1.,((-1.5*x+2.)*x+.5)*x,(.5*x-.5)*x*x);}
 for(int y=0;y<4;y++)for(int x=0;x<4;x++)s.x+=w[0][x]*w[1][y]*texelFetch(rest,clamp(ivec2(i)+ivec2(x-1,y-1),ivec2(0),ivec2(2047,511)),0).r;
 vec2 e=vec2(textureLod(still,st+vec2(.005,0.),0.).r-textureLod(still,st-vec2(.005,0.),0.).r,textureLod(still,st+vec2(0.,.008),0.).r-textureLod(still,st-vec2(0.,.008),0.).r)/(v.y*vec2(.0364,.0865));
 steep=length(vec2(e.x,e.y-v.x/v.y*e.x));return s;
}
void main(){
 vec2 q=vec2((ivec2(gl_FragCoord.xy)-slot.xy)&slot.z)*texel,P=home+q;
 frag=vec4(0.);
 if(length(P)<12000.){
  vec2 v=(P-vec2(${NOX_EYE}))/${NOX_S}.;
  if(v.y>.3&&v.y<12.5&&abs(v.x)<1.8*v.y){float lean;vec4 s=stillAt(v,lean);frag=vec4(s.xyz,lean);}
 }else{
  vec2 v=P-vec2(${LAST[0]}.,${LAST[1]}.);float d=length(v)/260.;
  if(d<=70.)frag=coastAt(clamp(atan(v.x,v.y),-1.34,1.34),max(d,1.));
 }
}`;
// xy: height and fire of the small cones, z: how far the canyon is, w: dunes.
export const looseShape=landNoise+slotOf+`
float leg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
float canyonAt(vec2 p){
 p+=vec2(noise2(p/830.+12.),noise2(p/830.+51.))*560.-280.;
 p+=vec2(noise2(p/270.+2.),noise2(p/270.+31.))*150.-75.;
 float d=leg(p,vec2(-120.,-3080.),vec2(640.,-2500.));
 d=min(d,leg(p,vec2(640.,-2500.),vec2(1480.,-2620.)));
 d=min(d,leg(p,vec2(1480.,-2620.),vec2(2330.,-2420.)));
 d=min(d,leg(p,vec2(2330.,-2420.),vec2(2090.,-1450.)));
 d=min(d,leg(p,vec2(2090.,-1450.),vec2(3020.,-760.)));
 d=min(d,leg(p,vec2(3020.,-760.),vec2(3370.,310.)));
 d=min(d,leg(p,vec2(3370.,310.),vec2(2690.,1120.)));
 d=min(d,leg(p,vec2(2690.,1120.),vec2(3130.,2100.)));
 d=min(d,leg(p,vec2(3130.,2100.),vec2(2620.,3500.)));
 return d;
}
// Where the crust has split, spatter piles up in rows of cones. Now and then
// one row to a square of seven kilometres. Gives height and fire.
vec2 cones(vec2 q){
 const float S=RP/56.;vec2 c0=mod(home,RP)/S+q/S,i0=floor(c0-.5),out2=vec2(0.);
 for(int j=0;j<=1;j++)for(int i=0;i<=1;i++){
  vec2 id=i0+vec2(i,j);ivec2 o=ivec2(mod(id,56.));
  float r0=rnd(o*3+7),r1=rnd(o*5+19),r2=rnd(o*7+37),r3=rnd(o*11+3);
  if(r0<.45)continue;
  vec2 c=id+.3+.4*vec2(r1,r2),at=(mod(c,56.)/56.)*vec2(1.,-1.)+vec2(${HOME[0]},${HOME[1]});
  vec4 k=textureLod(kind,at,1.),m=textureLod(plates,at,2.);
  // Not in the ranges, not in the sea, not at the pilot's feet.
  float on=smoothstep(.62,.4,k.b)*smoothstep(.505,.52,m.r)*step(.7,length(mod(c+28.,56.)-28.))*step(k.g,.4);
  if(on<=0.)continue;
  float a=1.1*r3+.35,n=3.+floor(r2*6.),gap=mix(170.,420.,r1);
  vec2 v=(c0-c)*S,dir=vec2(cos(a),sin(a));float s=dot(v,dir)/gap,t=dot(v,vec2(-dir.y,dir.x));t+=70.*sin(s*.7+r0*9.);
  for(int e=0;e<=1;e++){
   float l=floor(s)+float(e);if(abs(l)>n)continue;
   float z=rnd(o*13+ivec2(int(l)+20,5)),R=mix(70.,.95*gap,z*z)*(l==0.?1.5:1.);vec2 e2=vec2((s-l)*gap+(z-.5)*60.,t+(rnd(o+ivec2(int(l)+9,77))-.5)*110.);float x=length(e2);
   if(x>R*1.4)continue;
   // Cinders lie at their angle of rest around a pit. Lava has carried off one
   // side of many.
   float pit=R*mix(.22,.42,z),y=.56*(R-pit-max(0.,x-pit))-.9*clamp(pit-x,0.,.62*pit)*step(12.,pit),b=TAU*fract(z*17.);
   y*=1.-.75*step(.3,fract(z*31.))*smoothstep(.45,.97,dot(e2,vec2(cos(b),sin(b)))/(x+1.))*smoothstep(R,pit,x)*smoothstep(.5*pit,pit,x);
   y=.5*(y+sqrt(y*y+9.))*sat(.5*R/texel-.3);
   if(y>out2.x)out2=vec2(y*on,on*smoothstep(.45,.35,x/pit)*step(.55,z)*smoothstep(.02,.1,m.g*m.g));
  }
 }
 return out2;
}
// Sand and ash wander before the wind in long ridges with one steep side. It
// faces away from the hole, dark under a bright edge. Small ones climb the
// backs of the great.
float dune(float x){float f=fract(x),y=f<.85?f/.85:(1.-f)/.15;return mix(y,y*y*(3.-2.*y),.45);}
float dunes(vec2 q){
 vec2 a=at(SAND,q);float x=-a.y+.95*(noise2(at(BEDS+1,q)+7.)-.5)+.8*fbm(BEDS,q,2),back=fract(x);
 float size=mix(.4,1.,smoothstep(.2,.75,noise2(at(BEDS,q)+31.))),small=dune(4.*x+2.4*(noise2(a.yx*vec2(2.,1.)+3.)-.5))*smoothstep(.35,.8,noise2(a*2.+77.));
 return keep[SAND].x*size*dune(x)+.12*keep[SAND+2].x*small*smoothstep(0.,.25,back)*smoothstep(.85,.6,back);
}
void main(){
 vec2 q=vec2((ivec2(gl_FragCoord.xy)-slot.xy)&slot.z)*texel,P=home+q;
 frag=vec4(texel<140.?cones(q):vec2(0.),length(P)<12000.?canyonAt(P):1.e9,dunes(q));
}`;
// vein: how far a place lies out of the furrows down the slope, the two widest of them, -1 in a bed to 1 on a rib.
export const landShape='float vein=0.;\n'+landNoise.replace('if(i<2)broad=h.yz;','if(i<2){broad=h.yz;vein+=(i==0?.5:.6)*n.x*k;}')+slotOf+'uniform sampler2D early,aside;\n'+crustLand()+coastLaid+`
uniform vec4 vents[${NEARBY}],ventAt[${NEARBY}];uniform float ventCount; // way to it, rim, depth; its cell, lake, reach
layout(std140) uniform Peaks{vec4 ridge[${PEAKS.length/4}];}; // plain uniforms would be too many for a small chip
// The crests of the start valley: height, slope, and how far down from the edge.
// fold is how fast the slope turns there, on an edge and where two flanks meet.
float fold=0.;
vec4 crests(vec2 p){
 vec4 top=vec4(-60.,0.,0.,1.);fold=0.;
 for(int i=p.x<0.?1:${WEST+1},n=p.x<0.?${WEST}:${PEAKS.length/4};i<n;i++){
  vec4 a=ridge[i-1],b=ridge[i];if(b.w<0.)continue;
  vec2 d=b.xy-a.xy,v=p-a.xy;float s=1./dot(d,d),t=clamp(dot(v,d)*s,0.,1.),reach=mix(abs(a.w),b.w,t),l=dot(v-=d*t,v),x=(sqrt(l+16.)-4.)/reach;
  if(x>=1.)continue;
  float high=mix(a.z,b.z,t)+60.,y=high*sq(1.-x)-60.;
  // Edges stay sharp. In the hollows between them one flank bends into the next,
  // for the streams must not jump from one way down to another.
  float k=(300.*x+25.)*(1.-x)+.01,m=sat(.5+.5*(y-top.x)/k),far=sqrt(l+900.);
  vec4 flank=vec4(y,-2.*high*(1.-x)/(reach*far)*v+(b.z-a.z)*6.*t*(1.-t)*smoothstep(0.,.25,x)*sq(1.-x)*s*d,x);
  fold=max(mix(fold,1800.*high/(reach*far*far*far),m),2.*m*(1.-m)*dot(flank.yz-top.yz,flank.yz-top.yz)/k);
  top=mix(top,flank,m);top.x+=k*m*(1.-m);
 }
 return top;
}
// The frozen lake lies open between them. How far away its shore is.
const vec3 LAKE[7]=vec3[7](vec3(0.,-5420.,235.),vec3(10.,-4900.,315.),vec3(-50.,-4240.,465.),vec3(-130.,-3670.,590.),vec3(-130.,-3000.,700.),vec3(-220.,-2600.,640.),vec3(-300.,-2300.,500.));
float lakeAt(vec2 p){
 float far=1.e9;
 for(int i=1;i<7;i++){vec3 a=LAKE[i-1],b=LAKE[i];vec2 d=b.xy-a.xy,v=p-a.xy;float t=clamp(dot(v,d)/dot(d,d),0.,1.);far=min(far,length(v-d*t)-mix(a.z,b.z,t));}
 return far;
}
uniform sampler2D still;
vec3 backAt(vec2 v){
 vec2 st=vec2(v.x/(3.64*v.y)+.5,(log2(v.y)+1.82)/7.8);vec2 e=vec2(textureLod(still,st+vec2(.003,0.),0.).a-textureLod(still,st-vec2(.003,0.),0.).a,textureLod(still,st+vec2(0.,.005),0.).a-textureLod(still,st-vec2(0.,.005),0.).a)/(v.y*vec2(.02184,.05406));
 return vec3(textureLod(still,st,0.).a*${NOX_S}.,e.x,e.y-v.x/v.y*e.x);
}
// Old lava lies in beds, no two equally thick. Each breaks off in a cliff, with
// a ledge on top and rubble at its foot. Soft ones leave no mark. No cliff is
// so steep that its edge would turn to teeth in the mesh.
float beds(float h,float thick,float hard,float steep,vec2 where){
 float x=h/thick,i=floor(x),a=i+.92*rnd(ivec2(i,57));
 if(x<a){i-=1.;a=i+.92*rnd(ivec2(i,57));}
 // A bed grows harder and softer along its way.
 float d=1.+.92*(rnd(ivec2(i+1.,57)))-(a-i),f=(x-a)/d,k=smoothstep(hard,hard+.25,rnd(ivec2(i,183))+1.1*(noise2(where+i*vec2(7.31,3.17))-.5));
 float w=clamp(.19*steep,.12,.46),p=.52-w,r=.52+w,lo=.5*p,hi=1.-.08*(1.-r),t=sat((f-p)/(r-p));
 float y=f<p?f*.5:f<r?mix(lo,hi,mix(t,t*t*(3.-2.*t),.6)):1.-.08*(1.-f);
 return mix(h,(a+y*d)*thick,k);
}
// Gullies down a cone. x counts them around it, down goes from the summit to the
// foot. Most begin some way below the rim and lean over to a neighbour until
// they join it. The ground drops from ribs to beds, .6 to 0. width: metres from one
// to the next. A rib less than some forty metres wide has worn down, and rubble rounds the beds.
float gully(float x,float n,int seed,float down,float width){
 float i=floor(x),f=x-i,d=9.,k=min(40./width,.3);
 for(int j=-2;j<=2;j++){
  int o=int(mod(i+float(j),n));float r=rnd(ivec2(o,seed)),s=rnd(ivec2(o,seed+40)),minor=step(.38,s);
  float at=float(j)+.5+.7*(r-.5)+minor*(fract(r*8.)<.5?-.85:.85)*smoothstep(.15,.95,down);
  float a=length(vec2(f-at,4./width))+minor*.6*smoothstep(.14,-.04,down-.7*(s-.38)),m=max(k-abs(d-a),0.);d=min(d,a)-.25*m*m/k;
 }
 return .8*(1.-exp(-1.7*d));
}
// The height of the country without its curves, and how hot it is, for a look at what lies on either side.
float heatAbout(vec2 q){return textureLod(plates,(platePart.xy+q*platePart.zw+vec2(plateCell.xy)+.5)/float(plateCell.w+1),float(plateCell.z)).g;}
float landAbout(vec2 q){vec2 t=platePart.xy+q*platePart.zw,i=floor(t),f=t-i;ivec2 c=plateCell.xy+ivec2(i);return mix(mix(H(0,0),H(1,0),f.x),mix(H(0,1),H(1,1),f.x),f.y);}
void main(){
 vec2 q=vec2((ivec2(gl_FragCoord.xy)-slot.xy)&slot.z)*texel,P=home+q;
 float far=length(P);
 vec2 w=fbm2(WARP,q,5);vec4 lone=texelFetch(aside,ivec2(gl_FragCoord.xy),0);
 vec4 p,sort;vec3 shore;float bend;vec4 c=lay(q+w*320.,p,sort,shore,bend);
 vec3 h=c.xyz;float floor0=sort.r,table=sort.g,rug=sort.b,crest=clamp(-c.w*110.,-1.,1.);
 // No fire under the frozen lake.
 float frozen=1.-smoothstep(.75,1.25,length((P-vec2(0.,-2600.))/vec2(3300.,4600.)));
 float heat=p.g*p.g*(1.-frozen);
 float valley=0.,open0=0.,rim=1.,swing=bend,around=smoothstep(2950.,2200.,length(P-vec2(0.,-3900.)));
 if(around>0.){
  float n0=noise2(at(CARVE,q))-.5,n1=noise2(at(CARVE+1,q))-.5,n2=noise2(at(CARVE+2,q))-.5;vec2 a=P+w*90.;float d=lakeAt(a)+240.*n0+130.*n1+50.*n2;
  // Up from its shore the ground rises gently.
  d=.5*(d+sqrt(d*d+900.));d=.1*d+.0004*d*d-9.;
  float soften=30.+.5*max(0.,d);open0=around*sat(.5+.5*(h.x-d)/soften);h=mix(h,vec3(d,0.,0.),open0);h.x-=soften*open0*(1.-open0);
  a+=vec2(n1,n2)*vec2(80.,45.)+vec2(n0,-n1)*vec2(90.,60.);vec4 top=crests(a);
  // Every crest that the still view's eye can see has a back, though it never shows it.
  vec2 v=(a-vec2(${NOX_EYE}))/${NOX_S}.;
  if(v.y>.3&&v.y<12.5&&abs(v.x)<1.5*v.y){
   vec3 b=backAt(v);b.x=mix(-60.,b.x,smoothstep(.3,.6,v.y)*smoothstep(12.5,10.5,v.y)*smoothstep(1.45,1.05,abs(v.x/v.y)));
   float m=sat(.5+.5*(b.x-top.x)/30.);fold=mix(fold,.004,m);top=mix(top,vec4(b,.35),m);top.x+=30.*m*(1.-m);
  }
  rim=top.w;
  valley=around*sat(.5+.5*(top.x-h.x)/40.);swing=max(mix(bend,fold,valley),valley*(1.-valley)*dot(top.yz-h.yz,top.yz-h.yz)/20.);h=mix(h,top.xyz,valley);h.x+=40.*valley*(1.-valley);
  float still=max(valley,open0);crest*=1.-still;table*=1.-still;rug=mix(rug*(1.-open0),.75,valley);floor0=max(floor0,open0)*(1.-valley);
 }
 // The spline has rounded every crest and every stream bed. How much it takes
 // from a roof of two planes follows from slope and bend. Here it is put back,
 // in metres, with the slope that comes along.
 float wide=1./platePart.z,edge0=.93*wide*bend/(length(c.yz)+.93*wide*bend+1.e-3),keen=smoothstep(.2,.6,rug)*(1.-max(valley,open0));
 float edged=.35*wide*wide*bend*edge0*edge0*clamp(-1.3*c.w/(bend+1.e-6),-1.,1.)*keen;
 // The nearest volcano, and the gullies down its sides.
 vec4 vent=vec4(0.),ventIs=vec4(0.);float cone=9.,ribs=0.,comb;vec2 broad;
 for(int i=0;i<int(ventCount);i++){float l=length(q-vents[i].xy)/ventAt[i].w;if(l<cone){cone=l;vent=vents[i];ventIs=ventAt[i];}}
 if(cone<1.15){
  vec2 d=q-vent.xy;float l=length(d),a=atan(d.y,d.x)/TAU+.5;ribs=smoothstep(.95,2.6,l/vent.z)*smoothstep(1.12,.7,cone)*smoothstep(.06,.3,length(h.yz));
  float wide=TAU*l,turn=a+.034*w.x+.016*fbm(BEDS,q,2)+.006*(noise2(at(CARVE,q))-.5)+28.*fbm(CRAG,q,2)/wide;
  h.x+=ribs*(.34*wide/36.*(gully(turn*36.,36.,11,cone,wide/36.)-.3)+.28*wide/98.*(gully(turn*98.,98.,12,cone,wide/98.)-.3)*smoothstep(.1,.3,cone)+.24*wide/260.*(gully(turn*260.,260.,13,cone,wide/260.)-.3)*sat(2.-texel*260.*4./wide));
  rug*=mix(1.,.3,ribs);edged*=1.-ribs;keen*=1.-ribs;
  // The map knows nothing of the cone. Its lava would lie on the flanks in rings.
  heat*=smoothstep(.8,1.,cone);
 }
 rug*=1.-floor0;
 // The sea has cut into high land and left it standing in cliffs. Low land
 // meets the water in beaches.
 float dry=1.,face=0.,tall=smoothstep(10.,45.,shore.x)*(1.-max(valley,open0))*smoothstep(.22,.5,noise2(at(BEDS+1,q)+31.));
 if(shore.z>.002&&shore.z<.998){
  // A quarter of a kilometre lies between dry and wet.
  float soak=shore.z+tall*smoothstep(0.,.12,shore.z)*smoothstep(1.,.88,shore.z)*(.16*(noise2(at(CARVE,q))-.5)+.20*(noise2(at(CARVE+1,q))-.5)+.12*(noise2(at(CARVE+2,q))-.5)),e=mix(.48,clamp((shore.x-shore.y)*.0016,.07,.45),tall);
  dry=smoothstep(.5-e,.5+e,soak);face=dry*(1.-dry)*2.*(shore.x-shore.y)/(e*260.)*tall;
  h.x+=(mix(shore.y,shore.x,dry)-c.x)*(1.-max(valley,open0))*smoothstep(.002,.03,shore.z)*smoothstep(.998,.97,shore.z);
 }
 h=carve(h,h.yz,q,swing,mix(.26*mix(.03,1.,smoothstep(0.,.8,rug)),.21*smoothstep(-.02,.22,rim),valley),1.-.65*valley,mix(.97,1.05,valley),comb,broad);crest=clamp(.6*crest+comb,-1.,1.);
 // The canyon needs high ground on either side to be one.
 float gorge=lone.z;h.x+=.85*max(0.,175.-h.x)*smoothstep(900.,300.,gorge)*smoothstep(450.,1000.,P.x);
 float steep=max(max(length(broad),face),.7*wide*bend*edge0*edge0*edge0*keen);
 vec2 swells=rolling(FLAT,q+130.*w,8),crags=ridged(CRAG,q+150.*w,8);
 // Edges of a few metres are not for samples that lie far apart. And where
 // noise moves something steep, only its broad waves may do so, or the same
 // place would stand at another height once seen from nearer by.
 float coarse=1.-smoothstep(8.,40.,texel),crag=crags.y,rib=crags.x,soft=swells.y,low=swells.x,scarp=smoothstep(.14,.7,steep),bluff=scarp*mix(.55,1.,rug);
 float block=0.,slab=0.;if(scarp>.01||gorge<400.||cone*ventIs.w<1.7*vent.z)for(int i=0;i<3;i++){block+=keep[BLOCK+i].x*blocks(at(BLOCK+i,q))*exp2(-1.15*float(i));if(i<1)slab=block;}
 // Beds show where the ground is steep, plainly in the tablelands and as a
 // hint in the ranges. The rock breaks along them in corners and alcoves.
 // Sheer walls would hang like curtains without them.
 float sheer=smoothstep(.75,1.8,steep);vec2 where=at(BEDS+1,q);
 h.x+=edged*(edged>0.?.95+1.2*(crag-.42)+1.2*low:.7);
 // Here the rock is sound, there it is rotten.
 block*=mix(.25,1.5,smoothstep(.25,.75,noise2(where*3.+19.)));
 // Sheer walls and scarps break into blocks. On other slopes water has the word.
 float broke=bluff*mix(.42,1.,max(sheer,table));
 h.x+=((rib-.42)*18.+9.*block)*broke*(1.-.7*valley)*(1.+.7*sheer);
 float lift=60.*fbm(BEDS,q,2),ledge=beds(h.x+lift,mix(74.,92.,table),mix(.3,.42,table),max(steep,.5),where)-lift;
 // In the ranges one mountain shows them and the next is all of a piece. The side of a volcano lies as its ash and its lava ran down it:
 // level steps all the way round would make a pyramid of it. Only the walls of the crater show them.
 float flank=cone<1.15?smoothstep(1.15,.9,cone)*smoothstep(.95,1.3,cone*ventIs.w/vent.z):0.;
 h.x=mix(h.x,ledge,smoothstep(.22,.55,steep)*mix(.6*smoothstep(.4,.66,noise2(at(BEDS,q)+vec2(11.,83.))),1.,max(table,.8*sheer))*coarse*(1.-.8*valley)*(1.-.92*flank));
 // Open ground is part ash plain, part lava field.
 float region=fbm(REGION,q,3),open=1.-smoothstep(.35,.75,rug),broken=open*smoothstep(.40,.60,sort.a+.45*low+.12*region)*(1.-floor0);
 // Open water where the pilot starts. What stands around it is cut back before it
 // gets its needles, or the cut would show as a smooth face.
 float pond=1.e9;
 if(far<12000.){pond=max(0.,length((P-vec2(0.,-5420.)+160.*w)*vec2(1.25,1.))-250.-70.*rib);h.x=min(h.x,-7.+1.35*pond);}
 // The needles of the valley are split all the way down. Most stand in the west,
 // and the island in the north has few.
 if(valley>0.)h.x+=valley*(smoothstep(0.,120.,h.x)*(mix(16.,34.,smoothstep(.02,.22,rim))*(crag-.42)+16.*soft)+mix(1.,.4,smoothstep(-3200.,-2700.,P.y))*fins(q,60.*w,broad,smoothstep(.8,.2,rim)*smoothstep(20.,140.,h.x)*mix(100.,60.,smoothstep(-300.,300.,P.x)),smoothstep(.8,.2,rim)*45.*smoothstep(0.,60.,h.x),22.*smoothstep(4.,45.,h.x)));
 h.x+=broke*((crag-rib)*20.+7.*block+5.*soft)*(1.+.6*sheer*(1.-valley))+(1.-scarp)*(1.-.8*ribs)*(low*mix(mix(11.,4.,open),1.5,floor0)+(soft-low)*mix(mix(12.,.8,open),6.,broken)+(crag-.42)*mix(mix(2.6,.25,open),1.5,broken));
 vec2 row=vec2(0.);
 if(rug<.7&&texel<140.){row=lone.xy;h.x+=row.x+(row.x>0.?row.x*(.06*(crag-.4)+.14*low):0.);}
 // Dunes where the ash is deep. A hollow is level too, but only for a few steps.
 float sand=open*(1.-broken)*(1.-floor0)*smoothstep(.16,.07,steep+25.*swing)*smoothstep(25.,60.,c.x);
 sand*=smoothstep(-.05,.07,region);h.x+=48.*sand*lone.w;
 // Streams run down the valley floors in many shallow beds that meet and part.
 // Where a floor is quite level there is no way down, and no stream.
 float falls=smoothstep(.001,.006,length(c.yz));
 if(sort.r*falls>0.&&keep[FLAT+2].x>0.){
  vec4 o=phase[CARVE+2];vec2 down=normalize(c.yz),n=furrow(at(CARVE+2,q)+2.*w,vec2(o.z*down.x-o.w*down.y,o.w*down.x+o.z*down.y)/length(o.zw));
  h.x-=falls*sort.r*(1.-open0)*(1.-scarp)*keep[FLAT+2].x*smoothstep(.42,.6,noise2(where+vec2(7.,29.)))*(3.2*smoothstep(-.1,-.9,n.x+.3*low)-.7*smoothstep(-.4,.3,n.x));
 }
 // Lava came to rest in sheets, each with a lobed edge and a steep front.
 float sheet=(low*2.2+w.x*1.7+w.y+4.)*3.4,edge=fract(sheet);
 h.x+=broken*(mix(6.,14.,rnd(ivec2(floor(sheet),77)))*smoothstep(0.,.22,edge)*(1.-edge*edge)-3.)*coarse;
 // Stacks stand off the cliffs.
 float near=smoothstep(.0,.015,shore.z)*tall*(1.-frozen)*smoothstep(45.,8.,h.x);
 if(near>0.)for(int k=0;k<2;k++){
  float size=k==0?430.:240.;
  vec2 c0=mod(home,size*256.)/size+q/size+float(k)*7.7,id=floor(c0),f=c0-id;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
   ivec2 o=ivec2(id)+ivec2(i,j);
   float r0=rnd(o*3+5),r1=rnd(o*5+91),r2=rnd(o*7+13);
   if(r0<.72)continue;
   vec2 v=(f-vec2(i,j)-.18-.64*vec2(r1,r2))*size;v=mat2(cos(r0*40.),sin(r0*40.),-sin(r0*40.),cos(r0*40.))*v;
   float R=size*(.05+.10*r2),l=length(v*vec2(1.,.5+.7*r1))/R;
   if(l>4.)continue;
   l+=1.3*(rib-.45)+1.1*low;
   float high=min((k==0?64.:30.)+210.*r1*r1*(k==0?1.:.4),shore.x*.8);
   // Steep, but not so steep that the mesh would show teeth.
   h.x=max(h.x,mix(-60.,high*(1.-.3*l*l)+26.*(crag-.4),near*(1.-smoothstep(.6,.6+max(.46,(high+60.)/(3.2*R)),l))));
  }
 }
 // Lava runs level from bank to bank in the beds the country gives it. Where a
 // bed dips a little below the sea it has filled it. Deeper down the sea won.
 // It does not cling to hillsides in sheets. Where a wide field slopes by more than a fourth, it runs down the furrows in streams that part and join,
 // with levees between them, the narrower the steeper it falls. A bed with banks on both sides it fills from one to the other.
 float slant=length(c.yz),bar=mix(.30,.15,smoothstep(30000.,90000.,min(far,length(P-vec2(240000.,22000.))))),spill=0.;
 if(slant>.24&&heat>bar-.3){
  vec2 across=vec2(-c.z,c.y)/slant*220.,at_=q+w*320.;float banks=.5*(landAbout(at_+across)+landAbout(at_-across))-landAbout(at_),beside=min(heatAbout(at_+across),heatAbout(at_-across)),room=mix(.42,-.28,smoothstep(.30,.68,slant));
  spill=smoothstep(.24,.42,slant)*(1.-smoothstep(1.5,10.,banks))*smoothstep(bar-.03,bar+.10,beside*beside)*smoothstep(room,room+.32,vein+.25*low);
 }
 // Its rim is ragged where the country is level. On a slope the small bays would only be puddles beside the river.
 float rag=.16*mix(soft,low,.8*smoothstep(.015,.09,slant)),held=smoothstep(-16.,-6.,c.x),melt=smoothstep(bar,bar+.12,heat+rag-.05*(crag-.42)-.9*spill)*held,bed=mix(c.x,.5*(c.x+9.+sqrt(sq(c.x-9.)+60.)),held);
 h.x=mix(h.x,bed+5.*crag,.85*smoothstep(bar-.15,bar+.02,heat+.10*soft-.6*spill*smoothstep(.2,.5,slant)));
 // It has built its own banks.
 h.x+=9.*g((heat+rag-.05*(crag-.42)-bar+.025)/.035)*smoothstep(.8,.4,rug)*(1.-min(1.,4.*spill));
 h.x=mix(h.x,bed-5.+1.4*(crag-.42),melt);
 float ice=smoothstep(.40,.26,p.a),ash=mix(sat(.55-.6*crest-1.1*steep+.8*soft),1.,sand);
 float folds=mix(.42+.9*soft,crag,max(scarp,.4*broken));
 melt=max(melt,row.y);
 // The great craters: a sheer wall, a rough floor and, in some, a lake of lava.
 if(cone<1.15){
  vec4 v=vent;vec2 d=q-v.xy;float l=length(d)/v.z,top=texelFetch(high,ivec2(ventIs.xy),0).r;
  // The map's lava stays off the crown.
  float off=smoothstep(1.7,2.3,l);h.x=mix(max(h.x,c.x+8.*crag),h.x,off);melt*=off;
  if(l<1.6){
   l=length(d+v.z*(.42*w+.10*vec2(low,rib-.4)))/v.z;
   float ground=top-v.w+10.*crag+16.*soft,wall=sat((l-.62)/.42);
   // Rubble below, then the cut edges of the beds.
   wall=v.w*(.42*smoothstep(0.,.62,wall)+.85*smoothstep(.50,.86,wall));wall=mix(wall,beds(wall,47.,.2,1.6,where),smoothstep(.42,.6,wall/v.w));
   h.x=min(h.x,ground+wall+9.*block+max(0.,l-1.)*1500.);
   if(ventIs.z>.5){
    // An inner pit, and fire at the bottom.
    h.x=min(h.x,ground-70.+1200.*max(0.,l-.39));
    float pool=smoothstep(.41,.39,l);h.x=mix(h.x,top-v.w-74.+2.*crag,pool);melt=max(melt,pool);
   }
  }
 }
 float fan=0.;
 if(far<12000.){
  ash=mix(ash,.35,valley);melt*=smoothstep(.95,1.25,length((P-vec2(0.,-2600.))/vec2(3300.,4600.)));
  if(gorge<900.){
   float floorY=mix(-7.,9.,smoothstep(.42,.62,noise2(P/520.+19.)));
   // Scree lies at the foot of the wall. Above it gullies have cut back into the
   // cliffs, the farther the higher up, and the greatest open side valleys.
   float n2=noise2(P/103.+vec2(61.,5.)),wall=gorge-50.-46.*noise2(P/370.+4.)+44.*(n2-.5)+45.*low,scree=mix(12.,58.,noise2(P/160.+33.));
   wall=.5*(wall+sqrt(wall*wall+160.));wall+=(52.*(rib-.45)+18.*slab)*smoothstep(6.,70.,wall);
   float g1=1.-abs(2.*noise2(P/270.+vec2(3.,9.))-1.),g2=1.-abs(2.*n2-1.);
   float lie=mix(1.2,2.25,noise2(P/210.+77.))*(1.-.7*smoothstep(.5,1.,g1))*(1.-.42*smoothstep(.45,1.,g2)),cut=.66*min(wall,scree)+lie*max(0.,wall-scree)+2.6*max(0.,wall-mix(70.,200.,noise2(P/540.+8.)))+floorY;
   cut+=(16.*(crag-rib)+14.*(block-slab))*smoothstep(8.,60.,wall);
   cut=mix(cut,beds(cut+lift,78.,.2,.8*lie,P/330.)-lift,smoothstep(20.,55.,cut)*coarse);
   h.x=min(h.x,cut+3.*crag+8.*soft);
  }
  h.x=min(h.x,-7.+2.4*pond);
  // Before the still view's eye lies the very ground it was painted from. v is a
  // place in its units. That ground was made for one eye: from behind it is all
  // long backs that run away from there. So whatever the eye cannot see is the
  // mountain's own, as long as that stays out of its sight.
  vec2 v=(P-vec2(${NOX_EYE}))/${NOX_S}.;
  if(v.y>.3&&v.y<12.5&&abs(v.x)<1.8*v.y){
   vec4 s=texelFetch(early,ivec2(gl_FragCoord.xy),0);float lean=s.w,z=v.y;s.xyz=vec3(s.x,s.yz*z+${NOX_UP})*${NOX_S}.;
   fan=smoothstep(.3,.6,z)*smoothstep(12.5,10.5,z)*smoothstep(mix(1.75,1.14,smoothstep(1.6,3.2,z)),mix(1.15,.96,smoothstep(1.6,3.2,z)),abs(v.x/z)+.12*low);
   float seen=1.-smoothstep(4.,28.,s.y-s.x);
   h.x=mix(h.x,mix(min(h.x,s.z-3.-44.*crag-9.*max(0.,block)),s.x,seen),fan);fan*=seen;ash=mix(ash,.35,fan);melt*=1.-fan;steep=mix(steep,lean,fan);
  }
  float cold=1.-smoothstep(.8,1.12,length((P-vec2(0.,-2600.))/vec2(3300.,4600.))+.3*soft);
  ice=max(ice,cold);
 }
 melt*=smoothstep(-3.,-.5,h.x);
 // The recipe's finest ribs are narrower than the samples of all but the nearest
 // ground. These stand in for them, and like them run away from where the picture was taken.
 float same=lastLight(P,crag,soft,h.x,melt,folds,ash,ice);
 if(same>0.)h.x+=same*smoothstep(2.,34.,h.x)*(1.-smoothstep(0.,.15,melt))*(.3+1.1*smoothstep(.34,.62,crag))*fins(q,vec2(0.),normalize(P-vec2(${LAST[0]}.,${LAST[1]}.)),0.,18.,6.);
 crust(h.x,ash,melt,ice,steep,q);
 float H=h.x;
 // The rock falls into the sea as steeply as it stands over it, so the floor is laid out anew: a shelf where waves can break, 3.5 m deep over what
 // would be the first 20 m and 14 m over the next 24, then the edge and the deep. Along a beach runs a trough and beyond it a bar, with gaps
 // where the water finds its way out again. The rock dips at the foot of a cliff, there the sea has cut a platform instead. Round Last Light the floor falls away at once, as it did when its pictures were matched.
 if(H<0.){
  float r=-H,s=r*(1.-.35*tall),depth=.3+3.2*pow(min(s,20.)/20.,1.2)+10.5*pow(sat((s-20.)/24.),1.5)+76.*smoothstep(44.,70.,s);
  depth+=.6*(g((s-8.5)/2.6)-g((s-15.)/2.8))*(1.-tall)*smoothstep(.36,.56,noise2(at(CARVE+1,q)));
  H=-mix(min(90.,2.*r+.6),depth,smoothstep(6000.,9000.,length(P-vec2(${LAST[0]}.,${LAST[1]}.))));
 }
 // Height and soil go into one picture, apartShape takes them apart again.
 vec4 soil=floor(clamp(vec4(melt,folds,ash,ice),0.,1.)*255.+.5);
 frag=vec4(H,soil.r*256.+soil.g,soil.b*256.+soil.a,1.);
}`;
// A picture to work in, of a window's size or of the strip that is asked for.
function sheet(k,{w,h}){
 let t=land[k];
 if(!t||t.w<w||t.h<h){drop(t);t=land[k]=surface(...w>SIDE?[w,h]:[SIDE,SIDE],gl.RGBA32F);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)}
 return {...t,w,h};
}
export function runLand(p,target,maps,x,z,texel,n,slot=[0,0]){
 const u=anchor(x,z,texel),v=ventsNear(x,z,texel,n),all={rng:land.lots,gas:atlas,plates,high:country.high,kind:country.kind,still:land.still,rest:land.rest},one={home:u.home,texel:u.texel,ventCount:[v.many]};
 const ready=p=>{
  const loc=locations(p),at=k=>loc[k]??=gl.getUniformLocation(p,k);gl.useProgram(p);
  gl.uniform4fv(at('phase'),u.phase);gl.uniform4fv(at('keep'),u.keep);gl.uniform4iv(at('plateCell'),u.cell);gl.uniform4fv(at('platePart'),u.part);gl.uniform4i(at('slot'),slot[0],slot[1],n-1,0);return at;
 };
 const early=sheet('early',target),aside=sheet('aside',target),two=!target.tex,to=two?{...land.draft,w:target.w,h:target.h}:target;
 // Is neither of the two places in this window, nobody reads that picture.
 const s=texel*n,off=(a,b)=>Math.hypot(Math.max(x-a,0,a-x-s),Math.max(z-b,0,b-z-s));
 if(off(0,0)<12000||off(...LAST)<70*260){ready(F.P.fixed);pass(F.P.fixed,early,all,one)}
 ready(F.P.loose);pass(F.P.loose,aside,all,one);
 const at=ready(p);gl.bindBufferBase(gl.UNIFORM_BUFFER,0,country.peaks);
 if(v.many){gl.uniform4fv(at('vents'),v.way);gl.uniform4fv(at('ventAt'),v.cell)}
 dressCrust(p,x,z);
 pass(p,to,{...all,rise:crustMaps().rise,early,aside},one);
 if(two)pass(F.P.apart,target,{both:to});
}
// Direct3D builds a program with two outputs twice, and this one is the largest of
// the land. So it writes one picture, and heights and soil part here.
export const apartShape=`
uniform highp sampler2D both;
layout(location=1) out vec4 soil;
void main(){
 vec4 v=texelFetch(both,ivec2(gl_FragCoord.xy),0);
 frag=vec4(v.x,0.,0.,1.);soil=vec4(floor(v.y/256.),mod(v.y,256.),floor(v.z/256.),mod(v.z,256.))/255.;
}`;

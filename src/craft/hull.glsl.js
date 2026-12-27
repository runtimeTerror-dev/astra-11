// Skin and glass of the craft.
import {craftCommon,craftGlobe,craftLight} from './skin.glsl.js';

// Light of hot metal. What grows a millionfold from red to white in truth grows a thousandfold here, as if the eye went along.
export const planck=`
vec3 ember(float T){float k=sat((T-640.)/2360.),t=max(T,300.);return vec3(1.,2.55*exp(-3950./t),3.885*exp(-7355./t))*80.*pow(k,4.2);}
`;
// What the four engines do, and where they sit in the craft as its file has it.
export const engines=`
uniform vec4 engineRest[8]; // for each: middle of its mouth, radius; the way the gas leaves it, how deep the fire sits
uniform vec4 enginePush,engineBurn,engineHot,engineSick,engineSoak; // the last: how far the heat has come through to the shells
float four(vec4 v,int i){return dot(v,vec4(equal(ivec4(i),ivec4(0,1,2,3))));}
`;
// Dice, and folds between flat facets.
export const dice=`
#ifndef DICE
#define DICE
float roll(ivec2 c){uint x=uint(c.x)*1597334677u^uint(c.y)*3812015801u;x=(x^(x>>16))*2246822519u;return float((x^(x>>13))>>8)/16777215.;}
// Three at once in as many steps as one: these stand in the hull's programs forty times.
vec3 rolls(ivec3 a,ivec3 b){uvec3 x=uvec3(a)*1597334677u^uvec3(b)*3812015801u;x=(x^(x>>16))*2246822519u;return vec3((x^(x>>13))>>8)/16777215.;}
vec2 crease(vec2 p){
 vec2 s=p+(p.x+p.y)*.36602540;ivec2 i=ivec2(floor(s));vec2 f=s-vec2(i);i=i*2+(f.x>f.y?ivec2(1,0):ivec2(0));
 return rolls(i.x+ivec3(0,311,0),i.y+ivec3(0,97,0)).xy*2.-1.;
}
#endif
`;
export const hullFragment=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DArray;
in vec3 q,rel,local,here,facing,sky;in vec4 seam;in float ao;flat in vec4 sort;
uniform sampler2DArray skins,sheetSkin,sheetRough,sheetBump,sheetRim; // of the sheets: colour; rough, metal; slopes; way to the next edge, how open
uniform sampler2D wear,craftDeep,inks;
uniform float sheets; // which sheets the model has: 1 the hull's, 2 that of the works, 3 both
uniform vec4 paints[64]; // the model's own paints and metals where no picture shows them: colour and roughness, under 0 for metal. All 0 when it does not say
uniform mat4 craftDial;uniform vec4 craftWork,dials,inkAt[5]; // how hard each engine works, 1 without its burner; which face each display shows; the faces on their sheet
uniform float hullLamp;
uniform vec4 flood[14],cabin[6]; // small lamps: place and kind (1 on the hull, 2 in the cabin), colour. The cabin: middle, half its size, the displays, where they face, the hood, the pilot's eyes
uniform vec4 craftAir; // key light, open sky, boost, entry heat
uniform float closeOn; // 1 where the light comes from the disk close by
uniform vec3 craftFlow; // where the air comes from
in float behind; // metres to the edge before this place that meets the air
out vec4 frag;
`+craftCommon+craftGlobe+craftLight+planck+engines+dice+`
// base colour and roughness; metal, clear coat, detail layer, its tile in metres. What has no sheet looks like this:
// carbon, paint, accent, gun metal, glass, core, strip, beacon, lift, metal, cabin, display, hot metal, rubber, cloth, copper, lamp, film, steel,
// polished, weave, felt, tray; rib, primer, foil, loom, tank, the bed of a plate; the inner face of a painted and of a black plate
const vec4 A[31]=vec4[31](vec4(.030,.031,.035,.44),vec4(.105,.108,.116,.46),vec4(.62,.205,.022,.50),vec4(.105,.108,.118,.44),vec4(.004,.005,.007,.10),vec4(.16,.15,.145,.55),
 vec4(.02,.02,.02,.3),vec4(.02,.02,.02,.3),vec4(.03,.035,.04,.3),vec4(.43,.42,.405,.34),vec4(.046,.047,.051,.58),vec4(.01,.01,.012,.2),vec4(.50,.47,.44,.34),vec4(.017,.017,.018,.70),
 vec4(.040,.029,.022,.62),vec4(.62,.37,.23,.32),vec4(.4,.4,.4,.2),vec4(.004,.005,.007,.10),vec4(.070,.072,.078,.40),vec4(.30,.31,.33,.27),vec4(.030,.036,.045,.86),vec4(.011,.011,.012,.94),vec4(.40,.39,.375,.36),
 vec4(.215,.225,.105,.52),vec4(.215,.225,.105,.52),vec4(.80,.56,.23,.20),vec4(.10,.10,.10,.66),vec4(.022,.022,.024,.38),vec4(.050,.049,.047,.80),vec4(.30,.31,.24,.56),vec4(.040,.040,.043,.58));
const vec4 B[31]=vec4[31](vec4(0.,1.,1.,.10),vec4(0.,1.,0.,1.7),vec4(0.,1.,0.,1.7),vec4(.9,0.,3.,.85),vec4(0.,1.,0.,1.7),vec4(.6,0.,2.,.5),
 vec4(0.,1.,0.,1.),vec4(0.,1.,0.,1.),vec4(0.,1.,0.,1.),vec4(1.,0.,2.,.55),vec4(0.,0.,4.,.075),vec4(0.,1.,0.,1.),vec4(1.,0.,0.,.9),vec4(0.,0.,4.,.07),
 vec4(0.,0.,4.,.11),vec4(1.,0.,2.,.4),vec4(1.,0.,2.,1.),vec4(0.,1.,0.,1.7),vec4(.8,0.,2.,.30),vec4(1.,0.,0.,1.7),vec4(0.,0.,4.,.05),vec4(0.,0.,4.,.035),vec4(1.,0.,2.,.55),
 vec4(0.,0.,4.,.30),vec4(0.,0.,4.,.30),vec4(1.,0.,2.,.9),vec4(0.,0.,4.,.03),vec4(0.,.8,1.,.10),vec4(0.,0.,1.,.10),vec4(0.,0.,4.,.30),vec4(0.,0.,1.,.10));
// The displays: art from the ink sheet with live readings on top.
vec4 sheet(int row,vec2 u,float px){vec4 c=inkAt[row];return textureLod(inks,c.xy+clamp(u,0.,1.)*c.zw,max(0.,log2(px*abs(c.w)*float(textureSize(inks,0).y))-.4));}
float digits(vec2 p,float v,float n,float px){ // p in characters, v a whole number
 if(p.x<0.||p.x>=n||p.y<0.||p.y>1.)return 0.;
 float i=floor(p.x),k=pow(10.,n-1.-i),d=mod(floor((max(v,0.)+.01)/k),10.);
 if(v<k&&i<n-1.)return 0.;
 return sheet(4,vec2((d+clamp(p.x-i,.02,.98))/11.,p.y),px).a;
}
float bar(vec2 p,vec2 a,vec2 b,float px){vec2 e=min(p-a,b-p);return sat(min(e.x,e.y)/px+.5);}
vec3 dial(int id,vec2 u,float dx,float dy){
 float px=max(abs(dx),abs(dy))+1.e-5;vec2 p=u*vec2(384.,288.);float w=px*288.;
 vec4 A=craftDial[0],B=craftDial[1],C=craftDial[2],D=craftDial[3];
 // Under speed and height stand two units each, one below the other. The right one is shown, always in the upper place.
 float show=1.;vec2 at=u;if(id==0&&p.y>92.&&p.y<126.&&abs(abs(p.x-192.)-130.)<28.){show=step(109.,p.y);at.y-=(p.x<192.?mod(C.w,2.):floor(C.w*.5))*16./288.;}
 vec4 art=sheet(id,at,px);vec3 c=art.rgb*art.rgb*1.25*show,ice=vec3(.20,.66,1.),warm=vec3(1.,.36,.06);
 if(id==0){
  vec2 q=(p-vec2(192.,144.))*rot(B.y);float r=length(p-vec2(192.,144.)),y=q.y+B.x*280.,in1=(1.-smoothstep(94.,96.,r));
  c+=in1*mix(vec3(.012,.055,.10),vec3(.085,.034,.008),(1.-smoothstep(-w,w,y)))*(1.+.6*exp(-abs(y)*.06));
  c+=in1*ice*sat(1.6-abs(y)/max(w,.8))*.9;
  float k=y/48.86,l=abs(fract(k+.5)-.5)*48.86,s=mod(floor(k+.5),2.)<.5?34.:20.;
  if(abs(k)>.5)c+=in1*ice*.55*sat(1.4-l/max(w,.7))*(1.-smoothstep(s-1.,s+1.,abs(q.x)));
  float a=atan(p.x-192.,p.y-144.)+B.y;c+=warm*(1.-smoothstep(.018,.030,abs(a)))*step(abs(r-98.),5.);
  c+=ice*1.3*(digits((p-vec2(25.,133.))/vec2(11.2,20.),A.x,5.,px*288./20.)+digits((p-vec2(303.,133.))/vec2(11.2,20.),A.y,5.,px*288./20.)+digits((p-vec2(171.,25.))/vec2(14.,20.),A.w+1000.,3.,px*288./20.));
 }else if(id==1){
  {
   // A bar to each engine. Over the line of full thrust comes what the burner adds.
   float n=clamp(floor((p.x-19.)/46.),0.,3.),x=24.+46.*n,v=dot(craftWork,vec4(equal(vec4(n),vec4(0.,1.,2.,3.)))),on=bar(p,vec2(x+4.,44.),vec2(x+26.,44.+180.*min(v*.56,1.)),w),seg=smoothstep(.12,.2,abs(fract((p.y-44.)/9.)-.5)*2.);
   c+=mix(ice,warm,smoothstep(140.,190.,p.y))*on*seg*1.1;
  }
  vec2 q=p-vec2(292.,164.);float r=length(q),a=atan(q.x,q.y);
  c+=mix(warm,ice,smoothstep(.15,.35,C.x))*(1.-smoothstep(5.,7.,abs(r-40.)))*step(a,-2.36+4.72*C.x)*step(-2.36,a)*1.2;
  c+=ice*1.2*digits((q+vec2(21.,9.))/vec2(14.,20.),floor(C.x*100.+.5),3.,px*288./20.);
  c+=warm*bar(p,vec2(226.,78.),vec2(226.+132.*sat(D.w),88.),w);
  c+=ice*bar(p,vec2(226.,28.),vec2(226.+132.*sat(1.-C.y),38.),w);
 }else if(id==2){
  c+=ice*1.3*digits((p-vec2(287.,21.2))/vec2(10.,17.7),B.z,5.,px*288./17.7)+warm*bar(p,vec2(20.,160.),vec2(20.+40.*B.w,164.),w)+ice*bar(p,vec2(40.+min(0.,19.*C.z)-1.,126.),vec2(40.+max(0.,19.*C.z)+1.,130.),w);
  vec2 q=p-vec2(192.,128.);float r=length(q),a=atan(q.x,q.y),s=mod(a-D.z*1.7,6.2831853);
  c+=ice*.16*exp(-(6.2831853-s)*1.6)*(1.-smoothstep(100.,102.,r));
  vec2 h=vec2(sin(D.x),cos(D.x))*88.;float k=length(q-h);
  c+=warm*((1.-smoothstep(.8,2.2,abs(k-8.)))+(1.-smoothstep(2.5,4.,k)));
  c+=warm*.5*(1.-smoothstep(.4,1.2,abs(dot(q,vec2(cos(D.x),-sin(D.x))))))*step(16.,dot(q,h)/88.)*step(k,80.)*step(8.,k);
  for(int i=0;i<4;i++){float f=float(i);vec2 o=vec2(sin(f*2.4+A.z*-.01745),cos(f*2.4+A.z*-.01745))*(30.+17.*f);float l=mod(atan(o.x,o.y)-D.z*1.7,6.2831853);c+=ice*exp(-(6.2831853-l)*.9)*(1.-smoothstep(2.,3.4,length(q-o)))*1.6;}
 }else{
  // Six lamps, dark when all is well, so that nothing calls for the eye. Lit, the whole tile shines and its name stands dark on it: amber
  // when something is high, red and blinking when it is more than the craft bears for long.
  vec2 t=vec2(clamp(floor(u.x*3.),0.,2.),clamp(floor((1.-u.y)*2.),0.,1.));int s=(int(D.y+.5)>>(2*int(t.x+3.*t.y)))&3;vec2 g=abs(vec2(u.x*3.-t.x,(1.-u.y)*2.-t.y)-.5);
  if(s>0)c=(s>1?vec3(1.,.085,.03)*(.25+.75*step(.4,fract(D.z*1.6)))*3.2:vec3(1.,.40,.045)*1.9)*sat((.455-g.x)/(px*2.)+.5)*sat((.43-g.y)/(px*2.)+.5)*(1.-.94*smoothstep(.12,.40,art.g)*step(g.y,.30)*step(g.x,.43));
  else c*=.09;
 }
 vec2 e=min(u,1.-u);
 return c*(.92+.08*sin(p.y*3.1416))*smoothstep(0.,.02,min(e.x,e.y))*.85+vec3(.002,.004,.006);
}
vec2 split(float r,float nv){vec4 c=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a=min(c.x*c.x,exp2(-9.28*nv))*c.x+c.y;return vec2(-1.04,1.04)*a+c.zw;}
// Key light through the craft's own shadow. The source is a wide patch of
// disk, so shadows open up with distance from whatever casts them.
float selfShade(vec3 w,vec3 N){
 float R=craftBox.w;vec3 n=N*craftLamp,p=(w+N*.014-craftBox.xyz)*craftLamp;
 vec2 tilt=clamp(-n.xy/max(n.z,.12),-3.,3.);
 float z=p.z,spin=6.2831853*white(gl_FragCoord.xy),sum=0.,hit=0.;
 for(int i=0;i<6;i++){
  float a=spin+float(i)*2.39996,r=.26*sqrt((float(i)+.5)/6.);vec2 o=vec2(cos(a),sin(a))*r;
  float d=R*(1.-2.*textureLod(craftDeep,(p.xy+o)/R*.5+.5,0.).r),e=d-z-dot(o,tilt);
  if(e>.02){sum+=e;hit+=1.;}
 }
 if(hit<.5)return 1.;
 float w0=clamp(.085*(1.+3.*closeOn)*sum/hit,.012,.26*(1.+closeOn)),lit=0.;
 for(int i=0;i<10;i++){
  float a=spin*1.7+float(i)*2.39996,r=w0*sqrt((float(i)+.5)/10.);vec2 o=vec2(cos(a),sin(a))*r;
  float d=R*(1.-2.*textureLod(craftDeep,(p.xy+o)/R*.5+.5,0.).r);
  lit+=step(d-z-dot(o,tilt),.012+.3*r);
 }
 return lit*.1;
}
float ggx(float nh,float a){float d=nh*nh*(a*a-1.)+1.;return a*a/(pi*d*d+1.e-7);}
float smith(float nl,float nv,float a){return .5/max(1.e-4,mix(2.*nl*nv,nl+nv,a));}
void main(){
 vec3 v=-normalize(rel);if(mirror>.5)v.y=-v.y;
 vec3 Ng=normalize(facing);
 int m0=int(sort.x+.5),page=int(sort.w+.5)&3,en=(int(sort.w+.5)>>2)-1;
 int m=m0<23?m0:m0==25?9:m0==26?14:10;
 float tone=sort.z/255.,dist=length(rel),foot=dist*lens.x;
 vec4 a=A[m0],b=B[m0];
 if(paints[0].a!=0.&&(m0==1||m0==9||m0==10)){int k=int(sort.z+.5);a=paints[k&63];b.x=a.a<0.?1.:0.;a.a=abs(a.a);tone=float(k>>6)/3.;}
 vec3 base=a.rgb;float rough=a.a,metal=b.x,clear=b.y;
 // Tangent frame from derivatives of the surface coordinates.
 vec3 dx=dFdx(q),dy=dFdy(q);if(mirror>.5){dx.y=-dx.y;dy.y=-dy.y;}
 vec2 ux=dFdx(seam.xy),uy=dFdy(seam.xy),lx=dFdx(seam.zw),ly=dFdy(seam.zw);
 vec3 px=cross(dy,Ng),py=cross(Ng,dx),T=px*ux.x+py*uy.x,U=px*ux.y+py*uy.y;float big=inversesqrt(max(max(dot(T,T),dot(U,U)),1.e-20));T*=big;U*=big;
 vec2 st=seam.xy+vec2(tone*7.3,tone*3.1);
 vec4 fine=texture(skins,vec3(st/b.w,b.z));
 vec4 worn=texture(wear,st/2.3);
 vec4 grit=texture(wear,st/.61+.37);
 // Dirt runs aft along the skin, whichever way the coordinates of the part happen to lie.
 vec2 aft=vec2(dot(T,craftAxes[2]),dot(U,craftAxes[2]));aft/=max(length(aft),1.e-3);
 float run=texture(wear,vec2(dot(st,vec2(-aft.y,aft.x))*.55,dot(st,aft)*.40)).b,runs=smoothstep(.16,.95,run);
 float e=9.,near=1.-smoothstep(.004,.014,foot),open=sat(ao),deep=1.;vec3 lean=sky,tilt=vec3(0.),glow=vec3(0.);
 // What its sheet says: colour, how open, rough and metal, the finest slopes, and how far the next hard edge is.
 bool baked=page>0&&(int(sheets+.5)&page)>0;
 if(baked){
  vec3 at=vec3(seam.zw,float(page-1));vec4 s=textureGrad(sheetSkin,at,lx,ly);vec2 o=textureGrad(sheetRough,at,lx,ly).rg,n=textureGrad(sheetBump,at,lx,ly).rg*2.-1.,w=textureGrad(sheetRim,at,lx,ly).rg;
  vec3 X=px*lx.x+py*ly.x,Y=-(px*lx.y+py*ly.y);X/=max(length(X),1.e-12);Y=cross(Ng,X)*(dot(cross(Ng,X),Y)<0.?-1.:1.);
  tilt=X*n.x+Y*n.y+Ng*(sqrt(max(0.,1.-dot(n,n)))-1.);
  base=s.rgb;rough=o.r;metal=o.g;open*=deep=w.g;clear=(1.-metal)*(1.-smoothstep(.40,.70,rough));e=w.r*.128;
 }
 // Where this lies in its engine: how far in from the mouth, and how far from the middle in radii.
 vec4 E=vec4(0.,0.,0.,1.),W=vec4(0.,0.,-1.,1.);vec3 off_=vec3(0.);float inn=9.,push=0.,blaze=0.,hot=290.;
 if(en>=0){E=engineRest[2*en];W=engineRest[2*en+1];off_=local-E.xyz;inn=-dot(off_,W.xyz);push=four(enginePush,en);blaze=four(engineBurn,en);hot=four(engineHot,en);}
 vec2 slope=baked?vec2(0.):(fine.rg*2.-1.)*(m==3?.40:m==0?.20:m==9||m==15?.10:m==12?.05:m==18?.10:m==10?.09:m==13||m==14||m==20?.45:m==21?.25:.030);
 float shine=.20+.12*fine.a+.14*worn.g; // roughness of the clear coat: satin, not lacquer
 vec3 N=Ng;
 if(baked){
  if(m==10)slope=(fine.rg*2.-1.)*.05*near;
 }else if(m<3){
  // Coated panels: chips, grime and soot.
  float hit=worn.r*.62+grit.r*.38,lead=sat(dot(Ng,craftAxes[2])),patchy=smoothstep(.35,.70,worn.g),bare=hit-.775+.045*lead+.05*(worn.g-.5)-(m==0?.10:0.);
  float chip=smoothstep(.0,.022,bare),primer=smoothstep(-.016,-.006,bare)*(1.-chip),scratch=worn.a*.8*smoothstep(.35,.7,grit.g)*near;
  vec3 under=mix(vec3(.17,.165,.16),vec3(.36,.35,.335),grit.g);
  // No two plates left the paint shop on the same day.
  base*=.86+.28*tone;if(m==1)base*=mix(vec3(1.02,1.,.97),vec3(.95,.98,1.03),fract(tone*5.3));
  base*=mix(vec3(1.),vec3(.80,.77,.72),smoothstep(.42,.85,worn.g)*.42);
  // Dirt settles where the air cannot reach, and runs back along the flow.
  float grime=sat((1.-open)*1.25-.20+.35*(worn.g-.5))*.75+.26*runs*(.35+.65*patchy);
  base=mix(base,base*vec3(.36,.31,.27),sat(grime*.62));
  shine+=.16*grime+.08*scratch;
  base=mix(base,m==0?vec3(.05):vec3(.25,.225,.17),primer*.55);clear*=1.-.6*primer;
  base=mix(base,under,chip);metal=mix(metal,.85,chip);rough=mix(rough,.42,chip);clear*=1.-chip;
  base=mix(base,base*1.4+.02,scratch*.30);
  if(m==0){
   // Tows of the twill catch the light in turn.
   vec3 t=normalize(fine.b>.5?T:U),h=normalize(sunDir+v);float s=1.-pow(dot(t,h),2.);
   base*=mix(1.,.72+.60*s*s,near);rough=.42;
  }
 }else{
  float grime=sat((1.-open)*1.1-.1+.4*(worn.g-.5));if(m0>22)grime*=.30;
  if(m==3){base*=mix(.62,1.15,fine.b);rough=mix(.62,.36,fine.b)+.12*(worn.g-.5);base*=.82+.36*tone;}
  else if(m==10||m==13||m==14||m==21)base*=.80+.40*tone;
  if(m==9||m==12||m==15||m==18){base*=.88+.20*tone;rough+=.14*(worn.g-.45)+.06*(fine.a-.5);}
  if(m==12){
   // Oxide colours in the order that titanium takes them on as it runs hotter: straw, bronze,
   // violet, blue, then a pale grey scale. Every petal is hottest at its free end.
   float t=sat((1.6-inn)/2.0)*.80+.06*(tone-.5)+.04*(worn.g-.5);
   vec3 tint=mix(vec3(.92,.94,.97),vec3(1.02,.90,.68),smoothstep(.10,.30,t));tint=mix(tint,vec3(.90,.68,.52),smoothstep(.30,.42,t));tint=mix(tint,vec3(.56,.46,.70),smoothstep(.40,.52,t));tint=mix(tint,vec3(.34,.50,.84),smoothstep(.50,.62,t));tint=mix(tint,vec3(.58,.63,.68),smoothstep(.62,.80,t));
   base*=mix(vec3(1.),tint,.85);
   float soot=smoothstep(.62,1.05,t)*(.40+.40*runs)+.18*smoothstep(.55,.9,worn.g);base=mix(base,vec3(.045,.042,.040),sat(soot*.60));metal*=1.-.35*sat(soot);rough+=.18*soot;
  }
  base=mix(base,base*vec3(.30,.26,.22),grime*.7);rough+=.18*grime;
 }
 // What the inside is made of, where no sheet says it
 if(!baked&&m0>22){
  if(m0==25){
   float k=1.-smoothstep(.003,.012,foot),k1=1.-smoothstep(.02,.07,foot);vec2 g=st+(vec2(worn.g,grit.g)-.5)*.16;slope+=crease(g*13.)*.32*k1+crease(g*31.+3.)*.40*k;
   base=tone>.62?vec3(.70,.70,.69):base;rough=mix(.42,.17,k);float s1=min(abs(fract(st.x/.21)-.5),abs(fract(st.y/.21)-.5))*.21;base*=1.-.5*(1.-smoothstep(.0015,.003+foot,s1));
  }else if(m0==26){
   base=tone<.16?vec3(.55,.19,.018):tone<.34?vec3(.018,.018,.020):tone<.55?vec3(.30,.31,.32):tone<.75?vec3(.060,.075,.10):vec3(.42,.41,.38);
   float w1=sin((seam.x+seam.y)*900.)*sin((seam.x-seam.y)*900.),tie=1.-smoothstep(.0022,.0030+foot*.5,abs(fract(seam.y/.105+tone)-.5)*.105);
   base*=1.+.30*w1*(1.-smoothstep(.0010,.0035,foot));base=mix(base,vec3(.50,.50,.47),tie*.8);
  }else if(m0==27){
   vec2 w=vec2(st.x*.94+st.y*.34,st.x*.94-st.y*.34)*62.;float l=1.-smoothstep(.001,.007,foot);base*=1.+l*.9*(sin(w.x*6.28)*.5+sin(w.y*6.28)*.5);slope+=vec2(cos(w.x*6.28)+cos(w.y*6.28),0.)*.06*l;
  }else if(m0==23||m0==24||m0>28){
   // Primer, rubbed bare here and there
   float r=smoothstep(.62,.78,grit.r+.25*exp(-max(e,0.)/.004));
   base=mix(base*(.80+.36*worn.g),vec3(.44,.43,.41),r*.55);metal=mix(metal,.9,r*.55);rough=mix(rough,.36,r*.7);
   if(m0==30){vec2 w=st*vec2(9.,9.);base*=.85+.3*step(.5,fract(w.x+floor(w.y)*.5));}
  }
 }
 // Nozzles glow with the heat of their engine: most over the fire, less toward the lips. Outside it is the lip alone while the burner runs,
 // for air flows between the shells. When the fire goes out the heat comes through.
 if(en>=0&&hot>640.&&(m0==5||m0==12)){
  float k=m0==5?mix(.88,1.,smoothstep(0.,.55*W.w,inn)):mix(.37+.24*exp(-3.6*max(inn,0.)),mix(.68,.60,smoothstep(0.,.5,inn)),four(engineSoak,en))*(1.-smoothstep(.7,1.9,inn)*.5);
  glow=ember(290.+(hot-290.)*k*(m0==5?.97+.06*worn.g:.94+.12*worn.g))*(m0==5?1.:.35+.65*(1.-smoothstep(.5,1.3,inn)));
 }
 // Radiators: hot metal of no engine. They carry away the heat of all four, and the red of their sheet says how deep a place lies between
 // the fins: the deeper, the more of it shines out. Dark while the engines are cold.
 if(baked&&m0==12&&en<0&&deep<.62){
  float g=sat((.62-deep)/.57),k=sat((dot(engineHot,vec4(.25))-500.)/1400.),t=mix(1000.,1700.,g*(.4+.6*k));
  glow=vec3(1.,2.55*exp(-3950./t),3.885*exp(-7355./t))*1.7*pow(k,1.9)*pow(g,1.5);
 }
 N=normalize(Ng+T*slope.x+U*slope.y);
 // Curvature inside a pixel widens the highlight instead of sparkling.
 vec3 nx=dFdx(Ng),ny=dFdy(Ng);float vary=min(.20,.65*(dot(nx,nx)+dot(ny,ny)));
 if(baked)N=normalize(N+tilt);
 rough=clamp(rough,.08,.95);float al=sqrt(rough*rough*rough*rough+vary);rough=sqrt(al);
 shine=clamp(shine,.06,.8);float ac=sqrt(shine*shine*shine*shine+vary);shine=sqrt(ac);
 float nv=max(.03,dot(N,v)),nc=max(.03,dot(Ng,v));
 vec3 F0=mix(vec3(.04),base,metal),R=reflect(-v,N),Rc=reflect(-v,Ng),bent=normalize(lean+Ng*.001);
 // Direct light from the hot limb of the disk.
 vec3 lamp=lampLight()*craftAir.x*1.35,H=normalize(sunDir+v);
 float nl=dot(N,sunDir),ng=dot(Ng,sunDir),sh=0.;
 if(ng>-.02&&craftAir.x>.001)sh=selfShade(craftAxes*here,Ng)*smoothstep(-.02,.06,ng);
 vec3 c=vec3(0.);nl=sat(nl);
 vec3 albedo=base*(1.-metal);
 float vh=pow(1.-sat(dot(v,H)),5.);
 vec3 key=vec3(0.);
 if(sh>0.){
  float d=ggx(sat(dot(N,H)),min(1.,al+.09))*smith(nl,nv,al);
  key=lamp*sh*nl*(albedo+min(d,14.)*pi*.42*(F0+(1.-F0)*vh)*(1.-closeOn));
 }
 // Light from everywhere else, through the part of the sky this point can see.
 vec3 fill=filled(normalize(mix(N,bent,.35+.45*(1.-open))));
 vec3 shut=open/(1.-albedo*(1.-open)*.9);
 vec3 inner=fill*open*vec3(.34,.31,.27);
 float cone=sqrt(1.-open),wide=.18+.9*al;
 float free=smoothstep(-wide,wide,dot(R,bent)-cone+.12),freec=smoothstep(-.22,.22,dot(Rc,bent)-cone+.12);
 vec2 k=split(rough,nv);
 c=albedo*fill*shut+mix(inner,around(R,rough),free)*(F0*k.x+k.y);
 // Light from the lift plates, the headlights, and from all the lamps of the world.
 {
  vec3 qq=q*vec3(1.,mirror>.5?-1.:1.,1.)-vec3(0.,mirror>.5?2.*eye.y:0.,0.),own=craftGlow(qq,N);
  // The lamps of the engines stand in their mouths. What the fire does in there comes below, and the metal round it sees the flame edge on.
  float sees=en>=0&&(m==5||inn>0.&&length(off_+W.xyz*inn)<.85*E.w)?0.:mix(.10,1.,smoothstep(0.,.95,inn));
  c+=own*(albedo+F0*.35)*(.25+.75*open);
  if(sees>0.)c+=(lamplight(qq,N,0.)*albedo+lampgloss(qq,N,v,al,F0))*sees*(.25+.75*open);
 }
 c+=key;
 // Small floodlights on the hull, the same on both sides.
 if(hullLamp>.001){
  vec3 n=N*craftAxes,s=vec3(0.);
  for(int i=0;i<4;i++){
   vec4 L=flood[2*i],t=flood[2*i+1];if(abs(L.w-1.)>.1)break;
   if(L.x*here.x<0.)L.x=-L.x;vec3 d=L.xyz-here;float l=dot(d,d),r=1./sqrt(l+1.e-4);s+=t.rgb*sat(dot(n,d)*r)*(t.w>.5?smoothstep(-.35,.5,(d.z-.2)*r):1.)/(1.+l);
  }
  c+=s*hullLamp*(albedo+F0*.45)*(.35+.65*open);
 }
 if(clear>.0){
  float f=(.04+.96*pow(1.-nc,5.))*clear;
  float d=ggx(sat(dot(Ng,H)),min(1.,ac+.07))*smith(sat(ng),nc,ac);
  c*=1.-f;
  c+=f*mix(inner,around(Rc,shine),freec);
  c+=lamp*sh*sat(ng)*min(d,30.)*pi*.30*(.04+.96*vh)*clear*(1.-closeOn);
 }
 if(m==5&&en>=0){
  // Down the nozzle: burning gas behind the flame holders. Its light dies away along the wall as the disc fills less of the view, so the
  // lip stays dark.
  float t=sat(inn/W.w),r=length(off_+W.xyz*inn)/E.w,spin=atan(off_.y,off_.x),lick=textureLod(wear,vec2(spin*.6366,t*.7-eye.w*1.7),2.).b;
  vec3 fire=vec3(.36,.62,1.15)*(.55*push+5.2*blaze+.03*smoothstep(600.,820.,hot))*4.;
  if(t>.93)c+=fire*(.12+.9*exp(-r*r*1.5))*(.62+.75*lick)*(.35+base);
  else{
   // Without a sheet the liner behind the petals is corrugated and the petals themselves are plain.
   float wave=baked?1.:mix(1.,.55+.45*cos(inn*70.),smoothstep(.45,.55,t)),x=(W.w-inn)/(1.15*E.w),fills=max(0.,(x*x+.5)/sqrt(x*x+1.)-x),glint=pow(1.-nv,4.);
   c+=fire*(.75+.5*lick)*fills*((albedo+F0*.5)*.8+.05+.40*glint)*wave;
  }
 }
 if(m==11)c=dial(int(four(dials,int(sort.z+.5))+.5),seam.xy,dFdx(seam.x),dFdy(seam.y))+c*.35;
 {
  // The displays and a few small lamps light the cabin.
  vec3 k=abs(here-cabin[0].xyz)-cabin[1].xyz;
  if(max(k.x,max(k.y,k.z))<0.&&m!=11){
   vec3 n=N*craftAxes,d=cabin[2].xyz+cabin[3].xyz*.06-here;float l=dot(d,d);
   vec3 s=vec3(.10,.30,.42)*.085*cabin[2].w*sat(.35+.65*dot(n,d)/sqrt(l+1.e-4))/(.02+l);
   for(int i=0;i<7;i++){vec4 L=flood[2*i];if(L.w<1.5)continue;d=L.xyz-here;l=dot(d,d);s+=flood[2*i+1].rgb*sat(.22+.78*dot(n,d)/sqrt(l+1.e-4))/(.10+l);}
   c+=albedo*s;
  }
 }
 // Lamps are tubes: brightest where the eye looks straight at them. Strips are white, and of the flashing ones the left are red.
 if(m==6||m==7){
  float tube=nc*nc,heat=m==6?craftGlows.z*(1.+.8*hullLamp)*(.95+.05*sin(eye.w*3.+local.z)):.25+1.4*hullLamp+9.*pow(max(0.,cos(eye.w*3.6)),30.);bool red=m==7&&local.x<0.;
  c+=mix(m==6?vec3(.52,.68,.92):red?vec3(.85,.030,.006):vec3(.62,.72,.88),red?vec3(1.,.20,.09):vec3(1.,.98,.95),tube*tube)*heat*(.10+1.3*tube*tube);
 }
 if(m==16)c+=vec3(1.,.93,.82)*craftGlows.y*(.25+7.*pow(nc,6.));
 if(m==8)c=c*.3+vec3(.34,.62,1.)*craftGlows.x*(2.2+1.8*fine.g)*(.86+.14*sin(eye.w*21.+local.z*5.));
 // An entry warms the metal, slowly, from the edges that meet the air and back from them.
 if(craftGlows.w>.004&&m!=10&&m!=11&&m!=13&&m!=14&&m!=16){
  float k=craftGlows.w,lead=sat(dot(Ng,craftFlow)),got=.05+1.15*k*k;
  float warm=(k*(.60*exp(-behind/got)+.38*lead*exp(-behind/(3.*got)))*(.45+.55*sqrt(lead))+.32*k*k*exp(-behind/.15))*smoothstep(.10,.55,open)*(.90+.20*worn.g);
  c+=ember(290.+1420.*warm);
 }
 if(m!=11)c+=glow;
 vec4 air=airTo(rel,q.y+eye.y);
 c=c*air.a+air.rgb;
 // Alpha marks the craft for the resolve and the shutter, which move it by its own rule, and says which hinge carries this place.
 // In its picture in the water it is only how much of it there is.
 frag=vec4(min(max(c,vec3(0.)),vec3(60.)),sort.y<.5||mirror>.5?1.:8.+sort.y/32.);
}`;
// Canopy: a dark gold film outside, almost nothing from the seat.
export const glassFragment=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
in vec3 q,rel,local,here,facing,sky;in vec4 seam;in float ao;flat in vec4 sort;
uniform sampler2D wear,lately;uniform vec4 craftAir;uniform vec3 camX,camY,camZ;uniform mat3 craftAxes;uniform float closeOn,closeDim;uniform vec4 cabin[6];
out vec4 frag;
`+craftCommon+craftGlobe+`
// What the last picture shows at a place, or in a direction, from the eye. Soft by the thickness of the pane, and toward the edge of the picture less and less.
vec4 lastly(vec3 p){
 float z=dot(p,camZ);vec2 t=.5+vec2(dot(p,camX),dot(p,camY))/max(z,.02)*lens.yz/lens.x,e=min(t,1.-t),a=1.3*lens.yz,b=vec2(-a.x,a.y);
 float on=smoothstep(0.,.12,min(e.x,e.y))*step(.02,z);if(on<=0.)return vec4(0.);
 return vec4(.25*(textureLod(lately,t+a,0.).rgb+textureLod(lately,t-a,0.).rgb+textureLod(lately,t+b,0.).rgb+textureLod(lately,t-b,0.).rgb),1.)*on;
}
// What the pane mirrors. The way leads across the cabin, to its far side or down to the consoles. Above the sill it goes on to the back of the craft or to the sky.
vec3 mirrored(vec3 R){
 vec3 r=R*craftAxes,e=here-rel*craftAxes,c=vec3(0.);float s=r.x<0.?-1.:1.,side=max(abs(r.x),.04),far=(cabin[1].x*.86-here.x*s)/side,
  high=smoothstep(-.06,.06,here.y+far*r.y-cabin[4].w-mix(0.,-.13,smoothstep(.5,1.5,here.z+far*r.z-cabin[5].z))),sky_=smoothstep(-.06,.06,r.y+mix(.17,.05,smoothstep(.4,.85,side)));
 bool seat=all(lessThan(abs(e-cabin[5].xyz),vec3(.4,.4,.8)));
 if(seat&&high<1.){
  vec3 D=cabin[2].xyz,n=cabin[3].xyz;float lip=cabin[4].x;
  float down=min(r.y,-.02),t=(cabin[5].y-.43-here.y)/down,shine=1.;bool hood=false;
  if(here.z+t*r.z>D.z-.08){ // onto the displays, which shine toward the seat and hardly up to the glass, or onto the felt of the hood over them, whose lip hides what lies behind it
   float k=dot(r,n);t=dot(D-here,n)/min(k,-.02);hood=k>-.02||here.y+t*r.y>D.y+.15||here.z+(lip+.01-here.y)/down*r.z>D.z-.055;if(hood){t=(lip+.03-here.y)/down;shine=.35;}else shine=pow(-k,8.);
  }
  vec3 p=here+r*min(t,far);
  if(hood){p.x=clamp(p.x,-.2,.2);p.z=clamp(p.z,D.z-.02,D.z+.20);float k=(p.z-D.z+.06)/.68;p.y=lip+.047-.18*k*(.2+.8*k)-.085*pow(abs(p.x)/.27,2.6);}
  // Felt is never bright. What is, where the hood should be, glows behind it.
  c=min(lastly(craftAxes*(p-e)).rgb,vec3(hood?1.:60.))*shine;
 }
 if(high>0.){
  vec3 b=vec3(0.);if(seat&&sky_<1.)b=lastly(craftAxes*(here+r*(1.3-here.x*s)/side-e)).rgb;
  if(sky_>0.){
   // The map round the craft knows light alone. The film eases what is brighter than it can hold (39-close.js), and so does this.
   vec3 m=around(R,.05)*pow(clamp(dot(textureLod(craftSky,globe(R),4.).rgb,vec3(.27,.62,.11))*1.8,.4,60.),-.32*closeDim);
   float p=max(m.r,max(m.g,m.b)),k=mix(24.,6.,closeDim);m*=(min(p,k)+.75*k*log(1.+max(0.,p-k)/(.75*k)))/max(1.e-6,p);
   if(seat){vec4 l=lastly(R);m=m*(1.-l.a)+l.rgb;}
   // The panes are coated against that, or the disk would stand before the pilot three times over, cut to pieces by their edges.
   m*=.15;
   b=mix(b,m,sky_);
  }
  c=mix(c,b,high);
 }
 return c;
}
void main(){
 vec3 v=-normalize(rel);if(mirror>.5)v.y=-v.y;
 vec3 N=normalize(facing);bool in1=dot(N,v)<0.;if(in1)N=-N;
 float nv=sat(dot(N,v)),f=.04+.96*pow(1.-nv,5.);
 vec3 R=reflect(-v,N),c;
 vec4 worn=texture(wear,seam.xy*vec2(.16,.45)),fine=texture(wear,seam.xy*vec2(.5,1.4)+.4);
 float dust=.35*smoothstep(.45,.85,worn.g)+.65*fine.a*worn.a;
 vec3 lamp=lampLight()*craftAir.x;float ahead=sat(dot(-v,sunDir));
 if(in1){
  // From the seat: scratches light up around the sun, and the edge of the bubble gathers the sky.
  c=mirrored(R)*2.*f/(1.+f)*sat(ao*2.)+lamp*(dust*(pow(ahead,24.)*.055+pow(ahead,5.)*.007)+pow(1.-nv,6.)*.03);
  frag=vec4(c,.05+.45*pow(1.-nv,4.));
 }else{
  vec3 deep=around(R,.10);
  if(R.y>-.03){vec4 air=airTo(R*45000.,eye.y+max(R.y,0.)*45000.);deep=mix(deep,(min(heavens(R,1.2),vec3(24.))*air.a*mix(1.,craftAir.x,smoothstep(.55,.86,dot(R,holeF)))+air.rgb)*mix(.4,1.,craftAir.y),smoothstep(-.03,.02,R.y)*(1.-closeOn));}
  vec3 H=normalize(sunDir+v);float d=(pow(sat(dot(N,H)),900.)*26.+pow(sat(dot(N,H)),60.)*.5)*(1.-closeOn);
  f=min(1.,f*1.7+.075);
  // The film passes some warm light back out of the cabin side, most where the eye looks along the glass.
  vec3 film=vec3(1.,.66,.30)*(filled(N)*.10+lamp*.010*sat(dot(N,sunDir)))*(.4+1.6*pow(1.-nv,2.));
  c=deep*f*mix(vec3(1.20,.90,.60),vec3(1.),f)+film+lamp*(d*f+dust*.016*sat(dot(N,sunDir)));
  {float h=craftAir.w*pow(sat(dot(N,craftAxes[2])),3.);c+=vec3(1.,.42,.17)*h*.35;}
  vec4 air=airTo(rel,q.y+eye.y);float a=f+(1.-f)*mix(.36,.70,pow(1.-nv,2.));
  c=c*air.a;frag=vec4(c,a*air.a+(1.-air.a)*.0);
 }
 frag=vec4(min(max(frag.rgb,vec3(0.)),vec3(60.)),sat(frag.a));
}`;

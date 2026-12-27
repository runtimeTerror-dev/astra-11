// What lava looks like at one place: the relief of its plates seen from the eye, the light of the disk on old skin, the light of the melt itself
// and what that throws on the rims around it. Works on what world/plates.glsl.js says about the place.
import {openShape,SHEET} from './plates.glsl.js';
// Where the skin of the melt stands, for whoever draws something on it: lavaHigh(q) says how many metres over the level of the land, q from the lens.
export const sheetShape=`
uniform sampler2DArray relief;uniform vec4 sheetAt[${SHEET[1]}],sheetLag[${SHEET[1]}];uniform vec2 seat; // sheetLag: how far the lava has run since that sheet was drawn
int sheetFor(vec2 p){vec2 d=abs(p-seat);return int(clamp(ceil(log2(max(max(d.x,d.y),.01)*${(1/(SHEET[0]*.5*SHEET[2]*.94)).toFixed(6)})),0.,${SHEET[1]-1}.));}
vec4 reliefAt(vec2 p,float lod){int l=sheetFor(p);return textureLod(relief,vec3((p-sheetLag[l].xy)*sheetAt[l].z,float(l)),lod);}
float lavaHigh(vec2 q){return reliefAt(seat+q,0.).r;}
`;
export const lookShape=sheetShape+openShape+`
uniform sampler2DArray tile;uniform float crest; // nothing stands higher
// The light of the melt around a place, r metres wide.
vec2 glowAt(vec2 p,float r){int l=sheetFor(p);float a=textureLod(relief,vec3((p-sheetLag[l].xy)*sheetAt[l].z,float(l)),log2(max(r/sheetAt[l].w,1.))).g,x=.3546*(sqrt(2.924+5.64*a)-1.71);return vec2(a,x*(.1385+.527*x));}
// Where the line of sight meets the skin. p: where it meets the level of old skin. dither: 0..1, another one in every picture.
vec2 meetSkin(vec2 p,vec3 V,float foot,float dither,out float h){
 // First in strides, as long as nothing stands so high there, then step by step.
 // Where the squares are coarse their edges have steps. So the place wanders within a texel from picture to picture.
 float TOP=crest;const float LOW=-.40;p+=(vec2(dither,fract(dither*13.7))-.5)*max(foot,sheetAt[sheetFor(p)].w);vec2 way=V.xz/max(V.y,.03);float run=length(way),n=floor(clamp(1.7*run,3.,14.)),stride=(TOP-LOW)/n,from=LOW;
 for(int i=0;i<14;i++){
  if(float(i)>=n)break;float z=TOP-(float(i)+.5)*stride;vec2 a=p+way*z;int l=sheetFor(a);
  if(textureLod(relief,vec3((a-sheetLag[l].xy)*sheetAt[l].z,float(l)),clamp(log2(run*stride/sheetAt[l].w),0.,4.5)).a>z-.5*stride-.01){from=z+.5*stride;break;}
 }
 float dz=max(1.1*foot,.045)/max(run,.4),z=from,before=from,gap=from-reliefAt(p+way*from,0.).r;h=LOW;if(gap<0.){h=from;return p+way*h;}
 z-=dz*(.3+.7*dither);
 for(int i=0;i<20;i++){
  float g_=z-reliefAt(p+way*z,0.).r;
  if(g_<0.){
   float a=before,b=z,ga=gap,gb=g_;h=z;
   for(int j=0;j<3;j++){h=mix(a,b,clamp(ga/max(ga-gb,1.e-4),.1,.9));float m=h-reliefAt(p+way*h,0.).r;if(m<0.){b=h;gb=m;}else{a=h;ga=m;}}
   break;
  }
  if(z<LOW)break;gap=g_;before=z;h=z;dz*=1.15;z-=dz;
 }
 return p+way*h;
}
vec4 skinTile(float k,vec2 q,vec2 X,vec2 Y,float turn,float size,out vec2 lie){
 mat2 m=turned(turn),n=m/size;vec4 t=textureGrad(tile,vec3(n*q,k),n*X,n*Y);lie=(t.rg-.5)*4.*m;return t;
}
// Where the melt lies open, hot and less hot of it lie beside each other in bands and threads that the stream folds. Two pictures of that ride along, each for
// twelve seconds, and while one of them jumps back only the other is seen. How much cooler a place is than those around it, spread about 0, and its slope.
vec3 foldOf(vec2 p,vec2 v,vec2 X,vec2 Y){
 float t=eye.w/12.,a=fract(t),b=fract(t+.5),w=1.-abs(2.*a-1.);vec2 q0=p-v*(a-.5)*12.+floor(t)*vec2(37.,71.),q1=p-v*(b-.5)*12.+floor(t+.5)*vec2(53.,29.)+19.,l0,l1;vec3 s=vec3(0.);
 // The large ones push the small ones aside, so all of them are one stream.
 // There are two of them, turned, for one alone lies in rows where a wide field is open.
 vec4 f1=skinTile(6.,q1,X,Y,.3,97.,l1),f0=skinTile(6.,q0,X,Y,.3,97.,l0);vec2 l2;s.x+=.45*mix(f1.a+skinTile(6.,q1,X,Y,2.,61.,l2).a,f0.a+skinTile(6.,q0,X,Y,2.,61.,l2).a,w);q1+=2.6*(l1+(f1.a-.5));q0+=2.6*(l0+(f0.a-.5));
 f1=skinTile(6.,q1,X,Y,.9,27.,l1);f0=skinTile(6.,q0,X,Y,.9,27.,l0);s.yz+=.5*mix(l1,l0,w);s.x+=.44*mix(f1.a,f0.a,w);q1+=.8*(l1+(f1.a-.5));q0+=.8*(l0+(f0.a-.5));
 f1=skinTile(6.,q1,X,Y,.1,6.3,l1);f0=skinTile(6.,q0,X,Y,.1,6.3,l0);s.yz+=mix(l1,l0,w);s.x+=.20*mix(f1.a,f0.a,w);
 s.x=(s.x-.77)*inversesqrt(w*w+(1.-w)*(1.-w));return s;
}
// From afar nobody follows the plates of the simulation one by one, and they repeat with their square. There the skin is drawn by its place on the chart alone,
// as four nets of bright seams turned against each other, between plates of 800 m down to 8 m. A tile of the ground says how far it is to the nearest seam, and
// a seam thinner than the pixel counts by its share of it: what is too fine to be seen glows as a whole, and nothing beats with the pixels.
float vein(float d,float w,float foot){float W=sqrt(w*w+foot*foot);return w/W*exp(-d*d/(W*W));}
float seamOf(vec2 p,vec2 X,vec2 Y,float turn,float size){vec2 lie;return .05*size*skinTile(4.,p,X,Y,turn,size,lie).a;}
// The two large ones, as heat. busy: how far the small seams of the place are torn, 1 on the whole. Most of them are torn beside the large ones, and which of
// all these glow, and how far along, changes over some hundred metres. calm: a push that is the same over a plate.
float lanes(vec2 H,vec2 X,vec2 Y,float foot,float hot,out float busy,out vec2 calm){
 float far=log2(foot),a=textureLod(tears,turn2(.5,H)/1130.,max(0.,far-.1)).z,b=textureLod(tears,turn2(2.2,H)/1970.,max(0.,far-.9)).z,c=textureLod(tears,turn2(1.3,H)/389.,max(0.,far+1.4)).z;
 calm=vec2(a,b)-.5;float act=mix(.10,.65,hot),few=act*(.12+1.7*smoothstep(.40,.64,.5*(a+b))),wide=seamOf(H+90.*calm,X,Y,.35,4600.),mid=seamOf(H+30.*calm,X,Y,1.9,1370.);
 busy=(.17+2.4*smoothstep(.36,.62,.5*(a+c)))*(.25+1.3*max(exp(-mid/(5.+9.*act)),.9*exp(-wide/(14.+26.*act))));
 return 1.3*vein(wide,8.*few,foot)*smoothstep(1.,3.5,far)+1.25*vein(mid,3.6*few,foot)*smoothstep(-.7,2.2,far);
}
// The picture settles over some frames, so every one of them may be sharper than its pixels.
float footOf(vec2 X,vec2 Y){return .434*sqrt(length(X)*length(Y))+.14*max(length(X),length(Y));}
Skin skinFrom(vec2 p,vec2 H,vec2 X,vec2 Y,vec2 run){
 float foot=footOf(X,Y),hot=far_.g,busy;vec2 calm;X*=.7;Y*=.7;float x=lanes(H,X,Y,foot,hot,busy,calm),w=.707*mix(.10,.65,hot)*busy;
 x+=1.25*vein(seamOf(H+9.*calm,X,Y,.9,410.),1.5*w,foot);if(foot<9.)x+=1.1*vein(seamOf(H,X,Y,2.7,123.),.42*w,foot)*smoothstep(9.,5.,foot);
 return Skin(0.,1.e3,1.e3,30.,0.,.37,.37,1.3,0.,0.,0.,0.,p,run,vec2(0.),vec2(1.,0.),vec3(0.),lightOf(min(x,1.35)));
}
// p0: the place, X and Y two sides of the pixel there. V: the way to the eye. o.x: sun that gets here, o.y: how much of the sky is shut out.
// cloud: the shadow of the clouds. lamp: the light of the disk. aura: what walls that the melt lights throw back into the shade.
// chart: the place on the chart, run: how fast the melt runs there, wet: how much of it lies bare. They count where the maps around the lens end.
uniform vec3 aura;
vec3 lavaPicture(vec2 p0,vec2 X,vec2 Y,vec3 V,float dist,float dither,vec3 sun,vec3 lamp,vec2 o,float cloud,vec2 chart,vec2 run,float wet){
 // The eye looks past the rims only close by. Farther off their slopes say enough, and the squares of the relief would break every seam into dots.
 float wide=sqrt(length(X)*length(Y)),close=smoothstep(60.,28.,dist),h=0.;vec2 p=p0;
 if(close>0.){p=mix(p0,meetSkin(p0,V,length(X),dither,h),close);h*=close;}
 // Farther off only the rafts are known one by one, and at last not even they. Where one goes over into the other the ground decides, and the pixel feathers it.
 // Fields of open melt go over first: nobody sees their folds from there.
 vec2 off=abs(p-seat);vec4 here=crustOf(p);afar=max(max(smoothstep(1000.,1450.,max(off.x,off.y)),smoothstep(300.,700.,dist)*smoothstep(.3,.7,here.g)),max(smoothstep(5.,11.,wide),smoothstep(600.,1000.,dist*V.y)));float some_=textureLod(tears,p/192.,3.).b;afar=afar>.02+.84*smoothstep(.30,.70,some_)+.12*fract(dither*7.31+.19)?1.:0.;if(afar>0.)far_=mix(here,skinFar(chart,run,wet,max(wide,.5*max(length(X),length(Y))),eye.w),smoothstep(700.,1000.,max(off.x,off.y)));int k=wide*(.55+.7*some_+.2*dither)<2.2&&max(off.x,off.y)<300.+150.*some_+12.*dither?0:1;Skin s;if(afar>0.)s=skinFrom(p,chart,X,Y,run);else{s=skinAt(k,p,X,Y);if(k==0)seethe(s,p,length(X));}
 float foot=length(X)+length(Y),pool=smoothstep(80.,45.,s.base),stiff=0.;vec3 open0=vec3(0.),fold=vec3(0.); // stiff: how far the skin of a pool has set
 if(pool>0.){
  // From yellow threads that have just torn by orange and red to a skin that is black: all of it lies side by side, and toward the rim of a pool everything
  // is older. The skin breaks off with an edge. What is too small to be seen widens that.
  fold=foldOf(p,crustOf(p).zw,X,Y);float d=fold.x+.02+.06*log2(s.base/14.),e=.02+.15*smoothstep(.2,7.,foot),t=s.base*1.2*exp2(9.*fold.x)+.2;t+=12.*(1.+13.*max(d,0.))*smoothstep(-e,e,d);
  // In a seam that is just opening the seam says how it looks.
  open0=lightOf(heatOf(t))*cool(t);stiff=smoothstep(2.2,9.,t);s.glow=max(s.glow-pool*lightOf(heatOf(s.base))*cool(s.base),vec3(0.));float own=smoothstep(.5,.95,s.age/s.base);s.age=mix(s.age,mix(min(s.age,t),t,own),pool);pool*=own;
 }
 mat2 turn=turned(s.turn);vec2 Xo=X*turn,Yo=Y*turn;
 // The skin itself. Young it is drawn out into strands and flakes, with age it folds into ropes or breaks into slabs. A torn rim is a broken face.
 vec2 q=s.own,a1,a2,a3;vec4 t1=skinTile(4.,q,Xo,Yo,-s.front,6.4,a1),t2=skinTile(2.,q,Xo,Yo,.4,9.3,a2),t3=skinTile(0.,q,Xo,Yo,1.1,13.,a3),n=textureLod(tears,q/11.,max(0.,log2(foot*46.)));
 float aged=smoothstep(12.,110.,s.age),slab=smoothstep(.28,.58,s.look+.45*(t3.b-t2.b));
 vec2 fine=mix(a1*mix(.5,1.,smoothstep(1.5,14.,s.age)),mix(a2*.6,a3*.7,slab),aged);float open_=mix(.40+.85*t1.b,mix(t2.a,t3.a,slab),aged),torn=.6,scab=.5;
 if(s.wall>0.){
  // Broken through: layers one over the other, notched, with splinters that stand out.
  vec2 along=side2(s.face*turn);float lod=log2(length(X)*620.),u=dot(q,along);vec4 w=textureLod(tile,vec3(vec2(u,h*2.4+.05*s.wall)/2.6,5.),lod),v=textureLod(tile,vec3(vec2(u*1.7+h*.6,h*5.+.3)/1.3,2.),lod+1.);
  float k=smoothstep(0.,.3,s.wall);fine=mix(fine,((w.r-.5)*5.+(v.r-.5)*3.)*along,k);open_=mix(open_,w.a*(.4+.9*v.b),k);torn=clamp(.5+1.5*(w.b-.5)+1.1*(v.b-.5),0.,1.);scab=v.b*w.a;
 }
 // Close by the skin has a grain, and from afar rafts have the floes they are broken into, as a drawing.
 float grain=smoothstep(.014,.004,foot),broken=0.;
 if(grain>0.){vec2 a4;vec4 t4=skinTile(slab>.5?0.:2.,q+3.7,Xo,Yo,2.2,1.9,a4);fine+=grain*.55*a4;open_*=mix(1.,.55+.6*t4.a,grain);}
 // Old skin lies in great lobes and folds, three to seven metres wide. They are what the eye sees of it from the height of a craft. Every floe has a piece of
 // them that lies its own way, tilts a little and has its own grey. Wide patches of ash and of bare glass go over many of them.
 float kind=fract(s.look*7.3);vec2 a5;vec4 t5=skinTile(kind>.25?2.:0.,q,Xo,Yo,s.look*47.,k==0?mix(37.,55.,kind):53.,a5);
 float dusty=smoothstep(.30,.70,.6*textureLod(tears,q.yx/64.+.5,max(0.,log2(foot*16.))).b+.4*textureGrad(tears,q/41.,Xo/41.,Yo/41.).a),bold=mix(.75,1.35,smoothstep(.02,.16,foot))*(1.-.65*smoothstep(.7,2.2,foot));
 float groove=smoothstep(.62,.18,t5.a)*(.5+smoothstep(.6,.2,mix(t2.a,t3.a,slab)));open_*=mix(1.,.25+1.6*t5.a,min(bold,1.));fine+=bold*a5+.4*(1.-.8*smoothstep(.6,2.2,foot))*(vec2(fract(s.look*13.7),fract(s.tone*29.3))-.5);if(k==1)broken=smoothstep(.34,.12,t5.a)*smoothstep(.45,.7,n.b);
 // Melt is smooth. Where its skin has set it lies in the same folds as the rest.
 fine=turn*fine;vec2 lie=s.lie+mix(fine,fold.yz+.85*stiff*fine,pool);
 vec3 N=normalize(vec3(-lie.x,1.,-lie.y)),H=normalize(sun+V);float nl=sat_(dot(N,sun)),nh=sat_(dot(N,H)),slip=pow(1.-sat_(dot(V,H)),5.);
 float shade=1.;if(close>0.&&o.x>0.)for(int i=0;i<7;i++){float r=.04*exp2(float(i)*.85);shade=min(shade,1.-close*sat_((reliefAt(p+sun.xz*r,0.).r-h-sun.y*r)/(.010+.05*r)));}
 shade*=o.x;
 // Light: the disk, the sky, and the melt beside it on everything that looks its way. Every plate has its own grey, from afar less of it: there they would
 // look like cobbles.
 vec3 dye=mix(vec3(.013,.013,.0145),vec3(.0165,.016,.0168),aged)*(.35+1.1*open_)*mix(.55+.9*fract(s.tone*3.7+s.look*5.),1.,max(.6*pool,.7*smoothstep(.6,2.2,foot)))*mix(.80,1.32,dusty);
 float sharp=smoothstep(.3,.03,foot);
 vec3 c=dye*(vec3(.089,.17,.312)*(.5+.5*N.y)*(1.-o.y)+lamp*nl*1.6*shade);
 c+=lamp*shade*(.045+slip)*(.20*pow(nh,14.)+1.1*mix(.38,1.,sharp)*pow(nh,mix(30.,80.,sharp)))*mix(1.25,.8,aged)*mix(1.5,.48,dusty)*(.9+.2*fract(s.tone*5.3))*(.25+.95*open_);c*=cloud;
 // Open melt lights the crust far round it, and every fold that looks its way.
 if(dist<210.){vec2 side=N.xz,g1=glowAt(p+side*.5,.5),g2=glowAt(p+side*1.8,1.8),g3=glowAt(p+side*8.,9.),g_=close*(g1*.9+g2*.7)*length(side)+.03*g2+g3*(.05+.8*length(side))*(1.-.75*smoothstep(0.,.2,s.wall));c+=smoothstep(210.,140.,dist)*vec3(g_.x,g_.y,g_.y*.12)*dye*(.4+t1.b)*mix(6.,11.,smoothstep(0.,.2,s.wall));}
 // And a pool lights the crust a few steps round it, every fold that looks its way. It lies as low as they do, so that is not much: with more all of
 // the skin is painted orange, and the melt between no longer looks hot.
 float hot_=.25*crustOf(p).g+.75*crustOf(p+N.xz*24.).g;c+=vec3(1.,.19,.028)*dye*2.*hot_*hot_*hot_*(.02+1.6*length(N.xz));
 // In a gorge the lit walls stand over it and are seen in its glassy skin, but not in a face that is broken.
 c+=aura*o.y*(dye*(.4+.6*N.y)*3.8+(.008+.22*slip)*open_*open_*1.6*(.55+.45*dot(N.xz,V.xz))*(1.-.9*smoothstep(0.,.2,s.wall)))*mix(1.2,.7,dusty);
 // Heat. First the melt lies bare, then strands close over it, then it glows out of the cracks between flakes, the deeper the hotter. Not all of them
 // stay open.
 float shut=(1.-s.open_)*(1.-s.open_)*14.,t=s.age+.6*shut,some=mix(1.,smoothstep(.20,.80,.55*t3.b+.35*t2.b+.8*(n.b-.5)),smoothstep(1.5,9.,t));
 float mark=(1.25/pow(1.+t/1.6,1.05)+.03*exp(-t/30.))*(.10+1.2*some)*(.45+1.1*n.a)+s.split*(.55+.35*n.a),deep=sat_(1.-t1.a/max(mark,.004)),crack=smoothstep(0.,.16,deep);
 float bare=max(heatOf(.22*t/(.10+deep)+.55*(1.-t1.b)),s.split*(.25+.75*deep)*1.05),x=mix(heatOf(3.2*t+2.2)*exp(-t/18.)*(.35+1.3*(1.-t1.b)),bare,crack);
 // A torn rim glows from below: the splinters of the skin are black, and between them one looks in where it is hot. Later only the deepest of it is red.
 if(s.wall>0.){
  // It is laid down in sheets, and light comes out between them.
  float w=s.wall,in_=smoothstep(.34,.56,w+.34*(torn-.5)+.2*(t1.b-.5)),patchy=smoothstep(.12,.55,scab+.35*(w-.5)),f=fract(w*3.4+1.3*(torn-.5)+.8*(scab-.5)),sheets=smoothstep(.02,.30,f)*smoothstep(1.,.62,f);
  x=max(x*(1.-smoothstep(0.,.3,w)),in_*mix(.25,1.,patchy)*mix(.30+.5*w*w*w,1.,sheets)*mix(.012+.17*w*w*w,.04+1.02*w*w*w*w*w,s.warm));
 }
 float near=smoothstep(.9,.25,foot);
 // From afar, beside a seam that opens, the raft is broken as well.
 // The last heat of a pool comes out of the grooves, the ridges between them are black first.
 vec3 hot=s.vein+broken*(1.-pool)*lightOf(k==0?0.:.024+.75*heatOf(1.+.35*s.age))+mix(s.glow*(.30+1.4*some),(1.-pool)*(lightOf(x)*max(1.-s.age/130.,s.split)*step(s.wall,0.)+lightOf(x)*step(1.e-5,s.wall)),near);
 // From some way off one sees that the seams are not all alike: for some hundred metres the skin is whole and they are all but shut, elsewhere it is torn,
 // and the great lanes run through all of it, the same as in the skin beyond.
 float off_=afar>0.?0.:smoothstep(.13,.55,footOf(X,Y));if(off_>0.){float busy;vec2 calm;float x_=lanes(chart,.7*X,.7*Y,footOf(X,Y),crustOf(p).g,busy,calm);busy=mix(1.,min(1.4*busy,3.),off_);hot*=vec3(busy,busy*sqrt(busy),busy*busy);hot+=(1.-pool)*lightOf(min(x_,1.35));}
 return c+hot+pool*open0*mix(1.,.16+2.6*groove,stiff);
}
`;

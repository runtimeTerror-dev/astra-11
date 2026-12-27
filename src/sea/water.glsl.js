// The look of the sea, in three programs, each adding to the one before.
//  water      lays down of the sea all that belongs to land and cold: the floor under shallow water, surf, wash and ice, and of the land
//             the wet rock. Elsewhere it writes nothing. It needs the maps of the land. Its alpha holds two numbers: how much of the pixel
//             foam and ice hide, and how much of what is seen there moves with the water's face and not with what that mirrors. They go
//             into one, for a program that paints two pictures is built twice, and this one takes many seconds
//  waterOpen  the water itself, wherever there is any, added to that picture, and land and sky as they are. It knows nothing of land
//  waterHigh  from six kilometres up the sea turns into the one that the view from low orbit shows, which is laid over both
import {iceSheet} from '../page/observatory.js';
import {craftLight} from '../craft/skin.glsl.js';
import {airShape} from '../sky/air.glsl.js';
import {skyShade} from '../sky/trace.glsl.js';
import {seaLight,seaLit,seaShaded,seaTrim} from './light.glsl.js';
import {seaReach} from './roll.glsl.js';
import {GRID} from './spectrum.js';
import {FLOES} from './sea.js';
import {seaSurfed,seaTouched} from './surface.js';
import {listed,seaCommon,seaWeather} from './weather.glsl.js';
import {SEAMAPS} from './weather.js';

const above=()=>skyShade()+airShape+'vec4 veilOf(vec3 d){return airSky(d);}\nconst float SKYPX=652.; // sky texels to a radian\n';
const mirrorLook=`
uniform sampler2D below,dim;
vec2 place(vec3 d){vec4 c=viewProj*vec4(d,0.);return c.w>.02?c.xy/c.w*.5+.5:vec2(-9.);}
const vec3 GLARE=vec3(24.,21.,18.);
// The drawn image in a mirrored direction, blurred over two angles: at a low
// view a tilted facet throws the image far up or down and hardly aside. a: how
// much of the blur it holds.
vec4 lookUp(vec3 R,vec3 up,float wide,float tall,vec2 shake){
 float l=log2(max(1.,max(wide,tall*.25)/lens.x));
 // A blurred copy is coarse. Moving the lookup about inside one of its texels
 // from frame to frame turns its squares into a smooth curve.
 // Just outside the picture its border goes on, or the sky would shine
 // through mountains along the frame.
 vec3 M=R-2.*dot(R,up)*up;vec2 st=place(M),h=(place(M-up*tall)-st)/lens.yz,w=vec2(-h.y,h.x)*lens.yz*(exp2(l)/max(length(h),1.e-3));h*=lens.yz;
 st+=shake*lens.yz*exp2(l)*step(.5,l);vec2 in_=clamp(st,lens.yz,1.-lens.yz),e=abs(st-in_);st=in_;
 // Above 9000 m nothing mirrored is drawn any more. It has faded by then.
 float k=smoothstep(.12,.05,max(e.x,e.y))*smoothstep(8800.,6000.,eye.y);vec4 s=vec4(0.);
 if(k>0.){
  // A lone star would turn into sparks on moving water.
  float both=max(l,log2(max(1.,tall/lens.x))-1.);
  if(both<1.){vec4 b=textureLod(below,st,0.);s=vec4(min(b.rgb,textureLod(dim,st,2.).rgb*4.+.10)*b.a,b.a);if(both>0.)s=mix(s,textureGrad(dim,st,w,h),both);}
  else s=textureGrad(dim,st,w,h);
  s*=k;
 }
 return vec4(min(s.rgb,GLARE),s.a);
}
`;
// The ice of the still view. Its search through nine cells stays a loop here, for it is asked fourteen times.
const ice=()=>iceSheet(true).replace('for(int j=-1;j<=1;j++)','for(int j=-1;j<=SEAFOUR-3;j++)');
export const openShade=()=>`
uniform sampler2D gas,coastal;uniform sampler2DArray moods;uniform vec4 laidM[${SEAMAPS.length}];uniform vec2 laidP[${SEAMAPS.length}];uniform float pace;
float sq(float x){return x*x;}
`+listed(SEAMAPS)+above()+mirrorLook+seaReach+seaWeather+seaTouched()+seaTrim+seaLight+seaLit+craftLight+`
void main(){
 // An alpha below nothing: the program before this one had no more to say than what is there.
 ivec2 px=ivec2(gl_FragCoord.xy);vec4 there=texelFetch(coastal,px,0),base=texelFetch(below,px,0);if(base.a<.5){frag=vec4(there.a<0.?base.rgb:there.rgb,0.);return;}
 if(there.a<0.)there=vec4(0.);frag=vec4(there.rgb,0.);
 float hid=floor(there.a/16.),bare=1.-hid/127.;frag.a=.49*(there.a-16.*hid)/15.;if(bare<.004)return;
 vec4 g_=seaMoved>.5?texelFetch(seaMap,px,0):vec4(0.);float lot=white(gl_FragCoord.xy);
 vec3 d=normalize(sight(uv));float far=max(.01,seaAlong(d,px));
 // Where the water is, and where it would rest.
 vec3 P=d*far;vec2 lies=unbent(P).xz,q=lies-g_.yz;vec3 up=upAt(lies);
 float fp=far*lens.x,rush=smoothstep(5.,40.,pace/fp),n=mix(lot,.5,.8*rush),day=smoothstep(-.19,.34,sunDir.y),bright=.25+.85*day;
 vec4 tint=textureLod(moods,vec3(uv,2.),0.);float hills=textureLod(moods,vec3(uv,1.),0.).x;
 vec3 key=lampLight()*day*tint.w,cool=vec3(.030,.044,.066)*max(bright,.5),own=lamplight(P,up,.5);
 if(far<600.){vec2 k=craftShade(P,up);key*=k.x;cool*=k.y;own+=craftGlow(P,up);}
 // Off the coast lie banks of sand, and dark hollows between them, from the width of a house to that of a street. Over a hollow the water is deeper.
 vec4 mood=seaMood(q);if(mood.w<45.){vec4 m=laidM[SNOWS],k=textureLod(gas,laidP[SNOWS]+mat2(m.xy,m.zw)*q,max(0.,log2(fp/max(.1,-dot(d,up))*2.7)));mood.w*=exp2(clamp(6.*(k.r-.574)+3.*(k.b-.518),-1.4,1.4));}
 Lit w=seaLit(d,far,lies,q,g_.w>500.?seaLift(g_):0.,seaForce(q),mood,key,cool,bright,vec3(smoothstep(.45,.72,tint.x),tint.w,hills),n,rush);
 vec3 c=mix(mix(w.mirror+(1.-w.share)*w.body,w.froth,w.foam.x)+own*(vec3(.004,.012,.016)+.42*w.foam.x),w.mist.rgb,w.mist.a);
 vec4 haze=airTo(P,0.);frag=vec4(there.rgb+max(c*haze.a+haze.rgb,vec3(0.))*bare,min(.49,frag.a+.49*w.foam.x*bare));
}`;
// Laid over the others, more of it the higher one is.
export const highShade=()=>`
uniform sampler2D gas,plates,below;uniform vec2 orbitP[4];
float sq(float x){return x*x;}
`+above()+`
// Ice stays ice until the map of the whole planet takes over.
vec4 iceFrom(vec2 q,float a,float foot){
 vec4 m=textureLod(gas,q/9000.+.31,log2(foot/8.8)),s=textureLod(gas,q/3700.+.7,log2(foot/3.6));
 float k=max(smoothstep(.40,.26,a+.2*(m.r-.57)),1.-smoothstep(.8,1.12,length((q-vec2(0.,-2600.))/vec2(3300.,4600.))+.9*(m.r-.57)));
 return vec4(vec3(.047,.056,.084)*(.45+1.1*smoothstep(.35,.8,.6*s.r+.4*m.g)),k*(1.-smoothstep(32000.,60000.,eye.y)));
}
// The sea as the low-orbit view draws it, in that view's own terms.
vec3 fromOrbit(vec2 q,vec3 up,vec3 d,float foot,vec3 key,float day){
 float face=max(0.,-dot(d,up)),lod=clamp(log2(foot/(342.319*(.33+1.22*face))),0.,5.),path=exp(-18.*(1.-max(0.,dot(normalize(d.xz+1.e-5),normalize(sunDir.xz+1.e-5)))));
 vec2 G=vec2(q.x,-q.y)/RP;
 vec4 dust=textureLod(plates,orbitP[1]+G*6.,lod+1.78),surf=textureLod(plates,orbitP[0]+G,lod+.08),rip=textureLod(gas,orbitP[2]+G*vec2(4.16,9.34),lod+1.17);
 vec3 N=normalize(up+vec3(.078*(rip.r-.5),0.,.12*(rip.g-.5))),R=reflect(d,N);R=normalize(R+up*max(0.,.004-dot(R,up)));
 float fres=.063+.937*pow(1.-face,5.),spec=pow(sat(dot(R,sunDir)),51.),ripple=smoothstep(.2,.84,.67*rip.a+.42*dust.b);
 vec3 worldKey=vec3(.69,.339,.167)+.32*max(vec3(0.),key-vec3(.57,.29,.115))/.81,sky=min(sqrt(heavens(R,5.)),vec3(2.6));
 vec3 c=vec3(.00092,.0054,.0136)*(.46+surf.b)+vec3(.001,.026,.062)*day;
 c+=worldKey*spec*(.24+1.57*ripple)*(.32+.68*fres)*(.27+.73*path)+sky*sky*.29*(.52+.48*ripple)*fres+vec3(.001,.022,.039)*fres*(.41+.9*rip.g);
 float shelf=g((surf.r-.489)/.016)*(.1+.76*surf.a);
 vec4 ice=iceFrom(q,surf.a,foot);
 // Shallow water turns to the still view's bright blue only on the way up.
 return mix(c+vec3(.006,.057,.093)*shelf*(.36+rip.g)*mix(.2,1.,smoothstep(6000.,60000.,eye.y)),ice.rgb,ice.a);
}
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy);if(texelFetch(below,px,0).a<.5)discard;
 vec3 d=normalize(sight(uv));float far=max(.01,seaAlong(d,px));vec3 P=d*far;vec2 q=unbent(P).xz;vec4 haze=airTo(P,0.);
 frag=vec4(max(fromOrbit(q,upAt(q),d,far*lens.x,lampLight(),smoothstep(-.19,.34,sunDir.y))*haze.a+haze.rgb,vec3(0.)),home.y);
}`;
// What the coast and what stands next to it know.
const shoreHead=()=>seaCommon()+`
uniform sampler2D spot;uniform sampler2DArray moods;
uniform vec4 pane[6],cells[${FLOES.length}];uniform float pace,held;uniform vec2 gritP[24];
float calm,deep,lie,off,iced,fine;vec2 rise;
`+above()+mirrorLook+seaReach+seaWeather+seaTouched()+seaSurfed()+seaShaded+ice()+listed(FLOES)+`
const vec2 CELL[${FLOES.length}]=vec2[${FLOES.length}](${FLOES.map(([,u,v])=>`vec2(${u.toFixed(4)},${v.toFixed(4)})`).join()});
// Broken cells: distance to the edge in metres, two random numbers, distance to
// the middle in cells.
vec4 cellAt(int i,vec2 q){vec4 c=cells[i];return splitPlate(q/CELL[i]+c.xy,c.zw)*vec4(min(CELL[i].x,CELL[i].y),1.,1.,1.);}
// Slopes of unit variance whose grains are about size metres wide at any size.
// Slopes finer than a pixel would only blur a reflection. Given back at the
// scale of a pixel they glint, and since the grains keep their place on the sea
// and swell from one size into the next they neither crawl nor flicker. They are
// longer along the crests than across them.
vec2 grit(vec2 q,float size,float go){
 q=vec2(dot(q,vec2(LEE.y,-LEE.x)),dot(q,LEE));
 float e=clamp(log2(size*64.)+4.,0.,22.99),f=fract(e);int k=int(e);vec2 o=vec2(0.);go/=4096.; // when the clock starts over
 for(int i=0;i<2;i++){
  int j=k+i;float T=exp2(float(j)-4.),long_=clamp(float(j-8)/3.,0.,1.);vec2 st=q*vec2(1.-.58*long_,1.)/T+gritP[j];
  o+=(i==0?1.-f:f)*(vec2(textureLod(gas,st+go*vec2(9.,27.),2.6).b,textureLod(gas,st.yx+.43-go*vec2(24.,8.),2.6).b)-.504)*vec2(1.+.24*long_,1.-.32*long_);
 }
 o*=inversesqrt(1.-2.*f*(1.-f))*6.2;return o.x*LEE+o.y*vec2(LEE.y,-LEE.x);
}
// At most one bubble to a cell: how far its rim is, in cells.
float bubble(vec2 q){
 vec4 c=cells[BUBBLE];vec2 p=q/CELL[BUBBLE]+c.xy,i=mod(floor(p)+c.zw,1024.),a=randomPoint(i),b=randomPoint(i.yx+517.);
 float r=.40*b.x*b.x*b.y-.045;return r<.02?1.:length(fract(p)-r-a*(1.-2.*r))-r;
}
// Foam lies on the share c of the sea where a pattern stands highest. t: the
// pattern less its mean, s: its spread, lost: the spread of what is finer than
// a pixel. It covers its share at any distance, there as an even veil and close
// by with clear edges. x: cover, y: how thick it lies.
vec2 foamed(float t,float c,float s,float lost){
 c=clamp(c,.0004,.996);float m=t+s*.588*log(c/(1.-c));
 return vec2(1./(1.+exp(-1.7*m*inversesqrt(lost*lost+.0016))),smoothstep(-.02,.32,m));
}
// Strands and bubbles, and what of them a pixel can hold.
vec2 webOf(vec4 lace,vec4 suds,float fp){float k=1./(1.+1.9*fp);return vec2(.60*(1.-exp(-2.9*sqrt(lace.b)))+.44*smoothstep(.24,.84,.4*suds.r+.6*suds.b)-.59+.09*k,.2*sqrt(1.-k));}
// Foam wears into holes, and in the end only a net of it is left. y: how the
// heaps of bubbles in it shade each other.
vec2 worn(vec2 k,vec2 q,float fp){
 float near=smoothstep(.11,.03,fp);if(k.x<.002||near<=0.)return vec2(k.x,1.);
 float w=.012+.24*k.y*k.y+.3*fp,x=cellAt(NET,q).x;return vec2(k.x*(1.-near*smoothstep(1.,.75,k.y)*smoothstep(w,w+.05+.5*fp,x)),mix(1.,.79+.33*smoothstep(0.,.12,x),near*k.y));
}
// Loose ice, from great sheets down to pancakes. x: share of the pixel that is
// ice, y: metres inside the edge, zw: random numbers of the floe. rag, torn:
// how the edges wander, at large and close by. fray: the same in metres. room:
// how far off the next floe of each size is at least. Sizes whose next one is
// farther than within are left out.
vec4 room=vec4(0.);float girth=0.;
vec4 looseIce(vec2 q,float fp,float share,float closed,vec2 rag,vec2 torn,float fray,float within){
 // Loose floes are worn round and of every size. Packed ones fit each other.
 // full: how much of its cell one of them covers.
 vec4 o=vec4(0.,-9.,.5,.5);float open=1.,dense=smoothstep(.45,.95,share),full=.55+.37*dense*(2.-dense);
 for(int i=0;i<SEAFOUR;i++){
  if(open<.02)break;
  if(room[i]>within)continue;
  int c=BERG+i;float size=CELL[c].y,s=share*(i==0?.62*share:i==1?.46:i==2?.42:.36)*mix(1.5,1.,dense);
  if(i==0)s=mix(max(0.,s-.012),1.,closed);
  if(s<=0.)continue;
  if(fp>.24*size&&(i>0||closed<.01)){float a=s*full;o.x+=open*a;open*=1.-a;continue;}
  float worn=min(1.,.08+size*.018);
  vec4 v=cellAt(c,q+rag*size*.34+torn*worn);
  float gap=mix(.30+.012*size,0.,closed),r=fract(v.y*17.3+v.z*5.7),e=v.x-gap,ring=(mix(.30+.34*fract(v.y*7.7+v.z*3.1),.85,dense)-v.w)*size*.9,h=max(0.,1.-abs(e-ring)/(.16*size));
  // Where the ice thins out across a floe, the floe ends there.
  e=min(mix(min(e,ring)-.04*size*h*h,e,closed),(s-r)*size*4.+fray*worn);
  float a=smoothstep(-fp,fp,e);room[i]=.7*min(max(0.,-e),v.x+gap);
  a=mix(a,s*full,smoothstep(.08,.24,fp/size)*(i>0?1.:1.-closed));
  if(a*open>.35)o.yzw=vec3(e,v.yz),girth=size;
  else if(o.x<.35)o.y=max(o.y,min(e,0.));
  o.x+=open*a;open*=1.-a;
 }
 return o;
}
// The still view's frozen lake, filtered along the line of sight. Over a few
// kilometres its maps would repeat, so the sea's own wind maps stir them.
vec4 comb,tint;float away=0.; // from the lake of the still view
float bank=0.,close=0.,buried=0.; // how deep the snow lies, how much of it a pixel can hold, what it hides
// kinds: whether plates and then finer splits cross it.
Pane sheet(vec2 q,vec2 gx,vec2 gy,float fp,int kinds,out float lost){
 // The still view's maps repeat every hundred metres, the wide ones every
 // thousand, which shows from above. Away from that view wider maps pull them
 // out of line.
 away=smoothstep(900.,2200.,length(q+home.xz+vec2(0.,4700.)));
 vec2 p=q/260.,ax=gx*(.6/260.),ay=gy*(.6/260.),wide=p;
 if(away>0.){
  vec4 m=laidM[PULL],h=laidM[HAUL];p+=.32*away*(textureLod(gas,laidP[PULL]+mat2(m.xy,m.zw)*q,5.5).rg-.5);
  wide=p+1.5*away*(textureLod(gas,laidP[HAUL]+mat2(h.xy,h.zw)*q,4.).rg-.5);
 }
 #define ON(t,p,k,o) textureGrad(t,p*k+o,ax*k,ay*k)
 vec4 dust=ON(gas,wide,vec2(.216,.128),.723+pane[0].xy);
 vec4 grain=ON(gas,p,vec2(1.73,2.37),.021*dust.rg+pane[0].zw);
 vec4 flowRock=ON(flow,wide,vec2(.27,.71),.01*dust.gb+pane[1].xy);

 float lay=.41*dust.r+.53*flowRock.r+.19*grain.r+tint.y,frost=smoothstep(.34,.8,lay);
 // Out on the sea ice the wind lays the snow in long fields. How much of them a
 // place has is the same from any height.
 // From so high that their map would be seen to repeat, wider ones take over.
 vec4 field=vec4(.5);if(away>0.){
  float k=smoothstep(1.2,5.,fp);if(k<1.)field=laid(gas,SNOWS,.06*(dust.rb-.5));
  if(k>0.)field=mix(field,vec4(.574)+.61*laid(gas,PULL,.09*(dust.rb-.5))+.74*laid(gas,HAUL,vec2(.37))-1.35*MEAN,k);
  lay=mix(lay,mix(.28*dust.r,.161,k)+.62*field.r+.24*field.b+tint.y*(1.+.6*k),away);
 }
 // Close by, snow and clear ice part ways. The wind heaps it in tongues, and
 // the more of it there is, the less ice they leave open.
 comb=laid(gas,DRIFT,.02*(grain.rb-.5));vec4 lace=vec4(.5);if(fp<.3)lace=laid(gas,LACE,.03*(grain.br-.5));
 float much=mix(mix(.02,.50,smoothstep(.34,.92,lay)),mix(.03,.88,smoothstep(.47,.80,lay)),away),heap=(.55*(comb.r-.574)+.12*(comb.g-.569)+.56*(grain.r-.574)+.55*(lace.r-.574)+.30*(comb.b-.518))/.2;
 // It drifts up against the land.
 float soft=.035+.17*smoothstep(.05,2.5,length(gy));bank=smoothstep(-2.1,2.1,heap)-1.+much+mix(.20,.55,away)*smoothstep(2.2,.2,deep+.8*(comb.r-.574));
 close=smoothstep(.55,.12,fp)*(1.-held);frost=mix(frost,much,away);
 frost=mix(frost,smoothstep(-soft,soft+.05,bank+.16*(grain.b-.518)*smoothstep(.06,.01,fp)),.97*close);
 buried=max(close,away)*frost;
 float f=fp/260.,taper=1.-smoothstep(.017,.094,f);
 vec2 v=p+.076*(dust.rg-.5)+.025*(grain.rg-.5);
 vec4 plate=vec4(9.,.5,.5,0.),small=vec4(1.);for(int i=0;i<SEAFOUR/2;i++){if(i>=kinds||buried>.9||i==1&&f>.006)break;vec4 k=splitPlate(i==0?v*vec2(6.81,7.25)+pane[2].xy:v*vec2(19.9,16.1)+.05*flowRock.ra+pane[3].xy,i==0?pane[2].zw:pane[3].zw);if(i==0)plate=k;else small=k;}
 float fault=plate.x,ridge=g(fault/.028)*taper;
 float cracks=g(fault/(.003+f*1.35))*.003/(.003+f*1.35)*taper;
 cracks+=.42*g(small.x/(.004+f*4.))*.004/(.004+f*4.)*taper*smoothstep(.006,.003,f);
 float rim=smoothstep(.33,.74,flowRock.a+.21*grain.g);
 vec2 tilt=taper*(plate.yz-.5)*.016;
 tilt+=((dust.rg-.5)*.015+(grain.rg-.5)*.034+(flowRock.ag-.5)*.022)*(.36+1.84*frost);
 tilt+=(flowRock.rg-.5)*ridge*.11;
 lost=sq(.075*frost*frost*smoothstep(.16,.035,fp))+sq(.0034*(.41+2.*frost+ridge))+sq(.0048*(.36+1.84*frost))*smoothstep(.4,5.,length(gy));
 return Pane(dust,grain,flowRock,plate,tilt,taper,frost,ridge,cracks,rim);
}
vec3 paler(vec3 c,float k){return mix(c,vec3(dot(c,vec3(.40,.45,.15))),k);}
// Snow. The wind has packed it hard and cut it into steps. What faces the hole
// is lit low and warm, the rest is blue with the light of the sky.
vec3 snowLight(vec2 q,Pane a,vec3 sun,vec3 key,vec3 cool,float fp,float glow){
 vec2 to=normalize(sun.xz+1.e-5);vec4 m=laidM[FIRN],k=laidM[DRIFT];
 // The warp must stay gentler than the map is steep, or the snow turns to marble.
 float r=.045+.7*fp,wide=.24+fp;vec2 w=.9*(a.dust.rb-.55)+.05*(comb.rb-.55);
 vec4 f=MEAN,e=MEAN,b=comb;
 if(fp<1.5){f=laid(gas,FIRN,w);e=laid(gas,FIRN,w+mat2(m.xy,m.zw)*to*r);}
 if(fp<8.)b=laid(gas,DRIFT,.02*(a.grain.rb-.5)+mat2(k.xy,k.zw)*to*wide);
 float worked=.25+.95*smoothstep(.38,.70,.5*comb.b+.5*a.dust.b);
 float fall=dot(f-e,vec4(.15,0.,.017,0.))*worked/r+dot(comb-b,vec4(.55,0.,.34,0.))/wide*(.06+.30*exp(-9.*max(0.,bank)));
 // Under so low a light the rough of level snow shades itself.
 float faced=max(0.,sun.y+.95*fall)*inversesqrt(1.+fall*fall);faced*=clamp(1.5*faced-.10,0.,1.4);
 float hollow=.50+.55*f.r+.40*(f.b-.52)*worked;
 return vec3(.74,.77,.81)*(paler(key,.22)*(faced*tint.w*(1.+.9*glow)+.012)+cool*vec3(1.57,1.82,2.21)*hollow)*(.60+.68*a.dust.r);
}
vec3 molten(float x){return vec3(1.,.081,.005)*1.71*x+vec3(1.,.374,.045)*1.41*min(1.,x*x)+vec3(1.,.741,.262)*1.44*max(0.,x-.92);}
// Foam as a lit, uneven layer. facing: how squarely the light meets it.
vec3 foamLight(vec2 f,float grain,vec3 key,vec3 cool,float facing){return vec3(.86,.90,.93)*(paler(key,.70)*(.05+.62*max(0.,facing))+cool*1.25)*(.30+.95*f.y)*(.16+1.66*grain);}
// How far the swash runs up here and now, in metres of height. The same for the
// water's edge and the rock above it.
float swashAt(vec4 sets){return (.35+1.5*sets.r)*(.55+.45*sin(eye.w*.659612+6.*sets.r+2.*sets.b));}
`+craftLight+`
`;
// What is not water: land and sky as they are. No pixel is both, so this is a program of its own, and the coast takes Direct3D a third less.
export const wetShade=()=>shoreHead()+`
// Rock near the waterline is dark and shines, and the last wave still runs off it.
void main(){
 vec4 src=textureLod(below,uv,0.),f=texelFetch(spot,ivec2(gl_FragCoord.xy),0);if(src.a>=.5||f.w<=0.||f.y>5.)discard;
 vec3 c=src.rgb,P=bent(vec3(f.x,f.y-eye.y,f.z));float far=length(P);if(far>5200.)discard;
 vec3 d=P/far;float fp=far*lens.x;Q=f.xz;GX=vec2(fp,0.);GY=vec2(0.,fp*2.);
 float cold=coldAt(f.xz,4.5),fade=smoothstep(5200.,2600.,far)*smoothstep(.55,.2,cold)*(1.-seaSurfed(f.xz));if(fade<=0.)discard;
 vec4 sets=laid(gas,SETS,vec2(0.));vec2 e=leanIn(f.xz,max(landAt.x,log2(fp*4.)));vec3 N=normalize(vec3(-e.x,1.,-e.y));
 // Steep faces are unrolled, or the pattern would smear down them. Which way is
 // up is taken from the lie of the whole slope, as every ledge would fold it.
 vec2 w=leanIn(f.xz,max(6.,log2(fp*4.)));Q+=w/max(.05,length(w))*f.y*1.6;
 vec4 suds=laid(gas,SUDS,vec2(0.));
 float run=swashAt(sets)*mix(.35,1.,N.y),wet=smoothstep(1.35,.55,(f.y-.25*suds.r)/(.7+1.9*sets.r))*fade;
 vec3 R=reflect(d,N);
 float F=.02+.6*pow(1.-sat(-dot(d,N)),5.);
 vec3 gloss=R.y>0.?min(heavens(R,5.),vec3(6.)):vec3(0.);
 c=c*mix(1.,.40,wet)+gloss*F*wet*.55;
 float day=smoothstep(-.19,.34,sunDir.y);vec3 key=lampLight()*day;
 vec2 k=foamed(.65*(suds.r-.574)+.75*(suds.b-.518),smoothstep(run+.35,run-.25,f.y)*(.10+.36*sets.g),.18,.05+.13*smoothstep(.1,3.,fp));
 vec2 old=worn(k,Q+.30*(suds.rb-.55),fp);
 c=mix(c,foamLight(k,suds.b,key*textureLod(moods,vec3(uv,2.),0.).w,vec3(.030,.044,.066)*(.25+.85*day),max(.12,sunDir.y)*.6)*old.y,old.x*fade*.9);
 frag=vec4(max(c,vec3(0.)),0.);
}`;
export const waterShade=()=>shoreHead()+`
// By how much the small and the longer waves gather the light in shallow water, how much paler than the disk it is on the floor; the least of a seam at a rock.
const vec4 GLEAM=vec4(1.6,5.,.55,.35);
// The slope of the smaller waves, for what is seen through them, and apart from it that of the longer ones, by which light gathers in streaks.
vec2 tiltAt(vec2 q,float fp,vec4 force,out vec2 broad){
 vec2 s=vec2(0.);broad=s;
 for(int l=1;l<SEAFOUR;l++){vec2 u[3];vec3 w;seaPieces(q,l,u,w);float e=max(0.,log2(fp*${GRID}./SIDE[l])),k=float(4+l);vec2 a=force[l]*(w.x*textureLod(waves,vec3(u[0],k),e).xy+w.y*textureLod(waves,vec3(u[1],k),e).xy+w.z*textureLod(waves,vec3(u[2],k),e).xy);if(l<2)broad=a;else s+=a;}
 return s;
}
void main(){
 vec4 src=textureLod(below,uv,0.);if(src.a<.5)discard;
 // The water itself comes after this. Far from land and cold there is nothing else.
 vec4 mood=textureLod(moods,vec3(uv,1.),0.),shore=textureLod(moods,vec3(uv,3.),0.);if(shore.z>=70.&&mood.w<=.06)discard;
 ivec2 px=ivec2(gl_FragCoord.xy);vec4 g_=seaMoved>.5?texelFetch(seaMap,px,0):vec4(0.);
 vec3 d=normalize(sight(uv));float far=max(.01,seaAlong(d,px));
 // Where the water is, and where it would rest.
 vec3 P=d*far;vec2 q=unbent(P).xz,rest_=q-g_.yz;vec3 up=upAt(q);
 // The view in the plane of the water: ahead, to the side, and how steep.
 float down=max(1.e-4,-dot(d,up)),level=sqrt(max(1.e-6,1.-down*down)),tn=down/level;
 vec2 ahead=normalize(d.xz+vec2(0.,1.e-6)),side=vec2(ahead.y,-ahead.x);
 vec3 A=normalize(d+up*down+ahead.xyy*vec3(1.e-6,0.,1.e-6)),B=cross(up,A);
 float fp=far*lens.x,tm=eye.w;
 // Where the sea rushes past no frame before can smooth the grain, so there is
 // less of it.
 float rush=smoothstep(5.,40.,pace/fp),n=mix(white(gl_FragCoord.xy),.5,.8*rush);
  float day=smoothstep(-.19,.34,sunDir.y),bright=.25+.85*day;vec3 key=lampLight()*day,cool=vec3(.030,.044,.066)*bright,own=lamplight(P,up,.5);vec2 past=vec2(1.);
  if(far<600.){past=craftShade(P,up);key*=past.x;cool*=past.y;own+=craftGlow(P,up);}
 vec4 haze=airTo(P,0.);
 Q=q;GX=side*fp;GY=ahead*(fp/down);
 tint=textureLod(moods,vec3(uv,2.),0.);
 calm=mood.z;iced=mood.w;rise=shore.xy;lie=shore.z;off=max(0.,lie)/max(.045,length(rise));
 fine=log2(max(.25,2.*fp/sqrt(max(down,.05)))*4.);deep=-groundIn(q,fine);
 vec2 s=vec2(0.);float lost=0.,surfed=seaSurfed(q);
 // Surf. Crests follow the lie of the floor in and break up along the shore.
 bool shoal=deep<70.||lie<70.;float swash=0.,roll=0.,faces=0.,surge=1.,chop=1.,u=99.,D=max(deep+(g_.w>500.?seaLift(g_):0.),.05);vec2 lean=vec2(0.);vec4 sets=vec4(.5),fray=MEAN;
 if(shoal){
  lean=leanIn(q,fine+.5);sets=laid(gas,SETS,vec2(0.));
  u=off;
  // Only a shore with deep water close by gets waves. On a flat or a lagoon they
  // have died long before, and among packed floes there are none.
  if(iced<.6){
  float open_=D;if(D<9.)for(int i=0;i<SEAFOUR;i++)open_=max(open_,-groundIn(q+(i<2?vec2(110.,0.):vec2(0.,110.))*((i&1)==0?1.:-1.),max(4.,fine)));
  chop=smoothstep(1.2,8.,open_);surge=chop*(1.-surfed);
  faces=smoothstep(-.75,.5,dot(normalize(rise+1.e-4),LEE))*(1.-.6*calm)*smoothstep(.5,.15,iced)*surge;
  fray=laid(gas,LACE,vec2(.2));
  // The clock of the shaders starts over every 4096 s, after 430 waves.
  float ride=u/24.+tm*.10498047+1.7*(sets.r-.5)+.35*(sets.g-.5)+.11*(fray.r-.594),run=fract(ride),id=mod(floor(ride),430.);
  vec4 set=laid(gas,SETS,id*vec2(.37,.61)+.4);float strong=smoothstep(.36,.66,.55*set.r+.50*set.g+.35*(set.b-.5))*mix(.25,1.,faces)*surge*smoothstep(.6,.2,iced);
  float zone=smoothstep(95.,34.,u)*mix(1.,smoothstep(14.,4.,u),smoothstep(.8,1.8,length(rise)))*strong,seen=smoothstep(9.,2.,fp);
  // A solid roller a few metres deep, then the foam it leaves.
  roll=mix(.34,.52*smoothstep(.10+.14*fray.g,.03,run)*smoothstep(.45,.85,zone)+.50*exp(-run*1.9)+.16*(1.-run),seen)*mix(1.,smoothstep(1.,.94,run),seen)*zone;
  swash=swashAt(sets)*mix(.2,1.,chop)*smoothstep(.6,.4,iced);
  }
 }
 float turned=abs(atan(ahead.x*sunDir.z-ahead.y*sunDir.x,dot(ahead,sunDir.xz)));
 // Ice over the water.
 float frozen=0.,edge=-9.,closed=0.,wall=0.;vec2 seed=vec2(.5);vec4 bits=MEAN;Pane a;
 if(iced>.06){
  vec4 torn=vec4(.5);closed=1.;if(iced<.995){torn=laid(gas,LACE,vec2(.6));closed=smoothstep(.79,.93,iced+.10*(torn.r-.594)+.05*(torn.b-.5));}
  if(closed>=1.)frozen=1.,edge=99.;
  else{
   vec4 tear=laid(gas,SETS,vec2(.3));if(fp<6.)bits=laid(gas,SUDS,vec2(.2));vec2 rag=(tear.rg-.55)*.45+(tear.ba-.5)*.09;
   // The top of a floe stands a foot above the water. Where the ray passes over
   // its edge and still comes down on it, it has met the side.
   float tall=.34*(1.-closed)*smoothstep(.12,.05,fp);vec2 back=ahead*min(tall/tn,7.),o=(torn.rg-.55)*4.6+(torn.ba-.5)*1.3+(bits.rg-.55)*.6;float fray=(torn.r-.594)*9.+(torn.b-.5)*3.+(bits.r-.594)*2.;
   for(int i=0;i<SEAFOUR/2;i++){
    vec4 k=looseIce(q-(i==0?back:vec2(0.)),fp,smoothstep(.06,.86,iced),closed,rag,o,fray,i==0?1.e9:length(back));
    if(i==0){frozen=k.x;edge=k.y;seed=k.zw;}
    else if(k.x>.5)wall=.02+.98*sat(k.y/max(.01,k.y-edge)),seed=k.zw;
    if(tall<.01||frozen>.5||min(min(room.x,room.y),min(room.z,room.w))>length(back))break;
   }
   if(wall>0.)frozen=1.;else q-=back*step(.5,frozen);
  }
  if(frozen>.004){
   float rest;a=sheet(q,GX,GY,fp,closed>0.||girth>70.?2:girth>60.?1:0,rest);
   // At a low view the rough of the ice draws a reflection out into lines. Seen
   // from above it would only crumble it, and blurs it instead.
   float rough=.0074*(.36+1.84*a.frost)*smoothstep(.02,.10,fp),lines=max(held,smoothstep(.42,.20,down));
   if(rough*lines>0.&&buried<.9)a.tilt+=grit(q,max(.10,1.35*fp/down),0.)*rough*lines;rest+=2.*sq(rough)*(1.-lines*lines);
   a.frost=sat(a.frost+(1.-closed)*(.55*seed.x-.05));
   s=a.tilt+(1.-closed)*(seed-.5)*.03;lost=.2*rest+2.e-7;
  }
 }
 vec3 sun=normalize(vec3(sunDir.x,max(sunDir.y,.05),sunDir.z)),c=vec3(0.);
 // hidden: how much of the water lies under foam and ice. thru_: how much of the light from below gets out to the eye.
 float az=tan(min(turned,1.35)),bound=0.,hidden=0.,thru_=.98*(1.-pow(1.-min(1.,sqrt(down*down+.03)),5.));
 if(shoal&&frozen<.997){
  vec2 broad=vec2(0.),tilt=D<30.?tiltAt(rest_,fp,textureLod(moods,vec3(uv,0.),0.),broad):vec2(0.);float mine=0.;seaTouched(rest_,fp,tilt,mine);
  // Light gathers in the thin tops, and the faces turned to the hole let more of it in.
  float crest=smoothstep(-.35,.45,GLEAM.x*dot(tilt,ahead)+GLEAM.y*dot(broad,ahead)),facing=max(.12,sun.y)-dot(tilt+broad,sun.xz),shaped=max(0.,facing/max(.12,sun.y));shaped*=shaped;
  float soft=mix(mood.x,tint.w,.5);shaped=mix(1.,(.22+2.3*shaped/(shaped+1.3))*(.90+.10*soft),.85*day);
  // The squares of these maps are small. They go over to their mean before one
  // is only a few pixels wide and is seen to repeat.
  vec4 suds=MEAN,lace=vec4(.567,.538,.222,.523);if(fp<3.)suds=mix(laid(gas,SUDS,vec2(0.)),suds,smoothstep(.8,3.,fp));if(fp<9.)lace=mix(laid(flow,LACE,.03*(suds.rg-.5)),lace,smoothstep(2.5,9.,fp));
  vec2 web=webOf(lace,suds,fp);
  // The floor as light finds it through the surface, bent toward the vertical.
  float in1=level/1.333,thru=sqrt(1.-in1*in1);vec2 z1=q+(ahead*in1/thru-2.*tilt)*min(D,16.);
  float D1=max(.05,-groundIn(z1,fine));vec2 l1=leanIn(z1,fine);vec4 m1=soilIn(z1,fine+.5);
  // What the surf stirs up makes the water milky: through ten metres of it hardly a floor is seen. The light on it is paler than the disk, or gold would come up as the green of a pond.
  vec3 T=exp(-vec3(.34,.15,.12)*D1*(.5/thru+.62));
  vec4 g1=laid(gas,BED,vec2(0.));
  float face=sat(dot(normalize(vec3(-l1.x,1.4,-l1.y)),sun)),ripple=1.+.5*(suds.a-.5)*smoothstep(9.,1.,D1);
  vec3 bed=vec3(.105,.088,.070)*mix(.35,1.25,g1.g)*ripple*(paler(key,GLEAM.z)*soft*(.10+.55*face)+vec3(.035,.055,.085)*bright);
  c=vec3(.0015,.024,.031)*mix(vec3(.80),vec3(1.),soft)*mix(vec3(1.),shaded(soft),.3)*bright*(1.-T.b)*(.6+.6*crest)*(.35+.65*shaped)*(1.-.4*smoothstep(.2,.8,down)*(1.-.5*soft))*smoothstep(60.,8.,D1)+bed*T*(1.-exp(-D1*1.4))*(.6+.4*shaped);
  // Lava on the floor has a black skin that glows in its cracks. Beside a flow
  // the water itself is lit.
  if(m1.r>.02){vec4 v1=laid(flow,LACE,.02*(g1.rg-.5));float vein=smoothstep(.05,.40,v1.b)*(.35+.9*g1.r);c=mix(c,molten(m1.r*vein)*T*T*1.3,smoothstep(.02,.25,m1.r)*T.g);}
  c=thru_*(c+vec3(1.,.13,.016)*shore.w*(.05+.22*crest));
  // How far the wash reaches out changes along the shore, and here and there it
  // is gone. An even seam would look drawn, most of all from high up.
  float bite=clamp(1.+7.*(.6*(sets.g-.569)+.5*(fray.r-.574)+.3*(fray.b-.518)),GLEAM.w,2.4),away_=D/max(.12,length(lean)),slap=smoothstep(.02,.22,mine)*surfed,reachIn=(1.3+3.2*swash+2.4*slap+4.*mine)*bite; // even in the lee small waves slap at the rock, and the seam swells and drains with them. Where the coast has waves of its own, they come on top.
  float fringe=smoothstep(reachIn+fp*1.5,0.,away_)*min(1.,1.6*reachIn/(reachIn+1.5*fp))*min(1.,.35+.65*bite);
  // A ledge under water is steep too, but the ground above it stays below.
  if(fringe>0.)fringe*=smoothstep(-.55,-.1,groundIn(q+lean*1.25*D/max(.015,dot(lean,lean)),fine));
  float share=max(roll*.5,fringe*max((.34+.30*swash+.34*slap)*mix(.70,1.,chop),(.20+.72*smoothstep(0.,.55,mine))*surfed))+.20*exp(-u*.036)*surge*mix(.3,1.,faces)*smoothstep(.5,.15,iced)+.34*smoothstep(.25,.9,shore.w)*smoothstep(.42,.68,sets.g+.5*(sets.b-.5));
  vec2 froth=foamed(web.x,share,.2,web.y),old=worn(froth,q+.30*(suds.rb-.55)+.42*(lace.rg-.55),fp);
  hidden=bound=old.x;c=mix(c,foamLight(vec2(old.x,froth.y),suds.b,key*tint.w,cool*mix(.75,1.,soft),facing)*old.y+own*.42,old.x);
 }
 // Ice a hand's breadth under the surface glows round every floe.
 if(edge>-3.&&edge<.5&&frozen<.6)c+=vec3(.003,.024,.034)*bright*exp(1.6*min(edge,0.))*thru_*down*(1.-hidden);
 if(frozen>.004){
  // What the ice mirrors, blurred by its own rough face. One look is enough for the little that shines through snow.
  float along=dot(s,ahead),across=dot(s,side),S=sqrt(.5*lost),m=tn+along,z=m/S,mid=.5*S*(z+sqrt(z*z+6.2832)),dev=S*inversesqrt(1.+1.33*exp(-clamp(z,-20.,20.))),lo=max(mid-2.1*dev,.03*mid),hi=mid+2.3*dev;
  vec3 plain=vec3(0.),free=vec3(0.);float all=0.,bare=0.,blur=0.;int taps=int(clamp(ceil((hi-lo)/lens.x),1.,frozen>.99&&buried>.9?1.:down>.36+.12*n?2.:3.));float gap=(hi-lo)/float(taps);
  for(int i=0;i<taps;i++){
   float Y=lo+gap*(float(i)+(taps>2?n:.5)),w=Y*exp(-.5*(Y-mid)*(Y+mid-2.*m)/(S*S)),nn=1.+sq(Y-tn)+across*across;
   vec3 R=d+2.*level*Y/nn*(up-(Y-tn)*A-across*B);R=normalize(R+up*max(0.,.0042-dot(R,up)));
   vec2 shake=vec2(fract(n*7.31+float(i)*.618),fract(n*3.77+float(i)*.382))-.5;shake*=1.-.85*rush;
   float wide=2.4*Y*S,tall=2.4*gap*level,lone;vec4 k=lookUp(R,up,wide,tall,shake);plain+=w*k.rgb;all+=w;
   // Beyond the picture there is sky. One tap, drawn by lot, stands for all.
   lone=w*(1.-k.a);bare+=lone;if(lone>0.&&fract(n*5.3+float(i)*.618)*bare<=lone)free=R,blur=max(wide,1.5*gap);
  }
  if(bare>.004*all){vec4 veil=veilOf(free);plain+=bare*min(heavens(free,max(1.7,log2(blur*SKYPX)))*veil.a+veil.rgb,GLARE);}
  plain/=max(all,1.e-9);
  vec3 N=normalize(up-s.x*vec3(1.,0.,0.)-s.y*vec3(0.,0.,1.));
  float glow=day*g(az/.456)*step(turned,1.4),near=max(smoothstep(.20,.03,fp)*(1.-held),close),matt=max(near,away),mirror_=smoothstep(.042,.0068,down)*closed*(1.-away);
  vec3 ice=iceLight(a,plain,sat(-dot(d,N)),glow);
  // The light that snow and dust in it scatter does not get under the craft either. What it mirrors shows the hull by itself.
  {float gone=1.-mix(past.y,past.x,glow);if(gone>.004)ice-=gone*iceLight(a,vec3(0.),sat(-dot(d,N)),glow);}
  // Seen from above the snow on it catches the light itself.
  float snow=a.frost*(.55+.45*a.dust.r);
  ice+=vec3(.50,.54,.60)*(key*tint.w*(.02+.27*max(.1,sunDir.y))+cool*2.1)*snow*(.35+.65*a.grain.r)*smoothstep(.12,.85,down);
  // Close by, snow is matt and pale, and the clear ice between it dark as glass.
  if(matt*a.frost>.01)ice=mix(ice,ice*.10+snowLight(q,a,sun,key,cool,fp,glow*(1.-down)),matt*a.frost*mix(.25,.96,away));
  ice*=mix(1.,mix(.50,.72,away),matt*(1.-a.frost));
  // Old leads and ridges divide the lake into fields a kilometre across.
  if(closed>0.){
  vec4 f=cellAt(FIELD,q+34.*(a.dust.rg-.5)+60.*(tint.xz-.5)+9.*(a.grain.rg-.5));
  float lead=smoothstep(.50,.62,tint.z),wide=mix(1.6,7.*lead,step(.02,lead)),line=smoothstep(wide+fp,wide-fp,f.x)*min(1.,wide/fp);
  ice=mix(ice,mix(ice*1.5+cool*.10,plain*.16+vec3(.0012,.004,.007)*bright,lead),line*closed*.85);
  ice*=1.+.30*(f.y-.5)*closed;
  }
  if(near>0.){
   // Look into it. Cracks hang down as pale curtains, bubbles lie in tiers.
   float in1=level/1.31,thru=sqrt(1.-in1*in1),clear=(1.-a.frost)*smoothstep(.20,.03,fp);vec2 sink=ahead*in1/thru;
   vec3 pale=bright*.6+key*.28*tint.w;
   if(clear>.01){
    // One crack in two is looked for at the top, the other somewhere below.
    float z=.84*max(0.,fract(n*11.3)-.5);
    if(a.grain.a>.31){vec4 v=cellAt(RIFT,q+sink*z+.5*(a.grain.rb-.5)+.03*(comb.rb-.5));float w=.006+.012*v.z+fp*.7;ice+=vec3(.09,.16,.21)*pale*clear*exp(-z*5.)*g(v.x/w)*min(1.,.018/w)*smoothstep(.44,.66,a.grain.a+.25*(v.y-.5));}
    float foamy=smoothstep(.52,.74,a.grain.r+.5*(a.dust.g-.5));
    if(foamy>0.){z=.10+.24*floor(n*3.);float b=bubble(q+sink*z+1.1*(a.grain.rg-.5)+.05*(comb.rg-.5));ice+=vec3(.068,.108,.136)*pale*smoothstep(fp*3.,-fp*3.,b)*(.55+1.1*smoothstep(-.13,-.01,b))*foamy*clear*exp(-z*1.4);}
   }
   if(a.ridge>.25&&a.frost<.98){
    // Where plates were pushed together, shards of them stick in the ice at all
    // angles, no two alike and with room between them.
    vec4 v=cellAt(RUBBLE,q+.5*(a.grain.rg-.5)+.35*(comb.rg-.5));
    float odd=fract(v.y*7.7+v.z*3.1),gap=.015+.19*odd,shard=smoothstep(gap,gap+.025+fp,v.x+.07*(comb.b-.518));
    float heap=smoothstep(.35,.95,a.ridge*(.6+.8*v.y))*smoothstep(.40,.62,a.flowRock.r)*near,lit_=sat(sun.y-1.7*dot(v.yz-.5,sun.xz))*tint.w;
    ice=mix(ice,ice*.3+vec3(.62,.72,.82)*(cool*(.25+1.1*fract(odd*9.3))+key*.30*lit_)*(.55+.9*comb.b),heap*shard*.85*(1.-a.frost));
   }
  }
  if(closed<1.){
   // Freeboard: a worn, raised rim, and the dark wet side turned to the eye.
   float rim=g((edge-.12-.35*bits.g)/(.10+.34*bits.r+fp))*min(1.,.5/(fp+.2))*smoothstep(.34,.80,bits.b*.6+.5*comb.g+.25*seed.x)*(.25+.9*smoothstep(.40,.62,a.grain.r));
   ice=ice*(.75+.6*seed.y)+rim*(cool*.7+key*.10*tint.w)*(1.-closed);
   if(wall>0.)ice=mix(vec3(.003,.020,.030)*bright,(cool*.85+key*.045*tint.w)*(.55+.6*comb.r),smoothstep(.10,.95,wall+.5*(bits.g-.5)))*(.6+.6*seed.y);
  }
  ice=mix(ice,src.rgb*.59,mirror_);
  c=mix(c,ice+own*mix(vec3(.020,.032,.040),vec3(.34,.37,.40),a.frost*(.45+.55*a.grain.r)),frozen);bound=mix(bound,a.frost*(1.-mirror_),frozen);hidden=1.-(1.-hidden)*(1.-frozen);
 }
 frag=vec4(max(c*haze.a+haze.rgb*hidden,vec3(0.)),16.*floor(127.*sat(hidden)+.5)+floor(15.*sat(bound)+.5));
}`;

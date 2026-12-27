// Shaders for craft/plasma.js: streams, sheath, sparks, arcs, trails, bundles and their light on the hull.
import {meshJob,meshProgram} from '../render/programs.js';
import {flatHead,flightCommon,flightHead} from '../render/shared.glsl.js';

const shared=`
uniform vec3 craftAt;uniform mat3 craftAxes; // the craft from the eye, and its axes
uniform mat3 across;  // two ways across the wind and the way it goes, in the axes of the craft
uniform vec4 gale;    // speed of the gas as a part of light's, its gamma, metres per second as shown, metres in one picture
uniform vec4 bulge;   // half axes of the room the craft holds free, strength of the shield
uniform vec4 gasAt;   // density, heat, roughness, own clock
uniform vec4 beat[8]; // density along the wind: .4 s behind the craft to .4 s ahead of it
uint stir(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;return x^x>>16;}
float rnd(inout uint k){k=stir(k+0x9e3779b9u);return float(k>>8)/16777216.;}
// Colour of glowing gas at T kelvin with red as 1, as the disk is painted.
vec3 thermal(float T){vec3 bands=vec3(1.,650./548.,650./455.);vec3 rad=vec3(1.,2.346,5.979)/(exp((22135./clamp(T,1150.,11200.))*bands)-1.);return rad/rad.r;}
float kelvin(float t){return 1220.+1320.*t+737.*t*t;}
// How the light of gas in direction n from the eye is shifted by its motion.
float shiftOf(vec3 n){return 1./(gale.y*(1.+gale.x*dot(n,craftAxes*across[2])));}
float beatAt(float s){float t=clamp(-s/(gale.z*.4+1.)*.5+.5,0.,1.)*31.;int i=int(t),j=min(i+1,31);return mix(beat[i>>2][i&3],beat[j>>2][j&3],fract(t));}
// Square of the radius of the hole that the craft leaves in the stream, in units of the bulge. The gas turns within a layer behind the shock.
float hollow(float x){x=max(0.,x);return 1.27*x*x*x/(x*x+.25*x+.03)/(1.+x*x*.028);}
// Nothing shines inside the cabin.
const vec3 CABIN=vec3(0.,.62,.30),ROOM=vec3(.66,.72,1.75);
float glazed(vec3 rel){vec3 q=((rel-craftAt)*craftAxes-CABIN)/ROOM;return smoothstep(.80,1.15,dot(q,q));}
// Where a place in the undisturbed stream really is. deep: how much the shock has stopped the gas there, and how much
// of it is lost, because it comes straight at the craft, where the stream parts to all sides and no sheet of it holds.
vec3 around(vec3 p,out vec2 deep){
 vec3 E=bulge.xyz,q=p/E,w=normalize(across[2]/E);float s=dot(q,w);vec3 r=q-w*s;float b=dot(r,r),x=s+1.3-.45*b,h=hollow(x),R=b+h*exp(-.20*b);
 deep=vec2(exp(-2.2*b)*smoothstep(0.,.2,h)*exp(-.55*max(0.,x-1.1)),(1.-smoothstep(.04,.16,b))*smoothstep(-2.2,0.,x));
 return E*(w*s+r*sqrt(R/max(b,1.e-6)));
}
vec3 fromEye(vec3 p){return craftAt+craftAxes*p;}
// The card does not test this light against depth, the shaders do. So nothing is cut from it but what lies behind the lens,
// while onScreen would cut a triangle that reaches back there a metre before it.
vec4 inView(vec3 rel){vec4 c=viewProj*vec4(rel,1.);c.z=0.;return c;}
// What lies nearer to the lens than the craft is held back, and most of all what covers it.
float heldBack(vec3 n,float d){float l=length(craftAt);return 1.-smoothstep(6.,12.,l)*(1.-smoothstep(.75,1.35,d/l))*mix(.88,.5,smoothstep(4.5,9.5,length(craftAt-n*dot(craftAt,n))));}
`;
// How much a curved surface looks at the lens. A mesh ends up to half a facet before or beyond the surface that its
// normals belong to. So the light ends that much before the fold, and its edge has no steps. bend: the turn over half a facet.
const behind=`float facing(vec3 N,vec3 n,float bend){return max(0.,abs(dot(N,n))/max(length(N),1.e-9)-bend)/(1.-bend);}
// Distance of what is solid in this pixel, whatever the size of the picture that is drawn into.
uniform sampler2D solid;float solidAt(){return reachOf(texelFetch(solid,ivec2(gl_FragCoord.xy*lens.yz*vec2(textureSize(solid,0))),0).r);}
`;
// Nothing flies through the cabin. What would is led around it.
const outside=`uniform vec4 rack; // the way the tide draws, and how fast
// What flies free is drawn out along the tide and pressed together across it.
vec3 racked(vec3 p,float t){float x=rack.w*t;if(x<.02)return p;vec3 a=rack.xyz*dot(p,rack.xyz);return a*min(cosh(x),60.)+(p-a)*max(.1,cos(min(x*.7071,1.45)));}
vec3 outside(vec3 p){vec3 q=(p-CABIN)/ROOM;float l=dot(q,q);return l>4.?p:CABIN+ROOM*q*pow(1.+1./max(l*l*l,1.e-6),1./6.);}
`;
// ---- Streams: sheets of glowing gas, folded and twisted, with the disk's own strands in them.
export const M=52,K=8;
const streamVertex=`
layout(location=0) in vec4 who; // middle of the strand, seed
layout(location=1) in vec4 how; // half width, length, length of one turn of the picture, reach
layout(location=2) in vec4 tone; // how much of the picture lies across it, light, and what it is: 0 a sheet, 1 threads, 2 a wire
`+shared+`
out vec2 tc;out vec3 rel,nor;out float v,life,deep_,bend;flat out vec4 kind,look;flat out float wide,quick;flat out vec2 even;
vec3 spot(float s,float v,vec4 a,vec4 b,vec3 way,float thick,out vec2 deep){
 float l=s-dot(who.xyz,across[2]),x=6.2831853*l/how.z,q=gasAt.w*(.10+.25*b.x),turn=a.x*6.2831853+(a.y-.5)*2.6*sin(x*.45+b.x*6.+q)+x*.13+q*(a.y-.5);
 vec2 e=vec2(cos(turn),sin(turn)),n=vec2(-e.y,e.x);
 vec2 o=e*v+n*((b.y-.5)*1.1*(v*v-.33)+.26*sin(3.*v+b.z*6.+x*.9));
 vec2 roam=vec2(sin(x*.8+a.z*6.+q),cos(x*.6+a.w*6.-q*.8))*(.5+b.w)*how.x;
 // It wanders as it goes, the more the rougher the gas is, in bends that are long enough to be followed.
 // Far off, where it is seen almost along itself and the steps are long, it runs straighter.
 {float y=6.2831853*l/max(how.w*.62,gale.z*.3),z=how.w*.05-2.5,near=1./(1.+s*s/(z*z*16.));roam+=(vec2(sin(y+a.z*6.+q),cos(y*.83+a.w*6.-q*.8))+.4*near*vec2(sin(y*2.3+b.x*6.),cos(y*2.1+b.y*6.)))*z*(.03+.16*gasAt.z)*mix(.4,1.,near);}
 vec3 p=who.xyz+way*l+across[0]*roam.x+across[1]*roam.y;
 // A wire has no sides to show. It is a line of light, never thinner than the picture can hold.
 if(tone.z>1.5)p+=normalize(cross(way,transpose(craftAxes)*(craftAt+craftAxes*p)))*v*thick;else p+=(across[0]*o.x+across[1]*o.y)*thick;
 return around(p,deep);
}
uniform vec3 ahead; // the way the lens looks
void main(){
 int i=gl_VertexID/${K+1},j=gl_VertexID%${K+1};
 vec2 no,deep;v=float(j)/${K}.*2.-1.;
 uint h=uint(who.w*16777216.);vec4 a=vec4(rnd(h),rnd(h),rnd(h),rnd(h)),b=vec4(rnd(h),rnd(h),rnd(h),rnd(h));kind=vec4(rnd(h),rnd(h),rnd(h),rnd(h));look=tone;
 // No two run quite the same way. But a long one that comes close must keep its lane, or it would sweep across the craft.
 vec3 way=normalize(across[2]+(across[0]*(a.z-.5)+across[1]*(a.w-.5))*min(.10,(how.w*.05-2.5)*1.2/how.y));
 // Only the part of it that has gas in it and lies before the lens is drawn.
 float k=dot(who.xyz,across[2]),z=how.w*.05-2.5,front=dot(fromEye(who.xyz),ahead),turned=dot(craftAxes*way,ahead),spare=16.+2.5*how.x+.4*z;
 vec2 part=vec2(max(-how.w-k,-.5*how.y),min(how.w-k,.5*how.y));
 if(abs(turned)>1.e-3){float e=-(front+spare)/turned;if(turned>0.)part.x=max(part.x,e);else part.y=min(part.y,e);}else if(front<-spare)part.y=part.x;
 // What the gas has thick and thin in .8 s lies close together in a slow wind. A sheet that passes far off shows it as an edge, so it has the mean of it.
 even=vec2(1.-smoothstep(.2,.8,.4*gale.z/max(1.,length(cross(craftAxes*way,fromEye(who.xyz)))-how.x)),0.);for(int n=0;n<8;n++)even.y+=dot(beat[n],vec4(1./32.));
 if(part.y<=part.x||tone.y<=0.){gl_Position=vec4(0.,0.,0.,-1.);tc=vec2(0.);rel=nor=vec3(0.);life=deep_=bend=wide=quick=0.;return;}
 // Its steps are shortest where the stream parts before the craft, and longer in proportion to the distance from there.
 float A=max(2.5,z*.12),B=asinh(how.w/A),nose=.9*length(bulge.xyz*across[2]);vec2 ends=asinh((part+k+nose)/A);
 vec3 t=mix(ends.xxx,ends.yyy,vec3(i-1,i,i+1)/${M}.),s=A*sinh(t)-nose;
 float thick=how.x;if(tone.z>1.5)thick=max(thick,2.5*lens.x*length(fromEye(spot(s.y,0.,a,b,way,0.,no))));look.y*=how.x/thick;wide=thick;quick=min(.05,1.2*gale.w/how.z);
 vec3 p=spot(s.y,v,a,b,way,thick,deep);deep_=deep.x;
 rel=fromEye(p);
 // Slopes over the neighbours in the mesh itself, so that a fold goes dark where the mesh turns away.
 nor=vec3(0.);if(tone.z<1.5)nor=craftAxes*cross(spot(s.z,v,a,b,way,thick,no)-spot(s.x,v,a,b,way,thick,no),spot(s.y,v+${2/K},a,b,way,thick,no)-spot(s.y,v-${2/K},a,b,way,thick,no));
 float l=s.y-k,at=3.*v+b.z*6.+5.655*l/how.z,rise=(b.y-.5)*2.2*v+.78*cos(at);tc=vec2(l/how.z,v);bend=min(.4,.02+abs((b.y-.5)*2.2-2.34*sin(at))/(1.+rise*rise)*${1.1/K});
 // Its own ends, and those of the part that is drawn. Far off, where a long way takes little room in the picture, an end
 // is drawn out over a part of its distance, or it would look cut.
 vec2 tips=smoothstep(vec2(0.),vec2(.65),vec2(t.y-asinh((k-.5*how.y+nose)/A),asinh((k+.5*how.y+nose)/A)-t.y));
 life=(1.-deep.y)*smoothstep(-.5,-.30,l/how.y)*(1.-smoothstep(.10,.5,l/how.y))*tips.x*tips.y*(1.-smoothstep(.62,1.,abs(t.y)/B));
 gl_Position=inView(rel);
}`;
const streamFragment=flightCommon+shared+behind+`
in vec2 tc;in vec3 rel,nor;in float v,life,deep_,bend;flat in vec4 kind,look;flat in float wide,quick;flat in vec2 even;
uniform sampler2D strands;uniform vec4 focus; // distance that is sharp, aperture in metres, gain, how much it hides
uniform vec3 amid; // colour of the light from all sides, red as 1
layout(location=0) out vec4 frag;
void main(){
 float w=1./gl_FragCoord.w,d=length(rel);vec3 n=rel/d;
 float edge=1.-v*v,hot=0.,veil,depth=1.;if(edge*edge*life<.004)discard;
 float room=solidAt()-w;if(room<=0.)discard;
 float D=pow(shiftOf(n),.8),rho=beatAt(dot((rel-craftAt)*craftAxes,across[2])+(kind.w-.5)*gale.z*.3+v*(kind.x-.5)*min(wide*8.,gale.z*.2));rho=mix(rho,even.y,even.x);rho/=.8+.75*rho;
 // Out of focus, a strand is as wide as the lens is open.
 float blur=focus.y*abs(1.-d/focus.x)/wide,tall=look.x;
 // What crosses it does so aslant.
 vec2 uv=vec2(tc.x+kind.y+v*(kind.x-.5)*.6+.03*sin(v*4.+kind.w*6.),kind.z+tc.y*tall);
 if(look.z>1.5){
  float run=textureGrad(strands,vec2(uv.x*.6,kind.y),vec2(max(quick*.6,fwidth(tc.x)*.6),0.),vec2(0.)).r;hot=exp(-v*v*5.);veil=.2*edge;hot*=.10+1.6*run*run;
 }else{
  // A thin sheet shines brightest where it is seen almost edge on. Its fold is as soft as the lens and the pixels make it.
  float face=facing(nor,n,bend),soft=clamp(sqrt(2.*blur+5.*lens.x*d/wide),.24,1.);depth=1.25/(face+.16+blur*.5)*smoothstep(0.,soft,face)*(.8+.85*soft);if(depth*edge*edge*life<.006)discard;
  // What rushes by is smeared along its way, as by the shutter of a camera.
  vec2 gx=dFdx(tc),gy=dFdy(tc);float foot=max(length(vec2(gx.y,gy.y)),blur*.8),along=max(quick,min(length(vec2(gx.x,gy.x)),foot*tall*8.));
  vec2 lx=vec2(along,0.),ly=vec2(0.,max(foot*tall*1.2,along*.25));
  if(look.z>.5){
   // Smeared far along and yet thin across is more than the filter of the card can do, and the threads would run together to a flat film.
   // So the finer ones are longer: a smear covers less of them.
   vec2 long_=vec2(along*.22,0.),fine=vec2(0.,max(foot*tall*6.,along*.026));
   vec4 k=textureGrad(strands,uv*vec2(.22,5.)+vec2(.37,0.),long_,fine);
   float run=smoothstep(.2,.95,textureGrad(strands,vec2(uv.x*.83+kind.x,kind.y),lx*.83,vec2(0.)).a);
   hot=k.r*k.r;veil=.05+.35*k.g*k.g;hot*=2.6*(.3+k.b)*(.25+1.5*run);
  }else{
   // A sheet is a veil with fine threads drawn through it, close together here and few there.
   vec2 long_=vec2(along*.22,0.),fine=vec2(0.,max(foot*tall*9.6,along*.026));
   vec4 k=textureGrad(strands,uv,lx,ly),f=textureGrad(strands,vec2(uv.x*.22+.37,uv.y*8.+kind.x),long_,fine),g=textureGrad(strands,vec2(uv.x*.13+.71,uv.y*27.+kind.y),long_*.6,fine*3.4);
   float threads=(.12+f.r*f.r)*g.r*(.3+1.4*g.g);veil=.012+.06*k.b+.34*k.b*f.g*(.3+1.1*g.r);hot=(2.8*threads+.18*k.r*k.r)*smoothstep(.15,.85,k.a)*(.25+k.b);
  }
  // So close that it would fill the lens, it is only a haze. So far that it is a line in the picture, it is lost in the gas behind it.
  depth*=smoothstep(.4,3.,d/wide)*(1.-smoothstep(.1,.5,foot));
 }
 // The shock stops the gas and heats it, and the light it had from its motion goes.
 float deep=deep_;D=mix(D,1.35,deep*.8);
 float light=(veil+hot)*depth*edge*edge*life*(1.+2.2*deep)*rho*look.y;
 light*=smoothstep(.12,1.6,d)*smoothstep(0.,.35,room)/(1.+blur);
 // Along the wind they would all run together in one point, as straight as beams. There the gas of the disk is seen, and they only as they pass.
 light*=smoothstep(.03,.34,1.-abs(dot(n,craftAxes*across[2])));
 // Between the lens and the craft it must not hide what it surrounds.
 light*=heldBack(n,d)*glazed(rel);
 // It also takes away what shines through it, as threads of gas stand dark before the sun.
 float hides=1.-exp(-light*focus.w);
 // They are the gas that lies all round, so they have its colour: whiter where they are bright, warmer where they are not.
 vec3 c=mix(pow(amid,vec3(1.6-.7*min(hot,1.))),thermal(kelvin(.6)),.6*deep)*light*D*D*D/(1.+.10*D*D*D)*focus.z;
 frag=vec4(min(c,vec3(30.)),hides);
}`;
// ---- The sheath: shocked gas that stands off in front of the shield.
export const RINGS=72,RAYS=192;
const sheathVertex=shared+`
out vec3 rel,nor,unit3;out vec2 on;
// Blunt at its nose, as every shock before a round body, and farther out along the hole in the stream.
float blunt(float x){return 1.29*x*(x+.05)/(x+.11)/(1.+x*x*.028);}
// Where the gas runs along the shield it makes waves, higher the farther out and the rougher the gas.
float swell(float m,float a){float t=gasAt.w,k=m*smoothstep(.02,.35,m)*(.35+1.1*gasAt.z);return k*(.042*sin(a*3.+m*8.-t*4.3)+.030*sin(m*15.-a*5.-t*8.1+1.7)+.018*sin(a*9.+m*27.-t*13.+sin(a*2.+t)));}
vec3 skin(float m,float a){vec3 E=bulge.xyz,w=normalize(across[2]/E),x=normalize(across[0]/E-w*dot(across[0]/E,w)),y=cross(w,x);float s=-1.3+m*m*4.,r=sqrt(blunt(s+1.3))*(1.+swell(m,a));return w*s+(x*cos(a)+y*sin(a))*r;}
void main(){
 int i=gl_VertexID/${RAYS+1},j=gl_VertexID%${RAYS+1};float m=(float(i)+.02)/${RINGS}.,a=float(j)/${RAYS}.*6.2831853;
 vec3 E=bulge.xyz,p=skin(m,a),q=skin(m+.01,a),r=skin(m,a+.03);on=vec2(m,a);unit3=p;
 rel=fromEye(p*E);nor=craftAxes*cross((q-p)*E,(r-p)*E);gl_Position=inView(rel);
}`;
const sheathFragment=flightCommon+shared+behind+`
in vec3 rel,nor,unit3;in vec2 on;
uniform sampler2D strands,gas;uniform vec4 focus,hits[8]; // where clumps struck, and how long ago
uniform vec4 wall; // light of the sheath, holes in it, flicker, how far out it stands again
uniform vec3 amid; // colour of the light from all sides, red as 1
layout(location=0) out vec4 frag;
void main(){
 float w=1./gl_FragCoord.w,d=length(rel);vec3 n=rel/d;
 float room=solidAt()-w;if(room<=0.)discard;
 float face=facing(nor,n,.035),m=on.x,a=on.y*.15915494,own=gasAt.w;
 // Gas that has come through the front runs outward along the shield. Where it strikes the shield it wells up in
 // clouds, and only on its way out it is drawn into fibres.
 float run=m*1.3-own*1.1,pole=smoothstep(.10,.46,m),f=fract(own*.8),g=fract(own*.8+.5);vec2 P=m*vec2(cos(on.y),sin(on.y));
 float well=mix(texture(gas,P*2.6/(1.+1.6*f)+vec2(.31,.73)*floor(own*.8),2.5).r,texture(gas,P*2.6/(1.+1.6*g)+vec2(.57,.19)*floor(own*.8+.5),2.5).r,abs(f*2.-1.));
 // They wave, but never so far that they turn back and close into rings.
 float drift=a+.024*sin(on.y*3.+m*4.-own*.9)+.011*sin(on.y*7.-m*9.+own*1.7);
 vec4 k=texture(strands,vec2(run*.16,drift)),k2=texture(strands,vec2(run*.34+.3,drift*2.+.4));
 float fog=mix(well,.55*texture(gas,vec2(m*.30-own*.25,drift*9.),2.5).r+.45*texture(gas,vec2(m*.45-own*.38+.4,drift*14.),2.).r,pole),patch_=smoothstep(.25,.75,texture(gas,vec2(m*.25-own*.22,drift*5.+.6),2.5).r),fibre=(k.r*k.r*k.b+.5*k2.r*k2.r)*pole*(.25+1.5*patch_);
 // It is brightest where the gas is stopped head on, before the nose, and its edge is soft: a bright line there would make a soap bubble of it. Farther out the
 // front stands aslant and heats little. There it is threads, torn, and two lengths behind the craft nothing is left.
 // Towards the line where it turns away from the eye it fades over a good third of its width, more in one place than in the next: seen from behind it
 // was a disc with a clean round edge, like a spot of light in a lens. And it is no whiter than the gas it is made of: a cold white over gold is lilac.
 float square_=abs(dot(normalize(nor),craftAxes*across[2])),fades=smoothstep(.03,.42,(1.-sqrt(max(0.,1.-face*face)))*(.55+1.1*fog)),thin=fades/(face+.09),skin_=pow(.3/(face+.3),1.5)*fades;
 float torn=mix(1.,smoothstep(.30,.72,.6*k.b+.55*texture(gas,vec2(m*.6-own*.5,drift*3.+.2),2.).r)*(.25+2.6*fibre),smoothstep(.16,.42,m));
 float light=square_*square_*square_*(skin_*(1.3+1.3*fog)+.05*(.4+fog)*fades)*torn+1.6*fibre*skin_*square_*torn;
 light*=1.-smoothstep(.45,.80,m);
 // Clumps ring the shield where they strike it.
 for(int i=0;i<8;i++)if(hits[i].w>=0.){float o=hits[i].w,r=length(unit3-hits[i].xyz);light+=(exp(-pow((r-o*3.4)/(.03+.05*fog),2.))*1.6*exp(-r*2.2)+exp(-r*r*20.)*3.*exp(-o*20.))*exp(-o*6.)*thin*step(0.,o);}
 // As the shield fails it opens where it is weakest, and the edges of the holes burn.
 float weak=.8*textureLod(gas,vec2(a,m*.42-own*.13),3.5).g+.2*textureLod(gas,vec2(a*3.,m*1.3-own*.4),2.5).r,open=weak-wall.y*(.75+.5*m)+(.16*k.r+.10*k2.r-.05)*pole*smoothstep(.02,.12,wall.y);
 light*=smoothstep(-.01,.06,open);float rim=wall.y>.02?smoothstep(-.015,.01,open)*exp(-max(0.,open)*16.)*(.06+1.5*patch_*patch_*(.3+fibre)+1.1*fog*fog)*1.6*thin*exp(-m*m*5.):0.,burn=rim;
 float grown=wall.w+(weak-.5)*.5*wall.w;light*=1.-smoothstep(grown-.14,grown,m);rim+=exp(-pow((m-grown+.07)/.04,2.))*.9*thin*(.2+1.3*fibre+fog)*exp(-m*1.4);light+=rim;
 float rim_=burn/max(light,1.e-5);
 // The denser the gas, the brighter, until the layer hides its own depth.
 float full_=wall.x*beatAt(-10.)/max(gasAt.x,1.e-4);full_/=1.+full_*.35;
 light*=smoothstep(0.,.6,room)*smoothstep(.3,2.5,d);
 light*=mix(1.,.34,smoothstep(6.,12.,length(craftAt))*(1.-smoothstep(.72,1.02,d/length(craftAt))));
 float hides=1.-exp(-light*min(1.,full_*2.)*focus.w*.6);light*=full_*wall.z*focus.z;
 // White where it is hottest, before the nose, and the colour of the gas all round where it has cooled. The edges of holes burn in rose.
 float cool=m+.10*(fog-.5)-.12*k.r;vec3 c=mix(vec3(1.06,.94,.84),pow(amid,vec3(.6)),smoothstep(.02,.20,cool));c=mix(c,pow(amid,vec3(1.2)),smoothstep(.18,.60,cool));c=mix(c,vec3(1.14,.80,.84),.8*rim_);
 frag=vec4(min(c*light,vec3(30.)),hides);
}`;
// ---- What flies off: sparks, drops, splinters and the flash they come from. One burst is one entry
// in a list, and each of its sparks finds its own way from the burst's age.
export const EACH=60;
const sparkVertex=`
layout(location=0) in vec4 from; // place, age in own seconds
layout(location=1) in vec4 way;  // which way is out, force
layout(location=2) in vec4 sort; // kind, seed and before the point its age in 2 ms of the player's, how far the place stretches, how many of the sparks
layout(location=3) in vec4 lie;  // the line along which it tore, speed of the wind that takes it
`+shared+outside+`
uniform vec4 lap,focus; // own seconds in this picture, brightness
uniform vec3 camX,camY;
out vec2 on;flat out vec4 look;flat out vec2 odd,shape;out float reach_; // shape: half its run in units of its width, how far out of focus
vec3 fly(vec3 x,vec3 v,float T,float t){float k=T*(1.-exp(-t/T));return outside(racked(x+v*k+across[2]*lie.w*(t-k),t));}
float heatOf(float T){return exp(22135.*(1./3000.-1./T));}
void main(){
 int n=gl_InstanceID%${EACH},k=int(sort.x+.5);uint h=stir(uint(fract(sort.y)*4096.)*4096u+uint(n)*7919u);
 float a=rnd(h),b=rnd(h),c=rnd(h),d=rnd(h),e=rnd(h),i=rnd(h),F=way.w,t=from.w;
 vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;on=q;odd=vec2(a,b);shape=vec2(0.);gl_Position=vec4(2.,2.,2.,1.);look=vec4(0.);reach_=1.;
 vec3 N=way.xyz,X=normalize(abs(N.y)<.8?cross(N,vec3(0.,1.,0.)):cross(N,vec3(1.,0.,0.))),Y=cross(N,X);
 if(n==0){
  // The flash: vapour, white hot for a hundredth of a second.
  bool flare=k==4;float life=flare?.055:.008*(.7+.6*F);t=floor(sort.y)*.002;if(t>life*(flare?4.5:3.)||k==2||k==3)return;
  float R=flare?sort.z*(.6+.7*t/(t+.1)):.05*sqrt(F),T=flare?11000./sqrt(1.+t*2.2):10500./sqrt(1.+t*60.);
  vec3 p=fromEye(from.xyz+(flare?vec3(0.):N*R*.4));
  reach_=length(p);R=max(R,1.3*lens.x*reach_);p+=(camX*q.x+camY*q.y)*R*3.5;
  look=vec4(thermal(T)*60.*pow(F,.4)*exp(-t/life),1.);gl_Position=inView(p);return;
 }
 if(k==4||float(n)>sort.w*${EACH}.)return;
 bool crumb=k==1&&n%7==0;
 float late=k==1?.09*a*a:.025*a,life=k==0?.10+.55*b*b*F:k==1?.25+1.3*b*b:k==2?.7+.9*b:.5+1.4*b;t-=late;if(t<0.||t>life)return;
 float ang=6.2831853*c,up=k==3?.6:.18+.75*d*d;
 vec3 v=N*up+(X*cos(ang)+Y*sin(ang))*(.25+.9*e);
 v*=k==0?(7.+95.*pow(i,3.))*sqrt(F):k==1?(4.+46.*pow(i,2.5))*sqrt(F):k==2?.6+1.4*i:2.+16.*i*i;
 vec3 x=from.xyz+lie.xyz*(2.*a-1.)*sort.z+(X*(d-.5)+Y*(e-.5))*.16*sort.z;
 float size=k==0?.0016+.0045*pow(a,4.):k==1?(crumb?.006+.018*a*a:.002+.006*pow(a,4.)):k==2?.004+.009*a*a:.006+.02*a*a,T=k==2||crumb?.5+.9*a:k==3?.6+1.2*a:.16+1.5*a*a;
 vec3 p1=fly(x,v,T,t),p0=fly(x,v,T,max(0.,min(t-lap.x*(crumb?.35:1.)-.002,t*(.98-.16*b*d))));
 vec3 A=fromEye(p0),B=fromEye(p1),m=.5*(A+B),l=B-A;float far=length(m),px=lens.x*far,sharp=max(size,.62*px),wide=sharp+focus.y*abs(1.-far/focus.x),run=length(l);reach_=far;
 vec3 side=normalize(cross(run>1.e-4?l:craftAxes[0],m)),fore=normalize(cross(m,side));
 vec3 p=mix(A,B,q.y*.5+.5)+side*q.x*wide*1.8+fore*sign(dot(fore,l))*q.y*wide*1.8;
 shape=vec2(abs(dot(l,fore))*.5/wide,smoothstep(.25,.8,1.-sharp/wide));on=vec2(q.x*1.8,q.y*(shape.x+1.8));
 // Metal cools by what it shines, so fast at first and ever slower. What it covers of a pixel dims it, and so does the way it runs meanwhile.
 float K=mix(2350.,4050.,e)*pow(1.+t*(k==2||crumb?2.2:7.+16.*d),-.3333),light=heatOf(K)*size/sharp*size*2.2/(size*2.2+run);
 vec3 tone=thermal(K)*min(light*(300.+5200.*pow(odd.y,5.)),heatOf(K)*3.6)*lap.y;
 if(crumb)tone*=.35+.65*abs(sin(t*(20.+60.*b)+a*9.));
 if(k==3){float s=pow(abs(sin(t*(9.+40.*b)+a*9.)),24.);tone=vec3(1.,.86,.66)*(.04+3.2*s)*lap.y*min(1.,size/sharp*2.);}
 // Out of focus the same light covers more of the picture, and a drop that runs meanwhile gives it to its whole way.
 tone*=sharp/wide*(sharp*2.2+run)/(wide*2.2+run)*mix(1.,min(1.,sharp*5./(sharp*2.2+run)),shape.y);
 look=vec4(tone*(1.-smoothstep(.72,1.,t/life)),0.);gl_Position=inView(p);
}`;
const sparkFragment=flightCommon+behind+`
in vec2 on;flat in vec4 look;flat in vec2 odd,shape;in float reach_;uniform sampler2D gas;
layout(location=0) out vec4 frag;
void main(){
 float room=solidAt()-1./gl_FragCoord.w,r=length(on),near=smoothstep(.15,.9,reach_);
 if(look.w<.5){
  // Sharp it is a line of light that thins out to its ends. Out of focus every point of it is a round disc, and a place
  // on the film is lit for as long as the disc covers it. A grain slows down on its way, so it shines longest where it is
  // last, and it does not burn evenly.
  if(room<-.02)discard;float y=abs(on.y),L=max(shape.x,.12),e=length(vec2(on.x,max(0.,y-shape.x))),c=sqrt(max(0.,1.-on.x*on.x)),long_=clamp(shape.x*.25-.1,0.,1.);
  float line=exp(-e*e*1.05)*(1.-smoothstep(1.2,1.8,e))*(1.-long_*smoothstep(.6,1.,y/(shape.x+1.8))),disc=max(0.,min(L,y+c)-max(-L,y-c))/(2.*min(1.,L)),go=on.y/(shape.x+1.8)*.5+.5;
  frag=vec4(min(look.rgb*mix(line,disc*(.2+.8*c*c),shape.y)*mix(1.,(.10+1.1*go*go)*(.35+1.4*textureLod(gas,vec2(go*.17+odd.x*7.,odd.y*5.),0.).r),long_)*near,vec3(60.)),0.);return;
 }
 // Vapour has no edge. It thins out, and is torn where it does.
 if(r>1.)discard;float n=textureLod(gas,on*.06+odd,1.).r,w=r*r*9.;
 n=mix(1.,n*1.7,smoothstep(.1,.5,r));
 frag=vec4(look.rgb*(exp(-w*4.)+.10*n*n*exp(-w*.7)+.035*n/(1.+w*2.))*(1.-smoothstep(.45,1.,r))*smoothstep(-.25,.35,room)*near,0.);
}`;
// ---- Arcs. Each is a channel between two places on the hull or out into the gas, with branches.
// It strikes several times along almost the same way, and every stroke bends it anew.
export const TWIGS=5,JOINTS=72;
const arcVertex=`
layout(location=0) in vec4 from; // one end, age
layout(location=1) in vec4 to;   // the other end, life
layout(location=2) in vec4 sort; // which way it bows out, force
layout(location=3) in vec4 odd;  // seed, how far it bows, ragged, width: below 0 if its far end is lost in the gas
`+shared+outside+`
uniform vec4 lap;
out vec2 on;flat out vec4 look;out float reach_;flat out float core;out float end_;
float hash1(float n){return fract(sin(n*12.9898+4.1414)*43758.5453);}
float wave(float x,float s){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(hash1(i+s*57.),hash1(i+1.+s*57.),f)-.5;}
// Every scale strays by the same part of its own length. Slow bends drift, fine ones jump with every stroke.
vec3 stray(float m,float s,float stroke,float least,float l){
 vec3 o=vec3(0.);
 for(int i=0;i<6&&l>least;i++){float y=m/l,z=i<2?s+from.w*2.5*float(i+1):s+stroke*7.1+float(i);o+=l*vec3(wave(y+z,s),wave(y+z+31.,s+3.),wave(y+z+67.,s+5.));l*=.47;}
 return o*.29*odd.z;
}
void main(){
 int n=gl_InstanceID%${TWIGS},i=gl_VertexID>>1;float q=float(gl_VertexID&1);if(i>${JOINTS}){i=${2*JOINTS+1}-i;q=-q;}float x=float(i)/${JOINTS}.,t=from.w,life=to.w,s=odd.x*97.;
 gl_Position=vec4(2.,2.,2.,1.);on=vec2(q,x);look=vec4(0.);reach_=1.;core=0.;end_=1.;
 float thick=abs(odd.w),stroke=floor(t*36.),flick=hash1(stroke+s),phase=fract(t*36.),branch=floor(t*18.);
 if(t<0.||t>life||n>0&&hash1(s+float(n)*13.+branch)>.5)return;
 vec3 A=from.xyz,D=to.xyz-A;float L=length(D);vec3 d=D/max(L,1.e-3);
 // A twig leaves the channel somewhere, at a sharp angle onward, and dies out.
 float start=n==0?0.:.06+.82*(float(n-1)+hash1(s+float(n)*3.+branch))/${TWIGS-1}.,part=n==0?0.:L*(.08+.34*pow(hash1(s+float(n)*7.),2.));
 vec3 away=normalize(d+sort.xyz*(hash1(s+float(n)*5.+branch)-.15)*1.1+(vec3(hash1(s+float(n)*17.),hash1(s+float(n)*19.),hash1(s+float(n)*23.))-.5)*1.3);
 vec3 e,e0,e1;float span=0.,least=lens.x*length(fromEye(.5*(from.xyz+to.xyz)))*7.;if(n>0&&part<least*2.5)return;
 // The way across it comes from as far before to as far behind as it is wide, or it would fold over itself in every small bend.
 for(int k=0;k<3;k++){
  float z=clamp(x+(k==0?0.:k==1?-span:span),0.,1.),y=n==0?z:start,h=min(1.,min(y,1.-y)*L*2.2);
  vec3 p=A+D*y+sort.xyz*odd.y*4.*y*(1.-y)+stray(y*L,s,stroke,least,1.7)*max(h,0.);
  if(n>0){float o=s+float(n)*11.,l=min(1.7,part*.45);p+=away*z*part+stray(z*part+5.,o,stroke,least*.6,l)-stray(5.,o,stroke,least*.6,l);}
  p=fromEye(outside(p));if(k==0){e=p;span=1.3*max(.15*thick,8.*lens.x*length(e))/max(n==0?L:part,1.e-3);}else if(k==1)e0=p;else e1=p;
 }
 float far=length(e),px=lens.x*far,glow=max(.15*thick,8.*px),thin=max(.006*thick*(n==0?1.:.6),.62*px);reach_=far;core=thin/glow;
 e+=normalize(cross(e1-e0+vec3(1.e-5),e))*q*glow;
 float power=(.30+.95*flick)*(.35+.65*exp(-phase*2.6))*(1.-smoothstep(.5,1.,t/life))*smoothstep(0.,.006,t);
 // It burns brightest where it stands on the metal.
 end_=n>0?pow(max(0.,1.-x),2.2):odd.w<0.?(1.+1.2*exp(-x*L*14.))*pow(max(0.,1.-x),.6):1.+1.2*exp(-min(x,1.-x)*L*14.);
 look=vec4(vec3(.62,.74,1.),power*sort.w*lap.y*(n==0?1.:.16)*min(1.,.010*thick/thin));gl_Position=inView(e);
}`;
const arcFragment=flightCommon+behind+`
in vec2 on;flat in vec4 look;in float reach_,end_;flat in float core;
layout(location=0) out vec4 frag;
void main(){
 float room=solidAt()-1./gl_FragCoord.w;if(room<-.05)discard;
 float r=abs(on.x),c=r/core;
 // White where the current runs, and violet blue where the gas around it glows.
 vec3 light=look.rgb*(85.*exp(-c*c*1.6)+9.*exp(-c*1.1))+vec3(.26,.40,1.)*(2.2/(1.+c*c*.5)+.10*exp(-r*r*6.))*(1.-r)*(1.-r);
 frag=vec4(min(light*look.w*end_,vec3(80.))*smoothstep(-.05,.02,room)*smoothstep(.15,1.,reach_),0.);
}`;
// ---- Trails: what burns, leaks or is thrown out, taken along by the wind. A ribbon that faces the lens,
// with its fire and its smoke eaten into it.
export const LINKS=64;
const trailVertexP=`
layout(location=0) in vec4 from; // place, half width at its start
layout(location=1) in vec4 way;  // speed it leaves with, seconds until it is gone
layout(location=2) in vec4 sort; // kelvin, light, smoke, seed
layout(location=3) in vec4 more; // speed of the wind that takes it, how fast it does, spread, flutter
layout(location=4) in vec4 fed;  // seconds since it began and since it ended, share of the exhaust's own colours, strands across it
`+shared+outside+`
out vec2 on;out vec3 rel;flat out vec4 look,odd;out float wide_,whole,age;flat out float blue;
vec3 lead(float t){float T=more.y,k=T*(1.-exp(-t/T));return racked(from.xyz+way.xyz*k+across[2]*more.x*(t-k),t);}
// Every parcel of it keeps the bend it got when it left, and the bend grows as it goes.
vec3 path(float t){
 float w=sort.w*61.,a=6.2831853*(gasAt.w-t)/way.w,f=more.w*(.25*from.w+more.z*2.2*pow(length(across[2]*more.x*t+way.xyz*more.y),.8))*smoothstep(0.,.5,t/way.w);
 return outside(lead(t)+(across[0]*(sin(a*1.7+w)+.45*sin(a*4.1+w*1.7))+across[1]*(cos(a*1.4+w*2.1)+.45*sin(a*3.6-w)))*f);
}
float when(float y){y=clamp(y,0.,1.);return mix(clamp(fed.y,0.,way.w),clamp(fed.x,0.,way.w),fed.y>0.?y:y*sqrt(y));}
void main(){
 int i=gl_VertexID>>1;float q=float(gl_VertexID&1)*2.-1.,y=float(i)/${LINKS}.,t=when(y),x=t/way.w;
 whole=(fed.y>0.?smoothstep(0.,.3,y):1.)*(fed.x<way.w?1.-smoothstep(.6,1.,y):1.)*(fed.z>1.5?smoothstep(0.,.16,x)*(1.-smoothstep(.55,1.,x)):1.);blue=fed.z>2.5?-1.:fed.z>1.5?0.:fed.z;
 // What the tide draws out it presses together as well, and the way it is drawn is none on which the gas could spread.
 vec3 p=path(t);float pulled=rack.w*t,slim=pulled<.02?1.:max(.1,cos(min(pulled*.7071,1.45))),flown=more.y*(1.-exp(-t/more.y)),gone=length(p-from.xyz);
 gone=mix(gone,min(gone,length(way.xyz*flown+across[2]*more.x*(t-flown))),smoothstep(.02,.4,pulled));whole*=mix(.4,1.,slim);
 float wide=(from.w*(.45+.55*min(1.,gone/(from.w*2.5)))+more.z*pow(gone,.8))*slim;
 whole*=mix(1.,smoothstep(0.,5.*wide,length(p-from.xyz)),smoothstep(.3,1.2,rack.w*min(fed.x,way.w)));
 rel=fromEye(p);vec3 e0=fromEye(path(when(y-${2/LINKS}))),e1=fromEye(path(when(y+${2/LINKS})));float d=length(rel);
 wide=max(wide,1.5*lens.x*d);wide_=wide;age=t;
 // Seen along itself it turns on the spot, in bends that are narrower than it is wide. There a ribbon would only fold.
 vec3 n=rel/d,s0=n-normalize(e0),s1=normalize(e1)-n;float l0=length(s0),l1=length(s1);
 if(l0*l1>1.e-13)whole*=smoothstep(.6,2.2,.5*(l0+l1)*d/(max(acos(clamp(dot(s0,s1)/(l0*l1),-1.,1.)),1.e-3)*wide));
 rel+=normalize(cross(e1-e0+vec3(1.e-5),rel))*q*wide;on=vec2(q,x);look=sort;odd=vec4(more.x,from.w,way.w,fed.w);gl_Position=inView(rel);
}`;
const trailFragmentP=flightCommon+shared+behind+`
in vec2 on;in vec3 rel;flat in vec4 look,odd;in float wide_,whole,age;flat in float blue;
uniform sampler2D strands,gas;uniform vec4 focus;
layout(location=0) out vec4 frag;
void main(){
 float d=length(rel),room=solidAt()-1./gl_FragCoord.w;if(room<-.05)discard;
 // What is seen of it runs along with the gas. One picture of the strands is as long as the gas gets in a seventh of a second.
 float x=on.y,s=(age-gasAt.w)*7.+look.w*13.,tall=odd.w*.035;
 // Close to the lens it is out of focus, and its fibres melt into one another. They also do so with age, as heat spreads.
 float melt=min(1.,focus.y*abs(1.-d/focus.x)/wide_+.42*x*x);vec2 gx=vec2(dFdx(s),0.),gy=vec2(dFdy(s),max(length(vec2(dFdx(on.x),dFdy(on.x))),melt)*tall);
 vec4 k=textureGrad(strands,vec2(s,look.w*7.+on.x*tall*(1.+x)),gx,gy),k2=textureGrad(strands,vec2(s*.41+.37,look.w*3.+on.x*tall*.45),gx*.41,gy*.45);
 float n=texture(gas,vec2(s*.33,on.x*.16+look.w*5.)).r,hot=k.r*k.r*(.35+1.3*k.b)+.5*k2.r*k2.r,edge=1.-on.x*on.x;
 // Fibres of fire in a haze of vapour. Toward its end it frays: only where it was dense something is left.
 float r=abs(on.x)*(1.25-.7*(n-.4)-.35*k2.a),core=exp(-r*r*5.),haze=exp(-r*r*2.4)*edge,frayed=smoothstep(x*.95-.25,x*.8+.25,.35*k2.a+.45*n+.35*k.g+.18);
 float fire=(core*(.30+1.5*hot)+haze*(.16+.9*hot))*edge*frayed,T=max(1300.,look.x*(1.-.55*sqrt(x))*(.86+.24*hot+.10*core));
 vec3 c=thermal(T)*exp(22135.*(1./3000.-1./T)*.42);
 // The exhaust has its own colours. The gas that the shield has torn apart gives back what it took, in the rose of hydrogen.
 c=(blue<0.?mix(c,vec3(.80,.34,.32),.55):mix(c,mix(vec3(.34,.62,1.7),vec3(1.15,.58,.50),smoothstep(0.,.35,x)),blue))*look.y*fire*exp(-x*2.2)*mix(1.,min(1.,odd.y*1.6/wide_),.75);
 float smoke=look.z*haze*frayed*smoothstep(.02,.25,x)*(1.-smoothstep(.45,1.,x));
 float soft=smoothstep(-.03,.35*min(1.,wide_),room)*smoothstep(.25,1.9,d)*whole,far=length(craftAt);
 // Between the lens and the craft it must not hide it.
 soft*=mix(1.,.30,smoothstep(6.,12.,far)*(1.-smoothstep(.55,.95,d/far)))*glazed(rel);
 // Smoke hides what is behind it and is lit by the fire it comes from. Dense fire hides a part of it too.
 frag=vec4(min(c+thermal(1900.)*smoke*.06*look.y,vec3(40.)),1.-(1.-smoke)*exp(-min(look.y,1.)*fire*exp(-x*1.5)*focus.w))*soft;
}`;
// ---- Bundles of glowing threads along a curve: magnetic ropes, what the tide draws out, and the last
// threads that hold a torn piece.
export const THREADS=22,STEPS=140;
const lineVertex=shared+outside+`
layout(location=0) in vec4 a0; // where it begins, how thick it is there
layout(location=1) in vec4 a1; // where it leaves for, thickness in the middle
layout(location=2) in vec4 a2; // where it comes from at its end, thickness there
layout(location=3) in vec4 a3; // where it ends, turns of the threads around it
layout(location=4) in vec4 a4; // kelvin, light, seed, half width of a thread
layout(location=5) in vec4 a5; // a wave of fire that runs from its middle to both ends: how far, strength; how far it is torn; metres in one picture of it
// Its third number below 0 means drops that the tide draws out, -1 minus how far that has got. Its first is then the place of the craft along it.
uniform vec4 focus;
out vec2 on;out vec3 rel;flat out vec4 look;flat out vec4 fire;out float along,isle;flat out float lot,wide_;
vec3 curve(float u){float o=1.-u;return a0.xyz*o*o*o+a1.xyz*3.*o*o*u+a2.xyz*3.*o*u*u+a3.xyz*u*u*u;}
vec3 run(float u){float o=1.-u;return (a1.xyz-a0.xyz)*o*o+(a2.xyz-a1.xyz)*2.*o*u+(a3.xyz-a2.xyz)*u*u;}
// How sharply it bends, and to which side.
vec3 bow(float u){vec3 r=run(u),k=2.*((a2.xyz-2.*a1.xyz+a0.xyz)*(1.-u)+(a3.xyz-2.*a2.xyz+a1.xyz)*u);float l=max(dot(r,r),1.e-6);return (k-r*dot(k,r)/l)/(3.*l);}
// The sheet of current between two ropes falls apart into islands: few, uneven, and each a closed bundle of its own.
float island(float u,float s){float x=u*6.3+.55*sin(u*8.+s*40.)+.3*sin(u*19.+s*70.),f=fract(x),g=fract(sin(floor(x)*12.9898+s*78.)*43758.5453);return sin(f*3.14159265)*(.35+.65*g);}
void main(){
 int n=gl_InstanceID%${THREADS},i=gl_VertexID>>1;float q=float(gl_VertexID&1)*2.-1.,u;
 // Half of its steps are even along it and half are even to the eye, so that they stay short where it passes the lens.
 {vec3 l=a3.xyz-a0.xyz,o=-(craftAt*craftAxes)-a0.xyz;float L=max(dot(l,l),1.e-6),m=clamp(dot(o,l)/L,0.,1.),h=max(.004,length(o-l*m)/sqrt(L)),s=atan(m/h),t=s+atan((1.-m)/h),x=0.,y=1.;
  for(int k=0;k<11;k++){u=.5*(x+y);if(.5*u+.5*(atan((u-m)/h)+s)/t<float(i)/${STEPS}.)x=u;else y=u;}}
 uint h=stir(uint(a4.z*16777216.)+uint(n)*6151u);float a=rnd(h),b=rnd(h),c=rnd(h),d=rnd(h);
 // The first few are the glow between the threads.
 bool veil=n<4&&a5.w>0.;vec3 chord=a3.xyz-a0.xyz,B=cross(chord,a1.xyz-a0.xyz);if(dot(B,B)<1.e-4*dot(chord,chord))B=cross(chord,abs(chord.y)<abs(chord.x)?vec3(0.,1.,0.):vec3(1.,0.,0.));B=normalize(B);
 vec3 e[3];float R=0.;
 for(int k=0;k<3;k++){
  float x=clamp(u+float(1-k)*.004,0.,1.),o=1.-x;R=a0.w*o*o+a1.w*2.*o*x+a2.w*x*x;
  vec3 T=normalize(run(clamp(x,.001,.999))+chord*1.e-4),N=normalize(cross(B,T)),M=cross(T,N);
  if(a5.z>0.&&a5.w>0.)R*=mix(1.,.10+1.9*island(x,a4.z),a5.z);
  float loose=a5.z<0.?mix(.17,.03,-1.-a5.z):a5.w<0.?.05:1.,turn=6.2831853*(a+a3.w*(x-.127*sin(6.2831853*x))*(1.2-.5*b))+loose*(gasAt.w*(.25+.35*b)+.5*sin(x*(5.+7.*c)+d*6.+gasAt.w*.7)),far=veil?.25*b:sqrt(b)*(.75+.25*loose*sin(x*(4.+9.*d)+a*6.-gasAt.w*.9));
  // On the inner side of a bend they are pressed together, but none gets beyond its centre.
  vec3 o_=(N*cos(turn)+M*sin(turn))*far*R,W=bow(x);float w=dot(W,W),m=dot(o_,W);if(m>0.&&w>1.e-14)o_-=W*(m*m/(1.+m)/w);
  e[k]=fromEye(outside(curve(x)+o_));
 }
 float D=length(e[1]),own=veil?R*(.6+.5*c):a4.w*(.35+1.6*d*d),soft=focus.y*abs(1.-D/focus.x),wide=max(own+soft,1.15*lens.x*D);
 rel=e[1]+normalize(cross(e[0]-e[2]+vec3(1.e-6),e[1]))*q*wide*(veil?1.:1.7);
 isle=a5.z>0.&&a5.w>0.?island(u,a4.z):0.;on=vec2(q,u);look=vec4(a4.x*(veil?.66+.2*b:.62+.9*b*b),a4.y*(veil?.045:(.10+2.1*c*c*c*c)*min(1.,own/wide*1.3)),a+7.*b,veil?1.:0.);fire=a5;along=u*length(chord)/abs(a5.w);lot=d;wide_=wide;
 gl_Position=inView(rel);
}`;
const lineFragment=flightCommon+shared+behind+`
in vec2 on;in vec3 rel;flat in vec4 look;flat in vec4 fire;in float along,isle;flat in float lot,wide_;uniform sampler2D strands;uniform vec4 focus;
layout(location=0) out vec4 frag;
void main(){
 float d=length(rel),room=solidAt()-1./gl_FragCoord.w;if(room<=0.)discard;
 float u=on.y,v=on.x,s=along+look.z*3.,own=gasAt.w,wave=fire.y*exp(-pow((abs(u-.5)-fire.x)*13.,2.)),D=min(1.75,pow(shiftOf(rel/d),.6)),light,T=look.x*D;
 vec4 k=texture(strands,look.w>.5?vec2(s*.7-own*.04,look.z+v*.07):vec2(s-own*.05,look.z));
 // It comes out of the gas and is lost in it again.
 float ends=smoothstep(0.,.40,min(u,1.-u)+.16*k.g-.06)*smoothstep(0.,.10,min(u,1.-u));
 if(ends<.004)discard;
 if(look.w>.5)light=(1.-v*v)*(1.-v*v)*(.16+.5*k.g+2.8*k.r*k.r);
 else light=exp(-v*v*4.)*(.22+.9*k.a*k.a+1.5*k.b*k.b);
 // No drop is a line from end to end. Each has a head that runs ahead, away from the craft, and a tail that lags behind.
 if(fire.z<0.){float drops=0.;for(int k=0;k<2;k++){float h=fract(look.z*(3.71+5.13*float(k))+lot),c=.06+.88*fract(look.z*(9.13+2.77*float(k))),w=.025+.20*h*h,x=(u-c)/w*(2.*c-1.<fire.x?-1.:1.),r=smoothstep(-1.,.75,x);drops+=r*r*(1.-smoothstep(.82,1.,x))*(.35+1.65*smoothstep(.35,.85,x));}light*=drops;ends=1.;}
 // Drawn out too far, a thread parts into beads, and a sheet of current into islands.
 if(fire.z>0.&&fire.w>0.)light*=mix(1.,(look.w>.5?7.:2.4)*isle*isle,fire.z);
 else if(fire.z>0.){float bead=texture(strands,vec2(s*1.7,look.z*5.)).a*.6+.4*sin(s*31.+lot*50.+2.6*sin(s*9.7+lot*23.)+1.3*sin(s*23.+lot*71.));light*=mix(smoothstep(fire.z-.25,fire.z+.05,bead+.2)*(1.+1.5*fire.z),1.-.5*fire.z,smoothstep(.10,.45,wide_/(abs(fire.w)*.157)));}
 light=light*(1.+wave*3.)+wave*.5*(1.-v*v);T*=1.+.5*wave;
 // The current that heats a rope is strongest where it presses against the other. Hydrogen glows between its threads.
 vec3 tone=thermal(T)*vec3(1.,.93,.86);if(fire.w>0.){light*=.25+.75*exp(-pow((u-.5)*3.4,2.));if(look.w>.5)tone=mix(tone,vec3(1.15,.52,.60),.6);}
 light*=look.y*ends*glazed(rel)*(fire.z<0.?smoothstep(2.,9.,d):smoothstep(.4,2.5,d))*smoothstep(0.,wide_+.02,room);
 frag=vec4(min(tone*light*D*D*focus.z,vec3(30.)),fire.w>0.?1.-exp(-light*focus.w*1.5):0.);
}`;
// ---- The light of arcs and flashes on the hull, from the depth of the picture alone.
const lampFragment=flightCommon+behind+`
in vec2 uv;uniform sampler2D done;uniform vec4 lamps[16]; // place from the eye, reach; colour
layout(location=0) out vec4 frag;
vec3 spot(ivec2 i,ivec2 z,out float w){w=reachOf(texelFetch(solid,clamp(i,ivec2(0),z-1),0).r);return sight((vec2(i)+.5)/vec2(z))*w;}
void main(){
 ivec2 z=textureSize(solid,0),i=ivec2(uv*vec2(z));float w,a,b,c,d;vec3 p=spot(i,z,w);if(w>45.)discard;
 vec3 l=spot(i-ivec2(1,0),z,a),r=spot(i+ivec2(1,0),z,b),u=spot(i+ivec2(0,1),z,c),n=spot(i-ivec2(0,1),z,d);
 vec3 x=abs(a-w)<abs(b-w)?p-l:r-p,y=abs(c-w)<abs(d-w)?u-p:p-n,N=cross(x,y),V=normalize(p);N*=(dot(N,p)>0.?-1.:1.)/max(length(N),1.e-9);
 vec3 sum=vec3(0.);
 // Where depth does not lie in a plane an edge runs through, and its slope says nothing.
 float torn=smoothstep(.0003,.0022,max(abs(w/a+w/b-2.),abs(w/c+w/d-2.)));N=normalize(mix(N,-V,torn));
 for(int k=0;k<8;k++){vec4 q=lamps[k];if(q.w<=0.)continue;vec3 o=q.xyz-p;float m=dot(o,o),e=inversesqrt(m+1.e-4),f=dot(N,o)*e;vec3 H=normalize(o*e-V);
  sum+=lamps[k+8].rgb*(sat(f*.88+.12)+pow(sat(dot(N,H)),36.)*.9*step(0.,f)*(1.-torn))/(q.w+m)*exp(-m*.02);}
 // How much of it the metal gives back shows in how it looks by the light it has already.
 vec3 paint=textureLod(done,uv,0.).rgb;paint=paint/(dot(paint,vec3(.3,.5,.2))+.30)*.42+.025;
 frag=vec4(min(sum*paint*smoothstep(.3,1.4,w),vec3(20.)),0.);
}`;
export const jobs=()=>({gasStream:meshJob(streamVertex,streamFragment),gasSheath:meshJob(sheathVertex,sheathFragment),gasSpark:meshJob(sparkVertex,sparkFragment),gasArc:meshJob(arcVertex,arcFragment),gasTrail:meshJob(trailVertexP,trailFragmentP),gasLine:meshJob(lineVertex,lineFragment),gasLamp:meshProgram(flatHead,flightHead+lampFragment)});

// What a craft leaves in the water: how its track is drawn into maps around the lens, how these are read, and the spray above it.
import {ANSWER} from './push.js';

export const NEARBY={cells:512,size:[.5,2,8],mid:8}; // metres to a cell of each map; their middle moves in steps of so many metres
const n=ANSWER.n,far=ANSWER.far.toFixed(1),long=ANSWER.long.toFixed(1);
const answerText=`
uniform sampler2D answer;
// x: width of the push, y: seconds since. r strip and g round after a blow, b and a after a hump.
vec4 say(float at,float wide,float t){
 float u=abs(at)/(wide*${far});if(u>=1.)return vec4(0.);
 return textureLod(answer,(vec2(u,pow(clamp(t*sqrt(9.81/wide)/${long},0.,1.),${(1/ANSWER.bend).toFixed(6)}))*${n-1}.+.5)/${n}.,0.);
}
float bump(float x){return exp(-x*x);}
`;
// ---- The maps: height of the water in metres, broken water, ruffled water, and once more the height, without what the craft does. Sums, so
// tracks that cross need no thought.
// A track is a ribbon of points, each knows what the craft did when it passed.
// Broken water is never a stripe. It lies in lumps, tears into veins and patches, and these keep their place on the chart, so the track
// can grow old in them. x: veins, 0 to 1, y: lumps of some metres, z: small lumps, both about 0.
const tornText=`
uniform sampler2D gas;uniform vec4 eye; // folded, see render/shared.glsl.js
float sat(float x){return clamp(x,0.,1.);}
vec3 tornAt(vec2 frag_){
 vec2 c=(box.xy+(frag_*${(2/NEARBY.cells).toFixed(9)}-1.)/box.z+eye.xz)*${(1/8192).toFixed(12)};float lod=log2(${(2/NEARBY.cells/8192*2048).toFixed(9)}/box.z);
 #define GAS(k) textureLod(gas,c*k,max(0.,lod+log2(k)))
 vec4 W=GAS(331.);vec2 w=.00011*(W.rb-vec2(.574,.518));c+=w;vec4 a=GAS(523.),b=GAS(1409.);
 // In the wide maps a cell sees the mean of it, and what is near its mean would all be vein.
 return vec3(.6*mix(1.-min(1.,abs(a.g-.569)*8.),.42,smoothstep(6.4,8.6,lod+9.03))+.4*(1.-min(1.,abs(b.b-.518)*7.)),2.6*(a.b-.518)+1.8*(W.g-.569),2.6*(b.g-.569));
}
`;
const pointIn=`
layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;layout(location=3) in vec4 a3;layout(location=4) in vec4 a4;
layout(location=5) in vec4 b0;layout(location=6) in vec4 b1;layout(location=7) in vec4 b2;layout(location=8) in vec4 b3;layout(location=9) in vec4 b4;
`;
export const trackInk={vertex:pointIn+`
uniform vec4 box; // middle of the map from the eye, one over half its width, metres along the track where the craft is now
out vec3 at;out vec4 A,B,C,D;
void main(){
 vec4 o=vec4(2.,2.,2.,1.);gl_Position=o;at=vec3(0.);A=B=C=D=vec4(0.);
 // Nothing was done here, or the ribbon was torn.
 float some=a1.w+b1.w+a4.x+b4.x+a4.w+b4.w+a3.w+b3.w;if(some<=1.e-5)return;
 bool end=gl_VertexID>1;float s=float(gl_VertexID&1)*2.-1.;vec4 p=end?b0:a0,q=end?b1:a1,j=end?b3:a3;
 float t=max(0.,q.x),b=max(q.z,.5),w=min(130.,j.y+3.*b+.75*sqrt(9.81*b)*t+2.),run=mod(box.w-q.y,4096.);if(run>4000.)run=0.;
 at=vec3(s*w,run,s);A=q;B=end?b2:a2;C=j;D=end?b4:a4;
 gl_Position=vec4((p.xy+vec2(p.w,-p.z)*s*w-box.xy)*box.z,0.,1.);
}`,fragment:answerText+`
uniform vec4 box;`+tornText+`
in vec3 at;in vec4 A,B,C,D;out vec4 frag; // metres across, metres behind the craft, -1 to 1 across
uniform vec4 washGain; // how much more than in nature: hollow of the hull, of the jets
void main(){
 float t=max(A.x,0.),b=max(A.z,.5),y=at.x,ay=abs(y),bj=max(C.z,.3),grown=sqrt(t),run=at.y;
 float up=washGain.x*A.w/sqrt(9.81*b)*say(y,b,t).r;
 // Four furrows, each with its own push. They begin where the streams come down.
 float land=clamp(25.*bj-1.,9.5,33.),tj=t*max(0.,1.-land/max(run,.01));
 vec4 off=y-vec4(-C.y,C.y,-C.x,C.x);float jet=0.,k=washGain.y/sqrt(9.81*bj);
 if(t<9.&&tj>0.&&dot(B,vec4(1.))>1.e-4)for(int i=0;i<4;i++)if(B[i]>1.e-4)jet+=B[i]*say(off[i],bj,tj).r;up+=jet*k;
 // Double Boost tears its borders to rags.
 float tail_=max(0.,C.w-1.);vec3 torn=tornAt(gl_FragCoord.xy);float shift=(torn.y*.55+torn.z*.35)*(.25+.45*grown)*(1.+2.2*tail_);
 float hits=smoothstep(land*.5,land+3.,run);vec4 e=(off+shift*mix(.4,1.,hits))/(mix(.34+.14*bj,.55*bj,hits)+.42*sqrt(tj));vec4 rows=exp(-e*e)*step(1.e-4,B);float white_=dot(rows,vec4(1.))*C.w*smoothstep(2.,6.,run)*(.78+.22*hits);
 // Broken water lies in the furrows and where the hull pressed it, then where the spray came down, and at last along the borders.
 y+=shift;ay=abs(y);float front=clamp(run/3.5,0.,1.),wide=(b*.62+.75*grown)*sqrt(front)*(1.+.35*torn.y)+.01,core=bump(y/wide)*front,fell=D.y*smoothstep(.5,1.7,t)*exp(-max(0.,t-1.4)/5.)*smoothstep(b*.5,b*1.1,ay)*(1.-smoothstep(b+.35*D.z,b+.75*D.z+2.,ay));
 float edge=bump((ay-wide*1.25-.4)/(.5+.35*grown))*(.35+.65*smoothstep(1.,6.,t))*front;
 float old=1.-smoothstep(25.,34.,t),foam=white_*(.95*exp(-t/3.2)+.62*exp(-t/70.))+D.x*(core*(1.-.42*C.w*hits*exp(-t/2.5))*(.78*exp(-t/3.6)+.50*exp(-t/70.))+edge*.62*exp(-t/60.))+.52*fell;
 // The older it is, the more of it is holes, until only veins are left over milky water. After half a minute they go too.
 // The trench of Double Boost: for half a second the middle is pressed flat and dark, between two white brims.
 foam*=1.-.8*min(1.,tail_)*bump(y/(b*.62))*exp(-t/.45)*smoothstep(1.,5.,run);
 // Down its middle the four streams lash one white line.
 foam+=.95*min(1.,1.3*tail_)*bump(y/(.17*b+.22*(1.+.5*torn.y)))*smoothstep(4.,11.,run)*exp(-t/2.6);
 float worn=smoothstep(.2,7.,t),hole=.22+.009*t;foam*=mix(sat(1.+.9*torn.z+.6*torn.y),1.9*smoothstep(hole,hole+.58,torn.x+.45*torn.y+.25*torn.z),worn);
 // Ruffled: under the wind of the craft, in boiling water, and where drops fall.
 float paws=D.w*bump(y/((b*1.5+2.)*sqrt(front)+.01))*exp(-t/.9),ruff=paws+(white_*.9+D.x*core)*exp(-t/2.6)+.55*fell;
 old*=1.-smoothstep(.8,1.,abs(at.z));frag=vec4(up*old,foam*old,ruff*old,0.);
}`};
// Rings: a blow on a round piece of water, or a hump that is let go.
export const ringInk={vertex:`
layout(location=0) in vec4 a; // place from the eye, radius of the push, age
layout(location=1) in vec4 b; // blow in kPa s, hump in metres, broken water, ruffled
layout(location=2) in vec4 c; // how far the broken water has spread, how wide its ring is, nothing, seconds the foam lasts
uniform vec4 box;out vec3 at;flat out vec4 A,B,C;
void main(){
 vec2 s=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float w=max(min(a.z*${far},a.z*4.5+.85*sqrt(9.81*a.z)*a.w+1.),c.x+2.5*c.y);
 at=vec3(s*w,w);A=a;B=b;C=c;gl_Position=vec4((a.xy+s*w-box.xy)*box.z,0.,1.);
}`,fragment:answerText+`
uniform vec4 box;`+tornText+`
in vec3 at;flat in vec4 A,B,C;out vec4 frag;uniform vec4 washGain;
void main(){
 vec3 torn=tornAt(gl_FragCoord.xy);float r=length(at.xy),t=A.w,rest=1.-smoothstep(.8,1.,r/at.z);if(rest<=0.)discard;vec4 h=say(r,A.z,t);float rim=bump((r-C.x*(1.+.22*torn.y+.10*torn.z))/max(.3,C.y)),disk=1.-smoothstep(C.x*.6,C.x+C.y,r);
 frag=vec4(washGain.x*B.x/sqrt(9.81*A.z)*h.g+B.y*h.a,B.z*exp(-t/C.w)*mix(disk,rim,smoothstep(0.,1.2,t))*mix(sat(1.+.9*torn.z),1.9*smoothstep(.22,.80,torn.x+.45*torn.y+.25*torn.z),smoothstep(.3,6.,t)),B.w*exp(-t/1.1)*(.5*rim+disk),0.)*rest;
}`};
// However many blows meet at one place, the sea bends by a metre and a half and no more: what goes higher is thrown water.
const bentText='float bends(vec4 a){float c=a.x-a.w;return a.w+c*inversesqrt(1.+c*c*.4);}\n';
// ---- Reading them, and what the sea takes from it (sea/surface.js says how). q: metres from the eye on the chart, fp: metres a pixel covers there.
const washRead=t=>`
uniform sampler2DArray ${t};uniform vec4 washHow; // middle of the maps from the eye, 0 when there is nothing in them and 2 when the simulation asks
vec4 washAt(vec2 q,float fp){
 vec2 p=q-washHow.xy;float r=max(abs(p.x),abs(p.y));vec4 a=vec4(0.);
 if(washHow.z>0.&&r<2030.){
  float x=max(smoothstep(100.,125.,r)+smoothstep(420.,508.,r),clamp(.5*log2(max(fp,.01)*2.),0.,2.)),l=min(floor(x),1.);x-=l;
  float s=exp2(-2.*l)*${(1/(NEARBY.size[0]*NEARBY.cells)).toFixed(9)};
  a=textureLod(${t},vec3(p*s+.5,l),0.);if(x>0.)a=mix(a,textureLod(${t},vec3(p*s*.25+.5,l+1.),0.),min(x,1.));
  a*=1.-smoothstep(1500.,2030.,r);
 }
 return a;
}
`;
// The mesh wants the heights.
export const washShape=washRead('washMap')+bentText+`
void wash(vec2 q,float cell,inout vec3 D){vec4 a=washAt(q,cell*.5);D.y+=washHow.z>1.5?a.w:bends(a);}
`;
// The light wants slopes, foam from 0 to 1 and what is ruffled: one picture of all that is made from the other once a frame.
export const leanShape=bentText+`
uniform sampler2DArray washMap;uniform sampler2D gas;
uniform vec4 shockAt,shockWay; // the craft from the eye east and south, metres of air under it, root of the Mach number squared less one; its way, metres a second, how strong
uniform vec4 wallAt; // the wall of pressed air of Double Boost where it runs over the water: middle from the eye, radius, how strong
uniform vec4 box,washNow; // the map: its middle from the eye, metres to a cell, which of them; the craft from the eye, half width of the push, how much it stands still
float high(ivec2 p,int l){return bends(texelFetch(washMap,ivec3(clamp(p,ivec2(0),ivec2(${NEARBY.cells-1})),l),0));}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);int l=int(box.w);vec4 a=texelFetch(washMap,ivec3(p,l),0);
 float white_=a.y;vec2 v=(gl_FragCoord.xy-${NEARBY.cells/2}.)*box.z+box.xy-washNow.xy;float r=length(v);
 float ruff=a.z+.5*washNow.w*smoothstep(washNow.z*5.,washNow.z*1.2,r);
 if(shockWay.w>0.){
  vec2 q=(gl_FragCoord.xy-${NEARBY.cells/2}.)*box.z+box.xy-shockAt.xy;float y=abs(dot(q,vec2(shockWay.y,-shockWay.x))),d=-dot(q,shockWay.xy)-sqrt(y*y+shockAt.z*shockAt.z)*shockAt.w,k=shockWay.w*smoothstep(-box.z-.5,box.z+.5,d)*exp(-max(d,0.)/90.)/sqrt(1.+y/(shockAt.z+9.))*smoothstep(260.,120.,y);
  ruff+=.9*k;white_+=.55*k*exp(-max(d,0.)/16.)*smoothstep(.50,.72,textureLod(gas,q/61.+.2,1.).g);
 }
 if(wallAt.w>0.){
  vec2 q=(gl_FragCoord.xy-${NEARBY.cells/2}.)*box.z+box.xy-wallAt.xy;float d=length(q)-wallAt.z,wide=1.1+.04*wallAt.z+box.z,k=wallAt.w*exp(-pow(d/(d>0.?wide:3.5*wide),2.)),n=textureLod(gas,q/43.+.4,1.).g;
  ruff+=1.2*k;white_+=.9*k*smoothstep(.46,.70,n);
 }
 frag=vec4(vec2(high(p+ivec2(1,0),l)-high(p-ivec2(1,0),l),high(p+ivec2(0,1),l)-high(p-ivec2(0,1),l))/(2.*box.z),1.-exp(-1.2*white_),ruff);
}`;
// Air that comes down under a craft presses the water flat, turns and runs outward along it, fastest at the brim, some metres from the middle, and slower
// the farther it has come. There it drives short ripples before it and tears the skin off the water. What is torn goes outward with the water, turns,
// and is gone within seconds. So the pattern is asked for where this water came from, never by the way and the distance from the middle, or the
// foam would be a star of rays. The water is followed back for three seconds only, and two lots take turns, one half a round behind the other.
const stirText=`
uniform vec4 washNow; // the craft from the eye, half width of the push, how much it stands still
uniform vec4 washStir; // how much its engines raise, how much it hangs at one place
float stirred(vec2 q,float wide,inout vec2 slope,inout float foam){
 vec2 v=q-washNow.xy;float r=max(.05,length(v)),R=1.65*washNow.z,here=washNow.w*smoothstep(R*3.4,R*2.3,r);if(here<=.01)return 0.;
 vec2 c=q+eye.xz,turn=1.4*(textureLod(gas,c*.0244140625,max(6.,log2(wide*50.))).rb-vec2(.574,.518)); // only its broad part: what is finer would shake the rings to pieces
 float ran=max(0.,r*r-R*R)/(2.*R),all_=0.;vec2 n=vec2(0.); // metres that water ran since it left the brim, were it as fast as there
 for(int i=0;i<2;i++){
  float p=eye.w*.3125+.5*float(i),k=floor(p);p-=k;float w=1.-abs(2.*p-1.),gone=p*5.4,r0=r>R?(gone<ran?sqrt(r*r-2.*R*gone):R*exp((ran-gone)/R)):r*exp(-gone/R);
  vec2 g=v*(r0/r)+washNow.xy+eye.xz+turn*7.*p+vec2(fract(k*.61803),fract(k*.41421))*97.;
  n+=w*(textureLod(gas,g*vec2(.0303,.0291),max(0.,log2(wide*62.))).gb-vec2(.569,.518)+.62*(textureLod(gas,g.yx*.0871+.3,max(0.,log2(wide*180.))).bg-vec2(.518,.569)));all_+=w*w;
 }
 n*=inversesqrt(all_);
 float raised=min(1.,washStir.x),torn=smoothstep(.60*R,1.10*R,r+7.*turn.x)*exp(-ran/4.2)*mix(clamp(.62+4.5*turn.y,.12,1.),1.,raised); // at rest the brim is torn at some places only
 foam=max(foam,here*mix(.45,1.,washStir.y)*torn*mix(.80,1.05,raised)*smoothstep(mix(.06,-.08,raised),mix(.34,.30,raised),2.*n.x+.95*n.y+.22*torn));
 // Flat in the middle, and rings that run out of it, now stronger here and now there.
 slope*=1.-.60*here*smoothstep(1.3*R,.5*R,r);
 vec3 L=vec3(1.75,1.1,.62),A=vec3(.26,.24,.17)*smoothstep(vec3(.34),vec3(.12),wide/L)*clamp(vec3(.55)+4.5*vec3(turn.x,-turn.y,turn.y-turn.x),.08,1.4);
 slope+=v/r*(here*washStir.y*(.55+.45*raised)*smoothstep(.30*R,.85*R,r)*exp(-max(0.,r-R)/(.7*R))*dot(A,cos(6.2831853*(vec3(r+3.4*turn.y)/L-fract(eye.w*vec3(.958984375,1.2958984375,1.6850585938))))));
 return here*(1.-.45*raised);
}
`;
export const washLook=washRead('washLean')+stirText+`
void washLook(vec2 q,float wide,inout vec2 slope,inout float foam){
 vec4 a=washAt(q,wide);
 if(dot(abs(a),vec4(1.))>1.e-3){
  // Broken water and the wind of the craft rub out the small waves that were there and make smaller ones of their own. Those keep their
  // place on the chart, and every drift makes whole turns before the clock starts over.
  vec2 c=q+eye.xz,rough=textureLod(waves,vec3(c*.188720703125+vec2(561.,-782.)/4096.*eye.w,7.),max(0.,log2(wide*48.))).xy+textureLod(waves,vec3(c.yx*.3447265625+vec2(897.,708.)/4096.*eye.w,7.),max(0.,log2(wide*88.))).xy;
  // Under a craft that hangs still the rings are what one sees, and no hammered metal.
  float calm=washNow.w>.01?stirred(q,wide,slope,a.z):0.;
  slope=slope*(1.-.5*a.z)+a.xy+rough*min(1.4,a.w)*(2.2-1.45*calm);foam=max(foam,a.z);
 }
}
`;
// Where the coast of sea/shore.js has its own waves the sea paints none.
export const washSurf=`
uniform vec4 washCoast; // middle of its window from the eye, how much of it is there
float washSurf(vec2 q){vec2 a=abs(q-washCoast.xy),b=abs(q-washHow.xy);return washCoast.z*smoothstep(1980.,1850.,max(a.x,a.y))*smoothstep(1950.,1500.,max(b.x,b.y));}
`;

// ---- Haze right behind the craft. The air that is pressed out from under it shoots to both sides and takes the skin of the water along: fast
// at first, soon held back, then it hangs and sinks. A veil is a strip along the track, every point of it left at one moment, so it
// begins under the nose, opens like a fan and stays with the water. Where the streams of the engines strike, a low one boils over
// each furrow. Faster than sound it draws a cone of pressure behind it, and where that cuts the water, along a line bent back to both
// sides, it tears a mist off every crest: low strips beside the track that begin where the line passes them.
// Whoever uses this gives: vec4 toScreen(vec3 q), q on the chart from the eye with its height over the sea, void sprayLight(vec3 q,out
// vec3 lit,out vec3 fill,out vec4 air): what comes from the disk, from everywhere else, and the air before it, and float seaY(vec2 q): how high the water stands.
export const SHEETS={nodes:6,layers:6,strips:6,life:3};
const slowText=`
float hash1(float x){return fract(sin(x*127.1)*43758.5453);}
float slow1(float x){float i=floor(x),f=x-i;f=f*f*(3.-2.*f);return mix(hash1(i),hash1(i+1.),f);}
`;
export const sprayVertex=pointIn+slowText+`
out vec3 rel;out vec4 st;out vec3 how;flat out float lay;out vec3 lit,fill;out vec4 air;
uniform vec4 washWind,sprayHow; // metres a second east and north; metres along the track where the craft is now, how much of all, how high, how many to a side
uniform vec4 shock; // metres of air under the craft, root of the Mach number squared less one, how strong. 0: these are the veils
void main(){
 gl_Position=vec4(2.,2.,2.,1.);rel=lit=fill=how=vec3(0.);st=air=vec4(0.);
 int K=gl_InstanceID%(2*int(sprayHow.w)),L=K>>1;float side=float(K&1)*2.-1.;bool line=shock.z>0.,low=!line&&L>3;lay=float(L)+(side>0.?.5:0.)+(line?9.:0.);
 if(a1.x>${SHEETS.life.toFixed(1)}||!line&&(low?a3.w+b3.w:a4.y+b4.y)<.02)return;
 bool end=(gl_VertexID&1)==1;float v=float(gl_VertexID>>1)/${SHEETS.nodes}.;
 vec4 p=end?b0:a0,q=end?b1:a1,C=end?b3:a3,D=end?b4:a4;float t=max(0.,q.x),s=q.y,b=q.z,run=mod(sprayHow.x-s,4096.);if(run>4000.)run=0.;
 // Gusts of it stand out at first. Then one goes over into the next, or old spray would stand like blades of grass.
 float seed=lay*13.7,merge=smoothstep(.12,1.1,t),gust=mix(slow1(s/43.+seed),.5,.45*merge),puff_=mix(slow1(s/15.+seed*2.),.5,.8*merge),l=float(L);
 // Double Boost: the two lower sheets are blown out flat beside the craft at the speed of the air under it, a white plough that begins at its belly. The
 // upper ones are heavy, the air stops them later, and they become walls.
 float tail=max(0.,C.w-1.),low_=l<1.5?1.:0.,lift=(.40+.33*l)*(1.-.66*tail*low_),u=D.z*(1.65+.28*l)*(1.+tail*mix(.25,2.7,low_)),k=mix(5.6-.2*l,mix(2.7,13.,low_),min(1.,tail)),
 much=D.y*(1.-.10*l),foot=b*.5+.5*l*(1.-.3*l)+1.6*(slow1(s/13.+seed*7.)-.5),land=0.;
 if(low){
  // The streams touch down some way behind the craft, but the air they drag along stirs the water before that.
  land=clamp(25.*C.z-1.,9.5,33.);foot=L==4?C.x:C.y;lift=1.35;u=30.;k=9.;much=C.w*smoothstep(3.,7.,run)*(.30+.70*smoothstep(land*.6,land+3.,run));
  u+=52.*tail;k-=3.4*tail; // Double Boost: what boils up over the furrows becomes a tail that stands behind it
 }
 if(line){
  foot=5.+6.*l+1.3*l*l;foot+=(3.+.25*foot)*(slow1(s/47.+seed)-.5);land=sqrt(foot*foot+shock.x*shock.x)*shock.y+3.5;lift=1.25;u=44.;k=8.;t*=max(0.,1.-land/max(run,.01));
  much=shock.z*2.6/sqrt(1.+foot/(shock.x+7.))*smoothstep(0.,1.,run-land)*smoothstep(0.,.10,t)*smoothstep(.36,.78,slow1(s/19.+seed*5.));
 }
 u*=sprayHow.z*(.52+.62*gust+.40*puff_*gust);lift+=.30*(slow1(s/27.+seed*3.)-.5)*(1.-.5*merge);
 float e=(1.-exp(-k*t))/k,go=u*mix(.06,1.,v)*e,X=go*cos(lift),W=low||line?.7:.7+3.2*v,Y=go*sin(lift)-W*(t-(1.-exp(-9.81*t/W))*W/9.81);
 vec2 at=p.xy+vec2(p.w,-p.z)*side*(foot+(low?.5*C.z*(slow1(s/3.1+seed)-.5):0.)+X)+washWind.xy*(t-e);
 float ground=seaY(at);rel=vec3(at.x,ground-.2+Y,at.y);
 how=vec3(max(.05,u*e),much*sprayHow.y*smoothstep(0.,2.5,run)*(.35+.9*puff_*gust+.35*gust)*exp(-max(0.,t-.8)/2.4)*(1.-smoothstep(${(SHEETS.life*.3).toFixed(2)},${SHEETS.life.toFixed(1)},t))*(line?exp(-2.2*t):1.),t);
 st=vec4(s,v,Y,min(1.,1.3*tail));sprayLight(rel,lit,fill,air);gl_Position=line||how.y>.004||b4.y+b3.w>.02?toScreen(rel):vec4(2.,2.,2.,1.);
}`;
export const sprayFragment=`
in vec3 rel;in vec4 st;in vec3 how;flat in float lay;in vec3 lit,fill;in vec4 air;out vec4 frag;
uniform sampler2D gas;uniform vec4 rush,sprayEye; // metres that pass while the shutter is open, along the track; height of the eye over the sea
void main(){
 if(how.y<=.004||dryLand())discard;float d=length(vec3(rel.x,rel.y-sprayEye.x,rel.z)),near=smoothstep(.7,7.,d);if(near<=0.)discard;
 // Along the track in metres, up the veil in shares of the throw. What rushes past the lens is drawn out along the way.
 // It is some metres thick: whoever looks along it looks through many lumps at once, or they would stand there like blades of grass.
 vec3 gx=dFdx(st.xyz),gy=dFdy(st.xyz);float raw=max(abs(gx.x),abs(gy.x)),slant=clamp(raw/max(max(abs(gx.z),abs(gy.z)),1.e-4)-1.,0.,24.),along=max(max(rush.x,raw),(1.+1.4*how.z)*slant),up=max(abs(gx.y),abs(gy.y)),s=st.x,v=st.y,seed=lay*.37,len=how.x;
 // The third channel has thirty grains to a tile: lumps of three metres, of one, and what tears them.
 vec4 a=textureGrad(gas,vec2(s/90.,v*.10+seed),vec2(along/90.,0.),vec2(0.,up*.10)),b=textureGrad(gas,vec2(s/37.+.09*a.r,v*.26+seed*3.),vec2(along/37.,0.),vec2(0.,up*.26)),c=textureGrad(gas,vec2(s/23.+.07*b.g,v*.40+seed*5.),vec2(along/23.,0.),vec2(0.,up*.40));
 float n=1.6*(a.b-.518)+1.7*(b.g-.569)+1.3*(c.b-.518),big=clamp(st.w,0.,1.),fine=0.;
 // At the speed of Double Boost the lens is among it. There it is many small lumps, and at its rim single drops, through which one sees the sea.
 if(big>0.){
  vec4 m=textureGrad(gas,vec2(s/13.+.10*a.g,v*len/9.+seed*7.),vec2(along/13.,0.),vec2(0.,up*len/9.)),f=textureGrad(gas,vec2(s/3.7+.2*b.r,v*len/2.3+seed*11.),vec2(along/3.7,0.),vec2(0.,up*len/2.3)),g=textureGrad(gas,vec2(s/1.3,v*len/.7+seed*17.),vec2(along/1.3,0.),vec2(0.,up*len/.7));
  fine=1.5*(f.g-.569)+1.4*(g.b-.518);n+=big*(1.5*(m.b-.518)+.9*(m.g-.569)+.7*fine);
 }
 float tip=clamp(.66+1.7*n,.14,1.),edge=smoothstep(tip,tip*.12,v),foot=smoothstep(-.02,.16+.6*n,v);
 float k=how.y*edge*foot*clamp(.62-.14*how.z+(1.9+.7*how.z)*n+.5*(1.-v),0.,1.7)*mix(1.5,.75,v)/(1.+.16*len+.6*how.z)*near;
 k*=mix(1.,.30+1.0*smoothstep(-.24,.14,fine+.42*(k-.42)),big);
 float cover=1.-exp(-mix(.75,.85,big)*k);if(cover<.004)discard;
 float shade=mix(.40,1.05,smoothstep(0.,.8,v))*(1.+1.1*(b.b-.518)+.9*(c.g-.569)+big*1.6*fine);
 // Thick it keeps the light out and is blue from the sky, thin it lets through what stands behind it.
 frag=vec4(((lit*max(0.,shade)*mix(mix(.55,.30,big),1.+.25*big,exp(-(1.+.6*big)*k))+fill*(.6+.4*v)*mix(vec3(1.),vec3(.80,.96,1.18),big))*air.a+air.rgb)*cover,cover);
}`;

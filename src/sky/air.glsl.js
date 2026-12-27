// Air. Three exponential layers serve every altitude: gas, a low dust with a
// strong forward peak, and a faint violet haze above both. Near the ground the
// light in them follows the valley, from space it follows the low-orbit limb.
export const airShape=`
const float SPAN=RP/2.46; // height of the low-orbit frame, in metres at the limb
const vec3 shells=SPAN/vec3(133.,346.,31.); // scale heights: 1.22 km, .47 km, 5.2 km
const vec3 halfway=sqrt(.5*pi*RP*shells);   // sea-level column of half a tangent
const vec3 steep=sqrt(.5*RP/shells);
// Metres of sea-level air from height y outward, along a line that climbs with
// sine m. A smooth fit of the scaled error function keeps it free of bands.
vec3 outward(float y,float m){
 vec3 x=m*steep;
 return exp(-y/shells)*halfway*2.911/(3.3872*x+sqrt(pi*x*x+8.474));
}
// Share of the limb's warm glow in a direction, by azimuth from the bright limb.
// Straight up or down there is no azimuth, so it settles on the mean.
float toward(vec3 d,vec3 s,float k){
 float a=length(d.xz),b=length(s.xz);
 float c=dot(d.xz,s.xz)/max(1.e-4,a*b);
 return exp(-k*(1.-mix(1.-1.2/k,c,smoothstep(0.,.5,a)*smoothstep(0.,.3,b))));
}
// How narrow that glow is. In the still views from orbit it covers .436 heights of
// the picture to either side, in flight as much of the sky as the hole does there.
float narrow(){float w=clamp(.436*lens.x/max(lens.z,1.e-6),.05,.375)*(RP+eye.y)/RP;return 2./(w*w);}
// The disk is so wide that night only falls when all of it has set.
float litAt(float sun){return smoothstep(-.80,-.05,sun);}
// Low orbit's own air. dip: how far the line of sight passes below the limb of
// the sea, never above 0. low: lowest height on the way. seen: share of each
// layer that lies in front of the eye. skin: strength of the thin line on the sea.
vec3 limbLight(float dip,float low,vec3 seen,float path,float skin,out vec2 depth){
 float edge=dip/SPAN;
 vec3 blue=vec3(.033,.285,.873),warm=vec3(1.,.392,.125);
 vec3 rim=mix(blue,warm,smoothstep(.09,1.16,path)*.96);
 vec3 thin=exp(-low/shells);
 float gasDepth=thin.x*inversesqrt(1.-edge*148.)*seen.x;
 float dustDepth=thin.y*exp(edge*346.)*seen.y;
 float band=g((edge+low/SPAN-.00074)/.00139)*seen.y*skin,along=exp(edge*24.);
 vec3 air=rim*((.427+path*.75)*gasDepth*along+(.31+path*.41)*dustDepth);
 air+=mix(vec3(.087,.433,.783),vec3(1.,.526,.277),path)*band*.76;
 air+=vec3(.081,.079,.266)*exp(-abs(edge+low/SPAN-.006)*31.)*.36*seen.z;
 depth=vec2(gasDepth,dustDepth);
 return air;
}
vec4 limbSky(float low,vec3 seen,float path,float skin){
 vec2 depth;vec3 c=limbLight(0.,low,seen,path,skin,depth);
 return vec4(c,exp(-depth.x*2.46-depth.y*3.6));
}
vec4 limbGround(float dip,float low,vec3 seen,float path,float day,float skin){
 vec2 depth;vec3 c=limbLight(dip,low,seen,path,skin*exp(-low/shells.y),depth);
 float edge=dip/SPAN,k=exp(-low/shells.x)*seen.x;
 c+=(vec3(.033,.285,.873)*(.024+.191*day)*exp(edge*18.)+vec3(1.,.392,.125)*path*.154*exp(edge*21.))*k;
 return vec4(c,1.-exp(edge*38.)*k);
}
// Air along a line of sight from height y0 that ends at height y after d metres,
// or runs on into space if d is negative.
vec4 airFrom(float y0,vec3 dir,float y,float d){
 float r0=RP+y0,mu=dir.y,m=1.,low=y0,dip=0.;
 bool open=d<0.;
 float dive=y0*(2.*RP+y0)-r0*r0*mu*mu;
 if(mu<0.)low=max(0.,dive/(sqrt(max(0.,dive+RP*RP))+RP));
 vec3 a=outward(y0,abs(mu)),b=vec3(0.),N,whole;
 if(!open){m=(r0*mu+d)/(RP+y);b=outward(y,min(1.,abs(m)));}
 if(m<=0.){N=b-a;whole=b;low=max(0.,y);dip=-RP*m*m/(1.+sqrt(max(0.,1.-m*m)));}
 else{whole=2.*halfway*exp(-low/shells)-b;N=mu<0.?whole-a:a-b;}
 N=max(N,vec3(0.));
 vec3 seen=min(vec3(1.),N/max(whole,vec3(1.e-3)));
 vec3 n=open?normalize(vec3(0.,r0,0.)+dir*max(0.,-r0*mu)):normalize(vec3(0.,r0,0.)+dir*d);
 float sun=dot(n,sunDir),day=smoothstep(-.19,.34,sun),lit=mix(.03,1.,litAt(sun));
 float path=toward(dir,sunDir,narrow())*(1.-smoothstep(.45,.95,sun));
 vec4 c=vec4(0.);
 float high=smoothstep(1500.,9000.,eye.y);
 if(high>0.){
  // Clouds hide the line until the eye is well above them.
  float skin=smoothstep(12000.,45000.,eye.y);
  c=open?limbSky(low,seen,path,skin):limbGround(dip,low,seen,path,day,skin);
  // The original's ground light stops dead at the limb. Let it die within a pixel.
  if(open)c.rgb+=(vec3(.033,.285,.873)*(.024+.191*day)+vec3(1.,.392,.125)*path*.154)*exp(-low/200.)*seen.x;
  c=vec4(c.rgb*lit,c.a)*high;
 }
 if(high<1.){
  // The far half of a tangent joins in just before the horizon, so that land
  // and sky meet in the same light.
  if(!open){float reach=sqrt(y0*(2.*RP+y0))+sqrt(max(0.,y)*(2.*RP+max(0.,y)));N+=b*smoothstep(.6,1.,d/max(1.,reach));}
  vec3 tau=N*vec3(1./26000.,1./60000.,1./500000.);
  float sum=tau.x+tau.y+tau.z,T=exp(-sum);
  float rise=max(0.,mu+sqrt(2.*y0/RP)),fall=exp(-8.5*rise);
  float back=toward(dir,holeF,4.1);
  vec3 cool=vec3(.061,.109,.193),warm=vec3(.49,.208,.077);
  vec3 gasC=mix(cool,warm,.15*back+.55*path)*.8;
  vec3 dustC=mix(cool*.6,warm,sat(.2*back+.8*path))+lampLight()*.12*path;
  vec3 haze=(gasC*tau.x+dustC*tau.y+vec3(.03,.03,.1)*tau.z)/max(1.e-6,sum);
  // The still view of the coast has a bright haze low in the sky, behind clear land.
  // Nox Valley has none, so it begins outside of it.
  if(open)haze*=1.+1.4*path*smoothstep(7000.,16000.,length(home.xz))*vec3(1.,.86,.62);
  c+=vec4(haze*(1.-T)*fall*lit,T)*(1.-high);
 }
 return c;
}
vec4 airTo(vec3 rel,float y){float d=max(.01,length(rel));return airFrom(eye.y,rel/d,y,d);}
vec4 airSky(vec3 dir){return airFrom(eye.y,dir,0.,-1.);}
`;
export const landWindows=`
uniform sampler2DArray height,soil;uniform vec4 tiles[11],landAt;
int tileFor(vec2 q,float coarse){
 float r=max(abs(q.x),abs(q.y));return int(clamp(ceil(max(coarse,log2(max(r,1.)/landAt.w))),floor(landAt.x),landAt.y))%11;
}
float land(vec2 q,float coarse){int k=tileFor(q,coarse);vec4 t=tiles[k];return textureLod(height,vec3(t.xy+q*t.z,float(k)),0.).r;}
vec4 dirt(vec2 q,float coarse){int k=tileFor(q,coarse);vec4 t=tiles[k];return textureLod(soil,vec3(t.xy+q*t.z,float(k)),0.);}
`;
// The smoke climbs while the camera stands still. Without this the resolve would
// smear every lump along its way. For the motion rules in the frame graph.
export const vapourLead=`
uniform sampler2D plumeWay;uniform vec4 plumePick;
vec2 plumeStep(ivec2 px){
 vec4 w=texelFetch(plumeWay,clamp((px+1-ivec2(plumePick.xy))/2,ivec2(0),textureSize(plumeWay,0)-1),0);
 return w.a<.45?vec2(0.):w.gb/w.a;
}
`;

// Everything beyond the ground: the traced hole and its stars, the air in
// front of them, their mirror image under the water, and the small planet of
// the outer views. It leaves every pixel of ground to the land.
// The open sky is drawn once, into F.fine, with the pixels of the window whatever the render scale is, for its fine lines are where
// the eye looks. A small pass lays it into the picture (skyLay), and the resolve puts the fine one back in its place.
import {len3,mix,smooth} from '../base/maths.js';
import {HOLE,RP,SLANT} from '../base/planet.js';
import {clamp,flow,gl,plates,rad} from '../page/observatory.js';
import {places} from '../fly/places.js';
import {clockNow} from '../fly/sim.js';
import {spotAt} from '../fly/space.js';
import {view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {closeLightShape} from '../hole/close.glsl.js';
import {close,closeMaps,closeVars} from '../hole/close.js';
import {abyss} from '../hole/state.js';
import {air,drawTiles,give,givePose,SHOWS} from '../render/draw.js';
import {jumpVars} from '../render/jumping.js';
import {skewShape} from '../render/jump.glsl.js';
import {matrix} from '../render/resolve.js';
import {F} from '../render/targets.js';
import {airShape} from './air.glsl.js';
import {sizeSky,skyMaps,skyPose,skyVars,skyWork} from './sky.js';
import {sky} from './state.js';
import {strayShape} from './stray.glsl.js';
import {skyShape} from './trace.glsl.js';
import {hole,sway} from './turn.js';
import {globeShape,globeShapeHead} from '../world/globe.glsl.js';
import {globe} from '../world/globe.js';

const SHEETS=5000; // height of the ice clouds
export const heavenPass=()=>`
uniform sampler2D spot,flow,plates;
uniform mat4 beforeProj;uniform float inWater;uniform vec4 shake; // 1 for the sky that the water shows; offset of the picture's samples in clip units, 1 when this one has the window's pixels
uniform highp sampler2D closeView; // the sky from close up (39-close.js): its light, and how much the gas lets through
uniform vec4 closeBy; // share of that sky, of its place for the planet, size of a pixel there, 1 where the gas is before the planet
uniform mat3 noxBy;uniform vec4 noxWay;uniform vec3 noxSee,noxTint; // from a line of sight to where it passes the planet
#define gas sky_gas
`+globeShapeHead+skyShape()+airShape+globeShape+closeLightShape+skewShape+strayShape+`
// Thin sheets of ice cloud, drawn out by the wind, high over the weather. The still
// view of the coast has them low in its sky. Nox Valley has none, so they begin
// outside of it. rgb: their own light, a: how much of the sky comes through.
vec4 sheets(vec3 d){
 float r=max(length(d.xz),1.e-4),on=(1.-smoothstep(2500.,4600.,eye.y))*smoothstep(7000.,16000.,length(home.xz));
 // The horizon sinks as the eye climbs, and they with it.
 float slope=d.y/r+.7*sqrt(2.*max(eye.y,0.)/RP),deck=on*(g((slope-.117)/.107)+.23*g((slope-.29)/.136));
 if(deck<.01)return vec4(0.,0.,0.,1.);
 float t=shell(d,${SHEETS}.),fp=t*lens.x,rise=max(.03,(d.y*(RP+eye.y)+t)/(RP+${SHEETS}.));
 const vec2 fine=vec2(29.,61.);vec2 way=d.xz/r,P=(home.xz+unbent(d*t).xz)/RP,dx=vec2(-way.y,way.x)*fp/RP*1.4,dy=way*fp/rise/RP*1.4,sun=normalize(sunDir.xz+vec2(1.e-5));
 vec4 vap=textureGrad(gas,P*10.+.67+vec2(.0017*eye.w,0.),dx*10.,dy*10.);
 vec4 puff=textureGrad(gas,P*18.+.058*(vap.rg-.5)+vec2(.22,-.0005*eye.w),dx*18.,dy*18.);
 float blanket=.55*vap.r+.41*puff.r+.14*(puff.g-.5),lit=toward(d,sunDir,6.9),open=1.;
 vec3 hot=vec3(.31,.136,.059)+.4*lampLight(),sum=vec3(0.),even=mix(vec3(.013,.022,.041),vec3(.104,.045,.021),lit);
 for(int j=0;j<4;j++){
  float z=float(j)/3.;vec2 st=P*fine+way*.017*z+.028*puff.rb;
  vec4 grain=textureGrad(gas,st,dx*fine,dy*fine);
  float k=blanket+.123*(grain.r-.5)+.186*(grain.g-.5),thick=smoothstep(.36,.831,k-.082*abs(z-.39));
  float edge=sat(.22+1.4*(grain.g-textureGrad(gas,st+.0039*sun,dx*fine,dy*fine).g)+.43*(1.-thick)),a=1.-exp(-.6*thick*deck);
  sum+=open*a*(even*(.23+.6*puff.g)+hot*edge*edge*(.061+.174*lit)*(.41+grain.g)*(1.-.64*thick));open*=1.-a;
 }
 return vec4(sum*mix(.03,1.,litAt(sunDir.y)),open);
}
vec2 seen(mat4 m,vec3 v){vec4 c=m*vec4(v,0.);return c.w>1.e-4?c.xy/c.w*.5+.5:vec2(-9.);}
// The hole bends the view of the planet behind it. A path passes the hole at
// one distance coming in and going out, turned about it, more of the turn the
// farther beyond it goes.
void around(vec3 d,vec3 C,inout vec3 m,inout vec3 way){
 float far=globeBy.w;vec3 H=holeF*far,near=d*dot(d,H),b=near-H;float l=length(b);
 vec3 q=skyPlane*d;float turned,bc;
 if(q.z<=0.||l<1.)return;
 skyLensed(q,turned,bc);
 b/=l;float s=dot(C-near,d);turned*=.5+.5*s/sqrt(s*s+l*l);
 way=d*cos(turned)-b*sin(turned);
 vec3 P=H+(b*cos(turned)+d*sin(turned))*l;
 m=(P+way*dot(C-P,way)-C)/RP;
}
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy),size=textureSize(spot,0);vec3 d=normalize(sight(uv));
 bool small=globeAt.w>0.&&dice(7.)<globeAt.w,pool=inWater>.5;float far=eye.y/RP,low=-sqrt(max(0.,far*(2.+far)))/(1.+far);
 if(shake.z<.5){
  float f=texelFetch(spot,px,0).w,sea=f>0.?-1.:seaAlong(d,px);
  // The sky looks through the middle of the pixel, the land through this frame's sample. From high up, where the land paints the sea as on a map, its
  // horizon counts: what it leaves out there is the sky's, or nobody paints it.
  if(!pool&&f<=0.){float e=shell(normalize(sight(uv-.5*shake.xy)),0.);if(dice(3.)<mapped(max(e,sea)*lens.x))sea=e;}
  if(pool?small||f!=0.||sea<=0.||dice(3.)<mapped(sea*lens.x):!small&&(f>0.||sea>0.))discard;
  if(pool){vec3 n=upAt(unbent(d*sea).xz);d=reflect(d,n);}
 }else if(!small){
  // Whoever reads this between its pixels has to find something, so it reaches one small pixel into the land and below the horizon.
  float wide=1./(lens.y*float(size.x)),under=shell(normalize(vec3(d.x,d.y+1.5*wide*lens.x,d.z)),0.);
  ivec2 at=ivec2(floor((uv+.5*shake.xy)*vec2(size)-.5));bool open=false;
  for(int k=0;k<4;k++){ivec2 o=clamp(at+ivec2(k&1,k>>1),ivec2(0),size-1);if(texelFetch(spot,o,0).w<=0.&&(seaMoved>.5?texelFetch(seaMap,o,0).w<500.:under<=0.))open=true;}
  if(!open)discard;
 }
 if(!pool&&!small&&d.y<low)d=vec3(d.xz*sqrt((1.-low*low)/max(1.e-9,dot(d.xz,d.xz))),low+1.e-6).xzy;
 skyWas=vec3(0.);
 // One call each for both kinds of pixel. Two would double the program.
 // In a jump the lines of sight are bent, see render/jump.js. A planet that is still the ground below stays where it is, and its air with it.
 vec3 eyed=d,ball_=d;bool skew=jumpWay.w>0.&&!pool;float more=1.,grown=1.;
 if(skew){
  vec2 by;float c0=max(.1,dot(d,skyEye.xyz)),a=c0*c0*skyEye.w;
  ball_=skewed(eyed,vec3(jumpRing.x,mix(vec2(1.),jumpRing.yz,globeAt.w)),by);grown=clamp(sqrt(by.x*by.y),.2,40.);
  d=skewed(eyed,jumpRing.xyz,by);vec3 side=cross(jumpWay.xyz,skewE);
  skyAcross=normalize(cross(side,d))*min(.2,a*by.x);skyUp=side*clamp(a*by.y,a*.04,.2);skySkew=clamp(a*sqrt(by.x*by.y),a*.2,.2);
  more=skySkew/a;skySoft=smoothstep(1.2,1.8,more);
 }
 vec3 q=skyPlane*d,star=vec3(0.),c;vec4 gasAt=vec4(0.);bool moves=!pool;
 if(closeBy.x<1.){gasAt=skyGas(q,d.y);if(gasAt.a>.0015)star=gasAt.a*skyStars(d);skyMoved(q,gasAt,star);}
 if(closeBy.x>0.){
  gasAt=mix(gasAt,pool||skew?vec4(closeLight(d,.03),skew?1.:0.):textureSize(closeView,0)==ivec2(vec2(.5)+1./lens.yz)?texelFetch(closeView,px,0):textureLod(closeView,uv+(shake.z>.5?.5*shake.xy:vec2(0.)),0.),closeBy.x);star*=1.-closeBy.x;
 }
 // Hastened together the stars ahead are more, each is brighter, and all of them bluer.
 if(skew){float D=skewIn?jumpRing.y:jumpRing.z,near=smoothstep(1.,0.,skewT);star*=mix(1.,.8*D*D*D,near*near);star=mix(star,dot(star,vec3(.3,.5,.2))*vec3(.62,.86,1.5),.55*smoothstep(.7,0.,skewT)*smoothstep(1.,2.,D));}
 if(small){
  if(skew)d=ball_;
  float r0=RP+eye.y;vec3 C=vec3(0.,-r0,0.),m=(d*max(0.,dot(d,C))-C)/RP,way=d;
  float px=r0*lens.x*grown/RP,over=smoothstep(-.3,.3,globeBy.y),near=1.;
  if(globeBy.y>-.5&&closeBy.y<1.)around(d,C,m,way);
  if(closeBy.y>0.){
   float a=dot(d,noxSee);vec3 k=noxBy*d/max(a,.05),w=normalize(noxWay.xyz+k*noxWay.w);k-=w*dot(k,w);
   m=mix(m,a>.05?k:vec3(1.e3),closeBy.y);way=normalize(mix(way,w,closeBy.y));px=mix(px,closeBy.z,closeBy.y);over=mix(over,closeBy.w,closeBy.y);
  }
  vec4 ball=outerPlanet(m,way,px,globeBy.y,near);ball.rgb*=noxTint;
  c=mix((gasAt.rgb+star)*(1.-ball.a)+ball.rgb,gasAt.rgb+star*(1.-ball.a)+gasAt.a*ball.rgb,over);
  moves=ball.a<.5||over>.5;
 }else{
  vec4 a=airSky(eyed),s=sheets(eyed);
  c=(gasAt.rgb+star)*a.a*s.a+a.rgb*(.27+.73*s.a)+s.rgb;
 }
 // The motion rules know how the camera has moved. What the sky does beside that stands in the alpha.
 vec2 own=vec2(0.);vec3 old=skyWas;bool gone=false;
 if(skew){
  c=hasted(c,skewT,skewIn?jumpRing.y:jumpRing.z,jumpRing.w);old=unskewed(skyWas,skewIn);
  // What came through the rim just now, and the planet, have no past. At the rim itself nothing may smear the thin light on it.
  gone=!moves||closeBy.x>=1.||skewIn&&jumpRingWas.x<=.5*min(jumpRing.x,8.)||abs(skewT/jumpRing.x-1.)<=.13;
 }
 vec2 was=closeBy.x<1.?seen(beforeProj,old):vec2(-9.),still_=seen(beforeProj,eyed);if(moves&&!gone&&was.x>-8.&&still_.x>-8.)own=still_-was;
 frag=vec4(max(c,vec3(0.)),pool?1.:gone?strayLost():strayPack(own,white(gl_FragCoord.xy),!moves));
}`;
// The open sky as the picture at its own size shows it, for the haze, the clouds and the water that come over it.
export const skyLay=()=>globeShapeHead+`
uniform sampler2D spot,fine;uniform vec4 shake;
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy);vec4 sum=vec4(0.);
 if(shake.z<.5){sum=texelFetch(fine,px,0);if(sum.a==0.)discard;sum.a=1.;}
 else{
  if(globeAt.w<1.&&(texelFetch(spot,px,0).w>0.||seaAlong(normalize(sight(uv)),px)>0.))discard;
  ivec2 size=textureSize(fine,0);vec2 p=(uv-.5*shake.xy)*vec2(size)-.5,i=floor(p),f=p-i;
  for(int k=0;k<4;k++){vec2 o=vec2(k&1,k>>1),b=mix(1.-f,f,o);vec4 s=texelFetch(fine,clamp(ivec2(i+o),ivec2(0),size-1),0);if(s.a!=0.)sum+=vec4(s.rgb,1.)*(b.x*b.y+1.e-4);}
  if(sum.a<=0.)for(int k=0;k<9;k++){vec4 s=texelFetch(fine,clamp(ivec2(i)+2*ivec2(k%3-1,k/3-1),ivec2(0),size-1),0);if(s.a!=0.)sum+=vec4(s.rgb,1.);}
 }
 frag=vec4(sum.rgb/max(sum.a,1.e-4),0.);
}`;
// J: how this frame's samples are shaken, in clip units. wet: is any water in view.
export function shadeHeavens(c,J,wet){
 const p=F.P.heavens,g=globe.vars.globeAt[3],full=F.iw===F.w;
 // While two pictures of the planet are mixed by chance both have to throw the same dice, so then this one has the pixels of the small one.
 F.sharp=!full&&(g<=0||g>=1);
 const [w,h]=F.sharp?[F.w,F.h]:[F.iw,F.ih],px=2*c.ty/h,shake=[F.sharp||full?J[0]:0,F.sharp||full?J[1]:0,F.sharp?1:0,0],maps={spot:F.spot,flow,plates,...F.skyMaps,...closeMaps()},vars={...air,...F.skyVars,...globe.vars,...closeVars(),...jumpVars()},
  open=g>0?0:SHOWS.sky; // the small planet may be anywhere
 const draw=(p,to,w,h,shows)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,to.f);gl.viewport(0,0,w,h);if(to===F.fine){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}drawTiles(p,w,h,shows)};
 givePose(p,c);if(F.sharp||full)matrix(p,'aim',c.stillAim);matrix(p,'beforeProj',(F.before||c.now).still);
 give(p,maps,{...vars,lens:[px,1/w,1/h,F.space],skyEye:[...c.F,px],shake,inWater:[0]});draw(p,F.fine,w,h,open);
 const l=F.P.skyLay;givePose(l,c);give(l,{spot:F.spot,fine:F.fine},{...air,...globe.vars,shake});draw(l,F.under,F.iw,F.ih,open);
 if(!wet||g>=1)return;
 givePose(p,c);if(full)matrix(p,'aim',c.stillAim);give(p,maps,{...vars,shake:[0,0,0,0],inWater:[1]});draw(p,F.under,F.iw,F.ih,SHOWS.sea);
}
// The frustum as the raytracer wants it: an axis through its middle and two
// tangents that hold all of it, however the lens is shifted.
function skyView(c){
 const a1=Math.atan(c.ty*(1-c.sy)),a2=Math.atan(c.ty*(-1-c.sy)),m=(a1+a2)/2,h=(a1-a2)/2,k=Math.cos(m),s=Math.sin(m);
 const Z=[0,1,2].map(i=>c.F[i]*k+c.U[i]*s),Y=[0,1,2].map(i=>c.U[i]*k-c.F[i]*s);
 let x=0;for(const t of [c.ty*(1-c.sy),c.ty*(-1-c.sy),Math.tan(m)])x=Math.max(x,c.tx/(k+s*t));
 const dip=RP/(RP+Math.max(0,c.eye[1]));
 return {axes:[c.R,Y,Z],tanX:x,tanY:Math.tan(h),lowest:-Math.sqrt(1-dip*dip)};
}
// The old picture turns its stars and its gas against an eye that goes around the hole, as a camera on a
// stand would. In free flight both stand still in space instead, near the hole and far from it, and the turn between the two ways is kept.
// The journey back to a still view wears it off, evenly over all of its time, and so does the lens that goes into one by itself.
function skySlip(cut){
 const S=sky,t=clockNow,dt=clamp(t-(S.slipAt??t),0,.1),step=hole.yaw-(S.slipYaw??hole.yaw),wrap=x=>x-360*Math.round(x/360);S.slipAt=t;S.slipYaw=hole.yaw;S.slip??=0;
 if(abyss.on||abyss.sight>0||!trip.on&&!(view.held>0)&&!cut)S.slip=wrap(S.slip-2*wrap(step));
 const held=trip.on?0:view.held,was=S.slipHeld??0;S.slipHeld=held;
 if(!abyss.on&&S.slip){const k=trip.on?trip.way?1-dt/Math.max(dt,trip.took-trip.time-2):1:cut||held>=1?0:held>was?(1-held)/(1-was):1;S.slip=Math.abs(S.slip)<.01?0:S.slip*k}
}
// One frame of the traced sky. ms: what it may cost on the graphics card.
// After a jump cut its pictures are of somewhere else, so all are made at once.
export function moveSky(c,ms,cut){
 sizeSky(F.h,1,F.w/F.h);
 const view=skyView(c),was=sky.pose.pitch;
 // Near the place of a still view the gas is turned to where that view shows it.
 const at=spotAt(...c.eye);sky.turned=places.reduce((t,p)=>t+p.turned*(1-smooth(.1*p.near,p.near,len3(at.map((x,i)=>x-p.at[i])))),0);
 skySlip(cut);skyPose({pitch:hole.pitch,yaw:hole.yaw+sky.turned+sky.slip,roll:SLANT/rad,size:hole.size});
 // Where the sky from close up covers this one, it rests. It is made anew on the way back, before it shows.
 const rest=close.mix>=1&&abyss.sight>(abyss.on?.08:.35);
 if(rest||sky.rests){
  if(!sky.rests||rest){sky.made=0;sky.plan=null;sky.mask=null;sky.axes=null;sky.wideStep=0;sky.wide.ready=false}
  sky.rests=rest||sky.made<2&&close.mix>=1;if(!rest&&sky.rests)skyWork(ms,view);
 }
 if(rest||sky.rests);
 else if(cut||!sky.made){
  sky.made=0;sky.plan=null;sky.mask=null;sky.axes=null;sky.wideStep=0;
  if(!(Math.abs(was-hole.pitch)<1.5))sky.wide.ready=false;
  for(let i=0;i<60&&sky.made<2;i++)skyWork(1e4,view);
 }else skyWork(ms,view);
 F.skyVars={...skyVars(),skyEye:[...c.F,2*c.ty/F.ih]};F.skyMaps=skyMaps();
 // Farther out the hole bends starlight in a wider ring around itself. The still
 // views change their lens instead of the distance, and keep the ring of home.
 const near=mix(hole.size/HOLE,1,sway.k);F.skyVars.skyScale[0]=.204*near;F.skyVars.skyScale[1]=.187*near;
}

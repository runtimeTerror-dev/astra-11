// Mist that the craft itself presses out of damp air and that is gone a moment later: sheets that flicker over the wings when it is
// pulled round hard, and the skirt of cloud that stands round it while it goes through the speed of sound. Both are told in the
// craft's own axes and each ray meets them exactly, so they sit on the hull and turn with it.
import {ease,smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {gl} from '../page/observatory.js';
import {spot,spotsOf} from './spots.js';
import {trails} from './trails.js';
import {clockNow} from '../fly/sim.js';
import {craft,view} from '../fly/state.js';
import {give} from '../render/draw.js';
import {lampShape} from '../render/lamps.js';
import {iris} from '../render/resolve.js';
import {seenShape,shakeOf} from '../render/seen.js';
import {lit} from '../render/scene.js';
import {flightCommon,flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {airShape} from '../sky/air.glsl.js';
import {skyShade} from '../sky/trace.glsl.js';
import {vapour,vapourWay} from '../sky/vapour.js';
import {lava} from '../world/lava.js';

export const mist={hold:null,skirt:0,sheets:0,run:0,tired:0,burst:0,lean:0,wide:1,was:0}; // hold: tests set {skirt,sheets} with it. burst: 1 as Double Boost breaks through the speed of sound. lean: 0 a bell full of cloud, 1 a thin cone that is swept back. wide: how much larger than the bell of a slow crossing
const TIPS=5,wings=new Float32Array(4*TIPS);
const common=`
uniform vec4 wingAt[${TIPS}];        // the tips in the craft's axes, 1 when there is one
uniform vec4 mistHow;               // the sheets, the skirt, metres the air has run by, how far the skirt is swept back
uniform vec4 mistAir; // light of the disk, open sky, gain, how wide the skirt is
uniform vec4 shake;uniform vec3 craftAt;uniform vec4 shipX,shipY,shipZ;
`;
const vertex=flightHead+flightCommon+skyShade()+airShape+common+`
flat out vec3 sunny,skyward,from,sunIn;flat out vec4 air;
void main(){
 // A box as one strip, its far sides.
 int v=1<<gl_VertexID;vec3 p=vec3((0x287a&v)!=0?1.:-1.,(0x02af&v)!=0?1.:-1.,(0x31e3&v)!=0?1.:-1.),R=mix(vec3(5.6,2.8,5.),vec3(8.6,7.4,6.4),step(.01,mistHow.y));
 p=p*R*mistAir.w+vec3(0.,.3,-1.8);vec3 rel=craftAt+shipX.xyz*p.x+shipY.xyz*p.y+shipZ.xyz*p.z;gl_Position=onScreen(rel);gl_Position.z=min(gl_Position.z,gl_Position.w*.999);
 from=-vec3(dot(craftAt,shipX.xyz),dot(craftAt,shipY.xyz),dot(craftAt,shipZ.xyz));sunIn=vec3(dot(sunDir,shipX.xyz),dot(sunDir,shipY.xyz),dot(sunDir,shipZ.xyz));
 sunny=lampLight()*mistAir.x;skyward=(heavens(vec3(0.,1.,0.),7.)*2.2+vec3(.05,.07,.11))*mistAir.y;air=airTo(craftAt,max(craftAt.y+eye.y,0.));
}`;
const fragment=flightHead+flightCommon+lampShape+common+`
flat in vec3 sunny,skyward,from,sunIn;flat in vec4 air;out vec4 frag;
uniform sampler2D depth;uniform highp sampler3D curls;
`+seenShape+`
float sum_=0.,near_=1.e9;
void meets(float t,float thick,float face,float soft){ // a flat skin
 sum_+=thick*openAt(t+.5*soft,soft)/max(abs(face),.22);near_=min(near_,t);}
// A body of cloud round the line from nose to tail: it opens like a bell, thin and torn at its front, thickest well aft, and is gone at once
// where the air is pressed together again. The craft itself stands in the clear.
float even_=0.; // 1 seen along the flow: the threads of the cloud would stand round the craft as rays, so from there it is a soft ring with lumps
float cloudAt(vec3 p){
 float s=(1.9-p.z)/5.4;if(s<=0.||s>=1.)return 0.;
 float r=length(p.xy),x=r/(.7+mix(4.7,3.1,mistHow.w)*pow(s,mix(.72,.9,mistHow.w)));if(x<=.16||x>=1.4)return 0.;
 // Where it is empty whatever the threads do, nothing is read.
 if(x<mix(.16,.52,mistHow.w)||x>mix(1.4,1.42,mistHow.w))return 0.;
 vec2 c=p.xy/max(r,.01);vec4 n=vec4(.5),e=n;if(even_<1.){n=textureLod(curls,vec3(c*.62,(p.z+mistHow.z*.5)*.09+x*.35),0.);e=textureLod(curls,vec3(c*1.7,(p.z+mistHow.z*.8)*.13+x*.8)+.4,0.);}
 if(even_>0.){vec4 u=textureLod(curls,vec3(p.xy*.13,(p.z+mistHow.z*.5)*.05)+.2,0.),w=textureLod(curls,vec3(p.xy*.41,(p.z+mistHow.z*.8)*.10)+.6,0.);n=mix(n,vec4(.42+.6*u.r,.72,u.ba),even_);e=mix(e,vec4(w.r,.72,w.ba),even_);}
 float back=s*(1.+.16*(n.b-.5))+.06*(e.b-.5)-.05*(x*x-.5);
 return smoothstep(.04,.80,back)*(1.-smoothstep(.76,.985,back))*smoothstep(mix(.16,.52,mistHow.w),mix(.60,.86,mistHow.w),x)*(1.-smoothstep(mix(.36,.80,mistHow.w),mix(1.07,1.02,mistHow.w),x+.42*(n.a-.5)+mix(.24,.40,mistHow.w)*(e.a-.5)))*(.06+1.9*smoothstep(.66,1.12,n.r*.6+e.r*.5));
}
float shade_=1.; // how much of the light of the disk gets to what is seen of it
void skirt(vec3 o,vec3 q,float much){
 float a=2.4,k=.96,W=a+k*(1.9-o.z),A=dot(q.xy,q.xy)-k*k*q.z*q.z,B=dot(o.xy,q.xy)+k*q.z*W,C=dot(o.xy,o.xy)-W*W,D=B*B-A*C;if(abs(A)<1.e-6)A=1.e-6;
 float dz=abs(q.z)<1.e-4?1.e-4:q.z;vec2 t=vec2(1.9-o.z,-3.65-o.z)/dz;if(t.x>t.y)t=t.yx;
 if(D<0.){if(A>0.)return;}
 else{float s=sqrt(D),e=(-B-s)/A,f=(-B+s)/A;vec2 g=vec2(min(e,f),max(e,f));if(A>0.)t=vec2(max(t.x,g.x),min(t.y,g.y));else if(q.z<0.)t.x=max(t.x,g.y);else t.y=min(t.y,g.x);}
 t=vec2(max(t.x,.3),min(t.y,last_));if(t.y<=t.x)return;
 // Against the light a thousandth of it is seen already. So nothing may end at a limit, and no step may lie where that of its neighbours lies.
 float steps=clamp(ceil((t.y-t.x)/.6),4.,14.),ds=(t.y-t.x)/steps,j=white(gl_FragCoord.xy),sum=0.,mean=0.,left=1.;
 for(int i=0;i<14;i++){
  if(float(i)>=steps)break;float at=t.x+ds*(float(i)+.1+.8*j);vec3 p=o+q*at;float v=cloudAt(p);if(v<=1.e-5)continue;
  float a=1.-exp(-v*openAt(at,.8)*ds*much),w=left*a;mean+=w*at;sum+=w;left*=1.-a;
 }
 if(sum<=1.e-5)return;sum_-=log(max(left,.02));mean/=sum;near_=min(near_,mean);shade_=clamp(1.35-1.3*cloudAt(o+q*mean+sunIn*.8),.30,1.35); // asked once, where most of it is
}
// Sheets over a wing from its root to its tip: thickest near the root and behind the leading edge, torn off at the trailing one.
void sheets(vec3 o,vec3 q,vec3 T,float seed){
 vec3 A=vec3(T.x*.22,T.y*.30+.03,T.z*.25+.75),b=T-A;float span=length(b.xy);vec2 u=b.xy/span,n=vec2(-u.y,u.x)*(u.x<0.?-1.:1.);float dn=dot(q.xy,n);dn=abs(dn)<1.e-3?1.e-3:dn;
 for(int j=0;j<3;j++){
  float h=.05+.10*float(j),t=(h-dot(o.xy-A.xy,n))/dn;vec3 p=o+q*t;float s=dot(p.xy-A.xy,u)/span;if(t<=.3||t>=last_||s<=-.06||s>=1.04)continue;
  float back=A.z+b.z*s+.35-p.z-1.6*h,chord=mix(2.7,.95,sat(s));if(back<=0.||back>=chord*1.9)continue;
  vec4 m=textureLod(curls,vec3(p.x*.26+seed,h*.8,(p.z+mistHow.z)*.12),0.),e=textureLod(curls,vec3(p.x*.75,h*2.+seed,(p.z+mistHow.z)*.36)+.3,1.);
  float torn=back/chord,v=smoothstep(0.,.45,back)*(1.-smoothstep(.5,1.75,torn+.8*(e.b-.5)))*smoothstep(-.06,.10,s)*(1.-smoothstep(.72,1.04,s))*(1.-.45*sat(s))*(1.-.25*float(j));
  meets(t,v*.17*mistHow.x*(.12+1.7*smoothstep(.70,1.18,m.r*.62+e.r*.5+.10*(mistHow.x-.5))),dn,.25);
 }
}
void main(){
 vec2 st=gl_FragCoord.xy*shake.zw;vec3 ray=sight(st);float l=length(ray);vec3 d=ray/l,q=vec3(dot(d,shipX.xyz),dot(d,shipY.xyz),dot(d,shipZ.xyz));
 seenAt(st,l);
 // Along the craft one looks through all of it at once: from behind it is a breath, so that the wings are seen.
 if(mistHow.y>.01){even_=smoothstep(.45,.85,abs(q.z));vec3 o=from*vec3(1.,1.15,1.)/mistAir.w,e=q*vec3(1.,1.15,1.)/mistAir.w;skirt(o,e,mistHow.y*mix(.40,mix(.085,.17,mistHow.w),smoothstep(.40,.92,abs(q.z))));}
 if(mistHow.x>.01)for(int i=0;i<${TIPS};i++)if(wingAt[i].w>.5)sheets(from,q,wingAt[i].xyz,.17*float(i));
 float cover=max((1.-exp(-sum_))*smoothstep(1.,4.5,near_)-.0008,0.);if(cover<=0.)discard;
 float f=max(0.,dot(d,sunDir));vec3 at=d*near_;
 vec3 light=vec3(.92,.96,1.)*(sunny*(.40*shade_+2.4*pow(f,8.)+.5*pow(f,2.))+skyward*.8+lampair(at)*mix(1.1,.55,mistHow.w));
 frag=vec4((light*air.a+air.rgb)*cover*mistAir.z,cover);
}`;
add({name:'mist',order:-1,jobs:()=>({craftMist:{vertex,fragment}}),
 reset(){mist.tired=0;mist.skirt=mist.sheets=mist.burst=mist.lean=mist.was=0;mist.wide=1},
 tick(dt){
  const M=mist,k=craft,rho=k.rho??1,mach=k.speed/343,damp=(trails.damp??smooth(.30,.85,rho))*(k.down?0:1)*(1-.92*smooth(.25,.8,lava.share)*(1-smooth(120,700,k.agl))); // over a lake of melt the air is dry
  // It stands there while the craft goes through. Whoever lingers at that speed has dried the air round it.
  const near=smooth(.905,.975,mach)*(1-smooth(1.015,1.115,mach));M.tired=Math.max(0,Math.min(1,M.tired+dt*(near>.3?.75:-.16)));
  const beat=.80+.20*Math.sin(k.p[0]*.05+k.p[2]*.043)*Math.sin(k.p[2]*.031-k.p[0]*.037);
  // Double Boost is through in a third of a second. The air it has pressed together there stands round it a while longer, is swept back into a cone,
  // bursts, and is gone within a second: beyond the speed of sound nothing hides the craft.
  if(M.was<1&&mach>=1&&k.over>.1)M.burst=1;M.was=mach;M.burst*=Math.exp(-dt/(M.burst>.6?.8:.22));if(M.burst<.08)M.burst=0;
  const t=clockNow,flick=1+.22*Math.sin(t*23+1.7*Math.sin(t*9.1));
  M.lean+=((k.over>.1?1:0)-M.lean)*ease(k.over>.1?14:1.5,dt);M.wide+=((M.burst>.35?2.1:k.over>.1?1.45:1)-M.wide)*ease(M.burst>.35?5:2,dt);
  M.skirt+=((M.hold?.skirt??damp*Math.max(near*(1-smooth(.55,1,M.tired))*beat,1.25*M.burst*M.burst*flick))-M.skirt)*ease(M.burst>.5?22:k.over>.1?14:9,dt);
  M.sheets+=((M.hold?.sheets??damp*smooth(30,105,trails.load)*smooth(55,120,k.speed)*beat)-M.sheets)*ease(8,dt);
  M.run=(M.run+dt*Math.min(k.speed,400))%4000;
 },
 after(c,e){
  const M=mist;if(M.skirt<.012&&M.sheets<.012||view.seat>.5&&M.skirt<.012)return;const q=c.now,[X,Y,Z]=q.axes;
  wings.fill(0);for(let i=0;i<Math.min(TIPS,spotsOf('tip'));i++){const s=spot('tip',i)?.at;if(s)wings.set([s[0],s[1],s[2],1],4*i)}
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.CULL_FACE);gl.frontFace(gl.CCW);gl.cullFace(gl.BACK);gl.bindVertexArray(null);
  give(F.P.craftMist,{depth:F.depth,...vapourWay(),curls:vapour.curl,...F.skyMaps},{...e.shared,craftAt:q.at,shipX:[...X,0],shipY:[...Y,0],shipZ:[...Z,0],wingAt:wings,mistHow:[M.sheets,M.skirt,M.run,M.lean],mistAir:[lit.sun,lit.open,iris.gain,M.wide],shake:shakeOf(e)});
  gl.drawArrays(gl.TRIANGLE_STRIP,0,14);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);gl.depthMask(true);
 }});

// The small thrusters. Where there is no air to lean on, in hover, near vacuum and at the end of a journey, the craft turns itself by
// short blows of cold gas. Which of them blow is worked out from how its turning changes: each one opens when it would help. So they
// are never seen without the craft answering. Each blow says {type:'puff',i,force} in lost, for the ears.
import {cross3,dot3,ease,smooth,unit} from '../base/maths.js';
import {add} from '../base/systems.js';
import {gl} from '../page/observatory.js';
import {spot,spotsOf} from './spots.js';
import {nose} from '../fly/sim.js';
import {craft,lost} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {drive} from '../fly/drive.js';
import {give} from '../render/draw.js';
import {iris} from '../render/resolve.js';
import {abyss} from '../hole/state.js';
import {seenShape,shakeOf} from '../render/seen.js';
import {lampShape} from '../render/lamps.js';
import {lit} from '../render/scene.js';
import {flightCommon,flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {airShape} from '../sky/air.glsl.js';
import {skyShade} from '../sky/trace.glsl.js';
import {vapour,vapourWay} from '../sky/vapour.js';

export const VALVES=12,valves={on:true,open:0,spent:0,asked:[0,0,0],ask:null}; // spent: how much has been blown of late. asked: the turning acceleration, [pitch, yaw, roll] in radians/s2, tests put their own in ask
const V=Array.from({length:VALVES},()=>({open:false,t:9,front:0,end:0,force:0,need:0,arm:null,way:null}));
let since=0;
const last={axes:null,w:[0,0,0],pace:0},turn=[0,0,0],list={at:new Float32Array(4*VALVES),way:new Float32Array(4*VALVES),how:new Float32Array(4*VALVES),n:0};
const vertex=flightHead+flightCommon+skyShade()+airShape+`
uniform vec4 puffAt[${VALVES}],puffWay[${VALVES}],puffHow[${VALVES}]; // its mouth from the eye, radius; the way it blows, length; how far the front and the end have gone, how dense, how freely it spreads
uniform vec4 puffAir; // light of the disk, open sky, gain, -
flat out int which;flat out vec3 sunny,skyward;flat out vec4 air;
void main(){
 which=gl_InstanceID;vec4 a=puffAt[which],w=puffWay[which],h=puffHow[which];vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
 if(h.z<=.003){gl_Position=vec4(2.,2.,2.,1.);sunny=skyward=vec3(0.);air=vec4(0.);return;}
 // A pane that holds the ball round it.
 vec3 m=a.xyz+w.xyz*w.w*.5;float R=w.w*(.55+.45*h.w),far=length(m);vec3 z=m/far,x=normalize(cross(vec3(0.,1.,.001),z)),y=cross(z,x);
 if(far<R*1.2)gl_Position=vec4(c,0.,1.);else{gl_Position=viewProj*vec4(m+(x*c.x+y*c.y)*R/sqrt(1.-R*R/(far*far)),1.);gl_Position.z=0.;}
 sunny=lampLight()*puffAir.x;skyward=(heavens(vec3(0.,1.,0.),7.)*2.2+vec3(.05,.07,.11))*puffAir.y;air=airTo(a.xyz,max(a.y+eye.y,0.));
}`;
const fragment=flightHead+flightCommon+lampShape+`
uniform vec4 puffAt[${VALVES}],puffWay[${VALVES}],puffHow[${VALVES}],puffAir,shake;
flat in int which;flat in vec3 sunny,skyward;flat in vec4 air;out vec4 frag;
uniform sampler2D depth;uniform highp sampler3D curls;
`+seenShape+`
void main(){
 vec4 a=puffAt[which],w=puffWay[which],h=puffHow[which];
 vec2 st=gl_FragCoord.xy*shake.zw;vec3 ray=sight(st);float l=length(ray);vec3 d=ray/l,z=w.xyz,x=normalize(cross(abs(z.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),z)),y=cross(z,x);
 // In the frame of the cone.
 vec3 o=-a.xyz;o=vec3(dot(o,x),dot(o,y),dot(o,z));vec3 q=vec3(dot(d,x),dot(d,y),dot(d,z));
 float k=mix(.22,.75,h.w),r0=a.w,dz=abs(q.z)<1.e-4?1.e-4:q.z;vec2 t=vec2(-o.z,w.w-o.z)/dz;if(t.x>t.y)t=t.yx;
 float W=r0+k*o.z,A=dot(q.xy,q.xy)-k*k*q.z*q.z,B=dot(o.xy,q.xy)-k*q.z*W,C=dot(o.xy,o.xy)-W*W,D=B*B-A*C;if(abs(A)<1.e-6)A=1.e-6;
 if(D<0.){if(A>0.)discard;}
 else{float s=sqrt(D),e=(-B-s)/A,f=(-B+s)/A;vec2 g=vec2(min(e,f),max(e,f));if(A>0.)t=vec2(max(t.x,g.x),min(t.y,g.y));else if(k*q.z>0.)t.x=max(t.x,g.y);else t.y=min(t.y,g.x);}
 seenAt(st,l);t=vec2(max(t.x,.05),min(t.y,last_));if(t.y<=t.x)discard;
 // In the void nothing slows it and nothing holds it together: a white needle at the valve, and round it single rays that fly apart and are
 // gone after an arm's length. Which ray this is, the place says where the look passes nearest to the middle. A cone that is filled
 // evenly would be a flat pale triangle.
 float sum=0.;
 if(h.w>.01){
  float k2=max(dot(q.xy,q.xy),1.e-4),at=clamp(-dot(o.xy,q.xy)/k2,t.x,t.y),i_=1./sqrt(k2);vec3 p=o+q*at;float s=max(p.z,0.),R=r0+k*s,r=length(p.xy),u=dot(p.xy,vec2(-q.y,q.x))*i_/R,seed=float(which),px=96.*at*lens.x/R; // no ray finer than a pixel
  vec4 e=textureLod(curls,vec3(u*.62+seed*.37,seed*.21,h.x*.010),max(.5,log2(px*.62)+.6)),f=textureLod(curls,vec3(u*1.7,seed*.43+.2,h.x*.022),max(.5,log2(px*1.7)+.6));float ray=smoothstep(.56,1.10,e.g*.70+f.g*.38),far=s/(w.w*(.30+.85*ray*(.5+.6*f.r))),thin=r0/R;
  float here=smoothstep(h.x,h.x-.5,s)*smoothstep(h.y-.3,h.y+.3,s),n=r0*.8+.045*s;
  sum+=h.w*here*openAt(at,.06)*(thin*thin*3.6*exp(-2.6*r*r/(R*R))*min(1.1*R*i_,.5*w.w)*(.10+1.6*ray*sqrt(ray))*smoothstep(1.,.10,far)+1.5*exp(-r*r/(n*n))*min(1.77*n*i_,.4)*exp(-s/.22));
 }
 // In air it is a short hiss that is torn as soon as it is out: threads at first, then rags that curl up and stand still.
 if(h.w<.99){
  float ds=(t.y-t.x)/9.;
  for(int i=0;i<9;i++){
   float at=t.x+ds*(float(i)+.5);vec3 p=o+q*at;float s=p.z,far=s/w.w,R=r0+k*s*mix(.75,1.10,far),r=length(p.xy)/R;if(s<0.||r>1.2)continue;
   float px=96.*at*lens.x;vec4 n=textureLod(curls,vec3(p.xy*1.5,s*.50-h.x*.24)+float(which)*.137,max(1.,log2(px*1.5)+.7)),e=textureLod(curls,vec3(p.xy*3.4,s*1.3-h.x*.55)+.4+float(which)*.21,max(1.2,log2(px*3.4)+.7));
   float here=smoothstep(h.x,h.x-.3,s)*smoothstep(h.y-.2,h.y+.3,s),rag=(n.g-.72)*1.9+(e.g-.72)*1.3,v=smoothstep(.0,1.,1.-r*r*1.1+rag*mix(.7,1.6,far)-.75*far*far-.05)*(.30+1.5*smoothstep(-.25,.45,rag))*here*mix(1.,.22,far)*r0/R*openAt(at,.06)*(1.-h.w)*ds*.95;
   sum+=v;
  }
 }
 sum*=h.z;if(sum<=.002)discard;
 float c=1.-exp(-sum),f=max(0.,dot(d,sunDir));vec3 at=d*t.x;
 vec3 sun_=mix(sunny,vec3(dot(sunny,vec3(.3,.6,.1))),.55);
 vec3 light=vec3(.84,.91,1.)*(sun_*(.55+3.*pow(f,8.))+skyward+lampair(at)*2.2); // crystals of ice, whiter than what lights them
 frag=vec4((light*air.a+air.rgb)*c*puffAir.z,c);
}`;
// What each one does to the craft when it blows: its arm times the push.
function arms(){const n=spotsOf('thruster');for(let i=0;i<VALVES;i++){const s=i<n?spot('thruster',i):null,v=V[i];if(!s){v.arm=null;continue}v.at=s.at;v.way=unit(s.way);v.arm=unit(cross3(s.at,v.way.map(x=>-x)))}}
const spin=(A,B,dt)=>{const w=[0,0,0];for(let k=0;k<3;k++){const c=cross3(A[k],B[k]);for(let m=0;m<3;m++)w[m]+=.5*c[m]/dt}return B.map(a=>dot3(a,w))};
function rates(q,dt){
 // How it is steered. That the hull trembles is no turn, no thruster answers to it.
 const A=last.axes,B=nose(q.yaw,q.pitch,q.roll),w=A&&dt>0?spin(A,B,dt):null;last.axes=B;
 if(!w||Math.hypot(...w)>7){last.w=[0,0,0];last.pace=0;turn.fill(0);return false} // or it was put somewhere else
 const k=ease(11,dt);for(let m=0;m<3;m++){turn[m]+=((w[m]-last.w[m])/dt-turn[m])*k;last.w[m]=w[m]}
 // What a wave or a blast has set rocking is caught.
 const o=craft.rocks;let r=null;if(o&&Math.abs(o[0])+Math.abs(o[1])+Math.abs(o[2])>.15)r=spin(B,nose(q.yaw+.01*o[0],q.pitch+.01*o[1],q.roll+.01*o[2]),.01);
 // Nor to a sway one has to look for.
 last.pace=Math.max(last.pace*Math.exp(-3*dt),Math.hypot(...w),r?Math.hypot(...r):0);const clear_=smooth(.05,.16,last.pace);
 for(let m=0;m<3;m++)valves.asked[m]=clear_*(turn[m]-(r?1.4*r[m]:0));
 return true;
}
add({name:'puffs',order:-3,jobs:()=>({craftPuff:{vertex,fragment}}),
 reset(){last.axes=null;turn.fill(0);valves.asked.fill(0);for(const v of V)Object.assign(v,{open:false,t:9,force:0,end:9})},
 tick(dt,q,c){
  if(!dt)return; // halted: they stand as they were
  valves.spent*=Math.exp(-.6*dt);const ok=rates(q,dt),k=craft,rho=k.rho??1,air=rho*k.speed*k.speed;if(!(since++%12))arms();valves.open=0;
  // With wind under the wings the flaps do it, and the gas of the disk is wind enough. Dead machines do nothing.
  const gas=abyss.on?1-smooth(.004,.04,abyss.gas.rho):1,on=ok&&valves.on&&!k.down&&drive.awake?gas*Math.max(1-smooth(120,900,air),trip.on?1-smooth(200,2000,air):0):0,free=1-smooth(.02,.5,rho),want=valves.ask||valves.asked,X=q.axes,E=c.eye;let n=0,most=0;
  // Radians/s2 it is asked for, as a part of what it can do. Only those that help most blow, so that no two of them work against each other.
  for(const v of V)if(v.arm)most=Math.max(most,v.need=on*Math.max(0,dot3(want,v.arm)*.85-.10*Math.hypot(want[0],want[1],want[2]))/1.1);
  V.forEach((v,i)=>{
   if(!v.arm)return;v.t+=dt;
   const d=v.need<.6*most?0:Math.min(1,v.need);
   if(v.open){v.front+=dt*(42+30*free);v.force+=(Math.max(.35,d)-v.force)*ease(20,dt);if(v.t>.07+.24*d||d<.05&&v.t>.06){v.open=false;v.t=0;v.end=0}}
   else{
    v.end+=dt*(20*Math.exp(-3*v.t)+34*free);v.front+=dt*(12*Math.exp(-3*v.t)+60*free);
    // Its gas is kept for turns that are meant: gusts that shake it get a puff now and then, not one after the other.
    if(d>.20+.55*valves.spent&&v.t>.09+.30*(1-d)){v.open=true;v.t=0;v.front=.1;v.end=-9;v.force=.35+.65*d;valves.spent+=.14;lost.push({type:'puff',i,force:v.force})}
   }
   const L=(1.05+1.6*free)*(.6+.6*v.force),fade=v.open?1:Math.exp(-v.t*(5+16*free))*(1-smooth(.35,.6,v.t));if(v.open)valves.open++;
   if(fade*v.force<.01||v.t>=9||v.end>L)return;
   const at=[0,1,2].map(m=>q.p[m]+X[0][m]*v.at[0]+X[1][m]*v.at[1]+X[2][m]*v.at[2]-E[m]),way=[0,1,2].map(m=>X[0][m]*v.way[0]+X[1][m]*v.way[1]+X[2][m]*v.way[2]),o=4*n++;
   list.at.set([...at,.035],o);list.way.set([...way,L],o);list.how.set([v.front,v.end,(8+72*free)*v.force*fade,free],o);
  });
  list.n=n;
 },
 after(c,e){
  if(!list.n)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.bindVertexArray(null);
  give(F.P.craftPuff,{depth:F.depth,...vapourWay(),curls:vapour.curl,...F.skyMaps},{...e.shared,puffAt:list.at,puffWay:list.way,puffHow:list.how,puffAir:[lit.sun,lit.open,iris.gain,0],shake:shakeOf(e)});
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,list.n);gl.disable(gl.BLEND);gl.depthMask(true);
 }});

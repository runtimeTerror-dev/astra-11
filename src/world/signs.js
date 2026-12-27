// What goes before a blast and what comes down after it. Before: jets of steam, then of black ash out of the crater, ever more of them, and
// rock that breaks off the shaken flanks and rolls down in its own dust. After: ash that falls, thin and light brown at first, then so thick
// that it is red black in it. And what ash does to a craft: engines that cough, fire on the tips of its wings.
import {mix,smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {gl} from '../page/observatory.js';
import {give,givePose} from '../render/draw.js';
import {burst,source} from '../render/grains.js';
import {meshProgram} from '../render/programs.js';
import {iris} from '../render/resolve.js';
import {seenShape,shakeOf} from '../render/seen.js';
import {flatHead,flightCommon,flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {craftKit} from '../craft/craft.js';
import {drive} from '../fly/drive.js';
import {nose} from '../fly/sim.js';
import {craft,lost,view} from '../fly/state.js';
import {vapour,vapourPick,vapourWay,windAt} from '../sky/vapour.js';
import {volumeHead} from '../sky/volumes.js';
import {puff} from './heap.js';
import {heightIn} from './site.js';
import {sunDir} from '../sky/turn.js';
import {winds} from './winds.js';

// ash: how much of it is round the craft, 0 to 1; glow: of the crater there; choke: how badly each engine stumbles over it, 0 to 1. quiet: how
// much of the ash is of a quiet plume, which has its own picture (sky/plume.glsl.js) and only wants the rags in it that are close by.
export const signs={ash:0,quiet:0,glow:0,fire:0,shade:0,choke:[0,0,0,0],gone:[0,0,0]};
const luck=(a,b)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x)};
// Where the flanks are steepest: that is where it breaks off. Once for a site.
function edges(o){
 const s=o.site,H=(x,z)=>heightIn(s,o.p[0]+x,o.p[2]+z),l=[];
 for(let i=0;i<220;i++){const a=i*2.39996,r=o.v.rim*(1.05+2.6*luck(i,3)),x=Math.cos(a)*r,z=Math.sin(a)*r,e=(H(x+50,z)-H(x-50,z))/100,n=(H(x,z+50)-H(x,z-50))/100;if(H(x,z)>o.p[1]*.2)l.push({x,z,steep:Math.hypot(e,n)})}
 return l.sort((a,b)=>b.steep-a.steep).slice(0,44);
}
// A fall runs down the steepest way, faster and faster, and leaves its dust standing over it.
function fall(o,size,from){
 const s=o.site,l=s.edges||=edges(o);if(!l.length)return;const q=from||l[Math.floor(Math.random()*l.length)],H=(x,z)=>heightIn(s,o.p[0]+x,o.p[2]+z);let x=q.x+60*(Math.random()-.5),z=q.z+60*(Math.random()-.5),v=9,t=0;
 const at=[o.p[0]+x,o.p[1]+0,o.p[2]+z],n=5+Math.floor(4*size);at[1]=H(x,z);lost.push({type:'slide',p:at,size:.10+.25*size});
 for(let i=0;i<n;i++){
  const e=(H(x+30,z)-H(x-30,z))/60,m=(H(x,z+30)-H(x,z-30))/60,g=Math.hypot(e,m)||1e-3;if(g<.12)break;
  const wx=-e/g,wz=-m/g,p=[o.p[0]+x,H(x,z)+3,o.p[2]+z],R=(16+34*size)*(.6+.8*Math.random());
  puff({p,v:[wx*v*.55,3+4*Math.random(),wz*v*.55],r:[R*.22,R],life:9+7*Math.random(),wait:t,dense:.9,rise:1.4});
  if(o.far<5000)burst('chip',10+30*size,{p,way:[wx,.5,wz],spread:.6,fast:[v*.5,v*1.5],r:R*.3,size:[.12,.9],life:[2,5],tint:[.05,.045,.042],cover:1});
  const d=34+26*Math.random();x+=wx*d;z+=wz*d;t+=d/v;v=Math.min(34,v+7*g);
 }
}
// A jet leaves the crater like a cock's tail: many clots at once, each its own way, white while it is water that boils, black later.
function jet(o,k){
 const n=5+Math.floor(5*k),a=Math.random()*6.283,lean=.06+.34*Math.random(),v0=mix(60,150,k)*(.7+.6*Math.random()),steam=Math.random()<.65-1.1*k?.8:0,r=o.v.rim*.25,x=Math.cos(a+2)*r*Math.random(),z=Math.sin(a+2)*r*Math.random();
 for(let i=0;i<n;i++){const u=i/n,w=a+(Math.random()-.5)*1.3,q=lean*(.5+Math.random()),v=v0*(1-.62*u)*(.85+.3*Math.random());
  puff({p:[o.p[0]+x,o.p[1]+Math.max(30,o.v.deep*.55),o.p[2]+z],v:[Math.cos(w)*Math.sin(q)*v,Math.cos(q)*v,Math.sin(w)*Math.sin(q)*v],r:[14+10*u,mix(48,105,k)*(.6+.8*Math.random())*(1+.5*u)],life:9+8*Math.random(),steam,heat:steam?0:.55*k*(1-u),dense:1,rise:steam?6:2.5,wait:.05*i})}
 if(k>.3)burst('ember',700*k,{p:[o.p[0]+x,o.p[1]+40,o.p[2]+z],way:[Math.cos(a)*lean,1,Math.sin(a)*lean],spread:.22,fast:[v0*.5,v0*1.3],r:r*.3,size:[.2,1.3],life:[3,8],heat:[.40,.85]});
}
// One that spits: every half minute a bang, a sheaf of glowing rags, some large ones with their smoke, and a dark clot over it. The rest of the time
// it only breathes. stones: gives back the stones of a throw (bombs.js), so that nobody has to be asked for them here.
export function spit(o,dt,stones){
 const S=o.signs||={next:3+9*Math.random()};if((S.next-=dt)>0||o.far>30000)return;S.next=11+24*Math.random();
 const k=.25+.75*Math.random(),at=[o.p[0],o.p[1]+30,o.p[2]];S.flash=k;lost.push({type:'eruption',p:at,size:.10+.16*k});jet(o,.12+.5*k);stones(Math.round(5+13*k),[70+30*k,110+70*k]);
 burst('ember',2600*k,{p:at,way:[.12*(Math.random()-.5),1,.12*(Math.random()-.5)],spread:.17,fast:[45,120+80*k],r:o.v.rim*.06,shape:'disk',size:[.15,1.1],life:[3,10],heat:[.40,.85],cover:1});
}
// One with a plug of tough lava in its throat that is pushed out and breaks: glowing blocks come down its flank in their own dust, now here, now there.
export function crumble(o,dt){
 const S=o.signs||={next:2+5*Math.random()};if((S.next-=dt)>0||o.far>20000)return;S.next=4+13*Math.random()*Math.random();
 const s=.3+.7*Math.random(),l=o.site.edges||=edges(o);if(!l.length)return;const q=l[Math.floor(Math.random()*Math.min(9,l.length))],p=[o.p[0]+q.x,heightIn(o.site,o.p[0]+q.x,o.p[2]+q.z)+4,o.p[2]+q.z],r=Math.hypot(q.x,q.z);
 fall(o,s,q);burst('ember',500*s,{p,way:[q.x/r,.15,q.z/r],spread:.45,fast:[4,34],r:9+12*s,shape:'ball',size:[.15,1.3],life:[3,9],heat:[.40,.75],cover:1});
 if(s>.75)jet(o,.10);
}
// In every frame for a volcano that is about to break out or has done so. before: seconds that the trembling lasts.
export function tremble(o,dt,before){
 const S=o.signs||={jet:3,fall:1};
 if(o.t<0&&o.far<45000){
  const k=smooth(-before,-3,o.t);
  if((S.fall-=dt)<=0){S.fall=mix(5,.9,k)*(.5+Math.random());if(o.far<16000)fall(o,k*Math.random())}
  if((S.jet-=dt)<=0){S.jet=mix(9,1.5,k)*(.5+Math.random());if(k>.05)jet(o,k)}
 }
 // The blast and the trembling that follows it bring down more.
 else if(o.t>0&&o.t<40&&o.far<14000&&(S.fall-=dt)<=0){S.fall=.5+o.t*.12*Math.random();fall(o,Math.max(.3,1-o.t/40)*Math.random())}
}
// How much ash the quiet plumes have where p is, and in signs.fire how much of the glow of their crater: the same line and the same girth as in
// plume.glsl.js.
export function plumeAsh(p){
 let most=0;signs.fire=0;
 for(const e of vapour.vents){
  if(e.ash<.3||(e.hush||0)>.9)continue;const x=p[0]-e.p[0],y=p[1]-e.p[1],z=p[2]-e.p[2],R=e.drift+e.end+e.r;if(x*x+z*z>R*R||y>e.rise*1.2+e.end||y<-60)continue;
  const w=windAt([e.p[0],e.p[1]+e.rise*.45,e.p[2]]),l=Math.hypot(w[0],w[2])||1,a=(x*w[0]+z*w[2])/l,b=(x*w[2]-z*w[0])/l;let near=9,at=0,a0=0,y0=0;
  for(let i=1;i<=16;i++){
   const s=i/16,a1=e.drift*s*s*(.4+.6*s),y1=e.rise*s*(1.5-.5*s),u=a1-a0,v=y1-y0,k=Math.min(1,Math.max(0,((a-a0)*u+(y-y0)*v)/(u*u+v*v))),m=s-(1-k)/16;
   const d=Math.hypot(a-a0-u*k,y-y0-v*k,b)/(1.2*mix(e.r,e.end,m));if(d<near){near=d;at=m}a0=a1;y0=y1;
  }
  const is=Math.min(1,e.ash)*smooth(.95,.50,near)*(1-smooth(.25,1,at))*Math.min(1,.25+e.r/90)*(1-(e.hush||0));
  if(is>most){most=is;signs.fire=(e.glow||0)*Math.exp(-Math.max(0,y)/(4*e.r))}
 }
 return most;
}
// ---- What ash does to the craft: engines swallow it and stumble, each by itself, and the air that it has charged runs off the tips of the wings
// in brushes of thin fire: threads that fork, jump and are gone.
const TIPS=5,tips={at:new Float32Array(4*TIPS),way:new Float32Array(4*TIPS),p:Array.from({length:TIPS},()=>[0,0,0]),clock:0,on:0};
export const tipVertex=`
uniform vec4 tipAt[${TIPS}],tipWay[${TIPS}]; // from the eye to the tip, how strong; which way the air pulls it, its own number
out vec2 at_;flat out vec3 me_; // metres along it and across; strength, number, metres to a pixel
void main(){
 at_=vec2(0.);me_=vec3(0.);gl_Position=vec4(2.,2.,2.,1.);vec4 p=tipAt[gl_InstanceID],w=tipWay[gl_InstanceID];float far=length(p.xyz);if(p.w<=0.||far<.3)return;
 vec3 d=p.xyz/far,x=w.xyz-d*dot(w.xyz,d);float k=length(x);x=k>.02?x/k:normalize(cross(d,vec3(0.,1.,.01)));
 at_=vec2(mix(-.35,.95,float(gl_VertexID&1)),mix(-.65,.65,float(gl_VertexID>>1)));me_=vec3(p.w,w.w,far*lens.x);
 gl_Position=onScreen(p.xyz+x*at_.x*max(k,.5)+cross(d,x)*at_.y);
}`;
export const tipFragment=seen=>`
in vec2 at_;flat in vec3 me_;uniform sampler2D depth;uniform vec4 shake,tipAir;out vec4 frag; // tipAir: seconds, gain
`+seen+`
float dice_(float a,float b){return fract(sin(a*12.9898+b*78.233)*43758.5453);}
float bright_=0.,soft_=0.,thick_;
void piece(vec2 a,vec2 b,float k){
 vec2 v=b-a,q=at_-a;q-=v*sat(dot(q,v)/max(dot(v,v),1.e-7));float d=dot(q,q);bright_=max(bright_,k*exp(-d/(thick_*thick_)));soft_=max(soft_,k*exp(-sqrt(d)/.045));
}
void main(){
 // As thin as a hair, but most of a pixel at least; what is thinner is fainter.
 thick_=max(.004,.60*me_.z);float thin=mix(1.,.55,smoothstep(.004,.03,me_.z)),root=0.;
 for(int j=0;j<5;j++){
  // Each has its own beat, and in many beats there is none.
  float J=float(j),beat=tipAir.x*(11.+9.*dice_(J,me_.y))+7.*dice_(J+3.,me_.y),s=mod(floor(beat),997.)+J*131.+me_.y*17.,age=fract(beat);if(dice_(s,1.)>.25+.60*me_.x)continue;
  float k=exp(-1.8*age)*(.45+.55*dice_(s,2.)),turn=(dice_(s,3.)-.5)*2.6,pace=(.30+.95*dice_(s,4.)*dice_(s,5.))*(.5+.5*me_.x)/7.;vec2 p=vec2(0.);root+=k;
  for(int i=0;i<7;i++){
   float f=float(i),t=1.-f/7.5;turn=turn*.93+(dice_(s,6.+f)-.5)*1.5;vec2 g=p+vec2(cos(turn),sin(turn))*pace*(.5+dice_(s,14.+f));piece(p,g,k*t);
   if(i>0&&dice_(s,22.+f)<.6){
    float u=turn+(dice_(s,30.+f)<.5?-1.:1.)*(.45+.7*dice_(s,38.+f));vec2 a=p;
    for(int m=0;m<3;m++){float M=float(m);u+=(dice_(s,46.+f*3.+M)-.5)*1.4;vec2 b=a+vec2(cos(u),sin(u))*pace*(.75-.17*M)*(.5+dice_(s,70.+f*3.+M));piece(a,b,k*t*(.50-.13*M));a=b;}
   }
   p=g;
  }
 }
 vec2 st=gl_FragCoord.xy*shake.zw;vec3 ray=sight(st);float l=length(ray),far=me_.z/lens.x,r=length(at_);seenAt(st,l);
 vec2 e=smoothstep(vec2(.95,.65),vec2(.75,.45),abs(at_))*smoothstep(-.35,-.20,at_.x);
 vec3 c=vec3(1.,.95,1.22)*3.2*thin*bright_+vec3(.42,.34,1.)*(.16*soft_+root*(.10*exp(-r/.07)+.022*exp(-r/.22)));
 frag=vec4(c*(e.x*e.y*me_.x*tipAir.y*openAt(far,.25)),0.);
}`;
function suffer(dt,q){
 const S=signs,a=S.ash,k=Math.exp(-dt/.28);let any=0;
 for(let i=0;i<4;i++){
  if(a>.22&&!craft.down&&Math.random()<2.1*(a-.18)*dt*(.4+craft.thrust+craft.boost)){S.choke[i]=.55+.45*Math.random();lost.push({type:'cough',i})}
  else S.choke[i]*=k;
  if(S.choke[i]<.01)S.choke[i]=0;any+=S.choke[i];
 }
 // Others say too how sick an engine is; only the worse of both counts, and what was not mine I leave alone.
 if(any||S.mine){for(let i=0;i<4;i++)drive.sick[i]=Math.max(S.choke[i],Math.min(drive.sick[i],S.mine?S.choke[i]:1));S.mine=any>0}
 const T=tips,much=q&&!craft.down?smooth(.28,.75,a):0;T.on=0;if(!much)return;T.clock=(T.clock+dt)%600;
 for(let i=0;i<TIPS;i++){
  const e=craftKit.socket('tip',i),o=4*i;T.at[o+3]=0;if(!e)continue;T.on=i+1;T.at[o+3]=much;T.way[o+3]=i+1;
  // Outward, off the end of the wing, and with the wind of the flight.
  const u=e.at[0],w=e.at[1]*.5,l=Math.hypot(u,w)||1,X=q.axes,W=e.way||[0,0,-1];
  for(let j=0;j<3;j++){T.p[i][j]=q.p[j]+X[0][j]*e.at[0]+X[1][j]*e.at[1]+X[2][j]*e.at[2];T.way[o+j]=.80*(X[0][j]*u+X[1][j]*w)/l+.60*(X[0][j]*W[0]+X[1][j]*W[1]+X[2][j]*W[2])}
 }
}
// ---- The ash round the craft: flakes that drift by, and a haze that hides the country and shuts out the light.
let flakes=null,shreds=null;
export function ashFall(ash,dt){
 const S=signs;S.ash=ash;
 const hot=ash*Math.min(1,S.glow);
 if(hot<.03){if(shreds){shreds.end();shreds=null}}
 else{
  // Over a crater glowing shreds rise among them.
  if(!shreds)shreds=source('ember',{spread:.5,fast:[2,16],jitter:3,shape:'ball',size:[.05,.42],life:[1.5,4],heat:[.34,.66],vary:.6});
  const v=craft.v,q=view.p;shreds.p=[q[0]+v[0]*.8,q[1]+v[1]*.8-12,q[2]+v[2]*.8];shreds.v=[winds.feel.v[0],8,winds.feel.v[2]];shreds.way=[0,1,0];shreds.r=45+.3*Math.hypot(...v);shreds.rate=420*hot;
 }
 if(ash<=.01){if(flakes){flakes.end();flakes=null}return}
 const v=craft.v,q=view.p;if(!flakes)flakes=source('flake',{spread:2,fast:[0,.6],jitter:.4,r:26,shape:'ball',size:[.004,.019],life:[1.2,3.5],tint:[.075,.058,.047],vary:.6,cover:.8});
 // They hang in the air of the place, so they are let go ahead of whoever flies toward them.
 flakes.p=[q[0]+v[0]*.45,q[1]+v[1]*.45,q[2]+v[2]*.45];flakes.v=[winds.feel.v[0],-1.5,winds.feel.v[2]];flakes.r=16+.16*Math.hypot(...v);flakes.rate=Math.min(9000,14000*ash*(1-.6*ash));
}
export const veilShape=head=>head+`
uniform vec4 thick_; // ash at the eye, metres that it reaches at most, how much of the light comes through, how much of it is a quiet plume's
uniform vec3 sunAt,fire,blows; // glow of the crater; how far the air has gone since the ash began
void main(){
 if(!lineOfSight())discard;
 // Billows of it hang in the air of the place, so whoever flies has them rush by, the near ones fastest. They have edges, and a side that looks
 // to the light: down where the crater glows, else to the disk.
 vec3 to_=mix(sunAt,vec3(0.,-1.,0.),sat(fire.r*4.))*.085;float c=dot(way,sunAt),up=way.y*.5+.5,dice=white(gl_FragCoord.xy),before=0.;
 fade=1.;Sum s=Sum(vec4(0.),1.,0.,0.);
 vec3 l0=lampLight()*vec3(.215,.156,.112)*(.24+.18*c*c+1.0*exp(-5.*(1.-c)))*thick_.z+vec3(.020,.017,.017)*(.4+up)*(.25+.75*thick_.z)+fire*(.12+1.2*pow(1.-up,1.4))*(1.-.45*thick_.w);
 // In a quiet plume over its crater it hangs in curtains, and between them one sees out: down to the crust, over to the wall and its lip.
 float veiled=1.;if(thick_.w>0.){vec3 h=vec3(home.x,eye.y,home.z)-blows;vec4 g=textureLod(curl,(h+way*170.)/820.+.31,1.),k=textureLod(curl,(h+way*150.)/250.+g.bab*.3,1.);veiled=mix(1.,mix(.03,1.35,smoothstep(.47,.60,g.b+.42*(k.r-.72))),thick_.w);}
 for(int i=0;i<7;i++){
  float from=9.*exp2(float(i)*1.02),t=min(from*(1.25+.5*dice),thick_.y),b=min(end,from*2.03);if(b<=before)break;
  vec3 u=(vec3(home.x,eye.y,home.z)+way*min(t,end)-blows)*vec3(1.,.72,1.)/(80.+from*1.35);
  vec4 n=textureLod(curl,u,1.),m=textureLod(curl,u*3.7+n.bab*.3,1.),o=textureLod(curl,u+to_,1.),r=textureLod(curl,(u+to_*.4)*3.7+n.bab*.3,1.);
  float x=(n.b-.5)*2.5+(n.r-.72)*1.1+(m.r-.72)*1.35,y=(o.b-.5)*2.5+(o.r-.72)*1.1+(r.r-.72)*1.35,rag=smoothstep(.06,.25,x);
  put(s,max(min(t,end),3.),1.-exp(-thick_.x*mix(.13,6.5,rag)*(i<2?1.:veiled)*(b-before)),l0*mix(1.,clamp(mix(.40,.26,thick_.w)+mix(2.8,4.4,thick_.w)*(x-y),.03,2.8),rag));before=b;if(end<=b)break;
 }
 if(before<end&&before<thick_.y)put(s,before,1.-exp(-thick_.x*veiled*(min(end,thick_.y)-before)),l0);
 if(s.c.a<=0.)discard;leave(s,vec3(0.));
}`;
add({name:'ash',order:11,
 jobs:()=>({ashVeil:meshProgram(flatHead,flightHead+flightCommon+veilShape(volumeHead())),tipFire:meshProgram(flightHead+flightCommon+tipVertex,flightHead+flightCommon+tipFragment(seenShape))}),
 // The nearest of all that hangs in the air.
 far(c,flip){return signs.ash>.004&&flip>0?1:undefined},
 volume(c,e){
  const P=F.P.ashVeil,a=signs.ash*(1-.5*signs.quiet);givePose(P,c);
  give(P,e.maps,{...e.vars,thick_:[a*a*a/150+a*a/2400,mix(9000,900,a),Math.exp(-2.6*a*a)*(1-.8*signs.shade)*(1-.7*signs.quiet),signs.quiet],fire:[.9*signs.glow*a,.13*signs.glow*a,.016*signs.glow*a],blows:signs.gone,sunAt:sunDir});
  gl.disable(gl.CULL_FACE);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
 },
 tick(dt,q){const S=signs,w=winds.feel.v;if(S.ash<.004)S.gone.fill(0);else{S.gone[0]+=w[0]*dt;S.gone[1]-=6*dt;S.gone[2]+=w[2]*dt}suffer(dt,q)},
 // At full size over the finished picture, for they are thin and last three pictures.
 after(c,e){
  const T=tips;if(!T.on)return;for(let i=0;i<T.on;i++)for(let j=0;j<3;j++)T.at[4*i+j]=T.p[i][j]-c.eye[j];
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(false);gl.bindVertexArray(null);
  give(F.P.tipFire,{depth:F.depth,...vapourWay()},{...e.shared,...vapourPick(),tipAt:T.at,tipWay:T.way,tipAir:[T.clock,iris.gain,0,0],shake:shakeOf(e)});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,T.on);
  gl.disable(gl.BLEND);gl.depthMask(true);
 },
 // An engine that stumbles lets go for a moment, and the others turn the craft toward it.
 force(c,dt,out){
  const C=signs.choke,s=C[0]+C[1]+C[2]+C[3];if(!s||c.down)return;const N=nose(c.yaw,c.pitch,0)[2],a=-s*(1.5+5*c.thrust+7*c.boost);for(let i=0;i<3;i++)out.a[i]+=N[i]*a;
  out.turn[0]+=(C[1]+C[3]-C[0]-C[2])*2.2;out.turn[1]+=(C[0]+C[1]-C[2]-C[3])*1.4;out.turn[2]+=(C[0]+C[2]-C[1]-C[3])*1.6;
 },
 free(){signs.ash=0;signs.choke.fill(0);tips.on=0;if(flakes){flakes.end();flakes=null}if(shreds){shreds.end();shreds=null}}});

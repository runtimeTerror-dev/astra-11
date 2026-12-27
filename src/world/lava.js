// Lava outside its picture, which is world/lava.glsl.js: when it is drawn, how its plates are kept going, what it throws on its surroundings, and
// what whoever stands on it or flies over it may ask.
import {ease,smooth,wrap} from '../base/maths.js';
import {part} from '../base/detail.js';
import {clamp,gl,PI,surface} from '../page/observatory.js';
import {add} from '../base/systems.js';
import {air,drop,flatPass,give} from '../render/draw.js';
import {flatHead,flightHead} from '../render/shared.glsl.js';
import {flatJob,flightJob,meshProgram} from '../render/programs.js';
import {F} from '../render/targets.js';
import {clockNow} from '../fly/sim.js';
import {craft,view} from '../fly/state.js';
import {bedShade,FELT,feltShade,lavaShade,layShade,levelShade,ranShade,RUN,runShade,runText,SPOTS,TOLD} from './lava.glsl.js';
import {askFor,groundAt,meltAll,meltAt,meltFrom} from './ground.js';
import {land,landVars} from './land.js';
import {makePlates,plateParts} from './plates.js';
import {tellGround} from './look.js';

// lit: what the melt throws on its surroundings, for whoever lights something. melted: its mean brightness round the lens, 1 is that of a calm river. ground: its
// light from below at the craft as [r,g,b], to be added to that of the rock, null where there is none. lean: where that light comes from, x and z.
// spots: [x, z on the chart, red, height] of places near the lens where melt lies bare, SPOTS[0]² of them, red 0 where none was found.
// v: how the lava runs under the craft. flux: heat that reaches the craft from below, kW/m². open: how much bare melt there is around it, 0 to 1. mid: where the middle of that is.
// floes: such as could founder now, [number, x, z on the chart, metres to its rim] sixteen times.
// fields: how much bare melt there is in the fields up to each one, all added up. field(a) gives the place of one, a from 0 to 1, a hot one rather than a cool one.
// share, bare: how much of the fields around the craft is lava, and how much of them bare melt. near: 0 to 1, is there any within two kilometres, and is the lens low enough.
// much: how much of the country within two kilometres is lava.
export const lava={lit:{melted:1,ground:null,lean:[0,0]},plates:null,run:null,awake:false,wide:0,felt:null,spots:new Float32Array(4*SPOTS[0]**2),floes:new Float32Array(4*FELT[0]),fields:new Float32Array(FELT[0]**2),v:[0,0],flux:0,open:0,share:0,bare:0,mid:[0,0,0],near:0,much:0};
part('lava','Lava');
const plateJobs=()=>Object.fromEntries(Object.entries(plateParts(runText)).map(([k,j])=>[k,j.plain?flatJob(j.fragment):meshProgram(j.vertex||flatHead,flightHead+(j.vertex?'':'in vec2 uv;\n')+j.fragment)]));
let stale=2;air.ranFor=[0]; // seconds that the melt has run since the last picture, for the resolve
// How the lava runs around the lens, see world/lava.glsl.js: the bed, the level on it, twice, and the speed that follows. The square closes on itself
// and goes along with the lens; the level finds itself in a few steps a frame, and in many at once where nothing was known before.
function makeRun(){
 const [n]=RUN,make=(fmt,filter,w=n,h=n)=>{const t=surface(w,h,fmt);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,filter);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.REPEAT);return t};
 return {bed:make(gl.RG32F,gl.NEAREST),level:make(gl.RG32F,gl.NEAREST),last:make(gl.RG32F,gl.NEAREST),speed:make(gl.RGBA16F,gl.LINEAR),felt:make(gl.RGBA32F,gl.NEAREST,FELT[0],TOLD),from:[0,0,0,0],how:[0,0,0,0],lens:[0,0,0,0],known:false,turn:0};
}
function runWindow(eye,rounds,high){
 const [n,s]=RUN,R=lava.run,v=landVars(eye),{from,how,lens}=R;let moved=!R.known||!(R.turn++%30);
 for(let i=0;i<2;i++){const c=Math.round(eye[2*i]/s)-n/2;if(c!==from[i])moved=true;from[i]=c;if(!R.known)from[2+i]=c}
 lens[0]=eye[0];lens[1]=eye[2];
 if(moved)flatPass(F.P.lavaBed,R.bed,{height:land.height,soil:land.soil},{from,lensAt:lens,tiles:v.tiles,landAt:v.landAt});
 for(let i=0;i<rounds;i++){
  how[0]=R.known?0:1;flatPass(F.P.lavaLevel,R.last,{bed:R.bed,was:R.level},{from,how});[R.level,R.last]=[R.last,R.level];from[2]=from[0];from[3]=from[1];R.known=true;
 }
 how[1]=clockNow%4096;how[2]=.15+.85*high;flatPass(F.P.lavaRun,R.speed,{bed:R.bed,was:R.level},{from,how});
}
// ---- what it gives off
// The red of a calm river, and how much brighter than its mean colour the melt lights what hangs over it: the camera sees only a part of its range.
const REST=new Float32Array(4),CALM=.11,GLOW=[1.5,.30,.055],want={melted:1,red:0,lean:[0,0],flux:0,open:0,v:[0,0]};
// Where bubbles and embers are wanted: before the lens rather than behind it, and farther out from higher up.
function aheadOf(eye){
 const f=view.axes[2],high=Math.max(2,eye[1]-groundAt(eye[0],eye[2])),l=Math.hypot(f[0],f[2])||1,far=f[1]<-.75?high*-f[1]*.3:Math.min(26+1.5*high,150),k=SPOTS[1]*clamp(high/22,1,2.4);
 return [f[0]/l*far,f[2]/l*far,k];
}
function listen(eye,p){
 const L=lava,R=L.run,v=landVars(eye),near=Math.hypot(craft.p[0]-eye[0],craft.p[2]-eye[2])<200,at=near?craft.p:eye,x=eye[0],z=eye[2],o=[at[0]-x,at[2]-z,p.first,L.asked=(L.asked||0)%9973+1],{vars,maps}={vars:p.vars(eye),maps:p.maps()};
 flatPass(F.P.lavaFelt,R.felt,{height:land.height,soil:land.soil,relief:maps.relief,nearest:maps.nearest,plateTable:maps.plateTable,lavaRun:R.speed},{pool:vars.pool,tiles:v.tiles,landAt:v.landAt,runFrom:flowFrom(p),sheetAt:vars.sheetAt,sheetLag:vars.sheetLag,seat:vars.seat,middle:o,ahead:aheadOf(eye)});
 askFor(R.felt.f,FELT[0],TOLD,d=>{if(lava.run===R)hearIt(d,x,z,x+o[0],z+o[1])});
}
// d: what world/lava.glsl.js wrote, with the lens at x, z and the middle of the fields at mx, mz.
function hearIt(d,x,z,mx,mz){
 const [n,s]=FELT,L=lava,S=L.spots,y=craft.p[1],A=s*s/PI,first=!L.felt;let W=0,r=0,q=0,m=0,lx=0,lz=0,M=0,Q=0,B=0,H=0,rim=0,cx=0,cz=0,cy=0,open=0;
 for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
  // How much of all that lies under the craft is this field: that of a piece of an endless floor.
  const a=d[k],b=d[k+1],c=d[k+2],dx=(i+.5-n/2)*s,dz=(j+.5-n/2)*s,h=Math.max(y-d[k+3],0),h2=h*h+A,R=dx*dx+dz*dz+h2,w=A*h2/(R*R);
  L.fields[k/4]=B+c;W+=w;r+=w*b;m+=w*a;q+=w*c;const l=b/(R*Math.sqrt(R));lx+=l*dx;lz+=l*dz;H+=b/R;M+=a;Q+=b;B+=c;if(!i||!j||i===n-1||j===n-1)rim+=b;
  const g=c/(dx*dx+dz*dz+900);cx+=g*dx;cz+=g*dz;cy+=g*d[k+3];open+=g;
 }
 const o=want,rest=Math.max(0,1-W);o.melted=M>.6?clamp(Q/M/CALM,.2,3):1;o.red=r+rest*rim/(4*n-4);const l=H>1e-9?1/H:0;o.lean[0]=lx*l*Math.sqrt(A);o.lean[1]=lz*l*Math.sqrt(A);
 o.flux=14*m+218*q;L.share=M/(n*n);L.bare=B/(n*n);o.open=Math.min(1,open*18);if(open>1e-6){L.mid[0]=mx+cx/open;L.mid[2]=mz+cz/open;L.mid[1]=cy/open}
 const c=4*(n*n+(n/2)*n+n/2);o.v[0]=(d[c]+d[c-4]+d[c-4*n]+d[c-4*n-4])/4;o.v[1]=(d[c+1]+d[c-3]+d[c-4*n+1]+d[c-4*n-3])/4;
 for(let k=0,f=8*n*n;k<S.length;k+=4){S[k]=x+d[f+k];S[k+1]=z+d[f+k+1];S[k+2]=d[f+k+2];S[k+3]=d[f+k+3]}
 for(let k=0,f=4*n*(TOLD-1),o=L.floes;k<o.length;k+=4){o[k]=d[f+k];o[k+1]=x+d[f+k+1];o[k+2]=z+d[f+k+2];o[k+3]=d[f+k+3]}
 L.felt={d,x:mx,z:mz};if(first)settle(1);
}
// Toward what was heard last, so that nothing flickers.
function settle(k){
 const L=lava,o=want,to=(a,b)=>a+(b-a)*k;L.lit.melted=to(L.lit.melted,o.melted);L.flux=to(L.flux,o.flux);L.open=to(L.open,o.open);for(let i=0;i<2;i++){L.lit.lean[i]=to(L.lit.lean[i],o.lean[i]);L.v[i]=to(L.v[i],o.v[i])}
 L.red=to(L.red||0,o.red);const g=L.lit.ground||(L.lit.ground=[0,0,0]);for(let i=0;i<3;i++)g[i]=L.red*GLOW[i];
}
function forget(){const L=lava,o=want;L.felt=L.lit.ground=null;o.melted=L.lit.melted=1;o.red=L.red=o.flux=L.flux=o.open=L.open=0;for(const q of [o.lean,L.lit.lean,o.v,L.v])q[0]=q[1]=0;L.spots.fill(0);L.floes.fill(0)}
// eye: where the lens is. All that a step of the plates has to know about the country.
const wide=RUN[0]*RUN[1],flowFrom=p=>[wrap(p.origin[0],wide),wrap(p.origin[1],wide),0,0],flow=eye=>p=>{const v=landVars(eye);return {maps:{lavaRun:lava.run.speed,soil:land.soil},vars:{tiles:v.tiles,landAt:v.landAt,runFrom:flowFrom(p)}}};
add({name:'lava',
 jobs:()=>({lava:flightJob(lavaShade()),lavaLay:flatJob(layShade),lavaBed:flatJob(bedShade),lavaLevel:flatJob(levelShade),lavaRun:flatJob(runShade),lavaRan:flatJob(ranShade),lavaFelt:flatJob(feltShade),...plateJobs()}),
 reset(why){if(why==='cut'){stale=Math.max(stale,1);forget()}},
 tick(dt){lava.near+=(lava.wide-lava.near)*ease(1.2,dt);if(lava.felt){if(!lava.awake)forget();else settle(ease(.9,dt))}},
 before(c,e){
  const eye=c.eye,L=lava;if(!L.plates){L.run=makeRun();L.plates=makePlates({gl,P:F.P,give});stale=2}
  const p=L.plates,high=eye[1]-groundAt(eye[0],eye[2]),far=meltFrom();L.awake=high<3000&&far<1e9;L.much=L.awake?meltAll():0;L.wide=L.awake?smooth(3000,1300,high):0;if(stale)L.near=L.wide;
  air.ranFor[0]=L.awake&&!stale?Math.min(e.dt,.1):0;
  if(!L.awake&&stale<2)return;
  gl.disable(gl.BLEND);if(stale)L.run.known=false;runWindow(eye,stale?240:6,smooth(1500,500,high));const more=flow(eye),t=clockNow%4096;
  if(stale){if(stale>1)p.begin(eye,t,more,24);else p.ahead(eye,t,more,12);stale=0;if(L.awake)listen(eye,p);return}
  p.step(eye,Math.min(e.dt,.1),t,more,high,L.v,far>400||high>210);if(!(L.run.turn&7))listen(eye,p);
 },
 free(){if(half){drop(half);half=null}lava.plates?.free();if(lava.run)for(const k of ['bed','level','last','speed','felt'])drop(lava.run[k]);if(F.ran){drop(F.ran);F.ran=null}lava.plates=lava.run=null;air.ranFor[0]=0;forget()}
});
// Only where melt is seen. The land has left its mark there in F.depth2, and the depth test compares .5 with it: all other pixels are turned away before a
// program is asked, and what is drawn so costs next to nothing in a picture without lava.
function overMelt(p,to,maps,vars){
 gl.enable(gl.DEPTH_TEST);gl.depthMask(false);gl.depthFunc(gl.GREATER);gl.depthRange(.5,.5);
 flatPass(p,to,maps,vars);
 gl.depthRange(0,1);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.DEPTH_TEST);
}
// F.ran: how fast the skin runs at each pixel, which the resolve reads as long as air.ranFor is not 0.
function ranTo(){
 const z=F.depth2;if(F.ran?.of===z.tex)return F.ran;
 if(F.ran)drop(F.ran);F.ran=surface(z.w,z.h,gl.RG16F);F.ran.of=z.tex;
 gl.bindFramebuffer(gl.FRAMEBUFFER,F.ran.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,z.tex,0);return F.ran;
}
// half: every other pixel of the melt, see layShade. halved: [1 if so, which half]. Which one it is goes by a row that neither falls into step with the
// jitter of the lens nor favours a side of the pixel. whole: draw every pixel each time, to compare.
let half=null;const halved=[1,0];lava.whole=false;
// Over what shadeLand has just drawn. The alpha there says where water will be, and stays.
export function shadeLava(c,spot){
 const p=lava.plates;if(!p)return;const all=lava.whole,own={spot,...p.maps()},k=.18*lava.lit.melted*lava.near;halved[0]=all?0:1;halved[1]=0x6996>>(F.frame+15&15)&1;
 const [maps,vars]=tellGround(F.P.lava,c,{...own,melt:all?F.depth:F.depth2}),told={...vars,...p.vars(c.eye),halved,aura:[k,.22*k,.06*k]},w=F.iw>>1,h=F.ih,mix=()=>{gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE)};
 if(all){mix();overMelt(F.P.lava,F.underZ,maps,told)}
 else{
  if(!half||half.w!==w||half.h!==h){drop(half);half=surface(w,h)}
  gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,half.f);gl.clearBufferfv(gl.COLOR,0,REST);flatPass(F.P.lava,half,maps,told);
  mix();overMelt(F.P.lavaLay,F.underZ,{src:half},{halved});
 }
 gl.disable(gl.BLEND);if(!(air.ranFor[0]>0))return;
 const to=ranTo();gl.bindFramebuffer(gl.FRAMEBUFFER,to.f);gl.clearBufferfv(gl.COLOR,0,REST);overMelt(F.P.lavaRan,to,own,{...vars,...p.vars(c.eye)});
}
// The lava at a place on the chart: 0 rock to 1 melt, height, speed over the ground in m/s, heat 0..1, which is how much of it lies bare. One answer for
// all who ask, so take from it at once what you need. Where the shaders draw melt and where rock depends on the tile at the pixel too, so its rim is only
// right to a metre or two. Speed and heat are known within some 250 m of the craft, farther off it rests.
const pool={melt:0,y:0,vx:0,vz:0,heat:0},spot_=[0,0,0];
lava.field=a=>{
 const f=lava.felt,[n,s]=FELT,L=lava.fields,b=a*L[n*n-1];if(!f||!(L[n*n-1]>1e-3))return null;let lo=0,hi=n*n-1;while(lo<hi){const m=lo+hi>>1;if(L[m]>b)hi=m;else lo=m+1}
 spot_[0]=f.x+(lo%n+.5-n/2)*s;spot_[2]=f.z+(Math.floor(lo/n)+.5-n/2)*s;spot_[1]=f.d[4*lo+3];return spot_;
};
export function lavaAt(x,z){
 const o=pool,f=lava.felt,[n,s]=FELT;o.melt=smooth(.72,.88,meltAt(x,z));o.y=groundAt(x,z);o.vx=o.vz=o.heat=0;if(!f||o.melt<=0)return o;
 const u=(x-f.x)/s+n/2-.5,v=(z-f.z)/s+n/2-.5;if(!(u>=0&&v>=0&&u<n-1&&v<n-1))return o;
 const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=4*(j*n+i),d=f.d;
 for(let c=0;c<4;c++){const w=(c&1?a:1-a)*(c&2?b:1-b),e=k+4*((c&1)+(c>>1)*n),g=e+4*n*n;o.heat+=w*d[e+2];o.vx+=w*d[g];o.vz+=w*d[g+1]}
 return o;
}

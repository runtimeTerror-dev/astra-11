// Heights for the simulation. The craft touches the same samples that are
// drawn. They come back from the GPU a few frames later, without a stall, as
// squares of 128 samples in four sizes, leading the craft along its course.
import {wrap} from '../base/maths.js';
import {HOME,RP} from '../base/planet.js';
import {clamp,gl,pass,surface} from '../page/observatory.js';
import {F} from '../render/targets.js';
import {seaTop} from '../sea/waves.js';
import {country} from './country.js';
import {land,LAYERS,spacing} from './land.js';

// ---- Questions to the card, and the answers
// In this browser an answer is always a walk to the thread that draws and back, also where it has been lying there for long: .4 ms when that thread has
// nothing else to do, and its whole queue when it has, up to most of a second where the driver of the card builds something. So all that is asked for
// in one picture is laid side by side on one sheet and comes back in one go, and nobody goes for it before that thread is through with the last picture,
// which its mark tells. Until then the flight goes on with what it knew. What is too large for the sheet travels alone.
const LIE=128,TALL=[16,LIE,1.5*LIE,2*LIE],post={lie:null,x:0,y:0,tall:0,asks:[],jobs:[],marks:[],free:new Map,all:null,lent:null,sent:0};
// lent: whoever asks takes from the answer what he needs, and the next one gets the same array.
export function askFor(f,w,h,done,lent=false){
 const P=post;if(w>LIE||h>LIE){gl.bindFramebuffer(gl.FRAMEBUFFER,f);letter(w,h,[{x:0,y:0,w,h,done,lent}]);return}
 if(P.x+w>LIE){P.x=0;P.y+=P.tall;P.tall=0}if(P.y+h>2*LIE)sheetOff();
 P.lie??=surface(LIE,2*LIE,gl.RGBA32F);
 gl.disable(gl.SCISSOR_TEST);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,P.lie.f);gl.blitFramebuffer(0,0,w,h,P.x,P.y,P.x+w,P.y+h,gl.COLOR_BUFFER_BIT,gl.NEAREST);gl.bindFramebuffer(gl.FRAMEBUFFER,f);
 P.asks.push({x:P.x,y:P.y,w,h,done,lent});P.x+=w;P.tall=Math.max(P.tall,h);
}
// What is bound is read into a buffer of just that size, which is kept for the next one.
// It is not said to be one for reading: the browser would then copy all of it once more at every mark, never use the copy, and warn about it.
function letter(w,h,asks){
 const P=post,n=w*h*4,pile=P.free.get(n)||[];P.free.set(n,pile);let b=pile.pop();const fresh=!b;b??=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);if(fresh)gl.bufferData(gl.PIXEL_PACK_BUFFER,4*n,gl.DYNAMIC_COPY);
 gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);P.jobs.push({b,n,w,asks,sync:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),born:P.sent});
}
function sheetOff(){const P=post;if(!P.asks.length)return;gl.bindFramebuffer(gl.FRAMEBUFFER,P.lie.f);letter(LIE,TALL.find(t=>t>=P.y+P.tall),P.asks);P.asks=[];P.x=P.y=P.tall=0}
// The last thing in every picture.
export function sendPost(){const P=post,had=P.asks.length;sheetOff();if(had)P.marks.push({s:P.jobs.at(-1).sync});else if(P.jobs.length)P.marks.push({s:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0),own:true});P.sent++}
const there=s=>gl.getSyncParameter(s,gl.SYNC_STATUS)===gl.SIGNALED;
// At the beginning of a picture, and in the refreshes between two of them, where the thread is more likely to have nothing to do. On a card that is busy
// all the time it never has: then an answer goes on being waited for until it is four pictures old with one picture before it, and seven with any. Whoever
// has gone that far takes all that has come, for behind the first one the thread is free. One at a time they would come later and later.
export function takePost(){
 const P=post;while(P.marks.length&&there(P.marks[0].s)){const m=P.marks.shift();if(m.own)gl.deleteSync(m.s)}
 for(let k=0;P.jobs.length&&k<8;k++){
  const j=P.jobs[0],old=P.sent-j.born;if(!there(j.sync)||!k&&P.marks.length>(old>6?99:old>3?1:0))return;
  P.all=P.all?.length>=j.n?P.all:new Float32Array(Math.max(j.n,8*LIE*LIE));gl.bindBuffer(gl.PIXEL_PACK_BUFFER,j.b);gl.getBufferSubData(gl.PIXEL_PACK_BUFFER,0,P.all,0,j.n);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
  if(!P.marks.some(m=>m.s===j.sync))gl.deleteSync(j.sync);else P.marks.find(m=>m.s===j.sync).own=true;P.jobs.shift();P.free.get(j.n).push(j.b);
  for(const a of j.asks){
   const n=4*a.w*a.h,o=a.lent?P.lent=P.lent?.length>=n?P.lent:new Float32Array(Math.max(n,4*LIE*LIE)):new Float32Array(n),d=P.all;
   for(let y=0,i=0;y<a.h;y++)for(let k=4*(a.x+(a.y+y)*j.w),e=k+4*a.w;k<e;)o[i++]=d[k++];
   a.done(o);
  }
 }
}
// Two sets of samples for each size take turns.
let era=0;const PATCH=128,patches=[null,null,null,null],OWN=patches.map(()=>Object.assign([0,1].map(()=>({h:new Float32Array(PATCH*PATCH),m:new Uint8Array(PATCH*PATCH)})),{turn:0}));
export const probe={};
export function setupProbe(){
 probe.pack=F.P.pack;probe.range=F.P.range;
 probe.target=surface(PATCH/2,PATCH,gl.RGBA32F);probe.limits=surface(land.side/64,land.side/64,gl.RGBA32F);
}
// Four samples to a texel, read out of a wrapped window: heights, and above them how much of the soil is melt.
export const packShape=`uniform sampler2DArray height,soil;uniform vec4 at;
float H(ivec2 p){return texelFetch(height,ivec3((ivec2(at.xy)+p)&int(at.w),int(at.z)),0).r;}
float M(ivec2 p){return texelFetch(soil,ivec3((ivec2(at.xy)+p)&int(at.w),int(at.z)),0).r;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy)*2;
if(p.y<${PATCH})frag=vec4(H(p),H(p+ivec2(1,0)),H(p+ivec2(0,1)),H(p+1));else{p.y-=${PATCH};frag=vec4(M(p),M(p+ivec2(1,0)),M(p+ivec2(0,1)),M(p+1));}}`;
// Lowest and highest sample of each block of 64, for culling.
export const rangeShape=`uniform sampler2DArray height;uniform vec4 at;
void main(){ivec2 o=ivec2(gl_FragCoord.xy)*64;float lo=1.e9,hi=-1.e9;
for(int y=0;y<=64;y+=2)for(int x=0;x<=64;x+=2){float h=texelFetch(height,ivec3((o+ivec2(x,y))&int(at.w),int(at.z)),0).r;lo=min(lo,h);hi=max(hi,h);}
frag=vec4(lo,hi,0.,1.);}`;
function unpack(d,n,o,i=0,k=1){
 const m=n/2;
 for(let y=0;y<m;y++)for(let x=0;x<m;x++,i+=4){const a=2*y*n+2*x;o[a]=k*d[i];o[a+1]=k*d[i+1];o[a+n]=k*d[i+2];o[a+n+1]=k*d[i+3]}
 return o;
}
// slot 0..3, each four times as wide as the last.
export function readPatch(slot,x,z,now){
 const l=Math.max(1+2*slot,Math.floor(land.fine)),w=land.windows[l%LAYERS];
 if(w.level!==l||!w.ready)return false;
 const s=spacing(l),n=land.side,X=clamp(Math.round(x/s)-PATCH/2,w.x,w.x+n-PATCH),Z=clamp(Math.round(z/s)-PATCH/2,w.z,w.z+n-PATCH);
 pass(probe.pack,probe.target,{height:land.height,soil:land.soil},{at:[wrap(X,n),wrap(Z,n),w.layer,n-1]});
 const e=era,keepIt=d=>{
  if(e!==era)return;const own=OWN[slot],{h,m}=own[own.turn^=1];unpack(d,PATCH,m,PATCH*PATCH,255.01);let far=1e9,much=0;
  if(slot>1){for(let j=0,k=0;j<PATCH;j++)for(let i=0;i<PATCH;i++,k++)if(m[k]>150){much++;far=Math.min(far,(i-PATCH/2)**2+(j-PATCH/2)**2)}if(much)far=s*Math.sqrt(far)}
  patches[slot]={x:X,z:Z,s,h:unpack(d,PATCH,h),m,far,much:much/m.length};
 };
 if(now){const d=new Float32Array(2*PATCH*PATCH);gl.bindFramebuffer(gl.FRAMEBUFFER,probe.target.f);gl.readPixels(0,0,PATCH/2,PATCH,gl.RGBA,gl.FLOAT,d);keepIt(d)}
 else askFor(probe.target.f,PATCH/2,PATCH,keepIt,true);
 return true;
}
export function groundAt(x,z){
 for(const p of patches)if(p){
  const u=x/p.s-p.x,v=z/p.s-p.z;
  if(u<1||v<1||u>PATCH-2||v>PATCH-2)continue;
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*PATCH+i,h=p.h;
  return (h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+PATCH]*(1-a)+h[k+PATCH+1]*a)*b;
 }
 return massAt(x,z);
}
// How much of the soil there is melt, 0..1, as the shaders read it from its red. Nobody knows it far from the craft.
export function meltAt(x,z){
 for(const p of patches)if(p){
  const u=x/p.s-p.x,v=z/p.s-p.z;
  if(u<1||v<1||u>PATCH-2||v>PATCH-2)continue;
  const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*PATCH+i,m=p.m;
  return ((m[k]*(1-a)+m[k+1]*a)*(1-b)+(m[k+PATCH]*(1-a)+m[k+PATCH+1]*a)*b)/255;
 }
 return 0;
}
// How many metres it is from the craft to the nearest melt, 1e9 if there is none within two kilometres, and how much of the country as far as that is melt.
export const meltFrom=()=>Math.min(patches[2]?.far??1e9,patches[3]?.far??1e9),meltAll=()=>patches[3]?.much||0;
// What stands there, rock or water. And whether it is water, at least so deep.
export const surfaceAt=(x,z)=>Math.max(seaTop(x,z),groundAt(x,z)),wetAt=(x,z,deep=0)=>groundAt(x,z)<seaTop(x,z)-deep;
// Far from the craft the country's mean height is close enough.
function massAt(x,z){
 const n=country.n,d=country.low;if(!d)return 0;
 const u=(HOME[0]+x/RP)*n-.5,v=(HOME[1]-z/RP)*n-.5,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,M=(p,q)=>d[4*(wrap(q,n)*n+wrap(p,n))+2];
 return (M(i,j)*(1-a)+M(i+1,j)*a)*(1-b)+(M(i,j+1)*(1-a)+M(i+1,j+1)*a)*b;
}
export function groundNow(x,z){era++;for(let k=0;k<4;k++)readPatch(k,x,z,true)}

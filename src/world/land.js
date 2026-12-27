// Streaming. Ten square windows of height samples ride along with the
// camera, each twice as coarse as the one inside it. A window is a tile that
// wraps around: when the camera moves, only the newly uncovered edge is made.
import {wrap} from '../base/maths.js';
import {NOX_UP} from '../base/planet.js';
import {atlas,clamp,gl,noise,noxRock,pass,surface} from '../page/observatory.js';
import {drop} from '../render/draw.js';
import {F} from '../render/targets.js';
import {country,makeCountry} from './country.js';
import {runLand} from './shape.js';

export const SIDE=1024,LAYERS=11,FINEST=.25,TOP=16;
export const land={side:SIDE,windows:[],fine:0,top:0,want:0,maps:null,made:0};
export const spacing=l=>FINEST*2**l;
function floatArray(fmt,n,filter,wrapMode=gl.REPEAT){
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1,fmt,n,n,LAYERS);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D_ARRAY,k,filter);
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D_ARRAY,k,wrapMode);
 return {tex,dim:gl.TEXTURE_2D_ARRAY,w:n,h:n};
}
// What the still view's eye can see of its valley. Every ring of the fan takes
// the highest sight line of all rings before it, in steps that double. Then all
// that is in sight gets a back: ground that falls off from it by sixty degrees.
// Last a calm line that stays below the sight lines, for they are as ragged as
// the rocks they pass over, and what lies behind would be cut into rails.
export const sightShape=`
uniform sampler2D from,rest;uniform vec2 reach; // which of these steps, and how far
vec4 get(ivec2 p){return texelFetch(from,clamp(p,ivec2(0),ivec2(2047,511)),0);}
vec2 place(ivec2 p){float z=exp2((float(p.y)+.5)/512.*7.8-1.82);return vec2(((float(p.x)+.5)/2048.-.5)*3.64*z,z);}
float shown(vec4 o,float z){return o.a<-8.&&o.g*z+${NOX_UP}-o.r<.02?o.r:o.a;}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec4 a=get(p);vec2 at=place(p);int step_=int(reach.y);
 if(reach.x<1.)a=vec4(a.r,texelFetch(rest,p,0).g,a.a,-9.);
 else if(reach.x<2.)a.g=max(a.g,get(ivec2(p.x,max(0,p.y-step_))).g);
 else if(reach.x<3.){
  ivec2 n=ivec2(step_,max(1,step_/6));a.a=shown(a,at.y);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ivec2 q=clamp(p+n*ivec2(i,j),ivec2(0),ivec2(2047,511));vec2 to=place(q);a.a=max(a.a,shown(get(q),to.y)-1.7*length(to-at));}
 }else if(reach.x<4.){a.b=a.g;for(int i=-14;i<=14;i++)a.b=min(a.b,get(p+ivec2(i*2,0)).g);}
 else{float sum=0.;for(int i=-14;i<=14;i++)sum+=get(p+ivec2(i*2,0)).b;a.b=sum/29.;}
 frag=a;
}`;
function sightOf(){
 let a=surface(2048,512),b=surface(2048,512);
 const go=(what,far=0)=>{pass(F.P.sight,b,{from:a},{reach:[what,far]});[a,b]=[b,a]};
 pass(F.P.sight,a,{from:noxRock,rest:land.rest},{reach:[0,0]});
 for(let k=1;k<512;k*=2)go(1,k);
 for(const k of [256,128,64,32,16,8,4,2,1,1])go(2,k);
 go(3);go(4);drop(b);return a;
}
// Slopes come from the finished heights, so shading and mesh always agree.
export const slopeShape=`
uniform sampler2DArray height;uniform vec4 of; // layer, tile mask, samples per two metres
float H(ivec2 p){return texelFetch(height,ivec3(p&int(of.y),int(of.x)),0).r;}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);
 frag=vec4(H(p+ivec2(1,0))-H(p-ivec2(1,0)),H(p+ivec2(0,1))-H(p-ivec2(0,1)),0.,1.);
 frag.xy*=of.z;
}`;
export function setupLand(side=SIDE){
 const again=!!land.draft;
 // Read texel by texel. Asking for smooth filtering would make it count as missing where that is not supported.
 if(!again){land.draft=surface(SIDE,SIDE,gl.RGBA32F);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)}
 land.side=side;const n=side,linear=gl.getExtension('OES_texture_float_linear')?gl.LINEAR:gl.NEAREST;
 land.height=floatArray(gl.R32F,n,linear);land.slope=floatArray(gl.RG16F,n,gl.LINEAR);land.soil=floatArray(gl.RGBA8,n,gl.LINEAR);
 if(!again){land.shape=F.P.shape;land.slopes=F.P.slopes;land.lots=surface(256,256,gl.RGBA8,null,true);pass(F.P.lots,land.lots,{rng:noise});land.rest=surface(2048,512,gl.RG16F);pass(F.P.rest,land.rest,{from:noxRock,rng:land.lots,gas:atlas});land.still=sightOf()}
 if(!country.high)makeCountry();
 land.windows=Array.from({length:LAYERS},(_,i)=>{
  const f=gl.createFramebuffer(),k=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,f);
  gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,land.height.tex,0,i);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,land.soil.tex,0,i);
  gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
  gl.bindFramebuffer(gl.FRAMEBUFFER,k);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,land.slope.tex,0,i);
  return {layer:i,level:-1,x:0,z:0,rows:0,ready:false,stale:true,limits:null,shape:{f,w:n,h:n},slope:{f:k,w:n,h:n}};
 });
}
// The windows and the country go when nobody has flown for a while, and setupLand makes them again. The small maps and the draft stay.
export function freeLand(){
 for(const k of ['height','slope','soil']){gl.deleteTexture(land[k].tex);land[k]=null}
 for(const w of land.windows)for(const t of [w.shape,w.slope])gl.deleteFramebuffer(t.f);land.windows=[];
 for(const [o,k] of [[land,'early'],[land,'aside'],[country,'high'],[country,'kind']]){drop(o[k]);o[k]=null}
}
// Fill a rectangle given in samples of the level's own endless grid.
function shapeLand(w,x0,z0,x1,z1){
 const n=land.side,s=spacing(w.level),m=n-1;
 if(x1<=x0||z1<=z0)return;
 w.stale=true;gl.enable(gl.SCISSOR_TEST);
 for(let z=z0;z<z1;){
  const b=wrap(z,n),dz=Math.min(z1-z,n-b);
  for(let x=x0;x<x1;){
   const a=wrap(x,n),dx=Math.min(x1-x,n-a);
   // The corner of this piece is the origin, so positions stay small.
   gl.scissor(a,b,dx,dz);runLand(land.shape,w.shape,{residue:land.residue},x*s,z*s,s,n,[a,b]);
   land.made+=dx*dz;x+=dx;
  }
  z+=dz;
 }
 // A slope needs its neighbours, so redo one sample beyond each side.
 for(let z=z0-1;z<z1+1;){
  const b=wrap(z,n),dz=Math.min(z1+1-z,n-b);
  for(let x=x0-1;x<x1+1;){const a=wrap(x,n),dx=Math.min(x1+1-x,n-a);gl.scissor(a,b,dx,dz);pass(land.slopes,w.slope,{height:land.height},{of:[w.layer,m,.5/s,0]});x+=dx}
  z+=dz;
 }
 gl.disable(gl.SCISSOR_TEST);
}
const corner=(v,s)=>Math.round(v/s/16)*16-land.side/2;
function settle(w,x,z,budget){
 // Returns what is left of the budget, in samples.
 const n=land.side,s=spacing(w.level),X=corner(x,s),Z=corner(z,s);
 if(w.rows<n){
  // Still filling. Begin again if the camera has left meanwhile.
  if(w.rows===0||Math.abs(X-w.x)>n/4||Math.abs(Z-w.z)>n/4){w.x=X;w.z=Z;w.rows=0}
  const rows=Math.min(n-w.rows,Math.max(16,Math.ceil(budget/n/16)*16));
  shapeLand(w,w.x,w.z+w.rows,w.x+n,w.z+w.rows+rows);w.rows+=rows;budget-=rows*n;
  if(w.rows<n)return budget;
 }
 const dx=X-w.x,dz=Z-w.z;
 if(Math.abs(dx)>=n||Math.abs(dz)>=n){w.rows=0;w.ready=false;return settle(w,x,z,budget)}
 if(dx||dz){
  if(dx>0)shapeLand(w,w.x+n,Z,w.x+n+dx,Z+n);else if(dx<0)shapeLand(w,X,Z,w.x,Z+n);
  const x0=Math.max(X,w.x),x1=Math.min(X,w.x)+n;
  if(dz>0)shapeLand(w,x0,w.z+n,x1,Z+n);else if(dz<0)shapeLand(w,x0,Z,x1,w.z);
  budget-=Math.abs(dx)*n+Math.abs(dz)*n;w.x=X;w.z=Z;
 }
 w.ready=true;return budget;
}
// Which levels are worth having: about one sample to a pixel straight below.
export function followLand(x,z,above,dt,budget=700000){
 const n=land.side,want=clamp(Math.log2(Math.max(FINEST,above*.0014)/FINEST),0,TOP-LAYERS+1);
 land.want=want;
 // Start on the next finer level a little early, coarsest first.
 const from=Math.max(0,Math.floor(want-.35));
 for(let l=from+LAYERS-1;l>=from;l--){
  const w=land.windows[l%LAYERS];
  if(w.level!==l){
   // Keep a finer window until the mesh has let go of it.
   if(w.level>=0&&w.ready&&w.level<l&&w.level>=Math.floor(land.fine)&&dt>0)continue;
   w.level=l;w.ready=false;w.rows=0;
  }
  if(budget>0||w.ready)budget=settle(w,x,z,Math.max(budget,0));
 }
 // Draw the longest unbroken run of finished levels. While a new outer ring is
 // still being made the ones inside it stay as they are.
 const has=l=>{const w=land.windows[l%LAYERS];return w.level===l&&w.ready};
 let best=from+LAYERS,most=0;
 for(let l=Math.max(0,from-2);l<from+LAYERS;l++){let n=0;while(n<LAYERS&&has(l+n))n++;if(n>most){most=n;best=l}l+=n}
 const goal=Math.max(want,best);
 land.fine=dt>0?land.fine<best?best:land.fine+clamp(goal-land.fine,-3*dt,6*dt):goal;
 land.top=Math.floor(land.fine);while(land.top<TOP&&land.windows[(land.top+1)%LAYERS].level===land.top+1&&land.windows[(land.top+1)%LAYERS].ready)land.top++;
}
// For shaders: where the camera is inside each wrapped tile.
const tiles=new Float32Array(LAYERS*4);
export function landVars(eye){
 for(const w of land.windows){
  const s=w.level<0?1:spacing(w.level),t=s*land.side,o=4*w.layer;
  tiles[o]=wrap(eye[0]/t+.5/land.side,1);tiles[o+1]=wrap(eye[2]/t+.5/land.side,1);tiles[o+2]=1/t;tiles[o+3]=w.level;
 }
 return {tiles,landAt:[land.fine,land.top,LAYERS,FINEST*(land.side/2-12)]};
}

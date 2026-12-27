// The land round a volcano: once as numbers, for whatever falls, runs or blows there, and once as a picture, for the smoke that creeps over
// it. The land's own generator makes both, so it is the land that one sees. Twenty kilometres to a side, a height every forty metres.
import {RP} from '../base/planet.js';
import {gl,pass,surface} from '../page/observatory.js';
import {drop} from '../render/draw.js';
import {flatJob} from '../render/programs.js';
import {F} from '../render/targets.js';
import {craft} from '../fly/state.js';
import {country} from './country.js';
import {askFor} from './ground.js';
import {land} from './land.js';
import {runLand} from './shape.js';

export const SITE=512,CELL=40;
const KEEP=4,STRIP=64;
export const sites={all:new Map(),work:null};
// Four heights to a pixel, over the middle of the crater. And what is molten, for the paths of lava.
const packShape_=`uniform sampler2D high,soil;uniform float melt;
float H(ivec2 p){return melt>.5?texelFetch(soil,p,0).r:texelFetch(high,p,0).r;}
void main(){ivec2 p=ivec2(gl_FragCoord.xy)*2;frag=vec4(H(p),H(p+ivec2(1,0)),H(p+ivec2(0,1)),H(p+1));}`;
const paintShape=`uniform sampler2D high;uniform float base;
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float h=texelFetch(high,p,0).r;frag=vec4(max(h,0.)-base,h,0.,1.);}`;
export const siteJobs=()=>({sitePack:flatJob(packShape_),sitePaint:flatJob(paintShape)});
// The chart repeats after one radian, and every volcano with it. Whoever asks gets the one that is nearest to the craft.
const copies=new Map();
export function ventOf(id){
 const v=country.vents[id];if(!v)return null;const a=RP*Math.round((craft.p[0]-v.x)/RP),b=RP*Math.round((craft.p[2]-v.z)/RP);if(!a&&!b)return v;
 let q=copies.get(id);if(!q||q.of!==v||q.a!==a||q.b!==b)copies.set(id,q={of:v,a,b,v:{...v,x:v.x+a,z:v.z+b}});return q.v;
}
// The land is the same there, only its place on the chart is another.
function stand(s){
 const v=ventOf(s.id),a=v?v.x-s.v.x:0,b=v?v.z-s.v.z:0;if(a||b){s.v=v;s.x0+=a;s.z0+=b;s.p=[s.p[0]+a,s.p[1],s.p[2]+b]}
 s.used=++uses;return s;
}
function begin(id){
 const v=ventOf(id),n=SITE,f=gl.createFramebuffer(),tex=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.R32F,n,n);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
 const soil=surface(n,n,gl.RGBA8);
 gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,soil.tex,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
 // The corner lies on a whole cell, so that it is the same land wherever one asks from.
 const x0=(Math.round(v.x/CELL)-n/2)*CELL,z0=(Math.round(v.z/CELL)-n/2)*CELL;
 return {id,v,x0,z0,n,cell:CELL,row:0,high:{tex},soil,f,h:null,melt:null,map:null,p:null,ready:false};
}
function strip(s){
 gl.enable(gl.SCISSOR_TEST);gl.scissor(0,s.row,SITE,STRIP);
 runLand(land.shape,{f:s.f,w:SITE,h:SITE},{residue:land.residue},s.x0,s.z0+s.row*CELL,CELL,SITE,[0,s.row]);gl.disable(gl.SCISSOR_TEST);s.row+=STRIP;
}
const unpack=d=>{const n=SITE,m=n/2,o=new Float32Array(n*n);for(let y=0,i=0;y<m;y++)for(let x=0;x<m;x++,i+=4){const a=2*y*n+2*x;o[a]=d[i];o[a+1]=d[i+1];o[a+n]=d[i+2];o[a+n+1]=d[i+3]}return o};
function finish(s,now,done){
 const m=SITE/2,out=surface(m,m,gl.RGBA32F),ask=(melt,f)=>{pass(F.P.sitePack,out,{high:s.high,soil:s.soil},{melt:[melt]});if(now){const d=new Float32Array(m*m*4);gl.bindFramebuffer(gl.FRAMEBUFFER,out.f);gl.readPixels(0,0,m,m,gl.RGBA,gl.FLOAT,d);f(d)}else askFor(out.f,m,m,f)};
 ask(1,d=>{s.melt=unpack(d)});
 ask(0,d=>{
  s.h=unpack(d);
  // The mouth is where the crater is lowest, or the lake in it.
  const {v}=s,i=Math.round((v.x-s.x0)/CELL),j=Math.round((v.z-s.z0)/CELL),r=Math.max(1,Math.floor(v.rim*.35/CELL));let low=1e9,rim=-1e9;
  for(let b=-r;b<=r;b++)for(let a=-r;a<=r;a++)low=Math.min(low,s.h[(j+b)*SITE+i+a]);
  let k=0,sum=0;for(let a=0;a<32;a++){const q=heightIn(s,v.x+v.rim*Math.cos(a*Math.PI/16),v.z+v.rim*Math.sin(a*Math.PI/16));rim=Math.max(rim,q);sum+=q;k++}
  s.p=[v.x,Math.max(low,0),v.z];s.rim=sum/k;s.top=rim;
  s.map=surface(SITE,SITE,gl.RG16F);pass(F.P.sitePaint,s.map,{high:s.high},{base:[s.p[1]]});
  drop(out);drop(s.high);drop(s.soil);gl.deleteFramebuffer(s.f);s.high=s.soil=s.f=null;s.ready=true;done?.(s);
 });
}
// Metres above the sea at a place on the chart, from the numbers of a site; a place outside takes the edge.
export function heightIn(s,x,z){
 const n=SITE,u=Math.min(n-1.001,Math.max(0,(x-s.x0)/CELL)),v=Math.min(n-1.001,Math.max(0,(z-s.z0)/CELL)),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*n+i,h=s.h;
 return (h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+n]*(1-a)+h[k+n+1]*a)*b;
}
function forget(){
 while(sites.all.size>KEEP){let old=null;for(const s of sites.all.values())if(s.ready&&(!old||s.used<old.used))old=s;if(!old)return;drop(old.map);sites.all.delete(old.id)}
}
let uses=0;
// The site of a volcano, or nothing yet: then it is on its way, a strip in every frame.
export function siteOf(id){
 const s=sites.all.get(id);if(s?.ready)return stand(s);
 if(!s&&!sites.work&&F.P.sitePack){const w=sites.work=begin(id);sites.all.set(id,w)}
 return null;
}
// At once, for whoever cannot wait.
export function siteNow(id){
 let s=sites.all.get(id);if(s?.ready)return stand(s);
 if(!s){s=begin(id);sites.all.set(id,s)}if(s.asked)return null;
 if(sites.work===s)sites.work=null;while(s.row<SITE)strip(s);s.asked=true;finish(s,true);s.used=++uses;forget();return s;
}
export function siteStep(){
 const s=sites.work;if(!s)return;
 if(s.row<SITE){strip(s);return}
 sites.work=null;s.asked=true;s.used=++uses;finish(s,false,forget);
}
export function freeSites(){
 for(const s of sites.all.values()){drop(s.map);drop(s.high);drop(s.soil);if(s.f)gl.deleteFramebuffer(s.f)}
 sites.all.clear();sites.work=null;
}

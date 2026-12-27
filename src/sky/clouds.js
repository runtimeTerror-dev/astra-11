// The cloud deck: its maps, its wind and its pass.
import {RP} from '../base/planet.js';
import {gl,pass,plates,s,surface,weatherMap} from '../page/observatory.js';
import {air,drop,flatPass,givePose,SHOWS} from '../render/draw.js';
import {flatJob,flightJob,tiled} from '../render/programs.js';
import {F} from '../render/targets.js';
import {cloudBake,cloudCells,cloudClear,cloudJoin,cloudMarch} from './clouds.glsl.js';
import {globe} from '../world/globe.js';

// coarse: one march for nine pixels in place of four; half: from high up one for four in place of one for each. The governor sets them.
export const cloudDeck={maps:null,gale:[0,0,1,0],torn:[0,0,1,0],drift:[0,0,0],coarse:false,half:false};
const NINE=[4,0,8,2,6,1,7,3,5]; // the order in which the marched pixel wanders over its block
// P: the finished programs of cloudJobs. Once, before the first frame with clouds.
export function setupClouds(P){
 const D=cloudDeck;if(D.maps)return;
 const n=128,across=16,flat=surface(n*across,n*n/across,gl.RGBA8);
 pass(P.cloudCells,flat,{});
 const cells=gl.createTexture();gl.bindTexture(gl.TEXTURE_3D,cells);gl.texStorage3D(gl.TEXTURE_3D,8,gl.RGBA8,n,n,n);
 for(let k=0;k<n;k++)gl.copyTexSubImage3D(gl.TEXTURE_3D,0,0,0,k,(k%across)*n,(k>>4)*n,n,n);
 gl.generateMipmap(gl.TEXTURE_3D);
 gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 gl.deleteFramebuffer(flat.f);gl.deleteTexture(flat.tex);
 const rough=surface(4096,4096,gl.R16F,null,true,true),sheet=surface(4096,4096,gl.R16F,null,true,true);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 pass(P.cloudBake,rough,{weatherMap,raw:weatherMap},{part:[0,0,0,0],keen:[0]});
 pass(P.cloudBake,sheet,{weatherMap,raw:rough},{part:[0,0,0,0],keen:[.13]});
 gl.deleteFramebuffer(rough.f);gl.deleteTexture(rough.tex);
 gl.bindTexture(gl.TEXTURE_2D,sheet.tex);gl.generateMipmap(gl.TEXTURE_2D);
 let clear=null;
 for(let k=0;k<3;k++){
  const next=surface(1024,1024,gl.RGBA8);pass(P.cloudClear,next,{raw:clear||sheet},{turn:[k]});
  if(clear){gl.deleteFramebuffer(clear.f);gl.deleteTexture(clear.tex)}clear=next;
 }
 const size=1024,draft=surface(size,size,gl.RG16F),tex=gl.createTexture(),f=[0,1].map(()=>gl.createFramebuffer());
 gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,1+Math.log2(size),gl.RG16F,size,size,2);
 for(const [k,v] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR]])gl.texParameteri(gl.TEXTURE_2D_ARRAY,k,v);
 f.forEach((f,i)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,0,i)});
 const parts=[[.49,.372,.086],[.699,.493,.07]],made=[-1e9,-1e9];let turn=0;
 D.maps={billows:{tex:cells,dim:gl.TEXTURE_3D},deckMap:sheet,clearMap:clear,stormMap:{tex,dim:gl.TEXTURE_2D_ARRAY}};
 D.free=()=>{D.maps=null;for(const t of [sheet,clear,draft])drop(t);for(const t of [cells,tex])gl.deleteTexture(t);for(const x of f)gl.deleteFramebuffer(x)};
 // The cyclones turn, one of them every frame.
 D.refresh=time=>{
  const all=made.some(t=>Math.abs(t-time)>.4);let done=false;
  for(const i of all?[0,1]:[turn^=1]){
   if(made[i]===time)continue;made[i]=time;done=true;
   pass(P.cloudBake,draft,{weatherMap,raw:weatherMap},{part:[...parts[i],time],keen:[0]});
   pass(P.cloudBake,{f:f[i],w:size,h:size},{weatherMap,raw:draft},{part:[...parts[i],time],keen:[.12]});
  }
  if(done){gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);gl.generateMipmap(gl.TEXTURE_2D_ARRAY)}
  return D.gale=[.01*Math.sin(.028*time),.004*Math.sin(.017*time),1,0];
 };
}
export const cloudJobs=()=>({cloudMarch:tiled(flightJob(cloudMarch())),cloudJoin:tiled(flightJob(cloudJoin)),cloudCells:flatJob(cloudCells),cloudBake:flatJob(cloudBake),cloudClear:flatJob(cloudClear)});
// Everything a shader with cloudShade or clouds in it needs.
export const cloudMaps=()=>({...cloudDeck.maps,plates,weatherMap}),cloudVars=()=>({gale:cloudDeck.gale,torn:cloudDeck.torn});
// What was marched, the clouds of the open sky and those in the water. Each has a size of its own.
function cloudTarget(i,w,h){
 const D=cloudDeck,l=D.kept??=[null,null],t=l[i];if(t&&t.w===w&&t.h===h)return t;
 drop(t);l[i]=surface(w,h,gl.RGBA32F);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
 return l[i];
}
export function freeDeck(){const l=cloudDeck.kept;for(let i=0;l&&i<2;i++){drop(l[i]);l[i]=null}}
// Once a frame, before anything that asks for clouds or their shadow. Near the
// ground the weather takes its time, from space it moves as in the still views.
export function moveClouds(){
 const D=cloudDeck,now=s.time,step=now-(D.last??now),k=.25+.75*air.home[1];
 if(!D.maps)setupClouds(F.P);
 D.clock=(D.clock??now)+(step>0&&step<1?step:0)*k;D.last=now;
 const [x,z]=D.gale;D.refresh(D.clock);
 D.drift=[(x-D.gale[0])*2*RP,0,(D.gale[1]-z)*2*RP];
}
// The clouds are marched as soon as ground and sea stand, before any of it is painted: what they hide need not be. The craft comes later, and is mostly
// nearer than any cloud. Where it is not, its own pixels are marched once more, see again. inWater: the sky in the water, for the mirrored picture.
export function marchClouds(c,depth,inWater=false,again=false){
 const D=cloudDeck,P=F.P,y=c.eye[1];
 // From higher up the water shows no clouds. In it one march serves nine pixels: the waves tear a finer picture up anyway.
 if(!inWater)D.close=y<(D.close?10500:9000);else if(!D.close)return null;
 const k=inWater?3:D.close?D.coarse?3:2:D.half?2:1,n=air.home[3]&3,m=NINE[air.home[3]%9],pick=k>2?[m%3,m/3|0,3,inWater?1:0]:k>1?[n&1,(n&1)^(n>>1),2,inWater?1:0]:[0,0,1,0];
 const to=cloudTarget(inWater?1:0,Math.floor(F.iw/k),Math.floor(F.ih/k)); // whoever reads it takes a pixel through size/this, rounded down
 gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
 givePose(P.cloudMarch,c);
 flatPass(P.cloudMarch,to,{depth,spot:F.spot,...cloudMaps(),...F.skyMaps},{...air,...cloudVars(),...F.skyVars,...globe.vars,pick,again:[again?1:0]},inWater?SHOWS.sea:0);
 to.pick=pick;return to;
}
// Is there any cloud that may lie before something as near as the craft or what flies about it?
const among=c=>cloudDeck.close&&c.eye[1]>300&&c.eye[1]<8000;
// Over the lit image, or into the mirrored one before the water bends it. mist: what was marched for it.
export function layClouds(c,lit,depth,mist){
 if(!mist)return;
 const P=F.P,pick=mist.pick,inWater=pick[3]>0;
 if(!inWater&&among(c))marchClouds(c,depth,false,true);
 cloudDeck.where=mist;
 gl.disable(gl.DEPTH_TEST);
 // The alpha of the lit image marks the craft and stays as it is.
 gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
 givePose(P.cloudJoin,c);
 flatPass(P.cloudJoin,lit,{mist,depth,spot:F.spot},{...air,...globe.vars,pick},inWater?SHOWS.sea:0);
 gl.disable(gl.BLEND);
}

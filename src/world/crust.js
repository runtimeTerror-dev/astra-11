// Ground at arm's length. The still views never came closer than a stone's
// throw, so their rock has no grain for it. These tiles do. They are worked out
// once on the GPU, repeat without a seam, and serve twice: the generator adds
// them to the land as true relief and the shading adds what the land's samples
// are too coarse to hold. Lengths inside a tile are in tiles, so a slope is a
// slope at any size it is laid down.
import {wrap} from '../base/maths.js';
import {gl,pass,surface} from '../page/observatory.js';
import {at,drop,mipmap} from '../render/draw.js';
import {flatJob} from '../render/programs.js';
import {F} from '../render/targets.js';
import {crustFinish,crustRelief,crustShrink,crustSkins,GRAIN,SKINS} from './crust.glsl.js';

export const crustJobs=()=>({...Object.fromEntries(crustSkins.map((_,k)=>['crust'+k,flatJob(crustRelief(k))])),crustFinish:flatJob(crustFinish),crustShrink:flatJob(crustShrink)});
const crust={tile:null,rise:null};
function makeCrust(P){
 const array=(fmt,n)=>{
  const tex=gl.createTexture(),k=gl.TEXTURE_2D_ARRAY,f=gl.createFramebuffer();gl.bindTexture(k,tex);gl.texStorage3D(k,Math.log2(n)+1,fmt,n,n,SKINS);
  gl.texParameteri(k,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(k,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  return {tex,dim:k,w:n,h:n,f};
 };
 const tile=array(gl.RGBA8,GRAIN),rise=array(gl.R16F,GRAIN/2),raw=surface(2*GRAIN,2*GRAIN,gl.RG32F);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]){gl.bindTexture(gl.TEXTURE_2D,raw.tex);gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)}
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.SCISSOR_TEST);
 for(let k=0;k<SKINS;k++){
  pass(P['crust'+k],raw,{});
  for(const [t,p] of [[tile,P.crustFinish],[rise,P.crustShrink]]){
   gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t.tex,0,k);pass(p,t,{raw},{skin:[k]});
  }
 }
 drop(raw);
 for(const t of [tile,rise]){gl.deleteFramebuffer(t.f);t.f=null;mipmap(t,t===tile?8:0)}
 crust.tile=tile;crust.rise=rise;return crust;
}
export const TALL=[1.5,.66]; // how large tiles are squeezed on standing rock, across and up
const LAID=[[389,.53],[47.3,1.21],[6.13,2.37],[53.9,.30],[7.31,.18]],BANDS=[[1370,.2],[167,1.9],[22.7,.7]];
export function dressCrust(p,x,z){
 // Phases at (x, z) in doubles. The program must be in use.
 const put=(name,list,n)=>{const l=at(p,name);if(l)gl.uniform4fv(l,new Float32Array(list.flatMap(([long,t])=>{const c=Math.cos(t)/long,s=Math.sin(t)/long;return [wrap(c*x-s*z,n),wrap(s*x+c*z,n),c,s]})))};
 put('laid',LAID,1);put('bands',BANDS,256);
 const l=at(p,'sides');if(l)gl.uniform4fv(l,new Float32Array(LAID.flatMap(([long,t])=>[z,x].flatMap(v=>{const k=v*(long<10?1:TALL[0])/long;return [wrap(Math.cos(t)*k,1),wrap(Math.sin(t)*k,1)]}))));
}
export function freeCrust(){for(const k of ['tile','rise']){drop(crust[k]);crust[k]=null}}
export function crustMaps(){
 if(!crust.tile){
  // Asked for in the middle of other work. Leave things as they were found.
  const cut=gl.isEnabled(gl.SCISSOR_TEST),P=F.P.crust0?F.P:Object.fromEntries(Object.entries(crustJobs()).map(([k,j])=>{if(!gl.getProgramParameter(j.p,gl.LINK_STATUS))throw Error(k+': '+gl.getShaderInfoLog(j.b));return [k,j.p]}));
  makeCrust(P);if(cut)gl.enable(gl.SCISSOR_TEST);
 }
 return crust;
}

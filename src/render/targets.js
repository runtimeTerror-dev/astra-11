// The images a frame is drawn into, and F: the state of the renderer.
import {full,gl,surface} from '../page/observatory.js';
import {drop,airMaps} from './draw.js';
import {newLens} from './lens.js';
import {each} from '../base/systems.js';

export const F={ready:false,P:{},w:0,h:0,res:1,frame:0,space:0,past:[],before:null,shutter:1,next:null,gone:[]};
export const lens=newLens();
function depthMap(w,h){
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,w,h);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
 return {tex,w,h};
}
// The same image with a depth buffer behind it.
function deep(t,z){
 const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.tex,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,z.tex,0);
 return {f,w:t.w,h:t.h,tex:t.tex};
}
// What is as large as the picture is drawn, each by itself, and what draws into two of them at once.
const near=t=>{for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);return t},SET=[['spot',(w,h)=>near(surface(w,h,gl.RGBA32F))],['sea',(w,h)=>near(surface(w,h,gl.RGBA32F))],['depth',depthMap],['depth2',depthMap],['under',(w,h)=>surface(w,h)],['lit',(w,h)=>surface(w,h)],['bend',(w,h)=>surface(w>>1,h>>1,gl.RG16F)]],
 BOTH=[['spotZ','spot','depth'],['seaZ','sea','depth'],['underZ','under','depth2'],['litZ','lit','depth']];
function joined(){for(const [k,a,b] of BOTH){if(F[k])gl.deleteFramebuffer(F[k].f);F[k]=deep(F[a],F[b])}airMaps.seaMap=F.sea}
// The card gives a surface its memory when it is first drawn into. So whoever wants it to be there beforehand wipes it. t: a texture with or without a
// framebuffer of its own, outs: how many it has.
const NOTHING=new Float32Array(4),ZERO=new Uint32Array(4),FAR=new Float32Array([1]);
export function wipe(t,outs=1,whole=false){
 const f=t.f||gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.disable(gl.SCISSOR_TEST);gl.colorMask(true,true,true,true);
 if(t.f)for(let i=0;i<outs;i++)whole?gl.clearBufferuiv(gl.COLOR,i,ZERO):gl.clearBufferfv(gl.COLOR,i,NOTHING);
 else{gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t.tex,0);gl.depthMask(true);gl.clearBufferfv(gl.DEPTH,0,FAR);gl.deleteFramebuffer(f)}
 return t;
}
// Once a picture, before anything of it is drawn.
export function sizeTargets(){
 const {w,h}=full,iw=Math.max(2,Math.round(w*F.res/2)*2),ih=Math.max(2,Math.round(h*F.res/2)*2);let n=F.next;
 if(F.gone.length)drop(F.gone.pop());
 if(n&&(F.w!==w||F.h!==h||n.iw!==iw||n.ih!==ih)){F.gone.push(...Object.values(n.made));n=F.next=null}
 if(F.w===w&&F.h===h&&F.iw===iw&&F.ih===ih)return;
 // Another scale in the middle of a flight. All of it at once, 290 MB and most of that again near the hole, held up the very picture that had been too
 // dear already, for .05 to .25 s, and more where the card is nearly full. So the old size goes on for some pictures, and in each of them one of the new
 // surfaces is made. When all are there they change over together, and the old ones go, one in each picture.
 if(F.w===w&&F.h===h&&F.spot){
  n??=F.next={iw,ih,made:{}};const [k,make]=SET.find(([k])=>!n.made[k]);n.made[k]=wipe(make(iw,ih));if(SET.some(([k])=>!n.made[k]))return;
  for(const [k] of SET){F.gone.push(F[k]);F[k]=n.made[k]}
  F.next=null;Object.assign(F,{iw,ih});joined();each('size',w,h,iw,ih);if(F.stale>0)F.stale=60;return; // in the menu the new size gathers for as many pictures as ever
 }
 const keep=F.w===w&&F.h===h?F.past:null;
 freeTargets(!keep);Object.assign(F,{w,h,iw,ih});for(const [k,make] of SET)F[k]=make(iw,ih);joined();
 F.past=keep||[surface(w,h),surface(w,h)];if(!keep){F.before=null;F.fine=surface(w,h)} // fine: the open sky, always as fine as the window (sky/heavens.js)
 each('size',w,h,iw,ih);
}
export function freeTargets(all=true){
 for(const t of [...F.gone,...Object.values(F.next?.made||{})])drop(t);F.gone=[];F.next=null;
 for(const [k] of SET){drop(F[k]);F[k]=null}
 for(const [k] of BOTH){if(F[k])gl.deleteFramebuffer(F[k].f);F[k]=null}
 if(all){drop(F.fine);F.fine=null;for(const t of F.past)drop(t);F.past=[];F.before=null}
 F.iw=0;if(all)F.w=0;
}

// The pictures the streams are read from: the solved strips on the card, and what each flow glows like at the moment.
// gl comes from the caller, so that a small page can use this as well.
import {BAND,BLURS,CELLS,FLOWS,LONG} from './jets.glsl.js';
function solid(gl,w,h,d){
 const tex=gl.createTexture(),k=gl.TEXTURE_3D;gl.bindTexture(k,tex);gl.texStorage3D(k,1,gl.RGBA16F,w,h,d);
 gl.texParameteri(k,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(k,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 for(const s of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(k,s,gl.CLAMP_TO_EDGE);
 const faces=Array.from({length:d},(_,i)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,0,i);return f});
 return {tex,dim:k,w,h,d,faces};
}
// give: hands maps and numbers to a program, as in render/draw.js. strips: the picture that pipeline/jets has made.
export function newFlow(gl,P,give,strips){
 const flat=()=>{for(const c of [gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST])gl.disable(c);gl.bindVertexArray(null)};
 const into=(t,pick)=>{gl.viewport(0,0,t.w,t.h);t.faces.forEach((f,i)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.uniform4f(pick,i,0,0,0);gl.drawArrays(gl.TRIANGLES,0,3)})};
 const src={tex:gl.createTexture()};gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src.tex);
 gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,strips);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
 const cells=solid(gl,CELLS.w,CELLS.h*BLURS,CELLS.ratios.length);
 flat();give(P.jetCells,{strips:src},{});into(cells,gl.getUniformLocation(P.jetCells,'pick'));
 gl.deleteTexture(src.tex);for(const f of cells.faces)gl.deleteFramebuffer(f);cells.faces=[];
 let pick=gl.getUniformLocation(P.jetFlow,'pick');
 return {cells,flow:null,
  // What the flows glow like now. gas: the rows of numbers of streams.js.
  bake(gas){this.flow??=solid(gl,LONG,2*FLOWS*BAND,BLURS);flat();give(P.jetFlow,{cells},{gas});into(this.flow,pick)},
  renew(){pick=gl.getUniformLocation(P.jetFlow,'pick')},
  free(){const t=this.flow;if(t){gl.deleteTexture(t.tex);for(const f of t.faces)gl.deleteFramebuffer(f);this.flow=null}}};
}

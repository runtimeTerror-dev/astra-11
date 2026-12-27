// Handing values to programs, full screen passes, mip levels, vertex arrays.
import {gl,locations} from '../page/observatory.js';
import {sky} from '../sky/state.js';
import {TILES} from './programs.js';

// Names a program does not have are remembered too. Asking again stalls the frame.
export const at=(p,k)=>{const l=locations(p);return k in l?l[k]:l[k]=gl.getUniformLocation(p,k)};
export function drop(t){if(t){gl.deleteTexture(t.tex);if(t.f)gl.deleteFramebuffer(t.f);for(const s of t.steps||[])gl.deleteFramebuffer(s.f)}}
export const sharper=gl.getExtension('EXT_texture_filter_anisotropic');
// Mip levels of what is drawn anew in every frame. The browser's own call waits for the
// graphics card, and that shows as a hitch when another program is using it as well.
export function mipmapNow(t,w=t.w,h=t.h,layers=1){
 const k=t.dim||gl.TEXTURE_2D,p=sky.programs[t.dim?'halves':'halve'],only=l=>{gl.texParameteri(k,gl.TEXTURE_BASE_LEVEL,l);gl.texParameteri(k,gl.TEXTURE_MAX_LEVEL,l)};
 if(!t.steps){
  t.steps=[];
  for(let i=1;Math.max(w,h)>>i;i++)for(let l=0;l<layers;l++){
   const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);t.steps.push({f,i,l,w:Math.max(1,w>>i),h:Math.max(1,h>>i)});
   if(t.dim)gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t.tex,i,l);else gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,k,t.tex,i);
  }
 }
 gl.useProgram(p);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(k,t.tex);gl.uniform1i(at(p,'src'),0);gl.bindVertexArray(null);
 for(const c of [gl.BLEND,gl.DEPTH_TEST,gl.SCISSOR_TEST,gl.CULL_FACE])gl.disable(c);
 for(const s of t.steps){
  if(!s.l)only(s.i-1);if(t.dim)gl.uniform4f(at(p,'pick'),s.l,0,0,0);
  gl.bindFramebuffer(gl.FRAMEBUFFER,s.f);gl.viewport(0,0,s.w,s.h);gl.drawArrays(gl.TRIANGLES,0,3);
 }
 gl.texParameteri(k,gl.TEXTURE_BASE_LEVEL,0);gl.texParameteri(k,gl.TEXTURE_MAX_LEVEL,1000);
}
export function mipmap(t,aniso){
 const k=t.dim||gl.TEXTURE_2D;gl.bindTexture(k,t.tex);gl.generateMipmap(k);gl.texParameteri(k,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 if(aniso&&sharper)gl.texParameterf(k,sharper.TEXTURE_MAX_ANISOTROPY_EXT,aniso);
}
// layout: [location, size, stride, offset, divisor] per attribute buffer
export function vertexArray(parts,index){
 const vao=gl.createVertexArray();gl.bindVertexArray(vao);
 for(const {buffer,data,usage,attrs} of parts){
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);if(data)gl.bufferData(gl.ARRAY_BUFFER,data,usage||gl.STATIC_DRAW);
  for(const [loc,size,stride,offset,div=0] of attrs){gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,stride*4,offset*4);gl.vertexAttribDivisor(loc,div)}
 }
 if(index){gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW)}
 gl.bindVertexArray(null);return vao;
}
// Values shared by one frame, and how to hand them to a program.
export const air={},airMaps={};
export function givePose(p,c){
 gl.useProgram(p);
 if(at(p,'viewProj'))gl.uniformMatrix4fv(at(p,'viewProj'),false,c.vp);
 if(at(p,'aim'))gl.uniformMatrix3fv(at(p,'aim'),false,c.aim);
}
export function give(p,maps,vars){
 // For draws that are not a full screen pass.
 gl.useProgram(p);let i=0;
 for(const k in maps){if(!maps[k]||!at(p,k))continue;gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(maps[k].dim||gl.TEXTURE_2D,maps[k].tex);gl.uniform1i(at(p,k),i++)}
 for(const k in airMaps){const l=!(k in maps)&&at(p,k);if(l){gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,airMaps[k].tex);gl.uniform1i(l,i++)}}
 for(const k in vars){
  const v=vars[k],l=at(p,k);if(!l)continue;const n=v.length;
  if(n===16)gl.uniformMatrix4fv(l,false,v);else if(n===9)gl.uniformMatrix3fv(l,false,v);
  else if(n===1)gl.uniform1f(l,v[0]);else if(n===2)gl.uniform2f(l,v[0],v[1]);else if(n===3)gl.uniform3f(l,v[0],v[1],v[2]);else gl.uniform4fv(l,v);
 }
}
export const feed=give; // the craft calls it that
// A full screen pass that takes matrices and any kind of texture. A program
// is drawn either by this or by the page's pass(), which caches its units.
// shows: only where the picture shows one of these, for a program that was made for it, see tiles.js.
export function flatPass(p,target,maps,vars,shows=0){
 give(p,maps,vars);gl.bindFramebuffer(gl.FRAMEBUFFER,target.f);gl.viewport(0,0,target.w,target.h);drawTiles(p,target.w,target.h,shows);
}
// sky: open sky. sea: water, whatever shines in it. land: ground, also where the sea is only drawn as on a map. glass: land in the mirror of the
// water. low: ground less than 14 m over the sea and 5200 m away. none: closed cloud before all of it.
export const SHOWS={sky:1,sea:2,land:4,glass:8,low:16,none:32},tiles={on:false,off:false,map:null,wide:0,high:0};
// w, h: the pixels of the viewport. shows below zero: on all squares that show none of it, for the rest beside such a pass. Without squares nothing is left over.
export function drawTiles(p,w,h,shows=0){
 const t=tiles;if(shows<0&&!t.on)return;if(p.tiled)gl.uniform2f(at(p,'pixelOf'),1/w,1/h);if(!shows||!t.on||!p.tiled)return gl.drawArrays(gl.TRIANGLES,0,3);
 gl.activeTexture(gl.TEXTURE0+TILES);gl.bindTexture(gl.TEXTURE_2D,t.map.tex);gl.uniform4f(at(p,'tileHow'),t.wide,t.high,t.map.w,shows);
 gl.drawArrays(gl.TRIANGLES,0,6*t.map.w*t.map.h);gl.uniform4f(at(p,'tileHow'),0,0,0,0);
}

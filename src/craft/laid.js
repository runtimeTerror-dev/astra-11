// How the streams get into the picture. As long as they are threads in the distance they are marched for every point of it. Right before the
// lens they fill it, and nothing in them is as fine as a point any more: then their gas is drawn half as wide and high and laid over the
// picture along the rims of whatever stands before it. The insides of the mouths are always drawn sharp and before all the gas, for the
// stream of one engine may stand before the mouth of another.
// gl and give come from the caller, so that tools/test/jets/lab.html draws in the same way.
import {JETROWS} from './jets.glsl.js';

// Only the far side of each hull, so that the eye may be inside.
export function hulls(gl,P,give,maps,vars,n,flip=false){
 gl.enable(gl.CULL_FACE);gl.frontFace(flip?gl.CW:gl.CCW);gl.cullFace(gl.FRONT);
 give(P,maps,vars);gl.bindVertexArray(null);gl.drawArraysInstanced(gl.TRIANGLES,0,192,n);
 gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);gl.cullFace(gl.BACK);
}
// maps, vars: for the picture `on`, whose lens has its real size. half: a picture half as wide and high that nobody needs just now, or null.
// more: draws what else may lie in it.
export function layStreams(gl,P,give,maps,vars,n,on,half,flip=false,more=null){
 const A=vars.jetAir,part=k=>[A[0],k,A[2],A[3]],over=keep=>gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,keep?gl.ZERO:gl.ONE,keep?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);
 gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);over(true);
 const mouths=()=>hulls(gl,P.jet,give,maps,{...vars,jetAir:part(2)},n,flip);
 if(!half){mouths();hulls(gl,P.jet,give,maps,{...vars,jetAir:part(0)},n,flip)}
 else{
  const k=on.w/half.w,L=vars.lens;
  gl.bindFramebuffer(gl.FRAMEBUFFER,half.f);gl.viewport(0,0,half.w,half.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);if(more){more(half);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.enable(gl.BLEND)}over(false);
  hulls(gl,P.jet,give,maps,{...vars,jetAir:part(1),lens:[L[0]*k,1/half.w,1/half.h,L[3]],shake:[vars.shake[0],vars.shake[1],1/half.w,1/half.h]},n,flip);
  gl.bindFramebuffer(gl.FRAMEBUFFER,on.f);gl.viewport(0,0,on.w,on.h);over(true);mouths();
  give(P.jetLay,{laid:half,depth:maps.depth},{shake:vars.shake});gl.drawArrays(gl.TRIANGLES,0,3);
 }
 gl.disable(gl.BLEND);gl.depthMask(true);
}
// How many points of the picture are marched, one stream counted after the other. jet: the rows of streams.js, look: the way the lens looks,
// lens: [tangent of a point, 1/width, 1/height].
export function filled(jet,n,look,lens){
 const px=lens[0],wide=.62*px*Math.hypot(1/lens[1],1/lens[2]);let sum=0;
 for(let j=0;j<n;j++){
  const o=4*JETROWS*j;if(jet[o+20]<.5)continue;const L=jet[o+15],w0=jet[o+18],w1=jet[o+19];
  for(let k=0;k<8;k++){
   const u=(k+.5)/8,s=L*u*u,x=jet[o]+jet[o+12]*s,y=jet[o+1]+jet[o+13]*s,z=jet[o+2]+jet[o+14]*s,far=x*look[0]+y*look[1]+z*look[2],d2=x*x+y*y+z*z;
   if(far<.4||d2-far*far>wide*wide*far*far)continue;
   const along=(x*jet[o+12]+y*jet[o+13]+z*jet[o+14])**2/d2,W=w0+w1*s;sum+=2*W*Math.max(W,L*u*.25*Math.sqrt(Math.max(0,1-along)))/d2;
  }
 }
 return sum/(px*px);
}

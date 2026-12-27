// Two pictures in one. Direct3D builds a program that paints several pictures a second time when it is first drawn, on the thread that draws, one after
// the other: for a long program that is seconds of the first visit. So a long one paints its two, four halves to a pixel each, packed into one of whole
// numbers, and pairApart, which is three lines, lays them out as the two they are.
//
//   flatJob(pairShape+`void main(){ ... pair=pairOf(a,b);}`,PAIR)     the long program
//   pass(P,into,...);pass(F.P.pairApart,both,{pair:into},{})          into: a pairSurface, both: a target with two pictures, blended if need be
import {add} from '../base/systems.js';
import {gl} from '../page/observatory.js';
import {flatJob} from './programs.js';

export const PAIR='uvec4 pair';
export const pairShape='uvec4 pairOf(vec4 a,vec4 b){return uvec4(packHalf2x16(a.xy),packHalf2x16(a.zw),packHalf2x16(b.xy),packHalf2x16(b.zw));}\n';
export const apartShape=`uniform highp usampler2D pair;layout(location=1) out vec4 more;
void main(){uvec4 p=texelFetch(pair,ivec2(gl_FragCoord.xy),0);frag=vec4(unpackHalf2x16(p.x),unpackHalf2x16(p.y));more=vec4(unpackHalf2x16(p.z),unpackHalf2x16(p.w));}`;
add({name:'pair',order:0,jobs:()=>({pairApart:flatJob(apartShape)})});
export function pairSurface(w,h){
 const k=gl.TEXTURE_2D,tex=gl.createTexture(),f=gl.createFramebuffer();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(k,tex);gl.texStorage2D(k,1,gl.RGBA32UI,w,h);
 for(const q of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(k,q,gl.NEAREST);for(const q of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(k,q,gl.CLAMP_TO_EDGE);
 gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,k,tex,0);return {tex,f,w,h};
}

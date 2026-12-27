// Hot air. A small picture of how far the lens looks past what is there, in heights of the picture. Plumes, molten ground,
// blasts and the jump add to it, and the shutter in resolve.js looks through it. It never moves the craft.
import {gl} from '../page/observatory.js';
import {F} from './targets.js';

// A picture half as wide and high as the one that is drawn. F.bend.used says whether anybody wrote into it.
export function openBend(){
 const t=F.bend;gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.viewport(0,0,t.w,t.h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(false);
}
export function shutBend(){gl.disable(gl.BLEND);gl.depthMask(true);gl.bindVertexArray(null)}
export {bendHead} from './bend.glsl.js';

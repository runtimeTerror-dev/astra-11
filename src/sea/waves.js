// The sea for whoever swims in it, flies over it or hears it. Shaders ask sea/waves.glsl.js the same questions.
import {clockNow} from '../fly/sim.js';
import {ease,len3,smooth} from '../base/maths.js';
import {heightAt} from './plumb.js';

// How high the water stands that nothing may go below, neither craft nor lens nor spray. That is the level. Whatever rides on the waves
// asks seaAt.
export const seaTop=(x,z)=>0;
// Height and speed upward in metres and m/s, and the x and z of the normal, as the sea is drawn, to a few centimetres. It is known within
// thirty metres of the craft, and coarser, to a few decimetres, up to a hundred and twenty ahead of it. Elsewhere, and before the card has
// answered, the sea is level. There is one answer for all who ask, so take from it at once what you need.
export const seaAt=(x,z,t=clockNow)=>heightAt(x,z,t);
// The height the lift of a craft holds on to. At rest it rises and falls with the sea beneath it. At speed it flies over the waves, just
// high enough for the highest crest of the next hundred metres: in a common sea that is half a metre, in a storm it is eight, and there it
// clears them by little more than a metre. With either boost it goes over their very tops and remembers them for a second or two: a hundred
// metres are a fifth of a second at Mach 1.6, and nobody rises eight metres in that. Whoever pushes the nose down goes lower than the lift would have it, until
// the water takes him: sea/slap.js says how.
const over={y:0};
export function seaRide(c,dt){
 const v=len3(c.v),fast=smooth(8,45,v);let mean=0,top=0;
 if(fast<1){const s=Math.sin(c.yaw),k=Math.cos(c.yaw);for(const [a,b] of [[0,3.6],[-2.2,-2.4],[2.2,-2.4],[0,0]])mean+=.25*seaAt(c.p[0]+k*a+s*b,c.p[2]-s*a+k*b).y}
 if(fast>0){for(let i=0;i<9;i++){const t=Math.min(.95,105/v)*i/8,w=4.6*(i%3-1)/v;top=Math.max(top,seaAt(c.p[0]+c.v[0]*t+w*c.v[2],c.p[2]+c.v[2]*t-w*c.v[0]).y)}top=Math.max(0,top-(.5+.17*Math.max(0,top-2.5))*(1-smooth(200,420,v)));if(seaAt(c.p[0],c.p[2]).y!==0)top-=2.5*smooth(.25,.8,-c.aimPitch)}
 const to=mean+(top-mean)*fast;over.y+=(to-over.y)*(fast>0?ease(to>over.y?9+.045*Math.max(0,v-200):1.6*(1-.8*smooth(180,420,v)),dt)*fast+1-fast:1);return over.y;
}

// Air that is pressed together and runs outward: when an engine lights, when a burner comes in, at a surge. Dust and spray are blown
// along by it (winds.blasts), the lens sees the world bend at its skin and where it runs over the ground, and in damp air it is a
// breath of mist. Anybody may ask for one: blow([x,y,z],force,{from,run,thick,lasts}).
// The one of Double Boost is of another size: thirty tons are thrown forward in one kick, and the air behind them is thrown away. It is a wall
// that runs out from the mouths, over the lens and on. wash.js and sea/wash.js ask `great` where it runs over the ground and over water.
import {smooth} from '../base/maths.js';
import {prefs} from '../base/prefs.js';
import {add} from '../base/systems.js';
import {gl} from '../page/observatory.js';
import {BLOWS,blowJobs} from './blows.glsl.js';
import {drive} from '../fly/drive.js';
import {craft} from '../fly/state.js';
import {give} from '../render/draw.js';
import {iris} from '../render/resolve.js';
import {lit} from '../render/scene.js';
import {F} from '../render/targets.js';
import {vapour} from '../sky/vapour.js';
import {winds} from '../world/winds.js';

export const blows=[],row={at:new Float32Array(4*BLOWS),how:new Float32Array(4*BLOWS),n:0};
// go: the air in which it runs goes along with the craft at first. slows: how soon it runs slower. widens: metres its wall gets thicker for each it has run.
// heavy: share of its speed that it lacks at first, so that one sees it leave the craft before it is over the lens.
export function blow(p,force=1,{from=1.2,run=62,thick=2.2,lasts=.55,wind=34,go=null,slows=1.6,widens=0,calms=4,heavy=0}={}){
 const b={p:[...p],front:from,v:wind*force,thick,base:thick,force,age:0,run,lasts,go:go&&[...go],slows,widens,calms,heavy};if(blows.length>=BLOWS)over(blows[0]);blows.push(b);winds.blasts.push(b);return b;
}
export const great={now:null}; // the blow of Double Boost while it runs, for whoever lies in its way
function thrown(q,again){
 const rho=craft.rho??1;if(rho<.01||craft.down)return;
 const p=[0,0,0];for(let i=0;i<4;i++)for(let k=0;k<3;k++)p[k]+=.25*(drive.at[i][k]+1.6*drive.way[i][k]);
 great.now=blow(p,again?1.4:2.1,{from:2,run:190,thick:1.1,widens:.045,lasts:1.1,wind:16,go:craft.v.map(x=>.96*x),slows:.12,calms:1.6,heavy:.75});
}
function over(b){const i=blows.indexOf(b),j=winds.blasts.indexOf(b);if(i>=0)blows.splice(i,1);if(j>=0)winds.blasts.splice(j,1)}
function draw(P,shared,shake,more){
 give(P,{depth:F.depth,curls:vapour.curl},{...shared,blowAt:row.at,blowHow:row.how,shake,...more});gl.bindVertexArray(null);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,row.n);
}
add({name:'blows',order:-5,jobs:blowJobs, // before what it blows along
 reset(why){if(why!=='round')for(const b of [...blows])over(b);row.n=0;great.now=null},
 event(e,q){if(e.type==='over'&&e.step==='light')thrown(q,e.again)},
 tick(dt,q,c){
  for(let i=blows.length-1;i>=0;i--){
   const b=blows[i];b.age+=dt;b.front+=b.run*dt*Math.exp(-b.slows*b.age)*(1-b.heavy*Math.exp(-b.age/.15));b.thick=b.base+b.widens*b.front;b.v*=Math.exp(-b.calms*dt);
   if(b.go){const l=Math.exp(-.8*dt);for(let k=0;k<3;k++){b.p[k]+=b.go[k]*dt;b.go[k]*=l}}
   if(b.age>b.lasts){over(b);if(great.now===b)great.now=null}
  }
  row.n=blows.length;const damp=smooth(.35,.95,craft.rho??1);
  blows.forEach((b,i)=>{row.at.set([b.p[0]-c.eye[0],b.p[1]-c.eye[1],b.p[2]-c.eye[2],b.front],4*i);row.how.set([b.force*Math.min(1,(craft.rho??1)*1.3),b.thick,smooth(.1,1,b.age/b.lasts),damp],4*i)});
 },
 bend(c,e){if(row.n)draw(F.P.jetBlow,{...e.shared,aim:c.aim},[0,0,1/F.bend.w,1/F.bend.h],{thump:[prefs.shake?.0055:0]})},
 after(c,e){
  if(!row.n)return;gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
  const s=(.16+.40*lit.sun)*iris.gain;draw(F.P.jetMist,e.shared,[e.jitter?.[0]||0,e.jitter?.[1]||0,1/F.w,1/F.h],{tone:[s,.95*s,.93*s]});gl.disable(gl.BLEND);gl.depthMask(true);
 }});

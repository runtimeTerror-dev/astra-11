// Everything that moves through the world: the craft, its light, ash,
// trails, rings and beacons. Positions go to the GPU relative to the camera.
import {cross3,ease,mix,smooth,unit} from '../base/maths.js';
import {RP} from '../base/planet.js';
import {atlas,clamp,flow,gl,PI,plates,weatherMap} from '../page/observatory.js';
import {craftKit} from '../craft/craft.js';
import {moteFragment,moteVertex,ringFragment,ringVertex,spriteFragment,spriteVertex} from '../craft/motes.glsl.js';
import {drawPlasma,plasmaFrame,plasmaJobs} from '../craft/plasma.js';
import {hurt} from '../craft/state.js';
import {course,courses,gateAt} from '../fly/course.js';
import {survey2} from '../fly/places.js';
import {clockNow} from '../fly/sim.js';
import {craft} from '../fly/state.js';
import {abyss} from '../hole/state.js';
import {air,feed,vertexArray} from './draw.js';
import {seaRest} from '../sea/waves.glsl.js';
import {each} from '../base/systems.js';
import {meshJob,meshProgram} from './programs.js';
import {F} from './targets.js';
import {holeF,sunDir} from '../sky/turn.js';
import {tale} from '../ui/tale.js';
import {surfaceAt} from '../world/ground.js';
import {lava} from '../world/lava.js';
import {buildArches,layCourses,measureHome,placeLights,rng,survey,world} from '../world/home.js';

const M={},LAMPS=256;
export const sceneJobs=()=>({...craftKit.jobs(),...plasmaJobs(),rock:meshJob(rockVertex,rockFragment),sprite:meshProgram(spriteVertex,spriteFragment),mote:meshProgram(moteVertex,moteFragment),ring:meshProgram(ringVertex,ringFragment)});
// Free-standing rock goes into the same buffer as the land and is lit with it.
const rockVertex=`
layout(location=0) in vec3 at;layout(location=1) in vec3 up;
uniform vec3 origin;out vec3 q;out vec3 n;out float brim;
void main(){q=at+origin;n=up;vec3 p=q;float beyond=max(0.,length(p.xz)-RP*atan(sqrt(eye.y*(2.*RP+eye.y)),RP));brim=beyond*beyond/(2.*RP);if(mirror>.5)p.y=imageOf(eye.y,length(p.xz),p.y+eye.y)-eye.y;gl_Position=onScreen(bent(p));}`;
const rockFragment=seaRest+`
in vec3 q;in vec3 n;in float brim;uniform vec4 eye;uniform float mirror;
layout(location=0) out vec4 frag;
void main(){
 float y=q.y+eye.y;if(y<=brim+seaHigh(q.xz))discard;
 vec3 v=normalize(n);v/=abs(v.x)+abs(v.y)+abs(v.z);
 vec2 o=v.z<0.?(1.-abs(v.yx))*vec2(v.x<0.?-1.:1.,v.y<0.?-1.:1.):v.xy;
 o=floor((o*.5+.5)*2047.+.5);
 float w=2.+(o.x+o.y*2048.)/4194304.;
 frag=vec4(q.x,y,q.z,mirror>.5?-w:w);
}`;
function buildRock([pos,index]){
 const n=new Float32Array(pos.length);
 for(let i=0;i<index.length;i+=3){
  const [a,b,c]=[index[i]*3,index[i+1]*3,index[i+2]*3],u=[0,1,2].map(k=>pos[b+k]-pos[a+k]),v=[0,1,2].map(k=>pos[c+k]-pos[a+k]),x=cross3(v,u);
  for(const o of [a,b,c])for(let k=0;k<3;k++)n[o+k]+=x[k];
 }
 const d=new Float32Array(pos.length*2);for(let i=0;i<pos.length/3;i++){const v=unit([n[3*i],n[3*i+1],n[3*i+2]]);for(let k=0;k<3;k++){d[6*i+k]=pos[3*i+k];d[6*i+3+k]=v[k]}}
 return {count:index.length,vao:vertexArray([{buffer:gl.createBuffer(),data:d,attrs:[[0,3,6,0],[1,3,6,3]]}],index)};
}
export function buildScene(){
 const buf=()=>gl.createBuffer(),quad=new Float32Array([-1,-1,1,-1,-1,1,1,1]);
 {const inst=buf(),data=new Float32Array(8*LAMPS);M.sprite={inst,data,n:0,vao:vertexArray([{buffer:buf(),data:quad,attrs:[[0,2,2,0]]},{buffer:inst,data,usage:gl.DYNAMIC_DRAW,attrs:[[1,4,8,0,1],[2,3,8,4,1]]}])}}
 {const R=rng(77),v=new Float32Array(4*2600).map(()=>R());M.mote={vao:vertexArray([{buffer:buf(),data:quad,attrs:[[0,2,2,0]]},{buffer:buf(),data:v,attrs:[[1,4,4,0,1]]}])}}
 {const v=[],e=[],N=120;for(const [a,b] of [[[-.055,0],[.055,0]],[[.045,-.05],[.045,.05]]])for(let i=0;i<=N;i++){const o=v.length/3,t=i/N*2*PI;v.push(t,...a,t,...b);if(i<N)e.push(o,o+1,o+2,o+1,o+3,o+2)}M.ring={count:e.length,vao:vertexArray([{buffer:buf(),data:new Float32Array(v),attrs:[[0,3,3,0]]}],new Uint16Array(e))}}
 measureHome();survey();survey2();const rock=buildArches();if(rock)M.rock=buildRock(rock);placeLights();layCourses();
}
// Light at the craft, from the same heights the ground is drawn with.
export const lit={sun:1,open:1,lamp:0,ground:[.03,.03,.035,0]};
function lightCraft(p,dt){
 // The higher the craft, the farther down it sees past the edge of the planet.
 const dip=Math.acos(RP/(RP+Math.max(0,p[1])));
 let sun=smooth(-.10,.04,Math.asin(clamp(sunDir[1],-1,1))+dip);const flat=Math.hypot(sunDir[0],sunDir[2])||1;
 if(p[1]<2600)for(let t=6;t<5200&&sun>0;t=t*1.17+4){const g=surfaceAt(p[0]+sunDir[0]*t,p[2]+sunDir[2]*t);sun=Math.min(sun,smooth(-.045,.06,sunDir[1]/flat-(g-p[1])/(t*flat)))}
 lit.sun=mix(lit.sun,sun,ease(8,dt));lit.open=mix(.55,1,lit.sun);
 // Its own lights come on in the shade, and stay on in space.
 lit.lamp=Math.max(smooth(4e4,1.6e5,p[1]),.6*(1-smooth(.05,.5,lit.sun)))*1.0*(1-smooth(0,1,craft.heat*2));
 const near=1-smooth(4,60,craft.agl),k=.35+.65*lit.sun,m=lava.lit.ground;
 lit.ground=[.036*k+(m?m[0]:0),.030*k+(m?m[1]:0),.030*k+(m?m[2]:0),near];
}
const sceneMaps=()=>({gas:atlas,flow,plates,weatherMap,...F.skyMaps});
export function setScene(c,q,dt){
 lightCraft(q.p,dt);
 craftKit.update(q,dt,{eye:c.eye,sunDir,sun:lit.sun,open:lit.open,lamp:lit.lamp,ground:lit.ground,clock:clockNow,hole:holeF});
 plasmaFrame(c,q,dt);fillSprites(c.eye);
}
// One table for the world and one for its mirror, filled anew whenever it is asked for: some 130 names, ten times in a picture.
const shares=[{},{}],hullLamp=[0],upright=[0],mirrored=[1];
export function shareScene(c,flip){
 const o=Object.assign(shares[flip?1:0],air,F.skyVars);o.viewProj=c.vp;o.camX=c.R;o.camY=c.U;o.camZ=c.F;Object.assign(o,craftKit.vars());
 hullLamp[0]=lit.lamp;o.hullLamp=hullLamp;o.mirror=flip?mirrored:upright;return o;
}
export function drawThings(c,q,kind,flip){
 const v=shareScene(c,flip),tex=sceneMaps(),k=craft;
 if(kind==='ready'){craftKit.shadow(tex,v);return}
 if(kind==='solids'){
  if(M.rock&&Math.hypot(c.eye[0],c.eye[2])<60000){
   feed(F.P.rock,{},{...v,origin:c.eye.map(x=>-x)});gl.bindVertexArray(M.rock.vao);gl.drawElements(gl.TRIANGLES,M.rock.count,gl.UNSIGNED_INT,0);gl.bindVertexArray(null);
  }
  gl.bindVertexArray(null);return;
 }
 if(kind==='craft'){
  each('body',c,{flip,shared:v,maps:tex});
  if(k.down||tale.away)return;
  gl.depthMask(true);gl.disable(gl.BLEND);craftKit.draw(tex,v);
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);craftKit.glass(tex,v);
  gl.depthMask(true);gl.disable(gl.BLEND);return;
 }
 if(kind!=='light')return;
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);
 if(!k.down&&!tale.away){
  craftKit.glow(tex,v);
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);
 }
 if(abyss.on||hurt.lost){
  drawPlasma(c,q,v,tex,flip);
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.enable(gl.DEPTH_TEST);
 }
 const race=courses[course];
 if(race){
  gl.bindVertexArray(M.ring.vao);
  for(let i=Math.max(0,gateAt-1);i<Math.min(race.gates.length,gateAt+4);i++){
   const G=race.gates[i],age=clockNow-G.passed,next=i===gateAt;if(i<gateAt&&age>1)continue;
   const a=i<gateAt?Math.max(0,1-age)*2.4:next?1:.34,tone=i<gateAt?[.7,1.5,2.2]:next?[2.5,1.15,.36]:[.45,.72,1.05];
   feed(F.P.ring,{solid:F.spot},{...v,gate:[...[0,1,2].map(j=>G.p[j]-c.eye[j]),G.r*(i<gateAt?1+age*.5:1)],gateX:G.x,gateY:G.y,gateZ:G.z,look:[...tone,a*(G.r>60?1.5:1)]});
   gl.drawElements(gl.TRIANGLES,M.ring.count,gl.UNSIGNED_SHORT,0);
  }
 }
 each('glow',c,{flip,shared:v,maps:tex});gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.enable(gl.DEPTH_TEST);
 if(M.sprite.n){feed(F.P.sprite,tex,v);gl.bindVertexArray(M.sprite.vao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,M.sprite.n)}
 if(!flip&&c.eye[1]<30000){
  // Ash in the air. At rest its flecks are points, and bright ones would pass for stars.
  feed(F.P.mote,tex,{...v,drift:F.wind||[0,0,0],motes:[130,.013,(.12+1.18*smooth(20,200,k.speed))*mix(1,.15,smooth(1500,9000,c.eye[1])),.016]});
  gl.bindVertexArray(M.mote.vao);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,2200);
 }
 gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.depthMask(true);
}
// The lamps on the arches and along the canyon walls, each with a flash in its own time.
function fillSprites(eye){
 const d=M.sprite.data;let n=0;
 if(eye[1]<20000)for(const L of world.lamps){
  const x=L.p[0]-eye[0],y=L.p[1]-eye[1],z=L.p[2]-eye[2],r=Math.sqrt(x*x+y*y+z*z);if(r>9000||n>=LAMPS)continue;
  const k=.10+1.5*Math.pow(Math.max(0,Math.cos(clockNow*1.9+L.beat)),24),o=8*n++;
  d[o]=x;d[o+1]=y;d[o+2]=z;d[o+3]=L.size*(1+r*.0011);d[o+4]=L.c[0]*k;d[o+5]=L.c[1]*k;d[o+6]=L.c[2]*k;
 }
 M.sprite.n=n;if(n){gl.bindBuffer(gl.ARRAY_BUFFER,M.sprite.inst);gl.bufferSubData(gl.ARRAY_BUFFER,0,d,0,n*8)}
}
export function normalAt(x,z,e=3){return unit([surfaceAt(x-e,z)-surfaceAt(x+e,z),2*e,surfaceAt(x,z-e)-surfaceAt(x,z+e)])}

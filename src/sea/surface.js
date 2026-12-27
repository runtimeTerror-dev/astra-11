// The sea in the flight. Its waves are rolled on the card, laid over the planet as a mesh into F.sea, which sea/waves.glsl.js explains and
// all shaders read through it, and sounded for everything that is worked out off the card.
//
// Whoever moves the water as well, a wake or a surf, takes part with a system that has the stage `water`:
//  water.shape   GLSL of a function named after the system, void name(vec2 q,float cell,inout vec3 D): adds metres east, up and north to
//                where the water stands. q: metres on the chart from the eye, where it would rest; cell: how fine it is asked for
//  water.look    GLSL, void nameLook(vec2 q,float wide,inout vec2 slope,inout float foam): the slope of that, and foam from 0 to 1
//  water.surf    GLSL, float nameSurf(vec2 q): 1 where the surf along the shore is its own, so that none is painted there
//  water.maps(), water.vars(who)   what these want. Mesh and sounding use the first, the light of open water both. who: 'sound' when the
//                water is asked how high it stands for the simulation, which is no place for the hollow that the craft itself presses
import {level,part} from '../base/detail.js';
import {add,having} from '../base/systems.js';
import {atlas,flow,gl,nextFrame,surface} from '../page/observatory.js';
import {clockNow} from '../fly/sim.js';
import {craft} from '../fly/state.js';
import {air,at,drop,give,givePose,mipmap} from '../render/draw.js';
import {flatJob,flightJob,meshJob} from '../render/programs.js';
import {F} from '../render/targets.js';
import {cloudDeck} from '../sky/clouds.js';
import {askFor,wetAt} from '../world/ground.js';
import {land,landVars} from '../world/land.js';
import {tile,viewPlanes} from '../world/mesh.js';
import {windVars} from '../world/winds.js';
import {foamText,grainText,GRAINS,laysAt,LAYN} from './light.glsl.js';
import {blockIndex,MOST,pieces,seaBlocks,slideAt} from './rings.js';
import {seaFragment,seaVertex} from './roll.glsl.js';
import {newRoll,rollTexts,seedsOf} from './roll.js';
import {CELLS,forget,PLUMB,plumbed,plumbShape} from './plumb.js';
import {atRest,dropTide,tide} from './sea.js';
import {LAP} from './spectrum.js';
import {seaWeather,weatherText} from './weather.glsl.js';
import {laidAt,newWeather,stormIn,stormsAt} from './weather.js';

// moved: the water is not level, and all that asks for it looks into F.sea. Set before the frame is drawn. storm: how much of the sea is the
// one that stands round a cyclone.
export const sea={moved:false,storm:0,blocks:0};
// Above the first height the view from orbit has the sea to itself. Above the second no wave can be told from level water any more, and from
// the third on up they sink to it, so that nobody sees them go.
const TOP=42000,FLAT=26000,SINK=9000;
const pushes=()=>having('water').map(s=>s.water);
export const seaPushed=()=>having('water').map(s=>s.water.shape||'').join('\n')+`\nvoid seaPushed(vec2 q,float cell,inout vec3 D){${having('water').filter(s=>s.water.shape).map(s=>s.name+'(q,cell,D);').join('')}}\n`;
export const seaTouched=()=>having('water').map(s=>s.water.look||'').join('\n')+`\nvoid seaTouched(vec2 q,float wide,inout vec2 slope,inout float foam){${having('water').filter(s=>s.water.look).map(s=>s.name+'Look(q,wide,slope,foam);').join('')}}\n`;
export const seaSurfed=()=>having('water').map(s=>s.water.surf||'').join('\n')+`\nfloat seaSurfed(vec2 q){float k=0.;${having('water').filter(s=>s.water.surf).map(s=>'k=max(k,'+s.name+'Surf(q));').join('')}return k;}\n`;
const force=()=>seaWeather+seaPushed();
let own=null; // what lives as long as a flight
const lies={raft:new Float32Array(16),raftId:new Int32Array(8),lays:new Float32Array(4*LAYN)},nodes=new Float32Array(4*MOST),NOTHING=new Float32Array(4);

function make(){
 const P=F.P,vao=gl.createVertexArray(),index=blockIndex(),ib=gl.createBuffer(),nb=gl.createBuffer(),foams=surface(1024,1024,gl.RGBA8,null,true,true),grains=surface(GRAINS,GRAINS,gl.RGBA8,null,true);
 own={vao,ib,nb,foams,grains,count:index.length,roller:newRoll(gl,P,at),weather:newWeather(gl,P.seaAir,at),plumb:surface(2*PLUMB,PLUMB,gl.RGBA32F),open:0,rests:0};
 own.roller.sow();
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 for(const [p,t] of [[P.seaFoams,foams],[P.seaGrains,grains]]){gl.useProgram(p);gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.viewport(0,0,t.w,t.h);gl.drawArrays(gl.TRIANGLES,0,3)}
 mipmap(foams,8);
 gl.bindVertexArray(vao);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW);
 gl.bindBuffer(gl.ARRAY_BUFFER,nb);gl.bufferData(gl.ARRAY_BUFFER,nodes.byteLength,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,16,0);gl.vertexAttribDivisor(0,1);gl.bindVertexArray(null);
}
function letGo(){
 dropTide();if(!own)return;
 own.roller.free();own.weather.free();drop(own.foams);drop(own.grains);drop(own.plumb);gl.deleteVertexArray(own.vao);gl.deleteBuffer(own.ib);gl.deleteBuffer(own.nb);own=null;sea.moved=false;forget();
}
// What a program needs that asks for the waves: the maps go into its give(), the rest is set by hand, for some of it is a list of 16.
export function seaMaps(){if(!own&&F.P.seaRoll)make();const m=own?{waves:own.roller.waves,foams:own.foams,grains:own.grains,...own.weather.maps}:{};for(const w of pushes())Object.assign(m,w.maps?.());return m}
export function seaGive(p,eye){
 if(!own)return;
 gl.useProgram(p);const l=k=>at(p,k);
 if(l('raft')||l('raftId')){pieces(eye[0],eye[2],lies);if(l('raft'))gl.uniform4fv(l('raft'),lies.raft);if(l('raftId'))gl.uniform2iv(l('raftId'),lies.raftId)}
 if(l('windows'))gl.uniform4fv(l('windows'),own.weather.vars(eye));
 if(l('lays'))gl.uniform4fv(l('lays'),laysAt(eye[0],eye[2],clockNow,lies.lays));
 if(l('seaSteep'))gl.uniform4fv(l('seaSteep'),own.roller.has.steep);
 if(l('seaTall'))gl.uniform1f(l('seaTall'),Math.hypot(own.roller.has.tall[0],own.roller.has.tall[1]));
 if(l('seaFine'))gl.uniform1f(l('seaFine'),level('water')>0?1:0);
 if(l('seaRise'))gl.uniform1f(l('seaRise'),1-Math.min(1,Math.max(0,(eye[1]-SINK)/(FLAT-SINK)))**2);
}
export const pushVars=who=>Object.assign({},...pushes().map(w=>w.vars?.(who)));
// How high the water stands round the craft, for the simulation. It comes back a few frames later and is carried on from there, so the
// grids lie where the craft will be by then: the fine one under it, the coarse one ahead.
function sound(eye){
 const c=craft,v=c.v||NOTHING,spot=CELLS.flatMap((s,i)=>[0,2].map(k=>Math.round((c.p[k]+v[k]*[.07,.36][i])/s)*s)),t=clockNow,mine=own,p=F.P.seaPlumb;
 seaGive(p,eye);give(p,seaMaps(),{...air,eye:[0,eye[1],0,t%LAP],...pushVars('sound'),spots:[spot[0]-eye[0],spot[1]-eye[2],spot[2]-eye[0],spot[3]-eye[2]]});
 gl.bindFramebuffer(gl.FRAMEBUFFER,own.plumb.f);gl.viewport(0,0,2*PLUMB,PLUMB);gl.drawArrays(gl.TRIANGLES,0,3);
 own.open++;askFor(own.plumb.f,2*PLUMB,PLUMB,d=>{mine.open--;if(mine!==own)return;tide.ice=d[6];tide.deep=d[7];plumbed(d,spot,t)});
}
part('water','Water');
add({name:'sea',
 jobs(){
  const j={seaFoams:flightJob(foamText),seaGrains:flightJob(grainText),seaAir:flightJob(weatherText()),seaPlumb:flightJob(plumbShape(force())),seaMesh:meshJob(seaVertex(force()),seaFragment)};
  for(const k in rollTexts)j[k]=flatJob(rollTexts[k]);return j;
 },
 // The first phases of the waves are worked out once, behind the loading screen.
 async ready(){for(const part of [0,1,2]){seedsOf(part);await nextFrame()}},
 free:letGo,
 // Waves come before anything is drawn, for shadows, spray and mesh of one frame have to agree. Out of sight they roll at a quarter of the pace
 // and are not laid out, but low over the water craft, spray and sound ask for them wherever one looks.
 before(c,e){
  const h=c.eye[1];sea.moved=false;if(e.cut)tide.dry=-4;if(F.blind||h>TOP||!F.P.seaRoll)return;
  if(!own)make();
  const t=(clockNow%LAP+LAP)%LAP,{roller,weather}=own,wet=e.cut||tile.wet!==false&&(!atRest()||craft.p?.[1]<80&&wetAt(craft.p[0],craft.p[2],-4)),since=own.at===undefined?1e9:clockNow-own.at,storms=stormsAt(c.eye,cloudDeck.gale);
  if(!wet&&own.rests<3){own.rests++;return}
  own.rests=0;sea.storm=stormIn(storms);roller.blow(sea.storm);
  if(since<0||since>2.5)roller.recall(t,9,.3);
  if(since!==0){roller.roll(t,since<0||since>2.5?0:since);own.at=clockNow}
  // The map of the gusts comes in a moment after the first picture. Till then the sea lies level.
  const w=windVars(c.eye);if(!wet||!w.maps.gusts)return;
  weather.blow(c.eye,p=>{
   const v=landVars(c.eye),l=laidAt(c.eye[0],c.eye[2],clockNow);
   give(p,{gas:atlas,flow,height:land.height,soil:land.soil,...w.maps},{home:[c.eye[0],0,c.eye[2],F.frame],landAt:v.landAt,windLow:w.vars.windLow,gustA:w.vars.gustA,gustB:w.vars.gustB,storms});
   gl.uniform4fv(at(p,'tiles'),v.tiles);gl.uniform4fv(at(p,'laidM'),l.laidM);gl.uniform2fv(at(p,'laidP'),l.laidP);
  },roller.has);
  sea.moved=h<FLAT;
  if(craft.p&&craft.p[1]<1500&&h<3000&&own.open<3)sound(c.eye);
 }});
// Called between the mirrored land and the land, with the depth cleared, F.spotZ bound and the depth test on, and left like that. Water goes
// into F.sea with the depth of F.spotZ, so land and waves cut each other, and so do clouds, smoke and the craft.
export function drawSeaMesh(c){
 if(!sea.moved)return;
 const p=F.P.seaMesh,half=level('water')>0?8:4,n=sea.blocks=seaBlocks(nodes,c.eye,viewPlanes(c),half);
 gl.bindFramebuffer(gl.FRAMEBUFFER,F.seaZ.f);gl.viewport(0,0,F.iw,F.ih);gl.clearBufferfv(gl.COLOR,0,NOTHING);
 gl.bindBuffer(gl.ARRAY_BUFFER,own.nb);gl.bufferSubData(gl.ARRAY_BUFFER,0,nodes,0,4*n);
 givePose(p,c);seaGive(p,c.eye);give(p,seaMaps(),{...air,...pushVars(),slide:slideAt(half)});
 gl.bindVertexArray(own.vao);gl.drawElementsInstanced(gl.TRIANGLES,own.count,gl.UNSIGNED_SHORT,0,n);gl.bindVertexArray(null);
 gl.bindFramebuffer(gl.FRAMEBUFFER,F.spotZ.f);gl.viewport(0,0,F.iw,F.ih);
}

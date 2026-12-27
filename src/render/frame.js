// One frame. The mirrored world, the world, their light, the water, the
// craft, the air and the glow. Then a resolve over time, the shutter, and the
// original's own film.
import {now} from '../base/clock.js';
import {smooth} from '../base/maths.js';
import {$,clamp,full,gl,nextFrame,pass,rad,s,saving,surface} from '../page/observatory.js';
import {craftKit} from '../craft/craft.js';
import {finishPlasma} from '../craft/plasma.js';
import {pasteSky} from '../fly/camera.js';
import {clockNow} from '../fly/sim.js';
import {craft,view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {close,closeJobs,closeSky,closeStep,closeWarm} from '../hole/close.js';
import {freeGas,gasJobs,setupGas} from '../hole/gas.js';
import {air,airMaps} from './draw.js';
import {loadAll,letGo,traffic} from '../base/assets.js';
import {each,having} from '../base/systems.js';
import {openBend,shutBend} from './bend.js';
import {lampsFrame,lampVars} from './lamps.js';
import {aimLens} from './lens.js';
import {gov} from './pace.js';
import {present} from './present.js';
import {gatherTiles} from './tiles.js';
import {begin,built,flatJob,flightJob,longest,made,meshJob,order,pageJob,parallel,tiled,works} from './programs.js';
import {developShape,gaugeShape,giveMotion,halton,iris,motionVars,openEye,resolveShape,snapshot} from './resolve.js';
import {softFor} from './rush.js';
import {buildScene,drawThings,sceneJobs,setScene,shareScene} from './scene.js';
import {F,lens,sizeTargets} from './targets.js';
import {shadeWater,waterJobs} from '../sea/sea.js';
import {drawSeaMesh,sea} from '../sea/surface.js';
import {waterShade,wetShade} from '../sea/water.glsl.js';
import {cloudDeck,cloudJobs,freeDeck,layClouds,marchClouds,moveClouds,setupClouds} from '../sky/clouds.js';
import {heavenPass,moveSky,shadeHeavens,skyLay} from '../sky/heavens.js';
import {bakeHeaven,skyJobs} from '../sky/sky.js';
import {sky} from '../sky/state.js';
import {holeF,holeR,holeU,sunDir,turnSky} from '../sky/turn.js';
import {drawVapour,mirrorVapour,settleVapour,setupVapour,vapourJobs,vapourPick,vapourWay} from '../sky/vapour.js';
import {listenShape} from '../sound/hearing.js';
import {fadeFrom,state} from '../ui/flight.js';
import {finerShape,halfShape,kindShape,lowShape,ruleShape,settleShape,wearShape} from '../world/country.glsl.js';
import {country} from '../world/country.js';
import {crustJobs,crustMaps,freeCrust} from '../world/crust.js';
import {globe,globeVars} from '../world/globe.js';
import {packShape,rangeShape,readPatch,sendPost,setupProbe,surfaceAt} from '../world/ground.js';
import {followLand,freeLand,land,setupLand,sightShape,slopeShape} from '../world/land.js';
import {shadeLava} from '../world/lava.js';
import {landMap,landShade,shadeLand} from '../world/look.js';
import {askLimits,drawLand,landFragment,landVertex,setupMesh,tile} from '../world/mesh.js';
import {lotsShape} from '../world/noise.js';
import {apartShape,fixedShape,landShape,looseShape,restShape} from '../world/shape.js';

function shareFrame(c,w,h,clock,frame,space){
 turnSky(c.eye[0],c.eye[2],c.eye[1]);pasteSky(c);
 const f=x=>x-8192*Math.round(x/8192);
 Object.assign(air,{eye:[f(c.eye[0]),c.eye[1],f(c.eye[2]),clock],home:[c.eye[0],space,c.eye[2],frame],lens:[2*c.ty/h,1/w,1/h,space],holeF,holeR,holeU,sunDir,mirror:[0],seaMoved:[sea.moved?1:0]});
 c.holeF=[...holeF];c.holeR=[...holeR];c.holeU=[...holeU];
}
// draw(kind,mirrored) puts solid things into the buffers. Kinds: solids, craft, light.
function drawWorld(c,q,dt,o){
 const {iw,ih}=F,i=F.frame++%16+1,jx=(halton(i,2)-.5)*2/iw,jy=(halton(i,3)-.5)*2/ih,still=o.still;
 aimLens(c,still?0:jx,still?0:jy);
 const J=still?[0,0]:[jx,jy];
 c.stillAim=new Float32Array(9);for(let k=0;k<3;k++){c.stillAim[k]=c.R[k]*c.tx;c.stillAim[3+k]=c.U[k]*c.ty;c.stillAim[6+k]=c.F[k]-c.R[k]*c.tx*c.sx-c.U[k]*c.ty*c.sy}
 F.space=smooth(6000,42000,c.eye[1]);
 shareFrame(c,iw,ih,o.clock,F.frame,F.space);c.now=snapshot(c,q);moveClouds();
 o.draw('ready',false);
 const wet=c.eye[1]<9000&&seaInView(c);
 globeVars(c);if(close.nox)globe.vars.globeAt[3]=Math.max(globe.vars.globeAt[3],smooth(0,.3,close.nox.by));
 gl.bindFramebuffer(gl.FRAMEBUFFER,F.spotZ.f);gl.viewport(0,0,iw,ih);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
 gl.clearColor(0,0,0,0);gl.clearDepth(1);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);
 gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 if(wet){drawLand(c,true);o.draw('solids',true);gl.clear(gl.DEPTH_BUFFER_BIT)}
 drawSeaMesh(c);
 drawLand(c,false);o.draw('solids',false);
 gl.disable(gl.DEPTH_TEST);
 const deck=globe.vars.globeAt[3]<1,mist=deck?marchClouds(c,F.depth):null;
 gatherTiles(c,globe.vars.globeAt[3]>0?null:mist,mist?.pick); // where the small planet comes in, the clouds fade
 if(globe.vars.globeAt[3]<1){shadeLand(c,F.spot,o.maps,{...o.vars,...globe.vars});shadeLava(c,F.spot)}closeSky(c,o.shutter);shadeHeavens(c,J,tile.wet!==false);
 if(having('lit').length){gl.bindFramebuffer(gl.FRAMEBUFFER,F.under.f);gl.viewport(0,0,iw,ih);each('lit',c,{dt,cut:o.cut,flip:false,shared:shareScene(c,false)});gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);gl.bindVertexArray(null)}
 // The sky in the water: clouds and plumes over the mirrored land, then the craft.
 if(wet){if(deck)layClouds(c,F.under,F.depth,marchClouds(c,F.depth,true));mirrorVapour(c,F.under,F.spot,o.maps,o.vars)}
 if(wet&&q&&c.eye[1]<900){
  gl.bindFramebuffer(gl.FRAMEBUFFER,F.underZ.f);gl.viewport(0,0,iw,ih);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
  o.draw('craft',true);o.draw('light',true);gl.disable(gl.DEPTH_TEST);
 }
 shadeWater(c,F.lit,F.under,o.maps,o.vars);
 gl.bindFramebuffer(gl.FRAMEBUFFER,F.litZ.f);gl.viewport(0,0,iw,ih);gl.enable(gl.DEPTH_TEST);
 o.draw('craft',false);
 gl.disable(gl.DEPTH_TEST);
 layClouds(c,F.lit,F.depth,mist);F.where=deck?cloudDeck.where:F.none??=surface(1,1);
 drawVapour(c,F.lit,F.depth,o.maps,o.vars);
 gl.bindFramebuffer(gl.FRAMEBUFFER,F.litZ.f);gl.viewport(0,0,iw,ih);gl.enable(gl.DEPTH_TEST);
 o.draw('light',false);
 gl.depthMask(true);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.bindVertexArray(null);
 settleVapour(F.lit,F.depth);
 // Hot air, for the shutter to look through.
 {const e={dt,flip:false,shared:shareScene(c,false)};if(having('bend').length){openBend();each('bend',c,e);shutBend()}}
 // A jump cut has no past. On a trip a long way in one picture is only haste.
 const b=F.before,cut=!b||o.cut||!trip.on&&Math.hypot(...[0,1,2].map(k=>c.eye[k]-b.eye[k]))>400+c.eye[1]*.2;
 if(cut){F.before=null;F.cuts=(F.cuts||0)+1}
 giveMotion(F.P.resolve,c);
 pass(F.P.resolve,F.past[1],{now:F.lit,under:F.under,past:F.past[0],depth:F.depth,spot:F.spot,drift:F.ran||F.depth,fine:F.fine,cloudWhere:F.where,wreckWay:F.pieces||F.depth,craftWay:craftKit.way,...airMaps,...vapourWay()},{...air,...motionVars(c),...vapourPick(),shake:[J[0],J[1],F.w/iw,cut?1:0]});
 F.past.reverse();const soft=softFor(F.past[0],F.lit,J);
 giveMotion(F.P.develop,c);
 pass(F.P.develop,full,{src:F.past[0],soft,now:F.lit,bend:F.bend,depth:F.depth,spot:F.spot,drift:F.ran||F.depth,fine:F.fine,cloudWhere:F.where,wreckWay:F.pieces||F.depth,craftWay:craftKit.way,...airMaps,...vapourWay()},{...air,...motionVars(c),...vapourPick(),open:[cut?0:o.shutter,o.strain||0,J[0],J[1]],gain:[iris.gain],flash:F.flash||[0,0,0]});
 if(having('after').length){
  gl.bindFramebuffer(gl.FRAMEBUFFER,full.f);gl.viewport(0,0,F.w,F.h);gl.disable(gl.DEPTH_TEST);
  each('after',c,{dt,flip:false,jitter:J,shutter:cut?.4:o.shutter,shared:{...shareScene(c,false),viewProj:c.still,aim:c.stillAim,lens:[2*c.ty/F.h,1/F.w,1/F.h,F.space]}});gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.depthMask(true);
 }
 if(o.cut)iris.gain=iris.to=1;openEye(dt);
 F.before=c.now;
}
// Is any sea before the lens? The mirrored world is only drawn when it is.
function seaInView(c){return tile.wet!==false}
const mapJobs=()=>Object.fromEntries(Object.entries({rule:ruleShape,wear:wearShape,finer:finerShape,settle:settleShape,kind:kindShape,half:halfShape,low:lowShape}).map(([k,x])=>['map '+k,pageJob(x)]));
// What the land and the stars are made with, before anything is drawn. Work can begin with these, so they are built first.
const LAND=/^map |^(lots|slopes|fixed|loose|apart|sight|rest|pack|range)$/,HEAVEN=/^sky /;
const orderAll=()=>{
 if(works.count)return;const soon=new RegExp([LAND,HEAVEN,...having('early').map(s=>s.early.needs)].map(r=>r.source).join('|'));
 for(const jobs of [coreJobs(),skyJobs(),sceneJobs(),mapJobs()])order(jobs,soon);
};
let loading=null;
// All but the few that take longest. Nothing that is made while loading is painted with those, so it is made while they are still being built.
const BUT=/^(?!(lava|water|waterOpen|land)$)/;
// The lava takes longest of all, and in space nobody paints it: the pictures at the hole can be painted while it is still being built. What is left then,
// lastPrograms waits for, before anything is painted on Nox.
const BUT_LAVA=/^(?!lava$)/;
export const lastPrograms=report=>built([...works.left.keys()],()=>report(AT_WORK.find(([re])=>re.test(longest()))?.[1],works.count-works.left.size+' of '+works.count+' parts'));
// What has been made stays made. When a try breaks off, because a file did not come, the next one goes on from there, and nothing lies on the card twice.
const done=new Map,once=(name,f)=>{let p=done.get(name);if(!p){done.set(name,p=(async()=>f())());p.catch(()=>done.delete(name))}return p};
export const loadFlight=report=>{clearTimeout(tidy);return loading??=prepareFlight(report).finally(()=>{loading=null})};
// What the screen says while programs are built: whose turn it is, by the longest that is still in the making.
const AT_WORK=[[/^(map |shape|land|ground|crust|rest|sight|slopes|site|rock)/,'Raising the mountains'],[/^(water|sea|shore|drop|wash|foam|wake)/,'Filling the sea'],[/^(lava|plate|heap|column|grain|plume|ash|bolt|vap)/,'Lighting the volcanoes'],
 [/^(close|gas |heavens)/,'Bending the light around the hole'],[/^(sky |cloud|vol)/,'Spreading the sky'],[/^(hull|hurt|craft|jet|trail|glass|corners|sprite|mote|ring|bomb|squeeze)/,'Building the craft']];
// Everything flight needs. Each part goes on as soon as its own programs are there, while the others are still being built, and no
// program is left to be finished in the middle of a frame. report gets 0 to 1 and what is going on.
async function prepareFlight(report){
 if(F.ready){if(sky.deep!==s.deep){report(.9,'Drawing the stars');await bakeHeaven()}return}
 orderAll();begin(true);
 const P=F.P=works.P,all=[...works.left.keys(),...Object.keys(P)];
 const files=[...new Set(having('assets').filter(s=>!done.has('ready '+s.name)).flatMap(s=>s.assets))],bytes=traffic.bytes,coming=loadAll(files);
 const came=()=>files.length&&traffic.of>bytes?Math.min(1,(traffic.bytes-bytes)/(traffic.of-bytes)):1;
 // Of the time it takes the programs are most, then the steps on this thread. None of them may make the bar go back.
 let steps=0,part=0,most=0,what='Reading the maps',own='',since=now();
 const tell=()=>{
  const w=works.left.size?AT_WORK.find(([re])=>re.test(longest()))?.[1]:own||(came()<1?'Loading the craft and its sounds':'');
  if(w&&w!==what&&now()-since>1500){what=w;since=now()}
  report(most=Math.max(most,.72*made()+.08*came()+.20*Math.min(1,(steps+part)/STEPS)),what,works.left.size?works.count-works.left.size+' of '+works.count+' parts':'');
 };
 const need=re=>built(all.filter(k=>re.test(k))),step=async(n,name,f)=>{await nextFrame();await once(name,f);steps+=n;part=0},STEPS=20,clock=setInterval(tell,80);
 const stages=async()=>{
  // Whether one of these went wrong is for the system's own ready to say.
  for(const s of having('early'))need(s.early.needs).then(()=>once('early '+s.name,()=>s.early.make(P))).catch(()=>{});
  await Promise.all([(async()=>{
   await need(LAND);country.P=Object.fromEntries(['rule','wear','finer','settle','kind','half','low'].map(k=>[k,P['map '+k]]));
   await step(3,'land',()=>setupLand());await step(0,'mesh',()=>{setupMesh();setupProbe()});
   // Only the survey of the home valley needs the land's own program, the longest of all.
   await need(/^(shape|crust|hull|craft|rock|sprite|mote|ring)/);land.shape=P.shape;await step(0,'crust',crustMaps);await step(5,'scene',buildScene);
  })(),need(/^cloud[CB]/).then(()=>step(1,'clouds',()=>setupClouds(P))),need(HEAVEN).then(()=>step(4,'heaven',()=>bakeHeaven(t=>{part=4*t}))),need(BUT)]);
  await step(1,'air',setupVapour);await step(0,'gas',()=>setupGas(P));
  own='Loading the craft and its sounds';const got=await coming;
  // Sounds may follow. When there is nothing left but them to wait for, one sets off in silence after three seconds.
  for(const s of having('ready')){const r=once('ready '+s.name,()=>s.ready(P,got));await (s.name==='sound'?Promise.race([r,new Promise(d=>setTimeout(d,3000))]):r)}steps+=3;for(const f of files)letGo(f);
  own='Tracing the horizon';await step(3,'horizon',closeWarm);await need(BUT_LAVA);F.ready=true;
 };
 // A file that stays away ends it at once. Whatever does not need it is still made, for the next time.
 try{await Promise.all([coming,stages()])}finally{clearInterval(clock)}
 // Between two tries the stars may have been switched on or off.
 if(sky.deep!==s.deep)await bakeHeaven();
}
// What a flight leaves on the card makes the next start a matter of a moment. When nobody has flown for three minutes, or as soon as the card has run short of
// room, the great things go that are quickly made again, and the next start makes them behind its loading screen. What stays is small or takes long to
// make: programs, stars, craft, the small maps of land and air.
let tidy=0;
const short=()=>{for(let i=0,e;i<6&&(e=gl.getError());i++)if(e===gl.OUT_OF_MEMORY)return true;return false};
const GREAT={gas:freeGas,land:freeLand,crust:freeCrust,clouds:()=>cloudDeck.free()};
export function tidyUp(){for(const k in GREAT)if(done.delete(k))GREAT[k]();close.paint=null;F.ready=false}
export function tidyLater(n=9){
 freeDeck();clearTimeout(tidy);
 tidy=setTimeout(()=>{if(state!=='off'||gl.isContextLost())return;if(loading||n>0&&!short())tidyLater(n-1);else tidyUp()},n===9?2e3:2e4);
}
// A pointer on its way to the button gives the shaders a head start. Any earlier
// and they would take smoothness from the still views.
export function buildAhead(){
 if(parallel&&!F.ready&&state==='off'&&!saving&&!$('loading'))try{orderAll();begin()}catch(e){}
}
// dt 0: the flight is halted and only gathers a new picture, because its size has changed. Nothing in the world goes on then. Only what
// makes the picture, the finer land and how long the shutter is open, counts as in a frame of flight.
export function render(q,dt){
 const shown=dt||1/60;
 sizeTargets();const c=lens,E=view.p;
 c.eye=[...E];[c.R,c.U,c.F]=view.axes;c.ty=Math.tan(view.wide*rad/2)*Math.max(1,1.05*F.h/F.w);c.tx=c.ty*F.w/F.h;c.sx=0;c.sy=view.shift||0;
 const cut=F.jump;F.jump=false;
 turnSky(E[0],E[2],E[1]);pasteSky(c);closeStep(dt,cut);
 // The hole is traced at the full size of the picture, spread over several frames:
 // more of them when frames come faster, or when the card needs a smaller scale.
 // A new picture every sixth of a second is enough: between two of them the gas is carried on along its orbits. With half as much time again
 // for it nothing in the sky was sharper or steadier. Much less would not do, beyond a quarter of a second sky.js draws it coarser.
 F.skyTime=Math.max(1.3,2*F.res*F.res*clamp((gov.now||1)*gov.refresh/17,.6,1))*gov.sky;if(!F.blind)moveSky(c,F.skyTime,cut);
 if(E[1]<110000){followLand(E[0],E[2],Math.max(3,E[1]-surfaceAt(E[0],E[2])),cut?0:shown,cut?1e9:700000);askLimits()}
 setScene(c,q,dt);
 each('tick',dt,q,c);lampsFrame(E,c.F);Object.assign(craftKit.V,lampVars());const shutter=s.shutter*clamp(1/60/Math.max(shown,.004),.4,1.6)*.8;each('before',c,{dt,cut,flip:false,shutter});
 // Tests go forward without drawing. The next picture then starts afresh.
 if(F.blind){F.jump=true;watchGround(q);return}
 drawWorld(c,q,dt,{clock:clockNow%4096,cut,shutter,strain:craft.boost*.9+craft.heat,maps:{},vars:{},draw:(kind,flip)=>drawThings(c,q,kind,flip)});
 finishPlasma(c);
 F.fade=smooth(0,650,now()-fadeFrom)*(craft.down>0?1-smooth(.95,.62,craft.down)*(craft.moved?1-smooth(.62,.2,craft.down):1):1);
 present(F.fade);
 watchGround(q);
}
// Ask for the heights the simulation will want in the next few frames.
function watchGround(q){
 // The finest piece is 64 m wide. It comes back .05 s later, and at speed most of it had better lie ahead.
 const c=craft,lead=.05+Math.min(.05,16/Math.max(1,c.speed)),x=q.p[0]+c.v[0]*lead,z=q.p[2]+c.v[2]*lead;
 if(q.p[1]<=60000){readPatch(0,x,z,false);F.turn=(F.turn||0)+1;const k=1+F.turn%3;readPatch(k,q.p[0]+c.v[0]*(k*.12),q.p[2]+c.v[2]*(k*.12),false)}
 sendPost();
}
const systemJobs=()=>Object.assign({},...having('jobs').map(s=>s.jobs()));
const coreJobs=()=>({...systemJobs(),...closeJobs(),...gasJobs(),water:tiled(flightJob(waterShade())),wetRock:tiled(flightJob(wetShade())),heavens:tiled(flightJob(heavenPass())),skyLay:tiled(flightJob(skyLay())),land:tiled(flightJob(landShade())),landMap:tiled(flightJob(landMap())),...cloudJobs(),shape:flatJob(landShape),fixed:flatJob(fixedShape),loose:flatJob(looseShape),lots:flatJob(lotsShape),...crustJobs(),...waterJobs(),slopes:flatJob(slopeShape),apart:flatJob(apartShape),sight:flatJob(sightShape),rest:flatJob(restShape),pack:flatJob(packShape),range:flatJob(rangeShape),ground:meshJob(landVertex,landFragment),...vapourJobs(),listen:flatJob(listenShape()),resolve:flightJob(resolveShape),gauge:flatJob(gaugeShape),develop:flightJob(developShape)});

// What the craft does to the sea. sea/push.js knows how hard it presses and what water answers, sea/wash.glsl.js how that looks. Here
// both meet the flight: the maps around the lens that the water reads, the sheets of spray, drops and mist, and what is heard and felt.
import {ease,mix,smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {level} from '../base/detail.js';
import {great} from '../craft/blows.js';
import {shape} from '../craft/state.js';
import {drive} from '../fly/drive.js';
import {clockNow} from '../fly/sim.js';
import {craft} from '../fly/state.js';
import {craftCommon} from '../craft/skin.glsl.js';
import {atlas,gl} from '../page/observatory.js';
import {at,flatPass,give,vertexArray} from '../render/draw.js';
import {burst} from '../render/grains.js';
import {lampShape} from '../render/lamps.js';
import {flatJob,meshProgram} from '../render/programs.js';
import {lit} from '../render/scene.js';
import {flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {wetAt} from '../world/ground.js';
import {winds} from '../world/winds.js';
import {dryLand,sprayHere,throwWater} from './drops.js';
import {makeFling,splashOf} from './fling.js';
import {cloudAt} from './shade.js';
import {seaMove,seaReach} from './roll.glsl.js';
import {tide} from './sea.js';
import {pushVars,seaGive,seaMaps,seaPushed} from './surface.js';
import {seaAt} from './waves.js';
import {seaWeather} from './weather.glsl.js';
import {ANSWER,answerTable,DRY,FIELDS,makeWash,RING,RINGS,WET,WHITE} from './push.js';
import {leanShape,NEARBY,ringInk,SHEETS,sprayFragment,sprayVertex,trackInk,washLook,washShape,washSurf} from './wash.glsl.js';

const POINTS=644,N=NEARBY.cells,MOST=4096;
export const wash={w:makeWash(),on:false,mid:[0,0],points:0,rings:0,near:null,lean:null,shelf:[],leans:[],ground:null,answer:null,gain:[2.6,2],wet:0,look:{much:1,high:1}};
const data=new Float32Array(FIELDS*POINTS),drops=new Float32Array(RING*RINGS),jet=[0,1,2,3].map(()=>({side:0,back:0,y:0,down:0,thrust:0}));
let level0=0;const push={x:0,y:0,z:0,belly:.9,dx:0,dz:1,speed:0,load:1,rho:1,stir:0,jet,sea:()=>level0};

function stack(){
 const t=gl.createTexture(),a=gl.TEXTURE_2D_ARRAY;gl.bindTexture(a,t);gl.texStorage3D(a,1,gl.RGBA16F,N,N,3);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(a,k,v);
 return [t,[0,1,2].map(l=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t,0,l);gl.clearBufferfv(gl.COLOR,0,none);return {f,w:N,h:N}})];
}
// Its things on the card. They go when the flight ends, only the small table of answers stays.
function make(){
 const o=wash;if(o.near)return;
 [o.near,o.shelf]=stack();[o.lean,o.leans]=stack();gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 const line=div=>Array.from({length:10},(_,i)=>[i,4,FIELDS,4*(i%5)+(i>4?FIELDS:0),div]);
 o.track=gl.createBuffer();o.drops=gl.createBuffer();
 o.ribbon=vertexArray([{buffer:o.track,data,usage:gl.DYNAMIC_DRAW,attrs:line(1)}]);o.sheet=vertexArray([{buffer:o.track,data,usage:gl.DYNAMIC_DRAW,attrs:line(2*SHEETS.layers)}]);o.strips=vertexArray([{buffer:o.track,data,usage:gl.DYNAMIC_DRAW,attrs:line(2*SHEETS.strips)}]);
 o.ringed=vertexArray([{buffer:o.drops,data:drops,usage:gl.DYNAMIC_DRAW,attrs:[[0,4,RING,0,1],[1,4,RING,4,1],[2,4,RING,8,1]]}]);
 // Seen flat from low over the water it needs more than two looks to stay sharp along the way.
 o.fine=gl.createSampler();for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.REPEAT],[gl.TEXTURE_WRAP_T,gl.REPEAT]])gl.samplerParameteri(o.fine,k,v);
}
function free(){
 const o=wash;o.w.clear();o.on=false;if(!o.near)return;
 for(const t of [o.near,o.lean])gl.deleteTexture(t);for(const t of [...o.shelf,...o.leans])gl.deleteFramebuffer(t.f);for(const v of [o.ribbon,o.sheet,o.strips,o.ringed])gl.deleteVertexArray(v);gl.deleteBuffer(o.track);gl.deleteBuffer(o.drops);gl.deleteSampler(o.fine);o.near=o.lean=null;o.shelf=[];o.leans=[];
}
async function ready(){
 // An eighth of a second of sums, in slices.
 const g=answerTable();let r;for(let t=performance.now();!(r=g.next()).done;)if(performance.now()-t>12){await new Promise(f=>setTimeout(f));t=performance.now()}
 const t=wash.answer=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA16F,ANSWER.n,ANSWER.n);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,ANSWER.n,ANSWER.n,gl.RGBA,gl.FLOAT,r.value);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
}

// ---- What it does now.
const way=[0,1];let since=9;
function press(dt,q){
 const c=craft,o=push,[X,,]=q.axes,fast=Math.hypot(c.v[0],c.v[2]),open=1-smooth(.3,.6,tide.ice),over=!c.down&&q.p[1]<60&&open>.01&&wetAt(q.p[0],q.p[2]);
 // Its way, or where it looks when it has none.
 if(fast>1.5){way[0]=c.v[0]/fast;way[1]=c.v[2]/fast}else{const l=Math.hypot(X[0],X[2])||1;way[0]=-X[2]/l;way[1]=X[0]/l}
 o.x=q.p[0];o.z=q.p[2];o.y=over?q.p[1]:999;o.dx=way[0];o.dz=way[1];o.speed=fast;o.belly=-shape.belly;o.rho=(c.rho??1)*open;o.load=mix(1,Math.min(4,Math.max(.3,drive.load||1)),smooth(20,60,fast));
 level0=over?seaAt(o.x,o.z).y:0;
 // What holds the craft up while it hovers is a fifth of the full thrust, and that raises next to nothing: at rest the water under it is only ruffled. It
 // takes a climb, a descent or thrust to raise more, as over land (craft/wash.js).
 let on=0,more=0,back=0;for(let i=0;i<4;i++){on+=.25*drive.lit[i];more+=.25*(drive.push[i]*smooth(.26,.48,drive.push[i])+drive.burn[i]);back+=.25*drive.back[i]}
 const to=on*(.08+.60*smooth(.25,2.6,Math.abs(c.climb||0))+.90*Math.max(more,.9*back)*smooth(1.2,3.2,c.agl??3));o.stir+=(to-o.stir)*ease(to>o.stir?5:1.6,dt);
 for(let i=0;i<4;i++){
  const j=jet[i],a=drive.at[i],d=drive.way[i],x=a[0]-o.x,z=a[2]-o.z;
  j.side=x*way[1]-z*way[0];j.back=-(x*way[0]+z*way[1]);j.y=over?a[1]:999;j.down=Math.max(0,-d[1]);j.thrust=(DRY*drive.push[i]+WET*drive.burn[i]+WHITE*drive.over[i])*drive.lit[i];
 }
 o.over=.25*(drive.over[0]+drive.over[1]+drive.over[2]+drive.over[3]);
 wash.w.go(o,dt,clockNow);
}
// What flies.
const fling=makeFling({throwWater,burst});
function tick(dt,q){
 if(!wash.near||dt<=0)return;press(dt,q);if(wash.w.spray+wash.w.crown>.02)fling(wash.w,push,level0,level('water')>0?1:.5,dt);wallThrows(dt);
 // Water on the glass: what it throws up itself when it stands low, and its own sheets when it turns back into them.
 const w=wash.w;let more=.75*w.crown*smooth(4,1.2,w.air)*Math.min(1,w.press);
 if(w.spray>.05||w.track.on)for(let i=6;i<wash.points;i+=3){const p=FIELDS*i,t=data[p+4];if(t>5)break;if(t<.6)continue;const x=data[p]+wash.eye[0]-q.p[0],z=data[p+1]+wash.eye[1]-q.p[2];if(x*x+z*z<150&&q.p[1]<6+data[p+18]*.3){more=Math.max(more,Math.min(1,data[p+17])*(1-t/5));break}}
 wash.wet+=(more-wash.wet)*ease(more>wash.wet?7:1.4,dt);
}
// ---- Its picture on the maps.
const box=[0,0,0,0],wind=[0,0,0,0],how=[0,0,0,0],coastal=[0,0,0,0],now=[0,0,0,0],stir=[0,0,0,0];wash.eye=[0,0];
function draw(c){
 const o=wash,w=o.w,x=c.eye[0],z=c.eye[2];o.eye[0]=x;o.eye[1]=z;
 o.points=w.track.write(data,x,z,clockNow);o.rings=w.write(drops,x,z,clockNow);wind[0]=winds.low[0]*.6;wind[1]=winds.low[1]*.6;
 const coast=o.ground?.on();
 if(!o.points&&!o.rings&&!coast||c.eye[1]>MOST){o.on=false;return}
 o.on=true;o.mid[0]=Math.floor(x/NEARBY.mid)*NEARBY.mid-x;o.mid[1]=Math.floor(z/NEARBY.mid)*NEARBY.mid-z;
 if(o.points){gl.bindBuffer(gl.ARRAY_BUFFER,o.track);gl.bufferSubData(gl.ARRAY_BUFFER,0,data,0,FIELDS*o.points)}
 if(o.rings){gl.bindBuffer(gl.ARRAY_BUFFER,o.drops);gl.bufferSubData(gl.ARRAY_BUFFER,0,drops,0,RING*o.rings)}
 for(const k of [gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST])gl.disable(k);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE);gl.viewport(0,0,N,N);
 const maps={answer:{tex:o.answer},gas:atlas},eye=folded;eye[0]=x-8192*Math.round(x/8192);eye[1]=c.eye[1];eye[2]=z-8192*Math.round(z/8192);
 for(let l=0;l<3;l++){
  if(coast){gl.disable(gl.BLEND);gl.bindVertexArray(null);o.ground.paint(l,o.shelf[l],c.eye,o.mid,NEARBY.size[l]);gl.enable(gl.BLEND)}
  else{gl.bindFramebuffer(gl.FRAMEBUFFER,o.shelf[l].f);gl.clearBufferfv(gl.COLOR,0,none)}
  box[0]=o.mid[0];box[1]=o.mid[1];box[2]=2/(NEARBY.size[l]*N);box[3]=w.track.s;
  if(o.points>1){give(F.P.washTrack,maps,{eye,box,washGain:[...o.gain,0,0]});gl.bindVertexArray(o.ribbon);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,o.points-1)}
  if(o.rings){give(F.P.washRing,maps,{eye,box,washGain:[...o.gain,0,0]});gl.bindVertexArray(o.ringed);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,o.rings)}
 }
 gl.bindVertexArray(null);gl.disable(gl.BLEND);stand();shockNow(o.eye);wallNow(o.eye);
 for(let l=0;l<3;l++){lie[0]=o.mid[0];lie[1]=o.mid[1];lie[2]=NEARBY.size[l];lie[3]=l;flatPass(F.P.washLean,o.leans[l],{washMap:heights(),gas:atlas},{box:lie,washNow:now,shockAt,shockWay,wallAt})}
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);
}
const none=new Float32Array(4),folded=[0,0,0,0],lie=[0,0,0,0],heights=()=>({tex:wash.near,dim:gl.TEXTURE_2D_ARRAY});
// Where the craft is over the water, and how much it stands still there.
function stand(){const o=wash,w=o.w;now[0]=push.x-o.eye[0];now[1]=push.z-o.eye[1];now[2]=w.wide;now[3]=w.slow*smooth(.02,.45,w.press);stir[0]=w.stir;stir[1]=1-w.creep}
// For the sea: where the maps lie, and where the coast has waves of its own. The simulation gets only those.
const water={shape:washShape,look:washLook,surf:washSurf,maps:()=>({washMap:heights(),washLean:{tex:wash.lean,dim:gl.TEXTURE_2D_ARRAY}}),vars(who){
 const o=wash,g=o.ground,shore=o.on&&g?.on();how[0]=o.mid[0];how[1]=o.mid[1];how[2]=!o.on?0:who==='sound'?shore?2:0:1;
 if(shore)g.lies(coastal,o.eye);else coastal[2]=0;
 return {washHow:how,washCoast:coastal,washNow:now,washStir:stir};
}};
// ---- The sheets and the crown.
const overSea=()=>flightHead+craftCommon+lampShape+sprayHere+seaWeather+seaPushed()+seaReach+seaMove+'float seaY(vec2 q){return seaShift(q,1.,seaForce(q)).y;}\n';
export const washJobs=()=>({washTrack:meshProgram(flightHead+trackInk.vertex,flightHead+trackInk.fragment),washRing:meshProgram(flightHead+ringInk.vertex,flightHead+ringInk.fragment),washLean:flatJob(leanShape),
 spraySheet:meshProgram(overSea()+sprayVertex,flightHead+dryLand+sprayFragment)});
function drawSpray(c,e){
 const o=wash,w=o.w;let n=0;if(o.on)while(n<o.points&&data[FIELDS*n+4]<SHEETS.life)n++;
 if(!o.near||n<2)return;
 const maps={gas:atlas,spot:F.spot,...F.skyMaps,...seaMaps()},vars={...e.shared,washWind:wind,sprayHow:[w.track.s,o.look.much,o.look.high,SHEETS.layers],shock:none4,sprayAir:[lit.sun*cloudAt(push.x,push.z),lit.open,0,0],sprayEye:[c.eye[1],0,0,0],mirror:[e.flip?1:0]};
 gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.disable(gl.CULL_FACE);
 seaGive(F.P.spraySheet,c.eye);give(F.P.spraySheet,maps,{...vars,...pushVars(),rush:[push.speed*Math.min(.02,e.dt||0)*.3,0,0,0]});gl.bindSampler(0,o.fine);gl.bindVertexArray(o.sheet);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*(SHEETS.nodes+1),2*SHEETS.layers*(n-1));
 if(shockWay[3]){shock[0]=shockAt[2];shock[1]=shockAt[3];shock[2]=shockWay[3];gl.uniform4f(at(F.P.spraySheet,'sprayHow'),w.track.s,o.look.much,o.look.high,SHEETS.strips);gl.uniform4fv(at(F.P.spraySheet,'shock'),shock);gl.bindVertexArray(o.strips);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,2*(SHEETS.nodes+1),2*SHEETS.strips*(n-1))}
 gl.bindSampler(0,null);gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.depthMask(true);
}
// The line of the shock over the water.
const shockAt=[0,0,0,0],shockWay=[0,0,1,0],shock=[0,0,0,0],none4=[0,0,0,0],SONIC=341;
function shockNow(eye){
 const o=push,w=wash.w,M=o.speed/SONIC,h=w.air;shockWay[3]=o.y<900?smooth(1,1.05,M)*(1-smooth(7,34+20*(o.over||0),h))*Math.min(1.3,.55+.12*w.press)*(1+.6*(o.over||0)):0;if(shockWay[3]<.01)shockWay[3]=0;
 shockAt[0]=o.x-eye[0];shockAt[1]=o.z-eye[1];shockAt[2]=h;shockAt[3]=Math.sqrt(Math.max(0,M*M-1));shockWay[0]=o.dx;shockWay[1]=o.dz;shockWay[2]=o.speed;
}
// The wall of pressed air that Double Boost sends out (craft/blows.js) runs over the water as a white ring, and tears spray off it.
const wallAt=[0,0,0,0],torn={shape:'field',rim:1,spread:1,land:0,sea:1,hue:0,tint:[.74,.81,.88],p:[0,0,0],v:[0,0,0],r:1,jitter:1};
function wallNow(eye){
 const b=great.now,h=b?b.p[1]-level0:0;wallAt[3]=0;if(!b||h>70||b.front<=Math.abs(h)+.5||tide.ice>.6||!wetAt(b.p[0],b.p[2]))return;
 wallAt[0]=b.p[0]-eye[0];wallAt[1]=b.p[2]-eye[1];wallAt[2]=Math.sqrt(b.front*b.front-h*h);wallAt[3]=.42*b.force*(1-smooth(.5,1,b.age/b.lasts))*(1-smooth(14,70,h))/(1+b.front/90);
}
function wallThrows(dt){
 const k=wallAt[3],b=great.now;if(!b||k<.05)return;const n=dt*Math.min(3,.6+wallAt[2]/26);torn.p[0]=b.p[0];torn.p[1]=level0;torn.p[2]=b.p[2];torn.r=wallAt[2]+1;for(let i=0;i<3;i+=2)torn.v[i]=(b.go?.[i]||0)*.14;
 burst('mist',2600*k*n,Object.assign(torn,{fast:[12,42],lift:9,size:[.5,1.3],life:[.7,1.9],cover:.11}),dt);burst('drop',5200*k*n,Object.assign(torn,{fast:[10,38],lift:12,size:[.006,.022],life:[.7,1.8],cover:.9}),dt);
}
let last=-9;
// Something strikes the water: size in metres, 1 is a man, 5 a craft.
export function strike(p,size,v=[0,0,0]){wash.w.splash(p[0],p[2],size,clockNow,splashOf({throwWater,burst},p,size,v,level0))}
add({name:'wash',order:-3,water,jobs:washJobs,ready,size:make,free,
 reset(){wash.w.clear();wash.points=wash.rings=0;wash.on=false;wash.wet=0},
 tick,before(c){if(wash.near)draw(c)},glow(c,e){drawSpray(c,e)},
 // One blow for one fall: what crashes into the sea has told its splash already.
 event(e){
  if((e.type==='splash'||e.type==='skim')&&e.p){const size=e.type==='skim'?.8+2*(e.force||0):e.size||2;if(size>4)last=clockNow;strike(e.p,size,e.v||craft.v)}else if(e.type==='crash'&&e.p&&wetAt(e.p[0],e.p[2])&&clockNow-last>.5)strike(e.p,6,craft.v)},
 hear(h){h.spray=Math.max(h.spray||0,wash.wet)}});

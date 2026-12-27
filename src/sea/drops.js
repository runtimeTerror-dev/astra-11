// Water in the air. Whoever throws some says where, which way and how hard, and from then on the card knows where every drop of it is
// (sea/drops.glsl.js). Nothing is kept but the throw, so a hundred thousand drops cost the processor nothing.
import {add} from '../base/systems.js';
import {level} from '../base/detail.js';
import {smooth} from '../base/maths.js';
import {clockNow} from '../fly/sim.js';
import {craftCommon} from '../craft/skin.glsl.js';
import {atlas,gl} from '../page/observatory.js';
import {airMaps,at,give,givePose} from '../render/draw.js';
import {lampShape} from '../render/lamps.js';
import {meshProgram} from '../render/programs.js';
import {flightCommon,flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {volumeHead} from '../sky/volumes.js';
import {winds} from '../world/winds.js';
import {dropFragment,dropVertex,plumeFragment,plumeVertex} from './drops.glsl.js';
import {clearAt,cloudAt} from './shade.js';

const MOST=96,DRAWN=30,FEW=10; // kept, drawn, drawn in the water's mirror
export const drops={all:Array.from({length:MOST},()=>({t:-1e9,p:[0,0,0],way:[0,1],life:0})),drawn:0,shreds:0};
let next=0,vao=null;const four=new Float32Array(16),order=[],windNow=[0,0,0,0];
// p: its foot on the chart with the height over the sea. way: unit vector [x,z] along which it goes. wide: half its width across that, in metres.
// up, go: metres a second upward and along. feed: seconds it goes on. much: how thick, 1 for a wave on a rock. size: of a shred, in
// metres. run: seconds a metre by which it starts later from one end to the other, less than 0 from the other end. loose: 0 straight up, 1 all over the place. late: seconds from now. n: how many drops fly off it. mist: 0 water, 1 nothing but haze.
// lasts: seconds after its feeding in which there is still something to see, when the caller knows better. fade: seconds in which it thins to a
// third from then on, 0 for what only falls.
export function throwWater(p,{way=[0,1],wide=6,up=9,go=0,feed=.6,much=1,size=.03,run=0,loose=.1,late=0,n=4000,mist=0,lasts=0,fade=0}={}){
 const o=drops.all[next];next=(next+1)%MOST;for(let i=0;i<3;i++)o.p[i]=p[i];o.way[0]=way[0];o.way[1]=way[1];
 o.t=clockNow+late;o.wide=wide;o.up=up;o.go=go;o.feed=feed;o.much=much;o.size=size;o.run=run;o.loose=loose;o.n=n;o.mist=mist;o.fade=fade;o.seed=1+Math.floor(Math.random()*60000);o.life=2*wide*Math.abs(run)+(lasts?feed+lasts:feed*2+Math.min(6,2.2*up/9.81+2.6));
 const clear=clearAt(p[0],p[1]+up*up*.02,p[2]);o.sun=clear*cloudAt(p[0],p[2]);o.open=.55+.45*clear;return o;
}
// The light on whatever flies over the water, for the sheets of the wake as well.
export const sprayHere=`
uniform vec4 sprayAir; // light of the disk, open sky
vec4 toScreen(vec3 q){if(mirror>.5)q.y=-q.y;return onScreen(bent(vec3(q.x,q.y-eye.y,q.z)));}
void sprayLight(vec3 q,out vec3 lit_,out vec3 fill_,out vec4 air_){
 vec3 S=sunDir,p=q;if(mirror>.5){p.y=-p.y;S.y=-S.y;}vec3 r=bent(vec3(p.x,p.y-eye.y,p.z));float f=max(0.,dot(normalize(r),S));
 vec3 k=lampLight();k=mix(k,vec3(dot(k,vec3(.30,.59,.11))),.60)*vec3(.86,.94,1.);lit_=k*sprayAir.x*(.34+.55*pow(f,3.)+3.8*pow(f,14.));fill_=(heavens(vec3(0.,1.,0.),7.)*2.4+vec3(.05,.07,.11))*sprayAir.y+lampair(q-vec3(0.,eye.y,0.))*1.2;air_=airTo(r,q.y);
}
`;
const own=`
vec3 dropAt(vec3 q){if(mirror>.5)q.y=-q.y;return bent(vec3(q.x,q.y-eye.y,q.z));}
vec4 dropOn(vec3 r){return onScreen(r);}
`;
// The mirrored world lies in the same picture as the real one, but only the water shows it: what is mirrored is not drawn on real rock.
export const dryLand='uniform float mirror;uniform sampler2D spot;bool dryLand(){return mirror>.5&&texelFetch(spot,ivec2(gl_FragCoord.xy),0).w>.5;}\n';
// How much of it is left after t seconds.
const leftOf=(o,t)=>o.much*(1-smooth(.8,1,t/o.life))*(o.fade?Math.exp(-Math.max(0,t-o.feed)/o.fade):1);
// Those that fill most of the picture, and of these the farthest first.
function choose(c,few){
 const now=clockNow,x=c.eye[0],y=c.eye[1],z=c.eye[2];order.length=0;
 // What has thinned out until nobody sees it is not drawn any more, for a throw costs as much on its last day as on its first.
 for(const o of drops.all){const t=now-o.t;if(t<=0||t>o.life||leftOf(o,t)<.025)continue;const dx=o.p[0]-x,dy=o.p[1]+o.up*.3-y,dz=o.p[2]-z;o.far=Math.sqrt(dx*dx+dy*dy+dz*dz);if(o.far<3500)order.push(o)}
 if(order.length>few){order.sort((a,b)=>b.up*b.much/b.far-a.up*a.much/a.far);order.length=few}order.sort((a,b)=>b.far-a.far);
 windNow[0]=winds.low[0]*.55;windNow[1]=winds.low[1]*.55;return order;
}
const pack=(o,c,last)=>{const t=clockNow-o.t;four[0]=o.p[0]-c.eye[0];four[1]=o.p[1];four[2]=o.p[2]-c.eye[2];four[3]=t;four[4]=o.way[0];four[5]=o.way[1];four[6]=o.wide;four[7]=o.go;four[8]=o.up;four[9]=o.feed;four[10]=o.seed;four[11]=leftOf(o,t);four[12]=o.size;four[13]=o.mist;four[14]=o.run;four[15]=o.loose;return four};
// The body of all of them, in the half-size picture of the smoke.
function bodies(c,e){
 const p=F.P.plume,flip=e.flip<0;if(!p||!choose(c,flip?FEW:DRAWN).length)return;vao??=gl.createVertexArray();
 gl.disable(gl.CULL_FACE);gl.bindVertexArray(vao);givePose(p,c);windNow[2]=0;
 give(p,{...e.maps,...airMaps,gas:atlas},{...e.vars,mirror:[flip?1:0],camX:c.R,camY:c.U,camZ:c.F,dropWind:windNow});
 for(const o of order){gl.uniform4f(at(p,'sprayAir'),o.sun,o.open,0,0);gl.uniform4fv(at(p,'thrown'),pack(o,c));gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
 gl.bindVertexArray(null);
}
// And what flies off, drop by drop.
function draw(c,e){
 drops.drawn=drops.shreds=0;if(!choose(c,e.flip?FEW:DRAWN).length)return;
 const p=F.P.drops,part=[.35,.6,1,1.3][level('water')]??1;windNow[2]=Math.min(.02,e.dt||0)*.42;vao??=gl.createVertexArray();
 gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.depthMask(false);gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.bindVertexArray(vao);
 give(p,{gas:atlas,...F.skyMaps,spot:F.spot},{...e.shared,mirror:[e.flip?1:0],dropWind:windNow});const to=at(p,'thrown');
 for(const o of order){
  // Far off a few stand for many, and cover as much as those would.
  const full=o.n*part,n=Math.round(full*Math.min(1,(45/Math.max(20,o.far))**1.3)*(e.flip?.4:1));if(n<30)continue;
  gl.uniform4f(at(p,'sprayAir'),o.sun,o.open,0,0);gl.uniform1f(at(p,'stand'),full/n);
  gl.uniform4fv(to,pack(o,c));gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);drops.drawn++;drops.shreds+=n;
 }
 gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.depthMask(true);
}
add({name:'drops',order:-2,jobs(){const a=flightHead+craftCommon+lampShape+sprayHere+own;return {plume:meshProgram(a+'uniform vec3 camX,camY,camZ;\n'+plumeVertex,flightHead+flightCommon+volumeHead()+plumeFragment),drops:meshProgram(a+dropVertex,flightHead+dryLand+'float sat(float x){return clamp(x,0.,1.);}\n'+dropFragment)}},
 // Among the smoke they stand where the middle one of them does.
 far(c,flip){const l=choose(c,flip<0?FEW:DRAWN);return l.length?l[l.length>>1].far:undefined},volume:bodies,glow:draw,
 reset(){for(const o of drops.all)o.t=-1e9},free(){for(const o of drops.all)o.t=-1e9;if(vao)gl.deleteVertexArray(vao);vao=null}});

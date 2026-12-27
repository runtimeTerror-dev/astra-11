// What hangs in the air near the ground: ash and steam over the vents,
// mist in the low places, light between the ridges, snow and ash off the crests.
// Everything is a volume in the world. It is marched at half resolution with a
// sample that wanders over the four full pixels, and joined to the image by depth.
import {mix,smooth,wrap} from '../base/maths.js';
import {RP} from '../base/planet.js';
import {atlas,gl,pass,surface} from '../page/observatory.js';
import {air,at,drop,flatPass,give,givePose,mipmap,SHOWS,vertexArray} from '../render/draw.js';
import {bentJs} from '../render/lens.js';
import {PAIR} from '../render/pair.js';
import {flatJob,flightJob,meshProgram,tiled} from '../render/programs.js';
import {flightCommon,flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {drawEmbers,emberFragment,emberVertex} from './embers.js';
import {airShade,followLee,leeShape,setupLee} from './haze.js';
import {CURL,curlShape,shadeFragment,shadeVertex,ventFragment,ventVertex} from './plume.glsl.js';
import {cloudBefore,overcastMaps,overcastVars} from './veil.js';
import {scoutAhead,scoutShape,setupScout,spanOf} from './vents.js';
import {shadeReady,shadeVolumes,volumes,volumesIn,volumeVars} from './volumes.js';
import {globe} from '../world/globe.js';
import {land,landVars} from '../world/land.js';
import {inView,viewPlanes} from '../world/mesh.js';

// more: plumes that others set up, as in vents.js. behind(p,eye): whether a greater cloud stands before a place. Who has one sets it.
export const vapour={behind:null,ready:false,vents:[],more:[],tiles:new Map(),busy:0,list:[],count:0};
// One slow wind for everything that drifts. It turns and freshens with height.
export function windAt(p,o=[0,0,0]){
 const h=Math.max(0,p[1]),a=-1.44+.42*Math.sin(p[0]/61000+.6)+.33*Math.sin(p[2]/47000-.4)+.36*(1-Math.exp(-h/2600))+.05*Math.sin((air.eye?.[3]||0)*.0214757);
 const v=4+24*(1-Math.exp(-h/2700));
 o[0]=Math.sin(a)*v;o[1]=0;o[2]=Math.cos(a)*v;return o;
}
// The same place always gets the same luck.
export const chanceAt=(x,z,k)=>{let h=Math.imul(x,374761393)+Math.imul(z,668265263)+Math.imul(k,1274126177)|0;h=Math.imul(h^h>>>13,1103515245);h=Math.imul(h^h>>>16,2246822519);h^=h>>>15;return (h>>>0)/4294967296};
function makeCurls(){
 const tex=gl.createTexture(),f=gl.createFramebuffer(),n=CURL,k=gl.TEXTURE_3D;
 gl.bindTexture(k,tex);gl.texStorage3D(k,7,gl.RGBA8,n,n,n);
 for(let i=0;i<n;i++){gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,0,i);pass(F.P.vapCurl,{f,w:n,h:n},{},{slice:[(i+.5)/n]})}
 gl.deleteFramebuffer(f);
 const t={tex,dim:k,w:n,h:n};mipmap(t);gl.texParameteri(k,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 for(const q of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(k,q,gl.REPEAT);
 return t;
}
// The dither of the march is spread evenly over every three by three pixels, so the
// mean of nine is nearly still. Plumes keep their own edges and are left alone,
// but for those so close that they fill the view.
const calmShape=`
uniform sampler2D depth,whole,soft,where;uniform vec4 pick;
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy),size=textureSize(whole,0)-1;
 vec4 mine=texelFetch(whole,px,0),sum=mine;float z=texelFetch(depth,px*2+ivec2(pick.xy),0).r,own=texelFetch(soft,px,0).a,w=1.;
 vec4 seat=texelFetch(where,px,0);float keep=own>.001?smoothstep(150.,900.,reachOf(seat.a>.001?seat.r/seat.a:z)):0.;
 for(int k=0;k<9;k++){
  if(k==4)continue;
  ivec2 c=clamp(px+ivec2(k%3,k/3)-1,ivec2(0),size);
  float s=1./(1.+abs(texelFetch(depth,c*2+ivec2(pick.xy),0).r-z)*900.+keep*(abs(texelFetch(soft,c,0).a-own)*40.+own*20.));
  sum+=s*texelFetch(whole,c,0);w+=s;
 }
 frag=sum/w;
}`;
// Bring the half image back, by depth, so that no light leaks over a ridge.
const joinShape=`
uniform sampler2D depth,soft;uniform vec4 pick;
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy),size=textureSize(soft,0);
 vec2 at=(vec2(px)-pick.xy)*.5,i=floor(at),f=at-i;
 float mine=texelFetch(depth,px,0).r;vec4 sum=vec4(0.),all=vec4(0.);float w=0.;
 for(int k=0;k<4;k++){
  ivec2 o=ivec2(k&1,k>>1),c=clamp(ivec2(i)+o,ivec2(0),size-1);
  float e=texelFetch(depth,c*2+ivec2(pick.xy),0).r;vec2 b=mix(1.-f,f,vec2(o));
  float s=(b.x*b.y+.02)/(1.+abs(e-mine)*1400.);
  sum+=s*texelFetch(soft,c,0);w+=s;
 }
 // Half floats are cut off and not rounded, so what covers all comes back as .9995, and
 // a two-thousandth of a stream of the disk still draws a line across dark smoke.
 sum/=w;frag=vec4(max(sum.rgb,vec3(0.)),1.-sat(sum.a*1.001));
}`;
// The mirrored plumes go into the image that the water shows, and nowhere else.
const mirrorShape=`
uniform sampler2D soft,spot;uniform vec4 pick;
void main(){
 if(texelFetch(spot,ivec2(gl_FragCoord.xy),0).w>0.||seaAlong(normalize(sight(uv)),ivec2(gl_FragCoord.xy))<=0.)discard;
 vec4 s=textureLod(soft,(floor(gl_FragCoord.xy)-pick.xy+1.)*.5/vec2(textureSize(soft,0)),0.);
 frag=vec4(max(s.rgb,vec3(0.)),1.-sat(s.a));
}`;
// The resolve follows a pixel by its depth. Where a plume is dense that has to be
// the depth of the plume and not of the land behind it.
const seatShape=`
uniform sampler2D where,lit;uniform vec4 pick;
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy),c=clamp((px+1-ivec2(pick.xy))/2,ivec2(0),textureSize(where,0)-1);
 vec4 w=texelFetch(where,c,0);if(w.a<.45||texelFetch(lit,px,0).a>.5)discard;
 gl_FragDepth=w.r/w.a;frag=vec4(0.);
}`;
export const vapourWay=()=>({plumeWay:vapour.count&&vapour.where||(vapour.none??=surface(1,1))}),vapourPick=()=>({plumePick:vapour.pick||[0,0,0,0]});
// Call it after everything that is tested against the depth and before the resolve.
export function settleVapour(lit,depth){
 const v=vapour;if(!v.count||!v.soft)return;
 if(v.deepOf!==depth.tex){if(v.deep)gl.deleteFramebuffer(v.deep);v.deepOf=depth.tex;v.deep=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,v.deep);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,depth.tex,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE)}
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);
 pass(F.P.vapSettle,{f:v.deep,w:depth.w,h:depth.h},{where:v.where,lit},{...air,pick:v.pick});
 gl.disable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
}
export const vapourJobs=()=>({vapCurl:flatJob(curlShape),vapScout:flatJob(scoutShape),vapPlume:meshProgram(flightHead+flightCommon+ventVertex,flightHead+flightCommon+ventFragment()),vapJoin:flightJob(joinShape),vapLee:{...flightJob(leeShape,PAIR),heavy:true},vapAir:flightJob(airShade()),vapCalm:flightJob(calmShape),vapSettle:flightJob(seatShape),vapMirror:tiled(flightJob(mirrorShape)),vapShade:meshProgram(flightHead+flightCommon+shadeVertex,flightHead+flightCommon+shadeFragment()),vapEmber:meshProgram(flightHead+flightCommon+emberVertex,flightHead+flightCommon+emberFragment())});
const PLUMES=72;
export function setupVapour(){
 const v=vapour;v.curl=volumes.curl=makeCurls();setupScout();setupLee();
 // Two fans and the band between them. Only the far side is drawn, once a pixel.
 const e=[];for(let i=1;i<7;i++)e.push(0,i,i+1,8,8+i+1,8+i);for(let i=0;i<8;i++){const j=(i+1)%8;e.push(i,8+i,j,j,8+i,8+j)}
 v.inst=gl.createBuffer();v.data=new Float32Array(16*PLUMES);
 v.vao=vertexArray([{buffer:v.inst,data:v.data,usage:gl.DYNAMIC_DRAW,attrs:[0,1,2,3].map(i=>[i,4,16,4*i,1])}],new Uint16Array(e));v.edges=e.length;
 v.box=vertexArray([{buffer:v.inst,data:v.data,usage:gl.DYNAMIC_DRAW,attrs:[0,1,2,3].map(i=>[i,4,16,4*i,1])}],new Uint16Array([0,4,6,0,6,2,1,3,7,1,7,5,0,1,5,0,5,4,2,6,7,2,7,3,0,2,3,0,3,1,4,5,7,4,7,6]));
 v.bare=gl.createVertexArray();
 v.ready=true;
 // The country around the valley where every flight begins is known from the start.
 scoutAhead([0,60,-5600],true);
}
// What has the size of the picture. Everything else is small and stays.
export function freeVapour(){
 const v=vapour;if(!v.soft)return;
 for(const t of [v.soft,v.where,v.whole,v.calm])drop(t);gl.deleteFramebuffer(v.both);if(v.deep)gl.deleteFramebuffer(v.deep);
 v.soft=v.deep=v.deepOf=null;v.w=v.h=0;v.count=0;
}
function sizeVapour(w,h){
 const v=vapour;if(v.w===w&&v.h===h)return;
 freeVapour();
 v.w=w;v.h=h;v.soft=surface(w,h);v.where=surface(w,h);v.whole=surface(w,h);v.calm=surface(w,h);
 v.both=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,v.both);
 gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,v.soft.tex,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,v.where.tex,0);
 gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
}
// The plumes in view, farthest first, with positions worked out in doubles. flip:
// -1 for those that hang upside down under the water, of which few are enough.
// It asks every vent of the country in every picture, so nothing in it may leave anything behind to be cleared away.
const seen=Array.from({length:PLUMES+1},()=>({e:null,x:0,base:0,z:0,rise:0,drift:0,end:0,force:0,far:0,turn:0,fade:0,tall:0})),stem=[0,0,0],wind=[0,0,0],mid=[0,0,0];
// The clock starts again after 4096 s, and by then a plume must have come round too.
const lap=x=>Math.round(x*4096/7.5)*7.5/4096;
function choosePlumes(c,clock,flip=1){
 const v=vapour,planes=viewPlanes(c),ex=c.eye[0],ey=c.eye[1],ez=c.eye[2],d=v.data,edge=Math.sqrt(Math.max(0,ey)*(2*RP+ey)),many=flip<0?20:PLUMES,first=flip<0?24:9;
 // From high up the relief is drawn flatter, and from afar the planet is another drawing.
 const far0=typeof globe==='object'?globe.vars:{},tallness=far0.globeBy?.[0]??1,here=1-(far0.globeAt?.[3]||0)*smooth(30000,75000,ey);
 // The plumes with it: they lie down, spread and thin out, and are smudges from orbit.
 const low=mix(.12,1,tallness**2),long=mix(1.4,1,tallness),thin=mix(.7,1,tallness),lies=low<1,row=v.row,own=v.vents.length,all=own+v.more.length;let n=0;
 for(let j=0,o=0;j<all;j++,o+=6){
  // Tall enough in the picture, not wholly behind the curve of the ground, and before the lens at all? Each comes into view at its own distance, or they
  // would stand along the horizon like a fence. Out of thousands this leaves some hundred, and only of those there is more to ask.
  const q0=j<own?null:v.more[j-own],px=q0?q0.p[0]:row[o],py=q0?q0.p[1]:row[o+1],pz=q0?q0.p[2]:row[o+2],high=q0?q0.rise:row[o+3],seed=q0?q0.seed:row[o+4];
  const x=px-ex,base=py*tallness,y=base*flip-ey,z=pz-ez,flat=x*x+z*z,far=Math.max(1,Math.sqrt(flat+y*y)),from=first+30*seed*seed;if(high/far/air.lens[0]<from)continue;
  const past=Math.sqrt(flat)-edge;if(past>0&&past*past>2*RP*(py+high*low*1.2)||!inView(planes,bentJs(x,y,z,ey,mid),q0?spanOf(q0):row[o+5]))continue;
  const e=q0||v.vents[j],rise=lies?e.rise*low:e.rise,drift=lies?e.drift*long:e.drift,end=lies?e.end*long:e.end,tall=(lies?e.rise:e.tall||e.rise)/far/air.lens[0];stem[0]=px;stem[1]=py+rise*.45;stem[2]=pz;
  const w=windAt(stem,wind),l=Math.sqrt(w[0]*w[0]+w[2]*w[2]),half=.5*Math.sqrt(rise*rise+drift*drift)+end;
  bentJs(x+w[0]/l*drift*.5,y+flip*rise*.5,z+w[2]/l*drift*.5,ey,mid);
  if(!inView(planes,mid,half))continue;
  // The tallest are drawn, and one more is kept to know where they end.
  if(n>many&&seen[many].tall>=tall)continue;
  let k=n>many?many:n++;const q=seen[k];for(;k>0&&seen[k-1].tall<tall;k--)seen[k]=seen[k-1];seen[k]=q;
  // One just found fades in, for it may stand in the middle of the view. hush: a greater one stands there.
  const age=clock-e.born;q.e=e;q.x=x;q.base=base;q.z=z;q.rise=rise;q.drift=drift;q.end=end;q.force=lies?e.force*thin:e.force;q.tall=tall;q.turn=Math.atan2(w[0],w[2]);
  q.far=Math.sqrt(mid[0]*mid[0]+mid[1]*mid[1]+mid[2]*mid[2])-half*.4+(flip>0&&v.behind?.(e.p,c.eye)?2e5:0);q.fade=here*(1-(e.hush||0))*smooth(from,from*2.2,tall)*(age<0?1:smooth(0,5,age));
 }
 // The last of them fade, or they would come and go at once.
 const least=n>many?seen[many].tall:0;n=Math.min(n,many);if(least)for(let i=0;i<n;i++)seen[i].fade*=smooth(least,least*1.3,seen[i].tall);
 for(let i=1;i<n;i++){const q=seen[i];let k=i;for(;k>0&&seen[k-1].far<q.far;k--)seen[k]=seen[k-1];seen[k]=q}
 for(let i=0;i<n;i++){
  const q=seen[i],e=q.e,o=16*i,pace=lap((.055+.05*e.seed)*(e.r<20?2.4:e.r<60?1.5:1));
  d[o]=q.x;d[o+1]=q.base;d[o+2]=q.z;d[o+3]=e.r;d[o+4]=q.rise;d[o+5]=q.drift;d[o+6]=q.end;d[o+7]=q.turn;
  d[o+8]=wrap(clock*pace,7.5);d[o+9]=wrap(clock*lap(pace*1.16)+e.seed,7.5);d[o+10]=e.seed;d[o+11]=e.ash;d[o+12]=q.force;d[o+13]=e.glow;d[o+14]=q.fade;d[o+15]=q.tall;
 }
 v.list=seen;return v.count=n;
}
// The plumes and, between them by distance, the volumes that systems bring (volumes.js).
function drawPlumes(c,depth,maps,vars,pick,n,spot=null,more=[]){
 const v=vapour;gl.bindFramebuffer(gl.FRAMEBUFFER,v.both);gl.viewport(0,0,v.w,v.h);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 const dim=!spot&&shadeReady();if(!n&&!more.length&&!dim)return;
 const [veil,over]=cloudBefore(),flip=spot?-1:1,ready=()=>{gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.enable(gl.CULL_FACE);gl.cullFace(spot?gl.BACK:gl.FRONT)}; // mirrored, the far side turns the other way
 ready();if(n){gl.bindBuffer(gl.ARRAY_BUFFER,v.inst);gl.bufferSubData(gl.ARRAY_BUFFER,0,v.data,0,16*n)}
 if(n&&!spot){
  const S=F.P.vapShade;givePose(S,c);give(S,{depth,curl:v.curl,...veil},{...air,...over,pick});
  gl.bindVertexArray(v.box);gl.drawElementsInstanced(gl.TRIANGLES,36,gl.UNSIGNED_SHORT,0,n);
 }
 if(dim){shadeVolumes(c,{maps:{depth,...veil},vars:{...air,...over,pick}});ready()}
 // All that a march has to know, for the plumes and for whoever brings smoke of his own.
 const all={flip,both:v.both,maps:{depth,spot:spot||depth,curl:v.curl,...veil,...overcastMaps(),...F.skyMaps,...maps},vars:{...air,...over,...overcastVars(),...F.skyVars,...vars,...volumeVars(),pick,flip:[flip]}};
 const some=(i,k)=>{
  if(k<=i)return;if(i||k<n){gl.bindBuffer(gl.ARRAY_BUFFER,v.inst);gl.bufferSubData(gl.ARRAY_BUFFER,0,v.data,16*i,16*(k-i))}
  const P=F.P.vapPlume;givePose(P,c);give(P,all.maps,all.vars);gl.bindVertexArray(v.vao);gl.drawElementsInstanced(gl.TRIANGLES,v.edges,gl.UNSIGNED_SHORT,0,k-i);gl.bindVertexArray(null);
 };
 // Far to near: the plumes that stand farther than the next volume, the volume, and so on.
 let i=0;for(const m of more){let k=i;while(k<n&&v.list[k].far>m.far)k++;some(i,k);i=k;m.s.volume(c,all,m);ready()}some(i,n);
 gl.disable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.disable(gl.BLEND);
}
// The still views have mist and beams of light in Nox Valley alone. Elsewhere there
// is less of both, and the far shores stay clear.
const misty=e=>mix(.3,1,1-smooth(7000,16000,Math.hypot(e[0],e[2])));
function drawAir(c,lit,depth,maps,vars,pick){
 const v=vapour,P=F.P.vapAir,[veil,over]=cloudBefore(),[a,b]=v.squares,e=c.eye,o=landVars(e);givePose(P,c);gl.uniform4fv(at(P,'tiles'),o.tiles);
 give(P,{gas:atlas,depth,lit,soft:v.soft,where:v.where,curl:v.curl,lee:v.lee,more:v.crests,height:land.height,soil:land.soil,...veil,...overcastMaps(),...F.skyMaps,...maps},{...air,...over,...overcastVars(),...F.skyVars,...vars,pick,landAt:o.landAt,part0:[a.x-e[0],a.z-e[2],a.cell,a.level],part1:[b.x-e[0],b.z-e[2],b.cell,b.level],blow:v.blow,gust:v.gust,snake:v.way.snake,share:[(1-smooth(3000,5000,e[1]))*misty(e)]});
 gl.bindFramebuffer(gl.FRAMEBUFFER,v.whole.f);gl.viewport(0,0,v.w,v.h);gl.bindSampler(0,v.grazing);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindSampler(0,null);
}
// The pixel of four that stands for them in this frame.
const pickNow=()=>{const k=(air.home[3]|0)%4;return [k===1||k===2?1:0,k===1||k===3?1:0,vapour.step||0,0]};
// The plumes once more, for the water. below: the lit image of the mirrored world,
// spot: where its land is. Call it when that is lit and before the water is drawn.
export function mirrorVapour(c,below,spot,maps={},vars={}){
 const v=vapour;if(!v.ready)return;
 const n=choosePlumes(c,air.eye[3],-1),more=volumesIn(c,-1);if(!n&&!more.length)return;
 const pick=pickNow();sizeVapour(below.w>>1,below.h>>1);
 drawPlumes(c,F.depth,maps,vars,pick,n,spot,more);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.SRC_ALPHA,gl.ZERO,gl.ONE);
 givePose(F.P.vapMirror,c);flatPass(F.P.vapMirror,below,{soft:v.soft,spot},{...air,pick},SHOWS.sea);
 gl.disable(gl.BLEND);gl.depthMask(true);
}
export function drawVapour(c,lit,depth,maps={},vars={}){
 const v=vapour;if(!v.ready)setupVapour();
 // From afar the planet is another drawing.
 if(typeof globe==='object'&&globe.vars.globeAt?.[3]>=1){v.count=0;return}
 const step=wrap(air.eye[3]-(v.clock??air.eye[3]),4096);v.clock=air.eye[3];v.step=step<.2?step:0;
 const pick=v.pick=pickNow(),low=c.eye[1]<5000;
 sizeVapour(lit.w>>1,lit.h>>1);scoutAhead(c.eye,vars.scoutAll);
 const n=choosePlumes(c,air.eye[3]),more=volumesIn(c);v.count=n+more.length+(shadeReady()?1:0);
 if(v.count||low){
  drawPlumes(c,depth,maps,vars,pick,n,null,more);
  if(low){followLee(c);drawAir(c,lit,depth,maps,vars,pick);pass(F.P.vapCalm,v.calm,{depth,whole:v.whole,soft:v.soft,where:v.where},{...air,pick})}
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.SRC_ALPHA,gl.ZERO,gl.ONE);
  pass(F.P.vapJoin,lit,{depth,soft:low?v.calm:v.soft},{...air,pick});
  gl.disable(gl.BLEND);
 }
 drawEmbers(c,lit,depth);
 gl.depthMask(true);
}

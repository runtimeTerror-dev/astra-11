// The coast. Once for every window of four kilometres the card works out when the crests of two trains of waves reach each place,
// how high they are there and where they break (sea/shore.glsl.js). Once a frame that is drawn into the maps of sea/wash.js, which the
// water reads, and into one of its own for the rock. Here it is also asked where crests strike, and every one that does throws its spray, says that it broke, and is heard from where it is.
import {ease,smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {clockNow} from '../fly/sim.js';
import {craft,lost} from '../fly/state.js';
import {atlas,flow,gl,PI} from '../page/observatory.js';
import {air,at,drawTiles,flatPass,give,givePose,mipmapNow,SHOWS} from '../render/draw.js';
import {burst} from '../render/grains.js';
import {flatJob,flightJob,tiled} from '../render/programs.js';
import {F} from '../render/targets.js';
import {airShape} from '../sky/air.glsl.js';
import {skyShade} from '../sky/trace.glsl.js';
import {askFor,groundAt,meltAt} from '../world/ground.js';
import {land,landVars} from '../world/land.js';
import {winds} from '../world/winds.js';
import {G} from './push.js';
import {tide} from './sea.js';
import {WINDTO} from './spectrum.js';
import {seaCommon} from './weather.glsl.js';
import {laidAt} from './weather.js';
import {throwWater} from './drops.js';
import {shade} from './shade.js';
import {ashoreShape,bedShape,COAST,driftShape,FOAMS,foldShape,frontShape,gatherShape,lieShape,nearShape,PICK,pickShape,placeShape,ROCKS,runShape,surfShape,wetShape} from './shore.glsl.js';
import {wash} from './wash.js';

const N=COAST.cells,SPAN=N*COAST.cell,GRIDS=[64,128,256,512],ROUNDS=[60,40,40,44],CROWD=6; // CROWD: rounds over the whole window in one frame
export const shore={on:0,by:false,mid:[0,0],places:[],due:[],maps:null,loud:[],ebb:false};
let grids=null,bed=null,near=null,pick=null,rocks=null,crests=null,coast=null,work=null,wait=0,age=1e9,told=0;

function grid(n,k,format=gl.RGBA32F,filter=gl.NEAREST,mips=1){
 return Array.from({length:k},()=>{const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,mips,format,n,n);
  for(const [a,v] of [[gl.TEXTURE_MIN_FILTER,mips>1?gl.LINEAR_MIPMAP_LINEAR:filter],[gl.TEXTURE_MAG_FILTER,filter],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,v);
  const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);return {tex,f,w:n,h:n}});
}
function make(){if(grids)return;grids=GRIDS.map(n=>grid(n,n===N?3:2));[bed]=grid(N,1,gl.RGBA16F,gl.LINEAR,Math.log2(N)+1);[near]=grid(N,1,gl.RGBA16F);[pick]=grid(PICK,1);[rocks]=grid(N,1,gl.RGBA16F,gl.LINEAR);
 crests=stack(gl.getExtension('OES_texture_float_linear')?gl.RGBA32F:gl.RGBA16F,2);coast=stack(gl.RGBA16F,2);gl.bindFramebuffer(gl.FRAMEBUFFER,null);shore.maps={crests,coast};
}
function stack(format,n){
 const tex=gl.createTexture(),dim=gl.TEXTURE_2D_ARRAY;gl.bindTexture(dim,tex);gl.texStorage3D(dim,1,format,N,N,n);
 for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(dim,k,v);
 return {tex,dim,lays:Array.from({length:n},(_,l)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,0,l);return {f,w:N,h:N}})};
}
function free(){if(!grids)return;for(const t of [...grids.flat(),bed,near,pick,rocks]){gl.deleteTexture(t.tex);gl.deleteFramebuffer(t.f);t.steps?.forEach(s=>gl.deleteFramebuffer(s.f))}for(const t of [crests,coast]){gl.deleteTexture(t.tex);t.lays.forEach(o=>gl.deleteFramebuffer(o.f))}shore.maps=null;grids=bed=near=pick=rocks=crests=coast=work=null;shore.on=0;shore.places=[]}

// Where the maps of the land and those of wind and current lie, for the floor of the sea.
function giveLand(p,v,eye,t=clockNow){const l=laidAt(eye[0],eye[2],t);gl.useProgram(p);for(const [k,d] of [['tiles',v.tiles],['laidM',l.laidM]])if(at(p,k))gl.uniform4fv(at(p,k),d);if(at(p,'laidP'))gl.uniform2fv(at(p,'laidP'),l.laidP)}
// ---- One window, in slices. Every yield says how much of the whole window that round has cost.
const wrap=(v,n)=>v-n*Math.floor(v/n);
// The swell comes from where the sea is open, whatever the wind does. One answer for every eight kilometres, so a coast always has the same.
const swells=new Map(),REGION=8192;
export function swellAt(x,z){
 const i=Math.round(x/REGION),j=Math.round(z/REGION),key=i*65536+j;let a=swells.get(key);if(a!==undefined)return a;
 let sx=0,sz=0,all=0;
 for(let k=0;k<32;k++)for(const r of [2300,4200,7000,11500]){const o=k*PI/16,s=Math.sin(o),c=Math.cos(o),open=smooth(5,-60,groundAt(i*REGION+s*r,j*REGION+c*r));sx-=open*s;sz-=open*c;all+=open}
 a=Math.hypot(sx,sz)>.07*all?Math.atan2(sx,sz):WINDTO;swells.set(key,a);return a;
}
// The way of a train, how many crests a second in radians, how high; where the window's middle lies between two crests, counted from the
// chart's zero, whole and rest.
function trainAt(l,mid,out){
 // The shorter one runs across the swell, on that side of it that the wind is on.
 let a=swellAt(mid[0],mid[1]);if(l){const o=Math.atan2(Math.sin(WINDTO-a),Math.cos(WINDTO-a));a+=Math.sign(o||1)*Math.min(.66,Math.max(.38,Math.abs(o)))}
 const w=2*PI*COAST.crests[l]/4096,s=Math.sin(a),c=Math.cos(a),n=(mid[0]*s+mid[1]*c)*w*w/G/(2*PI),i=Math.floor(n);
 return Object.assign(out,{way:[s,c,w,COAST.high[l]],angle:a,rest:n-i,crests:wrap(i,COAST.crests[l])});
}
const next=[{},{}],now=[{crests:0},{crests:0}];
function* solve(mid,eye){
 const P=F.P,flat=(p,t,maps,vars)=>flatPass(P[p],t,maps,vars),trains=next.map((o,l)=>trainAt(l,mid,o).way);
 const lie=landVars(eye);giveLand(P.shoreBed,lie,eye);
 flat('shoreBed',bed,{gas:atlas,flow,height:land.height,soil:land.soil,slope:land.slope},{...air,home:[eye[0],0,eye[2],0],landAt:lie.landAt,shoreBox:[mid[0]-eye[0],mid[1]-eye[2],0,0]});mipmapNow(bed);yield 1;
 // Where the nearest rock is.
 {let [a,b]=grids[3];flat('shoreNear',a,{was:b,bed},{at:[0,1,0,0]});for(const s of [32,16,8,4,2,1]){const to=s===1?near:b;flat('shoreNear',to,{was:a,bed},{at:[s,0,0,0]});[a,b]=[b,a];yield 1}}
 const done=[];
 for(let l=0;l<2;l++){
  let last=null;
  for(let g=0;g<GRIDS.length;g++){
   // The finest has three fields: one keeps the first train while the second is worked out.
   const n=GRIDS[g],free_=g===3?grids[3].filter(t=>t!==done[0]):grids[g];let [a,b]=free_;const at=[n,SPAN/n,1,last?1:0];
   flat('shoreFront',a,{was:b,bed,coarse:last||b},{at,way:trains[l]});at[2]=at[3]=0;
   for(let i=0;i<ROUNDS[g];i++){flat('shoreFront',b,{was:a,bed,coarse:a},{at,way:trains[l]});[a,b]=[b,a];yield (n/N)**2}
   last=a;
   if(g===3){for(let i=0;i<6;i++){flat('shoreAshore',b,{was:a},{at:[trains[l][2]/4.5*COAST.cell,0,0,0]});[a,b]=[b,a];yield 1}last=a}
  }
  done[l]=last;
 }
 // Where the foam goes.
 const step=9,cell=SPAN/FOAMS;let [f,g]=grids[2];
 flat('shoreDrift',f,{was:done[0],bed},{way:trains[0],wind:[winds.low[0]*.012,winds.low[1]*.012,0,0]});yield .5;
 for(let i=0;i<44;i++){flat('shoreGather',g,{was:f},{at:[step/cell,Math.exp(-step/130),step,0]});[f,g]=[g,f];yield .25}
 // Where another swell begins, the old one runs out first.
 while(shore.on>.03&&now[0].angle!==undefined&&now[0].angle!==next[0].angle){shore.ebb=true;yield 1e9}
 // Both are known: now all layers at once, so that nobody ever sees half of it.
 const a=done[0];shore.ebb=false;
 done.forEach((was,l)=>flat('shoreFold',crests.lays[l],{was,bed},{way:trains[l],from:[next[l].rest,0,0,0]}));
 flat('shoreLie',coast.lays[0],{was:a,bed,near,foam:f},{});flat('shorePlace',coast.lays[1],{was:a,bed,near},{way:trains[0]});
 const lie2=landVars(eye);giveLand(P.shorePick,lie2,eye);flat('shorePick',pick,{was:a,bed,height:land.height,soil:land.soil,slope:land.slope,gas:atlas,flow},{...air,home:[eye[0],0,eye[2],0],landAt:lie2.landAt,way:trains[0],shoreBox:[mid[0]-eye[0],mid[1]-eye[2],1,0]});
 const era=++told,rest=next[0].rest;askFor(pick.f,PICK,PICK,d=>{if(era===told)strikes(d,mid,rest)});
 for(let l=0;l<2;l++)Object.assign(now[l],next[l]);shore.mid=mid;shore.on=Math.max(shore.on,.02);age=0;
}
// Is there any land by the water in it?
function coastIn(mid){let wet=0,dry=0;for(let j=-8;j<=8;j++)for(let i=-8;i<=8;i++){const h=groundAt(mid[0]+i*230,mid[1]+j*230);if(h<0)wet++;if(h>-30)dry++}return wet>0&&dry>0}
function windowFrame(c,dt){
 const e=c.eye;age+=dt;wait-=dt;
 if(!work&&wait<=0){
  // Where it will be when it is ready.
  const v=craft.speed<900?craft.v:[0,0,0],x=e[0]+v[0]*1.2,z=e[2]+v[2]*1.2,s=COAST.step,mid=[Math.round(x/s)*s,Math.round(z/s)*s],far=Math.max(Math.abs(x-shore.mid[0]),Math.abs(z-shore.mid[1]));
  if(e[1]>2600||tide.ice>.9&&craft.p[1]<200){shore.on=0;wait=.5}
  else if(!shore.on||far>340||age>25){shore.by=coastIn(mid);if(shore.by)work=solve(mid,[...e]);else{shore.on=0;shore.places=[]}wait=.35}
 }
 if(work){let spent=0;while(work&&spent<CROWD){const r=work.next();if(r.done)work=null;else spent+=r.value}gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
 const near=1-smooth(1500,2400,e[1]);if(shore.on)shore.on=Math.max(.02,Math.min(near,shore.on+(shore.ebb?-1:1.6)*dt));
}

// ---- Where they strike. The same dice and the same sums as in the shader.
const U=Math.imul,dice3=(x,y,n)=>{let a=U(x&1023,1664525)+1013904223|0,b=U(y&1023,1664525)+1013904223|0,c=U(n,1664525)+1013904223|0;a=a+U(b,c)|0;b=b+U(c,a)|0;c=c+U(a,b)|0;a^=a>>>16;b^=b>>>16;c^=c>>>16;a=a+U(b,c)|0;return (a>>>8)/16777216};
// Four corners of a square of noise, x and z in its cells.
function noise2(x,z,n){const i=Math.floor(x),j=Math.floor(z),e=v=>v*v*(3-2*v),f=e(x-i),g=e(z-j);return (dice3(i,j,n)*(1-f)+dice3(i+1,j,n)*f)*(1-g)+(dice3(i,j+1,n)*(1-f)+dice3(i+1,j+1,n)*f)*g}
export function setOf(x,z,id,l=0){
 const all=COAST.crests[l],n=wrap(id+now[l].crests,all),t=2*PI*n/all,a=noise2(x/COAST.patch,z/COAST.patch,n+1024*l);
 const set=l?.5+.3*Math.sin(t*97)+.2*Math.sin(t*61+.6):.5+.34*Math.sin(t*53)+.16*Math.sin(t*31+1.7);
 return .22+.78*smooth(.12,.88,a)*(.55+.9*set)+.34*set;
}
const turnsNow=(q,t)=>{const all=COAST.crests[0],x=q.turns-t*all/4096,o=2*PI*(x+now[0].crests)/all;return x+.11*Math.sin(53*o+1)+.05*Math.sin(127*o)+q.off};
function strikes(d,mid,rest){
 const list=[];
 for(let k=0;k<PICK*PICK;k++){const o=d[4*k];if(o<0)continue;const high=d[4*k+2];if(high<.12)continue;
  const i=4*(k%PICK)+(o&3),j=4*(k/PICK|0)+(o>>2&3),w=d[4*k+3],high_=Math.floor(w),way=(w-high_)*2*PI,rock=high_&127,deep=rock<1?.5*(high_>>7)+.25:0,edge=rock<1?0:high_>>7,x=mid[0]+(i+.5-N/2)*COAST.cell+Math.sin(way)*edge,z=mid[1]+(j+.5-N/2)*COAST.cell+Math.cos(way)*edge;
  list.push({x,z,deep,turns:d[4*k+1]+rest,off:.24*(noise2(3*x/COAST.patch,3*z/COAST.patch,3000)-.5),high,rock,shut:o>>4,way})}
 shore.places=list;
}
// All crests that strike between two moments of the clock: {p, t, h: metres, rock: how high it stands there, shut: 0 a cape to 7 a cleft, way}
export function due(t0,t1,near=900,eye=craft.p,places=shore.places){
 const out=shore.due,s=COAST.crests[0]/4096;out.length=0;
 for(const q of places){
  const x=q.x-eye[0],z=q.z-eye[2];if(x*x+z*z>near*near)continue;
  const u0=turnsNow(q,t0),u1=turnsNow(q,t1),a=Math.floor(u0);if(Math.floor(u1)>=a)continue;
  let h=q.high*setOf(q.x,q.z,a);if(q.deep){if(h<.52*q.deep)continue;h=Math.min(h,Math.max(.62*q.deep,.22))} // over the shelf only the high ones break
  if(h>.35)out.push({p:[q.x,0,q.z],t:t0+(t1-t0)*(u0-a)/Math.max(1e-6,u0-u1),h,rock:q.rock,shut:q.shut,way:q.way,far:Math.hypot(x,z)});
 }
 return out;
}
let before=-1,owed=0;const aim=[0,1],foot=[0,0,0];
// The maps know the rock to some metres. Where its face really begins, and how it lies across the way of the wave, is felt for step by step:
// metres along the way from x,z until the ground is higher than h, or nothing if there is none.
function face(x,z,dx,dz,h){
 let a=-16,b=NaN;if(groundAt(x+dx*a,z+dz*a)>h)return NaN;
 for(let s=-14;s<=24;s+=2){if(groundAt(x+dx*s,z+dz*s)>h){b=s;break}a=s}
 if(!(b===b))return NaN;for(let i=0;i<4;i++){const m=(a+b)/2;if(groundAt(x+dx*m,z+dz*m)>h)b=m;else a=m}return a;
}
// Where it runs over melt it hisses, bursts into steam and takes the glow from the lava for a moment.
const UP=[0,1,0],hot=[0,0,0];let hissed=-9;
function boil(x,z,dx,dz,h,tell){
 let much=0,at=0;for(let s=-2;s<=16;s+=3){const m=meltAt(x+dx*s,z+dz*s);if(m>much){much=m;at=s;if(m>.6)break}}if(much<.2)return 0;
 hot[0]=x+dx*at;hot[2]=z+dz*at;hot[1]=Math.max(.2,groundAt(hot[0],hot[2]));
 burst('steam',much*(3+9*h),{p:hot,v:[winds.low[0]*.4,1.5,winds.low[1]*.4],way:UP,spread:.55,fast:[2,4.5+3*h],r:3+3*h,shape:'disk',axis:UP,size:[1.1,2.6+1.2*h],life:[4,10],tint:[.78,.80,.82],cover:.26,vary:.25});
 if(tell&&clockNow-hissed>.12){hissed=clockNow;lost.push({type:'hiss',p:[hot[0],hot[1],hot[2]],size:Math.min(1,.35+.4*h)*much})}return much;
}
// Against rock it can only go up. What stands there decides how: a wall throws it high, a low ledge lets it run over, and a cleft presses
// it together and shoots it out. On a shelf the crest falls forward and flings a little of itself ahead.
function strike(b,much){
 const h=b.h,R=Math.random;aim[0]=Math.sin(b.way);aim[1]=Math.cos(b.way);for(let i=0;i<3;i++)foot[i]=b.p[i];
 if(b.rock<1.2){foot[1]=.35*h;throwWater(foot,{way:aim,wide:9+9*R(),up:1.8+2.*h*(.7+.6*R()),go:.75*Math.sqrt(G*Math.max(.8,1.3*h)),feed:1.3+R(),much:much*Math.min(.55,.16+.22*h),size:.02,run:.06*(R()*2-1),loose:.8,n:2500});return}
 // It leaves the water before the rock, not inside of it.
 const up=.35*h,mid=face(b.p[0],b.p[2],aim[0],aim[1],up),X=aim[1],Z=-aim[0],l=face(b.p[0]-X*7,b.p[2]-Z*7,aim[0],aim[1],up),r=face(b.p[0]+X*7,b.p[2]+Z*7,aim[0],aim[1],up);
 if(mid===mid){foot[0]+=aim[0]*mid;foot[2]+=aim[1]*mid}
 // It stands along the rock, whichever way the wave came.
 const slant=Math.max(-1.1,Math.min(1.1,l===l&&r===r?(r-l)/14:l===l&&mid===mid?(mid-l)/7:r===r&&mid===mid?(r-mid)/7:0)),q=Math.hypot(1,slant),ax=(aim[0]-X*slant)/q,az=(aim[1]-Z*slant)/q;aim[0]=ax;aim[1]=az;
 const off=.7+.25*h;foot[0]-=aim[0]*off;foot[2]-=aim[1]*off;
 const wall=smooth(1,7,b.rock),shut=smooth(3.4,6,b.shut),v=Math.sqrt(2*G*h*(2.2+4.6*wall+4*shut)*(.7+.7*R()));
 throwWater(foot,{way:aim,wide:shut>.5?1.6+2*R():9+8*R(),up:v,go:-1.2-1.3*R(),feed:.45+.25*h+.5*shut,much:much*Math.min(1.1,.5+.4*h),size:.022+.006*h,run:.035*(R()*2-1),loose:.10+.12*R()});
 // What did not go up runs along the rock and stands up once more a moment later, lower.
 if(h>.8&&shut<.5){const o=(R()<.5?-1:1)*(10+9*R());foot[0]+=aim[1]*o;foot[2]-=aim[0]*o;throwWater(foot,{way:aim,wide:5+5*R(),up:v*(.45+.35*R()),go:-1,feed:.5,much:.8*much,size:.025,run:.03*Math.sign(o),loose:.2,late:.35+.7*R()})}
}
function tick(dt,q,c){
 const t=clockNow%4096;if(before<0||t<before||t-before>.5){before=t;return}
 const list=shore.on>.5&&shore.places.length?due(before,t,900,c.eye):[];before=t;if(!list.length)return;
 list.sort((a,b)=>a.far/a.h-b.far/b.h);
 list.slice(0,12).forEach((b,i)=>{strike(b,i<7?1:.7);if(b.far<700)boil(b.p[0],b.p[2],Math.sin(b.way),Math.cos(b.way),b.h,i<6);if(i<4&&b.h>.6)lost.push({type:'breaker',p:b.p,h:b.h,len:26})});
}
// The surf as a whole goes on sounding: the four nearest pieces of coast that have waves.
function hear(h,dt){
 owed-=dt;const L=shore.loud;
 if(owed<=0){
  owed=.25;const best=[null,null,null,null],worth=[0,0,0,0];
  if(shore.on>.3)for(const q of shore.places){const x=q.x-craft.p[0],z=q.z-craft.p[2],r=x*x+z*z;if(r>4e6)continue;const k=(x>0?1:0)+(z>0?2:0),w=q.high*q.high/(2500+r);if(w>worth[k]){worth[k]=w;best[k]=q}}
  for(let k=0;k<4;k++){const o=L[k]??={id:'surf'+k,cue:'surf',p:[0,0,0],v:[0,0,0],size:120,level:0,to:0};o.to=best[k]?Math.min(1,.55*best[k].high):0;if(best[k]){const e=o.level<.02?1:.35;o.p[0]+=(best[k].x-o.p[0])*e;o.p[2]+=(best[k].z-o.p[2])*e}}
 }
 for(const o of L){o.level+=(o.to-o.level)*ease(1.5,dt);if(o.level>.01)h.near.push(o)}
}
// Into the maps, before the craft adds what it does.
const how=[0,0,0,0],seed=[0,0,0,0],box=[0,0,0,0],hour=[0],fold=v=>v/COAST.patch-1024*Math.floor(v/COAST.patch/1024);
function tell(eye){how[0]=shore.mid[0]-eye[0];how[1]=shore.mid[1]-eye[2];how[2]=shore.on;seed[0]=fold(shore.mid[0]);seed[1]=fold(shore.mid[1]);seed[2]=now[0].crests;seed[3]=now[1].crests;hour[0]=clockNow%4096;return shore.maps}
wash.ground={on:()=>shore.on>0,lies(out,eye){out[0]=shore.mid[0]-eye[0];out[1]=shore.mid[1]-eye[1];out[2]=shore.on},paint(l,target,eye,mid,size){
 box[0]=mid[0];box[1]=mid[1];box[2]=size*target.w;box[3]=size;const maps=tell(eye);maps.gas=atlas;flatPass(F.P.shoreSurf,target,maps,{box,shoreHow:how,shoreSeed:seed,clock:hour});
}};
// Rock by the water. It is drawn over the shaded land wherever there is a coast within two kilometres, whether anybody knows the waves there or not.
const laid=[0,0,0,0],turns=ROCKS.map(([,o])=>[Math.cos(o),Math.sin(o)]),part=v=>v-Math.floor(v);
function wetRocks(c){
 const e=c.eye;if(!rocks||!shore.by||e[1]>2600||air.home[1]>=1)return;const maps=tell(e),p=F.P.shoreWet,lie=landVars(e),g=gl;
 g.disable(g.BLEND);if(shore.on>0)flatPass(F.P.shoreRun,rocks,maps,{shoreHow:how,shoreSeed:seed,clock:hour});
 ROCKS.forEach(([size],i)=>{const [k,s]=turns[i];laid[2*i]=part((k*e[0]-s*e[2])/size);laid[2*i+1]=part((s*e[0]+k*e[2])/size)});
 giveLand(p,lie,e);givePose(p,c);give(p,{gas:atlas,spot:F.spot,rocks,shades:shade.map,height:land.height,slope:land.slope,...F.skyMaps},{...air,...F.skyVars,landAt:lie.landAt,shoreHow:how,rockLaid:laid,shadeHow:shade.how});
 g.bindFramebuffer(g.FRAMEBUFFER,F.under.f);g.viewport(0,0,F.under.w,F.under.h);g.enable(g.BLEND);g.blendEquation(g.FUNC_ADD);g.blendFuncSeparate(g.ONE,g.SRC_ALPHA,g.ZERO,g.ONE);drawTiles(p,F.under.w,F.under.h,SHOWS.low);g.disable(g.BLEND);
}
export const shoreJobs=()=>({shoreBed:flightJob(bedShape(seaCommon())),shoreFront:flatJob(frontShape),shoreAshore:flatJob(ashoreShape),shoreFold:flatJob(foldShape),shoreLie:flatJob(lieShape),shorePick:flightJob(pickShape(seaCommon())),shoreNear:flatJob(nearShape),shoreDrift:flatJob(driftShape),shoreGather:flatJob(gatherShape),shorePlace:flatJob(placeShape),
 shoreSurf:flatJob(surfShape),shoreRun:flatJob(runShape),shoreWet:tiled(flightJob(wetShape(seaCommon(),skyShade(),airShape)))});
add({name:'shore',order:-2,jobs:shoreJobs,size:make,free,
 reset(){work=null;shore.on=0;shore.by=shore.ebb=false;now[0].angle=undefined;shore.places=[];told++;wait=.3;age=1e9;before=-1},
 tick,before(c,e){if(grids&&wash.near)windowFrame(c,e.dt)},lit(c,e){if(!e.flip)wetRocks(c)},hear});

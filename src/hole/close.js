// The sky from close up. The still views show the hole as from infinitely far away. This is
// what an eye sees at a place near it, with the motion it has: every pixel's light is followed
// back from there through the curved space of hole/kerr.js, out among the stars or down to the
// horizon, and on its way it gathers what the gas of hole/paint.glsl.js gives and lets through.
//
// How that fits together. Light is known by two numbers, its spin L about the axis and its lift
// T at the eye, both per energy. x=L/cos(latitude), y=T are the coordinates of the page's own
// picture, wherever the eye is. So the rules of motion are the page's own, only the start is another.
//
// close.on: this picture is drawn. close.mix: how much of it shows, the rest is the old one.
import {now} from '../base/clock.js';
import {cross3,dot3,ease,len3,mix,mul3,mul3x,smooth,unit} from '../base/maths.js';
import {HOLE,NOXAT,RP,UNIT} from '../base/planet.js';
import {atlas,cells,chartTime,clamp,criticalCurve,gasGridTime,gl,nextFrame,PI,plasma,rad,rimMap,s,surface} from '../page/observatory.js';
import {diskAxes} from '../fly/places.js';
import {view} from '../fly/state.js';
import {fromDisk,gasMean,sightNext} from './abyss.js';
import {closeCalm,closeFilm,closeFlow,closeGather,closeJob,closeMarch,closeMeter,closeOuts,closeShow,closeSweep,closeWay,eyeMarks,glowOf,OUT,SHIFT,SWEEP} from './close.glsl.js';
import {gas,gasBurning,gasGlows,gasMaps,gasSteps,gasVars} from './gas.js';
import {darkSeen,drawnFrom} from './eye.js';
import {kerr} from './kerr.js';
import {closeKeen,closeLean,LEAN} from './keen.glsl.js';
import {gasShape,KEPT} from './paint.glsl.js';
import {abyss,setGasHere} from './state.js';
import {flatPass} from '../render/draw.js';
import {aimLens,newLens} from '../render/lens.js';
import {gov} from '../render/pace.js';
import {flatJob,lasting} from '../render/programs.js';
import {halton} from '../render/resolve.js';
import {F,wipe} from '../render/targets.js';
import {skyGasSteps,turnX,turnY} from '../sky/sky.js';
import {sky} from '../sky/state.js';
import {skySpin} from '../sky/trace.glsl.js';
import {hole,sway} from '../sky/turn.js';
import {globe} from '../world/globe.js';
import {askFor} from '../world/ground.js';

export const close={paints:true,on:false,mix:0,w:0,h:0,frame:0,gain:1,to:1,light:0,next:null,gone:[]};
export const closeJobs=()=>({closeOuts:lasting(flatJob(closeOuts())),closeMarch:closeJob(closeMarch(),'also',KEPT),closeLean:flatJob(closeLean,LEAN),closeKeen:lasting(flatJob(closeKeen())),closeFlow:lasting(flatJob(closeFlow())),closeCalm:flatJob(closeCalm),closeGather:flatJob(closeGather()),closeShow:lasting(flatJob(closeShow())),closeWay:flatJob(closeWay()),closeSweep:flatJob(closeSweep()),closeFilm:flatJob(closeFilm()),closeLift:flatJob('uniform highp usampler2D src;void main(){uvec4 k=texelFetch(src,ivec2(gl_FragCoord.xy),0);frag=vec4(clamp(vec3(unpackHalf2x16(k.x),unpackHalf2x16(k.y).x),0.,3.e4),1.);}'),closeMeter:flatJob(closeMeter),closeProbe:flatJob(closeProbe())});
// On the axis of the hole the azimuth has no value, and all that is counted from it fails there. The eye keeps this far from it: a
// ten thousandth of its distance, which is a tenth of a pixel.
const offAxis=({p,u})=>{const l=Math.hypot(p[0],p[1]),n=1e-4*Math.hypot(len3(p),kerr.a);return {p:l>=n?p:l>1e-12?[p[0]*n/l,p[1]*n/l,p[2]]:[n,0,p[2]],u}};
// The eye of this frame: its place, its axes, and what light has that comes from any direction.
function closeEye(c){
 const e=offAxis(abyss.eye),K=kerr,a=K.a,k=clamp(abyss.sight,.008,1),o=K.polar(e.p),r=o.r/k,h=o.h,on=Math.atan2(e.p[1],e.p[0]),phi=on-Math.atan2(a,r),p=drawnFrom(e.p,k),u=k<1?K.taking(p,K.known(e.p,e.u).way):e.u;
 const f=K.field(p),G=K.frame(p,u),s_=Math.sqrt(Math.max(1e-9,1-h*h)),d=1e-5*r,g=[0,1,2].map(i=>{const A=[...p],B=[...p];A[i]+=d;B[i]-=d;return (K.radius(A)-K.radius(B))/(2*d)});
 // Energy, spin, lift and way out, for the motion of the eye and for its three axes.
 const row=x=>{const y=K.lower(f,x);return [-y[0],p[0]*y[2]-p[1]*y[1],(p[0]*y[1]+p[1]*y[2])*h/s_-r*s_*y[3],g[0]*x[1]+g[1]*x[2]+g[2]*x[3]]};
 const form=new Float32Array([G.own,...G.axes.map(v=>v.map(x=>-x))].flatMap(row));
 // Closer to the horizon than this, in coordinates that pass it.
 const falls=r<1.2,star=x=>{const n=K.outer,i=K.inner,q=2*K.m;return x+q/Math.max(1e-3,n-i)*(n*Math.log(Math.max(1e-5,(x-n)/q))-i*Math.log(Math.max(1e-5,(x-i)/q)))},turn=phi-(falls?0:K.wind(r));
 const F=unit(p.map(x=>-x)),l=Math.hypot(p[0],p[1]),X=l>1e-6?[p[1]/l,-p[0]/l,0]:[1,0,0],Y=cross3(F,X),pole=s_<.02&&!(sway.k>0),W=pole?[X,Y,F].map(v=>fromDisk(v,c.eye[0],c.eye[2])):diskAxes(),q=k/sway.grow,yaw=(sky.pose.yaw||0)-(pole?on/rad-90-(sky.pose.yaw||0)+(sky.turned||0)+(sky.slip||0):0),to=v=>{const x=q*dot3(v,W[0]),y=q*dot3(v,W[1]),z=dot3(v,W[2]);return [0,1,2].map(i=>x*X[i]+y*Y[i]+z*F[i])};
 return {k,r,h,phi,p,u,f,G,F,X,Y,W,q,yaw,form,to,falls,on,turn,lat:Math.asin(clamp(h,-1,1)),at:[1/r,s_,falls?-(star(Math.max(r,.6))-Math.max(r,.6)):k*k*star(o.r),falls?1+smooth(Math.min(K.light,K.light2),K.outer,r):0],since:falls?star(r)-r-star(Math.max(r,.6))+Math.max(r,.6):k*k*star(o.r)-star(r),size:[0,1+a*a*h*h/(r*r),1-smooth(1.2,3.1,r),smooth(0,.5,k)]};
}
// Pixel to direction, for a lens moved by some of its pixels.
const closeLook=(E,m,x=0,y=0)=>{const v=[0,1,2].map(i=>E.to([m[3*i],m[3*i+1],m[3*i+2]]));v[2]=v[2].map((z,i)=>z+x*v[0][i]+y*v[1][i]);return new Float32Array(v.flat())};
function closeStack(w,h,forms){
 const t={f:gl.createFramebuffer(),w,h,all:forms.map(x=>{const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,x,w,h);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,x===gl.RGBA32UI?gl.NEAREST:gl.LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return {tex}})};
 gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);t.all.forEach((a,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,a.tex,0));gl.drawBuffers(t.all.map((_,i)=>gl.COLOR_ATTACHMENT0+i));[t.a,t.b,t.c]=t.all;return t;
}
// What the march gives: a picture of its own in whole numbers, and the layers that each ray hands on, one over the other. And the layers alone, for
// what is told of them.
function closeTrace(w,h,own=1){
 const t=closeStack(w,h,own?[gl.RGBA32UI]:[]),dim=gl.TEXTURE_2D_ARRAY,tex=gl.createTexture();gl.bindTexture(dim,tex);gl.texStorage3D(dim,1,gl.RGBA32UI,w,h,KEPT);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(dim,k,gl.NEAREST);
 gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);for(let i=0;i<KEPT;i++)gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+own+i,tex,0,i);gl.drawBuffers(Array.from({length:KEPT+own},(_,i)=>gl.COLOR_ATTACHMENT0+i));t.all.push(t.kept={tex,dim});return t;
}
const closeDrop=t=>{if(t){t.all.forEach(a=>gl.deleteTexture(a.tex));gl.deleteFramebuffer(t.f)}},ROUND={w:64,h:32};
// gently: at most one thing in this picture.
function closeSpace(W,H,w,h,gently=false){
 const C=close,A=gl.RGBA16F;if(C.gone.length)closeDrop(C.gone.pop());
 if(!C.outs){
  const fine=gl.getExtension('OES_texture_float_linear')?gl.RGBA32F:A;C.outs=surface(OUT.w,OUT.h,fine);gl.bindTexture(gl.TEXTURE_2D,C.outs.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);[C.flow,C.rough]=[0,1].map(()=>surface(SHIFT.w*SHIFT.across,SHIFT.h*SHIFT.rows,fine));
  C.round=closeTrace(ROUND.w,ROUND.h);C.env=surface(ROUND.w,ROUND.h,A,null,false,true);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  C.meter=surface(16,17,gl.RGBA32F);C.probe=surface(17,3,gl.RGBA32F);
 }
 // As many rays as there may ever be in this window. When the card is short fewer of them are followed, and only a part of these is in use: made anew
 // with every such step, 45 MB, they held the picture up just when it had been too dear already.
 for(const [k,own] of [['low',1],['lean',0]])if(C[k]?.w!==w||C[k]?.h!==h){closeDrop(C[k]);C[k]=closeTrace(w,h,own);if(gently){wipe(C[k],KEPT+own,true);return}}
 // The rest is as large as the picture. Where it changes its scale in the middle of a flight the old ones go on, in each picture one of the new ones is made,
 // and when all are there they change over. Made at once, 130 MB, they held up the picture that had been too dear already.
 if(C.w===W&&C.h===H){if(C.next){Object.values(C.next.made).forEach(closeDrop);C.next=null}return}
 const all=[['past0',()=>closeStack(W>>1,H>>1,[A,A])],['past1',()=>closeStack(W>>1,H>>1,[A,A])],['view',()=>closeStack(W,H,[A])],['keened',()=>closeStack(W,H,[A])],['sky',()=>closeStack(W,H,[A])],['soft',()=>closeStack(W>>1,H>>1,[A])],['way',()=>closeStack(W>>1,H>>1,[A])],['sweep',()=>closeStack(Math.ceil((W>>1)/SWEEP),Math.ceil((H>>1)/SWEEP),[A])]];
 if(C.next&&(C.next.W!==W||C.next.H!==H)){Object.values(C.next.made).forEach(closeDrop);C.next=null}
 const n=C.next??={W,H,made:{}},slowly=gently||C.w&&!C.warm&&!C.cut;
 for(const [k,make] of all)if(!n.made[k]){const s=n.made[k]=make();if(slowly){wipe(s,s.all.length);break}}
 if(all.some(([k])=>!n.made[k]))return;
 const old=C.past,m=n.made;C.next=null;for(const k of ['view','sky','soft','way','sweep','keened']){if(C[k])C.gone.push(C[k]);C[k]=m[k]}C.past=[m.past0,m.past1];
 // The past goes along when the size of the picture changes. Through framebuffers of its own: one whose list of
 // targets has been narrowed for a while is not drawn into again.
 if(old&&C.was){
  const ends=[[gl.READ_FRAMEBUFFER,old[0]],[gl.DRAW_FRAMEBUFFER,C.past[0]]].map(([x,t])=>[x,t,gl.createFramebuffer()]);for(const [x,,f] of ends)gl.bindFramebuffer(x,f);
  for(const i of [0,1]){for(const [x,t] of ends)gl.framebufferTexture2D(x,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.all[i].tex,0);gl.blitFramebuffer(0,0,old[0].w,old[0].h,0,0,W>>1,H>>1,gl.COLOR_BUFFER_BIT,gl.LINEAR)}
  for(const [,,f] of ends)gl.deleteFramebuffer(f);
 }else C.was=null;
 if(old)C.gone.push(...old);C.w=W;C.h=H;if(F.stale>0)F.stale=60;
}
export function closeFree(){const C=close;C.gone.forEach(closeDrop);if(C.next)Object.values(C.next.made).forEach(closeDrop);C.gone=[];C.next=null;for(const k of ['low','lean','view','sky','soft','way','sweep','keened']){closeDrop(C[k]);C[k]=null}C.past?.forEach(closeDrop);C.past=C.was=null;C.w=C.h=0}
// What all of its programs ask about the eye.
function closeRulesOf(E,look,w,h){
 const phys=criticalCurve(skySpin(),E.lat);
 return {hole:phys.hole,constants:phys.constants,cam:[E.lat,E.yaw*rad+E.on-E.turn,0,1],eyeAt:E.at,eyeSize:E.size,eyeForm:E.form,eyeLook:look,frame:[w,h,0,0],events:[s.delay,s.activity,s.burst,s.azimuth]};
}
// The azimuth of a place as the flares count it: from the eye, as the rays do, less the turn of the gas.
const flareTurn=(E,o=kerr.polar(E.p))=>(o.r>kerr.outer*1.01?o.far:o.phi)+PI/2-E.turn-(E.yaw*rad+E.on-E.turn);
// How large it is painted, as a share of the window, where all else is drawn at the scale k. The threads are to keep their size and nearly all of their
// edge, so it gives way by less. The rays go with it: as many of its pixels apart as ever.
const closeShare=k=>mix(1,k,k>.99?0:.75);
const closeWide=()=>{const C=close,own=C.own??closeShare(F.iw/F.w);return C.warm?[64,36,.5]:[Math.round(F.w*own/2)*2,Math.round(F.h*own/2)*2,Math.min(.5,Math.sqrt(1.66e5/(F.w*F.h)))]};
// All of its surfaces by themselves. before: for whoever wants them made before he draws, one in a picture, or with now as well all of them.
export function closeSizes(before=false,now=false){const C=close;if(!C.on&&!before)return;const [W,H,most]=closeWide();closeSpace(W,H,Math.round((C.warm?W:F.w)*most)+1,Math.round((C.warm?H:F.h)*most)+1,before&&!now)}
export function closeSky(c,open=.4){
 const C=close;if(!C.on||!C.ready)return;const E=closeEye(c),near=mix(hole.size/HOLE,1,sway.k),g=smooth(0,1,E.k),k=x=>mix(x*near/hole.size,1,g);closeSizes();
 const W=C.w,H=C.h,part=closeWide()[2]*gov.gas,w=Math.min(C.low.w-1,Math.round(W*part)),h=Math.min(C.low.h-1,Math.round(H*part)),i=C.frame%32+1,raysAt=[w,h];C.frame++;
 const jx=halton(i,2)-.5,jy=halton(i,3)-.5,look=closeLook(E,c.stillAim),R=C.rules=closeRulesOf(E,look,W,H),lag=.253*s.delay,was=C.was;C.E=E;
 gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.bindVertexArray(null);
 const map={criticalMap:rimMap},P=F.P;
 flatPass(P.closeOuts,C.outs,map,{...R,eyeTurn:[E.p[2]/len3(E.p),Math.hypot(E.p[0],E.p[1])/len3(E.p),E.turn-E.on,0]});
 // The veil over the disk is for an eye close by. From farther out it would lie on its edge as a fog, which the still views do not have.
 const v=gasVars(s.time);v.gasSpan=[gas.lo,1/gas.span,s.time,R.cam[1]];v.gasThinly[1]*=smooth(7.5,4.4,E.r);v.gasGlare=gasGlows(s.time,[E.r,E.p[2]/len3(E.p),flareTurn(E),lag],E.since);
 const seen={R,aim:Float32Array.from(c.stillAim),still:Float32Array.from(c.still),t:s.time,marks:eyeMarks(E.r)},b=was||seen,turned=mul3x(b.still,c.stillAim);
 flatPass(P.closeFlow,C.rough,map,{...R,...v,...Object.fromEntries(['eyeForm','eyeLook','eyeAt','eyeSize','cam'].flatMap(n=>[[n+'A',R[n]],[n+'B',b.R[n]]])),eyeClock:[s.time,b.t,lag,0],eyeTurned:turned,markA:seen.marks,markB:b.marks});flatPass(P.closeCalm,C.flow,{src:C.rough},{});
 flatPass(P.closeMarch,{f:C.low.f,w,h},{...map,flow:C.flow,...gasMaps()},{...R,...v,eyeLook:closeLook(E,c.stillAim,2*jx/w,2*jy/h),eyeWalk:[.012,.14,3,.06],eyeClock:[s.time,lag,2*c.ty/H*E.q,C.frame%64],eyeMark:seen.marks,eyeGain:[C.gain],eyeBroad:[1.3,2.6],frame:(g=>{const k=g>0?Math.min(1,(C.usual=C.usual?mix(C.usual,g,.1):g)/g):1;return [W*k,H*k,0,0]})(s.time-b.t)});
 flatPass(P.closeGather,C.past[1],{low:C.low.a,past:C.past[0].a,pastAlso:C.past[0].b,flow:C.flow},{raysAt,lattice:[jx,jy,was&&!C.cut?0:1,14],frame:[W>>1,H>>1,C.gain,0],eyeMark:seen.marks});C.past.reverse();C.was=seen;C.cut=false;
 flatPass(P.closeLean,{f:C.lean.f,w,h},{kept:C.low.kept},{raysAt,frame:[W,H,0,0],lattice:[jx,jy,2*c.ty/H*E.q,0]});
 flatPass(P.closeKeen,C.keened,{...map,...gasMaps(),kept:C.low.kept,lean:C.lean.kept,rest:C.past[0].a},{...R,...v,raysAt,lattice:[jx,jy,0,0]});
 closeNox(c,E);
 flatPass(P.closeShow,C.sky,{front:C.keened.a,also:C.past[0].b,eyeOut:C.outs,...map,skyDusts:sky.dust,skyCells:cells,sky_gas:atlas,sky_turb:plasma},{...R,skyTurn:mul3(turnX(-.20943951),mul3(turnY((E.yaw-sky.turned)*rad),turnX(Math.asin(clamp(E.p[2]/len3(E.p),-1,1))))),skyScale:[0,0,0,s.deep],ringLight:[1-smooth(2.4,.9,E.r)],starLight:[Math.pow(C.gain,-.75)],starry:[k(.204)/E.q,k(.187)/E.q,g,0],toHole:E.F,stillAim:c.stillAim,noxBy:C.nox?C.nox.map:[0,0,0,0,0,0,0,0,0],noxSee:C.nox&&C.nox.by>.5?C.nox.see:[0,0,0]});
 const shut={frame:[W,H,0,0],shut:[open,.05*H,C.gain,C.frame%64]},front=C.keened,also=C.past[0].b;
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,front.f);gl.readBuffer(gl.COLOR_ATTACHMENT0);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,C.soft.f);gl.blitFramebuffer(0,0,W&~1,H&~1,0,0,W>>1,H>>1,gl.COLOR_BUFFER_BIT,gl.LINEAR);
 flatPass(P.closeWay,C.way,{front:front.a,also,flow:C.flow},{...shut,eyeMark:seen.marks});flatPass(P.closeSweep,C.sweep,{way:C.way.a},{});
 flatPass(P.closeFilm,C.view,{front:front.a,stars:C.sky.a,flow:C.flow,way:C.way.a,sweep:C.sweep.a,soft_:C.soft.a,closeEnv:C.env},{...shut,adapt:[closeNear(E.r)],stillAim:c.stillAim});
 if(!C.lit||C.frame%3===0)closeAround(E,R,v,lag);closeFeel();
}
// The light from all sides, in the axes of the map at the camera, with its own means over wider angles.
function closeAround(E,R,v,lag){
 const C=close,P=F.P,Q=[[1,0,0],[0,1,0],[0,0,1]].flatMap(E.to);
 flatPass(P.closeMarch,C.round,{criticalMap:rimMap,flow:C.flow,...gasMaps()},{...R,...v,eyeSize:[1,...R.eyeSize.slice(1)],eyeLook:Q,eyeWalk:[.006,.16,1.6,.09],eyeClock:[s.time,lag,.09*E.q,C.frame%64],eyeBroad:[1,1],eyeGain:[C.gain]});
 gl.enable(gl.BLEND);gl.blendColor(0,0,0,C.lit?.32:1);gl.blendFunc(gl.CONSTANT_ALPHA,gl.ONE_MINUS_CONSTANT_ALPHA);C.lit=true;
 flatPass(P.closeLift,C.env,{src:C.round.a},{});gl.disable(gl.BLEND);gl.bindTexture(gl.TEXTURE_2D,C.env.tex);gl.generateMipmap(gl.TEXTURE_2D);
 if(!C.asked){
  const now_=C.gain;C.asked=true;flatPass(P.closeMeter,C.meter,{front:C.keened.a,env:C.env},{});
  askFor(C.meter.f,16,17,d=>{
   // The middle of the view counts most.
   let sum=0,all=0,area=0;const mean=[0,0,0];
   for(let i=0;i<16;i++){
    for(let j=0;j<9;j++){const k=4*(16*j+i),W=Math.exp(-.8*((i+.5)/8-1)**2-.5*((j+.5)/4.5-1)**2);all+=W;sum+=W*d[k]}
    for(let j=9;j<17;j++){const k=4*(16*j+i),W=Math.cos(((j-8.5)/8-.5)*Math.PI);area+=W;for(let n=0;n<3;n++)mean[n]+=W*d[k+n]/now_}
   }
   C.asked=false;C.light=sum/all;C.glow=mean.map(x=>x/area);
  });
 }
}
// ---- The gas in its sheets is painted anew every few seconds, one step a frame, for a moment a little ahead.
// Two sets take turns, and one fades into the other. The steps start from the maps that the page has of the
// disk. The old sky keeps those fresh, and while it rests they are painted here. A still view needs no
// sheets, but they are kept ready while one is looked at, so that whoever leaves it finds them.
const LIFE=8,PASS=3.6; // seconds on the clock of the gas that a set is good for, and in which it comes in place by place
function closeGas(dt,cut){
 const G=gas,C=close,A=abyss,t=s.time,gone=Math.max(0,t-(C.then??t));C.then=t;if(!G.P||!F.ready||!C.paints)return;
 const near=A.on||A.sight>0||view.p[1]>3e5;
 if(G.ready)G.mix=cut?G.front:clamp(G.mix+(G.front?dt:-dt)/PASS,0,1);
 if(C.paint&&(!near||C.paint.own!==!!sky.rests))C.paint=null;
 if(!near)return;
 if(!C.paint){
  const now_=G.sets[G.front],own=!!sky.rests,fresh=G.ready&&t-now_.at<LIFE/2&&now_.at-t<LIFE&&now_.spin===skySpin()&&now_.depth===s.depth&&now_.fibre===s.fibre;
  if(fresh||G.ready&&G.mix!==G.front&&!cut)return;
  const set=G.sets[G.ready?1-G.front:0],steps=[],page=[],pose=[hole.pitch*rad,(hole.yaw+(sky.turned||0)+(sky.slip||0))*rad],T=t+(cut?0:.45*LIFE);
  if(own)skyGasSteps({time:T},criticalCurve(skySpin(),pose[0]),page);
  // Where the eye will be, on the turning gas.
  const E=C.E,spot=C.on&&E&&A.sight>0?[flareTurn(E)/(2*PI),E.r]:[0,99];
  gasSteps(set,T,pose,steps,spot);C.paint={own,set,by:T-.15*LIFE,spin:skySpin(),depth:s.depth,fibre:s.fibre,steps:[...page.map(x=>x[1]),...steps]};
 }
 const P=C.paint;gl.bindVertexArray(null);for(const x of [gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST,gl.BLEND])gl.disable(x);
 // One step a frame, or more where the clock runs fast or the frames are slow. While the old sky goes on it renews its maps all the time: then the
 // steps, .5 ms each, come three at a time, so that a draw is through before the next maps are there.
 for(let n=cut?1e3:clamp(Math.ceil(P.steps.length*gone/Math.max(.05,P.by-t)),P.own?1:3,8);n>0&&P.steps.length;n--){if(!P.own&&!(chartTime===gasGridTime||!s.depth&&chartTime>0))break;const again=P.steps.shift()();if(again)P.steps.unshift(...again)}
 if(!P.steps.length){G.front=P.set.i;P.set.spin=P.spin;P.set.depth=P.depth;P.set.fibre=P.fibre;if(!G.ready||cut)G.mix=G.front;G.ready=true;C.paint=null}
}
// The first use of a program costs far more than its link. A small frame from close up, and one set of the gas,
// get that over with while the page is loading.
export async function closeWarm(){
 const A=abyss,C=close,was=[A.eye,A.S,A.on,A.sight,A.slow],keep=globe.vars,p=kerr.place(2.2,.1,1),wait=async()=>{const x=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();do await nextFrame();while(gl.clientWaitSync(x,0,0)===gl.TIMEOUT_EXPIRED&&!gl.isContextLost());gl.deleteSync(x)},free=()=>{gl.bindVertexArray(null);for(const x of [gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST,gl.BLEND])gl.disable(x)};
 const steps=[];gasSteps(gas.sets[0],s.time,[hole.pitch*rad,hole.yaw*rad],steps);while(steps.length){free();for(const f of steps.splice(0,12))f();await wait()}
 const S={p,u:kerr.taking(p,[0,0,0]),t:0},c=aimLens(newLens());c.stillAim=Float32Array.from(c.aim);c.still=Float32Array.from(c.still);c.eye=[...view.p];
 for(let i=0;i<2;i++){
  // No frame of the flight falls in between.
  Object.assign(A,{eye:S,S,on:true,sight:1,slow:A.slow||1});Object.assign(C,{on:true,ready:true,warm:true});if(!keep.globeAt)globe.vars={globeAt:[0,0,0,0]};
  try{free();closeSky(c)}finally{[A.eye,A.S,A.on,A.sight,A.slow]=was;Object.assign(C,{on:false,ready:false,warm:false,was:null,lit:false});globe.vars=keep}
  await wait();
 }
 closeFree();
}
// How much of this picture shows. It takes the place of the old one while the eye has hardly come nearer than the still views are,
// as from infinitely far away: there both show the same gas at the same places. The eye waits for it, a few seconds at most.
// The way back is the same. The eye adapts to its light, faster to the bright than to the dark.
// The craft flies on by the true numbers, and without this picture nobody sees where it is: the hole would stand still on the screen while the craft goes
// in. So whatever holds it up is brought to an end after LATE seconds, all at once: one long picture is better than a wrong one.
// Whoever comes nearer than SOON finds all of its surfaces made, so that the picture is there with the first step into it.
const LATE=1.2,SOON=7;
const comes=()=>hole.far<SOON*UNIT&&view.p[1]>1e6;
export function closeStep(dt,cut){
 const C=close,A=abyss,here=A.on||A.sight>.14||A.eye&&sky.rests&&C.mix>=1;C.lacks=here&&A.on&&!(C.mix>0)?(C.lacks||0)+dt:0;const late=C.lacks>LATE;
 closeGas(dt,cut||late&&!gas.ready);C.ready=F.ready&&gas.ready;
 // Whoever comes near finds all of its surfaces: they are made before, one in a picture, and only then does it begin to show. idle: seconds since it was last
 // wanted. While they are being made it is, however long nobody has been here before: else each of them would be thrown away again as soon as it is there.
 let want=C.ready&&here?1:0;const soon=!here&&comes();C.idle=want||soon?0:(C.idle||0)+dt;if((want&&!C.w||soon)&&!cut&&F.w){closeSizes(true,late);if(!C.w)want=0}
 // Both show the same at that moment, so it need not take long. The craft flies on.
 C.mix=cut?want:C.mix+clamp(want-C.mix,-dt/.8,dt/.4);C.on=C.mix>0;
 C.waits=A.on&&C.mix<1?(C.waits||0)+dt:0;A.waits=C.waits>0&&C.waits<4;
 // Two skies in one frame are no measure of what this place takes.
 if(C.on&&C.mix<1)gov.changed=Math.max(gov.changed,now()-1800);
 if(!A.on)felt.known=false; // what was felt on the last visit is nothing any more
 if(!C.on){C.was=null;C.lit=false;C.nox=null;C.light=0;C.gain=C.to=1;if((C.w||C.next||C.low)&&C.idle>20)closeFree();return}
 C.to=closeOpen(C.light,C.E?closeNear(C.E.r):0);const go=cut?1:ease(C.to<C.gain?3.2:.9,dt);C.gain*=Math.pow(C.to/C.gain,go);
}
// A flight that begins near the hole has all of that at once, while it is still loading.
export function closeAhead(){if(!F.ready||!F.w||!comes())return;closeSizes(true,true);closeGas(0,true)}
// Up to the light of the still views the eye stays as it is. near: 0 far out where those are, 1 close to the hole.
export const closeNear=r=>smooth(4.6,1.9,r);
const closeOpen=(l,near)=>Math.pow(Math.max(1,l/mix(1.2,.41,near)),-.86);
export const closeMaps=()=>({closeView:close.view?close.view.a:F.none??=surface(1,1),closeEnv:close.view?close.env:F.none??=surface(1,1)});
// Where the middle of the dark stands in this picture, in the axes of the world, half its width, and the share of this picture. null: it is not shown.
export function closeDark(){
 const C=close,E=C.on&&C.view&&C.E;if(!E)return null;
 const {d,half}=darkSeen(E.p,E.u),x=dot3(d,E.X)/E.q,y=dot3(d,E.Y)/E.q,z=dot3(d,E.F);return {d:unit([0,1,2].map(i=>x*E.W[0][i]+y*E.W[1][i]+z*E.W[2][i])),half:E.q<1&&half<1.5?Math.atan(Math.tan(half)/E.q):half,by:smooth(0,1,C.mix)};
}
export const closeVars=()=>{const C=close,N=C.nox,on=C.on&&C.view;return {closeBy:[on?smooth(0,1,C.mix):0,on&&N?N.by:0,N?N.px:1,N?N.over:1],noxBy:N?N.map:[0,0,0,0,0,0,0,0,0],noxWay:N?N.way:[0,0,1,0],noxSee:N?N.see:[0,0,1],noxTint:on&&N?N.tint:[1,1,1]}};
// ---- Nox. Its light is followed back in numbers: a line of sight, and how far it passes from the planet.
// A line of sight, followed backward until it is past the planet: by how much it passes, and in which direction.
const beam={y:new Float64Array(9),k:[0,1,2,3].map(()=>new Float64Array(9)),t:new Float64Array(9)};
function closeBeam(S,dir,G,N){
 const K=kerr,{m,a}=K,q=K.ray(S,dir,G);if(!(q.E>1e-4))return null;
 const {L,Q,C,T}=q,r0=K.radius(S.p),h=S.p[2]/r0,f0=Math.atan2(S.p[1],S.p[0])-Math.atan2(a,r0),s_=Math.sqrt(1-h*h),c0=Math.cos(f0),k0=Math.sin(f0),B=Q+L*L,w=Math.sqrt(Math.max(1,B)),away=len3(N);
 if(r0<K.outer&&!(K.outer**2+a*a-a*L>0))return null;
 const {y,k,t}=beam;y.set([1/r0,s_*c0,s_*k0,h,(q.out>0?1:-1)*q.root,-(h*c0*T-k0*L/s_),-(h*k0*T+c0*L/s_),s_*T,0]);
 const slope=(y,k)=>{const u=y[0],z=y[3],v=y[4],b=-(B+2*a*a*z*z),P=1+a*(a-L)*u*u;k[0]=v;k[1]=y[5];k[2]=y[6];k[3]=y[7];k[4]=u*(a*a-B+u*(3*m*C-2*a*a*Q*u));k[5]=b*y[1];k[6]=b*y[2];k[7]=b*z+a*a*z;k[8]=a-a*(v<0?C*u*u/(P-v):(P+v)/(1-2*m*u+a*a*u*u))},step=(k,h)=>{for(let i=0;i<9;i++)t[i]=y[i]+h*k[i];return t};
 let wx=S.p[0],wy=S.p[1],wz=S.p[2],best=null,c=Math.cos(y[8]),e=Math.sin(y[8]);wx=(y[1]*c-y[2]*e)/y[0];wy=(y[1]*e+y[2]*c)/y[0];wz=y[3]/y[0];
 for(let i=0;i<160;i++){
  const near=Math.abs(1/y[0]-away)<.7?.45:1,d=Math.min(.09*near/w,.12*near*Math.max(y[0],.1)/Math.max(1e-6,Math.abs(y[4])));
  slope(y,k[0]);slope(step(k[0],d/2),k[1]);slope(step(k[1],d/2),k[2]);slope(step(k[2],d),k[3]);for(let j=0;j<9;j++)y[j]+=d/6*(k[0][j]+2*k[1][j]+2*k[2][j]+k[3][j]);
  if(y[0]*K.outer>=1&&y[4]>0||!(y[0]>.02))break;
  c=Math.cos(y[8]);e=Math.sin(y[8]);const px=(y[1]*c-y[2]*e)/y[0],py=(y[1]*e+y[2]*c)/y[0],pz=y[3]/y[0],gx=px-wx,gy=py-wy,gz=pz-wz,l=gx*gx+gy*gy+gz*gz,x=clamp(((N[0]-wx)*gx+(N[1]-wy)*gy+(N[2]-wz)*gz)/l,0,1),ox=wx+x*gx-N[0],oy=wy+x*gy-N[1],oz=wz+x*gz-N[2],far=Math.sqrt(ox*ox+oy*oy+oz*oz);
  if(!best||far<best.far)best={o:[ox,oy,oz],far,way:[gx,gy,gz],E:q.E};else if(y[4]<0&&y[0]*away<.8)break;
  wx=px;wy=py;wz=pz;
 }
 if(best)best.way=unit(best.way);return best;
}
// The planet stands where a line of sight ends that hits its middle. It is followed from frame to frame. Where it is
// lost, a net of sight lines all around looks for it, a part of it in each frame.
function closeNox(c,E){
 const C=close,e=offAxis(abyss.eye),S={p:e.p,u:e.u},G=kerr.frame(e.p,e.u),n=kerr.polar(NOXAT),q=Math.sqrt(1-n.h*n.h),N=[n.r*q*Math.cos(n.phi),n.r*q*Math.sin(n.phi),n.r*n.h],by=smooth(.02,.6,E.k),sides=D=>{const x=unit(cross3(Math.abs(D[2])<.9?[0,0,1]:[1,0,0],D));return [x,cross3(D,x)]},turn=(D,x,y,s,t)=>unit(D.map((v,i)=>v+s*x[i]+t*y[i]));
 const solve=(D,rounds)=>{
  let o=closeBeam(S,D,G,N),soft=0;
  for(let i=0;o&&i<rounds;i++){
   const [x,y]=sides(D),e_=2e-4,X=closeBeam(S,turn(D,x,y,e_,0),G,N),Y=closeBeam(S,turn(D,x,y,0,e_),G,N);if(!X||!Y)return null;
   const T=o.way,flat=v=>{const k=dot3(v,T);return v.map((a,i)=>a-k*T[i])},a=flat(X.o.map((v,i)=>(v-o.o[i])/e_)),b=flat(Y.o.map((v,i)=>(v-o.o[i])/e_)),z=flat(o.o),aa=dot3(a,a),bb=dot3(b,b),ab=dot3(a,b),az=dot3(a,z),bz=dot3(b,z);
   if(len3(z)<.01){const det=aa*bb-ab*ab,k=det>1e-12?1/det:0;return {D:turn(D,x,y,k*(ab*bz-bb*az),k*(ab*az-aa*bz)),x,y,a,b,T,E:o.E,z}}
   // Near the ring that a planet behind the hole is drawn out to, a straight step would lead astray: it is shortened until it helps.
   let next=null;for(let k=0;k<6&&!next;k++){const A=aa+soft,B=bb+soft,det=A*B-ab*ab,s=(ab*bz-B*az)/det,t=(ab*az-A*bz)/det,l=Math.hypot(s,t),h=l>.3?.3/l:1,d=turn(D,x,y,h*s,h*t),p=det>1e-12?closeBeam(S,d,G,N):null;if(p&&p.far<o.far*.95){next=p;D=d;soft*=.2}else soft=Math.max(4*soft,.02*(aa+bb))}
   if(!next)return null;o=next;
  }
  return null;
 };
 const wide=R=>len3(cross3(R.a,R.b));let R=C.noxDir&&solve(C.noxDir,4);
 if(!C.warm){
  // The net goes on slowly while the planet is in view: once it has passed behind the hole another image is the large one.
  const all=320,H=unit(e.p.map(v=>-v)),[x,y]=sides(H),w=C.noxNet??={i:0,best:null};
  for(let k=R?1:32;k&&w.i<all;k--,w.i++){
   const cs=1-2*(w.i+.5)/all,sn=Math.sqrt(1-cs*cs),f=w.i*2.39996323,o=closeBeam(S,turn(H.map(v=>v*cs),x,y,sn*Math.cos(f),sn*Math.sin(f)),G,N);
   if(o){const far=o.far/(.3+Math.sqrt(sn*.5));if(!w.best||far<w.best.far)w.best={far,d:[cs,sn*Math.cos(f),sn*Math.sin(f)]}}
  }
  if(w.i>=all){C.noxNet=null;const d=w.best&&w.best.d,o=d&&solve(turn(H.map(v=>v*d[0]),x,y,d[1],d[2]),14);if(o&&(!R||wide(o)<.4*wide(R)))R=o}
 }
 if(!R){C.noxDir=null;C.nox={by,map:[0,0,0,0,0,0,0,0,0],way:[0,0,1,0],see:[0,0,0],px:1,over:1,tint:[0,0,0]};return}
 C.noxDir=R.D;
 // From the axes of the eye to those of the map at the camera.
 const W=E.W,world=d=>{const x=dot3(d,E.X),y=dot3(d,E.Y),z=dot3(d,E.F);return [0,1,2].map(i=>x*W[0][i]+y*W[1][i]+z*W[2][i])},there=v=>fromDisk(v,c.eye[0],c.eye[2]),big=UNIT/RP,A=there(R.a),B=there(R.b),x=world(R.x),y=world(R.y),map=[];
 for(let j=0;j<3;j++)for(let i=0;i<3;i++)map.push(big*(A[i]*x[j]+B[i]*y[j]));
 const size=big*Math.sqrt(wide(R)),seen=1/R.E,l=glowOf(5e3,seen)*C.gain;
 C.nox={by,map,way:[...there(R.T),1/size],see:world(R.D),px:size*2*c.ty/F.ih,over:1-(e.p[2]*NOXAT[2]>=0?smooth(2.3,2.9,E.r):0),tint:[-.45,0,.45].map(k=>mix(1,l*seen**k,by))};
}
// ---- What the craft feels of the gas: its density here and at sixteen places on the way, read back when the
// card has it. The picture and the forces come from the same field. The answer is some pictures old when it comes, and at full
// boost the craft is elsewhere by then, by as much as the disk is thick. So each place is asked for the moment in which the craft
// gets there, and what counts is where it is now.
const closeProbe=()=>gasShape+`
uniform vec4 spots[17];uniform vec4 around_; // clock, how large a place is felt
void main(){
 int row=int(gl_FragCoord.y);vec4 p=spots[int(gl_FragCoord.x)],sum=vec4(0.);float n=row==2?32.:row==1?4.:1.,r_,h_;vec3 l_;frag=vec4(0.);
 if(row==2&&gl_FragCoord.x>1.)return;
 for(int i=0;i<32;i++){
  if(float(i)>=n)break;
  // At the point, around it, and all round the hole in the middle of the disk, a little farther in and out too.
  vec3 at=row==2?vec3(p.x*exp((float(i)-15.5)*.014),float(i%2)*.012,p.z+float(i)*2.39996323):row==1?p.xyz+vec3(p.x,.7,0.)*around_.y*(vec3(i%2,i/2,.5)*2.-1.):p.xyz;
  gasAt(at.x,at.y,at.z,around_.x,around_.y,r_,l_,h_);sum+=vec4(r_,r_*h_,r_*r_,r_*dot(l_,vec3(.27,.62,.11)))/n;
 }
 frag=vec4(sum.x,sum.y/max(sum.x,1.e-5),sqrt(max(0.,sum.z-sum.x*sum.x)),sum.w);
}`;
const felt={known:false,asked:false,since:0,step:1,late:.15,near:1,rho:[],heat:[],rough:[],at:[],glow:[0,0,0],ahead:new Float32Array(16)}; // from rho to at: along the way, `step` apart. late: how many seconds of the player the last answers took. near: a sixteenth of .4 of these seconds, in steps
// At the very end inside the hole the clock of the craft stands still. A step is never nothing, or all that is felt there would be no number.
function closeFeel(){
 const C=close,A=abyss,f=felt;if(!A.on||!gas.ready||!C.probe||f.asked)return;
 const S={p:[...A.S.p],u:[...A.S.u],t:0},spots=[],mean=[],since=A.own,reach=clamp(2.4*f.late,.4,1),step=Math.max(1e-9,reach*A.slow/16),own=step/A.unit,goes=step*A.R*A.pace/kerr.clock,yaw=C.rules.cam[1];
 for(let i=0,seen=A.sight;i<17;i++){
  // At the place that the picture will be drawn from then. Counted from the eye, as the rays do, less the way of the gas until then.
  const o=kerr.polar(drawnFrom(S.p,seen));mean.push(gasMean(o.r,0).rho);spots.push(o.r,o.h,(o.r>kerr.outer*1.01?o.far:o.phi)+PI/2-C.E.turn-i*goes*kerr.orbit(Math.max(o.r,kerr.isco)),1);
  if(i<16){const {way}=kerr.known(S.p,S.u);for(let j=0;j<3;j++)S.p[j]+=way[j]*own;seen=sightNext(seen,kerr.radius(S.p),reach/16,len3(way)*own)}
 }
 const v=gasVars(s.time);v.gasSpan=[gas.lo,1/gas.span,s.time,yaw];
 flatPass(F.P.closeProbe,C.probe,gasMaps(),{...v,spots,around_:[s.time,.02,0,0]});f.asked=true;
 askFor(C.probe.f,17,3,d=>{
  // The picture knows how the gas lies, the mean how dense it is.
  // An answer is in use until the next one has come. The slower the pictures, the farther ahead it has to be asked for.
  // While the clock stands, in a pause or at the very end, an answer tells nothing about that.
  f.asked=false;if(A.own>since)f.late=Math.max(Math.min(1,(A.own-since)/Math.max(1e-6,A.slow)),.92*f.late);const at=(i,j,k)=>d[4*(17*j+i)+k],all=Math.max(1e-6,at(0,2,0)),warm=gasMean(spots[0],0).heat;
  for(let i=0;i<17;i++){
   const here=mix(at(i,0,0),at(i,1,0),.5);f.at[i]=mean[i]*Math.min(3,at(i,0,0)/all);
   f.rho[i]=mean[i]*Math.min(3,here/all);f.heat[i]=here>0?clamp(warm*(Math.max(at(i,0,1),at(i,1,1))/Math.max(500,at(0,2,1)))**2,0,1):0;f.rough[i]=clamp(at(i,1,2)/Math.max(1e-4,at(i,1,0)),0,1)*clamp(here/all*8,0,1);
  }
  if(C.glow)f.glow=C.glow.map(x=>Math.min(x,40));f.since=since;f.step=step;f.near=.4/reach;f.known=true;
 });
}
// A flare is felt where it burns, by the same rule that lights it, as far up as there is gas for it: it heats the gas and stirs it.
const flareHere=()=>{const C=close,o=C.E&&!abyss.gone&&kerr.polar(drawnFrom(abyss.S.p,abyss.sight)),h=o?Math.abs(o.h):1;return h<.12?gasBurning(flareTurn(C.E,o),o.r,h/.074)*(1-smooth(.06,.12,h)):0};
setGasHere(()=>{
 const f=felt;if(!close.on||!f.known)return null;
 const fire=flareHere(),k=Math.exp(-.9*fire),x=clamp((abyss.own-f.since)/f.step,0,16),on=(l,x)=>{const i=Math.min(15,Math.floor(x));return mix(l[i],l[i+1],Math.min(1,x-i))};
 for(let i=0;i<16;i++)f.ahead[i]=on(f.at,x+(i+1)*f.near); // whoever draws and plays it counts on .4 seconds
 return {rho:on(f.rho,x),heat:1-(1-on(f.heat,x))*k,glow:f.glow,rough:1-(1-on(f.rough,x))*k,ahead:f.ahead,fire};
});

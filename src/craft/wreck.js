// Crashes, blows and broken parts over the planet. The craft breaks where it strikes, by its own joints (shatter in hurt.js). Its
// pieces go on with the speed they had, tumble, slide, burn, sink (fall.js) and lie there for a while. The lens stays behind, comes
// to rest and looks at it, then the flight goes on. What a blow loosens in flight falls behind in the same way.
// wreckage.js brings the pieces into the picture, burning.js their fire, smoke and dust, scars.js what they leave on the ground.
import {along,cross3,dot3,ease,len3,mix,smooth,unit} from '../base/maths.js';
import {level,part} from '../base/detail.js';
import {add} from '../base/systems.js';
import {clamp,gl,rad} from '../page/observatory.js';
import {blowUp,burnFrame,burning,clearFire,clearWounds,fireBounds,fireSounds,fireVars,grind,touched,wound,woundsBurn} from './burning.js';
import {fireText} from './burning.glsl.js';
import {craftKit} from './craft.js';
import {fall,quat} from './fall.js';
import {knock,setTakes,shatter,split,tearOff} from './hurt.js';
import {ageHoles,clearHoles,drawHoles,hole,holeJobs,holes,lightHoles} from './holes.js';
import {ageScars,clearScars,drawScars,scar,scarJobs,scars} from './scars.js';
import {castWrecks,drawPanes,drawWrecks,dropWreckage,enrol,onWreck,part as partFrom,readyWrecks,setupWreckage,SLOTS,strike,wreckage} from './wreckage.js';
import {BROKEN,clockNow,graze,standing,TORN} from '../fly/sim.js';
import {craft,lost,view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {abyss} from '../hole/state.js';
import {F} from '../render/targets.js';
import {lit} from '../render/scene.js';
import {tide} from '../sea/sea.js';
import {seaAt,seaTop} from '../sea/waves.js';
import {sunDir} from '../sky/turn.js';
import {groundAt,surfaceAt} from '../world/ground.js';
import {lavaAt} from '../world/lava.js';
import {flowAt} from '../world/winds.js';

const STAY=60,FAR=3000,MOST=[16,24,34,40];
part('wreck','Wrecks');
export const wreck={bodies:[],crash:null,crashes:0,shed:0,said:0};
const W=wreck,pending=[],talk=[];let keeps=false,turnTo=0;
const act=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
const outward=(X,v)=>[0,1,2].map(i=>X[0][i]*v[0]+X[1][i]*v[1]+X[2][i]*v[2]),inward=(X,v)=>X.map(a=>dot3(a,v));

// --- What they fall on ------------------------------------------------------------------
let swell=0;const breeze=[0,0,0,0],frozen=()=>tide.ice>.5;
const world={
 ground:(x,z)=>{const g=groundAt(x,z);return frozen()?Math.max(g,seaTop(x,z)):g},
 kind:(x,z)=>{const g=groundAt(x,z);return g<seaTop(x,z)?frozen()?'ice':'sea':lavaAt(x,z).melt>.5?'lava':'rock'},
 level:()=>frozen()?-1e9:swell,
 wind:p=>flowAt(p,breeze),
 // The harder it comes down again, the more comes off it.
 shed(b,hard,n){if(W.bodies.length>=MOST[level('wreck')])return;const o=split(b,hard,n);if(!o)return;o.scorch=b.scorch;o.fire=0;b.stale=true;enter(o,b);W.shed++},
 say:e=>talk.push(e),
};
export const groundUnder=world;

// --- One more, one less --------------------------------------------------------------------
const slot=()=>{for(let i=0;i<SLOTS;i++)if(!wreckage.slots[i])return i;return -1};
// from: the wreck that it was a part of until now.
function enter(b,from){
 while(W.bodies.length>=MOST[level('wreck')]||slot()<0){
  // The one that shows least makes room.
  let k=-1,least=1e9;W.bodies.forEach((o,i)=>{const s=(o.pixels??o.size*9)*(o.fire>.1?3:1);if(s<least){least=s;k=i}});if(k<0)return false;leave(k);
 }
 Object.assign(b,{seen:[0,0,0],tile:-1,still:0,age:0,lies:false,moved:true,was:null,pixels:b.size*9,sun:lit.sun,open:lit.open,fire:b.fire||0,scorch:b.scorch||[0,0,-1],heat0:b.heat,cooled:0,trail:0,smoked:0});
 b.slot=slot();if(from&&from.set)partFrom(from,b);else if(!enrol(b,b.at))return false;W.bodies.push(b);return true;
}
function leave(k){const b=W.bodies[k];strike(b);W.bodies.splice(k,1)}
// From the craft's axes X at p, which goes with v and turns by w, into the world.
function launch(b,p,X,v,w){
 const r=outward(X,b.strain?act(b.strain,b.mid):b.mid);b.at=along(p,r,1);b.go=along(along(v,outward(X,b.v),1),cross3(w,r),1);b.turn=quat(X);b.spin=along(w,outward(X,b.w),1);return enter(b);
}
function clear(){for(const b of W.bodies)strike(b);W.bodies.length=0;pending.length=talk.length=0;W.crash=null;clearFire();clearWounds();clearScars();clearHoles()}

// --- The crash --------------------------------------------------------------------------------
// How much there is to burn in a wreck: what an engine and a wing still hold.
function fuel(b){let s=0;for(const i of b.parts){const p=craftKit.pieces[i];if(!p)continue;s+=/^engine/.test(p.system)?p.mass*.0016:p.mass*(p.kind==='vane'||p.kind==='keel'?.0011:.0003)}return Math.min(1,s)}
function smash(e){
 const X=e.axes,at=inward(X,along(e.at,e.p,-1)),v=inward(X,e.v),on=e.air?'air':world.kind(e.at[0],e.at[2]),most=Math.max(8,MOST[level('wreck')]-4),D=shatter({at,v,force:e.force,most}),way=unit(v).map(x=>-x);
 D.bodies.sort((a,b)=>b.mass-a.mass);let hot=0;
 // The ground holds on to what is pressed against it: head-on hardly anything of the way along the wall is left, a shallow one runs on.
 // Water does not hold, it is parted.
 const vn=dot3(e.v,e.n),vt=along(e.v,e.n,-vn),rub=on==='air'?0:on==='ice'?.10:.45,keep=clamp(1-rub*Math.abs(vn)/(len3(vt)||1),.10,1);
 D.bodies.forEach((b,i)=>{b.scorch=way;const f=fuel(b);b.fire=on==='sea'||hot>=6?0:f>.22?f:0;if(b.fire)hot++;launch(b,e.p,X,on==='sea'?[...e.v]:along(vt.map(x=>x*Math.min(1,keep*(.7+.6*Math.random()))),e.n,vn),[0,0,0])});
 W.crash={t:0,p:[...e.at],n:[...e.n],v:[...e.v],force:e.force,on,middle:[...e.at],dust:D.dust.length};W.crashes++;
 burning.sun=sees({at:along(e.at,e.n,3)});blowUp(W.crash);if(on==='ice')scar('crush',e.at,e.n,4+e.force*.03,1);if(on==='rock'||on==='ice')scar('soot',e.at,e.n,(4+e.force*.032)*(on==='ice'?.7:1),1);if(on==='lava')hole(e.at,5+e.force*.035);for(const q of burning.pools)scar('soot',q.at,[0,1,0],q.size*1.5,.8);
}

// --- The lens -----------------------------------------------------------------------------------
// It was right behind the craft and as fast. It lets go of it, comes to rest some way behind the wreck and follows it as far as that slides.
// A little before that it knows: when nothing can turn the craft away from the rock any more, it lets the craft go ahead alone, so
// that it is seen how it strikes, and from where there is room for what comes.
let L=null,slack=0;
function letGo(dt){
 const C=craft,v=C.v,s=len3(v);let f=0;
 if(!(C.down>0)&&!trip.on&&!abyss.on&&s>BROKEN&&C.agl<.35*s+60&&view.seat<.5)for(let t=.02,T=clamp(52/s,.12,.30);t<T;t+=.02){
  const x=C.p[0]+v[0]*t,y=C.p[1]+v[1]*t,z=C.p[2]+v[2]*t,g=Math.max(surfaceAt(x,z),seaTop(x,z));if(y>g)continue;
  const E=2,n=unit([surfaceAt(x-E,z)-surfaceAt(x+E,z),2*E,surfaceAt(x,z-E)-surfaceAt(x,z+E)]);if(-dot3(v,n)>BROKEN)f=.92*smooth(T,.18*T,t);break;
 }
 slack+=s*f*dt;if(!f)slack*=Math.exp(-dt/.3);if(slack<.01)slack=0;else if(slack>48)slack=48;
 return slack?along([0,0,0],v,-slack/(s||1)):null;
}
const shiver=(t,i)=>Math.sin(t*(47+9*i)+i)+.7*Math.sin(t*(29+7*i)+2.1*i)+.5*Math.sin(t*(83-11*i)+i*4.4);
function aim(d,up){const f=unit(d),r=unit(cross3(up,f));return [r,cross3(f,r),f]}
// It hangs on what lies there as if by a spring that does not swing: dir the way it looks along the ground, far and high its place.
function lens(dt){
 const e=lost.find(e=>e.type==='crash'),back=e?slack?along([0,0,0],e.v,-slack/(len3(e.v)||1)):null:letGo(dt);
 if(back&&!e&&!L)view.p=along(view.p,back,1);
 if(e){
  const v=e.v,n=e.n,s=len3(v)||1,vn=dot3(v,n),vt=along(v,n,-vn),g=len3(vt)/s,k=dot3(view.axes[0],unit(cross3([0,1,0],[v[0]+1e-3,0,v[2]])))<0?-1:1;
  const on=e.air?'air':world.kind(e.at[0],e.at[2]),steep=e.air?0:1-smooth(.45,.85,n[1]),soft=on==='sea'||on==='lava',flat=unit([v[0]+1e-3,0,v[2]]),wall=unit([-n[0]+1e-3,0,-n[2]]),dir=unit(along(flat,wall,1.3*steep)),side=cross3([0,1,0],dir);
  const far=mix(e.air?66:soft?46:42+.065*e.force,74,steep),high=mix(e.air?7:soft?12:10.5,4,steep),turned=unit(along(dir,side,k*mix(.22,.46,g*(1-steep)*(e.air?0:1))));
  // Who sat inside sees it from outside, some way back along the path.
  const p=view.seat>.5?along(along(e.at,dir,-far),[0,high,0],1):back?along(view.p,back,1):[...view.p];
  L={t:0,p,v:along(vt.map(x=>x*(e.air?.85:soft?.08:.34*(1-steep))),dir,-7*steep),dir:turned,far,high,pull:mix(2,2.7,steep),lift:0,to:[...e.at],go:[0,0,0],X:view.axes.map(a=>[...a]),wide:view.wide,force:clamp(e.force/300,.3,1.2)};slack=0;
 }
 if(!L)return;if(!(craft.down>0)||craft.moved){L=null;return}
 const C=W.crash,p=L.p,w=L.pull;L.t+=dt;const t=L.t;
 // At first it looks where the blow was, then at what burns and at the big ones that are still near.
 const to=[0,0,0];let sum=0;const put=(q,m)=>{for(let i=0;i<3;i++)to[i]+=q[i]*m;sum+=m};
 if(C){put(C.p,1.6*Math.exp(-t*.5)+.6);for(const q of burning.puffs)put(q.p,.16*Math.exp(-t*.35));for(const b of W.bodies){const far=len3(along(b.at,C.p,-1));put(b.at,(b.fire>.1?1.4:.5)*Math.sqrt(b.mass/900)*(C.on==='air'?1:Math.exp(-far/90)))}}else put(L.to,1);
 const a=ease(t<.2?9:3.2,dt);for(let i=0;i<3;i++){const x=(to[i]/sum-L.to[i])*a;L.to[i]+=x;L.go[i]+=(x/Math.max(dt,1e-4)-L.go[i])*ease(8,dt)}
 // What stands in the way of the look is looked over.
 let need=0;for(const k of [.15,.3,.45,.6,.75]){const x=mix(p[0],L.to[0],k),z=mix(p[2],L.to[2],k);need=Math.max(need,(surfaceAt(x,z)+1.2-mix(p[1]-L.lift,L.to[1]+2,k))/(1-k))}
 L.lift+=(Math.min(26,need)-L.lift)*ease(2.2,dt);
 // It stays by the place of the blow and goes after what slides away a little only: from there all of it is seen. In the air it goes along.
 const off_=C&&C.on!=='air'?along(L.to,C.p,-1):[0,0,0],near=C&&C.on!=='air'?(14/(14+len3(off_)))**2:1,base=C&&C.on!=='air'?along(C.p,off_,14/(14+len3(off_))):L.to;
 const h=Math.exp(-w*dt);for(let i=0;i<3;i++){const goal=base[i]-L.dir[i]*L.far+(i===1?L.high+L.lift:0),e=p[i]-goal,q=L.v[i]-L.go[i]*near,b=(q+w*e)*dt;p[i]=goal+(e+b)*h;L.v[i]=L.go[i]*near+(q-w*b)*h}
 // Off the rock along its slope, softly from far and at once where it would be inside.
 for(let j=0;j<2;j++){
  const E=1.5,g=surfaceAt(p[0],p[2]),n=unit([surfaceAt(p[0]-E,p[2])-surfaceAt(p[0]+E,p[2]),2*E,surfaceAt(p[0],p[2]-E)-surfaceAt(p[0],p[2]+E)]),h=(p[1]-g)*n[1];
  if(h<3.4){const push=h<1.6?1.6-h:(3.4-h)*(1-Math.exp(-3*dt));for(let i=0;i<3;i++)p[i]+=n[i]*push;const into=dot3(L.v,n);if(into<0)L.v=along(L.v,n,-into)}
 }
 const d=along(L.to,p,-1),D=len3(d)||1;
 const want=aim(d,[0,1,0]),turn=ease(mix(24,7,smooth(0,.5,t)),dt),f=unit(L.X[2].map((x,i)=>mix(x,want[2][i],turn))),up=unit(L.X[1].map((x,i)=>mix(x,want[1][i],turn)));L.X=aim(f,up);
 // As much in the picture as some sixty metres where it struck, whatever the distance.
 L.wide+=(clamp(2*Math.atan(29/(C&&C.on!=='air'?Math.max(1,len3(along(C.p,p,-1))):D))/rad,36,66)-L.wide)*ease(3.6,dt);
 const S=.021*L.force*Math.exp(-t*2.7)+.0011*Math.exp(-t*.5),c=clockNow,x=S*shiver(c,1),y=S*shiver(c,2),z=S*.8*shiver(c,3),A=L.X;
 const F_=unit(along(along(A[2],A[0],x),A[1],y));view.p=[...p];view.axes=aim(F_,along(A[1],A[0],z));view.wide=L.wide;view.shift=0;
}

// --- Blows and scraping ----------------------------------------------------------------------
const scrape={steps:0,way:0,p:null,since:1,hard:0};
function scraping(dt){
 const c=craft,s=scrape,g=graze;if(c.down>0||trip.on){s.p=null;s.since=1;return}
 // Rock is rough, and finer than its map is: between two touches it is still there for a moment.
 if(g.steps!==s.steps){s.steps=g.steps;s.since=0;s.hard=Math.max(g.hard,.8*s.hard)}else s.since+=dt;
 const k=1-s.since/.15;if(k<=0){s.p=null;s.hard=0;return}
 const v=c.v,n=g.n,vn=dot3(v,n),slide=len3(along(v,n,-vn));if(slide<6)return;
 const X=standing(c),p=s.since?along(c.p,outward(X,g.own),1):[...g.p],on=world.kind(p[0],p[2]);if(on==='sea')return;
 if(on==='lava'){
  // It breaks the crust, throws up what runs under it, and its belly begins to glow.
  s.p=p;if(!s.since&&(s.way+=slide*dt)>5){s.way=0;touched({p,n,v,size:clamp(slide/45,.4,1.6)},on);hole(p,.5+.01*slide);knock({at:[...g.own],v:[0,2.7,0],mass:100,heat:1250,size:1.6})}return;
 }
 grind({p:[...p],was:s.p||[...p],n,v,slide,force:k*clamp(.25+s.hard/40,.25,1)},on,dt);s.p=p;if(!s.since)scar('furrow',p,n,.35,.6,'hull');
 // What is pressed against it for long comes loose, one after the other. Whoever only brushes it throws sparks and loses nothing.
 if(!s.since&&(s.way+=slide*dt*smooth(1.2,7,s.hard))>12){s.way=0;knock({at:[...g.own],v:inward(X,along(v.map(x=>-x*.35),n,8)),mass:12,size:.3})}
}
function event(e){
 if(e.type==='crash'){smash(e);return}
 if(e.type==='back'){keeps=true;clearWounds();return}
 if(abyss.on)return;
 // Where something came off it burns or smokes for a while, by what it was.
 if(e.type==='break'){const p=craftKit.pieces[e.part];if(p)wound(p.parent,p.seat||p.at,p.system,p.mass);return}
 if(e.type==='engineOn'||e.type==='repair'){clearWounds(e.type==='repair'?null:'engine'+e.i);return}
 if(e.type==='hit'&&e.v&&e.own){
  const X=standing(craft),on=world.kind(e.p[0],e.p[2]);
  knock({at:e.own,v:inward(X,e.n.map(x=>x*e.force)),mass:50,size:.5});if(e.force>TORN)tearOff(e.own);
  touched({p:e.p,n:e.n,v:e.v,slip:len3(along(e.v,e.n,-dot3(e.v,e.n))),force:clamp(e.force/70,.05,1.2),mass:900,heat:500},on);
 }
}

// What falls into the water where the whole craft just did is part of that one blow.
const drowned=e=>e.type==='splash'&&W.crash&&W.crash.t<.3&&W.crash.on==='sea'&&len3(along(e.p,W.crash.p,-1))<9;
// --- One frame -----------------------------------------------------------------------------------
// The disk at one place, as scene.js asks it for the craft.
function sees(b){
 const p=b.at,flat=Math.hypot(sunDir[0],sunDir[2])||1;let sun=smooth(-.10,.04,Math.asin(clamp(sunDir[1],-1,1)));
 for(let t=6;t<3000&&sun>0;t=t*1.3+4){const g=surfaceAt(p[0]+sunDir[0]*t,p[2]+sunDir[2]*t);sun=Math.min(sun,smooth(-.045,.06,sunDir[1]/flat-(g-p[1])/(t*flat)))}
 return sun;
}
function tick(dt,q,c){
 const B=W.bodies;if(pending.length){const X=q.axes,w=[0,0,0];for(const b of pending.splice(0)){b.scorch=[0,0,-1];b.fire=b.heat>900?.12:0;launch(b,q.p,X,craft.v,w);b.fresh=true}} // it stands where the craft does now, so its way begins with the next frame
 scraping(dt);ageScars(dt);ageHoles(dt);if(holes.list.length)lightHoles();if(W.crash)W.crash.t+=dt;if(burning.wounds.length&&!(craft.down>0))woundsBurn(dt,q,craft);
 if(!B.length&&!W.crash&&!burning.on&&!scars.n&&!holes.list.length)return;
 for(let k=B.length-1;k>=0;k--){
  const b=B[k],lay=b.lies;b.age+=dt;swell=b.at[1]<14&&b.at[1]>-9&&!frozen()?seaAt(b.at[0],b.at[2]).y:0;
  const far=Math.hypot(b.at[0]-c.eye[0],b.at[1]-c.eye[1],b.at[2]-c.eye[2]);
  if(b.fresh)b.fresh=false;else if(!fall(b,dt,world))b.gone=true;
  if(b.gone||far>FAR||!isFinite(b.at[0])||b.lies&&b.still>STAY&&(b.pixels<5||b.still>4*STAY||dot3(along(b.at,c.eye,-1),c.F)<-b.size)){leave(k);continue}
  b.moved=!lay;
  // Hot metal cools, and what burns heats its own.
  b.cooled+=dt;if(b.cooled>.12){const h=b.cooled;b.cooled=0;let s=0,m=0;const wet=b.wet==='sea';for(const i of b.parts){const p=b.state[i],mass=craftKit.pieces[i]?.mass||1,to=b.wet==='lava'?980:b.fire>.05?620:290;p.heat+=(to-p.heat)*(1-Math.exp(-h*(wet?2.5:.10+.9/Math.sqrt(mass))));if(b.fire>.05&&p.burn<.93)p.burn+=h*.010*b.fire;s+=p.heat*mass;m+=mass}b.heat=s/m;b.warmed=(b.warmed||0)+1;if(b.set&&b.warmed%3===0)b.stale=true}
  if(b.on&&b.down>0&&b.rub>3&&b.on!=='sea')scar(b.rub>14?'furrow':'touch',b.at,b.n_||[0,1,0],Math.min(1.1,.18+.30*b.size),clamp(b.rub/60,.2,1)*Math.min(1,b.mass/60),b.slot);
 }
 // One of them a frame asks whether the disk is still in its sky, and the cloud of the crash as it rises.
 turnTo++;if(W.crash&&W.crash.t<12&&burning.puffs.length&&(turnTo&7)===0){const q=burning.puffs[(turnTo>>3)%burning.puffs.length];burning.sun=mix(burning.sun,sees({at:q.p}),.25)}
 if(B.length){const b=B[turnTo%B.length];b.sun=mix(b.sun,sees(b),.6);b.open=mix(.55,1,b.sun)}
 // What they say: all of it into dust and sparks, the hardest also to whoever listens.
 if(talk.length){
  talk.sort((a,b)=>(b.force||b.size||0)-(a.force||a.size||0));
  talk.forEach((e,i)=>{if(i<14)touched(e,e.on||(e.type==='throw'?'lava':'sea'));if(e.type==='throw')hole(e.p,.6+1.3*(e.size||1));if(i<3&&!drowned(e)){const {of,...o}=e;lost.push(o);W.said++}});talk.length=0;
 }
 burnFrame(dt,B,W.crash,c);
}
function ready(c,e){
 if(F.blind)return;if(!W.bodies.length){F.pieces=null;return}
 setupWreckage([1024,1024,2048,2048][level('wreck')]);readyWrecks(c,2*c.ty/F.ih,e.cut);castWrecks(c.eye);
}
setTakes(b=>pending.push(b));
add({name:'wreck',order:4,
 jobs:()=>({...scarJobs(),...holeJobs()}),
 tick,event,lens,before:ready,
 body(c,e){
  if(!e.flip&&frozen()&&(W.bodies.length||scars.n)){drawScars(c,e,W.bodies,true);gl.enable(gl.DEPTH_TEST)}
  if(W.bodies.length&&wreckage.joints)drawWrecks(e,b=>[b.sun,b.open])},
 glow(c,e){if(W.bodies.length&&wreckage.joints)drawPanes(e)},
 lit(c,e){if(holes.list.length)drawHoles(c,e);if(W.bodies.length||scars.n)drawScars(c,e,W.bodies)},
 reset(why){if(why==='round')return;if(keeps){keeps=false;for(const b of W.bodies)b.was=null;return}clear()},
 free(){clear();dropWreckage();L=null},
 hear:fireSounds,
 density:fireText,places:2,bounds:fireBounds,vars:fireVars,
});
// For the tests: what there is.
wreck.tell=()=>({bodies:W.bodies.length,lie:W.bodies.filter(b=>b.lies).length,wet:W.bodies.filter(b=>b.wet).length,fires:W.bodies.filter(b=>b.fire>.05).length,drawn:wreckage.drawn,triangles:wreckage.triangles|0,sets:wreckage.sets.length,tiles:wreckage.list?.length||0,scars:scars.n,crashes:W.crashes,shed:W.shed,said:W.said,puffs:burning.puffs.length,mass:Math.round(W.bodies.reduce((s,b)=>s+b.mass,0)),far:W.bodies.map(b=>Math.round(W.crash?len3(along(b.at,W.crash.p,-1)):0)).sort((a,b)=>a-b)});
wreck.spot=onWreck;wreck.clear=clear;

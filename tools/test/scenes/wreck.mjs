// Crashes, blows and broken parts over the planet, picture by picture, from behind (the lens of the flight) and from the side.
//   node tools/test/turn.mjs 200 node tools/test/fly.mjs tools/test/scenes/wreck.mjs out
//   ONLY=wall,ice VIEW=behind AT=.05,.3,1,3 ...   some scenes, one view, pictures at these seconds after the blow
//   CLOSE=3   and then the three greatest wrecks of the last view from near by, as they lie there
//   ONLY=scrape,wing,landing   what does not end the flight;  ONLY=ten   ten crashes in a row, and what is left of them;  ONLY=cost   what it takes
// Each flight goes once without a picture to find where it strikes (kept in out/dry.json), then again from a second before.
import fs from 'node:fs';import path from 'node:path';
const R=57.29578,list=(k,all)=>process.env[k]?process.env[k].split(','):all;
// rail: it is held to its speed and way until it strikes, for over flat ground the lift would catch it. on: the place on the ground, heading, how
// steeply down, m/s. side: the lens at the side, metres to the right of the way it comes, up, back, and its angle.
export const SCENES={
 wall:{say:'head-on into rock at 340 m/s',at:[-544,152.9,-2024,135,0],speed:340,held:1,keys:['KeyW'],side:[26,14,62,50]},
 ice:{say:'shallow onto ice at 200 m/s',rail:{on:[-2150,-1150],way:20,down:48,speed:200},side:[-38,9,30,62]},
 sea:{say:'into the sea at 200 m/s',rail:{on:[139502,-54932],way:0,down:50,speed:200},side:[-44,9,34,58]},
 lava:{say:'into the lake of lava',rail:{on:[-10800,6300],way:0,down:50,speed:185},side:[-34,12,40,58]},
 plain:{say:'shallow onto rock at 320 m/s',rail:{on:[500,1700],way:70,down:34,speed:320},side:[-44,10,20,64]},
};
const TIMES=[0,.05,.12,.22,.4,.7,1.1,1.7,2.4,3.1,3.5,4.1];
export const watch=`if(!T.__told){T.__told=[];const l=T.lost,p=l.push;l.push=function(...e){for(const x of e)T.__told.push({...x,t:T.clockNow});return p.apply(this,e)}}T.__told.length=0;`;
const frame='await new Promise(r=>requestAnimationFrame(r))';
// Flies there without a picture. Gives where it strikes, and where it was s seconds before.
export async function dry(f,at,speed,keys=[],{most=12,back=.9,until='crash',held=0}={}){
 await f.at(at,{speed,wait:.6});await f.keys(...keys);
 return f.run(watch+`T.F.blind=1;const was=__clock(1/60),end=T.clockNow+${most},way=[];let e=null;try{while(T.clockNow<end&&!e){for(let i=0;i<8&&!e;i++){const C=T.craft;if(${held?1:0}){const k=${speed||0}/(Math.hypot(...C.v)||1);C.v=C.v.map(x=>x*k)}way.push([T.clockNow,...C.p,C.yaw,C.pitch,Math.hypot(...C.v),...C.v]);A.flight.tick(__on(1000/60));e=T.__told.find(e=>e.type===${JSON.stringify(until)})}const C=T.craft;T.groundNow(C.p[0]+C.v[0]*.1,C.p[2]+C.v[2]*.1);${frame}}}finally{T.F.blind=0;__clock(was)}
  if(!e)return {none:1,p:T.craft.p,v:T.craft.v,agl:T.craft.agl,told:T.__told.map(e=>e.type+' '+(e.force??''))};
  const t=way.at(-1)[0],s=way.filter(w=>w[0]<=t-${back}).at(-1)||way[0],l=way.at(-2)||way.at(-1);return {p:e.p,n:e.n,v:l.slice(7),force:e.force,from:[s[1],s[2],s[3],s[4]*${R},s[5]*${R}],speed:s[6],told:T.__told.map(e=>e.type)}`)}
// On to t seconds after the blow in sixtieths, then the loop is held, so that the picture has the shutter and the streaks of a real one.
export const until=(f,t)=>f.run(`const L=T.of['ui/flight.js'].flight;if(window.__tick){L.tick=window.__tick;window.__tick=null}__clock(1/60);while(T.clockNow<T.__t0+${t}-1/120)${frame};window.__tick=L.tick;L.tick=()=>{};__clock(1e-7);${frame}`);
export const loose=f=>f.run(`if(window.__tick){T.of['ui/flight.js'].flight.tick=window.__tick;window.__tick=null}__clock(1/60)`);
async function crashes(f,names){
 const file=path.join(f.out,'dry.json'),known=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{},times=list('AT',TIMES).map(Number);
 for(const name of names){
  const s=SCENES[name],r=s.rail,key=JSON.stringify([s.at,s.speed,s.keys,s.held,r]);let e=known[name]?.key===key?known[name]:null;
  if(!e&&r){
   const a=r.way/R,b=-r.down/R,v=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)].map(x=>x*r.speed);
   await f.at([r.on[0],'+60',r.on[1],r.way,0],{speed:null,wait:1});const y=await f.run(`return T.surfaceAt(${r.on[0]},${r.on[1]})`);
   e={p:[r.on[0],y,r.on[1]],n:[0,1,0],v,force:-v[1],speed:r.speed,from:[r.on[0]-v[0]*.9,y-v[1]*.9,r.on[1]-v[2]*.9,r.way,-r.down]};
  }
  if(!e){e=await dry(f,s.at,s.speed,s.keys,s);if(e.none){console.log(name+' strikes nothing',JSON.stringify(e).slice(0,600));continue}}
  known[name]={key,...e};fs.writeFileSync(file,JSON.stringify(known));
  const l=Math.hypot(e.v[0],e.v[2])||1,d=[e.v[0]/l,e.v[2]/l],keys=s.keys||['KeyW'];console.log(name+': '+Math.hypot(...e.v).toFixed(0)+' m/s, '+e.force.toFixed(0)+' into the ground, at '+e.p.map(x=>x.toFixed(0))+', its slope '+e.n.map(x=>x.toFixed(2)));
  for(const view of list('VIEW',['behind','side'])){
   // The lens at the side: metres to the right of the way it comes, up, back, and its angle.
   const [right,up,back,deg]=s.side,eye=[e.p[0]+d[1]*right-d[0]*back,e.p[1]+up,e.p[2]-d[0]*right-d[1]*back];
   await f.cam(null);await f.clock(1/60);await f.keys(...keys);await f.at(e.from,{speed:null,wait:1.2});
   if(view==='side')await f.run(`const g=T.surfaceAt(${eye[0]},${eye[2]})+4;window.__cam={p:[${eye[0]},Math.max(${eye[1]},g),${eye[2]}],to:${JSON.stringify([e.p[0]+d[0]*8,e.p[1]+1,e.p[2]+d[1]*8])},deg:${deg}}`);
   await f.run(watch+`T.__t0=1e9`);await f.at(e.from,{speed:Math.min(e.speed,s.speed||999),wait:.05});
   if(r)await f.run(`const v=${JSON.stringify(e.v)},hold=()=>{const C=T.craft;if(C.down>0||T.__told.some(e=>e.type==='crash'))return;C.v=[...v];C.pitch=C.aimPitch=${-r.down/R};requestAnimationFrame(hold)};hold();return 1`);
   else if(s.held)await f.run(`const hold=()=>{const C=T.craft;if(C.down>0||T.__told.some(e=>e.type==='crash'))return;const k=${s.speed}/(Math.hypot(...C.v)||1);C.v=C.v.map(x=>x*k);requestAnimationFrame(hold)};hold();return 1`);
   // Before the blow: it comes nine tenths of a second after the start.
   const early=times.filter(t=>t<0);if(early.length){await f.run(`T.__t0=T.clockNow+.88`);for(const t of early){await until(f,t);await f.shot(name+'_'+view+'_'+t.toFixed(2),name+' '+view+' '+t.toFixed(2)+' s')}await loose(f)}
   const hit=await f.run(`const end=performance.now()+20000;let e;while(!(e=T.__told.find(e=>e.type==='crash'))&&performance.now()<end)${frame};if(e)T.__t0=e.t;return e?[e.force,e.v]:null`);
   if(!hit){console.log('  '+view+': no blow this time');continue}
   for(const t of times)if(t>=0){await until(f,t);await f.shot(name+'_'+view+'_'+t.toFixed(2),name+' '+view+' '+t.toFixed(2)+' s')}
   if(process.env.CLOSE&&view==='side')await close(f,name,+process.env.CLOSE);
   await loose(f);const w=await f.run(`return T.wreck?T.wreck.tell():null`);if(w)console.log('  '+view+' '+JSON.stringify(w));
  }
  await loose(f);await f.cam(null);await f.clock(0);await f.keys();await f.wrong();await f.sheet(4,640,'film_'+name);f.fresh();
 }
}
// The greatest wrecks from near by, two of a row: from the side of the light and against it.
async function close(f,name,n){
 await loose(f);await f.wait(5);
 for(let k=0;k<n;k++)for(const [side,what] of [[1,'with the light'],[-1,'against it']]){
  const s=await f.run(`const B=T.wreck.bodies.filter(b=>b.lies&&!b.wet).sort((a,b)=>b.mass-a.mass),b=B[${k}];if(!b)return 'none';const S=T.air.sunDir,l=Math.hypot(S[0],S[2]),r=3.4+3.2*b.size,x=b.at[0]+${side}*S[0]/l*r+S[2]/l*r*.6,z=b.at[2]+${side}*S[2]/l*r-S[0]/l*r*.6;window.__cam={p:[x,Math.max(b.at[1],T.surfaceAt(x,z))+1.1+.5*b.size,z],to:[b.at[0],b.at[1]+.1,b.at[2]],deg:52};return Math.round(b.mass)+' kg, '+b.parts.length+' pieces, size '+b.size.toFixed(1)`);
  if(s==='none')return;await f.wait(.35);await f.shot(name+'_near_'+k+(side>0?'a':'b'),name+' '+s+', '+what);
 }
 await f.cam(null);
}
// Pictures at these seconds after now, from behind and then from the side. start puts the craft there and lets it go.
async function roll(f,name,views,times,start,then){
 for(const [view,cam] of Object.entries(views)){
  if(!list('VIEW',Object.keys(views)).includes(view))continue;
  await f.cam(null);await f.clock(1/60);await f.run(watch);await start();if(cam)await f.cam(cam);await f.run('T.__t0=T.clockNow');let done=false;
  for(const t of times){await until(f,t);await f.shot(name+'_'+view+'_'+t.toFixed(2),name+' '+view+' '+t.toFixed(2)+' s');if(then)done=await then(t,done)}
  const w=await f.run(`const c=T.craft,n={};for(const e of T.__told)n[e.type]=(n[e.type]||0)+1;return {told:n,speed:Math.round(c.speed),agl:+c.agl.toFixed(1),lost:T.hurt.lost,engines:T.hurt.engines.map(x=>+x.toFixed(2)),...T.wreck?.tell()}`);console.log('  '+name+' '+view+' '+JSON.stringify(w));await loose(f);
 }
 await f.cam(null);await f.clock(0);await f.keys();await f.wrong();await f.sheet(4,640,'film_'+name);f.fresh();
}
// Along a wall at 90 m/s, a hand pressing it against the rock all the time.
// The lens at the side stands where the wall is not.
const scrape=f=>{const w=process.env.SCRAPE?JSON.parse(process.env.SCRAPE):WALL,s=w.turn==='KeyD'?-1:1;return roll(f,'scrape',{behind:null,side:[11*s,2.4,4,-2*s,0,-1.5,62]},[1.9,2,2.05,2.1,2.2,2.3,2.4,2.5,2.65,2.8,3,3.3],async()=>{await f.run(LETGO);await f.keys('KeyW');await f.at(w.at,{speed:null,wait:1.2});await f.at(w.at,{speed:90,wait:.02});await f.run(HOLD(w.turn))})};
export const WALL={at:[2405.5,269.7,3613.7,42.7],turn:'KeyA'};
// Whoever drives does not get faster than 90, and leans against the wall as long as it does not turn away.
const HOLD=key=>`clearInterval(window.__hand);window.__hand=setInterval(()=>{const c=T.craft,K=T.input.keys;K.clear();if(c.speed<90)K.add('KeyW');else K.add('KeyS');if(Math.sin(c.aimYaw-c.yaw)*${key==='KeyD'?1:-1}<.10)K.add('${key}')},8)`;
const LETGO='clearInterval(window.__hand);T.input.keys.clear()';
// The root of the greatest tree of steering pieces on the right: a wing, whatever it is called.
export const WING=`const P=T.craftKit.pieces,kids=P.map(()=>[]);P.forEach((p,i)=>{if(p.parent>=0)kids[p.parent].push(i)});const heavy=i=>P[i].mass+kids[i].reduce((a,k)=>a+heavy(k),0),wing=P.map((p,i)=>i).filter(i=>P[i].parent>=0&&P[i].system==='steer'&&P[P[i].parent].system!=='steer'&&P[i].at[0]>.2).sort((a,b)=>heavy(b)-heavy(a))[0];`;
export const CORES=`const Q=T.craftKit.pieces,cores=[0,1,2,3].map(e=>Q.map((p,i)=>i).filter(i=>Q[i].system==='engine'+e&&Q[i].kind==='engine').sort((a,b)=>Q[b].mass-Q[a].mass)[0]);`;
const flight=(f,at,speed,keys)=>async()=>{await f.run(LETGO);await f.at(at,{speed:null,wait:1});await f.keys(...keys);await f.at(at,{speed,wait:.02})};
// A bomb as heavy as a man takes a wing away at 150 m/s, 260 m over the ground.
const wing=f=>roll(f,'wing',{behind:null,side:[17,5,10,0,0,4,62]},[.6,.95,1,1.05,1.12,1.2,1.35,1.6,2.1,2.8,4.2,6.2],flight(f,[0,'+260',-6300,0],150,['KeyW']),async(t,done)=>{
 if(!done&&t>=.95){await f.run(WING+`T.knock({at:[...P[wing].at],v:[-40,-150,-60],mass:90,size:.35,heat:1100});T.hurt.parts[wing].loose=1;return wing`);return true}return done});
// Down on what two engines give, one on each side. LAND=[x,"+45",z,heading] is where it starts, else the most even way over rock there is.
const strip=f=>f.run(`const n=256,c=25,out=[];for(const [x0,z0] of [[-3200,-3200],[-3200,-9600],[3200,-3200],[-3200,3200]]){const h=T.mapOf(x0,z0,c,n).h,H=(x,z)=>h[Math.round((z-z0)/c)*n+Math.round((x-x0)/c)];
 for(let a=0;a<360;a+=15){const s=Math.sin(a/${R}),k=Math.cos(a/${R});for(let x=x0+150;x<x0+n*c-150;x+=100)for(let z=z0+150;z<z0+n*c-150;z+=100){const X=x+s*1100,Z=z+k*1100;if(X<x0+50||X>x0+n*c-50||Z<z0+50||Z>z0+n*c-50)continue;
  let w=0,was=H(x,z),ok=true;for(let d=25;d<=1100&&ok;d+=25){const g=H(x+s*d,z+k*d),q=H(x+s*d+k*25,z+k*d-s*25),p=H(x+s*d-k*25,z+k*d+s*25);w=Math.max(w,Math.abs(g-was)*(d>500?1.5:.7),Math.abs(q-p)*.5*(d>500?1.2:.4));was=g;if(g<2.5||w>12)ok=false}
  if(ok)out.push([w,x,z,a])}}}
 out.sort((p,q)=>p[0]-q[0]);for(const [w,x,z,a] of out.slice(0,4000)){const s=Math.sin(a/${R}),k=Math.cos(a/${R});let ok=true;for(let d=0;d<=1300&&ok;d+=50)if(T.lavaAt(x+s*d,z+k*d).melt>.02||T.surfaceAt(x+s*d,z+k*d)<T.seaTop(x+s*d,z+k*d)+1.5)ok=false;if(ok)return [x,'+45',z,a,+w.toFixed(1)]}return null`);
const landing=async f=>{const l=process.env.LAND?JSON.parse(process.env.LAND):await strip(f);if(!l){console.log('  nowhere to land');return}console.log('  down at '+l);return roll(f,'landing',{behind:null,side:[-15,3.4,-2,0,-.4,0,58]},[.6,1.2,2.5,4,6,8,10,12,13,14.5,17,20],async()=>{
 await flight(f,l,75,['KeyX'])();await f.run(CORES+`for(const e of [1,2]){T.knock({at:[...Q[cores[e]].at],v:[0,-60,-60],mass:12,size:.2});T.hurt.parts[cores[e]].loose=1}
  clearInterval(window.__hand);let s=0;window.__hand=setInterval(()=>{const c=T.craft,K=T.input.keys;K.clear();if(s===0&&c.speed<22)s=1;if(s===1&&c.v[0]*Math.sin(c.yaw)+c.v[2]*Math.cos(c.yaw)<3)s=2;if(s===2&&c.speed<2&&c.agl<T.shape.stand+.6)s=3;if(s<3)K.add('KeyX');if(s===1||s===0&&c.agl<9&&c.speed<45)K.add('KeyS')},8)`)})};
// Ten crashes, one after the other, with all that a flight goes through: what of it stays?
async function ten(f){
 await f.run(`const N=window.__made={};for(const k of ['Texture','Buffer','Framebuffer','VertexArray','Program','Query'])for(const [w,d] of [['create',1],['delete',-1]]){const o=gl[w+k].bind(gl);gl[w+k]=(...a)=>{if(d>0||a[0])N[k]=(N[k]||0)+d;return o(...a)}}`);
 const s=SCENES.wall,rows=[];await f.keys(...s.keys);
 for(let i=0;i<10;i++){
  const e=await dry(f,s.at,s.speed,s.keys,s);if(e.none){console.log('  no blow');break}
  const most=await f.run(`return T.wreck.tell()`);await f.skip(6,{settle:.4});
  rows.push(await f.run(`const w=T.wreck.tell();return {...w,far:undefined,blasts:T.winds.blasts.length,lost:T.hurt.lost,...__made,mb:+(performance.memory.usedJSHeapSize/1048576).toFixed(0)}`));console.log('  crash '+(i+1)+': '+e.force.toFixed(0)+' m/s, '+most.bodies+' wrecks; six seconds on '+JSON.stringify(rows.at(-1)));
 }
 await f.at(s.at,{wait:.5});console.log('  put back: '+JSON.stringify(await f.run(`return {...T.wreck.tell(),far:undefined,blasts:T.winds.blasts.length,...__made}`)));await f.wrong();
}
// What it takes on the card and of the processor: turn.mjs alone, W=2560 H=1600. The flight is held for the count, which shows one and the same
// moment again and again: once with all of it, once without the wrecks and their fire. Then the crash as it is flown: what the script takes, how even.
async function cost(f){
 await f.run("T.prefs.scale='1';T.gov.scale=1;T.F.res=1");await f.ev("(()=>{const s=document.createElement('style');s.textContent='#hold{visibility:hidden!important}';document.head.append(s)})()");
 for(const name of list('AT_COST',['plain'])){
  const s=SCENES[name],r=s.rail;let e=null;
  if(r){const a=r.way/R,b=-r.down/R,v=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)].map(x=>x*r.speed);await f.at([r.on[0],'+60',r.on[1],r.way,0],{speed:null,wait:.5});const y=await f.run(`return T.surfaceAt(${r.on[0]},${r.on[1]})`);e={v,speed:r.speed,from:[r.on[0]-v[0]*.9,y-v[1]*.9,r.on[1]-v[2]*.9,r.way,-r.down]}}
  else e=await dry(f,s.at,s.speed,s.keys,s);
  const fly=async()=>{await f.keys(...(s.keys||['KeyW']));await f.at(e.from,{speed:null,wait:.8});await f.run(watch);await f.at(e.from,{speed:e.speed,wait:.02});if(r)await f.run(`const v=${JSON.stringify(e.v)},hold=()=>{const C=T.craft;if(C.down>0||T.__told.some(e=>e.type==='crash'))return;C.v=[...v];C.pitch=C.aimPitch=${-r.down/R};requestAnimationFrame(hold)};hold();return 1`);
   await f.run(`const end=performance.now()+20000;while(!T.__told.some(e=>e.type==='crash')&&performance.now()<end)${frame};T.__t0=T.clockNow`)};
  for(const t of list('AT',['.35','1.6'])){
   await f.clock(1/60);await fly();await f.run(`while(T.clockNow<T.__t0+${t})${frame}`);await f.clock(0);await f.run('T.pause(true);T.F.stale=1e9');
   console.log(' '+name+' '+t+' s after the blow, all of it '+JSON.stringify(await f.run('return T.wreck.tell()')));const a=await f.cost(20);await f.shot('cost_'+name+'_'+t);await f.run('T.wreck.clear()');
   console.log(' without');const b=await f.cost(20),w=new Map(b.each),d=a.each.map(([k,v])=>[k,v-(w.get(k)||0)]).filter(x=>Math.abs(x[1])>.02);
   console.log('  by the wrecks and their fire '+(a.ms-b.ms).toFixed(2)+' ms of '+a.ms.toFixed(2)+': '+d.map(([k,v])=>k+' '+v.toFixed(2)).join(', '));await f.run('T.F.stale=60;T.pause(false)');
  }
  // As it is flown, the page choosing its own scale.
  await f.run("T.prefs.scale=0");await fly();await f.work(2.5);await fly();await f.pace(3);
 }
}
const OTHERS={scrape,wing,landing,ten,cost};
export default async f=>{
 const names=list('ONLY',[...Object.keys(SCENES),'scrape','wing','landing']);await crashes(f,names.filter(n=>SCENES[n]));
 for(const n of names)if(OTHERS[n]){console.log(n);await OTHERS[n](f);await f.run(LETGO)}
};

// The way to the hole and through the gas around it. PART says what, several with commas:
//   in      the way in as it is flown, from the Black Hole view with W held, clock and governor free. AT nobody else on the card it tells the time:
//           W=2560 H=1600 node tools/test/turn.mjs alone 110 node tools/test/fly.mjs tools/test/scenes/hole.mjs out
//           COST=16: instead of pictures the milliseconds of every program, mean of so many frames, on the way
//   film    the same way in even steps, a picture every EACH seconds (.5)
//   still   the places of the table, standing. ONLY=2,5 for some of them
//   through, along, over, below, inside     flights in the disk, a picture every .25 s
//   cost    milliseconds of every program at four places
//   again   in and out ten times: does the memory grow
//   swap    the first seconds after the still view, where the close sky takes over: a picture every EACH seconds (.06), N of them, KEY=1 with W held
//   held    on the way in a picture with W held and one standing at the same place, at the radii in AT: does motion cost detail
//   shock   the front of hot gas before the craft, at four places
//   blink   the old sky and the close one in the same moment, at the sights in AT (.04)
// The log of a way goes to way.json beside the pictures: seconds, r, h, sight, share of the close sky, rays, scale, ms on the card, refreshes a picture, frames a second, exposure.
import fs from 'node:fs';import path from 'node:path';
const PLACES=[[3.1,.92],[2.8,.12],[2.2,.12],[1.9,.45],[1.9,.04],[1.6,.12],[1.4,.03],[1.2,.12],[1,.12],[.8,.12]];
// One who wants to see the gas steers to a place over the disk that lies before the hole.
const pilot=(high,near)=>`(()=>{const T=A.flight.T,wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));let was=T.clockNow;window.__pilot=1;(function go(){if(!window.__pilot)return;requestAnimationFrame(go);const now=T.clockNow,dt=Math.min(.1,now-was),k=T.craft,a=T.abyss;was=now;
 if(!a.on||!a.S)return;T.hurt.shield=1;const p=a.S.p,r=Math.hypot(p[0],p[1]),goal=Math.max(${near},r*.55),f=Math.atan2(p[1],p[0]),d=[goal*Math.cos(f)-p[0],goal*Math.sin(f)-p[1],${high}*goal-p[2]],l=Math.hypot(...d),b=T.bearing(T.fromDisk(d.map(x=>x/l),k.p[0],k.p[2])),s=1.2*dt;
 k.aimYaw+=Math.max(-s,Math.min(s,wrap(b[0]-k.aimYaw)));k.aimPitch+=Math.max(-s,Math.min(s,b[1]-k.aimPitch))})()})()`;
const LOG=`(()=>{const T=A.flight.T,t0=T.clockNow;window.__log=[];window.__notes=[];let was='';clearInterval(window.__watch);window.__watch=setInterval(()=>{const a=T.abyss,g=T.gov,C=T.of['hole/close.js'].close,n=x=>+x.toFixed(3),t=n(T.clockNow-t0);if(g.note!==was){was=g.note;__notes.push([t,n(a.r),was])}__log.push([t,n(a.r),n(a.h),n(a.sight),n(C.mix),g.gas,g.scale,n(g.cost),g.every,Math.round(T.info().rate),n(C.gain),C.low?C.low.w:0])},100)})()`;
// As f.cost, but with the size of each picture and a word on the programs that have no name, and beside it what the governor measures for the whole frame.
const COSTS=n=>`(async()=>{const T=A.flight.T,gl=A.gl,e=gl.getExtension('EXT_disjoint_timer_query_webgl2'),names=new Map(Object.entries({...T.works.P,...T.F.P}).map(([k,p])=>[p,k])),own={},whole=T.gov.cost;for(const k of ['useProgram','beginQuery','endQuery','getQueryParameter','viewport'])own[k]=gl[k].bind(gl);
 const word=p=>{const s=gl.getAttachedShaders(p),t=s?.length?gl.getShaderSource(s.find(x=>gl.getShaderParameter(x,gl.SHADER_TYPE)===gl.FRAGMENT_SHADER)||s[0])||'':'';return 'page:'+(t.match(/uniform[^;]*;/g)||[]).slice(-3).join('').replace(/uniform|sampler2D|highp|vec\\d|float/g,'').slice(0,50)};
 const list=[];let open=null,size='';const shut=()=>{if(open){own.endQuery(e.TIME_ELAPSED_EXT);open[0]+=' '+size;list.push(open);open=null}};
 gl.beginQuery=()=>{};gl.endQuery=()=>{};gl.getQueryParameter=()=>false;T.gov.asked.length=0;gl.viewport=(a,b,c,d)=>{size=c+'x'+d;own.viewport(a,b,c,d)};
 gl.useProgram=p=>{shut();own.useProgram(p);if(p){if(!names.has(p))names.set(p,word(p));open=[names.get(p),gl.createQuery()];own.beginQuery(e.TIME_ELAPSED_EXT,open[1])}};
 const f0=T.F.frame;while(T.F.frame<f0+${n})await new Promise(r=>requestAnimationFrame(r));shut();const m=T.F.frame-f0;
 for(const k in own)delete gl[k];for(const q of T.gov.asked.splice(0))gl.deleteQuery(q);
 for(let i=0;i<300&&!list.every(q=>gl.getQueryParameter(q[1],gl.QUERY_RESULT_AVAILABLE));i++)await new Promise(r=>setTimeout(r,20));
 const sum={};let most=0;for(const [k,q] of list){const v=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;(sum[k]??=[0,0,0])[0]+=v/m;sum[k][1]++;sum[k][2]=Math.max(sum[k][2],v);gl.deleteQuery(q)}
 return 'whole frame '+whole.toFixed(2)+', sum '+Object.values(sum).reduce((a,b)=>a+b[0],0).toFixed(2)+': '+Object.entries(sum).sort((a,b)=>b[1][0]-a[1][0]).slice(0,34).map(([k,v])=>k+' '+v[0].toFixed(2)+(v[1]/m<.9?' ('+v[1]+'x, most '+v[2].toFixed(2)+')':'')).join(', ')})()`;
export default async f=>{
 const costs=async n=>console.log('  '+await f.ev(COSTS(n)));
 const parts=(process.env.PART||'still').split(','),each=+(process.env.EACH||.5),end=+(process.env.END||.7),secs=+(process.env.SECS||45);
 const start=async()=>{await f.run('T.restart(null,0,T.places.find(p=>p.name==="Black Hole"))');await f.wait(1.2)},put=o=>f.run(`T.abyssAt(${JSON.stringify(o)});T.sense(0)`);
 const last=()=>f.run('return JSON.stringify(__log.at(-1)||[0,9,0,0,0])').then(JSON.parse),pin=on=>f.run(`T.prefs.scale=${on?"'1'":"'0'"}`);
 const way=async(name,film)=>{
  await start();await f.shot(name+'_still');await f.ev(pilot(process.env.HIGH||.10,process.env.NEAR||.55));await f.ev(LOG);await f.keys('KeyW',...(process.env.BOOST?['ShiftLeft']:[]));
  for(let i=0,next=0;;i++){const s=await last();if(s[0]>secs||s[1]<end&&s[1]>0)break;if(s[0]>=next){next+=each;if(process.env.COST){console.log(` ${s[0].toFixed(1)} s, r ${s[1]}, sight ${s[3]}, gas ${s[5]}`);await costs(+process.env.COST)}else await f.shot(name+'_'+String(i).padStart(3,'0'),`${s[0].toFixed(1)} s  r ${s[1]}  sight ${s[3]}  mix ${s[4]}`)}else await f.sleep(film?5:15)}
  await f.keys();const L=JSON.parse(await f.run('window.__pilot=0;clearInterval(__watch);return JSON.stringify({log:__log,notes:__notes})'));fs.writeFileSync(path.join(f.out,name+'.json'),JSON.stringify(L));
  console.log(name+': seconds r h sight mix gas scale ms every fps gain rays');for(let k=0;k<L.log.length;k+=Math.max(1,Math.floor(L.log.length/36)))console.log(' '+L.log[k].join(' '));
  const c=L.log.filter(x=>x[4]>.5).map(x=>x[7]).sort((a,b)=>a-b);console.log(' card near the hole: middle '+c[c.length>>1]+' ms, 95 % '+c[Math.floor(.95*c.length)]+', most '+c.at(-1)+', notes '+JSON.stringify(L.notes));
 };
 for(const part of parts){
  if(part==='in')await way('in',false);
  if(part==='film'){await pin(true);await f.clock(1/+(process.env.HZ||30));await way('film',true);await f.clock(0);await pin(false)}
  // The still view is left and the close sky takes the place of the old one, four times slower than life: a picture every EACH seconds, N of them.
  if(part==='swap'){
   await pin(true);await f.clock(1/240);await f.run('T.restart(null,0,T.places.find(p=>p.name==="Black Hole"));window.__t0=T.clockNow');
   for(let i=0;i<+(process.env.N||40);i++){const s=JSON.parse(await f.run(`const C=T.of['hole/close.js'].close,a=T.abyss;return JSON.stringify([T.clockNow-__t0,a.r,a.sight,C.mix,C.gain,T.view.hold??0].map(x=>+x.toFixed(3)))`));await f.shot('swap_'+String(i).padStart(3,'0'),`${s[0]} s  r ${s[1]}  sight ${s[2]}  mix ${s[3]}  gain ${s[4]}  hold ${s[5]}`);console.log('  '+i+': '+s.join(' '));if(i===1&&process.env.KEY)await f.keys('KeyW');await f.wait(+(process.env.EACH||.06))}
   await f.keys();await f.clock(0);await pin(false);
  }
  if(part==='still'){await pin(true);for(const [i,[r,h]] of PLACES.entries()){if(process.env.ONLY&&!process.env.ONLY.split(',').includes(''+i))continue;await put({r,h,phi:1.2});await f.wait(1.6);await f.shot(`still_${i}`,`r ${r} h ${h}`)}await pin(false)}
  if(part==='cost')for(const [r,h] of [PLACES[1],PLACES[2],PLACES[5],PLACES[7]]){await pin(true);await put({r,h,phi:1.2});await f.wait(2);console.log('r '+r);await costs(50);await pin(false)}
  const flights={through:[{r:2.6,h:.09,phi:1.2,yaw:.5,pitch:-.32},.1],along:[{r:2.2,h:.02,phi:1.2,yaw:1.45,pitch:0},.02],over:[{r:2.4,h:.05,phi:2,yaw:-1.2,pitch:-.06},.05],below:[{r:2.2,h:-.07,phi:1.2,yaw:.6,pitch:.05},-.07],inside:[{r:1.5,h:.004,phi:1.2,yaw:1.2,pitch:0},.004]};
  if(flights[part]){await pin(true);await f.clock(1/30);await put(flights[part][0]);await f.wait(.8);await f.keys('KeyW');for(let i=0;i<+(process.env.N||10);i++){const s=JSON.parse(await f.run('const a=T.abyss;return JSON.stringify([a.r,a.h].map(x=>+x.toFixed(3)))'));await f.shot(part+'_'+String(i).padStart(2,'0'),part+' r '+s[0]+' h '+s[1]);await f.wait(.25)}await f.keys();await f.clock(0);await pin(false)}
  // The shock before the craft, as it hangs in the wind: from behind, from the side, from ahead. OLD: the same with its program from another copy.
  if(part==='shock')for(const [i,o] of [{r:1.6,h:.03,phi:1.2,yaw:.3,pitch:-.1},{r:1.6,h:.03,phi:1.2,yaw:-1.45,pitch:0},{r:1.15,h:.05,phi:1.2,yaw:.3,pitch:-.1},{r:2.2,h:.03,phi:1.2,yaw:1.5,pitch:0}].entries()){
   await pin(true);await put(o);await f.wait(1.1);const s=JSON.parse(await f.run('const a=T.abyss;return JSON.stringify([a.r,a.h,a.wind.speed,a.load.ram,a.gas.rho].map(x=>+x.toFixed(3)))'));
   await f.shot('shock_'+i,'r h, wind, pressure, density '+s.join(' '));await pin(false);
  }
  // The sight stands still while both kinds of maps are painted and the eye adapts. Then the gas stands still as well, and the craft hangs where it is.
  if(part==='blink')for(const at of (process.env.AT||'.04').split(',').map(Number)){
   await start();await f.clock(1/240);await f.run(`Object.defineProperty(T.abyss,'sight',{configurable:true,get:()=>${at},set(){}})`);
   for(let i=0;i<900&&!await f.run(`const G=T.of['hole/gas.js'].gas;return G.ready&&G.mix===G.front`);i++)await f.sleep(20);
   await f.run(`const C=T.of['hole/close.js'].close,q=T.s.time;C.paints=false;window.__mix=1;Object.defineProperty(C,'mix',{configurable:true,get:()=>__mix,set(){}});Object.defineProperty(T.s,'time',{configurable:true,get:()=>q,set(){}});
    const S=structuredClone(T.abyss.S),k=T.craft,v=T.view,keep=(o,n)=>Object.fromEntries(n.map(x=>[x,structuredClone(o[x])])),a=keep(k,['p','yaw','pitch','roll','bank','aimYaw','aimPitch','yawRate','twirl','steer']),b=keep(v,['yaw','pitch','roll','swing','back','drop','deep','off','free']);window.__hang=setInterval(()=>{Object.assign(T.abyss.S,structuredClone(S));Object.assign(k,structuredClone(a));Object.assign(v,structuredClone(b))},3)`);await f.clock(1/60);await f.sleep(3000);
   console.log('  exposure '+await f.run(`const C=T.of['hole/close.js'].close,G=T.of['hole/gas.js'].gas;return [C.gain,C.light,T.abyss.r,...G.sets.map(s=>T.s.time-s.at)].map(x=>x.toFixed(3)).join(' ')`));
   for(const mix of [0,1]){await f.run(`__mix=${mix}`);await f.sleep(1500);await f.shot('blink_'+at+'_'+(mix?'close':'old'),mix?'the close sky':'the old sky')}
   await f.run(`const C=T.of['hole/close.js'].close,q=T.s.time;clearInterval(__hang);delete C.mix;C.mix=1;C.paints=true;delete T.s.time;T.s.time=q;delete T.abyss.sight;T.abyss.sight=${at}`);await f.clock(0);
  }
  // Does motion cost detail: on the way in, W held, a picture at each radius of AT, and right after it one with place, sight and gas standing still.
  if(part==='held'){
   await pin(true);await start();await f.clock(1/+(process.env.HZ||60));await f.ev(pilot(process.env.HIGH||.10,process.env.NEAR||.55));await f.ev(LOG);await f.keys('KeyW',...(process.env.BOOST?['ShiftLeft']:[]));
   for(const r of (process.env.AT||'3,2.6,2.2,1.8,1.5,1.2').split(',').map(Number)){
    let s;for(let i=0;i<4000;i++){s=await last();if(s[1]<r&&s[1]>0||s[0]>secs)break;await f.sleep(10)}
    const v=await f.run('return T.info().speed??0');await f.shot('held_'+r+'_moves',`r ${s[1]}  W held  ${v}`);
    // The clock of the pictures as good as stands: nothing moves, and what is gathered over time has all the time it wants.
    await f.clock(1e-6);await f.sleep(1200);await f.shot('held_'+r+'_stands',`r ${s[1]}  standing`);await f.clock(1/+(process.env.HZ||60));
   }
   await f.keys();await f.run('window.__pilot=0;clearInterval(__watch)');await f.clock(0);await pin(false);
  }
  if(part==='again'){
   const count=()=>f.run('const m=performance.memory;return JSON.stringify([m?Math.round(m.usedJSHeapSize/1048576):0,window.__live?__live():0])');
   await f.run(`const gl=T.gl||A.gl,n={t:0};for(const [a,b] of [['createTexture','deleteTexture'],['createFramebuffer','deleteFramebuffer']]){const c=gl[a].bind(gl),d=gl[b].bind(gl);gl[a]=()=>{n.t++;return c()};gl[b]=x=>{if(x)n.t--;d(x)}}window.__live=()=>n.t`);
   for(let i=0;i<10;i++){await put({r:1.8,h:.1,phi:1.2});await f.wait(.7);await f.run('T.restart(null,0,T.places[2])');await f.wait(.5);if(i%3===0)console.log('  round '+i+': MB of script, textures and targets more than at first '+await count())}
  }
 }
};

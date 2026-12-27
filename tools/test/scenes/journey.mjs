// The journeys in the page's own loop.
//   node tools/test/turn.mjs 170 node tools/test/fly.mjs tools/test/scenes/journey.mjs [out]
// Without anything all of them are flown without drawing: 132 routes between the places, ten free starts and 21 ways to the sights and from them, each judged by lab/yardstick.mjs, held against
// the plan as Node makes it from the same question, and its last picture against the first of the still view.
//   PART=0/3        every third of them             ONLY="0_3 f2_0"   only these
//   ROWS=1          leaves the record there as well, <route>.rows, numbers of 8 bytes in the order of COLS
//   KEEP=1          writes what the planner was asked into .test/journey; `node tools/test/node/journey.mjs keep` packs it for the test without a page
//   DO=stick        somebody takes the controls, 20 times, five of them in a jump
//   DO=trouble      a wreck, dead engines, the page put aside, another goal on the way
//   DO=hand         pictures of the hand-over at both ends, and how much they differ
//   DO=film         a sheet of N pictures of each route in ONLY
//   DO=hop          back to the place just left, N pictures of each: ONLY="0:KeyW+KeyA:4", place, keys, seconds. SEAT=1 from the seat
//   DO=broken       what happens to a damaged craft: the menu and the sentence with one engine, a journey with two, and crafts that break up on the way
//   DO=sights       the five sights down on Nox: pictures at AT, seconds from the moment the autopilot lets go
//   DO=jump         the moments of the jump in AT, seconds from charge, warp, sail, drop, out; m0..1 a part of the sail
//   DO=cost         milliseconds on the card at those moments. With tools/test/turn.mjs alone 90, W=2560 H=1600
//   DO=auto         as a visitor flies: on the wall's clock, size and detail as the automatic wants them. How many pictures come late in each part of the way,
//                   and what the automatic does meanwhile; PICS=1 takes the arrival in pictures instead. W=2561 H=1440
import fs from 'node:fs';import path from 'node:path';
import {ROOT} from '../shared.mjs';import {journeys} from '../../../src/fly/journey.js';
import {judge,LIMIT,WHAT} from '../lab/yardstick.mjs';import {ROUTES,STARTS} from '../lab/starts.mjs';
const E=process.env,J=journeys(),COLS=['P',3,'N',3,'U',3,'o',3,'R',3,'S',3,'F',3,'fov','shift','agl','alt','on','hold','warp','time','lift','k','roll','side','up','speed','pace'],put=path.join(ROOT,'.test/journey');
const only=E.ONLY?E.ONLY.split(' '):null,AT=(E.AT||'c1 c2.4 w-.1 w.15 w.3 w.45 w.7 m.35 m.7 d-.1 d.1 d.2 d.3 d.4 d.6 o.3').split(' '),N=+(E.N||24);
// In the page. A row for every sixtieth of a second: the lens without its shaking, and the time the picture stands at, which lies between two steps.
const PAGE=`(()=>{const T=A.flight.T,rad=Math.PI/180,bytes=a=>{const u=new Uint8Array(new Float64Array(a).buffer);let b='';for(let i=0;i<u.length;i+=32768)b+=String.fromCharCode(...u.subarray(i,i+32768));return btoa(b)};
 const row=()=>{const q=T.F.stood,v=T.view,p=q.p,H=a=>T.toHome(a,p[0],p[2]),s=T.sway,on=T.trip.on,L=on?v.bare:v.axes;return [...T.spotAt(...p),...H(q.axes[2]),...H(q.axes[1]),...H(on?v.off:v.p.map((x,i)=>x-p[i])),...H(L[0]),...H(L[1]),...H(L[2]),v.wide,v.shift,p[1]<6e4?p[1]-T.surfaceAt(p[0],p[2]):p[1],p[1],on?1:0,v.hold,T.trip.warp,on&&T.trip.way?T.trip.shown:-1,on?T.question().lift:0,s.k,s.roll*s.k,s.side*s.k,s.up*s.k,T.craft.speed,T.pace(Math.max(0,p[1]),true)]};
 const J=window.JOURNEY={row,bytes,goals:[...T.places,...T.sights],
  // Without drawing, and with the page's own loop held still between my steps. On a busy machine the page would take every second step for two.
  async blind(f){T.F.blind=1;const g=T.gov,had=g.refresh,was=__clock(1e-7);let t=__real();const go=async(n=1)=>{for(let i=0;i<n;i++){g.every=1;g.refresh=1e-6;A.flight.tick(__on(1000/60));if(__real()-t>30){await new Promise(r=>requestAnimationFrame(r));t=__real()}}};try{return await f(go)}finally{T.F.blind=0;g.refresh=had;g.gaps.length=0;__clock(was)}},
  // Parked in the still view of a place, or in free flight.
  start(from,s){
   T.breakOff();T.resetHurt();T.view.seated=false;T.input.keys.clear();
   if(s?.abyss){T.abyssAt(s.abyss);T.sense(0)}
   else if(s){T.restart(null,0,{craft:[...s.p],heading:s.yaw*rad,tip:(s.pitch||0)*rad});const k=T.craft;if(s.above!==undefined)k.p[1]=T.surfaceAt(s.p[0],s.p[2])+s.above;k.twirl=k.roll=(s.roll||0)*rad;
    const F=T.nose(k.yaw,k.pitch,0),w=s.v||[0,0,0];k.v=[0,1,2].map(i=>F[0][i]*w[0]+F[1][i]*w[1]+F[2][i]*w[2]);k.speed=Math.hypot(...k.v);k.last={p:[...k.p],yaw:k.yaw,pitch:k.pitch,roll:k.roll};T.snapCamera()}
   else{const p=J.goals[from];T.restart(null,0,p);T.craft.p=[...(p.rest||p.craft)];T.craft.last.p=[...T.craft.p];T.craft.perch=p.hangs||p.over?[...T.craft.p]:null;if(p.lens){T.setFrame(p,1);T.view.holdTo=1;T.view.wait=0}}
  },
  // One journey, till a second after it.
  fly:(from,s,to)=>J.blind(async go=>{
   J.start(from,s);await go(s?.v||s?.abyss?3:50);const rows=[row()];if(!T.travel(to))return {why:T.gov.note};let n=0,after=0,q=null,kind='',marks={},late=0;
   while(after<60&&n<4200){await go();n++;rows.push(row());if(T.trip.on&&T.trip.way&&!q){q=T.question();q={start:q.start,goal:q.goal,world:q.world,maps:Object.keys(q.maps)};kind=T.trip.way.kind;marks=T.trip.marks;late=n/60}if(!T.trip.on)after++}
   return {b:bytes(rows.flat()),n:rows.length,q,kind,marks,late,time:T.trip.took,done:T.trip.done?.name,lost:T.hurt.lost}}),
  // In pieces: what is longer than some megabytes never comes out of the browser.
  map(k){const m=T.question().maps[k];return {x0:m.x0,z0:m.z0,cell:m.cell,n:m.n,size:m.h.byteLength}},
  piece(k,at){const u=new Uint8Array(T.question().maps[k].h.buffer,at),e=Math.min(u.length,1048576);let b='';for(let i=0;i<e;i+=32768)b+=String.fromCharCode(...u.subarray(i,Math.min(e,i+32768)));return btoa(b)},
  // Until it is thought out, and then to that part of the way, or of the jump.
  async to(go,to,part,jump){if(!T.travel(to))return T.gov.note||'refused';for(let i=0;i<900&&!T.trip.way;i++)await go();const m=T.trip.marks,t=jump&&m.warp!==undefined?m.warp+part*(m.drop-m.warp):part*T.trip.took;while(T.trip.on&&T.trip.time<t)await go();return ''},
  stick:(from,s,to,part,jump,key)=>J.blind(async go=>{
   J.start(from,s);await go(s?.v||s?.abyss?3:50);const why=await J.to(go,to,part,jump);if(why)return {why};const rows=[row()],at=T.trip.time,phase=T.trip.phase;T.input.keys.add(key);
   for(let n=0;n<360;n++){await go();if(n===20)T.input.keys.clear();rows.push(row())}return {b:bytes(rows.flat()),n:rows.length,at,phase,gone:T.abyss.gone,lost:T.hurt.lost}}),
  trouble:(name,from,to)=>J.blind(async go=>{
   J.start(from);await go(50);const hit=()=>{for(const i of [0,3])for(let n=0;n<14&&T.hurt.engines[i]>.05;n++)T.knock({at:[...T.mouths.at[i]],v:[0,0,260],mass:900,heat:900,size:.5})},P=T.trip,see=[];let goal=to,why='';
   if(name==='wreck'){hit();await go(60);see.push('engines '+T.hurt.engines.map(x=>x.toFixed(1)).join(' ')+' lost '+T.hurt.lost);why=await J.to(go,to,0)}
   if(name==='hit on the way'){why=await J.to(go,to,.3);hit();see.push('engines '+T.hurt.engines.map(x=>x.toFixed(1)).join(' '))}
   if(name==='hit in the jump'){why=await J.to(go,to,.5,true);hit();see.push('engines '+T.hurt.engines.map(x=>x.toFixed(1)).join(' '))}
   if(name==='put aside'){T.travel(to);const still=async()=>{const t=P.time,p=[...T.craft.p];T.pause(true);await go(90);await new Promise(r=>setTimeout(r,700));const d=Math.hypot(...p.map((x,i)=>x-T.craft.p[i]));T.pause(false);see.push('moved '+d.toFixed(1)+' m, '+(P.time-t).toFixed(2)+' s')};await go(2);await still();await go(400);await still();await J.to(go,to,.5,true).catch(()=>0);await still()}
   if(name==='long frames'){T.travel(to);for(let i=0;i<900&&P.on;i++){A.flight.tick(__on(180));await new Promise(r=>requestAnimationFrame(r))}}
   const other=(from+to+1)%12;
   if(name==='another goal'){why=await J.to(go,to,.25);T.travel(goal=other);see.push('to '+J.goals[other].name)}
   if(name==='another goal in the jump'){why=await J.to(go,to,.5,true);T.travel(goal=other);see.push('to '+T.places[other].name)}
   if(name==='cut off'){why=await J.to(go,to,.5,true);T.restart(null,0,T.places[goal]);see.push('put to '+T.places[goal].name);await go(60);see.push('jump '+T.jump.stage+' warp '+P.warp.toFixed(3))}
   let n=0;while(P.on&&n<5400){await go();n++}await go(30);const g=J.goals[goal],w=T.endOf(g,P.due===g),A_=T.spotAt(...T.craft.p),B=T.spotAt(...w);
   return {why,see,secs:n/60,on:P.on,far:Math.hypot(...A_.map((x,i)=>x-B[i])),speed:T.craft.speed,stage:T.jump.stage,note:T.gov.note}}),
  // How much two pictures differ, of 255: in the mean, and the most over squares of 16.
  async differ(a,b){const I=[];for(const s of [a,b])I.push(await createImageBitmap(await (await fetch('data:image/jpeg;base64,'+s)).blob()));const w=I[0].width,h=I[0].height,D=I.map(i=>{const x=new OffscreenCanvas(w,h).getContext('2d');x.drawImage(i,0,0);return x.getImageData(0,0,w,h).data});
   let all=0,most=0;for(let y=0;y+16<=h;y+=16)for(let x=0;x+16<=w;x+=16){let s=0;for(let j=0;j<16;j++)for(let i=0;i<16;i++){const o=4*((y+j)*w+x+i);for(let c=0;c<3;c++)s+=D[0][o+c]-D[1][o+c]}s=Math.abs(s/768);all+=s;most=Math.max(most,s)}let raw=0;for(let i=0;i<D[0].length;i+=4)raw+=Math.abs(D[0][i]-D[1][i])+Math.abs(D[0][i+1]-D[1][i+1])+Math.abs(D[0][i+2]-D[1][i+2]);return [raw/3/w/h,all/((w>>4)*(h>>4)),most]},
  // A picture is on the glass two refreshes after it was drawn.
  shown(f){let n=3;const go=()=>n--?requestAnimationFrame(go):f();go()},
  // On to that second of the journey, drawing on the way. The last picture stays.
  until:(t,held=true)=>new Promise(r=>{const go=()=>{if(!T.trip.on||T.trip.time>=t-1e-3){__clock(1e-7);if(held)T.F.blind=1;J.shown(()=>r(T.trip.on?T.trip.time:-1))}else requestAnimationFrame(go)};T.F.blind=0;T.F.jump=false;__clock(1/60);go()}),
  // So many seconds on, sixty pictures each, however long the page takes for them.
  play:s=>new Promise(r=>{const n=T.F.frame+Math.round(60*s),go=()=>{if(T.F.frame>=n){__clock(1e-7);T.F.blind=1;J.shown(r)}else requestAnimationFrame(go)};T.F.blind=0;__clock(1/60);requestAnimationFrame(go)}),
  // Just one picture more.
  next:()=>new Promise(r=>{const n=T.F.frame,go=()=>{if(T.F.frame>n){__clock(1e-7);T.F.blind=1;J.shown(r)}else requestAnimationFrame(go)};T.F.blind=0;__clock(1/60);requestAnimationFrame(go)}),
  on(){T.F.blind=0;T.F.jump=false;__clock(1/60)},
  // Every picture as it comes: milliseconds since the last one, and what the automatic makes of it.
  watch(){const L=J.log=[],g=T.gov;let last=0,n=T.F.frame;const go=()=>{if(J.log!==L)return;if(T.F.frame!==n){n=T.F.frame;const t=__real();if(last)L.push([t-last,T.trip.on?T.trip.phase||'start':'',g.scale,T.detail?.auto??0,g.cost,T.craft.p[1]]);last=t}requestAnimationFrame(go)};requestAnimationFrame(go)},
 };
})()`;
const take=(b,n)=>{const d=new Float64Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)),w=d.length/n,T={n,h:1/60};let c=0;
 for(let i=0;i<COLS.length;i++){const k=COLS[i];if(COLS[i+1]===3){const o=c;T[k]=Array.from({length:n},(_,j)=>[d[j*w+o],d[j*w+o+1],d[j*w+o+2]]);c+=3;i++}else{const o=c;T[k]=Array.from({length:n},(_,j)=>d[j*w+o]);c++}}return T};
const len=a=>Math.hypot(...a),less=(a,b)=>a.map((x,i)=>x-b[i]),turn=(a,b)=>Math.max(...a.map((u,i)=>{const v=b[i];return Math.asin(Math.min(1,len([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]])))}))*180/Math.PI;
// Where the craft stands in the picture, from -1 to 1 both ways. Behind the lens it is far outside.
const spot=(T,i)=>{const c=T.o[i].map(v=>-v),k=a=>c[0]*a[i][0]+c[1]*a[i][1]+c[2]*a[i][2],z=k(T.F),t=Math.tan(T.fov[i]*Math.PI/360);return z>0?[k(T.R)/z/t*9/16,k(T.S)/z/t+T.shift[i]]:[9,9]};
const ask=(f,x)=>f.ev(`(async()=>JSON.stringify(await JOURNEY.${x}))()`).then(s=>JSON.parse(s)),from=r=>{const [a,b]=r.split('_');return a[0]==='f'?[0,JSON.stringify(STARTS[+a.slice(1)]),+b]:[+a,'null',+b]};
const luck=seed=>()=>(seed=(seed*16807)%2147483647)/2147483647;

async function flights(f){
 const [p,of]=(E.PART||'0/1').split('/').map(Number),all=only||ROUTES.filter((_,i)=>i%of===p),maps={},seen=[];let bad=0;
 for(const r of all){
  const [a,s,b]=from(r),R=await ask(f,`fly(${a},${s},${b})`);
  if(!R.b||!R.q){bad++;console.log(r,'BAD no flight',R.why||'');continue}
  const T=take(Buffer.from(R.b,'base64'),R.n),own=k=>/^(here|wide)$/.test(k);for(const k of R.q.maps)if(!maps[k]||own(k)){const m=await ask(f,`map(${JSON.stringify(k)})`),u=Buffer.alloc(m.size);for(let i=0;i<m.size;i+=1048576)Buffer.from(await ask(f,`piece(${JSON.stringify(k)},${i})`),'base64').copy(u,i);maps[k]={...m,h:new Float32Array(u.buffer,u.byteOffset,m.size/4)}}
  const W=J.worldOf({...R.q.world,maps:R.q.maps.map(k=>maps[k]).sort((x,y)=>x.cell-y.cell)}),plan=J.plan(R.q.start,R.q.goal,W),V=judge(T,W,J.upward,{free:s!=='null',marks:R.marks.warp===undefined?{}:Object.fromEntries(Object.entries(R.marks).map(([k,v])=>[k,v+R.late]))});
  // Beside the plan as Node makes it. The first moments still carry what was before, near the ground the real ground decides.
  let off=0,turned=0;for(let i=0;i<T.n;i++){const t=T.time[i];if(t<1.6||T.lift[i]>.01)continue;const u=Math.min(plan.time,t),q=plan.at(u),l=plan.view(u);off=Math.max(off,len(less(q.P,T.P[i])));turned=Math.max(turned,turn(l.axes,[T.R[i],T.S[i],T.F[i]]))}
  // The last picture of the journey and the first after it: that of the still view, or of free flight that goes on just like that.
  let e=T.n-1;while(e>0&&!T.on[e-1])e--;const x=e-1,y=e,step={craft:len(less(less(T.P[x],T.P[x-1]),less(T.P[y],T.P[x]))),nose:turn([T.N[x],T.U[x]],[T.N[y],T.U[y]]),lens:len(less(T.o[x],T.o[y])),view:turn([T.R[x],T.S[x],T.F[x]],[T.R[y],T.S[y],T.F[y]]),fov:Math.abs(T.fov[x]-T.fov[y]),shift:Math.abs(T.shift[x]-T.shift[y]),sway:Math.max(...['k','roll','side','up'].map(k=>Math.abs(T[k][x]-T[k][y])))};
  const wrong=[...V.bad.map(k=>k+' '+V[k].toFixed(2)+' (most '+LIMIT[k]+')'),...(off>1&&off>1e-9*len(T.P[0])?['off the plan '+off.toFixed(2)+' m']:[]),...(step.craft>.2||step.lens>.2||step.nose>.05||step.view>.05||step.fov>.02||step.sway>.002?['step at the end '+JSON.stringify(step,(k,v)=>typeof v==='number'?+v.toPrecision(2):v)]:[]),...(R.done?[]:['did not arrive']),...(R.lost?['lost '+R.lost+' pieces']:[])];
  if(wrong.length)bad++;seen.push({r,V,off,turned,step});
  console.log(r.padEnd(6)+(wrong.length?'BAD  ':'ok   ')+(R.kind||'').padEnd(6)+R.time.toFixed(1)+' s, plan after '+R.late.toFixed(2)+' s, '+off.toFixed(2)+' m and '+turned.toFixed(3)+' deg off it, end '+step.nose.toFixed(4)+' '+step.view.toFixed(4)+' deg'+(wrong.length?'  '+wrong.join('; '):''));
  if(E.ROWS){fs.mkdirSync(put,{recursive:true});fs.writeFileSync(path.join(put,r+'.rows'),Buffer.from(R.b,'base64'))}
  if(E.KEEP){const name=k=>own(k)?r+' '+k:k;fs.mkdirSync(put,{recursive:true});fs.writeFileSync(path.join(put,r+'.json'),JSON.stringify({start:R.q.start,goal:R.q.goal,world:R.q.world,maps:R.q.maps.map(name)}));for(const k of R.q.maps){const m=maps[k];fs.writeFileSync(path.join(put,name(k)+'.map'),Buffer.from(m.h.buffer));fs.writeFileSync(path.join(put,name(k)+'.mapinfo'),JSON.stringify({x0:m.x0,z0:m.z0,cell:m.cell,n:m.n}))}}
 }
 if(!seen.length)return;
 const most=(k,g)=>{const x=[...seen].sort((a,b)=>g(b)-g(a))[0];return k+' '+g(x).toPrecision(3)+' ('+x.r+')'};
 console.log(seen.length+' journeys, '+bad+' BAD. Most: '+[most('m off the plan',x=>x.off),most('deg the lens off it',x=>x.turned),most('m the craft jumps at the end',x=>x.step.craft),most('deg nose',x=>x.step.nose),most('deg lens',x=>x.step.view),most('m lens',x=>x.step.lens),most('fov',x=>x.step.fov),most('sway',x=>x.step.sway)].join(', '));
 console.log('Limits: '+Object.keys(LIMIT).map(k=>{const v=seen.map(x=>x.V[k]);return WHAT[k]+' '+(k==='low'||k==='nox'?Math.min(...v):Math.max(...v)).toFixed(2)+' of '+LIMIT[k]}).join('; '));
}
// A key alone swings the wings with 117 deg/s in free flight and the lens with 32. On top comes what the journey still had in hand.
const HAND=[180,95];
async function stick(f){
 const rnd=luck(+(E.SEED||7)),list=only||Array.from({length:20},()=>ROUTES[rnd()*ROUTES.length|0]),keys=['KeyW','KeyS','KeyA','KeyD','Space','ShiftLeft'];let bad=0;
 for(const [i,r] of list.entries()){
  const [a,s,b]=from(r),jump=i%4===1,part=.04+.92*rnd(),key=keys[rnd()*keys.length|0],R=await ask(f,`stick(${a},${s},${b},${part},${jump},'${key}')`);if(!R.b){console.log(r,'refused',R.why);continue}
  const T=take(Buffer.from(R.b,'base64'),R.n);let e=0;while(e<T.n&&T.on[e])e++;let out=0,spin=0,look=0;
  for(let n=1;n<T.n;n++){const c=spot(T,n);if(Math.abs(c[0])>1||Math.abs(c[1])>1)out++;spin=Math.max(spin,60*turn([T.N[n-1],T.U[n-1]],[T.N[n],T.U[n]]));look=Math.max(look,60*turn([T.R[n-1],T.S[n-1],T.F[n-1]],[T.R[n],T.S[n],T.F[n]]))}
  const n=Math.min(T.n-1,e+60),over=T.speed[n]/T.pace[n],wrong=[...(e>=T.n?['never let go']:[]),...(over>1.02?['a second later '+T.speed[n].toFixed(0)+' m/s where '+T.pace[n].toFixed(0)+' is the most']:[]),...(out?[out+' pictures without the craft']:[]),...(spin>HAND[0]?['nose turns '+spin.toFixed(0)+' deg/s']:[]),...(look>HAND[1]?['lens turns '+look.toFixed(0)+' deg/s']:[]),...(R.gone?['through the horizon']:[]),...(R.lost?['lost '+R.lost]:[])];
  if(wrong.length)bad++;console.log(r.padEnd(6)+(wrong.length?'BAD ':'ok  ')+key.padEnd(9)+' at '+R.at.toFixed(1)+' s, '+(R.phase||'no plan yet').padEnd(6)+' free after '+(e/60).toFixed(2)+' s, then '+T.speed[n].toPrecision(3)+' m/s of '+T.pace[n].toPrecision(3)+', nose '+spin.toFixed(0)+', lens '+look.toFixed(0)+' deg/s'+(wrong.length?'  '+wrong.join('; '):''));
 }
 console.log(list.length+' times, '+bad+' BAD');
}
async function trouble(f){
 let bad=0;const list=[['wreck',3,0],['wreck',0,5],['wreck',6,1],['hit on the way',0,3],['hit on the way',10,4],['hit in the jump',4,10],['put aside',0,3],['put aside',4,10],['long frames',3,0],['another goal',0,6],['another goal',3,2],['another goal in the jump',4,10],['another goal in the jump',5,0],['cut off',4,10],['cut off',0,6],['wreck',3,12],['hit on the way',0,14],['put aside',0,16],['another goal',13,2]];
 for(const [name,a,b] of list){const R=await ask(f,`trouble('${name}',${a},${b})`),wrong=[...(R.on?['still under way after '+R.secs.toFixed(0)+' s']:[]),...(R.far>40&&!R.why?['ends '+R.far.toPrecision(3)+' m from its goal']:[]),...(R.stage?['the jump is still there']:[])];if(wrong.length)bad++;
  console.log((wrong.length?'BAD ':'ok  ')+name+' '+a+' > '+b+': '+[...R.see,R.why||'there after '+R.secs.toFixed(1)+' s more, '+R.far.toFixed(1)+' m off, '+R.speed.toFixed(1)+' m/s'].join(', ')+(wrong.length?'  '+wrong.join('; '):''))}
 console.log(list.length+' times, '+bad+' BAD');
}
// Drawn. Parked, asked, thought out.
async function off(f,r){const [a,s,b]=from(r);await f.clock(1/60);await f.run(`JOURNEY.start(${a},${s})`);await f.wait(s==='null'?.8:.1);await f.run(`T.travel(${b})`);for(let i=0;i<200;i++){const m=JSON.parse(await f.T('JSON.stringify(T.trip.way?{...T.trip.marks,took:T.trip.took,kind:T.trip.way.kind}:null)'));if(m)return m;await f.wait(.02)}return null}
const to=async(f,t)=>{const now=await f.T('T.trip.on?T.trip.time:-1');if(now<0)return -1;if(t-now>1.4){await f.run('JOURNEY.on()');await f.skip(t-now-.7,{settle:.02})}return f.ev(`JOURNEY.until(${t})`)};
const b64=p=>fs.readFileSync(p).toString('base64'),moment=(m,k)=>{const x=+k.slice(1);return k[0]==='m'?m.sail+x*(m.drop-m.sail):{c:m.charge,w:m.warp,s:m.sail,d:m.drop,o:m.out}[k[0]]+x};
async function hand(f){
 for(const r of only||['0_1','1_0','3_0','6_0','8_4','4_8','0_3','10_2']){
  const [a,,b]=from(r),pics=[];await f.clock(1/60);await f.run(`JOURNEY.start(${a},null)`);await f.wait(2);const shot=async(n,l)=>{await f.sleep(60);pics.push(b64(await f.shot(r+'_'+n,r+' '+l)))};
  // At the start: two pictures of the still view, and the first two of the journey.
  await f.ev('JOURNEY.next()');await shot('0','still view');await f.ev('JOURNEY.next()');await shot('1','still view');await f.run(`T.travel(${b})`);await f.ev('JOURNEY.next()');await shot('2','first of the journey');await f.ev('JOURNEY.next()');await shot('3','second');
  await f.run('JOURNEY.on()');let m=null;for(let i=0;i<200&&!m;i++){await f.wait(.02);m=JSON.parse(await f.T('JSON.stringify(T.trip.way?{took:T.trip.took}:null)'))}
  // At the end: the last two of the journey, and the first two of the still view.
  await to(f,m.took-2/60-.004);await shot('4','last but one');await f.ev('JOURNEY.next()');const on=[await f.T('T.trip.on')];await shot('5','last');for(let i=0;i<3&&on[on.length-1];i++){await f.ev('JOURNEY.next()');on.push(await f.T('T.trip.on'))}await shot('6','still view');await f.ev('JOURNEY.next()');await shot('7','still view');
  const d=[];for(const [x,y] of [[0,1],[1,2],[2,3],[4,5],[5,6],[6,7]])d.push((await ask(f,`differ('${pics[x]}','${pics[y]}')`)).map(v=>v.toFixed(2)).join(' '));
  console.log(r.padEnd(6)+'each pixel, squares of 16 in the mean, the worst square, of 255, '+(on.length-1)+' pictures from the last to the still view. Start: still to still '+d[0]+' | still to journey '+d[1]+' | on the journey '+d[2]+'. End: on the journey '+d[3]+' | journey to still '+d[4]+' | still to still '+d[5]);
 }
}
async function film(f){
 for(const r of only||['0_3','3_0','0_1','2_10','5_9','6_0','f0_1']){
  f.fresh();const m=await off(f,r);if(!m){console.log(r,'no plan');continue}console.log(r,JSON.stringify(m,(k,v)=>typeof v==='number'?+v.toFixed(1):v));
  for(let i=0;i<=N;i++){const t=await to(f,Math.max(.3,Math.min(m.took-.02,m.took*i/N))),s=JSON.parse(await f.T('JSON.stringify([T.trip.phase,T.craft.speed,T.craft.p[1],T.craft.agl])'));await f.sleep(60);await f.shot(r+'_'+String(i).padStart(2,'0'),r+' '+t.toFixed(1)+' s '+s[0]+' '+(s[1]>1e4?(s[1]/1e3).toFixed(0)+' km/s':s[1].toFixed(0)+' m/s')+' '+(s[2]>1e4?(s[2]/1e3).toFixed(0)+' km':s[3].toFixed(0)+' m'))}
  await f.run('JOURNEY.on()');await f.wait(1.5);await f.shot(r+'_z',r+' a second later');await f.wrong();await f.sheet(+(E.COLS||5),520,r);
 }
 f.fresh();
}
async function hop(f){
 for(const r of only||['0:KeyW+KeyA+ShiftLeft:4','0:KeyW+KeyD:2','0:KeyW+Space:6','1:KeyW:3']){
  const [a,k,s,b=a]=r.split(':'),name=r.replace(/\W/g,'_');f.fresh();await f.clock(1/60);await f.run(`JOURNEY.start(${a},null)`);await f.wait(.8);if(E.SEAT)await f.run('T.view.seated=true');await f.keys(...k.split('+'));await f.wait(+s);await f.keys();await f.wait(.1);
  const from=JSON.parse(await f.T(`JSON.stringify([T.gapTo(T.endOf(JOURNEY.goals[${b}],true)),T.craft.speed,T.craft.agl])`));await f.shot(name+'_a',r+' '+from[0].toFixed(0)+' m away, '+from[1].toFixed(0)+' m/s, '+from[2].toFixed(0)+' m up');
  await f.run(`T.travel(${b})`);let m=null;for(let i=0;i<200&&!m;i++){await f.wait(.02);m=JSON.parse(await f.T('JSON.stringify(T.trip.way?{took:T.trip.took,kind:T.trip.way.kind,free:T.trip.way.free}:null)'))}
  if(!m){console.log(r,'no plan',await f.T('T.gov.note'));continue}console.log(r,JSON.stringify(from.map(Math.round)),JSON.stringify(m));
  for(let i=1;i<=N;i++){const t=await to(f,Math.max(.3,Math.min(m.took-.02,m.took*i/N))),s=JSON.parse(await f.T('JSON.stringify([T.trip.phase,T.craft.speed,T.craft.agl])'));await f.sleep(60);await f.shot(name+'_'+String(i).padStart(2,'0'),t.toFixed(1)+' s '+s[0]+' '+s[1].toFixed(0)+' m/s '+s[2].toFixed(0)+' m up')}
  await f.run('JOURNEY.on()');await f.wait(1.5);await f.shot(name+'_z','a second later');await f.wrong();await f.sheet(+(E.COLS||5),520,name);
 }
 f.fresh();
}
async function broken(f){
 const said=()=>f.T('T.gov.note'),state=async()=>{const s=JSON.parse(await f.T('JSON.stringify([T.trip.on,T.trip.phase,T.craft.speed,T.craft.agl,T.tale.stage,T.craft.down,T.hurt.lost,Math.hypot(...T.view.p.map((x,i)=>x-T.craft.p[i]))])'));return (s[0]?'journey '+s[1]:s[4]+(s[5]>0?' down '+s[5].toFixed(1):''))+' '+s[2].toFixed(0)+' m/s '+s[3].toFixed(0)+' m up, '+s[6]+' lost, lens '+s[7].toFixed(0)};
 const hit=l=>f.run(`for(const i of ${JSON.stringify(l)})for(let n=0;n<14&&T.hurt.engines[i]>.05;n++)T.knock({at:[...T.mouths.at[i]],v:[0,0,260],mass:900,heat:900,size:.5})`),park=async a=>{await f.clock(1/60);await f.run(`JOURNEY.start(${a},null)`);await f.wait(.8)};
 // Which parts of it: menu, lean, and the routes on which it breaks, with the part of the way.
 const all=(E.ONLY||'menu lean 0_12:.3 0_3:.75 4_10:.5').split(' ');
 for(const x of all){
  if(x==='menu'){await park(0);await f.hud(true);await hit([0,1,3]);await f.wait(1);await f.run('T.hurt.engines=[0,0,1,0]');await f.run('T.travel(3)');await f.wait(.6);console.log('with one engine to a far place:',await said());await f.shot('menu_0','one engine, asked for a far place');await f.run('T.pause(true);T.drawLists?.()');await f.sleep(700);await f.shot('menu_1','the menu then');await f.run('T.pause(false)');await f.hud(false);continue}
  if(x==='lean'){const m=await off(f,'0_3');console.log('whole',m.took.toFixed(1));await f.run('T.breakOff()');await park(0);await hit([1,3]);await f.wait(.6);await f.run('T.travel(3)');let q=null;for(let i=0;i<200&&!q;i++){await f.wait(.02);q=JSON.parse(await f.T('JSON.stringify(T.trip.way?{took:T.trip.took}:null)'))}if(!q){console.log('no plan',await said());continue}console.log('two engines of one side',q.took.toFixed(1));
   for(const k of [.1,.2,.3,.45,.6,.75,.9]){const t=await to(f,k*q.took);await f.sleep(60);await f.shot('lean_'+k,'two engines, '+t.toFixed(1)+' s '+await state())}await f.run('JOURNEY.on();T.breakOff()');continue}
  const [r,part,how]=x.split(':'),n=r+(how||''),m=await off(f,r);if(!m){console.log(r,'no plan');continue}await to(f,part*m.took);await f.hud(true);await f.shot(n+'_0',r+' '+(part*m.took).toFixed(1)+' of '+m.took.toFixed(1)+' s '+await state());
  // The frame, or a wing with its engine.
  await f.run(how==='wing'?"const i=T.craftKit.pieces.findIndex(q=>q.name==='left upper wing spar'),q=T.craftKit.pieces[i];T.hurt.parts[i].loose=.999;T.knock({at:[...q.at],v:[0,0,-90],mass:900,size:.6})":"T.knock({at:[0,0,0],v:[0,0,-90],mass:900,size:2});T.hurt.parts[T.craftKit.pieces.findIndex(q=>q.kind==='keel')].loose=1");
  let was=0;for(const [i,t] of (how==='wing'?[.017,.05,.1,.2,.4,.8,1.6,3]:[.05,.25,.6,1,1.7,2.5,3.2,5,8]).entries()){await f.ev('JOURNEY.play('+(t-was)+')');was=t;await f.shot(n+'_'+(i+1),'+'+t+' s '+await state())}
  console.log(r,await state(),'|',await said());await f.hud(false);await f.run('JOURNEY.on();T.breakOff();T.resetHurt()');
 }
 await f.sheet(+(E.COLS||5),520,'broken');
}
async function sights(f){
 for(const r of only||['0_12','0_13','0_14','0_15','0_16']){
  const m=await off(f,r);if(!m){console.log(r,'no plan');continue}console.log(r,'took '+m.took.toFixed(1)+' s');
  for(const [i,x] of (E.AT||(r.endsWith('_14')?'-3 -.5 5 14 24 32':'-3 -.5 5 14')).split(' ').map(Number).entries()){
   if(x<0)await to(f,m.took+x);else{const d=await f.T('T.trip.on?T.trip.took-T.trip.time:0')+x-(i&&f.there||0);await f.run('JOURNEY.on()');if(d>1.5)await f.skip(d-1,{settle:1});else await f.wait(Math.max(.05,d));f.there=x}
   const s=JSON.parse(await f.T('JSON.stringify([T.craft.speed,T.craft.agl])'));await f.sleep(60);await f.shot(r+'_'+i,r+' '+(x<0?x:'+'+x)+' s '+s[0].toFixed(0)+' m/s '+s[1].toFixed(0)+' m up');
  }
  f.there=0;await f.run('JOURNEY.on()');await f.wrong();
 }
 await f.sheet(+(E.COLS||4),640,'sights');
}
async function jump(f){
 for(const r of only||['4_10']){
  f.fresh();const m=await off(f,r);if(!m||m.warp===undefined){console.log(r,'no jump');continue}console.log(r,JSON.stringify(m,(k,v)=>typeof v==='number'?+v.toFixed(2):v));
  for(const [i,k] of AT.entries()){const t=await to(f,moment(m,k));if(t<0)break;await f.sleep(60);await f.shot(r+'_'+String(i).padStart(2,'0'),r+' '+k+' '+(await f.T('T.trip.phase'))+' '+((await f.T('T.craft.p[1]'))/1e3).toFixed(0)+' km')}
  await f.run('JOURNEY.on()');await f.wrong();await f.sheet(+(E.COLS||4),640,r);
 }
 f.fresh();
}
async function cost(f){
 for(const r of only||['4_10']){const m=await off(f,r);
  for(const k of E.AT?AT:['c2.4','w.25','m.5','d-.1','d.25','d.55','o1']){if(await to(f,moment(m,k))<0)break;await f.run('T.F.blind=0;window.__r=T.gov.refresh;T.gov.refresh=1e-6');await f.sleep(200);const c=await f.cost(24),mine=c.each.filter(x=>x[0].startsWith('jump'));
   console.log(r+' '+k+': '+c.ms.toFixed(2)+' ms at '+c.w+'x'+c.h+', the jump '+mine.reduce((s,x)=>s+x[1],0).toFixed(2)+' ('+mine.map(([k,v])=>k+' '+v.toFixed(2)).join(', ')+'), the sky '+((c.each.find(x=>x[0]==='heavens')||[0,0])[1]).toFixed(2));await f.run('T.gov.refresh=__r')}}
}
async function auto(f){
 for(const r of only||['0_1','0_3','0_6']){
  f.fresh();const [a,s,b]=from(r);await f.clock(0);await f.run(`JOURNEY.start(${a},${s})`);await f.sleep(4000);await f.run(`JOURNEY.watch();T.travel(${b})`);
  if(E.PICS){for(const t of [-7,-5,-3.5,-2,-1,-.2])for(let i=0;i<900;i++){const n=await f.T('T.trip.on?T.trip.way?T.trip.time-T.trip.took:-99:9');if(n>=t){if(n<9)await f.shot(r+'_'+t,r+' '+n.toFixed(1)+' s before');break}await f.sleep(30)}
   for(const t of [0,1.2,3,6]){await f.sleep(t?1200:0);await f.shot(r+'_there'+t,r+' '+t+' s after')}await f.sheet(+(E.COLS||4),640,r+'_auto');continue}
  for(let i=0;i<400&&(i<20||await f.T('T.trip.on'));i++)await f.sleep(150);await f.sleep(4000);
  const of=new Map;let there=false;for(const x of JSON.parse(await f.T('JSON.stringify(JOURNEY.log.splice(0))'))){there||=x[1]==='settle';const k=x[1]||(there?'there':'before');if(!of.has(k))of.set(k,[]);of.get(k).push(x)}
  const span=(l,i,d)=>{const v=l.map(x=>x[i]),a=v[0],b=v.at(-1),m=Math.min(...v);return a.toFixed(d)+(a===b&&m===a?'':' to '+(m<Math.min(a,b)?m.toFixed(d)+' to ':'')+b.toFixed(d))};
  for(const [k,l] of of){const t=l.reduce((n,x)=>n+x[0],0);console.log(r.padEnd(6)+k.padEnd(7)+(t/1000).toFixed(1).padStart(5)+' s, '+(1000*l.length/t).toFixed(0).padStart(3)+' pictures a second, '+l.filter(x=>x[0]>20.8).length+' of '+l.length+' later than 48 a second, longest '+Math.max(...l.map(x=>x[0])).toFixed(0)+' ms; card '+span(l,4,1)+' ms, size '+span(l,2,2)+', detail '+span(l,3,0)+', '+span(l.map(x=>x.map((v,i)=>i===5?v/1e3:v)),5,1)+' km up')}
 }
 f.fresh();
}
export default async f=>{await f.ev(PAGE);const what={stick,trouble,hand,film,hop,broken,sights,jump,cost,auto}[E.DO]||flights;await what(f);f.fresh();await f.wrong()};

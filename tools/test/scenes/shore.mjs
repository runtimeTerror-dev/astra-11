// The craft over the water and the coast, in pictures and in numbers (acceptance tests 3, 4 and 7 of aaa/audit/world.md).
//   ONLY=wake,hover,burner,skim,dive,coast,strike,crests,melt node tools/test/turn.mjs 175 node tools/test/fly.mjs tools/test/scenes/shore.mjs [out]
//   COST=1 W=2560 H=1600 node tools/test/turn.mjs alone 120 node tools/test/fly.mjs tools/test/scenes/shore.mjs      what each part costs on the card
const SEA=[139502,-54932];
// What the page is asked. map(l): one layer of the wash as numbers, 512 by 512 by [height, white, ruffled, height without the craft].
const TOOLS=`(()=>{const T=A.flight.T,gl=A.gl,W=T.of['sea/wash.js'].wash,S=T.of['sea/shore.js'],L=T.lost,own=L.push,CELL=[.5,2,8];
 const read=(f,n)=>{const d=new Float32Array(4*n*n),was=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),pack=gl.getParameter(gl.PIXEL_PACK_BUFFER_BINDING);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,f);gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,d);gl.bindFramebuffer(gl.READ_FRAMEBUFFER,was);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,pack);return d};
 const said=[];L.push=function(...a){for(const e of a)if(/^(skim|splash|crash|breaker|hiss)$/.test(e.type))said.push([+T.clockNow.toFixed(2),e.type,+(e.h??e.size??e.force??0).toFixed(2),e.p?e.p.map(v=>Math.round(v)):0]);return own.apply(this,a)};
 const o=window.SHORE={said,
  map:l=>read(W.shelf[l].f,512),
  // One number of it at a place of the chart.
  at(d,l,x,z,k){const i=Math.round((x-W.eye[0]-W.mid[0])/CELL[l]+255.5),j=Math.round((z-W.eye[1]-W.mid[1])/CELL[l]+255.5);return i<0||j<0||i>511||j>511?NaN:d[4*(j*512+i)+k]},
  // The track as it was written last: place, way, age, metres along it.
  track(){const n=20,d=new Float32Array(n*644),k=W.w.track.write(d,0,0,T.clockNow),out=[];for(let i=0;i<k;i++)out.push({x:W.w.track.head?d[n*i]:0,z:d[n*i+1],dx:d[n*i+2],dz:d[n*i+3],t:d[n*i+4],s:d[n*i+5]});return out},
  // Across the track, so many metres behind the craft: height that the craft made and white, every half metre.
  across(back,wide=14){const h=T.craft.p,l=T.of['sea/wash.js'].wash.w,d=o.map(0),v=[T.craft.v[0],T.craft.v[2]],u=Math.hypot(...v)||1,dx=v[0]/u,dz=v[1]/u,out=[];for(let y=-wide;y<=wide;y+=.5){const x=h[0]-dx*back-dz*y,z=h[2]-dz*back+dx*y;out.push([y,o.at(d,0,x,z,0)-o.at(d,0,x,z,3),o.at(d,0,x,z,1)])}return out},
  crests(){const M=S.shore.maps,N=512,a=read(M.crests.lays[0].f,N),l=read(M.coast.lays[0].f,N),w=read(M.coast.lays[1].f,N);return {a,l,w,mid:S.shore.mid}}};
 return 1})()`;
const r=(x,n=2)=>+(+x).toFixed(n),mid=a=>a.length?a.slice().sort((x,y)=>x-y)[a.length>>1]:NaN;
const is=n=>(process.env.ONLY||'wake,hover,burner,skim,dive,coast,strike,crests,melt').split(',').includes(n);
export default async f=>{
 const say=(...a)=>console.log(...a),ask=x=>f.ev(`(()=>{const T=A.flight.T,O=window.SHORE,W=T.of['sea/wash.js'].wash,S=T.of['sea/shore.js'];return ${x}})()`),told=()=>ask('JSON.stringify(O.said.splice(0))');
 await f.clock(1/60);await f.ev(TOOLS);
 if(process.env.COST){await cost(f);return}

 // ---- 3: the wake.
 if(is('wake')){
  await f.at([SEA[0],'+3',SEA[1],90],{speed:120,wait:1});await f.keys('KeyW');await f.wait(2.5);
  const deep=[];for(const back of [5,15,30,50,75,100])deep.push([back,r(-Math.min(...(await ask(`O.across(${back},5)`)).map(q=>q[1])))]);say('wake: so many metres behind, the water lies so much lower:',JSON.stringify(deep),await ask('JSON.stringify({metres:+W.w.air.toFixed(1),pressure:+W.w.press.toFixed(1),spray:+W.w.spray.toFixed(2),up:+W.w.throwUp.toFixed(0),throws:T.of["sea/drops.js"].drops.drawn})'));
  await f.shot('3 chase');await f.cam([26,6,46,0,0,18,62]);await f.shot('3 side');await f.cam([0,9,-26,0,0,40,62]);await f.shot('3 looking back');await f.cam(null);
  const at=await ask('[T.craft.p[0],T.craft.p[2],T.clockNow]');
  // Half a circle, then across its own road.
  await f.keys('KeyW','KeyD');await f.wait(9);await f.shot('3 half a circle');await f.cam([0,90,30,0,0,-60,62]);await f.shot('3 the bend');await f.cam(null);await f.keys('KeyW');
  const left=25-(await ask('T.clockNow')-at[2]);if(left>0)await f.wait(left);await f.lens([at[0]-30,16,at[1]-46],[at[0]+10,0,at[1]],62);await f.wait(.4);await f.shot('3 the road after 25 s');
  const road=await ask(`(()=>{const d=O.map(0),k=[];for(let i=-20;i<=20;i+=.5)for(let y=-3;y<=3;y+=.5)k.push(O.at(d,0,${at[0]}+i,${at[1]}+y,1));return [k.reduce((a,b)=>a+b)/k.length,k.filter(v=>v>.45).length/k.length]})()`);say('road after 25 s: foam',r(road[0]),'on the mean,',r(100*road[1],0),'% of it white');
  await f.cam(null);await f.keys();
 }
 if(is('hover')){
  for(const h of [20,10,5]){await f.at([SEA[0],'+'+h,SEA[1],250],{speed:0,wait:.4});await f.wait(5);await f.shot('3 hover at '+h);
   const p=await ask(`(()=>{const d=O.map(0),x=T.craft.p[0],z=T.craft.p[2],out=[];for(let s=2;s<34;s+=1){let a=0;for(let k=0;k<48;k++){const o=k*Math.PI/24;a+=(O.at(d,0,x+s*Math.sin(o),z+s*Math.cos(o),0)-O.at(d,0,x+s*Math.sin(o),z+s*Math.cos(o),3))/48}out.push(a)}return out})()`);
   let turns=0,big=0;for(let i=2;i<p.length;i++){if((p[i]-p[i-1])*(p[i-1]-p[i-2])<0&&Math.abs(p[i-1])>.004)turns++;big=Math.max(big,Math.abs(p[i]))}say('hover at',h,'m, belly at',await ask('W.w.air.toFixed(1)'),': the middle',r(100*p[0],0),'cm, rings',turns>>1,'on 32 m, up to',r(100*big,0),'cm')}
  await f.cam([13,5,14,0,-2.4,0,62]);await f.shot('3 hover side');await f.cam([-30,9,-22,0,-2.4,0,62]);await f.shot('3 hover against the light');await f.cam(null);
 }
 if(is('burner')){
  await f.at([SEA[0],'+10',SEA[1],90],{speed:340,wait:.4});await f.keys('KeyW','ShiftLeft');await f.wait(1.2);const p=await ask('O.across(40)'),w=p.map((q,i)=>(p[Math.max(0,i-1)][2]+q[2]+p[Math.min(p.length-1,i+1)][2])/3);
  let n=0;for(let i=2;i<w.length-2;i++)if(w[i]>.35&&w[i]>=w[i-1]&&w[i]>w[i+1])n++;say('burner, belly at',await ask('W.w.air.toFixed(1)'),'m: white across it, half a metre each:',w.map(v=>r(v,1)).join(' '),' tops:',n);
  await f.shot('3 burner');await f.cam([0,14,-34,0,0,70,62]);await f.shot('3 burner from before');await f.cam([34,9,30,0,0,20,62]);await f.shot('3 burner side');await f.cam(null);await f.keys();
 }
 if(is('skim')){await told();await f.at([SEA[0],'+4',SEA[1],250,0],{speed:120,wait:1});await f.run('T.craft.aimPitch=-.95');await f.keys('KeyW');for(let i=0;i<60;i++){await f.wait(.1);if(await ask("O.said.length>0"))break}await f.cam([15,4,12,0,-1,4,62]);await f.strip('3 skim',3,.25);await f.cam(null);say('pressed down:',await told(),'glass',await ask('W.wet.toFixed(2)'));await f.keys()}
 if(is('dive')){
  await told();await f.at([SEA[0],'+90',SEA[1],250,-75],{speed:340,wait:.1});for(let i=0;i<80;i++){await f.wait(.03);if(await ask('!!T.craft.down'))break}
  const p=await ask('Array.from(T.craft.p)'),y=250*Math.PI/180;await f.lens([p[0]-44*Math.sin(y)+26*Math.cos(y),7,p[2]+44*Math.cos(y)+26*Math.sin(y)],[p[0],6,p[2]],56);let t=0;for(const at of [.1,.4,.9,1.6,2.6,4.5]){await f.wait(at-t);t=at;await f.shot('3 dive '+at+' s')}say('dive:',await told());await f.cam(null);
 }

 // ---- 4: the coast.
 if(is('coast')){
  // 90 m/s along it, 200 m off.
  await f.at([24750,'+40',-45020,262,-6],{speed:90,wait:1.5});await f.keys('KeyW');await f.strip('4 along',4,1.1);await f.keys();
  await told();await f.at([26000,'+10',-45150,262],{wait:1});await f.wait(2);await f.strip('4 tower',4,2.4);say('breakers told in 9 s:',await told());
 }
 if(is('strike')){
  // One place on the shelf, as near as may be: when the water stands highest there and when it was said.
  await f.at([23900,'+10',-44300,205],{wait:1});await f.wait(2.5);
  const q=await ask(`(()=>{const c=T.craft.p,t=T.clockNow%4096;let best=null;for(const q of S.shore.places){if(q.rock>=1.2||Math.hypot(q.x-c[0],q.z-c[2])>1500)continue;const d=S.due(t+3,t+16,1e9,[q.x,0,q.z],[q]).find(b=>b.h>.8);if(d&&(!best||d.h>best.h))best={h:d.h,deep:q.deep,x:q.x,z:q.z,way:q.way,t:d.t}}return best})()`);
  if(q){
   const s=[Math.sin(q.way),Math.cos(q.way)];await f.lens([q.x-s[0]*46+s[1]*18,5,q.z-s[1]*46-s[0]*18],[q.x,1,q.z],58);await f.wait(.4);await told();
   const now=await ask('T.clockNow%4096');if(q.t-now>1.6)await f.skip(q.t-now-1.5,{settle:.3});const seen=[];let shot=0;
   while(1){const [t,h,said]=await ask(`(()=>{const d=O.map(0);let m=-9;for(let k=-3;k<=3;k++)m=Math.max(m,O.at(d,0,${q.x}+(${s[1]})*k*.5,${q.z}-(${s[0]})*k*.5,3));return [T.clockNow%4096,m,O.said.length]})()`);seen.push([t,h]);if(t>q.t-.1&&!shot++)await f.shot('4 the moment it breaks');if(t>q.t+1.4)break;await f.sleep(12)}
   const top=seen.reduce((a,b)=>b[1]>a[1]?b:a);say('a breaker of',r(q.h),'m over',r(q.deep),'m of water, H/h',r(q.h/q.deep),': due at',r(q.t),', highest on the map at',r(top[0]),', said',await told());
  }else say('no strike on the shelf here');
  // How a rock dries: how high it is wet, every second.
  await f.cam(null);const w=await ask(`(()=>{const c=T.craft.p;let b=null;for(const q of S.shore.places)if(q.rock>=3&&(!b||q.high>b.high))b=q;return b&&{x:b.x,z:b.z,high:b.high}})()`);if(w)say('strong place',JSON.stringify(w));
 }
 if(is('crests')){
  for(const [n,p] of [['open coast',[23900,'+10',-44300,205]],['four islands',[108700,'+25',-44300,52]]]){
   await f.at(p,{wait:1});await f.wait(2.5);
   say(n+':',await ask(`(()=>{const {a,l,w}=O.crests(),N=512,sw=S.swellAt(S.shore.mid[0],S.shore.mid[1]),sx=Math.sin(sw),sz=Math.cos(sw);let belt=0,line=0,flat=0;const turn=[],open=[],ratio=[],low=k=>Math.max(-2,Math.min(9,l[k]));
    for(let j=5;j<N-5;j++)for(let i=5;i<N-5;i++){const o=4*(j*N+i),h=l[o];if(h<=0)continue;if(a[o+3]>.6)belt+=64;if(h<2.8)flat+=64;if(l[o+4]<=0||l[o+4*N]<=0||l[o-4]<=0||l[o-4*N]<=0)line+=8;
     // The way of the crests against the way the floor rises, taken over sixty metres of it, where it is four metres deep or less.
     if(h>4||h<.6||l[o+4]<=0||l[o-4]<=0||l[o+4*N]<=0||l[o-4*N]<=0)continue;const gx=low(o-16)-low(o+16),gz=low(o-16*N)-low(o+16*N),g=Math.hypot(gx,gz);if(g<.5)continue;const v=Math.acos(Math.min(1,Math.max(-1,(gx*w[o+2]+gz*w[o+3])/g/(Math.hypot(w[o+2],w[o+3])||1))))*57.3,u=Math.acos(Math.min(1,Math.max(-1,(gx*sx+gz*sz)/g)))*57.3;if(u<60){turn.push(v);open.push(u)}
     if(a[o+3]>.95&&a[o-4+3]<.5)ratio.push(a[o+1]/h)}
    const at=(x,k)=>{x.sort((p,q)=>p-q);return +(x[Math.floor(k*(x.length-1))]??NaN).toFixed(2)};
    return 'broken water '+(belt/Math.max(1,line)).toFixed(1)+' m wide on the mean of '+line+' m of shore, lee and all, water under 2.8 m '+(flat/Math.max(1,line)).toFixed(1)+' m; the swell comes in '+at(open,.5)+' degrees off the way up the slope, its crests stand '+at(turn,.5)+' off it at four metres and less (three quarters under '+at(turn,.75)+')'})()`));
  }
 }

 // ---- 7: lava and sea.
 if(is('melt')){await f.run('T.volcano.auto=false').catch(()=>{});await f.at([28800,'+40',38600,45,-4],{wait:1.5});await f.wait(2);await told();await f.strip('7 fjord',3,2);const n=JSON.parse(await told());say('hiss in 5 s:',n.filter(e=>e[1]==='hiss').length,'breakers',n.filter(e=>e[1]==='breaker').length)}
 await f.wrong();
};
// With the part and without it, in the same picture.
async function cost(f){
 const all=async(n,off)=>{const a=await f.cost(50),set=v=>f.ev(`for(const s of A.flight.T.systems)if(${JSON.stringify(off)}.includes(s.name))s.off=${v}`);await set(true);await f.wait(.3);const b=await f.cost(50);await set(false);await f.wait(.3);console.log(n+': '+a.ms.toFixed(2)+' ms, without '+off.join(' and ')+' '+b.ms.toFixed(2))};
 await f.at([SEA[0],'+3',SEA[1],90],{speed:120,wait:1});await f.keys('KeyW');await f.wait(2.5);await all('wake',['wash','drops']);
 await f.at([SEA[0],'+5',SEA[1],250],{speed:0,wait:.4});await f.keys();await f.wait(5);await all('hover',['wash','drops']);
 await f.at([24750,'+40',-45020,262,-6],{wait:2});await f.wait(3);await all('coast from 40 m',['shore','wash','drops']);
 await f.lens([26000,12,-45150],[25000,8,-45289],62);await f.wait(2);await all('coast low',['shore','wash','drops']);
}

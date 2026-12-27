// Volcanoes, glowing clouds, streams of lava, the one air: the acceptance tests in numbers, with a picture of each.
//   node tools/test/turn.mjs 170 node tools/test/fly.mjs tools/test/scenes/fire.mjs [out]      ONLY=lies,blast,fall,flows,air,ash,all,faces for some
//   W=2560 H=1600 COST=1 node tools/test/turn.mjs alone 170 node tools/test/fly.mjs tools/test/scenes/fire.mjs     milliseconds as well
const only=process.env.ONLY?.split(','),see=n=>!only||only.includes(n),r=(x,n=2)=>+(+x).toFixed(n);let bad=0;
const says=(name,ok,seen)=>{if(!ok)bad++;console.log((ok?'  ok    ':'  WRONG ')+name.padEnd(46)+seen)};
const LISTEN=`window.__seen=[];if(!window.__ear){window.__ear=true;const own=T.lost.push;T.lost.push=function(...e){const o=T.volcano.on.find(o=>o.big);for(const x of e)window.__seen.push({at:o?o.t:0,...x});return own.apply(this,e)}}`;
export default async f=>{
 await f.run('T.view.seated=false;T.volcano.auto=false');const cost=async()=>process.env.COST?(await f.cost(30)).ms:0;
 const big='T.volcano.on.find(o=>o.big)',time=()=>f.run(`return ${big}?.t??0`),to=async(s,settle=.6)=>{const t=await time();await f.skip(Math.max(0,s-t-settle),{settle:0});await f.wait(Math.min(settle,Math.max(.05,s-t)))};
 if(see('blast')||see('lies')){
  // Between two eruptions the streams of number 2 lie on its steep sides: from the place of the scene, through a long lens, and from close by.
  console.log('7 between two eruptions');await f.run('T.volcano.stop();T.volcano.auto=true;T.volcano.wait=1e9');await f.at('volcano2');for(let i=0;i<120&&!await f.run('return T.flows.on.some(o=>o.id===2)');i++){await f.sleep(100);await f.wait(.05)}
  await f.wait(1.5);await f.shot('7 before');
  const q=await f.run("const o=T.flows.on.find(o=>o.id===2),c=T.craft.p;if(!o)return null;let b=null,m=1e9;for(const r of o.P.runs){if(r.from>=0)continue;const i=9*Math.floor(r.m*.3),x=o.v.x+r.at[i],z=o.v.z+r.at[i+1],d=Math.hypot(x-c[0],z-c[2]);if(d<m){m=d;b=[x,r.at[i+2],z,-r.at[i+8],r.at[i+7]]}}return {n:o.P.runs.length,b,c:[...c]}");
  says('streams lie on number 2',!!q,q?`${q.n} of them`:'none');
  if(q){const [x,y,z,a,b]=q.b,k=a*(q.c[0]-x)+b*(q.c[2]-z)>0?1:-1;await f.lens([q.c[0],q.c[1]+70,q.c[2]],[x,y,z],26);await f.wait(.6);await f.shot('7 stream');await f.lens([x+k*650*a,y+430,z+k*650*b],[x,y,z],56);await f.wait(1.6);await f.shot('7 stream near');await f.cam(null)}
  await f.run('T.volcano.stop();T.volcano.auto=false');
 }
 if(see('blast')){
  console.log('8 blast');
  for(const [name,p,air] of [['6.6 km',[-111500,'+60',-38000,270,0],5.3],['2 km',[-116150,'+60',-38000,270,0],19]]){
   await f.at(p,{wait:1});const calm=await cost();await f.run(LISTEN+"T.volcano.start(2,'blast');window.__most=0;window.__pushes=0;clearInterval(window.__w);window.__w=setInterval(()=>{const l=T.winds.feel;if(l.on)window.__most=Math.max(window.__most,Math.hypot(l.v[0]-l.mean[0],l.v[2]-l.mean[2]))},4)");
   await to(1,.5);await f.shot('8 '+name+' +1 s');await to(name==='2 km'?8:22);
   const q=await f.run(`const o=${big},c=T.craft.p,d=Math.hypot(...[0,1,2].map(i=>c[i]-o.p[i])),E=window.__seen,a=E.find(e=>e.type==='eruption'),b=E.find(e=>e.type==='gustfront');return {d,light:a?.at,blow:b?.at,v:b?.v,most:window.__most}`);
   says('light first, the blow d/340 s later, '+name,q.light<.2&&Math.abs(q.blow-q.d/340)<.15,`${r(q.d)} m: light at ${r(q.light)} s, blow at ${r(q.blow)} s, due ${r(q.d/340)} s`);
   says('metres a second of air in the blow, '+name,q.v>air*.75&&q.v<air*1.35,`${r(q.v)}, felt at the wings ${r(q.most)}`);
   if(name==='2 km')break;await f.shot('8 +22 s');
   const due=await f.run(`return T.bombs.due(0,60).map(b=>[b.t,...b.p])`);await to(60);await f.shot('8 +60 s');
   const z=await f.run(`const o=${big};return {top:o.vars.cap[0]+o.vars.cap[2]-Math.min(0,0),front:T.frontAt(o.q,o.t),hit:window.__seen.filter(e=>e.type==='bomb').map(e=>[e.at,...e.p]),bolts:window.__seen.filter(e=>e.type==='bolt').length}`);
   says('column after 60 s, 6.4 km',z.top>5200&&z.top<7800,`its head reaches ${Math.round(z.top)} m over the mouth`);
   let near=0;for(const h of z.hit)if(due.some(d=>Math.abs(d[0]-h[0])<.1&&Math.hypot(d[1]-h[1],d[3]-h[3])<2))near++;const told=z.hit.filter(h=>h[0]<=22+0).length;
   says('stones strike where the list said',z.hit.length>10&&near>=Math.min(due.length,z.hit.length)*.9-3,`${z.hit.length} struck, ${near} of ${due.length} foretold at 22 s met within 2 m and .1 s`);
   says('lightning in the column',z.bolts>12,`${z.bolts} bolts in 60 s`);
   if(process.env.COST){const m=await cost();says('at most 2.0 ms more',m-calm<2,`${r(m-calm)} ms (${r(calm)} to ${r(m)})`)}
  }
 }
 if(see('fall')){
  console.log('9 glowing cloud');await f.at([-111500,'+60',-38000,270,0],{wait:1});const calm=await cost();await f.run(LISTEN+"T.volcano.start(2,'fall')");
  await to(52);await f.shot('9 +52 s');await to(80);await f.shot('9 +80 s');
  const q=await f.run(`const o=${big},C=T.current,s=o.site;let far=0,low=0,all=0,n=0,m=0;for(let a=0;a<360;a+=3){const w=a/57.29578;let e=0;for(let d=500;d<9800;d+=120){const x=o.p[0]+d*Math.sin(w),z=o.p[2]+d*Math.cos(w),q=C.at(x,z);if(q&&q.thick>6)e=d}far=Math.max(far,e);const h=T.heightIn(s,o.p[0]+4500*Math.sin(w),o.p[2]+4500*Math.cos(w));all+=h;n++;if(e>4500){low+=h;m++}}return {far,low:low/Math.max(1,m),all:all/n,m,front:C.front||0}`);
  says('front 6 km out after 80 s',q.far>5000&&q.far<9000,`${Math.round(q.far)} m along its longest arm`);says('keeps to the valleys',q.low<q.all,`ground under its arms at 4.5 km ${Math.round(q.low)} m, all round ${Math.round(q.all)} m`);
  if(process.env.COST){const m=await cost();says('at most .6 ms more than the column',m-calm<2.6,`${r(m-calm)} ms with the column`)}
  // Into it: whoever is in it is thrown about, blind and hot.
  const p=await f.run(`const o=${big},C=T.current;let b=null,t=0;for(let a=0;a<360;a+=4)for(let d=2500;d<8000;d+=200){const x=o.p[0]+d*Math.sin(a/57.29578),z=o.p[2]+d*Math.cos(a/57.29578),q=C.at(x,z),n=q?Math.min(q.thick,80)*Math.hypot(q.u,q.v):0;if(n>t){t=n;b=[x,z,q.thick,Math.hypot(q.u,q.v)]}}return b`);
  if(p){await f.at([p[0],'+'+Math.round(Math.min(60,Math.max(12,p[2]*.4))),p[1],90,0],{speed:60,wait:.2});const v0=[60,0,0];await f.wait(1.2);const w=await f.run('return {v:[...T.craft.v],whole:T.hurt.whole,mine:T.current.mine,ash:T.volcano.ash}'),dv=Math.hypot(...w.v.map((x,i)=>x-v0[i]));await f.shot('9 inside');
   says('it carries a craft along',dv>12,`${r(dv)} m/s in 1.2 s where it runs ${r(p[3])} m/s, ash ${r(w.ash)}`)}
 }
 if(see('flows')){
  console.log('10 streams');await f.run('T.volcano.stop();T.volcano.auto=true;T.volcano.wait=1e9');await f.at([-98500,'+80',38500,300,0],{wait:1});for(let i=0;i<150&&!await f.run('return T.flows.on.some(o=>o.id===44)');i++){await f.sleep(100);await f.wait(.05)}
  await f.wait(1.2);await f.shot('10 streams');const q=await f.run("const o=T.flows.on.find(o=>o.id===44);return o&&{n:o.P.runs.length,ends:o.P.ends.map(e=>[...e.p.map(Math.round),Math.round((Math.atan2(e.p[0]-o.v.x,e.p[2]-o.v.z)*57.29578+360)%360)])}");
  says('two of its streams reach the sea',q&&q.ends.length>=2,q?`${q.n} streams, into the sea under ${q.ends.map(e=>e[3]).join('° and ')}°`:'none');
  if(q?.ends.length){const e=q.ends[0];await f.lens([e[0]+300,'+60',e[2]+520],[e[0],60,e[2]],60);await f.wait(5);await f.shot('10 sea');await f.cam(null)}
 }
 if(see('air')){
  console.log('11 air');await f.run('T.volcano.stop();T.volcano.auto=false');
  const along_=async(p,h,v,s,way=90)=>{await f.at([p[0],'+'+h,p[1],way,0],{wait:.4});for(let i=0;i<80;i++){await f.wait(.05);if(await f.run('const m=T.winds.country;return !!m&&!T.winds.asked&&Math.abs(T.craft.p[0]-m.x0-25600)<6000'))break;await f.sleep(30)}
   return f.run(`const W=T.winds,F=T.of['world/winds.js'],m=W.country,a=${way/57.29578},p=[...T.craft.p],o={a:[0,0,0],turn:[0,0,0]},H=(x,z)=>{const i=Math.floor((x-m.x0)/200-.5),j=Math.floor((z-m.z0)/200-.5);return m.d[4*(j*256+i)]||0},k={p,v:[${v}*Math.sin(a),0,${v}*Math.cos(a)],yaw:a,pitch:0,roll:0,rho:1,down:0,agl:${h}};W.feel.known=false;const g=[],w=[],u=[];
    for(let i=0;i<${s*60};i++){for(let j=0;j<3;j++)p[j]+=k.v[j]/60;p[1]=H(p[0],p[2])+${h};k.rho=Math.exp(-p[1]/6500);o.a.fill(0);o.turn.fill(0);T.systems.find(s=>s.name==='winds').force(k,1/60,o);if(i>60){g.push(o.a[1]/9.81);w.push(W.feel.v[1]);u.push(W.feel.gust)}}
    const mean=l=>l.reduce((a,b)=>a+b,0)/l.length;return {g:Math.sqrt(mean(g.map(x=>x*x))),up:mean(w),gust:Math.sqrt(mean(u.map(x=>x*x)))}`)};
  const rock=await along_([-20000,60000],100,200,40),sea=await along_([139502,-54932],100,200,30),lake=await along_([-10950,6300],100,20,18),
   lee=await f.run(`const m=T.winds.country,W=T.winds,l=[];for(let i=20;i<236;i++)for(let j=20;j<236;j++)l.push(m.d[4*(j*256+i)+2]);l.sort((a,b)=>a-b);return {low:l[Math.floor(l.length*.5)],high:l[Math.floor(l.length*.985)]}`);
  says('over rock, 200 m/s at 100 m: .15 to .35 g',rock.g>.13&&rock.g<.37,r(rock.g,3)+' g');says('over the sea .02 to .05 g',sea.g>.015&&sea.g<.055,r(sea.g,3)+' g');says('over the lake it rises 3 to 7 m/s',lake.up>2.6&&lake.up<7.6,r(lake.up)+' m/s');says('behind a ridge gusts nearly twice as strong',lee.high/lee.low>1.6,`share of the wind ${r(lee.low,3)} on the open rock, ${r(lee.high,3)} behind the ridges`);
 }
 if(see('ash')){
  console.log('Ash');await f.run('T.volcano.stop();T.volcano.auto=false');await f.at([-26500,'+500',-1900,0,0],{speed:120,wait:.6});await f.keys('KeyW');await f.run('window.__ash=0;window.__cough=0;clearInterval(window.__w);window.__w=setInterval(()=>{window.__ash=Math.max(window.__ash,T.volcano.ash);window.__cough=Math.max(window.__cough,...T.signs.choke)},8)');
  for(let i=0;i<5;i++){await f.wait(1.1);await f.shot('ash '+i)}await f.keys();const q=await f.run('return {ash:window.__ash,cough:window.__cough,h:T.heard?.ash}');says('the quiet plume of number 0 is full of ash',q.ash>.5,`ash ${r(q.ash)}, worst engine ${r(q.cough)}`);
 }
 if(see('faces')){
  console.log('Faces');await f.run('T.volcano.stop();T.volcano.auto=true;T.volcano.wait=1e9');for(const n of ['volcano0','volcano2','volcano25','volcano36','volcano44']){await f.at(n,{wait:1});for(let i=0;i<60;i++){await f.wait(.1);if(await f.run('return T.volcano.on.some(o=>!o.big)'))break;await f.sleep(40)}await f.skip(9,{settle:.8});await f.shot('face '+n);console.log('  '+n,JSON.stringify(await f.run('return T.volcano.on.map(o=>[o.id,o.kind,Math.round(o.far)])')))}
  await f.run('T.volcano.auto=false');
 }
 if(see('all')){
  console.log('13 all at once');await f.run('T.volcano.stop()');await f.at([-106000,'+90',-38000,270,0],{speed:360,wait:.4});await f.run("T.volcano.start(2,'fall',55)");await f.keys('KeyW');await f.wait(1);const t=await f.pace(8);await f.keys();await f.shot('13 all');says('no frame over 11.4 ms on the card',t.card<11.4,`${r(t.card)} ms, scale ${t.res}, longest frame ${r(t.worst)} ms`);
 }
 await f.run('clearInterval(window.__w);T.volcano.stop();T.volcano.auto=true');await f.wrong();console.log(bad?`${bad} WRONG`:'All right');
};

// The open sea: pictures from every height and every way to look, and what can be measured of it.
//   node tools/test/turn.mjs 170 node tools/test/fly.mjs tools/test/scenes/sea.mjs [out]     ONLY=low,high,fast,storm,coast,touch,num for some
//   W=2560 H=1600 COST=1 node tools/test/turn.mjs alone 90 node tools/test/fly.mjs tools/test/scenes/sea.mjs     milliseconds on the card
const X=139502,Z=-54932,STORM=[-72120,-141600],WAYS=[['ahead',0],['abeam',90],['behind',180]];
// In the page: a look into the buffer of the sea as the last picture had it, and soundings of the waves at any place.
const PROBE=`(()=>{const T=A.flight.T,gl=A.gl,F=T.F,RP=T.RP;let want=null;
 const mean=a=>a.reduce((s,x)=>s+x,0)/a.length,dev=a=>{const m=mean(a);return Math.sqrt(mean(a.map(x=>(x-m)**2)))};
 T.add({name:'seaProbe',after(c){if(!want)return;const w=want;want=null;w(c)}});
 const once=f=>new Promise(r=>{want=c=>r(f(c))});
 // Every pixel's piece of water: x, z on the chart and its height.
 const read=c=>{const W=F.iw,H=F.ih,a=new Float32Array(4*W*H),e=c.eye,m=c.aim;gl.bindFramebuffer(gl.FRAMEBUFFER,F.seaZ.f);gl.readPixels(0,0,W,H,gl.RGBA,gl.FLOAT,a);
  return {W,H,a,t:T.clockNow,at(i,j){const o=4*(j*W+i);if(a[o+3]<500)return null;const x=(i+.5)/W*2-1,y=(j+.5)/H*2-1,d=[0,1,2].map(k=>m[k]*x+m[3+k]*y+m[6+k]),n=a[o]/Math.hypot(...d),p=d.map(v=>v*n),l=Math.hypot(p[0],p[2]),h=p[1]+e[1],q=Math.atan2(l,RP+h)*RP/(l||1);return [e[0]+p[0]*q,e[2]+p[2]*q,a[o+3]-1000*Math.round(a[o+3]/1000)]}}};
 const plumb=(c,x,z)=>{const p=F.P.seaPlumb,t=T.surface(128,64,gl.RGBA32F),d=new Float32Array(4*128*64),e=c.eye;T.seaGive(p,e);T.give(p,T.seaMaps(),{...T.air,eye:[0,e[1],0,T.clockNow%T.LAP],spots:[x-e[0],z-e[2],x-e[0],z-e[2]]});gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.viewport(0,0,128,64);gl.disable(gl.BLEND);gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(0,0,128,64,gl.RGBA,gl.FLOAT,d);T.drop(t);return d};
 const heights=(d,g)=>{const o=[];for(let j=2;j<64;j++)for(let i=0;i<64;i++)o.push(d[4*(j*128+64*g+i)]);return o};
 window.SEA={
  // How far what is told off the card is from what is drawn, within thirty metres of the craft.
  tell:()=>once(c=>{const s=read(c),p=T.craft.p,e=[];let tries=0;while(e.length<1000&&tries++<4e5){const v=s.at(Math.random()*s.W|0,Math.random()*s.H|0);if(!v||Math.hypot(v[0]-p[0],v[1]-p[2])>28)continue;e.push(Math.abs(T.seaAt(v[0],v[1],s.t).y-v[2]))}e.sort((a,b)=>a-b);return {n:e.length,mean:+mean(e).toFixed(3),of99:+e[Math.floor(e.length*.99)]?.toFixed(3),worst:+e.at(-1)?.toFixed(3)}}),
  // The uppermost row of water in some columns.
  line:()=>once(c=>{const s=read(c),o=[];for(let k=0;k<48;k++){const i=Math.floor((k+.5)/48*s.W);let j=s.H-1;while(j>0&&s.a[4*(j*s.W+i)+3]<500)j--;o.push(s.H-1-j)}return o}),
  // Height of the waves about a place: four times their spread. And whether the water a square further on is the same water.
  tall:(x,z)=>once(c=>{const all=[],like=[];for(let k=0;k<24;k++){const a=k*2.4,r=90*Math.sqrt(k),u=x+r*Math.sin(a),v=z+r*Math.cos(a),h=heights(plumb(c,u,v),1);all.push(...h);if(k<8)for(const [o_,[i,j]] of [[997,0],[0,997],[193,0],[0,193]].entries()){const g=heights(plumb(c,u+i,v+j),1),m=mean(h),n=mean(g);(like[o_]??=[]).push(mean(h.map((x,o)=>(x-m)*(g[o]-n)))/(dev(h)*dev(g)))}}return {Hs:+(4*dev(all)).toFixed(2),lowest:+Math.min(...all).toFixed(1),highest:+Math.max(...all).toFixed(1),again:like.map(l=>+mean(l).toFixed(2))}}),
  force:(x,z)=>once(c=>{const d=plumb(c,x,z);return {force:[...d.slice(0,4)].map(v=>+v.toFixed(2)),wind:+((d[4]-.003)*581).toFixed(1),ice:+d[6].toFixed(2),deep:Math.round(d[7])}}),
  // The mean of one channel of the picture before it is graded.
  light:()=>once(c=>{const W=F.iw,H=F.ih,a=new Float32Array(4*W*H);gl.bindFramebuffer(gl.FRAMEBUFFER,F.litZ.f);gl.readPixels(0,0,W,H,gl.RGBA,gl.FLOAT,a);let s=0;for(let i=0;i<a.length;i+=4)s+=a[i];return s/(W*H)}),
 };return 'ready'})()`;
export default async f=>{
 const only=(process.env.ONLY||'low,high,fast,storm,coast,touch,num').split(','),is=k=>only.includes(k);
 console.log('errors at the start:',JSON.stringify(await f.wrong()));
 await f.run('T.prefs.scale=1;T.gov.scale=1;T.F.res=1');
 if(process.env.COST){
  for(const [n,p,o] of [['at 3 m, ahead',[X,'+3',Z,0,0]],['at 3 m, at 100 m/s',[X,'+3',Z,0,0],{speed:100,wait:1}],['at 60 m, abeam',[X,'+60',Z,90,-6]],['at 600 m',[X,'+600',Z,0,-12]],['the storm',[STORM[0],'+14',STORM[1],0,-2]]]){await f.at(p,o);const c=await f.cost(40);console.log(n,JSON.stringify(c))}
  return f.end();
 }
 console.log(await f.ev(PROBE));await f.clock(1/60);
 if(is('low'))for(const y of [2,8])for(const [n,a] of WAYS){await f.at([X,'+'+y,Z,a,y<3?0:-2]);await f.shot(y+' m '+n)}
 if(is('high'))for(const y of [60,600,3000,12000])for(const [n,a] of y<3000?WAYS:WAYS.slice(0,1)){await f.at([X,'+'+y,Z,a,y<100?-8:y<1000?-12:-20]);await f.shot(y+' m '+n)}
 if(is('fast'))for(const v of [100,360])for(const [n,a] of WAYS.slice(0,2)){await f.at([X,'+6',Z,a,0],{speed:v,wait:1});await f.keys('KeyW',...(v>200?['ShiftLeft']:[]));await f.strip(v+' m/s '+n,3,.4);await f.keys()}
 if(is('storm')){await f.at([STORM[0],'+14',STORM[1],0,-2]);console.log('storm:',await f.T('JSON.stringify(await SEA.tall('+STORM+'))'),await f.T('JSON.stringify(await SEA.force('+STORM+'))'));await f.shot('storm ahead');await f.at([STORM[0],'+14',STORM[1],140,-2]);await f.shot('storm away');await f.at([STORM[0],'+200',STORM[1],60,-12]);await f.shot('storm from 200 m');await f.at([X+60000,'+6',Z,0,-2]);await f.shot('calm');console.log('calm:',await f.T(`JSON.stringify(await SEA.force(${X+60000},${Z}))`))}
 if(is('coast'))for(const [n,p] of [['coast',[23779,'+60',-45459,20,-8]],['coast low',[23779,'+8',-45459,0,-2]],['bay',[45264,'+60',-25830,0,-8]],['ice',[0,'+30',-5330,0,-6]]]){await f.at(p);await f.shot(n)}
 if(is('touch')){
  // Low and fast until a crest is there, then into the water.
  await f.run('window.__said=[];const was=T.lost.push.bind(T.lost);T.lost.push=(...e)=>{for(const x of e)if(/^(skim|splash|crash)$/.test(x.type))window.__said.push([+T.clockNow.toFixed(2),x.type,+(x.size||x.force||0).toFixed(2),+T.craft.hull.toFixed(2)]);return was(...e)}');
  await f.at([X,'+2.4',Z,0,0],{speed:120,wait:1});await f.keys('KeyW');await f.wait(6);await f.shot('touch');await f.keys();console.log('low over it for 6 s:',await f.ev('JSON.stringify(__said)'),'hull',await f.T('craft.hull'));
  // The craft keeps clear of the water by itself. Whoever pushes the nose down goes lower until crests slap the belly, and whoever dives at it is lost.
  await f.run('window.__said.length=0');await f.at([X,'+4',Z,0,0],{speed:120,wait:1});await f.run('T.craft.aimPitch=-.95');await f.keys('KeyW');await f.wait(1.5);await f.shot('pressed low');await f.strip('skimming',5,.1);await f.wait(4);await f.keys();console.log('pressed low for 6 s:',await f.ev('JSON.stringify(__said)'),'hull',await f.T('craft.hull'),'down',await f.T('craft.down'));
  for(const v of [90,220]){await f.run('window.__said.length=0');await f.at([STORM[0],'+9',STORM[1],160,0],{speed:v,wait:1});await f.keys('KeyW');for(let i=0;i<10;i++){await f.wait(.8);if(i===4||await f.T('craft.down')>0){await f.shot('storm at '+v);break}}await f.wait(3);await f.keys();console.log('low through the storm, '+v+' m/s:',await f.ev('JSON.stringify(__said)'),'hull',await f.T('craft.hull'),'down',await f.T('craft.down'))}
  await f.run('window.__said.length=0');await f.at([X,'+90',Z,0,-75],{speed:340,wait:.1});await f.strip('dive',5,.12);console.log('a steep dive at 340 m/s:',await f.ev('JSON.stringify(__said)'),'down',await f.T('craft.down'));
 }
 if(is('num')){
  // Told and drawn are compared from above, with nothing of the shore near.
  await f.at([X,'+6',Z,0,0]);await f.cam([0,16,3,0,-4,-7,75]);await f.wait(.6);for(let i=0;i<3;i++){console.log('told against drawn, metres:',await f.T('JSON.stringify(await SEA.tell())'));await f.wait(.7)}await f.cam(null);
  console.log('waves here:',await f.T(`JSON.stringify(await SEA.tall(${X},${Z}))`),await f.T(`JSON.stringify(await SEA.force(${X},${Z}))`));
  // The line of the horizon from three metres, twenty seconds of it.
  await f.at([X,'+3',Z,0,0]);await f.lens([X,3,Z],[X,3,Z+3000],60);const rows=[];for(let i=0;i<40;i++){await f.wait(.5);rows.push(JSON.parse(await f.T('JSON.stringify(await SEA.line())')))}
  const n=rows[0].length,move=Array.from({length:n},(_,k)=>{const c=rows.map(r=>r[k]);return Math.max(...c)-Math.min(...c)}),steps=rows.map(r=>Math.max(...r.slice(1).map((x,i)=>Math.abs(x-r[i]))));
  console.log('horizon at 3 m, rows of '+f.h+': moves by',move.slice().sort((a,b)=>a-b)[n>>1],'on the mean,',Math.max(...move),'at most; from one column to the next at most',Math.max(...steps));await f.shot('horizon');await f.cam(null);
  // White: the share of the sea under foam, straight from above.
  console.log(await f.swap('waterOpen',[['vec4 haze=airTo(P,0.);','c=vec3(w.foam.x);vec4 haze=vec4(0.,0.,0.,1.);']]));const white=[];await f.at([X,'+300',Z,0,0]);await f.lens([X,300,Z],[X,0,Z+1],60);for(let i=0;i<8;i++){await f.wait(2.5);white.push(await f.T('await SEA.light()'))}console.log('white, percent:',white.map(x=>(100*x).toFixed(2)).join(' '));await f.shot('white');await f.cam(null);console.log(await f.swap('waterOpen'));
 }
 console.log('errors at the end:',JSON.stringify(await f.wrong()));await f.end();
};

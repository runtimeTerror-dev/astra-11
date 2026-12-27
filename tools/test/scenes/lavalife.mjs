// What lives on a lake of lava, and what it does to a craft: bubbles, fountains and floes that go down, each seen where it is heard, the heat of the skin
// ten metres over it, the light from below, the column of warm air, the river of canyon B. ONLY=life,heat,air,river,touch for some of it.
//   node tools/test/turn.mjs 170 node tools/test/fly.mjs tools/test/scenes/lavalife.mjs [out]
const L=[-10800,6300];
export default async f=>{
 const only=process.env.ONLY?.split(','),is=k=>!only||only.includes(k),over=h=>[L[0],'+'+h,L[1],0,0],say=(...a)=>console.log(...a);
 if(is('life')){
  await f.at(over(4),{wait:2});
  await f.run(`const own=T.lost.push;window.__heard=[];T.lost.push=function(...a){for(const e of a)if(/^(bubble|crust|throw)$/.test(e.type)){const S=T.seethe,near=e.type==='bubble'?S.bubbles.find(b=>b.on&&b.burst&&b.t-b.T<.1&&Math.hypot(b.p[0]-e.p[0],b.p[2]-e.p[2])<.1):e.type==='crust'?S.falls.find(o=>o.id&&o.t<.4&&Math.hypot(o.p[0]-e.p[0],o.p[2]-e.p[2])<1):S.state.spring;
   window.__heard.push([e.type,+T.clockNow.toFixed(2),!!near,+Math.hypot(e.p[0]-T.view.p[0],e.p[2]-T.view.p[2]).toFixed(1),+(e.r??e.size??0).toFixed(2)])}return own.apply(this,a)};window.__t0=T.clockNow`);
  await f.skip(60,{settle:.3});const h=await f.run('return window.__heard.map(e=>[e[0],+(e[1]-window.__t0).toFixed(2),...e.slice(2)])'),n=t=>h.filter(e=>e[0]===t);
  for(const t of ['bubble','crust','throw'])say(t,n(t).length,'in 60 s, first after',n(t)[0]?.[1]??'-','s, seen where heard',n(t).filter(e=>e[2]).length,'metres off',n(t).map(e=>e[3]).join(' '));
  // One floe on its way down, as the camera sees it.
  await f.run('T.seethe.quiet=true');await f.lens([L[0],'+5',L[1]],[L[0],'+-13',L[1]+40]);await f.wait(1.5);
  const o=await f.run('for(let i=0;i<40;i++){const o=T.seethe.founder();if(o)return [o.p[0]-T.view.p[0],o.p[2]-T.view.p[2],o.r];await new Promise(r=>setTimeout(r,100))}return null');say('goes down at',JSON.stringify(o));
  await f.strip('down',7,1.1);await f.run('T.seethe.quiet=false');await f.cam(null);
 }
 if(is('heat')){
  for(const h of [10,40]){
   await f.at(over(h),{wait:1.5});const a=[];for(let t=0;t<90;t+=6){await f.skip(6,{settle:.05});a.push(await f.run('return Math.round(Math.max(...T.hurt.parts.map(p=>p.on?p.heat:0)))'))}
   say('skin at',h,'m, kelvin every 6 s:',a.join(' '),'flux',await f.run('return T.lava.flux.toFixed(1)'),'lost',await f.run('return T.hurt.lost'));
  }
 }
 if(is('air')){
  await f.at(over(100),{wait:2});await f.skip(4,{settle:.2});
  say('air over the lake at +100, up in m/s every 60 m:',(await f.run(`const o=[],m=T.lava.mid;for(let i=-9;i<=9;i++)o.push(+T.flowAt([m[0],m[1]+100,m[2]+60*i])[1].toFixed(1));return o`)).join(' '),'column',await f.run('const l=T.seethe.lift;return [l.v,l.r,...l.lean].map(x=>+x.toFixed(1))'));
 }
 // How bright the river of canyon B is, at ten places of its way: mean red of what is molten within 250 m, and how much of the ground that is.
 if(is('river')){
  const W=[[42560,38970],[45045,42040],[45340,43650],[47300,45260]],o=[];
  for(let i=0;i<10;i++){
   const u=i/9*2.999,k=Math.floor(u),a=u-k,x=W[k][0]+(W[k+1][0]-W[k][0])*a,z=W[k][1]+(W[k+1][1]-W[k][1])*a;await f.at([x,'+30',z,35,0],{wait:.9});
   o.push(await f.run('const d=T.lava.felt?.d;if(!d)return [0,0,0];let a=0,b=0;for(let i=0;i<1024;i+=4){a+=d[i];b+=d[i+1]}return [a?+(b/a).toFixed(3):0,+(a/256).toFixed(2),+T.lava.lit.melted.toFixed(2)]'));
  }
  const r=o.filter(e=>e[1]>.004).map(e=>e[0]);say('canyon B, red of the melt, share of the ground, melted:',JSON.stringify(o),'least',Math.min(...r),'mean',+(r.reduce((a,b)=>a+b,0)/r.length).toFixed(3),'places with melt',r.length);
 }
 if(is('touch')){
  await f.at(over(1.2),{wait:.6});await f.skip(1.5,{settle:.1});await f.shot('touch');say('touching for 2 s: kelvin',await f.run('return Math.round(Math.max(...T.hurt.parts.map(p=>p.heat)))'),'pieces lost',await f.run('return T.hurt.parts.filter(p=>!p.on).length'));
 }
 say('gl',await f.run('return gl.getError()'));
};

// Lava from three metres, thirty, two hundred and from orbit, in the light of the disk and in the shade.
//   node tools/test/turn.mjs 150 node tools/test/fly.mjs tools/test/scenes/lava.mjs [out]      pictures; ONLY=lake3,river for some of them
//   W=2560 H=1600 COST=1 node tools/test/turn.mjs alone 90 node tools/test/fly.mjs tools/test/scenes/lava.mjs    milliseconds
const L=[-10800,6300],R=[-9300,2500],on=(p,h,a,down,far=300)=>{const r=a/57.29578;return [[p[0],'+'+h,p[1]],[p[0]+far*Math.sin(r),'+'+(h-far*Math.tan(down/57.29578)),p[1]+far*Math.cos(r)]]};
// name: place of the craft, or the lens by itself
export const VIEWS={lake:'lake',lake3:on(L,3,20,12),lake30:on(L,30,0,10),lake200:on(L,200,0,22),lakeDown:on(L,60,0,80),river:'river',river12:on(R,12,-35,8),river90:on(R,90,-35,35),
 canyon:'canyon',canyonC:'canyonC',volcano:'volcano2',fjord:'fjord',bay:[45600,'+20',-25200,297,-4],tongue:'tongue',orbit:'orbit',
 // from high above, and the slope before volcano 2 while it throws melt on it
 lake3k:on(L,3000,0,50,2500),lake6k:on(L,6000,0,55,4500),lake10k:on(L,10000,0,60,6000),
 // fields that slope: the foot of volcano 2, and hills covered with melt
 foot:on([-111500,-38000],900,275,24,2000),hills:on([1518,96200],500,180,14,2000),
 blast:async f=>{await f.cam(null);await f.at('volcano2',{wait:1});await f.run("T.volcano.auto=false;T.volcano.start(2,'blast')");await f.skip(8.4,{settle:.7})}};
const SAYS=`const L=T.lava,r=x=>+x.toFixed(3);return {melted:r(L.lit.melted),red:r(L.red||0),flux:r(L.flux),open:r(L.open),share:r(L.share),bare:r(L.bare),v:L.v.map(r),near:r(L.near),hot:[...L.spots].filter((x,i)=>i%4===2&&x>.3).length,most:r(Math.max(...[...L.spots].filter((x,i)=>i%4===2))),lift:r(T.seethe.lift.v),bubbles:T.seethe.bubbles.filter(b=>b.on).length}`;
export default async f=>{
 const only=process.env.ONLY?.split(',');
 for(const n in VIEWS){
  if(only&&!only.includes(n))continue;const v=VIEWS[n];
  if(typeof v==='function')await v(f);else if(typeof v==='string'||!Array.isArray(v[0])){await f.cam(null);await f.at(v,{wait:3})}else{await f.at([v[0][0],'+'+Math.max(400,+v[0][1].slice(1)),v[0][2],0,0],{wait:.2});await f.lens(...v);await f.sleep(3000)}
  if(process.env.COST)await f.cost(24);await f.shot(n);console.log(n,JSON.stringify(await f.run(SAYS)));
 }
 await f.cam(null);console.log('gl',await f.run('return gl.getError()'));
};

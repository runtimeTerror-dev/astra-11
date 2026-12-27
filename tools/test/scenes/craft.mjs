// The craft where it has to hold its own: from behind, from all sides, from the seat, in pieces, over ground and water, near the hole.
//   W=1600 H=1000 node tools/test/turn.mjs 150 node tools/test/fly.mjs tools/test/scenes/craft.mjs [out]
// SHOW=air,near,seat,torn,ground,water,mirror,stand,scrape,orbit,hole,wings,engines,entry picks some of it. Without it: the first five.
const orbit=(a,h,r=11,deg=50)=>[r*Math.sin(a)*Math.cos(h),r*Math.sin(h),r*Math.cos(a)*Math.cos(h),0,0,0,deg];
export const harm=s=>`T.hurt.parts.forEach((p,i)=>{const r=(i*.61803)%1;if(r<${s}&&/plate|cowl|door|flap/.test(T.craftKit.pieces[i].kind))p.on=false;else if(T.craftKit.pieces[i].kind!=='keel'){p.heat=600+1500*((i*.327)%1);p.burn=(i*.413)%1*.7;p.loose=(i*.733)%1*.4}})`,
 heal='T.resetHurt()';
const air=[-60,26,-5060,20.05,1.15];
const ALL={
 async air(f){
  await f.at(air,{wait:2.5});await f.shot('chase');
  for(const [n,...v] of [['side',1.15,.10],['front',2.55,.16],['above',.35,.60],['behind',.45,.10,15]]){await f.cam(orbit(...v));await f.wait(.6);await f.shot(n)}
  await f.at([-60,60,-5060,20.05,1.15],{wait:1});await f.cam(orbit(.5,-.65));await f.wait(.6);await f.shot('below');await f.cam(null);
  await f.at(air,{wait:.5});await f.run('T.craft.wing=0');await f.wait(2.4);await f.shot('shut');await f.cam(orbit(1.15,.10));await f.wait(.5);await f.shot('side_shut');await f.cam(null);await f.run('T.craft.wing=1');await f.wait(1.5);
 },
 // Close up: the places where a fine model has to hold what it promises.
 async near(f){
  await f.at(air,{wait:1.5});for(const [n,...v] of [['nozzle',2.7,1.9,7.2,1.5,.9,3.6,42],['mouth',1.9,.9,9.5,1.6,.3,3.8,40],['spine',1.3,2.7,4.6,0,.6,.8,50],['cabin',2.0,1.5,-4.3,0,.45,-2.6,45],['nose',-1.9,.6,-8.4,0,-.1,-5,45],['intake',3.7,1.9,-3.6,1.6,.5,0,50],['belly',2.2,-2.6,1,0,-.4,0,62]]){await f.cam(v);await f.wait(.6);await f.shot('near_'+n)}
  await f.cam(null);
 },
 async seat(f){
  await f.at(air,{wait:1.5});await f.run('T.view.seated=true');await f.wait(1.6);await f.shot('seat');
  const e=await f.T('craftKit.fixed.cabin'),[x,y,z]=e.slice(20,23),d=e.slice(8,11);await f.cam([x,y,-z,d[0],d[1],-d[2],44]);await f.wait(.5);await f.shot('dash');await f.cam(null);await f.run('T.view.seated=false');await f.wait(1);
 },
 async torn(f){
  await f.at(air,{wait:1.5});await f.run(harm(.35));await f.cam(orbit(.65,.30));await f.wait(.8);await f.shot('hurt');await f.run(harm(.5));await f.cam(orbit(-2.2,.25));await f.wait(.8);await f.shot('hurt2');await f.cam(null);await f.wait(.4);await f.shot('chase_hurt');await f.run(heal);
 },
 async ground(f){await f.at([-60,4.5,-5060,20.05,0],{wait:1.5});await f.cam(orbit(.9,.62,20));await f.wait(.8);await f.shot('ground');await f.cam(null)},
 async water(f){await f.at([177983,5,-32054,-40,0],{wait:2.5});await f.cam(orbit(.45,.10,15));await f.wait(1);await f.shot('water');await f.cam(null)},
 // Its picture in the ice of the lake and its shadow on the ground follow the wings.
 async mirror(f){
  for(const [n,p] of [['calm',[-60,6,-5060,20.05,0]],['shade',[-60,4.5,-5060,20.05,0]]])for(const w of [1,0]){await f.at(p,{wait:.3});await f.run('T.craft.wing='+w);await f.cam(n==='calm'?orbit(1.25,-.02,16):orbit(1.2,.75,19));await f.wait(2.4);await f.shot(n+(w?'_open':'_shut'))}
  await f.run('T.craft.wing=1');await f.cam(null);
 },
 // Cold on its skids, then the engines start, it rises, stands still in the air and settles again.
 async stand(f){
  await f.at([45,'+3',-5385,0,0],{wait:.2});await f.go();await f.run('delete T.craft.wing;T.chill();T.craftKit.move(0);const c=T.craft;c.power=0;c.still=99;c.p[1]=c.last.p[1]=T.surfaceAt(c.p[0],c.p[2])+T.shape.stand;c.v=[0,0,0]');
  await f.cam(orbit(2.35,.01,9.5));await f.wait(1.2);await f.shot('stand_front');await f.cam(orbit(.8,.10,13));await f.wait(.4);await f.shot('stand');const say=async k=>console.log('  '+k,JSON.stringify(await f.run('const c=T.craft;return {over:+(c.p[1]-T.surfaceAt(c.p[0],c.p[2])-T.shape.stand).toFixed(3),touch:c.touch,speed:+c.speed.toFixed(2),stuck:c.stuck,wing:+T.drive.wing.toFixed(2),power:+c.power.toFixed(2)}')));
  await say('stands');await f.keys('Space');await f.wait(.4);await f.keys();for(let i=0;i<5;i++){await f.wait(1);await f.shot('rise'+i);await say('rises')}
  await f.keys('KeyX');for(let i=0;i<3;i++){await f.wait(1);await say('sinks')}await f.shot('settled');await f.keys();await f.cam(null);await f.run('T.craft.wing=1');
 },
 // Into the ground at an angle, and along it.
 async scrape(f){
  await f.at([-60,'+9',-5060,20.05,-30],{wait:1,speed:140});await f.cam(orbit(1.0,.15,14));await f.clock(1/60);await f.strip('scrape',8,.12);await f.clock(0);await f.cam(null);console.log('  '+JSON.stringify(await f.run('return T.craft.touch')));
 },
 async hole(f){
  await f.go();await f.run('T.craft.wing=1;T.abyssAt({r:4,h:.06,phi:1.2})');await f.wait(1.5);await f.hud(true);await f.wait(.5);await f.shot('hole');
  await f.run(harm(.35)+';T.hurt.engines[1]=0');await f.wait(.5);await f.shot('hole_torn');await f.run('T.view.seated=true');await f.wait(1.5);await f.shot('hole_seat');await f.run('T.view.seated=false');await f.hud(false);await f.wait(1);await f.cam(orbit(.7,.25,12));await f.wait(.5);await f.shot('hole_side');await f.cam(null);await f.run(heal);
 },
 async orbit(f){await f.at('orbit',{wait:2.5});await f.shot('orbit');await f.cam(orbit(1.9,.25));await f.wait(.6);await f.shot('orbit_side');await f.cam(null)},
 async wings(f){
  await f.at(air,{wait:1.5});for(const [n,...v] of [['open',.55,.32,13],['back',0,.12,13]]){await f.cam(orbit(...v));for(let i=0;i<=5;i++){await f.run('T.craft.wing='+(1-i/5));await f.wait(i?.7:1.8);await f.shot('wings_'+n+i)}}
  await f.run('T.craft.wing=1');await f.cam(null);
 },
 async engines(f){
  await f.at(air,{wait:1.5});await f.keys('KeyW','ShiftLeft');await f.cam(orbit(.35,.22,10));await f.wait(1.5);await f.shot('burner');
  for(let i=0;i<4;i++){await f.run(`T.resetHurt();const s=T.craftKit.sockets('engine')[${i}];T.hurt.parts[s.piece].on=false;T.hurt.lost=1`);await f.wait(2.2);await f.shot('engine'+i+'_out')}
  await f.run(heal);await f.keys();await f.wait(2);await f.cam(null);
 },
 // The air that glows on the way down from space, held at three strengths, and the metal under it.
 async entry(f){
  const hold=h=>f.run(`Object.defineProperty(T.craft,'heat',{configurable:true,get:()=>${h},set(){}});T.craftKit.warm=undefined`);
  await f.at([0,30000,-5330,0,-6],{wait:1.2,speed:1500});
  for(const h of [.3,.65,1]){await hold(h);await f.wait(.5);await f.shot('entry_'+h)}
  await hold(.65);for(const [n,...v] of [['side',1.35,.10,13],['front',2.45,.22,12],['below',.6,-.45,13]]){await f.cam(orbit(...v));await f.wait(.4);await f.shot('entry_'+n)}
  await f.cam([4.2,2.4,.8,1.7,.7,-1.6,46]);await f.wait(.4);await f.shot('entry_pod');await f.cam(null);
  await f.run('T.view.seated=true');await f.wait(1.4);await f.shot('entry_seat');await f.run('T.view.seated=false');
  await f.run(harm(.35));await f.cam(orbit(.65,.30));await f.wait(.6);await f.shot('entry_torn');await f.cam(null);await f.run(heal+';delete T.craft.heat;T.craft.heat=0');
 },
};
export default async f=>{for(const k of (process.env.SHOW||'air,seat,torn,ground,water').split(','))await ALL[k](f)};

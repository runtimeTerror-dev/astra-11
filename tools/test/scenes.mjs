// The nine scenes the owner asked for, as films that can be taken again at any time, so that two versions can be laid side by side.
//   node tools/test/turn.mjs 170 node tools/test/scenes.mjs 1 [2 ...] [out=.test/scenes]      each gives a sheet <number>.jpg and its pictures
// `look` says what has to be there. Whoever judges reads it first and then looks at the single pictures at full size, not only at the sheet.
import fs from 'node:fs';import path from 'node:path';
import {fly} from './fly.mjs';
export const SCENES={
1:{title:'Engine ignition to full afterburner, Nox Valley',look:['dark and folded at first, small lamps','four engines light one after the other, each with a flicker on the ice','mouths narrow with thrust, wings open and lock','a held breath, then four blows, long flames with standing shocks, ground lit cold','afterwards glowing metal and a wisp'],
 async run(f){
  await f.at('valley');await f.run(`T.chill?.();T.craft.power=0;clearInterval(window.__pin);const c=T.craft;c.p[1]=c.last.p[1]=T.surfaceAt(c.p[0],c.p[2])+1.32`);
  await f.cam([4.6,.9,9.5,0,.2,0,46]);await f.wait(.05);await f.strip('1 ignition',8,.28);await f.wait(2.5);await f.shot('1 idle');
  await f.run('T.view.seated=true');await f.cam(null);await f.wait(1.6);await f.shot('1 seat');await f.run('T.view.seated=false');await f.wait(1.4);
  await f.shot('1 behind');await f.keys('KeyW');await f.strip('1 throttle',3,.7);await f.cam([10,1.2,3,0,0,3,52]);await f.keys('KeyW','ShiftLeft');await f.strip('1 burner side',4,.13);await f.cam(null);await f.wait(.5);await f.strip('1 burner',3,.5);
  await f.keys();await f.cam([1.6,.9,8,0,.1,2,40]);await f.wait(.15);await f.strip('1 let go',3,.6);await f.cam(null);
 }},
2:{title:'Nox Valley to Eye of the Storm, with the way the lens gets there',look:['a take-off, a turn towards the goal, a climb','nose along the motion all the way, wings lean only for turns','the drives gather, leap, sail, drop','braking against the way, and the still view stands without a second glide'],
 async run(f){
  await f.run('T.restart(null,0,T.places[0])');await f.wait(1.2);await f.shot('2 before');await f.run('T.travel(3)');
  let i=0;for(const t=f.T('clockNow');i<30;i++){await f.skip(i<4?.35:.85,{settle:.5});const s=await f.T(`JSON.stringify([T.trip.on,+(T.trip.k||0).toFixed(3),Math.round(T.craft.speed),Math.round(T.craft.p[1])])`);await f.shot('2 '+String(i).padStart(2,'0'),'2 '+s);if(!JSON.parse(s)[0])break}
  for(let k=0;k<3;k++){await f.wait(1.5);await f.shot('2 end '+k)}
 }},
3:{title:'Near approach to the black hole and flight through its disk',look:['at every distance as many threads as in the still views, never fog, never plain white','strands that pass are seen on the hull','no change of picture between far and near'],
 async run(f){
  const at=async(name,o,wait=1.2)=>{await f.run(`T.abyssAt(${JSON.stringify(o)});T.sense(0)`);await f.wait(wait);await f.shot('3 '+name)};
  await f.run('T.restart(null,0,T.places.find(p=>p.name==="Black Hole"))');await f.wait(1.5);await f.shot('3 still place');
  await at('r9',{r:9,h:.16,phi:1.2});await at('r6',{r:6,h:.10,phi:1.2});await at('r4',{r:4,h:.06,phi:1.2});await at('r3',{r:3,h:.045,phi:1.2});await at('r2.2',{r:2.2,h:.03,phi:1.2});await at('r1.6',{r:1.6,h:.03,phi:1.2});
  await at('along',{r:3,h:.03,phi:1.2,yaw:1.4});await at('over the plain',{r:3.4,h:.02,phi:2.4,yaw:-1.5,pitch:-.05});await f.run(`T.abyssAt({r:3.2,h:.03,phi:1.2,yaw:.5,pitch:-.12});T.sense(0)`);await f.keys('KeyW');await f.strip('3 through',5,.5);await f.keys();
 }},
4:{title:'Fast and low over the ocean',look:['swell against the horizon, long and short waves, a broken path of light','below 20 m the water answers: a trough, two sheets of spray, foam that stays behind as a road','with the burner four white furrows','no tile that repeats, no seam at the horizon'],
 async run(f){
  await f.at('sea');await f.shot('4 standing');await f.at('seaHigh');await f.shot('4 from 60 m');
  await f.at([139502,'+8',-54932,90,0],{speed:180,wait:1});await f.keys('KeyW');await f.strip('4 low',4,.7);await f.cam([16,3,-4,0,0,14,60]);await f.wait(.1);await f.strip('4 side',2,.5);await f.cam([0,7,-26,0,0,40,62]);await f.wait(.1);await f.shot('4 looking back');
  await f.cam(null);await f.keys('KeyW','ShiftLeft');await f.wait(1.4);await f.strip('4 burner',2,.5);await f.cam([0,12,-30,0,0,60,62]);await f.wait(.1);await f.shot('4 burner back');await f.cam(null);await f.keys();
  await f.at([139502,'+5',-54932,90,0],{speed:0,wait:3});await f.cam([9,3.5,12,0,-1,0,55]);await f.wait(.2);await f.shot('4 hover');await f.cam(null);await f.run('T.view.seated=true');await f.at([139502,'+10',-54932,30,0],{speed:200,wait:1});await f.wait(1);await f.shot('4 seat');await f.run('T.view.seated=false');
 }},
5:{title:'Along a coast with waves breaking on rocks',look:['swells turn to the shore, rise, lean and break','water runs up the rock and pours back, wet rock is dark and shines','spray stands over the rocks and drifts off','foam that belongs to the breakers'],
 async run(f){
  for(const [n,p] of [['A',[23779,'+60',-45459,0,-8]],['A right',[23779,'+60',-45459,90,-8]],['A back',[23779,'+60',-45459,180,-8]],['A left',[23779,'+60',-45459,270,-8]],['B',[110400,'+50',-43506,0,-8]],['B back',[110400,'+50',-43506,180,-8]],['C',[-88428,'+50',-127197,0,-8]],['C back',[-88428,'+50',-127197,180,-8]]]){await f.at(p,{wait:1.6});await f.shot('5 '+n)}
  await f.at([23779,'+12',-45459,90,-4]);await f.strip('5 low',4,1.2);
  // Where the light of the disk falls on the breakers: rocks in the open sea, a wall with clefts, and low along the foot of a cliff.
  for(const [n,p,k] of [['rocks',[108992,'+7',-43589,123,-2],3],['wall',[25091,'+8',-45367,198,0],3]]){await f.at(p,{wait:1.6});await f.strip('5 '+n,k,1.5)}
  await f.at([21905,'+9',-45235,264,-2],{speed:90,wait:1.2});await f.strip('5 along the surf',4,1.1);
 }},
6:{title:'Rivers and lakes of lava',look:['slow, thick, alive: plates that crack, turn and are swallowed','white-hot where it tears, dull red where it cools, never flat orange','bubbles that dome and burst','walls and the belly of the craft glow with it, the air above it swims'],
 async run(f){
  await f.at('lake');await f.strip('6 lake',3,1.5);for(const n of ['lakeHigh','river','canyon','canyonC','fjord','tongue']){await f.at(n,{wait:1.7});await f.shot('6 '+n)}
  await f.at([-10800,'+10',6300,0,0],{speed:140,wait:1});await f.keys('KeyW');await f.strip('6 over the lake',3,.7);await f.keys();await f.at([-10800,'+3',6300,0,0],{speed:0,wait:1});await f.cam([7,-.6,9,0,.3,0,50]);await f.wait(.3);await f.shot('6 belly');await f.cam(null);
 }},
7:{title:'A great eruption',look:['light first, the blow later','a dome of condensed air and a ring of dust run outward','a column that boils, lit from below in orange and from the side in gold, lightning inside','bombs with trails that burst on the slopes, lava that finds its way down','the mountain is itself again afterwards'],
 async run(f){
  await f.at('volcano2');await f.shot('7 before');await f.run(`T.volcano?.start?.(2,'blast')`);let t=0;for(const s of [1,2.5,5,9,15,25,40,60]){await f.skip(Math.max(0,s-t-.8),{settle:Math.min(.8,s-t)});t=s;await f.shot('7 +'+s+' s')}
  await f.at('volcano0');await f.shot('7 number 0');await f.at('volcano44');await f.shot('7 number 44');await f.at('volcano25');await f.shot('7 number 25');await f.at('volcano36');await f.shot('7 number 36');
 }},
8:{title:'A pyroclastic flow comes down',look:['part of the column falls back and becomes a river of ash and gas that keeps to the valleys','as high as a tower, billowing at the front, dark red at its foot','it reaches the craft, the picture goes dark, it is thrown about','over the water a wall of steam'],
 async run(f){
  await f.at('volcano2');await f.run(`T.volcano?.start?.(2,'fall')`);let t=0;for(const s of [10,20,30,40,50,60,75,90]){await f.skip(s-t-.8);t=s;await f.shot('8 +'+s+' s')}
 }},
9:{title:'Through ash, smoke and hot air',look:['light turns brown, then dark red','grit on the glass, small blue fire on the tips','engines stumble','out into the gold light again','the air over the lava swims'],
 async run(f){
  await f.at([-26500,'+500',-1900,0,0],{speed:120,wait:1.4});await f.keys('KeyW');await f.strip('9 into the column',7,.8);await f.keys();
  await f.at([-26500,'+260',-1400,0,-10],{wait:1.6});await f.shot('9 over the crater');await f.run('T.view.seated=true');await f.at([-26500,'+420',-1500,0,0],{speed:60,wait:1.6});await f.shot('9 seat');await f.run('T.view.seated=false');
  await f.at([-10800,'+14',6300,0,-3]);await f.shot('9 hot air');await f.at('clouds');await f.shot('9 cloud');await f.at('deck');await f.shot('9 deck');
 }}};
if(process.argv[1]&&path.basename(process.argv[1])==='scenes.mjs'){
 const args=process.argv.slice(2),out=(args.find(a=>a.startsWith('out='))||'out=.test/scenes').slice(4),wanted=args.filter(a=>SCENES[a]);let f,bad=0;
 try{
  f=await fly({out});
  for(const n of wanted){
   const S=SCENES[n],before=fs.readdirSync(f.out).length;console.log('\nScene '+n+': '+S.title);for(const l of S.look)console.log('  - '+l);
   f.fresh();try{await S.run(f)}catch(e){bad++;console.log('  FAILED',String(e.stack||e).slice(0,600))}
   await f.keys();await f.cam(null);await f.clock(0);await f.pace(1.5);if(await f.wrong())bad++;await f.sheet(0,0,n);
  }
 }catch(e){bad++;console.log(String(e.stack||e).slice(0,2000))}
 if(f)await f.c.close();process.exit(bad?1:0);
}

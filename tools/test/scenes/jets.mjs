// Everything the engines do, for the eye. SET picks: still (the streams from all sides), high, orbit, disk, void (thrust and burner in the gas of the disk
// and in orbit, as a pilot sees them), start (cold mouths, then ignition frame by frame), burner (on and off, frame by frame), ground (low over ice, rock and ash), back (thrust against the way), puffs (the small thrusters), trails, mist, ill, far, again (ten entries), cost. Without it the first five.
//   SET=still,high W=1600 H=1000 node tools/test/turn.mjs 175 node tools/test/fly.mjs tools/test/scenes/jets.mjs .test/jets
// STAND=1 puts plain shells round the mouths, for a craft that has no nozzles there yet. DENSE=1 films twice as many pictures. LOOKS=near,side keeps
// only these views of start and burner.
import {stand} from '../jets/stand.mjs';
export default async f=>{
 const want=(process.env.SET||'still,high,orbit,start,burner').split(','),on=n=>want.includes(n),seen=n=>!process.env.LOOKS||process.env.LOOKS.split(',').includes(n);
 const hold=o=>f.run(`T.jets.hold=${JSON.stringify(o)}`),full={push:1,burn:1,open:.95,hot:1850},dry={push:1,burn:0,open:.12,hot:1250},idle={push:0,burn:0,open:.62,hot:900};
 const look={behind:null,mouths:[1.6,.9,8,0,.1,2,40],side:[10,1.2,3,0,0,3,52],left:[-10,1.2,3,0,0,3,52],wide:[24,3,14,0,-.5,14,62],quarter:[8,3.2,14,0,-.4,5,50],ahead:[5,1,-13,0,0,3,46]};
 const see=async(tag,names)=>{for(const n of names){await f.cam(look[n]);await f.wait(.25);await f.shot(tag+' '+n)}await f.cam(null)};
 if(+process.env.STAND)await stand(f);
 if(on('still')){
  await f.at([0,'+7',-5330,0,0],{wait:2.5});await hold(full);await f.wait(.6);await see('full',['behind','mouths','side','left','wide','quarter','ahead']);
  await hold(dry);await f.wait(.6);await see('dry',['behind','mouths','side']);await hold(idle);await f.wait(.6);await see('idle',['behind','mouths','side']);
  await hold(full);await f.run('T.view.seated=true');await f.wait(1.2);await f.shot('full seat');await f.run('T.view.seated=false');await f.wrong();
 }
 if(on('high')){await hold(full);await f.at([0,9000,-5330,0,0],{wait:2.5});await see('high',['behind','mouths','wide'])}
 if(on('orbit')){await hold(full);await f.at('orbit',{wait:3});await see('orbit',['behind','mouths','wide'])}
 if(on('disk')){await hold(full);await f.run('T.restart(null,0,T.places.find(p=>p.name==="Black Hole"))');await f.wait(1.5);await f.run('T.jets.hold=null');
  for(const [r,h] of [[9,.2],[6,.10],[3,.05],[2.2,.05]]){
   await f.run(`T.abyssAt({r:${r},h:${h},phi:1.2});T.sense(0)`);await f.keys('KeyW');await f.wait(1.8);await f.shot(`disk ${r} thrust`);console.log(`disk ${r} `+JSON.stringify(await f.run('return {push:[...T.drive.push].map(x=>+x.toFixed(2)),gain:T.iris?.gain,long:T.streams.length.map(x=>+x.toFixed(1)),half:T.aura?.along}')));
   await f.keys('KeyW','ShiftLeft');await f.wait(1.2);await f.shot(`disk ${r} burner`);if(r!==9){await f.cam(look.wide);await f.wait(.1);await f.shot(`disk ${r} wide`);await f.cam(null)}await f.keys();
  }
  await f.wrong();
 }
 if(on('void')){
  await f.run('T.restart(null,0,T.places.find(p=>p.name==="Black Hole"))');await f.wait(1.5);await f.run(`T.abyssAt({r:3.2,h:.03,phi:1.2,yaw:.5,pitch:-.12});T.sense(0)`);await f.keys('KeyW');await f.strip('through',5,.5);await f.keys('KeyW','ShiftLeft');await f.wait(1.2);await f.shot('through burner');await f.keys();
  await f.at('orbit',{wait:2.5});await f.shot('orbit idle');for(const [n,k] of [['thrust',['KeyW']],['burner',['KeyW','ShiftLeft']]]){await f.keys(...k);await f.wait(1.6);await f.shot('orbit '+n);await f.cam(look.side);await f.wait(.1);await f.shot(`orbit ${n} side`);await f.cam(null)}await f.keys();await f.wrong();
 }
 if(on('sea')){await hold(full);await f.at([139502,'+9',-54932,90,0],{speed:240,wait:1});await f.keys('KeyW','ShiftLeft');await f.wait(2.4);await f.shot('sea behind');await f.cam(look.wide);await f.wait(.2);await f.shot('sea wide');await f.cam(null);await f.keys()}
 await f.run('T.jets.hold=null');await f.cam(null);
 // Frame by frame: the clock runs so many pictures and then stands while one is taken.
 const run=(cond,most)=>f.ev(`(async()=>{const T=A.flight.T;__clock(1/60);for(let i=0;i<${most}&&!(${cond});i++)await new Promise(r=>requestAnimationFrame(r));__clock(1e-7)})()`);
 // Then it waits a few pictures more, as the eye does, so that the noise in smoke and light is averaged.
 const calm='(async()=>{for(let i=0;i<9;i++)await new Promise(r=>requestAnimationFrame(r))})()';
 const film=async(name,n,dt)=>{if(process.env.DENSE){n*=2;dt/=2}for(let i=0;i<n;i++){if(i)await run('0',Math.round(60*dt));await f.ev(calm);await f.shot(name+'_'+String(i).padStart(2,'0'),name+' '+(i*dt).toFixed(2)+' s')}await f.clock(1/60)};
 const cold=async cam=>{await f.at('valley',{wait:1.2});await f.run(`T.chill();T.craft.power=0;clearInterval(window.__pin);const c=T.craft;c.p[1]=c.last.p[1]=T.surfaceAt(c.p[0],c.p[2])+1.32`);await f.cam(cam)};
 if(on('start'))for(const [n,cam] of [['near',[4.6,.9,9.5,0,.2,0,46]],['side',[8.5,.6,6.5,0,-.2,5,50]],['wide',[16,5,20,0,-1,4,58]]].filter(o=>seen(o[0]))){
  await f.clock(1/60);await cold(cam);await run('0',4);await f.shot('cold '+n);await run('T.drive.lit[0]>0',400);await run('0',2);await film('start '+n,n==='near'?12:5,n==='near'?.10:.24);if(n==='near'){await f.wait(1.5);await f.shot('start near after')}await f.clock(0);await f.wrong();
 }
 if(on('burner'))for(const [n,cam] of [['side',[11,1.4,6,0,0,6,58]],['behind',null],['mouths',[1.6,.9,8,0,.1,2,40]]].filter(o=>seen(o[0]))){
  await f.at([0,'+9',-5330,0,0],{speed:90,wait:1.5});await f.keys('KeyW');await f.wait(1.2);await f.cam(cam);await f.clock(1/60);await f.keys('KeyW','ShiftLeft');await run('T.streams.kick[0]>.85',300);await film('on '+n,n==='side'?8:5,n==='side'?.085:.14);
  await f.wait(.7);await f.shot('burning '+n);await f.keys('KeyW');await run('T.streams.off[0]',300);await film('off '+n,n==='side'?6:5,n==='mouths'?.35:.12);await f.clock(0);await f.keys();await f.cam(null);await f.wrong();
 }
 // Low over ice, rock and ash: what the streams blow off. find looks within three hundred metres of a place for level ground of one kind.
 const find=async(x,z,kind)=>{await f.at([x,'+30',z,0,0],{wait:1.2});return f.run(`const kind='${kind}',e=T.view.p,v=T.landVars(e),at4=v.landAt,n=T.land.side,fb=gl.createFramebuffer(),px=new Uint8Array(4),part=u=>Math.floor((u-Math.floor(u))*n);let best=null;gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
  for(let i=0;i<420;i++){
   const a=i*2.39996,r=15*Math.sqrt(i),x=${x}+r*Math.sin(a),z=${z}+r*Math.cos(a),q=[x-e[0],z-e[2]],l=Math.floor(Math.min(Math.max(Math.max(1,Math.log2(Math.max(1,Math.max(Math.abs(q[0]),Math.abs(q[1])))/at4[3])+1),at4[0]),at4[1])+.5)%11,t=v.tiles.slice(4*l,4*l+4);
   gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T.land.soil.tex,0,l);gl.readPixels(part(t[0]+q[0]*t[2]),part(t[1]+q[1]*t[2]),1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);
   const h=T.surfaceAt(x,z),steep=Math.max(...[0,1,2,3,4,5].map(k=>Math.abs(T.surfaceAt(x+9*Math.sin(k*1.05),z+9*Math.cos(k*1.05))-h)))/9,[melt,,ash,ice]=[...px].map(b=>b/255),s=(kind==='ash'?ash:kind==='ice'?ice:(1-ash)*(1-ice))-3*melt-1.6*steep-(T.wetAt(x,z)?2:0);
   if(!best||s>best.s)best={s:+s.toFixed(2),x:Math.round(x),z:Math.round(z),melt:+melt.toFixed(2),ash:+ash.toFixed(2),ice:+ice.toFixed(2),steep:+steep.toFixed(2)};
  }
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(fb);return best`)};
 if(on('ground')){
  const low={back:[0,2.2,9,0,-.6,-6,62],aside:[13,1.6,4,0,-.9,5,60],over:[9,9,18,0,-1,6,58]};
  await f.clock(1/60);
  const rock=await find(-6200,-2600,'rock'),ash=await find(-21000,-9000,'ash');console.log('rock '+JSON.stringify(rock)+' ash '+JSON.stringify(ash));
  for(const [n,p] of [['ice',[-60,'+3',-5330,0,0]],['rock',[rock.x,'+3',rock.z,-35,0]],['ash',[ash.x,'+3',ash.z,300,0]]]){await f.at(p,{wait:1});for(const k of ['aside','over']){await f.cam(low[k]);await f.wait(k==='aside'?1.6:.1);await f.shot(`hover ${n} ${k}`)}}
  await f.at([0,'+2.4',-5330,0,0],{wait:1,speed:0});await f.cam(low.over);await f.keys('Space');await f.strip('rise',4,.35);await f.keys();
  // Fast and low at one height over the ground, whatever it does: nobody flies so even by hand.
  await f.run(`T.add({name:'pin',order:-99,tick(dt){if(!window.__low)return;const c=T.craft;let s=-1e9;for(let i=0;i<=3;i++)s=Math.max(s,T.surfaceAt(c.p[0]+c.v[0]*.025*i,c.p[2]+c.v[2]*.025*i));window.__y=window.__y===undefined?s:window.__y+(s-window.__y)*Math.min(1,dt*24);c.p[1]=c.last.p[1]=Math.max(window.__y,T.surfaceAt(c.p[0],c.p[2]))+window.__low;c.v[1]=0}})`);
  for(const [n,p] of [['ice',[0,'+5',-6200,0,0]],['ash',[ash.x,'+5',ash.z,300,0]]]){
   await f.run('window.__y=undefined');await f.at(p,{speed:170,wait:.3});await f.run('window.__low=3.5');await f.keys('KeyW');await f.wait(1.3);await f.cam(null);await f.wait(.1);await f.shot(`low ${n} behind`);await f.cam(low.aside);await f.wait(.1);await f.shot(`low ${n} aside`);await f.cam(low.back);await f.wait(.1);await f.shot(`low ${n} ahead`);
   await f.keys('KeyW','ShiftLeft');await f.cam(low.over);await f.wait(.9);await f.shot(`burn ${n} over`);await f.cam(low.aside);await f.wait(.1);await f.shot(`burn ${n} aside`);await f.cam(null);await f.wait(.1);await f.shot(`burn ${n} behind`);await f.keys();await f.run('window.__low=0');
  }
  await f.clock(0);await f.cam(null);await f.wrong();
 }
 // Thrust against the way: over the ground and in space.
 if(on('back')){
  const back={quarter:[8,2.6,11,0,-.4,-1,52],front:[7,1.6,-11,0,-.2,-1,52],side:[11,1.2,-1,0,0,-1,56]};
  await f.clock(1/60);await f.at([0,'+3.4',-5330,0,0],{wait:.6});await hold({push:0,burn:0,back:.9,open:.5,hot:1200});await f.wait(1.1);for(const k in back){await f.cam(back[k]);await f.wait(.1);await f.shot('back ice '+k)}await f.cam(null);await f.wait(.1);await f.shot('back ice behind');
  await f.at('orbit',{wait:.8});await f.wait(.4);for(const k of ['quarter','front']){await f.cam(back[k]);await f.wait(.1);await f.shot('back orbit '+k)}await f.cam(null);await f.wait(.1);await f.shot('back orbit behind');await hold(null);await f.clock(0);await f.wrong();
 }
 // The small thrusters: asked for by hand, then as the craft uses them by itself.
 if(on('puffs')){
  const see_={quarter:[7,2.6,10,0,-.2,-1,54],front:[6,2.4,-10,0,0,1,54]};await f.clock(1/60);
  for(const [n,p] of [['ice',[0,'+3.4',-5330,0,0]],['orbit','orbit']]){
   await f.at(p,{wait:.8});for(const [k,w] of [['pitch',[1.4,0,0]],['yaw',[0,1.4,0]],['roll',[0,0,1.4]]]){await f.run(`T.valves.ask=${JSON.stringify(w)}`);await f.cam(see_[k==='yaw'?'front':'quarter']);await f.wait(.24);await f.shot(`puff ${n} ${k}`)}await f.run('T.valves.ask=null');await f.wait(.6);
  }
  await f.at([0,'+3.4',-5330,0,0],{wait:.8,speed:0});await f.cam(see_.quarter);await f.run('window.__puffs=[];T.add({name:"puffs seen",order:99,event(e){if(e.type==="puff")window.__puffs.push([e.i,+e.force.toFixed(2),+T.clockNow?.toFixed?.(2)])}})');
  await f.keys('KeyD');await film('turn',8,.067);await f.keys();await film('turn end',6,.067);console.log('puffs '+JSON.stringify(await f.run('return window.__puffs')));await f.clock(0);await f.cam(null);await f.wrong();
 }
 // What stays behind in the air.
 if(on('trails')){
  await f.clock(1/60);await f.at([0,9500,-5330,0,0],{speed:260,wait:.4});await f.keys('KeyW');await f.skip(6);console.log('load straight on '+await f.T('trails.load')+' cold '+await f.T('trails.cold'));await f.shot('trails behind');await f.cam([60,14,40,0,0,60,62]);await f.wait(.1);await f.shot('trails side');await f.cam([14,40,-60,0,0,90,60]);await f.wait(.1);await f.shot('trails ahead');await f.cam(null);await f.at('orbit',{wait:.6});await f.run('T.trails.hold=1');await f.wait(.2);await f.shot('road behind');await f.cam([24,5,-22,0,0,24,62]);await f.wait(.1);await f.shot('road side');await f.run('T.trails.hold=null');await f.cam(null);
  await f.at([0,'+260',-5330,0,0],{speed:250,wait:.4});await f.keys('KeyW','KeyD');await f.wait(1.1);console.log('load in a hard turn '+await f.T('trails.load'));await f.shot('tips behind');await f.cam([16,7,16,0,0,8,60]);await f.wait(.1);await f.shot('tips quarter');await f.cam(null);await f.keys();await f.clock(0);await f.wrong();
 }
 if(on('mist')){
  await f.clock(1/60);await f.at([0,'+120',-5330,0,0],{speed:250,wait:.6});const see_={behind:null,side:[17,1.5,2,0,0,2,56],quarter:[13,4,14,0,0,2,56],ahead:[7,2,-15,0,0,0,52]};
  if(want.length<4)await hold(full);
  for(const [n,o] of [['skirt',{skirt:1,sheets:0}],['sheets',{skirt:0,sheets:1}]]){await f.run(`T.mist.hold=${JSON.stringify(o)}`);for(const k in see_){await f.cam(see_[k]);await f.wait(k==='behind'?.7:.1);await f.shot(n+' '+k)}}
  await f.run('T.mist.hold=null');await hold(null);await f.cam(null);await f.clock(0);await f.wrong();
 }
 // An engine that is ill, dies and is lit again.
 if(on('ill')){
  await f.clock(1/60);await f.at([0,'+70',-5330,0,0],{speed:120,wait:.8});await f.keys('KeyW');await f.wait(.6);const see_=[7,1.6,13,.6,.2,0,46];
  await f.cam(see_);await f.run('T.hurt.engines[1]=.3');await f.wait(.7);await film('sick',6,.15);await f.cam([9,2.4,-9,0,0,0,52]);await f.wait(.2);await f.run('T.ill.ask={i:1,force:1}');await run('0',2);await film('choke',8,.034);await f.cam(see_);await f.run('T.hurt.engines[1]=0');await film('dies',10,.25);await f.run('T.hurt.engines[1]=1');await run('T.drive.lit[1]>0',400);await film('relit',8,.07);
  await f.cam(null);await f.keys();await f.clock(0);await f.wrong();
 }
 // One light far away: no flicker, no sparkle.
 if(on('far')){
  await f.clock(1/60);await f.at([0,'+300',-5330,0,0],{speed:0,wait:.6});await hold(full);for(const [d,deg] of [[120,26],[500,16],[2000,8],[8000,4]]){await f.cam([d*.5,d*.12,d*.86,0,0,0,deg]);await f.wait(.4);await f.strip('far '+d,4,1/60)}await hold(null);await f.cam(null);await f.clock(0);await f.wrong();
 }
 // Ten times out of the flight and back in: what is made is given back, and nothing of the last flight is left.
 if(on('again')){
  await f.run(`const n=window.__made={};for(const k of ['Texture','Buffer','Framebuffer','Renderbuffer','Program','VertexArray','Query']){const a=gl['create'+k],b=gl['delete'+k];n[k]=0;gl['create'+k]=(...x)=>{n[k]++;return a.apply(gl,x)};gl['delete'+k]=o=>{if(o)n[k]--;return b.call(gl,o)}}`);let was='';
  for(let i=0;i<10;i++){
   await hold(full);await f.wait(.4);await hold(null);await f.ev('void A.flight.T.exit()');await f.sleep(700);await f.ev('void A.flight.enter()');for(let k=0;k<200;k++){await f.sleep(100);if(await f.ev('A.flight.state')!=='load')break}
   await f.wait(.6);const now=JSON.stringify(await f.run('return {...window.__made,sources:T.grains.sources.size,systems:T.systems.length,alive:T.grains.alive>0,road:T.trails.road,fires:T.streams.fire.map(x=>+x.toFixed(2))}'));console.log(`entry ${i+2} ${now}`);was=now;
  }
  await f.wait(3);await f.shot('after ten entries');await f.wrong();
 }
 if(on('cost')){await f.at([0,'+7',-5330,0,0],{wait:2.5});await hold(full);await f.wait(.6);await f.cost(60);await f.cam(look.quarter);await f.wait(.3);await f.cost(60);await f.cam(null);await hold(null)}
 await f.wrong();
};

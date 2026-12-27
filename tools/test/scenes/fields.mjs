// An example for whoever builds the world: grains that are born out of the ground itself. Nobody lists places. A source says what kind of
// ground suits it (soil: melt, folds, ash, ice; land: bare rock; sea; crest: where a wave stands up), and the card looks for it.
//   node tools/test/turn.mjs 150 node tools/test/fly.mjs tools/test/scenes/fields.mjs .test/fields
const FIELDS={
 // Embers over open melt. They rise with the heat of it, and melt that takes them back swallows them.
 embers:{at:'lakeHigh',kind:'ember',rate:900,o:{shape:'field',r:160,soil:[1,0,0,0],land:0,fast:[.4,2.4],spread:2,lift:5,heat:[.6,1],life:[2.5,7],size:[.010,.030],cover:1}},
 // Ash that the wind lifts off slopes, in veils close over the ground.
 ash:{at:'volcano0',kind:'dust',rate:260,o:{shape:'field',r:120,soil:[0,0,1,0],land:0,hue:1,fast:[1,5],way:[.8,0,.6],spread:.3,lift:.8,size:[.9,2.6],life:[2.5,6],cover:.12,vary:.3}},
 // Powder that creeps over the ice.
 powder:{at:'valley',kind:'mist',rate:320,o:{shape:'field',r:70,soil:[0,0,0,1],land:0,hue:1,fast:[3,9],way:[.8,0,.6],spread:.12,lift:.35,size:[.6,1.8],life:[1.6,4],cover:.10,vary:.2}},
 // Spray off the crests, as soon as the sea has waves.
 crests:{at:'seaHigh',kind:'spray',rate:500,o:{shape:'field',r:120,soil:[0,0,0,0],land:0,crest:1,fast:[2,9],way:[.8,.25,.6],spread:.2,lift:1.5,size:[.25,.8],life:[.8,2],cover:.2,tint:[.85,.9,.95]}},
};
export default async f=>{
 await f.clock(1/60);
 for(const [name,x] of Object.entries(FIELDS)){
  await f.at(x.at,{wait:1.2});
  // made once, moved along with the craft, ended when it is over
  await f.run(`const s=T.source(${JSON.stringify(x.kind)},${JSON.stringify(x.o)}),p=T.craft.p;s.p=[p[0]+60*Math.sin(T.craft.yaw),0,p[2]+60*Math.cos(T.craft.yaw)];s.rate=${x.rate};window.__field=s`);
  await f.skip(4,{settle:.3});await f.shot(name);console.log(name+': '+await f.T('grains.alive')+' alive');await f.run('window.__field.end();window.__field=null');
 }
 await f.clock(0);await f.wrong();
};

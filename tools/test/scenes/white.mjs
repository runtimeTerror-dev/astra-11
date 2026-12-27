// The white fire of Double Boost beside plain boost, for the eye and for the clock: the same place, the same lens, one after the other.
//   node tools/test/turn.mjs 120 node tools/test/fly.mjs tools/test/scenes/white.mjs .test/white
//   COST=1 W=2560 H=1600 node tools/test/turn.mjs alone 110 node tools/test/fly.mjs tools/test/scenes/white.mjs .test/white      milliseconds of the two on the card and on the processor, at full scale, nobody else on the card
// The moment itself, breath, blow and end, is filmed by tools/test/moment.mjs.
const LOOK={behind:null,mouths:[1.6,.9,8,0,.1,2,40],side:[10,1.2,3,0,0,3,52],quarter:[8,3.2,14,0,-.4,5,50],wide:[24,3,14,0,-.5,14,62],ahead:[5,1,-13,0,0,3,46],trail:[9,3,120,0,0,60,64],over:[4,60,60,0,0,60,64]};
const PLACE={valley:[0,'+70',-5330,0,2],sea:[139502,'+9',-54932,90,0],high:[0,12000,-5330,0,4],orbit:'orbit'};
export default async f=>{
 const places=(process.env.PLACES||'valley,high,orbit').split(','),views=(process.env.LOOKS||(process.env.COST?'behind,quarter':'behind,mouths,quarter,wide')).split(','),sum={};
 await f.run('T.setDetail("",3);T.volcano.auto=false'+(process.env.COST?';T.prefs.scale=1':'')); // or the governor would give each of the two another size
 for(const p of places){
  for(const kind of ['boost','white']){
   await f.at(PLACE[p],{speed:p==='orbit'?1500:p==='high'?700:300,wait:1.2});await f.run('T.craft.energy=100');await f.keys('KeyW','ShiftLeft');await f.wait(1.3);
   // The charge does not run out while it is looked at, and it stays where it is for the clock.
   await f.run(`T.craft.burst.phase=${JSON.stringify(kind==='white'?'burn':'ready')};window.__full=setInterval(()=>{const c=T.craft;c.energy=100;${kind==='white'?"T.jets.hold={push:1,burn:1,open:1,over:1,hot:2280}":"T.jets.hold={push:1,burn:1,open:.95,over:0,hot:1850}"}},4)`);await f.wait(1.2);
   for(const v of views){
    await f.cam(LOOK[v]);await f.wait(.3);if(!process.env.COST)await f.shot(`${p} ${v} ${kind}`);
    if(process.env.COST){const t=await f.cost(60),mine=t.each.filter(x=>/^(jet|craftTrails|grain|spark|plasma)/i.test(x[0])),k=`${p} ${v}`;(sum[k]??={})[kind]={all:t.ms,mine:mine.reduce((a,b)=>a+b[1],0),each:Object.fromEntries(t.each)};
     if(v===views[0]){const w=await f.work(1.5);sum[k][kind].script=w.ms;sum[k][kind].part=w.each.filter(x=>/^(jets|white|trails|grains|lamps)/.test(x[0])).reduce((a,b)=>a+b[1],0)}}
   }
   await f.cam(null);await f.run('clearInterval(window.__full);T.jets.hold=null');await f.keys();
  }
 }
 for(const [k,{boost:a,white:b}] of Object.entries(sum)){const more=Object.keys({...a.each,...b.each}).map(n=>[n,(b.each[n]||0)-(a.each[n]||0)]).filter(x=>Math.abs(x[1])>.03).sort((x,y)=>y[1]-x[1]);
  console.log(`${k}: streams, threads, grains ${a.mine.toFixed(2)} ms at boost, ${b.mine.toFixed(2)} ms at Double Boost; the whole picture ${a.all.toFixed(2)} and ${b.all.toFixed(2)}${a.script?`; processor, jets, trails and grains ${a.part.toFixed(3)} and ${b.part.toFixed(3)} ms of ${a.script.toFixed(2)} and ${b.script.toFixed(2)}`:''}. Changed: `+more.map(([n,v])=>n+' '+(v>0?'+':'')+v.toFixed(2)).join(', '))}
 await f.wrong();
};

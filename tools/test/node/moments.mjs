// What everybody else reads of Double Boost, craft.over, wind, punch, lasts, burst, drive.over and the events, holds at every moment: whatever is pressed and
// whatever comes between, a new flight, another place, a crash, a pause, a journey, dead engines, a repair, the edge of the hole.
//   node tools/test/node/moments.mjs [seeds] [-show]
import {world,begin,keys} from '../lab/rig.mjs';
const show=process.argv.includes('-show'),seeds=+process.argv.find(a=>/^\d+$/.test(a))||8;let bad=0;const met={},say=(what,seed,t,seen)=>{bad++;if((met[what]=(met[what]||0)+1)<4)console.log('BAD  '+what+'  seed '+seed+' at '+t.toFixed(2)+' s  '+seen)};
const done={};let lights=0,secs=0;
for(let seed=1;seed<=seeds;seed++){
 let n=seed*7919;const dice=()=>(n=n*16807%2147483647)/2147483647,pick=a=>a[dice()*a.length|0];
 const T=world();begin(T,0);const c=T.craft,d=T.drive,A=T.abyss;T.prefs.keys.over=['KeyT'];T.events.length=0;let t=0,held=new Set(['KeyW']),next=0,event=3+4*dice(),phase='rest',on=[0,0,0,0],lit=[0,0,0,0],quiet=0,seen=0,ended=-9,last='',cut=0;
 const DO={'a new flight':()=>T.restart(null,0,pick(T.places.filter(p=>!p.lens))),'another place':()=>T.placeCraft([c.p[0]+500,Math.max(80,c.p[1]),c.p[2]],6*dice()),'a crash':()=>c.down||T.trip.on||A.on||T.crash(c,150),
  'a pause':()=>{const was=T.events.length;for(let i=0;i<3;i++)T.advance(0);if(T.events.length!==was)say('something is said in a pause',seed,t,'')},'an engine dies':()=>{T.hurt.engines[dice()*4|0]=0},'an engine falls ill':()=>{T.hurt.engines[dice()*4|0]=.3+.5*dice()},
  'all engines die':()=>{T.hurt.engines=[0,0,0,0];A.power=0},'a repair':()=>T.resetHurt(),'a journey':()=>{if(!T.trip.on&&!A.on&&!c.down)T.travel(1+dice()*3|0)},'near the hole':()=>T.abyssAt({r:1.2+dice(),h:.4,phi:6*dice()}),'back from it':()=>{if(A.on)T.restart(null,0,T.places[0])}};
 for(;t<70;t+=1/60){
  if(t>=next){next=t+(dice()<.4?.09:.1+2.2*dice());held=new Set(['KeyW']);if(dice()<.45)held.add('ShiftLeft');if(dice()<.4)held.add('KeyT');if(dice()<.12)held.add('KeyS');if(dice()<.15)held.add(pick(['KeyA','KeyD']));if(dice()<.12)held.delete('KeyW')}
  if(t>=event){event=t+2+6*dice();last=pick(Object.keys(DO));done[last]=(done[last]||0)+1;DO[last]();cut=t}
  keys(T,...held);T.tick(1/60);secs+=1/60;const o=c.burst;
  for(const e of T.events.splice(0)){
   if(e.type==='over'){
    if(e.step==='wind'){if(phase!=='rest')say('a breath in the middle of it',seed,t,phase+', after '+last);phase='wind'}
    if(e.step==='light'){lights++;if(phase!=='wind'&&!e.again)say('a blow without a breath',seed,t,phase+', after '+last);if(e.again&&phase!=='rest')say('lit again while it burns',seed,t,last);phase='burn';if(!e.again&&c.punch<.4)say('a blow without force',seed,t,c.punch)}
    if(e.step==='low'&&phase!=='burn')say('low while nothing burns',seed,t,phase);
    if(e.step==='end'){if(phase==='rest')say('it ends and never began',seed,t,last);phase='rest';ended=t}
   }
   if(e.type==='white'){if(!!on[e.i]===e.on)say('white fire told twice',seed,t,e.i+' '+e.on+', after '+last);on[e.i]=e.on?1:0}
   if(e.type==='burner'){if(!!lit[e.i]===e.on)say('burner told twice',seed,t,e.i+' '+e.on+', after '+last);lit[e.i]=e.on?1:0}
  }
  if((o.phase==='burn')!==(phase==='burn'))say('what is told and what is do not agree',seed,t,phase+' told, '+o.phase+' is, after '+last),phase=o.phase==='burn'?'burn':o.phase==='wind'?'wind':'rest';
  if(o.phase==='wind'!==(phase==='wind')&&phase!=='burn')say('the breath is not told',seed,t,phase+' '+o.phase),phase=o.phase==='wind'?'wind':phase;
  for(const [k,x,a,b] of [['over',c.over,0,1.0001],['wind',c.wind,0,1.0001],['punch',c.punch,0,1.0001],['energy',c.energy,0,100.0001],['lasts',c.lasts,0,40],['accel',c.accel,-5,10.01],...[0,1,2,3].map(i=>['drive.over '+i,d.over[i],0,1.6]),...[0,1,2,3].map(i=>['open '+i,d.open[i],0,1.0001]),['fail',d.fail,0,1.0001]])if(!(x>=a&&x<=b))say(k+' out of its range',seed,t,x+', after '+last);
  quiet=o.phase==='ready'?quiet+1/60:0;if(quiet>1.6&&(c.over||c.wind||c.punch>.01||Math.max(...d.over)>.02||on.some(x=>x)))say('nothing burns and something is left of it',seed,t,[c.over,c.wind,c.punch,...d.over].map(x=>(+x).toFixed(3)).join(' ')+' '+on.join('')+', after '+last);
  if(o.phase!=='burn'&&t-ended>.75&&on.some(x=>x)&&!c.down)say('white fire long after the end',seed,t,on.join('')+' '+o.phase+', after '+last+' at '+cut.toFixed(2)),on=[0,0,0,0].map((x,i)=>d.over[i]>.1?1:0);
  if(o.phase==='burn'&&!c.fired&&!T.trip.on&&!c.down)say('it burns and the drives do not',seed,t,last);
 }
}
console.log((bad?bad+' not right':'all right')+', '+seeds+' flights, '+Math.round(secs)+' s, '+lights+' blows; '+(show?Object.entries(done).map(x=>x.join(' ')).join(', '):Object.keys(done).length+' things came between'));process.exit(bad?1:0);

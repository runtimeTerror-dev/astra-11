// First and second visits, one after the other in one go: how long until the craft flies, and what the first seconds of the flight look like.
//   node tools/test/turn.mjs alone 90 node tools/test/visits.mjs [1,2,2,1,2] [out.json]      1: with an empty browser folder, 2: with the one the last 1 has left
// FLY=8: seconds flown after it, or FLY=3,12,3 for each visit. W, H: size, 2562 by 1398 without. SALT=fresh: programs that the driver of the card has never seen either.
// PROJECT=<another copy>. The keys go down as whoever flies would press them: full power at once, the burner after three seconds.
import fs from 'node:fs';import path from 'node:path';
import {open,SHARED} from './browser.mjs';import {numbers} from './trace.mjs';
const [,,plan='1,2,2',out='']=process.argv,W=+(process.env.W||2562),H=+(process.env.H||1398),FLY=(process.env.FLY||'8').split(',').map(Number),name='visits-'+process.pid,all=[],T0=Date.now();
const EARLY=n=>numbers(n)+`;(()=>{const V=window.__v={t:[],calls:0};const beat=()=>{V.t.push(performance.now());requestAnimationFrame(beat)};requestAnimationFrame(beat)})()`;
const ARGS=['--enable-benchmarking','--disable-variations-seed-fetch','--disable-background-networking','--disable-component-update','--autoplay-policy=no-user-gesture-required','--mute-audio'];
process.env.PLAIN||='1';let no=0,salt=0;
for(const [i,kind] of plan.split(',').entries()){
 if(kind==='1'){no++;salt=process.env.SALT==='fresh'?Math.floor(Math.random()*8e6):0}process.env.PROFILE=name+'-'+no;
 const c=await open({w:W,h:H,early:EARLY(salt),args:ARGS}),fly=FLY[i]??FLY.at(-1);
 try{
  await c.key('KeyN');await c.key('KeyN',false);await c.ev("void(A.gl.canvas.requestPointerLock=()=>Promise.reject(new Error('off in tests')))");
  // Nobody presses the button before the still view moves.
  for(let k=0;k<16;k++){await c.sleep(250);if(k>3&&await c.ev('(()=>{const t=__v.t.slice(-20);return t.length>19&&t.every((x,i)=>!i||x-t[i-1]<120)})()'))break}
  await c.ev("document.getElementById('fly').dispatchEvent(new PointerEvent('pointerenter'))");await c.sleep(600);
  const r=JSON.parse(await c.ev(`(async()=>{const t=performance.now(),S=()=>A.flight.state;void A.flight.enter();const until=f=>new Promise(d=>{const go=()=>f()?d(performance.now()):requestAnimationFrame(go);go()});
   const flew=await until(()=>S()!=='load');if(S()!=='fly')return JSON.stringify({state:S()});const K=A.flight.T.input.keys,G=A.flight.T.gov;A.flight.T.prefs.scale=1;G.scale=A.flight.T.F.res=1;G.changed=0;K.add('KeyW');setTimeout(()=>K.add('ShiftLeft'),3000);
   await until(()=>performance.now()-flew>${1000*fly});K.clear();const x=__v.t.filter(a=>a>=flew-1);return JSON.stringify({state:S(),load:flew-t,at:x.map(a=>a-flew),still:__v.t.filter(a=>a>t&&a<=flew+1).map(a=>a-t)})})()`));
  const gaps=(l,most)=>l.map((x,k)=>[l[k-1]||0,k?x-l[k-1]:0]).filter(g=>g[1]>most).sort((a,b)=>b[1]-a[1]),g=gaps(r.at||[],34),n=(a,b)=>((r.at||[]).filter(x=>x>=a*1000&&x<b*1000).length/(b-a)).toFixed(0);
  all.push({kind,no,...r});console.log((kind==='1'?'FIRST ':'SECOND')+' visit '+W+'x'+H+': '+r.state+' after '+(r.load/1000).toFixed(1)+' s. Pictures a second, by the second: '+Array.from({length:Math.floor(fly)},(_,k)=>n(k,k+1)).join(' ')
   +'. Over 34 ms in '+fly+' s: '+g.length+(g.length?', '+g.slice(0,8).map(x=>x[1].toFixed(0)+' at '+(x[0]/1000).toFixed(1)).join(', '):'')+'. While it loads: '+gaps(r.still||[],100).slice(0,5).map(x=>x[1].toFixed(0)+' at '+(x[0]/1000).toFixed(1)).join(', ')+'  ['+((Date.now()-T0)/1000).toFixed(0)+' s]');
  const l=c.logs.filter(l=>/^(EXC|error|log:)/.test(l)&&!/AudioContext|pointer lock|favicon/i.test(l));if(l.length)console.log('  WRONG '+l.join(' | ').slice(0,900));
 }catch(e){console.log(kind+' went wrong: '+String(e.stack||e).slice(0,700))}finally{await c.close()}
 if(out)fs.writeFileSync(out,JSON.stringify(all));
}
for(const d of fs.readdirSync(SHARED))if(d.startsWith(name))try{fs.rmSync(path.join(SHARED,d),{recursive:true,force:true,maxRetries:5,retryDelay:300})}catch{}
process.exit(0);

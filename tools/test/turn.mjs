// Takes turns on the graphics card. node tools/test/turn.mjs [alone|short] [seconds] cmd args...
// Up to three browsers at once. "alone" waits until nobody else is on the card: for anything that measures time.
// "short" is for a small page of your own (small.mjs): two places beside the three, 40 seconds at most, hardly any waiting.
// It goes in rounds: everybody who waits for one of the three places, oldest first, then everybody who wants the card alone,
// one after the other, and so on. So nobody is left behind, and the card is not emptied for each timing.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn,execFileSync} from 'node:child_process';import {SHARED} from './shared.mjs';
const dir=process.env.TURNS||path.join(SHARED,'hole/.turns'),line=path.join(dir,'queue');fs.mkdirSync(line,{recursive:true});
let a=process.argv.slice(2),alone=false,short=false,most=150;if(a[0]==='alone'){alone=true;a.shift()}else if(a[0]==='short'){short=true;most=40;a.shift()}if(/^\d+$/.test(a[0])){most=+a.shift();if(short)most=Math.min(40,most)}
const sleep=t=>new Promise(r=>setTimeout(r,t)),alive=p=>{try{process.kill(p,0);return true}catch(e){return e.code==='EPERM'}},gone=f=>{try{fs.unlinkSync(f)}catch{}};
const take=n=>{const f=path.join(dir,n);try{fs.writeFileSync(f,String(process.pid),{flag:'wx'});return true}catch{held(n);return false}},free=n=>gone(path.join(dir,n)),held=n=>{const f=path.join(dir,n);try{const p=+fs.readFileSync(f,'utf8');if(p&&!alive(p)){gone(f);return false}return true}catch{return false}};
const slots=['a','b','c'],small=['d','e'],kind=alone?'alone':'three',born=Date.now(),t0=born,ticket=path.join(line,[born,process.pid,kind].join('_'));let mine=null;
// Somebody may be flying in a browser of their own: the card is theirs then.
const owner=async()=>{while(held('owner'))await sleep(1500)};
const waiting=()=>fs.readdirSync(line).map(n=>{const [t,p,k]=n.split('_');return {n,t:+t,p:+p,k}}).filter(x=>alive(x.p)||(gone(path.join(line,x.n)),false)).sort((x,y)=>x.t-y.t||x.p-y.p);
const round=path.join(dir,'round.json'),turnTo=(k,since)=>{const f=path.join(dir,'round.'+process.pid);try{fs.writeFileSync(f,JSON.stringify({kind:k,since}));fs.renameSync(f,round)}catch{gone(f)}};
// Is it my turn? places: how many can start now.
const turn=places=>{
 const w=waiting();let r;try{r=JSON.parse(fs.readFileSync(round,'utf8'))}catch{r={kind:'three',since:0}}
 const now=w.filter(x=>x.k===r.kind&&x.t<=r.since);if(now.length)return now.findIndex(x=>x.p===process.pid)>=0&&now.findIndex(x=>x.p===process.pid)<places;
 const other=r.kind==='alone'?'three':'alone';turnTo(w.some(x=>x.k===other)?other:r.kind,Date.now());return false;
};
const first=process.env.FIRST&&!alone;process.on('exit',()=>gone(ticket));
const place=async()=>{
 if(!first&&!short)fs.writeFileSync(ticket,'');
 if(alone){for(;;){await owner();if(turn(1)&&take('alone')){if(!held('owner'))break;free('alone')}await sleep(300)}gone(ticket);while([...slots,...small].some(held))await sleep(250)}
 else if(short)for(;;){await owner();if(!held('alone')){for(const s of small)if(take(s)){mine=s;break}if(mine&&held('alone')){free(mine);mine=null}if(mine)break}await sleep(120+Math.random()*120)}
 // FIRST=1: something urgent and short. It takes the next free place, also while one that wants the card alone is still waiting for the others to end.
 else for(;;){
  await owner();const shut=()=>held('alone')&&!(first&&slots.some(s=>s!==mine&&held(s)));
  if(!shut()&&(first||turn(slots.filter(s=>!held(s)).length)))for(const s of slots)if(take(s)){mine=s;break}
  if(mine&&shut()){free(mine);mine=null}if(mine)break;await sleep(first?120:300);
 }
 gone(ticket);
};
await place();const waited=Math.round((Date.now()-t0)/1000);if(waited>4)console.log('[waited '+waited+' s for the card]');
// A browser takes two to three gigabytes. When there is hardly any memory left it waits a while for others to end.
for(let i=0;i<40&&os.freemem()<2*2**30;i++)await sleep(1000);
const back=()=>{free(alone?'alone':mine);mine=null};
let ch=null;const stop=()=>{try{process.platform==='win32'?execFileSync('taskkill',['/PID',String(ch.pid),'/T','/F'],{stdio:'ignore'}):ch.kill()}catch{}};
for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>{back();process.exit(1)});
// When somebody begins to fly in the middle of a run, the run ends at once and begins again, from its start, when they are done.
for(let again=false;;again=true){
 if(again){await owner();await place()}
 let left=false;ch=spawn(a[0],a.slice(1),{stdio:'inherit',shell:false,env:{...process.env,TURN_SLOT:mine||'alone'}});
 const kill=setTimeout(()=>{console.log('[stopped after '+most+' s]');stop()},most*1000),eye=setInterval(()=>{if(!left&&held('owner')){left=true;console.log('[somebody flies: this run ends here and begins again afterwards]');stop()}},700);
 const c=await new Promise(r=>{ch.on('exit',c=>r(c??1));ch.on('error',e=>{console.log(String(e));r(1)})});clearTimeout(kill);clearInterval(eye);back();
 if(!left)process.exit(c);
}

// npm test                    the checker, then the tests that need no browser, side by side
// npm test -- all             with the long ones
// npm test -- rest trip       only these
// npm test -- browser         the page in a browser on the graphics card (tools/test/start.mjs)
// npm test -- keep rest ...   what these print now is right from here on
// LANES=4 npm test            so many side by side, where others need the machine too. All copies of the project on one machine share as many as half its
//                             threads (MACHINE=n), and what flies in a browser goes before them.
// A test prints what it saw. That has to be what it printed when somebody last said it was right (lab/right/<name>.txt).
// Look at every difference: either something broke, or it was meant to change and is kept.
// What lies in tools/test/node judges itself: exit code 0 is good.
import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {check} from '../check.mjs';import {build} from '../build.mjs';import {small} from './flat.mjs';import {ROOT,SHARED} from './shared.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),lab=path.join(here,'lab'),right=path.join(lab,'right');
// name: [arguments, seconds on an idle machine, what it is about]. The long ones start first.
const TESTS={
 start:[[],4,'both ways of joining the modules load, fly and land without an error'],
 rest:[[],9,'a damaged craft stands on Nox and is repaired'],
 v:[[],7,'engines off after a trip to the hole'],
 fuzz:[[91,8],22,'random hands near the hole: numbers, axes, the horizon'],
 hands:[[21,120],9,'random hands on the whole page: keys, menus, focus, size'],
 scan:[[1024,600,1],12,'words over words on the screen, through whole stories'],
 far:[[1024,600,1],24,'the far view after a fall, from all sides'],
 marks:[[1280,720,0],5,'marks of Nox, hole and rings on each other'],
 words:[[.9,0],7,'the last sentence at spin 0'],
 away:[[],6,'put far away from the hole, and an error in one picture: the flight goes on'],
 net:[[],6,'files that do not come: asked for again, told in words, and the next press works'],
 halted:[[],12,'halted, and the picture gets another size: nothing in the world goes on'],
 card:[[],12,'what a flight leaves on the card goes after three minutes, and the next start makes it again'],
 trip:[[],70,'taking over in the middle of a trip'],
 key:[[],60,'V right after a trip'],
 fall:[[92,30],90,'more random hands near the hole','fuzz'],
 leave:[[],40,'leaving while falling'],
 hands2:[[22,400],60,'more random hands on the whole page','hands'],
};
const LONG=['trip','key','fall','leave','hands2'],alone=path.join(here,'node');
// Two tests of one name would hide each other.
if(fs.existsSync(alone))for(const f of fs.readdirSync(alone).filter(f=>f.endsWith('.mjs'))){const n=f.slice(0,-4);if(TESTS[n]||['all','keep','browser'].includes(n)){console.log('tools/test/node/'+f+' has the name of '+(TESTS[n]?'a test in the list of tools/test/run.mjs':'a word that npm test knows')+'. Give it another one');process.exit(1)}TESTS[n]=[[],5,'',path.join(alone,f)]}
let want=process.argv.slice(2);const keep=want[0]==='keep';if(keep)want.shift();
if(want[0]==='browser'){const c=spawn(process.execPath,[path.join(here,'turn.mjs'),'140',process.execPath,path.join(here,'start.mjs'),...want.slice(1)],{stdio:'inherit'});c.on('exit',x=>process.exit(x??1))}
else{
 const T0=Date.now(),{errors,mods}=check(ROOT);for(const e of errors)console.log(e);console.log('check   '+(errors.length?errors.length+' errors':'all right')+', '+mods.size+' modules');if(errors.length)process.exit(1);
 const names=want.length&&want[0]!=='all'?want:Object.keys(TESTS).filter(n=>want[0]==='all'||!LONG.includes(n)),odd=names.filter(n=>!TESTS[n]);
 if(odd.length){console.log('There is no test '+odd.join(', ')+'. There are '+Object.keys(TESTS).join(', '));process.exit(1)}
 const tmp=path.join(ROOT,'.test');fs.mkdirSync(tmp,{recursive:true});fs.mkdirSync(right,{recursive:true});
 // Each run has a page of its own: two at once would read what the other is just writing. What a run that was stopped has left goes.
 const lives=p=>{try{process.kill(p,0);return true}catch(e){return e.code==='EPERM'}};for(const f of fs.readdirSync(tmp)){const p=+/^page_(\d+)\.html$/.exec(f)?.[1];if(p&&!lives(p))try{fs.unlinkSync(path.join(tmp,f))}catch{}}
 const page=path.join(tmp,'page_'+process.pid+'.html'),r=await build({test:true,checked:false,give:small});if(r.errors.length){console.log(r.errors.join('\n'));process.exit(1)}fs.writeFileSync(page,r.html);
 const line=names.sort((a,b)=>TESTS[b][1]-TESTS[a][1]),lanes=+process.env.LANES||Math.max(2,Math.min(8,os.availableParallelism()>>1));let bad=0;
 // One place for each test that runs, whichever copy started it. The number in the file is the process that holds it.
 const hall=path.join(SHARED,'hole/.turns/lanes'),many=+process.env.MACHINE||Math.max(2,os.availableParallelism()>>1),alive=lives;fs.mkdirSync(hall,{recursive:true});try{os.setPriority(os.constants.priority.PRIORITY_BELOW_NORMAL)}catch{}
 const mine=new Set(),leave=()=>{for(const f of [...mine,page])try{fs.unlinkSync(f)}catch{}mine.clear()};process.on('exit',leave);for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>process.exit(1));
 const seat=async()=>{for(;;){for(let i=0;i<many;i++){const f=path.join(hall,String(i));try{fs.writeFileSync(f,String(process.pid),{flag:'wx'});mine.add(f);return f}catch{try{const p=+fs.readFileSync(f,'utf8');if(p&&!alive(p))fs.unlinkSync(f)}catch{}}}await new Promise(r=>setTimeout(r,250+Math.random()*250))}};
 const one=async n=>{const f=await seat();try{await run(n)}finally{try{fs.unlinkSync(f)}catch{}mine.delete(f)}};
 const run=n=>new Promise(end=>{
  const [args,,,file=n]=TESTS[n],self=path.isAbsolute(file),t=Date.now(),c=spawn(process.execPath,[self?file:path.join(lab,file+'.mjs'),...args.map(String)],{env:{...process.env,LAB_PAGE:page},stdio:['ignore','pipe','pipe']});let out='';
  const stop=setTimeout(()=>{out+='\nstopped after 300 seconds';c.kill()},3e5);c.stdout.on('data',b=>out+=b);c.stderr.on('data',b=>out+=b);
  c.on('close',code=>{
   clearTimeout(stop);out=out.replace(/\r\n/g,'\n').trimEnd()+'\n';fs.writeFileSync(path.join(tmp,n+'.txt'),out);
   const f=path.join(right,n+'.txt'),was=fs.existsSync(f)?fs.readFileSync(f,'utf8').replace(/\r\n/g,'\n'):null,took=((Date.now()-t)/1000).toFixed(0)+' s';let say;
   if(self&&code===0)say='all right';
   else if(keep&&code===0){fs.writeFileSync(f,out);say='kept'}
   else if(code!==0){bad++;say='FAILED with exit code '+code+'\n   '+out.trim().split('\n').slice(-14).join('\n   ')}
   else if(was===null){bad++;say='has nothing to compare with. npm test -- keep '+n+'\n   '+out.trim().split('\n').slice(0,14).join('\n   ')}
   else if(was!==out){bad++;const A=was.split('\n'),B=out.split('\n'),d=[];for(let i=0;i<Math.max(A.length,B.length)&&d.length<12;i++)if(A[i]!==B[i]){if(A[i]!==undefined)d.push('- '+A[i]);if(B[i]!==undefined)d.push('+ '+B[i])}say='DIFFERENT, all of it in .test/'+n+'.txt\n   '+d.map(l=>l.slice(0,400)).join('\n   ')}
   else say='as it was';
   console.log(n.padEnd(8)+say.replace(/\n|$/,x=>' ('+took+')'+x));end()})});
 await Promise.all(Array.from({length:lanes},async()=>{while(line.length)await one(line.shift())}));
 console.log((bad?bad+' to look at':'All right')+', '+Math.round((Date.now()-T0)/1000)+' s');process.exitCode=bad?1:0}

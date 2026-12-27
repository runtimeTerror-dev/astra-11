// Straight at the hole through the middle of the disk: the gas tears at the craft all the way, but it lets it through. With boost it once lost every engine half way in and lay
// there, or was turned round by the wind when one engine was off and flew out again: another wall that nobody saw. And what is left of a craft sinks in with the gas,
// it does not go round out there for ever. Who stays in the gas is lost all the same.   node tools/test/node/through.mjs [ShiftLeft|KeyW|double|rest]
import path from 'node:path';import {fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';
const ROOT=process.env.PROJECT||path.join(path.dirname(fileURLToPath(import.meta.url)),'../../..');process.env.PIECES??=path.join(ROOT,'assets/craft/fighter.json');
const which=process.argv[2];
if(!which){ // each in a process of its own, two at a time
 let bad=0;const {spawn}=await import('node:child_process'),run=k=>new Promise(done=>{const p=spawn(process.execPath,[fileURLToPath(import.meta.url),k],{stdio:['ignore','pipe','inherit']});let s='';p.stdout.on('data',d=>s+=d);p.on('close',c=>{console.log(s.trimEnd());bad+=c?1:0;done()})});
 const list=['ShiftLeft','KeyW','double','rest'];await Promise.all([0,1].map(async()=>{while(list.length)await run(list.shift())}));console.log(bad?bad+' BAD':'All right');process.exit(bad?1:0)}
const {world,fly,keys}=await import('../lab/rig.mjs');
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const T=world(),A=(T.timeUnit(),T.abyss),c=T.craft,H=T.hurt,K=T.kerr,rad=Math.PI/180,near=x=>Math.max(-.03,Math.min(.03,x)),runs=()=>H.engines.filter(x=>x>.05).length;
const at=(r,h,phi)=>{T.abyssAt({r,h,phi:phi*rad});T.resetHurt();T.resetTale();c.energy=100;T.events.length=0};
// The hand of somebody who wants to go somewhere: off from the middle of the hole by so many degrees.
const aim=(off=0)=>{const b=T.bearing(T.holeF,c.yaw);c.aimYaw+=near(T.wrapPi(b[0]+off*rad-c.aimYaw));c.aimPitch+=near(b[1]-c.aimPitch)};
if(which!=='rest'){
 const name={ShiftLeft:'with boost',KeyW:'by hand',double:'with Double Boost'}[which],L=[];let turned=0;
 for(const [r,h,phi] of [[3.6,0,90],[3.6,.02,270],[4.1,0,270],[4.1,.02,90]]){at(r,h,phi);let t=0,off=0;
  fly(T,75,60,s=>{t=s;keys(T,...(which==='double'?s<.1||s>.2?['ShiftLeft']:[]:[which]));aim();if(A.r>.6&&A.power>.08){const q=T.diskSpot(c.p),d=A.axes[2],l=Math.hypot(...q);off=Math.max(off,Math.acos(Math.max(-1,Math.min(1,-(d[0]*q[0]+d[1]*q[1]+d[2]*q[2])/l)))/rad)}if(A.gone)return false});
  L.push({t,gone:A.gone,runs:runs(),lost:H.lost,off,r:A.r});turned=Math.max(turned,off)}
 const list=f=>L.map(f).join(' ');
 ok(`${name} through the middle of the disk: every time to the horizon`,L.every(o=>o.gone),`after ${list(o=>o.gone?o.t.toFixed(0):'never (r '+o.r.toFixed(1)+')')} s`);
 ok(' and with an engine that runs',L.filter(o=>o.gone&&o.runs).length>=3,`engines ${list(o=>o.runs)}`);
 ok(' and not unharmed',L.every(o=>o.lost>=50),`pieces lost ${list(o=>o.lost)} of ${H.parts.length}`);
 ok(' and a hand can hold its nose on the hole',turned<50,`${turned.toFixed(0)} degrees off at most`);
}else{
 for(const r of [1.3,2,2.6]){at(r,.005,70);let t=0,most=r;fly(T,130,60,s=>{t=s;A.power=A.grip=0;H.engines.fill(0);most=Math.max(most,A.r);if(A.gone)return false});ok(`a wreck in the disk at r ${r} falls in`,A.gone&&most<r+.02,A.gone?'after '+t.toFixed(0)+' s':'still at r '+A.r.toFixed(2))}
 {at(2,0,70);let t=0;fly(T,60,60,s=>{t=s;keys(T,'KeyW');aim(90-10*Math.sign(A.r-2)*Math.min(1,4*Math.abs(A.r-2)));if(A.power<=.04||A.gone)return false});ok('who flies on and on against the gas is lost',!A.gone&&A.power<=.04&&t>12&&t<35,`no engine after ${t.toFixed(0)} s`)}
}
process.exit(wrong?1:0);

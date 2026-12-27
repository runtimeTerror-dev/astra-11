// Is there a wall? Somebody holds boost, or flies by hand, and steers without rest, from random places round the hole. Where the craft goes at not much more than
// half of what the drives give in clear space, and neither gas, hole, slow motion nor a word on the screen tells why, there is one. And whoever holds boost and keeps
// the hole roughly before him has to end up behind the horizon. On the build of 25 December it finds the height law of Nox, which stood in the way from the disk.
// node tools/test/node/walls.mjs [seed] [flights] [spin]
import {world,begin,fly,keys} from '../lab/rig.mjs';
const seed=+(process.argv[2]||5),N=+(process.argv[3]||16);let z=seed*7919+13;const rnd=()=>{z=(z*16807)%2147483647;return z/2147483647};
const chi=+(process.argv[4]||.9),T=world({chi}),most=Math.abs(chi)>.95?46:26;T.timeUnit(); // with the fastest spin the last way takes twice as long, in slow motion
const A=T.abyss,c=T.craft,near=(x,m)=>Math.max(-m,Math.min(m,x)),slow=[],out=[];let boosts=0,inside=0,total=0;
for(let n=0;n<N;n++){
 begin(T,0);T.resetHurt();T.fresh();
 const r=rnd()<.5?2.2+2*rnd():1+1.6*rnd(),h=(rnd()<.5?-1:1)*(rnd()<.5?.02+.12*rnd():rnd()*.95),phi=2*Math.PI*rnd(),key=rnd()<.7?'ShiftLeft':'KeyW',full=(key==='ShiftLeft'?1855:632); // km/s in clear space
 const name=`from r ${r.toFixed(2)} h ${h.toFixed(2)} phi ${(phi*57.3).toFixed(0)}, ${key==='KeyW'?'by hand':'with boost'}`;
 T.abyssAt({r,h,phi});keys(T,key);let next=0,aim=[0,0],last=null,run=0,worst=null;const over=()=>{if(run>.5)slow.push(`${name}: ${run.toFixed(1)} s, slowest ${worst.v.toFixed(0)} km/s at r ${worst.r.toFixed(2)}, ${worst.y.toFixed(0)} km over Nox`);run=0;worst=null};
 fly(T,most,60,t=>{
  T.resetHurt();A.power=1;total++;if(A.gone)return false;if(!A.on){last=null;return}
  if(t>next){next=t+.6+1.8*rnd();aim=[(rnd()-.5)*1.2,(rnd()-.5)*.7]}
  const b=T.bearing(T.holeF,c.yaw);c.aimYaw=c.yaw+near(T.wrapPi(b[0]+aim[0]-c.yaw),.04);c.aimPitch=c.pitch+near(b[1]+aim[1]-c.pitch,.04);
  if(last&&t>2.5){const v=Math.hypot(...A.S.p.map((x,i)=>x-last[i]))*T.UNIT*60/1e3,why=A.gas.rho>.02||A.hold>.25||A.slow<.95||T.tale.word;if(v<.55*full&&!why){run+=1/60;if(!worst||v<worst.v)worst={v,r:A.r,y:c.p[1]/1e3}}else over()}
  last=[...A.S.p];
 });
 over();if(A.gone)inside++;if(key==='ShiftLeft'){boosts++;if(!A.gone)out.push(`${name}: ends at r ${(T.hole.far/T.UNIT).toFixed(2)}`)}
}
let wrong=0;const ok=(what,list,seen)=>{if(list.length)wrong++;console.log((list.length?'BAD  ':'ok   ')+what+'  '+seen);for(const x of list)console.log('       '+x)};
ok('nowhere is the craft held up without a reason one is told',slow,`${N} flights, ${(total/3600).toFixed(1)} minutes`);
ok('whoever holds boost with the hole before him gets behind the horizon',out,`${boosts-out.length} of ${boosts} with boost, ${inside} in all`);
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);

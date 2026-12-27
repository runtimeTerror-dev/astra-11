// Somebody who wants to get into the hole and looks around on the way: the nose wanders up to forty degrees off all the time, with mouse and keys or with the stick, boost
// or the trigger held, Double Boost and the brake now and then. They see Nox and fly round it. Each of these flights has to end behind the horizon, and nowhere may the
// craft go slowly for longer than it takes to speed up. node tools/test/node/roam.mjs [seed] [flights]
import {world,begin,fly,keys} from '../lab/rig.mjs';
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
let seed=+(process.argv[2]||5);const N=+(process.argv[3]||18),R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const T=world();T.timeUnit();const A=T.abyss,c=T.craft,H=T.hand,rad=Math.PI/180,NAMES=['Black Hole','Disk Plane','Polar View','Wide Angle','Einstein Ring','Planet Transit'];
const len=v=>Math.hypot(...v),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=v=>{const l=len(v);return v.map(x=>x/l)},clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),NOX=T.diskSpot([0,-T.RP,0]);
const kinds={'mouse and boost':{key:'ShiftLeft',usual:2.2,secs:45},'stick and boost':{stick:1,usual:2.2,secs:45},'stick and trigger':{stick:1,trigger:1,usual:.75,secs:80}};
for(const [kind,K] of Object.entries(kinds)){
 let inside=0,flown=0,last=0;const slow=[],lost=[];
 for(let n=0;n<N/3;n++){
  const from=NAMES[n%6];begin(T,T.places.findIndex(p=>p.name===from));T.resetHurt();keys(T);T.letPad();H.by=K.stick?'pad':'keys';if(K.key)keys(T,K.key);
  let yaw=0,pitch=0,next=0,brake=0,over=0,since=0,there=null;
  fly(T,K.secs,60,t=>{T.resetHurt();if(A.gone){there=t;return false}
   const q=T.diskSpot(c.p),to=NOX.map((v,i)=>v-q[i]),far=len(to),rim=Math.asin(Math.min(1,(T.RP+6e5)/T.UNIT/far)),nox=unit(to),hole=unit(q.map(v=>-v)),look=(a,b)=>T.nose(a,b,0).map(v=>T.inDisk(v,c.p[0],c.p[2]))[2];
   if(t>=next){next=t+.4+1.6*R();yaw=(R()-.5)*80*rad;pitch=(R()-.5)*60*rad;if(!K.trigger&&R()<.1)over=t+3;if(R()<.06)brake=t+.4}
   const b=T.bearing(T.holeF,c.yaw);let ty=b[0]+yaw,tp=clamp(b[1]+pitch,-1.4,1.4);
   // Not onto the planet: straight for the hole then, and where Nox stands before that, past its rim.
   if(Math.acos(clamp(dot(unit(look(ty,tp)),nox),-1,1))<rim){let d=hole;const a=Math.acos(clamp(dot(hole,nox),-1,1));if(a<rim){const out=unit(hole.map((v,i)=>v-nox[i]*Math.cos(a)));d=nox.map((v,i)=>v*Math.cos(rim+.05)+out[i]*Math.sin(rim+.05))}const e=T.bearing(T.fromDisk(d,c.p[0],c.p[2]),c.yaw);ty=e[0];tp=clamp(e[1],-1.4,1.4)}
   if(K.stick){H.steer=clamp(1.6*T.wrapPi(ty-c.yaw),-1,1);H.nose=clamp(1.8*(tp-c.pitch),-1,1);H.go=1;H.stop=t<brake?1:0;H.down[K.trigger?'delete':'add']('boost');H.down[t<over?'add':'delete']('over')}
   else{const m=1.8/60;c.aimYaw+=clamp(T.wrapPi(ty-c.aimYaw),-m,m);c.aimPitch+=clamp(tp-c.aimPitch,-m,m)}
   // The speed of one's own clock, for near the hole time is stretched. Close to Nox and just after the start or the brake it has to grow first.
   const v=len(c.v)/T.UNIT*A.unit/(A.on?A.slow:1);if(t>5&&t>brake+2.5&&c.p[1]>4e6&&(A.on?A.r:9)>.6&&A.on&&v<.45*K.usual){since+=1/60;if(since>1.5&&since<1.5+1/59)slow.push(`${from} at ${t.toFixed(0)} s, r ${A.r.toFixed(2)}, ${(c.p[1]/1e6).toFixed(1)} Mm over Nox: ${(v/K.usual*100).toFixed(0)} %`)}else since=0;
  });
  flown++;if(there!==null){inside++;last=Math.max(last,there)}else lost.push(`${from}: r ${(A.on?A.r:T.kerr.radius(T.diskSpot(c.p))).toFixed(2)}, ${(c.p[1]/1e3).toFixed(0)} km over Nox`);
 }
 ok(`${kind}, looking around all the way`,inside===flown,`${inside} of ${flown} behind the horizon, after ${last.toFixed(0)} s at the latest${lost.length?'. Not: '+lost.join('; '):''}`);
 ok(`${kind}: and never slow in the open`,!slow.length,slow.slice(0,3).join('; '));
}
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);

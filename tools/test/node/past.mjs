// Near Nox the drives go by the height over it. To whoever only passes by that was a wall in the open sky: the craft slowed down, was turned along the ground and
// ended on it, with boost held all the time. Now a way that leads clear past the planet keeps its speed, its direction and its idea of up (pastNox in
// hole/abyss.js, keepUp in fly/space.js). And a craft that turns towards the ground on such a way is still braked before it gets there.
// See also ways.mjs. node tools/test/node/past.mjs
import {world,begin,fly,keys} from '../lab/rig.mjs';
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const T=world();T.timeUnit();const A=T.abyss,c=T.craft,rad=Math.PI/180,dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),len=v=>Math.hypot(...v),unit=v=>{const l=len(v);return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],between=(a,b)=>Math.acos(Math.max(-1,Math.min(1,dot(a,b))))/rad;
// Past Nox on a straight line: n its direction, side where Nox stays, low the height over the ground at the closest point. turn: when the nose is turned onto the planet, back: when it is turned to the old direction again.
const nox=T.NOXAT,out=unit(nox),R=T.RP/T.UNIT;
function pass(n,side,low,{turn=1e9,back=1e9,secs=8,key='ShiftLeft'}={}){
 const o=unit(side.map((v,i)=>v-n[i]*dot(side,n))),b=R+low/T.UNIT,p=nox.map((v,i)=>v-n[i]*1.1+o[i]*b),at={r:T.kerr.radius(p)};at.h=p[2]/at.r;at.phi=Math.atan2(p[1],p[0]);
 begin(T,6);T.resetHurt();T.abyssAt(at);A.S.p=[...p];T.setGasHere(()=>({rho:0,heat:0,glow:[0,0,0],rough:0,ahead:null,fire:0}));const aim=d=>{const q=T.bearing(T.fromDisk(d,c.p[0],c.p[2]),c.yaw);c.yaw=c.aimYaw=q[0];c.pitch=c.aimPitch=q[1]};aim(n);keys(T,key);
 const o_={slow:1e9,fast:0,bend:0,roll:0,low:1e9,k:0,down:0,off:false,again:null};let up=null;
 fly(T,secs,60,t=>{
  // The craft as it is drawn: place and axes belong together only there.
  const seen=T.F.stood,q=T.diskSpot(c.p),far=len(q.map((v,i)=>v-nox[i])),ax=seen.axes.map(v=>T.inDisk(v,seen.p[0],seen.p[2])),y=c.p[1],v=c.speed;
  if(t>=back+.3&&o_.again===null&&v>1.6e6)o_.again=t-back;
  if(t>=turn){const to=t>=back?n:unit(nox.map((x,i)=>x-q[i])),b=T.bearing(T.fromDisk(to,c.p[0],c.p[2]),c.yaw),k=2.2/60;c.aimYaw+=Math.max(-k,Math.min(k,T.wrapPi(b[0]-c.aimYaw)));c.aimPitch+=Math.max(-k,Math.min(k,b[1]-c.aimPitch))}
  else{o_.bend=Math.max(o_.bend,between(ax[2],n));if(up)o_.roll=Math.max(o_.roll,between(up,ax[1])*60);if(t>3&&far<.9){o_.slow=Math.min(o_.slow,v);o_.fast=Math.max(o_.fast,v)}}
  up=ax[1];o_.low=Math.min(o_.low,y);if(y<3e6&&y>4e5)o_.k=Math.max(o_.k,v/y);if(y<2e5){o_.down=v;return false}if(!A.on)o_.off=true;
 });
 return o_;
}
const pole=[0,0,1],east=unit(cross(pole,out)),inward=out.map(v=>-v),km=x=>Math.round(x/1000);
for(const [name,n,side] of [['over it towards the hole',inward,pole],['under it towards the hole',inward,[0,0,-1]],['beside it towards the hole',inward,east],['beside it along the disk',east,out],['over it along the disk',east,pole]])for(const low of [4e5,9e5]){
 const o=pass(n,side,low);ok(`${name}, ${km(low)} km over the ground`,o.slow>1.6e6&&o.bend<.2&&o.roll<40&&!o.off,`${km(o.slow)} to ${km(o.fast)} km/s near Nox, the nose bent by ${o.bend.toFixed(2)} degrees, up turned by ${o.roll.toFixed(0)} degrees a second at most`);
}
// Onto Nox itself it goes by the height, as ever.
const dive=pass(inward,pole,-3e5,{secs:14});ok('straight at the planet',dive.k<.6&&dive.down>0,`its height in ${(1/dive.k).toFixed(1)} s at the fastest, ${km(dive.down)} km/s at 200 km`);
// And with the nose turned onto the planet at any moment of the pass: by the time the ground is near it is as slow as on that way down, and whole.
for(const low of [4e5,7e5]){
 let fast=0,down=0,dead=0,worst='';
 for(let turn=2;turn<=5.2;turn+=.4){const o=pass(inward,pole,low,{turn,secs:turn+18});if(T.hurt.dead||T.hurt.lost)dead++;if(!o.down)continue;down++;if(o.down>fast){fast=o.down;worst=turn.toFixed(1)}}
 ok(`turned onto the ground at full speed, ${km(low)} km over it`,down>3&&fast<1.15*dive.down&&!dead,`${down} times of 9 down to 200 km, there at ${km(fast)} km/s at most (turned after ${worst} s), ${dead} wrecks`);
}
// It is the engines that brake. With them switched off nothing holds the craft, and it is the flight over Nox, with its ground, that takes it over in time.
{const n=inward,b=R-3e5/T.UNIT,o=unit(pole.map((v,i)=>v-n[i]*dot(pole,n))),p=nox.map((v,i)=>v-n[i]*1.1+o[i]*b),at={r:T.kerr.radius(p)};at.h=p[2]/at.r;at.phi=Math.atan2(p[1],p[0]);
 begin(T,6);T.resetHurt();T.abyssAt(at);A.S.p=[...p];T.setGasHere(()=>({rho:0,heat:0,glow:[0,0,0],rough:0,ahead:null,fire:0}));const q=T.bearing(T.fromDisk(n,c.p[0],c.p[2]),c.yaw);c.yaw=c.aimYaw=q[0];c.pitch=c.aimPitch=q[1];keys(T,'ShiftLeft');
 let v0=0,least=1e9,off=0;fly(T,12,60,t=>{if(t>2&&!A.free&&A.on){keys(T);A.free=true;v0=c.speed}else if(A.free)least=Math.min(least,c.speed);if(t>2&&!A.on){off=c.p[1];return false}});
 ok('with the engines off nothing brakes it on the way to the planet',v0>1e6&&least>.95*v0&&off>9e5,`${km(v0)} km/s when they went off, ${km(least)} at least after that, taken over by the flight over Nox at ${km(off)} km`)}
// Whoever only glances at the planet on the way and turns back to the free way has the full speed again at once. The brake for the turn onto the ground once stayed
// on until the craft was as slow as over Nox, all the rest of the way past it.
{let worst=0,when='';for(let turn=2;turn<=4.4;turn+=.3){const o=pass(inward,pole,9e5,{turn,back:turn+.7,secs:turn+5}),w=o.again??9;if(w>worst){worst=w;when=turn.toFixed(1)}}
ok('a glance at the planet, and back to the free way',worst<2.2,worst>8?`not fast again within 4 s (turned after ${when} s)`:`at 1600 km/s again ${worst.toFixed(1)} s after turning back at the latest`)}
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);

// The gas acts where one sees it. The picture of the hole comes from far away to the real place while the craft flies in, and for seconds the gas already tore at
// the craft while the disk still stood far ahead in the picture: shield and parts went, and nobody saw what it was. So what acts is the gas at the place the picture
// is drawn from, the picture comes with the way that is flown, and the word about the gas comes before its first bite. node tools/test/node/seen.mjs
import {world,begin,fly,keys} from '../lab/rig.mjs';
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const T=world();T.timeUnit();const A=T.abyss,c=T.craft,K=T.kerr,G=T.gauges,near=x=>Math.max(-.04,Math.min(.04,x));
// Nose at a point of the disk's middle, `to` from the hole, on this side of it.
const aim=to=>{const o=K.polar(A.S.p),d=K.place(to,0,o.phi).map((v,i)=>v-A.S.p[i]),l=Math.hypot(...d),b=T.bearing(T.fromDisk(d.map(v=>v/l),c.p[0],c.p[2]),c.yaw);c.aimYaw=c.yaw+near(T.wrapPi(b[0]-c.yaw));c.aimPitch=c.pitch+near(b[1]-c.pitch)};
// The place the picture is drawn from: on the same line from the hole, the farther out the less of the sky from here there is.
const drawn=()=>A.r/Math.max(.008,A.sight),look=o=>{const r=drawn(),is=A.gas.rho,has=T.gasMean(r,A.h).rho;o.off=Math.max(o.off,Math.abs(is-has));if(is>o.most)o.most=is;return r};
for(const [place,key] of [['Disk Plane','ShiftLeft'],['Disk Plane','KeyW'],['Planet Transit','ShiftLeft'],['Black Hole','ShiftLeft']]){
 begin(T,T.places.findIndex(p=>p.name===place));T.resetHurt();T.fresh();keys(T);fly(T,1.5);keys(T,key);
 const o={off:0,most:0};let t0=null,r0=0,whole=null,bite=null,told=null,way=0,last=null;
 fly(T,key==='KeyW'?26:14,60,t=>{
  if(!A.on){const b=T.bearing(T.holeF,c.yaw);c.aimYaw=c.yaw+near(T.wrapPi(b[0]-c.yaw));c.aimPitch=c.pitch+near(b[1]-c.pitch);return}
  if(t0===null){t0=t;r0=A.r}if(last)way+=Math.hypot(...A.S.p.map((v,i)=>v-last[i]));last=[...A.S.p];
  if(A.r>1.5)aim(1.4);const r=look(o),n={t:t-t0,r:A.r,from:r,way};
  if(!whole&&A.sight>=.995)whole=n;if(!told&&(G.need.plasma>.4||G.need.wind>.4||G.meet>0))told=n;if(!bite&&T.hurt.shield<.95){bite=n;bite.k=G.k}
  if(whole&&bite&&told||A.r<1)return false;
 });
 const name=place+(key==='KeyW'?', by hand':', with boost'),show=n=>n?`${n.t.toFixed(1)} s, r ${n.r.toFixed(2)}, drawn from ${n.from.toFixed(1)}`:'never';
 ok(name+': the gas that acts is the gas where the picture is drawn from',o.off<.004,'at most '+o.off.toFixed(3)+' apart, density up to '+o.most.toFixed(2));
 ok(name+': when it bites, the picture is there',!bite||bite.from<1.45*bite.r,show(bite));
 ok(name+': the picture from here is whole within a unit of way',whole&&whole.way<1,whole?show(whole)+', after '+whole.way.toFixed(2)+' of way':'never');
 if(bite)ok(name+': the word about the gas comes first',told&&told.t<=bite.t-.25&&bite.k>.3,show(told));
}
// Out of the disk up to Nox: the sky of old comes back on the way, and the gas goes with it.
{T.restart(null,0,T.places[0]);T.abyssAt({r:3.13,h:-.02,phi:Math.PI/2});T.resetHurt();A.sight=1;keys(T,'KeyW');const o={off:0,most:0},turn=x=>Math.max(-.3,Math.min(.3,x));let last=null;
 fly(T,40,60,()=>{T.resetHurt();if(!A.on)return false;const d=T.NOXAT.map((v,i)=>v-A.S.p[i]),l=Math.hypot(...d),b=T.bearing(T.fromDisk(d.map(v=>v/l),c.p[0],c.p[2]),c.yaw);c.aimYaw=c.yaw+turn(T.wrapPi(b[0]-c.yaw));c.aimPitch=c.pitch+turn(b[1]-c.pitch);look(o);last={y:c.p[1]/1e3,sight:A.sight,rho:A.gas.rho}});
 ok('up to Nox: gas and picture go together',o.off<.004&&o.most>.2,'at most '+o.off.toFixed(3)+' apart, density up to '+o.most.toFixed(2));
 ok('up to Nox: where the flight over the planet takes over, the sky of old is there and no gas acts',!A.on&&last.sight<.05&&last.rho<.004,`${last.y.toFixed(0)} km over it, sight ${last.sight.toFixed(2)}, density ${last.rho.toFixed(3)}`)}
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);

// What the craft feels of the gas has to be the gas at the place where it is, not at the one where it was. The picture is asked for it, and its answer comes some
// pictures later: with boost held the craft has by then gone as far as the disk is thick, so the blow of the plasma came when the picture showed clear space again.
// Here the card is played by hand: the gas is a sheet of known density, the answer comes three pictures late, and the craft is flown straight through it, at sixty
// pictures a second and at thirty. And eight pictures late, as with a card that has much to do: then the last answer is in use for half a second. node tools/test/node/felt.mjs
import {bad,fly} from '../lab/lib.mjs';
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const sheet=h=>Math.exp(-((h/.031)**2));
for(const [hz,wait] of [[60,3],[30,3],[30,8]]){
 const P=await fly({hz});
 // The probe is one pass over seventeen places: of each its radius, the sine of its height and its azimuth.
 P.ev(`{const ask=askFor,pass=flatPass,late=[];let spots=null;globalThis.__late=late;
  flatPass=(p,to,maps,vars)=>{if(p===F.P.closeProbe)spots=vars.spots.slice();return pass(p,to,maps,vars)};
  askFor=(f,w,h,done,lent)=>{if(!close.probe||f!==close.probe.f)return ask(f,w,h,done,lent);const at=spots;late.push({n:${wait},f:()=>{const d=new Float32Array(4*51);for(let i=0;i<17;i++){const x=Math.exp(-((at[4*i+1]/.031)**2));for(const j of [0,1]){d[4*(17*j+i)]=x;d[4*(17*j+i)+1]=3000}}d[4*34]=1;d[4*34+1]=3000;done(d)}})}}`);
 const answers=()=>P.ev('{const l=globalThis.__late;for(const x of l)x.n--;while(l.length&&l[0].n<=0)l.shift().f()}');
 for(const [name,r,h,to] of [['from below',1.35,-.36,1],['from above, farther out',1.7,.2,1.5]]){
  // The nose at the place in the plane of the disk where it shall go through.
  P.ev(`abyssAt({r:${r},h:${h},phi:1.57});{const p=abyss.S.p,q=kerr.place(${to},0,1.57),d=q.map((v,i)=>v-p[i]),l=Math.hypot(...d),b=bearing(fromDisk(d.map(v=>v/l),craft.p[0],craft.p[2]));craft.yaw=craft.aimYaw=b[0];craft.pitch=craft.aimPitch=b[1]}`);
  P.down('ShiftLeft');let far=0,sum=0,n=0,top=0,through=false,was=Math.sign(h),speed=0;
  for(let i=0;i<9*hz&&!P.errors.length;i++){
   await P.frame();answers();const o=P.ev('({r:abyss.r,h:abyss.h,rho:abyss.gas.rho,mean:gasMean(abyss.r,0).rho,on:close.on,v:craft.speed})');if(!o.on||i<hz/3)continue;
   const real=o.mean*sheet(o.h);top=Math.max(top,o.mean);if(Math.abs(o.h)<.1){const e=Math.abs(o.rho-real);far=Math.max(far,e);sum+=e*e;n++;speed=Math.max(speed,o.v)}
   if(Math.sign(o.h)!==was)through=true;if(through&&Math.abs(o.h)>.1||o.r<.7)break;
  }
  P.up('ShiftLeft');
  ok(`${hz} pictures a second, the answer ${wait} of them late, ${name}`,through&&n>4&&far<.12*top,`through the disk at ${(speed/1e6).toFixed(2)} thousand km/s: felt and there differ by ${far.toFixed(3)} at most, ${Math.sqrt(sum/Math.max(1,n)).toFixed(3)} in the mean of ${n} pictures, where the disk is ${top.toFixed(2)} dense`);
 }
 bad(P);if(P.errors.length)wrong++;
}
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);

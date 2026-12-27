// Double Boost as one hears it: a breath, a blow, a machine of its own that lives, and what is left when it goes. All of it follows the drive
// (fly/drive.js) and the steps of fly/boost.js, nothing plays by itself:
//  wind    the world falls away, four pumps run up by a fifth, no two alike, air is drawn in, and then 40 ms of next to nothing
//  light   the blow of all four at once, then each engine catches with a crack of its own (white {i,on}); the roar opens behind it
//  burn    roar, crackle, whine, growl and throb lie in the worklet: they follow the fire of each engine and the speed of its pumps
//  end     used up: one after the other falls out (white {i,on:false}), the pumps run down, a valve lets go. Let go: all four together, softer
import {any,lim,mix} from './parts.js';
const OFF=[-.003,.011,.004,-.007],REST=.5; // how far the pumps lie apart (that is what beats between them), and where nobody hears them any more
const GO=.64,HOLE=.13; // the speed at which the climb is first heard, and seconds into the breath at which everything stops
export function makeOver({mixer,bank,engines,rnd,say,body,jet,after}){
 const r=(a,b)=>any(a,b,rnd),O={phase:'rest',t:99,again:false,spent:false,fire:[0,0,0,0],pump:[REST,REST,REST,REST],was:[0,0,0,0],left:1,n:0,fail:0};
 const go=(p,again=false)=>{O.phase=p;O.t=0;O.again=again;O.n=0};
 const gravel=(n,l)=>{for(let i=0;i<n;i++)body('stone',l-r(0,9),{at:r(.03,.55)**1.3,pan:r(-.9,.9),rate:r(.8,1.5)})};
 return {
  // Is it on, so that the burners of the first boost light without a blow of their own and the shock at the speed of sound does not press the roar down?
  // The roar opens behind the blow, it does not stand there with it.
  get open(){const t=lim((O.t-.06)/(O.again?.3:.7),0,1);return (O.phase!=='burn'?1:mix(O.again?.6:.3,1,t*t*(3-2*t)))*(1-.3*O.fail)},
  get on(){return O.phase==='wind'||O.phase==='burn'||O.phase==='quit'&&O.t<.5},get level(){return Math.max(...O.fire)},fire:O.fire,pump:O.pump,
  step({step,again,spent,cut}){
   if(step==='wind'){go('wind');for(let i=0;i<4;i++)O.pump[i]=Math.max(O.pump[i],GO*(1+3*OFF[i]));mixer.duck(['environment','mechanical','music'],-20,.06,.3,.4);say('draw',-16,{to:mixer.air});mixer.hole(HOLE,-40,.12)}
   else if(step==='light'){
    go('burn',again);mixer.hush(0,0,.0008);mixer.unduck(['mechanical'],.003);O.left=1;
    if(again){body('blow',-21,{to:mixer.mechanical,wet:-6,rate:1.12,cut:900});return}
    // What stands round it makes room for the blow, so that the limiter need not.
    mixer.duck(['environment','music'],-14,.004,.3,1.1);body('blow',-9,{to:mixer.mechanical,wet:-6});body('hit_heavy',-27,{at:.02,cut:1100});gravel(9,-29);body('creak',-26,{at:.12,rate:.72});body('creak',-29,{at:.34,rate:.8,pan:.4});body('rattle',-29,{at:.06,len:.8,fade:.5});
   }else if(step==='low')say('low',-34,{take:0});
   else if(step==='end'){
    if(O.phase==='wind'){go('quit');mixer.hush(0);return}
    // A wall, or another flight: nothing is said about it.
    if(cut){go('quit');O.spent=false;return}
    go('quit');O.spent=!!spent;if(spent){say('relay',-36,{at:.5,len:.16,fade:.04});say('valve',-29,{at:.62,pan:r(-.4,.4)});body('hit_mid',-33,{at:.2,cut:900});body('creak',-31,{at:.5,rate:.85})}
   }else if(step==='no'){if(after('no',.4))say('relay',-38,{len:.1,fade:.03})}
  },
  // Enough again, and full: one learns to wait for it. Whoever has put the instruments away hears none of it.
  ready(full){say('ready',full?-32:-36,{take:full?1:0})},
  white({i,on}){
   const soft=O.again||O.phase!=='burn',n=O.n++;
   // The four of the blow are the loudest. One that is ill and catches again later is smaller.
   if(on)jet('white_on',i,soft?-24:O.t<.7?-18-.8*Math.min(4,n):-21,{wet:-3,rate:(1+.05*(i-1.5))*r(.95,1.05),cut:soft?5000:20000});
   else if(O.phase==='quit')jet('white_off',i,O.spent?-24-.8*n:-30,{wet:-6,rate:r(.9,1.08),cut:O.spent?20000:2600});
   else jet('white_off',i,-23,{wet:-6});
  },
  frame(d,dt){
   const f=d.over||[0,0,0,0],left=d.left??1;O.t+=dt;O.fail=O.phase==='burn'?d.fail||0:0;if(d.pump){O.pump.splice(0,4,...d.pump);O.fire.splice(0,4,...f);return} // the workbench holds them itself
   // Whoever burns may ask for it at any moment. Then five recordings strike within 60 ms, and none of them may have to be unpacked first.
   if(O.phase==='wind'||O.phase!=='burn'&&d.burn[0]>.02)for(const n of ['draw','blow','white_on'])bank.hold(n);
   if(O.phase==='wind'&&O.t>.4)go('quit');if(O.phase==='quit'&&O.t>1.5)go('rest');
   // Where the fire breaks off nothing pushes the pumps: they sag with it.
   for(let i=0;i<4;i++){
    const wind=O.phase==='wind',runs=wind||O.phase==='burn'&&(f[i]>.02||O.t<.4),to=runs?(wind?1.04:1.03+.08*Math.min(1,f[i])-.1*O.fail*(1-Math.min(1,f[i]))):REST,tau=wind?.085:runs?(O.fail>.05?.22:.8):O.spent?1.5:.9;
    O.pump[i]+=(to*(1+(runs?OFF[i]:0))-O.pump[i])*(1-Math.exp(-dt/tau));O.fire[i]=f[i];
   }
   if(O.phase!=='burn'||!dt)return;
   // The last of it: the note once more, quicker. The fire breaks off for moments by itself (fly/drive.js), and it spits where it does.
   if(left<.1&&O.left>=.1)say('low',-33,{take:1});if(left<.035&&O.left>=.035)say('low',-32,{take:1});O.left=left;
   for(let i=0;i<4;i++){if(O.t>.8&&f[i]<.72&&O.was[i]>=.72&&after('spit',.16))jet('cough',i,mix(-32,-38,lim(left/.25,0,1)),{rate:r(1.05,1.4),wet:-10});O.was[i]=f[i]}
   // It pulls at everything: single blows of its own turbulence, plates that work.
   const v=Math.min(1,Math.max(...f));if(rnd()<dt*2.4*v)body('buffet',mix(-34,-27,rnd()),{pan:r(-.8,.8),rate:r(.75,1),wet:-16});if(rnd()<dt*.9*v)body('creak',r(-38,-31),{pan:r(-.6,.6),rate:r(.8,1.1),cut:5000});
  },
 };
}

// The last seconds inside the hole. At the inner horizon the clock of the craft stands still, and whatever is reckoned by a step of its time is divided by nothing: the gas
// it feels was no number then, the lamps on the hull followed it, and the craft and its flames were white sheets for five seconds. Here somebody holds boost to the very end,
// and every number that goes to the card is looked at. node tools/test/node/ends.mjs
import {bad,fly,softs} from '../lab/lib.mjs';
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const P=await fly({w:1280,h:720});
P.ev('abyssAt({r:.3,h:.05,phi:1.2,yaw:0,pitch:0,sight:1})');P.down('ShiftLeft');let none=0,first='',stage='',stood=0,last=0;
for(let i=0;i<60*24;i++){
 await P.frame();if(P.errors.length){bad(P,'at picture '+i);wrong++;break}
 const s=P.ev('({stage:tale.stage,r:abyss.r,slow:abyss.slow,gas:[abyss.gas.rho,abyss.gas.heat,abyss.gas.rough,...abyss.gas.glow]})');
 if(s.stage==='last')last++;if(stage==='last'&&s.stage!=='last')break;stage=s.stage;if(!(s.slow>0))stood++;
 if(s.gas.some(x=>!Number.isFinite(x))){none++;first||='r '+s.r.toFixed(4)+', slow '+s.slow}
}
ok('it gets to the last scene, and the clock stands still there',last>60&&stood>30,(last/60).toFixed(1)+' s of it, '+(stood/60).toFixed(1)+' s at a standstill');
ok('the gas it feels is a number in every picture',!none,none?none+' pictures without, first at '+first:'');
const soft=softs(P);ok('every number that goes to the card is one',!soft,soft);
console.log(wrong?wrong+' wrong':'All right');process.exit(wrong?1:0);

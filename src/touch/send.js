// The way to the motors. The browser takes one order at a time, for so many milliseconds, for all four at once, and the next one ends the one before it. Over
// Bluetooth the controller takes one in 50 ms: what comes faster queues up in it. So a blow goes out in the picture in which it happens, nothing is said
// shortly before one that is known to come, and all the rest goes out only where something has changed by more than a hand can tell.
import {ask,turn} from './motors.js';

const AIR=.050,WIRE=.020,SLACK=.0045; // seconds that an order takes, by Bluetooth and by cable, and how much too early one may come: four of eighty-two pictures are 49 ms
// How long one lasts if nothing comes after it, and with how much left it is said again. When one ends, the browser silences the motors a moment later, and
// with them whatever has just begun: so none may end before the next one is there. And a page that is gone leaves nobody shaking.
const HOLD=.36,LAST=.125;
const LOUD=.7,SHORT=.28;    // an order stronger than that lasts no longer than this
const none=()=>{},kinds=['trigger-rumble','dual-rumble'];
// What a controller can do, best first. Asked, never assumed: a browser may know the triggers of one and not of the other.
export function kindOf(pad){
 const a=pad?.vibrationActuator;if(a?.playEffect)for(const k of kinds)if(a.effects?a.effects.includes(k):a.canPlayEffectType?a.canPlayEffectType(k):a.type===k)return k;
 return pad?.hapticActuators?.[0]?.pulse?'pulse':'';
}
// By cable an Xbox controller says that it is an XInput one. What says nothing is taken for one in the air.
export const gapOf=pad=>/xinput/i.test(pad?.id||'')?WIRE:AIR;
export function sender(){
 const sent=[0,0,0,0],is=[0,0,0,0],felt=[0,0,0,0],next=[0,0,0,0],W=[0,0,0,0],O={duration:0,startDelay:0,strongMagnitude:0,weakMagnitude:0,leftTrigger:0,rightTrigger:0},P={duration:0,startDelay:0,strongMagnitude:0,weakMagnitude:0};
 const s={sent,felt,kind:'',at:-9,ends:-9,count:0,still:true,refused:''};let shown=-1,held=null,gap=AIR,owed=false,free=-9,cut=false;
 const no=()=>{s.refused=s.kind},answer=r=>{if(r==='complete')cut=true;else if(r==='not-supported'||r==='invalid-parameter')no()};
 // Where a browser says it can and then does not, the next lesser way is taken.
 const kind=pad=>{const k=kindOf(pad);return k&&k===s.refused?k===kinds[0]&&pad.vibrationActuator.effects?.includes(kinds[1])?kinds[1]:'':k};
 function send(pad,t){
  const k=s.kind;let ms=1000*HOLD;for(let i=0;i<4;i++){sent[i]=next[i];if(next[i]>LOUD)ms=1000*SHORT}s.at=t;s.ends=t+ms/1000;s.count++;s.still=false;cut=false;free=Math.max(free,t)+gap;
  try{
   if(k===kinds[0]){O.duration=ms;O.strongMagnitude=sent[0];O.weakMagnitude=sent[1];O.leftTrigger=sent[2];O.rightTrigger=sent[3];pad.vibrationActuator.playEffect(k,O).then(answer,no)}
   else if(k===kinds[1]){P.duration=ms;P.strongMagnitude=sent[0];P.weakMagnitude=sent[1];pad.vibrationActuator.playEffect(k,P).then(answer,no)}
   else pad.hapticActuators[0].pulse(sent[0],ms)?.then?.(none,no);
  }catch{no()}
 }
 // Everything stops at once.
 s.stop=(pad,t)=>{
  sent.fill(0);s.ends=-9;if(s.still)return;s.still=true;if(t){s.at=t;free=Math.max(free,t)+gap}s.count++;
  try{const a=pad?.vibrationActuator;if(s.kind==='pulse')pad.hapticActuators[0].pulse(0,1);else if(a?.reset)a.reset()?.then?.(none,none);else a?.playEffect(s.kind,{duration:1,startDelay:0,strongMagnitude:0,weakMagnitude:0}).then(none,none)}catch{}
 };
 // want: how hard they shall shake, t: seconds on the clock of the page, edge: something strikes or breaks off just now, soon: seconds until something will.
 s.give=(pad,want,t,edge=false,soon=9)=>{
  if(pad!==held&&pad?.id!==held?.id)gap=gapOf(pad);held=pad;const k=kind(pad),dt=shown<0?0:Math.min(.1,Math.max(0,t-shown));shown=t;if(k!==s.kind){s.stop(pad);s.kind=k}
  if(t>=s.ends&&!s.still){sent.fill(0);s.still=true}turn(is,sent,dt);for(let i=0;i<4;i++)felt[i]=is[i]*is[i];if(edge)owed=true;if(!k||t<free-SLACK||!owed&&soon<gap-SLACK)return;owed=false;
  // Fewer motors: what the triggers would have said goes into the light one, and where there is a single one that tells everything.
  const d=Math.max(want[2],want[3]);
  if(k===kinds[0])for(let i=0;i<4;i++)W[i]=want[i];else if(k===kinds[1]){W[0]=want[0];W[1]=Math.max(want[1],.75*d);W[2]=W[3]=0}else{W[0]=Math.max(want[0],.7*want[1],.6*d);W[1]=W[2]=W[3]=0}
  let any=false,far=false;for(let i=0;i<4;i++){const v=next[i]=Math.round(100*ask(i,is[i],W[i],AIR))/100;if(v)any=true;if(Math.abs(v-sent[i])>Math.max(.04,.12*sent[i])||!v!==!sent[i])far=true}
  if(!any)s.stop(pad,t);else if(far||cut||s.ends-t<LAST)send(pad,t);
 };
 return s;
}

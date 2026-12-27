// Two boosts. The first is there whenever a key asks for it: nothing is used up by it, nothing runs hot, and only dead engines stop it.
// The second, Double Boost, is an event: the engines draw breath, light with a blow, burn white for as long as the charge lasts and settle again.
// It has a charge of its own, craft.energy, 0 to 100, and nothing it does ever takes the first one away.
//  ready  it can begin
//  wind   it was asked for: the shafts run up, the burners draw in
//  burn   from the blow until somebody ends it or the charge does
//  fade   the flames fall back to boost or to dry thrust; asked for again it catches at once, without a new breath
// What others show, sound and let one feel of it: craft.over 0 to 1 how much of it there is, craft.wind 0 to 1 the breath before it, craft.punch 1 at the
// blow and gone after a second, and events {type:'over', step}: wind, light {again}, low, end {spent}, open (enough again), full, no (asked for in vain).
// Of craft.burst: phase, locked (used up, not yet enough again), low, fire[i] is engine i to burn white, burns[i] how much of it it gives, part 0 to 1 how
// much of what the running engines can give is there (that is what pushes), pull [yaw, pitch] what they give unevenly, run seconds since the blow.
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ease=(rate,dt)=>1-Math.exp(-rate*dt);
export const WIND=.17,LEAST=.55; // seconds from the wish to the blow, and that it burns at least once it is lit
const FADE=1.1,NEED=12,OPEN=30,LOW=24,RESTS=.8; // of the charge: that it takes to begin, to begin again after it was used up, and from where on it is nearly gone
// Seconds that a full charge lasts, by where the craft is, and that an empty one takes to be full again.
// Tried out in flights of ten minutes with every habit a hand can have, and by a robot over Nox Valley that never let the key go: that has it 39 % of the
// time low over the ground, 46 in thin air, 56 in space, 48 at the hole. So it stays an event and is never far: whoever has used it up can light it again
// after 5.3 s, for three more, and a full one carries him 6 km at Mach 1.6. On a course every ring is worth 2.4 s of it: who takes them quicker than that
// never runs out. A journey fills it 1.8 times as fast and never uses it: the climb and the jump have a push of their own.
export const LASTS={low:11,thin:15,space:22,hole:16},FILLS=15;
// The four never do anything at the same moment. Seconds after the blow at which each lights, and after the end of the charge at which each goes out.
export const LIGHTS=[.022,.058,.040,0],DIES=[.13,0,.42,.27],SICK=.86; // below that part of its health an engine cannot hold the white fire for long
const X=[-1,1,-1,1],Y=[1,1,-1,-1];
export const newOver=()=>({phase:'ready',t:0,locked:false,low:false,told:true,since:9,asked:false,out:false,fire:[0,0,0,0],burns:[0,0,0,0],wait:[0,0,0,0],part:0,pull:[0,0],run:0,seed:1});
const dice=o=>(o.seed=o.seed*16807%2147483647)/2147483647;
const WHOLE=[1,1,1,1];
// A blow that throws the craft round puts the white fire out. Its charge stays, and whoever asks for it anew has it again.
export function snuff(c,say){
 const o=c.burst;if(o.phase!=='burn'&&o.phase!=='wind')return;
 for(let i=0;i<4;i++)o.wait[i]=.4*LIGHTS[i];o.locked=false;o.out=true;o.phase='fade';o.t=0;say({type:'over',step:'end',spent:false,hit:true});
}
// c: the craft. want: is it asked for, can: is there an engine that could, most: how much charge the damage leaves, lasts: seconds, fill: how fast it fills,
// health: of the four engines, wakes: they are only just starting, so it comes in a moment and nothing is refused
export function overStep(c,dt,{want,can,most=100,lasts=LASTS.low,fill=1,health=WHOLE,wakes=false},say){
 const o=c.burst??=newOver();o.t+=dt;o.since+=dt;if(!want)o.out=false;want&&=!o.out;
 const go=p=>{o.phase=p;o.t=0},enough=c.energy>=Math.min(o.locked?OPEN:NEED,.9*most)&&most>1,lit=o.phase==='burn',power=(health[0]+health[1]+health[2]+health[3])/4;
 // Each engine by itself: an ill one lights late. again: it burned a moment ago.
 const light=again=>{if(!again)o.run=0;for(let i=0;i<4;i++)if(!o.fire[i])o.wait[i]=(again?.5:1)*LIGHTS[i]+Math.max(0,SICK-health[i])*(.15+.35*dice(o));c.punch=Math.max(c.punch,mix(.55,1,power)*(again?mix(.75,.25,o.part):1));say({type:'over',step:'light',again})},
  end=spent=>{for(let i=0;i<4;i++)o.wait[i]=spent?DIES[i]:.4*LIGHTS[i];o.locked=spent;go('fade');say({type:'over',step:'end',spent})};
 if(want&&!o.asked&&o.phase!=='burn'&&!((can||wakes)&&enough))say({type:'over',step:'no'});o.asked=want;
 if((o.phase==='ready'||o.phase==='fade')&&want&&can&&enough){if(o.phase==='fade'&&o.t<FADE){go('burn');light(true)}else{go('wind');say({type:'over',step:'wind'})}}
 else if(o.phase==='wind'&&(o.t>=WIND||!can)){if(can){go('burn');light(false)}else end(false)}
 else if(lit){
  // Every engine that burns draws its part.
  o.run+=dt;c.energy=Math.max(0,c.energy-100/lasts*mix(.6,1,power)*dt);
  if(!o.low&&c.energy<LOW){o.low=true;say({type:'over',step:'low'})}
  if(c.energy<=0||!can)end(c.energy<=0);else if(!want&&o.t>=LEAST)end(false);
 }else if(o.phase==='fade'&&o.t>=FADE)go('ready');
 const burning=o.phase==='burn';let sum=0,yaw=0,pitch=0,dead=0;
 for(let i=0;i<4;i++){
  const w=health[i],able=can&&w>.25;o.wait[i]-=dt;
  if(burning&&able){if(!o.fire[i]){if(o.wait[i]<=0)o.fire[i]=1}else if(w<SICK&&dice(o)<dt*1.5*(SICK-w+.08)){o.fire[i]=0;o.wait[i]=.18+.5*dice(o)}}
  else if(o.fire[i]&&(!able||o.wait[i]<=0))o.fire[i]=0;
  const b=o.burns[i]+=(o.fire[i]*w-o.burns[i])*ease(o.fire[i]?60:16,dt);if(b<.002&&!o.fire[i])o.burns[i]=0;sum+=b;yaw-=X[i]*b/4;pitch-=Y[i]*b/4;dead-=X[i]*w/4;
 }
 // An engine that is dead for good is trimmed out for the most part, one that drops out now is not.
 o.pull[0]=yaw-.6*dead*Math.min(1,sum/4/Math.max(.05,power));o.pull[1]=pitch;const part=power>0?Math.min(1,sum/4/power):0;
 o.part=burning?part:Math.max(part,o.part*Math.exp(-(o.locked?5.5:2.6)*dt));if(o.part<.002)o.part=0;
 if(o.phase==='burn'||o.phase==='wind')o.since=0;
 else if(c.energy>most)c.energy=Math.max(most,c.energy-14*dt);
 else if(o.since>RESTS){
  c.energy=Math.min(most,c.energy+100/FILLS*fill*dt);
  if(o.low&&c.energy>LOW+8)o.low=false;
  if(o.locked&&c.energy>=Math.min(OPEN,.9*most)){o.locked=false;say({type:'over',step:'open'})}
 }
 if(c.energy<.85*most)o.told=false;else if(!o.told&&c.energy>=most-.01&&most>1){o.told=true;say({type:'over',step:'full'})}
 c.over=o.part*mix(.6,1,power);
 c.wind+=((o.phase==='wind'?1:0)-c.wind)*ease(o.phase==='wind'?16:burning?32:9,dt);if(c.wind<.002)c.wind=0;
 c.punch*=Math.exp(-dt/.42);if(c.punch<.002)c.punch=0;
 c.lasts=c.energy/100*lasts/mix(.6,1,power);c.locked=o.locked;return o.phase;
}

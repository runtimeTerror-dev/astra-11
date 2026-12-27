// The four engines and the wings: one state for the picture, the light, the sound and the
// instruments. The simulation answers the controls at once. Machinery cannot, so what is seen
// and heard follows it with the weight of shafts, flames and hot metal.
// 0 upper left, 1 upper right, 2 lower left, 3 lower right, as the pilot sees them.
const N=4,row=x=>new Float32Array(N).fill(x);
const clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,ease=(rate,dt)=>1-Math.exp(-rate*dt),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export const IDLE=.58,COLD=290;
// No two engines are alike: how far its shaft runs off the others, how willing it is, how late its burner lights.
export const TRAIT=[{off:.004,will:1.04,late:.030},{off:-.007,will:.95,late:.105},{off:.011,will:.98,late:.068},{off:-.003,will:1.07,late:.000}];
export const drive={
 at:[[-2,.7,-4],[2,.7,-4],[-2,-.7,-4],[2,-.7,-4]],way:[[0,0,-1],[0,0,-1],[0,0,-1],[0,0,-1]],wide:.38,
 rpm:row(IDLE),push:row(0),burn:row(0),back:row(0),hot:row(COLD),open:row(.5),sick:row(0),lit:row(1),
 over:row(0), // Double Boost: the white fire of each engine, 0 to 1 and a little more at the blow
 fail:0,      // 0 to 1: how much the white fire flutters because the charge runs out
 wing:1,wingTo:1,load:0,press:0,charge:0,warp:0,tune:0,awake:1,flame:0,hush:0,wind:0,left:1,
};
const HUSH=.14; // seconds between the wish for the burners and the first of them
const own=Array.from({length:N},()=>({step:'run',since:0,fire:0,after:0,out:0,cough:0,white:0,wait:0,blow:0,gap:0,phase:Math.random()*9}));
let moving=false,clock=0,armed=0,cool=9,leap=0,reversed=false;
// awake: 1 running, 0 cold and dark. Called when the craft is put somewhere.
// say: who heard a fire begin hears it end, wherever the flight goes on.
export function resetDrive(awake=1,wing=1,say=()=>{}){
 own.forEach((o,i)=>{if(o.white)say({type:'white',i,on:false});if(o.fire)say({type:'burner',i,on:false})});
 for(let i=0;i<N;i++){
  drive.rpm[i]=awake?IDLE:0;drive.push[i]=drive.burn[i]=drive.over[i]=drive.back[i]=drive.sick[i]=0;drive.lit[i]=awake?1:0;drive.hot[i]=awake?900:COLD;drive.open[i]=awake?.55:.8;
  Object.assign(own[i],{step:awake?'run':'off',since:0,fire:0,after:0,out:0,cough:0,white:0,wait:0,blow:0,gap:0});
 }
 drive.wing=drive.wingTo=wing;drive.load=drive.press=drive.charge=drive.warp=drive.tune=drive.wind=drive.fail=0;drive.awake=awake;moving=false;armed=0;cool=9;leap=0;reversed=false;
}
// Flutter that never repeats: three waves whose rates have nothing in common.
const flutter=(t,p)=>.5*Math.sin(t*41.3+p)+.32*Math.sin(t*67.9+2.3*p)+.18*Math.sin(t*113.7+4.1*p);
// over: how much Double Boost there is, wind: the breath before it, left: what remains of its charge, 0 to 1, fires: which of the four is to burn white
// (craft.burst.fire). Without that all of them are, each a little later than the other.
// I: {on, thrust, boost, over, wind, left, fires, breaks, power, health[4], hover, back, volts, speed, agl, charge, warp, work, load, press, wing}
// breaks(i): called when the white fire of engine i breaks off for a moment because the charge runs out.
// back: thrust against the way, 0 to 1. The gas then leaves by the sides of the mouths, forward: drive.back, and push falls.
// It says: crank, ignite, quiet, flameout and relight of engine i; arm, a held breath before the burners, and burner {i,on};
// white {i,on}, the same for Double Boost; surge {i,force}; reverse {on}; wings {open} and wingsLocked {open}.
// thrust .10 idle, .62 full without boost, 1 with it, as the simulation has them. say(event) goes to the others.
export function driveFrame(dt,I,say=()=>{}){
 const d=drive;clock+=dt;
 const up=I.on,back=clamp(I.back||0,0,1),warp=I.warp||0,dry=clamp((I.thrust-.10)/.52,0,1),want=clamp(Math.max(dry,.26*I.hover*(up?1:0),I.work||0,.8*(I.charge||0),.85*back),0,1);
 // The burners throw it into the jump. While it lasts they are out.
 leap=warp>d.warp+1e-4&&warp>.02?.35:Math.max(0,leap-dt);const fire=up&&(I.boost>.22||leap>0);
 if(back>.15&&!reversed&&up){reversed=true;say({type:'reverse',on:true})}else if(reversed&&(back<.05||!up)){reversed=false;say({type:'reverse',on:false})}
 // In the breath before Double Boost the flames are drawn in to a point. What does not burn yet waits for the blow.
 const wind=I.wind||0,held=wind>.05,low=d.fail=(I.over||0)>.3&&!held?smooth(.25,.02,I.left??1):0;
 // Who lets go for a moment only gets the burners back at once.
 if(fire){if(!armed){armed=1;d.hush=cool>.8?HUSH:0;if(d.hush)say({type:'arm'})}cool=0}else{armed=0;cool+=dt}
 let most=0;
 for(let i=0;i<N;i++){
  const o=own[i],T=TRAIT[i],well=clamp(I.health[i],0,1);o.since+=dt;
  // From cold: the starter turns the shaft, then the flame lights and carries it on.
  if(o.step==='off'&&up&&well>.04&&o.since>.12+.26*i){o.step='crank';o.since=0;say({type:'crank',i})}
  else if(o.step==='crank'&&d.rpm[i]>.21){o.step='run';o.since=0;d.lit[i]=1;d.flame=1;say({type:'ignite',i})}
  else if(o.step==='run'&&!up&&(o.out+=dt)>.22*i){o.step='off';o.since=0;d.lit[i]=0;say({type:'quiet',i})}
  if(up)o.out=0;
  if(well<=.04&&d.lit[i]){d.lit[i]=0;o.step='off';o.since=-1e9;say({type:'flameout',i})}else if(well>.04&&o.since<-1e8){o.step='crank';o.since=0;say({type:'relight',i})}
  const lit=d.lit[i];
  // Shaft
  const free=1+(1-d.tune)*T.off,to=o.step==='crank'?.26:lit?free*(IDLE+.42*Math.pow(want,.72)*mix(.55,1,well)+.045*o.fire+(.05*o.white+.09*wind)*well)*mix(.9,1,Math.min(1,well*1.6)):0;
  const rise=(o.step==='crank'?.26:mix(.36,.62,d.rpm[i])+.6*wind+.5*o.blow)*T.will,fall=o.step==='off'?.055+.11*d.rpm[i]:.20+.16*d.rpm[i];
  d.rpm[i]+=clamp((to-d.rpm[i])*5,-fall,rise)*dt;
  // A shaft that is far below what is asked for gives little thrust: that is the weight one feels.
  const spun=clamp((d.rpm[i]-IDLE)/(1-IDLE),0,1.15);
  // Burner. It needs a fast shaft, lights with a blow and settles.
  const can=fire&&lit&&d.rpm[i]>.70&&well>.25;
  if(can){o.after+=dt;if(!o.fire&&!held&&o.after>(d.hush||0)+T.late){o.fire=1;o.kick=1;say({type:'burner',i,on:true})}}else{o.after=0;if(o.fire){o.fire=0;say({type:'burner',i,on:false})}}
  o.kick=(o.kick||0)*Math.exp(-9*dt);
  // The white fire. It lights the burner with it where that was out. fly/boost.js knows which engine can and when one of them drops out.
  const hot=can&&d.rpm[i]>.62&&(I.fires?I.fires[i]:(I.over||0)>.04);
  if(hot){o.wait+=dt;if(!o.white&&(I.fires||o.wait>.55*T.late+.10*(1-well))){o.white=1;o.kick=1;o.blow=1;say({type:'white',i,on:true});if(!o.fire){o.fire=1;say({type:'burner',i,on:true})}}}else{o.wait=0;if(o.white){o.white=0;say({type:'white',i,on:false})}}
  o.blow*=Math.exp(-6*dt);
  // The charge runs out: the white fire breaks off for moments, now in this engine and now in that, the less there is left the more.
  o.gap=low?Math.max(0,o.gap-dt):0;if(low&&!o.gap&&Math.random()<dt*(1.5+9*low*low)){o.gap=.03+.09*Math.random();I.breaks?.(i)}
  // An ill engine stumbles: now and then it drops out for a moment.
  const ill=1-well;o.cough*=Math.exp(-4.5*dt);if(ill>.12&&lit&&Math.random()<dt*ill*1.1){o.cough=.4+.6*Math.random();say({type:'surge',i,force:o.cough})}
  d.sick[i]+=(clamp(.9*ill+.8*o.cough,0,1)*lit-d.sick[i])*ease(9,dt);
  const shake=1+(.05+.42*d.sick[i])*flutter(clock+3.1*i,o.phase)-.5*o.cough;
  const gas=lit*clamp(Math.pow(spun,1.5)*mix(.45,1,well)*shake,0,1.1);
  d.back[i]+=(back*gas-d.back[i])*ease(back>d.back[i]?5:7,dt);d.push[i]+=(gas*(1-.9*back)*(1-.6*wind)-d.push[i])*ease(wind>.1?24:14,dt);
  d.burn[i]+=(o.fire*mix(.4,1,well)*clamp(shake+.35*o.kick,0,1.4)*(1-.75*wind)-d.burn[i])*ease(wind>.1||o.blow>.1?24:o.fire?16:8,dt);
  const flick=1-low*(.18+.22*flutter(1.7*clock+5*i,o.phase)+(o.gap?.35+.45*low:0));
  d.over[i]+=(o.white*mix(.35,1,well)*clamp((1+.5*(shake-1))*flick+.45*o.blow,0,1.5)-d.over[i])*ease(o.white?o.blow>.3?45:26:o.after?9:6,dt);if(d.over[i]<.002&&!o.white)d.over[i]=0;
  // Metal: it takes the heat up fast and gives it off by its fourth power.
  const h=d.hot[i],goal=lit?820+430*(d.push[i]+d.back[i])+640*d.burn[i]+430*d.over[i]:COLD;
  d.hot[i]=goal>h?h+(goal-h)*ease(.9+.9*d.over[i],dt):Math.max(goal,h-dt*(7+118*Math.pow(h/1500,4)));
  // Mouth: wide at idle, narrow at full thrust, wide again for the burner.
  // In the breath it closes to a point, at the blow it is thrown open.
  d.open[i]+=(clamp(lit?mix(mix(mix(.62,.12,Math.min(1,spun)),.95,Math.min(1,o.fire?Math.max(d.burn[i],o.blow):d.burn[i])),1,Math.min(1,d.over[i]))*(1-.94*wind):.8,0,1)-d.open[i])*ease(wind>.1?15:o.blow>.2?22:5.5,dt);
  most=Math.max(most,d.rpm[i]);
 }
 d.flame*=Math.exp(-3*dt);d.awake=up?1:0;d.wind=wind;d.left=I.left??1;
 // The jump: the shafts fall into step.
 d.charge=I.charge||0;d.warp=I.warp||0;d.tune+=(clamp(1.4*d.charge+d.warp,0,1)-d.tune)*ease(1.1,dt);
 d.load+=((I.load||0)-d.load)*ease(9,dt);d.press=I.press||0;
 // Wings
 const wing=I.wing??(d.charge>.12||d.warp>.02||I.agl<5&&I.speed<14||!up?0:I.speed>34||I.agl>14?1:d.wingTo);
 if(wing!==d.wingTo){d.wingTo=wing;moving=true;d.pace=0;say({type:'wings',open:!!wing})}
 if(moving){d.pace=Math.min(1,(d.pace||0)+3*dt);const left=Math.abs(d.wingTo-d.wing),v=Math.min(.78,.10+2.6*left)*d.pace;d.wing=clamp(d.wing+Math.sign(d.wingTo-d.wing)*Math.min(left,v*dt),0,1);if(left<.0015){d.wing=d.wingTo;moving=false;say({type:'wingsLocked',open:!!d.wingTo})}}
 return d;
}
// Sums the others ask for.
export const thrustNow=()=>{let s=0;for(let i=0;i<N;i++)s+=drive.push[i]+drive.back[i]+1.9*drive.burn[i]+1.7*drive.over[i];return s/N};

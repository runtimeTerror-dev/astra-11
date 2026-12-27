// The desk. Everything reaches the ear on one of a few ways: through the air, through the frame of the craft, from the world, from the hull,
// inside the cabin, from the instruments. Where one listens from sets the ways, the sliders set the groups.
//
//  air, frame   the engines: the same strips go into both
//  environment  the world, through the air      felt   what presses on the hull itself, also where there is no air
//  glass        what touches the panes          mechanical  the craft     cabin  only in the seat
//  interface, music                             echo   whatever is to come back from the walls (rooms.js)
//  signal       what the craft says on a journey: that it has arrived, that it is in one's hands again. It follows the slider of the craft
//  leap, drop   the two blows of a journey: they push everything aside, so they pass the ducks by, but they follow the sliders of the engines and of the world
import {amp,knob,lim,mix,stopAt,tools,worklet} from './parts.js';
import {slider} from './curves.js';
import {limitCode} from './limit.worklet.js';
export const GROUPS=['engine','environment','mechanical','interface','music'];
export async function makeMixer(ctx,out,{levels={},tap=()=>{}}={}){
 const {gain,filter}=tools(ctx),K=(p,tau,least)=>knob(ctx,p,tau,least),now=()=>ctx.currentTime;
 // At the end the limiter. Without worklets the best there is.
 const front=gain(1,out);let end;if(await worklet(ctx,'astra-limit',limitCode)){end=new AudioWorkletNode(ctx,'astra-limit',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});end.connect(front)}
 else{end=ctx.createDynamicsCompressor();end.threshold.value=-4;end.knee.value=0;end.ratio.value=20;end.attack.value=.001;end.release.value=.12;const g=gain(amp(-2.2),front);end.connect(g)}
 const closer=gain(1,filter('highpass',20,.7,end)),master=gain(1,closer),rest=gain(1,master),outside=gain(1,rest),group={},ducks={},level={},sent={};
 for(const n of GROUPS){const d=ducks[n]=gain(1,n==='interface'?master:n==='engine'||n==='environment'?outside:rest);group[n]=gain(1,d);tap(n,d)}
 // sick: something that is no number has come out of a filter in here. It will give nothing else until it is made anew.
 const m={ctx,group,last:gain(1,master),leap:gain(1,master),drop:gain(1,master),sick:false},blow={engine:K(m.leap.gain,.03),environment:K(m.drop.gain,.03)};
 if(end.port)end.port.onmessage=e=>{if(e.data==='sick')m.sick=true};
 // The engines
 const airG=gain(1,group.engine);m.air=filter('lowpass',20000,.5,airG);const frameG=gain(amp(-16.5),group.engine),frameB=filter('lowpass',380,.6,frameG);m.frame=filter('lowpass',900,.5,frameB);
 // The world
 const envG=gain(1,group.environment);m.environment=filter('lowpass',20000,.5,envG);const feltG=gain(1,group.environment);m.felt=filter('lowpass',20000,.5,feltG);
 m.glass=gain(1,group.environment);
 // The craft
 const mechG=gain(amp(-6),group.mechanical);// In a vacuum only what the metal carries reaches the lens.
 const hull2=filter('lowpass',20000,.6,mechG),hull1=filter('lowpass',20000,.6,hull2);m.mechanical=hull1;m.cabin=gain(0,group.mechanical);m.signal=gain(1,group.mechanical);m.interface=group.interface;const musG=gain(1,group.music);m.music=musG;
 // What the walls and the cabin get to hear. The echo of the engines follows their slider.
 m.echo=gain(1);const echoE=gain(1,m.echo);m.air.connect(echoE);m.cabinSend=gain(0);mechG.connect(m.cabinSend);m.cabin.connect(m.cabinSend);
 const k={airG:K(airG.gain,.08),airF:K(m.air.frequency,.08,.02),frameG:K(frameG.gain,.08),frameF:K(frameB.frequency,.08,.02),bone:K(m.frame.frequency,.08,.02),envG:K(envG.gain,.08),envF:K(m.environment.frequency,.08,.02),feltG:K(feltG.gain,.08),feltF:K(m.felt.frequency,.08,.02),glass:K(m.glass.gain,.08),mechG:K(mechG.gain,.08),h1:K(hull1.frequency,.1,.02),h2:K(hull2.frequency,.1,.02),cabin:K(m.cabin.gain,.08),music:K(musG.gain,.2),room:K(m.cabinSend.gain,.1),echoE:K(echoE.gain,.1)};
 // seat 0..1, air: how much of it there is, mach, far: what the way from the craft to the lens takes away {gain, cutoff}
 // burn, fire: how much of the first boost and of Double Boost there is. That one shakes the frame so hard that the metal carries its growl and its whine,
 // also where there is no air. Between near walls either of them is loud enough by itself: what goes on there gets less of an echo, single blows keep theirs.
 m.place=({seat=0,air=1,mach=0,far=1,cut=20000,deaf=0,burn=0,fire=0})=>{
  const s=lim(seat,0,1),log=(a,b)=>a*(b/a)**s,fast=lim((mach-.97)/.06,0,1);
  // In the seat the glass is between me and my engines. Faster than sound I leave their roar behind.
  k.airG(air*mix(far,amp(mix(-9,-20,fast)),s));k.airF(Math.min(cut,log(20000,650)));k.frameG(mix(amp(-16.5+9*(1-air)*fire)*Math.min(1,far*1.5),amp(-4.5+3*fire-3.5*burn*(1-fire)),s));{const open=1+fire*(2.6*s+1.3*(1-air)*(1-s));k.frameF(log(380,420)*open);k.bone(900*open)}
  k.envG(air*amp(-14*s));k.envF(log(20000,900));k.feltG(amp(-9*s-6*deaf));k.feltF(log(6000,900));k.glass(air*amp(-6*s));
  k.mechG(mix(amp(-6)*Math.min(1,far*2),1,s));{const f=420*(20000/420)**Math.max(s,Math.min(1,air*1.6));k.h1(f);k.h2(f)}k.cabin(s);k.music(amp(-2*s));k.room(s*amp(-9));k.echoE(sent.engine*(1-s)*amp(-9*fire-8*burn*(1-fire)));
 };
 // Sliders and the pause: everything goes on far away, the music only a little.
 let held=false;
 const set=(n,tau)=>{const v=slider(levels[n]??.8)*(held&&n!=='interface'&&n!=='master'?amp(n==='music'?-10:-25.6):1);if(n==='master')level.master(slider(levels.master??.8),tau);else{level[n](v,tau);blow[n]?.(v,tau);if(n==='engine')sent.engine=v}};
 level.master=K(master.gain,.03);for(const n of GROUPS)level[n]=K(group[n].gain,.03);
 for(const n of ['master',...GROUPS]){level[n].now(slider(levels[n]??.8));blow[n]?.now(slider(levels[n]??.8));if(n==='engine')sent.engine=slider(levels[n]??.8)}
 m.level=(n,v)=>{levels[n]=v;set(n,.03)};
 m.hold=on=>{held=!!on;for(const g of GROUPS)set(g,.12)};
 // How much closer than in flight everything stands, in dB: in the still views one sits and listens.
 const nearer=K(closer.gain,1.2,.01);m.lift=dB=>nearer(amp(dB),dB?1.2:.5);
 // Ducking is written down at the event that asks for it. The deepest one wins, they do not add.
 const under={};
 m.duck=(names,dB,a=.02,h=.15,r=.6)=>{
  const t=now();for(const n of names){const u=under[n];if(u&&t<u.until&&u.dB<=dB&&u.until>=t+a+h)continue;if(u&&t<u.until+u.r&&u.dB<dB&&t<u.until)continue;
   under[n]={dB,until:t+a+h,r};const p=ducks[n].gain;stopAt(p,t);p.linearRampToValueAtTime(amp(dB),t+a);p.setValueAtTime(amp(dB),t+a+h);p.setTargetAtTime(1,t+a+h,r/3)}
 };
 m.unduck=(names,r=.3)=>{const t=now();for(const n of names){delete under[n];const p=ducks[n].gain;stopAt(p,t);p.setTargetAtTime(1,t,r)}};
 // A held breath: everything but the instruments falls away within 40 ms, for s seconds at most. hush(0) lets it go at once.
 let quiet=0;
 m.hush=(dB,s=.25,back=.02)=>{const p=rest.gain,t=now();stopAt(p,t);if(dB<0){quiet=t+s;p.linearRampToValueAtTime(amp(dB),t+.04);p.setValueAtTime(amp(dB),t+Math.max(.05,s));p.setTargetAtTime(1,t+Math.max(.05,s),back)}else{quiet=0;p.setTargetAtTime(1,t,Math.min(back,.006))}};
 // Nothing at all, from `at` seconds on and for `most` seconds: hush(0) opens it again, at once if it is told so.
 m.hole=(at,dB,most)=>{const p=rest.gain,t=now();stopAt(p,t);p.setTargetAtTime(1,t,.01);p.setValueAtTime(1,t+at);p.linearRampToValueAtTime(amp(dB),t+at+.01);p.setValueAtTime(amp(dB),t+at+.01+most);p.setTargetAtTime(1,t+at+.01+most,.03)};
 // The end: all of it is cut off after `at` seconds, and stays so until somebody opens it again. Only what goes to `last` is still heard.
 m.shut=(at,back=0)=>{const p=rest.gain,t=now();stopAt(p,t);p.setTargetAtTime(0,t+at,.012);if(back)p.setTargetAtTime(1,t+at+back,.2)};
 m.open=tau=>{const p=rest.gain,t=now();stopAt(p,t);p.setTargetAtTime(1,t,tau/3)};
 // Where time runs away, the last of the outside lies on a tape, and the tape runs at the pace of the crew's clock: v seconds of it in one of ours.
 let past=null;
 m.tape=(v,loud,dt)=>{
  if(!past){if(v>.93)return;const g=gain(0,rest),f=filter('lowpass',3200,.4,g),d=ctx.createDelay(30);outside.connect(d).connect(f);d.delayTime.value=.03;past={d,g,f,k:K(g.gain,.25),live:K(outside.gain,.25),at:.03,t:now(),idle:0}}
  const t=now(),still=lim((.95-v)/.65,0,1);past.k(still*loud);past.live(1-still);while(dt&&past.t<t+.25){past.t=Math.max(past.t,t-.1)+.1;past.at=Math.min(28.5,past.at+.1*(1-(v>.93?1:v)));past.d.delayTime.linearRampToValueAtTime(past.at,past.t)}
  past.idle=still<.004?past.idle+dt:0;if(past.idle>4){outside.disconnect(past.d);past.d.disconnect();past.g.disconnect();past=null;outside.gain.setTargetAtTime(1,t,.05)}
 };
 m.hushed=()=>now()<quiet;
 // For the page: the tab is hidden, the flight ends, it is switched off and on.
 m.front=front;m.fade=(v,tau)=>{const p=front.gain;stopAt(p,now());p.setTargetAtTime(v,now(),tau)};
 // A processor that is not told to end stays for ever, and it has to be heard once more to hear that.
 m.stop=()=>{end.port?.postMessage('end');setTimeout(()=>{end.disconnect();front.disconnect()},120)};
 return m;
}

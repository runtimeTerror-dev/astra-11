// The four engines. One worklet plays the recordings for all of them, each comes out by itself, goes through a body of its own (no two are
// built alike) and then both ways: through the air from its side, and through the frame.
import {any,knob,lim,mix,stopAt,tools,wander,worklet} from './parts.js';
import {at,CURVES,TRIM} from './curves.js';
import {grainsCode} from './grains.worklet.js';
import {makeBed} from './beds.js';
// cue, played by, its curve, which take, where it fades in and out, how much it drifts, how much single gusts of flame move it, from which pitch on it is softened.
// The last five are Double Boost: white fire (roar, crackle) by how much of it there is, and pumps of its own (scream, growl, throb) that run up before it and run down behind it
const LAYERS=[['turbine_air','n'],['turbine_tone','n',0,null,null,.35,0,2600],['turbine_low','n'],['idle','n'],['core','push',0,0,[-1,0,.35,.6]],['core','push',0,1,[.35,.6,8,9]],['core','burn','core_hot',2,null,1,.4],
 ['exhaust','push',0,0,[-1,0,.25,.5]],['exhaust','push',0,1,[.25,.5,.6,.9],1,.7],['exhaust','push',0,2,[.6,.9,8,9],1,1],['burn','burn',0,0,null,1,1.2],['burn','burn',0,1,[.6,.95,8,9],1,1.9],['grind','sick'],['howl','sick'],['gather','charge'],
 ['roar','over',0,null,null,.3,.7],['crackle','over',0,null,null,1.2,2],['scream','pump',0,null,null,.5,0],['growl','pump',0,null,null,1.2,.5],['throb','pump',0,null,null,.6,0]];
// What gives way to it, in dB: it is a machine of its own, not the burner turned up. All of them are back when it ends.
const YIELD={exhaust:18,burn:12,core:9,turbine_air:10,turbine_tone:9,turbine_low:8};
const given=new WeakMap(); // of every context, which recordings its worklet has
const SHARE=[.1,.26,.3,.34]; // of the loudness, in each of the four bands of colour
const NONE=[0,0,0,0],SIDE=[-.62,.62,-.5,.5],BODY=[1.03,.95,1.06,.98];
export async function makeEngines(ctx,mixer,bank,rnd=Math.random,{solo,seed=1}={}){
 const {gain,filter,pan}=tools(ctx),here=await worklet(ctx,'astra-grains',grainsCode),on=new Set();let had=given.get(ctx);if(!had)given.set(ctx,had=new Set());
 // What the worklet gets of a cue that is there. Those of a later pack are handed in when they come, and each recording only once.
 const layer=([cue,by,curve,take,band,loose=1,wild=0,soft=0])=>{
  const q=bank.get(cue),name=cue+(take??''),d=q?.d;if(!q?.own||q.name!==cue||on.has(name)||d.kind==='ramp'&&!q.n)return null;const level=d.kind==='ramp'?q.level??=course(q.good[0]):null,x=had.has(name)?null:(take==null?q.good:[q.good[Math.min(take,q.good.length-1)]]).map(t=>t.x[0]);if(x&&!x[0].length)return null;on.add(name);had.add(name);
  return {name,kind:d.kind,by,soft,curve:solo&&solo!==name&&solo!==cue?[[0,-80]]:CURVES[curve||cue],band,loose:solo?0:loose,wild:solo?0:wild,rest:solo?0:by==='burn'?2.5:by==='over'||by==='pump'?1:4,yield:solo?0:YIELD[cue]||0,x,rate:q.good[0].rate,lufs:d.lufs,lift:TRIM[name]??TRIM[cue]??0,n:q.n,step:d.n?.step,level,grain:d.grain,at:d.at,drift:d.drift??(cue==='howl'?.03:.004),pad:d.pad,cross:d.cross};
 };
 const send=()=>{const l=LAYERS.map(layer).filter(Boolean);if(l.length)w.port.postMessage({layers:l},bank.gives?[...new Set(l.flatMap(o=>o.x||[]).map(x=>x.buffer))]:[])};
 let w=null,P=null,spare=null,mended=0;
 if(here){w=new AudioWorkletNode(ctx,'astra-grains',{numberOfInputs:0,numberOfOutputs:4,outputChannelCount:[1,1,1,1],processorOptions:{seed,still:!!solo}});P=w.parameters;w.port.onmessage=()=>{if(!mended++)console.warn('An engine gave what is no number and began anew')};send()}
 else{const beds=[['idle','rpm','idle'],['core','push','core'],['exhaust','push','exhaust'],['burn','burn','burn']].map(([c,by,curve])=>{const q=bank.get(c);return q&&{b:makeBed(ctx,null,q,{width:.6,rnd}),by,curve,w:wander(rnd)}}).filter(Boolean);for(const x of beds){x.b.out.connect(mixer.air);x.b.out.connect(mixer.frame)}spare=beds}
 // Written down only when it has changed: thirty inputs at every picture are thirty more things for the thread that plays.
 const input=p=>{let was=NaN;return (v,t)=>{if(v!==was){was=v;p.setValueAtTime(v,t)}}},all=w&&Object.fromEntries(['charge','thin','wind','open','bend'].map(n=>[n,input(P.get(n))]));
 const E=SIDE.map((side,i)=>{
  const p=pan(side,mixer.air);p.connect(mixer.frame);const top=filter('highshelf',1300,.7,p),k=BODY[i],b3=filter('peaking',1900*k,.9,top,2),b2=filter('peaking',410*k,1.2,b3,3),b1=filter('peaking',140*k,1.2,b2,5),voice=gain(1,b1);if(w)w.connect(voice,i);
  return {side,pan:p,voice,spark:0,low:false,b:[[knob(ctx,b1.gain,.12,.05),5],[knob(ctx,b2.gain,.12,.05),3],[knob(ctx,b3.gain,.12,.05),2]].map(([set,g])=>({set,g,w:wander(rnd,1.1)})),top:knob(ctx,top.gain,.05,.02),place:knob(ctx,p.pan,.1,.02),p:w&&['n','push','burn','sick','over','pump'].map(n=>input(P.get(n+i)))};
 });
 // Colour that all four change together, the way the air between them and the ear does. What one band gains the others lose.
 let turn=0;const hue=[0,1,2,3].map(()=>({w:wander(rnd),dB:0}));
 return {
  // Where the single sounds of an engine go: beside its body, not through it.
  side:i=>E[i&3].pan,strips:E,
  more(){if(w)send()},
  drop(names){if(!w)return;const gone=LAYERS.filter(l=>names.includes(l[0])).map(l=>l[0]+(l[3]??'')).filter(n=>{had.delete(n);return on.delete(n)});if(gone.length)w.port.postMessage({drop:gone})},
  // d: the drive. fire, pump: the white fire of each engine and the speed of its pumps, wind: the breath before it, open: how far the roar has opened behind the blow (over.js). facing: 1 when the lens looks the way of the craft, -1 against it. wide: how far apart the sides are. bend: the pitch of what comes or goes. thin: 1 where there is no air
  frame(d,dt,{seat=0,facing=1,wide=1,pan:off=0,bend=1,thin=0,fire=NONE,pump=NONE,wind=0,open=1}={}){
   const t=ctx.currentTime;turn++;
   if(spare){const m=k=>(d[k][0]+d[k][1]+d[k][2]+d[k][3])/4;for(const x of spare)x.b.set(at(CURVES[x.curve],m(x.by))+x.w(dt),lim(1500+9000*m('push')+9000*m('burn'),300,20000),1,.03);return}
   if(!solo){let m=0;for(let k=0;k<4;k++)m+=SHARE[k]*(hue[k].dB=hue[k].w(dt));for(const h of hue)h.dB-=m}
   for(let i=0;i<4;i++){
    const e=E[i],p=e.p;p[0](lim(d.rpm[i],0,1.2),t);p[1](lim(d.push[i],0,1.4),t);p[2](lim(d.burn[i],0,1.5),t);p[3](lim(d.sick[i],0,1),t);p[4](lim(fire[i],0,1.5),t);p[5](lim(pump[i],0,1.25),t);
    // In the seat one hears two of the four bands of colour, and there it is loudness: less of it. Double Boost lives by its own flames.
    // Fire gets brighter with thrust. The mouth of the nozzle opens and shuts the highest of its three notes.
    if((turn+i)%3===0){const q=3*dt,calm=(1-.45*seat)*(1-.5*lim(fire[i],0,1));for(let k=0;k<3;k++){const b=e.b[k];b.set(b.g*(k>1?.5+d.open[i]:1)+(solo?0:lim(calm*(1.3*b.w(q)+2.2*hue[k].dB),-9,7)))}e.top(lim(1.1*hue[3].dB,-5,4)+5*lim(d.push[i],0,1.1)+5*lim(d.burn[i],0,1.2)-3*lim(fire[i],0,1)-2*(1-lim(d.rpm[i]*2,0,1)));e.place(lim(off+e.side*facing*wide,-1,1))}
   }
   all.charge(lim(d.charge||0,0,1),t);all.thin(lim(thin,0,1),t);all.wind(lim(wind,0,1),t);all.open(lim(open,0,1),t);all.bend(lim(bend,.5,2),t);
  },
  // It stumbles: gone for 90 ms, then it flutters back.
  stumble(i,force){
   const p=E[i&3].voice.gain,t=ctx.currentTime,low=10**(-12*force/20),n=40,c=new Float32Array(n);let a=0;for(let k=0;k<n;k++){a+=any(7,12,rnd)*.5/n*2*Math.PI;c[k]=mix(low,1,k/(n-1))*(1-.55*force*(1-k/(n-1))*(.5+.5*Math.sin(a)));}c[0]=low;c[n-1]=1;
   stopAt(p,t);p.linearRampToValueAtTime(low,t+.012);p.setValueAtTime(low,t+.09);try{p.setValueCurveAtTime(c,t+.095,.5)}catch{p.setTargetAtTime(1,t+.1,.15)}
  },
  stop(){if(w){w.port.postMessage('end');setTimeout(()=>w.disconnect(),120)}if(spare)for(const x of spare)x.b.stop();setTimeout(()=>{for(const e of E)e.pan.disconnect()},120)},
  worklet:here,get mended(){return mended},
 };
}
// How loud a run-up is along its way, every .05 s in LUFS, so that the curve alone says how loud the engine is.
function course({x:[x],rate}){
 const n=Math.round(rate*.05),N=Math.floor(x.length/n),o=new Float32Array(N),A=1-Math.exp(-2*Math.PI*60/rate),B=1-Math.exp(-2*Math.PI*1500/rate);let a=0,b=0;
 // Close to the weighting of the ear: less below 60 Hz, 4 dB more above 1.5 kHz.
 for(let i=0;i<N;i++){let s=0;for(let k=i*n;k<i*n+n;k++){const v=x[k]/32768;a+=(v-a)*A;const h=v-a;b+=(h-b)*B;const y=h+.58*(h-b);s+=y*y}o[i]=s/n}
 const y=o.slice();for(let i=0;i<N;i++){let s=0,c=0;for(let k=Math.max(0,i-8);k<=Math.min(N-1,i+8);k++){s+=y[k];c++}o[i]=Math.max(-60,-.691+10*Math.log10(2*s/c+1e-9))}return o;
}

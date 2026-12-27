// Near the hole: the gas on the hull, the field in the metal, the tide in the frame, what breaks and in which order, time that runs away, and the end.
// The rules are those of the first deep sound; its voices were tones, now they are things.
import {any,lim,mix,ramp} from './parts.js';
export function makeDeep({ctx,mixer,engines,rnd,layer,say,body,jet,after}){
 const r=(a,b)=>any(a,b,rnd),chance=k=>rnd()<k,{felt,mechanical,cabin}=mixer;
 const G={gas1:layer('gas','gas',felt,{take:0,size:1.4,tau:.03}),gas2:layer('gas','gas',felt,{take:1,size:1.4,tau:.03}),gas3:layer('gas','gas',felt,{take:2,size:1.5,tau:.02}),field:layer('field','field',mechanical,{size:1.2}),edge:layer('edge','edge',mechanical,{sink:false}),fire:layer('fire','fire',mechanical,{width:.5})};
 let D={},S={},seat=0,low=1,end=-1,out=true,own=0,lit=1e9,fuse=0,room=1,rout=0,shock=0,quake=0,lost=false,cut=false,was=0,clump=0,over=0,worn=0,mute=false,up=true,hush=0,clock=0,open=false,far=null,fold=9,flick=0;
 const deepSay=(cue,l,o={})=>say(cue,l,{...o,rate:(o.rate||1)*low}),bone=(cue,l,o={})=>body(cue,l,{...o,wet:-99,rate:(o.rate||1)*low}),pan=e=>lim(e.pan||0,-1,1),dull=e=>mix(12000,2600,lim(e.back??.3,0,1));
 const crackle=(k,p)=>{for(let i=0;i<1+k*3;i++)bone('arc',mix(-40,-26,k)-3*i,{pan:lim(p+r(-.3,.3),-1,1),at:i*r(.03,.14),gate:.05,gateOf:'arc'+i})};
 // ---- what happens ----
 const happen={
  // Small things tick, larger ones ring the hull.
  impact(e){const k=lim(e.force??.5,0,1);if(k<.35&&!after('impact',.09))return;if(k<.3)bone('stone',mix(-42,-32,k/.3),{pan:pan(e),cut:dull(e)});else{bone(k>.7?'hit_heavy':k>.45?'hit_mid':'hit_light',mix(-32,-15,(k-.3)/.7),{pan:pan(e),cut:dull(e)});bone('stone',-34+6*k,{pan:pan(e)})}shock=Math.max(shock,.5*k)},
  arc(e){const k=lim(e.force??.4,.05,1);bone('arc',mix(-38,-21,k**.6),{pan:pan(e),pan2:e.to,cut:dull(e),gate:.33});if(k>.5&&!cut)say('relay',-38,{len:r(.05,.15),fade:.02,to:cabin});flick=Math.max(flick,.4*k)},
  crack(e){const k=lim(1-(D.frame??.6),.25,1);bone('snap',mix(-21,-13,k),{pan:pan(e),rate:.75});bone('groan',mix(-29,-20,k),{at:.12,pan:pan(e)*.4,rate:.85});bone(k>.5?'glass_crack':'creak',mix(-32,-23,k),{at:r(.03,.1),pan:-pan(e)});for(let i=0;i<2;i++)bone('creak',-34+6*k,{at:r(.3,1.2),pan:r(-.6,.6)});mixer.duck(['engine','environment'],-3-5*k,.01,.25,.6);quake=Math.max(quake,k)},
  break:e=>part(e),tear:e=>part(e),
  engineOut(e){const i=e.i??0;jet('blast_near',i,-24,{len:1.6,fade:.6});jet('cough',i,-24,{at:.18});jet('cough',i,-27,{at:r(.4,.7)});bone('hit_mid',-24,{pan:pan(e),at:.02});mixer.duck(['engine','environment'],-7,.01,.25,.6);if(!cut)warn('engine'+i,30,()=>say('relay',-28,{at:1.1}))},
  engineOn(e){const i=e.i??0;jet('starter',i,-30);jet('ignite',i,-28,{at:.9})},
  cough(e){const i=e.i??0,n=1+rnd()*2.2|0;let t=0;for(let k=0;k<n;k++){jet('cough',i,r(-26,-21)-3*k,{at:t});t+=r(.08,.26)}engines.stumble(i,lim(.4+.5*(e.force??.5),0,1))},
  // The coating has burnt through: it peels off everywhere at once.
  burnt(){for(let i=0;i<5;i++)bone('stone',r(-32,-26),{at:r(0,1),pan:r(-.9,.9)});crackle(.5,r(-.5,.5));bone('strand',-24,{at:.1})},
  short(){crackle(.8,r(-.5,.5));if(!cut)say('relay',-27,{len:.3,fade:.05});flick=1;hush=.12},
  // The shield goes: half a second of nothing, and then the gas is at the hull itself.
  shield(e){if(e.up){up=true;deepSay('field',-30);return}up=false;hush=.6;crackle(.9,0);mixer.duck(['engine','environment'],-16,.03,.5,.25);bone('buffet',-18,{at:.6});bone('groan',-23,{at:.66,rate:.9});warn('shield',20,()=>say('relay',-26,{at:1.2}))},
  // Nothing marks this place. Only the wire falls silent, and the floor seems to sink.
  horizon(){cut=true;say('tap',-40,{rate:.6});deepSay('tide',-26,{rate:.7});mixer.duck(['engine','environment'],-3,.3,1.4,1.2)},
  end:e=>last(e),far(){signal(1)},
 };
 // Off it goes: a snap where it sat, its own voice, and the way the gas takes it. When a hull sheds twenty in a second, only the heavy ones keep a voice.
 function part(e){
  const p=e.piece||{},m=Math.max(p.mass||5,e.mass||0),big=ramp(-.7,7.4,Math.log(m)),tide=e.type==='tear',at_=pan(e),w=e.way||[0,0,-1],off=lim(at_+w[0]*1.4,-1,1),L=mix(-36,-14,big**.75)-(tide?1:0)-9*Math.min(1,worn)*(1-big),need=.14+(tide?1.2:.75)*big;
  // One gets used to small things that go on. The first plates are loud, the fiftieth is part of the storm; the heavy ones never are.
  worn=Math.min(1.5,worn+.14);rout=Math.min(1.6,rout+.05+.4*big);shock=Math.max(shock,.25+.7*big);quake=Math.max(quake,big);
  if(room<(big<.8?need:-.9)&&p.kind!=='keel'){if(after('snap',.12))bone('snap',L-8,{pan:at_,cut:dull(e),rate:mix(1.5,.8,big)});return}room-=need;
  bone('snap',L-3,{pan:at_,cut:dull(e),rate:mix(1.4,.65,big)});if(big>.3)mixer.duck(['engine','environment','music'],-9*big,.01,.1+.5*big,.4+.5*big);
  if(p.kind==='glass'){bone('glass_go',L+3,{pan:at_});if(!lost){lost=true;say('air_out',-17,{at:.08,to:seat>.3?cabin:mechanical});mixer.duck(['engine','environment'],-8,.02,.5,1)}}
  else if(tide||big>.55){bone('tear',L,{at:.02,pan:at_,pan2:off,cut:dull(e),rate:mix(1.2,.75,big)});bone('wreck',L-4,{at:.1,pan:at_*.5,rate:mix(1.1,.8,big)})}
  else bone('plate_off',L-1,{at:.015,pan:at_,pan2:off,cut:e.gas>.03?6000:dull(e),rate:mix(1.35,.8,big)});
  if(p.kind==='pipe')bone('hiss',-32,{at:.1,pan:at_});if(p.kind==='engine')jet('blast_near',e.i??(at_<0?0:1),-20,{at:.05,len:2,fade:1});if(p.kind==='cabin'||p.kind==='lamp')crackle(.4,at_);
  if(p.kind==='frame'||p.kind==='keel'){bone('groan',L-3,{at:.15,rate:.7});if(!cut)warn('frame',14,()=>say('buzzer',-25,{at:1,take:0}))}
 }
 const said={},warn=(k,s,f)=>{if(clock-(said[k]??-99)<s||clock-(said.any??-99)<1.6||end>=0)return;said[k]=said.any=clock;f()};
 // The last tear, a tenth of a second of nothing at all, and the blow. Inside, the white belongs to the light: it waits until the picture burns out.
 function last(e){
  if(end>=0)return;end=0;hush=0;out=!e.inside;open=false;lit=1e9;bone('wreck',-15);bone('tear',-16,{rate:1.25,len:.3,fade:.02});
  if(e.wait){fuse=9;mixer.shut(.3,.25)}else{mixer.shut(.25);blow(.38)}
 }
 function blow(t){
  lit=clock+t;for(const p of [-.6,.6])say('blast_near',-12,{at:t,pan:p,to:mixer.last});say('leap',-14,{at:t+.01,to:mixer.last});
  if(out)for(let i=0;i<5;i++)say(i%2?'wreck':'snap',-22-3*i,{at:t+.15+i*r(.08,.25),pan:r(-.8,.8),to:mixer.last,rate:r(.5,.9)});
 }
 // What the far observer still gets from the craft: one steady tone, the only one in the game. Its beats come later and later, it sinks and falls apart
 // into single knocks, and there is never a last one.
 const mum=()=>{if(!far)return;const t=ctx.currentTime;far.g.gain.cancelScheduledValues(t);far.g.gain.setTargetAtTime(0,t,.12);try{far.o.stop(t+1)}catch{}far=null};
 function signal(k){
  if(end<0||far?.k>=k)return;mum();fuse=0;const n=600,re=new Float32Array(n),im=new Float32Array(n);for(let i=1;i<n;i++)re[i]=i**-.35*Math.exp(-((i/420)**2));
  const g=ctx.createGain(),v=ctx.createBiquadFilter(),o=ctx.createOscillator();v.type='lowpass';v.Q.value=.8;o.setPeriodicWave(ctx.createPeriodicWave(re,im));o.connect(v).connect(g).connect(mixer.last);
  const t=Math.max(ctx.currentTime+.05,ctx.currentTime+Math.max(0,lit-clock)+1.7),E=lim(fold,3,20);o.frequency.setValueAtTime(293.66,t);o.frequency.setTargetAtTime(.012,t+1.2,E);v.frequency.setValueAtTime(700,t);v.frequency.setTargetAtTime(190,t+1.2,E*.8);
  g.gain.setValueAtTime(0,ctx.currentTime);g.gain.setValueAtTime(.002*k,t);g.gain.exponentialRampToValueAtTime(.16*k,t+1.9);g.gain.setTargetAtTime(.008*k,t+1.9,E*1.15);o.start(t);far={o,g,k};
 }
 const V={shake:0,deaf:0,airless:0,event:e=>{for(const [k,v] of [['force',.5],['pan',0],['back',.3]])if(!Number.isFinite(e[k]))e={...e,[k]:v};if(end>=0&&e.type!=='far')return;happen[e.type]?.(e)},
 frame(d,s,dt){
  clock+=dt;D=d||{};S=s;seat=S.seat||0;const ours=D.on||end>=0&&D.dead;
  if(!ours){if(end>=0){end=-1;mum();mixer.open(.5)}for(const k in G)G[k].set(0,dt);worn=0;V.shake=V.deaf=V.airless=0;low=1;mixer.tape(1,0,dt);return}
  // A new flight, or a craft that is whole again.
  if((D.own??0)<own-.4){fuse=0;cut=lost=false;rout=0;up=(D.shield??1)>0;mum();if(end>=0){end=-1;mixer.open(.1)}for(const k in said)delete said[k]}own=D.own??0;fold=D.fold||9;
  if(D.gone)cut=true;hush=Math.max(0,hush-dt);flick*=Math.exp(-5*dt);shock*=Math.exp(-2.5*dt);quake*=Math.exp(-1.2*dt);rout*=Math.exp(-1.1*dt);worn=Math.max(0,worn-.09*dt);
  const slow=lim(D.slow??1,.004,1),long=Math.min(4.6,slow**-.42),q=dt*slow;low=Math.max(.34,slow**.26);room=Math.min(1.25,room+.85*dt/long);
  if(end>=0){
   end+=dt;if(fuse?(D.light||0)>.5||(fuse-=dt)<.01:out&&D.gone&&(D.light||0)>.5&&clock>lit+3){fuse=0;blow(.1)}
   // Beside the wreck the gas is left, after a while. Else nothing.
   if(out&&D.on&&!open&&end>3.5){open=true;mixer.open(1.5)}if(out?end>7:clock>lit+3)signal(out?.3:1);
  }
  const alive=end<0?1:0,here=alive||out&&end>3.5?1:0,x=D.gone?lim((D.outer-D.r)/(D.outer-D.last),0,1):0,R=(D.ram||0)/(1+(D.ram||0)),F=(D.field||0)/(1+(D.field||0)),rho=lim(D.rho||0,0,1.4),there=1-Math.exp(-2.4*rho),bare=1-ramp(0,.3,D.shield??1),rad=Math.max(.02,D.r||9),thin=D.gone?0:ramp(D.outer||.28,2.1*(D.outer||.28),rad),pull=Math.log1p(8*(D.pull||0))/Math.log(9),whole=D.whole??1,close=ramp(.62,.34,rad),dry=hush>0?-16:0;
  // The gas in three densities. Behind the shield it is dull, on the bare hull it is all there. It comes in blows that the craft feels as well.
  const near=1-ramp(0,Math.log(4.3),Math.log(rad)),load=here*thin*lim(R*(.75+.5*(D.gust||0))+.05*there,0,1),bright=mix(1800,14000,bare)*(.4+.6*lim(D.wind||0,0,1)),shape=(a,b,c,e)=>20*Math.log10(Math.max(1e-3,Math.sin(ramp(a,b,load)*Math.PI/2)*Math.cos(ramp(c,e,load)*Math.PI/2)));
  G.gas1.set(load,dt,bright,low,shape(-1,0,.28,.45)+dry);G.gas2.set(load,dt,bright,low,shape(.2,.38,.55,.75)+dry);G.gas3.set(load,dt,bright,low,shape(.5,.72,2,3)+dry);
  G.field.set(alive*F*thin*(.6+.4*(D.rough||0)),dt,2500+9000*F,low*mix(.85,1.1,F));G.edge.set(D.gone?mix(.02,1,x**1.4)*here:.12*close*alive,dt,20000,mix(1,.72,x));G.fire.set(alive*(D.fire||0),dt,20000,low);
  V.shake=here*Math.max(.8*(D.jolt||0),.7*(D.gust||0)*R,.6*(D.heave||0),.5*(D.buzz||0));V.airless=1-lim(D.air??1,0,1);V.deaf=lost?.6*V.airless:0;
  // ---- time runs away: the last of the outside is on a tape, and the tape runs at the pace of the crew's clock ----
  mixer.tape(slow,D.gone?mix(1,.2,x**.6):1,dt);
  if(!alive)return;
  // ---- by chance ----
  const hail=95*rho*lim(D.wind||0,0,1)**.8;if(hail>1&&chance(q*Math.min(hail,12)*thin))bone('stone',r(-44,-34)-8*(1-bare),{pan:lim(-.7*(D.wx||0)+r(-.5,.5),-1,1),rate:r(.8,1.4),gate:.05});
  // A cloud of gas is heard coming, then it is there.
  const rise=Math.max(lim(D.ahead||0,0,1.4),rho)-was;was+=(rho-was)*Math.min(1,5*dt);clump-=dt;if(rise>.14&&clump<0&&(D.wind||0)>.12){clump=r(.5,1.4);const k=lim(rise*2.2,.3,1),p=lim(-(D.wx||0)*.5+r(-.4,.4),-1,1),t=lim(D.eta||.1,.02,.4);say('strand',mix(-34,-20,k),{to:felt,at:Math.max(0,t-.15),pan:p,pan2:-p,rate:low*r(.85,1.1)});bone('buffet',mix(-32,-18,k*(.4+.6*bare)),{at:t,pan:p*.4});shock=Math.max(shock,.5*k)}
  if(chance(dt*thin*(.03+.12*near)))say('strand',r(-38,-28)-6*there,{to:felt,pan:lim((D.to||0)*.8+r(-.4,.4),-1,1),pan2:r(-1,1),rate:low*r(.7,1)});
  // The frame under load speaks slowly, and slower still where time does.
  const strain=lim(.95*pull*mix(.5,1,close)+.5*(D.jolt||0)+.3*(1-(D.frame??1))+.4*(D.gust||0)*bare+.3*(D.heave||0),0,1.6);
  if(chance(D.gone?dt*(.08+.35*x):dt*(.02+.28*strain*strain)/long))deepSay('tide',D.gone?mix(-32,-22,x**.7):mix(-36,-22,lim(strain,0,1)),{pan:r(-.5,.5),rate:r(.8,1.05)*mix(1,.75,x)});
  if(chance(q*(.7*strain+.4*(D.gust||0)*bare+.1*there)))bone('creak',mix(-44,-30,lim(strain,0,1))+r(-3,2),{pan:r(-.8,.8),rate:r(.8,1.2)});
  if(strain>.5&&chance(q*.12*strain))bone('groan',mix(-36,-24,lim(strain,0,1)),{pan:r(-.5,.5),rate:r(.7,1)});
  // Loose pieces: each has its own place and pitch, and only its own reasons to move.
  if(D.loose)for(const l of D.loose){if(!l?.piece)continue;const k=lim((l.k-.18)/.7,0,1),move=Math.min(1.4,.12+.4*(D.plasma||0)+.9*(D.gust||0)*mix(.3,1,R)+.9*(D.jolt||0)+.5*shock);if(k>0&&chance(q*(.35+2.1*k*k)*move))bone('rattle',mix(-46,-32,k*lim(move,.2,1)),{pan:l.pan,cut:mix(9000,2600,lim(l.back??.3,0,1)),rate:lim(1.25-.1*Math.log(Math.max(1,l.piece.mass||5)),.6,1.3)*(1+.02*((l.piece.id*7)%5-2)),to:l.near?cabin:mechanical})}
  // What was red hot shrinks and ticks once it is quiet.
  const calm=ramp(.35,.75,1-whole)*ramp(.36,.1,R);if(chance(q*calm*1.5))say('tick',r(-46,-38),{to:mechanical,pan:r(-.8,.8),rate:r(.7,1.4)});
  // The counter in the cockpit: it ticks, it chatters, and when it has had too much it says nothing, which is worse.
  const by=Math.exp(-Math.abs((D.h||0)*rad)/.32)*ramp(5.4,2.6,rad),count=(.3+2.2*near*near+3*by)*near+26*(D.burn||0)**.75+8*there;over=lim(over+dt*(count>21?.45:-.35),0,1.4);if(over>=1)mute=true;if(over<=0)mute=false;
  if(!mute&&!cut&&chance(q*Math.min(count,22)))say('spark',r(-47,-42)+4*seat,{to:mixer.interface,rate:r(1.3,1.5),max:6,pan:.15});
  const electric=lim(D.electric??1,0,1);if(electric<.6&&chance(dt*(.6-electric)*.8)){flick=1;crackle(.35,r(-.6,.6))}
  if((D.hold||0)>1&&!D.gone&&rad<(D.outer||.28)*2.2)warn('hold',30,()=>say('buzzer',-25,{take:0}));if((D.frame??1)<.32)warn('hull',12,()=>say('relay',-26));
 }};
 return V;
}

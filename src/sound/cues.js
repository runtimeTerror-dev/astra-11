// What happens, and what one hears of it. The only module of the engine that knows the game: which sound goes on by which number of `heard`,
// what an event sounds like, and what comes by chance. Every sound is a thing: metal, gas, water, rock, a relay. Nothing here has a pitch one could sing.
import {amp,any,FAST,lim,mix,ramp,sinking,wander} from './parts.js';
import {at,CURVES,TRIM} from './curves.js';
import {makeBed} from './beds.js';
import {makeDeep} from './deep.js';
import {makeOver} from './over.js';
// Things that go on in the world (heard.near): metres from where on they grow no louder, and how loud they are there. A system may say both itself.
const NEAR={surf:[60,-19.5],lava:[25,-24],vent_hot:[12,-22],column:[320,-10],cloud_run:[250,-12],fire:[6,-27],fall:[15,-24],hiss:[3,-32]};
const mean=a=>(a[0]+a[1]+a[2]+a[3])/4,CALM={rpm:[0,0,0,0],push:[0,0,0,0],burn:[0,0,0,0],sick:[0,0,0,0],hot:[290,290,290,290],open:[.8,.8,.8,.8],charge:0,load:1,wing:1,wingTo:1};
// How much higher or lower the craft is heard, from what the way to the lens does. The true law for a lens that hangs behind it, and never more than
// a semitone: when it flies back to its seat by itself, hundreds of metres in a second, no engine may howl.
export const bendOf=(c,e,dist)=>{if(!(dist>20)||!c?.v||!e?.v)return 1;const x=c.p[0]-e.p[0],y=c.p[1]-e.p[1],z=c.p[2]-e.p[2],l=Math.hypot(x,y,z)||1,go=((c.v[0]-e.v[0])*x+(c.v[1]-e.v[1])*y+(c.v[2]-e.v[2])*z)/l;return 1.06**-Math.tanh(go/20)};
export function makeCues({ctx,mixer,bank,engines,voices,rooms,places,music,sceneOf,rnd,solo,force}){
 const chance=k=>rnd()<k,r=(a,b)=>any(a,b,rnd),spark=[0,0,0,0],last={},was={hot:[0,0,0,0],load:1,wing:1,rpm:[0,0,0,0]};
 let S={},clock=0,quiet=0,seat=0,scene=null,sceneAt=0,sceneTo='',ice=6,gust=12,strap=0,shock=0,heave=0,quake=0,surged=0,flash=-99,burning=false,burnt=-99,armed=false,soft=false,first=true,gathering=false;
 // A thing that must not come again for a while.
 const after=(k,s)=>clock-(last[k]??-99)>=s?(last[k]=clock,true):false;
 const say=(cue,lufs,o)=>solo?null:voices.say(cue,{lufs,...o});
 // Blows on the hull are as loud behind the craft as in it: one is close enough.
 const body=(cue,lufs,o)=>say(cue,lufs+5*(1-seat),{wet:-10,...o});
 // From the side of an engine, through the air and the frame like the engine itself.
 const jet=(cue,i,lufs,o)=>say(cue,lufs,{to:engines.side(i),...o});
 // From a place in the world.
 const there=(cue,lufs,p,size,o)=>p?say(cue,lufs,{p:places.way(p,size),wet:-12,...o}):say(cue,lufs-8,o);

 // ---- What goes on ----
 const layers=[];
 function layer(cue,curve,to,{take,width,sink=true,size=1,tau}={}){
  let bed=null,wait=0,name='';const w=wander(rnd,size),down=sinking(curve.startsWith('air')?400:.03),mute=solo&&solo!==curve+(take??'');
  const L={cue,curve,take,set(x,dt,cut,rate,lift=0){if(force!=null)x=force;
   let l=mute?-80:at(CURVES[curve],x);if(l>-70)l+=(force!=null?0:lift)+(TRIM[curve+(take??'')]??0)+(solo?0:w(dt))+(sink&&!solo?down(x,dt):0);
   if(!bed){if(l<=-68||(wait-=dt)>0)return;const q=bank.bed(cue);if(!q){wait=1;return}name=q.name;bed=makeBed(ctx,to,q,{width,rnd,take})}
   bed.set(l,cut,rate,tau);
  },clear(){bed?.stop();bed=null;wait=0},get name(){return name},get on(){return !!bed?.on}};layers.push(L);return L;
 }
 const {air,frame:bones,environment,felt,glass,mechanical,cabin}=mixer;
 const G={
  low:layer('air_low','air_low',environment,{size:1.15}),gale:layer('wind_canyon','gale',environment,{sink:false,size:.8}),depth:layer('edge','depth',felt,{sink:false,size:.7}),mid:layer('air_mid','air_mid',environment),high:layer('air_high','air_high',glass),
  hull:layer('hull','hull',mechanical,{size:.8}),cabin:layer('cabin','cabin',cabin,{sink:false,size:.4,width:.6}),orbit:layer('orbit','orbit',mechanical,{sink:false,size:.5}),heat:layer('heat','heat',mechanical),rattle:layer('rattle_on','rattle_on',mechanical,{width:.5}),wing:layer('wing_go','wing_go',mechanical,{sink:false,size:.3,width:.7,tau:.03}),
  hover:layer('hover','hover',air),reverse:layer('reverse','reverse',air),reverseIn:layer('reverse','reverse',bones),
  wind:layer('wind_valley','wind_valley',environment,{sink:false,size:1.2}),canyon:layer('wind_canyon','wind_canyon',environment,{size:1.2}),sea:layer('sea','sea',environment,{sink:false,size:.7}),skim1:layer('skim','skim',environment,{take:0,tau:.03}),skim2:layer('skim','skim',environment,{take:1,tau:.03}),
  spray:layer('spray_hull','spray',mechanical),ash:layer('ash_air','ash_air',environment,{sink:false}),quake:layer('tremor','tremor',environment,{sink:false,size:.6,tau:.12}),grit:layer('ash_glass','ash_glass',cabin,{take:0}),grit2:layer('ash_glass','ash_glass',cabin,{take:1}),thin:layer('thin','thin',felt,{sink:false}),sail:layer('sail','sail',felt,{sink:false}),
 };
 const deep=makeDeep({ctx,mixer,engines,rnd,layer,say,body,jet,after}),over=makeOver({mixer,bank,engines,rnd,say,body,jet,after});

 // ---- What happens ----
 const pan=e=>lim(e.pan||0,-1,1);
 const creak=(l,at_,heavy=.5)=>body('creak',l,{at:at_,pan:r(-.5,.5),rate:mix(1.15,.8,heavy),cut:mix(9000,4000,heavy)});
 const hit=(f,e)=>{const l=mix(-30,-13,lim(Math.log(Math.max(1,f))/Math.log(60),0,1)),p=pan(e);const v=()=>r(.88,1.12);if(f<8)body('hit_light',l+2,{pan:p,rate:v(),cut:mix(3500,12000,f/8)});else if(f<25){body('hit_mid',l,{pan:p,rate:v()});body('hit_light',l-6,{pan:p+r(-.2,.2),rate:v(),at:r(0,.03)})}else{body('hit_heavy',l,{pan:p,rate:v()});body('hit_mid',l-5,{pan:p+r(-.3,.3),rate:v(),at:r(0,.04)});mixer.duck(['engine','environment','music'],-4,.01,.1,.4)}if(f>5)creak(l-9,r(.06,.2),lim(f/40,0,1))};
 const happen={
  enter(e){first=true;if(!e.cold)mixer.fade(1,.2)},
  exit(){quiet=1},back(){shock=0;first=true},
  // ---- the drives ----
  crank({i}){jet('starter',i,-33);spark[i]=1.2},relight({i}){jet('starter',i,-30);spark[i]=1.2},
  ignite({i}){spark[i]=0;jet('ignite',i,-26);if(chance(.6))creak(-42,r(.3,.7),.6)},
  quiet({i}){was.rpm[i]=1},flameout({i}){jet('burner_off',i,-26,{cut:3000});spark[i]=0},
  // A held breath, then a blow from each engine at its own moment. On the climb to orbit the burner comes and goes every few seconds:
  // there a breath would be a hole in the sound, and a hot engine lights again without a blow.
  arm(){armed=true;if(over.on)return;soft=clock-burnt<10;if(!soft)mixer.hush(-9,.3)},
  burner({i,on}){if(on){if(!burning){burning=true;if(!armed)soft=clock-burnt<10;armed=false;if(over.on)soft=true;if(!soft){mixer.hush(0);mixer.duck(['environment','music'],-6,.02,.15,.6)}}burnt=clock;jet('burner_on',i,over.on?-28:soft?-25:-22,{wet:-9,rate:(1+.03*(i-1.5))*r(.94,1.06),cut:soft?3500:20000});if(!soft&&after('kick',1.5))body('hit_mid',-32,{at:.03,cut:900})}else{burning=false;burnt=clock;jet('burner_off',i,-27,{at:r(0,.05),wet:-6})}},
  surge({i,force=.6}){const f=lim(force,0,1);engines.stumble(i,f);if(!after('surge',.35))return;jet(f>.75?'surge':'cough',i,mix(-27,-16,f),{wet:-6});surged=.5},
  wings({open}){last.wings=clock;if(!open)say('puff',-36,{to:mechanical,pan:r(-.4,.4)})},wingsLocked(){for(const p of [-.5,.5])body('wing_lock',-27,{pan:p,at:r(0,.05)})},
  // Small thrusters: a tap of gas each, never more of them than one can tell apart.
  puff(e){say('puff',mix(-48,-39,lim(e.force??.5,0,1)),{to:mechanical,pan:lim(e.pan??((e.i??0)&1?.45:-.45)+r(-.2,.2),-1,1),gate:.07})},
  reverse({on}){if(on)body('hit_mid',-26,{cut:1500})},
  boost(){},mach(){},
  // Double Boost, by its steps (fly/boost.js).
  over(e){if(e.step==='open'||e.step==='full'){if(!S.bare)over.ready(e.step==='full')}else over.step(e)},white:e=>over.white(e),
  // ---- the hull ----
  hit(e){if(after('hit',.12))hit(e.force||1,e)},
  // One stands some way off and sees it strike, so it is heard from there: the blow, what tears, and the fire, unless it drowns. The parts speak for themselves.
  crash(e){
   // It and the eruption stand above everything a player does himself.
   if(!e.at)return;const p=e.at,k=3+4*(lim((e.force||150)/250,.3,1)-1),o=(at,rate=1)=>({at,rate:rate*r(.93,1.07),to:environment,wet:-5});shock=1;mixer.duck(['engine','mechanical','music'],-9,.01,.6,1.5);
   if((S.rho??1)<.02){body('hit_heavy',-14);body('tear',-19,{at:.05});body('wreck',-19,{at:.12});return}
   there('hit_heavy',-9+k,p,26,o(0));there('hit_heavy',-14+k,p,26,o(.07,.78));there('tear',-15+k,p,26,o(.04));there('tear',-18+k,p,26,o(.34,.82));there('wreck',-14+k,p,26,o(.1));
   if(e.on==='sea')return;there('blast_near',-7+k,p,34,o(.02,.9));there('blast_far',-15+k,p,60,o(.3));there('glass_go',-20+k,p,22,o(.15));if(e.on==='ice')there('ice',-19,p,40,o(.2,.8));if(e.on==='lava')there('throw',-15,p,30,o(.05,.8));
  },
  // What has come off strikes the ground: a sheet rattles, an engine booms.
  debris(e){
   const big=ramp(1,6.4,Math.log(e.mass||5)),f=lim(e.force||0,0,1),l=mix(-37,-15,Math.sqrt(f)),s=mix(8,20,big),o={to:environment,wet:-8,rate:mix(1.35,.75,big)*r(.88,1.12),gate:.05,cut:e.on==='ice'?16000:9000};if(!e.p)return;
   if(e.on==='lava'){there('throw',l,e.p,s,o);return}there(big<.25?'rattle':big<.5?'hit_light':big<.8?'hit_mid':'hit_heavy',l,e.p,s,o);
   if(big>.5&&f>.3)there('wreck',l-7,e.p,s,{...o,len:1.6,fade:1,gate:.5});if(e.slip>6)there('stone',l-6,e.p,s,{...o,at:.04});if(e.on==='ice'&&f>.4)there('ice',l-6,e.p,s,{...o,rate:r(.9,1.3),gate:.6});
  },
  // On the ground it is made whole: for four seconds one part after the other comes home and locks.
  repair(e){
   if(e.done){body('wing_lock',-29,{rate:.9});say('relay',-32,{at:.2});return}
   for(let t=.1;t<3.8;t+=r(.14,.42))setTimeoutSound(t,()=>{const k=rnd();body(k<.45?'wing_lock':k<.8?'strap':'relay',r(-37,-30),{pan:r(-.7,.7),rate:k<.45?r(1.2,1.9):r(.8,1.2),cut:7000})});
  },
  land({speed=2}){if(!after('land',.8))return;const l=mix(-34,-19,lim(speed/14,0,1));body(speed>4?'hit_mid':'hit_light',l,{cut:mix(2500,9000,speed/14)});body('hit_light',l-5,{at:r(.03,.09),pan:r(-.6,.6),cut:5000});creak(l-7,r(.15,.3),.7);if(speed>7)body('groan',l-9,{at:.2,len:2,fade:.8})},
  lift(){if(!after('land',.8))return;creak(-40,0,.4);for(let i=0;i<3;i++)say('puff',-38,{to:mechanical,at:r(0,.5),pan:r(-.8,.8)})},
  boom(){const s=5*seat;say('boom',-13+s,{wet:-6});mixer.duck(over.on?['music']:['engine','music'],-6,.01,.25,.8);body('rattle',-32,{at:.05})},
  // A whole roll in under a second: the air goes round with the wings, over to the other side.
  barrel({side=1}){const w=lim(Math.abs(S.speed||0)/260,0,1)*Math.min(1,S.air??1);creak(-34,.12,.8);if(w<.1)return;say('gust',mix(-36,-20,w),{rate:r(1.2,1.5),rise:.2,len:1,fade:.55,cut:mix(2500,9000,w),pan:-.85*side,pan2:.85*side});for(const [t,p] of [[.1,-.6],[.42,.6]])body('buffet',mix(-38,-28,w),{at:t,pan:p*side,wet:-16})},
  pass(e){const v=Math.max(30,e.speed||60),w=lim((e.size||20)/140,.05,1),L=lim(.9*(e.size||20)/v+.16,.18,1.3);say('gust',mix(-29,-19,w)+6*lim(v/300,0,1)+(e.near<1?-5:0),{best:.45*L,rise:.4*L,len:1.4*L,fade:.7*L,rate:lim(.8+v/260,.8,2),cut:mix(7000,1600,w),pan:pan(e)*.5,pan2:pan(e)*1.15})},
  // ---- the instruments ----
  gate(){say('tap',-34)},course(){say('tap',-34)},finish(){say('note',-33,{take:0})},arrive(){say('arrive',-32,{to:mixer.signal})},click(){say('tap',-32)},hover(){if(after('over',.05))say('over',-40)},
  notice(){say('note',-34,{take:0})},open(){say('open',-32)},close(){say('close',-32)},yes(){say('yes',-32)},no(){say('no',-32)},seat(){say('strap',-40,{to:mechanical});say('tap',-42)},
  warn(e){if(e.last){if(after('last',.9))say('buzzer',-22,{take:0})}else if(after('warn',1.2))say('relay',-24)},
  trip(){creak(-38,.2,.6)},free(){say('tap',-36,{to:mixer.signal});calmed()},
  // ---- the journey ----
  // All other sound is sucked away, for as long as it takes.
  gather({s=3}){gathering=true;mixer.duck(['environment','mechanical','music'],-15,Math.max(.5,s*.95),.4,.8)},
  leap(){gathering=false;mixer.hush(-30,.25,.004);say('leap',-11,{at:.24,to:mixer.leap});body('groan',-22,{at:.3});mixer.duck(['engine','environment','music'],-12,.02,.9,2.2)},
  drop(){mixer.duck(['engine','environment','music'],-8,.01,.4,1.6);say('drop',-13,{to:mixer.drop});creak(-26,.5,.9);creak(-30,1.1,.7)},
  // ---- the world ----
  breaker(e){const h=e.h||1;there(h>1?'breaker':'wave',lim(-26+7*Math.log2(Math.max(.3,h/2)),-40,-16),e.p,lim((e.len||30)/2,8,80),{rate:lim((2.2/h)**.2,.75,1.25)})},
  // Its size comes in metres. A soft touch has a force of .1 at most.
  splash(e){const k=lim((e.size??3)/9,0,1);there('splash',mix(-32,-19,k),e.p,6+20*k,{rate:mix(1.2,.75,k)})},
  skim(e){if(after('slap',.12))body('slap',mix(-39,-25,lim(2.6*Math.sqrt(e.force??.05),0,1)),{pan:r(-.6,.6)})},
  bubble(e){const q=e.r||.6;there('glug',-30+8*Math.log2(lim(q,.2,4)),e.p,2+2*q,{rate:lim(q**-.45,.55,1.7),gate:.09})},
  crust(e){there('crust',-31,e.p,4,{gate:.12})},// Out of the melt a size from 0 to 1, by what falls into it in metres.
  throw(e){const z=e.size??.3,k=z>1?lim(.25+z/9,0,1):z;there('throw',mix(-28,-18,k),e.p,8+30*k,{rate:mix(1.15,.75,k),gate:.1})},
  eruption(e){const d=e.p?places.way(e.p,1).d:2000,z=size(e),w=mix(120,1100,z);if(d<4000){there('eruption',mix(-12,0,z),e.p,w,{hidden:0});setTimeoutSound(d/FAST,()=>{const k=lim(1.4-d/3500,0,1);if(k>.05){mixer.duck(['engine','environment','music'],-10*k,.03,1.2,3);creak(-28-8*(1-k),.4,.8);body('rattle',-34-8*(1-k),{at:.2});heave=k}})}else there('eruption_far',mix(-10,-4,z),e.p,w)},
  bomb(e){there('bomb',lim(-22+3*Math.log10(Math.max(1,(e.mass||200)/200)),-26,-14),e.p,lim(4+(e.mass||200)**.33,5,22),{rate:lim(1.2-.1*Math.log10(Math.max(1,(e.mass||200)/50)),.75,1.2)});const d=e.p?places.way(e.p,1).d:1e4;if(d<250)setTimeoutSound(d/FAST+.1,()=>{for(let i=0;i<5;i++)body('stone',-34-d/25,{at:r(0,.9),pan:r(-.9,.9)})})},
  // The ground speaks before the mountain does. It goes through rock faster than through air.
  tremor(e){const d=e.p?places.way(e.p,1).d:0,k=size(e)*lim(1.25-d/8000,0,1);setTimeoutSound(d/2500,()=>{quake=Math.max(quake,k);if(S.down)body('rattle',mix(-46,-32,k),{len:1.2,fade:.8})})},
  hiss(e){there('hiss',mix(-32,-21,size(e)),e.p,6+20*size(e),{gate:.12,rate:mix(1.2,.8,size(e))})},
  slide(e){there('slide',mix(-26,-16,size(e)),e.p,20+80*size(e))},bolt(e){there('ash_thunder',mix(-22,-14,lim(e.force??.6,0,1)),e.p,130)},ice(e){there('ice',-28,e.p,25,{rate:r(.8,1.15)})},
  // A bolt is kilometres long, and every part of it has its own way to the ear: near by a crack and then the rest of it, far off nothing but the rolling.
  // Its nearest part is closer than its foot, so it is brighter than its distance says.
  thunder(e){
   const p=e.p,d=places.way(p,1).d,close=d<3500,age=e.age||0;if(d>16e3||(S.rho??1)<.02||clock-age<flash)return;flash=clock-age+r(2.5,6);const a=r(0,6.28);
   for(let i=0;i<(close?5:4);i++){
    const l=i*r(300,800),q=[p[0]+l*Math.cos(a),p[1]+i*r(-150,500),p[2]+l*Math.sin(a)],crack=close&&!i;
    const wait=places.way(q,1).d/FAST-age;if(wait>=0)setTimeoutSound(wait,()=>{const w=places.way(q,900,{hidden:0});w.late=0;w.cutoff*=crack?2.5:1.8;say(crack?'ash_thunder':chance(.6)?'blast_far':'eruption_far',-9-1.5*i-r(0,3),{p:w,wet:-10,rate:crack?r(.7,1):r(.55,.95),rise:crack?0:lim(w.d/8000,.1,1.2)})});
   }
   if(d<1500&&d/FAST>age)setTimeoutSound(d/FAST-age,()=>{mixer.duck(['engine','environment','music'],-5,.02,.5,1.5);body('rattle',-36);heave=.6});
  },
  gustfront(e){const v=e.v||20;say('gust',lim(-40+v*.6,-38,-22),{rate:r(.85,1.1)});heave=Math.max(heave,lim(v/60,0,.8))},
  deep:e=>deep.event(e),
 };
 // The build-up is broken off: the world comes back.
 const calmed=()=>{if(gathering){gathering=false;mixer.unduck(['environment','mechanical','music'],.3)}};
 const size=e=>{const z=e.size??.5;return lim(z>1?z/300:z,0,1)};
 // Whatever has to wait for the sound to arrive waits on the clock of the engine, so that a pause holds it too.
 const waiting=[];const setTimeoutSound=(s,f)=>{waiting.push([clock+s,f]);if(waiting.length>120)waiting.shift()};
 // Damage says these with the piece that did it, and they sound the same wherever they happen.
 for(const k of ['impact','crack','arc','short','burnt','break','tear','engineOut','engineOn','cough','shield','end','horizon','far'])happen[k]=e=>deep.event({...e,type:k});

 // ---- Every frame ----
 const squall=wander(rnd,1.1);
 // dt is 0 while the flight is paused, real never.
 function frame(H,dt,real=dt){
  S=H;clock+=dt;const d=S.drive||CALM,D=S.deep||{},near=!!D.on;seat=S.seat||0;const v=Math.abs(S.speed||0),agl=S.agl??0,rho=Math.max(S.rho??1,0),a=S.air??1-Math.exp(-2.4*(rho+(near?D.rho||0:0))),space=S.space||0,trip=S.trip||{},load=d.load||1,up=S.power??1;
  for(let i=waiting.length-1;i>=0;i--)if(waiting[i][0]<=clock){const f=waiting[i][1];waiting.splice(i,1);f()}
  over.frame(d,dt);const burn=mean(d.burn);
  // The way from the craft to the lens
  const c=S.craft,e=S.ear,dist=S.dist||13.5;const bend=bendOf(c,e,dist);let facing=1,off=0;if(c&&e){const R=e.axes[0],Q=c.axes[0],x=c.p[0]-e.p[0],y=c.p[1]-e.p[1],z=c.p[2]-e.p[2],l=Math.hypot(x,y,z)||1;facing=mix(R[0]*Q[0]+R[1]*Q[1]+R[2]*Q[2],1,seat);off=lim((dist-14)/60,0,1)*(x*R[0]+y*R[1]+z*R[2])/l}
  // The lens hangs far behind Double Boost. A fire that is longer than the craft fills the ear from there as well.
  mixer.place({seat,air:a,mach:S.mach||0,far:Math.min(1,(14+18*Math.min(1,over.level))/dist),cut:lim(3800*(dist/100)**-.7,200,20000),deaf:deep.deaf,burn:Math.min(1,burn),fire:Math.min(1,over.level)});
  engines.frame(d,dt,{seat,fire:over.fire,pump:over.pump,wind:d.wind||0,open:over.open,facing,wide:lim(16/dist,.2,1)*(1-.45*seat),pan:off,bend,thin:1-a});
  if(quiet){mixer.fade(0,.5);quiet=0}
  const push=mean(d.push),press=(S.press??.6*rho*v*v)*(1+.22*lim(load-1,0,5)+.12*Math.abs(S.yawRate||0));
  if(gathering&&!((d.charge||trip.charge||0)>0)&&after('charge',2))calmed();heave*=Math.exp(-1.2*dt);shock*=Math.exp(-.8*dt);surged-=dt;
  // In the clouds the wind has weight, comes in squalls, and is wet. Whoever only floats there still stands in it.
  const blow=(S.storm||0)*(.3+.7*lim(press/16000,0,1))*lim(amp(squall(dt)),.25,1.5),drops=Math.max(S.spray||0,.6*blow*lim(v/200,0,1));
  // Load shakes the hull only where air tears off it. In empty space the same pull is still.
  const buffet=lim(a*Math.max(0,load-2.2)/5+.5*(S.rough||0)+.75*blow+heave+.3*lim((S.slip||0)/60,0,1)*rho,0,1),wing=dt?Math.abs((d.wing??1)-was.wing)/dt:0;was.wing=d.wing??1;
  G.low.set(press*(1+.8*buffet),dt);G.mid.set(press,dt,1400+9000*lim(press/7e4,0,1)**.6);G.high.set(press*(1+.3*lim(wing*3,0,1)),dt);
  // Without air the frame alone brings the thrust to the ear, so it brings more of it.
  G.hull.set(Math.max(.4*push,.8*burn,1.05*over.level,.9*buffet,.6*lim(S.heat||0,0,1),deep.shake),dt,20000,1,6*(1-a)*Math.max(burn,over.level));G.cabin.set(seat*up*(1-deep.airless),dt);G.orbit.set(space*up*(near?.4:1),dt);
  G.heat.set(S.skin!=null?lim((S.skin-500)/900,0,1):S.heat||0,dt);G.rattle.set(Math.max(burn-.75,.55*over.level,.8*buffet-.1,near?1.3*(1-(D.whole??1))*lim(.12+1.5*deep.shake,0,1):0,.7*shock),dt);
  G.wing.set(lim(wing*3.2,0,1),dt,20000,.85+.3*lim(wing,0,1));
  G.hover.set((S.hover||0)*lim(1-agl/30,0,1)*Math.min(1,push*3),dt);const back=d.back?mean(d.back):trip.brake||0;G.reverse.set(back*a,dt);G.reverseIn.set(back,dt,20000,1,4*(1-a));
  const calm=a*(1-lim(v/60,0,1));G.wind.set(calm*(1-lim(agl/900,0,.8)),dt,20000,1,4*lim(S.wind||0,0,2));quake*=Math.exp(-.8*dt);G.quake.set(quake*a*(1-lim(agl/2500,0,1)),dt);G.canyon.set((S.rock||0)*a,dt);G.gale.set(blow*a,dt,20000,.86);G.depth.set(S.depth||0,dt);mixer.lift(S.loud||0);
  const wet=S.sea||0,w=wet*lim(1-agl/20,0,1)*Math.min(1,v/180);G.sea.set(wet*Math.exp(-agl/300),dt);G.skim1.set(w,dt);G.skim2.set(w>.45?w:0,dt,20000,1,-20*(1-ramp(.45,.8,w)));
  G.spray.set(drops,dt);const ash=S.ash||0;G.ash.set(ash,dt);G.grit.set(ash*lim(v/40,.15,1)*(1-ash*.5),dt);G.grit2.set(ash>.4?ash:0,dt);
  G.thin.set(ramp(3500,8000,S.alt||0)*(1-ramp(24000,38000,S.alt||0)),dt);G.sail.set(trip.warp||0,dt);
  voices.scrape(!!S.touch&&v>3&&!S.down,mix(-34,-19,lim(v/90,0,1)),0);
  // ---- by chance ----
  for(let i=0;i<4;i++){
   if(spark[i]>0){spark[i]-=dt*.2;if(chance(dt*r(6,9)))jet('spark',i,-39)}
   // Hot metal ticks as it shrinks: the faster it cools, the more.
   const h=d.hot?.[i]||290,fall=dt?(was.hot[i]-h)/dt:0;was.hot[i]=h;if(fall>0&&h>420&&chance(dt*Math.min(2,.6*(h-420)/400*fall/20)))say('tick',r(-48,-41),{to:mechanical,pan:(i&1?1:-1)*r(.2,.7),rate:r(.8,1.25)});
   if(d.rpm[i]<.16&&was.rpm[i]>=.16&&!d.lit?.[i])jet('rundown',i,-58);was.rpm[i]=d.rpm[i];
  }
  // Six of these a second, and still a hard turn is no louder than the engines that fly it.
  if(!near&&load>2.5&&a>.1&&chance(dt*Math.min(6,2*(load-2))))body('buffet',mix(-36,-29,lim((load-2.5)/5,0,1)),{pan:r(-.7,.7),wet:-16});
  if(dt&&chance(dt*lim(Math.abs(load-was.load)/dt*.12,0,2.5))&&after('strain',.25))creak(mix(-44,-30,lim(load/8,0,1)),0,lim(load/7,0,1));was.load+=(load-was.load)*Math.min(1,4*dt);
  if(seat>.5&&(load>2||Math.abs(S.yawRate||0)>.6)&&(strap-=dt)<0){strap=r(1.2,4);say('strap',-46,{to:cabin,pan:r(-.4,.4)})}
  if((S.ice||0)>.25&&agl<350&&(ice-=dt)<0){ice=r(9,40)*(v>60?1.6:1);if(c||e){const q=e?.p||[0,0,0],k=r(0,6.28),l=r(200,1100);there('ice',-29,[q[0]+l*Math.sin(k),q[1]-agl,q[2]+l*Math.cos(k)],60,{hidden:0,rate:r(.7,1.1)})}else say('ice',-38)}
  // A gust and a crack in the ice rise out of the quiet, but nobody sees them come: no more than 6 LU above it.
  if(calm>.3&&(gust-=dt)<0){gust=r(14,50);const s=chance(.5)?1:-1;say('gust',-49+4*calm,{pan:-.8*s,pan2:.8*s,rate:r(.7,1.05),cut:r(1500,5000)})}
  if(w>.3&&chance(dt*4*w)&&after('slap',.12))body('slap',mix(-40,-25,w*r(.4,1)),{pan:r(-.6,.6)});
  if(blow>.3&&chance(dt*2.2*blow))body('buffet',mix(-36,-23,blow*r(.4,1)),{pan:r(-.8,.8),rate:r(.8,1.1),wet:-16});
  if(drops>.05&&seat>.5&&chance(dt*7*drops))say('spray_glass',mix(-44,-32,drops),{to:cabin,pan:r(-.7,.7)});
  if(ash>.1&&chance(dt*(.2+v*.06)*ash))body('stone',mix(-46,-32,lim(ash*v/200,0,1)*r(.4,1)),{pan:r(-.8,.8),rate:r(.9,1.4),gate:.05});
  if((S.stones||0)>0&&chance(dt*S.stones))body('stone',r(-40,-30),{pan:r(-.8,.8)});
  // ---- the world ----
  bank.work();if((trip.charge||0)>.02)bank.wish('leap');if((trip.charge||0)+(trip.warp||0)>.02)bank.wish('drop')
  if(S.near&&!solo){
   // Four places along a shore are one surf. Together they swell towards a limit, however low one flies over all of them, and the engines stay in front.
   let shore=0;if(e)for(const n of S.near)if(n.cue==='surf'){const z=n.size??1;shore+=(Math.min(1,(z>1?z:60*z)/Math.max(1,Math.hypot(n.p[0]-e.p[0],n.p[1]-e.p[1],n.p[2]-e.p[2])))*lim(n.level??1,0,1))**2}
   const held=-10*Math.log10(1+2*shore);
   for(const n of S.near){if(n.cue==='column')bank.wish('eruption');const N=NEAR[n.cue]||[20,-26],z=n.size??1,l=n.level;places.set(n.id,{cue:n.cue,p:n.p,v:n.v,size:z>1?z:Math.max(.5,N[0]*z),level:(l==null?N[1]:l>0?N[1]+20*Math.log10(l):l===0?-99:l)+(n.cue==='surf'?held:0)})}
  }
  if(e)places.frame(e,dt);rooms.frame(S,dt);deep.frame(D,S,dt);
  if(music)try{play(dt,H,near);music.frame(real)}catch(e){console.warn('No more music:',e);music=null}
  first=false;
 }
 // Which music belongs here. It changes when one has been somewhere else for a while, and at once for what tells the story.
 function play(dt,H,near){
  const s=H.scene||(sceneOf?sceneOf(H,scene??''):'valley'),D=H.deep||{},v=H.speed||0,m=H.mood;if(s!==sceneTo){sceneTo=s;sceneAt=clock}
  if(s!==scene&&(scene===null||s==='sail'||s==='end'||clock-sceneAt>(H.still?1:4))){music.scene(s,scene===null||H.still?6:s==='sail'||s==='end'?2:12);scene=s}
  music.mood(m?.calm??lim(1-v/140,0,1),m?.awe??lim(.7*(H.hole||0)*(near?0:1)+.5*(H.space||0),0,1),m?.danger??lim(Math.max(near?1-(D.whole??1):0,(H.ahead??99)<2.2?.6:0,.5*(H.hull||0)),0,1));
 }
 return {
  frame,
  event(name,e){(happen[name]||(()=>{}))(e||{});deep.told?.(name,e)},
  packed(name,there){for(const l of layers){const p=bank.packs.get(name);if(p?.cues.some(c=>c.name===l.cue||c.name===l.name))if(!there||l.name!==l.cue)l.clear()}},
  stop(){for(const l of layers)l.clear();waiting.length=0},
  info:()=>({layers:layers.filter(l=>l.on).map(l=>l.name).join(' '),scene}),
 };
}


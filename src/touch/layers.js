// What goes on. Each layer is a small function of what the craft and the world do at this moment, with a rhythm of its own: a hand tells rhythms apart, and
// places, but hardly how rough something is. So what is even is a machine, what comes without any beat is air or stones, what breathes is Double Boost, and
// what limps is broken. o: how hard the four motors shall shake. D: time and chance, see touch/desk.js.
//  kind   which of the four settings it belongs to
//  tires  a hand gets used to it: what stays the same is felt for three seconds, then it sinks away by so much and comes back only now and then. 1: until
//         nothing is left, less for what has to stay
//  every  seconds from one time that it comes back to the next, 6 if nothing is said. twice: as two soft swells, not as an even one
//  under  it is only the ground on which the others stand, and gives way to them
import {HEAVY,LEFT,LIGHT,RIGHT} from './motors.js';

const clamp=(x,a,b)=>x<a?a:x>b?b:x,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
// side -1 left, 1 right, 0 both triggers alike; between them it lies more on the one than on the other. Whether the motors in the triggers run over Bluetooth
// is disputed, so the light one in the grip carries `share` of it.
const aside=(o,side,v,share=.5)=>{const l=v*Math.min(1,1-side),r=v*Math.min(1,1+side);if(l>o[LEFT])o[LEFT]=l;if(r>o[RIGHT])o[RIGHT]=r;if(v*share>o[LIGHT])o[LIGHT]=v*share};
// What the layers know. Written by touch/touch.js, and by the tests.
export const senses=()=>({
 push:0,burn:0,boost:0,ebb:0,over:0,back:0,power:1,rpm:[.58,.58,.58,.58],tune:0,sick:0, // the engines as the machinery has them: thrust, burners, both boosts, reverse; ebb: boost has been let go of and falls
 go:0,more:0,stop:0,goAt:1,stopAt:-1, // how far the triggers are pulled, how much further than a moment ago, and on which side they lie. 0: on none
 accel:0,across:0,lift:0,cushion:0,       // along the nose, 1 is 60 m/s²; across it, in g; 0 to 1 each: rising from the ground, coming down on the air under it
 left:1,low:false,burns:false,since:9,fail:0,uneven:0, // Double Boost: what is left of the charge, the last quarter, does it burn, seconds since the blow, how much it flutters, and on which side a fire is missing
 speed:0,rho:1,mach:0,heat:0,drift:0,slip:0,
 round:0,turned:0,whirl:0,whirlTo:1,       // it rolls right round: how much of that there is, how far it is, 0 to 1, how many a second, to which side
 rough:0,tip:0,warm:0,ash:0,stones:0,roar:0, // the air: gusts, the wing they lift, rising, ash, stones, a column that roars, 0 to 1 each
 low_:0,sea:0,wallL:0,wallR:0,            // close over what lies below, how much of that is water, rock on either side
 scrape:0,scrapeAt:0,wing:0,              // along rock or water with the hull, on that side; seconds since the wings began to move
 whole:1,lame:0,lameAt:0,torn:0,frame:0,  // what is left of the craft; an engine that limps, on that side; out of balance, 1 when a part has just gone
 gas:0,ram:0,gust:0,gasAt:0,field:0,tide:0, // near the hole: how it goes over the hull, how hard, how unevenly, from which side; its field; the pull at the ends
 gather:0,leapIn:9,warp:0,gone:false,own:0,  // the jump: how much is gathered, seconds until it goes; behind the horizon, and for how long
 dead:false});
export const LAYERS=[
 // ---- The engines. Four shafts that never turn quite alike beat against each other, and that is the breath of the hum: it comes out of the real shafts.
 // How much they give is told by how often it comes back once the hand has got used to it, from 5 s down to 3. The heavy motor has no part in it: what is
 // felt in the left grip is acceleration or boost. In the gas of the disk nobody hears it.
 {name:'engine',kind:'engines',tires:1,every:5,under:true,f(S,o,D){
  const p=Math.min(1.1,S.push),k=smooth(.19,1.02,p)*(1-.75*S.over)*(1-.45*S.burn),v=(.78+.36*D.beat)*(1-smooth(.1,.3,S.gas));this.every=5.2-2.1*k;
  // At rest, when all they do is hold it, there is nothing but a breath now and then.
  if(p<.19||S.go<.03&&S.speed<20)o[LIGHT]=S.power>.2?.40*Math.max(0,D.slow(3,.35)-.52):0;else o[LIGHT]=(.19+.17*k)*v
 }},
 // What the throttle asks for and the shafts do not give yet: the trigger works under the finger until they have caught up. Cold ones give hardly anything.
 {name:'pull',kind:'engines',f(S,o){const lag=Math.min(S.go-S.push-.06,1.3*S.more);if(lag>.02){const v=.78*Math.pow(lag,.7)*(.28+.72*smooth(.24,.46,(S.rpm[0]+S.rpm[1]+S.rpm[2]+S.rpm[3])/4));if(S.goAt)aside(o,S.goAt,v,.45);else o[LIGHT]=.6*v}}},
 {name:'accel',kind:'engines',tires:1,under:true,f(S,o){const a=clamp(S.accel,0,1)*(1-S.burn)*(1-S.warp);o[HEAVY]=.36*a*a;o[LIGHT]=.18*a}},
 // Off the ground: the plates take the weight, that is heavy and slow, and what they press down beats back from below in gusts. Both stay behind with the
 // ground. The other way round there is a cushion of air that grows firmer until the skids are down.
 {name:'lift',kind:'engines',f(S,o,D){const k=S.lift,c=S.cushion;if(k>.04){o[HEAVY]=.62*k*(.88+.2*D.wave(1,2,3));o[LIGHT]=.46*k*D.knock(10,4.5)}if(c>.06)o[LIGHT]=Math.max(o[LIGHT],.42*c*D.flick(13,4.2+3*c,.45))}},
 // Flaps against the wind, under the finger that brakes: strokes that come slower the slower it gets. In space only the reversed engines are left, and they
 // do not flutter.
 {name:'brake',kind:'engines',tires:.35,f(S,o,D){
  const wind=S.rho*smooth(18,190,S.speed),k=S.stop*(.20+.45*wind);if(S.stop>.03&&S.speed>4){const v=k*(.12+1.05*D.flick(0,3.4+3*smooth(20,220,S.speed)));if(S.stopAt)aside(o,S.stopAt,v,.6);else o[LIGHT]=.7*v}
  o[HEAVY]=.38*S.back*S.push;
 }},
 // Hard bends: the light motor shivers evenly, as a wing does before it lets go. Only where it is at its hardest does the frame bend under it, slowly.
 {name:'bend',kind:'engines',tires:.5,f(S,o,D){const g=smooth(4.5,18,S.across);if(g>.03){o[LIGHT]=.62*g*D.flick(1,5.6,.48);o[HEAVY]=.40*g*g*g*Math.max(0,.30+.9*D.slow(6,.8))}}},
 // It slides: from side to side, more on the one to which it goes.
 {name:'drift',kind:'engines',tires:.35,f(S,o,D){const d=S.drift*smooth(20,90,S.speed);if(d>.03){const x=D.turn(2,3.2),v=.52*d,l=S.slip<0?1:.62,r=S.slip<0?.62:1;if(x<.42){o[LEFT]=v*l;o[HEAVY]=.40*d*l}else if(x>.5&&x<.92){o[RIGHT]=v*r;o[LIGHT]=.44*d*r}}}},
 // A whole roll goes round through the hands the way the craft goes: one trigger, the other, that grip, and the other one. A grip begins as much earlier as
 // it is slow.
 {name:'round',kind:'engines',tires:.5,f(S,o){if(S.round>.05){
  const a=S.turned,b=(a+.10*S.whirl)%1,at=(x,m)=>{const d=Math.abs((x-m+1.5)%1-.5);return d<.17?Math.cos(d*9.24):0},s=S.whirlTo<0,k=S.round;
  o[s?RIGHT:LEFT]=.70*k*at(a,.125);o[s?LEFT:RIGHT]=.70*k*at(a,.375);o[s?HEAVY:LIGHT]=.66*k*at(b,.625);o[s?LIGHT:HEAVY]=.66*k*at(b,.875)}}},
 // The wings begin to move; that they are there says a tick of its own.
 {name:'wings',kind:'engines',f(S,o){if(S.wing>0&&S.wing<.32)o[LIGHT]=.26}},
 // ---- Boost: even and round, no grain in it. It follows the push. When it is let go of, one last soft swell sinks with it, over a second.
 {name:'boost',kind:'boosts',tires:1,every:4.5,twice:true,f(S,o,D){
  const k=.45*Math.min(1,S.burn)+.55*S.boost,on=k*(1-S.over)*(1-S.warp);if(on<.01)return;const a=clamp(S.accel/2.2,0,1);
  const ebb=S.burns?0:S.ebb*(1+.45*S.over)*Math.sin(Math.PI*Math.pow(Math.min(1,S.boost),.7));o[LIGHT]=Math.max(on*.52*Math.sqrt(a)*a,.30*ebb);o[HEAVY]=Math.max(on*(.25+.08*D.beat+.28*a),.55*ebb)}},
 // Double Boost: a second, longer wave that follows the acceleration. Then it breathes: everything comes up together out of the deep, trembles in the finger on
 // the throttle at its height, goes, and there is rest. When the charge runs low the heart beats instead, and the fire breaks off for moments.
 {name:'over',kind:'boosts',f(S,o,D){
  const k=S.over;if(k<.02)return;const w=k*clamp(S.accel/2.7,0,1)*Math.exp(-Math.max(0,S.since-.2)/1.3),b=k*D.breathe(0,2.3,S.since<1.3)*(S.low?Math.max(0,S.left/.08-2):1),holds=S.fail>.05&&D.knock(1,2+4*S.fail)?1-.9*S.fail:1;
  o[HEAVY]=Math.max(.92*w,.54*b)*holds;o[LIGHT]=Math.max(.62*w,b>.35?.30*b+.10*D.beat:0,.42*k*D.knock(0,.5+.5*S.rho+3*S.fail))*holds;aside(o,0,.42*w*holds,0);if(b>.30&&w<.35){const x=.46*b*D.flick(12,7.6);if(S.goAt)aside(o,S.goAt,x,.4);else o[LIGHT]=Math.max(o[LIGHT],.7*x)}
  if(Math.abs(S.uneven)>.04)aside(o,Math.sign(S.uneven),Math.min(.6,2.4*Math.abs(S.uneven))*D.flick(3,5.2))}},
 // ---- The air. Nothing in it is even: knocks of their own length and strength, and the wing that is lifted is felt on its side.
 {name:'rough',kind:'surroundings',f(S,o,D){
  const r=Math.min(1.2,S.rough);if(r<.05)return;const v=1+.8*(1-S.whole),big=D.knock(2,1.1+1.9*r*v),fine=D.knock(3,1.3+2.4*r*v);
  o[HEAVY]=.95*r*v*big;o[LIGHT]=.70*r*v*fine;const t=Math.max(0,Math.abs(S.tip)-.08);if(t)aside(o,Math.sign(S.tip),Math.min(.75,1.6*t)*Math.min(1,2*r)*big,0)}},
 // Just below the speed of sound the wings shiver. Beyond it that is gone at once.
 {name:'sound',kind:'surroundings',f(S,o,D){const x=(S.mach-.975)/.030,z=Math.exp(-x*x)*smooth(.18,.5,S.rho)*(S.mach<1.01?1:0);if(z>.05){o[LIGHT]=.60*z*(.2+.8*D.flick(4,8,.5));o[HEAVY]=.24*z}}},
 {name:'glow',kind:'surroundings',tires:.3,f(S,o,D){const h=S.heat;if(h>.05){const x=Math.max(0,.15+1.1*D.slow(12,.62));o[LIGHT]=.80*h*x*(.80+.30*D.wave(2,3,5));o[HEAVY]=.62*h*x*x}}},
 // Ground that goes by close below: small and quick. Over water it is the crests that knock, and they come as blows.
 {name:'ground',kind:'surroundings',tires:.35,f(S,o,D){const k=S.low_*smooth(70,260,S.speed)*(1-.8*S.sea);if(k>.10)o[LIGHT]=.74*k*D.knock(4,1.6+2.4*k)}},
 // Rock beside it presses the air against that side.
 {name:'walls',kind:'surroundings',f(S,o,D){const v=smooth(45,210,S.speed);if(v>.01){if(S.wallL>.08){const x=S.wallL*v*(.45+.6*D.flick(5,5.1));aside(o,-1,.60*x,0);o[HEAVY]=.40*x}if(S.wallR>.08){const x=S.wallR*v*(.45+.6*D.flick(6,5.1));aside(o,1,.60*x,0);o[LIGHT]=.50*x}}}},
 // Ash is a rain of points, each of them alone, now here and now there.
 {name:'ash',kind:'surroundings',f(S,o,D){if(S.ash>.03){const v=.4+.6*smooth(20,200,S.speed),k=Math.min(1,1.5*S.ash)*v;o[LIGHT]=.55*k*D.knock(5,3.5);o[LEFT]=.62*k*D.knock(6,2.6);o[RIGHT]=.62*k*D.knock(7,2.6)}}},
 // Air that rises lifts it in long soft swells. A column that roars is felt through everything, low and uneven.
 {name:'warm',kind:'surroundings',f(S,o,D){if(S.warm>.05)o[HEAVY]=.46*S.warm*Math.max(0,D.wave(3,.45,.8));if(S.roar>.04)o[HEAVY]=Math.max(o[HEAVY],.80*S.roar*Math.max(0,D.heave(3,1.4,5)))}},
 // ---- The gas of the disk: over the whole hull, and gusts from the side it comes from, with lulls between them (D.lull). The less is left of the craft the
 // more often and the harder they strike, and no two are alike.
 {name:'gas',kind:'surroundings',f(S,o,D){
  const g=S.gas;if(g>.03){const hurt=1-S.whole,v=1+1.1*hurt,jump=(1+.6*hurt*D.slow(13,3.1))*D.lull,big=D.knock(8,1.0+1.6*S.gust+3.2*hurt),fine=D.knock(9,3+3*hurt);
   o[LIGHT]=g*jump*.72*fine;o[HEAVY]=g*jump*Math.max(.95*S.gust*v*big,.44*Math.max(0,D.slow(20,.6)));aside(o,S.gasAt,.95*S.gust*v*big*jump,0)}
  // Its field: a dry buzz in the triggers that comes and goes.
  if(S.field>.05)aside(o,0,.42*S.field*smooth(-.2,.4,D.slow(14,1.1))*D.flick(7,8.5),.4)}},
 // The pull at both ends, slow and deep, stronger than anything a hand could hold against.
 {name:'tide',kind:'surroundings',f(S,o,D){if(S.tide>.03)o[HEAVY]=.75*S.tide*Math.max(0,.25+.8*D.wave(4,.20,.42))}},
 // ---- What is broken. Metal along rock: hard and torn, and the trigger where it touches.
 {name:'scrape',kind:'impacts',tires:.25,f(S,o,D){if(S.scrape>.03){const k=S.scrape*(.85+.35*D.slow(17,3.4)),n=D.knock(11,5);o[HEAVY]=.95*k*n;o[LIGHT]=.66*k*(n?.3:D.flick(8,7));aside(o,S.scrapeAt,.92*k*n,0)}}},
 // An engine that limps: a stroke as even as a wheel with a flat side, and now and then one is missing. On its side, in the grip and in the trigger. In the
 // gas it pauses with all the rest.
 {name:'limp',kind:'impacts',tires:.35,f(S,o,D){
  if(S.lame>.05){const x=D.turn(9,2.2),k=x<.34&&(S.gas>.05?D.lull:D.slow(15,2.3)>-.42)?.2+.95*smooth(.05,.7,S.lame):0;if(S.lameAt<.05)o[HEAVY]=.52*k;if(S.lameAt>-.05)o[LIGHT]=.56*k;aside(o,S.lameAt,.62*k,0)}}},
 // Out of balance after a part has gone: one even, heavy wobble that dies down but never quite.
 {name:'balance',kind:'impacts',tires:.3,f(S,o,D){const k=Math.max(S.torn,.42*(1-S.whole)*smooth(30,240,S.speed)*Math.max(S.rho,.4)*D.lull);if(k>.06)o[HEAVY]=.74*k*Math.max(0,Math.sin(6.2832*D.turn(10,1.9+.7*S.torn)))}},
 // The frame groans, now here and now there.
 {name:'frame',kind:'impacts',f(S,o,D){if(S.frame>.05){const k=S.frame*D.lull*Math.max(0,D.slow(16,2.2)-.05);o[HEAVY]=.95*k;aside(o,D.slow(18,.8)>0?1:-1,.85*k,0)}}},
 // ---- The jump. It gathers in both triggers, beat upon beat, ever quicker; then nothing; then it leaps, and the shafts turn as one.
 {name:'gather',kind:'engines',f(S,o,D){
  const g=S.gather;if(g>.03&&S.leapIn>.13){const b=D.flick(11,2+5.6*g*g,.52);aside(o,0,(.24+.62*g)*b,.3);o[HEAVY]=.46*g*g;o[LIGHT]=Math.max(o[LIGHT],.42*g*b)}}},
 {name:'warp',kind:'engines',tires:1,under:true,f(S,o){if(S.warp>.05){o[HEAVY]=.34*S.warp;o[LIGHT]=.22*S.warp}}},
 // ---- Behind the horizon: slow and deep, slower each time, then nothing any more.
 {name:'horizon',kind:'surroundings',f(S,o,D){if(S.gone){const T=2.1+.6*S.own,x=D.turn(12,1/T);o[HEAVY]=.78*Math.max(0,Math.sin(Math.PI*Math.min(1,x/.55)))*Math.exp(-S.own/7)}}},
];

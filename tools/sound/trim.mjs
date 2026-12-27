// Every layer alone, held at some places of its curve: how loud is it in the end, against what the curve says? The difference is its trim.
//   node tools/sound/trim.mjs [write] [names...]      write puts the numbers into src/sound/curves.js (TRIM)
// To be run again whenever recordings, filters or places change.
import {readFileSync,writeFileSync} from 'node:fs';
import {studio} from './studio.mjs';import {STATES} from './tapes.mjs';
import {at,CURVES,TRIM} from '../../src/sound/curves.js';
const FILE=new URL('../../src/sound/curves.js',import.meta.url),args=process.argv.slice(2),write=args.includes('write'),only=args.filter(a=>a!=='write');
// The other inputs stand where they do when this one is there, because the voices of all layers go through the same body.
const N=x=>({rpm:x,push:Math.max(0,(x-.58)/.42)**1.5,open:.5-.35*Math.max(0,(x-.58)/.42)}),P=x=>({rpm:.58+.42*Math.min(1.05,x**(2/3)),push:x,open:.5-.35*Math.min(1,x)}),B=x=>({rpm:1.02,push:1,burn:x,open:.95}),S=x=>({rpm:.7,push:.2,sick:x}),O=x=>({rpm:1.05,push:1,burn:1,over:x,pump:1,open:.95}),U=x=>({...O(1),pump:x});
// name: [curve, points, what stands still meanwhile]. Engines by their own inputs, all others by force.
const E={turbine_air:['turbine_air',[.58,.8,1],N],turbine_tone:['turbine_tone',[.58,.8,1],N],turbine_low:['turbine_low',[.58,.8,1],N],idle:['idle',[.4,.58,.7],N],core0:['core',[.1,.2,.3],P],core1:['core',[.65,.8,1],P],core2:['core_hot',[.4,.7,1.1],B],
 exhaust0:['exhaust',[.1,.2],P],exhaust1:['exhaust',[.5,.55],P],exhaust2:['exhaust',[.92,1.1],P],burn0:['burn',[.3,.55],B],burn1:['burn',[1,1.3],B],grind:['grind',[.3,.6,1],S],howl:['howl',[.6,1],S],gather:['gather',[.3,.6,1],x=>({rpm:.9,push:.6,charge:x})],
 roar:['roar',[.4,.7,1],O],crackle:['crackle',[.7,1],O],scream:['scream',[.8,1,1.1],U],growl:['growl',[.85,1,1.1],U],throb:['throb',[.9,1,1.1],U]};
const L={hover:[.4,1],reverse:[.2,1],air_low:[2e3,2e4,7e4],air_mid:[3e3,2e4,7e4],air_high:[6e3,7e4],hull:[.3,1],orbit:[1],heat:[.3,1],rattle_on:[.3,1],wing_go:[.2,1],wind_valley:[1],wind_canyon:[.4,.8],sea:[.3,1],skim0:[.3,1],skim1:[.3,1],spray:[.3,1],ash_air:[.3,1],thin:[1],sail:[1],
 cabin:[1],ash_glass0:[.3,1],ash_glass1:[.3,1],gas0:[.15,.3],gas1:[.4,.6],gas2:[.7,1],field:[.3,1],edge:[.2,1],fire:[.2,1]};
// Those heard only in the seat, or only beside the hole.
const SEAT=['cabin','ash_glass0','ash_glass1'],HOLE=['gas0','gas1','gas2','field','edge','fire'],SEC=14;
const c=await studio(),out={...TRIM},base={speed:0,along:0,climb:0,accel:0,thrust:.1,boost:0,throttle:0,lift:0,brake:0,hover:0,agl:40,alt:40,rho:1,space:0,yawRate:0,bank:0,drift:0,slip:0,energy:100,heat:0,ahead:99,hull:0,seat:0,sea:0,ice:0,lava:0,roar:0,rock:0,storm:0,hole:0,holeUp:.3,holeNear:0,power:1,dist:13.5,engines:[1,1,1]};
const take=async(name,curve,x,state,o)=>{const T={name:'trim',seconds:SEC,running:true,frames:[[0,1/60,state]],events:[],marks:[]};const r=JSON.parse(await c.ev(`render(${JSON.stringify(T)},${JSON.stringify({solo:name,stems:'none',dry:1,measure:[[2,SEC]],...o})}).then(r=>JSON.stringify(r))`));return r.lufs[0]-at(CURVES[curve],x)};
const still={rpm:0,push:0,burn:0,sick:0,charge:0,back:0,over:0,wind:0,pump:.5,open:.5};
for(const name of [...Object.keys(E),...Object.keys(L)]){
 if(only.length&&!only.includes(name))continue;const eng=E[name],curve=eng?eng[0]:CURVES[name]?name:name.replace(/\d$/,''),d=[];
 for(const x of eng?eng[1]:L[name]){
  let state=base,o={};if(eng){state={...base,drive:{...still,...eng[2](x)}}}else{o.force=x;state={...base,speed:150,along:150,seat:SEAT.includes(name)?1:0,...(HOLE.includes(name)?{...STATES.disk,deep:{...STATES.disk.deep,shield:0,wind:1,ram:0,gust:0}}:{})}}
  try{d.push(await take(name,curve,x,state,o))}catch(e){console.log(name,x,'FAILED',String(e).slice(0,300))}
 }
 const off=d.reduce((a,b)=>a+b,0)/d.length,was=TRIM[name]||0;console.log(name.padEnd(14),'off by',d.map(v=>v.toFixed(1).padStart(6)).join(' '),'  trim',was.toFixed(1),'->',(was-off).toFixed(1));if(d.length&&off>-60)out[name]=+(was-off).toFixed(1);
}
if(write){const s=readFileSync(FILE,'utf8');writeFileSync(FILE,s.replace(/export const TRIM=\{.*?\};/s,'export const TRIM='+JSON.stringify(out).replace(/"/g,'').replace(/:0\./g,':.').replace(/:-0\./g,':-.')+';'))}
await c.end(0);

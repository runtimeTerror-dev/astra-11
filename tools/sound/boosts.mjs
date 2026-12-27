// Flies both boosts through the real physics, drive and hands (the rig of tools/test/lab, no page and no card) and writes down what the ears would be told,
// frame by frame: tapes for the studio like those of visit.mjs. A double press is a double press here, not a number on a curve.
// node tools/sound/boosts.mjs [valley gorge sea ash seat space high disk sick short cruise long ...]     writes .test/sound/visit/over-<name>.br, then: node tools/sound/render.mjs visit/over-valley
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {fileURLToPath} from 'node:url';
import {begin,keys,world} from '../test/lab/rig.mjs';
const OUT=path.join(path.dirname(fileURLToPath(import.meta.url)),'../../.test/sound/visit');fs.mkdirSync(OUT,{recursive:true});
// What the world round about says, which the rig does not know.
const AIR={sea:0,rock:0,ash:0,ice:0,storm:0,lava:0,hole:.35,holeUp:.3,holeNear:0,spray:0,stones:0,rough:0,wind:0,temp:0};
// The whole of it: full thrust, boost, a double press, all of the charge, boost that goes on under it, thrust, and wait until it is full again.
const WHOLE=[[0,'KeyW'],[3,'KeyW','ShiftLeft'],[6,'KeyW'],[6.12,'KeyW','ShiftLeft'],[6.2,'KeyW'],[6.29,'KeyW','ShiftLeft'],[21,'KeyW'],[24],[27,'KeyW']],SHORT=[[0,'KeyW'],[2,'KeyW','ShiftLeft'],[2.09,'KeyW'],[2.16,'KeyW','ShiftLeft'],[5,'KeyW'],[5.6,'KeyW','ShiftLeft'],[5.68,'KeyW'],[5.76,'KeyW','ShiftLeft'],[8,'KeyW'],[10,'KeyW','ShiftLeft'],[10.08,'KeyW'],[10.16,'KeyW','ShiftLeft'],[10.3,'KeyW'],[13,'KeyW','ShiftLeft'],[13.05,'KeyW'],[13.1,'KeyW','ShiftLeft'],[13.15,'KeyW']];
const gas={on:true,dead:false,gone:false,seat:0,r:1.44,h:0,outer:.276,last:.112,own:19,slow:1,shift:.88,fold:9,ring:[12.9,8.3],hold:.05,to:1,rho:.3,rough:1,ahead:.3,eta:.39,wind:.42,wx:.1,ram:.4,burn:.1,field:.33,pull:.05,plasma:.37,gust:.47,buzz:.24,limp:.07,jolt:.12,heave:0,shield:0,frame:.83,whole:.8,electric:.86,volts:.92,air:.6,engine:[.9,.9,.95],fire:0,firePan:0,light:0,loose:[null,null,null,null,null]};
const FLY={
 valley:{s:34,keys:WHOLE},gorge:{s:26,keys:WHOLE,air:{rock:.85},up:22},sea:{s:26,keys:WHOLE,air:{sea:1},up:7},ash:{s:26,keys:WHOLE,air:{ash:.7,lava:.3}},seat:{s:26,keys:WHOLE,seat:1},
 space:{s:34,keys:WHOLE,up:95000},high:{s:26,keys:WHOLE,up:14000},disk:{s:26,keys:WHOLE,up:95000,deep:gas,air:{holeNear:1,hole:1}},sick:{s:26,keys:WHOLE,health:[1,.45,.9,1]},
 short:{s:16,keys:SHORT},cruise:{s:20,keys:[[0,'KeyW'],[5,'KeyW','ShiftLeft'],[5.08,'KeyW'],[5.17,'KeyW','ShiftLeft'],[8,'KeyW'],[11,'KeyW','ShiftLeft'],[13,'KeyW']]},rest:{s:14,keys:[[0],[4,'KeyW','ShiftLeft'],[4.08,'KeyW'],[4.17,'KeyW','ShiftLeft']]},long:{s:150,keys:[[0,'KeyW'],[4,'KeyW','ShiftLeft'],[136,'KeyW']]},
 often:{s:40,keys:[[0,'KeyW'],...Array.from({length:12},(_,i)=>[[3+3*i,'KeyW','ShiftLeft'],[4.6+3*i-.1*(i%4),'KeyW']]).flat()]},
};
const said=new Set('crank ignite quiet flameout relight arm burner white surge wings wingsLocked reverse puff gather leap drop crash debris repair splash skim over boost'.split(' '));
const flat=o=>{const r={};for(const k in o)r[k]=o[k]?.map&&typeof o[k][0]==='number'||ArrayBuffer.isView(o[k])?Array.from(o[k],v=>+v.toFixed(4)):o[k];return r};
export function flown(name){
 const L=FLY[name],T=world({}),frames=[],events=[],marks=[],FPS=60;begin(T,0);const c=T.craft;keys(T);for(let i=0;i<60;i++)T.tick(1/FPS);
 c.p[1]=(L.up||60)+5;if(name!=='rest'){c.v=[0,0,L.up>9e4?1500:182];c.yaw=c.aimYaw=0;c.pitch=c.aimPitch=c.roll=0}if(L.health)L.health.forEach((h,i)=>{if(T.hurt?.engines)T.hurt.engines[i]=h});for(let i=0;i<30;i++)T.tick(1/FPS);
 T.events.length=0;let k=0,mach=false;const H={...AIR,...L.air};
 for(let n=0;n<L.s*FPS;n++){
  const t=n/FPS;while(k<L.keys.length&&L.keys[k][0]<=t+1e-9){keys(T,...L.keys[k].slice(1));marks.push([+t.toFixed(3),L.keys[k].slice(1).join('+')||'nothing']);k++}
  if(L.health&&T.hurt?.engines)L.health.forEach((h,i)=>T.hurt.engines[i]=h);T.tick(1/FPS);const d=T.drive,q=T.F.stood||c,y=c.p[1],v=T.view;
  if(y<(L.up||60)-3&&L.up<9e4||y>(L.up||60)+400&&!(L.up>9e4))c.p[1]=(L.up||60)+5; // the land is flat here and nobody steers
  for(const e of T.events.splice(0))if(said.has(e.type)){const {t:_,own,r,...o}=e;events.push([+t.toFixed(3),e.type,o])}
  if(c.speed>343&&c.rho>.2){if(!mach){mach=true;events.push([+t.toFixed(3),'boom',{}])}}else if(c.speed<310)mach=false;
  frames.push([+t.toFixed(4),1/FPS,{...H,speed:c.speed,along:c.along,climb:c.climb,accel:c.accel,thrust:c.thrust,boost:c.boost,over:c.over,punch:c.punch,left:c.energy/100,lasts:c.lasts,burst:c.burst?.phase,throttle:1,lift:0,brake:c.brake,hover:c.hover,agl:L.up>9e4?y:Math.min(c.agl,L.up||60),alt:y,rho:c.rho,space:y>42e3?1:0,yawRate:0,bank:0,drift:0,slip:0,energy:c.energy,heat:c.heat,ahead:99,hull:0,down:false,seat:L.seat||0,
   engines:L.health||[1,1,1,1],power:1,dist:L.seat?0:Math.max(13.5,Math.min(30,Math.hypot(v.p[0]-c.p[0],v.p[1]-c.p[1],v.p[2]-c.p[2]))),touch:0,mach:c.speed/340,press:.6*c.rho*c.speed*c.speed,whole:1,near:[],trip:{},drive:flat(d),...L.deep?{deep:L.deep}:{},
   craft:{p:[...c.p],v:[...c.v],axes:[[1,0,0],[0,1,0],[0,0,1]]},ear:{p:[c.p[0],c.p[1]+3,c.p[2]-(L.seat?0:13.5)],v:[...c.v],axes:[[1,0,0],[0,1,0],[0,0,1]]}}]);
 }
 return {name:'over-'+name,seconds:L.s,told:true,running:true,frames,events,marks};
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===path.resolve(process.argv[1])){
 const l=process.argv.slice(2);for(const n of l.length?l:Object.keys(FLY)){const T=flown(n);fs.writeFileSync(path.join(OUT,'over-'+n+'.br'),zlib.brotliCompressSync(JSON.stringify(T),{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:3}}));fs.writeFileSync(path.join(OUT,'over-'+n+'.events.json'),JSON.stringify(T.events));
  console.log(n.padEnd(8),T.seconds+' s',T.frames.length+' frames, speed up to',Math.max(...T.frames.map(f=>f[2].speed)).toFixed(0),'|',T.events.filter(e=>/over|white|burner|arm|boom/.test(e[1])).map(e=>e[0].toFixed(2)+' '+(e[2].step||e[1])+(e[2].i??'')+(e[2].on===false?'-':'')+(e[2].again?' again':'')+(e[2].spent?' spent':'')).join(', ').slice(0,900))}
}

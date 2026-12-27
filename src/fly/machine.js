// The flight asks its machinery for thrust once a frame, and the machinery says what it did. Picture, light, sound and
// instruments read `drive` and never the controls, so all of them tell of the same engine at the same moment.
import {add} from '../base/systems.js';
import {hurt,shape} from '../craft/state.js';
import {abyss} from '../hole/state.js';
import {clamp} from '../page/observatory.js';
import {drive,driveFrame,resetDrive} from './drive.js';
import {jerk} from './sim.js';
import {craft,lost} from './state.js';
import {trip} from './trip.js';

export const news=[]; // what the machinery did in this frame, for those who draw it
const RESTS=25;       // seconds on the ground without a touch, then the engines go out
const own={v:[0,0,0],known:false};
// What the frame carries, in times its own weight.
function strain(dt){
 const v=craft.v;let g=1;
 if(trip.on)g=trip.load??1+.6*Math.abs(craft.accel);
 else if(abyss.on)g=clamp(abyss.pull,0,9);
 else if(own.known&&dt>0){g=Math.hypot((v[0]-own.v[0])/dt,(v[1]-own.v[1])/dt+9.81*craft.rho,(v[2]-own.v[2])/dt)/9.81;if(g>90)g=drive.load}
 own.known=true;for(let i=0;i<3;i++)own.v[i]=v[i];return g;
}
// Dark, folded, on its skids: how a flight begins on the ground.
export function chill(){resetDrive(0,0);craft.wake=0}
function awake(){
 // Of those that can run at all. A dead engine is felt in the power that is left and in the turn it gives the craft, not here:
 // what is meant here is starting and going out.
 let s=0,n=0,lit=0;for(let i=0;i<4;i++){if(hurt.engines[i]<.02)continue;n++;if(drive.lit[i]){lit++;s+=clamp((drive.rpm[i]-.22)/.26,0,1)}}
 return n?Math.min(1,s/n*(n===4&&lit>2?1.34:1)):0;
}
add({name:'machine',order:-30,
 tick(dt){
  news.length=0;
  driveFrame(dt,{on:craft.power>.2&&!(craft.still>RESTS&&craft.agl<shape.stand+2.3)&&!craft.down&&!abyss.free,thrust:craft.thrust,boost:craft.boost,over:craft.over,wind:craft.wind,left:craft.energy/100,fires:craft.burst.fire,breaks:i=>jerk(i,-.12-.2*drive.fail),power:craft.power,health:hurt.engines,hover:craft.hover,
   back:trip.on?trip.brake||0:.8*craft.brake*clamp((craft.speed-15)/60,0,1),volts:hurt.volts,speed:craft.speed,agl:craft.agl,charge:trip.charge,warp:trip.warp,work:trip.on?trip.work:0,wing:craft.wing,
   load:strain(dt),press:.6*craft.rho*craft.speed*craft.speed+(abyss.on?9000*abyss.load.ram:0)},e=>{news.push(e);lost.push(e)});
  craft.wake=awake();
 },
 reset(why){own.known=false;if(why==='round')return;resetDrive(1,craft.agl>14||craft.p[1]>1000?1:0,e=>lost.push(e));craft.wake=1},
});

// What leads to the volcanoes, the lava and the sea: their names as one comes by, word of a volcano that wakes, and one that does so when
// the autopilot has brought somebody to see it.
import {add} from '../base/systems.js';
import {course} from '../fly/course.js';
import {sights} from '../fly/places.js';
import {clockNow} from '../fly/sim.js';
import {craft,view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {tell} from '../render/pace.js';
import {siteOf} from '../world/site.js';
import {volcano} from '../world/volcano.js';
import {announce,distance,titleAt,windOf} from './flight.js';
import {tale} from './tale.js';

const SOON=20,AGAIN=400; // seconds from the arrival to the blast; seconds until a name is said again
const own={look:0,by:null,said:new Map(),told:-1e9,wake:null,left:0,stay:0};
const far=(p,q)=>Math.hypot(p[0]-q[0],p[2]-q[2]),since=t=>Math.abs(clockNow-t); // the clock starts anew now and then
const where=p=>distance(far(p,craft.p))+' '+windOf(craft.p,p);
// Its land may still be on the way. Then it is asked for again.
function wake(){
 if(volcano.on.some(o=>o.big)||(own.left-=.5)<0){own.wake=null;return}
 if(siteOf(own.wake)){volcano.start(own.wake,'blast',-SOON);volcano.last=own.wake;volcano.wait=600;own.wake=null}
}
add({name:'sights',order:90,
 tick(dt){
  if((own.look-=dt)>0)return;own.look=.5;if(own.wake!==null)wake();
  // The lens does not begin its walk round the craft while the mountain is about to break out.
  if(own.stay>0){own.stay-=.5;view.idle=0}
  if(own.by&&far(own.by.craft,craft.p)>9000)own.by=null;
  if(trip.on||view.frame||course>=0||tale.stage!=='fly'||own.by||craft.p[1]>4000||since(titleAt)<7)return;
  const p=sights.find(p=>far(p.craft,craft.p)<4500);if(!p)return;own.by=p;
  if(since(own.said.get(p)??-1e9)>AGAIN){own.said.set(p,clockNow);announce(p.name,p.note)}
 },
 event(e){
  if(e.type==='arrive'){const p=sights.find(p=>p.name===e.to);if(p){own.by=p;own.said.set(p,clockNow);if(p.vent!==undefined){own.wake=p.vent;own.left=40;own.stay=SOON+35}}}
  if(e.type==='trip'){own.wake=null;own.stay=0}
  if(tale.stage!=='fly'||trip.warp>0||craft.p[1]>6e4)return;
  if(e.type==='tremor'&&since(own.told)>240){own.told=clockNow;tell('A volcano is waking, '+where(e.p))}
  if(e.type==='eruption'&&e.size>.5){own.told=clockNow;tell('Eruption, '+where(e.p))}
 },
 reset(why){if(why==='cut'){own.by=null;own.wake=null;own.stay=0}},
});

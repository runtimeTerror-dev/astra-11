// The courses, and the race through one.
import {len3,mix} from '../base/maths.js';
import {best} from '../base/prefs.js';
import {clockNow} from './sim.js';
import {craft,lost,STEP} from './state.js';

// Courses: open loops of rings. None are required, and any can be ignored.
export const courses=[];export let course=-1,gateAt=0,raceTime=-1;
// A run in which Double Boost burned is another one and has a list of its own. What was flown without it, before it was there as well, stays in the first.
export const board=(c,over=true)=>over?c.name+', double boost':c.name;
let burned=false; // in this run
export function chooseCourse(i){course=i;gateAt=0;raceTime=-1;burned=false}
export function gatesPassed(){
 const c=courses[course];if(raceTime>=0){raceTime+=STEP;burned||=craft.burst.phase==='burn'}if(!c)return;
 const g=c.gates[gateAt];if(!g)return;
 const a=craft.last.p,b=craft.p,da=(a[0]-g.p[0])*g.z[0]+(a[1]-g.p[1])*g.z[1]+(a[2]-g.p[2])*g.z[2],db=(b[0]-g.p[0])*g.z[0]+(b[1]-g.p[1])*g.z[1]+(b[2]-g.p[2])*g.z[2];
 if(da*db>0||da===db)return;
 const t=da/(da-db),q=[0,1,2].map(i=>mix(a[i],b[i],t)-g.p[i]);if(len3(q)>g.r*1.12)return;
 if(gateAt===0){raceTime=0;burned=craft.burst.phase==='burn'}
 g.passed=clockNow;gateAt++;craft.energy=Math.min(100,craft.energy+22); // a ring gives the charge a good fifth
 if(gateAt===c.gates.length){
  const name=board(c,burned),old=best[name],record=old===undefined||raceTime<old;if(record){best[name]=raceTime;try{localStorage.setItem('astra-flight',JSON.stringify(best))}catch{}}
  lost.push({type:'finish',time:raceTime,record,old,over:burned});gateAt=0;raceTime=-1;
 }else lost.push({type:'gate'});
}
export const clock=t=>Math.floor(t/60)+':'+(t%60).toFixed(2).padStart(5,'0');
// Written from outside.
export const setGateAt=v=>gateAt=v,setRaceTime=v=>raceTime=v;

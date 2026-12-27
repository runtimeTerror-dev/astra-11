// Where the craft is, how it is and how its picture is made, in words. The page itself never asks. The trial build does, for its log
// (tools/play.mjs), so what one saw on a flight can be found again. Until then it costs one short note for each thing that happens.
import {now} from '../base/clock.js';
import {LEVELS,whole} from '../base/detail.js';
import {UNIT} from '../base/planet.js';
import {prefs} from '../base/prefs.js';
import {add} from '../base/systems.js';
import {hurt} from '../craft/state.js';
import {placeNear,places} from '../fly/places.js';
import {hand} from '../fly/hands.js';
import {craft,view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {close} from '../hole/close.js';
import {abyss} from '../hole/state.js';
import {$,active} from '../page/observatory.js';
import {gov} from '../render/pace.js';
import {works} from '../render/programs.js';
import {F} from '../render/targets.js';
import {sky} from '../sky/state.js';
import {hole} from '../sky/turn.js';
import {wetAt} from '../world/ground.js';
import {volcano} from '../world/volcano.js';
import {distance,gapTo,paused,rate,state} from './flight.js';
import {tale} from './tale.js';

const lately=[],note=t=>{lately.push([now(),t]);if(lately.length>200)lately.shift()};
// The same thing said many times in a row is said once, with how often.
const once=l=>{const n=new Map;for(const w of l)n.set(w,(n.get(w)||0)+1);return [...n].map(([w,k])=>k>1?w+' x'+k:w)};
add({name:'where',order:99,size:(w,h,iw,ih)=>note('size now '+iw+' x '+ih),detail:(part,k)=>note((part||'detail')+' now '+LEVELS[k].toLowerCase()),
 reset:why=>note(why==='round'?'the chart turned over':'the craft was put elsewhere'),event:e=>note(e.type+(e.step?' '+e.step:'')+(e.spent?', used up':''))});
const long=m=>m<950?Math.round(m)+' m':distance(m),r=x=>'r '+x.toFixed(2)+' from the hole',SIDE=['upper left','upper right','lower left','lower right'];
function place(){
 const p=craft.p;
 if(abyss.on)return r(abyss.r)+(abyss.gone?', inside the horizon':abyss.gas.within?', in the gas':'');
 if(p[1]>4e5)return r(hole.far/UNIT)+', '+distance(p[1])+' over Nox';
 const n=places[placeNear(p)],d=gapTo(n.craft),v=volcano.near(p,4e4);
 return (d<300?n.name:distance(d)+' from '+n.name)+', '+(p[1]>6e4?distance(p[1])+' up':long(craft.agl)+' over the '+(wetAt(p[0],p[2])?'water':'land'))+(v?', volcano '+v.id+' at '+distance(v.far)+(volcano.at(v.id)?.column>0?' erupting':''):'');
}
function health(){
 if(tale.away)return 'gone';if(tale.stage==='hulk'||hurt.dead)return 'wreck';
 const out=SIDE.filter((_,i)=>hurt.engines[i]<.02);
 return (craft.down?'crashed, ':'')+(out.length?out.length+(out.length>1?' engines':' engine')+' lost ('+out.join(', ')+')':hurt.whole>.98?'whole':'damaged, '+Math.round(100*hurt.whole)+'% left')+(hurt.lost?', '+hurt.lost+' pieces gone':'');
}
const chosen=()=>'detail '+(prefs.detail>0?LEVELS[prefs.detail-1].toLowerCase():'automatic')+Object.entries(prefs.parts||{}).filter(([,k])=>k>0).map(([n,k])=>', '+n+' '+LEVELS[k-1].toLowerCase()).join('')+
 ', size '+(+prefs.scale?Math.round(100*prefs.scale)+'%':'automatic')+', rate '+(+prefs.fps>1?prefs.fps:+prefs.fps?'every refresh':'automatic');
function picture(){
 const part=sky.share*F.h/Math.round(innerHeight*devicePixelRatio),mix=close.on?close.mix:0; // where the hole rules it has to be the hole from here. That it was the one from afar has made whoever flew there think of a wall
 return 'detail '+LEVELS[whole()].toLowerCase()+', '+F.iw+' x '+F.ih+' of '+F.w+' x '+F.h+(abyss.on||mix>0?mix>=1?', the hole from here':mix>0?', the hole '+Math.round(100*mix)+'% from here':', the hole as from afar':'')+(part<.97?', its sky at '+Math.round(100*part)+'%':'')+(gov.gas<1?', its gas at '+Math.round(100*gov.gas)+'%':'')+', '+
  Math.round(rate)+' FPS, one picture in '+(gov.now||1)+' of '+Math.round(1000/gov.refresh)+' Hz, '+gov.cost.toFixed(1)+' ms on the card';
}
// since: what happened after that moment of performance.now(). used: programs, to be told by their names.
export function where(since=Infinity,used=[]){
 const just=once(lately.filter(([t])=>t>=since).map(([,w])=>w)),names=once(used.map(p=>Object.keys(works.P).find(k=>works.P[k]===p)||[...works.left].find(([,j])=>j.p===p)?.[0]||'one of the still view')),more={...(just.length?{just}:{}),...(names.length?{used:names}:{})};
 if(state!=='fly')return {state:state==='load'?'loading, '+$('stageText').textContent:'still view '+(places.find(p=>p.view===active)?.name||active),...more};
 return {state:paused?'menu':view.seat>.5?'flight, from the seat':'flight',at:place(),speed:long(craft.speed)+'/s',by:hand.by==='pad'?'controller':'keys and mouse',charge:Math.round(craft.energy)+(craft.over>.5?', Double Boost':craft.boost>.5?', boost':''),craft:health(),...(trip.on?{journey:'to '+trip.to.name+', '+(trip.phase&&trip.phase+', ')+Math.max(0,Math.ceil(trip.took-trip.time))+' s left'}:{}),chosen:chosen(),picture:picture(),...more};
}

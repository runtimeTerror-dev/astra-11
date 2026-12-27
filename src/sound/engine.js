// The sound of the flight. It knows a context, a bank of recordings and what `heard` says, and nothing of the page, so the studio plays the very same.
//   createEngine(ctx,out,{bank,seed,levels,tap,ground,music,scene,fade,solo}) -> {frame(S,dt,held), event(name,data), level(name,v), hold(on), fade(v,tau), stop(), info()}
//   sick: something in it gives nothing any more and has to be made anew. give() hands over the music for that, which plays on.
//   ground(x,z) height of the ground, music(ctx,mixer) and scene(S,was) from music.js, fade: seconds to come up in
import {forget,readyBeds} from './beds.js';
import {makeCues} from './cues.js';
import {makeEngines} from './engines.js';
import {makeMixer} from './mixer.js';
import {makePlaces} from './places.js';
import {makeRooms} from './rooms.js';
import {makeVoices} from './voices.js';
export async function createEngine(ctx,out,{bank,seed=0,random,levels={},tap,ground,music,scene,fade=0,solo,force}={}){
 let q=(seed||Math.random()*2**31)|0;const rnd=random||(()=>{q=q+0x6D2B79F5|0;let t=Math.imul(q^q>>>15,1|q);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296});
 await readyBeds(ctx);let over=false;const mixer=await makeMixer(ctx,out,{levels,tap}),engines=await makeEngines(ctx,mixer,bank,rnd,{solo,seed:rnd()*2**31|0});let song=music?.(ctx,mixer)||null;const voices=makeVoices(ctx,mixer,bank,rnd),rooms=await makeRooms(ctx,mixer,ground),places=makePlaces(ctx,mixer,bank,ground,rnd),
  cues=makeCues({ctx,mixer,bank,engines,voices,rooms,places,music:song,sceneOf:scene,rnd,solo,force});if(fade){mixer.fade(0,.001);setTimeout(()=>{if(!over)mixer.fade(1,fade/3)},30)}
 let frames=0;
 return {
  // While the flight is paused everything stands still but the air and the music.
  frame(S,dt,held){if(over)return;frames++;cues.frame(S,held?0:Math.min(dt,.1),dt)},
  event(name,data){if(!over)cues.event(name,data||{})},
  level:mixer.level,hold:mixer.hold,fade:mixer.fade,mixer,voices,get sick(){return mixer.sick},give(){const s=song;song=null;return s},
  // A pack has come in or is gone.
  packed(name,there){if(over)return;if(there)engines.more();else{const all=bank.packs.get(name)?.cues||[],of=own=>all.filter(c=>c.own===own).map(c=>c.name);engines.drop(of(true));forget(ctx,of(false))}cues.packed(name,there);if(there)places.packed()},
  stop(){if(over)return;over=true;cues.stop();voices.stop();places.stop();rooms.stop();song?.stop();engines.stop();setTimeout(mixer.stop,150)},
  info:()=>({frames,voices:voices.count,places:places.count,MB:bank.MB(),worklet:engines.worklet,mended:engines.mended,...cues.info()}),
 };
}

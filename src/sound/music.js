// The music of the flight. Twelve stems that fit over one another at any moment (pipeline/sound/music) stream while they sound, and
// a scene is nothing but a row of weights. It lies far below the craft, it rests now and then, and in a canyon there is none.
//  scene(name,s)            crossfades to a scene in s seconds. '' and 'canyon' are silence
//  mood(calm,awe,danger)    0 to 1 each, leans the weights by up to 6 dB
//  frame(dt)                once a frame, while the context runs
//  stop(s)                  fades in s seconds and gives every element back
//  move(mixer)              goes on in another mixer
// Every stem is heard a second late, out of a reserve (reserve.worklet.js), so that a machine with too much to do does not tear holes into it.
import {address} from '../base/assets.js';
import {reserveCode} from './reserve.worklet.js';

// dB of every stem below the loudest, and the loudness of all together in LUFS at the mixer with the sliders at .8.
// Little of the floor and of the metal where it is calm: with more of them even the valley was heard as something to be afraid of.
export const SCENES={
 valley:{lufs:-50,strings:0,organ:-6,glass:-6,breath:-10,floor:-10},
 sea:{lufs:-46,strings:0,voices:-6,organ:-6,breath:-6,swell:-10,floor:-12},
 fire:{lufs:-44,swell:0,floor:-4,dark:-4,strings:-6,metal:-6},
 high:{lufs:-42,organ:-2,voices:-2,thread:-6,breath:-8,glass:-8,floor:-14},
 orbit:{lufs:-40,voices:-2,strings:-6,organ:-6,thread:-6,metal:-12,floor:-12,rise:-3},
 storm:{lufs:-42,dark:0,floor:-2,strings:-4,swell:-4},
 hole:{lufs:-37,call:-1,floor:-2,dark:-5,metal:-6,thread:-12},
 disk:{lufs:-34,fall:-1,floor:-3,metal:-3,swell:-3,dark:-6},
 sail:{lufs:-36,thread:0,voices:-4,strings:-6,glass:-8,floor:-10},
 end:{lufs:-35,home:0,floor:-4,organ:-4,thread:-6},
};
// The thought of the hole is heard once and then leaves some silence behind it. At the disk it comes at half the speed, an octave lower.
// When the edge of the planet appears, the greatest wave of the swell rises once and ebbs.
// from: latest second at which a stem may begin, at: the very second. again: seconds of silence before it comes back. once: not before one has been elsewhere, and it does not count in the level of the scene.
const OWN={call:{from:6,again:[14,34]},fall:{file:'call',rate:.5,from:10,again:[8,20]},home:{from:0,again:[90,150]},rise:{file:'swell',at:32,once:true}};
const LEAN={calm:{glass:4,breath:3,organ:2,dark:-6,metal:-4,swell:-4},awe:{voices:6,call:4,fall:4,home:3,organ:4,swell:4,rise:3,thread:2,floor:1},danger:{dark:6,metal:5,swell:4,floor:2,glass:-6,organ:-4,thread:-3}};
const LUFS=-23,OVER=12,FROM=20,PLAY=[60,140],REST=[15,40],STORY=['orbit','hole','disk','sail','end'];
const LAG=1; // s of reserve
const db=v=>10**(v/20),lim=(v,a,b)=>Math.min(b,Math.max(a,v)),rise=k=>Math.sin(lim(k,0,1)*Math.PI/2);

// The reserve comes as a worklet, once for every context. Without worklets there is none, and a hole is heard as a hole.
const sent=new WeakMap(),reserve=ctx=>{
 let p=sent.get(ctx);if(!p)sent.set(ctx,p=(async()=>{const u=URL.createObjectURL(new Blob(['('+reserveCode+')()'],{type:'text/javascript'}));try{await ctx.audioWorklet.addModule(u);return true}catch(e){console.warn('No reserve for the music:',e);return false}finally{URL.revokeObjectURL(u)}})());return p;
};
export function makeMusic(ctx,mixer,{file=n=>address(`sound/music/${n}.ogg`),chance=Math.random}={}){
 // From the disk an element is of foreign origin and the context hears nothing of it.
 if(globalThis.location?.protocol==='file:')return {scene(){},mood(){},frame(){},stop(){},playing:[]};
 const some=([a,b])=>a+(b-a)*chance(),out=ctx.createGain(),stems=new Map(),pool=new Set(),lean={calm:0,awe:0,danger:0};out.connect(mixer.music??mixer);
 let now='',row={},base=0,pace=12,left=some(PLAY),resting=false,beat=0,over=false,trim=1,held=0,timer=0,keep=ctx.audioWorklet&&typeof AudioWorkletNode!=='undefined'?null:false;if(keep===null)reserve(ctx).then(v=>{keep=v});
 // A deck is an element with its way into the graph. Two of them take turns at every stem.
 function deck(s,early){
  let d=[...pool].find(d=>!d.stem);
  if(!d){d={el:document.createElement('audio'),gain:ctx.createGain()};d.el.preload='auto';d.el.preservesPitch=false;d.node=ctx.createMediaElementSource(d.el);d.gain.connect(out);pool.add(d);
   if(keep){d.keep=new AudioWorkletNode(ctx,'astra-reserve',{processorOptions:{s:LAG},outputChannelCount:[2],channelCount:2,channelCountMode:'explicit'});d.keep.port.onmessage=e=>there(d,e.data);d.node.connect(d.keep).connect(d.gain)}else{d.node.connect(d.gain);d.el.onplaying=()=>there(d,true);d.el.onpause=d.el.onwaiting=()=>there(d,false)}
   d.el.onloadedmetadata=()=>{if(d.stem&&d.el.seekable.length)d.el.currentTime=d.from};
   d.el.onerror=()=>{const s=d.stem;if(!s)return;free(d);if(++s.failed===2)console.warn('No music:',s.name)}}
  const own=OWN[s.name]||{};d.stem=s;d.live=false;d.soft=0;d.k=early?1:0;d.gain.gain.value=0;d.from=own.at??chance()*(own.from??FROM);d.el.src=file(own.file||s.name);d.el.defaultPlaybackRate=d.el.playbackRate=own.rate||1;run(d);return d;
 }
 // Who comes in when he should already be heard, comes softly.
 function there(d,on){const s=d.stem;d.live=!!s&&on;if(d.live&&s.a===d&&s.p>0)d.soft=4}
 const run=d=>{d.el.play()?.catch(()=>{})};
 function free(d){const s=d.stem;d.stem=null;d.live=false;if(s){if(s.a===d)s.a=null;if(s.b===d)s.b=null}d.el.pause();d.el.removeAttribute('src');d.el.load();d.keep?.port.postMessage(0)}
 function weigh(){let all=0;for(const n in row)if(!OWN[n]?.once)all+=db(row[n])**2;base=SCENES[now]?db(SCENES[now].lufs-LUFS)/Math.sqrt(all):0;for(const s of stems.values()){const w=resting||!(s.name in row)?0:db(row[s.name])*base;s.was=s.p;s.to=w*w;s.t=0}held=4}
 function end(){clearTimeout(timer);ctx.removeEventListener('statechange',wake);for(const d of pool){free(d);d.el.onloadedmetadata=d.el.onplaying=d.el.onpause=d.el.onwaiting=d.el.onerror=null;if(d.keep){d.keep.port.onmessage=null;d.keep.port.postMessage('end');d.keep.disconnect()}d.node.disconnect();d.gain.disconnect()}pool.clear();stems.clear();out.disconnect()}
 // The context sleeps when the page is hidden, and soon after a flight. The elements must not run on without it.
 const wake=()=>{if(over&&ctx.state!=='running')return end();for(const d of pool)if(d.stem)ctx.state==='running'?run(d):d.el.pause()};ctx.addEventListener('statechange',wake);
 // Some browsers let an element sound only out of a key press or a click, and the media keys can stop it. The next key or click starts whatever waits.
 const push=()=>{if(ctx.state==='running')for(const d of pool)if(d.stem&&d.el.paused)run(d)},HANDS=['keydown','pointerdown'];for(const n of HANDS)globalThis.addEventListener?.(n,push);
 function turn(s,dt){
  // Powers are blended, not levels, so that two that know nothing of each other never leave a hole between them.
  if(!held)s.t=Math.min(1,s.t+dt/pace);const e=rise(s.t);s.p=s.was+(s.to-s.was)*e*e;
  let g=0;for(const k in lean)g+=lean[k]*(LEAN[k][s.name]||0);s.lean+=(lim(g,-6,6)-s.lean)*Math.min(1,dt/3);
  const own=OWN[s.name];
  if(!s.to&&s.t>=1){if(s.a)free(s.a);if(s.b)free(s.b);if(!(own?.once&&s.name in row))s.wait=0;return}
  if(!s.a){if((s.wait-=dt)<=0&&s.to&&s.failed<2){s.a=deck(s,true);if(own?.once)s.wait=1e9}if(!s.a)return}
  const a=s.a,E=a.el,rate=E.playbackRate,rest=E.duration?(E.duration-E.currentTime)/rate:1e9;
  if(own){if(E.ended){free(a);if(own.again)s.wait=some(own.again);return}}
  else if(rest<OVER+LAG+1&&!s.b&&s.to&&s.failed<2)s.b=deck(s);
  // The new one is heard from the moment it really plays, and the old one leaves in the same measure, or in what is left of it.
  const b=s.b;if(b?.live)b.k=Math.min(1,b.k+dt*(1-b.k+1e-6)/Math.max(dt,Math.min(rest-.2,OVER*(1-b.k))));
  const v=Math.sqrt(s.p)*db(s.lean)*trim,k=b?b.k:0;set(a,v*(b?Math.cos(k*Math.PI/2):Math.min(1,rest/3)),dt);if(b)set(b,v*rise(k),dt);
  if(b&&(k>=1||E.ended)){free(a);s.a=b;s.b=null;b.k=1}
 }
 const set=(d,v,dt)=>{d.soft-=dt;d.gain.gain.setTargetAtTime(d.live?v:0,ctx.currentTime,d.soft>0?1.2:.08)};
 return {
  scene(name,s=12){
   if(over||name===now)return;now=name in SCENES?name:'';const {lufs,...w}=SCENES[now]||{};row=w;pace=lim(s,4,30);
   for(const n in row)if(!stems.has(n))stems.set(n,{name:n,p:0,was:0,to:0,t:0,lean:0,wait:0,failed:0,a:null,b:null});
   // What tells the story does not wait until a rest is over, and no rest begins in the middle of something new.
   if(STORY.includes(now)&&resting){resting=false;left=some(PLAY)}else if(!resting)left=Math.max(left,45);weigh();
  },
  mood(calm=0,awe=0,danger=0){lean.calm=lim(calm,0,1);lean.awe=lim(awe,0,1);lean.danger=lim(danger,0,1)},
  frame(dt){
   if(over||keep===null||(beat+=dt)<.05)return;const d=Math.min(beat,.5);beat=0;
   if(now&&!(now==='end')&&(left-=d)<0){resting=!resting;left=some(resting?REST:PLAY);pace=resting?10:14;weigh()}
   // A mood moves the balance. The loudness goes with it by a fifth, so that a scene stays where the mix wants it.
   let p=0,q=0;for(const s of stems.values())if(!OWN[s.name]?.once){p+=s.p;q+=s.p*db(s.lean)**2}trim=p?(p/q)**.4:1;
   // A change begins when everyone it needs is there, or after four seconds, so that nobody leaves before the next one has come.
   if(held){held=Math.max(0,held-d);let all=true;for(const s of stems.values())if(s.to&&s.failed<2&&!(s.a?s.a.live:s.wait>0))all=false;if(all)held=0}
   for(const s of stems.values())turn(s,d);
  },
  stop(s=2){
   if(over)return;over=true;for(const n of HANDS)globalThis.removeEventListener?.(n,push);out.gain.setTargetAtTime(0,ctx.currentTime,s/6);
   if(s>0&&ctx.state==='running')timer=setTimeout(end,s*1000);else end();
  },
  // Another mixer, because the old one has to go. It plays on.
  move(mixer){if(!over){out.disconnect();out.connect(mixer.music??mixer)}return this},
  // For tests and for the page with every sound: what is on right now.
  get playing(){return [...pool].filter(d=>d.stem).map(d=>({stem:d.stem.name,at:d.el.currentTime,of:d.el.duration,gain:d.gain.gain.value,live:d.live}))},
  get resting(){return resting},
 };
}
// Which scene a flight is in, h as `heard` in hearing.js. The scene that is on stays until another one is plainly stronger.
export function sceneOf(h,was=''){
 const d=h.deep||{},t=h.trip||{},on=(n,v,at)=>v>(was===n?at*.6:at);
 if(d.on)return d.dead||d.away?'end':on('disk',d.rho||0,.06)?'disk':'hole';
 if((t.warp||0)>.02)return 'sail';
 if(on('orbit',h.space,.7))return 'orbit';
 if(on('high',h.alt,9000))return 'high';
 if(on('canyon',h.rock,.55)&&h.agl<300)return 'canyon';
 if(on('fire',Math.max(h.lava,h.roar),.35))return 'fire';
 if(on('storm',h.storm,.5))return 'storm';
 return on('sea',h.sea,.5)?'sea':'valley';
}

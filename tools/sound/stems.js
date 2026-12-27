// The music in the studio. An audio element cannot play into a context that is rendered faster than it lasts, so here every stem lies in memory and
// an element of our own plays it by the clock of that context. music.js itself notices nothing.
import {makeMusic,sceneOf} from '/src/sound/music.js';
const NAMES=['breath','call','dark','floor','glass','home','metal','organ','strings','swell','thread','voices'],kept=new Map();
const all=()=>Promise.all(NAMES.map(async n=>{if(!kept.has(n))kept.set(n,await new OfflineAudioContext(2,1,24000).decodeAudioData(await (await fetch('/assets/sound/music/'+n+'.ogg')).arrayBuffer()))}));
class Stem{
 constructor(ctx){this.ctx=ctx;this.node=ctx.createGain();this.b=this.s=null;this.at=0;this.t=null;this.paused=true;this.playbackRate=this.defaultPlaybackRate=1}
 halt(){const v=this.currentTime;if(this.s){try{this.s.stop()}catch{}this.s.disconnect();this.s=null}this.at=v;this.t=null}
 go(){if(this.b&&!this.paused&&this.at<this.b.duration){const s=this.s=this.ctx.createBufferSource();s.buffer=this.b;s.playbackRate.value=this.playbackRate;s.connect(this.node);s.start(0,this.at);this.t=this.ctx.currentTime}}
 set src(n){this.halt();this.at=0;this.b=kept.get(n)||null;if(!this.b)return this.onerror?.();queueMicrotask(()=>this.onloadedmetadata?.())}
 get duration(){return this.b?.duration}get seekable(){return {length:+!!this.b}}get ended(){return !!this.b&&this.currentTime>=this.b.duration-.01}
 get currentTime(){return this.t===null?this.at:Math.min(this.b.duration,this.at+(this.ctx.currentTime-this.t)*this.playbackRate)}
 set currentTime(v){this.halt();this.at=v;this.go()}
 async play(){if(!this.paused&&this.t!==null)return;this.paused=false;this.go();queueMicrotask(()=>this.onplaying?.())}
 pause(){this.halt();this.paused=true;this.onpause?.()}
 removeAttribute(){this.halt();this.b=null;this.at=0}load(){}
}
// -> what createEngine takes as music and scene
export async function music(ctx,random){
 await all();const own=document.createElement.bind(document);document.createElement=(n,...a)=>n==='audio'?new Stem(ctx):own(n,...a);ctx.createMediaElementSource=e=>e.node;
 return {music:(c,m)=>makeMusic(c,m,{file:n=>n,chance:random}),scene:sceneOf};
}

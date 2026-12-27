// Single sounds. A set of ready chains for each group, so that a blow makes one node and not six. When there are too many the quietest one goes,
// in 15 ms. No take comes back within the next two, and none is ever played quite the same way twice.
import {amp,any,lim,tools} from './parts.js';
import {makeBed} from './beds.js';
const MOST={engine:8,environment:10,mechanical:12,interface:4},SPARE=3;
export function makeVoices(ctx,mixer,bank,rnd=Math.random){
 const {gain,filter,pan}=tools(ctx),pools={},gates={};let rub=null;
 for(const [k,n] of Object.entries(MOST)){pools[k]=Array.from({length:n+SPARE},()=>{const p=pan(0),g=gain(0,p),f=filter('lowpass',20000,.5,g),s=filter('highshelf',3000,.7,f,0),w=gain(0);p.connect(w);return {in:s,shelf:s,cut:f,gain:g,pan:p,wet:w,to:null,src:null,cue:'',lufs:-99,t0:0,t1:0}})}
 const loud=(v,t)=>v.src?v.lufs-(t<v.t0?0:24*(t-v.t0)/Math.max(.05,v.t1-v.t0)):-99;
 function end(v,t,fade=.015){if(!v.src)return;v.gain.gain.cancelScheduledValues(t);v.gain.gain.setTargetAtTime(0,t,fade/3);try{v.src.stop(t+fade)}catch{}v.src=null}
 // Floods (a hull that breaks up) pass three a second, and a louder one may still go by.
 function gate(name,lufs,each,t){const g=gates[name]??={t:-9,l:-99};const wait=each*(lufs>g.l+3?.3:1);if(t-g.t<wait)return false;g.t=t;g.l=lufs;return true}
 const V={
  tally:null, // for the workbench: hears of every sound that is played (cue, LUFS, seconds, when)
  // lufs; p: the way from a place {gain,cutoff,late,pan,rate} (places.js); pan, rate, cut, at (seconds from now), to: another way into the mixer, wet: share for the walls (dB),
  // len and fade: let it end early, best: begin so that the loudest of the recording comes after so many seconds, gate: seconds between two of them, group: another pool, take: this one and no other
  say(name,o={}){
   const c=bank.take(name,rnd,o.take);if(!c)return null;const d=c.cue.d,now=ctx.currentTime,w=o.p;
   // A level that is no number plays nothing: the browser would throw, and the rest of the event be lost with it.
   const lufs=lim((o.lufs??-30)+(w?20*Math.log10(Math.max(1e-6,w.gain)):0),-99,12);if(lufs<-68||o.gate&&!gate(o.gateOf||name,lufs,o.gate,now))return null;
   const bus=d.bus==='music'?'interface':d.bus,pool=pools[o.group||bus],due=lim((o.at||0)+(w?.late||0),0,60);
   let mine=0,n=0,least=null,own=null,free=null;for(const v of pool){if(!v.src){if(!free&&v.t1<now)free=v;continue}n++;const l=loud(v,now);if(!least||l<loud(least,now))least=v;if(v.cue===c.cue.name){mine++;if(!own||l<loud(own,now))own=v}}
   if(mine>=(d.max||3)){if(loud(own,now)>lufs)return null;end(own,now)}else if(n>=pool.length-SPARE){if(loud(least,now)>lufs)return null;end(least,now)}
   if(!free)return null;
   const v=free,cents=(d.cents??50)/1200,s=ctx.createBufferSource(),to=o.to||mixer[bus]||mixer.interface;let rate=2**any(-cents,cents,rnd)*(o.rate||1)*(w?.rate||1);
   // Nor at the pace it had the last time.
   const was=c.take.pace;if(was&&Math.abs(Math.log(rate/was))<.045)rate*=rnd()<.5?.95:1.05;
   // Whatever the numbers of a blow are, it goes forward and at a pace a recording can bear.
   rate=lim(rate,.25,4);c.take.pace=rate;
   // Some recordings swell up to their blow. It has to fall when the sound arrives: so they begin earlier, and what there is no time for is left out.
   const hit=w?(d.hit||0)/rate:0,skip=lim(hit-due,0,Math.max(0,(c.to-c.from)/rate-.3)),t=now+Math.max(0,due-hit),rise=o.rise||(skip>.03?Math.min(.25,.5*skip):0);
   if(v.to!==to){v.pan.disconnect();v.pan.connect(v.wet);v.pan.connect(to);v.to=to}
   const wet=o.wet??-99;if(wet!==v.w){v.w=wet;v.wet.disconnect();if(wet>-60){v.wet.gain.value=amp(wet);v.wet.connect(mixer.echo)}}
   s.buffer=c.buffer;s.playbackRate.value=rate;s.connect(v.in);const L=amp(lufs+(c.buffer.numberOfChannels<2?3:0)+any(-1,1,rnd)*(d.dB??1.5)-c.lufs),len=lim(Math.min((c.to-c.from)/rate-skip,o.len??99),.01,99),g=v.gain.gain;
   g.cancelScheduledValues(0);g.setValueAtTime(rise?0:L,t);if(rise)g.linearRampToValueAtTime(L,t+rise);if(o.len)g.setTargetAtTime(0,t+Math.max(rise,len-(o.fade||.1)),(o.fade||.1)/3);
   v.shelf.gain.value=any(-2,2,rnd);v.cut.frequency.cancelScheduledValues(0);v.cut.frequency.value=lim(Math.min(o.cut||20000,w?.cutoff||20000),60,20000);
   v.pan.pan.cancelScheduledValues(0);v.pan.pan.value=lim(o.pan??w?.pan??0,-1,1);if(o.pan2!=null)v.pan.pan.linearRampToValueAtTime(lim(o.pan2,-1,1),t+len);
   V.tally?.(c.cue.name,lufs,len,t);v.src=s;v.cue=c.cue.name;v.lufs=lufs;v.t0=t;v.t1=t+len+.02;let from=c.from+skip*rate;if(o.best!=null)from=lim(bank.top(c.take)-o.best*rate,c.from,Math.max(c.from,c.to-len*rate));s.start(t,from);s.stop(v.t1);s.onended=()=>{if(v.src===s)v.src=null;s.disconnect()};return v;
  },
  // Hull along rock: on while it lasts.
  scrape(on,lufs,p=0){const c=on||rub?bank.bed('scrape'):null;if(!c)return;if(on&&!rub)rub=makeBed(ctx,mixer.mechanical,c,{width:.35,rnd});if(rub)rub.set(on?lufs:-99,on?lim(amp(lufs+20)*9000,1200,14000):4000,1,.04)},
  end(v,fade){end(v,ctx.currentTime,fade)},
  stop(){for(const k in pools)for(const v of pools[k])end(v,ctx.currentTime,.03);rub?.stop();rub=null},
  get count(){let n=0;for(const k in pools)for(const v of pools[k])if(v.src)n++;return n},
 };
 return V;
}

// A sound that goes on without coming round. Two players, left and right, take pieces of 2 to 5 s at random places of the recording,
// let them flow into each other and stay away from where they have just been. So a mono file gives a wide bed, and there is no seam to hide.
// Water and wind run a few percent faster or slower in every piece, the hum of a hull one at most, so that not even the same second of a recording is the same twice.
// A short cue of the kind `loop` is a machine: it runs round and round, seamless, the second take or another place of the first on the other side.
import {toGain} from './curves.js';
import {bedsCode} from './beds.worklet.js';
import {knob,tools,worklet} from './parts.js';
const keepers=new WeakMap(),said=new Set();
// Once for every context, before the first bed. Without worklets the browser's own players do it.
export async function readyBeds(ctx){
 if(keepers.has(ctx)||!await worklet(ctx,'astra-bed',bedsCode)||keepers.has(ctx))return;
 keepers.set(ctx,{had:new Set(),node:new AudioWorkletNode(ctx,'astra-keep',{numberOfInputs:0,numberOfOutputs:1})});
}
// Recordings that are let go of.
export function forget(ctx,names){const k=keepers.get(ctx),n=k?names.filter(n=>k.had.delete(n)):[];if(n.length)k.node.port.postMessage({drop:n})}
export function makeBed(ctx,out,cue,{width,rnd=Math.random,trim=0,take}={}){
 const {gain,filter}=tools(ctx),d=cue.d,w=width??d.width??.8,end=gain(0),cut=filter('lowpass',20000,.5,end),plus=trim+(w>0?0:3);if(out)end.connect(out);
 const setG=knob(ctx,end.gain,.05),setF=knob(ctx,cut.frequency,.08,.02),play=(keepers.has(ctx)&&cue.good[0]?.x?numbers:players)(ctx,cut,cue,{width:w,rnd,take,turns:d.kind==='loop'&&!(d.seconds?.[0]>9),loose:d.kind!=='bed'?0:d.bus==='environment'?.05:.012});let still=9,rate=1,was=0;
 return {
  out:end,cue,
  // Once a frame. Below -70 LUFS nothing is made and nothing runs.
  set(lufs,cutoff=20000,r=1,tau){
   const t=ctx.currentTime,g=toGain(lufs+plus*(lufs>-70),d.lufs);
   if(g>0){if(still>1)play.go(t);still=0;play.on?.(t)}else if(still<=1&&(still+=t-was)>1)play.rest(t);
   was=t;setG(g,tau);setF(cutoff);if(Math.abs(r-rate)>.002*rate){rate=r;play.rate(r,t)}
  },
  get on(){return still<=1},
  stop(){setG(0,.02);play.end(ctx.currentTime+.1);setTimeout(()=>end.disconnect(),250)},
 };
}
// In the worklet. It gets every recording once and keeps it for all beds and flights of this context; what the bank gives away is gone from here.
function numbers(ctx,to,cue,{width,rnd,take,turns,loose}){
 const d=cue.d,k=keepers.get(ctx),node=new AudioWorkletNode(ctx,'astra-bed',{numberOfInputs:0,numberOfOutputs:1,outputChannelCount:[2],processorOptions:{name:cue.name,width,only:take,turns,loose,piece:d.piece||[2,5],cross:d.cross||1,pad:d.pad||0,seed:rnd()*2**31|0}}),go=node.parameters.get('go'),pace=node.parameters.get('rate');let n=0;
 if(!k.had.has(cue.name)){k.had.add(cue.name);const takes=cue.good.map(({x,rate})=>({x,rate}));k.node.port.postMessage({name:cue.name,takes},cue.gives?takes.flatMap(t=>t.x.map(x=>x.buffer)):[])}
 return {
  go(t){node.connect(to);go.setValueAtTime(++n,t)},rest(t){go.setValueAtTime(0,t);node.disconnect()},rate(r,t){pace.setTargetAtTime(r,t,.05)},
  // First it falls silent. Then it has to be asked once more, so that it can say it is over, or the browser keeps it for ever.
  end(t){go.setValueAtTime(0,t);setTimeout(()=>{node.disconnect();node.connect(ctx.destination);go.setValueAtTime(-1,ctx.currentTime);setTimeout(()=>node.disconnect(),250)},220)},
 };
}
const N=64,UP=Float32Array.from({length:N},(_,i)=>Math.sin(i/(N-1)*Math.PI/2)),DOWN=UP.slice().reverse(),AHEAD=.9;
function players(ctx,to,cue,{width:w,rnd,take,turns,loose}){
 const {gain,pan}=tools(ctx),d=cue.d,pad=(d.pad||0)/48000,P=(w>0?[-w,w]:[0]).map((p,i)=>({i,to:p?pan(p,to):to,next:0,last:[],on:[]}));let pace=1,fresh=true;
 function piece(p,t){
  const g=cue.good,q=g[take!=null?Math.min(take,g.length-1):turns?p.i%g.length:rnd()*g.length|0],b=q&&cue.buffer(q);if(!b){p.next=t+1;if(q&&!said.has(cue.name)){said.add(cue.name);console.warn('Nothing to go on with: '+cue.name)}return}
  const x=turns?0:fresh?.04:d.cross||1,s=ctx.createBufferSource(),e=gain(0,p.to),own=1+loose*(2*rnd()-1),fast=pace*own;s.buffer=b;s.playbackRate.value=fast;s.connect(e);
  if(turns){const L=b.duration-2*pad;s.loop=true;s.loopStart=pad;s.loopEnd=pad+L;e.gain.value=1;s.start(t,pad+rnd()*L);p.next=1e12}
  else{
   const last=d.cross||1,len=Math.max(.2,Math.min((d.piece?.[0]??2)+rnd()*((d.piece?.[1]??5)-(d.piece?.[0]??2)),(b.duration-.05)/fast-last-x)),room=b.duration-(len+last)*fast-.02;let a=0;
   for(let k=0;k<8;k++){a=Math.max(0,room)*rnd();if(!p.last.some(q=>Math.abs(q-a)<1))break}p.last.push(a);if(p.last.length>4)p.last.shift();
   e.gain.setValueCurveAtTime(UP,t,x);e.gain.setValueCurveAtTime(DOWN,t+len,last);s.start(t,a);s.stop(t+len+last+.01);p.next=t+len;
  }
  const o={s,own};p.on.push(o);s.onended=()=>{e.disconnect();const i=p.on.indexOf(o);if(i>=0)p.on.splice(i,1)};
 }
 const rest=t=>{for(const p of P){for(const {s} of p.on)try{s.stop(t+.05)}catch{}p.next=0}fresh=true};
 return {
  go(t){for(const p of P)p.next=t},on(t){for(const p of P)while(p.next<t+AHEAD)piece(p,Math.max(p.next,t));fresh=false},rest,end:rest,
  rate(r,t){pace=r;for(const p of P)for(const {s,own} of p.on)s.playbackRate.setTargetAtTime(r*own,t,.05)},
 };
}

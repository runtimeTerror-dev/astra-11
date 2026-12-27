// Small parts that every sound module needs. Nothing here or in what builds on it knows the page, so the studio
// (tools/sound) can play the same engine without one.
// What is no number becomes the least.
export const lim=(x,a,b)=>x>b?b:x>a?x:a,mix=(a,b,t)=>a+(b-a)*t,ramp=(a,b,x)=>{x=lim((x-a)/(b-a),0,1);return x*x*(3-2*x)},ease=(rate,dt)=>1-Math.exp(-rate*dt);
export const amp=dB=>10**(dB/20),FAST=340,TAU=2*Math.PI;
export const pick=(a,rnd)=>a[rnd()*a.length|0],any=(a,b,rnd)=>a+(b-a)*rnd();
export function tools(ctx){
 const gain=(v,to)=>{const n=ctx.createGain();n.gain.value=v;if(to)n.connect(to);return n};
 const filter=(type,f,q,to,g=0)=>{const n=ctx.createBiquadFilter();n.type=type;n.frequency.value=f;n.Q.value=q;n.gain.value=g;slow(n.frequency);slow(n.gain);if(to)n.connect(to);return n};
 const pan=(p,to)=>{const n=ctx.createStereoPanner();n.pan.value=p;slow(n.pan);if(to)n.connect(to);return n};
 return {gain,filter,pan};
}
// Once per 128 samples is often enough for what a hand or the weather moves, and a filter costs a third of what it does otherwise.
function slow(p){try{p.automationRate='k-rate'}catch{}}
// A control of the graph: sends only what can be heard. The last value it was given counts, not where it has got to.
export function knob(ctx,param,tau=.05,least=.006){
 let was=param.value;
 const set=(v,t=tau)=>{if(v-v!==0||Math.abs(v-was)<=least*Math.abs(was)+1e-6)return;was=v;param.setTargetAtTime(v,ctx.currentTime,t)};
 // At once, over what is still under way.
 set.now=(v,at=ctx.currentTime)=>{was=v;stopAt(param,at);param.setValueAtTime(v,at)};
 return set;
}
// Ends whatever moves a parameter and leaves it where it stands.
// By hand: behind cancelAndHoldAtTime Chrome begins a linear ramp at nought once a target or a plain value stood before it, and that was a click at every duck.
export function stopAt(param,t){const v=param.value;param.cancelScheduledValues(t);param.setValueAtTime(v,t)}
// Real machines are never still: three slow drifts of .25, 1.3 and 7 s, together 3.7 dB rms, and as loud as without them on average.
export function wander(rnd,size=1){
 const T=[.25,1.3,7],W=[1,1.8,3.1],y=[0,0,0],z=[0,0,0];for(let i=0;i<3;i++)y[i]=z[i]=(rnd()+rnd()-1)*1.4;
 return dt=>{let v=0;for(let i=0;i<3;i++){const a=Math.min(1,dt/T[i]);y[i]+=-y[i]*a+Math.sqrt(2*a)*(rnd()+rnd()+rnd()+rnd()-2)*1.73;z[i]+=(y[i]-z[i])*Math.min(1,3*dt/T[i]);v+=W[i]*z[i]}return lim(v*size-1.5*size*size,-11*size,7*size)};
}
// What stands still sinks by up to 4 dB within 15 s, and is back at once when its cause moves.
export function sinking(least=.02){
 let slow=null,k=0;return (x,dt)=>{slow=slow===null?x:slow+(x-slow)*(1-Math.exp(-dt/6));const moves=Math.abs(x-slow)>Math.max(least,.12*Math.abs(slow));k+=((moves?0:1)-k)*(1-Math.exp(-dt/(moves?.15:7)));return -4*k};
}
// A worklet is a function that is sent over as text, so it needs no file of its own.
const sent=new WeakMap();
export async function worklet(ctx,name,code){
 if(!ctx.audioWorklet||typeof AudioWorkletNode==='undefined')return false;
 let had=sent.get(ctx);if(!had)sent.set(ctx,had={});
 return had[name]??=(async()=>{const u=URL.createObjectURL(new Blob(['('+code+')()'],{type:'text/javascript'}));try{await ctx.audioWorklet.addModule(u);return true}catch(e){console.warn('No '+name+' in this browser:',e);return false}finally{URL.revokeObjectURL(u)}})();
}

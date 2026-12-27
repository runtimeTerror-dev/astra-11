// The walls round about, looked up in the real ground, one of twelve directions a frame. The six nearest within 400 m throw the sound back, each as
// late, as dull and from the side it really stands. Behind them the tail of a canyon or of a wide valley. Over open sea and in space there is nothing.
// What is heard of it is made in walls.worklet.js; here is where the walls stand.
import {amp,FAST,knob,lim,mix,ramp,tools,worklet} from './parts.js';
import {wallsCode} from './walls.worklet.js';
const WAYS=12,STEPS=[12,25,50,100,200,400,800],NONE=1e4;
export async function makeRooms(ctx,mixer,ground){
 const wall=new Float32Array(WAYS).fill(NONE),dir=Array.from({length:WAYS},(_,i)=>[Math.sin(i*Math.PI/6),Math.cos(i*Math.PI/6)]),here=await worklet(ctx,'astra-walls',wallsCode),say=new Float32Array(28);let turn=0,quiet=0,on=false;
 let node=null,spare=null;
 if(here){node=new AudioWorkletNode(ctx,'astra-walls',{numberOfInputs:2,numberOfOutputs:2,outputChannelCount:[2,2]});node.connect(mixer.environment,0);node.connect(mixer.group.mechanical,1);mixer.cabinSend.connect(node,0,1)}
 // Without worklets only the tail of a canyon is left.
 else{const {gain}=tools(ctx),R=ctx.sampleRate,b=ctx.createBuffer(2,1.4*R,R),c=ctx.createConvolver(),g=gain(0,c);for(let k=0;k<2;k++){const x=b.getChannelData(k);let y=0;for(let i=.03*R|0;i<x.length;i++){y+=(Math.random()*2-1-y)*mix(.6,.15,i/x.length);x[i]=y*Math.exp(-4.9*i/R)}}c.buffer=b;c.connect(mixer.environment);mixer.echo.connect(g);spare=knob(ctx,g.gain,.4)}
 const slaps=Array.from({length:6},()=>({way:-1,wait:0})),order=Array.from({length:WAYS},(_,i)=>i);
 return {
  wall,
  frame(S,dt){
   const p=S.craft?.p,R=S.ear?.axes?.[0],air=S.air??1;if(!ground||!p||!R)return;
   {const k=turn=(turn+1)%WAYS,[x,z]=dir[k];let d=NONE;if(S.agl<900)for(let i=0;i<STEPS.length;i++){const s=STEPS[i];if(ground(p[0]+x*s,p[2]+z*s)>p[1]+1+.04*s){d=i?mix(STEPS[i-1],s,.6):s*.8;break}}
    // Half way between two looks, so that a wall comes near evenly.
    wall[k]=d===NONE||wall[k]===NONE?d:wall[k]+(d-wall[k])*.5}
   let near=0,far=0;for(let k=0;k<WAYS;k++){if(wall[k]<150)near++;else if(wall[k]<NONE)far++}
   // One tail for the place. Near walls make it short and bright, far ones long, dark and late.
   const open=air>.05?1:0,c=amp(-5)*Math.sqrt(near/WAYS)*open,w=amp(-11)*Math.sqrt((far+.4*near)/WAYS)*open,t=Math.hypot(c,w),f=t?w*w/(t*t):0;say[24]=t;say[25]=1.4*(4.5/1.4)**Math.sqrt(f);say[26]=7000*(2400/7000)**f;say[27]=.03*10**f;
   if(spare)spare(t);
   order.sort((a,b)=>wall[a]-wall[b]);
   // Who is among the nearest six keeps his place.
   for(let i=0;i<6;i++){const s=slaps[i];if(s.way>=0&&(wall[s.way]>400||order.indexOf(s.way)>7)){s.way=-1;s.wait=.12}}
   for(let i=0;i<6;i++){const k=order[i];if(wall[k]>400||slaps.some(s=>s.way===k))continue;const s=slaps.find(s=>s.way<0&&s.wait<=0);if(!s)break;s.way=k;s.wait=.12}
   // Six walls close by together throw back no more than there was.
   let any=t>.002,sum=0;for(const s of slaps)if(s.way>=0)sum+=Math.min(1,14/wall[s.way])**2;const less=1/Math.sqrt(Math.max(1,sum));
   for(let i=0;i<6;i++){
    const s=slaps[i],o=4*i;if(s.wait>0)s.wait-=dt;if(s.way<0||s.wait>0){say[o+1]=0;continue}
    const d=wall[s.way],[x,z]=dir[s.way];say[o]=2*d/FAST;say[o+1]=amp(1)*less*Math.min(1,14/d)*ramp(400,280,d)*air;say[o+2]=lim(3800*(d/50)**-.7,150,9000);say[o+3]=lim(.9*(x*R[0]+z*R[2]),-1,1);if(say[o+1]>.001)any=true;
   }
   // Over the open sea and in space it hears nothing and does nothing.
   if(any)quiet=0;else quiet+=dt;if(node){if(quiet<5!==on){on=!on;if(on)mixer.echo.connect(node,0,0);else mixer.echo.disconnect(node,0,0)}if(on&&(turn&1))node.port.postMessage(say)}
  },
  stop(){if(node){node.port.postMessage('end');setTimeout(()=>node.disconnect(),120)}try{mixer.echo.disconnect()}catch{}try{mixer.cabinSend.disconnect()}catch{}},
 };
}

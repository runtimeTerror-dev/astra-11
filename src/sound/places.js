// What sounds at a place in the world. Distance is level, dullness and delay; rock in between takes the highs first; what comes nearer sounds higher.
//   way(p,size)  how a single sound at p reaches the ear: {gain, cutoff, late, pan, rate}
//   set(id,{cue,p,v,size,level})  something that goes on there. size: metres from which on it grows no louder, level: LUFS at that distance
// Eight at most, the three loudest through the shape of the ear.
import {amp,FAST,knob,lim,ramp,tools,wander} from './parts.js';
import {makeBed} from './beds.js';
const MOST=8,NEAR=3;
export function makePlaces(ctx,mixer,bank,ground,rnd=Math.random){
 const {gain}=tools(ctx),warm=ctx.createPanner(),all=new Map(),ear={p:[0,0,0],v:[0,0,0],axes:[[1,0,0],[0,1,0],[0,0,1]]};let turn=0,clock=0;
 // The shapes of the ear are loaded once, before anybody needs them: a panner that gets them in the middle of a flight is silent for a moment.
 warm.panningModel='HRTF';
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],dull=d=>lim(3800*(Math.max(1,d)/100)**-.7,90,20000);
 // How much of the line of sight lies under ground.
 function hidden(p){if(!ground)return 0;const e=ear.p,far=Math.hypot(p[0]-e[0],p[2]-e[2]);if(far>3e4||far<20)return 0;let b=0;for(let i=1;i<5;i++){const t=i/5,h=ground(e[0]+(p[0]-e[0])*t,e[2]+(p[2]-e[2])*t)-(e[1]+(p[1]+2-e[1])*t);b+=ramp(0,4+.02*far,h)}return Math.min(1,b*.7)}
 function way(p,size=5,o={}){
  const e=ear.p,x=p[0]-e[0],y=p[1]-e[1],z=p[2]-e[2],d=Math.hypot(x,y,z)||1,a=ear.axes,b=o.hidden??hidden(p),r=(x*a[0][0]+y*a[0][1]+z*a[0][2])/d;
  o.gain=size/Math.max(d,size)*amp(-9*b);o.cutoff=lim(dull(d)*(1-.75*b),70,20000);o.late=d/FAST;o.pan=r*lim(1.25*d/(d+size),0,.95);o.rate=1;o.d=d;return o;
 }
 function drop(id){const s=all.get(id);if(!s||s.gone)return;s.gone=clock}
 function make(id,o){
  const c=bank.bed(o.cue);if(!c)return null;const bed=makeBed(ctx,null,c,{width:.9,rnd}),point=gain(1),wide=gain(0,mixer.environment),n=ctx.createPanner();n.panningModel='equalpower';n.rolloffFactor=0;n.distanceModel='linear';
  bed.out.connect(point).connect(n);bed.out.connect(wide);n.connect(mixer.environment);
  return {id,cue:o.cue,bed,n,x:knob(ctx,n.positionX,.06,.01),y:knob(ctx,n.positionY,.06,.01),z:knob(ctx,n.positionZ,.06,.01),point:knob(ctx,point.gain,.2),wide:knob(ctx,wide.gain,.2),w:wander(rnd,.6),way:{},hidden:0,to:0,l:-99,gone:0,stop(){bed.stop();n.disconnect();wide.disconnect()}};
 }
 return {
  ear,way,
  set(id,o){
   const s=all.get(id);if(s&&s.cue===o.cue){s.o=o;s.seen=clock;s.gone=0;return}if(s)drop(id);
   if(all.size<MOST+4&&!all.has(id))all.set(id,{id,cue:o.cue,o,seen:clock,l:-99,way:{},hidden:0,to:0,gone:0,none:true});
  },
  drop,
  // The right recording has come: what stood in for it fades, and the next frame asks for the place anew.
  packed(){for(const s of [...all.values()])if(s.bed&&s.bed.cue.name!==s.cue&&bank.bed(s.cue)?.name===s.cue){all.delete(s.id);s.id+='~';s.gone=clock;all.set(s.id,s)}},
  frame(E,dt,say=wall=>wall){
   clock+=dt;turn++;if(E?.p){ear.p=E.p;ear.v=E.v||ear.v;ear.axes=E.axes||ear.axes}
   const L=[];for(const s of all.values()){if(clock-s.seen>.5)drop(s.id);if(s.gone&&clock-s.gone>1.2){s.stop?.();all.delete(s.id);continue}s.hidden+=(s.to-s.hidden)*(1-Math.exp(-dt/.15));s.way.hidden=s.hidden;way(s.o.p,s.o.size,s.way);s.l=s.gone?-99:s.o.level+20*Math.log10(s.way.gain)+(s.near?2:0);L.push(s)}
   if(!L.length)return;{const s=L[turn%L.length];s.to=hidden(s.o.p)}
   L.sort((a,b)=>b.l-a.l);
   for(let i=0;i<L.length;i++){
    const s=L[i],o=s.o,W=s.way;
    if(s.none){if(i>=MOST||s.l<-68)continue;const m=make(s.id,o);if(!m)continue;Object.assign(m,{o,seen:s.seen,way:W,hidden:s.hidden,to:s.to,l:s.l});all.set(s.id,m);L[i]=m;continue}
    // Something wide is all around. Its middle must not go through the ear as well, or the two ways, 6 ms apart, make it hollow.
    const k=lim(1.3*o.size/(W.d+o.size),0,.92),near=i<NEAR&&s.l>-52&&k<.12;if(near!==!!s.near){s.near=near;try{s.n.panningModel=near?'HRTF':'equalpower'}catch{}}
    const d=W.d,v=o.v||[0,0,0],e=ear.p,go=((v[0]-ear.v[0])*(o.p[0]-e[0])+(v[1]-ear.v[1])*(o.p[1]-e[1])+(v[2]-ear.v[2])*(o.p[2]-e[2]))/d,q=[(o.p[0]-e[0])/d,(o.p[1]-e[1])/d,(o.p[2]-e[2])/d];
    s.x(dot(q,ear.axes[0]));s.y(dot(q,ear.axes[1]));s.z(-dot(q,ear.axes[2]));s.point(Math.cos(k*Math.PI/2));s.wide(Math.sin(k*Math.PI/2));
    s.bed.set(i>=MOST||s.gone?-99:s.l-(s.near?2:0)+s.w(dt),W.cutoff,lim(FAST/(FAST+go),.5,2));
   }
  },
  stop(){for(const s of all.values())s.stop?.();all.clear()},
  get count(){let n=0;for(const s of all.values())if(s.bed?.on)n++;return n},
  get list(){return [...all.values()].map(s=>[s.id,s.cue,+s.l.toFixed(1),+(s.way.d||0).toFixed(0),+s.hidden.toFixed(2)])},
 };
}

// An engine that is ill, goes out or comes back: soot in its stream, tongues of flame out of the intake when it chokes, white fuel
// and then black smoke behind one that has died, and the cough of a burner that is let go.
import {along,smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {blow} from './blows.js';
import {engineGone} from './hurt.js';
import {spot} from './spots.js';
import {streams} from './streams.js';
import {drive} from '../fly/drive.js';
import {news} from '../fly/machine.js';
import {craft} from '../fly/state.js';
import {burst,source} from '../render/grains.js';
import {lamp} from '../render/lamps.js';

const SOOT=[.040,.036,.034],FUEL=[.80,.86,.93];
const out=[99,99,99,99],let_=[99,99,99,99],choke=[0,0,0,0]; // seconds since it went out, since its burner was let go; how hard it chokes
let S=null;export const ill={ask:null}; // tests let an engine choke with it, {i,force}
const quiet=()=>{out.fill(99);let_.fill(99);choke.fill(0);if(S)for(const s of [...S.soot,...S.fuel])s.rate=0};
function sources(){
 const four=(k,o)=>[0,1,2,3].map(()=>source(k,o));
 return {soot:four('smoke',{spread:.06,fast:[6,20],r:.20,jitter:1.3,size:[.24,.66],life:[.9,3.4],cover:.60,tint:SOOT,vary:.4}),
  fuel:four('mist',{spread:.08,fast:[8,20],r:.22,jitter:1,size:[.30,.70],life:[.5,1.3],cover:.085,tint:FUEL,vary:.05})};
}
add({name:'ill',order:-4,ready(){S??=sources()},reset(why){if(why!=='round')quiet()},free:quiet,
 tick(dt,q){
  if(!S)return;const D=drive,c=craft,air=Math.sqrt(Math.max(0,Math.min(1,c.rho??1))),v=c.v.map(x=>x*.80),Z=q.axes[2];
  if(ill.ask){news.push({type:'surge',...ill.ask});ill.ask=null}
  for(const e of news){
   const i=e.i;if(i===undefined)continue;const p=along(D.at[i],D.way[i],.3);
   if(e.type==='flameout')out[i]=0;
   if(e.type==='relight'||e.type==='ignite')out[i]=99;
   // Let go: a pop at the mouth and a wisp of soot.
   if(e.type==='burner'&&!e.on&&!c.down){
    let_[i]=0;streams.fire[i]=Math.max(streams.fire[i],.20);streams.age[i]=.12;
    burst('smoke',9,{p,v,way:D.way[i],spread:.10,fast:[6,20],r:.24,jitter:.8,size:[.18,.36],life:[.5,1.5],cover:.24,tint:SOOT,vary:.3});
   }
   if(e.type==='surge'){
    // The flame runs forward through the engine and out where the air comes in.
    const s=spot('intake',i);if(!s)continue;choke[i]=Math.max(choke[i],e.force);const P=[0,1,2].map(m=>q.p[m]+q.axes[0][m]*s.at[0]+q.axes[1][m]*s.at[1]+Z[m]*s.at[2]),n=e.force;
    burst('flame',30*n,{p:P,v:c.v,way:Z,spread:.20,fast:[5,22],jitter:1.5,r:.24,shape:'disk',axis:Z,size:[.07,.17],life:[.08,.26],heat:[.5,.95],cover:.6,tint:[.05,.04,.04]});
    burst('spark',22*n,{p:P,v:c.v,way:Z,spread:.45,fast:[6,32],r:.2,shape:'disk',axis:Z,size:[.003,.008],life:[.2,.8],heat:[.6,1]});
    burst('smoke',8*n,{p,v,way:D.way[i],spread:.12,fast:[8,30],r:.24,jitter:1,size:[.2,.42],life:[.6,1.8],cover:.4,tint:SOOT,vary:.3});
    streams.fire[i]=Math.max(streams.fire[i],.75*n);streams.age[i]=.04;blow(P,.22*n,{from:.3,lasts:.3});
   }
  }
  for(let i=0;i<4;i++){
   if(engineGone(i))out[i]=99; // where none is nothing smoulders; its wound burns by itself
   const o=out[i],p=along(D.at[i],D.way[i],.35),s=S.soot[i],f=S.fuel[i];out[i]+=dt;let_[i]+=dt;
   // Fuel that nobody burns is white. What still smoulders is black.
   const dead=D.lit[i]?0:smooth(.5,1.6,o)*Math.exp(-o/5)*(1-smooth(14,18,o)),k=D.sick[i];
   s.rate=(c.down?0:1)*air*(260*k*k*D.lit[i]+330*k*Math.min(1,D.over[i])+330*dead+70*Math.exp(-3.2*let_[i])*(let_[i]<2?1:0));f.rate=D.lit[i]||c.down?0:260*air*smooth(0,.08,o)*(1-smooth(.5,1.5,o));
   // An ill one burns in lumps: again and again a cloud of fuel catches only behind the mouth. And in a dead one something still flickers.
   if(!c.down&&air>.05&&Math.random()<dt*(D.lit[i]?(3+13*k)*k:5*dead*(o<4?1:0))){streams.fire[i]=Math.max(streams.fire[i],(D.lit[i]?.18+.55*k*Math.random():.10+.22*Math.random()));streams.age[i]=.03+.09*Math.random()}
   for(const g of [s,f]){g.p=p;g.v=v;g.way=D.way[i]}
   choke[i]*=Math.exp(-11*dt);const m=choke[i]>.03&&spot('intake',i);if(m){const a=m.at,P=[0,1,2].map(m=>q.p[m]+q.axes[0][m]*a[0]+q.axes[1][m]*a[1]+Z[m]*(a[2]+.5)),b=choke[i]*(.6+.8*Math.random());lamp(P,[34*b,15*b,4*b],.4,70)}
  }
 }});

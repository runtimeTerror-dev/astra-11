// What Double Boost does to a lake of melt. The streams and the air pressed under the craft blow the crust off it: along the track it lies bare and glows until
// it has frozen over again. How old the skin is at every place is kept by world/plates.glsl.js, which lets it heal by itself, so whoever turns back a minute
// later still finds the scar. Spatter goes up on both sides, and the bare melt lights the craft from below.
import {smooth} from '../base/maths.js';
import {level} from '../base/detail.js';
import {add} from '../base/systems.js';
import {drive} from '../fly/drive.js';
import {craft} from '../fly/state.js';
import {burst} from '../render/grains.js';
import {lamp} from '../render/lamps.js';
import {lava,lavaAt} from '../world/lava.js';

export const scald={on:true,bare:0};
const last=[0,0,0],here=[0,0,0],side=[0,0,0],lampAt=[0,0,0],lampTo=[0,0,0],owed={ember:0,drop:0};let running=false,first=0;
// A grain is a whole one. What is left over waits, so 40 and 165 pictures a second throw the same.
const whole=(k,n)=>{owed[k]+=n;const m=Math.floor(owed[k]);owed[k]-=m;return m};
const up={p:here,was:last,v:[0,0,0],way:side,spread:.34,jitter:.8,shape:'disk'};
function throwUp(dt,k,wide){
 const Z=[here[0]-last[0],here[2]-last[2]],l=Math.hypot(Z[0],Z[1])||1,x=Z[1]/l,z=-Z[0]/l,n=[.4,.7,1,1][level('lava')]*k*dt*.5;up.r=.6*wide;up.v[0]=6*Z[0]/l;up.v[2]=6*Z[1]/l;
 for(let i=-1;i<2;i+=2){
  side[0]=.50*x*i;side[1]=.86;side[2]=.50*z*i;
  burst('drop',whole('drop',1300*n),Object.assign(up,{spread:.42,fast:[4,34+22*k],size:[.012,.06],life:[1.4,3.4],heat:[.46,.78],tint:[.02,.017,.015]}));
  burst('ember',whole('ember',5200*n),Object.assign(up,{spread:.55,fast:[3,46+30*k],size:[.004,.020],life:[1.6,5.5],heat:[.58,.95]}));
 }
}
add({name:'scald',order:5,
 reset(why){if(why!=='round')running=false},
 tick(dt,q){
  const P=lava.plates,c=craft;if(!P)return;P.blown[1]=0;scald.bare*=Math.exp(-dt/.25);
  const over=.25*(drive.over[0]+drive.over[1]+drive.over[2]+drive.over[3]);
  if(!scald.on||over<.03||c.down||c.agl>70||!lava.awake||!(dt>0)){running=false;return}
  // It comes down under the tail, the farther back the higher the craft flies.
  const Z=q.axes[2],l=Math.hypot(Z[0],Z[2])||1,back=2+1.1*c.agl;here[0]=q.p[0]-Z[0]/l*back;here[2]=q.p[2]-Z[2]/l*back;
  const a=lavaAt(here[0],here[2]),k=over*(1-smooth(10,62,c.agl))*smooth(.2,.8,a.melt);here[1]=a.y+.1;
  if(!running){running=true;first=1;for(let i=0;i<3;i++)last[i]=here[i]}first*=Math.exp(-dt/.16);
  // Where it is lit the blow tears a wide hole.
  if(k>.02){
   const wide=(8+.36*c.agl)*(1+1.2*first);P.blast[0]=last[0];P.blast[1]=last[2];P.blast[2]=here[0];P.blast[3]=here[2];P.blown[0]=wide;P.blown[1]=Math.min(1,1.6*k);
   throwUp(dt,k*(1+first),wide);scald.bare+=(k-scald.bare)*Math.min(1,14*dt);
  }
  for(let i=0;i<3;i++)last[i]=here[i];
  if(scald.bare>.02){
   // The glowing road under it and behind it, as one long lamp.
   const s=scald.bare*scald.bare*(70+3*c.agl);for(let i=0;i<3;i++){lampAt[i]=here[i];lampTo[i]=here[i]-c.v[i]*.12*(i===1?0:1)}lampAt[1]+=1.2;lampTo[1]=lampAt[1];lamp(lampAt,[2.6*s,.58*s,.10*s],2.5,130,lampTo);
  }
 }});

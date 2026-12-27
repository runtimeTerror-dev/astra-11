// The glowing cloud in the flight. A worker works it out a little ahead (avalanche.js), and one array of what it says carries all the rest:
// the picture (heap.js), the wind and the heat in it, what it does to a craft, and where it is heard. One at a time.
import {mix,smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {lamp} from '../render/lamps.js';
import {craft,lost,view} from '../fly/state.js';
import {vapour,windAt} from '../sky/vapour.js';
import {ground,landing,solver} from './avalanche.js';
import {clearHeap,feedHeap,HALF,heap} from './heap.js';
import {CELL,heightIn} from './site.js';
import {winds} from './winds.js';

const AHEAD=2.5,WIDE=2*CELL;
// on: the one that runs. at(x,z): what is there, or null. mine: what the craft is in. near: the place of its foot that lies nearest.
export const current={on:null,crew:undefined,at:placeOf,start,stop,mine:{layer:0,smoke:0,u:0,v:0,heat:0,rho:0,ash:0},near:null};
// The worker is the solver's own text and a few lines round it.
const crewText=()=>`const core=(${solver})();let id=0,t=0;onmessage=e=>{const m=e.data;if(m.set){id=m.id;t=0;core.init(m.set)}if(m.id!==id)return;
while(t<m.till-1e-6){t+=${HALF};while(core.now()<t-1e-6)core.step(t-core.now());core.smoke(${HALF});core.swarm(${HALF});if(t<m.from)continue;const s=core.told();s.id=id;s.t=t;postMessage(s,[s.balls.buffer].concat(s.box?[s.d.buffer,s.e.buffer,s.veil.buffer,s.flow.buffer]:[]))}}`;
function hands(){
 const C=current;if(C.crew!==undefined)return C.crew;
 try{
  const url=URL.createObjectURL(new Blob([crewText()],{type:'text/javascript'})),w=new Worker(url);
  w.onmessage=e=>{const o=C.on;if(o&&e.data.id===o.id)o.states.push(e.data)};
  // Where no worker may run, the work is done here, a little in every frame.
  w.onerror=()=>{w.terminate();C.crew=null;if(C.on)C.on.states.length=0};
  C.crew=w;setTimeout(()=>URL.revokeObjectURL(url),20000);
 }catch{C.crew=null}
 return C.crew;
}
// Down the side that falls off most, and rather toward whoever watches.
function wayDown(site,p){
 const v=site.v,to=Math.atan2(p[0]-v.x,p[2]-v.z);let best=0,top=-1e9;
 for(let i=0;i<36;i++){const a=i*Math.PI/18,s=Math.sin(a),c=Math.cos(a);let sum=0;for(let k=1;k<=12;k++)sum+=Math.max(0,heightIn(site,v.x+s*(v.rim+k*480),v.z+c*(v.rim+k*480)));const q=150*Math.cos(a-to)-sum/12;if(q>top){top=q;best=i*10}}
 return best;
}
let count=0;
// o: the eruption, with its clock in o.t, o.site and its mouth o.p. falls: numbers for landing() of avalanche.js, one or several.
function start(o,falls={}){
 stop();const site=o.site,v=site.v,w=windAt([o.p[0],400,o.p[2]]),g={...site,x0:site.x0-CELL/2,z0:site.z0-CELL/2},from=falls.from??14;
 const src=[landing(g,{way:falls.way??wayDown(site,craft.p),spread:50,thick:130,dust:.025,speed:130,curtain:1,from,to:from+30,...falls})];
 const set={...ground(site),src,wind:[w[0],w[2]],mid:[v.x-g.x0,o.p[1],v.z-g.z0,v.rim],seed:o.id*31+7};
 clearHeap();current.on={o,id:++count,site,set,till:0,from,states:[],cur:null,solo:null,told:o.t>from,look:0};
}
function stop(){const C=current;if(!C.on)return;for(const e of hush)e.hush=0;hush.clear();C.on=null;C.near=null;quiet();clearHeap()}
const quiet=()=>{const m=current.mine;m.layer=m.smoke=m.u=m.v=m.heat=m.rho=m.ash=0;heap.falls=0};
function ask(C,t){
 // Every order asks for as much as is wanted by then, and leaves out what is over already.
 const till=(Math.floor(t/HALF)+1)*HALF+AHEAD;if(till<=C.till)return;
 const w=hands();if(!w)return;const m={id:C.id,till,from:Math.max(0,t-HALF)};if(!C.till)m.set=C.set;C.till=till;w.postMessage(m);
}
function labour(C,t){
 if(!C.solo){C.solo=solver();C.solo.init(C.set);C.done=0}const s=C.solo,a=performance.now();
 while(C.done<t+AHEAD&&performance.now()-a<3){
  if(s.now()<C.done+HALF-1e-6){s.step(C.done+HALF-s.now());continue}
  C.done+=HALF;s.smoke(HALF);s.swarm(HALF);if(C.done>=t-HALF){const q=s.told();q.t=C.done;C.states.push(q)}
 }
}
const there={smoke:0,u:0,v:0,thick:0,cover:0,heat:0,steam:0,dust:0};
// How high the smoke stands over the ground at a place, how fast it goes east and north, how thick the heavy layer under it is, how dense
// the smoke, how hot its foot, how much of it steam, the share of ash in the layer.
function placeOf(x,z){
 const C=current.on,s=C&&C.cur;if(!s||!s.box)return null;
 const [a,b,w,h]=s.box,u=(x-C.site.x0+CELL/2)/WIDE-.5-a,v=(z-C.site.z0+CELL/2)/WIDE-.5-b;if(!(u>=0&&v>=0&&u<w-1&&v<h-1))return null;
 const i=Math.floor(u),j=Math.floor(v),p=u-i,q=v-j,k=4*(j*w+i),n=k+4*w,k0=(1-p)*(1-q),k1=p*(1-q),k2=(1-p)*q,k3=p*q,D=s.d,E=s.e,o=there;
 const of=(A,c)=>A[k+c]*k0+A[k+4+c]*k1+A[n+c]*k2+A[n+4+c]*k3;
 o.smoke=of(D,0);o.u=of(D,1);o.v=of(D,2);o.thick=of(D,3);o.cover=of(E,0);o.heat=of(E,1);o.steam=of(E,2);o.dust=of(E,3);return o;
}
// The place of the layer that is nearest to p, with its speed: from there one hears it, and there it lights the ground.
function nearest(C,p){
 const s=C.cur;if(!s||!s.box||!s.wet)return null;const [a,b,w,h]=s.box,D=s.d,E=s.e;let best=1e18,at=-1;
 for(let j=0,k=0;j<h;j++)for(let i=0;i<w;i++,k+=4)if(D[k+3]>6){const x=C.site.x0+(a+i)*WIDE+CELL/2-p[0],z=C.site.z0+(b+j)*WIDE+CELL/2-p[2],d=(x*x+z*z)/(.3+E[k+1]);if(d<best){best=d;at=k}}
 if(at<0)return null;const i=at/4%w,j=Math.floor(at/4/w),x=C.site.x0+(a+i)*WIDE+CELL/2,z=C.site.z0+(b+j)*WIDE+CELL/2;
 return {p:[x,Math.max(0,heightIn(C.site,x,z))+20,z],v:[D[at+1],0,D[at+2]],thick:D[at+3],heat:E[at+1],far:Math.hypot(x-p[0],z-p[2])};
}
// What it is like at a place in the air: how much of the heavy layer and of the smoke over it.
function feel(C,p,m){
 const q=placeOf(p[0],p[2]);if(!q||q.smoke<4){quiet();return m}
 const h=p[1]-Math.max(0,heightIn(C.site,p[0],p[2])),deep=Math.max(q.thick*1.6,1);m.layer=q.thick>3?smooth(deep,deep*.55,h):0;m.smoke=Math.min(1,q.cover*1.3)*smooth(q.smoke*1.02,q.smoke*.8,h);
 m.u=q.u*mix(.55,1,m.layer);m.v=q.v*mix(.55,1,m.layer);m.heat=q.heat*Math.max(m.layer,.35*m.smoke);m.rho=m.layer*(.5+2400*q.dust)+1.3*m.smoke;m.ash=Math.max(m.layer,m.smoke);return m;
}
// A plume that stands behind the cloud must not be drawn over it, so somebody has to say which do. One that it has run over goes out.
const hush=new Set();
vapour.behind=(p,eye)=>{
 const s=current.on?.cur;if(!s?.box||heap.show<1)return false;let a=eye[0],b=eye[1],c=eye[2];const x=(p[0]-a)/24,y=(p[1]+60-b)/24,z=(p[2]-c)/24;
 for(let i=0;i<24;i++){a+=x;b+=y;c+=z;const q=placeOf(a,c);if(q&&q.cover>.35&&q.smoke>40&&b<q.smoke*.8+Math.max(0,heightIn(current.on.site,a,c)))return true}
 return false;
};
function smother(){
 for(const e of vapour.vents){const q=placeOf(e.p[0],e.p[2]);if(q&&q.thick>8&&q.cover>.5){e.hush=Math.min(1,(e.hush||0)+.5);hush.add(e)}else if(hush.has(e)&&!(q&&q.cover>.3)){e.hush=Math.max(0,e.hush-.03);if(!e.hush)hush.delete(e)}}
}
add({name:'current',order:-8,
 tick(dt){
  const C=current.on;if(!C)return;const t=C.o.t;if(t<0)return;
  ask(C,t);if(current.crew===null)labour(C,t);
  const q=C.states;while(q.length&&(!C.cur||C.cur.t<t-1e-6)){const s=q.shift();if(s.t<t-1e-6&&q.length)continue;C.cur=s;feedHeap(s)}
  const s=C.cur;if(!s)return;heap.turns[0]=Math.min(1,Math.max(0,(t-s.t+HALF)/HALF));
  if(!C.told&&t>=C.from){C.told=true;lost.push({type:'slide',p:[...C.o.p],size:.9})}
  if(t>C.from+60&&!s.live&&!(s.left>.02)){stop();return}
  feel(C,craft.p,current.mine);
  // Is the eye in it, or so close that the net over it would be cut open? Its neighbours are asked as well.
  const e=view.p,h=e[1]-Math.max(0,heightIn(C.site,e[0],e[2]));heap.inside=0;for(let i=0;i<9;i++){const q=placeOf(e[0]+(i%3-1)*150,e[2]+((i/3|0)-1)*150);if(q&&q.smoke>1&&h<q.smoke*1.7+160)heap.inside=1}
  heap.falls=46*smooth(C.from-9,C.from-5,t)*(1-smooth(C.set.src[0].to-5,C.set.src[0].to,t));
  C.look-=dt;if(C.look<=0){C.look=.2;current.near=nearest(C,craft.p);smother()}
  const n=current.near;if(n){const g=n.heat*n.heat;for(let i=0;i<3;i++)n.p[i]+=n.v[i]*dt;if(g>.02)lamp(n.p,[2.2e4*g,3e3*g,360*g],70,1300)}
 },
 // The gas goes a hundred metres a second and is full of ash: it takes the craft along, and nothing in it is steady.
 force(c,dt,out){
  const m=current.mine;if(!current.on||m.rho<.02)return;
  const t=current.on.o.t,x=m.u-c.v[0],z=m.v-c.v[2],y=9*m.layer+6*m.smoke-c.v[1]*.5,l=Math.hypot(x,y,z),k=Math.min(48,.00125*m.rho*l*l)/Math.max(l,1),r=26*m.layer+7*m.smoke;
  winds.push[0]+=x*k;winds.push[1]+=y*k;winds.push[2]+=z*k;
  out.a[0]+=r*.6*Math.sin(t*7.3+1);out.a[1]+=r*(.75*Math.sin(t*5.1)+.5*Math.sin(t*11.7+2));out.a[2]+=r*.6*Math.sin(t*6.1+4);
  out.turn[0]+=r*.62*Math.sin(t*8.3);out.turn[1]+=r*.4*Math.sin(t*5.9+1);out.turn[2]+=r*1.1*Math.sin(t*6.7+3);
 },
 load(out){
  const m=current.mine;if(!current.on||m.rho<.02)return;
  const v=Math.hypot(m.u-craft.v[0],craft.v[1],m.v-craft.v[2])/150,q=Math.min(3,m.rho*v*v*.12);
  out.push+=.5*q;out.heat+=.22*m.heat*(m.layer+.25*m.smoke);out.light+=.02*m.heat*(m.layer+.2*m.smoke); // it glows dully, and that goes through the shield
  out.rough=Math.max(out.rough,.95*m.layer+.4*m.smoke);
 },
 hear(h){
  const n=current.near;if(!current.on||!n)return;
  h.near.push({id:'current',cue:'cloud_run',p:n.p,v:n.v,size:Math.min(1,n.thick/90),level:Math.min(1,Math.hypot(n.v[0],n.v[2])/70)});
 },
 free(){const C=current;stop();if(C.crew)C.crew.terminate();C.crew=undefined}});

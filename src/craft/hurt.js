// What the hole does to the craft. Every one of craftKit.pieces has a skin that the gas heats and
// eats, a core that carries the load, and a seat that works loose. Wind, field, light and tides
// act on each of them by where it sits, how it faces them and what stands in front of it. What
// carries more than it can bends, rattles and tears off, and all that hangs on it goes along.
// Only loads are asked for here, no places and no clocks, but for the one place where the known
// laws end (read).
//
// Two clocks. What brings energy in (shield, heat, coating, field, engines) runs on the craft's own
// time, dt*abyss.slow. What gives way (seats, metal, cracks, wrecks) runs on the player's time, at a
// rate that follows from load over strength. The whole way from the horizon to the end takes half
// a second of own time and is shown over twenty. A seat fails within milliseconds, here within one
// or two seconds, and what has parted drifts away faster than true slow motion would show. Which
// load breaks what, and in which order, does not depend on that. All of it goes in forty steps a
// second whatever the frame rate; what is seen to move (wrecks, shaking, metal that flows) goes with
// every frame.
//
// The pressure of standing in the gas and that of boosting against it lie fifty times apart. Seats
// feel its root: the one has to leave a mark, the other has to be survived for a moment.
import {along,cross3,dot3,ease,mix,smooth,unit} from '../base/maths.js';
import {clamp,PI} from '../page/observatory.js';
import {each} from '../base/systems.js';
import {craftKit} from './craft.js';
import {feel,hurt,mouths,shape} from './state.js';
import {crash,nose} from '../fly/sim.js';
import {craft,lost,view} from '../fly/state.js';
import {trip} from '../fly/trip.js';
import {FORCE,fromDisk,inDisk} from '../hole/abyss.js';
import {kerr} from '../hole/kerr.js';
import {abyss} from '../hole/state.js';

const H=1/40,COLD=290,MOST=150,LARGE=120,GLOW=2900,TAU=2*PI;
// Kelvin at which half its strength is gone, seconds until heat is through, radians it gives before it
// goes, 1 skin flat on the hull or 2 a surface that stands free or 0 a body, its share in the coating,
// how much more than others of its hold it bears.
const KIND={
 keel:[1400,18,0,0,0,1],frame:[1300,8,.10,0,0,1],plate:[1150,6,.42,1,1,1],cowl:[1190,6.5,.34,1,1,1],door:[1130,5.5,.8,1,1,1],vane:[1300,9,.45,2,1,1],fin:[1260,8,.38,2,1,1],flap:[1200,6,.8,2,1,1],
 nozzle:[1900,9,.28,0,0,1],engine:[1550,17,.03,0,0,1],glass:[1180,7,0,1,.4,1.7],lamp:[1100,3,.7,0,0,1],aerial:[1100,2.2,1.1,2,0,1],cabin:[1000,14,.1,0,0,1],pipe:[1150,3.5,.8,0,0,1.2],
};
// One number after the other, the same at every frame rate.
let seed=7;
const rnd=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296},about=x=>x*(2*rnd()-1);
const turnQ=(q,v)=>{const [x,y,z,w]=q,a=2*(y*v[2]-z*v[1]),b=2*(z*v[0]-x*v[2]),c=2*(x*v[1]-y*v[0]);return [v[0]+w*a+y*c-z*b,v[1]+w*b+z*a-x*c,v[2]+w*c+x*b-y*a]};
const asQ=([X,Y,Z])=>{ // the turn that carries x, y, z into these three
 const t=X[0]+Y[1]+Z[2],q=t>0?[Y[2]-Z[1],Z[0]-X[2],X[1]-Y[0],1+t]:X[0]>Y[1]&&X[0]>Z[2]?[1+X[0]-Y[1]-Z[2],Y[0]+X[1],Z[0]+X[2],Y[2]-Z[1]]:Y[1]>Z[2]?[Y[0]+X[1],1+Y[1]-X[0]-Z[2],Z[1]+Y[2],Z[0]-X[2]]:[Z[0]+X[2],Z[1]+Y[2],1+Z[2]-X[0]-Y[1],X[1]-Y[0]],l=Math.hypot(...q);
 return q.map(x=>x/l);
};
const act=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
const out_=(X,v)=>[0,1,2].map(i=>X[0][i]*v[0]+X[1][i]*v[1]+X[2][i]*v[2]);
const bearing=()=>nose(craft.yaw,craft.pitch,craft.roll).map(v=>inDisk(v,craft.p[0],craft.p[2]));
const len=v=>Math.sqrt(v[0]*v[0]+v[1]*v[1]+v[2]*v[2]);
// A piece where the wings have taken it, {at, out}. All else here counts from the craft with its wings open. And a direction
// in the craft's axes as that piece sees it, for its bends are kept in its own.
const here=q=>craftKit.posed?.[q.i]||q,own_=(q,v)=>craftKit.back?craftKit.back(q.i,v):v;
const soft=(T,hot)=>{const a=T/hot,b=a*a*a;return 1/(1+b*b*b)};

// --- The craft as the model sees it, made once for a list of pieces ------------
let K=null;
function fit(list){
 const n=list.length,root=Math.max(0,list.findIndex(p=>p.kind==='keel')),kids=list.map(()=>[]),order=n?[root]:[];
 // What hangs on nothing, or on itself, sits on the keel.
 const up=list.map((p,i)=>i===root?-1:p.parent>=0&&p.parent<n&&p.parent!==i?p.parent:root);
 for(let i=0;i<n;i++){let j=i,k=0;while(j!==root&&k++<=n)j=up[j];if(j!==root)up[i]=root}
 up.forEach((p,i)=>{if(p>=0)kids[p].push(i)});for(let k=0;k<order.length;k++)order.push(...kids[order[k]]);
 const it=list.map((p,i)=>{
  const [hot,soak,flex,way,coat,tough]=KIND[p.kind]||KIND.plate,at=p.at||[0,0,0],half=(p.size||[.2,.2,.2]).map(x=>Math.max(.01,x)),out=unit(p.out&&len(p.out)>.1?p.out:[0,1,0]),mass=Math.max(.3,p.mass||5),area=Math.max(.01,p.area||.1);
  const o=up[i]<0?at:list[up[i]].at||at,seat=p.seat||at.map((x,k)=>clamp(o[k],x-half[k],x+half[k]));
  // Heavy pieces take longer to heat through than thin ones.
  return {i,up:up[i],kind:p.kind,system:p.system,name:p.name,at,half,out,seat,mass,area,aid:area,hot,soak:soak*clamp(Math.pow(mass/area/(way?24:60),.35),.6,1.8),flex,way,skin:area*coat,hold:Math.pow(p.hold>0?p.hold:1,1.4)*tough,
   face:[half[1]*half[2],half[0]*half[2],half[0]*half[1]].map(x=>4*x),far:Math.hypot(at[0],at[1]*1.2,at[2]),A:0,M:0,mid:[0,0,0],arm:0,near:[],skins:[],
   core:COLD,slack:1,melt:hot,luck:1,seen:1,bare:1,lit:1,edge:0,cos:0,proj:0,take:0,grab:0,open:1,used:0,veil:0,front:0,fill:0,box:null,x:0,f:new Float64Array(12)};
 });
 for(const q of it)q.wind=q.way?q.area:.5*Math.max(...q.face);
 for(let k=n-1;k>=0;k--){const q=it[order[k]];q.A+=q.wind;q.M+=q.mass;q.mid=along(q.mid,q.at,q.mass);if(q.up>=0){const o=it[q.up];o.A+=q.A;o.M+=q.M;o.mid=along(o.mid,q.mid,1)}}
 for(const q of it){q.mid=q.mid.map(x=>x/q.M);q.arm=len(along(q.mid,q.seat,-1))+.35*Math.sqrt(q.area)}
 // Who touches whom: for heat, for shocks, and for the edge that a lost neighbour leaves open.
 const pairs=[];
 for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
  const a=it[i],b=it[j];if(![0,1,2].every(k=>Math.abs(a.at[k]-b.at[k])<a.half[k]+b.half[k]+.10))continue;
  a.near.push(j);b.near.push(i);pairs.push({a,b,g:.026*Math.min(a.mass,b.mass)});
  for(const [x,y] of [[a,b],[b,a]])if(!x.way&&x.kind!=='nozzle'&&x.kind!=='lamp'&&y.way===1)x.skins.push(y);
 }
 const of=f=>it.filter(f),sum=(l,f)=>l.reduce((a,q)=>a+f(q),0)||1;
 const drives=[0,1,2,3].map(i=>{
  const all=of(q=>q.system==='engine'+i),core=all.filter(q=>q.kind==='engine').sort((a,b)=>b.mass-a.mass)[0]||null,cowls=all.filter(q=>q.kind==='cowl'),shell=cowls.length?cowls:all.filter(q=>q.kind==='plate');
  return {core,shell,fans:all.filter(q=>q.kind==='engine'&&q!==core),mouth:[...shell].sort((a,b)=>b.at[2]-a.at[2])[0]||core,noz:all.filter(q=>q.kind==='nozzle')};
 });
 // What holds it up counts for a fifth of its grip on the air, whatever the plates measure.
 const steer=of(q=>q.system==='steer'||q.system==='lift'||q.way===2&&q.kind!=='aerial'),lifts=q=>q.system==='lift',one=.25*sum(steer.filter(q=>!lifts(q)),q=>q.area)/sum(steer.filter(lifts),q=>q.area);for(const q of steer)if(lifts(q))q.aid*=one;
 const lo=[0,1,2].map(k=>Math.min(...it.map(q=>q.at[k]-q.half[k]))),hi=[0,1,2].map(k=>Math.max(...it.map(q=>q.at[k]+q.half[k])));
 return {list,n,root:it[root],it,order:order.map(i=>it[i]),kids,pairs,drives,ribs:of(q=>q.kind==='frame'),lo,hi,mid:lo.map((x,k)=>(x+hi[k])/2),cell:(len(along(hi,lo,-1))+.6)/GRID,
  steer,veil:of(q=>q.system==='shield'),cool:of(q=>q.system==='cool'),pane:of(q=>q.kind==='glass'),tub:of(q=>q.kind==='cabin').sort((a,b)=>b.mass-a.mass)[0]||null,sense:of(q=>q.system==='sense'||q.kind==='cabin'),outer:of(q=>q.way||q.kind==='lamp'||q.kind==='nozzle'),
  coat:sum(it,q=>q.skin),bend:sum(it,q=>q.wind*q.far),heavy:sum(it,q=>q.mass*q.far)};
}
// Engine i is no part of the craft any more: with it its mouth is gone, and nothing burns there.
export const engineGone=i=>{const k=K?.drives[i];return !!k?.core&&!hurt.parts[k.core.i].on};
// How much of a group is still on, by area.
const share=l=>{let a=0,b=0;for(const q of l){b+=q.area;if(hurt.parts[q.i].on)a+=q.area}return b?a/b:1};

// --- Loads -----------------------------------------------------------------------
// Pressure, heat of the wind, light, field, turbulence, slow motion, use of the drives, pull; the wind; the tide in g per metre; the pole of the disk.
const RAM=0,KIN=1,LITE=2,FIELD=3,TURB=4,SLOW=5,USED=6,PULL=7,WIND=8,TIDE=11,AXIS=20,COUNT=23;
const was=new Float64Array(COUNT),now_=new Float64Array(COUNT),J=new Float64Array(COUNT);
const sane=(x,most)=>x>0?Math.min(x,most):0;
// The harder the gas of the disk comes, the farther ahead of the craft its shock stands, and the more of it goes round the hull. Without this whoever flew at the hole with
// boost through the middle of the disk lost every engine half way, at r 2.2, while the slow got in: a wall for the fast. Seen and felt is all of it, as the skin glows by it.
const ROUND=1,onHull=x=>abyss.on?x/(1+x/ROUND):x;
// What the planet does to it, told by whoever does it, in the stage load. push, heat and light in the units of RAM, KIN and
// LITE (dense gas of the disk pushes with .24 and heats with .12, a dive against it with 12 and 4), rough 0 to 1, wind the way
// it blows in the craft's axes. hits: {at, v: how it comes, both in the craft's axes, mass, heat, size}, struck once each.
const more_={push:0,heat:0,light:0,rough:0,wind:[0,0,0],hits:[]};
function others(n,on,dt){
 const m=more_;m.push=m.heat=m.light=m.rough=0;m.wind.fill(0);m.hits.length=0;each('load',m,dt);
 if(m.push||m.heat||m.light){n[RAM]+=sane(m.push,200);n[KIN]+=sane(m.heat,200);n[LITE]+=sane(m.light,9);n[TURB]=Math.max(n[TURB],sane(m.rough,1.2));if(!on)for(let k=0;k<3;k++)n[WIND+k]=isFinite(m.wind[k])?m.wind[k]:0}
 for(const h of m.hits)knock(h);
}
function read(dt){
 const A=abyss,on=A.on&&!trip.on,g=A.gas,L=A.load,n=now_;was.set(n);
 // At the inner horizon the known laws end. All that fell in later arrives there at once, and the tides
 // grow without bound: whoever comes that far in one piece is drawn out then.
 past=on&&A.r<=kerr.end?past+dt:0;const more=Math.exp(Math.min(8,past/.5));
 const light=on?.1*sane(g.rho,9)*sane(g.heat,1):0;
 n[RAM]=on?sane(L.ram,200):0;n[KIN]=on?Math.max(0,sane(L.burn,200)-light):0;n[FIELD]=on?sane(L.field,20):0;
 // The light of the disk alone warms the hull, but does not make it glow.
 n[LITE]=light+(on&&g.glow?Math.min(.006,.004*sane(Math.max(...g.glow),9)):0);
 // Strands and gaps on the way ahead: how much the density changes there against its mean.
 let rough=on?sane(g.rough,1):0;
 if(on&&g.ahead&&g.ahead.length){let a=0,b=0;for(const x of g.ahead){a+=x;b+=x*x}const m=a/g.ahead.length;if(m>1e-4)rough=Math.min(1.2,.6*rough+.7*Math.sqrt(Math.max(0,b/g.ahead.length-m*m))/(m+.05))}
 n[TURB]=rough;n[SLOW]=on?sane(A.slow,1):1;n[USED]=on?sane(A.used,1.6)*(A.power>.02?1:0):sane(craft.thrust,1);n[PULL]=on?sane(A.pull,1e5)*more:0;
 for(let k=0;k<3;k++){n[WIND+k]=on&&isFinite(A.wind.v[k])?A.wind.v[k]:0;n[AXIS+k]=on&&A.axes?A.axes[k][2]:0}
 for(let i=0;i<9;i++){const t=on&&A.tide?A.tide[i/3|0][i%3]/9.81*more:0;n[TIDE+i]=isFinite(t)?t:0}
 others(n,on,dt);
}
// What stands in the wind and what stands behind something else: the pieces are laid onto a grid
// across the wind, the foremost first, and each sees what those well ahead of it leave open.
const GRID=46,grid=new Float32Array(GRID*GRID),from=[0,0,-1];let stale=true,seenAt=0;
// Lays a piece onto the grid by its fill, or without one says how much of it is still free.
const over=(q,fill)=>{const b=q.box,x0=b[0],x1=b[1],y0=b[2],y1=b[3];let s=0,n=1e-9;for(let y=y0|0;y<y1;y++){const h=(y+1<y1?y+1:y1)-(y>y0?y:y0),r=y*GRID;for(let x=x0|0;x<x1;x++){const w=((x+1<x1?x+1:x1)-(x>x0?x:x0))*h;if(fill)grid[r+x]=1-(1-grid[r+x])*(1-w*fill);else{s+=w*(1-grid[r+x]);n+=w}}}return s/n};
function expose(d){
 const P=hurt.parts,CELL=K.cell,M=K.mid,u=unit(cross3(Math.abs(d[1])<.9?[0,1,0]:[1,0,0],d)),v=cross3(d,u),lay=[],size=(a,h)=>Math.abs(a[0])*h[0]+Math.abs(a[1])*h[1]+Math.abs(a[2])*h[2];
 stale=false;seenAt=0;torn.fill(0);from[0]=d[0];from[1]=d[1];from[2]=d[2];
 for(const q of K.it){
  const h=q.half,o=here(q);q.cos=-dot3(o.out,d);q.proj=q.way?q.area*(.1+.9*Math.abs(q.cos)):.75*size(d,q.face);
  // What is gone no longer balances the rest.
  if(!P[q.i].on){const c=-(q.way===1?.12:.7)*q.proj,a=o.at;torn[0]+=c*(a[1]*d[2]-a[2]*d[1]);torn[1]+=c*(a[2]*d[0]-a[0]*d[2]);torn[2]+=c*(a[0]*d[1]-a[1]*d[0]);continue}
  const at=[o.at[0]-M[0],o.at[1]-M[1],o.at[2]-M[2]],hu=.92*size(u,h)+.01,hv=.92*size(v,h)+.01,U=dot3(at,u)/CELL+GRID/2,V=dot3(at,v)/CELL+GRID/2;
  q.front=dot3(at,d)-size(d,h);q.fill=Math.min(1,q.proj/(4*hu*hv));
  q.box=[clamp(U-hu/CELL,0,GRID-.01),clamp(U+hu/CELL,.01,GRID),clamp(V-hv/CELL,0,GRID-.01),clamp(V+hv/CELL,.01,GRID)];lay.push(q);
 }
 lay.sort((a,b)=>a.front-b.front);grid.fill(0);let j=0;
 for(const q of lay){
  while(lay[j].front<q.front-.45){const o=lay[j++];over(o,o.fill)}
  q.open=over(q,0);
 }
 for(const q of lay){
  let e=q.open;const c=q.cos,b=Math.abs(c);
  if(q.way===1)e*=mix(.07,1,smooth(-.45,.10,c)); // skin on the side away from it
  if(q.skins.length){let s=0,a=0,b=0;for(const o of q.skins){b+=o.area;if(P[o.i].on){a+=o.area;s+=o.area*Math.max(0,o.cos)}}e*=1-Math.min(.97,s/(.6*q.proj+.02));q.lit=1-.88*a/b}
  q.seen=mix(.05,1,e);
  // A neighbour gone on the windward side leaves an edge for the gas to get under.
  q.edge=0;if(q.way===1){for(const k of q.near){const o=K.it[k];if(o.way===1&&!P[k].on)q.edge+=.6*Math.max(0,-dot3(unit(along(here(o).at,here(q).at,-1)),d))}q.edge=Math.min(1,q.edge)}
  // Its share of the wind's heat and the area on which it pushes. Hot gas creeps along the sides too.
  q.take=q.way===1?.60+.40*Math.pow(Math.max(0,c),.8)+.3*q.edge:q.way===2?.60+.30*b:.55;
  q.grab=q.way===1?q.area*((c>0?.5+c*(1.2-c):.45)+1.3*q.edge):q.way===2?q.area*(.32+.95*b):q.proj*.8;
 }
}

// --- State that nobody else reads -------------------------------------------------
let debt=0,down=false,cell=0,lull=0,coilAt=0,ram0=0,burnt=false,shorts=0,cracks=0,through=0,ended=false,spark=0,crawl=0,vib=0,gap=0,rest=0,mend=-1,calm=true,swell=0,coat=0,worn=0,most=0,counted=-1,beat=0,past=0,flow=0;
const drive=[0,1,2,3].map(()=>({surge:0,wear:0,out:false,gone:false,dip:0,quiet:0})),torn=[0,0,0],left={cool:1,wires:1,pane:1,veil:1,open:[0,0,0,0],noz:[1,1,1,1]};
const strength=(q,p)=>q.hold*q.luck*soft(q.core,q.melt)*(1-.40*p.burn*p.burn)*(1-.55*p.loose);
const stretched=()=>{const s=hurt.strain;return Math.abs(s[0]-1)+Math.abs(s[4]-1)+Math.abs(s[8]-1)+Math.abs(s[1])+Math.abs(s[2])+Math.abs(s[5])>.002};
// What a seat feels: the force of all that hangs on it, and how hard that turns about it. f holds force and moment about the craft's middle, from o on.
const atSeat=(f,o,s,arm)=>{const x=f[o],y=f[o+1],z=f[o+2],a=f[o+3]-s[1]*z+s[2]*y,b=f[o+4]-s[2]*x+s[0]*z,c=f[o+5]-s[0]*y+s[1]*x;return Math.sqrt(x*x+y*y+z*z+(a*a+b*b+c*c)/(arm*arm))};

function step(h){
 const P=hurt.parts,own=h*J[SLOW],ram=onHull(J[RAM]),kin=onHull(J[KIN]),hits=kin>0?J[KIN]/kin:1,under=Math.pow(hits,-.25),lite=J[LITE],field=J[FIELD],pull=J[PULL],used=J[USED];
 const wind=[J[WIND],J[WIND+1],J[WIND+2]],speed=len(wind),d=speed>1e-4?wind.map(x=>x/speed):from,blow=ram>1e-5,pulls=pull>.3;
 if((seenAt+=h)>.15&&(blow||lite>.001)&&(stale||dot3(d,from)<.9976))expose(d);
 // Shield. It lives on the drives and spends itself against the field and the heat, most of all where the
 // field changes fast. Once down it stays down until it has gathered enough in thin gas.
 const press=Math.sqrt(ram),coil=field/(1+.8*field),swift=4*Math.abs(coil-coilAt),drain=(.50*coil+.50*kin+.1*lite+2.3*swift*swift/(swift+.3))*own,feed=.042*own*(.25+.75*abyss.power)*hurt.electric*left.veil;coilAt+=(coil-coilAt)*ease(4,own);
 if(!down){
  if(drain>feed)hurt.shield-=drain-feed;else if(hurt.shield<1)hurt.shield=Math.min(1,hurt.shield+1.4*(feed-drain));
  if(hurt.shield<=0){hurt.shield=0;down=true;cell=lull=0;lost.push({type:'shield',up:false});ring(JERK,[about(.004),about(.004),about(.008)],[0,0,-.02])}
 }else if(!through){
  lull=field<.09?lull+own:0;cell=clamp(cell+(lull>2.5&&abyss.power>.15&&hurt.electric>.12?1.4*feed:-drain),0,1);
  if(cell>.25){down=false;hurt.shield=cell;lost.push({type:'shield',up:true})}
 }
 // The bubble shrinks as it weakens: what stands out furthest is bare first.
 const reach=hurt.shield>0?1.9+5.8*hurt.shield:0;
 // Heat. The skin follows the flux at once and radiates with the fourth power, the core follows the
 // skin slowly. The coating chars, is carried off by the wind, and splits when it is heated too fast.
 ram0+=(ram-ram0)*ease(2.6,h);
 const sudden=1+.7*clamp((ram-ram0)/(ram+.05),0,1),gain=8500*own,firm=(.97-.6*(sudden-1))*smooth(0,.5,hurt.shield),quick=ease(9,h);let hottest=COLD,all=1e-9;coat=most=0;
 for(const q of K.it){
  const p=P[q.i];if(!p.on)continue;
  q.veil=reach?firm*smooth(reach+.7,reach-.7,q.far):0;q.bare+=(q.seen-q.bare)*quick;coat+=q.skin*(1-p.burn);all+=q.skin;if(p.loose*1e3>most)most=p.loose*1e3;
  const flux=kin*q.bare*(1-q.veil)*q.take,glow=lite*q.lit,f=flux*hits+glow,T=p.heat;
  if(f<1e-6&&T<COLD+.5&&q.core<COLD+.5)continue;
  const x=T/GLOW,x3=x*x*x,rise=(gain*(f+1e-4-x3*x)-(T-q.core)*.35*own)/(1+4*gain*x3/GLOW+.35*own);
  if(q.skin&&T>450&&rise*under>300*own)p.burn+=.0010*(rise*under-300*own)*Math.max(0,.65-p.burn);
  p.heat=clamp(T+rise,COLD,4000);q.core+=(COLD+(p.heat-COLD)*under-q.core)*own/(q.soak*q.slack*(1.2-.4*p.burn)+own);
  // Charring by temperature, but no faster than the flux can carry it off.
  if(p.heat*under>900){const a=p.heat*under/1560,b=a*a,c=b*b*a,char=c*c/26,carry=1.1*flux+.45*glow+.004;p.burn=Math.min(1,p.burn+own*char*carry/(char+carry)*(1-.45*p.burn)*(q.way&&q.kind!=='aerial'?1:.35))}
  if(p.heat>hottest)hottest=p.heat;if(q.core-COLD>most)most=q.core-COLD;
 }
 most=Math.max(most,hottest-COLD);if(all>.03*K.coat)worn=1-coat/all;
 if((beat^=1)&&hottest>COLD+30)for(const e of K.pairs)if(P[e.a.i].on&&P[e.b.i].on){const f=e.g*own*(e.b.core-e.a.core);e.a.core+=f/e.a.mass;e.b.core-=f/e.b.mass}
 // Loads, from the outermost pieces inward. Each seat carries its own piece and all that hangs on it.
 vib=vib>.002?vib*Math.exp(-2.2*h):0;
 let bend=0,drawn=0;const long=pulls&&stretched(),S9=hurt.strain,turb=J[TURB],lag=ease(3,h),T0=J[TIDE],T1=J[TIDE+1],T2=J[TIDE+2],T3=J[TIDE+3],T4=J[TIDE+4],T5=J[TIDE+5],T6=J[TIDE+6],T7=J[TIDE+7],T8=J[TIDE+8];
 const works=blow||pulls||vib||used>.05;
 if(works){
  for(const q of K.it)q.f.fill(0);
  for(let k=K.n-1;k>=0;k--){
   const q=K.order[k],p=P[q.i],f=q.f;if(!p.on)continue;
   const a=long?act(S9,q.at):q.at;
   if(blow){
    // A load that comes all at once counts double.
    let w=q.grab*q.bare*(1-q.veil)*press*(1+turb*(.45+1.7*p.loose)*(q.way===2?1.3:1));const more=w-q.used;q.used+=more*lag;if(more>0)w*=1+more/(w+.02*q.grab);
    f[0]+=d[0]*w;f[1]+=d[1]*w;f[2]+=d[2]*w;f[3]+=w*(a[1]*d[2]-a[2]*d[1]);f[4]+=w*(a[2]*d[0]-a[0]*d[2]);f[5]+=w*(a[0]*d[1]-a[1]*d[0]);bend+=w*q.far;
   }
   if(pulls){
    const m=q.mass,x=m*(T0*a[0]+T1*a[1]+T2*a[2]),y=m*(T3*a[0]+T4*a[1]+T5*a[2]),z=m*(T6*a[0]+T7*a[1]+T8*a[2]);
    f[6]+=x;f[7]+=y;f[8]+=z;f[9]+=a[1]*z-a[2]*y;f[10]+=a[2]*x-a[0]*z;f[11]+=a[0]*y-a[1]*x;drawn+=m*q.far;
   }
   if(q.up<0)continue;
   const s=long?act(S9,q.seat):q.seat;
   let x=0;if(blow)x+=atSeat(f,0,s,q.arm)/(4.7*q.A);if(pulls)x+=atSeat(f,6,s,q.arm)/((q.M>2.5*q.mass?7:16)*q.M);if(q.kind==='engine')x+=.10*used;
   const least=1/Math.max(1e-4,strength(q,p));q.x=x*least;x=(x+.04*vib*(.3+p.loose))*least;
   const o=K.it[q.up].f;for(let j=0;j<12;j++)o[j]+=f[j];
   // Metal gives before it goes: a skin lifts its edge into the wind, what stands free bends down it.
   if(x>.4&&q.flex&&blow){
    const want=q.flex*smooth(.4,1.5,x)*(.7+.6*p.loose),l=len(p.bend);
    if(want>l){const n=q.out,e=own_(q,d),r=q.way===2?cross3(along(q.mid,q.seat,-1),e):cross3(n,along(e,n,-dot3(e,n))),z=len(r);if(z>1e-4)p.bend=along(p.bend,r,(want-l)*ease(2.2,h)/z)}
   }
   // Below a tenth of what it holds a cold seat lasts for ever. Metal near its limit creeps under any load.
   const creep=q.core>.8*q.melt?.08*x*smooth(.8,1.25,q.core/q.melt):0;
   if(x>.1||creep){const r=Math.max(0,x-.1)/.9;p.loose=Math.min(1,p.loose+Math.min(6,r*r*r/1.5+creep)*h)}
  }
 }
 frameStep(h,own,bend,drawn);
 // One at a time, for a craft comes apart, it does not vanish. Of the seats that have let go the one that
 // carries the most is first, and after each large part it is a while until the next. Where nothing pulls,
 // a piece hangs on by its last thread.
 flutter(h);
 gap-=h;rest-=h;
 if(gap<=0){let w=null;for(const q of K.it)if(P[q.i].loose>=1&&P[q.i].on&&q.up>=0&&(works&&q.x>.06||through||q.struck)&&(rest<=0||q.M<LARGE)&&(!w||q.M>w.M))w=q;if(w){tear(w,pull>1&&ram<.02);gap=.04;if(w.M>=LARGE)rest=.8*Math.min(1,Math.sqrt(w.M/1300))}}
 if(!ended)driveStep(h,own);
}
// The frame carries the sum. A crack grows in it as slack grows in a seat, every loss tears at it, and
// where the tides pull harder than it holds the metal flows.
function frameStep(h,own,bend,drawn){
 const P=hurt.parts,q=K.root,p=P[q.i],pull=J[PULL];
 let ribs=0;for(const o of K.ribs)if(P[o.i].on)ribs+=soft(o.core,o.melt);
 // What is cracked half through holds a good deal less than half.
 const whole=1-.68*Math.min(1,p.loose),S=Math.max(.001,soft(q.core,q.melt)*(1-.40*p.burn*p.burn)*whole*whole*(K.ribs.length?mix(.12,1,ribs/K.ribs.length):1));
 let x=(bend/K.bend/3.2+.04*J[USED]+.03*vib)/S;flow=0;
 if(pull>.3){
  // The pull finds every crack: it draws at the whole length at once.
  const weak=Math.max(.02,Math.pow(S,1.7));x+=pull/54*Math.pow(drawn/K.heavy,.7)/weak;
  const over=pull/(15*weak)-1;
  if(over>0){flow=Math.min(.32,.042*Math.pow(over,.8));for(const o of K.it){const p=P[o.i];if(p.on&&o.up>=0)p.loose=Math.min(1,p.loose+flow*h*(o.kind==='glass'?14:8)/(o.hold*o.luck))}}
 }
 if(x>.1){const r=(x-.1)/.9;p.loose+=Math.min(.4,r*r*r*r/2.4)*h}
 // Once all drives are out nothing cools it any more, and the heat of the gas eats through the spine.
 if(!hurt.engines.some(e=>e>0))p.loose+=.35*own*(J[KIN]+J[LITE]);
 p.loose=Math.min(1,p.loose);q.x=x;hurt.frame=through?0:1-p.loose;
 for(const at of [.75,.5,.25])if(hurt.frame<at&&cracks<4-4*at){cracks=4-4*at;lost.push({type:'crack',at:[about(.3),.1,about(1.7)]});ring(BEAM,[about(.010),about(.010),about(.012)],[about(.02),-.03,0]);vib=Math.min(1.5,vib+.4)}
 if(hurt.frame<=0&&planetside()){keepsTogether();return}
 if(hurt.frame<=0&&!through){through=1e-3;hurt.shield=0;down=true;lost.push({type:'crack',at:[0,0,0]});ring(BEAM,[about(.03),about(.03),about(.04)],[0,-.08,0]);vib=1.5}
 // Broken: what is left parts in a few large pieces.
 if(through&&!ended){
  through+=h;let n=0;const quick=pull>3&&J[RAM]<.02?.28:.55;
  for(const i of K.kids[q.i]){const p=P[i];if(p.on){n++;p.loose=Math.min(1,p.loose+h*quick*(.4+1.6*((i*.618)%1)))}}
  if(!n||through>9)finish();
 }
 if(past>3.9&&!ended)finish();
}
// How far it has been drawn out goes on with every frame, for it is seen to move.
function draw(dt){
 const n=now_,k=flow*dt*12/Math.max(.3,n[PULL]),F=hurt.strain,G=F.map((f,i)=>{const r=TIDE+(i/3|0)*3,c=i%3;return f+k*(n[r]*F[c]+n[r+1]*F[3+c]+n[r+2]*F[6+c])});
 if(Math.max(...G.map(Math.abs))<3.6)hurt.strain=G;else flow=0;
}
// What is left then is a wreck like the others.
function finish(){
 const X=bearing(),set=[];for(const q of K.order)if(hurt.parts[q.i].on){hurt.parts[q.i].on=false;set.push(q.i)}
 if(set.length){const b=body(set,K.root,[...hurt.strain]);b.p=out_(X,act(b.strain,b.mid));b.last=true;b.w=[about(.25),about(.25),about(.25)];b.q=asQ(X);enlist(b);hurt.lost+=set.length}
 ended=true;hurt.dead=true;hurt.whole=hurt.frame=hurt.shield=hurt.skin=coat=0;hurt.engines=[0,0,0,0];hurt.electric=hurt.volts=hurt.cabin=0;abyss.power=abyss.grip=0;abyss.twist=[0,0,0];lost.push({type:'end',by:J[RAM]>.02?'gas':'tide'});
}

// --- Drives, current, cabin --------------------------------------------------------
// Which way the craft turns when engine i gives nothing, about right, up and nose: its place from the middle of all four, for
// the others push on.
const lever=i=>{const a=mouths.at,m=(a[0][1]+a[1][1]+a[2][1]+a[3][1])/4;return [m-a[i][1],a[i][0],0]};
const jerk=(i,f)=>[lever(i)[0]*f+about(f/4),lever(i)[1]*f,about(f*.6)];
function driveStep(h,own){
 const P=hurt.parts,E=hurt.engines,ram=onHull(J[RAM]),field=J[FIELD],used=J[USED],bareField=field*(1-.92*clamp(hurt.shield*3,0,1));
 if(counted!==hurt.lost){counted=hurt.lost;left.cool=share(K.cool);left.wires=share(K.sense);left.pane=share(K.pane);left.veil=share(K.veil);K.drives.forEach((k,i)=>{left.open[i]=1-share(k.shell);left.noz[i]=share(k.noz)})}
 let power=0,all=0;const ahead=.35+.65*Math.max(0,-J[WIND+2])/(Math.hypot(J[WIND],J[WIND+1],J[WIND+2])+1e-6);
 K.drives.forEach((k,i)=>{
  const D=drive[i];if(!k.core)return;all++;
  // Without its fan it does not run either.
  if(!D.gone&&(!P[k.core.i].on||k.fans.some(q=>!P[q.i].on))){D.gone=true;if(!D.out){D.out=true;lost.push({type:'engineOut',i});ring(COUGH,jerk(i,.012),[0,0,-.06])}}
  if(!P[k.core.i].on){E[i]=0;return}
  const T=k.core.core,hot=smooth(900,1650,T),open=left.open[i],m=P[k.mouth.i].on?k.mouth:k.core,gulp=Math.pow(ram*Math.max(.45,m.bare)*(1-m.veil)*ahead*(1+.8*open),.6);
  if(!D.out){
   k.core.core+=own*30*used*(1-left.cool);
   D.surge=Math.max(Math.min(0,D.surge),D.surge+own*(gulp+.75*hot+.15*bareField-.30));D.wear+=own*(.042*gulp+.05*hot);
   if(D.surge>1){D.surge=-1.1*rnd();D.dip=1;D.wear+=.035+.05*rnd()+.06*hot;lost.push({type:'cough',i});ring(COUGH,jerk(i,.006),[0,0,-.035]);hurt.volts=Math.min(hurt.volts,.75);vib=Math.min(1.5,vib+.15)}
   if(D.wear>=1){D.out=true;D.quiet=0;lost.push({type:'engineOut',i});ring(COUGH,jerk(i,.012),[0,0,-.06])}
  }else if(!D.gone&&ram<.004&&field<.06&&T<1250&&hurt.electric>.1&&!through){
   // In clean space it may be started once more, but it is not what it was.
   D.quiet+=own;if(D.quiet>4+1.2*i){D.out=false;D.wear=.60+.12*rnd();D.dip=1;D.surge=0;lost.push({type:'engineOn',i});ring(COUGH,jerk(i,-.004),[0,0,.025])}
  }else D.quiet=0;
  D.dip=D.dip>.002?D.dip*Math.exp(-3*h):0;
  const to=D.out?0:(1-.72*Math.pow(D.wear,1.4))*Math.sqrt(left.noz[i])*(1-.3*open)*(1-.85*D.dip);E[i]+=(to-E[i])*ease(D.out?5:10,h);if(Math.abs(to-E[i])<1e-4)E[i]=to;
  power+=E[i];
 });
 power=all?power/all:1;
 // Current. The craft cuts through the field, and what that drives jumps between points far apart.
 // By chance: often two or three in a row, then none for a while.
 spark+=own*3*Math.max(0,Math.min(2.4,bareField)-.12);if(spark>1){spark=.8+.8*Math.log(1-.97*rnd());arc(bareField)}
 // While the shield stands it holds the field off, but charge crawls over it, and now and then something small jumps.
 if(hurt.shield>0&&field>.03){crawl+=own*.75*Math.sqrt(Math.min(1.2,field));if(crawl>1){crawl=.7*rnd();arc(.12+.12*Math.min(1,field))}}
 const wires=mix(.35,1,left.wires);if(hurt.electric>wires)hurt.electric=Math.max(wires,hurt.electric-.12*own);
 for(const at of [.7,.45,.2])if(hurt.electric<at&&shorts<(at>.6?1:at>.3?2:3)){shorts++;hurt.volts=0;hurt.electric=Math.max(0,hurt.electric-.05);lost.push({type:'short'});ring(JERK,[about(.004),about(.004),about(.006)],[0,0,0])}
 const rest=hurt.electric>=1?1:mix(.45,1,hurt.electric);hurt.volts+=(rest-hurt.volts)*ease(hurt.volts<rest?4.5:9,h);if(Math.abs(hurt.volts-rest)<1e-3)hurt.volts=rest;
 const air=mix(.15,1,left.pane)*(1-smooth(420,950,K.tub?K.tub.core:COLD));if(hurt.cabin>air)hurt.cabin+=(air-hurt.cabin)*ease(1.3,h);
 // What that leaves for flying.
 let a=0,b=0;for(const q of K.steer){const p=P[q.i];b+=q.aid;if(p.on)a+=q.aid*(1-Math.min(.8,.9*len(p.bend)))*(1-.4*p.loose)}
 const vanes=hurt.wings=b?a/b:1,sick=1-hurt.electric,low=Math.max(0,1-hurt.volts-.55*sick);
 abyss.power=through?0:power*(1-.25*sick)*(1-.35*low);
 abyss.grip=through?0:mix(.10,1,.62*vanes+.38*power)*(1-.55*sick)*(1-.4*low);
 // Uneven thrust turns it, and so does the wind on a hull that has lost or bent something on one side.
 const M=[0,0,0];
 if(ram>1e-4){const d=from;for(let k=0;k<3;k++)M[k]=torn[k];for(const q of K.steer){const p=P[q.i],c=p.on&&q.way===2?.8*len(p.bend)*q.area:0;if(c){const a=q.at;M[0]+=c*(a[1]*d[2]-a[2]*d[1]);M[1]+=c*(a[2]*d[0]-a[0]*d[2]);M[2]+=c*(a[0]*d[1]-a[1]*d[0])}}}
 // Right wing down, nose up and nose to the right count as positive: a turn about up, against right, against the nose.
 // Every gust takes hold of what is uneven, and vanes that are gone or bent no longer steady it: it swings, each way in its own time.
 const g=.26*ram/(1+.35*ram),sway=feel.gust*Math.min(1,.9*(1-vanes)+.35*len(M)*ram/(1+ram)),
  to=[g*M[1]+.55*sway*chance(71,clock*.9),-g*M[0]+.34*sway*chance(72,clock*1.1),-g*M[2]+1.0*sway*chance(73,clock*.7)];
 // The thrust that is missing on one side: its place times how much of it.
 for(let i=0;i<4;i++){const a=lever(i),m=.20*(1-E[i])*Math.min(1.1,used);to[0]+=a[1]*m;to[1]-=a[0]*m;to[2]+=.12*a[1]*m}
 limp(to);
 // Near the hole a hand can hold against it as long as an engine runs: hard, but it can. What turned faster than the craft can be steered took the nose off the hole for good, and
 // the engines that were left pushed it out again. Only what has no engine tumbles.
 const held=abyss.on?mix(1.1,.75*.92*mix(.3,1,abyss.grip),smooth(.02,.08,abyss.power)):1.1;
 for(let k=0;k<3;k++){const w=clamp(to[k],k<2?-held:-1.1,k<2?held:1.1);abyss.twist[k]+=(w-abyss.twist[k])*ease(3.5,h);if(Math.abs(abyss.twist[k])<1e-5&&!w)abyss.twist[k]=0}
 hurt.whole=through?0:clamp(Math.min(hurt.frame,power,(abyss.grip-.10)/.90),0,1);
}
function arc(force){
 const P=hurt.parts,d=from,b=[J[AXIS],J[AXIS+1],J[AXIS+2]],e=unit(along(cross3(d,len(b)>.1?b:[0,1,0]),[about(1),about(1),about(1)],.55));let lo=null,hi=null,x0=1e9,x1=-1e9;
 for(let k=0;k<6;k++){const q=K.outer[rnd()*K.outer.length|0];if(!q||!P[q.i].on)continue;const x=dot3(here(q).at,e);if(x<x0){x0=x;lo=q}if(x>x1){x1=x;hi=q}}
 if(!lo||!hi||lo===hi||x1-x0<1.2)return;
 const f=clamp(force*(.35+.5*rnd()),.08,1);
 for(const q of [lo,hi]){const p=P[q.i];p.heat=Math.min(3600,p.heat+500*f);p.loose=Math.min(.98,p.loose+.03*f/q.hold);p.burn=Math.min(1,p.burn+.05*f)}
 hurt.electric=Math.max(0,hurt.electric-.016*Math.pow(f,.7)*(lo.system==='sense'||hi.system==='sense'?2:1));hurt.volts=Math.min(hurt.volts,1-.55*f);
 lost.push({type:'arc',from:lo.i,to:hi.i,force:f});ring(JERK,[about(.007*f),about(.007*f),about(.012*f)],[about(.012*f),about(.012*f),0]);
}

// --- Wrecks ------------------------------------------------------------------------
// A seat lets go: the piece and all that hangs on it fly on as one body.
function tear(q,tide){
 q.struck=false;
 const P=hurt.parts,set=[],take=i=>{const p=P[i];if(!p.on)return;p.on=false;set.push(i);K.kids[i].forEach(take)};take(q.i);if(!set.length)return;
 const X=bearing(),d=from,ram=J[RAM],b=body(set,q,stretched()?[...hurt.strain]:null),light=b.light,at=b.strain?act(b.strain,b.mid):b.mid,n=here(q).out;
 // Where it touched the ground with that, it touches it no more.
 shape.touch.forEach((t,k)=>{if(!shape.gone[k]&&set.some(i=>{const o=K.it[i],c=here(o).at;return [0,1,2].every(k=>Math.abs(t[k]-c[k])<o.half[k]+.12)}))shape.gone[k]=true});
 let v,w;
 if(tide){const s=unit(abyss.stretch||[0,0,1]),side=dot3(at,s)<0?-1:1;v=along(s.map(x=>x*side*(.5+1.1*rnd())),n,.2+.8*rnd());w=[about(1),about(1),about(1)].map(x=>x*(.25+1.1*Math.sqrt(light)))}
 else{v=along(n.map(x=>x*(1+2.6*rnd())*Math.sqrt(light)),d,(1+2.5*rnd())*Math.sqrt(light)*Math.min(1.6,Math.pow(ram,.3)));w=along([about(1),about(1),about(1)],unit(cross3(n,d)),1.3).map(x=>x*(.3+5*Math.pow(light,.8)))}
 // On a journey the drives hold no longer what is not part of the craft: it falls behind at once, with the speed it had and burning, and in
 // the jump it is gone with the next picture.
 if(trip.on)v=along(v,[0,0,1],-BEHIND);
 if(takes&&!abyss.on){b.v=v;b.w=w;b.state=keep(set);takes(planet(b))}
 else{b.p=out_(X,at);b.v=out_(X,v);b.w=out_(X,w);b.q=asQ(X);enlist(b)}
 // The jolt goes through what is left: neighbours lose hold, the frame cracks a little further.
 const heavy=clamp(Math.sqrt(b.mass/1300),.05,1);stale=true;hurt.lost+=set.length;vib=Math.min(1.5,vib+.12+.8*heavy);
 for(const i of set)for(const k of K.it[i].near){const p=P[k],o=K.it[k];if(p.on&&o.up>=0)p.loose=Math.min(.995,p.loose+(.015+.05*heavy)/o.hold)}
 const keel=P[K.root.i];keel.loose=Math.min(1,keel.loose+(.0024+.085*heavy*heavy)/(1+.6*through));
 const a=unit(cross3(at,along(v.map(x=>-x),d,-1))),f=.35*heavy+.12;ring(BEAM,a.map(x=>x*.045*f),unit(v).map(x=>-x*.10*f));
 lost.push({type:tide?'tear':'break',part:q.i,body:P[q.i].body,name:q.name,system:q.system,at:[...at],force:clamp(.12+.88*heavy,0,1)});
}
function body(set,q,S){
 const lo=[9,9,9],hi=[-9,-9,-9];let m=0,a=0,h=0,mid=[0,0,0],n=[0,0,0];
 for(const i of set){const o=K.it[i],c=here(o);m+=o.mass;a+=o.wind;mid=along(mid,c.at,o.mass);n=along(n,c.out,o.way?o.area:.2*o.area);h+=hurt.parts[i].heat*o.mass;for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],c.at[k]-o.half[k]);hi[k]=Math.max(hi[k],c.at[k]+o.half[k])}}
 const box=hi.map((x,k)=>x-lo[k]),k=box.indexOf(Math.max(...box));
 return {parts:set,p:[0,0,0],v:[0,0,0],q:[0,0,0,1],w:[0,0,0],age:0,heat:h/m,mid:mid.map(x=>x/m),mass:m,area:a,fade:1,strain:S,
  light:Math.pow(clamp(a/m/.042,.02,1.4),.7),n:len(n)>1e-3?unit(n):[...here(q).out],long:[0,1,2].map(i=>i===k?1:0),slim:clamp(1-(box[0]+box[1]+box[2]-box[k])/2/box[k],0,1),size:len(box)/2,box,off:[about(1),about(1),about(1)].map(x=>x*.35),hit:false,gone:false,root:q.i,due:.5+rnd(),look:.08,cook:0,ash:0};
}
// The list stays short. When it is full, the wreck that shows least makes room: one the lens does not see, or the smallest in the picture.
function enlist(b){
 const B=hurt.bodies;let n=0;for(const o of B)if(!o.gone&&!o.leaves)n++;
 if(n>=MOST){
  let k=null,least=1e9;const e=craft.p.map((x,i)=>x-view.p[i]),z=view.axes[2];
  for(const o of B)if(!o.gone&&!o.leaves&&!o.last){const q=along(e,fromDisk(o.p,craft.p[0],craft.p[2]),1),l=len(q)||1,s=o.size/l*(dot3(q,z)>.4*l?1:.01);if(s<least){least=s;k=o}}
  k.leaves=true;if(least<5e-4)k.gone=true;
 }
 B.push(b);for(const i of b.parts)hurt.parts[i].body=B.length-1;
}
function fly(dt){
 const B=hurt.bodies;if(!B.length)return;
 const A=abyss,X=bearing(),n=now_,ram=n[RAM],pull=n[PULL],w0=[n[WIND],n[WIND+1],n[WIND+2]],speed=len(w0),d=speed>1e-4?out_(X,w0.map(x=>x/speed)):[0,0,0];
 // So that each can be followed for a second or two: a plate goes at about 15 m/s² where the gas hits
 // hard, an engine at a fifth of that. The tide parts them by a factor e in one to three seconds.
 const blow=ram>1e-4?Math.min(30,15*Math.pow(ram/1.8,.42)):0,k=pull>1.5?clamp(.5*Math.pow(pull/15,.35),.2,1.25):0,D=new Float64Array(9);
 if(k)for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let a=0;a<3;a++)for(let b=0;b<3;b++)D[3*i+j]+=X[a][i]*n[TIDE+3*a+b]*X[b][j]*k*k*12/pull;
 const drift=A.on&&!A.free?out_(X,A.push.map(x=>-7*x/FORCE)):[0,0,0],steps=Math.max(1,Math.ceil(dt/.017)),h=dt/steps,damp=Math.exp(-(.12+1.3*k)*h);
 for(const b of B){
  if(b.gone)continue;b.age+=dt;const {p,v,w,q}=b,most=11*Math.min(1,b.light+.12);
  for(let s=0;s<steps;s++){
   let ax=drift[0],ay=drift[1],az=drift[2],tx=0,ty=0,tz=0;
   if(blow){
    // Pushed down the wind, aside by the way it lies in it, and turned, for it never sits quite even.
    const m=turnQ(q,b.n),c=dot3(m,d),f=blow*b.light*(.3+.7*smooth(.3,3.5,len(v)*b.age)),l=f*.45*c,e=f*(.45+.55*Math.abs(c))-l*c,o=turnQ(q,b.off),g=blow*.55*Math.min(1,b.light*1.3);
    ax+=d[0]*e+m[0]*l;ay+=d[1]*e+m[1]*l;az+=d[2]*e+m[2]*l;tx=(o[1]*d[2]-o[2]*d[1])*g;ty=(o[2]*d[0]-o[0]*d[2])*g;tz=(o[0]*d[1]-o[1]*d[0])*g;
   }
   if(k){
    ax+=D[0]*p[0]+D[1]*p[1]+D[2]*p[2];ay+=D[3]*p[0]+D[4]*p[1]+D[5]*p[2];az+=D[6]*p[0]+D[7]*p[1]+D[8]*p[2];
    const L=turnQ(q,b.long),T=act(D,L),g=5*b.slim;tx+=(L[1]*T[2]-L[2]*T[1])*g;ty+=(L[2]*T[0]-L[0]*T[2])*g;tz+=(L[0]*T[1]-L[1]*T[0])*g;
   }
   v[0]+=ax*h;v[1]+=ay*h;v[2]+=az*h;const l=len(v);if(b.last)v[0]=v[1]=v[2]=0;else if(l>150)for(let i=0;i<3;i++)v[i]*=150/l;
   for(let i=0;i<3;i++)p[i]+=v[i]*h;
   w[0]=(w[0]+tx*h)*damp;w[1]=(w[1]+ty*h)*damp;w[2]=(w[2]+tz*h)*damp;let r=len(w);if(r>most){for(let i=0;i<3;i++)w[i]*=most/r;r=most}
   const S=r>1e-6?Math.sin(r*h/2)/r:h/2,c=Math.cos(r*h/2),e=w[0]*S,f=w[1]*S,g=w[2]*S,[x,y,z,u]=q;
   q[0]=c*x+u*e+f*z-g*y;q[1]=c*y+u*f+g*x-e*z;q[2]=c*z+u*g+e*y-f*x;q[3]=c*u-e*x-f*y-g*z;
  }
  if((b.cook+=dt)>.03){smelt(b,b.cook,D,k);b.cook=0}
  const l=len(p);if(!b.last&&(l>150||b.leaves||b.age>14||b.ash>.985&&b.light>.4&&b.age>1.5))b.fade=Math.max(0,b.fade-dt/(b.leaves?.5:l>150?.8:1.6));if(!A.on||trip.on)b.fade=Math.max(0,b.fade-dt/2);
  if(b.fade<=0)b.gone=true;
  if(blow&&!b.hit&&b.age>b.look&&b.age<2){b.look=b.age+.04;strikeBack(b,X)}
  // A large wreck sheds what sits loose on it.
  if((b.due-=dt)<0){b.due=.25+.5*rnd();if(b.parts.length>2&&(ram*.35+pull/70)*(1.2-Math.min(1,b.light))>rnd())shed(b)}
 }
}
// It goes on burning, now from all sides, and the tide draws it out as it does the craft.
function smelt(b,dt,D,k){
 const n=now_,own=dt*n[SLOW],flux=.5*n[KIN]+n[LITE],g=8500*own,s=.35*own;let hot=0,m=0,ash=0;
 for(const i of b.parts){const o=K.it[i],p=hurt.parts[i],x=p.heat/GLOW,x3=x*x*x;p.heat=clamp(p.heat+(g*(flux+1e-4-x3*x)-(p.heat-o.core)*s)/(1+4*g*x3/GLOW+s),COLD,4000);o.core+=(p.heat-o.core)*(1-Math.exp(-1.6*own/o.soak));if(flux>.02)p.burn=Math.min(1,p.burn+own*.5*flux*(1+b.light));hot+=p.heat*o.mass;ash+=p.burn*o.mass;m+=o.mass}
 b.heat=hot/m;b.ash=ash/m;
 if(k>.7&&b.size>.4){
  const E=[[1,0,0],[0,1,0],[0,0,1]].map(e=>turnQ(b.q,e)),T=E.map(e=>act(D,e)),F=b.strain||[1,0,0,0,1,0,0,0,1],G=F.map((f,i)=>{const a=i/3|0,c=i%3;return f+.35*dt*(dot3(E[a],T[0])*F[c]+dot3(E[a],T[1])*F[3+c]+dot3(E[a],T[2])*F[6+c])});
  if(Math.max(...G.map(Math.abs))<4)b.strain=G;
  // The way it is longest now, one step nearer each time. The pull turns that way into its own.
  const S=b.strain;if(S){const l=b.long,x=[0,3,6].map((o,i)=>(S[i]*l[0]+S[i+3]*l[1]+S[i+6]*l[2])*b.box[i]*b.box[i]);b.long=unit(act(S,x));b.slim=Math.max(b.slim,1-1/Math.max(1,len(act(S,l))))}
 }
}
// On its way down the wind it may hit what stands behind it.
function strikeBack(b,X){
 const p=b.p,x=dot3(X[0],p),y=dot3(X[1],p),z=dot3(X[2],p),r=.28*Math.min(1,b.size),lo=K.lo,hi=K.hi;if(x<lo[0]-r||y<lo[1]-r||z<lo[2]-r||x>hi[0]+r||y>hi[1]+r||z>hi[2]+r)return;
 const P=hurt.parts,home=here(K.it[b.root]).at;if(Math.hypot(x-home[0],y-home[1],z-home[2])<.8+.5*b.size)return;
 for(const q of K.it){
  const a=here(q).at,s=q.half;if(Math.abs(z-a[2])>s[2]+r||Math.abs(x-a[0])>s[0]+r||Math.abs(y-a[1])>s[1]+r||!P[q.i].on)continue;
  const at=[x,y,z],v=X.map(e=>dot3(e,b.v)),n=unit(at.map((u,k)=>(u-a[k])/s[k])),into=dot3(v,n),f=clamp(.10+.020*len(v)*Math.sqrt(b.mass/20),.1,1);b.hit=true;
  if(into<0)b.v=out_(X,along(v,n,-1.35*into));b.w=b.w.map(u=>u*.6+about(4*b.light));
  P[q.i].loose=Math.min(.999,P[q.i].loose+.30*f/q.hold);P[q.i].burn=Math.min(1,P[q.i].burn+.1*f);vib=Math.min(1.5,vib+.5*f);
  ring(BEAM,unit(cross3(at,v)).map(u=>u*.022*f),unit(v).map(u=>u*.06*f));lost.push({type:'impact',at,n,force:f,part:q.i});return;
 }
}
// Something from outside strikes it: a stone, a bomb of lava, the ground. What sits near takes it, by how well it holds.
export function knock({at,v,mass=1,heat=0,size=.2}){
 const P=hurt.parts,speed=len(v),f=clamp(.0055*speed*Math.sqrt(mass)*(1-.8*Math.min(1,hurt.shield)*(mass<40?1:.4)),0,1.6);if(f<.004||!K)return;
 const r=.25+.5*size+1.5*Math.min(1,f);let first=null,near=1e9;
 for(const q of K.it){
  const p=P[q.i];if(!p.on)continue;const c=here(q).at,o=[0,1,2].map(k=>Math.max(0,Math.abs(at[k]-c[k])-q.half[k])),d=len(o);if(d<near){near=d;first=q}if(d>r)continue;
  const w=(1-d/r)*f;p.loose=Math.min(q.up<0?.9:.999,p.loose+.55*w*w/q.hold+.10*w/q.hold);p.burn=Math.min(1,p.burn+.12*w);if(heat>p.heat)p.heat+=(heat-p.heat)*Math.min(.8,.5*w);
  if(q.up>=0&&w>.4&&p.loose>.98){p.loose=1;q.struck=true} // knocked off, whatever pulls at it
  if(q.way===2&&speed>1){const s=along(q.seat,q.at,-1),t=cross3(own_(q,at.map((x,k)=>x-c[k])).map((x,k)=>x-s[k]),own_(q,v)),z=len(t);if(z>1e-4&&len(p.bend)<q.flex)p.bend=along(p.bend,t,.35*w*q.flex/z)}
 }
 calm=false;vib=Math.min(1.5,vib+.6*f);hurt.shield=Math.max(0,hurt.shield-.10*f);
 if(speed>.1)ring(BEAM,unit(cross3(at,v)).map(u=>u*.030*Math.min(1,f)),unit(v).map(u=>u*.09*Math.min(1,f)));
 if(first)lost.push({type:'impact',at,n:unit(along(at,here(first).at,-1)),force:Math.min(1,f),part:first.i,mass,heat,outside:true});
}
// A blow into the ground that the seats there cannot take: the wing that touched goes with its engine, or the nose, the jaw, the tail.
const nearest=(at,l=K.it)=>{let q=null,near=1e9;for(const o of l){if(o.up<0||!hurt.parts[o.i].on)continue;const c=here(o).at,d=len([0,1,2].map(k=>Math.max(0,Math.abs(at[k]-c[k])-o.half[k])));if(d<near){near=d;q=o}}return q};
export function tearOff(at){
 let q=K&&nearest(at);if(!q)return;while(K.it[q.up].up>=0&&K.it[q.up].M<1400)q=K.it[q.up];
 hurt.parts[q.i].loose=1;q.struck=true;calm=false;
}
function shed(b){
 const own=new Set(b.parts),c=b.parts.filter(i=>i!==b.root&&K.it[i].up>=0&&own.has(K.it[i].up));if(!c.length)return;
 let q=K.it[c[rnd()*c.length|0]];const set=[],take=i=>{if(own.has(i)){own.delete(i);set.push(i);K.kids[i].forEach(take)}};take(q.i);if(!own.size||!set.length)return;
 const F=b.strain,o=body(set,q,F&&[...F]),at=v=>F?act(F,v):v,rel=turnQ(b.q,along(at(o.mid),at(b.mid),-1)),n=turnQ(b.q,q.out);
 o.p=along(b.p,rel,1);o.q=[...b.q];o.w=b.w.map(x=>x+about(2*o.light));o.v=along(along(b.v,cross3(b.w,rel),1),n,.6+1.4*rnd());o.hit=true;
 const rest=[...own],r=body(rest,K.it[b.root],F),move=turnQ(b.q,along(at(r.mid),at(b.mid),-1));
 b.p=along(b.p,move,1);Object.assign(b,{parts:rest,mid:r.mid,mass:r.mass,area:r.area,light:r.light,n:r.n,long:r.long,slim:r.slim,size:r.size,box:r.box});
 enlist(o);
}
// --- Over the planet ----------------------------------------------------------------
// What comes off there falls to the ground and lies there. craft/wreck.js takes it: a body with v, w and mid in the craft's axes
// and state, what each of its pieces looked like at that moment. Without a taker (tests without a page) it flies as near the hole.
const BEHIND=60; // m/s that a torn part loses at once on a journey, so that it never flies along beside the craft
let takes=null;export const setTakes=f=>{takes=f};
// Numbers of its own, so that what happens near the hole does not depend on what has broken over the planet.
let cast=11;const dice=()=>(cast=cast*16807%2147483647)/2147483647,any=x=>x*(2*dice()-1);
const keep=set=>{const o={};for(const i of set){const p=hurt.parts[i];o[i]={heat:p.heat,burn:p.burn,loose:p.loose,bend:[...p.bend]}}return o};
// A drum rolls: an engine with its cowls and nozzle, but not one that still sits in half a wing. How long each swims.
const FLOAT={vane:1.25,plate:1.12,cowl:.95,door:1.05,cabin:1.15,frame:1,keel:.62,flap:1.1,fin:1.15,glass:.8,engine:.36,nozzle:.3};
function planet(b){
 let own=0,lift=0;for(const i of b.parts){const q=K.it[i];if(/^engine/.test(q.system))own+=q.mass;lift+=q.mass*(FLOAT[q.kind]??.55)}
 const s=b.box,k=s.indexOf(Math.max(...s)),a=s[(k+1)%3],c=s[(k+2)%3];b.swim=lift/b.mass;b.round=own>.86*b.mass&&own>60&&Math.min(a,c)>.62*Math.max(a,c)&&s[k]>1.25*Math.max(a,c)?k:undefined;return b;
}
const planetside=()=>takes&&!abyss.on&&!trip.on;
// The air of the flight, 0 at rest and about 1 at the top speed near the ground.
const air=()=>{const p=craft.rho*(craft.speed/180)**2;return p/(1+.55*p)};
// Flying on with what is left. The side that has lost its wing, or on which it hangs bent, is carried no more: it sinks, and the
// craft swings that way.
function limp(to){
 if(!planetside()||!(hurt.lost||most>300))return;const g=air();if(g<.01)return;
 let all=1e-9,roll=0;for(const q of K.steer){const p=hurt.parts[q.i],a=q.aid*Math.max(.15,Math.abs(q.out[1])),x=here(q).at[0];all+=a*Math.abs(x);roll+=a*x*(p.on?.8*Math.min(1,len(p.bend)):1)}
 roll=2*roll/all;to[2]+=1.25*g*roll;to[0]+=.30*g*roll;
}
// What sits loose rattles in the wind, works itself free and goes, one after the other.
function flutter(h){
 if(most<560||!planetside())return;const g=air();if(g<.02)return;
 for(const q of K.it){const p=hurt.parts[q.i];if(!p.on||q.up<0||p.loose<.56)continue;p.loose=Math.min(1,p.loose+(p.loose-.55)**2*g*1.1*h/q.luck);if(p.loose>=1)q.struck=true}
}
// The spine gives way: over the planet that is the end of the flight in the air.
function keepsTogether(){hurt.frame=.02;K.root&&(hurt.parts[K.root.i].loose=.98);crash(craft,Math.max(130,Math.min(300,craft.speed)),[0,1,0],craft.p,craft.v,true)}
// How hard a blow of so many metres a second takes the seat of q, 1 is as much as it holds: the more hangs on it, the more.
const strain=(q,hard,loose)=>hard/52*Math.pow(q.M/40,.25)/(q.hold*q.luck*(1-.6*loose));
// The craft strikes the ground harder than any of it holds. at: the point that touches first, v: the way it was going, both in its
// axes, force: metres a second into the ground, most: how many wrecks at the most. The joints give in the order of how much more
// than their strength came through, but only as many as there may be wrecks; what is small and hit hard is dust at once.
// Gives {bodies, dust}: the wrecks as tear() hands them over, v being what each has besides the way it was going, and the pieces
// that are no more. The craft is empty then.
export function shatter({at,v,force,most=36}){
 const P=hurt.parts,way=unit(v),cuts=[],cut=new Set(),dust=[],near=q=>len(along(here(q).at,at,-1)),felt=q=>force*(.36+.64*Math.exp(-near(q)/4.2));
 for(const q of K.order){
  // All of it is stopped at once: what much hangs on is torn off by its own weight.
  const p=P[q.i];if(!p.on||q.up<0)continue;const x=strain(q,felt(q),p.loose)*Math.max(1,Math.pow(q.M/60,.36)),bare=!K.kids[q.i].some(i=>P[i].on),big=Math.max(...q.half);
  if(bare&&q.mass<14&&big<.62&&x>1.5+1.2*dice()){p.on=false;dust.push(q.i);continue}
  if(x>1&&(q.M>9||big>.35))cuts.push([Math.min(x,3.2)*Math.pow(q.M,.45)*(.75+.5*dice()),q.i]);
 }
 cuts.sort((a,b)=>b[0]-a[0]);const n=Math.round(clamp(mix(7,most,smooth(105,330,force)),2,most))-1;
 // Of joints that sit close behind one another one gives, not all.
 const same=(a,b)=>Math.abs(K.it[a].M-K.it[b].M)<.12*Math.min(K.it[a].M,K.it[b].M),close=i=>{for(let u=K.it[i].up,k=0;u>=0&&k<4&&same(i,u);u=K.it[u].up,k++)if(cut.has(u))return true;const down=(j,k)=>k<4&&K.kids[j].some(c=>same(i,c)&&(cut.has(c)||down(c,k+1)));return down(i,0)};
 for(const [,i] of cuts){if(cut.size>=n)break;if(!close(i))cut.add(i)}
 // What it strikes with is crushed, bent and scraped bare, and all of it has been shaken.
 for(const q of K.order){
  const p=P[q.i];if(!p.on)continue;const d=near(q),c=Math.exp(-d/2.4)*Math.min(1.3,force/190),far=Math.min(1,force/260);
  p.loose=Math.min(1,p.loose+.25*far+.6*c);p.burn=Math.min(.97,p.burn+(.10+.30*dice())*far+.55*c*(.4+.6*dice()));p.heat=Math.max(p.heat,COLD+(210+330*dice())*c+120*far*dice());
  if(q.flex)p.bend=p.bend.map(x=>x+any(q.flex*(q.way===2?.55:.8)*Math.min(1.25,.30*far+c)));
 }
 const of=new Map(),sets=[];for(const q of K.order){if(!P[q.i].on)continue;const up=q.up>=0&&!cut.has(q.i)&&of.has(q.up)?of.get(q.up):null,l=up||[];if(!up)sets.push([q,l]);l.push(q.i);of.set(q.i,l)}
 const bodies=sets.map(([q,l])=>{
  const b=body(l,q,null),from_=along(b.mid,at,-1),d=len(from_),c=Math.exp(-d/2.6)*Math.min(1,force/230),s=.10+.34*c*(.6+.4*dice());
  b.state=keep(l);b.hurry=force;
  // Pressed together along the way it was going, and thrown apart: by what burst inside, and by one against the other.
  const k=way.map(x=>x*s);b.strain=[0,1,2].flatMap(i=>[0,1,2].map(j=>(i===j?1+.35*s:0)-1.35*k[i]*way[j]+(i===j?0:any(.10*c))));
  const loud=Math.min(1.6,force/200)*(3+9*dice())*Math.min(1.4,.45+Math.sqrt(b.light));b.v=unit(from_).map((x,i)=>x*loud+any(.35*loud)-way[i]*loud*.4);
  const w=Math.min(1,.25+b.light)*Math.min(1.5,force/200)*7/Math.max(.7,b.size);b.w=[any(w),any(w),any(w)];return planet(b)});
 for(const i of of.keys())P[i].on=false;hurt.lost=P.length;calm=false;return {bodies,dust};
}
// A wreck strikes again, so many metres a second hard. The weakest joint in it that this is too much for gives: b keeps what holds
// together with its root, and what came off is a wreck of its own. Places and ways here are those of the chart (craft/fall.js).
export function split(b,hard,n){
 const own=new Set(b.parts);let q=null,most=1;
 for(const i of b.parts){const o=K.it[i],s=b.state[i];if(i===b.root||!own.has(o.up))continue;const x=strain(o,hard,s.loose);if(x>most){most=x;q=o}s.loose=Math.min(1,s.loose+.16*Math.min(1.5,x))}
 if(!q)return null;
 const set=[],take=i=>{if(own.has(i)){own.delete(i);set.push(i);K.kids[i].forEach(take)}};take(q.i);if(!own.size)return null;
 const F=b.strain,at=v=>F?act(F,v):v,part=l=>{const o={};for(const i of l)o[i]=b.state[i];return o},o=body(set,q,F&&[...F]),rest=[...own],r=body(rest,K.it[b.root],F),rel=turnQ(b.turn,along(at(o.mid),at(b.mid),-1)),away=turnQ(b.turn,here(q).out),push=.6+.05*hard*dice();
 o.state=part(set);o.at=along(b.at,rel,1);o.turn=[...b.turn];o.spin=b.spin.map(x=>x+any(2+.1*hard*o.light));o.go=along(along(b.go,cross3(b.spin,rel),1),n?unit(along(away,n,.8)):away,push);o.hurry=hard;
 b.at=along(b.at,turnQ(b.turn,along(at(r.mid),at(b.mid),-1)),1);Object.assign(b,{parts:rest,state:part(rest),mid:r.mid,mass:r.mass,area:r.area,light:r.light,n:r.n,size:r.size,box:r.box});planet(b);return planet(o);
}
// Where wreck j is and how it lies, for drawing: a point x of the craft's mesh, drawn out by strain
// first, is at at+axes*x. mid is its own middle. All in metres from the craft along the world's axes.
export function wreckPose(j){
 const b=hurt.bodies[j];if(!b||b.gone)return null;
 const x=craft.p[0],z=craft.p[2],mid=b.strain?act(b.strain,b.mid):b.mid;
 return {at:fromDisk(along(b.p,turnQ(b.q,mid),-1),x,z),axes:[[1,0,0],[0,1,0],[0,0,1]].map(e=>fromDisk(turnQ(b.q,e),x,z)),mid:fromDisk(b.p,x,z),strain:b.strain||null,fade:b.fade};
}

// --- Shaking -----------------------------------------------------------------------
// Bells are struck by breaks, arcs and coughs and ring out: rate in Hz, damping. The last one is the hull
// on the gas itself. The rest are waves whose rate and height wander by chance, smoothly and in seconds,
// so that no pattern comes back. A rate above what the frames can show is brought down to it.
const BEAM=0,JERK=1,COUGH=2,RIDE=3,BELLS=[[3.3,.13],[11,.22],[6.2,.2],[1.15,.3]].map(([f,z])=>({w:TAU*f,z,y:new Float64Array(6),v:new Float64Array(6),to:new Float64Array(6)}));
const phase=Array.from({length:58},(_,i)=>i*2.399%TAU);let clock=0;
const chance=(i,t)=>{const k=Math.floor(t),f=t-k,h=j=>{const y=Math.sin(j*127.1+i*311.7)*43758.5453;return y-Math.floor(y)};return 2*mix(h(k),h(k+1),f*f*(3-2*f))-1};
function ring(j,turn,move){const b=BELLS[j];for(let k=0;k<3;k++){b.v[k]+=turn[k]*b.w;b.v[k+3]+=move[k]*b.w}}
function shake(dt){
 const n=now_,E=hurt.engines,veil=.75*clamp(hurt.shield*2.2,0,1),live=hurt.dead||trip.on?0:1,ram=n[RAM],used=n[USED],force=Math.sqrt(ram)*(1-.4*veil);
 swell+=(force-swell)*ease(1.6,dt);const bump=clamp(force-swell,-1,1);
 const to={plasma:1-Math.exp(-1.5*Math.sqrt(ram)*(1-.6*veil)),gust:Math.min(1,n[TURB]*2*force/(.45+force)+.7*Math.abs(bump)),field:Math.min(1,.8*n[FIELD]*(1-veil)),
  engine:hurt.lost||hurt.whole<1?Math.min(1,.9*(1-(E[0]+E[1]+E[2]+E[3])/4)*Math.min(1,.25+used)*(E.some(x=>x>.02)?1:0)):0,frame:Math.min(1,.8*smooth(.12,1.1,K.root?.x||0)+.25*vib),tide:n[PULL]>.05?Math.min(1,Math.log2(1+n[PULL]*.6)/5):0};
 if(hurt.lost&&planetside())to.frame=Math.min(1,to.frame+.34*air()*Math.min(1,.15+hurt.lost/26));
 // Near the hole they are heard to work hard, elsewhere a healthy craft is left alone.
 if(abyss.on)to.engine=Math.max(to.engine,.16*clamp((used-.85)/.6,0,1));
 let any=0;for(const k in to){feel[k]+=(to[k]*live-feel[k])*ease(7,dt);if(feel[k]<1e-4)feel[k]=0;any+=feel[k]}
 if(!live)swell=0;
 clock+=dt;const wave=(i,f)=>{const n=chance(i,clock*clamp(.6*f,.2,1.4));phase[i]=(phase[i]+TAU*Math.min(f*(1+.35*n),.42/dt)*dt)%TAU;return Math.sin(phase[i])*(1+.35*n)};
 // Where strands and gaps go by the hull is thrown down the wind and back, and leans to one side or the other.
 const R=BELLS[RIDE].to,thrown=Math.abs(bump)>1e-4&&live;for(let k=0;k<3;k++){R[k]=thrown?bump*.026*wave(k,.17+.05*k):0;R[k+3]=thrown?bump*.15*from[k]:0}
 const t=[0,0,0],m=[0,0,0];
 for(const b of BELLS){
  const a=b.z*b.w,o=b.w*Math.sqrt(1-b.z*b.z),e=Math.exp(-a*dt),c=Math.cos(o*dt),s=Math.sin(o*dt);
  for(let k=0;k<6;k++){const g=b.to[k],y=b.y[k]-g,v=b.v[k];if(!y&&!v&&!g)continue;let Y=g+e*(y*c+(v+a*y)/o*s);b.v[k]=e*(v*c-(a*v+b.w*b.w*y)/o*s);if(!g&&Math.abs(Y)+Math.abs(b.v[k])/b.w<1e-7)Y=b.v[k]=0;b.y[k]=Y;k<3?t[k]+=Y:m[k-3]+=Y;any+=Math.abs(Y)}
 }
 // Gas over the hull: fine and fast.
 const a=feel.plasma;if(a)for(let k=0;k<3;k++){t[k]+=a*.0027*(wave(3+k,23+5*k)+.8*wave(6+k,41+7*k));m[k]+=a*.0012*(wave(9+k,31+6*k)+.7*wave(12+k,52-5*k))}
 // Turbulence: large and irregular.
 const g=feel.gust;if(g)for(let k=0;k<3;k++){t[k]+=g*(k===2?.026:.016)*(wave(15+k,.83+.21*k)+.55*wave(18+k,1.9+.4*k)+.3*wave(21+k,3.7-.3*k));m[k]+=g*(k===1?.12:.07)*(wave(24+k,.74+.13*k)+.4*wave(27+k,2.3+.3*k))}
 // The field: a buzz that swells and drops.
 if(feel.field){const f=feel.field*(.55+.45*wave(30,1.7))*(.6+.4*wave(31,5.3));t[0]+=f*.0022*wave(32,88);t[1]+=f*.0022*wave(33,95);m[1]+=f*.0010*wave(34,93)}
 // A sick engine limps: two beats and a gap.
 if(feel.engine){const z=wave(35,1.55),l=feel.engine*(.25+.75*Math.pow(Math.max(0,Math.sin(3*Math.asin(clamp(z,-1,1)))),2)),lean=(E[1]+E[3]-E[0]-E[2])/2;t[1]+=l*(.0045+.004*Math.abs(lean))*wave(36,9.5);t[0]+=l*.0026*wave(37,12.6);t[2]+=l*.0040*wave(38,8.4);m[1]+=l*.008*wave(39,11.2)}
 // The frame groans.
 const r=feel.frame;if(r){for(let k=0;k<3;k++)t[k]+=r*.0050*(wave(40+k,2.4+.9*k)+.5*wave(43+k,4.9+.4*k))*(.5+.5*wave(46+k,.41+.07*k));m[1]+=r*.018*wave(49,2.9)}
 // The tide: slow and heavy, along the pull.
 const w=feel.tide;if(w){const s=abyss.stretch||[0,0,1],h=w*.075*(wave(50,.17)+.5*wave(51,.41));for(let k=0;k<3;k++){t[k]+=w*(k===2?.030:.020)*(wave(52+k,.11+.05*k)+.45*wave(55+k,.33+.06*k));m[k]+=s[k]*h}}
 const top=(v,l)=>{const x=len(v);return x>l?v.map(y=>y*l/x):v};feel.turn=live&&any?top(t,.075):[0,0,0];feel.move=live&&any?top(m,.35):[0,0,0];return any;
}

// --- Whole again ---------------------------------------------------------------------
// On the ground of Nox, after three seconds at rest. Pieces come back from the keel outward.
let stood=0;
function repair(){if(mend<0){mend=0;lost.push({type:'repair',done:false})}}
function mending(dt){
 mend+=dt/4;const P=hurt.parts,e=ease(1.6,dt);hurt.bodies.length=0;let gone=0,c=0;
 K.order.forEach((q,k)=>{const p=P[q.i];if(!p.on&&mend>.06+.80*k/K.n){p.on=true;p.heat=q.core=COLD;p.burn=.25;p.loose=.1}if(!p.on)gone++;else c+=q.skin*(1-p.burn);p.body=-1;p.burn*=1-e;p.loose*=1-e;p.bend=p.bend.map(x=>x*(1-e));p.heat+=(COLD-p.heat)*e;q.core+=(COLD-q.core)*e});
 hurt.strain=hurt.strain.map((x,i)=>x+((i%4?0:1)-x)*e);hurt.lost=gone;hurt.skin=c/K.coat;
 for(const k of ['frame','electric','cabin','volts','whole'])hurt[k]=Math.max(hurt[k],smooth(0,1,mend));hurt.engines=hurt.engines.map(x=>Math.max(x,smooth(.5,1,mend)));hurt.shield=Math.max(hurt.shield,smooth(.6,1,mend));hurt.dead=false;hurt.wings=Math.max(hurt.wings,smooth(.3,1,mend));if(!gone)shape.gone.length=0;
 abyss.power=Math.max(abyss.power,smooth(.5,1,mend));abyss.grip=Math.max(abyss.grip,smooth(.3,1,mend));abyss.twist=abyss.twist.map(x=>x*(1-e));
 if(mend>=1){resetHurt();lost.push({type:'repair',done:true})}
}

export function resetHurt(){
 const list=craftKit.pieces||[];if(!K||K.list!==list||K.n!==list.length)K=fit(list);
 hurt.parts=list.map(()=>({on:true,heat:COLD,burn:0,loose:0,bend:[0,0,0],body:-1}));hurt.bodies.length=0;hurt.strain=[1,0,0,0,1,0,0,0,1];
 Object.assign(hurt,{shield:1,skin:1,frame:1,electric:1,engines:[1,1,1,1],cabin:1,volts:1,whole:1,lost:0,dead:false,wings:1});shape.gone=[];
 Object.assign(feel,{plasma:0,gust:0,field:0,engine:0,frame:0,tide:0,turn:[0,0,0],move:[0,0,0]});
 // No two seats and no two plates are alike.
 for(const q of K.it){q.core=COLD;q.seen=q.bare=1;q.edge=q.veil=q.x=q.cos=q.take=q.grab=q.used=0;q.lit=q.skins.length?.12:1;q.luck=q.up<0?1:.70+.60*rnd();q.slack=.65+.80*rnd();q.melt=q.up<0?q.hot:q.hot*(.94+.12*rnd())}
 for(const D of drive)Object.assign(D,{surge:.3*rnd(),wear:0,out:false,gone:false,dip:0,quiet:0});
 for(const b of BELLS){b.y.fill(0);b.v.fill(0);b.to.fill(0)}
 debt=cell=lull=coilAt=ram0=shorts=cracks=through=spark=crawl=vib=gap=rest=swell=most=worn=beat=past=flow=0;coat=K.coat;counted=mend=-1;down=burnt=ended=false;stale=calm=true;seenAt=9;torn.fill(0);was.fill(0);now_.fill(0);now_[SLOW]=was[SLOW]=1;
 abyss.power=abyss.grip=1;abyss.twist=[0,0,0];hurt.needs=false;
}
// Once a frame, after sense(). dt: seconds of the player.
export function hurtFrame(dt){
 const list=craftKit.pieces||[];if(!K||K.list!==list||hurt.parts.length!==list.length)resetHurt();
 if(!(dt>0)||craft.down>0)return;dt=Math.min(dt,.25);const P=hurt.parts,B=hurt.bodies;
 // Wrecks that are out of sight leave the list now, so that the numbers in the last events held for a frame.
 if(B.some(b=>b.gone)){hurt.bodies=B.filter(b=>!b.gone);for(const p of P)p.body=-1;hurt.bodies.forEach((b,j)=>{for(const i of b.parts)P[i].body=j})}
 read(dt);
 const n=now_;if(calm&&!hurt.lost&&!n[RAM]&&!n[LITE]&&n[PULL]<.05&&(n[USED]<.85||!abyss.on)&&mend<0)return;
 // Whoever flies off in the middle of it takes along what is done by then.
 if(mend>=0){if(!trip.on&&!abyss.on&&craft.agl<shape.stand+2.7&&craft.speed<8){shake(dt);return mending(dt)}mend=-1;stood=0}
 debt+=dt;J.set(n);while(debt>=H){debt-=H;if(!K.n||ended)continue;if(dt>H*1.5){const a=clamp(1-debt/dt,0,1);for(let i=0;i<COUNT;i++)J[i]=was[i]+(n[i]-was[i])*a}step(H)}
 if(flow&&!ended)draw(dt);
 fly(dt);
 if(!ended)hurt.skin=coat/K.coat;if(worn>.82&&!burnt&&!ended){burnt=true;lost.push({type:'burnt'})}
 const any=shake(dt);calm=!any&&!hurt.lost&&most<1&&hurt.shield>=1&&!n[RAM]&&n[PULL]<.05&&hurt.whole>=1;
 hurt.needs=!abyss.on&&!trip.on&&(hurt.lost>0||hurt.whole<.995||hurt.skin<.98||most>300);
 stood=hurt.needs&&(craft.stands||craft.sits>.2)?stood+dt:0;if(stood>3&&craft.stands)repair();
}

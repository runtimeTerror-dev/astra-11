// Steer to take over in the middle of a trip: with what speed does the craft enter the hole's ground?
import {world,begin,fly,keys,spotR,rad3} from './rig.mjs';
const fmt=(x,n=2)=>Number(x).toFixed(n);
const pairs=[[0,6],[0,7],[0,8],[0,10],[0,11],[6,10],[7,10],[10,11],[10,9],[11,9],[6,0],[10,0],[4,10],[8,10],[9,6]];
const out=[],known=T=>fly(T,9,60,()=>!T.trip.way); // until it is thought out
for(const [a,b] of pairs){
 // What the trip does by itself: greatest speed and least distance from the hole. In a jump the speed stays the same for long: its first moment counts.
 const T=world();begin(T,a);fly(T,1);keys(T);T.travel(b);known(T);let most=0,least=9,tm=0;const took=T.trip.took;fly(T,took+2,60,()=>{if(!T.trip.on)return false;const r=spotR(T);if(r<4.25&&T.craft.p[1]>1.55e6&&T.craft.speed>1.001*most){most=T.craft.speed;tm=T.trip.time}least=Math.min(least,r)});
 if(!most){out.push([T.places[a].name+' -> '+T.places[b].name,'never fast inside the ground']);continue}
 // And now with a hand on the stick at the fastest moment inside the ground.
 const U=world();begin(U,a);fly(U,1);keys(U);U.travel(b);known(U);fly(U,60,60,()=>U.trip.on&&U.trip.time<Math.max(1.2,tm));const v0=U.craft.speed;keys(U,'KeyS');fly(U,4,60,()=>U.trip.on);fly(U,.1);
 const on=U.abyss.on,k=on?U.kerr.known(U.abyss.S.p,U.abyss.S.u):null,way=on?rad3(k.way):NaN,r0=spotR(U);
 let far=0,rmin=9,stop=null,T0=U.diskSpot(U.craft.p);fly(U,25,60,t=>{const r=spotR(U);rmin=Math.min(rmin,r);const p=U.diskSpot(U.craft.p);far=Math.max(far,Math.hypot(...p.map((x,i)=>x-T0[i])));if(stop===null&&U.craft.speed<8e4)stop=t});
 out.push([U.places[a].name+' -> '+U.places[b].name,'took '+fmt(took,1),'at '+fmt(tm,1)+' s','r '+fmt(r0),'speed km/s '+fmt(v0/1000,0),'way '+fmt(way),'S held: stops after '+(stop===null?'>25':fmt(stop,1))+' s','goes on for '+fmt(far)+' units','nearest '+fmt(rmin),U.abyss.gone?'THROUGH THE HORIZON':'','lost '+U.hurt.lost,U.tale.stage]);
}
for(const o of out)console.log(o.join(' | '));
// Short hops: back to the place one has just left, from hover, from full speed, out of a turn, a climb and a roll. There is always a way, nobody is thrown
// across a gap, one turn is enough, nobody crawls, and it is over before one gets tired of it.   ALL=1 tells of each of them
const HANDS=[['hover'],['ahead','KeyW'],['ahead with the burner','KeyW','ShiftLeft'],['turn right','KeyW','KeyD'],['turn left with the burner','KeyW','KeyA','ShiftLeft'],['climb','KeyW','Space'],['roll','KeyW','KeyE'],['brake and turn','KeyS','KeyA']];
const deg=180/Math.PI,len=v=>Math.hypot(...v),sub=(p,q)=>p.map((x,i)=>x-q[i]),told=[];let hops=0,wrong=0,least=99,longest=0;
for(const a of [0,2,1]){
 const T=world(),c=T.craft,at=()=>T.spotAt(...c.p);T.F.blind=1;
 for(const [name,...k] of HANDS)for(const s of name==='hover'?[1]:a?[2]:[1,3,6]){
  T.resetHurt();begin(T,a);fly(T,1);keys(T,...k);fly(T,s);keys(T);fly(T,.1);
  let end=T.spotAt(...T.endOf(T.places[a]));const D=len(sub(at(),end)),v0=c.speed;if(D>Math.max(2e3,2.5*v0)||D>3e5||D<1)continue;
  const from=T.said.length,ok=T.travel(a);end=T.spotAt(...T.endOf(T.places[a]));let was=at(),v=v0,thrown=0,turned=0,yaw=null,took=0,crawl=0,run=0,slow=0;const V=[];
  fly(T,70,60,(t,dt)=>{const p=at();thrown=Math.max(thrown,len(sub(p,was))-Math.max(v,c.speed)*dt);was=p;v=c.speed;V.push(v);if(v>8){const y=Math.atan2(c.v[0],c.v[2]);if(yaw!==null)turned+=Math.atan2(Math.sin(y-yaw),Math.cos(y-yaw));yaw=y}took=t;return T.trip.on});
  // Slower than half of what the way needs in the mean nobody wants to see it for long, but at the very end.
  V.slice(0,-300).forEach(x=>{run=x<Math.min(9,.5*D/took)?run+1/60:0;crawl=Math.max(crawl,run)});
  const left=len(sub(at(),end)),bad=[...(ok?[]:['refused']),...(T.said.slice(from).some(x=>/No way/.test(x))?['no way']:[]),...(thrown>.5+.02*v0/60?['thrown '+fmt(thrown,1)+' m']:[]),...(took>23?['took '+fmt(took,1)+' s']:[]),...(Math.abs(turned)*deg>400?['turned '+fmt(turned*deg,0)+' degrees']:[]),...(crawl>3?['crawled '+fmt(crawl,1)+' s']:[]),...(left>.5?['ends '+fmt(left,1)+' m off']:[]),...(T.hurt.lost?['lost '+T.hurt.lost]:[])];
  hops++;if(bad.length)wrong++;least=Math.min(least,took);longest=Math.max(longest,took);if(bad.length||process.env.ALL)told.push([T.places[a].name+', '+name+' '+s+' s',fmt(D,0)+' m away at '+fmt(v0,0)+' m/s','took '+fmt(took,1)+' s','turned '+fmt(turned*deg,0),bad.join(', ')||'right'].join(' | '));
 }
}
console.log(hops+' short hops, '+wrong+' of them wrong');if(process.env.ALL)console.log(fmt(least,1)+' to '+fmt(longest,1)+' s');for(const b of told)console.log(b);

// What is left of the craft decides what the autopilot can still do: with fewer engines it flies more slowly and hangs over, without two of them or without
// wings there is no jump, and where the craft breaks up the journey ends and the lens stays with it.
{
 const go=(from,to,engines,wings=1)=>{const T=world(),c=T.craft;T.F.blind=1;begin(T,from);fly(T,1);T.hurt.engines=engines;if(wings<1)T.craftKit.pieces.forEach((q,i)=>{if(q.system==='lift'||q.kind==='vane'||q.kind==='fin')T.hurt.parts[i].on=false});
  const n=T.said.length,ok=T.travel(to);if(!ok)return T.said.slice(n).join(' ');T.F.blind=1;fly(T,9,60,()=>!T.trip.way);let top=0,over=0;const k=T.trip.took;for(let t=0;t<k;t+=.1){const a=T.trip.way.at(t);top=Math.max(top,a.speed)}return {took:k,top}};
 const all=go(0,1,[1,1,1,1]),three=go(0,1,[1,0,1,1]),two=go(0,1,[1,0,1,0]);
 console.log('Fewer engines: '+(three.took>all.took&&two.took>three.took&&three.top<all.top&&two.top<three.top?'slower the fewer there are':'NOT SLOWER '+JSON.stringify([all,three,two])));
 for(const [name,...a] of [['one engine, a jump',0,3,[1,0,0,0]],['one engine, no jump',0,1,[1,0,0,0]],['no engine',0,1,[0,0,0,0]],['no wings, a jump',0,3,[1,1,1,1],0],['no wings, no jump',0,1,[1,1,1,1],0],['two engines, a jump',0,3,[1,0,0,1]]]){const r=go(...a);console.log(name+': '+(r.took?'goes':r))}
 for(const [name,from,to,part] of [['near the ground',0,12,.3],['in space',0,3,.75],['in a jump',4,10,.5]]){
  const T=world();T.F.blind=1;begin(T,from);fly(T,1.5);T.travel(to);fly(T,9,60,()=>!T.trip.way);fly(T,60,60,()=>T.trip.time<part*T.trip.took);T.knock({at:[0,0,0],v:[0,0,-90],mass:900,size:2});T.hurt.parts[T.craftKit.pieces.findIndex(q=>q.kind==='keel')].loose=1;
  let t=0;fly(T,60,60,()=>{t+=1/60;return T.trip.on});fly(T,9);console.log('Breaks up '+name+': the journey ends '+(t<.2?'at once':'after '+fmt(t,1)+' s')+', '+(T.hurt.dead?'a wreck':'still a craft')+', the lens '+(len(sub(T.view.p,T.craft.p))<60?'with it':'far from it'));
 }
}

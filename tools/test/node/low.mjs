// Trips asked for in low flight between mountains. Until the journey is thought out the craft flies on, and there may be rock before its nose: it has to
// pull up or go round it by itself, evenly, and what the journey does from there has to be clean as well.
//   node tools/test/node/low.mjs [how many] [first] [-show]
import {world} from '../lab/rig.mjs';
const args=process.argv.slice(2).filter(a=>a[0]!=='-'),show=process.argv.includes('-show'),N=+(args[0]||26),S0=+(args[1]||1),len=v=>Math.hypot(...v),sub=(a,b)=>a.map((x,i)=>x-b[i]),deg=180/Math.PI,rows=[];
// Ridges, terraces with steep edges, and sea between them.
const step=(a,b,x)=>{x=Math.max(0,Math.min(1,(x-a)/(b-a)));return x*x*(3-2*x)},ridge=(u,v)=>1-Math.abs(Math.sin(u)*Math.cos(v));
const height=(x,z)=>{const a=ridge(x/2900+.8*Math.sin(z/5200),z/3700),b=ridge(x/690+1.3,z/810+.6*Math.sin(x/1500)),h=620*a*a+190*b*b*a-150;return h+90*step(-.15,.15,Math.sin(x/830+Math.cos(z/1170)))*step(40,160,h)},ground=(x,z)=>Math.max(0,height(x,z));
const T=world({patch:[['const maps={};let sheet','const maps={},truth={h:()=>0};let sheet'],['h[i]=px[4*i]','h[i]=truth.h(x0+(i%n)*cell,z0+(i/n|0)*cell)']]});T.truth.h=height;T.ground=ground;
for(const [name,cell,n] of [['home',16,1024],['round home',256,512]]){const x0=-(n/2-.5)*cell,h=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++)h[j*n+i]=height(x0+i*cell,x0+j*cell);T.tellMap(name,{x0,z0:x0,cell,n,h})}
const random=s=>{let a=s*2654435761>>>0;return ()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}};
function one(s){
 const r=random(s),x=(r()-.5)*12000,z=(r()-.5)*12000,yaw=6.283*r(),y=ground(x,z)+5+60*r()**2,pitch=(-6+16*r())/deg,v=60+300*r()**1.5,roll=(r()-.5)*1.2,to=Math.floor(7*r()),pre=2+Math.floor(20*r());
 T.breakOff();T.lost.length=0;T.resetHurt();T.restart(null,0,{craft:[x,0,z],heading:yaw,tip:pitch});const k=T.craft;k.p[1]=y;k.twirl=k.roll=roll;k.v=T.nose(yaw,pitch,0)[2].map(a=>a*v);k.speed=v;k.last={p:[...k.p],yaw,pitch,roll};T.snapCamera();
 const P=[],L=[],H=[],home=(q,a)=>a.map(v=>T.toHome(v,q.p[0],q.p[2])),go=()=>{const q=T.tick(1/60);P.push(T.spotAt(...q.p));L.push(home(q,T.view.axes));H.push(home(q,q.axes))},over=()=>k.p[1]-ground(k.p[0],k.p[2]);
 for(let i=0;i<pre;i++)go();if(k.down||T.hurt.whole<.999)return;
 // Whoever is about to hit the rock within a second has no fair chance.
 for(let t=0;t<=1;t+=.05)if(k.p[1]+k.v[1]*t-ground(k.p[0]+k.v[0]*t,k.p[2]+k.v[2]*t)<4)return;
 const n0=P.length,e={s,to,v:len(k.v),began:over(),low:1e9,lift:0,kick:0,turn:0,lens:0,spin:0,none:!T.travel(to)};rows.push(e);if(e.none)return;
 for(let i=0;i<420&&T.trip.on&&!(T.trip.warp>0);i++){go();if(i>2)e.low=Math.min(e.low,over());e.lift=Math.max(e.lift,T.question().lift)}e.way=!!T.trip.way;
 const A=[],rate=(a,b)=>Math.sqrt([0,1,2].reduce((s,j)=>s+len(sub(a[j],b[j]))**2,0)/2)*60*deg;for(let n=1;n<P.length-1;n++)A[n]=P[n].map((x,j)=>(P[n+1][j]+P[n-1][j]-2*x)*3600);
 for(let n=n0+8;n<P.length-2;n++){const d=sub(P[n],P[n-1]),u=len(d)*60;if(u>5e4)break;let most=Math.max(20,.1*u);for(let j=Math.max(1,n-15);j<=Math.min(A.length-1,n+15);j++)if(A[j])most=Math.max(most,len(A[j]));
  const a=A[n],l=u/60,along=(a[0]*d[0]+a[1]*d[1]+a[2]*d[2])/l;e.kick=Math.max(e.kick,len(sub(A[n],A[n-1]))/most);if(u>30)e.turn=Math.max(e.turn,Math.sqrt(Math.max(0,len(a)**2-along**2))/u*deg);e.lens=Math.max(e.lens,rate(L[n],L[n-1]));if(n>n0+35)e.spin=Math.max(e.spin,rate(H[n],H[n-1]))}
}
for(let s=S0;s<S0+N;s++)one(s);
const LIMIT={low:2,lift:3,kick:.25,turn:85,lens:60,spin:62},say=e=>Object.keys(LIMIT).map(k=>k+' '+e[k].toFixed(k==='kick'?2:1)).join(', '),bad=rows.filter(e=>e.none||!e.way||Object.keys(LIMIT).some(k=>k==='low'?e[k]<LIMIT[k]:e[k]>LIMIT[k]));
for(const e of show?rows:bad)console.log((bad.includes(e)?'BAD ':'    ')+e.s+' to '+e.to+' at '+e.v.toFixed(0)+' m/s, '+e.began.toFixed(0)+' m up: '+(e.none?'refused':(e.way?'':'no plan, ')+say(e)));
const worst=k=>(k==='low'?Math.min:Math.max)(...rows.map(e=>e[k]));
console.log(rows.length+' trips asked for in low flight, '+bad.length+' BAD. Lowest '+worst('low').toFixed(1)+' m over the ground, thrown up by '+worst('lift').toFixed(1)+' m, thrust that comes at once '+worst('kick').toFixed(2)+', turning '+worst('turn').toFixed(0)+' deg/s, lens '+worst('lens').toFixed(0)+', wings '+worst('spin').toFixed(0));
process.exitCode=bad.length||rows.length<N/2?1:0;

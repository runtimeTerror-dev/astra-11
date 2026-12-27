// Torn-off parts over the planet, without a page: do they fall as what they are, and do they come to rest? node tools/test/node/falling.mjs
import {fall,quat,turned} from '../../../src/craft/fall.js';
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,about=x=>x*(2*rnd()-1);
const kinds={plate:{box:[1.1,.03,.8],mass:19,area:.9,n:[0,1,0]},cowl:{box:[.9,.25,1.1],mass:34,area:1,n:[0,1,0]},engine:{box:[.8,.8,2.6],mass:640,area:1.9,n:[0,0,1]},wing:{box:[3.4,.3,2.2],mass:420,area:7.2,n:[0,1,0]},petal:{box:[.3,.02,.5],mass:5,area:.14,n:[0,1,0]},lamp:{box:[.1,.1,.1],mass:.7,area:.012,n:[0,0,1]}};
const make=(k,at,go,o={})=>{const q=kinds[k];return {kind:k,parts:[1],at:[...at],go:[...go],turn:quat([[1,0,0],[0,1,0],[0,0,1]]),spin:[about(6),about(6),about(6)],box:q.box,size:Math.hypot(...q.box)/2,mass:q.mass,area:q.area,n:q.n,light:Math.min(1.2,Math.max(.02,Math.pow(q.area/q.mass/.042,.7))),heat:500,...o}};
const flat={ground:()=>10,kind:()=>'rock'},go=(b,s,world=flat,hz=60,see)=>{let t=0;for(let i=0;i<s*hz;i++){t+=1/hz;const alive=fall(b,1/hz,world);see?.(b,t);if(!alive||b.lies)return {t,alive}}return {t,alive:true}};
// How fast they fall in the end
const speed=k=>{let s=0;const n=k==='plate'||k==='petal'?6:3;for(let i=0;i<n;i++){const b=make(k,[0,5000,0],[0,0,0]);go(b,20,{ground:()=>-1e5});let a=0,c=0;go(b,5,{ground:()=>-1e5},60,x=>{a-=x.go[1];c++});s+=a/c/n}return s};
const f=Object.fromEntries(Object.keys(kinds).map(k=>[k,speed(k)]));console.log('  metres a second when falling freely:',Object.entries(f).map(([k,v])=>k+' '+v.toFixed(0)).join(', '));
ok('a plate flutters down',f.plate>5&&f.plate<28,f.plate.toFixed(1));ok('an engine drops like a stone',f.engine>80,f.engine.toFixed(0));ok('a wing sails',f.wing<f.engine*.5,f.wing.toFixed(0));
// On the ground they come to rest, flat, and never gain energy from a blow
for(const k of Object.keys(kinds)){
 let rest=0,worst=0,flatN=0,up=0,most=0;const N=14;
 for(let i=0;i<N;i++){const b=make(k,[0,22+20*rnd(),0],[about(20),-10*rnd(),60+60*rnd()]);let e0=1e9;const r=go(b,45,flat,60,x=>{const h=x.box.map(v=>Math.max(.03,v/2)),I=[h[1]**2+h[2]**2,h[0]**2+h[2]**2,h[0]**2+h[1]**2].map(v=>Math.max(1e-4,.3*v)),E=[[1,0,0],[0,1,0],[0,0,1]].map(e=>turned(x.turn,e)),e=.5*(x.go[0]**2+x.go[1]**2+x.go[2]**2)+11*(x.at[1]-10)+E.reduce((s,a,k)=>s+.5*I[k]*(a[0]*x.spin[0]+a[1]*x.spin[1]+a[2]*x.spin[2])**2,0);if(e>e0*1.02+.6)up++;e0=e;if(!x.at.every(isFinite))up+=1000});if(b.lies)rest++;worst=Math.max(worst,r.t);most=Math.max(most,Math.hypot(b.at[0],b.at[2]));const n=turned(b.turn,k==='engine'?[0,0,1]:b.n);if(k==='engine'?Math.abs(n[1])<.35:Math.abs(n[1])>.8)flatN++}
 ok(k+' comes to rest',rest>=N-1,rest+' of '+N+', the last after '+worst.toFixed(1)+' s, '+most.toFixed(0)+' m on');if(k!=='lamp'&&k!=='cowl')ok(k+' lies on its broad side',flatN>=N*.7,flatN+' of '+N);ok(k+' wins no energy',up<8,up);
}
// Ice, slope, sea, lava
const far=(kind,k='engine')=>{let s=0;for(let i=0;i<8;i++){const b=make(k,[0,12,0],[0,-3,50]);go(b,60,{ground:()=>10,kind:()=>kind});s+=b.at[2]/8}return s};const a=far('rock'),i=far('ice');ok('it slides much further on ice',i>2.2*a,a.toFixed(0)+' m on rock, '+i.toFixed(0)+' m on ice');
{const b=make('engine',[0,200,0],[0,0,0]),W={ground:(x,z)=>200-1.2*z-2,kind:()=>'rock'};go(b,12,W);ok('it rolls down a steep slope',b.at[2]>25,b.at[2].toFixed(0)+' m');ok('and stays above it',b.at[1]>W.ground(b.at[0],b.at[2])-.2)}
{const said=[],b=make('plate',[0,20,0],[0,0,80]);const r=go(b,40,{ground:()=>-30,kind:(x,z,g)=>g<0?'sea':'rock',say:e=>said.push(e)});ok('one splash and it is gone',said.length===1&&said[0].type==='splash'&&!r.alive,JSON.stringify(said.map(x=>[x.type,+x.size.toFixed(2)]))+' after '+r.t.toFixed(1)+' s')}
{const said=[],b=make('engine',[0,40,0],[0,0,30]);go(b,40,{ground:()=>5,kind:()=>'lava',say:e=>said.push(e)});ok('lava takes it and heats it',said[0]?.type==='throw'&&b.heat>1200,Math.round(b.heat)+' K')}
// A blow is told, not twenty
{const said=[];for(let i=0;i<10;i++){const b=make('engine',[0,30,0],[0,-20,90]);go(b,30,{...flat,say:e=>said.push(e)})}ok('a few blows for each fall',said.length>10&&said.length<260,(said.length/10).toFixed(1)+' each, strongest '+Math.max(...said.map(x=>x.force)).toFixed(2))}
// Another frame rate gives the same picture on the whole
{const run=hz=>{seed=11;let s=0,t=0;for(let i=0;i<30;i++){const b=make('cowl',[0,40,0],[0,0,70]);t+=go(b,60,flat,hz).t/30;s+=b.at[2]/30}return [s,t]},x=run(40),y=run(165);ok('40 and 165 pictures a second agree',Math.abs(x[0]-y[0])<.25*x[0],x.map(v=>v.toFixed(1))+' against '+y.map(v=>v.toFixed(1)))}
{const B=Array.from({length:40},(_,i)=>make(Object.keys(kinds)[i%6],[about(20),60,about(20)],[about(20),0,80]));const t=performance.now();let n=0;for(let i=0;i<300;i++){for(const b of B)fall(b,1/80,flat);n++}const ms=(performance.now()-t)/n;ok('forty of them take little time',ms<1,ms.toFixed(3)+' ms a frame')}
console.log(bad?bad+' BAD':'All right');process.exit(bad?1:0);

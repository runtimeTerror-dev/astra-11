// The sea without a page: how high and how steep it is, how well a sounding of it tells where the water stands, and what a craft
// feels that touches a wave.   node tools/test/node/sea.mjs
import {SEA,STORM,seaSeed,seaTable} from '../../../src/sea/spectrum.js';
import {CELLS,PLUMB,forget,heightAt,plumbed} from '../../../src/sea/plumb.js';
import {begin,fly,keys,world} from '../lab/rig.mjs';
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))},f=(x,n=2)=>x.toFixed(n);
// ---- The common sea and the worst ----
const tall=s=>4*Math.sqrt(s.parts.reduce((a,p)=>a+p.m0,0)),steep=s=>s.parts.reduce((a,p)=>a+p.steep,0),sea=seaSeed(SEA),gale=seaSeed(STORM);
ok('waves of nine metres a second stand 2.2 m high, give or take .2',Math.abs(tall(sea)-2.2)<=.2,f(tall(sea))+' m');
ok('those of the storm 8 to 13',tall(gale)>8&&tall(gale)<13,f(tall(gale))+' m');
ok('the four squares hold slopes, the finest too',sea.parts.every(p=>p.steep>.001),sea.parts.map(p=>f(p.steep,4)).join(' ')+', together '+f(steep(sea),4));
const table=[...seaTable(SEA)],row=i=>table.slice(4*i,4*i+4);ok('without wind only the swell is left',row(0)[0]>.4&&row(0).slice(1).every(x=>x===0),row(0).map(x=>f(x)).join(' '));
ok('and more wind raises more of every wave',Array.from({length:table.length/4-1},(_,i)=>row(i+1).every((x,k)=>x>=row(i)[k])).every(Boolean));
// ---- The sounding ----
// Made up of long waves that run as water does. The grid is asked between its cells, and a moment after it was taken.
{
 const waves=Array.from({length:40},(_,i)=>{const L=3+140*((i*.618)%1)**2,a=2.85+1.4*(((i*.381966)%1)-.5),k=2*Math.PI/L;return {kx:k*Math.sin(a),kz:k*Math.cos(a),w:Math.sqrt(9.81*k),h:.012*L**.75,p:i*2.4}});
 const high=(x,z,t)=>waves.reduce((s,w)=>s+w.h*Math.sin(w.kx*x+w.kz*z-w.w*t+w.p),0),W=2*PLUMB,MID=PLUMB/2-1;
 const take=(t,at)=>{const d=new Float32Array(4*W*PLUMB);for(let j=0;j<PLUMB;j++)for(let g=0;g<2;g++)for(let i=0;i<PLUMB;i++)d[4*(j*W+g*PLUMB+i)]=high(at[2*g]+(i-MID)*CELLS[g],at[2*g+1]+(j-MID)*CELLS[g],t);plumbed(d,at,t)};
 forget();const X=139502,Z=-54932,at=[X,Z,X,Z+52];take(100,at);take(100.03,at);
 for(const [name,far,most] of [['under the craft',20,.10],['a hundred metres ahead',0,.55]]){let worst=0,sum=0,n=1000,rise=0;for(let i=0;i<n;i++){const x=far?X+2*far*((i*.618034)%1-.5):X+60*((i*.618034)%1-.5),z=far?Z+2*far*((i*.754878)%1-.5):Z+60+40*((i*.754878)%1),t=100.03+.06*((i*.5698)%1),s=heightAt(x,z,t),e=Math.abs(s.y-high(x,z,t));worst=Math.max(worst,e);sum+=e*e;rise=Math.max(rise,Math.abs(s.vy-(high(x,z,t+.01)-high(x,z,t-.01))/.02))}
  ok('it tells the height '+name+' within '+most+' m',worst<most,'worst '+f(worst,3)+', mean '+f(Math.sqrt(sum/n),3)+' m, speed upward within '+f(rise)+' m/s')}
 ok('and an answer that is too old says nothing',heightAt(X,Z,102).y===0);forget();
}
// ---- The craft and a wave ----
// One long wave, met head on at a speed, so that its crest stands so many metres over the lowest point of the hull.
const run=(v,over,{steep=.16,secs=1.2,shut=0}={})=>{
 const T=world();begin(T,0);const L=60,h=steep*L/(2*Math.PI),k=2*Math.PI/L;T.ground=()=>-80;T.sea.moved=true;
 // The crest comes at the craft from ahead.
 const c=T.craft;c.p=[0,0,0];c.v=[0,0,v];c.yaw=c.aimYaw=0;c.pitch=c.aimPitch=c.roll=0;c.speed=v;c.down=0;
 T.waves=(x,z,t)=>{const a=k*(z-L*1.05),n=Math.hypot(1,h*k*Math.sin(a));return {y:h*Math.cos(a),nx:0,nz:h*k*Math.sin(a)/n,vy:0}};
 const low=Math.min(...T.shape.touch.map(q=>q[1]));c.p[1]=h-low-over;c.last.p=[...c.p];T.events.length=0;let least=1,hull=0;const v0=v;
 keys(T);fly(T,Math.min(secs,1.6*L/Math.max(5,v)),120,()=>{hull=Math.max(hull,c.hull)});
 return {e:T.events.filter(e=>['skim','splash','crash'].includes(e.type)),hull,down:c.down,v:Math.hypot(...c.v),T}};
const says=r=>r.e.map(e=>e.type+(e.size?' '+f(e.size,1):e.force!==undefined?' '+f(e.force):'')).join(', ')+'; hull '+f(r.hull)+', down '+r.down;
let r=run(30,-1.5);ok('over the crest nothing is felt',!r.e.length&&r.hull===0,says(r));
r=run(25,.12);ok('a crest that is just touched slaps',r.e.length>0&&r.e[0].type==='skim'&&!r.down,says(r));
r=run(120,.6);ok('one met hard throws up water and hurts',r.e.some(e=>e.type==='splash')&&r.hull>.05&&!r.down,says(r));
r=run(200,4,{steep:.34});ok('a wall of water is the end',r.down>0,says(r));
r=run(0.1,.3);ok('at rest the sea lifts it and breaks nothing',!r.down&&r.hull<.05&&!r.e.some(e=>e.type==='splash'),says(r));
for(const e of run(120,.6).e)ok(e.type+' says where, which way and how fast',e.p?.length===3&&e.n?.length===3&&e.v?.length===3&&e.p.every(Number.isFinite));
console.log(bad?bad+' wrong':'All right');process.exit(bad?1:0);

import {world,fly,keys} from './rig.mjs';
let seed=+(process.argv[2]||1);const R=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const N=+(process.argv[3]||60),pick=a=>a[R()*a.length|0],f=(x,n=2)=>Number(x).toFixed(n),fin=x=>ArrayBuffer.isView(x)?[...x].every(Number.isFinite):Array.isArray(x)?x.every(fin):x&&typeof x==='object'?Object.values(x).every(v=>typeof v!=='number'&&typeof v!=='object'||fin(v)):x===null||Number.isFinite(x);
const KEYS=['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','Space','KeyX','ShiftLeft'];let worst={dt:0},count={gone:0,end:0,off:0,crash:0};const odd=[];const t0=performance.now();
for(let n=0;n<N&&performance.now()-t0<5.4e5;n++){
 const chi=pick([.9,.9,.998,-.998,.5,-.5,0,.004]),rate=pick([.01,.2,.56,.56,1,2,4]),T=world({rate,chi,kerr:chi!==0});T.timeUnit();
 const o=T.kerr.outer,r=pick([o*1.03,o*1.2,.6,.9,1.27,2,3,4.1]),h=pick([0,.01,.3,-.7,1,-1,.99999,2*R()-1]),dir=[R()-.5,R()-.5,R()-.5],l=Math.hypot(...dir),sp=pick([0,.5,2,6]),start={r:Math.max(r,o*1.02),h,phi:6.28*R(),way:dir.map(x=>x/l*sp),yaw:6.28*R(),pitch:2.6*R()-1.3};
 T.abyssAt(start);if(start.r<=T.kerr.still*1.09){T.abyss.S.u=[0,0,0]}
 let next=0,fps=60,wasGone=false,last=9,maxTwist=0,t2=0;const tag='#'+n+' spin '+chi+' rate '+rate+' r '+f(start.r,3)+' h '+f(h,3)+' v '+sp;
 fly(T,45,()=>1/fps,t=>{
  if(t>=next){next=t+.2+1.3*R();fps=pick([165,82.5,60,60,30,12,10,5]);T.input.keys.clear();for(const k of KEYS)if(R()<.28)T.input.keys.add(k);T.input.mx=(R()-.5)*.8;T.input.my=(R()-.5)*.8;if(R()<.05)T.engineSwitch()}
  const A=T.abyss,c=T.craft;
  if(A.S){const all={Sp:A.S.p,Su:A.S.u,St:A.S.t,r:A.r,h:A.h,fall:A.fall,slow:A.slow,pace:A.pace,pull:A.pull,squeeze:A.squeeze,wind:A.wind,rho:A.gas.rho,load:A.load,tide:A.tide,axes:A.axes,used:A.used,power:A.power,grip:A.grip,twist:A.twist,drag:A.drag,p:c.p,v:c.v,att:[c.yaw,c.pitch,c.roll],energy:c.energy,strain:T.hurt.strain,parts:T.hurt.parts,bodies:T.hurt.bodies.map(b=>[b.p,b.v,b.q,b.w,b.heat]),engines:T.hurt.engines,cabin:T.hurt.cabin,feel:T.feel,view:[T.view.p,T.view.axes,T.view.fov],time:T.s.time},no=Object.keys(all).filter(k=>!fin(all[k]));if(no.length||A.hold!==A.hold){odd.push(tag+' NOT FINITE '+no+' at t '+f(t)+' r '+f(A.r,4));return false}}
  if(wasGone&&!A.gone&&T.tale.stage==='fly'){odd.push(tag+' OUT AGAIN at t '+f(t));return false}
  if(A.gone&&A.S){if(wasGone&&A.r>last+1e-9){odd.push(tag+' RADIUS GROWS INSIDE at t '+f(t)+' '+last+' -> '+A.r);return false}wasGone=true;last=A.r}
  const vaxes=T.view.axes.map(v=>Math.hypot(...v));if(vaxes.some(x=>Math.abs(x-1)>1e-3)){odd.push(tag+' VIEW AXES '+vaxes);return false}
  if(T.tale.stage==='far')return false;
 });
 if(wasGone)count.gone++;if(T.hurt.dead||T.tale.stage==='far')count.end++;if(!T.abyss.on&&T.tale.stage==='fly')count.off++;if(T.events.some(e=>e.type==='crash'))count.crash++;
}
console.log('seed',process.argv[2]||1,'flights',N,JSON.stringify(count),'odd',odd.length);for(const x of odd)console.log('  ',x);

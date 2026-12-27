// What the engines do to the ground: rings of dust when one lights, powder snow and dust under a craft that hovers, furrows where the
// streams come down, what a craft that flies fast and low presses aside, sparks where it scrapes. A thin sheet runs over the ground
// (wash.glsl.js), grains rise out of it. Where dust is loose and in what colour the card finds by itself from what lies there.
// What open water does is told in sea/wash.js; where it is frozen, powder lies on it.
import {along,mix,smooth} from '../base/maths.js';
import {level} from '../base/detail.js';
import {add} from '../base/systems.js';
import {clamp,gl} from '../page/observatory.js';
import {blow,great} from './blows.js';
import {sheetJobs,SHEETS} from './wash.glsl.js';
import {shape} from './state.js';
import {drive} from '../fly/drive.js';
import {news} from '../fly/machine.js';
import {craft} from '../fly/state.js';
import {give} from '../render/draw.js';
import {burst,source} from '../render/grains.js';
import {lit} from '../render/scene.js';
import {F} from '../render/targets.js';
import {tide} from '../sea/sea.js';
import {vapour} from '../sky/vapour.js';
import {surfaceAt,wetAt} from '../world/ground.js';
import {land,landVars} from '../world/land.js';
import {winds} from '../world/winds.js';

const STEPS=[3,4,5,9]; // through the sheet, by how fine it is to be
export const blown={low:0,on:true,at:new Float32Array(4*SHEETS),how:new Float32Array(4*SHEETS),way:new Float32Array(4*SHEETS),run:new Float32Array(SHEETS),fronts:[null,null],any:false,wall:0};
const flat=(x,z)=>{const l=Math.hypot(x,z)||1;return [x/l,0,z/l]};
const iced=()=>smooth(.45,.85,tide.ice),loose=(x,z)=>wetAt(x,z)?iced():1; // how much of what lies there can fly
let S=null,next=0;const rel=new Float32Array(4*SHEETS);
// Everything that flows, made once. Dust is what lies loose: ash most, ice as powder, bare rock little.
function sources(){
 const field={shape:'field',hue:1,land:.35,soil:[0,.25,1,1],vary:.35},pair=(k,o)=>[0,1].map(()=>source(k,{...field,...o}));
 return {
  ring:source('dust',{...field,rim:.45,spread:1,fast:[2,8],lift:1.7,jitter:.6,size:[.35,1.1],life:[.9,2.6],cover:.20}),
  snow:source('mist',{...field,land:0,soil:[0,0,.1,1],rim:.35,spread:1,fast:[2,7],lift:2,jitter:.7,size:[.40,1.2],life:[1.2,3.2],cover:.17}),
  grit:source('flake',{...field,land:.1,soil:[0,0,.6,1],rim:.3,spread:1,fast:[4,17],lift:3.5,jitter:1.4,size:[.003,.009],life:[.6,1.8],cover:.9}),
  furrow:pair('dust',{soil:[-1,.25,1,1],spread:.30,fast:[10,38],lift:5,jitter:1.6,size:[.45,1.4],life:[.7,2.2],cover:.28}),
  spray:pair('flake',{land:.25,soil:[-1,.2,.8,1],spread:.22,fast:[16,60],lift:9,jitter:3,size:[.003,.011],life:[.5,1.6],cover:.9}),
  road:source('dust',{...field,soil:[-1,.25,1,1],spread:1,fast:[2,11],lift:3.6,jitter:1.8,size:[1.1,3.4],life:[1.2,3.4],cover:.12}),
  brake:pair('dust',{spread:.45,fast:[8,24],lift:4,jitter:1.4,size:[.4,1.2],life:[.8,2.4],cover:.25}),
  scrape:source('spark',{spread:.35,fast:[4,22],r:.15,size:[.004,.010],life:[.3,1.2],heat:[.55,1]}),
 };
}
// Where the wall of pressed air of Double Boost runs over the ground. What lies loose there jumps, dust and powder in puffs, crumbs of rock with them,
// and the sheet runs along under it. Low over the ground it is a wall of dust, from thirty metres a line that flits over the land.
const ahead={shape:'field',hue:1,rim:1,spread:1,jitter:1.2,vary:.35,p:[0,0,0],v:[0,0,0],r:1};
function wallOver(dt){
 const b=great.now,W=blown;if(!b||b.front<3){if(W.wall){W.how[4*3+2]=0;W.wall=0}return}
 const g=surfaceAt(b.p[0],b.p[2]),h=b.p[1]-g;if(h>=b.front||h>90){if(W.wall){W.how[4*3+2]=0;W.wall=0}return}
 // Sixty metres out it has lost most of what it had.
 const r=Math.sqrt(b.front*b.front-h*h),left=1-smooth(.55,1,b.age/b.lasts),k=.60*b.force*left*(1-smooth(12,80,h))/(1+b.front/70),o=ahead;W.wall=k;if(k<.03)return;
 o.p[0]=b.p[0];o.p[2]=b.p[2];o.r=r+1;o.sea=-.55*iced();const out=.35*b.run,n=dt*Math.min(3,.6+r/26);
 for(let i=0;i<3;i+=2)o.v[i]=(b.go?.[i]||0)*.16;
 burst('dust',1500*k*n,Object.assign(o,{land:.45,soil:[-1,.3,1,1],fast:[.3*out,out],lift:7+5*k,size:[.7,2.3],life:[.6,2],cover:.30*Math.min(1,.4+k)}),dt);
 burst('mist',900*k*n,Object.assign(o,{land:0,soil:[0,0,0,1],fast:[.2*out,.8*out],lift:7,size:[.8,2.5],life:[.9,2.6],cover:.22}),dt);
 burst('flake',4200*k*n,Object.assign(o,{land:.2,soil:[-1,.1,.6,1],fast:[.4*out,1.5*out],lift:13,size:[.004,.015],life:[.5,1.7],cover:.9}),dt);
 burst('chip',420*k*n,Object.assign(o,{land:.7,soil:[-1,.3,.2,0],fast:[.1*out,.6*out],lift:11,size:[.012,.05],life:[.7,2],cover:1}),dt);
 const R=Math.min(110,1.15*r+5);sheet(3,b.p,1+.015*r,R,R,.75*Math.min(1,k+.2*left),2,[1,0,0],.5*out,dt,r);
}
const still=()=>{for(const k in S)for(const s of [S[k]].flat())s.rate=0;blown.how.fill(0);blown.fronts.fill(null);blown.any=false};
// Sheet i lies round p, half as long as `long` along way, `wide` to each side. kind: 0 ring, 1 furrow, 2 front, 3 aside. run: metres a second.
function sheet(i,p,high,long,wide,force,kind,way,run,dt,front=0){
 const W=blown;W.run[i]=(W.run[i]+run*dt)%7700;W.at.set([p[0],p[2],surfaceAt(p[0],p[2]),high],4*i);W.how.set([long,wide,force,kind],4*i);W.way.set([way[0],way[2],W.run[i],front],4*i);
}
const stones={shape:'field',hue:1,land:.8,soil:[-1,.35,.35,0],spread:.45,jitter:1.6,vary:.35,thick:1,fast:[14,52],lift:13,size:[.018,.085],life:[.9,2.6],cover:1,go:[0,0,0],p:null,way:null,axis:null,v:null,r:2};
// A ring that runs over the ground away from p.
export function groundRing(p,force){
 const h=p[1]-surfaceAt(p[0],p[2]),k=force*(1-smooth(5,20,h))*loose(p[0],p[2]);if(k<.03)return;
 blown.fronts[next]={p:[...p],age:0,force:k};next=1-next;
 const o={shape:'field',hue:1,p,r:3.2,rim:.7,spread:1,jitter:.6,vary:.35,sea:-.55*iced()};
 burst('dust',80*k,{...o,land:.4,soil:[0,.3,1,1],fast:[5,15],lift:2.4,size:[.35,1.1],life:[.6,1.9],cover:.28*Math.min(1,k+.3)});
 burst('mist',50*k,{...o,land:0,soil:[0,0,0,1],fast:[4,12],lift:2.6,size:[.4,1.2],life:[1,2.8],cover:.19});
 burst('flake',220*k,{...o,land:.15,soil:[0,0,.5,1],fast:[9,30],lift:5,size:[.003,.010],life:[.5,1.6],cover:.9});
}
add({name:'downwash',order:-4,jobs:sheetJobs,
 ready(){S??=sources()},
 reset(why){if(why!=='round'&&S)still()},
 free(){if(S)still()},
 tick(dt,q){
  if(!S)return;const c=craft,D=drive,[X,Y,Z]=q.axes;
  if(!blown.on||c.down||c.agl>60||c.p[1]>9000){still();winds.jets=null;return}
  const air=Math.sqrt(clamp(c.rho,0,1)),wet=wetAt(q.p[0],q.p[2]),here=wet?iced():1,speed=c.speed,on=.25*(D.lit[0]+D.lit[1]+D.lit[2]+D.lit[3]);
  // What holds the craft up while it hovers is a fifth of the full thrust: that raises nothing, neither under it nor behind it.
  const more=i=>D.push[i]*smooth(.26,.48,D.push[i]);let push=0,burn=0,back=0,gas=0,white=0;for(let i=0;i<4;i++){push+=.25*more(i);burn+=.25*D.burn[i];back+=.25*D.back[i];gas+=.25*(D.push[i]+D.burn[i]);white+=.25*D.over[i]}
  // The streams carry along what flies in them.
  winds.jets=gas>.03?{at:D.at,way:D.way[0],r:D.wide*1.1,v:(26+60*gas+35*burn+70*white)*Math.min(1,4*gas)}:null;
  const ice=iced();for(const k in S)if(k!=='scrape')for(const s of [S[k]].flat())s.sea=(k==='snow'||k==='grit'||k==='spray'?-.6:-.3)*ice;
  // Hovering: the craft stands on air that is blown downward, and it spreads over the ground. At rest a few threads flee from under it, close
  // to the ground, and the ground is seen: they are all in the sheet. It takes a climb, a descent or thrust to raise a cloud.
  const near=1-smooth(2.5,17,c.agl),slow=1-smooth(9,42,speed),rest=on*slow*near*air*here,cloud=rest*(.55*smooth(.25,2.6,Math.abs(c.climb))+.80*Math.max(push,.9*back)*smooth(1.2,3.2,c.agl)),lift=.075*rest+cloud;
  const under=[q.p[0]+c.v[0]*.05,0,q.p[2]+c.v[2]*.05],r=2.6+.55*c.agl;
  for(const [s,n,at] of [[S.ring,260,0],[S.snow,150,0],[S.grit,520,.03]]){s.p=under;s.r=r;s.rate=n*(cloud+at*rest);s.v=[c.v[0]*.25,0,c.v[2]*.25]}
  // The harder it blows, the farther out it runs.
  const out=mix(2.8,6,smooth(.08,.6,lift))+1.5*c.agl;sheet(0,under,.7+.05*c.agl,out,out,1.5*lift,0,[1,0,0],7+9*lift,dt);
  // Each side has two engines, one over the other. Where their gas, opening by a tenth of its way, comes down to the ground:
  for(let i=0;i<2;i++){
   const j=2+i,a=D.at[j],w=D.way[j],h=a[1]-surfaceAt(a[0]+w[0]*8,a[2]+w[2]*8),fall=.115-w[1],s=h/Math.max(fall,.03),k=.5*(more(i)+more(j))*.55+.5*(D.burn[i]+D.burn[j])*1.5+.5*(D.over[i]+D.over[j])*1.5;
   const force=clamp(k,0,3.4)*(1-smooth(22+40*white,72+60*white,s))*air*(h>-1?1:0),p=along(a,w,Math.max(2,s)),e=flat(w[0],w[2]);p[1]=0;
   const fast=clamp(speed/120,0,1),f=S.furrow[i],y=S.spray[i],dry=loose(p[0],p[2]);
   for(const [o,n] of [[f,mix(330,620,fast)],[y,mix(500,1100,fast)]]){o.p=p;o.way=e;o.axis=e;o.r=3+.22*s;o.thick=.8+.10*s;o.rate=n*force*dry;o.v=[c.v[0]*.06,0,c.v[2]*.06]}
   f.fast[0]=8+14*k;f.fast[1]=22+26*k;f.cover=.18+.10*Math.min(1.4,k);
   // Double Boost tears stones out of the ground as well, and they jump behind it.
   if(white>.05&&force*dry>.1){const o=stones;o.p=p;o.way=e;o.axis=e;o.r=2.4+.16*s;o.v=o.go;for(let n=0;n<3;n+=2)o.go[n]=c.v[n]*.10;burst('chip',210*white*force*dry*dt+Math.random(),o,dt)}
   sheet(1+i,along(p,e,.25*s+9*white),1.3,8+.55*s,2.4+.11*s,1.1*Math.min(2,force)*dry,1,e,24+34*k,dt);
  }
  // Thrust against the way blows it up before the craft, to both sides.
  for(let i=0;i<2;i++){
   const s=i?1:-1,b=.5*(D.back[i]+D.back[2+i]),h=c.agl,e=flat(Z[0]*.7+X[0]*s*.7,Z[2]*.7+X[2]*s*.7),p=along(along([q.p[0],0,q.p[2]],[X[0],0,X[2]],s*(2.2+.5*h)),[Z[0],0,Z[2]],-2+.6*h),o=S.brake[i];
   o.p=p;o.way=e;o.axis=e;o.r=2.6+.2*h;o.thick=1.6;o.rate=480*b*(1-smooth(5,16,h))*air*loose(p[0],p[2]);o.v=[c.v[0]*.3,0,c.v[2]*.3];
  }
  // Fast and low: the pressure of the craft itself, thrown out to both sides.
  const sweep=(1-smooth(3,15,c.agl))*smooth(26,130,speed)*air*here,nose=flat(Z[0],Z[2]);
  // It comes off the ground in gusts, now more on this side and now on that, or the road of dust would have the edges of a wall.
  const run=blown.run[5],sway=1.7*Math.sin(run*.045)+1.1*Math.sin(run*.117+1),room=1+.25*Math.sin(run*.031+2)+.17*Math.sin(run*.083),gust=.75+.42*Math.sin(run*.057+.5)+.28*Math.sin(run*.149);
  Object.assign(S.road,{p:along(along([q.p[0],0,q.p[2]],nose,-14),[nose[2],0,-nose[0]],sway),axis:[nose[2],0,-nose[0]],r:6*room,thick:7,rate:430*sweep*Math.max(.1,gust)*(1+.6*c.drift),v:[c.v[0]*.10,0,c.v[2]*.10]});
  sheet(5,along([q.p[0],0,q.p[2]],nose,-6),1.5,11,5.5,sweep*(1+.6*c.drift),3,[-nose[0],0,-nose[2]],speed,dt);
  blown.low=Math.max(lift,sweep);
  // A wing that scrapes the ground as it drifts. Where the hull touches rock, craft/wreck.js knows the place.
  S.scrape.rate=0;
  if(c.drift>.5&&speed>30&&!wet&&c.agl<5){
   const side=Math.sign(c.slip||1),low=shape.touch.reduce((a,b)=>X[1]*(b[0]-a[0])+Y[1]*(b[1]-a[1])+Z[1]*(b[2]-a[2])<0?b:a),p=along(along(along(q.p,X,low[0]),Y,low[1]-.05),Z,low[2]);p[1]=Math.max(p[1],surfaceAt(p[0],p[2])+.05);
   Object.assign(S.scrape,{rate:190,p,v:c.v.map(x=>x*.62),way:[-Z[0]+X[0]*side*.5,.5,-Z[2]+X[2]*side*.5]});
  }
  wallOver(dt);
  blown.fronts.forEach((o,i)=>{
   if(!o||i===0&&blown.wall)return;o.age+=dt;if(o.age>1.7){blown.fronts[i]=null;blown.how[4*(3+i)+2]=0;return}
   const f=1.2+15*o.force**.5*(1-Math.exp(-1.9*o.age));sheet(3+i,o.p,1.1,20,20,1.5*o.force*Math.exp(-2.4*o.age)*(1-smooth(1.1,1.7,o.age)),2,[1,0,0],14*Math.exp(-1.5*o.age),dt,f);
  });
  for(const e of news){
   if(e.type==='ignite'||e.type==='relight'){const p=along(D.at[e.i],D.way[e.i],2.6);groundRing(p,.55);blow(along(D.at[e.i],D.way[e.i],1),.35,{from:.5,lasts:.35})}
   if(e.type==='burner'&&e.on){const p=along(D.at[e.i],D.way[e.i],4);groundRing(p,1);blow(along(D.at[e.i],D.way[e.i],1.5),.8)}
  }
 },
 glow(c,e){
  let any=0;if(!e.flip&&S)for(let i=0;i<SHEETS;i++)any=Math.max(any,blown.how[4*i+2]);if(any<=.02)return;
  rel.set(blown.at);for(let i=0;i<SHEETS;i++){rel[4*i]-=c.eye[0];rel[4*i+1]-=c.eye[2]}
  gl.enable(gl.CULL_FACE);gl.frontFace(gl.CCW);gl.cullFace(gl.BACK);gl.bindVertexArray(null);
  give(F.P.washSheet,{spot:F.spot,curls:vapour.curl,soil:land.soil,height:land.height,...F.skyMaps},{...e.shared,aim:c.aim,...landVars(c.eye),sheetAt:rel,sheetHow:blown.how,sheetWay:blown.way,washAir:[lit.sun,lit.open,1/F.iw,1/F.ih],washFine:[STEPS[level('grains')],iced()]});
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,14,SHEETS);gl.disable(gl.CULL_FACE);
 }});

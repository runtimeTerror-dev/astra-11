// The gas and the violence close around the craft, from half a metre to a few kilometres.
// Everything here lives in the axes of the craft and in metres. What moves with the gas is
// kept in the axes of the disk, so that it stays where it is when the craft turns.
import {along,cross3,dot3,ease,len3,mix,smooth,unit} from '../base/maths.js';
import {atlas,clamp,full,gl,PI,strands} from '../page/observatory.js';
import {craftKit} from './craft.js';
import {EACH,jobs,JOINTS,K,LINKS,M,RAYS,RINGS,STEPS,THREADS,TWIGS} from './plasma.glsl.js';
import {engineGone} from './hurt.js';
import {hurt,mouths,shape} from './state.js';
import {drive} from '../fly/drive.js';
import {craft,view} from '../fly/state.js';
import {fromDisk} from '../hole/abyss.js';
import {close} from '../hole/close.js';
import {asSeen} from '../hole/eye.js';
import {abyss} from '../hole/state.js';
import {air,give,vertexArray} from '../render/draw.js';
import {iris} from '../render/resolve.js';
import {F} from '../render/targets.js';
import {surfaceAt} from '../world/ground.js';
import {rng} from '../world/home.js';

// ---- State.
const N=148,S={P:new Float32Array(3*N),seed:new Float32Array(N),size:new Float32Array(N),len:new Float32Array(N),wide:new Float32Array(N),kind:new Uint8Array(N),out:new Float32Array(12*N),ready:false};
// What the sky shows on the average where nobody measures it.
const PLAIN=.36;
const now={glare:PLAIN,amid:[1,.6,.3],X:[1,0,0],W:[0,0,1],path:0,own:0,sky:0,hist:new Float32Array(17),histAt:0,beat:new Float32Array(32),hits:Array.from({length:8},()=>({p:[0,0,0],born:-9})),hit:0,height:3,V:{},on:false,last:0,wait:0,owed:0,due:0,flash:0,grown:1,hard:0};
const BURSTS=56,ARCS=14,TRAILS=76,LINES=30,ropes=[],flames=[],threads=[],drawn=[],wounds=[],bursts=[],arcs=[],plumes=[],lights=[],smoulder=new Map();
let late=0;
const buf={burst:new Float32Array(16*BURSTS),arc:new Float32Array(16*ARCS),trail:new Float32Array(20*TRAILS),line:new Float32Array(24*LINES)},lamps=new Float32Array(64);
const grid=(a,b)=>{const e=[];for(let i=0;i<a;i++)for(let j=0;j<b;j++){const o=i*(b+1)+j;e.push(o,o+1,o+b+1,o+1,o+b+2,o+b+1)}return new Uint16Array(e)};
const R=Math.random,any=k=>(R()-.5)*2*k;
let mesh=null;
// The card makes a shader ready when it is first used. That happens while the flight is loaded.
let warmed=false;
function warm(){
 if(warmed||!F.P?.gasLamp||!F.lit)return;warmed=true;
 const g=k=>gl.getParameter(k),f=g(gl.FRAMEBUFFER_BINDING),w=g(gl.VIEWPORT),was=[gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE].map(k=>[k,gl.isEnabled(k)]),mask=g(gl.DEPTH_WRITEMASK),maps={strands,gas:atlas,solid:{tex:F.depth.tex},done:F.past[0]};
 gl.enable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(false);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
 for(const [to,late] of [[F.lit,0],[full,1]]){
  gl.bindFramebuffer(gl.FRAMEBUFFER,to.f);gl.viewport(0,0,2,2);if(late)gl.blendFunc(gl.ONE,gl.ONE);
  for(const [k,p] of late?[['burst','gasSpark'],['arc','gasArc'],['','gasLamp']]:[['stream','gasStream'],['sheath','gasSheath'],['line','gasLine'],['trail','gasTrail']]){
   give(F.P[p],maps,{});gl.bindVertexArray(k?mesh[k].vao:null);if(mesh[k]?.count)gl.drawElementsInstanced(gl.TRIANGLES,3,gl.UNSIGNED_SHORT,0,1);else if(k)gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1);else gl.drawArrays(gl.TRIANGLES,0,3);
  }
 }
 gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(...w);for(const [k,on] of was)on?gl.enable(k):gl.disable(k);gl.depthMask(mask);
}
function build(){
 const Q=rng(90125);mesh={};const inst=(data,div,n)=>{const buffer=gl.createBuffer();return {buffer,vao:vertexArray([{buffer,data,usage:gl.DYNAMIC_DRAW,attrs:Array.from({length:n},(_,i)=>[i,4,4*n,4*i,div])}],null)}};
 {const e=grid(M,K);mesh.stream={count:e.length,buffer:gl.createBuffer()};mesh.stream.vao=vertexArray([{buffer:mesh.stream.buffer,data:S.out,usage:gl.DYNAMIC_DRAW,attrs:[[0,4,12,0,1],[1,4,12,4,1],[2,4,12,8,1]]}],e)}
 {const e=grid(RINGS,RAYS);mesh.sheath={count:e.length,vao:vertexArray([],e)}}
 mesh.burst=inst(buf.burst,EACH,4);mesh.arc=inst(buf.arc,TWIGS,4);mesh.trail=inst(buf.trail,1,5);mesh.line=inst(buf.line,THREADS,6);
 // Every distance from three metres to a kilometre and a half has its share. Most are veils, some bundles, few bright wires.
 for(let i=0;i<N;i++){S.seed[i]=Q();S.size[i]=2.5*Math.pow(2,9.3*(i+Q())/N);const k=Q();S.kind[i]=k<.5?0:k<.82?1:2}
}
const shownSpeed=(b,G)=>Math.min(3e4,4500*Math.pow(b*G,1.5)+20*b);
// ---- Places on the hull: the craft's own list of pieces, where the wings have them.
const SKIN={plate:1,vane:1,fin:1,flap:1,cowl:1,nozzle:1,glass:1,lamp:.3,aerial:.3,door:1},POINTED={vane:1,fin:1,flap:1,nozzle:1,aerial:1};
let hullOf=null,skin=[],points=[],areas=[];
function pieces(){
 const p=craftKit.posed;if(p===hullOf)return p;
 hullOf=p;skin=[];points=[];areas=[];let sum=0;
 p.forEach((e,i)=>{if(!SKIN[e.kind])return;skin.push(i);sum+=Math.sqrt(e.area||.05)*SKIN[e.kind];areas.push(sum);if(POINTED[e.kind])points.push(i)});return p;
}
const still=i=>hurt.parts[i]?.on!==false;
// Half of what a piece measures the way it faces. Its size is kept in the axes it was built in, so the wings must not have turned the way.
const thick=i=>Math.abs(dot3(craftKit.pieces[i].size,craftKit.pieces[i].out||[0,1,0]));
// Somewhere on the outer face of a piece.
const face=e=>{const o=e.out,s=e.size,d=Math.abs(o[0]*s[0])+Math.abs(o[1]*s[1])+Math.abs(o[2]*s[2]),r=[any(s[0]),any(s[1]),any(s[2])],k=dot3(r,o);return e.at.map((x,i)=>x+r[i]+o[i]*(d-k))};
// A piece of skin that looks into the wind.
function windward(w,tries=5){
 pieces();let best=-1,most=.12;
 for(let n=0;n<tries;n++){const x=R()*areas[areas.length-1];let a=0,b=areas.length-1;while(a<b){const m=a+b>>1;if(areas[m]<x)a=m+1;else b=m}
  const i=skin[a],k=-dot3(hullOf[i].out,w)*(.6+.4*R());if(k>most&&still(i)){most=k;best=i}}
 return best;
}
// ---- What happens.
// kind: 0 a grain that strikes, 1 metal that tears, 2 drops, 3 glass, 4 a flare in the gas.
function burst(kind,at,out,force,o={}){
 if(bursts.length>=BURSTS){let k=0,least=1e9;bursts.forEach((e,i)=>{const v=(1-(now.own-e.born)/e.lasts)*e.force*e.part;if(v<least){least=v;k=i}});bursts.splice(k,1)}
 bursts.push({kind,at,out,force,lasts:[.13+.55*force,1.65,1.65,1.95,.3][kind],seed:Math.floor(R()*4096)/4096,span:.05,part:1,line:[0,0,0],born:now.own,lit:now.sky,wind:(420+900*Math.min(1,abyss.wind.speed)*R())*now.wet,...o});
 if(force<=.12||kind>2||o.dim)return;
 light(along(at,out,.25),kind===1?[22,14,7]:[14,11,8],force*(kind===1?1.2:.9),kind===1?.07:.035);if(kind===1)light(along(at,out,.3),[22,10,3.4],force*.4,.13,true);
}
// A grain of the gas bursts on the metal: a flash, sparks, and vapour that the wind draws out.
function hit(at,out,force){
 burst(0,at,out,force,{part:clamp(.10+.6*force,.05,1)});
 plume(at,out.map(x=>x*(4+9*force)),{wide:.04+.06*Math.sqrt(force),life:.09+.10*R(),T:4600+2200*R(),light:1.6*Math.sqrt(force),lasts:.025+.035*force,take:.06,spread:.06,flutter:.6,wind:1200,tall:1.5});
}
// Over the planet a blow is a blow, not the storm of the disk: its flash lights the metal round it and not all of the craft.
const light=(at,rgb,power,life,slow)=>{if(lights.length>28)lights.shift();lights.push({at,rgb,power:power*(abyss.on?1:.12),life,slow,born:slow?now.own:now.sky})},since=e=>(e.slow?now.own:now.sky)-e.born,since0=e=>now.sky-e.born;
function arc(a,b,out,force,o={}){if(arcs.length>=ARCS)arcs.shift();const L=len3(a.map((x,i)=>x-b[i]));arcs.push({a,b,out,force,seed:R(),life:.09+.22*R(),bow:.10+.16*R(),rag:1,wide:1,L,born:now.sky,...o})}
function plume(at,way,o){plumes.push({at,way,wide:.2,life:.5,T:2600,light:1,smoke:0,seed:R(),wind:500,take:.05,spread:.05,flutter:.35,born:now.own,lasts:1,...o,smoke:(o.smoke||0)*now.wet});if(plumes.length>90)plumes.shift()}
// Where nothing carries it off, what has melted is drawn out along the tide in threads.
function draw_(at,n,big){if(drawn.length>13)drawn.shift();drawn.push({at:[...at],n,big,seed:R(),life:6+5*R(),born:now.sky,fast:.7+.6*R(),bias:any(.35)})}
// How fast the tide draws apart what flies free, a second.
const tide=()=>now.V.rack?.[3]||0;
// Half axes of the room that the shield keeps free around the craft.
const bubble=()=>shape.hi.map((x,k)=>(x-shape.lo[k])/2+now.height);
const longest=e=>{const s=e.size,i=s.indexOf(Math.max(...s));return [0,1,2].map(k=>k===i?s[i]:0)};
const place=i=>pieces()[i]||null;
function spark(force,want){
 // The wind drives a current through the hull, across itself and across the field that comes with it.
 const P=pieces(),w=now.w||[0,0,-1],E=unit(cross3(w,now.b||[0,1,0]));if(!points.length)return;
 const i=points[R()*points.length|0];if(!still(i))return;const e=P[i],k=want??R();
 if(k<.42){
  // Along the skin, from one piece to another that faces the same way.
  let best=-1,least=9;for(let n=0;n<14;n++){const j=skin[R()*skin.length|0],f=P[j];if(j===i||!still(j)||dot3(f.out,e.out)<.35)continue;const l=len3(f.at.map((x,m)=>x-e.at[m])),v=Math.abs(l-1.1-R());if(v<least){least=v;best=j}}
  if(best<0||least>1.6)return;const f=P[best],up=(x,i)=>along(x.at,x.out,.05+thick(i)),slide=longest(e).map(x=>x*any(3));
  arc(up(e,i),up(f,best),unit(along(e.out,f.out,1)),force*.75,{bow:.05,rag:.62,wide:.75,run:slide,life:.12+.24*R()});return;
 }
 if(k<.84){
  let best=-1,most=.5;for(let n=0;n<9;n++){const j=points[R()*points.length|0];if(j===i||!still(j))continue;const d=P[j].at.map((x,m)=>x-e.at[m]),l=len3(d);if(l<.5||l>4.6)continue;const v=Math.abs(dot3(d,E))/l+.5*(1-l/4.6)+.3*R();if(v>most){most=v;best=j}}
  if(best>=0){const f=P[best];arc(along(e.at,e.out,.05),along(f.at,f.out,.05),unit(along(along([0,0,0],e.out,1),f.out,1).map(x=>x+any(.2))),force)}return;
 }
 const l=1.4+3.4*R(),to=e.at.map((x,m)=>x+(e.out[m]*.8+w[m]*.75+any(.45))*l);arc(along(e.at,e.out,.04),to,unit(e.out.map(x=>x+any(.6))),force*1.2,{bow:.12,rag:1.35,wide:-1.15,life:.07+.14*R()});
}
// The last current of what has torn away. It ends on something that conducts: a piece that still stands, the ground if that is close, and in the
// storm of the disk the gas itself.
function parting(at,n,w,q,gone){
 // One at a time from one place: two between the same ends would stand there as a ring.
 if(arcs.some(a=>now.sky-a.born<.5&&len3(along(a.a,at,-1))<.6))return;
 const o={life:.12+.15*R(),bow:.10+.06*R(),rag:.9};
 if(now.wet>.1)arc(along(at,n,.04),along(along(at,n,.5+R()),w,.8+R()),n,1.1,{...o,rag:1.4,wide:-1});
 else if(q&&!abyss.on){
  const p=[0,1,2].map(i=>q.p[i]+q.axes[0][i]*at[0]+q.axes[1][i]*at[1]+q.axes[2][i]*at[2]),x=any(.4),z=any(.4),down=p[1]-surfaceAt(p[0]+x,p[2]+z);
  if(down>.15&&down<2.2){const d=[x,-down,z];arc(along(at,n,.04),at.map((v,i)=>v+dot3(q.axes[i],d)),unit([n[0],.1,n[2]+.01]),1.1,o);return}
 }
 const P=pieces(),far=.7+.9*R();let best=-1,least=1.4;
 for(let k=0;k<24;k++){const j=skin[R()*skin.length|0];if(j===gone||!still(j))continue;const v=Math.abs(len3(P[j].at.map((x,m)=>x-at[m]))-far);if(v<least){least=v;best=j}}
 if(best<0)return;const f=P[best],to=f.at.map((x,m)=>x+f.out[m]*(.04+thick(best)));
 arc(along(at,n,.04),to,unit(along(along([0,.01,0],n,1),f.out,1)),1.1,o);
}
function event(e,q){
 const w=now.w||[0,0,-1],P=pieces(),f=clamp(e.force??.6,.05,4);
 if(e.type==='impact'){const n=e.n||unit(e.at);hit(along(e.at,n,.03),unit(along(n,w,-.25)),f);if(hurt.shield>.05)strikeAt(e.at)}
 else if(e.type==='arc'){const a=place(e.from),b=place(e.to);if(a&&b)arc(along(a.at,a.out,.05),along(b.at,b.out,.05),unit(along(along([0,0,0],a.out,1),b.out,1.01)),1.2*f)}
 else if(e.type==='break'||e.type==='tear'){
  const g=place(e.part),at=e.at||g?.at||[0,0,0],n=g?.out||unit(along(at,w,.01)),l=g?longest(g):[.3,0,0],big=g?clamp(Math.sqrt(g.area||.3),.2,2):.6;
  burst(1,at,unit(along(n,w,.5)),clamp(.5+f*.6*big,.3,3),{span:.3*big,line:l});if(g?.kind==='glass')burst(3,at,n,.8,{span:big*.4,line:l});
  if(g){if(wounds.length>9)wounds.shift();wounds.push({up:g.parent??-1,at,n,l,big,r:R(),born:now.own})}
  // Its vapour trails down the wind. Near the horizon, where there is none, the tide draws it out both ways.
  if(now.wet>.1||tide()<.45)plume(at,along(w,n,6),{wide:.10+.12*big,life:.5,T:3300,light:2.6,smoke:.35,lasts:.9+R(),spread:.05});
  else draw_(at,n,big);
  if(hurt.electric>.12&&R()<(e.type==='tear'?.3:.6))parting(at,n,w,q,e.part);
 }
 else if(e.type==='crack')burst(3,e.at||along(shape.seat,[0,.4,1],.5),[0,.8,.4],.4,{part:.35,span:.2,line:[.2,0,0]});
 else if(e.type==='engineOut'){if(engineGone(e.i))return;const E=mouths.at[e.i];burst(1,E,[0,.3,-1],2.2,{span:.35,line:[.3,0,0]});plume(E,[0,0,-14],{wide:.42,life:.8,T:3000,light:3.2,smoke:.6,lasts:2.4,spread:.09})}
 else if(e.type==='engineOn'){const E=mouths.at[e.i];plume(E,[0,0,-38],{wide:.36,life:.30,T:7000,light:1.7,blue:.85,lasts:.24,spread:.10,flutter:1,tall:2});light(E,[9,12,22],1.1,.16)}
 // The blow of Double Boost: here there is gas to be thrown. It leaves the tail as a ring of fire, the shield rings, and currents run over the wings.
 else if(e.type==='over'&&e.step==='light'){
  if(!(now.wet>.05))return;const k=now.wet*(e.again?.6:1);now.flash=Math.max(now.flash,.7*k);
  for(let i=0;i<4;i++){strike([any(4),any(2),6],w,-1.1+.3*R(),.4*R(),2*PI*R());spark(1.2,.42+.4*R())}
  // Rags of it, no two alike, and most of them short: a wreath of even ones would be a spider.
  for(let i=0;i<11;i++){const a=2*PI*(i+R())/11,c=Math.cos(a),s=Math.sin(a),v=(6+16*R())*k;plume([2.4*c+any(.6),1.4*s+any(.4),-4.6-1.8*R()],[v*c,v*s,-260-220*R()],{wide:.06+.10*R(),life:.08+.08*R(),T:4300+2600*R(),light:2.2*k,lasts:.03+.05*R(),take:.09,spread:.16,flutter:.35,tall:1.6,wind:1600})}
 }
 else if(e.type==='cough'){const E=mouths.at[e.i];plume(E,[0,0,-26],{wide:.36,life:.4,T:4200,light:3.4,smoke:.15,lasts:.22,spread:.10});light(E,[24,14,7],1,.12)}
 else if(e.type==='burnt')for(let i=0;i<8;i++){const k=windward(w);if(k>=0)burst(2,face(P[k]),P[k].out,.7,{part:.3,span:.3})}
 else if(e.type==='short')for(let i=0;i<3;i++)spark(.8,.1);
 else if(e.type==='shield'){
  now.flash=e.up?.35:1;if(e.up)now.grown=.04;else{
   for(let i=0;i<5;i++)spark(1.3,.5+.4*R());
   // What stood before it is blown away in shreds.
   const E=bubble();
   for(let i=0;i<11;i++){const m=.15+.75*R(),n=unit(w.map((x,k)=>-x*(1-m)+any(1)*m)),at=n.map((x,k)=>x*E[k]);plume(at,n.map(x=>x*30),{wide:.06+.20*R()*R(),life:.10+.14*R(),T:6000+4000*R(),light:1.1,lasts:.03+.06*R(),take:.05,spread:.035,flutter:1.2,tall:1.5,wind:1500})}
  }
 }
 else if(e.type==='end')for(let i=0;i<9;i++){const g=P[skin[R()*skin.length|0]],at=face(g);burst(1,at,g.out,1.6+R(),{span:.5,line:longest(g)});if(now.wet<.1&&tide()>=.45)draw_(at,g.out,1)}
}
// Streams keep together: some ways are crowded and others stay empty, and that drifts.
const crowd=(a,x)=>Math.sin(a+1.1*Math.sin(x*.31)+x*.23)+Math.sin(2*a-x*.41+1.7)+.8*Math.sin(3*a+x*.57+4)+.5*Math.sin(5*a-x*.33);
// A strand that has gone by comes again somewhere else, upstream.
function sow(i,u,anywhere){
 let a=0,best=-9;for(let n=0;n<4;n++){const t=2*PI*R(),k=crowd(t,now.path/Math.max(30,u*1.5)+S.size[i]*.02);if(k>best){best=k;a=t}}
 // Its middle keeps off the line that ends at the craft, or it would be spread all around the shield.
 const r=S.seed[i]=R(),r1=(r*7.13)%1,z=S.size[i],k=S.kind[i],wide=S.wide[i]=z*(k===0?.16+.34*r1:k===1?.05+.13*r1:.010+.022*r1),b=Math.max(z*(.6+.9*R()),wide*3.2),reach=S.size[i]*20+50,len=S.len[i]=Math.max(z*(7+9*R()),u*(.36+.7*R()*R())),s=anywhere?(2*R()-1)*(reach+len/2):-(reach+len/2)*(1+.2*R());
 S.P[3*i]=Math.cos(a)*b;S.P[3*i+1]=Math.sin(a)*b;S.P[3*i+2]=s;
}
const CLUMPS=[[1,.3,.5],[2.3,1.9,.35],[4.1,4.4,.25],[.43,2.7,.5]];
function frame(c,q,dt){
 if(!mesh)build();if(!dt)return; // halted: it all stands as it was, and nothing flickers
 const A=abyss,own=dt*A.slow,seen=A.on||hurt.lost>0,on=now.on=A.on&&A.gas.rho>.0005;now.gust??=1;
 // The hull as it is drawn stands between the lens and the axes of the disk.
 const toWorld=[[1,0,0],[0,1,0],[0,0,1]].map(e=>fromDisk(e,craft.p[0],craft.p[2])),turn=q.axes.map(a=>toWorld.map(e=>dot3(a,e))),mine=p=>[dot3(turn[0],p),dot3(turn[1],p),dot3(turn[2],p)];
 now.own+=own;now.sky+=dt;now.lap=own;now.seen=seen;
 // How bright the gas behind it shows in the picture: the near sky has an exposure of its own. Before a bright field the
 // gas close by, which is the same gas, has to shine and to hide accordingly, or it would drown.
 {const C=typeof close==='object'&&close?.on?close:null,l=C?Math.min(4,C.light*C.gain||0):PLAIN;now.glare+=(l-now.glare)*ease(2,dt);const g=C?.glow;if(g&&g[0]>0)for(const [k,most] of [[1,.62],[2,.34]])now.amid[k]+=(clamp(g[k]/g[0],.05,most)-now.amid[k])*ease(2,dt)}
 now.wet=smooth(.0005,.05,A.gas.rho)*smooth(.05,.3,A.wind.speed)*(A.on?1:0);
 // A new flight, or an earlier time than before: nothing of what was is left.
 if(A.own<now.since-.5){bursts.length=plumes.length=drawn.length=flames.length=wounds.length=0;smoulder.clear()}now.since=A.own;
 if(!seen){warm();if(bursts.length)bursts.length=0;arcs.length=plumes.length=lights.length=ropes.length=flames.length=threads.length=drawn.length=wounds.length=0;S.ready=false;return}
 const v=A.wind.v,b=Math.max(A.wind.speed,1e-3),G=A.wind.G,u=shownSpeed(b,G),rho=A.gas.rho;
 // The wind over the axes of the disk. The less there is of it, the slower the strands turn after it.
 const blow=[0,1,2].map(k=>v[0]*A.axes[0][k]+v[1]*A.axes[1][k]+v[2]*A.axes[2][k]),
  // It comes from where the picture shows the gas that comes. By the wind of the craft alone, that is so much faster than the eye of the picture, the streaks flew out of the black.
  B=A.wind.speed>1e-3?A.on&&A.eye?asSeen(unit(blow),A.S,A.eye):unit(blow):now.W,W=S.ready?unit(now.W.map((x,k)=>mix(x,B[k],ease(Math.min(9,.15+u*.04),own))+1e-6)):B;
 let X=along(now.X,W,-dot3(now.X,W));X=len3(X)<.01?unit(cross3(Math.abs(W[2])<.9?[0,0,1]:[1,0,0],W)):unit(X);const Y=cross3(W,X);now.X=X;now.W=W;
 const w=now.w=mine(W),go=u*own;now.path+=go;
 // Density along the wind, from what came to what is coming.
 const step=.4/15.5;now.histAt+=own;while(now.histAt>step){now.histAt-=step;now.hist.copyWithin(1,0);now.hist[0]=rho}
 const f=now.histAt/step;
 for(let j=0;j<16;j++){now.beat[15-j]=mix(j?now.hist[j-1]:rho,now.hist[j],1-f);now.beat[16+j]=A.gas.ahead?A.gas.ahead[j]:rho}
 const wave=Math.max(260,u*1.7)/2/PI,clump=x=>{let y=0;for(const [k,o,a] of CLUMPS)y+=a*Math.sin(x*k+o+1.3*Math.sin(x*k*.37+o*2));return Math.exp(y*A.gas.rough*(A.gas.ahead?1:2.6))};
 for(let j=0;j<32;j++)now.beat[j]*=clump((now.path+u*(j/31*2-1)*.4)/wave);
 // Without wind nothing comes and nothing goes: one density all round, or a line through the craft would cut the sky.
 const calm=1-smooth(4,40,u);if(calm>0)for(let j=0;j<32;j++)now.beat[j]=mix(now.beat[j],rho,calm);
 const here=now.gust=now.beat[16]/Math.max(rho,1e-6);
 // The craft feels a mean over some way around it, ahead each strand counts for itself. Both sides meet at the craft, or a plane through it would cut the sheets.
 {const gap=now.beat[15]-now.beat[16];for(let j=0;j<16;j++)now.beat[16+j]=Math.max(0,now.beat[16+j]+gap*(1-smooth(0,15,j)))}
 // Double Boost drives the craft into the gas like a plough. hard: how hard, by the thrust and by how much gas there is. Everything below that tells of the
 // load answers to it: the wave before the nose stands brighter and farther out, currents run over the hull, sheets of it tear off the wings.
 const hard=now.hard+=((on?(craft.over||0)*now.wet:0)-now.hard)*ease(9,own);
 const up=hurt.shield,ram=A.load.ram*here*(1+1.6*hard)+.35*hard,burn=A.load.burn;
 now.height+=(mix(.5,3,Math.sqrt(up))*(1+.45*hard)-now.height)*ease(6,own);
 now.flash*=Math.exp(-own*7);now.grown=Math.min(1,now.grown+own*.74);
 if(on){
  // A clump that arrives strikes the shield.
  now.wait-=own;
  if((here>1.25&&here>now.last*1.004||R()<hard*own*9)&&now.wait<0&&up>.02){const a=2*PI*R(),r=.55*Math.sqrt(R());now.wait=.1+.25*R();strike(mine(X),w,-1.3+r*r*.9,r,a)}
  now.last=here;
  // Their places are kept across and along the wind. When it turns, the long strands turn with it.
  const fresh=!S.ready,dx=dot3(B,X)*go,dy=dot3(B,Y)*go,ds=dot3(B,W)*go;S.ready=true;
  for(let i=0;i<N;i++){
   const o=3*i,e=12*i,z=S.size[i],P=S.P,reach=z*20+50;P[o]+=dx;P[o+1]+=dy;P[o+2]+=ds;
   // Behind the craft the white streams drive it apart.
   if(hard>.02&&P[o+2]>0){const k=1+own*hard*3.4*Math.exp(-Math.hypot(P[o],P[o+1])/45);P[o]*=k;P[o+1]*=k}
   let side=Math.hypot(P[o],P[o+1]);if(fresh||P[o+2]-S.len[i]/2>reach||side>z*4||P[o+2]<-(reach+S.len[i])*1.4){sow(i,u,fresh);side=Math.hypot(P[o],P[o+1])}
   S.out.set(mine([0,1,2].map(k=>X[k]*P[o]+Y[k]*P[o+1]+W[k]*P[o+2])),e);const r=S.seed[i],r2=(r*31.7)%1,k=S.kind[i],wide=S.wide[i];
   S.out[e+3]=r;S.out[e+4]=wide;S.out[e+5]=S.len[i];S.out[e+6]=Math.max((k===2?160:45)*wide,(k===2?1:2.4)*u);S.out[e+7]=reach;
   S.out[e+8]=k===0?.018+.03*r2:k===1?.05+.08*r2:.012;S.out[e+9]=(k===0?.34:k===1?.5:1.5)*Math.exp(1.5*(r2-.6))*smooth(1.9,3,side/wide)*smooth(4,3.2,side/z)/(1+u/(360*z))*(1+.8*hard*Math.exp(-side/60));S.out[e+10]=k;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,mesh.stream.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,S.out);
  // What gets past the shield strikes the plates. Grains of the clumps burst on them.
  const bare=clamp(1-up*1.15,0,1);now.due+=own*Math.min(34,30*Math.pow(ram,.5))*bare*bare;
  while(now.due>1){now.due--;const i=windward(w);if(i<0)continue;const e=pieces()[i],F=.10+.9*Math.pow(R(),5)*Math.min(2.2,.5+Math.sqrt(ram));hit(face(e),unit(along(e.out,w,-.15).map(x=>x+any(.25))),F)}
  // Currents. The field turns slowly, and with it the way they take.
  const T=now.path/Math.max(200,u*2.2);now.b=mine([Math.sin(T*.7+1),Math.cos(T*.53),Math.sin(T*.31+2)]);const L=A.load.field*Math.sqrt(here);
  now.owed+=own*(Math.min(11,3.4*Math.pow(Math.max(0,L-.2),1.35))*(.22+.78*bare)+7*hard);
  while(now.owed>1){now.owed-=.4+1.2*R();spark(clamp(.35+.5*L*R()+.35*hard,.3,1.6))}
  // Lumps of it burst on the shield before the nose, and the wind sweeps their sparks past the lens.
  if(R()<own*16*hard&&up>.05){const E=bubble(),a=2*PI*R(),m=.75*Math.sqrt(R()),p=mine([0,1,2].map(k=>-W[k]*Math.sqrt(1-m*m)+(X[k]*Math.cos(a)+Y[k]*Math.sin(a))*m));burst(0,p.map((x,k)=>x*E[k]*.98),unit(p),.25+.55*R(),{part:.5})}
 }
 // ---- Lists for the card.
 const alive=(l,t,age=e=>now.own-e.born)=>{let n=0;for(const e of l){const a=age(e);if(a<t(e)&&a>=0)l[n++]=e}l.length=n;return n};
 alive(bursts,e=>e.lasts);alive(arcs,e=>e.life,since0);alive(plumes,e=>e.lasts+e.life);alive(lights,e=>e.life*4,since);alive(drawn,e=>e.life,since0);
 bursts.forEach((e,i)=>buf.burst.set([...e.at,now.own-e.born,...e.out,e.force,e.kind,e.seed+Math.min(2000,Math.floor((now.sky-e.lit)*500)),e.span,e.part,...e.line,e.wind],16*i));
 arcs.forEach((e,i)=>{const t=now.sky-e.born,m=e.run?e.run.map(x=>x*(t-e.life*.5)):[0,0,0],s=x=>x.map((v,k)=>v+m[k]);buf.arc.set([...s(e.a),t,...s(e.b),e.life,...e.out,e.force,e.seed,e.bow*(e.L??1),e.rag,e.wide],16*i)});
 const shine=now.shine=[];now.lines=bundles(own,dt,w,u,mine);now.trails=smoke(own,w,u,mine);
 for(const [k,l,n] of [['burst',bursts.length,16],['arc',arcs.length,16],['trail',now.trails,20],['line',now.lines,24]])if(l){gl.bindBuffer(gl.ARRAY_BUFFER,mesh[k].buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,buf[k],0,l*n)}
 // The brightest eight throw their light on the hull.
 for(const e of lights)shine.push([e.at,e.rgb,e.power*Math.exp(-since(e)/e.life),.06]);
 for(const e of arcs){const t=(now.sky-e.born)/e.life,k=e.force*(.55+.65*R())*(1-t*t)*(abyss.on?1.5:.4);for(const x of e.L>1.2?[.2,.8]:[.5])shine.push([e.a.map((v,i)=>mix(v,e.b[i],x)+e.out[i]*(.12+e.bow*e.L*.5)),[2.3,3.0,4.6],k,.03])}
 shine.sort((a,b)=>b[2]*len3(b[1])-a[2]*len3(a[1]));lamps.fill(0);now.lit=Math.min(8,shine.length);
 const at=craftKit.V.craftAt,[Ax,Ay,Az]=q.axes;
 for(let i=0;i<now.lit;i++){const [p,rgb,k,soft]=shine[i];for(let j=0;j<3;j++){lamps[4*i+j]=at[j]+Ax[j]*p[0]+Ay[j]*p[1]+Az[j]*p[2];lamps[32+4*i+j]=rgb[j]*k}lamps[4*i+3]=soft}
 const weak=1-up,hits=new Float32Array(32);now.hits.forEach((e,i)=>hits.set([...e.p,now.own-e.born<3?now.own-e.born:-1],4*i));
 now.V={across:[...mine(X),...mine(Y),...w],gale:[Math.min(b,.96),Math.min(G,3.57),u,go],bulge:[...bubble(),up],gasAt:[rho,A.gas.heat,A.gas.rough,now.own%1000],beat:now.beat,hits,lap:[own,1,0,0],lamps,rack:[...(A.stretch||[0,0,1]),Math.sqrt(Math.max(0,A.pull||0)*.8175)*clamp(.07/A.slow,1,7)],
  amid:now.amid,wall:[.62*Math.pow(ram,.55)*Math.max(smooth(0,.03,up),now.flash*.8)*(1+2.5*now.flash),up>.02?.62*weak*weak:mix(.75,.1,now.flash),1-weak*weak*.7*R(),now.grown*1.7]};
 // The craft's own glow of heated gas stands in the wind, wherever that comes from.
 if(on&&craftKit.V)craftKit.V.craftFlow=[0,1,2].map(j=>-(Ax[j]*w[0]+Ay[j]*w[1]+Az[j]*w[2]));
}
// What trails from the craft and from what it has lost.
function smoke(own,w,u,mine){
 const o=buf.trail,U=Math.min(900,140+.5*u);let n=0;
 const put=(at,way,e)=>{if(n<TRAILS)o.set([...at,e.wide,...way,e.life,e.T,e.light,e.smoke,e.seed,e.wind??U,e.take,e.spread,e.flutter,e.head??1e3,e.tail??-1,e.blue||0,e.tall||1],20*n++)};
 const A=abyss,wet=now.wet,ram=A.load.ram*now.gust,bare=clamp(1-hurt.shield*1.3,0,1)*wet,P=pieces(),many=x=>1/Math.sqrt(1+x*.12);
 const vent=e=>{const t=now.own-e.born;put(e.at,e.way,{...e,wind:Math.min(e.wind,U)*wet,head:t+1e-3,tail:t-e.lasts})};
 // The great ones first, should there be more than fit.
 for(const e of plumes)if(e.wide>.13)vent(e);
 // The exhaust, bent down the wind.
 if(wet>0)mouths.at.forEach((E,i)=>{const h=drive.over[i],p=.37*drive.push[i]+drive.burn[i]+1.2*h;if(p>.05)put(along(E,mouths.way[i],.5),mouths.way[i].map(x=>x*(55+60*p)),{wide:.26+.16*h,life:.42+.34*h,T:7200+2200*h,light:p*wet,smoke:0,blue:1,seed:.13+i*.31,take:.09,spread:.08+.03*h,flutter:.8+.5*h,tall:2+h})});
 // Double Boost tears the gas off the wings in sheets: hot where they leave the tips, rags a hundred metres on.
 if(wet>0&&now.hard>.03)for(let i=0;i<4;i++){
  const t=craftKit.socket('tip',i)?.at;if(!t)continue;const l=len3(t);
  for(let j=0;j<3;j++){const k=1-.17*j,beat=.72+.28*Math.sin(now.own*(23+5*j)+i*2.1+j)*Math.sin(now.own*(9.7+i)+j*1.7);
   put([t[0]*k,t[1]*k,t[2]*k-.35*j],[t[0]/l*(16-5*j),t[1]/l*(16-5*j),0],{wide:.16+.17*j,life:.34+.20*j+.10*((i*.618+j*.41)%1),T:4500-560*j,light:now.hard*wet*beat*(2.5-.6*j),smoke:0,blue:2,seed:(.11+i*.23+j*.37)%1,wind:U*.95,take:.045,spread:.075+.02*j,flutter:1.5,tall:3.2+j})}
 }
 // The wake: gas that the craft has stopped and heated closes behind it, and still glows for a while.
 if(wet>0)for(let i=0;i<8;i++){
  const p=i<4?mouths.at[i]:craftKit.socket('tip',i-4)?.at;if(!p)continue;
  const lee=dot3(p,w)/len3(p),k=(.35+.65*smooth(-.4,.7,lee))*wet*Math.min(1.3,.55*Math.pow(ram,.35)),r=i/8;
  if(k>.02)put(p.map((x,m)=>x+w[m]*(1.2+now.height*.5)),[0,0,0],{wide:.35+.5*r,life:.30+.35*((i*.618)%1),T:kelvin(A.gas.heat)*1.05+700*Math.min(1,ram),light:.54*k,smoke:0,blue:3,seed:.07+r*.9,wind:U*.75,take:.05,spread:.065,flutter:.6,tall:2.8});
 }
 // The wrecks that show most. A craft can come apart into more than a hundred, and they must not take the places of all the rest.
 const seen=[];for(const e of hurt.bodies){const p=mine(e.p),d=len3(p),k=e.fade??1;if(e.gone||d>900||k<.02)continue;const h=smooth(700,2000,e.heat||1500),big=Math.min(1,.3+.12*Math.sqrt(e.parts?.length||1));seen.push([big*(.4+h)*k/(6+d),p,h,big,k,e])}
 const many_=clamp((seen.length-30)/12,0,1);if(many_)seen.sort((a,b)=>b[0]-a[0]);
 seen.slice(0,30).forEach(([,p,h,big,k,e],i)=>{
  k*=1-many_*smooth(18,30,i);
  if(wet>.02)put(p,[0,0,0],{wide:.16*big+.02,life:.5,T:clamp(e.heat||1900,1500,3200),light:(.5+1.6*h)*wet*many(Math.min(30,seen.length))*k,smoke:.4*big*wet*k,seed:(e.parts?.[0]??1)*.173%1,take:.06,spread:.05,flutter:.5});
  if(R()<own*(3+9*h)*wet*k*Math.min(1,9/seen.length))burst(R()<.5?2:0,p,unit([any(1),any(1),any(1)]),.35,{part:.25,span:.3*big});
 });
 // Where the shield is gone the gas itself licks over the plates it strikes, and burns there.
 while(flames.length<16&&bare>.05){const i=windward(w,3);if(i<0)break;flames.push({i,at:face(pieces()[i]),born:now.own,life:.25+.8*R(),r:R()});if(flames.length>3&&R()<.5)break}
 for(let j=flames.length;j--;){
  const e=flames[j],t=(now.own-e.born)/e.life,g=pieces()[e.i];if(t>1||t<0||!g||!still(e.i)||bare<=.05){flames.splice(j,1);continue}
  put(e.at,g.out.map((x,m)=>x*14-w[m]*4),{wide:.06+.10*e.r+.05*Math.sqrt(g.area||.2),life:.05+.09*e.r,T:3600+2300*e.r,light:Math.min(1.5,.75*Math.pow(ram,.4))*bare*4*t*(1-t),smoke:0,blue:2,seed:e.r,take:.022,spread:.05,flutter:.5,tall:2.2});
 }
 // Where a piece has torn off, the edges burn on in the wind, spit sparks and throw their light on the hull.
 for(let j=wounds.length;j--;){
  const e=wounds[j],t=now.own-e.born,k=Math.exp(-t/4)*wet*Math.min(1,.45+.6*ram),lick=.75+.25*Math.sin(now.own*(17+9*e.r)+e.r*40)*Math.sin(now.own*7.3+e.r*9);if(t>14||t<0||e.up>=0&&!still(e.up)){wounds.splice(j,1);continue}
  if(k<.03)continue;put(e.at,e.n.map((x,m)=>x*5+w[m]*6),{wide:.05+.07*e.big,life:.20+.22*e.r,T:2500+900*e.r,light:1.7*k*lick,smoke:.3*k,seed:e.r,take:.03,spread:.05,flutter:.7,tall:2.2});
  if(R()<own*6*k){const x=any(1);burst(1,e.at.map((v,m)=>v+e.l[m]*x),unit(along(e.n,w,.8)),.10*(1+3*R()*R()),{part:.10+.16*R(),span:.12*e.big,line:e.l,dim:1})}
  now.shine.push([along(e.at,e.n,.35),[9,3.9,1.2],.55*k*lick*Math.min(1.4,e.big),.06]);
 }
 // Pieces that glow leave their coating in the wind.
 if(hurt.parts.length&&wet>0){
  const hot=[];
  hurt.parts.forEach((e,i)=>{if(!P[i]||!SKIN[P[i].kind])return;const h=e.on?smooth(950,2300,e.heat)*(.35+.65*Math.max(0,.25-dot3(P[i].out,w)))*Math.sqrt(clamp(P[i].area||.2,.05,2)):0,s=smoulder.get(i)||0,k=s+(h-s)*ease(h>s?3:6,own);if(k>.02)smoulder.set(i,k);else smoulder.delete(i);if(k>.05)hot.push([k,i])});
  hot.sort((a,b)=>b[0]-a[0]);
  for(const [k,i] of hot.slice(0,18)){const e=P[i],h=hurt.parts[i],r=((i*37.7)%7)/7;
   put(along(e.at,e.out,.06+Math.abs(dot3(e.size,e.out))),e.out.map(x=>x*4),{wide:.05+.10*Math.sqrt(e.area||.2),life:.16+.22*r,T:clamp(h.heat,1700,3400),light:1.7*k*many(Math.min(18,hot.length))*wet,smoke:.18*k*(1-(h.burn||0)*.5)*wet,seed:r+.01*i,take:.03,spread:.035,flutter:.3})}
 }
 for(const e of plumes)if(e.wide<=.13)vent(e);
 return n;
}
const kelvin=t=>1220+1320*t+737*t*t;
// ---- Magnetic ropes. Two of them drift by with the gas. It has drawn the field out along its way, so far off they run with
// the wind and are lost in the points where it comes from and goes to. Only in the middle they are bent across it and cross.
// Where they touch they part and join anew, each half with a half of the other: two hairpins, and their tension pulls
// them straight, one with the wind and one against it.
function rope(o={}){
 const u=now.V.gale?.[2]||1500,W=now.W,X=now.X,Y=cross3(W,X),far=o.far??clamp(u*(.45+.6*R()),90,3000),nose_=abyss.axes[2];
 // It passes on the side the craft looks to. Behind its back nobody would see it.
 const ahead=along(nose_,W,-dot3(nose_,W)),a=len3(ahead)>.25?Math.atan2(dot3(ahead,Y),dot3(ahead,X))+any(.5):2*PI*R(),side=[0,1,2].map(k=>X[k]*Math.cos(a)+Y[k]*Math.sin(a)),
  when=o.when??1.6+1.6*R(),n=side,p=unit(cross3(n,W)),f=any(.5),g=.62+.35*R(),way=(a,b)=>unit([0,1,2].map(k=>W[k]*Math.cos(a)+p[k]*Math.sin(a)+n[k]*b));
 ropes.push({side,far,when,t:0,n,A:way(f+g,any(.2)),B:way(f-g,any(.2)),len:far*(.8+.6*R()),R:far*(.040+.035*R()),touch:o.touch??(R()<.85?when*(.62+.36*R()):99),seeds:[R(),R(),R(),R()],twist:1.4+2.2*R(),lasts:when*2+2.5,W:[...W],lit:false});
}
function bundles(own,dt,w,u,mine){
 const o=buf.line,A=abyss,wet=smooth(.002,.06,A.gas.rho);let n=0;
 const put=(p0,p1,p2,p3,r,e)=>{if(n<LINES)o.set([...p0,r[0],...p1,r[1],...p2,r[2],...p3,e.twist||0,e.T,e.light,e.seed,e.wide,e.at??-9,e.wave||0,e.torn||0,e.tall],24*n++)};
 // They are rarer in calm gas, and there are none without gas.
 now.magnet=(now.magnet??-.6)+own*(.05+.13*A.gas.rough)*wet*(A.on?1:0);if(now.magnet>1&&ropes.length<2&&LOOK.rope){now.magnet=-.8*R();rope()}
 for(let j=ropes.length;j--;){
  const e=ropes[j];e.t+=own;if(e.t>e.lasts||!A.on){ropes.splice(j,1);continue}
  const t=e.t,L=e.len,s=t-e.touch,C=[0,1,2].map(k=>e.side[k]*e.far+e.W[k]*u*(t-e.when)),fade=smooth(0,1,t)*(1-smooth(e.lasts-1,e.lasts,t))*wet,O=unit(along(e.A,e.B,1)),at=(d,k)=>along(C,d,k);
  const gap=s<0?L*.34*Math.pow(clamp(-s/Math.max(.5,e.touch),0,1),.8):0,glow=s<0?.25*smooth(-.6,0,s):1.6*Math.exp(-s*.7),T=2900+3900*glow;
  // Their ends stay in the gas. A rope is pulled through its middle M: before, one from each side of the place where
  // they touch; after it, one of either pair of ends, a sharp bend that the tension of the field straightens.
  const end=(D,m,k)=>along(along(at(D,m*L*1.3),e.W,m*L*3.2),e.n,k*L*.5),g=1-Math.exp(-s*1.5)*Math.cos(2.4*s),M=[];
  for(let k=0;k<2;k++){
   const m=k?1:-1,[p,q]=s<0?(k?[end(e.B,-1,-1),end(e.B,1,-1)]:[end(e.A,-1,1),end(e.A,1,1)]):[end(e.A,m,1),end(e.B,m,-1)];
   M[k]=s<0?along(C,e.n,(k?-1:1)*gap/2):along(C,O,m*L*1.05*g);
   const c=M[k].map((x,i)=>(x-(p[i]+q[i])/8)*4/3),spread=.09+.3*(1-Math.exp(-s*2)),D=k?e.B:e.A,d=q.map((x,i)=>s<0?(D[i]*.45-e.W[i]*3.2)*L:(x-p[i])*spread),r=s<0?.55+.45*smooth(0,.4,gap/L):.5+.6*smooth(0,1,s);
   put(mine(p),mine(c.map((x,i)=>x-d[i])),mine(c.map((x,i)=>x+d[i])),mine(q),[e.R*2.4,e.R*r,e.R*2.4],{twist:e.twist*(k?-1:1),T,light:.75*fade*(1+1.5*glow)*LOOK.rope,seed:e.seeds[k],wide:e.R*.020,at:s<0?9:s*.55,wave:s<0?0:1.8*Math.exp(-s*1.1),tall:L*.9});
  }
  if(s>=0){
   const c=mine(C),d=len3(c);
   if(!e.lit){e.lit=true;burst(4,c,[0,1,0],1,{span:L*.020,part:0})}
   // Between them stands the sheet of current that feeds on both, until it falls apart into beads.
   if(s<1.3)put(mine(M[0]),mine(along(along(C,O,-L*.3*g),e.n,L*.05*g)),mine(along(along(C,O,L*.3*g),e.n,-L*.06*g)),mine(M[1]),[e.R*.8,e.R*.45,e.R*.8],{twist:.8,T:3300+5700*Math.exp(-s*2.2),light:.9*Math.exp(-s*1.7)*fade,seed:e.seeds[2],wide:e.R*.02,torn:smooth(.05,.9,s),tall:L*.5});
   const p=2.6*Math.exp(-s*4)*clamp(500/d,.25,1.5);if(p>.02)now.shine.push([unit(c).map(x=>x*7),[1,1.05,1.25],p*60,40]);
  }
 }
 // Near the horizon and behind it: no gas any more, only threads that the tide draws out lengthwise and gathers from the sides.
 const thin=A.on?smooth(.85,.5,A.r)*(1-smooth(.01,.12,A.gas.rho)):0,S_=A.stretch;
 if(thin>.01&&S_){
  while(threads.length<14)threads.push({p:R(),a:2*PI*R(),r:R(),s:any(1),seed:R(),far:7+60*R()*R()});
  const z=unit(S_),x=unit(cross3(Math.abs(z[1])<.8?[0,1,0]:[1,0,0],z)),y=cross3(z,x),rate=.11*Math.pow(clamp(A.slow/.02,.05,50),.33)*(.7+.3*smooth(.6,.1,A.r));
  for(const e of threads){
   e.p+=dt*rate*(.7+.6*e.r);if(e.p>1){e.p=0;e.a=2*PI*R();e.s=any(1);e.seed=R();e.far=7+60*R()*R()}
   const p=e.p,q=e.far*Math.exp(-1.9*p)+1.2,l=(14+60*e.r)*Math.exp(2.3*p),s=e.s*30*Math.exp(1.6*p),bow=q*.8*(1-p),side=(b,k)=>[0,1,2].map(i=>x[i]*Math.cos(e.a+b)*k+y[i]*Math.sin(e.a+b)*k),pt=(v,b,k)=>along(side(b,k),z,v);
   put(pt(s-l,.16*(1-p),(q+bow)*.4),pt(s-l*.35,-.10*(1-p),q*.35),pt(s+l*.35,.08*(1-p),q*.35),pt(s+l,-.14*(1-p),(q+bow)*.4),[q*1.1+bow,q*.75,q*1.1+bow],{twist:.03*(1-p)*(e.r<.5?-1:1),T:mix(3400,8200,e.r)*mix(1,.8,p),light:1.25*thin*smooth(0,.18,p)*(1-smooth(.7,1,p)),seed:e.seed,wide:.007+.012*e.r,at:-s/l,torn:-1-p,tall:-l*.9});
  }
 }else threads.length=0;
 // Threads of molten metal, longer and thinner all the time, until they part into beads.
 if(S_)for(const e of drawn){
  // Where gas blows again, it tears them off and takes them along.
  e.off=(e.off||0)+own*now.wet*Math.min(400,u*.3);if(e.off>90)continue;
  const t=now.sky-e.born,z=unit(S_),k=t/e.life,L=(.25+1.1*t+.9*t*t)*e.fast*(.6+.7*e.big),s=dot3(e.at,z),off=along(e.at,z,-s),pt=(m,c)=>along(along(off.map((x,i)=>x*c+e.n[i]*.2*(1-c)),z,s+L*(m+e.bias*Math.abs(m))),w,e.off*(1+.5*m)),near=1/(1+L*.03);
  put(pt(-1,.35+.4*near),pt(-.4,.95),pt(.4,.95),pt(1,.35+.4*near),[.02+.05*L*near*.3,.10+.22*e.big,.02+.05*L*near*.3],{twist:.25,T:mix(3700,2300,k),light:2.4*smooth(0,.12,t)*(1-smooth(.55,1,k))/(1+L*.06)*Math.exp(-e.off*.06),seed:e.seed,wide:.006+.004*e.big,torn:smooth(.35,1.05,k),tall:-1.2-L*.5});
 }
 // What still hangs on by threads of molten metal.
 for(const e of hurt.bodies){
  const g=pieces()[e.parts?.[0]];if(!g||(e.age??9)>1.4)continue;const p=mine(e.p),d=len3(p.map((v,i)=>v-g.at[i]));if(d>15||d<.15)continue;
  const span=.35*Math.max(...g.size),k=1-smooth(.5,1.4,e.age||0),sag=along([0,0,0],w,Math.min(3,d*.22)),at=(m,f)=>g.at.map((v,i)=>mix(v,p[i],m)+sag[i]*f);
  put(g.at,at(.33,.9),at(.66,1),p,[span,span*.35,span*.7],{twist:.4,T:mix(3500,2200,smooth(0,1.2,e.age||0)),light:3.2*k/(1+d*.12)*(1-smooth(5,15,d)),seed:(e.parts[0]*.137)%1,wide:.010,torn:smooth(1,9,d),tall:-2.5-d*.3});
 }
 return n;
}
// Places on the shield are kept in units of the bulge.
const over=v=>{const h=now.height;return [v[0]/(3.7+h),v[1]/(1.1+h),v[2]/(4.4+h)]};
function strike(X,W,s,r,a){
 const w=unit(over(W)),x0=over(X),x=unit(along(x0,w,-dot3(x0,w))),y=cross3(w,x),e=now.hits[now.hit];now.hit=(now.hit+1)%8;
 e.p=[0,1,2].map(k=>w[k]*s+(x[k]*Math.cos(a)+y[k]*Math.sin(a))*r);e.born=now.own;
}
// The place on the sheath that lies outside a place on the hull.
function strikeAt(p){const e=now.hits[now.hit],q=over(p),l=len3(q)||1;now.hit=(now.hit+1)%8;e.p=q.map(x=>x/l*1.12);e.born=now.own}
// Distance that is sharp, aperture in metres, gain, how much the gas hides of what is behind it.
const lens_=()=>[mix(14,9,view.seat),mix(.035,.025,view.seat),LOOK.gain*clamp(.6+1.1*now.glare,1,3),LOOK.cover*(1+now.glare)];
function draw(c,q,v,tex,flip){
 if(flip||!now.seen)return;
 const solid={tex:F.depth.tex},maps={strands,gas:tex.gas,solid},V={...v,...now.V,focus:lens_(),ahead:c.F},E=(k,n)=>gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,k,n);
 gl.bindFramebuffer(gl.FRAMEBUFFER,F.lit.f);gl.disable(gl.DEPTH_TEST);
 if(now.on)for(const [k,p,n] of [['stream',F.P.gasStream,N],['sheath',F.P.gasSheath,1]])if(LOOK[k]){give(p,maps,V);gl.bindVertexArray(mesh[k].vao);gl.drawElementsInstanced(gl.TRIANGLES,mesh[k].count,gl.UNSIGNED_SHORT,0,n)}
 if(now.lines&&LOOK.line){give(F.P.gasLine,maps,V);gl.bindVertexArray(mesh.line.vao);E(2*STEPS+2,THREADS*now.lines)}
 if(now.trails&&LOOK.trail){give(F.P.gasTrail,maps,V);gl.bindVertexArray(mesh.trail.vao);E(2*LINKS+2,now.trails)}
 if(!late--)sparkle(V,maps);if(late<0)late=0;
 gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,F.litZ.f);gl.enable(gl.DEPTH_TEST);
}
// What lasts for a picture or two: sparks, arcs and their light on the hull. It belongs into the picture once
// that is smoothed over time (finish), or the long mean of the hull would swallow it. If nobody asks for
// that, it is drawn along with the rest.
function sparkle(V,maps){
 const E=(k,n)=>gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,k,n);gl.blendFunc(gl.ONE,gl.ONE);
 if(now.lit&&LOOK.lamp){give(F.P.gasLamp,{...maps,done:F.past[0]},V);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)}
 if(bursts.length&&LOOK.burst){give(F.P.gasSpark,maps,V);gl.bindVertexArray(mesh.burst.vao);E(4,EACH*bursts.length)}
 if(arcs.length&&LOOK.arc){give(F.P.gasArc,maps,V);gl.bindVertexArray(mesh.arc.vao);E(4*JOINTS+4,TWIGS*arcs.length)}
 gl.bindVertexArray(null);
}
function finish(c){
 late=2;if(!now.seen||craft.down||!(now.lit||bursts.length||arcs.length))return;
 const W=full.w,H=full.h,V={...air,...craftKit.vars(),...now.V,viewProj:c.still,aim:c.stillAim,camX:c.R,camY:c.U,lens:[2*c.ty/H,1/W,1/H,air.lens[3]]};
 gl.bindFramebuffer(gl.FRAMEBUFFER,full.f);gl.viewport(0,0,W,H);gl.enable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.depthMask(false);
 V.lap=[now.lap,iris.gain,0,0];V.focus=lens_();V.lamps=lamps.map((x,i)=>i<32?x:x*iris.gain);
 sparkle(V,{gas:atlas,solid:{tex:F.depth.tex}});gl.disable(gl.BLEND);gl.depthMask(true);
}
const LOOK={gain:1,cover:1,line:1,rope:1,stream:1,sheath:1,lamp:1,trail:1,burst:1,arc:1};const plasmaKit={jobs,frame,draw,finish,event,LOOK,S,now,rope,ropes,bursts,arcs,plumes,burst,arc,plume,spark};
export const plasmaJobs=()=>plasmaKit.jobs();
export function plasmaEvent(e,q){plasmaKit.event(e,q)}
export function plasmaFrame(c,q,dt){plasmaKit.frame(c,q,dt)}
export function drawPlasma(c,q,v,tex,flip){plasmaKit.draw(c,q,v,tex,flip)}
export function finishPlasma(c){plasmaKit.finish(c)}

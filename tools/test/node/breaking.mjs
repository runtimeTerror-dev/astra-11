// A crash over the planet as pure numbers: into how many wrecks the craft breaks and into which, that nothing of it is lost or
// counted twice, that the wrecks fly the way it was going, and what lies where after three seconds. Without a page, and without
// a word about which piece is which.   node tools/test/node/breaking.mjs [folder with fighter.json]
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const folder=path.resolve(process.argv[2]||fileURLToPath(new URL('../../../assets/craft/',import.meta.url)));process.env.PIECES=path.join(folder,'fighter.json');
const {world,begin,fly,keys}=await import('../lab/rig.mjs'),{fall,quat,turned}=await import('../../../src/craft/fall.js');
const L=JSON.parse(fs.readFileSync(process.env.PIECES)).pieces,all=L.reduce((a,p)=>a+p.mass,0);
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))},len=v=>Math.hypot(...v),f1=v=>v.map(x=>x.toFixed(1)).join(' ');
function up(){const T=world();begin(T,0);T.craft.p[1]=900;T.craft.last.p=[...T.craft.p];T.craft.last.agl=T.craft.agl=895;keys(T,'KeyW');fly(T,1);T.events.length=0;return T}
// Puts what shatter() gives into the world as craft/wreck.js does: nose along z, right along x, going v.
const X=[[1,0,0],[0,1,0],[0,0,1]],put=(b,v,at)=>({...b,at:at.map((x,i)=>x+b.mid[i]),turn:quat(X),go:v.map((x,i)=>x+b.v[i]),spin:[...b.w]});
// The world it falls into: a wall of slope 4 that begins at z=0, or flat ground.
const wall={ground:(x,z)=>z>0?Math.min(300,4*z):0,kind:()=>'rock'},flat=k=>({ground:()=>0,kind:()=>k});
function crash(v,n,force,W,nose=[0,0,5.4],s=3,at=[0,20,-5.4]){
 const T=up(),{bodies,dust}=T.shatter({at:nose,v,force}),B=bodies.map(b=>put(b,v,at)),said=[];let split=0;
 const w={...W,say:e=>said.push(e),shed:(b,hard,n)=>{const o=B.length<40&&T.split(b,hard,n);if(o){split++;B.push(o)}}};
 for(let i=0;i<s*80;i++)for(const b of [...B])fall(b,1/80,w);return {T,bodies,dust,B,said,split};
}
for(const [name,v,n,force,W,nose=[0,0,5.4],at=[0,20,-5.4]] of [['a wall at 340 m/s',[0,0,340],[0,0,-1],330,wall],['ice at 200 m/s, 38 degrees down',[0,-123,158],[0,1,0],123,flat('ice'),[0,-.4,3],[0,.6,0]],['rock at 340 m/s, 30 degrees down',[0,-170,294],[0,1,0],170,flat('rock'),[0,-.4,5],[0,.6,0]],['the sea at 200 m/s',[0,-123,158],[0,1,0],123,{ground:()=>-60,kind:()=>'sea',level:()=>0},[0,-.4,3],[0,.6,0]]]){
 const {T,bodies,dust,B,said,split}=crash(v,n,force,W,nose,3,at),parts=bodies.flatMap(b=>b.parts),after=B.flatMap(b=>b.parts),m=bodies.reduce((a,b)=>a+b.mass,0)+dust.reduce((a,i)=>a+L[i].mass,0);
 console.log('  '+name+': '+bodies.length+' wrecks, '+dust.length+' pieces to dust, '+split+' more on the ground, '+said.length+' blows told');
 console.log('    '+[...B].sort((a,b)=>b.mass-a.mass).slice(0,14).map(b=>L[b.root].kind+' '+b.parts.length+'p '+b.mass.toFixed(0)+'kg'+(b.round!==undefined?' round':'')+' at '+b.at.map(x=>x.toFixed(0)).join(',')+' '+len(b.go).toFixed(0)+'m/s').join('; '));
 ok(' every piece once',new Set([...parts,...dust]).size===L.length&&parts.length+dust.length===L.length);ok(' its mass is all there',Math.abs(m-all)<1,m.toFixed(0)+' kg');
 ok(' as many wrecks as it is worth',bodies.length>=6&&bodies.length<=36,bodies.length);ok(' and no piece lost later',after.length===parts.length&&new Set(after).size===parts.length);
 ok(' all numbers are numbers',B.every(b=>[...b.at,...b.go,...b.spin,...b.turn].every(isFinite)));ok(' none under the ground',B.every(b=>b.wet||b.at[1]>W.ground(b.at[0],b.at[2])-.6),Math.min(...B.map(b=>b.at[1]-W.ground(b.at[0],b.at[2]))).toFixed(1));
 const d=B.map(b=>Math.hypot(b.at[0]-at[0],b.at[2]-at[2])||0).sort((a,b)=>a-b);console.log('    after 3 s from the place, m: '+[0,.25,.5,.75,1].map(q=>d[Math.round(q*(d.length-1))].toFixed(0)).join(' ')+'; bent wrecks '+B.filter(b=>b.strain).length);
}
// It bends most where it strikes
{const T=up(),{bodies}=T.shatter({at:[0,0,5.4],v:[0,0,340],force:330}),front=bodies.filter(b=>b.mid[2]>2),back=bodies.filter(b=>b.mid[2]<-1),s=l=>l.reduce((a,b)=>a+(1-b.strain[8]),0)/l.length;ok('the front is pressed together more than the back',s(front)>1.6*s(back),s(front).toFixed(2)+' against '+s(back).toFixed(2))}
// What was off before does not come back
{const T=up();const i=L.findIndex(p=>p.parent===0&&p.kind==='vane'),j=i<0?1:i;T.hurt.parts[j].on=false;const {bodies,dust}=T.shatter({at:[0,0,5.4],v:[0,0,340],force:330});ok('what is gone does not fly again',!bodies.some(b=>b.parts.includes(j))&&!dust.includes(j))}
console.log(bad?bad+' wrong':'all right');process.exitCode=bad?1:0;

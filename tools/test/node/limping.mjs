// Flying on over the planet with what is left, as pure numbers: what a dead engine and a lost wing do to speed, heading and
// lean, that the hand can hold against it, that it comes down in one piece with two engines and with one, that loose plates go
// one after the other, and that knocks from outside work as they do near the hole. Nothing here knows a piece by its name.
//   node tools/test/node/limping.mjs [folder with fighter.json]
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const folder=path.resolve(process.argv[2]||fileURLToPath(new URL('../../../assets/craft/',import.meta.url)));process.env.PIECES=path.join(folder,'fighter.json');
const {world,begin,fly,keys}=await import('../lab/rig.mjs');
const L=JSON.parse(fs.readFileSync(process.env.PIECES)).pieces,kids=L.map(()=>[]);L.forEach((p,i)=>{if(p.parent>=0)kids[p.parent].push(i)});
const heavy=i=>L[i].mass+kids[i].reduce((a,k)=>a+heavy(k),0),under=i=>[i,...kids[i].flatMap(under)],G=57.2958;
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const cores=[0,1,2,3].map(e=>L.map((p,i)=>i).filter(i=>L[i].system==='engine'+e&&L[i].kind==='engine').sort((a,b)=>L[b].mass-L[a].mass)[0]);
// The wing on the right that carries most: the root of the greatest tree of steering pieces there.
const wings=L.map((p,i)=>i).filter(i=>L[i].parent>=0&&L[i].system==='steer'&&L[L[i].parent].system!=='steer'&&L[i].at[0]>.2).sort((a,b)=>heavy(b)-heavy(a)),wing=wings[0];
function up(speed=150,high=900){const T=world();begin(T,0);const c=T.craft;c.p[1]=high;c.last.p=[...c.p];c.agl=c.last.agl=high-5;c.yaw=c.aimYaw=c.last.yaw=0;c.pitch=c.aimPitch=c.last.pitch=0;c.v=[0,0,speed];c.speed=speed;T.fallen=[];T.setTakes(b=>T.fallen.push(b));keys(T,'KeyW');fly(T,.5);T.events.length=0;return T}
// Its seat lets go, as when it was struck hard there and nowhere else.
const off=(T,i)=>{T.knock({at:[...L[i].at],v:[0,-9,0],mass:3,size:.1});T.hurt.parts[i].loose=1;let n=0;while(T.hurt.parts[i].on&&n++<40){T.hurt.parts[i].loose=1;fly(T,.05)}return n};
// How far it turns in s seconds. hold: a hand on the keys keeps it on its way, then the furthest it got from it.
const heading=(T,s,hold)=>{const c=T.craft,a=c.yaw;let far=0;fly(T,s,60,()=>{if(hold){const e=c.yaw-a+.25*c.yawRate;if(Math.abs(c.yaw-a)>Math.abs(far))far=c.yaw-a;keys(T,'KeyW',...(e>.02?['KeyA']:e<-.02?['KeyD']:[]))}});return (hold?far:c.yaw-a)*G};
{const T=up();ok('whole it flies straight',Math.abs(heading(T,6))<.01&&Math.abs(T.craft.roll)<1e-3,T.craft.speed.toFixed(0)+' m/s');}
const speeds=[];
for(const [name,dead] of [['three engines, one right gone',[1]],['two engines, both right gone',[1,3]],['two engines, one each side',[0,3]],['one engine',[0,1,3]]]){
 const T=up();for(const e of dead)off(T,cores[e]);const E=T.hurt.engines.map(x=>+x.toFixed(2));fly(T,1);const drift=heading(T,3),lean=T.craft.roll*G,v=T.craft.speed;fly(T,14);speeds.push(T.craft.speed);const held=heading(T,8,true);
 console.log('  '+name+': engines '+E.join(' ')+', '+T.fallen.length+' wrecks, lost '+T.hurt.lost+' pieces, power '+T.abyss.power.toFixed(2)+', grip '+T.abyss.grip.toFixed(2)+', frame '+T.hurt.frame.toFixed(2)+', twist '+T.abyss.twist.map(x=>x.toFixed(2)).join(' ')+'; turns '+(drift/3).toFixed(1)+' degrees a second, leans '+lean.toFixed(0)+', '+v.toFixed(0)+' then '+T.craft.speed.toFixed(0)+' m/s, held within '+held.toFixed(1));
 ok(' it is still flying',!T.events.some(e=>e.type==='crash')&&!T.hurt.dead);
 const right=dead.reduce((a,e)=>a+Math.sign(L[cores[e]].at[0]),0);if(right)ok(' it pulls to the dead side',drift*right>4&&Math.abs(drift/3)<16);
 ok(' and can be held against it',Math.abs(held)<7,'never more than '+Math.abs(held).toFixed(1)+' degrees off');
}
ok('the fewer engines, the slower',speeds[0]>speeds[1]&&speeds[1]>speeds[3]&&speeds[3]>45,speeds.map(x=>x.toFixed(0)).join(' '));
if(wing!==undefined){
 const T=up();off(T,wing);fly(T,1);const drift=heading(T,3),lean=T.craft.roll*G,held=heading(T,8,true);
 console.log('  a wing on the right gone ('+heavy(wing).toFixed(0)+' kg): lost '+T.hurt.lost+' pieces, grip '+T.abyss.grip.toFixed(2)+', twist '+T.abyss.twist.map(x=>x.toFixed(2)).join(' ')+'; turns '+(drift/3).toFixed(1)+' degrees a second, leans '+lean.toFixed(0)+' degrees, '+T.craft.speed.toFixed(0)+' m/s');
 ok(' it leans to the lost side',lean>4&&lean<50);ok(' and can be held',Math.abs(held)<7&&!T.events.some(e=>e.type==='crash'),held.toFixed(1));
 ok(' what came off was handed over',T.fallen.length>0&&T.fallen.flatMap(b=>b.parts).includes(wing),T.fallen.map(b=>b.mass.toFixed(0)+' kg').join(', '));
}
for(const [name,dead] of [['two engines',[1,2]],['one engine',[0,1,2]]]){
 const T=up(120,60);for(const e of dead)off(T,cores[e]);const c=T.craft;keys(T,'KeyX');fly(T,30,60,()=>!(c.speed<22));keys(T,'KeyX','KeyS');fly(T,6,60,()=>!(c.speed<3));keys(T,'KeyX');let low=99;fly(T,4,60,()=>{if(c.speed<3)low=Math.min(low,c.agl)});keys(T);fly(T,1);
 ok('down on '+name,low<T.shape.stand+.5&&c.speed<3&&!T.events.some(e=>e.type==='crash'),'its middle '+low.toFixed(1)+' m over the ground, '+c.speed.toFixed(1)+' m/s, hits '+T.events.filter(e=>e.type==='hit').length);
 fly(T,9);ok(' and mended at rest',T.hurt.lost===0&&T.hurt.engines.every(x=>x>.99),'lost '+T.hurt.lost+', engines '+T.hurt.engines.map(x=>x.toFixed(2)).join(' '));
}
// What sits loose goes in the wind of the flight, and stays on when it stands.
{const T=up(320),skin=L.map((p,i)=>i).filter(i=>L[i].kind==='plate'&&!kids[i].length).slice(0,14);for(const i of skin)T.hurt.parts[i].loose=.72;T.knock({at:[0,2,0],v:[0,-40,0],mass:4});const t=[];let n=T.fallen.length;fly(T,14,60,s=>{if(T.fallen.length>n){n=T.fallen.length;t.push(s.toFixed(1))}});ok('loose plates go one after the other in the wind',t.length>=5,t.length+' of '+skin.length+' at '+t.join(' ')+' s')}
// The same knock near the hole and over the planet.
{const T=up(),o=[];for(const [v,m] of [[40,2],[90,2],[90,30],[180,60]]){const before=T.hurt.lost;T.knock({at:[...L[cores[1]].at],v:[0,-v,-v],mass:m,heat:1100,size:.3});fly(T,.6);o.push(v+' m/s '+m+' kg: '+(T.hurt.lost-before))}ok('stones and bombs loosen and break',T.hurt.lost>0,o.join(', '));ok(' each told as impact',T.events.filter(e=>e.type==='impact').length>=4)}
console.log(bad?bad+' wrong':'all right');process.exitCode=bad?1:0;

// What breaks off the craft, by the pieces of the model that flies: a wing takes its engine along, a dead engine turns the craft to
// its own side, each system that is lost is missed, and all of it holds with the wings open and shut. Without a page.
//   node tools/test/node/torn.mjs [folder with fighter.json]
import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const folder=path.resolve(process.argv[2]||fileURLToPath(new URL('../../../assets/craft/',import.meta.url)));process.env.PIECES=path.join(folder,'fighter.json');
const {world,begin,fly,keys}=await import('../lab/rig.mjs'),{back,model,now,place,pose,read}=await import('../../../src/craft/model.js');
let bad=0;const ok=(name,yes,seen)=>{if(!yes)bad++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))},f=v=>[...v].map(x=>x.toFixed(2)).join(' ');
read(JSON.parse(fs.readFileSync(process.env.PIECES)));
const L=model.pieces,E=model.sockets.engine,side=i=>['upper left','upper right','lower left','lower right'][i],away=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
// Up in the air with all engines at work, the wings at shut.
function up(shut=0){
 now.v.fill(0);now.v[0]=shut;pose();place();const T=world();T.craftKit.pieces=L;T.craftKit.posed=model.posed;T.craftKit.back=(i,v)=>back(L[i].col,v);
 for(const k of ['at','way'])for(let i=0;i<4;i++)T.mouths[k][i]=model.sockets.engine[i][k]||[0,0,-1];
 begin(T,0);T.craft.p[1]=900;T.craft.last.p=[...T.craft.p];T.craft.last.agl=T.craft.agl=895;keys(T,'KeyW');fly(T,2);T.events.length=0;return T;
}
// Strikes piece i from outside until it lets go. What faces nowhere is struck from the side it is on.
function strike(T,i,mass=3000){
 let n=0;const p=()=>model.posed[i],from=()=>{const {out:o,at:a}=p(),l=Math.hypot(...o);if(l>.5)return o;const s=Math.hypot(a[0],a[1])||1;return [a[0]/s,a[1]/s,0]};
 while(T.hurt.parts[i].on&&n<40){n++;T.knock({at:[...p().at],v:from().map(x=>-60*x),mass});fly(T,.1)}return n;
}
// On which piece of the wings an engine hangs in the end: the last on the way to the keel that carries no other engine.
const root=L.findIndex(p=>p.kind==='keel'),chain=i=>{const l=[];for(let k=0;i>=0&&i!==root&&k<L.length;k++){l.push(i);i=L[i].parent}return l};
const cores=[0,1,2,3].map(i=>L.findIndex(p=>p.kind==='engine'&&p.system==='engine'+i&&!L.some(q=>q.system===p.system&&q.kind==='engine'&&q.mass>p.mass)));
for(const shut of [0,1])for(let i=0;i<4;i++){
 const T=up(shut),core=cores[i],on=chain(core).filter(k=>cores.every((c,j)=>j===i||!chain(c).includes(k))).pop();
 const n=strike(T,on),b=T.hurt.bodies.find(b=>b.parts.includes(on)),out=T.events.filter(e=>e.type==='engineOut').map(e=>e.i),name=side(i)+(shut?', wings shut':', wings open')+': '+L[on].name;
 ok(name+' takes its engine along',!T.hurt.parts[core].on&&T.hurt.engines[i]===0&&out.includes(i),n+' blows, engines '+f(T.hurt.engines));
 ok(' and not all the others',T.hurt.engines.filter(x=>x>0).length>1,f(T.hurt.engines));if(!b){ok(' and flies on as a wreck',false);continue}
 let mid=[0,0,0],m=0;for(const k of b.parts){mid=mid.map((x,j)=>x+L[k].mass*model.posed[k].at[j]);m+=L[k].mass}ok(' its wreck begins where the wing was',away(b.mid,mid.map(x=>x/m))<.02,f(b.mid));
 const e=T.events.find(e=>e.type==='break'||e.type==='tear');ok(' and so does what flies from it',e&&away(e.at,b.mid)<.5+Math.max(...b.parts.map(k=>away(model.posed[k].at,b.mid))),e&&f(e.at));
}
for(let i=0;i<4;i++){
 const T=up();T.hurt.parts[E[i].piece].on=false;T.hurt.lost=1;fly(T,3);const t=T.abyss.twist,a=E[i].at,mid=E.reduce((s,e)=>s+e.at[1]/4,0);
 ok('without the '+side(i)+' engine the others go on',T.hurt.engines.every((x,k)=>k===i?x===0:x>.98),f(T.hurt.engines));
 ok(' and it turns to that side',Math.sign(t[0])===Math.sign(a[0])&&Math.sign(t[1])===Math.sign(a[1]-mid),f(t));
}
// What each of the systems is there for
const less=(T,s)=>L.forEach((p,i)=>{if(p.system===s&&p.kind!=='keel')T.hurt.parts[i].on=false}),has=s=>L.some(p=>p.system===s);
for(const [s,what,see] of [['sense','current',T=>T.hurt.electric],['canopy','air in the cabin',T=>T.hurt.cabin],['steer','grip',T=>T.abyss.grip],['lift','grip',T=>T.abyss.grip]]){
 if(!has(s)){console.log('     no piece belongs to '+s);continue}
 const T=up();less(T,s);T.hurt.lost=9;fly(T,9);ok('without '+s+' there is less '+what,see(T)<.93,see(T).toFixed(2));
}
if(has('cool')){const heat=cut=>{const T=up();if(cut)less(T,'cool');T.hurt.lost=9;fly(T,20);return T.hurt.parts[E[0].piece].heat},a=heat(false),b=heat(true);ok('without cool the engines grow hotter',b>a+5,a.toFixed(0)+' and '+b.toFixed(0)+' K')}
console.log(bad?bad+' wrong':'all right');process.exitCode=bad?1:0;

// Low over broken ground at Mach 1.6 in gusts, nobody at the stick. A gust rolls the hull by up to twenty degrees, and what hangs lowest on it is then more
// than a metre lower: the ride has to know that. In the page one low Double Boost in eight struck the lava before it did. Here the ground is known at once and
// exactly, there it comes late and in coarse samples first: so a metre of air has to stay under every part of the craft (.4 m stayed before).
//   node tools/test/node/gusts.mjs [flights]
import fs from 'node:fs';import path from 'node:path';import {begin,keys,world} from '../lab/rig.mjs';import {ROOT} from '../shared.mjs';
const N=+(process.argv[2]||14),sm=(a,b,x)=>{const k=Math.max(0,Math.min(1,(x-a)/(b-a)));return k*k*(3-2*k)};let seed=5;const dice=()=>(seed=seed*16807%2147483647)/2147483647;
// Swells of thirty metres, and on them ribs of cooled lava, two metres high and as wide as the craft.
const swell=(x,z)=>7*Math.sin(x/170+1)*Math.cos(z/230)+3*Math.sin(z/61+x/140),rib=(x,z)=>2*Math.max(0,Math.sin(x/5.1+2*Math.sin(z/37))*Math.sin(z/7.3+1.4*Math.sin(x/29)))**3,ground=(x,z)=>60+swell(x,z)+rib(x,z);
// The engines and the skids where the craft of the page has them, two metres under its middle.
const J=JSON.parse(fs.readFileSync(path.join(ROOT,'assets/craft/fighter.json'))),S=J.sockets,hull=J.pieces.filter(p=>p.system==='hull'&&!p.joint);
let struck=0,least=9,most=0;const said=[];
for(let r=0;r<N;r++){
 const T=world(),c=T.craft;begin(T,0);const s=T.shape;s.belly=Math.min(...hull.map(p=>p.at[1]-p.size[1]));s.stand=-Math.min(...S.skid.map(q=>q.at[1]));s.touch=S.touch.map(t=>Math.abs(t.at[0])>4?[Math.sign(t.at[0])*4.68,-1.99,-1.47]:[...t.at]);s.skin=.05;
 T.ground=ground;T.prefs.keys.over=['KeyT'];const x=dice()*3e4,z=dice()*3e4,yaw=6.283*dice(),y=ground(x,z)+14;Object.assign(c,{yaw,aimYaw:yaw,pitch:0,aimPitch:0,speed:190,fresh:9});c.p=[x,y,z];c.v=[Math.sin(yaw)*190,0,Math.cos(yaw)*190];c.last={...c.last,p:[...c.p],yaw,pitch:0};
 let side=1,left=0;T.systems.push({name:'gusts',force(c,dt,out){if((left-=dt)<0){left=.1+.4*dice();side=dice()<.5?-1:1}out.turn[2]+=9*side*sm(3,14,c.agl)}});T.events.length=0;
 for(let t=0,hit=false;t<7&&!c.down;t+=1/60){keys(T,'KeyW',...t>.8?['ShiftLeft','KeyT']:[]);T.tick(1/60);most=Math.max(most,Math.abs(c.rock[2])*57.3);
  const Y=T.standing(c);for(const h of s.touch)least=Math.min(least,[0,1,2].reduce((q,i)=>q+[Y[0][1],Y[1][1],Y[2][1]][i]*h[i],c.p[1])-ground(c.p[0]+Y[0][0]*h[0]+Y[1][0]*h[1]+Y[2][0]*h[2],c.p[2]+Y[0][2]*h[0]+Y[1][2]*h[1]+Y[2][2]*h[2]));
  for(const e of T.events.splice(0))if((e.type==='hit'||e.type==='crash')&&!hit){hit=true;struck++;said.push(`flight ${r} at ${t.toFixed(1)} s, ${e.type} ${Math.round(e.force||0)} m/s, rolled ${(c.rock[2]*57.3).toFixed(0)}`)}}
}
for(const t of said)console.log('STRUCK '+t);
console.log(`${N} low flights in gusts over broken ground, ${struck} struck, least air under an engine or a tip ${least.toFixed(1)} m, rolled by up to ${most.toFixed(0)} degrees`);
process.exitCode=struck||least<.7?1:0;

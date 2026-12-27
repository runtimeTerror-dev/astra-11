// What does Double Boost cost the card, picture by picture, and what of it is not boost? At a size that stays, with every picture timed: boost for two and a half
// seconds, then the second press, held for two and a half, let go. Only true when nobody else is on the card.
//   node tools/test/turn.mjs alone 90 node tools/test/over.mjs [places, by commas] [out.json]      W, H: size, 2560 by 1600 without.
import fs from 'node:fs';import path from 'node:path';import {fly} from './fly.mjs';
const [,,only='',out='.test/over.json']=process.argv,W=+(process.env.W||2560),H=+(process.env.H||1600),want=only.split(',').filter(Boolean);
const PLACES={valley:f=>f.run('T.restart(null,0,T.places[0])'),sea:f=>f.at([139502,'+9',-54932,90,0],{speed:120,wait:.1}),lava:f=>f.at([-10800,'+16',6300,0,0],{speed:120,wait:.1}),high:f=>f.at([-3000,12000,-9000,40,0],{speed:200,wait:.1}),
 orbit:f=>f.run('T.restart(null,0,T.places.find(p=>p.name==="Low Orbit"))'),disk:f=>f.run('T.abyssAt({r:2.9,h:.07,phi:1.2,yaw:.5,pitch:-.06})')};
// Each query knows when it was asked and where the boosts stood; the governor stands still.
const WATCH=`(()=>{const T=A.flight.T,gl=A.gl,L=window.__over={list:[],t0:0},make=gl.createQuery.bind(gl),read=gl.getQueryParameter.bind(gl);Object.defineProperty(T.gov,'turn',{get:()=>-1,set(){}});
 gl.createQuery=()=>{const q=make();q.at=[__real()-L.t0,T.craft.boost||0,T.craft.over||0,T.craft.wind||0];return q};gl.getQueryParameter=(q,k)=>{const v=read(q,k);if(k===gl.QUERY_RESULT&&q.at&&L.on)L.list.push([...q.at,v/1e6]);return v};
 T.prefs.scale=1;T.prefs.fps=30;T.prefs.detail=3})()`;
const mean=l=>l.length?l.reduce((a,b)=>a+b,0)/l.length:NaN,say=v=>(isFinite(v)?v.toFixed(2):'-').padStart(8);
let bad=0;const f=await fly({w:W,h:H}),c=f.c,all={};
try{
 await c.ev(WATCH);console.log('ms on the card at '+W+' by '+H+', scale 1, High');console.log('place'.padEnd(9)+'   boost  breath  blow .5 s  held  fading   held less boost');
 for(const [n,go] of Object.entries(PLACES)){
  if(want.length&&!want.includes(n))continue;await go(f);await f.run('T.craft.energy=100;if(T.craft.burst)T.craft.burst.locked=false');await f.keys('KeyW');await f.wait(.9);await f.keys('KeyW','ShiftLeft');await f.wait(1.5);
  await c.ev('void(__over.list.length=0,__over.on=1,__over.t0=__real())');await f.wait(1);await f.keys('KeyW');await f.sleep(90);await f.keys('KeyW','ShiftLeft');await f.sleep(70);await f.keys('KeyW');await f.sleep(80);const t=await c.ev('__real()-__over.t0');await f.keys('KeyW','ShiftLeft');await f.wait(2.6);const e=await c.ev('__real()-__over.t0');await f.keys('KeyW');await f.wait(1);
  const l=await c.ev('__over.list'),a=mean(l.filter(x=>x[0]<t-260).map(x=>x[4])),of=(p,q)=>mean(l.filter(x=>x[0]>=t+1000*p&&x[0]<t+1000*q).map(x=>x[4])),held=of(.9,2.5);all[n]={t,e,list:l};
  console.log(n.padEnd(9)+say(a)+say(of(0,.17))+say(of(.17,.67))+say(held)+say(mean(l.filter(x=>x[0]>e+100).map(x=>x[4])))+say(held-a));
 }
 fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});fs.writeFileSync(out,JSON.stringify(all));
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,1500))}
const l=c.logs.filter(l=>/^(EXC|error|log:)/.test(l)&&!/AudioContext|pointer lock|favicon|404/i.test(l));if(l.length){bad=1;console.log('WRONG '+l.slice(0,6).join(' | ').slice(0,900))}
await c.close();process.exit(bad);

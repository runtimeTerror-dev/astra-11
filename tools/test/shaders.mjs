// Are the programs of two builds the same, text for text? A=<html or folder> B=<html or folder> node tools/test/shaders.mjs
// Every program that is linked counts: still page, all presets, the other hole, the way into flight, and near the hole.
import fs from 'node:fs';import {open,takeoff} from './browser.mjs';
const early=`(()=>{const P=WebGL2RenderingContext.prototype,src=new WeakMap,of=new WeakMap,all=window.__programs=[];
const S=P.shaderSource,A=P.attachShader,L=P.linkProgram;
P.shaderSource=function(s,t){src.set(s,t);return S.call(this,s,t)};
P.attachShader=function(p,s){(of.get(p)||of.set(p,[]).get(p)).push(s);return A.call(this,p,s)};
P.linkProgram=function(p){all.push((of.get(p)||[]).map(s=>src.get(s)));return L.call(this,p)}})()`;
const hash=t=>{let a=5381,b=52711;for(let i=0;i<t.length;i++){const c=t.charCodeAt(i);a=(a*33^c)>>>0;b=(b*31+c)>>>0}return a.toString(16)+b.toString(16)};
const seen={};
for(const side of ['A','B']){if(!process.env[side])continue;
 const c=await open({file:process.env[side],w:960,h:540,early});
 try{
  for(const k of ['Digit1','Digit2','Digit3','Digit4','Digit5','Digit6','Digit7','Digit8','Digit9','Digit0']){await c.key(k);await c.key(k,false);await c.sleep(350)}
  // The hole without spin has programs of its own.
  await c.ev("void document.getElementById('swap').click()");for(let i=0;i<60;i++){await c.sleep(150);if(await c.ev("document.getElementById('warming').hidden"))break}await c.ev("void document.getElementById('swap').click()");await c.sleep(300);
  const still=await c.ev('__programs.length');
  if(await takeoff(c)){await c.sleep(1500);await c.ev("void A.flight.T.abyssAt({r:1.3,h:.2,phi:1.2,yaw:1.2})");await c.sleep(2500);await c.ev("void A.flight.T.restart(null,0,A.flight.T.places[2])");await c.sleep(1500)}
  const list=JSON.parse(await c.ev('JSON.stringify(__programs)'));seen[side]=new Map(list.map(p=>[p.map(hash).join('+'),p]));
  console.log(side,list.length,'programs linked,',still,'of them before the flight,',seen[side].size,'different, gl',await c.ev('A.gl.getError()'),c.logs.filter(l=>!l.includes('AudioContext')).slice(0,4).join(' | ').slice(0,400));
 }catch(e){console.log(String(e).slice(0,1500))}
 await c.close()}
if(seen.A&&seen.B){
 const only=(x,y)=>[...x].filter(([k])=>!y.has(k)),a=only(seen.A,seen.B),b=only(seen.B,seen.A);
 console.log(a.length||b.length?'only in A '+a.length+', only in B '+b.length:'the same '+seen.A.size+' programs');
 const dir=process.env.OUT;if(dir&&(a.length||b.length)){fs.mkdirSync(dir,{recursive:true});for(const [n,l] of [['a',a],['b',b]])l.forEach(([k,p],i)=>p.forEach((t,j)=>fs.writeFileSync(dir+'/'+n+i+'_'+j+'.glsl',t)))}
 for(const [n,l] of [['A',a],['B',b]])for(const [k,p] of l.slice(0,12))console.log(n,k,p.map(t=>t.length).join('+'),JSON.stringify(p.at(-1).slice(-160)))}
process.exit(0);

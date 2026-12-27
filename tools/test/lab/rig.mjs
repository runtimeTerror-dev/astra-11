// The flight as pure logic, in Node: physics, damage, trips, camera, courses, what is said near the hole. These modules are
// the project's own. The page, the land, the card and the sound are not there, a few lines stand in for them.
//   const T=world({chi:.9,rate:.56,patch:[[old,new],...]});begin(T,0);keys(T,'KeyW');fly(T,10);T.craft.p ...
// T has every name of those modules, live, like the T of a test page. patch changes the sources like CUT.
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';import {fileURLToPath} from 'node:url';import {parse} from 'acorn';
import {sources,cutSources} from '../../build.mjs';import {readAll,read,order,resolve} from '../../names.mjs';import {ROOT} from '../shared.mjs';import {join} from '../flat.mjs';
const real=f=>/^(base\/(maths|planet|systems|detail)|fly\/|hole\/(state|abyss|kerr|eye)|craft\/(state|hurt)|sea\/slap|sky\/turn|ui\/(tale|wayout|afterglow|instruments|story|gauges|prompts|glyphs)|touch\/)/.test(f)&&!/^fly\/(wake|bombs)\.js$/.test(f),texts=sources(process.env.PROJECT||ROOT);
// Single functions and constants out of modules that are not there as a whole.
const take=(t,file,names)=>{const code=t.get(file),left=new Set(names.split(' ')),out=[];
 for(const n of parse(code,{ecmaVersion:'latest',sourceType:'module'}).body){const d=n.type==='ExportNamedDeclaration'?n.declaration:n,own=d?.id?[d.id.name]:(d?.declarations||[]).map(v=>v.id.name);if(own.some(x=>left.has(x))){out.push(code.slice(d.start,d.end));for(const x of own)left.delete(x)}}
 if(left.size)throw Error('tools/test/lab/rig.mjs takes '+[...left].join(', ')+' from '+file+', where it is no more');return out.join('\n')};
const stand=t=>`const PI=Math.PI,rad=PI/180,clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));let wall=0;const now=()=>wall,pass=ms=>{wall+=ms};
const s={rate:.56,kerr:true,time:0,chi:.9,light:1,glow:.66,sensor:1,shutter:.56,delay:1};
${take(t,'page/observatory.js','transitYaw lensYaw views')}
const el=()=>new Proxy(function(){},{get:(t,k)=>k===Symbol.toPrimitive?()=>'':k==='textContent'?'':el(),set:()=>true,apply:()=>el(),construct:()=>el()});
const $=id=>el(),document={createElement:()=>el(),body:el(),hasFocus:()=>true,querySelectorAll:()=>[],hidden:false,addEventListener(){}},addEventListener=()=>{},setInterval=()=>0,clearInterval=()=>{},canvas=el(),requestAnimationFrame=()=>{},devicePixelRatio=1,gl={},surface=()=>({}),drop=()=>{};
const best={},localStorage={setItem(){}},savePrefs=()=>{};
${take(t,'base/prefs.js','PAD')}
const prefs={shake:1,scale:0,keys:{},pad:{...PAD}};
const F={res:1},gov={note:'',noteAt:0},iris={gain:1,to:1,map:null},world={arches:[],lump:()=>0},craftKit={pieces:null,posed:null,wakes:[]},puffs=[],ears={was:[0,0],passed:0},heard={deep:{on:false},rough:0,ash:0,stones:0,roar:0,sea:0},pad={raw:null},winds={feel:{on:false,v:[0,0,0],warm:0}},land={},tide={ice:0},layWake=()=>{},carry=()=>[-0,-0,-0];
const said=[],tell=t=>{gov.note=t;gov.noteAt=now();said.push('tell: '+t)};
// Flat land five metres over the sea. T.ground=(x,z)=>height puts another in its place.
// T.waves=(x,z,t)=>{y,nx,nz,vy} with T.sea.moved=true rolls a sea there.
let ground=(x,z)=>5,waves=()=>({y:0,nx:0,nz:0,vy:0});const sea={moved:false},surfaceAt=(x,z)=>ground(x,z),groundAt=surfaceAt,seaAt=(x,z,t=clockNow)=>waves(x,z,t),seaTop=()=>0,wetAt=(x,z)=>ground(x,z)<0,seaRide=c=>sea.moved?seaAt(c.p[0],c.p[2]).y:0,normalAt=(x,z)=>{const e=1,a=ground(x-e,z)-ground(x+e,z),b=ground(x,z-e)-ground(x,z+e),l=Math.hypot(a,2*e,b);return a||b?[a/l,2*e/l,b/l]:[0,1,0]},lavaAt=()=>({melt:0}),followLand=()=>{},groundNow=()=>{},boundsAt=()=>[0,0],rawHeight=()=>5,runLand=()=>null,askFor=(f,w,h,done)=>done(new Float32Array(4*w*h).fill(5));
let state='fly',paused=false,titleAt=-9,title='',titleSmall='',zone=0,fadeFrom=0,begun=null;const kept={s:{light:1,glow:.66,sensor:1}};
const setTitleAt=v=>titleAt=v,setFadeFrom=v=>fadeFrom=v,setBegun=v=>begun=v,ping=()=>{},announce=(a,b='')=>{said.push('announce: '+a+' | '+b);titleAt=clockNow},pause=()=>{},capture=()=>{},locked=()=>false;
const freeMouse=()=>{},releaseKeys=()=>{input.keys.clear();input.left=input.right=false;input.mx=input.my=input.hand=0};
const hud=el(),ink=el(),hudW=1920,hudH=1080,mono='',onGlass=()=>true,onScreen=()=>null,text=()=>{},word=()=>{},tone=()=>'';
const gapTo=p=>{const A=spotAt(...craft.p),B=spotAt(...p);return Math.hypot(...[0,1,2].map(i=>A[i]-B[i]))};
${take(t,'ui/flight.js','setCourse restart cutTo again')}
// Modules that plug themselves in, base/systems.js, where there are any.
const all=(...a)=>{if(typeof each==='function')each(...a)};
// tick() of ui/flight.js without what is drawn and heard.
const events=[];
function tick(raw){
 const dt=clamp(raw,0,.1);wall+=raw*1000;
 const a=advance(dt),q=F.stood=pose(a);
 if(abyss.on)sense(dt);else senseFar(dt);
 hurtFrame(dt);
 s.time+=dt*mix(s.rate,abyss.R*(abyss.on?abyss.slow*abyss.pace:1),smooth(0,1,abyss.sight));
 camera(dt,q,prefs.shake,craft.still===0&&!trip.on&&craft.asked);shaken(q);
 for(const e of lost.splice(0)){events.push({t:wall/1000,own:abyss.own,r:abyss.r,...e});gaugeEvent(e,q);all('event',e,q)}
 encounter(dt,q);all('tick',dt,q,{p:view.p,axes:view.axes});return q;
}
`;
const hook=fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)),'../hook.js'),'utf8').replace(/^export /gm,''),made=new Map();
function script(patch){
 const key=JSON.stringify(patch);if(made.has(key))return made.get(key);
 const t=patch.length?cutSources(texts,patch,(a,b)=>{throw Error('patch not found: '+b)}):texts,{mods}=readAll('',t),list=order(mods).filter(real),S=stand(t),own=read('stand-ins',S),taken=new Set(own.own.keys()),none=[];
 for(const f of list){const M=mods.get(f);for(const n of M.outer)taken.add(n);for(const i of M.imports){const g=resolve(f,i.from);if(!real(g))for(const x of i.names)if(!own.own.has(x.name))none.push(x.name+' of '+g+', which '+f+' takes')}}
 if(none.length)throw Error('tools/test/lab/rig.mjs has nothing to stand in for '+none.join('; '));
 const {text,given}=join(mods,list,{taken}),r=new vm.Script(`(()=>{'use strict';\n${S}\n${text}\nplaceCraft(START,0);survey2();\n${hook}\nconst names=${given};names['stand-ins']={given:[],late:0,own:{${[...own.own.values()].map(b=>'get '+b.name+'(){return '+b.name+'}'+(/^(let|function)$/.test(b.kind)?',set '+b.name+'(v){'+b.name+'=v}':'')).join(',')}}};\nreturn gather(names)})()`,{filename:'flight.js'});
 made.set(key,r);return r}
const FLAT=new Float32Array(1001*1001).fill(5);
// The pieces of the craft as its model gives them: a small model of the tests' own, so what is written down in right/ does not change with the
// craft that flies in the page. PIECES=file takes those of another one.
const told=JSON.parse(fs.readFileSync(process.env.PIECES||path.join(process.env.PROJECT||ROOT,'assets/test/craft/fighter.json'))),pieces=told.pieces||told;
export function world({rate=.56,chi=.9,kerr=true,patch=[]}={}){
 const T=script(patch).runInNewContext({Math,console,performance,Float32Array,Float64Array,Uint8Array,Int16Array,Int32Array,Uint16Array,Uint32Array,Map,Set,Proxy,Symbol,setTimeout:()=>0,clearTimeout(){}});
 T.tellMap('flat',{x0:-5e5,z0:-5e5,cell:1000,n:1001,h:FLAT}); // the same land for whoever plans a trip
 T.s.rate=rate;T.s.chi=chi;T.s.kerr=kerr;T.craftKit.pieces=T.craftKit.posed=pieces;T.resetHurt();return T;
}
// Begin a flight at a place as enter() does.
export function begin(T,i){const p=T.places[i];T.restart(null,0,p);T.setFrame(p,1);return p}
export const keys=(T,...k)=>{T.input.keys.clear();for(const x of k)T.input.keys.add(x)};
export const fly=(T,sec,fps=60,each)=>{let t=0;while(t<sec-1e-9){const dt=typeof fps==='function'?fps(t):1/fps;T.tick(dt);t+=dt;if(each&&each(t,dt)===false)return t}return t};
export const rad3=v=>Math.hypot(...v),spotR=T=>T.kerr.radius(T.diskSpot(T.craft.p));

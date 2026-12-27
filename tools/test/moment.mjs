// The great moment, picture by picture, with everything that belongs to it on one line of time: what the flight does, what the ears are told, what goes to
// the motors of a controller that is not there. tools/test/moment.py lays it all on one sheet, tools/sound/render.mjs makes the sound of it.
//   node tools/test/turn.mjs 170 node tools/test/moment.mjs [place ...] [kind=double|boost|own|short] [out=<folder>] [seat=1] [dead=e1] [w=1280 h=720]
// dead: these engines are shot away before, e1 the upper right one, e03 one on each side.
// Writes <out>/<place>_<kind>/0180.jpg ... (by the sixtieths of a second), <out>/<place>_<kind>.json and .test/sound/visit/moment_<place>_<kind>.br
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {fly} from './fly.mjs';import {simPad} from './simpad.mjs';import {ROOT} from './browser.mjs';
export const WHERE={valley:{at:[0,'+70',-5330,0,2],v:190},low:{at:[0,'+14',-5330,0,1],v:190},sea:{at:[139502,'+9',-54932,90,0],v:190},coast:{at:[23779,'+30',-47400,0,0],v:190},lava:{at:[-10800,'+14',6300,0,0],v:190},volcano:{at:[-26500,900,-11500,0,4],v:200},
 high:{at:[0,12000,-5330,0,4],v:650},orbit:{at:'orbit',v:1500},hole:{hole:{r:1.6,h:.05,phi:1.2,yaw:.6}},near:{hole:{r:1.25,h:.12,phi:1.2,yaw:1.2}}};
const o={kind:'double',w:1280,h:720},want=[];for(const a of process.argv.slice(2)){const m=a.match(/^(\w+)=(.*)$/);if(m)o[m[1]]=/^\d+$/.test(m[2])?+m[2]:m[2];else want.push(a)}
const out=path.resolve(o.out||path.join(ROOT,'.test/moment'));fs.mkdirSync(out,{recursive:true});
// Sixtieths of a second from the start of the film: button, how far. 7 is the right trigger, 4 LB, 5 RB.
const HANDS={double:[[0,7,1],[60,4,1],[150,4,0],[168,4,1],[173,4,0],[180,4,1],[430,4,0]],boost:[[0,7,1],[60,4,1],[300,4,0]],own:[[0,7,1],[60,5,1],[300,5,0]],short:[[0,7,1],[60,4,1],[64,4,0],[70,4,1],[74,4,0]]};
const LONG={double:560,boost:420,own:420,short:1000};
const HALT=`(()=>{const r=window.requestAnimationFrame.bind(window),q=[];window.__halt=false;window.requestAnimationFrame=f=>window.__halt?q.push(f):r(f);window.__free=()=>{window.__halt=false;for(const f of q.splice(0))r(f)}})()`;
const f=await fly({w:o.w,h:o.h,out,early:simPad()+';'+HALT});await f.hud(true);await f.run("document.getElementById('brief').style.display='none';T.setDetail('',3);T.volcano.auto=false;return 1");
await f.ev(`(()=>{const T=A.flight.T,flat=(k,v)=>ArrayBuffer.isView(v)?[...v]:typeof v==='number'&&!Number.isInteger(v)?+v.toPrecision(6):v,way=t=>({on:t.on,phase:t.phase,work:t.work,burn:t.burn,brake:t.brake,charge:t.charge,warp:t.warp,arrive:t.arrive,load:t.load});
 const ear=()=>{const {ground,trip:t,near,...S}=T.heard;return JSON.stringify({...S,near:near.map(({id,cue,p,v,size,level})=>({id,cue,p,v,size,level})),trip:t.on?way(t):{on:false}},flat)};
 const said=[],told=[],own=T.of['sound/sound.js'].sound,event=own.event;let beat=0;own.event=(n,d)=>{said.push([beat/60,n,d&&JSON.parse(JSON.stringify(d,flat))]);return event.call(own,n,d)};
 T.systems.push({name:'the film',order:99,event:e=>told.push([beat,JSON.parse(JSON.stringify(e,flat))])});
 // Begins, goes on by n pictures of a sixtieth of a second each, ends. What nobody will look at is not drawn, but for the eighteen before each that is kept:
 // the picture is made of the ones before it.
 let was,from,v,x,k,hud,R;const next=(l,b)=>l.find(q=>q>=b);
 window.__begin=(hands,kept,w,h)=>{was=__clock(1/60);__halt=true;beat=0;said.length=told.length=0;__pad.sent.length=0;from=performance.now();v=T.craft.speed;k=new OffscreenCanvas(w,h);x=k.getContext('2d',{willReadFrequently:true});hud=document.getElementById('hud');R={hands,kept,rows:[],ears:[],pics:[]}};
 window.__on_by=n=>{const t=__real();for(let i=0;i<n&&A.flight.state==='fly';i++){for(const [at,b,much] of R.hands)if(at===beat)__pad.button(b,much);const q=next(R.kept,beat);T.F.blind=q!==undefined&&q-beat<18?0:1;T.gov.every=T.gov.now=1;T.gov.refresh=1000/60;
   A.flight.tick(__on(1000/60));const c=T.craft,d=T.drive,V=T.view;R.rows.push([beat,c.speed,(c.speed-v)*60/9.81,c.thrust,c.boost,c.over,c.wind,c.punch,c.energy,V.wide,Math.hypot(V.p[0]-c.p[0],V.p[1]-c.p[1],V.p[2]-c.p[2]),c.agl,...d.over,...d.burn,...d.rpm].map(q=>+(+q||0).toPrecision(5)));v=c.speed;R.ears.push(ear());
   if(q===beat){x.drawImage(A.gl.canvas,0,0,k.width,k.height);x.drawImage(hud,0,0,k.width,k.height);const at=beat;R.pics.push(k.convertToBlob({type:'image/jpeg',quality:.9}).then(b=>b.arrayBuffer()).then(b=>{const u=new Uint8Array(b);let s='';for(let i=0;i<u.length;i+=32768)s+=String.fromCharCode(...u.subarray(i,i+32768));return [at,btoa(s)]}))}
   beat++}return __real()-t};
 window.__end=()=>{T.F.blind=0;__pad.rest();__clock(was);__free();return JSON.stringify({rows:R.rows,said,told,sent:__pad.sent.map(([t,k,q])=>[+((t-from)/1000).toFixed(4),k,q]),ears:'['+R.ears.join()+']'})};
 window.__taken=async()=>Promise.all(R.pics.splice(0))})()`);
const upTo=(a,b,s)=>Array.from({length:Math.floor((b-a)/s)+1},(_,i)=>a+i*s);
// Which pictures are kept: close together round the blow, then a few.
const KEEP={double:[60,66,72,168,...upTo(176,232,2),...upTo(236,300,8),330,430,436,444,456,480,520],boost:[60,64,68,72,80,100,140,200,300,310,330,400],own:[60,64,68,72,80,100,140,200,300,310,330,400],short:[60,70,84,88,92,100,140,300,600,640,660,680,...upTo(700,800,4),820,840,870,900]};
for(const name of want.length?want:['valley']){
 const p=WHERE[name],t0=Date.now(),kind=o.kind;if(!p){console.log('no such place:',name);continue}
 if(p.hole)await f.run(`T.abyssAt(${JSON.stringify(p.hole)});return 1`);else await f.at(p.at,{speed:p.v,wait:1.6});
 if(p.hole)await f.sleep(1800);if(o.seat)await f.run("T.of['ui/input.js'].act('seat');return 1");
 if(o.dead)await f.run(`for(const i of ${JSON.stringify([...o.dead.slice(1)].map(Number))})for(let n=0;n<14&&T.hurt.engines[i]>.05;n++)T.knock({at:[...T.mouths.at[i]],v:[0,0,260],mass:900,heat:900,size:.5});return 1`);
 await f.run('T.craft.energy=100;return 1');await f.go();
 const folder=path.join(out,name+'_'+kind);fs.rmSync(folder,{recursive:true,force:true});fs.mkdirSync(folder);
 const all=o.n||LONG[kind],kept=KEEP[kind].filter(q=>q<all);let spent=0;await f.ev(`void __begin(${JSON.stringify(HANDS[kind])},${JSON.stringify(kept)},${o.w},${o.h})`);
 for(let i=0;i<all;i+=20){spent+=await f.ev(`__on_by(${Math.min(20,all-i)})`);for(const [at,b] of await f.ev('__taken()'))fs.writeFileSync(path.join(folder,String(at).padStart(4,'0')+'.jpg'),Buffer.from(b,'base64'))}
 const r=JSON.parse(await f.ev('__end()'));
 const ears=JSON.parse(r.ears),tape={seconds:ears.length/60,told:true,running:true,frames:ears.map((S,i)=>[+(i/60).toFixed(4),1/60,S]),events:r.said.map(([t,n,d])=>[+t.toFixed(4),n,d]),marks:HANDS[kind].map(([t,b,v])=>[t/60,(b===7?'RT':b===4?'LB':'RB')+(v?' down':' up')])};
 const sounds=path.join(ROOT,'.test/sound/visit');fs.mkdirSync(sounds,{recursive:true});fs.writeFileSync(path.join(sounds,`moment_${name}_${kind}.br`),zlib.brotliCompressSync(JSON.stringify(tape),{params:{[zlib.constants.BROTLI_PARAM_QUALITY]:4}}));
 fs.writeFileSync(path.join(out,`${name}_${kind}.json`),JSON.stringify({name,kind,kept,hands:HANDS[kind],rows:r.rows,told:r.told,said:r.said.map(([t,n,d])=>[t,n,d?.step||d?.i]),sent:r.sent}));
 console.log(name,kind,r.rows.length+' steps in '+(spent/1000).toFixed(1)+' s,',r.told.map(([b,e])=>(b/60).toFixed(2)+' '+e.type+(e.step?' '+e.step:'')).slice(0,24).join(', '),r.sent.length+' orders to the motors,',((Date.now()-t0)/1000).toFixed(0)+' s');await f.wrong();await f.sleep(300);
}
await f.c.close();process.exit(0);

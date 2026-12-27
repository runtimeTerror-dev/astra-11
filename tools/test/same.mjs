// The same moment of two versions, compared pixel by pixel. For work that must not change the picture.
//   node tools/test/turn.mjs 150 node tools/test/same.mjs <folder> [place ...]     takes them. PROJECT=<another copy> takes them from there
//   node tools/test/same.mjs <folder a> <folder b>                                 compares them, no card needed. Differences go to <folder b>/off
// The page's own loop stands still. Clock and dice are ours, everything the card is asked for has come back before the next picture, and at each
// place all targets are let go and made anew, as if the flight had just begun. So two runs of one version give the same picture to the last bit.
// place: a name from places.mjs, or name=x,+y,z,heading,tip. Behind it :seat for the view from the seat, :fly for half a second at 160 m/s, which
// shows whether motion is the same. SCALE=.76 draws at that render scale. SET='T.sea.moved=true' is
// run in the page first, with T and gl. UNDER=1 also keeps the light before the water, as halves.
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';import {pathToFileURL} from 'node:url';
import {open,takeoff} from './browser.mjs';import {PLACES} from './places.mjs';
export const PROOF=['valley','sea','seaHigh','coast','coastB','bay','lake','lakeHigh','river','canyon','fjord','tongue','volcano0','volcano2','deck','storm','orbit','lake:seat','sea:seat','coast:fly','river:fly','sea:fly'];
const STILL=`(()=>{
 const raf=requestAnimationFrame.bind(window),real=performance.now.bind(performance);let held=false,at=0,x=1;
 performance.now=()=>held?at:real();window.requestAnimationFrame=f=>held?0:raf(f);
 Math.random=()=>{x=x+0x6D2B79F5|0;let t=Math.imul(x^x>>>15,1|x);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
 window.__hold=()=>{at=real();held=true};window.__seed=n=>{x=n};window.__at=v=>v===undefined?at:at=v})()`;
const PAGE=`(()=>{
 const T=A.flight.T,gl=A.gl,F=T.F,post=T.of['world/ground.js'].post,rest=()=>new Promise(r=>setTimeout(r,0));
 const heard=async()=>{gl.flush();for(let i=0;i<4000;i++){await rest();if(post.jobs.every(j=>gl.getSyncParameter(j.sync,gl.SYNC_STATUS)===gl.SIGNALED)&&(!T.sky.asked||gl.getQueryParameter(T.sky.asks[26],gl.QUERY_RESULT_AVAILABLE)))return}throw Error('the card does not answer')};
 // Every number the modules remember, by its name.
 const state=()=>{const o={},seen=new Set(),walk=(n,v,d)=>{
  if(typeof v==='number'||typeof v==='boolean'||typeof v==='string'){o[n]=typeof v==='string'?v.slice(0,60):v;return}
  if(!v||typeof v!=='object'||d>5||seen.has(v)||v instanceof Node||v instanceof Promise||/^WebGL|^Audio|Node$/.test(v.constructor?.name||''))return;seen.add(v);
  if(ArrayBuffer.isView(v)){let h=0;const b=new Uint8Array(v.buffer,v.byteOffset,Math.min(v.byteLength,4e6));for(let i=0;i<b.length;i++)h=Math.imul(h^b[i],16777619);let q=0;if(!(v instanceof DataView))for(let i=0;i<Math.min(v.length,1e6);i++)q+=Math.abs(Number(v[i]));o[n]='bytes '+h+', sum '+q;return}
  const l=v instanceof Map||v instanceof Set?[...v.entries()].slice(0,200):Object.entries(v).slice(0,400);for(const [k,x] of l)walk(n+'.'+(typeof k==='object'?'x':k),x,d+1)};
  for(const m in T.of)for(const k of Object.keys(T.of[m])){let v;try{v=T.of[m][k]}catch(e){continue}if(typeof v!=='function')walk(m+' '+k,v,0)}return o};
 const pack=async a=>{const b=new Uint8Array(await new Response(new Blob([a]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));return btoa(s)};
 const sky0={frames:8,next:8,need:0,peak:[0,0],leap:false,blend:0,step:.0093,tick:0,spin:[0,0,0],sway:[0,0,0],was:[0,0,0],rates:[0,0,0,0],delta:[0,0,0,0],widen:0,still:0,pulse:0,quick:false,lamp:[1.6,1.1,.8],lampGoal:[1.6,1.1,.8],asked:false};
 window.__still=async({x,y,z,a,t,seat,fly,scale,under,mind})=>{
  __seed(11);__at(1e6);await heard();T.takePost();
  T.each('free');T.freeTargets();T.freeSky();T.freeVapour();T.closeFree();F.before=null;
  T.prefs.scale=scale;Object.assign(T.gov,{every:1,scale,refresh:1000/60,gaps:[],now:1,sky:1,gas:1,calm:0,over:0,last:-1e9,last0:0});F.res=scale;
  Object.assign(T.sky,sky0);T.clockNow=500;T.s.time=40;F.frame=0;F.turn=0;F.w=0;T.of['ui/flight.js'].last=0;
  Object.assign(T.cloudDeck,{clock:undefined,last:undefined});Object.assign(T.iris,{gain:1,to:1,wait:0,asked:false});Object.assign(T.tide,{hold:[1,1],ice:0,deep:90,asked:false,age:0,track:[],was:null,wake:null});
  // What the craft and the hole remember of the time before the clock was held.
  {const q=T.of['craft/plasma.js'],n=q.now,l=q.buf,c=T.of['hole/close.js'];T.of['fly/drive.js'].clock=5;Object.assign(n,{path:0,own:5,sky:5,histAt:0,hit:0,last:0,wait:0,owed:0,due:0,flash:0,grown:1,glare:0,gust:0,magnet:0,V:{}});
   for(const b of [n.hist,n.beat,l.burst,l.arc,l.trail,l.line,c.felt.ahead])b.fill(0);Object.assign(c.felt,{rho:0,heat:0,glow:[0,0,0],rough:0,known:false});c.felt.raw?.fill(0);c.close.idle=5;c.close.glow=[0,0,0];T.abyss.drag=null;T.gov.cost=8;T.gov.turn=0}
  {const k=T.craftKit,j=T.of['craft/jets.js'],d=T.of['world/winds.js'].winds,g=T.of['render/grains.js'];Object.assign(k.s,{pitch:0,yaw:0,roll:0,brake:0,hover:0,boost:0,thrust:0,fan:0,gas:0,bell:0,since:9,armed:1});k.turn=-1;k.clock=0;for(const l of k.wakes||[])l.length=0;k.ring={way:[0,-1,0],tone:[0,0,0],to:null,asked:false,on:0};
   {const S=T.of['craft/streams.js'].streams;S.n=0;for(const [k,v] of [['gas',0],['jet',0],['length',0],['fire',0],['age',9],['front',99],['end',-9],['kick',0],['off',true]])S[k].fill(v);S.run.forEach(r=>r.fill(0));j.beat.splice(0,4,0,1.7,3.1,4.4)}Object.assign(j.last,{axes:null,turn:[0,0]});d.drift.forEach(v=>v.fill(0));d.low.set=d.high.set=0;g.grains.clock=0;g.grains.born=0;for(const K of T.kindList)K.until=K.head=0;for(const l of T.of['fly/state.js'].STEERED)if('wait' in l[0])l[0].wait=0}
  T.trip.on=false;T.view.seated=!!seat;T.view.seat=seat?1:0;
  T.restart(null,0,{craft:[x,typeof y==='string'?0:y,z],heading:a,tip:t});
  const h=typeof y==='string'?T.surfaceAt(x,z)+ +y.slice(1):y,k=T.craft,pin=()=>{k.p=[x,h,z];k.yaw=k.aimYaw=a;k.pitch=k.aimPitch=t;k.last.p=[...k.p];k.last.yaw=a;k.last.pitch=t;k.v=[0,0,0]};
  const step=async(ms,free)=>{if(!free)pin();T.gov.cost=8;T.gov.turn=0;T.flight.tick(__at(__at()+ms));await heard()};
  k.power=1;for(let i=0;i<44;i++)await step(100);for(let i=0;i<50;i++)await step(1000/60);
  if(fly){pin();const Z=T.nose(a,t,0)[2];k.v=Z.map(v=>v*160);k.speed=160;for(let i=0;i<30;i++)await step(1000/60,true)}
  if(!fly)pin();T.flight.tick(__at(__at()+1000/60));
  const mine=mind?JSON.stringify(state()):null;const w=gl.drawingBufferWidth,g=gl.drawingBufferHeight,px=new Uint8Array(4*w*g);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,w,g,gl.RGBA,gl.UNSIGNED_BYTE,px);
  const o={w,h:g,iw:F.iw,ih:F.ih,p:k.p,error:gl.getError()},got=window.__got={pic:await pack(px)};if(mine)got.mind=await pack(new TextEncoder().encode(mine));
  if(under){const f=new Uint16Array(4*F.iw*F.ih);gl.bindFramebuffer(gl.FRAMEBUFFER,F.under.f);gl.readPixels(0,0,F.iw,F.ih,gl.RGBA,gl.HALF_FLOAT,f);got.under=await pack(f)}
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);o.long={};for(const k in got)o.long[k]=got[k].length;return o}})()`;
// A picture as a file, rows from the top. px: four bytes for each pixel, rows from the bottom.
export function png(file,w,h,px){
 const raw=Buffer.alloc((3*w+1)*h);for(let y=0;y<h;y++)for(let x=0,o=y*(3*w+1)+1,i=4*w*(h-1-y);x<w;x++,o+=3,i+=4){raw[o]=px[i];raw[o+1]=px[i+1];raw[o+2]=px[i+2]}
 const part=(k,d)=>{const b=Buffer.alloc(12+d.length);b.writeUInt32BE(d.length,0);b.write(k,4,'latin1');d.copy(b,8);b.writeUInt32BE(zlib.crc32(b.subarray(4,8+d.length)),8+d.length);return b},head=Buffer.alloc(13);
 head.writeUInt32BE(w,0);head.writeUInt32BE(h,4);head.set([8,2,0,0,0],8);
 fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),part('IHDR',head),part('IDAT',zlib.deflateSync(raw,{level:3})),part('IEND',Buffer.alloc(0))]));
}
// Long answers in pieces: the socket drops what is longer than some 4 MB.
async function whole(c,k,n){const l=[];for(let i=0;i<n;i+=1e6)l.push(await c.ev(`__got.${k}.slice(${i},${i+1e6})`));return Buffer.from(l.join(''),'base64')}
export async function take(out,wanted=PROOF){
 out=path.resolve(out);fs.mkdirSync(out,{recursive:true});const w=+(process.env.W||1600),h=+(process.env.H||900),c=await open({w,h,early:STILL});let bad=0;
 try{
  if(!await takeoff(c))throw Error('no flight\n'+c.logs.slice(0,12).join('\n').slice(0,3000));
  await c.ev('__hold()');await c.ev(PAGE);if(process.env.SET)console.log('  SET: '+await c.ev(`(async()=>{const T=A.flight.T,gl=A.gl;${process.env.SET}})()`));await c.ev(`__still(${JSON.stringify({x:PLACES.valley[0],y:PLACES.valley[1],z:PLACES.valley[2],a:0,t:0,scale:+(process.env.SCALE||1)})})`); // once for nothing: what is left of the start is gone then
  for(const said of wanted){
   const [spot,how='']=said.split(':'),[name,at]=spot.split('='),p=at?at.split(',').map(v=>v[0]==='+'?v:+v):PLACES[name];if(!p){console.log('no such place: '+said);bad=1;continue}
   const t=Date.now(),[x,y,z,a=0,tip=0]=p,o=await c.ev(`__still(${JSON.stringify({x,y,z,a:a/57.29578,t:tip/57.29578,seat:how==='seat',fly:how==='fly',scale:+(process.env.SCALE||1),under:!!process.env.UNDER,mind:!!process.env.MIND})})`);
   const f=path.join(out,name+(how?' '+how:'')),pic=await whole(c,'pic',o.long.pic),px=zlib.gunzipSync(pic);
   fs.writeFileSync(f+'.bytes.gz',pic);png(f+'.png',o.w,o.h,px);if(o.long.under)fs.writeFileSync(f+'.under.gz',await whole(c,'under',o.long.under));if(o.long.mind)fs.writeFileSync(f+'.mind.json',zlib.gunzipSync(await whole(c,'mind',o.long.mind)));
   fs.writeFileSync(f+'.json',JSON.stringify({w:o.w,h:o.h,iw:o.iw,ih:o.ih,p:o.p}));console.log('  '+said+' '+((Date.now()-t)/1000).toFixed(1)+' s'+(o.error?', card error '+o.error:''));if(o.error)bad=1;
  }
 }catch(e){bad=1;console.log(String(e.stack||e).slice(0,3000))}
 const wrong=c.logs.filter(l=>/EXC|rror/.test(l));if(wrong.length){bad=1;console.log('  WRONG',wrong.slice(0,6).join(' | ').slice(0,2000))}
 await c.close();return bad;
}
const half=h=>{const s=h&0x8000?-1:1,e=h>>10&31,m=h&1023;return s*(e?e===31?(m?NaN:Infinity):2**(e-15)*(1+m/1024):2**-14*m/1024)};
export function compare(a,b){
 const names=fs.readdirSync(a).filter(f=>f.endsWith('.bytes.gz')&&fs.existsSync(path.join(b,f))).map(f=>f.slice(0,-9)),off=path.join(b,'off');let most=0;
 console.log('place'.padEnd(18)+'greatest  other    over 1   of all   where (from the left, from the top)');
 for(const n of names){
  const get=(d,e)=>zlib.gunzipSync(fs.readFileSync(path.join(d,n+e))),A=get(a,'.bytes.gz'),B=get(b,'.bytes.gz'),{w,h}=JSON.parse(fs.readFileSync(path.join(b,n+'.json'),'utf8'));
  if(A.length!==B.length){console.log(n.padEnd(18)+'another size');most=255;continue}
  let top=0,any=0,over=0,x0=w,x1=0,y0=h,y1=0,sum=0;const D=Buffer.alloc(A.length,255);
  for(let i=0;i<A.length;i+=4){const d=Math.max(Math.abs(A[i]-B[i]),Math.abs(A[i+1]-B[i+1]),Math.abs(A[i+2]-B[i+2]));D[i]=D[i+1]=D[i+2]=Math.min(255,d*40);if(!d)continue;any++;sum+=d;if(d>1)over++;if(d>top)top=d;const p=i/4,x=p%w,y=h-1-Math.floor(p/w);if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  let light='';if(fs.existsSync(path.join(a,n+'.under.gz'))&&fs.existsSync(path.join(b,n+'.under.gz'))){
   const p=get(a,'.under.gz'),q=get(b,'.under.gz'),P=new Uint16Array(p.buffer,p.byteOffset,p.length/2),Q=new Uint16Array(q.buffer,q.byteOffset,q.length/2);let k=0,far=0,by=0;
   for(let i=0;i<P.length;i++)if(P[i]!==Q[i]){k++;const u=half(P[i]),v=half(Q[i]),d=Math.abs(u-v)/Math.max(1e-3,Math.abs(u));if(d>far){far=d;by=i}}
   light='   light before the water: '+(k?k+' numbers differ, at most by '+(100*far).toFixed(3)+' % ('+half(P[by]).toFixed(4)+' '+half(Q[by]).toFixed(4)+')':'the same')}
  const m=[a,b].map(d=>path.join(d,n+'.mind.json'));if(m.every(x=>fs.existsSync(x))){const [p,q]=m.map(x=>JSON.parse(fs.readFileSync(x,'utf8'))),l=Object.keys(p).filter(k=>p[k]!==q[k]);fs.writeFileSync(path.join(b,n+'.other.txt'),l.map(k=>k+'  '+p[k]+'  '+q[k]).join('\n'));light+='   '+l.length+' variables differ, see '+n+'.other.txt'}
  most=Math.max(most,top);console.log(n.padEnd(18)+String(top).padEnd(10)+String(any).padEnd(9)+String(over).padEnd(9)+((100*any/(w*h)).toFixed(4)+' %').padEnd(11)+(any?x0+'..'+x1+', '+y0+'..'+y1+', mean of them '+(sum/any).toFixed(2):'')+light);
  if(top){fs.mkdirSync(off,{recursive:true});png(path.join(off,n+'.png'),w,h,D)}
 }
 return most;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const a=process.argv.slice(2),full=d=>d&&fs.existsSync(d)&&fs.statSync(d).isDirectory();
 if(a.length===2&&full(a[0])&&full(a[1]))process.exit(compare(a[0],a[1])>1?1:0);
 process.exit(await take(a[0]||'.test/same',a.length>1?a.slice(1):undefined));
}

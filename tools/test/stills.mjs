// The still views of the page, picture by picture: does the flight leave the observatory alone?
//   FILE=<today's page.html> node tools/test/turn.mjs 90 node tools/test/stills.mjs <folder a>      the page as it was
//   node tools/test/turn.mjs 90 node tools/test/stills.mjs <folder b> [view ...]                    this project
//   node tools/test/same.mjs <folder a> <folder b>                                                  compares them, no card needed
// The page's own loop runs, but clock and dice are ours: every view is set at the same moment, at full size, and gets the same ninety pictures of
// a sixtieth of a second. So two runs of one page give the same picture to the last bit. `flown` is the first view again after a flight and back.
import fs from 'node:fs';import path from 'node:path';import zlib from 'node:zlib';
import {open,takeoff} from './browser.mjs';import {png} from './same.mjs';
const OURS=`(()=>{const raf=requestAnimationFrame.bind(window),real=performance.now.bind(performance);let held=false,at=0,x=1,q=[];
 performance.now=()=>held?at:real();window.requestAnimationFrame=f=>held?(q.push(f),0):raf(f);
 Math.random=()=>{x=x+0x6D2B79F5|0;let t=Math.imul(x^x>>>15,1|x);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
 window.__seed=n=>{x=n};window.__hold=on=>{if(on){at=real();held=true}else{held=false;const l=q;q=[];for(const f of l)raf(f)}};window.__at=v=>{at=v};window.__waits=()=>q.length;
 window.__step=ms=>{at+=ms;const l=q;q=[];for(const f of l)f(at)}})()`;
const VIEW=`window.__view=async(i,n)=>{
 const gl=A.gl,rest=()=>new Promise(r=>setTimeout(r,0));__seed(7);__at(1e6*(i+1));A.s.time=40;A.preset(i,true);
 for(let k=0;k<n;k++){__step(1000/60);if(k%8===7){gl.finish();await rest()}}
 __step(1000/60);const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,px=new Uint8Array(4*w*h);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
 const b=new Uint8Array(await new Response(new Blob([px]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());let s='';for(let i=0;i<b.length;i+=32768)s+=String.fromCharCode(...b.subarray(i,i+32768));window.__got=btoa(s);
 return {w,h,long:__got.length,error:gl.getError(),scale:A.scale,time:A.s.time,waits:__waits()}}`;
const out=path.resolve(process.argv[2]||'.test/stills'),only=process.argv.slice(3).map(Number);fs.mkdirSync(out,{recursive:true});
const NAMES=['01','02','03','04','05','06','07','08','09','G','L','B','N'],c=await open({w:1600,h:900,early:OURS});let bad=0;
const take=async(i,name)=>{const t=Date.now(),o=await c.ev(`__view(${i},90)`),l=[];for(let k=0;k<o.long;k+=1e6)l.push(await c.ev(`__got.slice(${k},${k+1e6})`));
 const pic=Buffer.from(l.join(''),'base64'),f=path.join(out,name);fs.writeFileSync(f+'.bytes.gz',pic);png(f+'.png',o.w,o.h,zlib.gunzipSync(pic));fs.writeFileSync(f+'.json',JSON.stringify({w:o.w,h:o.h}));
 console.log(`  ${name}  ${o.w}x${o.h}, scale ${o.scale}, at ${o.time.toFixed(3)} s, ${((Date.now()-t)/1000).toFixed(1)} s${o.error?', card error '+o.error:''}${o.waits===1?'':', '+o.waits+' loops'}`);if(o.error||o.waits!==1)bad=1};
try{
 // Always the same number of pixels, whatever the machine could do while it loaded.
 await c.ev(`{const q=document.getElementById('quality');q.value='1';q.dispatchEvent(new Event('input',{bubbles:true}));q.dispatchEvent(new Event('change',{bubbles:true}));const p=document.getElementById('cap');if(p){p.value='0';p.dispatchEvent(new Event('change',{bubbles:true}))}}`);
 await c.sleep(300);await c.ev(VIEW+';0');await c.ev('__hold(true)');await c.sleep(300);
 for(let i=0;i<NAMES.length;i++)if(!only.length||only.includes(i))await take(i,'view '+NAMES[i]);
 if(!only.length){await c.ev('__hold(false)');if(!await takeoff(c))throw Error('no flight');await c.sleep(1500);await c.ev("A.flight.exit()");for(let i=0;i<100&&await c.ev("A.flight.state")!=='off';i++)await c.sleep(100);await c.sleep(1500);await c.ev('__hold(true)');await c.sleep(300);await take(0,'view 01 flown');await take(5,'view 06 flown')}
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,2000))}
const wrong=c.logs.filter(l=>/EXC|rror/.test(l));if(wrong.length){bad=1;console.log('  WRONG',wrong.slice(0,6).join(' | ').slice(0,1500))}
await c.close();process.exit(bad);

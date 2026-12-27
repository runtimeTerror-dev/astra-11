// A small page of your own on the real graphics card: for a new program, before it goes into the big page. It loads in a second or
// two instead of twenty and takes little memory, so it hardly waits.
//   node tools/test/turn.mjs short 40 node tools/test/small.mjs page.html steps.mjs [out]
// page.html is served as it is, with everything that lies beside it. The modules of the project are under /src/: files that hold only
// shader text can be taken into the page as they are (<script type="module">import {WAVES} from '/src/sea/waves.glsl.js'...), so that
// what was tried is what goes into the flight. The page sets window.ready=true when it can be looked at, or window.ready='what is wrong'.
// steps.mjs: export default async ({ev,shot,sleep,logs,out})=>{await ev('draw(1.5)');await shot('a')}     shot('a') writes out/a.jpg. W, H: size.
import fs from 'node:fs';import path from 'node:path';import {pathToFileURL} from 'node:url';import {launch,ROOT} from './browser.mjs';
const [page,steps,to]=process.argv.slice(2),out=path.resolve(to||path.join(ROOT,'.test/small'));fs.mkdirSync(out,{recursive:true});
const w=+(process.env.W||1600),h=+(process.env.H||900),t0=Date.now(),c=await launch({file:path.resolve(page),raw:true,w,h});let bad=0;
try{
 let r;for(let i=0;i<250;i++){r=await c.ev('window.ready??window.P?.ready');if(r||c.logs.some(l=>l.startsWith('EXC')))break;await c.sleep(100)}
 console.log('ready after '+(Date.now()-t0)+' ms');if(r!==true)throw Error('the page is not ready: '+r);
 await (await import(pathToFileURL(path.resolve(steps)))).default({...c,w,h,out,shot:(n,q=92)=>c.shot(path.isAbsolute(n)?n:path.join(out,n+(/\.(jpg|png)$/.test(n)?'':'.jpg')),q)},path.dirname(path.resolve(page)).replaceAll('\\','/'));
}catch(e){bad=1;console.log(String(e.stack||e).slice(0,3000))}
if(c.logs.length)console.log(c.logs.slice(0,14).join('\n').slice(0,4000));await c.close();process.exit(bad);

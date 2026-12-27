// A page of the project, or an old one in a single file, in a headless browser on the real graphics card.
// PROJECT=<folder> or FILE=<page.html> say which; without either it is the project this lies in.
// CUT='[["old","new"],...]' changes the sources on their way, to see what a part of them does.
// SOFT=1 draws on the processor, without the card and without a turn: two minutes to load at W=320 H=180, and its times mean nothing, but one sees whether
// a tool works and whether anything is refused. One at a time, and behind everybody else's work: it would take most of the cores.
// PLAIN=1 leaves the browser the room for built programs that it has at the owner's: what a second visit finds there.
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';
import {build} from '../build.mjs';import {ROOT,SHARED} from './shared.mjs';import {serveFile} from '../serve.mjs';import {oldPage,GHOST} from './oldpage.mjs';
export {ROOT,SHARED};
export const file=process.env.FILE||process.env.PROJECT||ROOT;
// At most three browsers share the card. EXCLUSIVE=1 takes every slot, for timing runs. MINE=1 has a fourth for whoever joins the parts.
const SLOTS=3,held=[],slots=path.join(SHARED,'slots');
const alive=pid=>{try{process.kill(pid,0);return true}catch{return false}};
function grab(i){const d=slots+'/'+i;try{fs.mkdirSync(d,{recursive:false});fs.writeFileSync(d+'/pid',''+process.pid);held.push(d);return true}catch{try{const pid=+fs.readFileSync(d+'/pid','utf8');if(!alive(pid)){fs.rmSync(d,{recursive:true,force:true})}}catch{try{if(Date.now()-fs.statSync(d).mtimeMs>5000)fs.rmSync(d,{recursive:true,force:true})}catch{}}return false}}
const letGo=()=>{if(process.env.MINE&&held.length)try{fs.writeFileSync(slots+'/mine','')}catch{}for(const d of held.splice(0))try{fs.rmSync(d,{recursive:true,force:true})}catch{}};
process.on('exit',letGo);for(const s of ['SIGINT','SIGTERM'])process.on(s,()=>process.exit(1));
async function slot(){
 fs.mkdirSync(slots,{recursive:true});const mark=slots+'/mine',rest=t=>new Promise(d=>setTimeout(d,t));
 if(process.env.MINE){const note=()=>{try{fs.writeFileSync(mark,'')}catch{}},since=Date.now();note();process.on('exit',note);for(;;){note();if(grab(SLOTS))return SLOTS;if(Date.now()-since>4000)for(let i=0;i<SLOTS;i++)if(grab(i))return i;await rest(150)}}
 if(process.env.EXCLUSIVE){for(let i=0;i<=SLOTS;i++)while(!grab(i))await rest(300);return 0}
 const lent=()=>{try{return Date.now()-fs.statSync(mark).mtimeMs>45000}catch{return true}};
 for(;;){for(let i=0;i<SLOTS+(lent()?1:0);i++)if(grab(i))return i;await rest(250+Math.random()*250)}
}
// Every copy of the project has a browser folder of its own, and a second one for a second browser at the same time. So it finds
// the programs of its last run, built and ready: a third of the time. In one folder for all, each pushed out those of the others.
const folder=home=>{
 const name=(process.env.PROFILE||'profile-of-'+path.basename(home)).replace(/[^\w.-]+/g,'_');
 for(let i=0;i<40;i++){const dir=path.join(SHARED,name+(i?'-'+i:'')),mark=dir+'.used';
  try{const pid=+fs.readFileSync(mark,'utf8');if(pid&&alive(pid))continue;fs.unlinkSync(mark)}catch{}
  try{fs.writeFileSync(mark,''+process.pid,{flag:'wx'})}catch{continue}
  fs.mkdirSync(dir,{recursive:true});process.on('exit',()=>{try{fs.unlinkSync(mark)}catch{}});return {dir,free(){try{fs.unlinkSync(mark)}catch{}}}}
 throw Error('no folder for the browser in '+SHARED);
};
// More than two million and nothing is kept at all. And Chrome tries out several ways of keeping things and draws lots which it takes:
// with another than the last time it throws away what is there. So no lots here.
const ROOM=process.env.PLAIN?[]:['--gpu-disk-cache-size-kb=1500000','--gpu-program-cache-size-kb=700000','--enable-benchmarking','--disable-variations-seed-fetch','--disable-background-networking','--disable-component-update'];
const behind=pid=>{try{os.setPriority(pid,os.constants.priority.PRIORITY_BELOW_NORMAL)}catch{}};
async function parts(port){
 const w=new WebSocket((await (await fetch('http://127.0.0.1:'+port+'/json/version')).json()).webSocketDebuggerUrl);await new Promise(d=>w.onopen=d);
 const r=await new Promise(d=>{w.onmessage=e=>d(JSON.parse(e.data));w.send('{"id":1,"method":"SystemInfo.getProcessInfo"}')});w.close();return (r.result?.processInfo||[]).map(p=>p.id);
}
// The page as text. A folder is built as a test page, an html file gets the old hooks.
export async function page(what,hook=''){
 const cut=JSON.parse(process.env.CUT||'[]').filter(([a])=>!a.startsWith('tick,enter,exit'));
 if(!fs.statSync(what).isDirectory())return oldPage(fs.readFileSync(what,'utf8'),JSON.parse(process.env.CUT||'[]'),hook);
 const r=await build({root:what,test:true,quiet:GHOST,cut,hook});if(r.errors.length)throw Error(r.errors.join('\n'));return r.html}
export async function launch({file:what=file,hook='',w=1600,h=900,headless=true,port,args=[],early='',raw=false}={}){ // early: a script that runs before the page's own. raw: a small page as it is, with what lies beside it and the modules of the project under /src/
 const html=raw?fs.readFileSync(what,'utf8'):await page(what,hook),home=fs.statSync(what).isDirectory()?what:path.dirname(what);
 const soft=!!process.env.SOFT;if(soft){fs.mkdirSync(slots,{recursive:true});while(!grab('soft'))await new Promise(d=>setTimeout(d,500))}
 const lane=soft?7:{d:5,e:6}[process.env.TURN_SLOT]??await slot();port??=9333+lane*40+Math.floor(Math.random()*39);
 const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]);
  if(u==='/'||u==='/index.html'){r.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});r.end(html);return}
  if(raw&&/^\/(src|assets)\//.test(u)){serveFile(ROOT,u,q,r);return}
  if(raw||/^\/(assets|build|mobile)\//.test(u))serveFile(home,u,q,r);else{r.writeHead(u.startsWith('/favicon')?204:404);r.end()}});
 await new Promise(d=>srv.listen(0,'127.0.0.1',d));
 const url='http://127.0.0.1:'+srv.address().port+'/';
 // A browser that finds its folder still held by the last one hands over to it and ends, and then nobody opens the port. So it is asked again, and the third time it gets a folder of its own.
 let ch,list,room;
 for(let go=0;go<4;go++){
  if(go!==1)room=folder(raw?ROOT:home);const dir=room.dir;if(go)port=9333+lane*40+Math.floor(Math.random()*39);
  ch=spawn(process.env.BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe',[headless?'--headless=new':'','--remote-debugging-port='+port,'--user-data-dir='+dir,'--no-first-run','--no-default-browser-check','--window-size='+w+','+h,'--force-device-scale-factor=1','--use-angle='+(soft?'d3d11-warp':'d3d11'),'--enable-gpu','--ignore-gpu-blocklist','--force_high_performance_gpu','--disable-background-timer-throttling','--disable-renderer-backgrounding',...ROOM,...args,'about:blank'].filter(Boolean),{stdio:'ignore'});
  let ended=false;const mine=ch;ch.on('exit',()=>{ended=true});list=null;
  for(let i=0;i<130&&!ended;i++){try{const l=await (await fetch('http://127.0.0.1:'+port+'/json')).json();if(l.some(t=>t.type==='page')){list=l;break}}catch{}await new Promise(d=>setTimeout(d,150))}
  if(list)break;console.log('[the browser did not start, attempt '+(go+1)+(ended?', it ended by itself':'')+']');try{mine.kill()}catch{}await new Promise(d=>setTimeout(d,1500));
 }
 if(!list)throw Error('no browser after four attempts');
 // The part of the browser that draws lifts itself above everybody else, when it starts and now and then later. Behind everybody from the first moment it would never start on a busy machine.
 if(soft){const back=async()=>{for(const p of await parts(port))behind(p)};await back();setInterval(()=>back().catch(()=>{}),3000).unref()}
 const ws=new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(d=>ws.onopen=d);
 let id=0;const wait=new Map(),logs=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){wait.get(m.id)?.(m);wait.delete(m.id)}
  else if(m.method==='Runtime.consoleAPICalled')logs.push(m.params.type+': '+m.params.args.map(a=>a.value??a.description??'').join(' '));
  else if(m.method==='Runtime.exceptionThrown')logs.push('EXC: '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));
  else if(m.method==='Log.entryAdded')logs.push('log: '+m.params.entry.text)};
 const send=(method,params={})=>new Promise(d=>{const i=++id;wait.set(i,d);ws.send(JSON.stringify({id:i,method,params}))});
 await send('Runtime.enable');await send('Page.enable');await send('Log.enable');
 await send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:false});
 await send('Emulation.setFocusEmulationEnabled',{enabled:true});if(early)await send('Page.addScriptToEvaluateOnNewDocument',{source:early});await send('Page.navigate',{url});await send('Page.bringToFront');
 const ev=async(x)=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails)throw Error(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text);return r.result?.result?.value};
 const sleep=t=>new Promise(d=>setTimeout(d,t));
 const shot=async(name,q=88)=>{const r=await send('Page.captureScreenshot',name.endsWith('.png')&&q>100?{format:'png'}:{format:'jpeg',quality:q});fs.writeFileSync(name,Buffer.from(r.result.data,'base64'))};
 const key=async(code,down=true,k)=>send('Input.dispatchKeyEvent',{type:down?'keyDown':'keyUp',code,key:k??(code.startsWith('Key')?code.slice(3).toLowerCase():code.startsWith('Digit')?code.slice(5):code==='Space'?' ':code.replace(/Left|Right$/,'')),windowsVirtualKeyCode:code.startsWith('Key')?code.charCodeAt(3):({Space:32,Enter:13,Escape:27,ShiftLeft:16,ControlLeft:17}[code]||0)});
 // The browser ends by itself, or what it has built is not written down.
 const close=async()=>{const over=new Promise(d=>ch.exitCode!==null||ch.signalCode?d():ch.once('exit',d));try{send('Browser.close').catch(()=>{});await Promise.race([over,sleep(20000)])}catch{}if(ch.exitCode===null&&!ch.signalCode){console.log('[the browser had to be stopped: the next one finds nothing of what it has built]');ch.kill()}srv.close();await sleep(150);room.free();letGo()};
 return {ev,sleep,shot,key,send,logs,close,url,ws};
}
// The still page, ready.
export async function open(o={}){
 const c=await launch({hook:'window.A={s,flight,gl,preset:(...a)=>preset(...a),get list(){return list},get scale(){return scale}};',...o});
 for(let i=0;i<200;i++){await c.sleep(200);if(await c.ev("!!window.A&&!document.getElementById('loading')"))break;if(i>15&&c.logs.some(l=>l.startsWith('EXC'))&&!await c.ev('!!window.A'))break}
 return c;
}
// Into flight from the valley. True once it flies.
export async function takeoff(c){
 await c.key('KeyN');await c.key('KeyN',false);await c.sleep(600);
 // Raw pointer lock would hand the real mouse of whoever uses this machine to the craft.
 if(!process.env.LOCK)await c.ev("void(A.gl.canvas.requestPointerLock=()=>Promise.reject(new Error('off in tests')))");
 const t=Date.now();await c.ev("void A.flight.enter()");
 for(let i=0;i<(process.env.SOFT?3000:900);i++){await c.sleep(100);const q=await c.ev("A.flight.state");if(q!=='load')break}
 const q=await c.ev("A.flight.state");console.log('state',q,'load ms',Date.now()-t);
 return q==='fly';
}
export async function done(c){console.log(c.logs.slice(0,14).join('\n').slice(0,4000));await c.close();process.exit(0)}

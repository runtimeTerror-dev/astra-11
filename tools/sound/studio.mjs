// The sound studio: a small server over the project and a browser of its own that draws nothing, so it needs no turn at the card.
// Everything of the project can be read by its pages, only .test/sound can be written.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';import {all,tape} from './tapes.mjs';import {SHARED} from '../test/shared.mjs';
export const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),OUT=path.join(ROOT,'.test/sound');
const kind={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.wav':'audio/wav','.ogg':'audio/ogg','.m4a':'audio/mp4'};
// /tape/<name> is a tape, /tape/ the names of all.
export function serve(port=0){
 fs.mkdirSync(OUT,{recursive:true});
 const srv=http.createServer((q,r)=>{
  const u=decodeURIComponent(new URL(q.url,'http://x').pathname),head={'cache-control':'no-store'},end=(c,b='')=>{r.writeHead(c,head);r.end(b)};
  if(q.method==='PUT'){const f=path.resolve(OUT,'.'+u.replace(/^\/out/,''));if(!f.startsWith(OUT+path.sep))return end(403);fs.mkdirSync(path.dirname(f),{recursive:true});const w=fs.createWriteStream(f);q.pipe(w);w.on('finish',()=>end(200,'ok'));w.on('error',e=>end(500,String(e)));return}
  if(u.startsWith('/tape/'))try{r.writeHead(200,{...head,'content-type':'application/json'});r.end(JSON.stringify(u.length>6?tape(u.slice(6)):all()));return}catch(e){r.end();console.log(String(e));return}
  const f=path.resolve(ROOT,'.'+u);if(!f.startsWith(ROOT)||!fs.existsSync(f)||fs.statSync(f).isDirectory())return end(u==='/favicon.ico'?204:404);
  r.writeHead(200,{...head,'content-type':kind[path.extname(f)]||'application/octet-stream','content-length':fs.statSync(f).size});fs.createReadStream(f).pipe(r);
 });
 return new Promise(d=>srv.listen(port,'127.0.0.1',()=>d({url:'http://127.0.0.1:'+srv.address().port,close:()=>srv.close()})));
}
const sleep=t=>new Promise(d=>setTimeout(d,t));
// Somebody may be flying in a browser of their own (tools/test/turn.mjs). The machine is theirs then: no browser of ours, whether it draws or not.
export const flies=()=>{try{const p=+fs.readFileSync(path.join(SHARED,'hole/.turns/owner'),'utf8');if(!p)return true;process.kill(p,0);return true}catch(e){return e.code==='EPERM'}};
export const calm=async()=>{if(flies())console.log('[somebody flies, waiting]');while(flies())await sleep(1500)};
let nth=0;
// c.ev(...) runs something in the page. real: a browser that behaves as the owner's, without permission to play before a gesture.
export async function studio({page='page.html',real=false,args=[]}={}){
 await calm();const s=await serve(),n=nth++,dir=path.join(ROOT,`.test/browser-${process.pid}-${n}`),port=10200+(process.pid+37*n)%4000;fs.mkdirSync(dir,{recursive:true});
 const ch=spawn(process.env.BROWSER||'C:/Program Files/Google/Chrome/Application/chrome.exe',['--headless=new','--disable-gpu','--mute-audio','--remote-debugging-port='+port,'--user-data-dir='+dir,'--no-first-run','--no-default-browser-check','--window-size=1000,700','--disable-background-timer-throttling','--disable-renderer-backgrounding',...real?[]:['--autoplay-policy=no-user-gesture-required'],...args,'about:blank'],{stdio:'ignore'});
 let gone=false,list;ch.on('exit',()=>{gone=true});for(let i=0;i<300&&!gone&&!list;i++){try{const l=await (await fetch('http://127.0.0.1:'+port+'/json')).json();if(l.some(t=>t.type==='page'))list=l}catch{}if(!list)await sleep(150)}
 if(!list)throw Error('no browser');
 const ws=new WebSocket(list.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise(d=>ws.onopen=d);let id=0;const wait=new Map(),logs=[],hear=[];
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){wait.get(m.id)?.(m);wait.delete(m.id)}else{for(const f of hear)f(m);
  if(m.method==='Runtime.consoleAPICalled')logs.push(m.params.type+': '+m.params.args.map(a=>a.value??a.description??'').join(' '));else if(m.method==='Runtime.exceptionThrown')logs.push('EXC: '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));else if(m.method==='Log.entryAdded')logs.push('log: '+m.params.entry.text+' '+(m.params.entry.url||''))}};
 const send=(method,params={})=>new Promise(d=>{const i=++id;wait.set(i,d);ws.send(JSON.stringify({id:i,method,params}))}),ev=async x=>{const r=await send('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true});if(r.result?.exceptionDetails)throw Error(r.result.exceptionDetails.exception?.description||r.result.exceptionDetails.text);return r.result?.result?.value};
 // Whoever still waits for an answer when the browser is gone is told so.
 ws.onclose=()=>{for(const f of wait.values())f({result:{exceptionDetails:{text:'the browser is gone'}}});wait.clear()};let shut=false;const eye=setInterval(()=>{if(!shut&&flies()){shut=true;console.log('[somebody flies: the sound studio shuts]');try{ch.kill()}catch{}}},700);
 await send('Runtime.enable');await send('Page.enable');await send('Log.enable');await send('Page.navigate',{url:s.url+(page.startsWith('/')?page:'/tools/sound/'+page)});
 const c={get flown(){return shut},ev,send,logs,hear,sleep,url:s.url,pid:ch.pid,async end(code=0){const l=[...new Set(logs)].filter(x=>!/favicon/.test(x));if(l.length)console.log('LOGS '+l.slice(0,12).join('\n').slice(0,2500));s.close();clearInterval(eye);try{if(!shut)await Promise.race([send('Browser.close'),sleep(2500)])}catch{}try{ch.kill()}catch{}await sleep(400);try{fs.rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:200})}catch{}if(code!==null)process.exit(code)}};
 for(let i=0;i<400;i++){if(await ev('!!window.ready').catch(()=>0))return c;await sleep(50)}
 console.log('the studio page did not start');await c.end(1);
}

// A server for working: node tools/dev.mjs [port]. Builds in memory when something has changed, and the page loads itself again.
//   /        the page, not minified, with a source map
//   /?test   the test page: A.flight.T has every name of every module
// Listens on this machine only.
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';
import {build,ROOT} from './build.mjs';import {serveFile} from './serve.mjs';
const LOOK="<script>new EventSource('/changes').onmessage=()=>location.reload()</script>",esc=t=>t.replace(/[&<]/g,c=>c==='&'?'&amp;':'&lt;');
const open=new Set,made=new Map();let timer;
const changed=()=>{clearTimeout(timer);timer=setTimeout(()=>{made.clear();console.log(new Date().toTimeString().slice(0,8)+' changed');for(const r of open)r.write('data: 1\n\n')},120)};
for(const d of ['src','assets'])if(fs.existsSync(path.join(ROOT,d)))fs.watch(path.join(ROOT,d),{recursive:true},changed);
const get=test=>{if(!made.has(test)){const t=performance.now();made.set(test,build({test,minify:false}).then(r=>{for(const e of r.errors)console.log(e);console.log((r.errors.length?r.errors.length+' errors':'built')+' in '+Math.round(performance.now()-t)+' ms');return r}))}return made.get(test)};
const text=(r,type,t)=>{r.writeHead(200,{'content-type':type+'; charset=utf-8','cache-control':'no-store'});r.end(t)};
const server=http.createServer(async(q,r)=>{
 const u=new URL(q.url,'http://localhost'),p=decodeURIComponent(u.pathname);
 try{
  if(p==='/changes'){r.writeHead(200,{'content-type':'text/event-stream','cache-control':'no-store'});r.write(':\n\n');open.add(r);q.on('close',()=>open.delete(r));return}
  if(p==='/'||p==='/index.html'){const b=await get(u.searchParams.has('test'));text(r,'text/html',b.errors.length?'<!doctype html><title>ASTRA</title><pre style="font:14px Consolas,monospace;white-space:pre-wrap;margin:32px">'+esc(b.errors.join('\n'))+'</pre>'+LOOK:b.html.replace('</body>',()=>LOOK+'</body>'));return}
  if(p.startsWith('/build/')){const b=await get(false);if(p.endsWith('.map'))text(r,'application/json',b.map);else text(r,'text/javascript',b.script+'\n//# sourceMappingURL='+b.name+'.map');return}
  if(/^\/(assets|mobile)\/|^\/preview\.jpg$/.test(p)){serveFile(ROOT,p.endsWith('/')?p+'index.html':p,q,r);return}
  r.writeHead(p==='/favicon.ico'?204:404);r.end()
 }catch(e){console.log(e);r.writeHead(500,{'content-type':'text/plain'});r.end(String(e.stack||e))}});
const port=+(process.argv[2]||process.env.PORT||5180);
server.on('error',e=>{if(e.code!=='EADDRINUSE')throw e;server.listen(0,'127.0.0.1')});
server.on('listening',()=>console.log('http://127.0.0.1:'+server.address().port+'/   with every name for tests: /?test'));
server.listen(port,'127.0.0.1');

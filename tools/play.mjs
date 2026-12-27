// The page as it will be published, to try it on this machine. It cannot be opened as a file: a browser reads files beside a page
// only from a server.
//   node tools/play.mjs                 builds into .play/, serves it here and opens the browser
//   node tools/play.mjs pack <folder>   makes a folder that needs nothing but Node: play.cmd in it (or node play.mjs) starts it
// While a page is open it writes flight.log beside itself: every five seconds where the craft is and how it is, detail, size and rate as chosen and as they
// are, pictures a second, errors, and at once a line for every picture that took over 80 ms, with what happened in it. Nothing of that leaves the machine, and
// nothing of it is in what gets published. Two minutes after the last page is closed it ends by itself.
import http from 'node:http';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import {spawn} from 'node:child_process';import {fileURLToPath} from 'node:url';
import {serveFile} from './serve.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),packed=fs.existsSync(path.join(here,'index.html')),args=process.argv.slice(2);
// This runs in the page, before anything of its own. Where the craft is and how it does it hears from astra.where() (src/ui/where.js).
function watch(){
 let n=0,worst=0,late=0,last=0,told=0,most=0,since=0,away=0,wrong=[],fresh=[];
 const now=()=>performance.now(),say=o=>fetch('flight.log',{method:'POST',body:JSON.stringify(o)}).catch(()=>{}),text=id=>(document.getElementById(id)?.textContent||'').trim();
 const where=(...a)=>{try{return globalThis.astra?.where(...a)||{}}catch(e){return {state:String(e)}}};
 addEventListener('error',e=>wrong.push(String(e.message||e.target?.src||e).slice(0,300)),true);addEventListener('unhandledrejection',e=>wrong.push(String(e.reason?.stack||e.reason).slice(0,300)));
 for(const k of ['warn','error']){const was=console[k];console[k]=(...a)=>{wrong.push(k+': '+a.map(String).join(' ').slice(0,300));was.apply(console,a)}}
 // What takes long and is asked for seldom, by its name in WebGL: how often between one picture and the next, how many milliseconds, how many bytes.
 // The calls that draw are left as they are.
 const card=WebGL2RenderingContext.prototype,did=[],known=new WeakSet,use=card.useProgram;
 const bytes=a=>{for(let i=a.length;i--;){const x=a[i];if(x?.byteLength)return a.length===5&&a[4]?a[4]*(x.BYTES_PER_ELEMENT||1):x.byteLength;if(x?.width&&x.height)return 4*x.width*x.height}return 0};
 for(const k of ['linkProgram','getProgramParameter','readPixels','getBufferSubData','clientWaitSync','finish','texStorage2D','texStorage3D','texImage2D','texImage3D','texSubImage2D','texSubImage3D','compressedTexImage2D','compressedTexImage3D',
  'compressedTexSubImage2D','compressedTexSubImage3D','bufferData','bufferSubData']){
  const own=card[k],d={k,n:0,ms:0,b:0};did.push(d);card[k]=function(){const t=now(),r=own.apply(this,arguments);d.n++;d.ms+=now()-t;d.b+=bytes(arguments);return r}}
 card.useProgram=function(p){if(p&&!known.has(p)){known.add(p);fresh.push(p)}return use.call(this,p)};
 // What else happened, each with its moment, and the files that came.
 const lately=[],files=[],note=(w,l=lately,t=now())=>{l.push([t,w]);if(l.length>300)l.shift()},between=(l,a,b)=>l.filter(x=>x[0]>=a&&x[0]<=b).map(x=>x[1]);
 const happened=(a,b)=>{const f=between(files,a,b);return [...between(lately,a,b),...(f.length?[f.length+(f.length>1?' files':' file')+' came: '+f.slice(0,3).join(', ')+(f.length>3?' ...':'')]:[])]};
 addEventListener('resize',()=>note('window now '+innerWidth+' x '+innerHeight+' x '+devicePixelRatio));addEventListener('blur',()=>note('another window in front'));addEventListener('focus',()=>note('in front again'));
 document.addEventListener('fullscreenchange',()=>note(document.fullscreenElement?'full screen':'no full screen'));
 document.addEventListener('visibilitychange',()=>{if(document.hidden)away=now();else if(away){note('the tab was hidden for '+Math.round((now()-away)/1000)+' s');away=0;last=0}});
 const heard=(type,f)=>{if(PerformanceObserver.supportedEntryTypes?.includes(type)){new PerformanceObserver(l=>l.getEntries().forEach(f)).observe({type});return true}},long=[],short=u=>u.replace(/^.*\/(assets\/)?(?=[^/]*\/[^/]*$)/,'').replace(/\?.*/,'');
 heard('resource',e=>{if(!/flight\.log/.test(e.name))note(short(e.name),files,e.responseEnd)});
 const scripts=heard('long-animation-frame',e=>{long.push(e);if(long.length>30)long.shift()});
 // A picture that kept the eye waiting has a line of its own, with what lies between it and the one before: script_ms is the part in which the page itself
 // worked or waited for an answer of the card. The browser tells of that a moment later. By: which of its scripts, and at which letter of the file they begin.
 function slow(t,ms){
  const w=where(t-20,fresh);if(ms<250&&w.state?.startsWith('loading'))return;told++;most=Math.max(most,ms);
  const o={slow_ms:Math.round(ms),...w},calls=did.filter(d=>d.ms>=2||d.b>2e5||d.n&&/link|Storage/.test(d.k)).map(d=>d.k+' '+d.n+(d.ms>=2?', '+Math.round(d.ms)+' ms':'')+(d.b>2e5?', '+(d.b/1e6).toFixed(1)+' MB':''));
  setTimeout(()=>{
   const l=long.flatMap(e=>e.scripts).map(x=>[Math.min(t+ms,x.startTime+x.duration)-Math.max(t,x.startTime),x]).filter(x=>x[0]>1).sort((a,b)=>b[0]-a[0]);
   say({...o,...(scripts?{script_ms:Math.round(l.reduce((a,x)=>a+x[0],0)),...(l.length?{by:l.slice(0,3).map(([d,x])=>short(x.invoker)+' '+Math.round(d)+' ms @'+x.sourceCharPosition)}:{})}:{}),in_it:[...calls,...happened(t-20,t+ms)]})},400)}
 // The controller as this machine gives it: who it is, how its sticks rest, how often something new comes, what its motors were told and what they answered,
 // and how long the presses and the gaps between them were, on it and on Shift: that is what a double tap is measured against. The strongest orders of the five seconds, too.
 const H={id:'',stamp:0,gaps:[],rest:[0,0,0,0],quiet:0,most:[0,0,0,0],sent:0,said:{},call:0,strong:[0,0,0,0],taps:[],at:{},own:navigator.getGamepads},NAME={4:'LB',5:'RB',17:'17',18:'18',19:'19',20:'20',ShiftLeft:'Shift',ShiftRight:'right Shift'};
 const edge=(k,on)=>{const t=now(),e=H.at[k]??={on:false,t:0};if(e.on===on)return;const d=Math.round(t-e.t);e.on=on;e.t=t;H.taps.push(on?(d<900?'after '+d:'-')+' '+NAME[k]:'held '+d);if(H.taps.length>60)H.taps.shift()};
 if(H.own)navigator.getGamepads=function(){
  const l=H.own.call(navigator),p=[...l].find(q=>q?.connected);if(!p)return l;
  if(p.id!==H.id){H.id=p.id;say({controller:p.id,mapping:p.mapping,buttons:p.buttons.length,axes:p.axes.length,motors:p.vibrationActuator?[p.vibrationActuator.type,...p.vibrationActuator.effects||[]].join(' '):'none',at:p.index,hand_counts:!!navigator.userActivation?.isActive})}
  if(p.timestamp!==H.stamp){const d=p.timestamp-H.stamp;if(d<60&&H.gaps.length<900)H.gaps.push(d);H.stamp=p.timestamp;for(const k in NAME)if(+k>=0&&p.buttons[k])edge(k,p.buttons[k].pressed);H.quiet=0}
  else if(++H.quiet>40)for(let i=0;i<4;i++)H.rest[i]=p.axes[i];
  for(let i=0;i<4;i++)H.most[i]=Math.max(H.most[i],Math.abs(p.axes[i]));return l};
 for(const [k,on] of [['keydown',true],['keyup',false]])addEventListener(k,e=>{if(NAME[e.code]&&!e.repeat)edge(e.code,on)},true);
 const motor=globalThis.GamepadHapticActuator?.prototype,plays=motor?.playEffect;
 if(plays)motor.playEffect=function(k,o){const t=now(),r=plays.call(this,k,o),s=a=>{H.said[a]=(H.said[a]||0)+1};H.sent++;H.call=Math.max(H.call,now()-t);['strongMagnitude','weakMagnitude','leftTrigger','rightTrigger'].forEach((m,i)=>{H.strong[i]=Math.max(H.strong[i],o?.[m]||0)});r.then(s,e=>s(e?.name||'refused'));return r};
 const pad=()=>{
  if(!H.id&&!H.taps.length)return {};const g=H.gaps.sort((a,b)=>a-b),r=x=>+x.toFixed(3),o={...(g.length>9?{news_ms:[r(g[g.length>>1]),r(g[Math.floor(.95*g.length)])]}:{}),rest:H.rest.map(r),reach:H.most.map(r),...(H.sent?{orders:H.sent,answers:H.said,call_ms:r(H.call),strongest:H.strong.map(r)}:{}),...(H.taps.length?{presses:H.taps.join(', ')}:{})};
  H.gaps=[];H.sent=0;H.said={};H.call=0;H.strong=[0,0,0,0];H.most=[0,0,0,0];H.taps=[];return {pad:o}};
 const see=t=>{
  if(last){const d=t-last;n++;worst=Math.max(worst,d);if(d>25)late++;if(d>80&&(told<5||d>most))slow(last,d)}
  last=t;for(const d of did)d.n=d.ms=d.b=0;if(fresh.length)fresh=[];requestAnimationFrame(see)};requestAnimationFrame(see);
 setTimeout(()=>{let name='';try{const g=document.querySelector('canvas').getContext('webgl2');name=g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)}catch{}say({page:navigator.userAgent.replace(/.*(Chrome|Firefox|Edg|Version)/,'$1'),card:name,window:[innerWidth,innerHeight,devicePixelRatio]})},3000);
 setInterval(()=>{
  const w=where(since),also=happened(since,now());since=now();
  say({a_second:document.hidden?'hidden':+(n/5).toFixed(1),slowest_ms:+worst.toFixed(1),over_25_ms:late,...w,...(also.length?{also}:{}),...(w.state?.startsWith('still')?{shown:text('fps')}:{}),...(text('toast')&&!document.getElementById('toast').hidden?{toast:text('toast').slice(0,80)}:{}),
   ...(w.state==='menu'?{menu:text('v_now')}:{}),...pad(),...(wrong.length?{wrong:wrong.splice(0,8)}:{})});n=worst=late=told=most=0},5000);
}
const WATCH='<script>('+watch+')()</script>';
const make=async folder=>{const {build}=await import('./build.mjs'),r=await build({out:folder});if(r.errors.length){console.log(r.errors.join('\n'));process.exit(1)}return r};
if(args[0]==='pack'){
 const to=path.resolve(args[1]||'.play');await make(to);
 for(const f of ['play.mjs','serve.mjs'])fs.copyFileSync(path.join(here,f),path.join(to,f));
 fs.writeFileSync(path.join(to,'play.cmd'),'@echo off\r\ntitle ASTRA\r\nnode "%~dp0play.mjs" %*\r\nif errorlevel 1 pause\r\n');
 console.log('Ready in '+to+': play.cmd starts it.');
}else{
 const root=packed?here:path.join(here,'..','.play');if(!packed)await make(root);
 const log=path.join(root,'flight.log');let quiet=-1; // ticks since a page was last heard, none yet
 // How busy the machine is with everything that runs on it.
 let was=os.cpus(),busy=0;setInterval(()=>{const is=os.cpus();let idle=0,all=0;is.forEach((q,i)=>{for(const k in q.times){const d=q.times[k]-was[i].times[k];all+=d;if(k==='idle')idle+=d}});was=is;busy=all?Math.round(100-100*idle/all):0},2500).unref();
 const server=http.createServer((q,r)=>{
  let p;try{p=decodeURIComponent(new URL(q.url,'http://localhost').pathname)}catch{p='/'}
  if(p==='/flight.log'&&q.method==='POST'){let t='';q.on('data',d=>{if(t.length<9000)t+=d});q.on('end',()=>{quiet=0;fs.appendFile(log,new Date().toTimeString().slice(0,8)+' '+t.replace(/\s+/g,' ').replace(/\}$/,',"machine":"'+busy+'% busy"}')+'\n',()=>{});r.writeHead(204);r.end()});return}
  if(p==='/'||p==='/index.html'){const page=fs.readFileSync(path.join(root,'index.html'),'utf8').replace(/<head>/,()=>'<head>'+WATCH);r.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});r.end(page);return}
  serveFile(root,p.endsWith('/')?p+'index.html':p,q,r)});
 setInterval(()=>{if(quiet>=0&&++quiet>12){console.log('The page is closed.');process.exit(0)}},10000);
 let port=+(args.find(a=>/^\d+$/.test(a))||5190);
 server.on('error',e=>{if(e.code!=='EADDRINUSE')throw e;server.listen(++port,'127.0.0.1')});
 server.on('listening',()=>{const at='http://127.0.0.1:'+port+'/';console.log('ASTRA is at '+at+'\nClose this window to end it.');
  if(!args.includes('--quiet'))spawn(...(process.platform==='win32'?['cmd',['/c','start','',at]]:process.platform==='darwin'?['open',[at]]:['xdg-open',[at]]),{stdio:'ignore',detached:true}).on('error',()=>{})});
 server.listen(port,'127.0.0.1');
}

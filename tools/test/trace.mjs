// Which programs does the browser build, when, on which thread, and how long? visit.mjs asks it while the page loads, late.mjs in flight.
import zlib from 'node:zlib';
// Runs before the page's own scripts. Every fragment program gets a number that its text decides, and by it the trace is read. salt: another
// one, and the driver of the card has none of them in its store.
export const numbers=(salt=0)=>`(()=>{const P=WebGL2RenderingContext.prototype,own=P.shaderSource,S=window.__salts=new Map;
 const hash=t=>{let a=5381;for(let i=0;i<t.length;i++)a=(a*33^t.charCodeAt(i))>>>0;return a};
 P.shaderSource=function(s,t){if(/gl_FragCoord|out\\s|gl_FragDepth/.test(t)&&!/gl_Position/.test(t)){const k=1e6+(hash(t)+${salt})%8000000;S.set(t,k);t=t.replace(/void\\s+main\\s*\\(\\s*(void)?\\s*\\)\\s*\\{/g,m=>m+'if(gl_FragCoord.x==-'+k+'.)discard;')}return own.call(this,s,t)}})()`;
// From here on by number, after that the name the program has in F.P.
export const names=async c=>JSON.parse(await c.ev(`(()=>{const o={};for(const [k,t] of A.flight.T.texts||[]){const s=__salts.get(t);if(s)o[s]=k}return JSON.stringify(o)})()`));
let over;
export async function traceOn(c,more=[]){
 const done=new Promise(r=>over=r);c.traced=done;
 if(!c.hears){c.hears=true;c.ws.addEventListener('message',e=>{if(e.data.includes('"Tracing.tracingComplete'))over(JSON.parse(e.data).params.stream)})}
 await c.send('Tracing.start',{traceConfig:{recordMode:'recordAsMuchAsPossible',includedCategories:['gpu.angle','blink.user_timing',...more]},transferMode:'ReturnAsStream',streamFormat:'json',streamCompression:'gzip'});
}
// Zipped it is a tenth: the text of every program lies in it.
export async function traceOff(c){
 await c.send('Tracing.end');const handle=await Promise.race([c.traced,c.sleep(60000)]),parts=[];
 for(let end=!handle;!end;){const p=(await c.send('IO.read',{handle,size:8<<20})).result;end=!p||p.eof;if(p?.data)parts.push(Buffer.from(p.data,p.base64Encoded?'base64':'utf8'))}
 return parts.length?JSON.parse(zlib.gunzipSync(Buffer.concat(parts)).toString()).traceEvents:[];
}
// What was built. on: on the thread that draws, where the page has to wait for it. at: milliseconds after the mark that performance.mark(from) has set.
export function read(events,names,from='press'){
 const threads=new Map(events.filter(e=>e.name==='thread_name').map(e=>[e.pid+' '+e.tid,e.args.name])),builds=[],main=[],marks=[],start=events.find(e=>e.name===from)?.ts??Math.min(...events.filter(e=>e.ts>0).map(e=>e.ts));
 for(const e of events){const on=threads.get(e.pid+' '+e.tid)==='CrGpuMain',at=(e.ts-start)/1000;
  if(e.name==='D3DCompile'){const t=e.args.source||'',k=/gl_FragCoord\.x == -?(?:\(?-?)?([\d.]+)/.exec(t)?.[1],pix=/^\s*struct PS_INPUT|PS_OUTPUT/.test(t),outs=new Set([...t.matchAll(/SV_TARGET(\d)/g)].map(m=>m[1])).size;builds.push({name:names[Math.round(+k)]||(pix?'a pixel program':/GS_INPUT|\[maxvertexcount/.test(t)?'corners again':'corners'),pix,outs,at,ms:e.dur/1000,cpu:(e.tdur||0)/1000,on,size:t.length})}
  if(/user_timing/.test(e.cat||'')&&e.name!==from)marks.push({name:e.name,at});
  if(on&&e.dur>20000)main.push({name:e.name,cat:e.cat,at,ms:e.dur/1000,cpu:(e.tdur||0)/1000})}
 return {builds,main,marks};
}

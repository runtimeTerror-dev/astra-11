// What lies beside the page: sounds, pictures, models. Each is asked for by its path under assets/ and fetched with its
// fingerprint, so a new page never gets an old file. A system names in `assets` what there is no flight without.
// What may come in while the flight is under way is asked for with load() when it is wanted. A few small ones lie in the page itself (tools/build.mjs).
import files from 'virtual:assets';

export const has=path=>path in files,weight=path=>files[path]?.[1]||0;
export const address=path=>{if(!files[path])throw Error('There is no asset '+path);return new URL('assets/'+path+'?'+files[path][0],document.baseURI).href};
const kept=new Map(),queue=[],MOST=12;let running=0;
export const traffic={bytes:0,of:0};
const rest=t=>new Promise(d=>setTimeout(d,t));
// A file that breaks off is asked for again by itself, three times, after a pause that grows. A line may be slow but not silent: a try ends
// when nothing has come for so many milliseconds, all of them together after 20 seconds. Where one file after the other is met with silence,
// the rest is not waited for as long.
const PAUSE=[500,1500,4000],QUIET=[6e3,5e3,5e3,4e3];let silence=0;
// Why there is no flight without it, for the visitor. old: the page is older than the files beside it, and only a new page knows the new ones.
const words=(path,old)=>location.protocol==='file:'?'Flight needs the files beside the page. Open it through a web server, not from the disk':old?'A newer version of this page is out. Reload it to fly':
 (/^craft/.test(path)?'The craft':/^jets/.test(path)?'The picture of the flames':'A picture')+' did not arrive. Check the connection and try again';
async function bring(path,rank){
 for(let go=0,short=-1;;go++){
  let n=0,clock=0,quiet=false;const stop=new AbortController(),wait=()=>{
   const ms=silence>MOST?2e3:QUIET[go],due=performance.now()+ms;clearTimeout(clock);
   // A clock that rings late means that this page was held up itself, and then what came meanwhile has not been looked at yet.
   clock=setTimeout(()=>{if(performance.now()-due>300)wait();else{quiet=true;stop.abort()}},ms);
  };
  try{
   // Asked again it comes from the server, not out of the browser's own store, where a broken or an older one may lie.
   wait();const r=await fetch(address(path),{signal:stop.signal,priority:rank<1?'high':'low',...go?{cache:'reload'}:null});if(!r.ok)throw Object.assign(Error(path+' '+r.status),{old:go>0&&(r.status===404||r.status===410)});
   const size=weight(path),all=new Uint8Array(size),from=r.body.getReader();
   for(;;){wait();const {done,value}=await from.read();if(done)break;if(n+value.length>size)throw Object.assign(Error(path+' is longer than it should be'),{old:go>0});all.set(value,n);n+=value.length;traffic.bytes+=value.length}
   // Twice whole and twice as short: that is another file and no broken line.
   if(n!==size){const old=n===short;short=n;throw Object.assign(Error(path+' came in cut off'),{old})}
   silence=0;return all.buffer;
  }catch(e){
   traffic.bytes-=n;if(quiet)silence++;if(go<PAUSE.length&&!e.old&&location.protocol!=='file:'){if(!quiet)await rest(PAUSE[go]);continue}
   throw Object.assign(quiet?Error(path+' gave no answer'):e,{say:words(path,e.old)});
  }finally{clearTimeout(clock)}
 }
}
function next(){
 while(running<MOST&&queue.length){const q=queue.shift();running++;bring(q.path,q.rank).then(q.yes,q.no).finally(()=>{running--;next()})}
}
// Gives an ArrayBuffer. Whoever is done with it lets go of it, or it stays in memory. rank: smaller ones go first.
export function load(path,rank=0){
 let p=kept.get(path);if(p)return p;
 const inside=files[path]?.[2];if(inside!==undefined)return Promise.resolve(new TextEncoder().encode(inside).buffer);
 traffic.of+=weight(path);
 p=new Promise((yes,no)=>{let i=queue.length;while(i>0&&queue[i-1].rank>rank)i--;queue.splice(i,0,{path,rank,yes,no})});
 kept.set(path,p);p.catch(()=>{kept.delete(path);traffic.of-=weight(path)});next();return p;
}
export const letGo=path=>{kept.delete(path)};
// All of a list, as a map from path to bytes. It fails as soon as one of them stays away, and what came is there for the next time.
export const loadAll=async(paths,rank=0)=>new Map(await Promise.all([...new Set(paths)].map(async p=>[p,await load(p,rank)])));
export const asJson=bytes=>JSON.parse(new TextDecoder().decode(bytes));
export const asPicture=(bytes,type='image/webp')=>createImageBitmap(new Blob([bytes],{type}),{premultiplyAlpha:'none',colorSpaceConversion:'none'});

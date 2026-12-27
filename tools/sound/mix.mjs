// The mix over time: how loud every second is, what leads, where it jumps and what happened there, and what lies hidden under something else.
//   node tools/sound/mix.mjs visit/coast [tape ...] [music=1] [rows=1] [seed=5] [out=<file.json>] [zero=engine,music full=environment: sliders]
//   ... sliders=1: each of the six at 0 and at 100 %, and what that does to the whole and to every bus
import fs from 'node:fs';import {calm,studio} from './studio.mjs';
const o={},tapes=[],SL=['master','engine','environment','mechanical','interface','music'],levels={master:.8,engine:.8,environment:.8,mechanical:.8,interface:.8,music:.8};
for(const x of process.argv.slice(2)){const m=x.match(/^(\w+)=(.*)$/);if(!m)tapes.push(x);else if(m[1]==='zero'||m[1]==='full')for(const k of m[2].split(','))levels[k]=m[1]==='full'?1:0;else o[m[1]]=/^[\d.]+$/.test(m[2])?+m[2]:m[2]}
const dB=v=>10*Math.log10(v+1e-12)-.691,f=(v,n=6)=>(v<-90?'-':v.toFixed(1)).padStart(n),mean=(p,a,b)=>{let s=0;a=Math.max(0,a);for(let i=a;i<b;i++)s+=p[i];return s/Math.max(1,b-a)},BUS=['engine','environment','mechanical','interface','music'],all={};
// Above its surroundings by so many dB in the band where it does best: 0 as strong as all the rest there, below about -12 nobody hears it.
export const stands=(B,b,s)=>{let best=-99;for(let k=0;k<9;k++){let rest=0;for(const q of BUS)if(q!==b&&B[q])rest+=10**(B[q].bands[s][k]/10);best=Math.max(best,B[b].bands[s][k]-10*Math.log10(rest+1e-9))}return best};
let c=await studio();
if(o.sliders){
 for(const k of tapes)for(const [s,v] of [[null,0],...SL.flatMap(s=>[[s,0],[s,1]])]){
  const r=JSON.parse(await c.ev(`render(${JSON.stringify(k)},${JSON.stringify({...o,levels:{...levels,...s&&{[s]:v}},course:1,dry:true,name:k})}).then(r=>JSON.stringify(r))`)),B=r.buses,p=B.all.power,n=p.length;let top=-99;for(let j=13;j<n;j++)top=Math.max(top,dB(mean(p,j-3,j+1)));
  console.log(`${k} ${(s?s+' at '+100*v+' %':'as it is').padEnd(22)} all${f(dB(mean(p,10,n)))}  loudest .4 s${f(top)}  peak${f(r.peak)}   `+BUS.filter(b=>B[b]).map(b=>b.slice(0,3)+f(dB(mean(B[b].power,10,n)))).join(' '));
 }
 await c.end(null);process.exit(0);
}
for(let i=0;i<tapes.length;i++){const k=tapes[i];let r;
 try{r=JSON.parse(await Promise.race([c.ev(`render(${JSON.stringify(k)},${JSON.stringify({...o,levels,course:1,dry:true,name:k})}).then(r=>JSON.stringify(r))`),c.sleep(150000).then(()=>{throw Error('hangs')})]))}
 catch(e){if(c.flown||/hangs/.test(e)&&!all[k+'!']){all[k+'!']=1;await calm();await c.end(null);c=await studio();i--;continue}console.log(k,'FAILED',String(e).slice(0,1500));continue}
 delete all[k+'!'];const B=r.buses,p=B.all.power,n=p.length,E=[...r.events.map(([t,e,d])=>[t,e+(d?' '+d:'')]),...r.marks.map(([t,m])=>[t,'['+m+']'])].sort((a,b)=>a[0]-b[0]),told=(a,b)=>[...new Set(E.filter(e=>e[0]>=a&&e[0]<b).map(e=>e[1]))].join(', ');
 const short=[],now=[];for(let j=0;j<n;j++){short.push(dB(mean(p,j-29,j+1)));now.push(dB(mean(p,j-3,j+1)))}
 const from=15,top=now.reduce((a,v,j)=>j>=3&&v>now[a]?j:a,3),S=short.slice(from);
 console.log(`## ${k}: ${dB(mean(p,10,n)).toFixed(1)} LUFS, over 3 s ${Math.min(...S).toFixed(1)} to ${Math.max(...S).toFixed(1)}, loudest .4 s ${now[top].toFixed(1)} at ${((top+1)/10).toFixed(1)} s, true peak ${r.peak.toFixed(1)} dB; `+BUS.filter(b=>B[b]).map(b=>b+' '+dB(mean(B[b].power,10,n)).toFixed(0)).join(', '));
 // A jump: one second against the one before it. The greatest ones, each once.
 const J=p.map((_,j)=>j>12&&j<=n-10?dB(mean(p,j,j+10))-dB(mean(p,j-10,j)):0),left=J.map(Math.abs),jumps=[];for(;;){const j=left.reduce((a,v,i)=>v>left[a]?i:a,0);if(left[j]<=6||jumps.length>14)break;jumps.push([j/10,J[j],told(j/10-.9,j/10+.7)]);for(let q=Math.max(0,j-12);q<j+13;q++)left[q]=0}
 for(const [t,j,e] of jumps.sort((a,b)=>a[0]-b[0]))console.log(`   ${t.toFixed(1).padStart(5)} s ${(j>0?'+':'')+j.toFixed(1)} LU  ${e.slice(0,150)}`);
 const heard=Object.fromEntries(BUS.filter(b=>B[b]).map(b=>[b,B[b].bands.map((_,s)=>stands(B,b,s))]));
 console.log('   heard in so many of 100 seconds: '+Object.entries(heard).map(([b,h])=>b+' '+Math.round(100*h.filter(v=>v>-12).length/h.length)).join(', '));
 if(o.rows)for(let s=0;s<Math.floor(n/10);s++)console.log(`   ${String(s+1).padStart(3)} all${f(dB(mean(p,10*s,10*s+10)))}  `+BUS.filter(b=>B[b]).map(b=>b.slice(0,3)+f(dB(mean(B[b].power,10*s,10*s+10)))+(heard[b][s]>-12?' ':'.')).join(' ')+'  '+told(s,s+1).slice(0,100));
 all[k]={peak:r.peak,lufs:dB(mean(p,10,n)),loudest:now[top],short,jumps,heard,bus:Object.fromEntries(BUS.filter(b=>B[b]).map(b=>[b,dB(mean(B[b].power,10,n))])),buses:B,marks:r.marks,events:r.events};
}
if(o.out)fs.writeFileSync(o.out,JSON.stringify(all));
await c.end(null);process.exit(0);

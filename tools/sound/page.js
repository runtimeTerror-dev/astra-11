// The studio page. Plays a tape through the engine in an OfflineAudioContext and sends the result to the server.
import {make,stems} from './play.js';
const RATE=48000,FPS=60;
// The same dice for every run.
const dice=seed=>{let q=seed>>>0;return ()=>{q=q+0x6D2B79F5|0;let t=Math.imul(q^q>>>15,1|q);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}};
function wav(ch,rate=RATE){
 const n=ch[0].length,c=ch.length,b=new ArrayBuffer(58+4*n*c),v=new DataView(b),s=(o,t)=>{for(let i=0;i<t.length;i++)v.setUint8(o+i,t.charCodeAt(i))};
 s(0,'RIFF');v.setUint32(4,50+4*n*c,true);s(8,'WAVEfmt ');v.setUint32(16,18,true);v.setUint16(20,3,true);v.setUint16(22,c,true);v.setUint32(24,rate,true);v.setUint32(28,rate*4*c,true);v.setUint16(32,4*c,true);v.setUint16(34,32,true);v.setUint16(36,0,true);
 s(38,'fact');v.setUint32(42,4,true);v.setUint32(46,n,true);s(50,'data');v.setUint32(54,4*n*c,true);
 const f=new Float32Array(n*c);for(let k=0;k<c;k++){const x=ch[k];for(let i=0;i<n;i++)f[i*c+k]=x[i]}
 new Uint8Array(b).set(new Uint8Array(f.buffer),58);return new Blob([b]);
}
const put=async(name,blob)=>{const r=await fetch('/out/'+name,{method:'PUT',body:blob});if(!r.ok)throw Error('could not write '+name)};
// Loudness of a stretch in LUFS, without a gate (BS.1770).
function loud(b,from,to,n=0){
 let sum=0;const A=Math.round(from*RATE),B=Math.min(b.length,Math.round(to*RATE));
 for(let c=0;c<2;c++){const x=b.getChannelData(2*n+c);let a=0,d=0,e=0,f=0,p=0,q=0;for(let i=Math.max(0,A-RATE/2|0);i<B;i++){const v=x[i],y=1.53512485958697*v-2.69169618940638*a+1.19839281085285*d+1.69065929318241*e-.73248077421585*f;d=a;a=v;const z=y-2*e+f+1.99004745483398*p-.99007225036621*q;f=e;e=y;q=p;p=z;if(i>=A)sum+=z*z}}
 return -.691+10*Math.log10(sum/(B-A)+1e-12);
}
// The course of a take: for every tenth of a second the power that counts for loudness, for every second how much lies in each of nine bands, bus by bus.
const EDGE=[20,60,120,250,500,1000,2000,4000,8000,16000];
function course(b,n){
 const H=RATE/10,m=Math.floor(b.length/H),pow=new Float64Array(m),L=b.getChannelData(2*n),Q=b.getChannelData(2*n+1);
 for(const x of [L,Q]){let a=0,d=0,e=0,f=0,p=0,q=0;for(let i=0,k=0;k<m;k++){let s=0;for(let j=0;j<H;j++,i++){const v=x[i],y=1.53512485958697*v-2.69169618940638*a+1.19839281085285*d+1.69065929318241*e-.73248077421585*f;d=a;a=v;const z=y-2*e+f+1.99004745483398*p-.99007225036621*q;f=e;e=y;q=p;p=z;s+=z*z}pow[k]+=s/H}}
 const N=8192,cos=new Float64Array(N/2),sin=new Float64Array(N/2),re=new Float64Array(N),im=new Float64Array(N),bands=[];for(let i=0;i<N/2;i++){cos[i]=Math.cos(2*Math.PI*i/N);sin[i]=-Math.sin(2*Math.PI*i/N)}
 for(let s=0;s+1<=b.length/RATE;s++){const E=new Float64Array(9);
  // Two channels go through one transform, left as the real part and right as the imaginary one: the sum of their powers is all that is asked for.
  for(let o=s*RATE;o+N<=(s+1)*RATE;o+=N){for(let i=0;i<N;i++){const w=.5-.5*Math.cos(2*Math.PI*i/N);re[i]=L[o+i]*w;im[i]=Q[o+i]*w}
   for(let i=1,j=0;i<N;i++){let k=N>>1;for(;j&k;k>>=1)j^=k;j^=k;if(i<j){let t=re[i];re[i]=re[j];re[j]=t;t=im[i];im[i]=im[j];im[j]=t}}
   for(let z=2;z<=N;z<<=1){const h=z>>1,g=N/z;for(let i=0;i<N;i+=z)for(let k=0;k<h;k++){const c=cos[k*g],q=sin[k*g],u=i+k,v=u+h,x=re[v]*c-im[v]*q,y=re[v]*q+im[v]*c;re[v]=re[u]-x;im[v]=im[u]-y;re[u]+=x;im[u]+=y}}
   for(let k=1,e=0;k<N;k++){const f=Math.min(k,N-k)*RATE/N;if(f<EDGE[0]||f>=EDGE[9])continue;for(e=0;f>=EDGE[e+1];)e++;E[e]+=re[k]*re[k]+im[k]*im[k]}}
  bands.push([...E].map(v=>+(10*Math.log10(v/(5*N*N*.375)+1e-14)).toFixed(1)))}
 return {power:[...pow].map(v=>+v.toExponential(4)),bands};
}
// How high the wave goes between the samples, by a windowed sinc at three places between two of them. Only where it is high at all.
function truePeak(b){
 let top=0;const T=12,taps=[.25,.5,.75].map(f=>Float64Array.from({length:2*T},(_,i)=>{const x=i-T+1-f;return Math.sin(Math.PI*x)/(Math.PI*x)*(.5+.5*Math.cos(Math.PI*x/(T+.5)))}));
 for(let c=0;c<2;c++){const x=b.getChannelData(c);for(let i=T;i<x.length-T;i++){const a=Math.abs(x[i]);if(a>top)top=a;if(a>.55*top||Math.abs(x[i+1])>.55*top)for(const h of taps){let s=0;for(let k=0;k<2*T;k++)s+=h[k]*x[i-T+1+k];s=Math.abs(s);if(s>top)top=s}}}
 return 20*Math.log10(top+1e-9);
}
// Between two rows of a tape everything moves evenly.
const blend=(a,b,u)=>{if(typeof a==='number')return typeof b==='number'?a+(b-a)*u:a;if(Array.isArray(a))return a.map((v,i)=>blend(v,v?.id===undefined?b?.[i]:b?.find?.(q=>q.id===v.id),u));if(a&&typeof a==='object'){const o={};for(const k in a)o[k]=blend(a[k],b?.[k],u);return o}return a};
// o: {name, stems:'bus'|'none', only:[names], from, seconds, seed, levels, solo:'layer', ...}. Everything in o also goes to the engine.
async function render(tape,o={}){
 const T=typeof tape==='string'?await (await fetch('/tape/'+tape)).json():tape,from=o.from||0,sec=Math.min(o.seconds||1e9,T.seconds-from),seed=o.seed??5;
 Math.random=dice(seed);
 const list=(o.stems||'bus')==='none'?[]:(o.only||stems()).slice(0,15),chan=2*(1+list.length),ctx=new OfflineAudioContext(chan,Math.ceil(sec*RATE),RATE);
 ctx.destination.channelInterpretation='discrete';const merge=ctx.createChannelMerger(chan);merge.connect(ctx.destination);
 const tap=(i,node)=>{const w=ctx.createGain(),p=ctx.createChannelSplitter(2);w.channelCount=2;w.channelCountMode='explicit';node.connect(w).connect(p);p.connect(merge,0,2*i);p.connect(merge,1,2*i+1)};
 const out=ctx.createGain();tap(0,out);const seen=new Set();
 let made=0;for(const k of Object.getOwnPropertyNames(BaseAudioContext.prototype).filter(k=>/^create(?!Buffer$|PeriodicWave)/.test(k))){const f=ctx[k];ctx[k]=function(...a){made++;return f.apply(ctx,a)}}
 const t0=performance.now(),E=await make(ctx,out,{...o,seed,random:dice(seed),tape:T,tap:(name,node)=>{const i=list.indexOf(name);if(i>=0&&!seen.has(name)){seen.add(name);tap(i+1,node)}}}),built=performance.now()-t0,standing=made,played={};if(o.tally)E.E.voices.tally=(cue,l,len,at)=>{window.TALLY?.push([cue,l,len,at]);const p=played[cue]??=[0,0];p[0]++;p[1]+=.4*10**(l/10)};
 const F=T.frames,V=T.events,times=[];let i=0,j=0,k=0;while(j<V.length&&V[j][0]<from-1e-6)j++;
 const step=()=>{
  const t=from+k/FPS;while(i<F.length-1&&F[i+1][0]<=t)i++;const n=F[i+1],S=n?blend(F[i][2],n[2],(t-F[i][0])/(n[0]-F[i][0])):F[i][2];
  E.ready?.(S);const a=performance.now();while(j<V.length&&V[j][0]<=t){E.event(V[j][1],V[j][2]||{});j++}E.frame(S,1/FPS);times.push(performance.now()-a);
  window.at=++k;if(k/FPS<sec-.02)ctx.suspend(k/FPS).then(safe);ctx.resume();
 };
 // A mistake in the engine ends the run instead of hanging it.
 let fail;const failed=new Promise((_,no)=>fail=no),safe=()=>{try{step()}catch(e){fail(e)}};
 // Time to load the shapes of the ear (places.js): a rendering that begins before they are there can hang for ever.
 await new Promise(d=>setTimeout(d,250));ctx.suspend(0).then(safe);const r0=performance.now(),buf=await Promise.race([ctx.startRendering(),failed]),ms=performance.now()-r0;
 const name=o.name||'take',ch=n=>[buf.getChannelData(2*n),buf.getChannelData(2*n+1)];
 if(!o.dry){await put(name+'.wav',wav(ch(0)));for(let n=0;n<list.length;n++)if(seen.has(list[n]))await put(name+'.'+list[n].replace(/[^\w.-]/g,'_')+'.wav',wav(ch(n+1)));
  await put(name+'.json',new Blob([JSON.stringify({tape:T.name,from,seconds:sec,marks:(T.marks||[]).map(([t,m])=>[+(t-from).toFixed(3),m]).filter(m=>m[0]>=0&&m[0]<sec),events:V.filter(e=>e[0]>=from&&e[0]<from+sec).map(e=>[+(e[0]-from).toFixed(3),e[1],e[2]?.type]),stems:[...seen]})]))}
 let peak=0;for(const c of ch(0))for(const v of c)if(v>peak)peak=v;else if(-v>peak)peak=-v;
 if(o.course)return {seconds:sec,marks:T.marks,events:V.map(e=>[e[0],e[1],e[2]?.type]),peak:+truePeak(buf).toFixed(2),buses:Object.fromEntries(['all',...list].map((s,i)=>[s,i&&!seen.has(s)?null:course(buf,i)]))};
 if(o.measure)return {lufs:o.measure.map(([a,b])=>+loud(buf,a,b).toFixed(2)),peak:+peak.toFixed(3)};
 const q=times.slice(5).sort((a,b)=>a-b),info=E.info?.();
 const lufs={all:+loud(buf,Math.min(2,sec/4),sec).toFixed(1)};list.forEach((s,i)=>{const v=loud(buf,Math.min(2,sec/4),sec,i+1);if(v>-75)lufs[s]=+v.toFixed(1)});
 return {lufs,seconds:sec,peak:+peak.toFixed(3),built:Math.round(built),standing,made,rendered:Math.round(ms),speed:+(sec*1000/ms).toFixed(1),frameMs:+(q.reduce((a,b)=>a+b,0)/q.length).toFixed(4),frame99:+q[q.length*.99|0].toFixed(2),frameWorst:+q.at(-1).toFixed(2),...info,...(o.tally?{played:Object.entries(played).sort((a,b)=>b[1][1]-a[1][1]).slice(0,30).map(([c,[n,e]])=>c+' '+n+'x '+(10*Math.log10(e/sec)).toFixed(0)).join(', ')}:{})};
}
Object.assign(window,{render,put,wav,dice,ready:true});

// The recordings: brought in pack by pack, unpacked at the rate they need, and handed out so that nothing comes twice in a row.
// list: assets/sound/bank.json. load(file) gives its bytes. Everything is kept as 16 bit numbers, half the memory. Only without worklets the lasting sounds are floats.
import {lim} from './parts.js';
export const MOST=108,READY=5; // MB unpacked at a time, and how many of them single sounds may take that stay ready to be played
const MB=2**20,SLICE=2**17; // samples that are turned into numbers at a time
const PAUSE=2e4; // ms until a file that did not come is asked for again, twice as long every time after
// What is played in place of something that is not there.
const INSTEAD={hit_mid:'hit_light',hit_heavy:'hit_mid',hit_light:'stone',boom:'blast_near',blast_near:'hit_heavy',blast_far:'eruption_far',eruption_far:'blast_far',eruption:'blast_near',burner_on:'ignite',burner_off:'puff',surge:'burner_off',cough:'surge',wreck:'groan',tear:'creak',plate_off:'snap',snap:'hit_light',glass_go:'glass_crack',glass_crack:'snap',
 open:'tap',close:'tap',yes:'tap',no:'tap',note:'tap',arrive:'tap',relay:'tap',buzzer:'relay',over:'tap',breaker:'wave',wave:'surf',splash:'breaker',slap:'splash',bomb:'hit_heavy',throw:'bomb',ash_thunder:'boom',slide:'wreck',leap:'boom',drop:'boom',wing_lock:'hit_mid',rundown:'groan',strand:'gust',tide:'groan',groan:'creak',skim:'spray_hull',spray_hull:'skim',surf:'sea',sea:'surf',cloud_run:'column',column:'exhaust',vent_hot:'hiss',hiss:'puff',lava:'column',tremor:'air_low',fall:'surf',
 wind_canyon:'wind_valley',thin:'wind_valley',orbit:'cabin',cabin:'orbit',ash_air:'air_mid',gas:'air_mid',edge:'core',field:'hull',sail:'thin',reverse:'exhaust',hover:'air_mid',fire:'air_mid',core:'idle',idle:'core',exhaust:'air_mid',burn:'exhaust'};
// gives: what the worklets play goes over to them for good, so that it lies in memory once. A new context then needs a new bank.
export function makeBank(list,load,{worklet=true,gives=false,warn=t=>console.warn(t)}={}){
 const C=new Map(),packs=new Map(),decoders={},recent=[];let bytes=0,spare=0,deaf=false;
 for(const [name,d] of Object.entries(list.cues||{})){
  // The engines, but not the gas on the ground, are played by the worklet. What goes on elsewhere plays from buffers of its own.
  const own=worklet&&d.bus==='engine'&&(d.kind==='ramp'||['turbine_tone','idle','core','exhaust','burn','grind','howl','roar','crackle','scream','growl','throb'].includes(name));
  C.set(name,{name,d,own,gives,buffer:t=>B.buffer(t),takes:[],good:[],last:[]});if(!packs.has(d.pack))packs.set(d.pack,{name:d.pack,state:'none',coming:null,busy:false,turn:0,cues:[],lost:[],tries:0,again:0,why:null});packs.get(d.pack).cues.push(C.get(name));
 }
 const blank=rate=>decoders[rate]??=new OfflineAudioContext(1,1,rate),unpack=(raw,rate)=>blank(rate).decodeAudioData(raw);
 // 16 bits a sample, one channel for the worklet. In slices, so that no frame waits for a long recording.
 async function numbers(b,one){
  const n=b.length,out=[],mix=one&&b.numberOfChannels>1?b.getChannelData(1):null;
  for(let k=0;k<(one?1:b.numberOfChannels);k++){
   const x=new Int16Array(n),a=b.getChannelData(k);out.push(x);
   for(let i=0;i<n;){const e=Math.min(n,i+SLICE);if(mix)for(;i<e;i++)x[i]=lim((a[i]+mix[i])*.5,-1,1)*32767;else for(;i<e;i++)x[i]=lim(a[i],-1,1)*32767;if(i<n)await new Promise(r=>setTimeout(r))}
  }return out;
 }
 // One file of a pack: take i of a cue, or without i the revolutions of a run-up. turn: the pack may have been let go of in the meantime.
 async function bring(p,{q,i,f},turn){
  let raw;
  try{
   raw=await load(f);if(i==null){const n=Float32Array.from(JSON.parse(new TextDecoder().decode(raw)));if(p.turn===turn)q.n=n;return true}
   const b=await unpack(raw,q.d.rate||48000),x=worklet||q.d.kind==='one'?await numbers(b,q.own):null;if(p.turn!==turn)return true;
   const t=x?{x,rate:b.sampleRate,buffer:null}:{buffer:b};t.size=t.x?t.x.length*t.x[0].byteLength:b.length*b.numberOfChannels*4;q.takes[i]=t;bytes+=t.size;return true;
  }catch(e){p.why??=e;if(raw&&i!=null)deaf=true;return false}
 }
 // 16 bits become a buffer the browser can play, in one go or in steps.
 const soon=[],rnd=Math.random,now=()=>performance.now(),job=t=>({t,b:blank(t.rate).createBuffer(t.x.length,t.x[0].length,t.rate),c:0,i:0});
 function unfold(j,most){
  const {t,b}=j,x=t.x[j.c],n=x.length,y=b.getChannelData(j.c),e=Math.min(n,j.i+most),k=1/32767;for(let i=j.i;i<e;i++)y[i]=x[i]*k;j.i=e;if(e<n)return false;j.i=0;if(++j.c<t.x.length)return false;
  const at=soon.indexOf(j);if(at>=0)soon.splice(at,1);if(t.buffer)return true;t.buffer=b;recent.push(t);spare+=t.size*2;tidy();return true;
 }
 // The oldest go, but not what is waiting for its moment, and the sooner the more the packs take.
 function tidy(){while(spare>lim(MOST-bytes/MB,2,READY)*MB){const k=recent.findIndex(t=>!(now()<t.due));if(k<0||k===recent.length-1)break;const [o]=recent.splice(k,1);spare-=o.size*2;o.buffer=null}}
 const nearest=(name,fits)=>{for(let k=0;k<6&&name;k++,name=INSTEAD[name]){const q=C.get(name);if(q?.good.length&&fits(q))return q}return null};
 const single=name=>nearest(name,q=>!q.own&&q.d.kind==='one');
 const B={
  gives,has:name=>C.has(name),state:name=>packs.get(name)?.state||'none',packs,
  // MB it takes, or what is missing of it: measured once it was there, until then out of the list.
  size(name){const p=packs.get(name);if(!p)return 0;const all=()=>p.cues.reduce((s,{d,own})=>s+(d.seconds||[]).reduce((a,b)=>a+b,0)*d.rate*(worklet||d.kind==='one'?2:4)/MB,0)*1.05;return p.lost.length?Math.max(0,all()-p.MB):p.MB??all()},
  // A pack: all of it the first time, later what was lost, because the network may have been away. Ends when that is there or has failed; it never fails itself.
  // lanes: so many files of it at a time. What nobody waits for comes in a few, or their unpacking would be felt in the flight.
  loadPack(name,said=()=>{},lanes=Infinity){
   const p=packs.get(name);if(!p)return Promise.resolve(false);if(p.busy||p.state==='there'&&!p.lost.length)return p.coming;
   const all=p.state==='there'?p.lost:p.cues.flatMap(q=>[...(q.own&&q.d.n?.file?[{q,f:q.d.n.file}]:[]),...q.d.takes.map((f,i)=>({q,i,f}))]),mine=++p.turn,lost=[];let n=0;p.busy=true;p.why=null;if(p.state==='none')p.state='coming';
   let at=0;const lane=async()=>{while(at<all.length&&p.turn===mine){const j=all[at++];if(!await bring(p,j,mine))lost.push(j);said(++n/all.length)}};
   return p.coming=Promise.all(Array.from({length:Math.min(lanes,all.length)},lane)).then(()=>{
    if(p.turn!==mine)return false;p.busy=false;p.state='there';p.MB=0;for(const q of p.cues){q.good=q.takes.filter(Boolean);for(const t of q.good)p.MB+=t.size/MB}
    if(lost.length&&!p.tries)warn('Sounds that are missing, others stand in for them: '+lost.map(j=>j.f).join(', ').slice(0,600)+' ('+(p.why?.message||p.why)+')');
    // The worklets are given a sound that goes on once. Some takes of it are enough.
    p.lost=lost.filter(({q,i})=>i==null||q.d.kind==='one'||!q.good.length);if(p.lost.length)p.again=now()+PAUSE*2**Math.min(p.tries++,5);else p.tries=0;tidy();return true;
   });
  },
  // Not one recording could be unpacked, though some have come.
  get deaf(){return deaf&&!bytes},
  dropPack(name){const p=packs.get(name);if(!p||p.state==='none')return;p.state='none';p.coming=null;p.busy=false;p.turn++;if(p.lost.length){p.lost=[];p.MB=undefined}for(const q of p.cues){for(const t of q.takes)if(t){bytes-=t.size;if(t.x&&t.buffer){spare-=t.size*2;t.buffer=null}}q.next=null;q.takes=[];q.good=[];q.n=null}for(let i=recent.length-1;i>=0;i--)if(!recent[i].buffer)recent.splice(i,1);soon.length=0},
  // A cue that can be played now, itself or the nearest other one. Null if there is nothing.
  get:name=>nearest(name,()=>true),
  // One that can go on for as long as it likes. While a pack is on its way its cues are not there, and a single sound cannot stand in for a lasting one.
  bed:name=>nearest(name,q=>!q.own&&q.d.kind!=='one'),
  // A take as the browser plays it. Single sounds are made when they are wanted, and the last few of them are kept.
  buffer(t){if(!t.buffer){const j=soon.find(j=>j.t===t)||job(t);while(!unfold(j,1e9));}return t.buffer},
  // A long take is made ready ahead, a little in every frame, when it is likely to be wanted: two milliseconds in one frame would be seen.
  // Whoever wishes has to go on wishing. Ten seconds later it is forgotten.
  wish(name){
   const q=single(name);if(!q)return;const n=q.good.length;if(q.next==null){let i=rnd()*n|0;for(let k=0;k<n&&q.last.includes(i);k++)i=(i+1)%n;q.next=i}
   const t=q.good[q.next];t.due=now()+1e4;if(!t.buffer&&!soon.some(j=>j.t===t))soon.push(job(t));
  },
  // The same for every take of a cue of which several strike at once.
  hold(name){const q=single(name);if(q)for(const t of q.good){t.due=now()+1e4;if(!t.buffer&&!soon.some(j=>j.t===t))soon.push(job(t))}},
  work(){if(soon.length)unfold(soon[0],24000)},
  // One take of a cue: never one of the last two, if there are enough, or the one that is asked for.
  take(name,rnd,which){
   const q=single(name);if(!q)return null;const g=q.good,n=g.length;let i=which<n?which:q.next!=null?Math.min(q.next,n-1):rnd()*n|0;if(q.next!=null)g[q.next].due=0;q.next=null;if(which==null)for(let k=0;k<n&&q.last.includes(i);k++)i=(i+1)%n;
   q.last.push(i);if(q.last.length>Math.min(2,n-1))q.last.shift();const b=B.buffer(g[i]),pad=(q.d.pad||0)/48000;return {cue:q,take:g[i],buffer:b,from:pad,to:b.duration-pad,lufs:q.d.lufs};
  },
  // Where in a take it is loudest, in seconds.
  top(t){
   if(t.top!=null)return t.top;const x=t.x?t.x[0]:t.buffer.getChannelData(0),n=(t.x?t.rate:t.buffer.sampleRate)*.05|0;let best=0,at=0,a=0,b=0;
   for(let i=0;i+n<=x.length;i+=n){let s=0;for(let k=i;k<i+n;k+=4)s+=x[k]*x[k];if(a+b+s>best){best=a+b+s;at=i-n/2}a=b;b=s}return t.top=at/n*.05;
  },
  // All of it, or only the packs.
  MB:packed=>+((bytes+(packed?0:spare))/MB).toFixed(1),
 };
 return B;
}

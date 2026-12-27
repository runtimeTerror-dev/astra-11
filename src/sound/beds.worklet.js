// The sounds that go on, straight out of their 16 bit numbers. The browser's own player wants every recording as floats, twice the memory, and a new
// player for every piece. Two players here, left and right: each takes pieces at random places and lets them flow into each other, or, if the
// recording is a machine, runs round and round in it.
//  processorOptions {name, width, only (this take), turns, loose (by how much the pace of a piece may be off), piece [s,s], cross (s), pad (samples at 48 kHz), seed}
//  parameters: rate the pace, go 0 rests, another number than before begins anew, -1 is the end
//  astra-keep has the recordings of the whole context: {name, takes:[{x:[Int16Array of every channel], rate}]} or {drop:[names]}
export function bedsCode(){
 const {AudioWorkletProcessor:Base,registerProcessor:enter,sampleRate:rate}=globalThis,UNIT=1/32768,H=Math.PI/2,kept=new Map();
 // Between the samples a curve through four of them: a straight line would take the treble away and give hiss for it.
 const at=(x,s)=>{const j=s|0,f=s-j,o=x[j-1],b=x[j],c=x[j+1],e=x[j+2];return (((.5*(e-o)+1.5*(b-c))*f+o-2.5*b+2*c-.5*e)*f+.5*(c-o))*f+b};
 // At another rate than it was cut at, the length of a turn is only known to the nearest sample. The one that fits best is the right one.
 const turn=(q,pad)=>q.turn??=(()=>{const x=q.x[0],L=x.length-2*pad;if(pad<99)return L-4;const a=Math.ceil(pad),n=Math.min(2000,pad-4|0);let best=L,least=Infinity;for(let d=-1.5;d<=1.5;d+=1/24){let s=0;for(let k=0;k<n;k++)s+=(at(x,a+k+L+d)-x[a+k])**2;if(s<least){least=s;best=L+d}}return best})();
 enter('astra-keep',class extends Base{constructor(){super();this.port.onmessage=({data:m})=>{if(m.drop)for(const n of m.drop)kept.delete(n);else kept.set(m.name,m.takes)}}process(){return true}});
 enter('astra-bed',class extends Base{
  static get parameterDescriptors(){return [{name:'rate',defaultValue:1,automationRate:'k-rate'},{name:'go',defaultValue:0,automationRate:'k-rate'}]}
  constructor({processorOptions:d}){
   super();this.d=d;this.go=0;let q=d.seed|0;this.rnd=()=>{q=q+0x6D2B79F5|0;let t=Math.imul(q^q>>>15,1|q);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
   const w=d.width;this.P=(w>0?[-w,w]:[0]).map((p,i)=>({i,l:w>0?Math.cos((p+1)*H/2):1,r:w>0?Math.sin((p+1)*H/2):1,now:null,last:[],V:[0,1,2].map(()=>({on:false,x:null,p:0,own:1,t:0,up:1,n:0,c:1,from:0,len:0}))}));
  }
  // A piece: up seconds to come, from n on it goes and takes c for that, all in samples of the output. It keeps away from where the last four have been.
  begin(p,T,R){
   const d=this.d,rnd=this.rnd,v=p.V.find(v=>!v.on);if(!v)return;const q=T[d.only!=null?Math.min(d.only,T.length-1):d.turns?p.i%T.length:rnd()*T.length|0],x=q.x[p.i%q.x.length],all=x.length-4;
   v.own=q.rate/rate*(1+d.loose*(2*rnd()-1));v.x=x;v.t=0;v.on=true;
   if(d.turns){const pad=d.pad*q.rate/48000;v.from=Math.max(1,pad);v.len=turn(q,pad);v.p=v.from+rnd()*v.len;v.up=1;v.n=Infinity;p.now=v;return}
   const inc=v.own*R,most=all/inc,C=Math.min(d.cross*rate,most/3);v.up=Math.min(p.now?C:.04*rate,C);v.c=C;v.n=Math.max(v.up,Math.min((d.piece[0]+rnd()*(d.piece[1]-d.piece[0]))*rate,most-C));
   const room=Math.max(0,all-(v.n+C)*inc);let a=0;for(let k=0;k<8;k++){a=room*rnd();if(!p.last.some(b=>Math.abs(b-a)<q.rate))break}p.last.push(a);if(p.last.length>4)p.last.shift();v.p=1+a;p.now=v;
  }
  loud(v,t){return (t<v.up?Math.sin(t/v.up*H):1)*(t>v.n?Math.cos(Math.min(1,(t-v.n)/v.c)*H):1)}
  process(_,[[L,Q]],{rate:[R],go:[go]}){
   if(go<0)return false;if(go!==this.go){this.go=go;for(const p of this.P){p.now=null;for(const v of p.V)v.on=false}}
   const T=go&&kept.get(this.d.name);if(!T)return true;const N=L.length,turns=this.d.turns;
   for(const p of this.P){
    if(!p.now?.on||p.now.t>=p.now.n)this.begin(p,T,R);
    for(const v of p.V){
     if(!v.on)continue;const x=v.x,inc=v.own*R;
     // Played faster than it was meant to, it would run over the end: then it goes earlier, or quicker.
     if(!turns){const left=Math.max(N,(x.length-3-v.p)/inc-2*N),u=v.t<v.n?0:(v.t-v.n)/v.c;if(left<(1-u)*v.c){v.c=left/(1-u);v.n=v.t-u*v.c}}
     let a=this.loud(v,v.t)*UNIT,s=v.p;const da=(this.loud(v,v.t+N)*UNIT-a)/N,l=p.l,r=p.r,end=v.from+v.len,m=turns?N:Math.min(N,(x.length-3-s)/inc|0);
     for(let k=0;k<m;k++){const z=at(x,s)*a;L[k]+=z*l;Q[k]+=z*r;a+=da;s+=inc;if(turns&&s>=end)s-=v.len}
     v.p=s;v.t+=N;if(m<N||v.t>=v.n+v.c)v.on=false;
    }
   }
   // What is no number goes no further, and the bed begins anew.
   let sum=0;for(let k=0;k<N;k++)sum+=L[k]+Q[k];if(sum-sum!==0){L.fill(0);Q.fill(0);for(const p of this.P){p.now=null;for(const v of p.V)v.on=false}}
   return true;
  }
 });
}

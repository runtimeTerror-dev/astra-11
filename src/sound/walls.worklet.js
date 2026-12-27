// What the walls give back, in one processor, because six echoes, two tails and a cabin out of the nodes of the browser cost more than the four engines.
//  inputs   0 what goes out into the world, 1 what the cabin hears      outputs  0 the echoes, 1 the cabin
//  six echoes, each as late, as dull and from the side its wall stands, then one tail for the whole place: a net of eight long ways between walls
// Once a frame a message of numbers comes: six times [late s, gain, cutoff Hz, side], then [gain of the tail, its seconds to -60 dB, what the way leaves of the highs in Hz, how late s].
export function wallsCode(){
 const {AudioWorkletProcessor:Base,registerProcessor:enter,sampleRate:rate}=globalThis,B=128,SIZE=2**Math.ceil(Math.log2(2.7*rate)),MASK=SIZE-1,lp=f=>1-Math.exp(-2*Math.PI*f/rate);
 // A net of ways that feed each other. No two are of a length, so nothing comes round. Its answer has the energy 1 in each ear.
 class Net{
  constructor(ways){
   const n=this.n=ways.length;this.len=ways.map(s=>Math.round(s*rate));const size=2**Math.ceil(Math.log2(Math.max(...this.len)+2));this.mask=size-1;this.x=ways.map(()=>new Float32Array(size));this.y=new Float32Array(n);this.o=new Float32Array(n);this.g=new Float32Array(n);this.w=0;this.z=0;this.a=this.c=.5;this.out=0;this.set(1,4000,9000);
  }
  clear(){for(const x of this.x)x.fill(0);this.y.fill(0);this.o.fill(0);this.z=0}
  // sec: how long it lasts at the bottom, f: what every way takes from the highs, first: what the first one takes
  set(sec,f,first){if(sec===this.sec&&first===this.first)return;this.sec=sec;this.first=first;this.c=lp(first);let e=0;for(let i=0;i<this.n;i++){this.g[i]=10**(-3*this.len[i]/rate/sec);e+=1-this.g[i]**2}this.a=lp(f);this.out=Math.sqrt(2*e/this.n)*Math.sqrt((2-this.c)/this.c)*(.5+.5*this.c)}
  run(inp,l,r,gain){
   const n=this.n,{x,y,o,g,len,mask,a,c:first}=this,out=this.out*gain,b=1/Math.sqrt(n),k=2/n;let w=this.w,z=this.z;
   for(let j=0;j<B;j++){
    let s=0,p=0,q=0;for(let i=0;i<n;i++){const v=x[i][w-len[i]&mask],h=y[i]+=(v-y[i])*a;s+=o[i]=h*g[i];const e=i&2?-v:v;if(i&1)q+=e;else p+=e}
    s*=k;z+=(inp[j]-z)*first;const u=z*b;for(let i=0;i<n;i+=2){x[i][w&mask]=o[i]-s+u;x[i+1][w&mask]=o[i+1]-s-u}
    l[j]+=p*out;r[j]+=q*out;w++;
   }
   this.w=w&0x3fffffff;this.z=Math.abs(z)<1e-15?0:z;
  }
 }
 enter('astra-walls',class extends Base{
  constructor(){
   super();this.b=new Float32Array(SIZE);this.w=0;this.on=true;this.m=new Float32Array(28);this.s=Array.from({length:6},()=>({late:0,g:0,l:0,r:0,a:.2,y:0,z:0}));this.t=0;this.rest=[9,9];this.in=new Float32Array(B);this.void=new Float32Array(B);
   this.far=new Net([.0613,.0797,.0971,.1129,.1327,.1483,.1637,.1811]);this.room=new Net([.0023,.0031,.0043,.0059,.0071,.0097]);this.room.set(.17,11000,8000);this.late=.03;
   // A number that is none leaves the one before it in place.
   this.port.onmessage=({data:m})=>{if(m==='end')this.on=false;else for(let i=0;i<28;i++)if(m[i]-m[i]===0)this.m[i]=m[i]};
  }
  // Whatever comes in goes round in here for seconds. So what is no number is stopped at the door, and should one arise in here all the same, everything begins from silence.
  clean(x){let s=0;for(let j=0;j<B;j++)s+=x[j];return s-s===0}
  process(I,O){
   const m=this.m,b=this.b,o=O[0],l=o[0],r=o[1]||l,x=this.in;let w=this.w;
   // The world
   {const L=I[0]?.[0],R=I[0]?.[1]||L;if(L){this.rest[0]=0;for(let j=0;j<B;j++)x[j]=(L[j]+R[j])*.9;if(!this.clean(x))x.fill(0);b.set(x,w)}else{this.rest[0]+=B/rate;for(let j=0;j<B;j++)b[w+j]=x[j]=0}}
   if(this.rest[0]<8){
    const A=1-Math.exp(-B/rate/.03),D=1-Math.exp(-B/rate/.25);
    for(let k=0;k<6;k++){
     const s=this.s[k],i=4*k,g=m[i+1];s.g+=(g-s.g)*A;const pan=(m[i+3]+1)*Math.PI/4,tl=s.g*Math.cos(pan),tr=s.g*Math.sin(pan);
     // Another wall: it goes there in silence, or one would hear the tape spin.
     if(s.g<2e-4&&s.l<2e-4&&s.r<2e-4){s.late=m[i]*rate;s.l=tl;s.r=tr;s.y=s.z=0;continue}
     const to=m[i]*rate,d0=s.late,d1=s.late+=(to-d0)*D,step=(d1-d0)/B,a=lp(m[i+2]),dl=(tl-s.l)/B,dr=(tr-s.r)/B;let d=d0,p=s.l,q=s.r,y=s.y,z=s.z;
     for(let j=0;j<B;j++){const f=w+j-d+SIZE,i0=Math.floor(f),u=f-i0,v=b[i0&MASK],c=v+(b[i0+1&MASK]-v)*u;y+=(c-y)*a;z+=(y-z)*a;l[j]+=z*p;r[j]+=z*q;d+=step;p+=dl;q+=dr}
     s.l=p;s.r=q;s.y=Math.abs(y)<1e-15?0:y;s.z=Math.abs(z)<1e-15?0:z;
    }
    const t=m[24];if(t>1e-4||this.t>1e-4){
     this.t+=(t-this.t)*(1-Math.exp(-B/rate/.4));this.far.set(m[25]||1,8000,m[26]||3000);this.late+=(m[27]-this.late)*(1-Math.exp(-B/rate/.5));const d=Math.round(this.late*rate),u=this.in;for(let j=0;j<B;j++)u[j]=b[w+j-d&MASK];this.far.run(u,l,r,this.t)}
   }
   this.w=w+B&MASK;
   {const L=I[1]?.[0],R=I[1]?.[1]||L,c=O[1];if(L)this.rest[1]=0;else this.rest[1]+=B/rate;if(this.rest[1]<.5&&c?.[1]){let u=this.void;if(L){u=x;for(let j=0;j<B;j++)u[j]=(L[j]+R[j])*.9;if(!this.clean(u))u.fill(0)}this.room.run(u,c[0],c[1],1)}}
   for(const c of O)for(const y of c)if(!this.clean(y)){for(const c of O)for(const y of c)y.fill(0);b.fill(0);this.far.clear();this.room.clear();this.t=0;this.late=.03;for(const s of this.s)Object.assign(s,{late:0,g:0,l:0,r:0,y:0,z:0});break}
   return this.on;
  }
 });
}

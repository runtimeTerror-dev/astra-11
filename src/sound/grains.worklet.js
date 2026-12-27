// Four engines out of recordings, in one processor, so that the recordings lie in memory once. Output e is engine e, mono.
// Louder and brighter with thrust, not higher: noise is never played faster, it is taken from another place of the run-up.
//  ramp   a recording that climbs through the revolutions, in grains of .16 s from near the right place, never twice from the same
//  loops  the tones of a machine held at some speeds: seamless loops, bent by a few percent to the speed in between, each drifting by itself
//  bed    a recording without revolutions, in pieces of 2 to 5 s at random places, one flowing into the next
// A layer: {name, kind, by, curve [[input, LUFS]...], band [a,b,c,d] (fades in from a to b, out from c to d), x [Int16Array...], rate, lufs, lift (dB),
//  yield (dB it gives way under Double Boost), x may be left out when a layer of that name has been there before: the recordings stay with the context and wait for the next flight.
//  n, step (revolutions every step seconds), level (LUFS every .05 s) for ramps, at, drift, pad for loops, piece, cross for beds, wild (how much gusts of flame move it), soft (Hz)}
export function grainsCode(){
 const {AudioWorkletProcessor:Base,registerProcessor:enter,sampleRate:rate}=globalThis,TAU=2*Math.PI,ENGINES=4,UNIT=1/32768,kept=new Map();
 const amp=d=>10**(d/20),lim=(x,a,b)=>x>b?b:x>a?x:a,line=(P,x)=>{if(!(x>P[0][0]))return P[0][1];for(let i=1;i<P.length;i++)if(x<=P[i][0]){const a=P[i-1],b=P[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}return P[P.length-1][1]};
 const FADE=new Float32Array(1026);for(let i=0;i<1026;i++)FADE[i]=Math.sin(Math.min(1,i/1024)*Math.PI/2);
 // Where in the ramp the machine turns at v, as a table up to 1.25.
 const map=(n,step)=>{const T=new Float32Array(1026);let i=0;for(let k=0;k<1026;k++){const v=k/1024*1.25;while(i<n.length-2&&n[i+1]<v)i++;const a=n[i],b=n[i+1];T[k]=(i+lim((v-a)/Math.max(1e-6,b-a),0,1))*step}return T};
 class Ramp{
  constructor(d,rnd){this.d=d;this.rnd=rnd;this.v=Array.from({length:d.over+1},()=>({p:0,r:1,i:-1}));this.next=0;this.last=new Float64Array(6).fill(-1e9);this.q=0}
  begin(n,bend){
   const d=this.d,max=d.x.length-d.span*1.3*d.pace-8,at=v=>{const u=lim(v/1.25*1024,0,1023.999),i=u|0;return d.T[i]+(d.T[i+1]-d.T[i])*(u-i)},a=Math.min(max,at(n*(1-d.spread))),b=Math.min(max,at(n*(1+d.spread)));let p=0;
   for(let k=0;k<6;k++){p=a+(b-a)*this.rnd();let near=false;for(const q of this.last)if(Math.abs(q-p)<d.hop*.7*d.pace)near=true;if(!near)break}
   this.last[this.q=(this.q+1)%6]=p;const g=this.v.find(g=>g.i<0);if(!g)return;const u=(p+d.span*d.pace/2)/d.stride,i=Math.min(d.n.length-2,u|0),own=d.n[i]+(d.n[i+1]-d.n[i])*Math.min(1,u-i);
   // The faster it runs the earlier it has to begin: behind the end of the recording lies no number, and a single one of those silences every filter it reaches for good.
   g.r=d.pace*lim(n/Math.max(.01,own),.8,1.25)*bend;g.p=Math.max(0,Math.min(p,d.x.length-3-d.span*g.r));g.i=0;
  }
  run(out,n,g0,g1,bend){
   const d=this.d,N=out.length,x=d.x,w=d.win,S=d.span,dg=(g1-g0)/N*d.even;let done=0;
   while(done<N){
    if(this.next<=0){this.begin(n,bend);this.next=d.hop}
    const m=Math.min(N-done,this.next);
    for(const g of this.v)if(g.i>=0){const i=g.i,r=g.r,e=Math.min(S-i,m);let p=g.p,a=g0*d.even+dg*done;for(let k=0;k<e;k++){const j=p|0,u=x[j];out[done+k]+=(u+(x[j+1]-u)*(p-j))*w[i+k]*a;p+=r;a+=dg}g.p=p;g.i=i+e>=S?-1:i+e}
    done+=m;this.next-=m;
   }
  }
 }
 class Loops{
  constructor(d,rnd){this.d=d;this.rnd=rnd;const K=d.x.length;this.p=d.x.map(x=>rnd()*(x.length-2*d.pad));this.g=new Float32Array(K);this.w=new Float32Array(K);this.y=new Float32Array(K);this.a=1-Math.exp(-TAU*1.2*128/rate);this.k=d.drift/Math.sqrt(this.a/2)*1.7}
  run(out,n,g0,g1,bend){
   const d=this.d,N=out.length,A=d.at,K=d.x.length;let i=0;while(i<K-2&&n>A[i+1])i++;const u=K<2?0:lim(Math.log(n/A[i])/Math.log(A[i+1]/A[i]),0,1);
   for(let k=0;k<K;k++){
    this.w[k]+=((this.rnd()+this.rnd()-1)*2.45*this.k-this.w[k])*this.a;this.y[k]+=(this.w[k]-this.y[k])*this.a*2;
    const to=k===i?Math.cos(u*Math.PI/2):k===i+1&&K>1?Math.sin(u*Math.PI/2):0,from=this.g[k];this.g[k]=to;if(!to&&!from)continue;
    const x=d.x[k],pad=d.pad,L=x.length-2*pad,r=(d.turns?n/A[k]:1)*(1+this.y[k])*d.pace*bend;let p=this.p[k];const s=(to*g1-from*g0)/N;let a=from*g0;for(let j=0;j<N;j++){const q=p|0,v=x[pad+q];out[j]+=(v+(x[pad+q+1]-v)*(p-q))*a;a+=s;p+=r;if(p>=L)p-=L}this.p[k]=p;
   }
  }
 }
 class Bed{
  constructor(d,rnd){this.d=d;this.rnd=rnd;this.s=[0,1].map(()=>({x:null,p:0,r:1,i:-1,n:0,c:1}));this.last=[];this.now=0}
  begin(r){
   const d=this.d,s=this.s[this.now^=1],x=d.x[this.rnd()*d.x.length|0];let len=(d.piece[0]+(d.piece[1]-d.piece[0])*this.rnd())*rate|0;const C=Math.min(d.cross,(x.length-4)/r/2|0);len=Math.min(len,Math.floor((x.length-4)/r)-2*C);const room=x.length-4-(len+C)*r;let p=0;
   for(let k=0;k<10;k++){p=Math.max(0,room*this.rnd());if(!this.last.some(q=>q.x===x&&Math.abs(q.p-p)<rate*d.pace))break}
   this.last.push({x,p});if(this.last.length>4)this.last.shift();s.x=x;s.p=p;s.r=r;s.i=0;s.n=len;s.c=C;
  }
  run(out,_,g0,g1,bend){
   const d=this.d,N=out.length,dg=(g1-g0)/N,r=d.pace*bend,c=this.s[this.now];if(c.i<0)this.begin(r);else if(c.i>=c.n)this.begin(r);
   for(const s of this.s){if(s.i<0)continue;const x=s.x,T=s.n,C=s.c,end=T+C;let p=s.p,i=s.i,a=g0;const e=Math.min(N,end-i);
    if(i>=C&&i+e<=T)for(let k=0;k<e;k++){const j=p|0,u=x[j];out[k]+=(u+(x[j+1]-u)*(p-j))*a;p+=s.r;a+=dg}
    else for(let k=0;k<e;k++){const t=i+k;let w=1;if(t<C)w=FADE[t/C*1024|0];if(t>T)w*=FADE[1024-((t-T)/C*1024|0)];const j=p|0,u=x[j];out[k]+=(u+(x[j+1]-u)*(p-j))*a*w;p+=s.r;a+=dg}
    s.p=p;s.i=i+e>=end?-1:i+e}
  }
 }
 const KINDS={ramp:Ramp,loop:Loops,bed:Bed},BY=['n','push','burn','sick','charge','over','pump'],KN=BY.length;
 function share(o){
  // A whistle hurts where there is nothing to cover it: above `soft` Hz the tones give way.
  if(o.x){kept.set(o.name,o.x);if(o.soft)for(const x of o.x){const a=1-Math.exp(-TAU*o.soft/o.rate);let y=x[0],z=y;for(let i=0;i<x.length;i++){y+=(x[i]-y)*a;z+=(y-z)*a;x[i]=z}}}
  o.x=kept.get(o.name);if(!o.x)return null;
  const d={lift:0,loose:1,rest:4,yield:0,...o,input:BY.indexOf(o.by),pace:o.rate/rate,file:o.lufs,pad:o.pad||0,drift:o.drift||0,tau:o.by==='n'?.03:.008};
  if(o.kind==='ramp'){const g=o.grain||{};d.over=g.over||4;d.hop=Math.round((g.len||.16)*rate/d.over);d.span=d.hop*d.over;d.spread=g.spread??.09;d.stride=o.step*o.rate;d.x=o.x[0];d.T=map(o.n,d.stride);d.win=new Float32Array(d.span+1);for(let i=0;i<=d.span;i++)d.win[i]=.5-.5*Math.cos(TAU*i/d.span);
   // Four windows a quarter apart add up to 3/8 of four as powers.
   d.even=1/Math.sqrt(3/8*d.over)}
  if(o.kind==='bed'){d.piece=[2,5];d.cross=(o.cross||1)*rate|0}
  if(o.kind==='loop'){d.turns=!!d.at;if(!d.at)d.at=[1]}
  return d;
 }
 enter('astra-grains',class extends Base{
  static get parameterDescriptors(){const p=(name,defaultValue,minValue,maxValue)=>({name,defaultValue,minValue,maxValue,automationRate:'k-rate'}),l=[p('charge',0,0,1),p('thin',0,0,1),p('bend',1,.5,2),p('wind',0,0,1),p('open',1,0,1)];for(let e=0;e<ENGINES;e++)l.push(p('n'+e,0,0,1.25),p('push'+e,0,0,1.5),p('burn'+e,0,0,1.5),p('sick'+e,0,0,1),p('over'+e,0,0,1.5),p('pump'+e,0,0,1.25));return l}
  constructor(o){
   super();let q=(o.processorOptions?.seed??1)|0;const rnd=this.rnd=()=>{q=q+0x6D2B79F5|0;let t=Math.imul(q^q>>>15,1|q);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
   this.L=[];this.on=true;this.still=o.processorOptions?.still;this.beat=0;this.E=Array.from({length:ENGINES},()=>this.fresh());this.all=this.drift();
   const add=l=>{for(const o of l){const d=share(o);if(!d)continue;d.w=this.drift();d.dB=0;this.L.push(d);for(const e of this.E)e.V.push(this.voice(d))}};
   if(o.processorOptions?.layers)add(o.processorOptions.layers);this.port.onmessage=e=>{const m=e.data;if(m==='end')this.on=false;else if(m.layers)add(m.layers);else if(m.drop){for(const n of m.drop)kept.delete(n);for(let i=this.L.length-1;i>=0;i--)if(m.drop.includes(this.L[i].name)){this.L.splice(i,1);for(const e of this.E)e.V.splice(i,1)}}};
  }
  voice(d){return {p:new KINDS[d.kind](d,this.rnd),g:0,w:this.drift(),dB:0,l:-80,in:1}}
  fresh(){return {V:this.L.map(d=>this.voice(d)),gust:{i:0,n:0,h:0,wait:this.rnd()},give:0,in:new Float32Array(KN),slow:new Float32Array(KN).fill(-1),rest:new Float32Array(KN)}}
  // Nothing real stands still: drifts of .25, 1.3 and 7 s, 3.7 dB rms together.
  drift(){const r=this.rnd,y=[0,0,0],z=[0,0,0],T=[.25,1.3,7],W=[1,1.8,3.1];for(let i=0;i<3;i++)y[i]=z[i]=(r()+r()-1)*1.4;return dt=>{let v=0;for(let i=0;i<3;i++){const a=dt/T[i];y[i]+=-y[i]*a+Math.sqrt(2*a)*(r()+r()+r()+r()-2)*1.73;z[i]+=(y[i]-z[i])*Math.min(1,3*a);v+=W[i]*z[i]}return v}}
  process(_,out,P){
   const r=this.rnd,N=128,dt=N/rate,bend=P.bend[0],charge=P.charge[0],thin=P.thin[0],wind=P.wind[0],open=P.open[0],slowly=this.beat++%8===0,sdt=8*dt;if(slowly)this.sway=this.still?0:lim(this.all(sdt),-7,6);
   for(let e=0;e<ENGINES;e++){
    const o=out[e]?.[0];if(!o)continue;const E=this.E[e],I=E.in;I[0]=P['n'+e][0];I[1]=P['push'+e][0];I[2]=P['burn'+e][0];I[3]=P['sick'+e][0];I[4]=charge>0?lim(charge+(e-1.5)*.03*(1-charge),0,1):0;I[5]=P['over'+e][0];I[6]=P['pump'+e][0];
    // What gives way to Double Boost is gone at once and comes back in its own time.
    {const g=Math.min(1,I[5]);E.give+=(g-E.give)*(1-Math.exp(-dt/(g>E.give?.02:1.2)));if(E.give<.001)E.give=0}
    if(slowly){
     // What stands still sinks by 4 dB, and is back when it moves.
     for(let k=0;k<KN;k++){if(E.slow[k]<0)E.slow[k]=I[k];E.slow[k]+=(I[k]-E.slow[k])*(1-Math.exp(-sdt/6));const moves=Math.abs(I[k]-E.slow[k])>Math.max(.03,.12*E.slow[k]);E.rest[k]+=((moves?0:1)-E.rest[k])*(1-Math.exp(-sdt/(moves?.15:7)))}
     // Flame tears: single gusts of .05 to .3 s, more of them the harder it burns.
     const G=E.gust,load=lim(.35*I[1]+.75*I[2],0,1)+.5*Math.min(1,I[5]);if(G.i<G.n)G.i+=sdt;else if((G.wait-=sdt)<0){G.i=0;G.n=.05+.25*r();G.h=(r()<.65?1:-1)*(1+3.5*r())*load;G.wait=-Math.log(1-r())/(1.5+9*load)}
     E.puff=G.i<G.n?G.h*Math.sin(Math.PI*G.i/G.n):0;
     // A layer drifts in all four engines together and in each by itself, only the first is still there in the sum. The layers drift against
     // each other and not all of it at once: who holds the throttle still hears the colour move, and hardly the level.
     let a=0,b=0;
     for(let k=0;k<this.L.length;k++){
      const d=this.L[k],V=E.V[k],x=I[d.input],l=V.l=line(d.curve,x),B=d.band;if(!e)d.dB=d.w(sdt);if(l<=-70)continue;
      V.dB=lim(.9*V.w(sdt)+2.3*d.dB-6,-14,7);V.in=B?Math.sin(lim((x-B[0])/(B[1]-B[0]||1e-6),0,1)*Math.PI/2)*Math.cos(lim((x-B[2])/(B[3]-B[2]||1e-6),0,1)*Math.PI/2):1;
      const p=V.in*V.in*10**(l/10);a+=p;b+=p*10**(d.loose*V.dB/10);
     }
     E.even=a>0&&!this.still?-8.5*Math.log10(b/a)-1.4:0;
    }
    for(let k=0;k<this.L.length;k++){
     const d=this.L[k],V=E.V[k],x=I[d.input],l=V.l,w=V.in;let g=0;
     // What gives way lies some 20 dB under the white fire then: nobody hears it, and so it need not be played.
     if(l>-70&&!(E.give>.96&&d.yield&&l-d.yield*E.give<-32)){
      if(w>.003){const file=d.level?d.level[lim(this.place(d,x)*20|0,0,d.level.length-1)]:d.file;g=w*UNIT*amp(l+d.lift-file-6-d.rest*E.rest[d.input]-d.yield*E.give+Math.min(7,d.loose*V.dB+E.even+.25*this.sway+(d.wild||0)*(E.puff||0)))}
     }
     // While the four gather for the jump, all they did before falls away.
     // That itself has to come through where there is only the frame to carry it.
     if(charge>0)g*=d.input===4?1+4*thin:1-.85*charge;
     // The breath before Double Boost: only the pumps are left, and they climb.
     if(wind>0&&d.input<5)g*=1-.96*wind;
     // Behind the blow the white fire opens.
     if(d.input===5)g*=open;
     const was=V.g;g=was+(g-was)*(1-Math.exp(-dt/d.tau));if(g<1e-9)g=0;V.g=g;if(g||was)V.p.run(o,x,was,g,bend);
    }
    // White fire overloads the air it goes through: what reaches further than .3 is bent round. Four of them have to fit under one ceiling, and a limiter that did it alone would be heard breathing.
    if(E.give>.01){const g=E.give,k=1/(.3*.3);for(let i=0;i<N;i++){const x=o[i];o[i]=x*(1-g+g/Math.sqrt(1+x*x*k))}}
    // What is no number goes no further, whatever it came from, and this engine begins anew.
    let sum=0;for(let i=0;i<N;i++)sum+=o[i];if(sum-sum!==0){o.fill(0);this.E[e]=this.fresh();this.port.postMessage?.('sick')}
   }
   return this.on;
  }
  place(d,x){const u=lim(x/1.25*1024,0,1023.999),i=u|0;return (d.T[i]+(d.T[i+1]-d.T[i])*(u-i))/d.rate}
 });
}

// The sea in numbers: which waves there are, how high each stands and which way it runs. Nothing in here knows the page, so the
// flight, a small page of its own and a test without a browser all sail on the same water.
export const GRAV=9.81,LAP=4096; // the clock of the shaders starts over after so many seconds, and every wave with it
// Headings, as the craft counts them. Over the open sea of scene 4 the hole stands at .15, and both seas come out of its light: the wind's
// from a little to the right of it, the swell of a far storm from the left.
export const WINDTO=.33+Math.PI,SWELLTO=2.85;
export const GRID=256,SQUARES=[997,193,37.3,7.3],BANDS=[0,.17,.95,5.2,75]; // metres to a side, and the wave numbers each square takes
export const SEA={wind:9,to:WINDTO,fetch:100e3,swell:1.1,swellTo:SWELLTO,swellTime:10.5,swellFan:.16,hump:1.8};
// Round the eye of a cyclone: waves of a hundred and sixty metres, eleven metres high, as steep as they can stand.
export const STORM={...SEA,wind:26,fetch:170e3,hump:1.35,more:2.1},STORMWIND=26;
const PI=Math.PI,G=GRAV;
// Every wave comes back to where it was when the clock starts over.
export const paceOf=k=>Math.max(1,Math.round(Math.sqrt(G*k)*LAP/(2*PI)));
const logGamma=x=>{const c=[76.18009173,-86.50532033,24.01409822,-1.231739516,.00120858003,-.00000536382];let y=x,s=1.000000000190015;for(const q of c)s+=q/++y;return -(x+5.5)+(x+.5)*Math.log(x+5.5)+Math.log(2.50662827465*s/x)};
const turned=a=>Math.atan2(Math.sin(a),Math.cos(a));
// A wind sea as it was measured in the North Sea (JONSWAP), its crests as wide as Hasselmann found them, and a swell from far away
// that comes under another angle. The short waves keep more of the wind's way than his numbers give them: running against each
// other they would only heap up, and the sea would be a field of bumps.
export function seaPower(o=SEA){
 const {wind:U,to,fetch:F}=o,wp=22*(G*G/(U*F))**(1/3),al=.076*(U*U/(F*G))**.22,rise=-2.33-1.45*(U*wp/G-1.17),keep=o.keep??9,hump=o.hump??1.9,fine=o.fine??.5,step=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
 const body=r=>{const x=Math.log2(r);return ((o.more??1)-1)*(1-step(.4,1.5,x))+1+(hump-1)*step(.35,.9,x)*(1-step(1.3,2.4,x))+(fine-1)*step(2.2,3.6,x)};
 const E=w=>w<.2*wp?0:al*G*G*w**-5*Math.exp(-1.25*(wp/w)**4)*3.3**Math.exp(-((w-wp)**2)/(2*(w<=wp?.07:.09)**2*wp*wp))*body(w/wp);
 const fan=new Map(),fanAt=w=>{const k=Math.round(40*Math.log2(w));let q=fan.get(k);if(!q){const s=w<wp?6.97*(w/wp)**4.06:Math.max(keep,9.77*(w/wp)**rise);fan.set(k,q=[s,Math.exp((2*s-1)*Math.log(2)+2*logGamma(s+1)-logGamma(2*s+1))/PI])}return q};
 const spread=(w,a)=>{const [s,q]=fanAt(w);return q*Math.abs(Math.cos(turned(a-to)/2))**(2*s)};
 const ws=2*PI/o.swellTime,far=(w,a)=>(o.swell/4)**2*Math.exp(-(((w-ws)/(.06*ws))**2)/2)/(.06*ws*2.5066)*Math.exp(-((turned(a-o.swellTo)/o.swellFan)**2)/2)/(o.swellFan*2.5066);
 return {peak:wp,length:2*PI*G/wp/wp,
  // Power for a square metre of wave numbers, east and north.
  at(kx,kz,swell=true){const k=Math.hypot(kx,kz);if(k<1e-6)return 0;const w=Math.sqrt(G*k),a=Math.atan2(kx,kz);return (E(w)*spread(w,a)+(swell?far(w,a):0))*.5*Math.sqrt(G/k)/k}};
}
// Every square's waves with their first phases, laid two by two into one picture: rg is h(k), ba is h(-k) turned back.
export function seaSeed(o=SEA,seed=12345){
 let n=seed;const rnd=()=>{n=Math.imul(n^n>>>15,2246822519)+1640531527|0;return (((n^n>>>13)>>>0)+.5)/4294967296},normal=()=>Math.sqrt(-2*Math.log(rnd()))*Math.cos(2*PI*rnd());
 const N=GRID,P=seaPower(o),d=new Float32Array(4*4*N*N),parts=[];
 for(let l=0;l<4;l++){
  const a=new Float32Array(2*N*N),dk=2*PI/SQUARES[l];let m0=0,steep=0;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
   const x=(i<N/2?i:i-N)*dk,z=(j<N/2?j:j-N)*dk,k=Math.hypot(x,z),A=i===N/2||j===N/2||k<BANDS[l]||k>=BANDS[l+1]||k<1e-6?0:.5*Math.sqrt(P.at(x,z)*Math.exp(-((k*.004)**2))*dk*dk),q=2*(j*N+i),u=normal(),v=normal();
   if(!A)continue;a[q]=u*A;a[q+1]=v*A;m0+=4*A*A;steep+=4*A*A*k*k;
  }
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const q=2*(j*N+i),r=2*((N-j)%N*N+(N-i)%N),t=4*(((l>>1)*N+j)*2*N+(l&1)*N+i);d[t]=a[q];d[t+1]=a[q+1];d[t+2]=a[r];d[t+3]=-a[r+1]}
  parts.push({m0,steep});
 }
 return {data:d,parts,high:4*Math.sqrt(parts.reduce((s,p)=>s+p.m0,0)),steep:parts.reduce((s,p)=>s+p.steep,0),peak:2*PI/P.peak,length:P.length};
}
// Two seas out of the same first phases, mixed: how much higher and steeper each square is than in the first of them. mix 0..1.
export function seaMixed(a,b){
 const N=GRID,s=[0,1,2,3].map(l=>{const dk=2*PI/SQUARES[l],o=[0,0,0,0,0,0];for(let j=0;j<N;j++)for(let i=0;i<N;i++){const t=4*(((l>>1)*N+j)*2*N+(l&1)*N+i),p=a[t],q=a[t+1],r=b[t],u=b[t+1];if(!p&&!q&&!r&&!u)continue;const x=(i<N/2?i:i-N)*dk,z=(j<N/2?j:j-N)*dk,k=x*x+z*z,A=p*p+q*q,B=p*r+q*u,C=r*r+u*u;o[0]+=A;o[1]+=B;o[2]+=C;o[3]+=A*k;o[4]+=B*k;o[5]+=C*k}return o});
 const by=(o,i,m)=>o[i]>0?Math.sqrt(((1-m)**2*o[i]+2*m*(1-m)*o[i+1]+m*m*o[i+2])/o[i]):1;
 return m=>({high:s.map(o=>by(o,0,m)),steep:s.map(o=>by(o,3,m))});
}
// How high each square stands under another wind, over what it is at nine metres a second. Rows of four, from 0 to 30 m/s in steps of two.
// What a wind has raised over a hundred kilometres. The swell comes from elsewhere and stays. The short waves answer the wind at once, and
// their slopes grow with it as Cox and Munk measured them from the air: below three metres a second the water is a mirror.
export const WINDS=16,WINDSTEP=2,slopesAt=U=>.003+.00512*U;
export function seaTable(o=SEA){
 const rows=[],sum=(U,l)=>{const P=seaPower({...o,wind:Math.max(1.5,U)}),k0=Math.max(.004,BANDS[l]),k1=BANDS[l+1];let s=0;const n=96,q=(k1/k0)**(1/n);for(let i=0;i<n;i++){const k=k0*q**(i+.5),dk=k0*q**i*(q-1);let a=0;for(let j=0;j<24;j++)a+=P.at(k*Math.sin(2*PI*j/24),k*Math.cos(2*PI*j/24),l===0);s+=a*2*PI/24*k*dk}return s};
 const base=[0,1].map(l=>sum(o.wind,l)),short=U=>Math.sqrt(slopesAt(U)/slopesAt(o.wind))*Math.min(1,Math.max(0,(U-.5)/2.5))**1.5;
 for(let i=0;i<WINDS;i++){const U=i*WINDSTEP;rows.push(Math.sqrt(sum(Math.max(1.5,U),0)/base[0]),i?Math.sqrt(sum(U,1)/base[1])*Math.min(1,U/4):0,short(U),short(U))}
 return new Float32Array(rows);
}
// Slopes the squares leave out, by the wind: ripples of a hand's breadth and less (the measured sum, less what is in the squares).
export const looseAt=U=>slopesAt(U)-.0034*U;

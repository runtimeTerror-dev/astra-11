// The last thing before the ear: looks 5.3 ms ahead and turns down before a peak comes instead of cutting it off. Below the ceiling it changes nothing.
// It also asks how high the wave goes between two samples, because the converter draws it there.
// Everything comes by here. What is no number becomes silence and is reported ('sick'), because the filter it comes from will give nothing else again.
export function limitCode(){
 const {AudioWorkletProcessor:Base,registerProcessor:enter,sampleRate:rate}=globalThis,N=256,TOP=10**(-1.9/20),BACK=1-Math.exp(-1/(.14*rate));
 enter('astra-limit',class extends Base{
  constructor(o){
   super();this.l=new Float32Array(N);this.r=new Float32Array(N);this.i=0;
   // The least gain any of the next N samples asks for: a queue that only holds what can still become the least.
   this.v=new Float32Array(N+1);this.at=new Int32Array(N+1);this.a=this.b=0;this.t=0;this.h=1;this.box=new Float32Array(N).fill(1);this.sum=N;this.least=1;
   this.on=true;this.told=0;this.port.onmessage=e=>{if(e.data==='end'){this.on=false;return}this.port.postMessage(this.least);this.least=1};
  }
  process([a],[o]){
   const n=o[0].length,L=a[0],Q=a[1]||L,l=this.l,r=this.r,v=this.v,at=this.at,box=this.box,M=N+1,W=N-1;let {i,t,h,sum}=this,f=this.a,e=this.b,least=this.least,sum0=0;if(L)for(let k=0;k<n;k++)sum0+=L[k]+Q[k];const sick=sum0-sum0!==0;if(sick&&(this.told-=n)<=0){this.told=rate/4;this.port.postMessage('sick')}
   for(let k=0;k<n;k++){
    let x=L?L[k]:0,y=L?Q[k]:0;if(sick){if(x-x!==0)x=0;if(y-y!==0)y=0}const a=i-1&W,b=i-2&W,c=i-3&W,d=i-4&W,p5=i-5&W,p6=i-6&W,p7=i-7&W;
    // Halfway between the third and the fourth sample back, by a curve through eight. One through four is a decibel off where sparks are.
    const u=(1225*(l[c]+l[d])-245*(l[b]+l[p5])+49*(l[a]+l[p6])-5*(x+l[p7]))/2048,w=(1225*(r[c]+r[d])-245*(r[b]+r[p5])+49*(r[a]+r[p6])-5*(y+r[p7]))/2048,p=Math.max(x<0?-x:x,y<0?-y:y,u<0?-u:u,w<0?-w:w),g=p>TOP?TOP/p:1;
    while(e!==f&&v[(e+N)%M]>=g)e=(e+N)%M;v[e]=g;at[e]=t;e=(e+1)%M;if(at[f]<=t-N)f=(f+1)%M;
    const m=v[f];h=m<h?m:h+(m-h)*BACK;sum+=h-box[i];box[i]=h;const G=sum/N;if(G<least)least=G;
    o[0][k]=l[i]*G;if(o[1])o[1][k]=r[i]*G;l[i]=x;r[i]=y;i=i+1&W;t++;
   }
   // The sum is counted anew now and then, or the errors of rounding would add up.
   if(t>1e9)t=0;let s=0;for(let k=0;k<N;k++)s+=box[k];
   this.i=i;this.t=t;this.h=h;this.sum=s;this.a=f;this.b=e;this.least=least;return this.on;
  }
 });
}

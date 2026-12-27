// What keeps a stem whole on a machine that has more to do than it can. An <audio> element then runs dry: it gives exact zeros for a while and
// goes on where it stopped. The zeros are left out, and the stem plays on out of what it has in hand (processorOptions.s seconds). When that
// comes to its end too, it goes back a second or two, to where the sound was most like what would come next, and fades over: long tones without
// a beat can bear that.
// It says true when it begins to sound and false when it has run out. 0 empties it, 'end' ends it and gives its memory back, also while the context sleeps.
export function reserveCode(){
 const {AudioWorkletProcessor:Base,registerProcessor:enter,sampleRate:rate}=globalThis,N=Math.round(rate*2.6),FADE=Math.round(rate*.25),SOFT=Math.round(rate*.05);
 enter('astra-reserve',class extends Base{
  constructor(o){super();this.full=Math.round(rate*o.processorOptions.s);this.l=new Float32Array(N);this.r=new Float32Array(N);this.on=true;this.clear();this.port.onmessage=e=>{if(e.data==='end'){this.on=false;this.l=this.r=null}else this.clear()}}
  // w: samples that have come in, i: that have gone out, b: where it fades to and f: how much of that is left, k: for how long it has sounded, dry: for how long nothing has come
  clear(){this.w=this.i=this.b=this.f=this.k=this.dry=0}
  back(i,n){
   const {l,r}=this,far=Math.min(i,rate*1.8),near=rate*.9;let best=-2,at=0;if(far<near)return 0;
   for(let k=0;k<48;k++){const b=Math.round(i-near-(far-near)*(k+Math.random())/48);let s=0,e=1e-12;for(let j=0;j<n;j+=n>>5){const x=l[(b+j)%N],y=r[(b+j)%N];s+=x*l[(i+j)%N]+y*r[(i+j)%N];e+=x*x+y*y}s/=Math.sqrt(e);if(!k||s>best){best=s;at=b}}
   return at;
  }
  process([a],[o]){
   if(!this.on)return false;
   const A=a[0],B=a[1]||A,{l,r,full}=this;let {w,i,b,f,k,dry}=this;
   let sum=0;if(A)for(let j=0;j<A.length;j++)sum+=A[j]+B[j];const come=A&&sum-sum===0; // what is no number has not come
   for(let j=0;j<o[0].length;j++){
    if(come&&(A[j]||B[j])&&w-i<N-1){l[w%N]=A[j];r[w%N]=B[j];w++;dry=0}else dry++;
    if(!k&&w-i>=full){k=1;this.port.postMessage(true)}
    if(!k)continue;if(w===i){k=0;this.port.postMessage(false);continue}
    // After six seconds without anything somebody has stopped it: then it ends.
    if(!f&&w-i<=FADE&&w-i>FADE/2&&dry<rate*6){b=this.back(i,w-i);if(b)f=this.of=w-i}
    let x=l[i%N],y=r[i%N],g=Math.min(1,k++/SOFT);
    if(f){const c=f/this.of*Math.PI/2,p=Math.sin(c),q=Math.cos(c);x=x*p+l[b%N]*q;y=y*p+r[b%N]*q;b++;f--}else g=Math.min(g,(w-i)/SOFT);
    o[0][j]=x*g;o[1][j]=y*g;i++;if(b&&!f){i=b;b=0}
   }
   this.w=w;this.i=i;this.b=b;this.f=f;this.k=k;this.dry=dry;return true;
  }
 });
}

// Where lava runs when it leaves a crater. Hollows are filled first, so that from every place a way leads down: to the sea, to lava that lies there
// already, or out of the land that one knows. A run then takes the steepest way with a little swing, lies in the bed of its valley, is narrow and thin
// where it is steep and wide where it is flat, splits where it comes out of the slope, and joins another that it meets.
export const RUNS=9; // numbers to a place of a run: x and z from the crater, height of its surface, how much that leans to its left, half its width, metres
// from the vent, seconds until the front is there, the way it goes (x, z)

// Everything in here runs in a worker and must not need anything from outside.
export function runner(){
 // n cells to a side, cell metres apart; h heights, melt how much of the ground is molten; cx, cz the crater in cells, rim its radius in metres.
 return function({n,cell,h,melt,cx,cz,rim,seed=1,many=4,wide=1}){
  const N=n*n,fill=new Float32Array(N),to=new Int32Array(N).fill(-1),end=new Uint8Array(N),done=new Uint8Array(N),SIDE=[-n-1,-n,-n+1,-1,1,n-1,n,n+1],FAR=[1.4142,1,1.4142,1,1,1.4142,1,1.4142],DX=[-1,0,1,-1,1,-1,0,1],DZ=[-1,-1,-1,0,0,1,1,1];
  let s=seed*7919|0;const luck=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296},clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
  // ---- the lowest first, from the ends upward
  const heap=new Int32Array(N+1);let size=0;
  const push=i=>{let k=++size;const f=fill[i];while(k>1){const p=k>>1;if(fill[heap[p]]<=f)break;heap[k]=heap[p];k=p}heap[k]=i};
  const pop=()=>{const top=heap[1],i=heap[size--],f=fill[i];let k=1;for(;;){let c=2*k;if(c>size)break;if(c<size&&fill[heap[c+1]]<fill[heap[c]])c++;if(fill[heap[c]]>=f)break;heap[k]=heap[c];k=c}heap[k]=i;return top};
  for(let z=0,i=0;z<n;z++)for(let x=0;x<n;x++,i++){
   const edge=x<2||z<2||x>n-3||z>n-3,r=Math.hypot(x-cx,z-cz)*cell;
   if(edge||h[i]<-3||melt[i]>.5&&r>2*rim){end[i]=edge?3:h[i]<-3?1:2;fill[i]=h[i];done[i]=1;push(i)}
  }
  while(size){
   const i=pop(),x=i%n,z=i/n|0;
   for(let k=0;k<8;k++){const u=x+DX[k],v=z+DZ[k];if(u<0||v<0||u>=n||v>=n)continue;const j=i+SIDE[k];if(done[j])continue;done[j]=1;fill[j]=Math.max(h[j],fill[i]+.02);to[j]=i;push(j)}
  }
  // ---- the ways down
  const near=new Float32Array(N),owner=new Int16Array(N).fill(-1),step=new Int32Array(N),ways=[];
  // apart: for so many steps it keeps away from those that are there already. (a, b): the way it sets out.
  function descend(i,a,b,apart,id){
   const p=[i],been=new Set(p);let into=-1,left=apart;
   while(p.length<1500){
    const x=i%n,z=i/n|0;if(end[i])break;let best=-1,top=-1e9;
    for(let k=0;k<8;k++){
     const u=x+DX[k],v=z+DZ[k];if(u<1||v<1||u>=n-1||v>=n-1)continue;const j=i+SIDE[k];if(been.has(j))continue;
     const drop=(fill[i]-fill[j])/(FAR[k]*cell);if(drop<=0&&left<=0)continue;if(drop<-.12)continue;
     const e=drop+(left>0?.22:.10)*(DX[k]*a+DZ[k]*b)/FAR[k]-(left>0?.40*near[j]*Math.min(1,left/6):0);if(e>top){top=e;best=j}
    }
    if(best<0)best=to[i];if(best<0||been.has(best))break;
    const dx=best%n-x,dz=(best/n|0)-z,l=Math.hypot(dx,dz);a=.8*a+.2*dx/l;b=.8*b+.2*dz/l;const m=Math.hypot(a,b)||1;a/=m;b/=m;
    i=best;p.push(i);been.add(i);left--;
    if(left<=0&&owner[i]>=0&&owner[i]!==id){into=owner[i];break}
   }
   return {p,into,at:into>=0?step[i]:0};
  }
  function claim(id,p){
   p.forEach((i,k)=>{if(owner[i]<0){owner[i]=id;step[i]=k}const x=i%n,z=i/n|0;for(let v=-5;v<=5;v++)for(let u=-5;u<=5;u++){const X=x+u,Z=z+v;if(X<0||Z<0||X>=n||Z>=n)continue;const q=Math.max(0,1-Math.hypot(u,v)/5.5),j=Z*n+X;if(q>near[j])near[j]=q}});
   // Whoever comes near joins, not only who hits the very cell.
   p.forEach((i,k)=>{if(k>3)for(const o of [-1,1,-n,n])if(owner[i+o]<0){owner[i+o]=id;step[i+o]=k}});
  }
  // They leave where the rim is lowest, one to a part of it, or out of the flank below.
  const parts=[];for(let k=0;k<7;k++){
   const r0=rim*(1.10+(k&1?.75*luck():0)),out=[];let low=1e9,at=-1;
   for(let a=0;a<24;a++){const w=(k+(a+.5)/24)*6.28318/7,r=r0/cell+1,x=Math.round(cx+Math.sin(w)*r),z=Math.round(cz+Math.cos(w)*r),i=z*n+x;if(i>=0&&i<N&&fill[i]<low){low=fill[i];at=i}}
   parts.push({i:at,low:low+120*luck()});
  }
  parts.sort((a,b)=>a.low-b.low);
  for(const {i} of parts.slice(0,many)){
   if(near[i]>.3)continue;const x=i%n-cx,z=(i/n|0)-cz,l=Math.hypot(x,z)||1,w=descend(i,x/l,z/l,0,ways.length);
   if(w.p.length<12)continue;claim(ways.length,w.p);ways.push({...w,from:-1,off:0,share:1});
  }
  // Where the slope lets go of them they split, here and there on the way as well.
  for(let g=0,upto=ways.length;g<2;g++,upto=ways.length)for(let id=0;id<upto;id++){
   const q=ways[id].p,cone=k=>(fill[q[Math.max(0,k-6)]]-fill[q[Math.min(q.length-1,k+6)]])/(12*cell);let next=Math.round(18+20*luck());
   for(let k=14;k<q.length-14&&ways.length<16;k++){
    const foot=cone(k)<.20&&cone(k-6)>cone(k)*1.25;if(k<next&&!foot)continue;if(k<next-26)continue;
    const a=q[Math.min(q.length-1,k+5)]%n-q[k]%n,b=(q[Math.min(q.length-1,k+5)]/n|0)-(q[k]/n|0),l=Math.hypot(a,b)||1,turn=(luck()<.5?-1:1)*(.7+.5*luck()),c=Math.cos(turn),e=Math.sin(turn),w=descend(q[k],(a*c-b*e)/l,(a*e+b*c)/l,26,ways.length);
    // Only if it finds a way of its own.
    let own=0;for(const i of w.p)if(near[i]<.35)own++;
    if(own>14&&own>.45*w.p.length){claim(ways.length,w.p);ways.push({...w,from:id,off:k,share:.62+.2*luck()});next=k+34+Math.round(40*luck())}else next=k+10;
   }
  }
  // ---- from cells to beds
  const H=(x,z)=>{const u=clamp(x,0,n-1.001),v=clamp(z,0,n-1.001),i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=j*n+i;return (h[k]*(1-a)+h[k+1]*a)*(1-b)+(h[k+n]*(1-a)+h[k+n+1]*a)*b};
  const runs=[];
  ways.forEach((w,id)=>{
   let P=w.p.map(i=>[i%n,i/n|0]);
   // A few steps on into the sea or the lava there.
   if(end[w.p[w.p.length-1]]&&w.into<0){const k=P.length,a=P[k-1],b=P[Math.max(0,k-8)],l=Math.hypot(a[0]-b[0],a[1]-b[1])||1;for(let j=1;j<4;j++)P.push([a[0]+(a[0]-b[0])/l*j,a[1]+(a[1]-b[1])/l*j])}
   // Its ends stay, the rest finds the bed: drawn straight by itself, and down from the sides.
   for(let r=0;r<26;r++){
    const Q=P.map(q=>[...q]);
    for(let i=1;i<P.length-1;i++){
     const [x,z]=P[i],a=P[i-1],b=P[i+1],tx=b[0]-a[0],tz=b[1]-a[1],l=Math.hypot(tx,tz)||1,nx=-tz/l,nz=tx/l,e=1.2,g=(H(x+nx*e,z+nz*e)-H(x-nx*e,z-nz*e))/(2*e*cell),k=r<20?clamp(-g*.9,-.30,.30):0;
     Q[i][0]=x+.30*((a[0]+b[0])/2-x)+nx*k;Q[i][1]=z+.30*((a[1]+b[1])/2-z)+nz*k;
    }
    P=Q;
   }
   // Evenly spaced, a place every forty metres.
   const E=[P[0]];let rest=1;for(let i=1;i<P.length;i++){let [x,z]=P[i-1];const [u,v]=P[i];let l=Math.hypot(u-x,v-z);while(l>=rest){const k=rest/l;x+=(u-x)*k;z+=(v-z)*k;E.push([x,z]);l=Math.hypot(u-x,v-z);rest=1}rest-=l}
   if(E.length<8)return;
   const m=E.length,out=new Float32Array(m*9),bed=E.map(([x,z])=>H(x,z)),dir=E.map((_,i)=>{const a=E[Math.max(0,i-2)],b=E[Math.min(m-1,i+2)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return [(b[0]-a[0])/l,(b[1]-a[1])/l]}),soft=(f,k)=>{for(let r=0;r<k;r++){const o=f.slice();for(let i=0;i<m;i++)f[i]=.25*o[Math.max(0,i-1)]+.5*o[i]+.25*o[Math.min(m-1,i+1)]}return f};
   const slope=soft(bed.map((_,i)=>clamp((bed[Math.max(0,i-3)]-bed[Math.min(m-1,i+3)])/((Math.min(m-1,i+3)-Math.max(0,i-3))*cell),.012,1.2)),6),tilt=soft(E.map(([x,z],i)=>{const nx=-dir[i][1],nz=dir[i][0];return clamp((H(x+nx,z+nz)-H(x-nx,z-nz))/(2*cell),-.5,.5)}),3);
   const phase=luck()*9,half=soft(slope.map((q,i)=>wide*w.share*clamp(30*Math.sqrt(.22/q),17,72)*(1+.28*Math.sin(i*.21+phase)+.16*Math.sin(i*.53+2*phase))*(end[w.p[w.p.length-1]]===1&&i>m-14?1+.05*(i-m+14):1)),5),soak=soft(bed.slice(),2);
   const parent=w.from>=0?runs.find(r=>r.id===w.from):null;let L=1e9,s0=0,T=0;
   if(parent){let b=0,d=1e9;for(let i=0;i<parent.m;i++){const e=Math.hypot(parent.at[9*i]/cell+cx-E[0][0],parent.at[9*i+1]/cell+cz-E[0][1]);if(e<d){d=e;b=i}}s0=parent.at[9*b+5];T=parent.at[9*b+6]+12;L=parent.at[9*b+2]}
   for(let i=0;i<m;i++){
    const o=9*i,thick=clamp(.62/(slope[i]+.06),1.8,6.5);L=Math.min(L-.05,soak[i]+thick);L=Math.max(L,bed[i]+.35*thick-7);
    out[o]=(E[i][0]-cx)*cell;out[o+1]=(E[i][1]-cz)*cell;out[o+2]=L;out[o+3]=tilt[i]*.7;out[o+4]=half[i];out[o+5]=s0+i*cell;out[o+6]=T;out[o+7]=dir[i][0];out[o+8]=dir[i][1];T+=cell/(38*Math.sqrt(slope[i])+2);
   }
   runs.push({id,at:out,m,from:w.from,into:w.into,end:w.into>=0?'run':['','sea','lava','edge'][end[w.p[w.p.length-1]]]||'pool',long:(m-1)*cell});
  });
  return runs;
 };
}

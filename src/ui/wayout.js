// Is there still a way out near the hole? Follows the path in numbers, with the thrust there is.
//
// A state is [r, h, p, E, L, T]: radius, latitude over the disk as a sine, radial momentum, energy, spin, momentum across the disk.
// This is asked in flight, ten times a second and each time for many paths of many steps: so there is nothing thrown away in it, and no slope is sought by trying.
import {clamp} from '../page/observatory.js';
import {kerr} from '../hole/kerr.js';

export const wayOut=(()=>{
 const SHELL=1.03,STEP=.15,MOST=150,X=new Float64Array(6),W=new Float64Array(9*MOST),flat=h=>h<-.9999?-.9999:h>.9999?.9999:h;
 const at=(r,h)=>{const {m,a}=kerr,a2=a*a,s2=Math.max(1e-4,1-h*h),S=r*r+a2*h*h,D=r*r-2*m*r+a2,A=(r*r+a2)**2-a2*D*s2;return {S,D,w:2*m*a*r/A,n2:S*D/A,g:A*s2/S}};
 // Energy of a craft that neither rises nor falls at r.
 const least=(r,h,L,T)=>{const q=at(r,h);return q.w*L+Math.sqrt(q.n2*(1+L*L/q.g+T*T/q.S))};
 // What it takes to stand still at r. Nothing does inside the still limit.
 const holds=(r,h)=>{const {m,a}=kerr,b=a*a*h*h,S=r*r+b,n=1-2*m*r/S;return n<1e-3?1e9:m*(r*r-b)/(S*S*n)*Math.sqrt((r*r-2*m*r+a*a)/S)};
 // Speed over the map, as momentum: that is what a push of so much for so long takes away.
 const fast=(r,h,E)=>{const {m,a}=kerr,n=1-2*m*r/(r*r+a*a*h*h);return Math.sqrt(Math.max(0,1-n/(E*E)))*E/Math.sqrt(Math.max(1e-6,n))};
 // How a state changes with own time under a push F along the way over the map, or against it below zero, into X. What stands there goes with d/dt, so the push
 // is u - d/dt / E made one long. What that does to the momenta can be written down, and it is what the drives do when they are asked for more speed or for less.
 // The rest is a free fall. w is the length of the momentum, the same along every possible motion, and its slopes along r and h pull at p and T.
 function slope(r,h,p,E,L,T,F){
  const {m,a}=kerr,a2=a*a,s2=Math.max(1e-6,1-h*h),s=Math.sqrt(s2),S=r*r+a2*h*h,D=r*r-2*m*r+a2,P=(r*r+a2)*E-a*L,q=P/D,v=a*E*s-L/s,w=(D*p*p+T*T+v*v-P*q)/S,N=Math.sqrt(Math.max(1e-8,1+(2*m*r/S-1)/(E*E))),k=F/N;
  X[0]=D*p/S;X[1]=-s*T/S;X[2]=k*p-((r-m)*(p*p+q*q)-2*r*E*q-w*r)/S;X[3]=F*E*N;X[4]=k*(L+2*m*a*r*s2/(S*E));X[5]=k*T-(h*v*(a*E+L/s2)+s*w*a2*h)/S;
 }
 // Does the brake still turn it? Steps a third as long move the answer by less than a hundredth of a second. force: of the drives after so much own time, last: when nothing changes any more. rate: how fast they are asked for rest.
 function stops(y,force,last,rate){
  const o=kerr.outer;let r=y[0],h=y[1],p=y[2],E=y[3],L=y[4],T=y[5],t=0;
  for(let n=0;n<200;n++){
   const g=holds(r,h),v=fast(r,h,E),F=-Math.min(force(t),rate*v+g);slope(r,h,p,E,L,T,F);
   if(X[0]>=0||v<.02)return g<force(last);
   const f=-X[0],d=Math.min(.06*r/Math.max(.05,f),.3*(r-o)/Math.max(.02,f),.06),e=d/2;slope(r+e*X[0],flat(h+e*X[1]),p+e*X[2],E+e*X[3],L+e*X[4],T+e*X[5],F);
   r+=d*X[0];h=flat(h+d*X[1]);p+=d*X[2];E+=d*X[3];L+=d*X[4];T+=d*X[5];t+=d;if(!(r>o*SHELL))return false;
  }
  return false;
 }
 // Thrust f, and f2 for the first tb of own time, straight ahead. mix: from straight out toward the way the hole turns.
 function out([r,h,p,E,L,T],f,f2,tb,mix){
  if(tb===Infinity)f=f2;
  const o=kerr.outer,dr=Math.cos(mix),df=Math.sin(mix)*(Math.sign(kerr.a)||1);let t=0,low=r;
  const pull=(r,p,E,L,T)=>{slope(r,h,p,E,L,T,0);return X[2]},rate=(r,p,E,L,T,F)=>{
   const q=at(r,h),N=Math.sqrt(q.n2),G=(E-q.w*L)/N,k=Math.sqrt(q.D/q.S),wr=k*p,wf=L/Math.sqrt(q.g),d=wr*dr+wf*df,j=F*d/(G+1),dL=Math.sqrt(q.g)*(F*df+j*wf);
   return [q.D/q.S*p,pull(r,p,E,L,T)+(F*dr+j*wr)/k,N*F*d+q.w*dL,dL,j*T];
  };
  for(let n=0;n<260;n++){
   const F=t<tb?f2:f,a=rate(r,p,E,L,T,F);
   if(n%4===0){
    // Safe once a fall without engines would no longer lead in, or once it climbs and the force can hold it.
    for(let i=1;i<9;i++)if(least(o*SHELL*(r/(o*SHELL))**(i/9),h,L,T)>E)return true;
    if(a[0]>0&&r>low*1.04){const e=1e-3*r,q=at(r,h);if((least(r+e,h,L,T)-least(r-e,h,L,T))/(2*e)*Math.sqrt(q.D/q.S/q.n2*(1+L*L/q.g))<f)return true}
   }
   const d=Math.min(.05*r,.16*(r-o)/Math.max(.02,Math.abs(a[0]))),b=rate(r+a[0]*d/2,p+a[1]*d/2,E+a[2]*d/2,L+a[3]*d/2,T+a[4]*d/2,F);
   r+=b[0]*d;p+=b[1]*d;E+=b[2]*d;L+=b[3]*d;T+=b[4]*d;t+=d;low=Math.min(low,r);
   if(!(r>o*SHELL))return false;if(r>3.2)return true;
  }
  return false;
 }
 const inward=(r,{h,L,T},E)=>{const q=at(r,h);return Math.sqrt(Math.max(0,((E-q.w*L)**2/q.n2-1-L*L/q.g-T*T/q.S)*q.S/q.D))};
 const way={n:0,every:STEP,step(x){const i=Math.floor(x),k=x-i,f=j=>k?W[9*i+j]*(1-k)+W[9*i+9+j]*k:W[9*i+j];return {t:f(0),y:[f(1),f(2),f(3),f(4),f(5),f(6)],fall:f(7),slow:f(8)}}};
 return {
  stops,out,
  // The state of a craft at r with what its fall keeps. way: 1 out, -1 in.
  state:(r,C,way=-1)=>[r,C.h,way*inward(r,C,C.E),C.E,C.L,C.T],
  // The same fall when it comes to r. Where that never comes by, the craft is taken to rest there.
  fallen(r,C){const E=Math.max(C.E,least(r,C.h,C.L,C.T));return [r,C.h,-inward(r,C,E),E,C.L,C.T]},
  // The way that lies ahead as it flies now, in steps of STEP seconds of the player: n of them, step(x) is {t, y, fall, slow}, between two of them as well, and it
  // stands until the next is asked for. most, rate: what the drives push with and how fast, go(r,h): the speed they are asked for, 0 for rest. slow: of the clock, next: how that goes on. It ends where
  // the craft climbs, at the horizon, or after so many seconds.
  ahead(y,{most,rate,go,slow,next,unit},secs){
   const o=kerr.outer;let [r,h,p,E,L,T]=y,n=0;
   // Who still stands and is asked to go in begins to fall.
   if(go&&p>-.1&&fast(r,h,E)<.12){p=-.1;const q=at(r,h);E=q.w*L+Math.sqrt(q.n2*(1+q.D/q.S*p*p+L*L/q.g+T*T/q.S))}
   const push=()=>{const K=rate*unit/slow;let f;if(go){const e=Math.sqrt(1+go(r,h)**2)-E;f=(e<0?Math.min(0,e+.08):e)*K}else f=-fast(r,h,E)*K;return f<-most?-most:f>most?most:f};
   for(let t=0;t<secs&&n<MOST;t+=STEP){
    const F=push(),i=9*n++;slope(r,h,p,E,L,T,F);W[i]=t;W[i+1]=r;W[i+2]=h;W[i+3]=p;W[i+4]=E;W[i+5]=L;W[i+6]=T;W[i+7]=-X[0];W[i+8]=slow;if(X[0]>=0||!(r>o*SHELL))break;
    // The last steps before the horizon are short: there the momentum along the way grows without end.
    for(let j=0,left=STEP*slow/unit;j<60&&left>1e-9&&r>o*SHELL;j++){
     const f=Math.abs(X[0]),d=Math.min(left,.04*r/Math.max(.05,f),.15*(r-o)/Math.max(.02,f)),e=d/2;slope(r+e*X[0],flat(h+e*X[1]),p+e*X[2],E+e*X[3],L+e*X[4],T+e*X[5],F);
     r+=d*X[0];h=flat(h+d*X[1]);p+=d*X[2];E+=d*X[3];L+=d*X[4];T+=d*X[5];left-=d;slope(r,h,p,E,L,T,F);
    }
    slow=next(slow,r,X[0],STEP);
   }
   way.n=n;return way;
  },
  // Speed against space as the hole drags it round, the only rest there is down here.
  speed(r,{h,E,L}){const q=at(r,h),G=E-q.w*L;return Math.sqrt(clamp(1-q.n2/(G*G),0,1))},
 };
})();

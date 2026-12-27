// The picture after the end of a fall.
import {along,cross3,dot3,len3,mix,unit} from '../base/maths.js';
import {clamp,PI} from '../page/observatory.js';
import {gasMean} from '../hole/abyss.js';
import {kerr} from '../hole/kerr.js';

// The last light of a fall, as the still views see it: from infinitely far, in a plane with X to the
// right and Y up in critical radii. Each ray is followed back from the picture to the craft.
export const afterglow=(()=>{
 const N=10,buf=()=>new Float64Array(N),K=[buf(),buf(),buf(),buf()],Z=buf();
 // What light straight out is late by, against flat space.
 const late=r=>{const {m,outer:o,inner:i}=kerr;return 2*m/(o-i)*(o*Math.log((r-o)/(2*m))-i*Math.log((r-i)/(2*m)))};
 // l: Mino's time along the ray. P: how high the lens stands over the disk. Azimuth and time are
 // those in which light that leaves the horizon stays finite.
 function trace(X,Y,l,P,n){
  const {m,a}=kerr,a2=a*a,sp=Math.sin(P),cp=Math.cos(P),L=X*cp,Q=Y*Y+(X*X-a2)*sp*sp,C=Q+(L-a)**2,B=X*X+Y*Y-a2*sp*sp,h=l/n,S=buf();
  S[1]=1;S[3]=cp;S[4]=sp;S[5]=X;S[6]=-Y*sp;S[7]=Y*cp;let veil=0;
  const f=(s,o)=>{
   const u=s[0],v=s[1],z=s[4],k=B+2*a2*z*z,D=1-2*m*u+a2*u*u,J=1+a*(a-L)*u*u,g=v>=0?C*u*u/(J+v):(J-v)/D;
   o[0]=v;o[1]=u*(a2-B+u*(3*m*C-2*a2*Q*u));o[2]=s[5];o[3]=s[6];o[4]=s[7];o[5]=-k*s[2];o[6]=-k*s[3];o[7]=-k*z+a2*z;o[8]=-a+a*g;o[9]=a*(L-a*(1-z*z))+(u>1e-9?(1/(u*u)+a2)*g:C/2);
  };
  for(let i=0;i<n;i++){
   f(S,K[0]);for(let q=1;q<4;q++){const w=q<3?h/2:h;for(let j=0;j<N;j++)Z[j]=S[j]+K[q-1][j]*w;f(Z,K[q])}
   const z=S[4],u=S[0];for(let j=0;j<N;j++)S[j]+=h/6*(K[0][j]+2*K[1][j]+2*K[2][j]+K[3][j]);
   if(z*S[4]<0&&u>1e-3)veil+=gasMean(1/(u+(S[0]-u)*z/(z-S[4])),0).rho; // gas on its way
  }
  const r=1/S[0],z=S[4],phi=Math.atan2(S[3],S[2])-S[8],q=Math.sqrt(Math.max(1e-12,1-z*z));
  return {r,time:S[9],L,T:S[7]/q,side:S[1]>=0?1:-1,root:Math.abs(S[1])*r*r,veil,at:[r*q*Math.cos(phi),r*q*Math.sin(phi),r*z]};
 }
 // Where the picture shows the craft in the state S, from a guess close by. turn: azimuth of the lens.
 function find(S,turn,P,g){
  const {m,a}=kerr,p=S.p,r=kerr.radius(p),h=p[2]/r,s=Math.sqrt(Math.max(1e-9,1-h*h)),phi=Math.atan2(p[1],p[0])-Math.atan2(a,r)-2*kerr.wind(r)-turn+PI/2,want=[r*s*Math.cos(phi),r*s*Math.sin(phi),r*h];
  let [X,Y,l]=g,q,M,off=9;const n=Math.max(24,Math.ceil(l*Math.sqrt(1+X*X+Y*Y)*9)),e=1e-4;
  for(let i=0;i<9;i++){
   q=trace(X,Y,l,P,n);const b=want.map((x,i)=>x-q.at[i]);off=len3(b)/r;
   M=[trace(X+e,Y,l,P,n),trace(X,Y+e,l,P,n),trace(X,Y,l+e,P,n)].map(o=>o.at.map((x,i)=>(x-q.at[i])/e));if(off<1e-5)break;
   const [A,B,C]=M,x=cross3(B,C),D=dot3(A,x),d=[dot3(b,x)/D,dot3(b,cross3(C,A))/D,dot3(b,cross3(A,B))/D],k=Math.min(1,.35/Math.max(Math.hypot(d[0],d[1])/(.3+Math.hypot(X,Y)),Math.abs(d[2])/l*1.4,1e-9));
   X+=d[0]*k;Y+=d[1]*k;l+=d[2]*k;if(!(l>0&&l<40))return null;
  }
  if(!(off<1e-3))return null;
  // shift: what is left of the frequency. light: its fourth power, over the area to which the ray has spread.
  const k=kerr.known(p,S.u),dr=dot3(slope(p),k.way),df=(p[0]*k.way[1]-p[1]*k.way[0])/Math.max(1e-9,p[0]**2+p[1]**2)+a/(r*r+a*a)*dr,dh=(k.way[2]-h*dr)/r,D=r*r-2*m*r+a*a;
  const shift=1/(k.rate-q.L*df+q.T*dh/s-dr*(2*m*r-a*q.L+q.side*q.root)/D);
  return {X,Y,l,r,shift,light:shift**4/Math.max(1e-6,Math.abs(dot3(cross3(M[0],M[1]),unit(M[2]))))*Math.exp(-2.4*q.veil),time:S.t-2*late(r)-r+q.time,own:S.own||0};
 }
 const slope=p=>[0,1,2].map(i=>{const A=[...p],B=[...p];A[i]+=1e-5;B[i]-=1e-5;return (kerr.radius(A)-kerr.radius(B))/2e-5});
 // One step of the work per call. line: where the craft was, up to just before the horizon. From there it
 // falls on evenly, and that last stretch takes for ever out here. from: radius to begin at, most: light time to follow it for.
 function* follow(line,turn,P,from,most){
  const o=kerr.outer,c=line.at(-1),k=kerr.known(c.p,c.u),R=line.map(s=>kerr.radius(s.p)),end=R.at(-1),dr=Math.min(-1e-3,dot3(slope(c.p),k.way));
  const at=r=>{
   if(r<=end){const d=(r-end)/dr;return {p:along(c.p,k.way,d),u:c.u,t:c.t+k.rate*d,own:c.own+d}}
   let i=R.length-1;while(i>0&&R[i]<r)i--;const j=Math.min(i+1,R.length-1),q=R[i]-R[j],f=q>1e-9?clamp((R[i]-r)/q,0,1):0,m=(a,b)=>a.map((v,n)=>mix(v,b[n],f));
   return {p:m(line[i].p,line[j].p),u:m(line[i].u,line[j].u),t:mix(line[i].t,line[j].t,f),own:mix(line[i].own,line[j].own,f)};
  };
  // The first image is found from far out, where light goes straight, by coming closer in the same direction.
  let top=0;for(const r of R)top=Math.max(top,r);let x=clamp(top-1e-4,o+.02,from)-o,g=null;const s=at(o+x),r0=o+x,h=clamp(s.p[2]/r0,-.999,.999),ph=Math.atan2(s.p[1],s.p[0])-Math.atan2(kerr.a,r0);
  for(let r=14;r>r0;r*=.86){
   const p=kerr.place(r,h,ph);
   if(!g){const w=Math.sqrt(1-h*h),y=ph-turn+PI/2-2*kerr.wind(r),X=r*w*Math.cos(y),b=r*w*Math.sin(y),Y=-b*Math.sin(P)+r*h*Math.cos(P),n=Math.max(.02,Math.hypot(X,Y)),l=Math.asin(Math.min(1,n/r))/n;g=[X,Y,b*Math.cos(P)+r*h*Math.sin(P)>0?l:PI/n-l]}
   const f=find({p,u:kerr.taking(p,[0,0,0]),t:0},turn,P,g);if(f)g=[f.X,f.Y,f.l];yield null;
  }
  let t0=null,step=.14,last=null;
  for(let n=0;n<420&&x>1e-13;n++){
   const f=find(at(o+x),turn,P,g);
   // Nothing found, or a jump to another of its images: back, and closer.
   if(!f||last&&Math.hypot(f.X-last.X,f.Y-last.Y)>.05+.4*step){step/=2;if(step<.0015)return;if(last)x=last.x*Math.exp(-step);else x*=Math.exp(step);yield null;continue}
   f.x=x;last=f;g=[f.X,f.Y,f.l];t0??=f.time;yield f;if(f.time-t0>most)return;step=Math.min(.14,step*1.4);x*=Math.exp(-step);
  }
 }
 return {follow,trace,find};
})();

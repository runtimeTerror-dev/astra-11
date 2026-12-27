// The hole itself: one rotating black hole for the picture, the flight, the gas
// and the tides. Nothing here draws, and nothing here knows about the page.
//
// Lengths are critical radii (UNIT metres on the map), the speed of light is 1 and
// the time unit is what light needs for one critical radius. Places are Cartesian
// Kerr-Schild coordinates in the frame of the disk: x along ASIDE, y along FRONT,
// z along POLE. The gas runs from x to y. These coordinates pass the horizon as if
// nothing were there, so there is no seam in the flight either.
//
// The mass follows from the picture. Its gas makes .0123 turns a second at 1.27
// radii when the page runs at time scale 1. Kepler then says how long light takes.
const m=1/Math.sqrt(27),clock=Math.sqrt(m)/1.27**1.5/(2*Math.PI*.0123); // 3.966 seconds
const K={m,clock,suns:m*clock/4.925490947e-6};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],mad=(a,b,t)=>[a[0]+b[0]*t,a[1]+b[1]*t,a[2]+b[2]*t];
// chi: spin over mass. Radii of the horizons, of the innermost stable orbit and of the
// orbits of light, with the gas and against it.
K.spin=chi=>{
 const x=1-chi*chi,z1=1+Math.cbrt(x)*(Math.cbrt(1+chi)+Math.cbrt(1-chi)),z2=Math.sqrt(3*chi*chi+z1*z1),R=3+z2-Math.sign(chi)*Math.sqrt((3-z1)*(3+z1+2*z2)),ring=s=>2*m*(1+Math.cos(2/3*Math.acos(-s*chi)));
 K.chi=chi;K.a=chi*m;K.outer=m*(1+Math.sqrt(x));K.inner=m*(1-Math.sqrt(x));K.isco=R*m;K.light=ring(1);K.light2=ring(-1);K.still=2*m;
 // Where the known laws end: at the inner horizon, or short of the singularity of a hole that hardly turns.
 K.end=Math.max(1.03*K.inner,.03);
 // Energy and angular momentum that the gas keeps on its way in from the last stable orbit.
 K.E=Math.sqrt(1-2/(3*R));K.L=2*m/Math.sqrt(27)*Math.sqrt(27)*(1+2*Math.sqrt(3*R-2))/Math.sqrt(27);
 return K;
};
K.spin(.9);
// The field at a place. l is the direction in which light falls in, h its strength:
// ds2 = flat + 2h (dt + l.dx)^2. weak: a hole of only part of the mass, for the way in and out.
let weak=1;
K.weak=k=>{weak=k};
const field=p=>{
 const a=K.a,z=p[2],w=dot(p,p)-a*a,r2=.5*(w+Math.sqrt(w*w+4*a*a*z*z)),r=Math.sqrt(Math.max(1e-12,r2)),n=r2+a*a;
 return {r,h:weak*m*r*r2/(r2*r2+a*a*z*z),l:[(r*p[0]+a*p[1])/n,(r*p[1]-a*p[0])/n,z/r]};
};
K.field=field;
K.radius=p=>field(p).r;
// Latitude over the disk as a sine, and the azimuth of the picture: that of a far observer.
// It differs from the angle on the map near the horizon, where the hole drags everything along.
K.wind=r=>{const d=K.outer-K.inner;return K.a/d*Math.log(Math.max(1e-9,(r-K.outer)/(r-K.inner)))};
K.polar=p=>{const {r}=field(p),phi=Math.atan2(p[1],p[0])-Math.atan2(K.a,r);return {r,h:p[2]/r,phi,far:r>K.outer?phi-K.wind(r):NaN}};
K.place=(r,h,phi)=>{const s=Math.sqrt(Math.max(0,1-h*h)),c=Math.cos(phi),k=Math.sin(phi);return [(r*c-K.a*k)*s,(r*k+K.a*c)*s,r*h]};
// Motion. u holds the covariant momentum per mass: any three numbers are a possible
// motion, inside and outside. The rest follows from it.
const known=(p,u,f=field(p))=>{
 const {h,l}=f,q=2*h,lu=dot(l,u),G=Math.sqrt(1+dot(u,u)-q/(1+q)*lu*lu),lapse=1/Math.sqrt(1+q),ut=-lapse*G+q/(1+q)*lu,s=lu-ut;
 // way: dx per own time. rate: far time (the time of the map) per own time.
 return {f,G,ut,s,rate:-ut+q*s,way:[u[0]-q*l[0]*s,u[1]-q*l[1]*s,u[2]-q*l[2]*s]};
};
K.known=known;
// From distance per own second to momentum. Only asked outside.
K.taking=(p,w)=>{
 const f=field(p),q=2*f.h,lw=dot(f.l,w),D=1-q,B=q*lw,C=dot(w,w)+q*lw*lw+1,t=D>1e-6?(B+Math.sqrt(Math.max(0,B*B+D*C)))/D:-C/(2*Math.min(-1e-6,B));
 return mad(w,f.l,q*(t+lw));
};
// Slope of h and l, for the pull of the hole.
const E=2e-5,grad=p=>[0,1,2].map(i=>{const a=[...p],b=[...p];a[i]+=E;b[i]-=E;const A=field(a),B=field(b);return {h:(A.h-B.h)/(2*E),l:[0,1,2].map(j=>(A.l[j]-B.l[j])/(2*E))}});
// push: acceleration the crew would read off, along the axes of the map as they are carried
// into the frame of the craft without a turn.
const rates=(p,u,push)=>{
 const k=known(p,u),{h,l}=k.f,g=grad(p),du=g.map(d=>k.s*(d.h*k.s+2*h*dot(d.l,u)));
 if(push){
  const v=K.seen(k,u),G=k.G,b=G*G/(G+1)*dot(v,push),a=mad(push,v,b),e=(Math.sqrt(1+2*h)-1)*dot(l,a);
  for(let i=0;i<3;i++)du[i]+=a[i]+e*l[i];
 }
 return {dp:k.way,du,dt:k.rate};
};
// Velocity against the observers who fall with the map, in their own right-angled axes.
K.seen=(k,u)=>{const {h,l}=k.f,c=(1-1/Math.sqrt(1+2*h))*dot(l,u);return [0,1,2].map(i=>(u[i]-c*l[i])/k.G)};
// One step of own time. S: {p,u,t}. Steps are cut to the size of the place and the pace.
K.go=(S,dt,push)=>{
 let left=dt,n=0;
 while(left>1e-12&&n++<400){
  const k=known(S.p,S.u),far=Math.hypot(...k.way),r=k.f.r,d=Math.min(left,Math.max(1e-6,.02*Math.max(.02,r)/Math.max(.05,far)));
  const A=rates(S.p,S.u,push),B=rates(mad(S.p,A.dp,d/2),mad(S.u,A.du,d/2),push),C=rates(mad(S.p,B.dp,d/2),mad(S.u,B.du,d/2),push),D=rates(mad(S.p,C.dp,d),mad(S.u,C.du,d),push),to=(x,q)=>[0,1,2].map(i=>x[i]+d/6*(A[q][i]+2*B[q][i]+2*C[q][i]+D[q][i]));
  const p=to(S.p,'dp'),u=to(S.u,'du');S.t=(S.t||0)+d/6*(A.dt+2*B.dt+2*C.dt+D.dt);S.p=p;S.u=u;left-=d;
  if(field(p).r<.02)break;
 }
 return S;
};
// The craft's own axes: those of the map, carried along with its motion. Four components each.
K.frame=(p,u,k=known(p,u))=>{
 const {h,l}=k.f,q=2*h,e=1-1/Math.sqrt(1+q),v=K.seen(k,u),G=k.G,n=[Math.sqrt(1+q),...l.map(x=>-q/Math.sqrt(1+q)*x)],E=[0,1,2].map(i=>[0,...[0,1,2].map(j=>(i===j?1:0)-e*l[i]*l[j])]),b=G*G/(G+1);
 const own=[0,1,2,3].map(c=>G*(n[c]+v[0]*E[0][c]+v[1]*E[1][c]+v[2]*E[2][c]));
 return {own,axes:[0,1,2].map(i=>[0,1,2,3].map(c=>G*v[i]*n[c]+E[i][c]+b*v[i]*(v[0]*E[0][c]+v[1]*E[1][c]+v[2]*E[2][c]))),v,G};
};
const lower=(f,x)=>{const s=2*f.h*(x[0]+f.l[0]*x[1]+f.l[1]*x[2]+f.l[2]*x[3]);return [-x[0]+s,x[1]+s*f.l[0],x[2]+s*f.l[1],x[3]+s*f.l[2]]};
K.lower=lower;
// What thrust, in the axes of the craft, makes its way per own time become `want` after dt.
K.thrust=(S,want,dt)=>{
 const free=K.go({p:[...S.p],u:[...S.u],t:0},dt),k=known(free.p,free.u),F=K.frame(free.p,free.u,k),d=[0,1,2].map(i=>(want[i]-k.way[i])/dt),M=[0,1,2].map(i=>F.axes.map(a=>a[i+1]));
 const c=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],[x,y,z]=[0,1,2].map(j=>M.map(r=>r[j])),D=dot(x,c(y,z));
 return Math.abs(D)<1e-9?[0,0,0]:[dot(d,c(y,z))/D,dot(d,c(z,x))/D,dot(d,c(x,y))/D];
};
// How the gas moves here: on circles down to the last stable orbit, from there inward with what
// energy and spin it had. Gives its covariant momentum, time first.
K.orbit=r=>Math.sqrt(m)/(r**1.5+K.a*Math.sqrt(m));
// slow: so much of the speed of that circle, for gas that its pressure and its field hold up.
K.flow=(p,slow=1)=>{
 const f=field(p),{r}=f,a=K.a;
 if(r>=K.isco){
  const w=slow*K.orbit(r),x=[1,-w*p[1],w*p[0],0],y=lower(f,x),n=-(x[0]*y[0]+x[1]*y[1]+x[2]*y[2]);
  return y.map(v=>v/Math.sqrt(Math.max(1e-9,n)));
 }
 // Slopes of r and of the angle, to put energy and angular momentum on the axes.
 const at=q=>{const g=field(q);return [g.r,Math.atan2(q[1],q[0])-Math.atan2(a,g.r)]},dr=[],df=[],e=1e-5;
 for(let i=0;i<3;i++){const A=[...p],B=[...p];A[i]+=e;B[i]-=e;const x=at(A),y=at(B);let d=x[1]-y[1];d-=2*Math.PI*Math.round(d/2/Math.PI);dr.push((x[0]-y[0])/(2*e));df.push(d/(2*e))}
 const q=2*f.h,l=f.l,A0=[-K.E,...df.map(x=>x*K.L)],A1=[0,...dr],up=(A,B)=>{const x=l[0]*A[1]+l[1]*A[2]+l[2]*A[3]-A[0],y=l[0]*B[1]+l[1]*B[2]+l[2]*B[3]-B[0];return -A[0]*B[0]+A[1]*B[1]+A[2]*B[2]+A[3]*B[3]-q*x*y};
 const aa=up(A1,A1),b=up(A0,A1),c=up(A0,A0)+1,D=Math.sqrt(Math.max(0,b*b-aa*c)),x=b<0?c/(D-b):-(b+D)/Math.min(-1e-9,aa); // the way in, finite at the horizon
 return A0.map((v,i)=>v+x*A1[i]);
};
// The wind on the craft: its direction and speed in the craft's axes, and the factor of time between both.
K.breeze=(S,w=K.flow(S.p),F=K.frame(S.p,S.u))=>{
 const g=-(F.own[0]*w[0]+F.own[1]*w[1]+F.own[2]*w[2]+F.own[3]*w[3]),v=F.axes.map(e=>(e[0]*w[0]+e[1]*w[1]+e[2]*w[2]+e[3]*w[3])/g);
 return {v,speed:Math.min(.999999,Math.hypot(...v)),G:Math.max(1,g)};
};
// Tides in the axes of the craft: acceleration per length, by which two points drift apart. Exact for any
// motion. A hole of this kind has one complex number, seen along a complex direction that depends on who looks.
K.tide=(S,F=K.frame(S.p,S.u))=>{
 const a=K.a,p=S.p,r=field(p).r,c=p[2]/r,s=[r,-a*c],mul=(x,y)=>[x[0]*y[0]-x[1]*y[1],x[0]*y[1]+x[1]*y[0]],inv=x=>{const n=x[0]*x[0]+x[1]*x[1];return [x[0]/n,-x[1]/n]},i1=inv(s),n=[[p[0],0],[p[1],0],[p[2],-a]].map(x=>mul(x,i1)),q=mul(mul(i1,i1),i1).map(x=>-x*m*weak);
 const V=[0,1,2].map(k=>{
  const e=F.axes[k],o=F.own;let x=0,y=0;
  for(let i=0;i<3;i++){
   const el=e[i+1]*o[0]-e[0]*o[i+1],j=(i+1)%3,l=(i+2)%3,ma=e[j+1]*o[l+1]-e[l+1]*o[j+1];
   x+=el*n[i][0]-ma*n[i][1]*K.hand;y+=el*n[i][1]+ma*n[i][0]*K.hand;
  }
  return [x,y];
 });
 return [0,1,2].map(i=>[0,1,2].map(j=>{const v=mul(V[i],V[j]),t=mul(q,[3*v[0]-(i===j?1:0),3*v[1]]);return -t[0]}));
};
K.hand=-1;
// Light. dir: where the eye looks, in the axes of the craft. Gives the constants of the ray that
// comes in from there, for an energy of one far away. seen: frequency at the eye over that far away.
K.ray=(S,dir,F=K.frame(S.p,S.u))=>{
 const f=field(S.p),k=F.own.map((o,c)=>o-dir[0]*F.axes[0][c]-dir[1]*F.axes[1][c]-dir[2]*F.axes[2][c]),y=lower(f,k),E=-y[0],p=S.p,r=f.r,h=p[2]/r,s=Math.sqrt(Math.max(1e-12,1-h*h));
 const L=(p[0]*y[2]-p[1]*y[1])/E,T=((p[0]*y[1]+p[1]*y[2])*h/s-r*s*y[3])/E,Q=T*T+h*h*(L*L/(s*s)-K.a*K.a),C=Q+(L-K.a)**2;
 // Radial momentum, falling in: finite at the horizon for light from outside.
 const u=1/r,P=1+K.a*(K.a-L)*u*u,D=1-2*m*u+(K.a*u)**2,R=Math.max(0,P*P-D*C*u*u),falls=f.l[0]*k[1]+f.l[1]*k[2]+f.l[2]*k[3];
 // The sign of dr along the ray: from the slope of r on the map.
 const e=1e-5,g=[0,1,2].map(i=>{const A=[...p],B=[...p];A[i]+=e;B[i]-=e;return (field(A).r-field(B).r)/(2*e)}),dr=g[0]*k[1]+g[1]*k[2]+g[2]*k[3];
 return {E,L,T,Q,C,seen:1/E,out:E>0?dr/Math.abs(dr||1):0,root:Math.sqrt(R),falls};
};
// What a message costs: frequency far away over that sent straight out, and when it gets there.
// Both end at the horizon.
K.signal=S=>{
 const f=field(S.p),{r}=f,a=K.a,k=known(S.p,S.u,f),h=S.p[2]/r,D=r*r-2*m*r+a*a;if(r<=K.outer)return {shift:0,late:Infinity};
 const e=1e-5,g=[0,1,2].map(i=>{const A=[...S.p],B=[...S.p];A[i]+=e;B[i]-=e;return (field(A).r-field(B).r)/(2*e)}),dr=dot(g,k.way),w2=S.p[0]**2+S.p[1]**2,df=(S.p[0]*k.way[1]-S.p[1]*k.way[0])/Math.max(1e-9,w2)+a/(r*r+a*a)*dr,s2=1-h*h;
 const c=-k.rate+(2*m*r+r*r+a*a*h*h-a*a*s2)/D*dr+a*s2*df,o=K.outer,i=K.inner,log=2*m/(o-i)*(o*Math.log((r-o)/(2*m))-i*Math.log((r-i)/(2*m)));
 return {shift:Math.max(0,-1/c),late:(S.t||0)-r-2*log};
};
// What it takes to stand still here, as an acceleration. No engine can do it inside the still limit.
K.hold=p=>{const f=field(p),q=2*f.h;if(q>=1)return Infinity;const g=grad(p).map(d=>d.h),n=dot(f.l,g);return Math.sqrt(Math.max(0,dot(g,g)-q*n*n))/(1-q)};
// Energy, spin and the third constant of a fall.
K.constants=S=>{
 const k=known(S.p,S.u),a=K.a,r=k.f.r,h=S.p[2]/r,s=Math.sqrt(Math.max(1e-12,1-h*h)),E=-k.ut,L=S.p[0]*S.u[1]-S.p[1]*S.u[0],T=(S.p[0]*S.u[0]+S.p[1]*S.u[1])*h/s-r*s*S.u[2];
 return {E,L,T,h,s,Q:T*T+h*h*(a*a*(1-E*E)+L*L/(s*s))};
};
// Where a fall without engines leads: in, out or round, how close it comes, and after how much
// own time it is through the horizon. The radial motion alone decides, so nothing is flown ahead.
K.fate=S=>{
 const {E,L,Q,T,h,s:s0}=K.constants(S),a=K.a,r0=K.radius(S.p),k=known(S.p,S.u),e=1e-5,g=[0,1,2].map(i=>{const A=[...S.p],B=[...S.p];A[i]+=e;B[i]-=e;return (field(A).r-field(B).r)/(2*e)}),way=dot(g,k.way);
 const Y=r=>{const P=E*(r*r+a*a)-a*L;return P*P-(r*r-2*m*r+a*a)*(r*r+(L-a*E)**2+Q)};
 if(r0<=K.outer)return {in:true,inside:true,after:0,least:0,way};
 // The latitude swings meanwhile, and own time runs with r2 + a2 h2.
 const e2=a*a*(1-E*E),w2=Q+L*L+e2;let x=h,vx=-s0*T;
 const swing=g=>{const o=w2-2*e2*x*x,was=x*x,n=Math.sqrt(Math.abs(o))+1e-9,A=n*Math.min(g,3),c=o>0?Math.cos(A):Math.cosh(Math.min(A,2)),z=o>0?Math.sin(A):Math.sinh(Math.min(A,2)),y=x*c+vx/n*z;vx=o>0?vx*c-x*n*z:vx*c+x*n*z;x=clamp1(y);return a*a*.5*(was+x*x)},clamp1=y=>Math.max(-1,Math.min(1,y));
 // The next radius at which the motion turns, going in or out, with the time to get there.
 const run=(from,to,n)=>{
  let t=0,last=Math.max(0,Y(from)),r=from;const q=(to/from)**(1/n);
  for(let i=0;i<n;i++){
   const s=r*q,y=Y(s),d=Math.abs(s-r);
   if(y<=0){let lo=r,hi=s;for(let j=0;j<30;j++){const c=(lo+hi)/2;Y(c)>0?lo=c:hi=c}const g=Math.abs(lo-r)*2/Math.sqrt(Math.max(1e-12,last));return {turn:lo,t:t+g*(lo*r+swing(g))}}
   const g=d*2/(Math.sqrt(last)+Math.sqrt(y)+1e-9);t+=g*(r*s+swing(g));last=y;r=s;
  }
  return {t};
 };
 let r=r0,t=0;
 if(way>0){const o=run(r*1.0001,60,160);if(!o.turn)return {out:true,after:Infinity,least:r0,way};t=o.t;r=o.turn*.9999}
 const i=run(r*.9999,K.outer,120);
 if(!i.turn)return {in:true,after:t+i.t,least:0,way};
 return {[way>0||run(i.turn*1.0001,60,160).turn?'round':'out']:true,after:Infinity,least:i.turn,way};
};export const kerr=K;

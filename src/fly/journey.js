// A journey as one flight: departure flown forward, arrival flown backward, one even bend between them, a jump on long ways, and
// the lens that goes with it from one still view to the other. No page and no card in here: numbers in, functions of time out.
// Axes that do not turn: metres from the middle of the planet, seconds, radians.
//  plan(start,place,world) -> trip       planning(...) the same in slices
//   start {P,V,N,U,w,lens,fit}  position, velocity, nose, up, turning (rad/s, optional); lens {P,axes:[right,up,ahead],fov,shift,held}; fit {push,wings,lean}:
//         what is left of its thrust and of its wings, 0 to 1, and how far it hangs over to the right, radians
//   place {P,N,U,lens}      where the craft comes to rest, and the lens of the still view. With `speed` it is let go there in slow flight, m/s, along
//         its nose. Without a lens the one behind the craft stays
//   world {R,hole,unit,pole,rig,lean(height),ground(P),gas(P)}  radius of the planet; middle, map unit and axis of the hole; how far
//         the lens hangs back and over; how far "up" is the axis there, 0..1; height of the rock under P; density of the disk's gas.
//         worldOf makes one from numbers and maps of heights
//  trip  {time,kind,marks,at(t),view(t),leave(t),phase(t)}
//   at(t)    {P,V,N,U,speed,phase,work,burn,brake,charge,warp,arrive,load}
//   view(t)  {P,axes,fov,shift,hold,of}   hold 0..1: how much of a still view's frame has hold of the lens; of: 'start' or 'place'
//   leave(t) {P,V,N,U,w,lens,wait,coast}  what the player gets who takes over now
// All of it is one function, because its text also runs in a worker: a plan takes a tenth of a second, a bad one two.
// How it was measured and why it is as it is: aaa/audit/trips.md.
export function journeys(){
const {PI,sin,cos,abs,min,max,sqrt,exp,log,hypot,atan2,tan,atan,asin,acos,round,floor}=Math,RAD=PI/180;
const clamp=(x,a,b)=>max(a,min(b,x)),mix=(a,b,t)=>a+(b-a)*t;
const S5=x=>x<=0?0:x>=1?1:x*x*x*(10-x*(15-6*x)),span=(a,b,x)=>S5((x-a)/(b-a));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>sqrt(dot(a,a)),mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>mul(a,1/(len(a)||1)),angle=(a,b)=>atan2(len(cross(a,b)),dot(a,b));
const spin=(v,k,a)=>{const c=cos(a),s=sin(a),w=cross(k,v),d=dot(k,v)*(1-c);return [v[0]*c+w[0]*s+k[0]*d,v[1]*c+w[1]*s+k[1]*d,v[2]*c+w[2]*s+k[2]*d]};
const turnBy=(v,r)=>{const a=len(r);return a<1e-12?v:spin(v,mul(r,1/a),a)};
const off=(v,n)=>add(v,n,-dot(v,n)); // the part of v across n
const slerp=(a,b,t)=>{if(t<=0)return a;if(t>=1)return b;const o=angle(a,b);if(o<1e-9)return a;const s=sin(o),p=sin((1-t)*o)/s,q=sin(t*o)/s;return unit([a[0]*p+b[0]*q,a[1]*p+b[1]*q,a[2]*p+b[2]*q])};
const H=1/60;

// What a journey may do. Hand flight in the page: path 40 to 52 degrees a second, wings 100, lens 40 to 50 (measured). Stay below.
const FULL={
 turn:30*RAD,least:2.4,      // peak rate of the path's direction, and the shortest time a whole turn takes
 calm:[.72,.22],             // how much a turn holds back the growth of speed: near the ground, in space
 spin:57*RAD,look:43*RAD,feel:[26,95],weight:14,lean:70*RAD, // peak rate of nose and wings, and of the lens; speed that banks a turn, slow and fast; the page's own weight, m/s²; the most it banks
 grow:[.95,1.2],ebb:[.88,1.15], // speed grows and falls by e in 1/this seconds: near the ground, in space, where nothing goes by that would show it
 push:[12,30],pull:[7,10],   // first and last acceleration, m/s²: near the ground, in space
 drag:.24,                   // what free flight in the air loses a second: a goal with a speed is handed over like that
 flow:[3.2,2.2],near:40,     // speed over ground, out and in: per metre of height and second, and the metres it starts from
 steep:[25*RAD,24*RAD],high:[20e3,30e3], // how steeply it leaves the ground for a jump and comes back from one, and the height of the jump and the drop
 leap:3e5,                   // from this distance on a journey goes through a jump
 jump:.9,drop:.8,            // the change of speed at both ends of it, seconds
 top:45e3,clear:2.6,         // height for the way round the planet; how close to the hole, map units
 rise:2.2,sink:2.6,lift:6,   // off the ground and down to it: seconds, metres
 pace:1,late:1,              // what a damaged craft makes of all speeds, and of the time the drives need for a jump
 see:[13*RAD,16*RAD,21*RAD], // how far from the middle of the picture the planet's edge and the hole may stand, and the edge above it when it goes down steeply
};
// The rules for the craft that is flown now. One that has lost something does everything more slowly: it gains speed as its engines push, climbs less steeply,
// and turns as widely as what is left of its wings asks for.
let RULE=FULL;
function able(f){
 if(!f||min(f.push,f.wings)>.97)return FULL;const F=FULL,p=clamp(f.push,.2,1),g=mix(.4,1,clamp(f.wings,0,1))*mix(.72,1,p),k=(a,x)=>a.map(v=>v*x);
 return {...F,turn:F.turn*g,least:F.least/g,spin:F.spin*mix(.55,1,g),lean:F.lean*mix(.5,1,g),push:k(F.push,p),pull:k(F.pull,mix(.6,1,p)),grow:k(F.grow,p**.7),ebb:k(F.ebb,mix(.7,1,p)),steep:k(F.steep,mix(.5,1,p)),pace:mix(.3,1,p),late:1+1.3*(1-p)};
}
const sail=D=>RULE.late*clamp(2+1.1*log(D/5e5),2,8),gather=D=>RULE.late*clamp(2.5+.3*log(D/5e5),2.5,4),before=D=>clamp(D/35,15e3,45e3);

// A net of directions, and for each of them those within half a radian with the square of the way there.
let NET=null;const net=()=>{if(NET)return NET;const D=[],near=[],n=360;for(let i=0;i<n;i++){const z=1-(2*i+1)/n,r=sqrt(1-z*z),a=i*2.3999632;D.push([r*cos(a),r*sin(a),z])}for(const a of D){const l=[];D.forEach((b,k)=>{const c=dot(a,b);if(c>.8776){const w=acos(min(1,c));l.push(k,w*w)}});near.push(l)}return NET={D,near}};

// ---- Directions -------------------------------------------------------------------------------------------------
function upward(P,k,pole){const u=unit(P);if(k<=0)return u;return slerp(u,pole,k)}
const level=(up,d)=>{const f=off(d,up),l=len(f);return l>1e-6?mul(f,1/l):null};
const heading=(up,ref,d)=>{const f=level(up,d);return f?atan2(dot(cross(up,ref),f),dot(ref,f)):0}; // to the right of ref
const climb=(up,d)=>asin(clamp(dot(up,d),-1,1));
const toward=(up,ref,yaw,c)=>add(mul(add(mul(ref,cos(yaw)),cross(up,ref),sin(yaw)),cos(c)),up,sin(c));

// ---- The two ends: a state that turns into a direction while its speed grows ----------------------------------------
// c {P,d0,dm,d1,v0,wait,hold}: motion from d0 by way of dm into d1. Each turn starts and ends without a jolt.
function bends(c,w=RULE.turn){
 const R=RULE,dur=x=>max(R.least*min(1,.3+x/.5),1.875*x/w);
 let A=c.dm?dur(angle(c.d0,c.dm)):0,B=dur(angle(c.dm||c.d0,c.d1));c.a0=c.wait||0;if(c.dm){c.o=angle(c.d0,c.dm);c.so=sin(c.o)}
 for(let n=0;n<4;n++){
  c.a1=c.a0+A;c.b0=c.dm?c.a0+.5*A+(c.hold||0):c.a0+(c.hold||0);c.b1=c.b0+B;if(!c.dm)break;
  // Where both turns run at once the sum may be too fast. Then everything takes a little longer.
  let m=0,x,y,z;const N=30,h=(c.b1-c.a0)/N;
  for(let i=0;i<=N;i++){course(c,c.a0+i*h);if(i){const k=1-(x*D[0]+y*D[1]+z*D[2]);m=max(m,sqrt(2*max(0,k))/h)}x=D[0];y=D[1];z=D[2]}
  if(m<=w*1.01)break;A*=m/w;B*=m/w;
 }
 return c;
}
// The direction at time t. Written into D, because it is asked a hundred thousand times.
const D=new Float64Array(3);
function course(c,t){
 const E=c.d1,k2=span(c.b0,c.b1,t);let x=c.d0[0],y=c.d0[1],z=c.d0[2];
 if(k2>=1){D[0]=E[0];D[1]=E[1];D[2]=E[2];return}
 if(c.dm){const k=span(c.a0,c.a1,t),M=c.dm;if(k>=1||c.so<1e-9){if(k>=1){x=M[0];y=M[1];z=M[2]}}else if(k>0){const p=sin((1-k)*c.o)/c.so,q=sin(k*c.o)/c.so;x=x*p+M[0]*q;y=y*p+M[1]*q;z=z*p+M[2]*q}}
 if(k2>0){const a=y*E[2]-z*E[1],b=z*E[0]-x*E[2],d=x*E[1]-y*E[0],s=sqrt(a*a+b*b+d*d),o=atan2(s,x*E[0]+y*E[1]+z*E[2]);if(s>1e-9){const p=sin((1-k2)*o)/s,q=sin(k2*o)/s;x=x*p+E[0]*q;y=y*p+E[1]*q;z=z*p+E[2]*q;const l=1/sqrt(x*x+y*y+z*z);x*=l;y*=l;z*=l}}
 D[0]=x;D[1]=y;D[2]=z;
}
const courseAt=(c,t)=>{course(c,t);return [D[0],D[1],D[2]]};
// Flies it with steps of h until the turns are done. law {a,k,cap,ramp,calm,flow,drag}. drag: at first it slows down as a craft does that is only let go.
function fly(c,law,W,h=H){
 const R=RULE,N=Math.ceil(c.b1/h)+1,out={h,t:new Float64Array(N+1),P:new Array(N+1),v:new Float64Array(N+1),s:new Float64Array(N+1),end:N},soft=1-(1-.06)**(h/H);let [px,py,pz]=c.P,v=c.v0||0,s=0,g=null,x0=2,y0=0,z0=0;
 for(let n=0;;n++){
  const t=n*h,P=[px,py,pz];out.t[n]=t;out.P[n]=P;out.v[n]=v;out.s[n]=s;if(n>=N)break;
  course(c,t+h/2);const x1=D[0],y1=D[1],z1=D[2],y=sqrt(px*px+py*py+pz*pz)-W.R,rate=x0<2?min(1,sqrt(2*max(0,1-(x0*x1+y0*y1+z0*z1)))/h/R.turn):0;x0=x1;y0=y1;z0=z1;let lim=law.cap;
  if(y<2e5){const now=y<15e3?max(0,W.ground(P)):0;g=g===null?now:g+(now-g)*soft;const l=law.flow*(max(0,y-g)+R.near);lim=1/sqrt(1/lim/lim+1/l/l)}
  const r=S5((t+h/2)/law.ramp),x=(v/lim)**3,k=law.k*(1-law.calm*rate),a=x<1?r*(law.a+k*v)*(1-x):-r*law.k*v*min(1,x-1),w=max(0,v+(law.drag?a+(1-r)*law.drag*v:a)*h),q=(v+w)/2*h;
  px+=x1*q;py+=y1*q;pz+=z1*q;s+=q;v=w;
 }
 out.a=N>1?(out.v[N]-out.v[N-1])/h:law.a;return out;
}

// ---- Between them: a line, or an even bend round what stands in the way ---------------------------------------------
// Its direction swings by b radians in all, slowly at both ends.
const bow=(()=>{const kept=new Map(),N=256;return b=>{
 b=max(0,b);const key=b.toFixed(12);let q=kept.get(key);if(q)return q;
 const X=new Float64Array(N+1),Y=new Float64Array(N+1),A=new Float64Array(N+1),th=u=>b*(.5-u+sin(2*PI*u)/(2*PI));
 for(let i=0;i<=N;i++)A[i]=th(i/N);
 for(let i=0;i<N;i++){const h=1/N,a=A[i],m=th((i+.5)/N),e=A[i+1];X[i+1]=X[i]+h/6*(cos(a)+4*cos(m)+cos(e));Y[i+1]=Y[i]+h/6*(sin(a)+4*sin(m)+sin(e))}
 if(kept.size>400)kept.clear();q={N,X,Y,A,th,c:X[N]};kept.set(key,q);return q}})();
function bridge(A,B,n,b){
 const d=add(B,A,-1),l=len(d),e=mul(d,1/l);n=unit(off(n,e));const q=bow(b),L=l/q.c;
 return {A,B,e,n,b,L,first:add(mul(e,cos(b/2)),n,sin(b/2)),last:add(mul(e,cos(b/2)),n,-sin(b/2)),
  at(u){u=clamp(u,0,1);const i=min(q.N-1,floor(u*q.N)),f=u*q.N-i,h=1/q.N,f2=f*f,f3=f2*f,a=2*f3-3*f2+1,c=f3-2*f2+f,g=-2*f3+3*f2,k=f3-f2;
   const x=a*q.X[i]+c*h*cos(q.A[i])+g*q.X[i+1]+k*h*cos(q.A[i+1]),y=a*q.Y[i]+c*h*sin(q.A[i])+g*q.Y[i+1]+k*h*sin(q.A[i+1]);return add(add(A,e,x*L),n,y*L)},
  way(u){const a=q.th(clamp(u,0,1));return add(mul(e,cos(a)),n,sin(a))}};
}
// How much planet, rock, hole and gas stand in the way of a bridge. 0: free. Close to its ends it may be as low as they are.
function blocked(m,W,most=1e9){
 const {A,B,L}=m,y0=len(A)-W.R,y1=len(B)-W.R,r0=len(add(A,W.hole,-1))/W.unit,r1=len(add(B,W.hole,-1))/W.unit,top=min(RULE.top,.17*L),least=.02+max(W.gas(A),W.gas(B));let sum=0;
 for(let i=1;i<72;i++){
  const w=i/72,z=w<.5?.5*(2*w)**3:1-.5*(2-2*w)**3,P=m.at(z),a=len(add(P,A,-1)),b=len(add(P,B,-1)),y=len(P)-W.R,need=min(top,.93*y0+.2*a,.93*y1+.2*b);
  if(y<need)sum+=(need-y)/max(top,1);
  if(y<12e3&&L<4e5){const g=W.ground(P)+min(120,.3*a,.3*b);if(y<g)sum+=(g-y)/300}
  const r=len(add(P,W.hole,-1))/W.unit,far=min(RULE.clear,.98*r0+.25*a/W.unit,.98*r1+.25*b/W.unit);if(r<far)sum+=2*(far-r);
  if(r<5.4){const g=W.gas(P);if(g>least)sum+=1+2*(g-least)}
  if(sum>most)return sum;
 }
 return sum;
}
const BOWS=[.1,.2,.32,.46,.62,.8,1,1.25,1.5,1.8,2.1,2.5,2.9,3.3,3.8];
// tilt {up0,s0,up1,s1}: sines of how steeply it has to leave A and to reach B. aim {d0,d1,sail}: with a jump the bend costs nothing while the jump lasts
// anyway, so it takes over what it can of the turns at both ends, and the goal lies ahead when the craft drops out.
// rims: how steeply it has to rise from A and to come down to B over the mountains there, see rimOf.
function* around(A,B,W,up,tilt,aim,[rim0,rim1]=[]){
 const w0=RULE.turn,flat=m=>(tilt?1.5*max(0,tilt.s0-dot(m.first,tilt.up0))+1.5*max(0,tilt.s1+dot(m.last,tilt.up1)):0)+(rim0?1.5*rim0(mul(m.first,-1)):0)+(rim1?1.5*rim1(m.last):0),wrong=(m,most)=>{const f=flat(m);return most!==undefined&&f>most?f:f+blocked(m,W,most===undefined?1e9:most-f)};
 const straight=bridge(A,B,up,0),e=straight.e,x=unit(off(abs(dot(up,e))<.95?up:cross(e,[.3,.5,.8]),e)),y=cross(e,x),beside=i=>{const a=2*PI*i/20;return add(mul(x,cos(a)),y,sin(a))};let best=null,cost;
 if(aim){
  const price=m=>.3*(max(0,2.05*m.b/w0-aim.sail)+1.7*(.6*angle(aim.d0,m.first)+angle(m.last,aim.d1))/w0)+.06*m.b,all=[{m:straight,c:price(straight)}];cost=1e9;
  for(let i=0;i<20;i++){const n=beside(i);for(const b of BOWS){const m=bridge(A,B,n,b);all.push({m,c:price(m)})}}
  all.sort((p,q)=>p.c-q.c);for(const {m,c} of all){if(c>=cost)break;yield 1;const k=c+8*wrong(m,(cost-c)/8);if(k<cost){cost=k;best=m}}
  return best;
 }
 const b0=wrong(straight);if(b0<=0)return straight;cost=b0*8;
 for(let i=0;i<20;i++){yield 10;const n=beside(i),k=.12*(1-cos(2*PI*i/20));
  for(const b of BOWS){const c0=b+k;if(c0>=cost)break;const m=bridge(A,B,n,b),q=wrong(m,(cost-c0)/8),c=c0+8*q;if(c<cost){cost=c;best=m}if(q<=0)break}}
 if(!best)return straight;
 let lo=0,hi=best.b;if(wrong(best)<=0)for(let i=0;i<8;i++){const b=(lo+hi)/2,m=bridge(A,B,best.n,b);if(wrong(m,0)<=0){hi=b;best=m}else lo=b}
 return best;
}

// The land around P stands so and so high. What a direction of flight lacks in steepness to come down over it, as a sine: 0 if it clears it.
function rimOf(P,up,W){
 const f=level(up,[.3,.4,.5]),N=72,S=[];
 for(let k=0;k<N;k++){const e=toward(up,f,2*PI*k/N,0);let s=-1;for(let d=60;d<2e4;d*=1.07){const q=add(P,e,d),x=W.ground(q)+min(110,.3*d)-(len(q)-W.R);s=max(s,x/hypot(x,d))}S.push(s)}
 return d=>{const k=heading(up,f,mul(d,-1))/(2*PI)*N+N,i=floor(k);return max(0,max(S[i%N],S[(i+1)%N])+dot(d,up))};
}

// ---- The whole line -----------------------------------------------------------------------------------------------
// Ways out of a state, best first. The rock around it, the time they take and a view that stays level decide.
function* ways(base,d1,up,law,W,low,want){
 const f=level(up,base.d0)||level(up,d1)||level(up,[.3,.4,.5]),y1=heading(up,f,d1),c0=climb(up,base.d0),c1=climb(up,d1),all=[],h=1/15;
 const turn=angle(base.d0,d1),y0=len(base.P)-W.R,over=y0<15e3?y0-max(0,W.ground(base.P)):1e9;
 const put=(c,extra)=>{bends(c);let peak=0;for(let i=0;i<=12;i++)peak=max(peak,abs(climb(up,courseAt(c,c.b1*i/12))));c.cost=c.b1+9*max(0,peak-1.05)+(low?3.5*max(0,peak-.5):0)+(extra||0);c.bad=0;all.push(c)};
 if(turn<2.0)put({...base,d1});
 for(const side of [1,-1]){let y=y1;while(y*side<0)y+=2*PI*side;if(y*side>1.45*PI&&turn>.5||abs(y)>1.75*PI)continue;
  const m=clamp((c0+c1)/2,-.5,.5),rises=low?[.3,.5,.75,1.05]:turn>1.2?[m,m+.4*(c1>=c0?1:-1)]:[];
  for(const c of rises)for(const part of low?[.15,.5]:[.5])for(const wait of low?[0,1.6]:[0])for(const hold of low?[0,1.6]:[0])put({...base,dm:toward(up,f,y*part,c),d1,wait:(base.wait||0)+wait,hold},.4*wait)}
 all.sort((a,b)=>a.cost-b.cost);if(!(y0<2e4||c1<-.2))return all;
 // The rock only adds to the cost. So the ways are flown in the order of their cost, until no later one can win.
 const done=[];
 for(const c of all){
  if(done.length>want&&c.cost>=done[want].cost)break;yield 10;
  const q=fly(c,law,W,h);let bad=0;
  for(let i=1;i<=q.end;i++){const P=q.P[i],y=len(P)-W.R;if(y>9e3)continue;
   const s=q.s[i],need=min(45,.7*over+(law.drag?.02:.09)*s,.5*s+2);let g=W.ground(P);if(s>25&&y-g<need+400){const w=unit(cross(up,courseAt(c,q.t[i]))),r=min(40,12+.02*s);for(const k of [-1,1])g=max(g,W.ground(add(P,w,k*r)))}
   if(y-g<need)bad+=.3*min(4,(need-(y-g))/max(6,need))}
  c.bad=bad;c.cost+=7*bad;done.push(c);done.sort((a,b)=>a.cost-b.cost);
 }
 return done;
}
// Joins departure and arrival. Both are flown, not drawn, so each depends on where the other one lies.
function* join(W,cap,o,pickA,pickB){
 const R=RULE,g0=o.ground0?0:1,g1=o.ground1?0:1,lawA={a:R.push[g0],k:R.grow[g0],cap:max(cap[0],1.02*min(o.v0,4*cap[0])),ramp:o.v0>30?1.6:1.8,calm:R.calm[g0],flow:R.flow[0]},lawB={a:R.pull[g1],k:R.ebb[g1],cap:cap[1],ramp:2.6,calm:R.calm[g1],flow:R.flow[1],drag:o.v1?R.drag:0};
 const a={P:o.P0,d0:o.d0,v0:o.v0},b={P:o.P1,d0:mul(o.d1,-1),v0:o.v1,wait:o.ground1?.9:.7};
 const form=(c,base,d1)=>bends({...base,d1,dm:c.dm,wait:c.wait,hold:c.hold});
 let A=a.P,B=b.P,m=yield* around(A,B,W,o.up0,o.tilt,o.aim,o.rims),F,G,sA,sB,h=1/15,fine=0,err=1,x0=null,f0=null,n=0;
 for(;n<60;n++){
  if(n===0||n===2||n===5){const wa=yield* ways(a,m.first,o.up0,lawA,W,o.ground0,pickA),wb=yield* ways(b,mul(m.last,-1),o.up1,lawB,W,o.ground1,pickB);if(!wa.length||!wb.length)return null;sA=wa[min(pickA,wa.length-1)];sB=wb[min(pickB,wb.length-1)];x0=null}
  F=form(sA,a,m.first);G=form(sB,b,mul(m.last,-1));F.q=fly(F,lawA,W,h);G.q=fly(G,lawB,W,h);yield 15;
  const A1=F.q.P[F.q.end],B1=G.q.P[G.q.end],l=len(add(B1,A1,-1)),f=[...add(A1,A,-1),...add(B1,B,-1)],x=[...A,...B];err=(hypot(f[0],f[1],f[2])+hypot(f[3],f[4],f[5]))/l;
  if(h===H&&err<4e-7&&++fine>0)break;
  // The next guess is where the last two say that nothing would move any more. Early on, and after every change of the way, simply what came out.
  let k=0;if(x0&&n>1){let p=0,q=0;for(let i=0;i<6;i++){const e=f[i]-f0[i];p+=f[i]*e;q+=e*e}k=q>0?clamp(p/q,-2,.8):0}
  const next=x.map((v,i)=>k?v+f[i]-k*(v+f[i]-x0[i]-f0[i]):v+f[i]);x0=x;f0=f;A=next.slice(0,3);B=next.slice(3);
  if(n===0||n===2||n===5||n===8){m=yield* around(A,B,W,o.up0,o.tilt,o.aim,o.rims);x0=null}else m=bridge(A,B,m.n,m.b);
  if(h>H&&n>8&&(err<1e-4||n>30)){h=H;x0=null}
 }
 if(!(err<1e-6))return null;
 m=bridge(F.q.P[F.q.end],G.q.P[G.q.end],m.n,m.b);
 return {F,G,m,o,lawA,lawB,bad:sA.bad+sB.bad,block:blocked(m,W),steps:n};
}

// ---- Time --------------------------------------------------------------------------------------------------------
const find=(a,x)=>{let lo=0,hi=a.length-1;while(hi-lo>1){const m=(lo+hi)>>1;if(a[m]<=x)lo=m;else hi=m}return lo};
const pick=(a,i)=>{const k=clamp(floor(i),0,a.length-2),f=i-k;return a[k]+(a[k+1]-a[k])*f};
// Between two frames the speed changes evenly. Way after i frames, and frames after a way.
const way=(q,i)=>{const k=clamp(floor(i),0,q.S.length-2),f=i-k;return q.S[k]+(q.V[k]+(q.V[k+1]-q.V[k])*f/2)*f*H},frames=(q,s)=>{const k=find(q.S,s),l=max(0,s-q.S[k])/H,v=q.V[k],g=q.V[k+1]-v,r=sqrt(max(0,v*v+2*g*l));return k+min(1,v+r>0?2*l/(v+r):0)};
// Without a jump: both ends carry their law of speed on beyond their turns. The slower of the two counts, with a round top where they meet.
function extend(q,law,dist,W,up){
 let v=q.v[q.end],s=q.s[q.end];const y=len(q.P[q.end])-W.R,S=[...q.s],V=[...q.v],s0=s;
 const thrust=()=>{const lim=y<2e5?1/hypot(1/law.cap,1/hypot(.4*law.cap,law.flow*(y+up*(s-s0)))):law.cap,x=(v/lim)**3;return x<1?(law.a+law.k*v)*(1-x):-law.k*v*min(1,x-1)},rest=q.a-thrust();
 for(let n=0;n<30000&&s<dist*1.02+10;n++){const w=max(1,v+(thrust()+rest*(1-S5((n+.5)*H/.9)))*H);s+=(v+w)/2*H;v=w;S.push(s);V.push(v)}
 return {S,V};
}
function pass(j,W){
 const {F,G,m}=j,a=F.q.s[F.q.end],b=G.q.s[G.q.end],S=a+m.L+b,U=extend(F.q,j.lawA,S,W,.25),D=extend(G.q,j.lawB,S,W,.25),n=3,up=[];let i=0,s=0,k=null;
 // Where one of them does not reach over the whole way there would be a gap, and the craft would be thrown across it.
 if(U.S[U.S.length-1]<S||D.S[D.S.length-1]<S)return null;
 const part=(x,y)=>(1+(x/max(1e-6,y))**n)**(-1/n),out=i=>part(pick(U.V,i),pick(D.V,frames(D,S-way(U,i)))),back=k=>part(pick(D.V,k),pick(U.V,frames(U,S-way(D,k))));
 for(let c=0;c<6000;c++){up.push(s);const di=frames(D,S-s);if(pick(U.V,i)>=pick(D.V,di)&&c>30){k=di;break}i+=out(i+out(i)/2);s=way(U,i)}
 if(k===null)return null;
 const left=[];for(let c=0;c<6000&&k>1e-3;c++){k-=back(max(0,k-back(k)/2));if(k<=0)break;left.push(k)}
 if(k>1e-3)return null;
 // Who arrives under way has to be there at the end of a frame, not within one: what is left of the last one is made up for along the whole arrival.
 const r=j.o.v1&&left.length?left.at(-1):0;left.forEach((k,i)=>up.push(S-way(D,k-r*S5((i+1)/left.length))));
 if(!r)up.push(S);return {s:up,S,a,b};
}
// With a jump: departure, charge at even speed, jump, sail, drop, arrival.
function warp(j,D,W){
 const R=RULE,{F,G,m}=j,a=F.q.s[F.q.end],b=G.q.s[G.q.end],S=a+m.L+b,n0=round(R.jump/H),n1=round(R.drop/H),N=round(max(sail(D),2.05*m.b/R.turn)/H);
 // On from the end of the turn until the craft is fast and high enough, and for as long as the drives have to gather. Over the last 1.3 s the
 // thrust fades: the breath before the jump.
 const carry=(q,law,least,high,at)=>{
  const height0=len(at(0))-W.R,hush=round((law.k>1?1.7:1.3)/H),thrust=(v,y)=>{const lim=y<2e5?1/hypot(1/law.cap,1/(law.flow*(max(0,y)+R.near))):law.cap,x=(v/lim)**3;return x<1?(law.a+law.k*v)*(1-x):-law.k*v*min(1,x-1)},rest=q.a-thrust(q.v[q.end],height0),go=(v,y,f,n)=>max(1,v+f*(thrust(v,y)+rest*(1-S5((n+.5)*H/.9)))*H),height=s=>len(at(s))-W.R;
  let time=0;for(let v=q.v[q.end],s=0;time<1500;time++){const y=height(s);if(time*H>=max(least,hush*H+.05)&&(v>.72*law.cap||time>600)&&y>=high)break;v=go(v,y,1,time);s+=v*H}
  const s=[q.s[q.end]];let v=q.v[q.end];for(let n=0;n<time;n++){const w=go(v,height(s[n]-s[0]),1-S5((n-time+hush)/hush),n);s.push(s[n]+(v+w)/2*H);v=w}return [s,v]};
 const early=min(.42*(F.b1-F.a0),1.6),[pre,v0]=carry(F.q,j.lawA,max(1,gather(D)-early),min(R.high[0],len(m.A)-W.R+1e4),s=>m.at(s/m.L)),[post,v1]=carry(G.q,j.lawB,.8,min(R.high[1],len(m.B)-W.R+1e4),s=>m.at(1-s/m.L));
 const steps=V=>{const u=[],d=[];for(let n=0;n<n0;n++)u.push(v0*(V/v0)**S5((n+.5)/n0)*H);for(let n=0;n<n1;n++)d.push(v1*(V/v1)**S5((n+.5)/n1)*H);return [u,d]},sum=x=>x.reduce((p,q)=>p+q,0);
 const left=S-pre.at(-1)-post.at(-1);if(left<=0)return null;
 let lo=max(v0,v1),hi=3*left/N/H+lo;const need=V=>{const [u,d]=steps(V);return sum(u)+sum(d)+V*N*H};if(need(lo)>left)return null;
 for(let i=0;i<70;i++){const V=(lo+hi)/2;if(need(V)<left)lo=V;else hi=V}
 const V=(lo+hi)/2,[u,d]=steps(V),s=[...F.q.s.slice(0,F.q.end),...pre],T={go:(s.length-1)*H};T.charge=T.go-gather(D);
 for(const x of u)s.push(s.at(-1)+x);T.sail=(s.length-1)*H;for(let n=0;n<N;n++)s.push(s.at(-1)+V*H);T.drop=(s.length-1)*H;
 const back=[post.at(-1)];for(const x of d)back.push(back.at(-1)+x);for(let i=back.length-2;i>=0;i--)s.push(S-back[i]);T.out=(s.length-1)*H;
 for(let i=post.length-2;i>=0;i--)s.push(S-post[i]);for(let i=G.q.end-1;i>=0;i--)s.push(S-G.q.s[i]);
 return {s,S,a,b,V,v0,v1,T};
}
// Position and direction after s metres.
function spot(j,s,S){
 const {F,G,m}=j,a=F.q.s[F.q.end],b=G.q.s[G.q.end];
 const on=(c,s)=>{const q=c.q,k=min(q.end-1,find(q.s,s)),l=q.s[k+1]-q.s[k],v0=q.v[k]*H,v1=q.v[k+1]*H;let f=l>0?(s-q.s[k])/l:0;
  for(let n=0;n<3&&l>0;n++){const e=2*l/(v0+v1||1),g=((v1-v0)/2*f+v0)*f*e-(s-q.s[k]),d=((v1-v0)*f+v0)*e;if(d>1e-12)f=clamp(f-g/d,0,1)}
  const t=q.t[k]+f*H,p=q.P[k],r=q.P[k+1],d0=courseAt(c,q.t[k]),d1=courseAt(c,q.t[k+1]),f2=f*f,f3=f2*f,A=2*f3-3*f2+1,B=f3-2*f2+f,C=-2*f3+3*f2,E=f3-f2;
  return [[0,1,2].map(x=>A*p[x]+B*v0*d0[x]+C*r[x]+E*v1*d1[x]),courseAt(c,t)]};
 if(s<a)return on(F,s);if(s>S-b){const q=on(G,S-s);return [q[0],mul(q[1],-1)]}
 const u=(s-a)/m.L;return [m.at(u),m.way(u)];
}

// ---- Smoothing over time, the same before and after, so that nothing lags ------------------------------------------------
function even(a,sec,shift=0){
 const n=max(1,round(sec/H)),w=[],k=round(shift/H),N=a.length,v=Array.isArray(a[0]);let q=0;for(let i=-n;i<=n;i++){const x=.5+.5*cos(PI*i/(n+1));w.push(x);q+=x}
 const at=i=>a[i<0?0:i>=N?N-1:i],out=new Array(N);
 for(let i=0;i<N;i++){if(v){let x=0,y=0,z=0;for(let j=-n;j<=n;j++){const p=at(i+j+k),f=w[j+n];x+=f*p[0];y+=f*p[1];z+=f*p[2]}out[i]=[x/q,y/q,z/q]}else{let x=0;for(let j=-n;j<=n;j++)x+=w[j+n]*at(i+j+k);out[i]=x/q}}
 return out;
}
// The roll that follows what is wanted as closely as a slow machine can: least squares over the whole flight, so it leans in before
// a turn begins and is level when it ends. want: up as it should be; it says little when the nose points straight up, and in a jump, `in_`, where there is
// no level and all rolling should be slow. first, last: up as it is at both ends. It takes `hush` seconds until it follows after the start.
function roll(N,want,in_,last,first){
 const n=N.length,U=[],w=new Float64Array(n),y=new Float64Array(n);let u=unit(off(want[0],N[0]));if(!(len(u)>.5))u=unit(off([.3,.8,.5],N[0]));
 for(let i=0;i<n;i++){if(i){const x=cross(N[i-1],N[i]),a=atan2(len(x),dot(N[i-1],N[i]));if(a>1e-12)u=spin(u,unit(x),a);u=unit(off(u,N[i]))}U.push(u);
  const g=off(want[i],N[i]),l=len(g)/(len(want[i])||1),e=l>1e-4?atan2(dot(cross(u,g),N[i]),dot(u,g)):0,p=i?y[i-1]:0;y[i]=l>1e-4?p+atan2(sin(e-p),cos(e-p)):p;w[i]=clamp((l-.12)/.5,1e-5,1)**2*(1-.9998*in_[i])}
 if(last){const e=atan2(dot(cross(U[n-1],last),N[n-1]),dot(U[n-1],last)),p=y[n-1];y[n-1]=y[n-2]=p+atan2(sin(e-p),cos(e-p));w[n-1]=w[n-2]=1e7}
 let from=0;if(first){const e=atan2(dot(cross(U[0],first),N[0]),dot(U[0],first));from=atan2(sin(e-y[0]),cos(e-y[0]))}
 const lay=(slow,hush=0)=>{let Y=y,Q=w;if(first){Y=y.slice();Q=w.slice();for(let i=0;i<min(n,hush/H);i++)Q[i]*=S5(i*H/hush)**2;Y[1]=Y[0]+=from;Q[0]=Q[1]=1e7}const r=smoothest(Y,Q,(slow/H)**4);return N.map((k,i)=>spin(U[i],k,r[i]))};
 lay.off=abs(from);return lay;
}
// Least sum of w(x-y)² + m x''²: five bands, solved directly.
function smoothest(y,w,m){
 const n=y.length,D=new Float64Array(n),E=new Float64Array(n),F=new Float64Array(n),x=new Float64Array(n);
 const d=i=>w[i]+m*(i===0||i===n-1?1:i===1||i===n-2?5:6),e=i=>m*(i===0||i===n-2?-2:-4);
 for(let i=0;i<n;i++){let q=d(i);if(i>0)q-=E[i-1]*E[i-1]*D[i-1];if(i>1)q-=F[i-2]*F[i-2]*D[i-2];D[i]=q;if(i<n-1){let k=e(i);if(i>0)k-=E[i-1]*F[i-1]*D[i-1];E[i]=k/q}if(i<n-2)F[i]=m/q;x[i]=w[i]*y[i]-(i>0?E[i-1]*x[i-1]:0)-(i>1?F[i-2]*x[i-2]:0)}
 for(let i=0;i<n;i++)x[i]/=D[i];for(let i=n-1;i>=0;i--)x[i]-=(i<n-1?E[i]*x[i+1]:0)+(i<n-2?F[i]*x[i+2]:0);
 return x;
}
// The turn that takes frame A to frame B, as a vector.
function turnOf(A,B){
 let v=[0,0,0];for(let i=0;i<3;i++)v=add(v,cross(A[i],B[i]),.5);const c=clamp((dot(A[0],B[0])+dot(A[1],B[1])+dot(A[2],B[2])-1)/2,-1,1),s=len(v),a=atan2(s,c);
 if(s>1e-7)return mul(v,a/s);if(c>0)return v;
 // Half a turn: about the axis both share.
 let k=0,x=null;for(let i=0;i<3;i++){const q=add(A[i],B[i]);if(len(q)>k){k=len(q);x=q}}return mul(unit(x),PI);
}
const frame=(N,U)=>{const u=unit(off(U,N));return [cross(u,N),u,N]}; // right, up, nose, as the page has them

// Rock on the finished line: every tenth of a second below 9 km, with room that grows with the way flown from either end.
function under(j,T,W,o){
 let bad=0;const y0=len(o.P0)-W.R,over=o.ground0?max(0,y0-max(0,W.ground(o.P0))):1e9;
 for(let i=6,n=o.v1?2:6;i<T.s.length-6;i+=n){const s=T.s[i],[P]=spot(j,s,T.S),y=len(P)-W.R;if(y>9e3)continue;const need=min(30,.6*over+.06*s,2+(o.v1?.02:.06)*(T.S-s)),h=y-max(0,W.ground(P));if(h<need)bad+=n/60*min(5,(need-h)/max(6,need))}
 return bad;
}
// ---- A hop ----------------------------------------------------------------------------------------------------------
// To a place nearby there is no room for a departure, a way and an arrival. The craft brakes, comes round once and sets down in one sweep: a single curve in
// time that takes over place and speed, dies down into the goal, and swings out by C on its way, so that it turns where it would have to stop and
// go back. From standing it may wait first, while the nose comes round. Such a curve there always is.
function* hop(start,place,W,o,D){
 const R=RULE,{ground0,ground1,v1}=o,V0=o.v0?start.V:[0,0,0],v0=len(V0),y0=len(start.P)-W.R,y1=len(place.P)-W.R,low=min(y0,y1)<15e3,up=low?o.up1:o.up0,A=add(start.P,place.P,-1);
 const e1=(v0>15&&(low?level(up,V0):unit(V0)))||(D>5&&level(up,mul(A,-1)))||level(up,start.N)||level(up,[.3,.4,.5]),e2=unit(cross(up,e1)),e3=cross(e1,e2),in_=v=>[dot(v,e1),dot(v,e2),dot(v,e3)];
 const a0=in_(A),b0=in_(V0),n1=in_(unit(o.d1)),m0=in_(start.N),m1=in_(place.N),big=max(D,.16*v0*14,25),soft=4+2*S5(log(max(1,big/3e3))/log(20)),K=119.15,over0=y0<15e3?max(1,y0-max(0,W.ground(start.P))):1e9,over1=y1<15e3?max(1,y1-max(0,W.ground(place.P))):1e9;
 // Where it is after t of T seconds, w of them waited, in those three axes.
 const X=new Float64Array(3),put=(q,t)=>{
  const {T,w,C,h}=q,L=T-w,s=clamp((t-w)/L,0,1),e=1-s,k=e**soft,g=-v1*(T-t+R.drag/2*(T-t)**2),g0=-v1*(L+R.drag/2*L*L),gv=v1*(1+R.drag*L),ga=-v1*R.drag,a=k*(1+soft*s+soft*(soft+1)/2*s*s),b=k*(s+soft*s*s)*L,c=k*s*s/2*L*L,f=K*s*s*s*e*e*e*e,lift=h?h*S5(t/q.rise)*(1-S5((t-T+q.sink)/q.sink)):0;
  for(let i=0;i<3;i++)X[i]=g*n1[i]+a*(a0[i]-g0*n1[i])+b*(b0[i]-gv*n1[i])-c*ga*n1[i]+f*C[i];X[2]+=lift;return X};
 const at=(q,t)=>{put(q,t);return add(add(add(place.P,e1,X[0]),e2,X[1]),e3,X[2])};
 // From which speed on the nose has to lie in the way. A craft in hover goes where it likes.
 const slow=max(10,.02*v0),fast=max(42,.05*v0),N=64,Vx=new Float64Array(N),Vy=new Float64Array(N),Vz=new Float64Array(N),fade=new Float64Array(N),off0=new Float64Array(N);
 // How it looks, in seconds that it is worth. The nose follows as fast as it may from both ends.
 const price=(q,most)=>{
  const h=q.T/N;let x=0,y=0,z=0,cost=1.4*q.T+.5*q.w;put(q,0);x=X[0];y=X[1];z=X[2];let vx=0,vy=0,vz=0,vl=0;
  for(let i=0;i<N;i++){
   put(q,(i+1)*h);const a=(X[0]-x)/h,b=(X[1]-y)/h,c=(X[2]-z)/h,l=sqrt(a*a+b*b+c*c);x=X[0];y=X[1];z=X[2];Vx[i]=a/(l||1);Vy[i]=b/(l||1);Vz[i]=c/(l||1);fade[i]=S5((l-slow)/(fast-slow));
   if(i){const g=sqrt((a-vx)**2+(b-vy)**2+(c-vz)**2)/h,f=min(fade[i],fade[i-1]),e=S5((min(l,vl)-13)/7),t=e?acos(clamp(Vx[i]*Vx[i-1]+Vy[i]*Vy[i-1]+Vz[i]*Vz[i-1],-1,1)):0;cost+=1.6*f*t+300*e*max(0,t/h-1.07*R.turn)**2*h+h*.35*(g/max(3.2*R.push[0],3.4*v0/14))**4}
   cost+=h*fade[i]*2.5*max(0,abs(Vz[i])-.75)/.25;vx=a;vy=b;vz=c;vl=l}
  if(cost>most)return cost;
  for(const d of [1,-1]){
   let [a,b,c]=d>0?m0:m1;for(let k=0;k<N;k++){const i=d>0?k:N-1-k,f=fade[i];
    if(f>0){const o=acos(clamp(a*Vx[i]+b*Vy[i]+c*Vz[i],-1,1)),r=min(o,.77*R.spin*h*min(1,f*3));if(r<o-1e-6&&o<PI-1e-3){const p=sin(o-r)/sin(o),q=sin(r)/sin(o);a=a*p+Vx[i]*q;b=b*p+Vy[i]*q;c=c*p+Vz[i]*q}else if(o<PI-1e-3){a=Vx[i];b=Vy[i];c=Vz[i]}else{b+=.05}
     const e=acos(clamp(a*Vx[i]+b*Vy[i]+c*Vz[i],-1,1)),w=max(0,e-.14)*f;if(d>0)off0[i]=w;else{const m=max(w,off0[i]);cost+=14*m*m*h}}else if(d<0)cost+=14*off0[i]**2*h;else off0[i]=0}}
  return cost};
 // Rock, planet and gas in its way: seconds as well, many of them.
 const wrong=(q,most=1e9)=>{let bad=0;const n=80,gas=.02+max(W.gas(start.P),W.gas(place.P));let was=null;
  for(let i=1;i<n;i++){const t=q.T*i/n,P=at(q,t),y=len(P)-W.R;
   if(y<15e3){const v=was?len(add(P,was,-1))/q.T*n:v0,need=min(9+.05*v,.6*over0+2.5*t,v1&&over1>12?.8*over1:.6*over1+1.15*(q.T-t)**2);let g=max(0,W.ground(P));
    if(was&&v>20&&y-g<need+400){const s=unit(cross(up,add(P,was,-1))),r=min(30,8+.05*v);for(const k of [-1,1])g=max(g,W.ground(add(P,s,k*r)))}
    if(y-g<need)bad+=q.T/n*min(6,(need-(y-g))/max(5,need))}
   else if(y<.5*min(y0,y1))bad+=.2;
   if(W.gas(P)>gas)bad+=.1;was=P;if(bad>most)break}
  return bad};
 const slow_=1/sqrt(R.pace),T0=slow_*clamp(11.5+2.4*sqrt(min(D,3e3)/400)+min(v0,300)/50,11,18.5),all=[],lift=low&&(over0<60||over1<60)?clamp(5+.02*D,5,40):0,make=(T,w,C,h)=>({T:max(T,h/45+8),w,C,h,rise:clamp(1.8+h/70,2,5),sink:clamp(4.5+h/60,5,9)});
 for(const f of [1,1.15,1.32])for(const w of v0?[0]:[0,1.3,2.6]){yield;for(let r=0;r<5;r++)for(let k=0;k<(r?12:1);k++){const l=[0,.22,.5,.9,1.4][r]*big,a=PI*k/6,q=make(min(19.8*slow_,T0*f),w,[l*cos(a),l*sin(a),0],lift);q.c=price(q,1e9);all.push(q)}}
 all.sort((a,b)=>a.c-b.c);yield;
 // The best looking of those that are free. Where rock stands in all of them, higher and higher.
 let best=null,cost=1e9;for(const h of [0,20,55,120,240,450,800,1300]){
  if(h&&!low)break;let n=0;for(const p of all){if(p.c>=cost||n++>70)break;const q=h?make(p.T,p.w,p.C,p.h+h):p;q.c=(h?price(q,cost):p.c)+h/40;if(q.c>=cost)continue;const bad=wrong(q,(cost-q.c)/30);if(q.c+30*bad<cost){cost=q.c+30*bad;best=q;best.bad=bad}if(n%8===0)yield}
  if(best&&best.bad<.02)break}
 if(!best){best=all[0];best.bad=wrong(best)}
 // And a little better still, by small steps.
 for(let step=.12*big,n=0;n<5;n++,step*=.55){yield;let better=true;for(let r=0;r<4&&better;r++){better=false;for(const [x,y,t] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const q=make(clamp(best.T+t*8*step/big,.85*T0,19.5*slow_),best.w,[best.C[0]+x*step,best.C[1]+y*step,0],best.h);q.c=price(q,cost);if(q.c>=cost)continue;const bad=wrong(q,(cost-q.c)/30);if(q.c+30*bad<cost-1e-3){cost=q.c+30*bad;best=q;best.bad=bad;better=true}}}}
 yield;
 // Sixty times a second, and the nose with it: in the way where that is fast, and otherwise round once from where it points to where it shall. With more
 // time, `more` times as much, where path or lens would turn too fast.
 return function*(more){
 const q=make(best.T*more,best.w,best.C,best.h),n=Math.ceil(q.T/H)+1;q.T=(n-1)*H;const P=[],V=[],s=[0],d=[],bad=more>1?wrong(q):best.bad;for(let i=0;i<n;i++)P.push(at(q,i*H));P[n-1]=place.P;
 for(let i=0;i<n;i++){const a=max(0,i-1),b=min(n-1,i+1);V.push(mul(add(P[b],P[a],-1),1/((b-a)*H)));if(i)s.push(s[i-1]+len(add(P[i],P[i-1],-1)))}
 const ups=P.map(p=>upward(p,W.lean(len(p)-W.R),W.pole)),ref=ups.map(u=>level(u,e1)),yaw=new Float64Array(n),tip=new Float64Array(n),w=new Float64Array(n),u=new Float64Array(n);let p=heading(ups[0],ref[0],start.N);const p0=p;
 for(let i=0;i<n;i++){const v=len(V[i]),f=S5((v-.7*slow)/(fast-.7*slow)),c=v>1?climb(ups[i],mul(V[i],1/v)):0,l=v*cos(c),g=S5((l-.7*slow)/(fast-.7*slow));if(g>0){const x=heading(ups[i],ref[i],V[i]);p+=atan2(sin(x-p),cos(x-p))}yaw[i]=p;w[i]=max(1e-5,g*g);tip[i]=c*f;u[i]=.02+f}
 let q1=heading(ups[n-1],ref[n-1],place.N);q1=p+atan2(sin(q1-p),cos(q1-p));if(abs(q1-p)>2.6&&abs(q1-2*PI*Math.sign(q1-p)-p0)<abs(q1-p0))q1-=2*PI*Math.sign(q1-p);
 yaw[0]=yaw[1]=p0;yaw[n-1]=yaw[n-2]=q1;tip[0]=tip[1]=climb(ups[0],start.N);tip[n-1]=tip[n-2]=climb(ups[n-1],place.N);w[0]=w[1]=w[n-1]=w[n-2]=u[0]=u[1]=u[n-1]=u[n-2]=1e7;
 for(let k=0,m=.32;k<16;k++,m*=1.18){const a=smoothest(yaw,w,(m/H)**4),b=smoothest(tip,u,(m/H)**4);d.length=0;let most=0;for(let i=0;i<n;i++){d.push(toward(ups[i],ref[i],a[i],b[i]));if(i)most=max(most,angle(d[i],d[i-1])/H)}if(most<.86*R.spin)break;yield}
 // How fast the way itself turns where it is flown.
 let turn=0;for(let i=9;i<n-9;i++)if(min(len(V[i-1]),len(V[i+1]))>18)turn=max(turn,angle(V[i-1],V[i+1])/2/H);
 return {P,d,s,wrong:bad,T:q.T,turn,q}};
}

// The work comes in slices: let planning(...).next() run as often as a frame can spare. Each of them says how much it is, in fiftieths of a millisecond on
// a machine of its day, and nothing means 100: so whoever counts them has the plan after the same number of frames everywhere. What comes out is for trip().
function* planning(start,place,W){
 const R=RULE=able(start.fit),D=len(add(place.P,start.P,-1)),y0=len(start.P)-W.R,y1=len(place.P)-W.R,k0=W.lean(y0),k1=W.lean(y1),up0=upward(start.P,k0,W.pole),up1=upward(place.P,k1,W.pole),V=start.V||[0,0,0],speed=len(V);
 const over0=y0<15e3?y0-max(0,W.ground(start.P)):1e9,over1=y1<15e3?y1-max(0,W.ground(place.P)):1e9,rest=speed<25,ground0=y0<9e3&&over0<4e3,ground1=over1<(place.speed?4e3:60);
 // From standing it lifts off before it flies. On the ground it sets down after it has flown.
 const lift=rest&&over0<12?R.lift:0,sink=ground1?R.lift:0,o={up0,up1,ground0,ground1,P0:start.P,P1:add(place.P,up1,sink),v1:place.speed||0,v0:rest?0:speed,d0:rest?start.N:unit(V),d1:place.N};
 if(ground1||o.v1)o.d1=toward(up1,level(up1,place.N),0,o.v1?0:-.03);const rims=(a,b)=>[a&&ground0?rimOf(start.P,up0,W):null,b&&ground1?rimOf(place.P,up1,W):null];if(o.v1)o.rims=rims(0,1);if(rest&&ground0)o.d0=toward(up0,level(up0,start.N)||level(up0,[.3,.4,.5]),0,.05);
 // Nearby: how far that reaches grows with the speed, for a fast craft is past it before it has turned.
 const least={a:R.push[ground0?0:1],k:R.grow[ground0?0:1],cap:max(60,speed)},hopping=function*(){
  const make=yield* hop(start,place,W,o,D);let line=null,r=null;
  for(let n=0,k=1;n<6;n++,k*=1.06){
   const h=yield* make(k);if(line&&h.wrong>line.wrong+.05)break;line=h;r=null;if(h.turn>1.47*R.turn&&h.T<20/sqrt(R.pace)&&n<5)continue;
   r=yield* fill(q(h));if(r.lens<1.08*R.look||h.T>=20/sqrt(R.pace))break}
  return r||(yield* fill(q(line)))},
  q=h=>({start,place,W,o,D,kind:'hop',lift:0,sink:0,rest,free:h.wrong<.02,wrong:h.wrong,line:h,T:{s:h.s,S:h.s.at(-1)},j:{F:{b1:.3*h.T},G:{b1:min(4.5,.35*h.T)},lawA:least,lawB:{...least,a:R.pull[ground1?0:1],k:R.ebb[ground1?0:1]}}});
 let near=null;if(D<max(2e3,2.5*speed)&&D<R.leap){near=yield* hopping();if(near.free||D<2e3)return near}
 const hyper=D>R.leap;if(hyper&&(y0<R.high[0]||y1<R.high[1]))o.tilt={up0,s0:y0<R.high[0]?sin(R.steep[0]):-1,up1,s1:y1<R.high[1]?sin(R.steep[1]):-1};
 if(hyper)o.aim={d0:o.d0,d1:o.d1,sail:sail(D)};
 const kind=hyper?D>5e6?'long':'leap':D>4e4?'medium':'short';let v=R.pace*(hyper?before(D):max(60,D/(min(y0,y1)>1e5?1.6:6.5))),best=null;
 // The first line that is free wins. Otherwise other ways out and in, then smaller turns. A start that is itself tight is not worth more than eight.
 // With mountains around one end it is asked once more, and then knows how high they stand.
 const v0=v;for(let more=0;more<2&&!(best&&best.free);more++){if(more){if(!(ground0||ground1))break;o.rims=rims(1,1);v=v0;yield}
 let tries=0;for(let c=0;c<4&&!(best&&(best.free||tries>=8));c++,v*=.6)for(const [a,b] of [[0,0],[1,0],[0,1],[2,1]]){
  if(best&&tries>=8)break;tries++;const j=yield* join(W,[v,hyper&&y1>1e5?min(v,14e3):v],o,a,b);if(!j)continue;const T=hyper?warp(j,D,W):pass(j,W);yield;if(!T)continue;
  const wrong=j.bad+j.block+under(j,T,W,o),cost=T.s.length*H+30*wrong;if(!best||cost<best.cost)best={j,T,cost,free:wrong<.02,wrong,tries};if(best.free)break}}
 if(near&&(!best||near.wrong<best.wrong||!best.free&&near.wrong<.3))return near;
 if(!best){if(D>6e4||D>R.leap)return null;return yield* hopping()}
 return yield* fill({start,place,W,o,D,kind,hyper,lift,sink,rest,...best});
}

// From the line and its clock: attitude, signals and the lens.
function* fill(q){
 const R=RULE,{j,T,W,o,start,place,lift,sink}=q,rig=W.rig,n=T.s.length,time=(n-1)*H,P=[],d=[],v=new Float64Array(n);
 // The metres it lifted off by are given back half way, where nobody can see them.
 if(q.line){P.push(...q.line.P);d.push(...q.line.d)}else for(let i=0;i<n;i++){const [p,k]=spot(j,T.s[i],T.S),t=i*H;P.push(lift||sink?add(add(p,o.up0,lift*S5(t/R.rise)*(1-S5((t/time-.35)/.3))),o.up1,-sink*S5((t-time+R.sink)/R.sink)):p);d.push(k)}
 yield;for(let i=0;i<n;i++)v[i]=(T.s[min(n-1,i+1)]-T.s[max(0,i-1)])/((min(n-1,i+1)-max(0,i-1))*H);
 // Up swings from the ground's to the disk's within a moment when a jump leaves the planet. Wings and lens take their time over it.
 yield;const ups=even(P.map(p=>upward(p,W.lean(len(p)-W.R),W.pole)),1.3).map(unit),warpAt=i=>{const t=i*H,k=T.T;return k?S5((t-k.go)/R.jump)*(1-S5((t-k.drop)/R.drop)):0};
 // The nose leads the motion a little into a turn, the wings lean as the turn asks: weight and what one feels of the turn add up along the wings.
 const N=even(d,.10,.12).map(unit);N[n-1]=place.N;for(let i=n-2;i>n-40&&i>=0;i--)N[i]=unit(add(mul(N[i],1-(1-(n-1-i)/40)**2*(3-2*(1-(n-1-i)/40))),place.N,(1-(n-1-i)/40)**2*(3-2*(1-(n-1-i)/40))));
 yield;const pull=d.map((k,i)=>{const a=d[max(0,i-1)],b=d[min(n-1,i+1)],h=(min(n-1,i+1)-max(0,i-1))*H,g=mix(R.feel[0],R.feel[1],clamp((v[i]-20)/160,0,1))*clamp(v[i]/12,0,1);return mul(add(b,a,-1),g/h)});
 // Only what pulls sideways leans the wings. What pulls along the way or down only makes the craft lighter.
 const heel=start.fit?.lean||0,want=f=>P.map((_,i)=>{const u=ups[i],a=pull[i],x=cross(u,d[i]),l=len(x);if(l<.05)return mul(u,R.weight);const side=dot(a,x)/l,up=max(.5*R.weight,R.weight+dot(a,cross(d[i],x))/l),g=f*clamp(atan(side/up),-R.lean,R.lean)+(f===1?heel:0);return add(mul(u,cos(g)*R.weight),x,sin(g)*R.weight/l)});
 const fastest=(A,to=A.length)=>{let m=0;for(let i=3;i<to;i+=3)m=max(m,len(turnOf(A[i-3],A[i])));return m/3/H};
 const A0=frame(start.N,start.U),z0=cross(start.N,N[0]),inside=P.map((_,i)=>warpAt(i)),lay=roll(N,want(1),inside,place.U,len(z0)>1e-9?spin(A0[1],unit(z0),angle(start.N,N[0])):A0[1]);let slow=.3,hush=max(1.2,1.875*lay.off/(50*RAD)),U,B;yield;
 for(let k=0;k<14;k++){U=lay(slow,hush);yield;B=N.map((x,i)=>frame(x,U[i]));if(fastest(B)<R.spin)break;if(fastest(B,min(n,round(hush/H)+30))>=R.spin&&hush<3)hush*=1.3;else slow*=1.2;yield}
 // Where the nose points at the start, and its turning, die away inside the flight.
 const x0=turnOf(B[0],A0),r0=B[0].map(b=>dot(b,x0)),w0=start.w?B[0].map(b=>dot(start.w,b)):[0,0,0];let att,away=max(1.2,1.875*len(r0)/(50*RAD));
 for(let k=0;k<7;k++,away*=1.2){yield;att=B.map((B,i)=>{const t=i*H;if(t>=max(away,1.4))return B;const k=1-S5(t/away),z=t*(1-S5(t/1.4)),r=r0.map((x,m)=>x*k+w0[m]*z),x=add(add(mul(B[0],r[0]),B[1],r[1]),B[2],r[2]);return B.map(b=>turnBy(b,x))});if(fastest(att,min(n,round(away/H)+9))<R.spin)break}

 yield;
 // ---- Signals. All of them follow from the line, so that whatever reads them tells the same story.
 // Engines are heard and seen in steps: ten times the push is one step more. Dry thrust is at its end where it is in free flight. From there on the burners
 // carry the craft for as long as it gains speed, and go out when the drives gather for the jump. Of the push along the way the frame feels no more than 7 g.
 const work=[],burn=[],brake=[],charge=[],ws=[],load=[],tk=T.T,share=(a,most)=>clamp(log(1+a/6)/log(1+most/6),0,1);
 for(let i=0;i<n;i++){
  const t=i*H,a=(v[min(n-1,i+1)]-v[max(0,i-1)])/((min(n-1,i+1)-max(0,i-1))*H),up=max(0,a),dn=max(0,-a),w=warpAt(i),c=tk?S5((t-tk.charge)/(tk.go-tk.charge))*(1-S5((t-tk.go)/.7)):0,g=abs(a)/9.81*(1-w);
  ws.push(w);charge.push(c);work.push(max(min(1,up/(j.lawA.a+j.lawA.k*v[i])),share(up,110),.25*(lift?S5(t/1.2)*(1-S5((t-3)/2)):0))*(1-w)+.35*w);
  burn.push(tk&&t>tk.go?0:S5(log(max(1,up/70))/log(300/70))*(1-S5((c-.12)/.25)));brake.push(max(share(dn,3000),.45*min(1,dn/(j.lawB.a+j.lawB.k*v[i])))*(1-w));
  load.push(sqrt(1+(len(pull[i])/9.81)**2+(g/(1+g/7))**2));
 }
 // Burners that would light for a blink stay cold.
 if(burn.filter(x=>x>.22).length*H<1.1)burn.fill(0);
 const W1=even(work,.25).map((x,i)=>max(x,.95*charge[i])),B1=even(brake,.2),F1=even(burn,.35),near=j.G.b1+(tk?.5:0);

 yield;
 // ---- The lens. It keeps the craft in its middle and looks along the smoothed way. It starts in the frame it is given and ends in the still view's, at the
 // moment the craft comes to rest.
 const ahead=even(d,.55,.18).map(unit),pace=even(Array.from(v,x=>clamp(log(max(1,x/60))/5,0,1)),.5),wide=pace.map((p,i)=>mix(60,72,p)+(4*W1[i]+3*F1[i])*(1-ws[i])+16*ws[i]),wantL=even(want(.36),.4);
 const L0=start.lens,L1=place.lens,held=!!(L0&&L0.held),far0=L0?len(add(L0.P,start.P,-1)):0,far1=L1?len(add(L1.P,place.P,-1)):0,T0=held?clamp(2.2+.35*log(far0/50),2.2,3.4):1.6,T1=L1?clamp(max(4.4+.6*log(far1/50),.85*j.G.b1,tk&&!o.ground1?time-tk.out-1.2:0),4.2,8.5):1;
 // High up there would be nothing but stars for seconds. So the lens goes round the craft until the planet or the hole stands in the picture. The whole flight
 // is weighed for it at once: how far it looks from the way, whether one of them is there, how fast it has to turn. First over a net of directions, which finds
 // the right way round, then drawn tight like a band. While the drives gather and in the jump it looks ahead; from the end of the sail on to what comes.
 const STEP=.25,m=Math.ceil(time/STEP)+1,early=tk?clamp(.4*(tk.drop-tk.sail),0,2.4):0,G=[];
 for(let k=0;k<m;k++){
  const t=min(time,k*STEP),i=min(n-1,round(t/H)),p=P[i],r=len(p),hole=add(W.hole,p,-1),q=len(hole),dot0=asin(W.R/r),end=L1?S5((t-time+T1)/T1):0,z=min(1,exp(mix(log(wide[i]),log(L1?L1.fov:60),end))/60);
  // A planet that is only a dot does not count, unless it is the one the jump goes to.
  const seen=tk&&t>tk.sail&&t<tk.out?asin(W.R/min(r,len(P[round(tk.out/H)]))):dot0;
  // Out there nothing goes by: the lens does not wait behind the craft, it goes round it slowly, from what it saw to what it will see.
  const tie=mix(.5,tk?.05:.04,S5(log(max(1,r-W.R)/6e4)/1.4));
  G.push({way:ahead[i],tie,down:mul(p,-1/r),hole:mul(hole,1/q),rim:dot0>.35?dot0-z*R.see[2]:0,near:dot0+z*R.see[0]-1.5*clamp((.1-seen)/.05,0,1),by:z*(R.see[1]+atan(.5*W.unit/q)),open:tk?1-S5((t-tk.charge-.2)/2)*(1-S5((t-tk.drop+early)/2)):1,
   still:t<time/2?(L0||place.lens||{axes:[0,0,ahead[0]]}).axes[2]:L1?L1.axes[2]:ahead[n-1],pin:t<time/2?1-S5(t/T0):S5((t-time+.7*T1)/(.7*T1))});
 }
 const arc=(a,b)=>{const c=a[0]*b[0]+a[1]*b[1]+a[2]*b[2];return acos(c>1?1:c<-1?-1:c)};
 const price=(g,f)=>{const a=arc(f,g.way),h=max(0,arc(f,g.hole)-g.by),e=min(h,max(0,arc(f,g.down)-g.near)),u=max(0,g.rim-arc(f,g.down)),s=g.pin?arc(f,g.still):0,w=1-g.pin;return w*((g.tie+7*(1-g.open))*a*a+g.open*(2*min(1,e/.12)+3*e+1.5*min(1,u/.2)+2.5*u+.12*min(1,h/.25)))+20*g.pin*s*s};
 const {D,near:nigh}=net(),K=D.length,MOVE=.6;yield;
 let cost=D.map(f=>2*STEP*price(G[0],f));cost.push(2*STEP*price(G[0],G[0].way));const from=[null];
 for(let k=2;k<m;k+=2){
  const g=G[k],old=G[k-2].way,c=[],b=[],M=MOVE/(2*STEP);let on=cost[K]+M*arc(old,g.way)**2,by=K;
  for(let i=0;i<K;i++){const f=D[i],l=nigh[i];let best=cost[K]+M*arc(old,f)**2,s=K;for(let x=0;x<l.length;x+=2){const v=cost[l[x]]+M*l[x+1];if(v<best){best=v;s=l[x]}}c.push(best+2*STEP*price(g,f));b.push(s);const v=cost[i]+M*arc(f,g.way)**2;if(v<on){on=v;by=i}}
  c.push(on+2*STEP*price(g,g.way));b.push(by);from.push(b);cost=c;if(k%16===0)yield;
 }
 const band=[];let s0=0;cost.forEach((c,i)=>{if(c<cost[s0])s0=i});for(let k=from.length-1;k>=0;k--){band[2*k]=s0===K?G[2*k].way:D[s0];if(k)s0=from[k][s0]}
 for(let k=1;k<m;k+=2)band[k]=k+1<m?slerp(band[k-1],band[k+1],.5):band[k-1];
 const tight=M=>{for(let r=0;r<60;r++)for(let x=0;x<m;x++){
  const k=r&1?m-1-x:x,g=G[k],f=band[k],w=1-g.pin,q=M/STEP/STEP,h=arc(f,g.hole)-g.by,p=arc(f,g.down)-g.near,e=min(h,p),u=g.rim-arc(f,g.down),v=mul(g.way,w*(g.tie+7*(1-g.open)));
  const pull=(to,a,k)=>{const b=slerp(f,to,a);v[0]+=b[0]*k;v[1]+=b[1]*k;v[2]+=b[2]*k};
  if(k)pull(band[k-1],1,q);if(k<m-1)pull(band[k+1],1,q);if(g.pin)pull(g.still,1,20*g.pin);
  if(e>0)pull(h<p?g.hole:g.down,e/arc(f,h<p?g.hole:g.down),8*w*g.open);if(u>0){const over=mul(g.down,-1);pull(over,u/arc(f,over),8*w*g.open)}
  if(h>0)pull(g.hole,h/arc(f,g.hole),.25*w*g.open*(1-S5((h-.4)/.8)));
  band[k]=unit(v)}};
 let upC,chase,ways1;for(let k=0,calm=.75,M=MOVE;k<13;k++,calm*=1.2,M*=1.5){
  yield;tight(M);yield;ways1=even(P.map((_,i)=>{const x=i*H/STEP,a=min(m-2,floor(x));return add(mul(band[a],1-x+a),band[a+1],x-a)}),.32).map(unit);
  upC=roll(ways1,wantL,inside)(calm);chase=ways1.map((f,i)=>frame(unit(add(f,upC[i],-.05)),upC[i]));if(fastest(chase)<R.look)break}
 const cam=[];
 // The turn from the chasing lens to a still frame, kept on the side it has in the middle of the change, and as much time for the change as the lens
 // needs to stay calm.
 const same=(r,p)=>{const l=len(r);if(l<1e-6)return r;const q=mul(r,(l-2*PI)/l);return len(add(r,p,-1))<=len(add(q,p,-1))?r:q};
 const swing=(L,from,sec,part)=>{let r;for(;;sec*=1.18){r=[];const a=max(0,round((from(sec))/H)),b=min(n-1,a+round(sec/H)),c=(a+b)>>1;
   r[c]=turnOf(chase[c],L.axes);for(let i=c+1;i<=b;i++)r[i]=same(turnOf(chase[i],L.axes),r[i-1]);for(let i=c-1;i>=a;i--)r[i]=same(turnOf(chase[i],L.axes),r[i+1]);
   const at=i=>chase[i].map(x=>turnBy(x,mul(r[i],part((i*H-from(sec))/sec))));let m=0,p=at(a);for(let i=a+4;i<=b;i+=4){const q=at(i);m=max(m,len(turnOf(p,q))/4/H);p=q}
   if(m<R.look||sec*1.18>(q.line?.5:.54)*time)return [r,sec]}};
 const [r1,t0]=L0?swing(L0,()=>0,T0,x=>1-S5(x)):[],[r2,t1]=L1?swing(L1,s=>time-s,T1,S5):[0,0];
 yield;
 for(let i=0;i<n;i++){
  const t=i*H,f=ways1[i],up=upC[i],w=ws[i],kick=tk?S5((t-tk.go)/.35)*(1-S5((t-tk.go-.35)/1.1)):0,back=tk?S5((t-tk.drop)/.4)*(1-S5((t-tk.drop-.4)/1.4)):0;
  // Never so far that the craft has less than two thirds of its size, but for the moment in which it leaps ahead.
  let far=rig.back/13.5*(13.5+pace[i]+(.8*W1[i]+1.6*F1[i])*(1-w)-1.2*B1[i]+9*kick-3.5*back),o1=add(mul(f,-far),up,rig.up/3.1*(3.1+.6*pace[i]+.9*W1[i]*(1-w)));
  let ax=chase[i],fov=wide[i],shift=0,hold=0,of=null;
  // Between two frames the craft goes a straight way across the picture, whatever the lens does.
  const seen=(o,x,fov,shift)=>{const z=-dot(o,x[2])*tan(fov*RAD/2);return [-dot(o,x[0])/z,-dot(o,x[1])/z+shift]};
  const blend=(L,rel,k,low,r)=>{const l0=len(o1),l1=len(rel),c0=seen(o1,ax,fov,shift),c1=seen(rel,L.axes,L.fov,L.shift||0),x=mix(c0[0],c1[0],k),y=mix(c0[1],c1[1],k);
   ax=ax.map(b=>turnBy(b,mul(r,k)));fov=2*atan(exp(mix(log(tan(fov*RAD/2)),log(tan(L.fov*RAD/2)),k)))/RAD;shift=mix(shift,L.shift||0,k);const u=tan(fov*RAD/2);
   o1=mul(unit(add(add(ax[2],ax[0],x*u),ax[1],(y-shift)*u)),-(low?mix(l0,l1,k):exp(mix(log(l0),log(l1),k))))};
  if(L0){const k=1-S5(t/t0);if(k>0){blend(L0,add(L0.P,start.P,-1),k,o.ground0,r1[i]);if(held){hold=k;of='start'}}}
  if(L1){const k=S5((t-time+t1)/t1);if(k>0){blend(L1,add(L1.P,place.P,-1),k,o.ground1,r2[i]);hold=k;of='place'}}
  cam.push({o:o1,ax,fov,shift,hold,of});
 }
 // Where the two swings and the way itself add up to more than an eye follows, the sum is evened out: less and less towards both ends, which stay as they are.
 if(q.line&&fastest(cam.map(c=>c.ax))>R.look*1.03){
  const was=cam.map(c=>{const l=len(c.o),z=-dot(c.o,c.ax[2])*tan(c.fov*RAD/2);return {ax:c.ax,l,x:-dot(c.o,c.ax[0])/z,y:-dot(c.o,c.ax[1])/z}});
  for(let k=0,w=.6;k<9;k++,w*=1.25){yield;
   cam.forEach((c,i)=>{const m=min(i,n-1-i,round(w/H)),f=[0,0,0],u=[0,0,0];for(let x=-m;x<=m;x+=m>30?2:1){const g=1+cos(PI*x/(m+1)),a=was[i+x].ax;for(let d=0;d<3;d++){f[d]+=g*a[2][d];u[d]+=g*a[1][d]}}
    c.ax=frame(unit(f),u);const t=tan(c.fov*RAD/2);c.o=mul(unit(add(add(c.ax[2],c.ax[0],was[i].x*t),c.ax[1],was[i].y*t)),-was[i].l)});
   if(fastest(cam.map(c=>c.ax))<R.look*1.03)break}}
 // The lens never dips into the rock: it rises in time, by as much as is missing.
 const lack=cam.map((c,i)=>{const p=add(P[i],c.o),y=len(p)-W.R;return y<4e3?max(0,5-(y-max(0,W.ground(p)))):0});
 if(lack.some(x=>x>0)){const most=lack.map((_,i)=>{let m=0;for(let k=max(0,i-26);k<=min(n-1,i+26);k++)m=max(m,lack[k]);return m}),rise=even(most,.42);cam.forEach((c,i)=>{if(rise[i]>0)c.o=add(c.o,ups[i],rise[i])})}
 const lens=q.line?fastest(cam.map(c=>c.ax)):0,marks={leave:0,...(tk?{charge:tk.charge,warp:tk.go,sail:tk.sail,drop:tk.drop,out:tk.out}:{}),near:time-near,settle:time-t1,end:time};
 // One flat list of numbers, so that a worker can hand it over without copying it.
 const a=new Float64Array(n*ROW);
 for(let i=0;i<n;i++){const c=cam[i];a.set([...P[i],...att[i][2],...att[i][1],...c.o,...c.ax[2],...c.ax[1],v[i],T.s[i],c.fov,c.shift,c.hold,c.of==='place'?2:c.of?1:0,W1[i],B1[i],charge[i],ws[i],load[i],burn[i]],i*ROW)}
 return {a,n,time,marks,v1:o.v1,kind:q.kind,free:q.free,wrong:q.wrong,lens,slow,turned:j.F.b1,cap:max(j.lawA.cap,j.lawB.cap),out:T.T?T.T.out:null,far:T.S};
}
// What stands in a row, 60 rows a second.
const ROW=30,AT={P:0,N:3,U:6,o:9,ahead:12,up:15,v:18,s:19,fov:20,shift:21,hold:22,of:23,work:24,brake:25,charge:26,warp:27,load:28,burn:29};
// The functions of time that belong to such a list.
function trip(q){
 const {a,n,time,marks,out}=q,V=(i,k)=>[a[i*ROW+k],a[i*ROW+k+1],a[i*ROW+k+2]],place3=t=>{const x=clamp(t/H,0,n-1),i=min(n-2,floor(x));return [i,x-i]},num=(i,f,k)=>mix(a[i*ROW+k],a[(i+1)*ROW+k],f);
 // Whoever is let go under way needs his speed at the very end, not the mean of the last frame.
 const vel=i=>{if(q.v1&&i===n-1)return mul(add(add(mul(V(i,0),3),V(i-1,0),-4),V(i-2,0)),.5/H);const p=max(0,i-1),r=min(n-1,i+1);return mul(add(V(r,0),V(p,0),-1),1/((r-p)*H))},turned=(i,f,z,y)=>{const A=frame(V(i,z),V(i,y)),r=mul(turnOf(A,frame(V(i+1,z),V(i+1,y))),f);return A.map(x=>turnBy(x,r))};
 const phase=t=>t>=marks.settle?'settle':out?t<marks.charge?(t<q.turned?'leave':'sail'):t<marks.warp?'charge':t<marks.drop?'warp':t<out?'drop':'near':t<q.turned?'leave':t<marks.near?'sail':'near';
 // Metres flown at time t, and the time after so many of them.
 const gone=t=>{const [i,f]=place3(t);return num(i,f,AT.s)},when=s=>{let lo=0,hi=n-1;while(hi-lo>1){const m=(lo+hi)>>1;if(a[m*ROW+AT.s]<=s)lo=m;else hi=m}const g=a[(lo+1)*ROW+AT.s]-a[lo*ROW+AT.s];return (lo+(g>0?clamp((s-a[lo*ROW+AT.s])/g,0,1):0))*H};
 const at=t=>{const [i,f]=place3(t),p=V(i,0),r=V(i+1,0),b=vel(i),e=vel(i+1),f2=f*f,f3=f2*f,A=2*f3-3*f2+1,B=(f3-2*f2+f)*H,C=3*f2-2*f3,E=(f3-f2)*H,X=turned(i,f,AT.N,AT.U);
  return {P:[0,1,2].map(k=>A*p[k]+B*b[k]+C*r[k]+E*e[k]),V:t>=time&&!q.v1?[0,0,0]:[0,1,2].map(k=>mix(b[k],e[k],f)),N:X[2],U:X[1],speed:t>=time&&!q.v1?0:num(i,f,AT.v),phase:phase(t),work:num(i,f,AT.work),brake:num(i,f,AT.brake),charge:num(i,f,AT.charge),warp:num(i,f,AT.warp),load:num(i,f,AT.load),burn:num(i,f,AT.burn),arrive:S5((t-marks.near)/(time-marks.near))}};
 const view=t=>{const [i,f]=place3(t),c=at(t).P;return {P:[0,1,2].map(k=>c[k]+num(i,f,AT.o+k)),axes:turned(i,f,AT.ahead,AT.up),fov:num(i,f,AT.fov),shift:num(i,f,AT.shift),hold:num(i,f,AT.hold),of:[null,'start','place'][a[(i+1)*ROW+AT.of]||a[i*ROW+AT.of]]}};
 // Whoever takes the stick gets the craft as it flies at that moment. Out of a jump it first falls back to ordinary speed, on the way it is on, which is
 // known to be free: for `wait` seconds the page flies coast(x) instead of its own physics.
 const leave=t=>{const A=at(t),B=at(min(time,t+H)),h=min(time,t+H)-t,w=h>0?mul(turnOf(frame(A.N,A.U),frame(B.N,B.U)),1/h):[0,0,0];
  if(A.warp<.02)return {P:A.P,V:A.V,N:A.N,U:A.U,w,lens:view(t),wait:0};
  const v0=A.speed,v1=min(v0,q.cap),wait=RULE.drop,s0=gone(t),fall=x=>v0*(v1/v0)**S5(x/wait);
  // Too close to the drop for a fall of its own: then the drop is the one the journey has anyway.
  let far=s0;for(let i=0;i<24;i++)far+=fall((i+.5)/24*wait)*wait/24;if(far>gone(out)){const e=leave(out+.02);return {...e,wait:out+.02-t,coast:x=>{const u=t+clamp(x,0,out+.02-t),c=at(u);return {P:c.P,V:c.V,N:c.N,U:c.U,lens:view(u),warp:c.warp}}}}
  const coast=x=>{x=clamp(x,0,wait);let s=s0;for(let i=0;i<24;i++)s+=fall((i+.5)/24*x)*x/24;const u=when(min(s,q.far)),c=at(u);
   return {P:c.P,V:mul(unit(c.V),min(fall(x),max(c.speed,v1))),N:c.N,U:c.U,lens:view(u),warp:A.warp*(1-S5(x/wait))}};
  return {...coast(wait),w:[0,0,0],wait,coast}};
 return {...q,phase,at,view,leave};
}
// The world from numbers alone, which can be sent to a worker. maps {x0,z0,cell,n,h}: heights over the chart, the finest first.
function worldOf(w){
 const {R,hole,unit,pole,maps}=w,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},bell=x=>exp(-x*x);
 const height=(x,z)=>{
  for(const m of maps){const u=(x-m.x0)/m.cell,v=(z-m.z0)/m.cell,i=floor(u),j=floor(v);if(i<0||j<0||i>m.n-2||j>m.n-2)continue;
   const f=u-i,g=v-j,h=m.h,o=j*m.n+i,p=h[o],q=h[o+1],r=h[o+m.n],s=h[o+m.n+1],y=(p*(1-f)+q*f)*(1-g)+(r*(1-f)+s*f)*g;
   // A coarse map only knows a mean: it is given some room for what lies between two samples.
   return max(0,y+(m.cell>100?.18*(max(p,q,r,s)-min(p,q,r,s)):0))}
  return 1500};
 return {...w,ground(P){const r=len(P),l=hypot(P[0],P[2]),k=l>1e-6?atan2(l,P[1])*R/l:0;return height(P[0]*k,P[2]*k)},
  lean:y=>smooth(log(9e4),log(2.6e6),log(max(1,y))),
  gas(P){const d=[0,1,2].map(i=>(P[i]-hole[i])/unit),r=len(d),h=dot(d,pole)/r,l=log(max(.05,r)/1.27),fall=smooth(.27695,.43328,r)*(1-smooth(.88,1.44,l));return fall*(.26*bell(max(0,l+.017)/.305)+bell((l-.61)/.362))*bell(h/.031)*(1-smooth(.089,.12,abs(h)))}};
}
return {RULE:FULL,H,ROW,AT,upward,planning,trip,worldOf,plan(start,place,W){const g=planning(start,place,W);for(;;){const r=g.next();if(r.done)return r.value&&trip(r.value)}}};
}
// Turning by a vector whose length is the angle, and the turn from one frame to another.
export const S5=x=>x<=0?0:x>=1?1:x*x*x*(10-x*(15-6*x));
export function turned(v,r){
 const a=Math.hypot(r[0],r[1],r[2]);if(a<1e-9)return v;const [x,y,z]=[r[0]/a,r[1]/a,r[2]/a],c=Math.cos(a),s=Math.sin(a),d=(x*v[0]+y*v[1]+z*v[2])*(1-c);
 return [v[0]*c+(y*v[2]-z*v[1])*s+x*d,v[1]*c+(z*v[0]-x*v[2])*s+y*d,v[2]*c+(x*v[1]-y*v[0])*s+z*d];
}
export function turnBetween(A,B){
 let x=0,y=0,z=0,c=-1;for(let i=0;i<3;i++){const a=A[i],b=B[i];x+=.5*(a[1]*b[2]-a[2]*b[1]);y+=.5*(a[2]*b[0]-a[0]*b[2]);z+=.5*(a[0]*b[1]-a[1]*b[0]);c+=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]}
 const s=Math.hypot(x,y,z),k=s>1e-7?Math.atan2(s,c/2)/s:1;return [x*k,y*k,z*k];
}

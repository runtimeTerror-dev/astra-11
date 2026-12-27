// What a flight looks like in numbers, and within what a natural one stays. For journeys out of src/fly/journey.js and for records of the page alike.
// A track: n pictures h seconds apart, in the axes of home, which do not turn with the chart: P place, N nose, U up of the craft; o the lens from the craft,
// R S F its axes, fov, shift; agl metres over ground, alt over the sea; on 1 while the autopilot flies; hold of the still view 0 to 1; warp.
const {PI,hypot,abs,min,max,sqrt,sin,cos,tan,acos,asin,atan2,exp,log,floor,round}=Math,deg=180/PI,clamp=(x,a,b)=>max(a,min(b,x));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len=a=>sqrt(dot(a,a)),mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>add(a,b,-1),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const LIMIT={spin:60,spinA:250,turn:45,slip:20,flown:0,bankOff:30,kick:.12,low:8,snap:1,stop:.12,camTurn:47,camTurnA:130,craftGo:.6,out:0,gas:.02,nox:1,settle:1.5,empty:1.05};
export const WHAT={spin:'nose and wings, degrees a second',spinA:'how fast that changes, degrees/s²',turn:'the path, degrees a second',slip:'nose off the motion, degrees',flown:'seconds flown more than 45 degrees off the nose',bankOff:'wings against the turn, degrees',kick:'thrust that comes at once',low:'least height over ground, m',snap:'attitude where the autopilot lets go, degrees',stop:'speed that ends at once',camTurn:'the lens, degrees a second',camTurnA:'how fast that changes, degrees/s²',craftGo:'the craft across the picture, heights a second',out:'seconds without the craft in the picture',gas:'gas it goes through',nox:'nearest to the middle of Nox, in radii',settle:'seconds until the picture holds after the craft does',empty:'seconds in one piece with nothing but stars, outside a jump'};
const GRAV=14,EASY=120; // the page's own weight, m/s², and the speed from which a turn is banked for no more than its rate
export function track(J,T,W,after=60){
 const n=T.n+after,A=J.AT,a=T.a,v=(k,c)=>[a[k*J.ROW+c],a[k*J.ROW+c+1],a[k*J.ROW+c+2]],x=(k,c)=>a[k*J.ROW+c],o={n,h:1/60,P:[],N:[],U:[],o:[],R:[],S:[],F:[],fov:[],shift:[],agl:[],alt:[],on:[],hold:[],warp:[]};
 // Who is let go under way glides on, and slows down as free flight does.
 const end=T.n-1,on=T.v1?mul(sub(v(end,A.P),v(end-1,A.P)),249):[0,0,0];
 for(let i=0;i<n;i++){const k=min(end,i),P=add(v(k,A.P),on,1-.996**max(0,i-end)),y=len(P)-W.R,F=v(k,A.ahead),S=v(k,A.up);
  o.P.push(P);o.N.push(v(k,A.N));o.U.push(v(k,A.U));o.o.push(v(k,A.o));o.R.push(cross(S,F));o.S.push(S);o.F.push(F);o.fov.push(x(k,A.fov));o.shift.push(x(k,A.shift));o.alt.push(y);o.agl.push(y<60000?y-W.ground(P):y);o.on.push(i<T.n-1?1:0);o.hold.push(x(k,A.of)===2?x(k,A.hold):0);o.warp.push(x(k,A.warp))}
 return o;
}
const turnOf=(A,B)=>{let r=[0,0,0];for(let i=0;i<3;i++)r=add(r,cross(A[i],B[i]),.5);const s=len(r),t=(dot(A[0],B[0])+dot(A[1],B[1])+dot(A[2],B[2])-1)/2;return s>1e-12?mul(r,atan2(s,t)/s):[0,0,0]};
const most=(a,from=0,to=a.length)=>{let m=-1;for(let i=from;i<to;i++)m=max(m,abs(a[i]));return m},part=(a,q)=>{const s=[...a].filter(isFinite).map(abs).sort((x,y)=>x-y);return s.length?s[min(s.length-1,floor(q*s.length))]:0};
const NX=32,NY=18;
// Share of the picture that planet, hole and the bright part of its disk fill, by straight rays.
function shows(T,i,W){
 const E=add(T.P[i],T.o[i]),X=T.R[i],Y=T.S[i],Z=T.F[i],ty=tan(T.fov[i]/deg/2),tx=ty*16/9,ee=dot(E,E)-W.R*W.R,h=mul(sub(E,W.hole),1/W.unit),hp=dot(h,W.pole);let n=0;
 for(let a=0;a<NX;a++)for(let b=0;b<NY;b++){
  let d=add(add(Z,X,((a+.5)/NX*2-1)*tx),Y,((b+.5)/NY*2-1-T.shift[i])*ty);d=mul(d,1/len(d));const q=dot(E,d);if(q<0&&q*q>ee){n++;continue}
  const c=-dot(h,d);if(c>0&&sqrt(max(0,dot(h,h)-c*c))<1){n++;continue}
  const t=-hp/dot(d,W.pole);if(t>0){const r=len(add(h,d,t));if(r>.45&&r<2.6)n++}}
 return n/NX/NY;
}
// up: the page's up at a place, which leans from the planet's to the disk's on the way out. free: it began in full flight. marks of the journey for a jump.
export function judge(T,W,upward,{free=false,marks={}}={}){
 const n=T.n,h=T.h,P=T.P,D={};for(const k of ['v','a','turn','climb','spin','spinA','slip','bank','want','kick','camTurn','camTurnA','cx','cy','front','go','bankOff','gas'])D[k]=new Float64Array(n);
 const V=[],A=[],w=[[0,0,0]],cw=[[0,0,0]];let was=null,lens=null;
 for(let i=0;i<n;i++){const a=max(0,i-1),b=min(n-1,i+1);V.push(mul(sub(P[b],P[a]),1/((b-a)*h)));A.push(i>0&&i<n-1?mul(add(sub(P[i+1],P[i]),sub(P[i-1],P[i])),1/h/h):[0,0,0])}
 for(let i=0;i<n;i++){
  const v=V[i],s=len(v),a=A[i],N=T.N[i],U=T.U[i],up=upward(P[i],W.lean(len(P[i])-W.R),W.pole);D.v[i]=s;D.a[i]=len(a);D.climb[i]=s>1?asin(clamp(dot(v,up)/s,-1,1))*deg:0;D.gas[i]=W.gas(P[i]);
  // What part of the thrust there is within a quarter of a second comes in one picture. Under 20 m/s², or a tenth of the speed in a second, nobody sees it.
  if(i>0){let most=max(20,.1*s);for(let j=max(0,i-15);j<=min(n-1,i+15);j++)most=max(most,len(A[j]));D.kick[i]=len(sub(a,A[i-1]))/most}
  const side=s>1?sub(a,mul(v,dot(a,v)/s/s)):[0,0,0];D.turn[i]=s>20?len(side)/s*deg:0;D.slip[i]=s>30?acos(clamp(dot(N,v)/s,-1,1))*deg:0;
  // How far the wings lean out of level, seen along the nose, and what a turn like this one asks for.
  D.bank[i]=D.want[i]=NaN;let lev=cross(up,N);const l=len(lev);
  if(l>.08){lev=mul(lev,1/l);D.bank[i]=atan2(dot(U,lev),dot(U,cross(N,lev)))*deg;
   if(s>20){let q=cross(up,mul(v,1/s));const m=len(q);if(m>.08){q=mul(q,1/m);const e=min(s,EASY);D.want[i]=clamp(atan2(dot(side,q)/s*e,max(.5*GRAV,GRAV+clamp(dot(side,cross(mul(v,1/s),q))/s*e,-99,99)))*deg,-75,75)}else D.want[i]=NaN}
   else D.want[i]=0}
  const M=[cross(U,N),U,N];if(was){w[i]=mul(turnOf(was,M),deg/h);D.spin[i]=len(w[i]);D.spinA[i]=i>1?len(sub(w[i],w[i-1]))/h:0}was=M;
  const K=[T.R[i],T.S[i],T.F[i]];if(lens){cw[i]=mul(turnOf(lens,K),deg/h);D.camTurn[i]=len(cw[i]);D.camTurnA[i]=i>1?len(sub(cw[i],cw[i-1]))/h:0}lens=K;
  const ty=tan(T.fov[i]/deg/2),c=mul(T.o[i],-1),z=dot(c,K[2]);D.front[i]=z>0?1:0;D.cx[i]=z>0?dot(c,K[0])/z/ty*9/16:9;D.cy[i]=z>0?dot(c,K[1])/z/ty+T.shift[i]:9;if(i>0)D.go[i]=hypot((D.cx[i]-D.cx[i-1])*16/9,D.cy[i]-D.cy[i-1])/2/h;
 }
 // The wings lead a turn by up to half a second, as by hand. Only what fits no turn near that moment counts, and nothing within 25 degrees of straight up or down.
 // In a jump there is no level.
 for(let i=0;i<n;i++){if(!(D.v[i]>60)||!isFinite(D.bank[i])||abs(D.climb[i])>65||T.warp[i]>.5)continue;let e=999;for(let j=max(0,i-9);j<=min(n-1,i+36);j++)if(isFinite(D.want[j]))e=min(e,abs(((D.bank[i]-D.want[j]+540)%360)-180));D.bankOff[i]=e<999?e:0}
 let a=0;while(a<n&&!(D.v[a]>1))a++;let b=n-1;while(b>0&&!(D.v[b]>1))b--;let e=b;for(let i=1;i<n;i++)if(T.on[i-1]&&!T.on[i])e=i;let still=n-1;while(still>0&&T.hold[still-1]>=.999)still--;
 const s=(k,x=a,y=b+1)=>D[k].slice(x,y),J={};
 // What free flight was just doing is nobody's fault on the journey: a roll dies down in the first half second, and who was falling sideways needs his time,
 // six seconds at most, till the nose is in the way.
 const calm=free?a+round(.5/h):a;let true_=calm;if(free)while(true_<min(n-2,a+round(6/h))&&D.slip[true_]>20)true_++;
 J.spin=most(D.spin,calm,min(n,b+2));J.spinA=part(s('spinA',calm+1),.995);J.turn=most(D.turn,a+20,b-3);J.slip=part(s('slip',true_),.95);J.flown=s('v',true_).reduce((x,v,i)=>x+(v>60&&D.slip[true_+i]>45?h:0),0);J.bankOff=part(s('bankOff',a+(free?360:240)),.98);
 J.kick=most(D.kick.map((x,i)=>T.warp[max(0,i-2)]>1e-6||T.warp[min(n-1,i+2)]>1e-6?0:x),max(2,a-2),min(n-1,b+4));
 J.low=1e9;for(let i=a+180;i<min(b,e)-150;i++)if(T.alt[i]<12000)J.low=min(J.low,T.agl[i]);
 J.snap=0;for(let i=max(1,e-1);i<=min(n-1,e+1);i++)J.snap=max(J.snap,(D.spin[i]-min(D.spin[max(1,e-4)],D.spin[min(n-1,e+4)]))/60);
 const ref=max(...s('v',max(0,e-61),e));let end=0;for(let i=e-1;i<min(n,e+3);i++)end=max(end,D.v[max(0,i-6)]-D.v[i]);J.stop=ref>1?end/ref:0;
 J.camTurn=most(D.camTurn,2,n);J.camTurnA=part(D.camTurnA.slice(3),.995);J.craftGo=part(D.go.slice(2),.998);J.out=0;for(let i=1;i<n;i++)if(T.on[i]&&(!D.front[i]||abs(D.cx[i])>1||abs(D.cy[i])>1))J.out+=h;
 J.gas=max(0,most(D.gas)-max(D.gas[0],D.gas[n-1]));J.nox=min(...P.map(len))/W.R;J.top=max(...D.v);J.time=still*h;J.settle=(still-min(n-1,b))*h;
 // Who flew away from everything when he asked has to be turned round first.
 J.empty=0;let run=0,met=!free;for(let i=0;i<n-60;i+=6){const t=i*h,there=shows(T,i,W)>=.005;met||=there||t>6;run=!met||there||marks.warp!==undefined&&t>=marks.charge+1&&t<marks.out?0:run+6*h;J.empty=max(J.empty,run)}
 J.bad=Object.keys(LIMIT).filter(k=>k==='low'||k==='nox'?J[k]<LIMIT[k]-(k==='nox'?1e-4:0):J[k]>LIMIT[k]+1e-9);return J;
}

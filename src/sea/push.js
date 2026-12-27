// How deep water answers a push, and the track of whoever pushes. Numbers only, no card and no page:
// tools/test/node/wash.mjs tries it.
//
// A blow of J pascal seconds on a strip b metres wide leaves waves J/(1000·sqrt(g·b))·f(y/b, t·sqrt(g/b)) high, a round one likewise.
// A hump that is let go leaves its height times f. So one table serves every width, height and speed.
export const G=9.81,ANSWER={n:256,far:32,long:48,bend:1.5};
const PI=Math.PI,clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
// The Bessel function J0, good to seven digits.
export function bessel(x){
 x=Math.abs(x);
 if(x<8){const y=x*x;return (57568490574+y*(-13362590354+y*(651619640.7+y*(-11214424.18+y*(77392.33017-y*184.9052456)))))/(57568490411+y*(1029532985+y*(9494680.718+y*(59272.64853+y*(267.8532712+y)))))}
 const z=8/x,y=z*z,a=x-.785398164;
 return Math.sqrt(.636619772/x)*(Math.cos(a)*(1+y*(-.001098628627+y*(.2734510407e-4+y*(-.2073370639e-5+y*.2093887211e-6))))-z*Math.sin(a)*(-.01562499995+y*(.1430488765e-3+y*(-.6911147651e-5+y*(.7621095161e-6-y*.934935152e-7)))));
}
// Across: distance over the width, 0 to far. Down: time, denser at the start. r strip and g round after a blow, b strip and a
// round after a hump. yields now and then, so that it can be spread over a few frames.
export function* answerTable(){
 const {n,far,long,bend}=ANSWER,M=200,K=5.2,d=new Float32Array(4*n*n),c=new Float32Array(M*n),j=new Float32Array(M*n),k=Float64Array.from({length:M},(_,m)=>(m+.5)/M*K),dk=K/M,s=Math.sqrt(2/PI);
 for(let m=0;m<M;m++)for(let i=0;i<n;i++){const y=i/(n-1)*far;c[m*n+i]=Math.cos(k[m]*y);j[m*n+i]=bessel(k[m]*y)}
 for(let row=0;row<n;row++){
  const T=(row/(n-1))**bend*long;
  for(let m=0;m<M;m++){
   const q=k[m],o=Math.sqrt(q),S=Math.exp(-.5*q*q-.004*q*q*T)*dk,a=-s*S*o*Math.sin(o*T),b=-S*q*o*Math.sin(o*T),e=s*S*Math.cos(o*T),f=S*q*Math.cos(o*T);
   if(S<1e-7)continue;
   for(let i=0,p=4*row*n,u=m*n;i<n;i++,u++){d[p++]+=a*c[u];d[p++]+=b*j[u];d[p++]+=e*c[u];d[p++]+=f*j[u]}
  }
  for(let i=0;i<n;i++){const w=1-smooth(.82,1,i/(n-1));for(let m=0;m<4;m++)d[4*(row*n+i)+m]*=w}
  if(row%16===15)yield;
 }
 return d;
}
export const answerOf=()=>{const g=answerTable();for(;;){const r=g.next();if(r.done)return r.value}};

// ---- What a craft does to the water below it.
// h: metres of air between its belly and the water, speed over the water, load: share of its weight that the air under it carries,
// rho: density of the air. In kilopascals. Below the hull the air is pressed together, more the faster it goes.
const WEIGHT=98,LONG=10,WIDE=8;
export const bodyPress=(h,speed,load=1,rho=1)=>(WEIGHT*load/((WIDE+.6*h)*(LONG+.6*h))+.0006*rho*speed*speed*Math.exp(-h/12)*smooth(8,40,speed))*reachOf(h);
export const reachOf=h=>1-smooth(5,26,h);
// One jet, h over the water: down: how steeply it points at it (sine), thrust in kilonewtons. It widens as it goes, so even one that
// blows level touches the water with its lower edge, some way behind. q: the wind it makes there, kPa. From 2 the surface ruffles,
// from 12 it is torn white. r: how wide it is there, far: how far from the mouth.
export const DRY=155,WET=170,WHITE=330; // what an engine gives at full thrust, what its burner adds, and what Double Boost adds to both
export function jetPress(h,down,thrust,out={q:0,r:.4,far:0}){
 const far=Math.max(0,h)/Math.max(.5,down+.42),r=.42+.08*far;
 out.far=far;out.r=r;out.q=thrust/(2*PI*r*r)*reachOf(h)*(.6+.4*smooth(0,.5,down));return out;
}
const tornBy=q=>Math.min(1,(q/12)**.75);

// ---- The track. Points as the craft passed them, newest first: close together behind it, further apart later on.
// Each: 0,1 place, 2,3 unit vector of the way, 4 time, 5 metres along the track, 6 half width of the push, 7 its blow in kPa s,
// 8-11 the blow of each jet, 12 how far out the inner and 13 the outer pair, 14 half width of a furrow, 15 white water of the jets,
// 16 white water of the hull, 17 spray, 18 metres a second it is thrown up with, 19 ruffled water around.
export const FIELDS=20,FINE=320,COARSE=320;
export function makeTrack(){
 const fine=new Float64Array(FIELDS*FINE),coarse=new Float64Array(FIELDS*COARSE),head=new Float64Array(FIELDS);
 const o={head,on:false,fine:0,coarse:0,s:0,seen:0,
  clear(){o.on=false;o.fine=o.coarse=0;at=0;far=0;skipped=0},
  // The head is where the craft is now. It is written anew in every frame and stays behind as a point now and then.
  move(x,z,dx,dz,t,v){
   const h=head;if(o.on){const l=Math.hypot(x-h[0],z-h[1]);if(l>900)o.clear();else o.s=(o.s+l)%4096}
   h[0]=x;h[1]=z;h[2]=dx;h[3]=dz;h[4]=t;h[5]=o.s;for(let i=6;i<FIELDS;i++)h[i]=v[i-6];o.on=true;
   const l=o.fine?FIELDS*((at-1+FINE)%FINE):-1,old=l<0?1e9:Math.hypot(x-fine[l],z-fine[l+1]),turn=l<0?1:dx*fine[l+2]+dz*fine[l+3];
   if(old<.6&&t-fine[l+4]<.4)return; // standing still
   if(old>4||t-fine[l+4]>.05||turn<.995)keep();
  },
  // Writes them as numbers for the card, places from the eye and ages in seconds. Gives back how many.
  write(out,ex,ez,now){
   if(!o.on)return o.seen=0;
   put(out,0,head,0,ex,ez,now);let n=1;
   for(let k=1;k<=o.fine;k++)if(put(out,n++,fine,(at-k+FINE)%FINE,ex,ez,now)>LIFE)return o.seen=n;
   for(let k=1;k<=o.coarse;k++)if(put(out,n++,coarse,(far-k+COARSE)%COARSE,ex,ez,now)>LIFE)return o.seen=n;
   return o.seen=n;
  }};
 let at=0,far=0,skipped=0;
 function keep(){
  if(o.fine===FINE){const i=FIELDS*at;if(skipped++%4===0){coarse.set(fine.subarray(i,i+FIELDS),FIELDS*far);far=(far+1)%COARSE;o.coarse=Math.min(COARSE,o.coarse+1)}}else o.fine++;
  fine.set(head,FIELDS*at);at=(at+1)%FINE;
 }
 return o;
}
export const LIFE=32; // seconds until nothing is left of it
function put(out,n,a,i,ex,ez,now){
 const p=FIELDS*n;i*=FIELDS;out[p]=a[i]-ex;out[p+1]=a[i+1]-ez;out[p+2]=a[i+2];out[p+3]=a[i+3];for(let k=5;k<FIELDS;k++)out[p+k]=a[i+k];
 return out[p+4]=now-a[i+4];
}
// Where a point of the spray is, a seconds after it was thrown with u metres a second, held back by the air with k a second:
// [metres to the side, metres up]
export const thrown=(ux,uy,k,a)=>{const e=(1-Math.exp(-k*a))/k;return [ux*e,(uy+G/k)*e-G/k*a]};

// ---- What all of this leaves behind: the track at speed, rings when it is slow. o is filled in anew by the caller in every frame:
// {x,y,z: middle of the hull, belly: how far below it the hull ends, dx,dz: unit vector of the way on the chart, speed, load, rho,
//  stir: how much its engines raise when it is slow, .08 at rest, 1 when it climbs or thrusts, over: how much of Double Boost there is,
//  jet: [{side: metres right of the middle, back: metres behind it, y, down: sine downward, thrust: kN}, x4], sea(x,z): height of the water}
export const RINGS=129,RING=12;
const NOSE=3.5; // metres before its middle where the push begins
const each4=[0,1,2,3];
// Water gives way sideways long before a hollow is as deep as it is wide: a blow of J on a metres leaves waves of a quarter of its width at the most.
const gentle=(J,a)=>{const most=.24*a*Math.sqrt(G*a);return J/(1+J/most)};
export function makeWash(luck=Math.random){
 const track=makeTrack(),v=new Float64Array(FIELDS-6),rings=Array.from({length:RINGS-1},()=>({t:-1e9,x:0,z:0,a:1,J:0,hump:0,foam:0,ruff:0,r0:1,run:0,mist:0,lasts:4})),hit=each4.map(()=>({q:0,r:.4,far:0}));
 const w={track,rings,hit,press:0,air:99,wide:3,over:0,fast:0,slow:0,stir:0,creep:0,spray:0,crown:0,throwUp:8,white:0,count:0,x:0,z:0,
  clear(){track.clear();for(const r of rings)r.t=-1e9;w.press=w.spray=w.white=w.crown=0;next=0;owed=ran=0;quiet=9},
  // Something fell in or a wave struck: size in metres, 1 is a man, 5 a craft.
  splash(x,z,size,t,blow=0){const r=take(x,z,t);r.a=.45*size+.2;r.J=blow;r.hump=-Math.min(2.2,.42*size);r.foam=Math.min(1.2,.5+.25*size);r.ruff=1;r.r0=.5*size;r.run=1.2+1.1*size;r.mist=.12*size;r.lasts=3+1.2*size},
  go(o,dt,t){
   w.x=o.x;w.z=o.z;const h=w.air=Math.max(.05,o.y-o.belly-o.sea(o.x,o.z)),P=w.press=bodyPress(h,o.speed,o.load,o.rho),fast=w.fast=smooth(12,30,o.speed),slow=w.slow=1-smooth(9,26,o.speed),b=w.wide=h<26?2.6+.28*h:Math.min(9.9,w.wide),U=Math.max(8,o.speed); // out of reach the width stays what it was: after a fall into the sea it would leap to hundreds of metres
   let most=0,sum=0,inner=9,outer=0,r=0;
   for(const i of each4){const j=o.jet[i],q=jetPress(Math.max(.05,j.y-o.sea(o.x-o.dx*j.back,o.z-o.dz*j.back)),j.down,j.thrust*o.rho,hit[i]);most=Math.max(most,q.q);sum+=q.q**1.5;r=Math.max(r,q.r);inner=Math.min(inner,Math.abs(j.side));outer=Math.max(outer,Math.abs(j.side))}
   // The stream that lands first lies between the two of the other pair and turns them outward.
   if(outer<inner*1.6){outer*=1.5;inner*=.62}
   const stir=w.stir=Math.min(1.2,o.stir??1),creep=w.creep=smooth(3,10,o.speed);w.white=tornBy(most);w.crown=smooth(.3,1,P)*slow*stir;
   // Double Boost: the furrows are a trench, what is thrown out of it stands twice as high, and white water is written as more than all of it.
   const over=w.over=o.over||0;w.spray=Math.min(1.5+over,(.055*P**1.5+.0006*sum)*(1+.5*over));w.throwUp=Math.min(25+17*over,3+.21*U)*(.6+.4*Math.min(1,w.spray));
   // A road does not begin with a wall across it. The first metres of a run whiten the water little by little, and the sheets need longer still to stand.
   ran=P>.02&&fast>0?ran+o.speed*dt:0;const begun=smooth(0,30,ran),stands=smooth(6,110,ran);
   v[0]=b;v[1]=P*LONG/U*fast*(1+1.5*over);for(const i of each4)v[2+i]=.22*hit[i].q*5*hit[i].r/U*fast*(1+.8*over);v[6]=inner;v[7]=outer;v[8]=clamp(.5*r+.2,.5,1.5);v[9]=w.white*fast*begun*(1+.9*over);
   v[10]=smooth(1.2,6.5,P)*fast*begun;v[11]=w.spray*fast*stands;v[12]=w.throwUp;v[13]=smooth(.02,.45,P)*fast*begun;
   // From high up nothing is written. One empty point ends the ribbon.
   const some=v[1]>1e-4||v[2]+v[3]+v[4]+v[5]>1e-4;quiet=some?0:quiet+dt;if(quiet<.3||track.on&&quiet<LIFE)track.move(o.x+o.dx*NOSE*fast,o.z+o.dz*NOSE*fast,o.dx,o.dz,t,v);else if(track.on)track.clear();
   // Slow, the push has time to spread to all sides. It is never quite steady, so rings run out from under it.
   owed+=dt;if(slow>.01&&P>.015&&owed>=.24){
    const d=Math.min(owed,.4),g=1+.7*(luck()-.5);owed=0;let k=take(o.x,o.z,t),wild=smooth(.15,1,P)*slow*(.45+.55*Math.min(1,stir));
    k.a=2+.33*h;k.J=gentle(P*d*g*slow*5.2/Math.sqrt(P+.2),k.a);k.hump=0;k.foam=(.05+.09*creep)*wild*(.5+luck());k.ruff=.30*smooth(.02,.5,P)*slow;k.r0=1.25*k.a;k.run=9*Math.sqrt(P)*(.8+.4*luck());k.mist=.06*wild*wild;k.lasts=2.6+3.4*creep;
    // Two of the streams by turns, for four would be too much to draw.
    turn=turn+1&3;const j=o.jet[turn],q=hit[turn];if(q.q>1){k=take(o.x-o.dx*(j.back+q.far)+o.dz*j.side,o.z-o.dz*(j.back+q.far)-o.dx*j.side,t);k.a=Math.max(.7,.8*q.r);k.J=gentle(.22*q.q*d*g*slow*2,k.a);k.hump=0;k.foam=tornBy(q.q)*slow*(.08+.15*Math.min(1,stir));k.ruff=.5*slow;k.r0=q.r;k.run=1.6*Math.sqrt(q.q);k.mist=.10*tornBy(q.q)*slow;k.lasts=3.4}
   }else if(owed>.5)owed=.24;
  },
  // Rings as numbers for the card. Those that nobody can see any more are left out.
  write(out,ex,ez,now){let n=0;
   // The hollow right under it, which goes along.
   if(w.press>.02){out.fill(0,0,RING);out[0]=w.x-ex;out[1]=w.z-ez;out[2]=w.wide*.8;out[5]=-Math.min(.55,.05*w.press**.8);out[9]=1;out[11]=1;n=1}
   for(const r of rings){const age=now-r.t;if(age<0||age>10)continue;const p=RING*n++,end=1-smooth(7.5,10,age),run=1-Math.exp(-.75*age);
   out[p]=r.x-ex;out[p+1]=r.z-ez;out[p+2]=r.a;out[p+3]=age;out[p+4]=r.J*end;out[p+5]=r.hump*end;out[p+6]=r.foam*end;out[p+7]=r.ruff;out[p+8]=r.r0+r.run*run;out[p+9]=.35*r.a+.5+.55*r.run*run;out[p+10]=r.mist*end;out[p+11]=r.lasts}return w.count=n}};
 let next=0,owed=0,turn=0,quiet=9,ran=0;
 const take=(x,z,t)=>{const r=rings[next];next=(next+1)%(RINGS-1);r.x=x;r.z=z;r.t=t;return r};
 return w;
}

// A glowing cloud: gas so full of hot ash that it is heavier than the air. When a column can no longer carry itself it falls back, and this
// runs down the slopes, finds the valleys, draws in air, drops its ash and at last is light enough to rise. It is worked out once, over the
// real heights, as a layer with one speed (finite volumes that keep still water still, after Audusse; fluxes after Lax and Friedrichs), and
// picture, force, heat and sound all ask the same numbers. The work is done in a worker, a little ahead of the flight.

// Everything in here runs over there and must not need anything from outside.
export const BALL=16; // numbers to a ball, for the card (billows.glsl.js says which)
export function solver(){
 const G=9.81,ROCK=2400,GAS=.45,AIR=1; // kg/m³
 let n,dx,z,height,h,u,w,m,p,g,c,dh,du,dw,dm,box,t,src; // the layer: thickness, speeds, ash
 let S,N,U,W,C,K,most,came,fed,heat,around,wind; // the smoke over it
 let lift,owed,ball,live,mid,seed,posts; // the billows that one sees of it
 const MOST=7600,OWN=28;
 // z: heights, n to a side, dx metres apart. src: {i: cells of the ring where it lands, x, z: the way it leaves them, thick, speed, dust, from, to: seconds}.
 function init(o){
  n=o.n;dx=o.dx;z=height=o.z;src=o.src;wind=o.wind||[0,0];t=o.t||0;const A=()=>new Float32Array(n*n);h=A();u=A();w=A();m=A();p=A();g=A();c=A();dh=A();du=A();dw=A();dm=A();
  S=A();N=A();U=A();W=A();C=A();K=A();most=A();came=A();fed=A();heat=A();around=null;
  owed=A().fill(-1);ball=new Float32Array(MOST*OWN);live=0;posts=[];mid=o.mid||[n*dx/2,0,n*dx/2];seed=(o.seed||7)|0;
  // Smoke does not rise equally fast everywhere.
  lift=A();for(let y=0,i=0;y<n;y++)for(let x=0;x<n;x++,i++){const a=waves(x*dx/1500,y*dx/1500),c=waves(x*dx/560+40,y*dx/560);lift[i]=.42+1.15*Math.pow(.62*a+.38*c,1.5)}
  let a=n,b=0,d=n,e=0;for(const s of src)for(const i of s.i){const x=i%n,y=(i/n)|0;a=Math.min(a,x);b=Math.max(b,x);d=Math.min(d,y);e=Math.max(e,y)}box=[a-2,b+2,d-2,e+2];
 }
 function step(most){
  const [a,b,d,e]=box;let top=8;
  // u and w are speeds between steps.
  for(let y=d;y<=e;y++)for(let i=y*n+a,q=y*n+b;i<=q;i++){
   const H=h[i];if(H<.05){u[i]=w[i]=p[i]=0;g[i]=.2;c[i]=0;continue}
   let s=Math.hypot(u[i],w[i]);if(s>210){const k=210/s;u[i]*=k;w[i]*=k;s=210}
   const f=p[i]=Math.min(.05,Math.max(0,m[i]/H)),r=f*ROCK+(1-f)*GAS;g[i]=G*Math.min(1,Math.max(.02,(r-AIR)/r));c[i]=Math.sqrt(g[i]*H);if(s+c[i]>top)top=s+c[i];
  }
  const dt=Math.min(.29*dx/top,.6,most),l=dt/dx;
  for(let y=d-1;y<=e+1;y++){const i=y*n;dh.fill(0,i+a-1,i+b+2);du.fill(0,i+a-1,i+b+2);dw.fill(0,i+a-1,i+b+2);dm.fill(0,i+a-1,i+b+2)}
  for(let k=0;k<2;k++){
   const o=k?n:1,V=k?w:u,W=k?u:w,DV=k?dw:du,DW=k?du:dw;
   for(let y=d-k;y<=e;y++)for(let i=y*n+a-1+k,q=y*n+b;i<=q;i++){
    const j=i+o,hi=h[i],hj=h[j];if(hi<.05&&hj<.05)continue;
    const zf=Math.max(z[i],z[j]),L=Math.max(0,hi+z[i]-zf),R=Math.max(0,hj+z[j]-zf),vi=V[i],vj=V[j],gi=g[i],gj=g[j],s=Math.max(Math.abs(vi)+Math.sqrt(gi*L),Math.abs(vj)+Math.sqrt(gj*R)),A=.5*(vi+s)*L,B=.5*(vj-s)*R,pa=.5*gi*L*L,pb=.5*gj*R*R,P=.5*(pa+pb);
    const F=A+B,X=A*vi+B*vj,Y=A*W[i]+B*W[j],M=A*p[i]+B*p[j];
    dh[i]-=F;dh[j]+=F;DV[i]-=X+P-pa;DV[j]+=X+P-pb;DW[i]-=Y;DW[j]+=Y;dm[i]-=M;dm[j]+=M;
   }
  }
  let x0=n,x1=0,y0=n,y1=0;
  for(let y=Math.max(2,d-1);y<=Math.min(n-3,e+1);y++)for(let i=y*n+Math.max(2,a-1),q=y*n+Math.min(n-3,b+1);i<=q;i++){
   const H0=h[i];if(H0<.05&&dh[i]<=0)continue;
   let H=Math.max(0,H0+l*dh[i]),M=Math.max(0,m[i]+l*dm[i]),qu=H0*u[i]+l*du[i],qw=H0*w[i]+l*dw[i];
   if(H<.05){h[i]=H;m[i]=M;u[i]=w[i]=0;if(H>.002){const x=i%n;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}continue}
   let U=qu/H,Q=qw/H,s=Math.hypot(U,Q),f=Math.min(.05,M/H);
   // It draws in air at its top, the less the heavier it lies; its ash settles; the ground holds it.
   const Ri=g[i]*H/Math.max(s*s,.01);if(H>.3){const n1=H+dt*.075/(1+27*Ri)*s;qu=U*H;qw=Q*H;H=n1;U=qu/H;Q=qw/H}
   M-=Math.min(M,dt*.6*f);const k=1/(1+dt*.014*s/Math.max(H,1));U*=k;Q*=k;
   // Lighter than the air: it rises and is gone from here.
   if(M/H<.0005){const f1=Math.exp(-dt/5);H*=f1}
   h[i]=H;m[i]=M;u[i]=U;w[i]=Q;const x=i%n;if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
  }
  for(const s of src)if(t>=s.from&&t<s.to){const k=Math.min(1,(t-s.from)/(s.soft||3)+.3);for(let q=0;q<s.i.length;q++){const i=s.i[q],x=i%n,y=(i/n)|0;if(h[i]<s.thick*k||!s.gentle){h[i]=Math.max(h[i],s.thick*k);m[i]=h[i]*s.dust;u[i]=s.x[q]*s.speed;w[i]=s.z[q]*s.speed}if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}}
  if(x1>=x0)box=[Math.max(2,x0-2),Math.min(n-3,x1+2),Math.max(2,y0-2),Math.min(n-3,y1+2)];
  t+=dt;return dt;
 }
 // The smoke that stands over it. The layer feeds it; it rises the faster the hotter the ash, stays when the layer has gone by, spreads,
 // is carried off by the wind and thins out. Over water it is steam as well, whiter and quicker to rise.
 function smoke(dt){
  const [a,b,d,e]=box;if(b>=a)around=around?[Math.min(around[0],a-2),Math.max(around[1],b+2),Math.min(around[2],d-2),Math.max(around[3],e+2)]:[a-2,b+2,d-2,e+2];
  if(!around)return;const A=around;A[0]=Math.max(2,A[0]);A[1]=Math.min(n-3,A[1]);A[2]=Math.max(2,A[2]);A[3]=Math.min(n-3,A[3]);
  const kx=wind[0]*dt/dx,kz=wind[1]*dt/dx,cool=Math.exp(-dt/22),stop=Math.exp(-dt/9);
  for(let y=A[2];y<=A[3];y++)for(let x=A[0];x<=A[1];x++){
   const i=y*n+x,H=h[i],f=H>3?m[i]/H:0,wet=f>.0005,s0=S[i],i1=i-1,i2=i+1,i3=i-n,i4=i+n;
   // Its neighbours, more of those from where the wind comes.
   const more=(S[i1]+S[i2]+S[i3]+S[i4])*.25,blown=(kx>0?S[i1]-s0:s0-S[i2])*kx+(kz>0?S[i3]-s0:s0-S[i4])*kz;let s=s0+.10*(more-s0)+blown*.6;
   if(wet){if(H>most[i])most[i]=H;fed[i]=t;if(!came[i])came[i]=Math.max(t,.01);heat[i]=Math.max(heat[i]*cool,Math.min(1,f/.006)*Math.exp(-(t-came[i])/45));U[i]=u[i];W[i]=w[i]}
   else{heat[i]*=cool;if(came[i]){U[i]=U[i]*stop+wind[0]*(1-stop);W[i]=W[i]*stop+wind[1]*(1-stop)}
    // Air that stands before it already has its speed, for the smoke bulges out over the edge.
    else{const c=(U[i1]!==0)+(U[i2]!==0)+(U[i3]!==0)+(U[i4]!==0);if(c){U[i]=(U[i1]+U[i2]+U[i3]+U[i4])/c;W[i]=(W[i1]+W[i2]+W[i3]+W[i4])/c}}}
   const sea=z[i]<=.5,old=t-fed[i];if(most[i]>0){const top=Math.min(sea?1700:1500,(sea?22:14)*most[i])*lift[i];s+=(top-s)*dt/(sea?28:52)*(old<30?1:Math.exp(-(old-30)/40))}
   if(wet&&s<2.2*H+25)s=2.2*H+25;N[i]=s<.5?0:s;
   C[i]=came[i]?Math.exp(-Math.max(0,old-25)/60):Math.max(C[i]*.98,.96*Math.max(C[i1],C[i2],C[i3],C[i4]));K[i]+=((sea&&wet?1:0)-K[i])*Math.min(1,dt/(wet?6:40));
  }
  const q=S;S=N;N=q;
 }
 // Evenly spread luck, the same again from the same seed. And hills of it.
 const luck=()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296};
 function waves(x,y){const h=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s)},i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);return (h(i,j)*(1-u)+h(i+1,j)*u)*(1-v)+(h(i,j+1)*(1-u)+h(i+1,j+1)*u)*v}
 // How far a place has the cloud behind it: 0 while it comes, 1 when the layer has gone by.
 const gone=i=>came[i]?Math.max(ease(5,42,t-fed[i]),.8*ease(20,75,t-came[i])):0;
 const ease=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
 const of=(A,x,z)=>{const u=Math.min(n-2.001,Math.max(1,x/dx-.5)),v=Math.min(n-2.001,Math.max(1,z/dx-.5)),i=u|0,j=v|0,a=u-i,c=v-j,k=j*n+i;return (A[k]*(1-a)+A[k+1]*a)*(1-c)+(A[k+n]*(1-a)+A[k+n+1]*a)*c};
 // ---- The billows. A ball is born where the smoke is new or has room, rides with it, turns, grows with it and sinks back into it.
 // Of a ball: 0-3 place and radius a moment ago, 4-7 now, 8, 9 how far it has rolled, 10 luck, 11 how dense, 12, 13 its brow, 14 heat, 15 steam;
 // 16 age, 17 life, 18 how high in the smoke, 19 how high the smoke is to it, 20 its share of that, 21-23 speed, 24 kind, 25 how fast it goes along, 26 how free it stands.
 // Kinds: 0 rides on the current, 1 falls out of the column, 2 climbs out of the smoke.
 function born(kind,x,y,z,o){
  if(live>=MOST)return;const k=OWN*live++;ball.fill(0,k,k+OWN);ball[k]=ball[k+4]=x;ball[k+1]=ball[k+5]=y;ball[k+2]=ball[k+6]=z;ball[k+8]=ball[k+9]=luck()*4;ball[k+10]=luck()*.999+2*kind;ball[k+16]=-o.wait||0;ball[k+17]=o.life;ball[k+18]=o.q||0;ball[k+19]=o.s||0;ball[k+20]=o.rel;
  ball[k+12]=o.bx||0;ball[k+13]=o.bz||0;ball[k+21]=o.vx||0;ball[k+22]=o.vy||0;ball[k+23]=o.vz||0;ball[k+24]=kind;ball[k+25]=o.pace||.66+.28*luck();ball[k+26]=kind?1:o.free||0;
 }
 function swarm(dt){
  for(let i=0;i<live;){
   const k=OWN*i,age=ball[k+16]+=dt,life=ball[k+17];if(age>life){live--;if(i<live)ball.copyWithin(k,OWN*live,OWN*live+OWN);continue}
   i++;ball[k]=ball[k+4];ball[k+1]=ball[k+5];ball[k+2]=ball[k+6];ball[k+3]=ball[k+7];ball[k+8]=ball[k+9];
   let x=ball[k+4],z=ball[k+6],R=0;const kind=ball[k+24],u=Math.max(0,age)/life,end=ease(.68,1,u);
   if(kind<.5){
    const vx=of(U,x,z),vz=of(W,x,z),f=ball[k+25];x+=vx*f*dt;z+=vz*f*dt;const s=ball[k+19]+=(of(S,x,z)-ball[k+19])*(1-Math.exp(-dt/1.6)),a=ease(0,Math.min(2.2,.3*life),age);
    R=ball[k+20]*Math.min(s,1400)*(.25+.75*a)*(1-.3*end);ball[k+5]=of(height,x,z)+ball[k+18]*s-R*(1+.55*end);ball[k+9]+=dt*(4+.16*Math.hypot(vx,vz))/Math.max(R,14);
    // Where the smoke ends before it, it is a ball in the air. Elsewhere only its back is seen.
    const D=Math.max(110,1.3*R);ball[k+26]+=((of(S,x+ball[k+12]*D,z+ball[k+13]*D)<.5*s?1:0)-ball[k+26])*(1-Math.exp(-dt/.9));
    ball[k+11]=Math.min(1,1.25*of(C,x,z))*(1-end*end*.35)*ease(40,150,s);ball[k+14]=of(heat,x,z);ball[k+15]=of(K,x,z);
   }else if(kind>1.5){
    // Hot smoke that has lost its ash climbs by itself, spreads and leans over with the wind. When it is tired it sinks into what is round it.
    const w=Math.exp(-dt/11);ball[k+22]=ball[k+22]*w+3*(1-w);ball[k+21]=ball[k+21]*w+wind[0]*1.6*(1-w);ball[k+23]=ball[k+23]*w+wind[1]*1.6*(1-w);x+=ball[k+21]*dt;z+=ball[k+23]*dt;ball[k+5]+=ball[k+22]*dt;
    R=ball[k+20]*(.42+.58*ease(0,.7*life,age));ball[k+9]+=dt*(5+ball[k+22])/Math.max(R,14);ball[k+11]=1-ease(.6,1,u);ball[k+14]=0;
   }else{
    x+=ball[k+21]*dt;z+=ball[k+23]*dt;ball[k+5]+=ball[k+22]*dt;ball[k+22]-=7.5*dt;const h=of(height,x,z);R=ball[k+20]*(.45+.55*ease(0,4,age))*(1-.4*end);if(ball[k+5]<h+R*.2){ball[k+5]=h+R*.2;ball[k+16]=Math.max(age,life*.7)}
    ball[k+9]+=dt*18/Math.max(R,14);ball[k+11]=1;ball[k+14]=.8;
   }
   ball[k+4]=x;ball[k+6]=z;ball[k+7]=R;
  }
  for(const s of src)if(s.curtain&&t>s.from-9&&t<s.to-4)curtain(s,dt);
  if(!around)return;const [a0,a1,d0,d1]=around;towers(dt);
  for(let y=d0;y<=d1;y++)for(let x=a0;x<=a1;x++){
   const i=y*n+x,s=S[i];if(s<60||C[i]<.25)continue;const s1=Math.min(Math.max(s,150),1300);
   // They come in families: a large one, and smaller ones that sit on its brow and ride with it. Three large ones deep, more where it
   // stands steep. None of them lies so deep that only a flat cap of it would be seen. Where it is old, few are born, large ones alone.
   const edge=Math.min(S[i-1],S[i+1],S[i-n],S[i+n],S[i-2],S[i+2],S[i-2*n],S[i+2*n])<.45*s,old=gone(i),need=Math.min(.34,dx*dx/(3.14*.17*s1*s1)*(edge?2.8:2.1))*(1-.45*old),life=(5.5+s1/30)*(1+.5*old);
   if(owed[i]<0)owed[i]=need+luck();else owed[i]+=need/life*dt;
   while(owed[i]>=1){
    owed[i]--;const h=luck();
    // Its brow looks out of the smoke, and the way it goes.
    let gx=-(S[i+1]+z[i+1]-S[i-1]-z[i-1])/(2*dx),gz=-(S[i+n]+z[i+n]-S[i-n]-z[i-n])/(2*dx);const v=Math.hypot(U[i],W[i])||1,k=.5*Math.min(1,v/30);gx+=U[i]/v*k+.5*(luck()-.5);gz+=W[i]/v*k+.5*(luck()-.5);const l=Math.sqrt(1+gx*gx+gz*gz);
    const X=(x+luck())*dx,Z=(y+luck())*dx,far=s1/Math.min(s,1300),R=(edge?.20+.40*h*h:.17+.52*h*h)*(1+.30*old),q=edge?1.3*R*far+.55*luck():.95+.32*luck(),long=life*(.7+.6*luck()),wait=luck()*dt,pace=.66+.28*luck(),nx=gx/l,ny=1/l,nz=gz/l;
    born(0,X,z[i]+(q-.3)*s,Z,{life:long,q,s,rel:R*far,bx:nx,bz:nz,wait,pace,free:edge?1:0});
    if(live>.90*MOST)continue;
    for(let j=Math.round((edge?7:5.5)*(1-.75*old)*(.5+.9*luck())*(.5+1.1*h));j>0;j--){
     // Out of the brow and round it, the smaller ones further to the sides.
     const a=6.283*luck(),k=.25+1.15*Math.sqrt(luck()),r=R*((edge?.20:.13)+.42*luck()**1.8)*(1.15-.25*k),e=nx+k*Math.cos(a),f=ny+k*Math.sin(a)*.9,g=nz+k*(Math.cos(a)*-nx+Math.sin(a)*.45),m=Math.hypot(e,f,g)||1,o=R*(.72+.22*luck()),up=Math.max(-.2,f/m),near=Math.min(s1,1300);
     born(0,X+e/m*o*near,z[i]+(q-.3)*s,Z+g/m*o*near,{life:long*(.75+.25*luck()),q:q-R*far+up*o*far+r*far,s,rel:r*far,bx:e/m*.9,bz:g/m*.9,wait:wait+1.2*luck(),pace:pace-.05*up*luck(),free:edge?1:0});
    }
   }
  }
 }
 // Behind the front, where much has settled already, the smoke breaks out upward: towers that stand for half a minute, one clot above the other.
 function towers(dt){
  const [a0,a1,d0,d1]=around;
  for(let q=0;q<5;q++){
   const x=a0+(luck()*(a1-a0+1)|0),y=d0+(luck()*(d1-d0+1)|0),i=y*n+x,since=t-came[i];if(!came[i]||since<5||since>34||S[i]<95||heat[i]<.2||posts.length>13||luck()>.55*lift[i])continue;
   const X=(x+luck())*dx,Z=(y+luck())*dx;if(posts.some(p=>Math.hypot(p.x-X,p.z-Z)<330))continue;posts.push({x:X,z:Z,age:0,life:16+26*luck(),wait:0,big:.6+.8*luck()});
  }
  for(let k=posts.length;k--;){
   const p=posts[k],u=(p.age+=dt)/p.life;if(u>1){posts.splice(k,1);continue}const U1=of(U,p.x,p.z),W1=of(W,p.x,p.z);p.x+=.5*U1*dt;p.z+=.5*W1*dt;if((p.wait-=dt)>0)continue;p.wait=.75+.7*luck();
   const s=of(S,p.x,p.z),a=6.283*luck(),r=30*luck(),v=(17+20*luck())*p.big*(1-.6*u);
   born(2,p.x+Math.cos(a)*r,of(height,p.x,p.z)+.62*s,p.z+Math.sin(a)*r,{life:11+9*luck(),rel:Math.min(210,(62+.20*s)*p.big*(.75+.5*luck())),vx:.45*U1+4*(luck()-.5),vy:v,vz:.45*W1+4*(luck()-.5),bx:.3*Math.cos(a),bz:.3*Math.sin(a),wait:luck()*dt});
  }
 }
 // What the column can no longer carry comes down all round its foot, in tongues.
 function curtain(s,dt){
  for(let owe=15*dt+luck();owe>=1;owe--){
   const j=(luck()*s.i.length)|0,sx=s.x[j],sz=s.z[j],e=luck()-.5,cx=sx-sz*e*.7,cz=sz+sx*e*.7,q=luck(),y=40+430*q*q,r=60+130*luck()+90*(1-q),v=30+30*luck();
   born(1,mid[0]+cx*r,mid[1]+y,mid[2]+cz*r,{life:9+4*luck(),rel:62+120*luck()*(1-.5*q),vx:cx*v,vy:4+20*luck(),vz:cz*v,bx:cx*.8,bz:cz*.8,wait:luck()*dt});
  }
 }
 // The speed that the pattern on the smoke is carried with: a mean over half a kilometre, in which only what runs counts, and which reaches
 // out over the edge. With the speed of each place itself the pattern would be drawn out into lines wherever fast lies beside slow.
 function wideSpeed(a,b,d,e){
  const w=b-a+1,h=e-d+1,o=[new Float32Array(w*h),new Float32Array(w*h),new Float32Array(w*h)],line=new Float32Array(Math.max(w,h)),R=5;
  for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k++){const i=(y+d)*n+x+a,v=Math.hypot(U[i],W[i]),q=S[i]>1||C[i]>.03?.02+Math.min(1,v/30):0;o[0][k]=U[i]*q;o[1][k]=W[i]*q;o[2][k]=q}
  // Twice a running mean in each direction.
  for(const A of o)for(let pass=0;pass<2;pass++){
   for(let y=0;y<h;y++){let s=0;for(let x=-R;x<w;x++){if(x+R<w)s+=A[y*w+x+R];if(x-R-1>=0)s-=line[x-R-1];if(x>=0){line[x]=A[y*w+x];A[y*w+x]=s}}}
   for(let x=0;x<w;x++){let s=0;for(let y=-R;y<h;y++){if(y+R<h)s+=A[(y+R)*w+x];if(y-R-1>=0)s-=line[y-R-1];if(y>=0){line[y]=A[y*w+x];A[y*w+x]=s}}}
  }
  for(let k=0;k<w*h;k++){const q=o[2][k];o[0][k]=q>1e-6?o[0][k]/q:0;o[1][k]=q>1e-6?o[1][k]/q:0}
  return o;
 }
 // What there is now, for the cells round it alone: height of the smoke, its speed east and north, thickness of the layer; then how dense the
 // smoke is, how hot at its foot, how much of it steam, and the share of ash in the layer.
 function told(){
  // The balls as the card wants them, counted from the vent.
  const B=new Float32Array(16*live);for(let i=0;i<live;i++){const k=OWN*i,q=16*i;for(let j=0;j<16;j++)B[q+j]=ball[k+j];B[q+15]=Math.min(1,B[q+15])+2*Math.round(31*ball[k+26]);for(const j of [0,4]){B[q+j]-=mid[0];B[q+j+1]-=mid[1];B[q+j+2]-=mid[2]}}
  if(!around)return {t,box:null,wet:0,far:0,balls:B,live};
  // For the card: how high the thin smoke stands, how much of it a metre has, heat, steam. Before and under the balls it is a low, dense
  // skirt; when the layer has gone by it stands as high as they do. And how high the body is (no wall stands at
  // its edge, there the balls stand free), how fast it goes, and how dense it still is.
  const a=Math.max(2,around[0]-3),b=Math.min(n-3,around[1]+3),d=Math.max(2,around[2]-3),e=Math.min(n-3,around[3]+3),W0=b-a+1,H0=e-d+1,go=wideSpeed(a,b,d,e),o=new Float32Array(4*W0*H0),o2=new Float32Array(4*W0*H0),o3=new Float32Array(4*W0*H0),o4=new Float32Array(4*W0*H0);let high=0;let k=0,wet=0,far=0,left=0;
  for(let y=d;y<=e;y++)for(let x=a;x<=b;x++,k+=4){
   const i=y*n+x,q=h[i]>3&&m[i]/h[i]>.0005;o[k]=S[i];o[k+1]=U[i];o[k+2]=W[i];o[k+3]=q?h[i]:0;const past=gone(i),s1=S[i];o3[k]=s1>1?(26+.20*s1)*(1-past)+1.1*s1*past:0;o3[k+1]=C[i]*Math.min(1,s1/12)*(.016*(1-past)+(.0014+.3/(s1+120))*past);o3[k+2]=heat[i]*(1-past);o3[k+3]=K[i];{let e1=s1;for(let v=-2;v<3;v++)for(let u=-2;u<3;u++){const j=i+v*n+u;if(S[j]<e1)e1=S[j]}o4[k]=C[i]>.03?s1*ease(-.05,.85,e1/Math.max(s1,1)):0}o4[k+1]=go[0][k>>2];o4[k+2]=go[1][k>>2];o4[k+3]=C[i]*(1-.45*past);if(z[i]+o3[k]>high)high=z[i]+o3[k];o2[k]=C[i];o2[k+1]=heat[i];o2[k+2]=K[i];o2[k+3]=q?m[i]/h[i]:0;
   if(S[i]>5&&C[i]>left)left=C[i];if(q){wet++;const r=Math.hypot(x+.5-n/2,y+.5-n/2)*dx;if(r>far)far=r}}
  return {t,box:[a,d,W0,H0],d:o,e:o2,veil:o3,flow:o4,high,wet,far,left,balls:B,live};
 }
 return {init,step,smoke,swarm,told,now:()=>t};
}
// Heights for the solver, half as many as the site has, and where things land on them.
export function ground(site){
 const n=site.n/2,s=site.n,z=new Float32Array(n*n);
 for(let b=0,k=0;b<n;b++)for(let a=0;a<n;a++,k++){const q=2*b*s+2*a;z[k]=Math.max(0,(site.h[q]+site.h[q+1]+site.h[q+s]+site.h[q+s+1])/4)}
 return {n,dx:site.cell*2,z};
}
// A ring round the rim, two cells and a half wide, over `spread` degrees round the way it falls.
export function landing(site,o){
 const n=site.n/2,dx=site.cell*2,i=[],x=[],z=[],v=site.v;
 for(let b=0,k=0;b<n;b++)for(let a=0;a<n;a++,k++){
  const X=site.x0+(a+.5)*dx-v.x,Z=site.z0+(b+.5)*dx-v.z,r=Math.hypot(X,Z),off=((Math.atan2(X,Z)*57.29578-(o.way||0)+540)%360+360)%360-180;
  if(r>v.rim*1.05&&r<v.rim*1.05+2.5*dx&&Math.abs(off)<=o.spread/2){i.push(k);x.push(X/r);z.push(Z/r)}}
 return {i,x,z,thick:o.thick,speed:o.speed,dust:o.dust,from:o.from||0,to:o.to,soft:o.soft,curtain:o.curtain};
}

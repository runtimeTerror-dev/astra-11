// The life of an eruption in numbers. Everything here is a plain function of the seconds since it began, so that whoever asks for the
// picture, the force, the light or the sound of one moment gets the same moment. It imports nothing, so workers and small pages can have it.
const mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};

// How strong one is. rise: strength of the climb, 4/3 of it times the time to the power of 3/4 is the height. vent: radius where it leaves
// the ground, wide: how much wider it gets with every metre, roof: where the air holds it and it spreads. tired, empty: when the vent gives less
// and when nothing more. fall: when the column falls back, blow: whether it begins with a blow.
export const strong=o=>({rise:1500,vent:180,wide:.176,roof:8200,tired:80,empty:330,glow:1,...o});
const HIGH=14500; // how much height the picture of the skin has room for
export const frontAt=(q,t)=>(4/3*q.rise*Math.max(0,t))**.75;
export const riseAge=(q,y)=>.75/q.rise*Math.max(0,y)**(4/3);
// Numbers for the shaders of volcano.glsl.js. low, high: the wind there, x and z. out is filled and given back.
export const columnVars=()=>({blow:new Float32Array(4),stem:new Float32Array(4),cap:new Float32Array(4),lid:new Float32Array(4),drift:new Float32Array(4),ember:new Float32Array(4),shell_:new Float32Array(4),boltA:new Float32Array(4),boltB:new Float32Array(4),midA:new Float32Array(4),midB:new Float32Array(4),endA:new Float32Array(4),endB:new Float32Array(4),lid_:new Float32Array(1),spread:0});
export function columnOf(q,t,low,high,out){
 const k=q.wide,b0=q.vent,zf=frontAt(q,t),free=Math.max(0,(zf-.95*b0)/(1+.95*k)),x=free/q.roof,zc=q.roof*x/(1+x**5)**.2,b=b0+k*zc;
 // From here on it does not climb any more but runs out sideways, as the square of the third root of time, and the wind takes it along.
 const s=Math.max(0,t-riseAge(q,.85*q.roof*(1+.95*k)+.95*b0)),wide=(mix(1.10,1.34,smooth(9,42,t))*b)**3, // while it is young its head is hardly wider than the stem
  ah=Math.cbrt(wide+7.3e6*(q.roof/8200)**3*s*s),W=Math.hypot(high[0],high[1])||1,far=W*.4*s;
 const av=.95*b*mix(1,.62,smooth(0,130,s))/(1+Math.max(0,s-200)/500),over=mix(.1,1.45,smooth(0,30,s))*mix(1,.4,smooth(q.tired,q.tired+90,t));
 out.blow.set([t,q.rise,q.tired,q.empty]);out.stem.set([b0,k,b0/k,Math.log(HIGH*k/b0+1)]);out.cap.set([zc,ah,av,zc+av*over]);
 out.lid.set([high[0]/W*far,high[1]/W*far,1+far/ah,Math.atan2(high[1],high[0])]);out.drift.set([low[0],low[1],high[0],high[1]]);
 const g=q.glow*glowAt(q,t),white=Math.exp(-t*1.3);out.ember.set([3*g,(.51+.75*white)*g,(.066+.26*white)*g,mix(330,690,smooth(1.5,16,t))+60*Math.min(g,4)]);
 // Air that is pressed and lets go again: fog on a ball that grows as fast as sound, for not much longer than three seconds.
 const R=340*t+60;out.shell_.set([R,q.blow===false||t>3.6?0:smooth(0,.12,t),smooth(1.1,3.6,t),.13*Math.min(2.2,(520/R)**1.6)]);out.spread=s;out.lid_[0]=1-smooth(q.empty,q.empty+260,t);
 return out;
}
// The blow sweeps dust off the slopes and drives it outward along the ground, fast at first. Then it is left hanging there and settles.
// How far its front has come, metres a second, how much of a metre it takes away, how high it stands. out is filled and given back.
export function sweepOf(rim,t,out){const e=Math.exp(-t/11);out[0]=rim*1.1+3190*(1-e);out[1]=290*e;out[2]=t<0?0:.024*Math.min(1,t/.6)*(1-smooth(2.5,11,t));out[3]=42+9*t;return out}
// The light in the crater: what comes first is white hot and cools within some seconds, then it follows what the vent gives.
export const glowAt=(q,t)=>t<0?0:(1+6.5*Math.exp(-t/2.4))*mix(1,.35,smooth(q.tired,q.tired+60,t))*(1-smooth(q.empty-30,q.empty+30,t))*(.86+.14*Math.sin(t*7.1)*Math.sin(t*3.3+1));

// Lightning in the column. There are two rows of it; each has a beat, and by hash a place and a strength in it. A bolt is a few strokes
// within a quarter of a second. n tells one from the next, p is counted from the vent, force is how bright it is now.
const luck=(a,b)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x)};
export function boltAt(q,t,row,seed){
 if(t<8)return null; // the ash has to rub for a while
 const beat=row?1.7:1.13,n=Math.floor(t/beat),h=k=>luck(n*2+row+seed*.37,k),busy=.75*smooth(7,17,t)*(1-.8*smooth(q.tired,q.tired+90,t))*(1-smooth(q.empty-20,q.empty,t));
 if(h(1)>busy)return null;
 const s=t-(n+.1+.6*h(2))*beat;if(s<0||s>.32)return null;
 // Two to four strokes, each sharper than the last glow.
 let f=0;for(let i=0;i<4;i++){const at=i*(.045+.05*h(10+i));if(i<2+3*h(9)&&s>=at)f=Math.max(f,(1-.18*i)*Math.exp(-(s-at)/.028))}
 const top=Math.min(frontAt(q,t),q.roof),y=top*(.24+.66*h(3)),b=(q.vent+q.wide*y)*.62,a=h(4)*6.2832;
 return {n,p:[Math.cos(a)*b,y,Math.sin(a)*b],size:h(5),force:f*(.35+1.1*h(5)*h(5))};
}

// ---- Stones that it throws. Each of them flies on a path that is known from the start: the air stops it in tau seconds, so where it is
// after a seconds is a plain formula, and where it strikes is known when it leaves. p is counted from the mouth.
const G=9.81;
export function stoneAt(b,a,out){const k=b.tau*(1-Math.exp(-a/b.tau)),qy=-G*b.tau;out[0]=b.p[0]+b.air[0]*a+(b.v[0]-b.air[0])*k;out[1]=b.p[1]+qy*a+(b.v[1]-qy)*k;out[2]=b.p[2]+b.air[1]*a+(b.v[2]-b.air[1])*k;return out}
export function stoneSpeed(b,a,out){const k=Math.exp(-a/b.tau),qy=-G*b.tau;out[0]=b.air[0]+(b.v[0]-b.air[0])*k;out[1]=qy+(b.v[1]-qy)*k;out[2]=b.air[1]+(b.v[2]-b.air[1])*k;return out}
// When it throws: once with the blast, then in salvos that follow a beat of their own until the vent is tired. n: the number of a salvo.
export function salvoAt(q,n,seed,run){
 const h=k=>luck(n*3.1+seed*.71,k);if(!run&&n===0)return {t:.35,many:46,fast:[120,250],lean:.95,big:2.1};
 const beat=run?4.3:3.4,t=(run?0:3)+n*beat+h(1)*beat*.8;if(!run&&t>q.tired+60||h(2)<(run?.25:.18))return {t,many:0};
 const k=run?.55:1-.6*smooth(q.tired*.5,q.tired+60,t);return {t,many:Math.round((run?3:4)+(run?4:7)*h(3)*k),fast:run?[55,115]:[80+40*h(4),130+80*h(5)*k],lean:run?.6:.75,big:run?1.1:1.8};
}
export const salvoAfter=(q,t,run)=>Math.max(0,Math.floor((t-(run?0:3))/(run?4.3:3.4)));
// One stone of a salvo. high(x,z): height of the ground over the mouth there, wind: the air low down.
export function stoneOf(s,n,j,seed,rim,wind,high){
 const h=k=>luck(n*17.3+j*5.77+seed,k+20),r=.22+(s.big-.22)*h(1)**2.6,a=h(2)*6.2832,lean=.12+s.lean*Math.sqrt(h(3)),v=(s.fast[0]+(s.fast[1]-s.fast[0])*h(4))*(1.12-.32*Math.min(1,r/2)),b=h(5)*rim*.3;
 const o={n:n*100+j,t:s.t+.5*h(6),r,tau:5.6*Math.sqrt(r/.4)+3,luck:h(7),heat:.55+.45*h(8),p:[Math.cos(a)*b,25,Math.sin(a)*b],v:[Math.cos(a)*Math.sin(lean)*v,Math.cos(lean)*v,Math.sin(a)*Math.sin(lean)*v],air:[wind[0]*.35,wind[1]*.35],land:0,at:[0,0,0]};
 return strikes(o,high);
}
// Where it strikes: along the path in short steps, then halved.
export function strikes(o,high){
 const p=o.at;let was=.6,t=was;for(;t<70;t+=.35){stoneAt(o,t,p);if(p[1]<high(p[0],p[2]))break;was=t}
 for(let i=0;i<8;i++){const m=(was+t)/2;stoneAt(o,m,p);if(p[1]<high(p[0],p[2]))t=m;else was=m}
 stoneAt(o,t,p);o.land=t;return o;
}

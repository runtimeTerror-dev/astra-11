// The desk where all that can be felt comes together: layers that go on (touch/layers.js) and blows that happen once (touch/blows.js). Between them there
// are rules, and they make the difference between a craft and a phone: a blow makes room for itself, of two that go on the stronger one is felt, a hand gets
// used to what stays the same, and nothing stays strong for longer than a blow. Pure: no page, no controller in it. Node flies it, and the buttons in the
// menu have a desk of their own.
import {BLOWS} from './blows.js';
import {LAYERS} from './layers.js';
import {LEAST} from './motors.js';

const N=4,VOICES=10,MOST=[.78,.74,.62,.62]; // most: what goes on never shakes harder than this
const clamp=(x,a,b)=>x<a?a:x>b?b:x,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)},ease=(rate,dt)=>1-Math.exp(-rate*dt);
const SHAFT=130;            // turns a second of a shaft at full speed, as far as a hand is concerned: what counts is how far the four are apart
const CALM=.30,FULL=2.2;    // what the hands may get on average over a few seconds before all that hums gives way, and how much
const BACK=.12;             // seconds in which it comes back after a blow
const GAP=.06,PART=.45;     // seconds of nothing between two blows, and how much of a long one nobody may talk into
const MORE=.17;             // and how much longer both the gap and the silence behind a blow get when one follows the other: so many seconds for each full one
const ENOUGH=.7,HOLE=.22;   // when it gets wild all the same: after so many seconds without rest in the grips there is a hole, and that long
const dice=(i,k)=>{const y=Math.sin(k*127.1+i*311.7)*43758.5453;return y-Math.floor(y)};
// A blow on one side is stronger in that grip as well, as far as two unequal motors can tell it: who has none in the triggers still knows from where it came.
const AWAY=.45,LENT=.6;
// Where in a blow something strikes or breaks off: seconds after its start. Shortly before that nothing else may take the line.
for(const n in BLOWS){const K=BLOWS[n].keys;BLOWS[n].edges=K.filter((k,i)=>i&&Math.abs(k[1]-K[i-1][1])+Math.abs(k[2]-K[i-1][2])+Math.abs(k[3]-K[i-1][3])>.3&&k[0]-K[i-1][0]<.01).map(k=>k[0]);BLOWS[n].top=Math.max(...K.map(k=>Math.max(k[1],k[2],.6*k[3])));BLOWS[n].own=Math.min(BLOWS[n].end,PART)}

export function desk(seed=1){
 let t=0,dt=0,loud=0,run=0,calm=0,hush=0,weary=0,ended=-9,until=.8,mill=seed>>>0||1;const chance=()=>{mill^=mill<<13;mill^=mill>>>17;mill^=mill<<5;return (mill>>>0)/4294967296};
 const phase=new Float64Array(12).map((_,i)=>i*.618%1),turns=new Float64Array(16),going=new Float64Array(8),shaft=new Float64Array(4),o=[0,0,0,0];
 const next=new Float64Array(12),level=new Float64Array(12),was=new Float64Array(LAYERS.length),long=new Float64Array(LAYERS.length),news=new Float64Array(LAYERS.length),round=new Float64Array(LAYERS.length).map((_,i)=>.25+i*.381%.6),lit=[false,false,false,false];
 const voices=Array.from({length:VOICES},()=>({b:null,name:'',t:0,i:0,n:0,k:1,side:0,cut:0,fresh:false})),peak=new Float64Array(N);
 // ---- Time and chance for the layers. What has edges (quick) is looked at more often, the rest no more than an order can go out.
 // lull: 1, and again and again 0 for .3 to .5 s, for all that is wild or broken at once: so it comes in gusts, and a hand has a rest between them however
 // much there is.
 const D={beat:.5,quick:false,lull:1,
  // Smooth chance, -1 to 1, a new value f times a second
  slow(i,f,at=t*f){const x=at+i*17.31,k=Math.floor(x),u=x-k,a=dice(i,k),b=dice(i,k+1);return 2*(a+(b-a)*u*u*(3-2*u))-1},
  // A slow wave whose rate wanders between lo and hi: -1 to 1
  wave(i,lo,hi){phase[i]=(phase[i]+dt*(lo+(hi-lo)*(.5+.5*D.slow(40+i,.7))))%1;return Math.sin(6.2832*phase[i])},
  // Swells without any beat: chance again, on a clock that itself runs now slow and now fast, lo to hi new values a second
  heave(i,lo,hi){const u=.5+.5*D.slow(70+i,1.9);going[i]+=dt*(lo+(hi-lo)*u*u);return D.slow(80+i,0,going[i])},
  // A breath: it comes up, goes down and rests, each of them a little longer or shorter than the last. T: seconds of all three. held: it waits, and begins
  // with a rest
  breathe(i,T,held){phase[i]=held?.62:(phase[i]+dt/(T*(1+.22*D.slow(50+i,.6))))%1;const x=phase[i];return x<.24?smooth(0,.24,x):x<.54?1-smooth(.24,.54,x):0},
  // Even strokes, f a second, there for `part` of each: 1 or 0
  flick(i,f,part=.5){D.quick=true;turns[i]=(turns[i]+dt*f)%1;return turns[i]<part?1:0},
  // Knocks without any beat: about `rate` a second, each of its own strength and .06 to .15 s long, never so close that they run into one another
  knock(i,rate){D.quick=true;if((next[i]-=dt)<=0){if(level[i]>0){level[i]=0;next[i]=.085+Math.min(3,-Math.log(1-.98*chance())*Math.max(.02,1/rate-.19))}else{level[i]=.45+.55*chance();next[i]=.055+.09*chance()}}return level[i]},
  // Something that comes round f times a second: how far it is, 0 to 1
  turn(i,f){D.quick=true;return turns[i]=(turns[i]+dt*f)%1},
 };
 const d={want:[0,0,0,0],steady:[0,0,0,0],busy:false,quick:false,edge:false,soon:9,room:0,load:0,D,voices,
  // k: how hard, side: -1 left, 1 right, 0 both, after: seconds until it comes, below 0 for one that began a moment ago. What matters more has the hands for
  // itself, and a gap round it: a smaller one gives way or does not come at all, one of the same weight waits if that is not for long. The more there have
  // been, the longer it is quiet between two small ones: so each stands by itself, also when everything breaks at once.
  play(name,k=1,side=0,after=0){
   const b=BLOWS[name];if(!b||!(k>.03))return;const r=b.rank;let v=null;
   if(r){
    if(r<3&&b.kind!=='boosts'&&(hush>0||r<2&&t+after<ended+MORE*weary))return;
    for(const x of voices){
     const c=x.b;if(!c||!c.rank||x.cut)continue;const left=c.own+GAP-x.t;if(left<=after)continue;
     if(r>c.rank||r===c.rank&&k*b.top>1.4*x.k*c.top*Math.min(1,1-x.t/c.own))x.cut=.012;else if(r>1&&left-after<=b.wait)after=left;else return;
    }
    if(b.kind==='impacts'||r<2&&b.kind!=='boosts')weary+=k*(r<2?.5:.7);ended=t+after+b.own}
   for(const x of voices)if(!v||!x.b||v.b&&x.t/x.b.end>v.t/v.b.end)v=x;
   v.b=b;v.name=name;v.t=-after;v.i=v.n=0;v.k=Math.min(1,k);v.side=clamp(side,-1,1);v.cut=0;v.fresh=true;d.busy=true},
  // It does not come after all, or something else takes over: gone within s seconds. Without a name all of them.
  cut(name,s=.05){for(const v of voices)if(v.b&&(v.name===name||!name)&&!v.cut)v.cut=s},
  plays(name){for(const v of voices)if(v.b&&v.name===name)return true;return false},
  quiet(){for(const v of voices)v.b=null;loud=run=calm=hush=weary=0;ended=-9;was.fill(0);long.fill(0);news.fill(0);d.want.fill(0);d.steady.fill(0);d.load=0;d.room=0;d.busy=d.quick=false;d.soon=9},
  // One step. P: the settings, strength and the four kinds. Afterwards d.want is how hard the four shall shake; d.edge: something strikes or breaks off just
  // now; d.soon: in how many seconds it will, as far as that is known; d.busy: a blow is under way, the next picture counts; d.quick: what goes on has edges.
  step(dt_,S,P){
   dt=dt_;t+=dt;D.quick=false;const all=P.strength,w=d.want,s=d.steady;
   {let x=0,y=0;for(let i=0;i<4;i++){shaft[i]=(shaft[i]+dt*SHAFT*(S.rpm[i]-S.rpm[0]))%1;const a=6.2832*shaft[i];x+=Math.cos(a);y+=Math.sin(a)}D.beat=S.tune+(1-S.tune)*Math.sqrt(x*x+y*y)/4}
   if((until-=dt)<=0){D.lull=1-D.lull;until=D.lull?.16+.62*chance():.28+.20*chance()}
   // ---- What goes on. Two that ask for the same motor are not added: the stronger one is felt, the other hardly. And the hum of the engines gives way to
   // whatever has more to say, so that there is rest between two gusts.
   for(let i=0;i<N;i++)s[i]=0;const under=1-.92*smooth(.14,.36,loud);loud*=Math.exp(-dt/.8);
   if(!S.dead)for(let j=0;j<LAYERS.length;j++){
    const L=LAYERS[j],cat=P[L.kind];o[0]=o[1]=o[2]=o[3]=0;if(cat>0&&(!S.gone||L.name==='horizon'))L.f(S,o,D);
    let top=0;for(let i=0;i<N;i++){if(!(o[i]>0))o[i]=0;if(o[i]>top)top=o[i]}
    // What stays the same is news for about three seconds. After that the hand has got used to it, and it sinks away; only now and then it comes back for a
    // second, so that one knows it is still there. Any change wakes it.
    let g=cat*(L.under?under:1);if(!L.under&&top*cat>loud)loud=top*cat;
    if(L.tires){was[j]+=(top-was[j])*ease(3,dt);long[j]+=(top-long[j])*ease(.5,dt);round[j]=(round[j]+dt/((L.every||6)*(1+.2*D.slow(30+j,.2))))%1;
     if(top>.01){const a=was[j],b=long[j],r=round[j];news[j]=Math.max(news[j]-.9*dt,smooth(.14,.30,Math.abs(a-b)/Math.max(a,b,.01)));g*=1-L.tires*(1-Math.max(news[j],L.twice?smooth(0,.05,r)*(1-smooth(.06,.13,r))+smooth(.16,.21,r)*(1-smooth(.22,.29,r)):smooth(0,.04,r)*(1-smooth(.18,.22,r))))}else news[j]=0}
    if(top)for(let i=0;i<N;i++){const v=o[i]*g;s[i]+=v*v*v*v}
   }
   // ---- What happens once.
   weary*=Math.exp(-dt/1.4);if(hush>0)hush-=dt;
   let room=0,active=false,edge=false,soon=9;const back=BACK+MORE*Math.min(1.5,weary);for(let i=0;i<N;i++)peak[i]=0;
   for(const v of voices){
    const b=v.b;if(!b)continue;if(!v.fresh||v.t<0)v.t+=dt;active=true;if(v.t<0){soon=Math.min(soon,-v.t);continue}if(v.fresh){v.fresh=false;edge=true}
    const cat=P[b.kind];if(v.cut>0){v.k-=v.k*Math.min(1,dt/v.cut);if(v.k<.03){v.b=null;continue}}
    // Half a picture ahead: what strikes between this one and the next goes out with the nearer one.
    const T=v.t+Math.min(.01,.5*dt);if(v.t>=b.end+back){v.b=null;continue}
    while(v.n<b.edges.length&&b.edges[v.n]<=T){v.n++;edge=true}if(v.n<b.edges.length)soon=Math.min(soon,b.edges[v.n]-T);
    const K=b.keys;let i=v.i;while(i<K.length-1&&K[i+1][0]<=T)i++;v.i=i;
    const A=K[i],B=K[i+1]||A,u=B===A?0:(T-A[0])/(B[0]-A[0]),k=v.k*cat,on=T>=b.end?0:k,tr=(A[3]+(B[3]-A[3])*u)*on;
    if(cat>0)room=Math.max(room,b.room*Math.min(1,.4+v.k)*(1-smooth(b.end+back-BACK,b.end+back,v.t)));
    const h=(A[1]+(B[1]-A[1])*u)*on,l=(A[2]+(B[2]-A[2])*u)*on;
    peak[0]=Math.max(peak[0],v.side>0?h*(1-AWAY*v.side):Math.max(h,-LENT*v.side*l));peak[1]=Math.max(peak[1],v.side<0?l*(1+AWAY*v.side):l);peak[2]=Math.max(peak[2],tr*Math.min(1,1-v.side));peak[3]=Math.max(peak[3],tr*Math.min(1,1+v.side));
   }
   d.room=room;d.soon=soon;d.edge=edge;
   // ---- Together. If the hands have had much for some seconds, or one blow after the other, all that goes on gives way.
   let sum=0;const give=hush>0?0:(1-room)/(1+FULL*Math.max(0,d.load-CALM)*4)/(1+Math.max(0,weary-.5));
   for(let i=0;i<N;i++){
    s[i]=Math.min(MOST[i],Math.sqrt(Math.sqrt(s[i])))*give;let v=all*Math.max(s[i],peak[i]);if(v>1)v=1;
    // What is too little to move a motor is nothing, and what is nearly enough is the least it can do.
    lit[i]=v>(lit[i]?.42:.58)*LEAST[i];w[i]=lit[i]?Math.max(v,LEAST[i]):0;sum+=w[i]*(i?.8:1.2);
   }
   d.load+=(sum/3.6-d.load)*ease(.45,dt);
   // When it is much and does not stop by itself there is a hole, and only what matters most is felt in it.
   if(w[0]||w[1]){run+=dt;calm=0}else if((calm+=dt)>.14)run=0;
   if(run>ENOUGH&&d.load>.13&&weary>.4&&!(S.over>.3&&S.since<2.2)){run=0;hush=HOLE;for(const v of voices)if(v.b&&v.b.rank<3&&v.t>=0&&!v.cut)v.cut=.02}
d.busy=active;d.quick=D.quick;return w;
  },
 };
 return d;
}

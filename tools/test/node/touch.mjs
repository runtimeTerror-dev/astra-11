// What the hands feel, told in numbers: flies the real flight with a controller that is not there and works out what its motors do (tools/test/lab/feeler.mjs).
// The blow of Double Boost and the silence before it, the rests, the limits of the controller, and that nothing shakes when nobody flies with it.
//   node tools/test/node/touch.mjs
import {begin,world} from '../lab/rig.mjs';
import {controller,feelOut,motorsOf,numbers} from '../lab/feeler.mjs';
let bad=0;const ok=(name,yes,what='')=>{console.log(yes?'ok   ':'WRONG',name,yes?'':what);if(!yes)bad++};
const open=y=>{const T=world({});begin(T,0);const c=T.craft;T.ground=()=>5;c.p=[0,y,0];c.last.p=[...c.p];c.power=1;return T};
const twice=(t,H,at,hold)=>{const s=t-at;H.down.delete('boost');if(s>=-.24&&s<-.15||s>=0&&s<hold)H.down.add('boost')},press=(H,on)=>{if(on)H.down.add('boost');else H.down.delete('boost')};
const over=(F,x,a=0,b=9)=>F.filter((f,i)=>i*.002>=a&&i*.002<b&&Math.max(...f)>x).length*.002,at=(r,t)=>r.felt[Math.round(t/.002)],sum=(r,a,b)=>{let s=0;for(let i=Math.round(a/.002);i<b/.002;i++)s+=r.felt[i].reduce((x,y)=>x+y,0)*.002;return s};
const flown=(hands,o={})=>{const T=open(o.y||60);feelOut(T,{sec:4,hands:(t,H)=>{H.go=1}});T.events.length=0;return feelOut(T,{sec:9,hands,...o})};

// ---- The great moment beside boost
const one=flown((t,H)=>{H.go=1;press(H,t>1&&t<6)}),two=flown((t,H)=>{H.go=1;twice(t,H,1.24,4.7)});
const light=two.said.find(e=>e.type==='over'&&e.step==='light').t,wind=two.said.find(e=>e.type==='over'&&e.step==='wind').t;
{
 const F=two.felt,all=F.map((f,i)=>[i*.002,Math.min(...f)]).filter(x=>x[1]>.6&&x[0]>wind&&x[0]<light+.25),from=all[0][0],to=all.at(-1)[0];
 ok('all four at once, for a blow',all.length&&to-from>.08&&to-from<.2,'together '+(to-from).toFixed(3)+' s');
 ok('they are at their height when the light is seen',Math.abs(from-(light+.03))<.045,'from '+(from-light).toFixed(3)+' s after the light');
 const quiet=[2,3].map(m=>{let k=0;for(let t=wind;t<light;t+=.002)if(at(two,t)[m]<.12)k+=.002;return k});ok('the triggers swell, and are silent before it',Math.max(...F.filter((_,i)=>i*.002>wind&&i*.002<light-.05).map(f=>f[2]))>.45&&Math.min(...quiet)>.015,'silent '+quiet.map(x=>x.toFixed(3)));
 const gap=Math.min(...F.filter((_,i)=>i*.002>light+.12&&i*.002<light+.3).map(f=>Math.max(...f)));ok('a gap behind it, then a second wave',gap<.3&&Math.max(...F.filter((_,i)=>i*.002>light+.25&&i*.002<light+1).map(f=>f[0]))>.45,'least '+gap.toFixed(2));
}
{const a=sum(one,1,2.2),b=sum(two,1.24,2.44),A=over(one.felt,.8,1,2.2),B=over(two.felt,.8,1.24,2.44);ok('far more than boost',b>1.35*a&&B>A+.08,'felt '+a.toFixed(2)+' and '+b.toFixed(2)+', above .8 for '+A.toFixed(2)+' and '+B.toFixed(2)+' s')}
{const n=numbers(two,3.4,5.9);ok('it breathes and rests while it burns',n.rest>.12&&n.rest<.8&&n.strong<.02,JSON.stringify(n))}
{const T=open(60);feelOut(T,{sec:4,hands:(t,H)=>{H.go=1}});const r=feelOut(T,{sec:16,hands:(t,H)=>{H.go=1;twice(t,H,1.24,13)}}),end=r.said.find(e=>e.step==='end').t,lowAt=r.said.find(e=>e.step==='low').t;
 const O=r.orders.filter(o=>o[0]>end&&o[0]<end+.7),beats=[];let on=false;for(let i=Math.round(lowAt/.002);i<end/.002;i++){const x=r.felt[i][0];if(!on&&x>.28){on=true;beats.push(i*.002)}else if(on&&x<.12)on=false}
 ok('used up: they go out one after the other, on their sides',new Set(O.filter(o=>o[4]>.3||o[5]>.3).map(o=>o[4]>o[5]?'l':o[5]>o[4]?'r':'b')).size>=2,O.length+' orders');const pairs=beats.filter((t,i)=>beats[i+1]-t<.26);
 ok('a heart beats when it runs low, and quickens',pairs.length>=3&&pairs.at(-1)-pairs.at(-2)<pairs[1]-pairs[0]-.05,beats.map(x=>x.toFixed(2)).join(' '))}

// ---- The limits
for(const [name,r] of [['boost',one],['Double Boost',two]]){let least=9;for(let i=1;i<r.orders.length;i++)least=Math.min(least,r.orders[i][0]-r.orders[i-1][0]);const O=r.orders.filter(o=>o[6]!=='reset');
 ok(name+': never two orders within 48 ms over Bluetooth',least>.048,least.toFixed(4));ok(name+': every order whole, 0 to 1, no longer than .4 s',O.every(o=>o.slice(2,6).every(x=>x>=0&&x<=1&&Math.abs(x*100-Math.round(x*100))<1e-6)&&o[1]>0&&o[1]<=400));ok(name+': no more than 14 orders a second',O.length/r.sec<14,(O.length/r.sec).toFixed(1))}
{const T=open(60),r=feelOut(T,{sec:40,hands:(t,H)=>{H.go=.9;H.steer=.12*Math.sin(t)}}),n=numbers(r,8);ok('a long quiet flight leaves the hands in peace',n.rest>.5&&n.strong===0&&n.orders<3,JSON.stringify(n))}

// ---- The engines and the ground
// The trigger held still: the hum never stays away for long, and how often it comes back says how much they give.
{const S=[.35,.6,1].map(go=>{const T=open(900);feelOut(T,{sec:14,hands:(t,H)=>{H.go=go}});const r=feelOut(T,{sec:44,hands:(t,H)=>{H.go=go}});let rest=0,most=0,n=0,on=true;for(const f of r.felt){if(Math.max(...f)>.08){if(!on&&rest>.25)n++;on=true;rest=0}else{on=false;rest+=.002;most=Math.max(most,rest)}}return {go,most,n}});
 ok('the engines are never silent for more than 5.5 s while they push',S.every(x=>x.most<5.5),JSON.stringify(S));ok('and full thrust comes back half as often again as a third',S[2].n>1.4*S[0].n,JSON.stringify(S))}
{const T=world({});begin(T,0);const c=T.craft;T.ground=()=>5;c.p=[0,7,0];c.last.p=[...c.p];c.power=1;for(let i=0;i<82;i++)T.tick(1/82);const y=c.p[1],r=feelOut(T,{sec:3,hands:(t,H)=>{H.go=0;if(t>.3&&t<2.2)H.down.add('lift');else H.down.delete('lift')}}),n=numbers(r,.3,2);
 ok('a take-off is felt, in the heavy motor',c.p[1]>y+8&&n.most[0]>.35&&n.mean[0]>.1,JSON.stringify(n))}
{const T=open(60);T.chill();T.craft.power=0;const r=feelOut(T,{sec:3,hands:(t,H)=>{H.go=t>.3?1:0}}),L=r.said.filter(e=>e.type==='ignite'),side=L.map(e=>{const f=at(r,e.t+.05);return f[2]>f[3]+.2?'l':f[3]>f[2]+.2?'r':'-'}).join('');ok('four engines catch one after the other, each on its side',L.length===4&&side==='lrlr',side)}
// Letting go: of boost, one swell that sinks. Of Double Boost: a knock, then the same.
{const T=open(60);feelOut(T,{sec:4,hands:(t,H)=>{H.go=1}});const r=feelOut(T,{sec:6,hands:(t,H)=>{H.go=1;twice(t,H,1.24,2.6)}}),end=r.said.find(e=>e.step==='end').t,top=(a,b)=>Math.max(...r.felt.filter((_,i)=>i*.002>end+a&&i*.002<end+b).map(f=>f[0])),low=Math.min(...r.felt.filter((_,i)=>i*.002>end+.1&&i*.002<end+.4).map(f=>f[0]));
 ok('Double Boost let go of: a knock, a gap, and the push sinks away',top(0,.2)>.4&&low<.25&&top(.3,.8)>.4&&top(1.6,2.2)<.3,[top(0,.2),low,top(.3,.8),top(1.6,2.2)].map(x=>x.toFixed(2)).join(' '))}
{const T=open(60);feelOut(T,{sec:4,hands:(t,H)=>{H.go=1}});let hit=0;const r=feelOut(T,{sec:4,hands:(t,H)=>{H.go=1;twice(t,H,1.24,2.6);if(!hit&&t>=2.6){hit=t;const o=T.craft.burst;T.lost.push({type:'hit',force:60,p:[...T.craft.p],n:[0,1,0],v:[...T.craft.v],own:[1,0,0]});o.phase='fade';o.t=0;o.locked=false;o.out=true;T.lost.push({type:'over',step:'end',spent:false,hit:true})}}}),b=r.orders.filter(o=>o[0]>hit-.02&&o[0]<hit+.45);
 ok('a strike that puts the white fire out is felt as the strike alone',T.touchDesk.voices.every(v=>v.name!=='close')&&b.some(o=>o[3]>.8&&o[5]>.8),JSON.stringify(b.map(o=>o.slice(0,6))))}

// ---- What a controller cannot do
for(const [name,effects,see] of [['two motors',['dual-rumble'],O=>O.length>20&&O.every(o=>o[4]===0&&o[5]===0)&&O.some(o=>o[3]>.8)],['no motor',[],O=>!O.length]]){const r=flown((t,H)=>{H.go=1;twice(t,H,1.24,4.7)},{effects});ok(name,see(r.orders.filter(o=>o[6]!=='reset')),r.orders.length+' orders')}
{const r=flown((t,H)=>{H.go=1;twice(t,H,1.24,4.7)},{settings:{feel:false}});ok('switched off: not one order',!r.orders.filter(o=>o[6]!=='reset').length,r.orders.length);}
{const r=flown((t,H)=>{H.go=1;twice(t,H,1.24,4.7)},{settings:{feel:true,boosts:0,surroundings:0}}),O=r.orders.filter(o=>o[0]>wind-.02&&o[0]<light+.3);ok('boosts at nought: the blow is not there',!O.some(o=>o[2]>.7),O.length);Object.assign(world({}).prefs.pad,{boosts:1,surroundings:1})}

// ---- Nobody flies with it
{const T=open(60),p=controller(undefined,()=>0),H=T.hand;Object.assign(T.prefs.pad,{feel:true,strength:1,engines:1,boosts:1,surroundings:1,impacts:1});T.pad.raw=p;H.by='pad';H.go=1;for(let i=0;i<160;i++)T.tick(1/82);const a=p.orders.length;H.by='keys';T.tick(1/82);const last=p.orders.at(-1);for(let i=0;i<160;i++)T.tick(1/82);
 ok('keys in the hands: it stops with the next picture and stays silent',a>0&&last[6]==='reset'&&p.orders.length<=a+1,a+' then '+p.orders.length);T.pad.raw=null}
console.log(bad?bad+' wrong':'all right');process.exit(bad?1:0);

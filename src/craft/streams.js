// The numbers behind the streams: how hard the gas is pressed out, how far it reaches, how bright and how clear its cells are.
// Only arithmetic, so that tools/test/jets/lab.html can use it as it is.
import {CELLS,FLOWS,GASROWS,JETROWS,JETS} from './jets.glsl.js';
const mix=(a,b,t)=>a+(b-a)*t,sat=x=>x<0?0:x>1?1:x,smooth=(a,b,x)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
export const SEEDS=[.137,.368,.599,.830,.415];
export const streams={gas:new Float32Array(4*FLOWS*GASROWS),jet:new Float32Array(4*JETS*JETROWS),n:0,any:false,length:[0,0,0,0,0],
 fire:[0,0,0,0],age:[9,9,9,9],front:[99,99,99,99,99],end:[-9,-9,-9,-9,-9],kick:[0,0,0,0,0],off:[true,true,true,true],
 // The white fire of Double Boost: how far it reaches from the mouth, from where on an older one still runs off, the blow that lit it, seconds since then and
 // since the last ring of fire left the mouth, 1 it is out; how much of it there is, its flash, and the breath before it. See white.js.
 white:{front:[-9,-9,-9,-9,-9],end:[1e3,1e3,1e3,1e3,1e3],kick:[0,0,0,0,0],age:[9,9,9,9,9],ring:[9,9,9,9,9],off:[true,true,true,true],amount:[0,0,0,0],flash:[0,0,0,0],wind:0},run:Array.from({length:FLOWS},()=>[0,0])};
// Where a pressure lies between the strips that were solved.
const strip=p=>{const r=CELLS.ratios;let i=0;while(i<r.length-2&&p>r[i+1])i++;return i+sat(Math.log(p/r[i])/Math.log(r[i+1]/r[i]))};
const between=(list,x)=>{const i=Math.min(list.length-2,Math.floor(x));return mix(list[i],list[i+1],x-i)};
// front, end: between which metres from the mouth the light of the burner is, kick: how hard it has just lit.
// A small mouth gives as much light as a large one, only its cells stand closer: SIZE is the mouth all of this was drawn for, metres.
const SIZE=.40;
// Nothing ends a stream in the void. It is followed as far along and as far out as it still adds LEAST to a point of the picture.
// core, skin: its light as it leaves the mouth; the falling off is that of open_ in jets.glsl.js.
const LEAST=.0032,ROOT=7.5;
function voidReach(core,skin,R,opens,most,out){
 const at=s=>{const loose=R/(R+.40*s);return Math.max(1.3*core*loose**1.5*Math.exp(-s/(ROOT*R))*1.8*(R*.80+opens*s),.55*skin*loose*loose*1.2*(R*.96+.46*s))};
 let a=2.2*R,b=18;if(at(b)>most)a=b;else for(let i=0;i<7;i++){const m=.5*(a+b);if(at(m)>most)a=m;else b=m}
 const L=a*1.18,s=.3*L,loose=R/(R+.40*s),k=Math.sqrt(Math.max(.6,Math.log(Math.max(1.01,1.3*core*1.8*R/most)))/3),w=Math.sqrt(Math.max(0,Math.log(Math.max(1,.66*skin*loose*loose*(R+.46*s)/most)))/2.2);
 out[0]=L;out[1]=Math.max(.80*R*k,.96*R*w)*1.12;out[2]=Math.max(opens*k,.46*w)*1.12;return out;
}
const reach3=[0,0,0],NONE=[0,0,0,0];
// One kind of gas. E: push, burn, idle 0 to 1, open, wide, hot, sick, fire, age; free, open_: how freely it spreads and how wide then, if not as the air has it, much: how much of it; stands: how strong the small flame is that stands in the mouth; gain, bright: how bright the picture is made and how much brighter the root is in the void. disk: colour of the gas of the disk round it, how deep in it. air: 1 at the ground, 0 in space.
// over: the white fire of Double Boost, 0 to 1 and more at the blow. wind: the breath before it: the mouth closes to a point and the flame is drawn in.
export function gasFrom(f,E,air,dt,clock){
 const S=streams,o=4*GASROWS*f,H=S.white,W=E.over||0,w1=Math.min(1,W)*(H.front[f]>0?1:1-.8*sat(H.end[f]/25)),B=E.wind||0,R=E.wide*mix(.66,1,E.open*(1-.9*B))*(1-.30*B),press=(1.02+.42*E.push*E.push+1.30*E.burn*(1-.7*B)+1.7*w1)*(1+.11*(SEEDS[f]-.5)*Math.max(E.push,E.burn)),over=press/Math.max(air,1e-4);
 const l=strip(over),small=Math.max(1,SIZE/E.wide),swell=Math.pow(small,.40),first=between(CELLS.first,l)*R*1.05*Math.pow(small,.78),broad=between(CELLS.broad,l)*mix(.80,1,smooth(2,30,over)),free=E.free??smooth(26,130,over),run=S.run[f];
 // Metres the threads run, in sight of a lens that sees sixty pictures a second.
 run[0]=(run[0]+dt*(26+70*E.push+70*E.burn+95*w1))%4096;run[1]=(run[1]+dt*(18+52*E.push+58*E.burn+80*w1))%4096;
 // Without air nothing burns on, but the root is held by nothing and shines all the more: it has to stand before stars and before the disk.
 const thin=Math.sqrt(sat(air)),more=Math.pow(small,.85),bare=free*(E.bright||1),dry=(.42*E.push*E.push*mix(.6,1,thin)*(1+22*bare)+.075*E.idle)*more,lift=mix(.6,1,thin)*(1+6*bare)*more,light=1.9*E.burn*(1-.35*B)*lift+dry,veil=(.17*E.burn*(1-.92*B)+.09*E.push+.011*E.idle+.42*E.sick*(.3+E.push))*mix(.30,1,thin)*(1+4*free*mix(E.bright||1,1,w1))*more; // an ill engine burns too rich: its gas is dim, dirty and burns on at the edge
 const flame=sat(E.fire*8),far=free>0?voidReach(light+1.7*W*lift+.3*E.fire,veil+.2*W*lift,R,E.open_||.10,LEAST/((E.gain||1)*(E.much||1)),reach3):null;
 const L=S.length[f]=mix(Math.min(CELLS.span*first*(mix(.17,1,Math.max(sat(E.push*1.3+E.burn),sat(E.fire*4)*.8))+.30*E.burn+1.35*w1)*(1-.72*B),46+66*w1),far?Math.max(far[0],3*flame):0,free);
 const h0=mix(R*(1.18+.95*(broad*swell-.86)+.42*E.burn+.5*w1),far?far[1]:0,free)*(1+.35*flame),h1=mix(.045+.050*E.burn,far?far[2]:0,free)+.22*flame;
 S.gas.set([l,first,broad*R,free, sat((over-1.06)/.28),light+.12*E.sick*E.push*more,veil,(.22*E.burn+2.4*E.sick)*smooth(.05,.6,air), run[0],run[1],clock%1024,E.sick, E.fire,E.age,E.push,E.burn, E.hot,R*mix(.70,.84,E.burn),L,R, h0,h1,SEEDS[f],dry, S.front[f],S.end[f],S.kick[f],mix(.12,1,smooth(.12,.85,air)), swell,E.open_||.10,(E.stands||0)*mix(1,(1+1.7*E.push)/(1-.55*Math.min(1,1.6*E.push)),free),W, H.front[f],H.end[f],H.kick[f],H.age[f], H.ring[f],B,E.left??1,lift, ...(E.disk||NONE)],o);
 return {R,L,h0,h1,light,veil};
}
// One stream of it. at from the lens, way: out of the mouth, up: any, bow: how it is left behind in a turn.
export function streamAt(j,f,g,at,way,up,bow,pipe,lined,amount=1){
 const y0=unit(cross(way,cross(up,way))),x=cross(y0,way),L=streams.length[f];
 streams.jet.set([at[0],at[1],at[2],g.R, ...x,SEEDS[j%4]+.071*(j>>2), ...y0,f, ...way,L, dot(bow,x),dot(bow,y0),g.h0,g.h1, amount>0?1:0,pipe,lined?0:1,amount],4*JETROWS*j);
}
export const noStream=j=>{streams.jet[4*(JETROWS*j+5)]=0};

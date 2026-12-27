// The instrument of Double Boost, a ring beside the speed, and the sign that tells which of the two boosts burns.
//
// Ready it is a hair line with two chevrons. The breath pulls it together, the blow throws a ring off it, and while it burns the seconds that are left stand
// in a rim of fire that eats itself backwards. Nearly empty it glows warm and beats slowly. Then it fills, with a notch where it can be lit again, and
// one gleam runs round it when it can. Boost has no end and nothing to be shown of it but that it is on: one chevron, and two for Double Boost.
//
// All of it is a function of what is given, so any moment can be looked at by itself (tools/test/panel/charge.html).
// Drawn in every picture, so it leaves nothing behind: every colour is written once and kept, and how much is seen of it goes by globalAlpha.
const TAU=2*Math.PI,FROM=.75*Math.PI,SPAN=1.5*Math.PI,clamp=(x,a,b)=>x<a?a:x>b?b:x,mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const HAIR=[255,238,219],GOLD=[255,195,138],SOFT=[203,190,178],HOT=[255,122,77],WHITE=[255,252,246],ICE=[190,221,255],VIOLET=[176,150,255];
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],clamp(t,0,1))),rgb=(c,a=1)=>'rgba('+c.map(v=>Math.round(v)).join(',')+','+a+')';
// From one colour to another in steps nobody sees.
const STEPS=24,way=(a,b)=>{const l=Array.from({length:STEPS+1},(_,i)=>rgb(blend(a,b,i/STEPS)));return t=>l[Math.round(clamp(t,0,1)*STEPS)]};
const hair=rgb(HAIR),gold=rgb(GOLD),hot=rgb(HOT),white=rgb(WHITE),ice=rgb(ICE),dark='rgb(10,7,5)';
const violetHot=way(VIOLET,HOT),iceHot=way(ICE,HOT),softHot=way(SOFT,HOT),goldHot=way(GOLD,HOT),whiteGold=way(WHITE,GOLD),softGold=way(SOFT,GOLD),softIce=way(SOFT,ICE),beats=way(WHITE,HOT),flares=way(GOLD,[255,240,214]);
// The rim, piece by piece: white at the end that is being eaten, blue and at last violet where it is still whole. young: how much it burns yet, warm: how
// low it is. Each colour is made when it is first seen.
const PIECES=30,rims=[];
function rim(i,young,warm){
 const y=Math.round(clamp(young,0,1)*8),w=Math.round(clamp(warm,0,1)*12),k=(y*13+w)*PIECES+i;if(rims[k])return rims[k];
 const u=i/(PIECES-1),c=blend(blend(VIOLET,ICE,smooth(0,.55,u)),WHITE,smooth(.35,.95,u));return rims[k]=rgb(blend(blend(GOLD,c,y/8),blend(HOT,[255,214,160],u*u),w/12));
}
// A soft light, 1 wide, kept for the canvas it was made for. l: what stands where.
const lamp=(...l)=>{let of=null,f=null;return g=>{if(of!==g){of=g;f=g.createRadialGradient(0,0,0,0,0,1);for(const [at,c,a] of l)f.addColorStop(at,rgb(c,a))}return f}};
const spark=lamp([0,WHITE,.95],[.3,ICE,.5],[1,ICE,0]),ember=lamp([0,[255,206,150],.95],[.3,HOT,.5],[1,HOT,0]),glow=lamp([0,GOLD,.42],[1,GOLD,0]);
function light(g,l,x,y,r,a){if(a<.01)return;g.save();g.globalAlpha=a;g.globalCompositeOperation='lighter';g.translate(x,y);g.scale(r,r);g.fillStyle=l(g);g.fillRect(-1,-1,2,2);g.restore()}
// Uneven and never the same, but the same for the same moment.
const chance=(n,i)=>{const x=Math.sin(i*127.1+n*311.7)*43758.5453;return x-Math.floor(x)},rough=(n,t)=>{const k=Math.floor(t),f=t-k;return mix(chance(n,k),chance(n,k+1),f*f*(3-2*f))};
const arc=(g,x,y,r,a,b,c,alpha,w)=>{if(b-a<.004||alpha<.004)return;g.globalAlpha=Math.min(1,alpha);g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(x,y,r,a,b);g.stroke()};
const TORN=[1.2,2.6],WHOLE=[];
// n chevrons one over the other, pointing up, with their middle at x, y. a: how much is seen of them.
export function chevrons(g,x,y,z,n,colour,a,t=0,lively=0){
 const all=g.globalAlpha;g.lineCap='butt';g.lineJoin='miter';g.lineWidth=1.9*z/5;g.strokeStyle=colour;
 for(let i=0;i<n;i++){const Y=y+((n-1)/2-i)*z*.82+z*.22,b=lively?.62+.38*Math.max(0,Math.sin(t*7.5-i*1.9)):1;g.globalAlpha=all*clamp(a*b,0,1);g.beginPath();g.moveTo(x-z,Y+z*.42);g.lineTo(x,Y-z*.42);g.lineTo(x+z,Y+z*.42);g.stroke()}
 g.globalAlpha=all;
}
// Boost, beside that ring: one chevron that is always there, because boost always is. No meter, and nothing of it ever runs out: so the sign of what has
// no end stands under it. It flares while boost burns, on: 0 to 1, and goes out only when no engine could give it, there: 0 to 1. a: how much is seen of it.
export function always(g,x,y,z,a,on,there,t){
 const f=on*(.7+.3*rough(3,t*11)),c=flares(.8*f),k=a*mix(.26,mix(.82,1,on),there),all=g.globalAlpha;g.save();
 g.globalAlpha=all*a*(.38+.14*f);g.fillStyle=dark;g.beginPath();g.arc(x,y,z*2.15,0,TAU);g.fill();light(g,glow,x,y+z*.2,z*3.4,all*f*a);
 g.globalAlpha=all;chevrons(g,x,y-z*.62-1.2*f,z,1,c,k);
 // A lying eight, drawn: no font has it as fine as this.
 const l=z*.88,m=y+z*.86;g.globalAlpha=all*k*.8;g.strokeStyle=c;g.lineWidth=Math.max(.9,z*.2);g.beginPath();
 for(let i=0;i<=24;i++){const u=i/24*TAU,s=Math.sin(u),d=1+s*s,X=x+l*Math.cos(u)/d,Y=m+l*1.15*s*Math.cos(u)/d;i?g.lineTo(X,Y):g.moveTo(X,Y)}g.stroke();g.restore();
}
// q: energy and most 0 to 100, lasts seconds, phase, locked, low, over, wind, punch 0 to 1, open: the charge from which it can be lit again, t the clock,
// gleam: seconds since it became ready, vain: since it was asked for and could not be had, or a great number, there: 1 as long as an engine can give it, else down to 0. put(text,x,y,size,colour): writes.
export function dial(g,x,y,r0,q,put){
 const all=g.globalAlpha,{t}=q,e=clamp(q.energy/100,0,1),burns=q.phase==='burn',lit=clamp(q.over,0,1),full=q.energy>=q.most-.4,little=q.low&&burns,no=q.vain<.55?1-smooth(.12,.55,q.vain):0,can=q.locked?0:q.there??1;
 if(no)x+=3.6*no*Math.sin(q.vain*42); // not yet: it shakes its head, and what is there and the notch it has to reach stand out
 // Everything grows out of the hair line and goes back into it.
 const r=r0*(1+.2*lit-.13*q.wind*(1-lit)+.16*q.punch*q.punch),end=FROM+SPAN*e,pulse=.5+.5*Math.sin(t*TAU*1.15),warm=little?smooth(26,18,q.energy):0;
 g.save();g.lineCap='butt';
 g.globalAlpha=all*(.38+.16*lit+.2*no);g.fillStyle=dark;g.beginPath();g.arc(x,y,r+4,0,TAU);g.fill();
 arc(g,x,y,r,FROM,FROM+SPAN,hair,all*(full&&!lit?.34:.2),1);
 // What a wreck cannot hold any more
 if(q.most<99){g.setLineDash(TORN);arc(g,x,y,r,FROM+SPAN*q.most/100,FROM+SPAN,hot,all*.6,2.4);g.setLineDash(WHOLE)}
 const cold=1-lit;
 if(lit>.02){
  // Low, all of the rim goes over into the colour of embers.
  const n=PIECES,shine=lit*(.75+.25*rough(1,t*13))*(1-.45*warm*pulse),young=burns?1:lit;
  g.globalCompositeOperation='lighter';arc(g,x,y,r,FROM,end,violetHot(warm),all*.13*shine,11);arc(g,x,y,r,FROM,end,iceHot(warm),all*.2*shine,6.5);g.globalCompositeOperation='source-over';
  for(let i=0;i<n;i++){
   const a=FROM+SPAN*e*i/n,b=FROM+SPAN*e*(i+1)/n,u=i/(n-1),f=rough(i*.7,t*(9+5*u));
   arc(g,x,y,r,a,b+.012,rim(i,young,warm),all*(.62+.38*u)*(1-.35*warm*pulse),mix(2,2.1+2.5*f*(.45+.55*u),lit));
  }
  // The end that burns, with tongues that lick on along the empty rim.
  if(e>.004){
   const X=x+r*Math.cos(end),Y=y+r*Math.sin(end),z=8+3*rough(5,t*19);g.globalCompositeOperation='lighter';
   for(let i=0;i<4;i++){const l=(.05+.24*rough(9+i,t*(17+3*i)))*lit*(1-.4*warm),R=r+(i-1.5)*1.5;arc(g,x,y,R,end,end+l,iceHot(warm),all*.55*lit*(1-.12*i),1.1)}
   g.globalCompositeOperation='source-over';light(g,spark,X,Y,z,all*lit*(1-warm));light(g,ember,X,Y,z,all*lit*warm);
  }
 }
 // Filling, or as full as it gets.
 if(cold>.02&&!burns){
  if(!full)arc(g,x,y,r,FROM,end,(q.locked?softHot:goldHot)(no),all*cold*(q.locked?mix(.75,1,no):.95),2.2+1.4*no);
  if(q.locked){const a=FROM+SPAN*Math.min(q.open,.9*q.most)/100,C=Math.cos(a),S=Math.sin(a);g.globalAlpha=all*cold*.95;g.strokeStyle=gold;g.lineWidth=1.5+no;const l=4.5+2.5*no;g.beginPath();g.moveTo(x+(r-l)*C,y+(r-l)*S);g.lineTo(x+(r+l)*C,y+(r+l)*S);g.stroke()}
 }
 // The breath: a thin hard line that is drawn in.
 if(q.wind>.02&&!burns)arc(g,x,y,r,FROM,end,ice,all*.9*q.wind,1.2+1.2*q.wind);
 // The blow throws a ring off it.
 if(q.punch>.03){const k=1-q.punch;g.globalCompositeOperation='lighter';arc(g,x,y,r*(1+1.5*Math.sqrt(k)),0,TAU,ice,all*.7*q.punch*q.punch,.8+3*q.punch);arc(g,x,y,r,FROM,end,white,all*.8*q.punch*q.punch,5);g.globalCompositeOperation='source-over'}
 // One gleam runs round it.
 if(q.gleam<1.1){const k=smooth(0,.8,q.gleam),a=FROM+SPAN*k,f=1-smooth(.62,1.1,q.gleam);g.globalCompositeOperation='lighter';for(let i=0;i<9;i++)arc(g,x,y,r,Math.max(FROM,a-.13*(i+1)),Math.max(FROM,a-.13*i),whiteGold(i/8),all*f*(1-i/9),3.2-.2*i);arc(g,x,y,r,FROM,FROM+SPAN,gold,all*.35*f*k,1.6);g.globalCompositeOperation='source-over'}
 // In the middle the seconds while it burns, else the sign of what waits there.
 const num=burns?smooth(.25,.7,lit):q.lasts<.05?0:smooth(.45,.95,lit);
 if(num>.03){g.globalAlpha=all*num;const s=q.lasts;put(s<9.95?s.toFixed(1):Math.round(s)+'',x,y+r*.235,r*.68,warm>.5?beats(.55+.45*pulse):white)}
 g.globalAlpha=all;
 if(num<.97)chevrons(g,x,y,r*.27,2,(q.wind>.1?softIce:softGold)(can),(1-num)*mix(.4,full?mix(.62,1,q.gleam<1.4?1-smooth(.7,1.4,q.gleam):0):.85,can));
 g.restore();
}

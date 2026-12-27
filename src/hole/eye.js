// Through whose eyes the hole is seen from close by.
//
// The craft's own would show it wrongly for whoever flies there. At nine tenths of the speed of light all that lies ahead draws together to a fifth of its
// size: with boost held the hole stood still in the picture, or shrank, while the numbers beside it said that it came nearer. As if something kept the craft
// out. So how large it stands there is a matter of the place alone. The eye is somebody else's who is where the craft is and goes where the craft goes, but
// only so fast that the hole is as large as it has to be there. Far out he is at rest, as in the still views.
import {along,cross3,dot3,mix,smooth,unit} from '../base/maths.js';
import {kerr} from './kerr.js';

// How large the dark disk is to stand in the picture at r, in parts of its height, through the lens that the camera has there: two thirds of it far out, all of
// it where the horizon is passed. So the whole ring stays in sight until then, and only behind it opens round the craft. As the tangent of the angle from the
// middle to the edge. Farther out than about 1.4 it is less even for one who falls there without a push, and that is what is seen.
const asWide=r=>(.62+.48*kerr.outer/r)*Math.tan(mix(73,97,smooth(1.5,.45,r))*Math.PI/360);
const between=(f,a,b)=>{for(let i=0;i<40;i++){const x=(a+b)/2;if(f(x))a=x;else b=x}return (a+b)/2}; // where f stops being true on the way from a to b
// The dark disk for one who falls as the map does: the direction of its middle, in the axes of the map as he carries them, and the angle from there to its edge.
// Its edge is light that comes from the orbits on which light goes round. Four of them give it: the outermost to both sides, and one above and below.
export function darkFrom(p){
 // Without any spin those orbits lie all at one place, and between them there is nothing to look for. So there is always a little of it, for all that is reckoned from it.
 const {m,outer}=kerr,a=Math.abs(kerr.a)<1e-3?1e-3:kerr.a,f=kerr.field(p),{r,l}=f,h=Math.max(-1,Math.min(1,p[2]/r)),s=Math.max(1e-4,Math.sqrt(Math.max(0,1-h*h))),phi=kerr.polar(p).phi,D=r*r-2*m*r+a*a,fall=1-1/Math.sqrt(1+2*f.h);
 // The constants of the light that circles at x, and the square of its motion across the latitude, here.
 const X=x=>2*x*(x*x-2*m*x+a*a)/(x-m),spin=x=>(x*x+a*a-X(x))/a,third=x=>2*x*X(x)/(x-m),over=x=>third(x)-(spin(x)-a)**2+h*h*(a*a-(spin(x)/s)**2);
 const light=q=>2*m*(1+Math.cos(2/3*Math.acos(-q/m))),lo=Math.min(light(a),light(-a)),hi=Math.max(light(a),light(-a)),mid=between(x=>spin(x)*a>0,lo,hi),A=between(x=>over(x)>0,mid,lo),B=between(x=>over(x)>0,mid,hi);
 // The way to look for it. Light from an orbit farther in comes outward, from one farther out inward.
 const er=[Math.cos(phi)*s,Math.sin(phi)*s,h],eh=[p[0]*h/s,p[1]*h/s,-r*s],ef=[-p[1],p[0],0],ar=cross3(eh,ef),ah=cross3(ef,er),af=cross3(er,eh),all=dot3(er,ar),look=(x,T)=>{
  const L=spin(x),C=third(x),P=r*r+a*a-a*L,R=Math.sqrt(Math.max(0,P*P-D*C)),q=(x<r&&r>outer?(P+R)/D:C/(P+R))-1,k=[0,1,2].map(i=>(q*ar[i]+T*ah[i]+L*af[i])/all);
  return unit(along(k,l,-fall*dot3(l,k)).map(v=>-v));
 },x=(A+B)/2,T=Math.sqrt(Math.max(0,over(x))),e=[look(A,0),look(x,T),look(B,0),look(x,-T)];
 // The edge lies in a plane, also where the disk is more than half of the sky.
 let d=unit(cross3(along(e[2],e[0],-1),along(e[3],e[1],-1)));if(dot3(d,l)>0)d=d.map(v=>-v);
 return {d,half:Math.acos(Math.max(-1,Math.min(1,e.reduce((t,v)=>t+dot3(v,d),0)/4))),edge:e};
}
// The same disk for an eye that moves with u: what comes from ahead is drawn together there, and lies nearer to its way.
export function darkSeen(p,u){
 const {h,l}=kerr.field(p),{d,half}=darkFrom(p),w=along(u,l,-(1-1/Math.sqrt(1+2*h))*dot3(l,u)),G=Math.sqrt(1+dot3(w,w)),s=1/Math.sin(half),c=1/Math.tan(half),x=dot3(w,d);
 return {d:unit(d.map((v,i)=>s*v+(s*x/(G+1)+c)*w[i])),half:Math.atan2(1,G*c+s*x)};
}
// The place that the picture is drawn from, for a craft at p. As long as the sky is not wholly the one from here (seen, 0 to 1) that lies farther out on the same
// line. What the gas does goes by it too: so nothing takes hold of the craft that is not to be seen around it, and what is to be seen there does.
export function drawnFrom(p,seen){
 if(seen>=1)return p;
 const o=kerr.polar(p),r=o.r/Math.max(.008,seen);return kerr.place(r,o.h,Math.atan2(p[1],p[0])-Math.atan2(kerr.a,r));
}
// Light that comes past the craft the way d, in the axes of the map as the craft carries them: the way it goes for the eye of the picture. The craft is faster by far, and what
// comes from the side seems to it to come from ahead. S: place and motion of the craft, E those of the eye.
export function asSeen(d,S,E){
 const goes=o=>{const {h,l}=kerr.field(o.p);return along(o.u,l,-(1-1/Math.sqrt(1+2*h))*dot3(l,o.u))},turn=(k0,k,w)=>{const wk=dot3(w,k);return [Math.sqrt(1+dot3(w,w))*k0+wk,along(k,w,wk/(Math.sqrt(1+dot3(w,w))+1)+k0)]};
 const [k0,k]=turn(1,d,goes(S));return unit(turn(k0,k,goes(E).map(v=>-v))[1]);
}
// The motion of the eye for a craft at p with the motion u. seen: 0 the sky of the still views, 1 the one from here.
export function eyeOf(p,u,seen=1){
 const r=kerr.radius(p),{h,l}=kerr.field(p),near=seen*smooth(2.8,1.2,r);let own=[0,0,0];
 if(near>0){
  // Against those who fall with the map. What goes away from the hole is left out: whoever brakes would have it swell in front of him.
  const c=(1-1/Math.sqrt(1+2*h))*dot3(l,u),w=along(u,l,-c),{d,half}=darkFrom(p),W=along(w,d,-Math.min(0,dot3(w,d))),ww=dot3(W,W),to=dot3(W,d)/Math.sin(half),s=1/Math.tan(half);
  // Whoever goes on from there with a part k of the motion sees the same disk with the angle whose cotangent is this. It only gets smaller.
  const at=k=>Math.sqrt(1+k*k*ww)*s+k*to,goal=1/asWide(r);
  // Where the disk is as large as it has to be without any motion, that begins softly: else the sky would stop there from one picture to the next.
  if(goal>s&&ww>0){const k=smooth(0,.03,1-s/goal)*(at(1)<=goal?1:between(x=>at(x)<goal,0,1));own=along(W,l,(Math.sqrt(1+2*h)-1)*dot3(l,W)).map(v=>k*v)}
  // Behind the horizon it is to open round the craft, whatever the latitude. Over the poles even one who falls with the map would see it close again there: who comes away from it,
  // a little against the fall, has it as large as it has to be.
  const back=smooth(1.6*kerr.outer,kerr.outer,r);if(goal<s&&back>0){const q=back*between(x=>Math.sqrt(1+x*x)*s-x/Math.sin(half)>goal,0,6);own=along(d,l,(Math.sqrt(1+2*h)-1)*dot3(l,d)).map(v=>-q*v)}
  if(near>=1)return own;
 }
 return kerr.taking(p,[0,0,0]).map((v,i)=>mix(v,own[i],near));
}

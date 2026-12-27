// Somebody flies at the hole, and the size of the dark disk on the screen is measured on the way, lens and all. For tools/test/node/nearer.mjs and kicked.mjs.
import {world,begin,keys} from './rig.mjs';
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const T=world();T.timeUnit();const A=T.abyss,c=T.craft,K=T.kerr,rad=Math.PI/180,dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
// Half the angle of the dark disk as the picture shows it. As long as the sky is not wholly the one from here, it is seen from farther out through a longer lens.
const size=()=>{
 const o=K.polar(A.on?A.S.p:T.diskSpot(c.p)),k=A.on?Math.max(.008,A.sight):.008,here=k>=1&&A.eye,p=here?A.eye.p:K.place(o.r/k,o.h,o.phi),u=here?A.eye.u:A.on&&A.eye?K.taking(p,K.known(A.eye.p,A.eye.u).way):[0,0,0],F=K.field(p),e=(1-1/Math.sqrt(1+2*F.h))*dot(F.l,u),w=u.map((v,i)=>v-e*F.l[i]);
 const q=T.darkFrom(p),half=Math.atan2(1,Math.sqrt(1+dot(w,w))/Math.tan(q.half)+dot(w,q.d)/Math.sin(q.half));return half<1.5?100*Math.tan(half)/k/Math.tan(T.view.wide*rad/2):999};
// places: from where. ways: [[when, which keys are down from then on], ...], what it is called, by how much the hole may go back in the picture.
export function comes(places,ways){
for(const place of places)for(const [plan,name,most_=.012] of ways){
 const key=plan[0][1][0],steps=[...plan],from=steps[0][0];
 begin(T,T.places.findIndex(p=>p.name===place));T.resetTale();T.resetHurt();T.fresh();c.energy=100;keys(T);
 const L=[];let next=0,t=0,high=0,was=0,most=key==='KeyW'?60:34;for(;t<most;t+=1/60){while(steps.length&&steps[0][0]<=t)keys(T,...steps.shift()[1]);T.tick(1/60);T.resetHurt();A.power=1;const r=T.hole.far/T.UNIT;const y=dot(T.holeF,T.view.axes[1])/dot(T.holeF,T.view.axes[2])/Math.tan(T.view.wide*rad/2)/2;if(t>1.5+from&&r>1.2)high=Math.max(high,60*Math.abs(y-was));was=y;if(t>=next){next+=.25;L.push({t,r,s:size(),v:c.speed/1e3,rho:A.gas.rho})}if(A.gone)break}
 // From the first quarter of a second, against the largest it has been; and how much it grows in two seconds and a half, from two seconds after the start to the horizon.
 let top=0,back=0,slow=9,at=0,lost=0,where=0;L.forEach((o,i)=>{top=Math.max(top,o.s);back=Math.max(back,1-o.s/top);const a=L[i-10],b=L[i-4];if(a&&a.t>2+from){const g=Math.log(o.s/a.s)/2.5;if(g<slow){slow=g;at=a.r}}
  // The way to the hole that is left, by how much of it is gone in a second: how fast somebody comes nearer.
  if(b&&b.t>1.5+from&&o.r>2.2&&o.rho<.01&&b.rho<.01){const z=1-(o.v/o.r)/(b.v/b.r);if(z>lost){lost=z;where=b.r}}});
 ok(`${place}, ${name}: the hole never gets smaller`,A.gone&&back<most_,`at most ${(100*back).toFixed(1)} % back; in percent of the picture's height every two seconds: ${L.filter((o,i)=>i%8===1).map(o=>o.s.toFixed(0)).join(' ')}`);
 ok(`${place}, ${name}: and it never stands still`,slow>.006,`slowest from r ${at.toFixed(2)}: ${(100*slow).toFixed(1)} % a second`);
 // As Nox went by below, the lens looked down at it for two seconds, and the hole jumped up by a quarter of the picture.
 ok(`${place}, ${name}: and it does not nod in the picture`,high<.3,`up and down by ${high.toFixed(2)} of its height a second at most`);
 ok(`${place}, ${name}: nothing brakes in clear space`,lost<.3,`it comes nearer by ${(100*lost).toFixed(0)} % less a second later at most${lost?', from r '+where.toFixed(2):''}`);
}
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);
}

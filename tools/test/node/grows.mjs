// What the picture of the hole says has to be what the craft does. At nine tenths of the speed of light everything ahead draws together: seen with the craft's
// own eyes the hole stood still or shrank while the numbers said that it came nearer, and whoever flew there took it for a wall. So how large it stands in
// the picture is a matter of the place alone (hole/eye.js). Here somebody flies there in several ways, and at every quarter of a second the dark disk is measured by
// lines of sight of its own: is it larger than before, and as large as in all other flights at that place? With the spin the page has, and with none, hardly any and
// one the other way round, for all of these can be chosen there. And who only goes by must not see the sky stop dead. node tools/test/node/grows.mjs [spin]
import {world,begin,fly,keys} from '../lab/rig.mjs';
let wrong=0;const ok=(name,yes,seen)=>{if(!yes)wrong++;console.log((yes?'ok   ':'BAD  ')+name+(seen===undefined?'':'  '+seen))};
const only=process.argv[2]!==undefined?[+process.argv[2]]:[.9,0,.002,-.9];
for(const chi of only){
const few=chi!==.9&&only.length>1,says=chi===.9?'':'spin '+chi+', ';
const T=world({chi});T.timeUnit();const K=T.kerr,rad=Math.PI/180,dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),unit=v=>{const l=Math.hypot(...v);return v.map(x=>x/l)},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],{m,a,outer:H}=K;
// A line of sight is dark when its light can only come from the horizon.
const dark=(q,r)=>{if(!(q.E>0))return true;const R=x=>(x*x+a*a-a*q.L)**2-(x*x-2*m*x+a*a)*q.C;if(q.out>0){if(r<=H)return true;for(let i=1;i<200;i++)if(R(H+(r-H)*i/200)<=0)return false;return true}for(let i=1;i<200;i++)if(R(r*(1+(i/200)**2*4))<=0)return true;return false};
// The disk for one who falls as the map does, by its edge in eight directions: a cap of the sky, and one it stays for whoever goes on from there.
const cap=p=>{
 const S={p:[...p],u:[0,0,0]},F=K.frame(p,S.u),r=K.radius(p);let D=unit(K.field(p).l.map(v=>-v)),half=0;
 for(let n=0;n<3;n++){
  const X=unit(cross(D,Math.abs(D[2])>.95?[1,0,0]:[0,0,1])),Y=cross(D,X),at=[];
  for(let k=0;k<8;k++){const c=Math.cos(k*Math.PI/4),s=Math.sin(k*Math.PI/4),ray=w=>D.map((v,i)=>v*Math.cos(w)+(X[i]*c+Y[i]*s)*Math.sin(w));let lo=0,hi=Math.PI;for(let i=0;i<14;i++){const w=(lo+hi)/2;if(dark(K.ray(S,ray(w),F),r))lo=w;else hi=w}at.push(ray((lo+hi)/2))}
  const M=[0,1,2].map(i=>at.reduce((s,v)=>s+v[i],0)/8);let N=[0,0,0];for(let k=0;k<8;k++){const c=cross(at[k].map((v,i)=>v-M[i]),at[(k+1)%8].map((v,i)=>v-M[i]));N=N.map((v,i)=>v+c[i])}
  N=unit(N);if(dot(N,D)<0)N=N.map(v=>-v);D=N;half=Math.acos(Math.max(-1,Math.min(1,dot(M,N))));
 }
 return {d:D,half}},
against=(p,u)=>{const f=K.field(p),c=(1-1/Math.sqrt(1+2*f.h))*dot(f.l,u);return u.map((v,i)=>v-c*f.l[i])},
seen=({d,half},w)=>{const G=Math.sqrt(1+dot(w,w)),s=1/Math.sin(half),c=1/Math.tan(half),b=s*dot(w,d)/(G+1)+c;return {half:Math.atan2(1,G*c+s*dot(w,d)),d:unit(d.map((v,i)=>s*v+w[i]*b))}};
const flights={};
// aim: the nose is kept on the middle of the dark disk as the picture shows it.
const dive=(name,from,plan,aim,most=48)=>{
 const at=typeof from==='string'?T.places.findIndex(p=>p.name===from):0,out=flights[name]=[];begin(T,at);if(typeof from!=='string'){T.abyssAt(from);T.view.open=1}const A=T.abyss,c=T.craft;let i=0,next=0,eye=null;
 for(let t=0;t<most;t+=1/60){
  while(i<plan.length&&plan[i][0]<=t)keys(T,...plan[i++][1]);fly(T,1/60,60);T.hurt.shield=1;if(!A.on||!A.eye)continue;
  if(t>=next){next=t+.25;const o=seen(cap(A.eye.p),against(A.eye.p,A.eye.u)),z=A.axes.map(v=>dot(o.d,v));eye={right:Math.atan2(z[0],z[2])/rad,up:Math.asin(z[1])/rad};out.push({...eye,t,r:A.r,sight:A.sight,half:o.half/rad,size:o.half<1.5?100*Math.tan(o.half)/Math.tan(T.view.wide*rad/2):999});if(A.r<.125)break}
  if(aim&&eye){const a=eye.right*.027,b=eye.up*.027;c.yaw+=a*rad;c.pitch+=b*rad;c.aimYaw=c.yaw;c.aimPitch=c.pitch;eye.right-=a;eye.up-=b}
 }
};
dive('boost','Black Hole',[[0,['ShiftLeft']]]);dive('W','Black Hole',[[0,['KeyW']]],false,60);
if(!few)dive('Double Boost','Black Hole',[[0,['KeyW']],[1.5,['KeyW','ShiftLeft']],[1.6,['KeyW']],[1.7,['KeyW','ShiftLeft']]]);
dive('boost from the disk plane','Disk Plane',[[0,['ShiftLeft']]]);if(!few){dive('boost from over the pole','Polar View',[[0,['ShiftLeft']]]);dive('boost, aimed','Black Hole',[[0,['ShiftLeft']]],true);
 // Down over the pole, close to the axis: there even one who falls with the map sees it close again behind the horizon.
 dive('boost, down over the pole',{r:2.1,h:.97,phi:.5},[[0,['ShiftLeft']]]);dive('W, down over the other pole',{r:2.1,h:-.93,phi:.5},[[0,['KeyW']]])}
for(const [name,list] of Object.entries(flights)){
 // From where the sky is the one from here. A step is a quarter of a second in which the craft came nearer.
 const near=list.filter(o=>o.sight>=1);let least=9,at=0,top=0,back=0;near.forEach((o,i)=>{if(i&&o.r<near[i-1].r){const k=o.size/near[i-1].size;if(k<least){least=k;at=o.r}}top=Math.max(top,o.size);back=Math.max(back,1-o.size/top)});
 const show=r=>{const o=near.find(o=>o.r<=r);return o?o.size.toFixed(0):'-'};
 ok(says+name+': it grows all the way in',near.length>16&&least>.9985&&back<.002,`smallest step ${least.toFixed(3)} at r ${at.toFixed(2)}; in percent of the picture's height at r 2, 1.4, 1, .7, .5, .35, .28, .22, .16, .13: ${[2,1.4,1,.7,.5,.35,.28,.22,.16,.13].map(show).join(' ')}`);
}
// The same place, the same size, however fast. The disk is a little broader from over the pole.
for(const r of [2,1.4,1,.7,.5,.35,.28,.22]){
 const all=Object.values(flights).map(l=>{const i=l.findIndex(o=>o.r<=r&&o.sight>=1);if(i<1)return null;const a=l[i-1],b=l[i];return a.half+(b.half-a.half)*(a.r-r)/Math.max(1e-6,a.r-b.r)}).filter(x=>x!==null),lo=Math.min(...all),hi=Math.max(...all);
 ok(says+'as large in all flights at r '+r,all.length>(few?2:4)&&hi-lo<3.2,`half its angle ${lo.toFixed(1)} to ${hi.toFixed(1)} degrees in ${all.length} flights`);
}
{const o=Object.entries(flights).map(([n,l])=>[n,l.find(o=>o.r<=H)?.size]);ok(says+'the ring opens round the craft where the horizon is passed',o.every(([,z])=>z>98&&z<135),o.map(([n,z])=>n+' '+z?.toFixed(0)).join(', '))}
if(!few){const l=flights['boost, aimed'].filter(o=>o.r<1.9),off=Math.max(...l.map(o=>Math.hypot(o.right,o.up)));ok('who keeps the nose on it has it before him to the end',off<4,off.toFixed(1)+' degrees off at most, down to r '+l.at(-1)?.r.toFixed(2))}
// And what the eye goes by is what the lines of sight say.
if(T.darkFrom){let far=0,n=0;for(const r of [.15,.25,.3,.45,.8,1.4,2.3])for(const h of few?[0,.2]:[0,.2,-.6,.99]){const p=K.place(r,h,.7),x=cap(p),y=T.darkFrom(p);n++;far=Math.max(far,Math.abs(x.half-y.half)/rad,Math.acos(Math.min(1,dot(x.d,y.d)))/rad)}ok(says+'its edge as the eye reckons it',far<1.6,`${far.toFixed(2)} degrees off at most at ${n} places`)}
// Light that comes past the craft, as the eye of the picture has it: one ray, so its spin and its third constant are the same for both. By that the streaks of the gas go.
if(!few){let far=0,n=0;const f=T.asSeen;
 if(f)for(const r of [.2,.4,.9,1.6])for(const h of [.05,-.4])for(const D of [[1,0,0],[0,-1,0],[.6,.64,.48],[-.3,.2,-.93]]){const p=K.place(r,h,2),S={p,u:K.taking(p,[-1.1,.5,.2])},E={p,u:K.taking(p,[-.2,.1,.05])},d=unit(D),e=f(d,S,E),q=K.ray(S,d.map(v=>-v)),w=K.ray(E,e.map(v=>-v));n++;far=Math.max(far,Math.abs(q.L-w.L),Math.abs(q.Q-w.Q))}
 ok('the wind comes from where the picture has the gas',n>0&&far<1e-6,n?far.toExponential(1)+' apart at '+n+' rays':'no such turning')}
// In past the hole and out again, without a hand on the stick. How much the sky ahead and beside is moved by the motion of the eye may not change by a jolt.
if(!few){
 const star=(n,w)=>{const G=Math.sqrt(1+dot(w,w)),k=dot(w,n)/(G+1)+1;return unit(n.map((v,i)=>v+w[i]*k))},A=T.abyss;let most=0,at='',passes=0;
 for(const key of ['ShiftLeft','KeyW'])for(const [h,yaw] of [[.1,.35],[.4,.5],[-.3,-.4],[.1,-.55]]){
  T.restart(null,0,T.places[0]);T.abyssAt({r:2.2,h,phi:1,yaw});keys(T,key);let was=null,before=null,out=false;
  fly(T,30,60,t=>{T.resetHurt();if(!A.on||A.gone)return false;const w=against(A.eye.p,A.eye.u),[X,,Z]=A.axes,look=[Z,unit(Z.map((v,k)=>v+.7*X[k])),unit(Z.map((v,k)=>v-.7*X[k]))];
   if(before){const j=Math.max(...look.map(n=>{const [a,b,c]=[before,was,w].map(v=>star(n,v));return Math.hypot(...c.map((v,k)=>v-2*b[k]+a[k]))}))/rad;if(j>most){most=j;at=`${key}, h ${h}, at r ${A.r.toFixed(2)}`}}
   before=was;was=w;if(A.r>2.3&&t>3){out=true;return false}});
  if(out)passes++;
 }
 ok('who goes by and out again sees the sky move without a jolt',passes>2&&most<.3,`${most.toFixed(2)} degrees from one picture to the next at most (${at}), in ${passes} passes`);
}
}
console.log(wrong?wrong+' BAD':'All right');process.exit(wrong?1:0);

// The craft as its file describes it: pieces, hinges, sockets, and how all of it stands at this moment. Whatever craft lies in
// assets/craft flies, as long as its file follows the contract in pipeline/craft/CONTRACT.md. Axes: x right, y up, z nose.
// The file shows it with the wings open and every hinge at rest.
// Nothing in here needs the page, so that tools/test/node/craft.mjs can try it without one.
import {mouths,shape} from './state.js';
import {workshop} from './unpack.js';

const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len3=a=>Math.hypot(a[0],a[1],a[2]),unit=a=>{const l=len3(a)||1;return [a[0]/l,a[1]/l,a[2]/l]},cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

export const COLUMNS=256; // of the table of joints: one for every hinge, and for every piece that moves by itself
export const ADRIFT=272; // so many bodies beside the craft near the hole have a motion of their own in the picture
export const FRAME=new Set(['keel','frame','engine','cabin','pipe','vane','fin','flap','nozzle']);
export const turnBy=(d,a)=>{const s=Math.sin(a/2);return [d[0]*s,d[1]*s,d[2]*s,Math.cos(a/2)]},
 turnMul=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]],
 turned=(q,v)=>{const a=q[0],b=q[1],c=q[2],w=q[3],X=v[0],Y=v[1],Z=v[2],p=b*Z-c*Y+w*X,r=c*X-a*Z+w*Y,s=a*Y-b*X+w*Z;return [X+2*(b*s-c*r),Y+2*(c*p-a*s),Z+2*(a*r-b*p)]};

// What moves the hinges. By name in the file, here by number; gas, burn and spin are those of the engine they belong to.
const WHAT={shut:0,pitch:1,roll:2,yaw:3,brake:4,hover:5,gas:6,burn:10,spin:14},UP=[0,1,0];
export const now={v:new Float32Array(18),pitch:0,roll:0,lever:0,seat:0};
// posed: the same pieces with place and face as they are at this moment, wherever the wings are. Everything else about a piece reads the same there.
export const model={ready:false,J:null,pieces:[],posed:[],joints:[],sockets:{},cols:null,steps:[],pose:null,wing:[],wingAt:0};

export const table=()=>{const P=new Float32Array(8*COLUMNS);for(let i=0;i<COLUMNS;i++)P[4*i+3]=P[4*(COLUMNS+i)+3]=1;return P}; // turns, then shifts and whether it is seen
model.pose=table();
// Column c turns by (x,y,z,w) and shifts by (a,b,d), and column `on` carries it.
function put(P,c,on,x,y,z,w,a,b,d){
 const i=4*c,j=i+4*COLUMNS;
 if(on){
  const k=4*on,l=k+4*COLUMNS,X=P[k],Y=P[k+1],Z=P[k+2],W=P[k+3],p=Y*d-Z*b+W*a,q=Z*a-X*d+W*b,r=X*b-Y*a+W*d;
  a+=2*(Y*r-Z*q)+P[l];b+=2*(Z*p-X*r)+P[l+1];d+=2*(X*q-Y*p)+P[l+2];
  const u=W*x+X*w+Y*z-Z*y,v=W*y-X*z+Y*w+Z*x,s=W*z+X*y-Y*x+Z*w;w=W*w-X*x-Y*y-Z*z;x=u;y=v;z=s;
 }
 P[i]=x;P[i+1]=y;P[i+2]=z;P[i+3]=w;P[j]=a;P[j+1]=b;P[j+2]=d;
}
// The same, for a turn about point o.
function hang(P,c,on,o,x,y,z,w){
 const p=y*o[2]-z*o[1]+w*o[0],q=z*o[0]-x*o[2]+w*o[1],r=x*o[1]-y*o[0]+w*o[2];
 put(P,c,on,x,y,z,w,-2*(y*r-z*q),-2*(z*p-x*r),-2*(x*q-y*p));
}
// Where point x is that hangs in column c, and where a direction points.
// Both make one list and no more, or write into the one they are given: they run hundreds of times a picture.
export const point=(c,x,P=model.pose,to=[0,0,0])=>{const i=4*c,j=i+4*COLUMNS;toward(c,x,P,to);to[0]+=P[j];to[1]+=P[j+1];to[2]+=P[j+2];return to};
export const toward=(c,v,P=model.pose,to=[0,0,0])=>{const i=4*c,a=P[i],b=P[i+1],d=P[i+2],w=P[i+3],X=v[0],Y=v[1],Z=v[2],p=b*Z-d*Y+w*X,q=d*X-a*Z+w*Y,r=a*Y-b*X+w*Z;to[0]=X+2*(b*r-d*q);to[1]=Y+2*(d*p-a*r);to[2]=Z+2*(a*q-b*p);return to};
// The other way round: a direction in the craft's axes as it is in the file.
export const back=(c,v,P=model.pose)=>{const i=4*c;return turned([-P[i],-P[i+1],-P[i+2],P[i+3]],v)};
export const still=(c,P=model.pose)=>{const i=4*c,j=i+4*COLUMNS;return P[i+3]===1&&!P[i]&&!P[i+1]&&!P[i+2]&&!P[j]&&!P[j+1]&&!P[j+2]};
// Number i of a kind of socket as it is now.
export const socket=(type,i,P=model.pose)=>{const s=model.sockets[type]?.[i];return s?{at:point(s.joint||0,s.at,P),way:toward(s.joint||0,s.way||UP,P)}:null};

// How everything stands for the values in n. P: the table it goes into.
export function pose(n=now,P=model.pose){
 const v=n.v;
 for(const h of model.steps){
  if(h.kind==='hinge'||h.kind==='petal'){
   let a=0;for(let k=0;k<h.by.length;k+=2)a+=v[h.by[k]]*h.by[k+1];a*=h.sign;
   const s=Math.sin(a/2);hang(P,h.c,h.on,h.at,h.axis[0]*s,h.axis[1]*s,h.axis[2]*s,Math.cos(a/2));
  }else if(h.kind==='stick'){
   const q=turnMul(turnBy(h.axis,h.most*n.pitch),turnBy([0,0,1],h.most*n.roll));hang(P,h.c,h.on,h.at,...q);
  }else if(h.kind==='lever'){
   const s=Math.sin(h.most*n.lever/2);hang(P,h.c,h.on,h.at,h.axis[0]*s,h.axis[1]*s,h.axis[2]*s,Math.cos(h.most*n.lever/2));
  }else if(h.kind==='ram'){
   // One end sits on the hull, the other on the wing. The tube turns about the first and the rod slides out of it.
   const A=h.from,B=point(h.on,h.to,P),d=unit([B[0]-A[0],B[1]-A[1],B[2]-A[2]]),c=cross3(h.way,d),w=1+dot3(h.way,d),l=Math.hypot(c[0],c[1],c[2],w)||1,q=[c[0]/l,c[1]/l,c[2]/l,w/l];
   hang(P,h.tube,0,A,...q);const r=turned(q,h.to);put(P,h.rod,0,...q,B[0]-r[0],B[1]-r[1],B[2]-r[2]);
  }else{ // the pilot is not in the picture that his own eyes see
   const i=4*h.on,j=4*h.c;for(let k=0;k<4;k++)P[j+k]=P[i+k];for(let k=0;k<3;k++)P[j+4*COLUMNS+k]=P[i+4*COLUMNS+k];P[j+4*COLUMNS+3]=n.seat>.5?0:1;
  }
 }
 return P;
}
// Degrees for a stick and a lever that say how far they go, or a number that says that they do.
const reach=(x,own)=>Math.abs(x)>3?x*Math.PI/180:own;
// Takes in the .json of a model.
export function read(J){
 const L=J.pieces,N=J.joints,S=J.sockets,engineOf=p=>{const m=/^engine([0-3])$/.exec(p?.system||'');return m?+m[1]:-1},steps=[],cols=Uint8Array.from(L,p=>p.joint||0);
 if(!S.engine||S.engine.length!==4)throw Error('The model needs four sockets engine');
 if(!S.seat?.length)throw Error('The model needs a socket seat');
 let next=N.length+1;const column=()=>{if(next>=COLUMNS)throw Error('The model has more moving parts than the page has room for');return next++};
 const by=(d,e)=>{const l=[];for(const k in d)if(k in WHAT)l.push(k==='gas'||k==='burn'||k==='spin'?WHAT[k]+Math.max(0,e):WHAT[k],d[k]);return l};
 const done=new Set([0]),left=N.map((_,i)=>i+1);
 // What carries another hinge goes first.
 while(left.length){
  const k=left.findIndex(j=>done.has(N[j-1].parent||0));if(k<0)throw Error('The hinges of the model go round in a circle');
  const j=left.splice(k,1)[0],h=N[j-1],mine=L.map((p,i)=>i).filter(i=>L[i].joint===j),e=Math.max(-1,...mine.map(i=>engineOf(L[i]))),d=h.drive||{},o={c:j,on:h.parent||0,at:h.at,axis:unit(h.axis),sign:1};done.add(j);
  if('stick' in d)steps.push({...o,kind:'stick',most:-Math.abs(reach(d.stick,.22))});
  else if('lever' in d)steps.push({...o,kind:'lever',most:Math.abs(d.lever)>3?reach(d.lever,0):.6*Math.sign(o.axis[0]||1)});
  else if('gas' in d||'burn' in d){
   // Petals share one hinge in the file, and each has its own axis there. A ring whose petals have none stays as it is.
   steps.push({...o,kind:'hinge',by:[]});
   for(const i of mine)if(L[i].hinge){
    const p=L[i],a=unit(p.hinge),q=cross3(a,[0,0,-1]),c=cols[i]=column();
    steps.push({c,on:j,at:p.seat,axis:a,kind:'petal',by:by(d,e),sign:dot3(q,p.out)>0?-1:1});
   }
  }else steps.push({...o,kind:'hinge',by:by(d,e)});
 }
 // Rams: a tube on the hull and a rod on the wing with the same two ends.
 const pairs=new Map;L.forEach((p,i)=>{if(p.ram){const k=p.ram.flat().map(x=>x.toFixed(3)).join();pairs.set(k,[...(pairs.get(k)||[]),i])}});
 for(const two of pairs.values()){
  const [from,to]=L[two[0]].ram,on=L[two.find(i=>L[i].joint)]?.joint||0;if(!on)continue;
  const far=(i,x)=>len3([0,1,2].map(k=>L[i].at[k]-x[k])),tube=column(),rod=column(),free=two.filter(i=>!L[i].joint),hull=free.length?free:two.filter(i=>far(i,from)<far(i,to));
  for(const i of two)cols[i]=hull.includes(i)?tube:rod;
  steps.push({kind:'ram',tube,rod,on,from,to,way:unit([0,1,2].map(k=>to[k]-from[k]))});
 }
 const twins=new Map;L.forEach((p,i)=>{if(!p.pilot)return;const on=cols[i];if(!twins.has(on)){const c=column();twins.set(on,c);steps.push({kind:'twin',c,on})}cols[i]=twins.get(on)});
 L.forEach((p,i)=>{p.col=cols[i];p.engine=engineOf(p)});
 // Which of them the wings take along. The way of a flap or a fan is short, those count as where they are at rest.
 const moves=new Set;for(const h of steps){if(h.by?.some((k,i)=>!(i&1)&&k===WHAT.shut)||moves.has(h.on))moves.add(h.c);if(h.kind==='ram'){moves.add(h.tube);moves.add(h.rod)}}
 Object.assign(model,{J,pieces:L,posed:L.map(p=>Object.assign(Object.create(p),{at:[...p.at],out:[...(p.out||UP)]})),joints:N,sockets:S,cols,steps,columns:next,ready:true,wing:L.map((_,i)=>i).filter(i=>moves.has(cols[i])),wingAt:0});
 outline(J);place();return model;
}
// The table with the wings at `shut`, everything else at rest.
export const poseAt=shut=>{const v=new Float32Array(18);v[0]=shut;return pose({v,pitch:0,roll:0,lever:0,seat:0},table())};
function outline(J){
 const S=J.sockets,lo=[9,9,9],hi=[-9,-9,-9];
 for(const p of J.pieces)for(let k=0;k<3;k++){lo[k]=Math.min(lo[k],p.at[k]-p.size[k]);hi[k]=Math.max(hi[k],p.at[k]+p.size[k])}
 shape.lo=lo;shape.hi=hi;shape.mid=lo.map((x,k)=>(x+hi[k])/2);shape.half=Math.max(6.7,.05+Math.max(hi[0]-lo[0],hi[2]-lo[2])/2);
 shape.plan=[shape.mid[0],shape.mid[2],.3+Math.max(hi[0]-lo[0],hi[2]-lo[2])/2];
 const hull=J.pieces.filter(p=>p.system==='hull'&&!p.joint);shape.belly=Math.min(...hull.map(p=>p.at[1]-p.size[1]));
 // Whoever flies has set the seat high and looks over the hood onto the nose. The canopy leaves room for that: over the helmet stay two centimetres.
 {const [x,y,z]=S.seat[0].at;J.eye=shape.seat=[x,y+.07,z-.04]}
 if(S.hood?.length>2)shape.hood=S.hood.map(h=>h.at).sort((a,b)=>a[0]-b[0]);
 shape.stand=S.skid?.length?-Math.min(...S.skid.map(s=>s.at[1])):-lo[1];
 if(S.touch?.length)shape.touch=S.touch.map(t=>[...t.at]);
 shape.skin=Math.max(0,Math.min(.1,shape.stand+Math.min(shape.belly,...(S.touch||[]).filter(t=>!t.joint).map(t=>t.at[1]))-.02));
 mouths.wide=S.engine.reduce((s,e)=>s+e.radius/4,0);
}
// Where the places on the wings are now.
export function place(){
 if(now.v[0]!==model.wingAt){
  model.wingAt=now.v[0];
  for(const i of model.wing){const p=model.pieces[i],o=model.posed[i],c=p.col,a=point(c,p.at),b=toward(c,p.out||UP);for(let k=0;k<3;k++){o.at[k]=a[k];o.out[k]=b[k]}}
 }
 const S=model.sockets;S.touch?.forEach((t,i)=>{if(t.joint){const p=point(t.joint,t.at);for(let k=0;k<3;k++)shape.touch[i][k]=p[k]}});
 for(let i=0;i<4;i++){const e=S.engine[i],j=e.joint||0;mouths.at[i]=point(j,e.at);mouths.way[i]=toward(j,e.way||[0,0,-1])}
}
// Has the packed model made ready for the card, in a thread of its own where there is one.
export const unpacked=(pack,J,cols)=>new Promise((yes,no)=>{
 const done=m=>m.made?yes(m.made):no(Error(m.wrong)),here=()=>{const port={postMessage:done};workshop(port);port.onmessage({data:{pack,J,cols}})};let w=null;
 try{const url=URL.createObjectURL(new Blob(['('+workshop+')(self)'],{type:'text/javascript'}));w=new Worker(url);setTimeout(()=>URL.revokeObjectURL(url),9000)}catch(e){here();return}
 w.onmessage=e=>{w.terminate();done(e.data)};w.onerror=e=>{w.terminate();no(Error('The model could not be unpacked. '+(e.message||'')))};
 w.postMessage({pack,J,cols},[pack]);
});

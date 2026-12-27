// What of the craft can be seen while it is whole, and which plates keep the sky from what lies under them. What nobody can see is not
// drawn until a plate goes, so whatever is missed here is a hole in the craft: every triangle sends out rays of its own in all positions
// of wings, legs, flaps and petals, then come the lenses that look at the craft nearly all the time, then the rims of what they have seen.
// At the end every piece is taken off alone, and it says behind which of them one looks right through the craft.
//   node pipeline/craft/sight.mjs <folder> [name]      between export.py and pack.py, it writes into <name>.bin what they need
//   node pipeline/craft/sight.mjs <folder> <name> seat      only the lens in the seat has moved: what it sees now is added to what was seen before
import fs from 'node:fs';import path from 'node:path';import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';import {fileURLToPath} from 'node:url';
import {model,point,pose,read,table} from '../../src/craft/model.js';

const M=8/32767,GLASS=4,BOTH=new Set([23,24]),EPS=6e-4,G=2.399963229728653,RAYS=320,ROW=RAYS/32;
// States of the hinges: v as in craft/model.js (shut, pitch, roll, yaw, brake, hover, gas x4, burn x4, spin x4). The first is the file's own.
const STATES=[{},{0:1},{5:1},{0:1,5:1},{0:.5,5:.5},{1:1,2:1,4:1,10:1,11:1,12:1,13:1},{1:-1,2:-1,3:1,6:1,7:1,8:1,9:1,0:1}];
// Lenses: state, where it stands, where it looks (x right, y up, z nose), degrees up, how many points wide and high. inside: the eye in the seat, which does not see the pilot.
const lenses=eye=>[
 ...[0,1,5].flatMap(s=>[[s,[0,3.4,-15.5],[0,.6,0],34,900,560],[s,[0,1.6,-7.5],[0,.2,0],60,900,700]]),
 // From all round, near and far, over and over.
 ...[[0,60],[1,40],[2,30],[4,20],[5,20],[6,10]].flatMap(([s,n])=>Array.from({length:n},(_,i)=>{const a=i*G+s,y=1-(2*i+1)/n,r=Math.sqrt(1-y*y),d=6+5*((i*.618+.2*s)%1);return [s,[d*r*Math.cos(a),d*y,d*r*Math.sin(a)],[(i%3-1)*1.2,0,(i%5-2)*1.6],54,480,360]})),
 ...[0,1].flatMap(s=>[[2.2,2.2,-7],[-3.2,1.2,-6.5],[5.5,.4,-8],[-5.5,-2.4,-7],[7,3,2],[-7,2,3],[2.4,2,8.6],[-2.6,-1,8.4],[0,9,-1],[1,-9,-1]].map(p=>[s,p,[p[0]*.12,0,p[2]*.12],62,520,400])),
 ...[2,3].flatMap(s=>[[5,-.6,6],[-5,-.7,-6],[0,-.8,9],[1.2,-3,2]].map(p=>[s,p,[0,-.4,p[2]*.2],55,600,420])),
 ...[[0,0,0],[.10,.02,.08],[-.10,.03,.08],[0,.04,.14],[0,-.08,.05]].flatMap(o=>{const e=eye.map((x,k)=>x+o[k]);return [[0,-.12,1],[0,.7,.8],[.9,.6,.7],[-.9,.6,.7],[0,-.75,.7],[1,-.5,.55],[-1,-.5,.55],[1,.15,-.2],[-1,.15,-.2],[0,1,.1]].map(d=>[0,e,e.map((x,k)=>x+d[k]),84,o[0]||o[1]||o[2]?320:900,o[0]||o[1]||o[2]?220:620,1])})];

const share=(T,n)=>new T(new SharedArrayBuffer(n*T.BYTES_PER_ELEMENT));
// ---- A tree over triangles. V: nine numbers for each, in the order of `list`. One tree for all states, its boxes are measured anew for each.
function tree(V,n){
 const list=new Int32Array(n).map((_,i)=>i),mid=new Float32Array(3*n);for(let i=0;i<n;i++)for(let k=0;k<3;k++)mid[3*i+k]=(Math.min(V[9*i+k],V[9*i+3+k],V[9*i+6+k])+Math.max(V[9*i+k],V[9*i+3+k],V[9*i+6+k]))/2;
 const kid=[],num=[],BINS=16,todo=[[0,n,0]];kid.push(0);num.push(0);
 const cnt=new Int32Array(BINS),bb=new Float32Array(6*BINS),area=b=>{const x=Math.max(0,b[3]-b[0]),y=Math.max(0,b[4]-b[1]),z=Math.max(0,b[5]-b[2]);return x*y+y*z+z*x};
 while(todo.length){
  const [from,to,at]=todo.pop(),c=to-from;let lo=[9e9,9e9,9e9],hi=[-9e9,-9e9,-9e9];for(let i=from;i<to;i++)for(let k=0;k<3;k++){const x=mid[3*list[i]+k];if(x<lo[k])lo[k]=x;if(x>hi[k])hi[k]=x}
  let best=1e30,axis=-1,cut=0;
  if(c>4)for(let a=0;a<3;a++){
   const w=hi[a]-lo[a];if(w<1e-6)continue;cnt.fill(0);for(let b=0;b<BINS;b++){bb[6*b]=bb[6*b+1]=bb[6*b+2]=9e9;bb[6*b+3]=bb[6*b+4]=bb[6*b+5]=-9e9}
   for(let i=from;i<to;i++){const t=list[i],b=Math.min(BINS-1,Math.floor((mid[3*t+a]-lo[a])/w*BINS));cnt[b]++;for(let k=0;k<3;k++)for(let j=0;j<3;j++){const x=V[9*t+3*j+k];if(x<bb[6*b+k])bb[6*b+k]=x;if(x>bb[6*b+3+k])bb[6*b+3+k]=x}}
   const R=new Float64Array(BINS),acc=[9e9,9e9,9e9,-9e9,-9e9,-9e9],grow=b=>{for(let k=0;k<3;k++){acc[k]=Math.min(acc[k],bb[6*b+k]);acc[3+k]=Math.max(acc[3+k],bb[6*b+3+k])}};let m=0;
   for(let b=BINS-1;b>0;b--){grow(b);m+=cnt[b];R[b]=m?m*area(acc):0}
   acc.fill(9e9,0,3);acc.fill(-9e9,3);m=0;for(let b=0;b<BINS-1;b++){grow(b);m+=cnt[b];const s=(m?m*area(acc):0)+R[b+1];if(m&&m<c&&s<best){best=s;axis=a;cut=lo[a]+w*(b+1)/BINS}}
  }
  if(axis<0){kid[at]=from;num[at]=c;continue}
  let i=from,j=to-1;while(i<=j){if(mid[3*list[i]+axis]<cut)i++;else{const t=list[i];list[i]=list[j];list[j]=t;j--}}
  if(i===from||i===to)i=from+(c>>1);
  const k=kid.length;kid.push(0,0);num.push(0,0);kid[at]=k;num[at]=0;todo.push([from,i,k],[i,to,k+1]);
 }
 return {list,kid:Int32Array.from(kid),num:Int32Array.from(num)};
}
function fit(B,V,kid,num){
 for(let q=kid.length-1;q>=0;q--){
  let a=9e9,b=9e9,c=9e9,d=-9e9,e=-9e9,f=-9e9;
  if(num[q])for(let o=9*kid[q],end=o+9*num[q];o<end;o+=3){const x=V[o],y=V[o+1],z=V[o+2];if(x<a)a=x;if(x>d)d=x;if(y<b)b=y;if(y>e)e=y;if(z<c)c=z;if(z>f)f=z}
  else for(let k=0,o=6*kid[q];k<2;k++,o+=6){if(B[o]<a)a=B[o];if(B[o+1]<b)b=B[o+1];if(B[o+2]<c)c=B[o+2];if(B[o+3]>d)d=B[o+3];if(B[o+4]>e)e=B[o+4];if(B[o+5]>f)f=B[o+5]}
  B[6*q]=a;B[6*q+1]=b;B[6*q+2]=c;B[6*q+3]=d;B[6*q+4]=e;B[6*q+5]=f;
 }
}
// The triangle a ray meets: the first (near) or any. -1 none. ghost: marks of triangles that are not there for this ray.
const stack=new Int32Array(96);
function shoot(S,ox,oy,oz,dx,dy,dz,far,near,ghost){
 const {B,V,kid,num}=S,ix=1/(dx||1e-12),iy=1/(dy||1e-12),iz=1/(dz||1e-12);let sp=1,got=-1;stack[0]=0;
 while(sp){
  const q=stack[--sp],o=6*q;let a=(B[o]-ox)*ix,b=(B[o+3]-ox)*ix,t0=a<b?a:b,t1=a<b?b:a;a=(B[o+1]-oy)*iy;b=(B[o+4]-oy)*iy;t0=Math.max(t0,a<b?a:b);t1=Math.min(t1,a<b?b:a);a=(B[o+2]-oz)*iz;b=(B[o+5]-oz)*iz;t0=Math.max(t0,a<b?a:b);t1=Math.min(t1,a<b?b:a);
  if(t1<0||t0>t1+1e-6||t0>far)continue;
  const n=num[q];
  if(!n){const k=kid[q],p=6*k,s=p+6,da=(B[p]+B[p+3]-B[s]-B[s+3])*dx+(B[p+1]+B[p+4]-B[s+1]-B[s+4])*dy+(B[p+2]+B[p+5]-B[s+2]-B[s+5])*dz;if(da>0){stack[sp++]=k;stack[sp++]=k+1}else{stack[sp++]=k+1;stack[sp++]=k}continue}
  for(let t=kid[q],e=t+n;t<e;t++){
   if(ghost&&ghost[t])continue;
   const p=9*t,ax=V[p],ay=V[p+1],az=V[p+2],ux=V[p+3]-ax,uy=V[p+4]-ay,uz=V[p+5]-az,vx=V[p+6]-ax,vy=V[p+7]-ay,vz=V[p+8]-az,hx=dy*vz-dz*vy,hy=dz*vx-dx*vz,hz=dx*vy-dy*vx,det=ux*hx+uy*hy+uz*hz;if(det>-1e-14&&det<1e-14)continue;
   const f=1/det,sx=ox-ax,sy=oy-ay,sz=oz-az,u=f*(sx*hx+sy*hy+sz*hz);if(u<-1e-7||u>1.0000001)continue;
   const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,v=f*(dx*qx+dy*qy+dz*qz);if(v<-1e-7||u+v>1.0000001)continue;
   const w=f*(vx*qx+vy*qy+vz*qz);if(w>1e-6&&w<far){got=t;if(!near)return t;far=w}
  }
 }
 return got;
}
// ---- One thread's share of the work.
function work(d,say){
 const {what,from,to}=d,S=d.S;
 if(what==='triangles'){ // rays from places all over a triangle into all directions, or only from along one of its sides
  const {V,col,seen,bits,todo,edge,first}=d;
  for(let j=from;j<to;j++){
   const t=todo[j];if(seen[t])continue;const o=9*t,ax=V[o],ay=V[o+1],az=V[o+2],ux=V[o+3]-ax,uy=V[o+4]-ay,uz=V[o+5]-az,vx=V[o+6]-ax,vy=V[o+7]-ay,vz=V[o+8]-az;
   let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);if(l<1e-12)continue;nx/=l;ny/=l;nz/=l;
   const bx=Math.abs(nx)<.7?1:0,by=1-bx;let ex=by*nz,ey=-bx*nz,ez=bx*ny-by*nx;const m=Math.hypot(ex,ey,ez);ex/=m;ey/=m;ez/=m;const fx=ny*ez-nz*ey,fy=nz*ex-nx*ez,fz=nx*ey-ny*ex;
   const N=edge?48:Math.min(RAYS,Math.round(32+1200*Math.sqrt(l))),g=edge?edge[j]:0;let free=false; // l: twice its area
   for(let i=0;i<N;i++){
    // What stood in the way and moves along stands in the way in every state of the hinges.
    if(!first&&!edge&&!(bits[ROW*t+(i>>5)]>>>(i&31)&1))continue;
    let u=(.5+i*.7548776662466927+t*.61803398875)%1,v=(.5+i*.5698402909980532+t*.32471795724)%1;if(u+v>1){u=1-u;v=1-v}
    if(edge){ // a strip two centimetres wide along side g, from corner g to the next
     const e=(i+.5)/N,w=v*Math.min(.33,.02/Math.sqrt(l)),k=[w,w,w];k[g]+=(1-3*w)*(1-e);k[(g+1)%3]+=(1-3*w)*e;u=k[1];v=k[2];
    }
    const side=i%4===3?-1:1,c=Math.sqrt((i*.6180339887+.37)%1)*.995+.005,s=Math.sqrt(1-c*c),a=i*G+t,p=s*Math.cos(a),q=s*Math.sin(a),dx=ex*p+fx*q+nx*c*side,dy=ey*p+fy*q+ny*c*side,dz=ez*p+fz*q+nz*c*side;
    const h=shoot(S,ax+ux*u+vx*v+nx*EPS*side,ay+uy*u+vy*v+ny*EPS*side,az+uz*u+vz*v+nz*EPS*side,dx,dy,dz,30,false,null);
    if(h<0){free=true;break}if(first&&S.col[h]!==col[t])bits[ROW*t+(i>>5)]|=1<<(i&31);
   }
   if(free)seen[t]=edge?3:1;
  }
 }else if(what==='lens'||what==='proof'){ // what a lens sees
  let hits=0,lost=0,sky=0;const {p,look:at,deg,w,h,ghost,own,seen}=d,F=[0,1,2].map(k=>at[k]-p[k]),l=Math.hypot(...F);F.forEach((x,k)=>F[k]=x/l);const up=Math.abs(F[1])>.98?[0,0,1]:[0,1,0],X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],R=X(up,F),r=Math.hypot(...R);R.forEach((x,k)=>R[k]=x/r);const U=X(F,R),e=Math.tan(deg*Math.PI/360),asp=w/h;
  for(let y=from;y<to;y++)for(let x=0;x<w;x++){
   const a=((x+.5)/w*2-1)*e*asp,b=(1-(y+.5)/h*2)*e,D=[0,1,2].map(k=>F[k]+R[k]*a+U[k]*b),q=shoot(S,p[0],p[1],p[2],D[0],D[1],D[2],60,true,ghost?S.ghost:null);if(q>=0){if(what==='lens')seen[own[q]]=2;else{hits++;if(!seen[own[q]]){d.miss[own[q]]=1;lost++;if(shoot(S,p[0],p[1],p[2],D[0],D[1],D[2],60,false,d.shown)<0)sky++}}}
  }
  if(d.met){Atomics.add(d.met,0,hits);Atomics.add(d.met,1,lost);Atomics.add(d.met,2,sky)}
 }else if(what==='lids'){ // which plates hang over a corner, and how much of its sky each of them takes
  const {P,N,two,todo,lid,lids,part,rays}=d,hit=new Map;
  for(let j=from;j<to;j++){
   const i=todo[j],ox=P[3*i],oy=P[3*i+1],oz=P[3*i+2];hit.clear();
   for(let s=1;s>=(two[i]?-1:1);s-=2){
    const nx=N[3*i]*s,ny=N[3*i+1]*s,nz=N[3*i+2]*s,bx=Math.abs(nx)<.7?1:0,by=1-bx;let ex=by*nz,ey=-bx*nz,ez=bx*ny-by*nx;const m=Math.hypot(ex,ey,ez)||1;ex/=m;ey/=m;ez/=m;const fx=ny*ez-nz*ey,fy=nz*ex-nx*ez,fz=nx*ey-ny*ex;
    for(let k=0;k<rays;k++){const c=1-(k+.5)/rays,r=Math.sqrt(1-c*c),a=k*G,p=r*Math.cos(a),q=r*Math.sin(a),h=shoot(S,ox+nx*.002,oy+ny*.002,oz+nz*.002,ex*p+fx*q+nx*c,ey*p+fy*q+ny*c,ez*p+fz*q+nz*c,14,true,null);if(h>=0){const o=S.piece[h];if(lid[o])hit.set(o,(hit.get(o)||0)+c+.05)}}
   }
   const top=[...hit].sort((a,b)=>b[1]-a[1]).slice(0,4),sum=top.reduce((a,x)=>a+x[1],0)||1;for(let k=0;k<4;k++){lids[4*i+k]=k<top.length?top[k][0]:65535;part[4*i+k]=k<top.length?Math.round(top[k][1]/sum*255):0}
  }
 }
 else if(what==='gaps'){ // what is behind a piece: sky where the craft was, with craft all round it
  const {list,over,at,size,out,up,kind,mid,res}=d,n=S.piece.length,W=80,ghost=new Uint8Array(n),first=new Int16Array(W*W),open=new Uint8Array(W*W),gone=new Uint8Array(up.length),X=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],U=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
  for(let j=from;j<to;j++){
   const i=list[j],lo=[9,9,9],hi=[-9,-9,-9];for(let k=0;k<up.length;k++){let q=k;while(q>=0&&q!==i)q=up[q];gone[k]=q===i?1:0;if(q===i)for(let c=0;c<3;c++){lo[c]=Math.min(lo[c],at[3*k+c]-size[3*k+c]);hi[c]=Math.max(hi[c],at[3*k+c]+size[3*k+c])}}
   const p=lo.map((x,k)=>(x+hi[k])/2),s=Math.hypot(...lo.map((x,k)=>(hi[k]-x)/2)),dist=1.6+2.2*s,e=1.1*s/Math.sqrt(dist*dist-s*s);let o=[out[3*i],out[3*i+1],out[3*i+2]];if(Math.hypot(...o)<.5)o=U([p[0]-mid[0],p[1]-mid[1]+.01,0]);
   const a=U(X(Math.abs(o[1])<.9?[0,1,0]:[1,0,0],o)),b=X(o,a);
   for(const [u,v] of [[0,0],[1,0],[-1,0],[0,1],[0,-1]]){
    const D=U(o.map((x,k)=>x+a[k]*u+b[k]*v)),E=p.map((x,k)=>x+D[k]*dist),F=D.map(x=>-x),R=U(X(Math.abs(F[1])<.95?[0,1,0]:[0,0,1],F)),T=X(F,R),ray=c=>{const x=((c%W+.5)/W*2-1)*e,y=(1-((c/W|0)+.5)/W*2)*e;return [F[0]+R[0]*x+T[0]*y,F[1]+R[1]*x+T[1]*y,F[2]+R[2]*x+T[2]*y]},way=[];
    for(let t=0;t<n;t++)ghost[t]=over[t]!==65535?1:0;let mine=0,bad=0,hit=null;
    for(let c=0;c<W*W;c++){const r=ray(c),h=shoot(S,E[0],E[1],E[2],r[0],r[1],r[2],60,true,ghost);first[c]=h<0?-1:gone[S.piece[h]]?1:0;open[c]=0;if(h<0){open[c]=1;way.push(c)}}
    for(let t=0;t<n;t++)ghost[t]=gone[S.piece[t]]||over[t]!==65535&&!gone[over[t]]?1:0;
    for(let c=0;c<W*W;c++)if(first[c]===1){mine++;const r=ray(c);if(shoot(S,E[0],E[1],E[2],r[0],r[1],r[2],60,false,ghost)<0)first[c]=2}
    while(way.length){const c=way.pop(),x=c%W;for(const m of [x?c-1:-1,x<W-1?c+1:-1,c-W,c+W])if(m>=0&&m<W*W&&!open[m]&&first[m]===2){open[m]=1;way.push(m)}}
    for(let c=0;c<W*W;c++)if(first[c]===2&&!open[c]){bad++;hit??=ray(c).map((x,k)=>E[k]+x*dist)}
    if(bad>res[8*i]){res[8*i]=bad;res[8*i+1]=mine;for(let k=0;k<3;k++){res[8*i+2+k]=hit[k];res[8*i+5+k]=D[k]}}
   }
  }
 }
 say('done');
}
if(!isMainThread)parentPort.on('message',d=>work(d,m=>parentPort.postMessage(m)));
else{
 const [folder,name='fighter',only]=process.argv.slice(2),file=k=>path.join(folder,name+'.'+k),J=JSON.parse(fs.readFileSync(file('json'))),bin=fs.readFileSync(file('bin')),t0=Date.now(),took=()=>((Date.now()-t0)/1000).toFixed(1)+' s';
 const T={int8:Int8Array,uint8:Uint8Array,int16:Int16Array,uint16:Uint16Array,uint32:Uint32Array},A=k=>{const s=J.streams[k];return new T[s.type](bin.buffer,bin.byteOffset+s.at,s.wide*s.count)};
 const pos=A('pos'),O=A('piece'),K=A('kind'),oct=A('normal'),mode=A('mode'),I=A('index'),lids=A('lids'),part=A('share'),n=J.corners,nt=I.length/3,L=J.pieces;read(J);
 // Everything in the state s: corners, then the triangles of the tree and those that are asked.
 const at=(s,out)=>{const v=new Float32Array(18);for(const k in s)v[k]=s[k];const P=pose({v,pitch:s[1]||0,roll:s[2]||0,lever:0,seat:0},table()),m=Array.from({length:model.columns},(_,c)=>{const o=point(c,[0,0,0],P),x=[[1,0,0],[0,1,0],[0,0,1]].map(e=>point(c,e,P).map((y,k)=>y-o[k]));return [...x.flat(),...o]});
  for(let i=0;i<n;i++){const q=m[model.cols[O[i]]],x=pos[3*i]*M,y=pos[3*i+1]*M,z=pos[3*i+2]*M;for(let k=0;k<3;k++)out[3*i+k]=q[k]*x+q[3+k]*y+q[6+k]*z+q[9+k]}return out};
 const corners=new Float32Array(3*n);at({},corners);
 const asks=[],stops=[];for(let t=0;t<nt;t++){const a=I[3*t],m=mode[a]&15;if(K[4*a]===GLASS||m===1||m===5)continue;asks.push(t);if(!m)stops.push(t)}
 const na=asks.length,ns=stops.length,fill=(list,V)=>{for(let j=0;j<list.length;j++)for(let k=0;k<3;k++){const v=3*I[3*list[j]+k];V[9*j+3*k]=corners[v];V[9*j+3*k+1]=corners[v+1];V[9*j+3*k+2]=corners[v+2]}};
 const raw=new Float32Array(9*ns);fill(stops,raw);const tr=tree(raw,ns),order=Array.from(tr.list,i=>stops[i]);
 const S={B:share(Float32Array,6*tr.kid.length),V:share(Float32Array,9*ns),kid:share(Int32Array,tr.kid.length),num:share(Int32Array,tr.num.length),col:share(Uint8Array,ns),piece:share(Uint16Array,ns),ghost:share(Uint8Array,ns)};S.kid.set(tr.kid);S.num.set(tr.num);
 order.forEach((t,j)=>{const o=O[I[3*t]];S.col[j]=model.cols[o];S.piece[j]=o;S.ghost[j]=L[o].pilot?1:0});
 const V=share(Float32Array,9*na),col=share(Uint8Array,na),seen=share(Uint8Array,na),bits=share(Uint32Array,ROW*na),back=new Int32Array(nt).fill(-1),own=share(Int32Array,ns);asks.forEach((t,j)=>{col[j]=model.cols[O[I[3*t]]];back[t]=j});order.forEach((t,j)=>own[j]=back[t]);
 const many=Math.max(1,Math.min(+(process.env.THREADS||4),32)),crew=Array.from({length:many},()=>new Worker(fileURLToPath(import.meta.url)));
 const all=(d,count,chunk)=>new Promise((yes,no)=>{let next=0,left=0;const give=w=>{if(next>=count){if(!left)yes();return}left++;w.postMessage({S,...d,from:next,to:Math.min(count,next+chunk)});next+=chunk};for(const w of crew){w.removeAllListeners('message');w.removeAllListeners('error');w.on('message',()=>{left--;give(w)});w.on('error',no)}for(const w of crew)give(w)});
 const said=[],set=s=>{at(s,corners);fill(order,S.V);fit(S.B,S.V,S.kid,S.num);fill(asks,V)},count=()=>{let c=0;for(const x of seen)if(x)c++;return c};
 console.log('  tree of '+ns+' triangles in '+tr.kid.length+' boxes, '+took());const eyes=lenses(J.eye);
 if(only==='seat'){
  set({});for(const [,p,look,deg,w,h,inside] of eyes)if(inside)await all({what:'lens',p,look,deg,w,h,ghost:true,own,seen},h,16);for(const w of crew)w.terminate();
  let more=0;asks.forEach((t,j)=>{const c=[I[3*t],I[3*t+1],I[3*t+2]];if(seen[j]&&c.some(v=>mode[v]&32)){more++;for(const v of c)mode[v]&=~32}});
  fs.writeFileSync(file('bin'),bin);console.log('  '+count()+' triangles are seen from the seat, '+more+' of them nobody had seen before, '+took());process.exit(0);
 }
 for(const [k,s] of STATES.entries()){
  set(s);const list=[];for(let j=0;j<na;j++)if(!seen[j]&&(!k||bits.subarray(ROW*j,ROW*j+ROW).some(x=>x)))list.push(j);const todo=share(Int32Array,list.length);todo.set(list);const was=count();
  await all({what:'triangles',V,col,seen,bits,todo,first:!k},list.length,1000);const mid=count();
  for(const [q,p,look,deg,w,h,inside] of eyes)if(q===k)await all({what:'lens',p,look,deg,w,h,ghost:!!inside,own,seen},h,16);
  said.push((mid-was)+'+'+(count()-mid));if(!k)console.log('  the first state '+took());
 }
 console.log('  seen by rays of their own + by a lens, state by state: '+said.join(', ')+', '+took());
 // A narrow view that all rays of a triangle have missed begins at the side where the next one is seen. So that strip is asked once more.
 const id=new Int32Array(n),place=new Map;for(let i=0;i<n;i++){const q=pos[3*i]+','+pos[3*i+1]+','+pos[3*i+2]+','+O[i];let v=place.get(q);if(v===undefined)place.set(q,v=i);id[i]=v}
 const side=(j,g)=>{const a=id[I[3*asks[j]+g]],b=id[I[3*asks[j]+(g+1)%3]];return a<b?a*n+b:b*n+a};let rims=0;
 for(let round=0;round<3;round++){
  const lit=new Set;for(let j=0;j<na;j++)if(seen[j]&&(!round||seen[j]===3))for(let g=0;g<3;g++)lit.add(side(j,g));
  const list=[],on=[];for(let j=0;j<na;j++)if(!seen[j])for(let g=0;g<3;g++)if(lit.has(side(j,g))){list.push(j);on.push(g)}
  const todo=share(Int32Array,list.length),edge=share(Uint8Array,list.length);todo.set(list);edge.set(on);const was=count();
  for(const s of [0,1,2]){set(STATES[s]);await all({what:'triangles',V,col,seen,bits,todo,edge},list.length,1000)}
  rims+=count()-was;if(count()-was<200)break;
 }
 // From other places over and over, until hardly a point there looks through the craft because of a triangle that would not be drawn.
 // Where another one lies behind it that is drawn, there is only another dark corner to see.
 const miss=share(Uint8Array,na),met=share(Int32Array,3),shown=share(Uint8Array,ns);let round=0,rate=1;const rounds=[];
 for(;round<8&&rate>5e-6;round++){
  met.fill(0);for(let j=0;j<ns;j++)shown[j]=seen[own[j]]?0:1; // those that count as not there
  for(const s of [0,1,2,0,5]){set(STATES[s]);for(let i=0;i<8;i++){const k=i+8*(s+5*round),a=k*G*1.7+.3,y=1-2*((k*.7548776662)%1),r=Math.sqrt(1-y*y),d=5.5+6*((k*.5698402910)%1);await all({what:'proof',p:[d*r*Math.cos(a),d*y,d*r*Math.sin(a)],look:[(k%3-1)*1.3,0,(k%7-3)*1.2],deg:50,w:480,h:360,own,seen,miss,met,shown},360,16)}}
  for(let j=0;j<na;j++)if(miss[j]&&!seen[j])seen[j]=4;rate=met[2]/met[0];rounds.push((met[1]/met[0]*1e5).toFixed(0)+' ('+(rate*1e5).toFixed(1)+')');
 }
 console.log('  of 100000 points of the craft, seen from 40 places at a time, so many showed something that would not be drawn (and the sky behind it): '+rounds.join(', ')+', '+took());
 at({},corners);
 // Written into the corners: hidden is a triangle whose corners belong to nothing that is seen.
 const used=new Uint8Array(n);asks.forEach((t,j)=>{if(seen[j])for(let k=0;k<3;k++)used[I[3*t+k]]=1});for(let i=0;i<n;i++){mode[i]&=~32}asks.forEach((t,j)=>{if(!seen[j])for(let k=0;k<3;k++){const v=I[3*t+k];if(!used[v])mode[v]|=32}});
 let hid=0;asks.forEach((t,j)=>{if((mode[I[3*t]]|mode[I[3*t+1]]|mode[I[3*t+2]])&32)hid++});
 // ---- What keeps the sky from the corners of frames, engines and pipes.
 const FR=new Set(['keel','frame','engine','cabin','pipe','vane','fin','flap','nozzle']),P=share(Float32Array,3*n),N=share(Float32Array,3*n),two=share(Uint8Array,n),lid=share(Uint8Array,L.length),l2=share(Uint16Array,4*n),p2=share(Uint8Array,4*n),same=new Map,list=[],twin=new Int32Array(n).fill(-1);
 set({});P.set(corners);L.forEach((p,i)=>lid[i]=/^(plate|cowl|door)$/.test(p.kind)?1:0);
 for(let i=0;i<n;i++){
  const u=oct[2*i]/32767,v=oct[2*i+1]/32767,w=1-Math.abs(u)-Math.abs(v),t=Math.max(-w,0),x=u-(u<0?-t:t),y=v-(v<0?-t:t),l=Math.hypot(x,y,w)||1;N[3*i]=x/l;N[3*i+1]=y/l;N[3*i+2]=w/l;two[i]=BOTH.has(K[4*i])?1:0;
  if(!FR.has(L[O[i]].kind)||K[4*i]===GLASS)continue;const q=O[i]+' '+Math.round(pos[3*i]*M*60)+' '+Math.round(pos[3*i+1]*M*60)+' '+Math.round(pos[3*i+2]*M*60)+' '+Math.round(x/l*2)+Math.round(y/l*2)+Math.round(w/l*2)+two[i],first=same.get(q);if(first===undefined){same.set(q,i);twin[i]=i;list.push(i)}else twin[i]=first;
 }
 const todo=share(Int32Array,list.length);todo.set(list);await all({what:'lids',P,N,two,todo,lid,lids:l2,part:p2,rays:40},list.length,1000);
 for(let i=0;i<n;i++)if(twin[i]>=0)for(let k=0;k<4;k++){lids[4*i+k]=l2[4*twin[i]+k];part[4*i+k]=p2[4*twin[i]+k]}
 fs.writeFileSync(file('bin'),bin);
 // ---- Behind every piece, once with everything in the tree but the panes. What shows only when another piece has gone counts then.
 const more=[],F=A('over');for(let t=0;t<nt;t++)if(K[4*I[3*t]]!==GLASS)more.push(t);const rough=new Float32Array(9*more.length);fill(more,rough);const t2=tree(rough,more.length),in2=Array.from(t2.list,i=>more[i]),m2=in2.length,Z={...S,B:share(Float32Array,6*t2.kid.length),V:share(Float32Array,9*m2),kid:Int32Array.from(t2.kid),num:Int32Array.from(t2.num),piece:share(Uint16Array,m2)},over=share(Uint16Array,m2);
 in2.forEach((t,j)=>{const a=I[3*t],m=mode[a]&15;Z.piece[j]=O[a];over[j]=m===1||m===5?F[a]:65535});fill(in2,Z.V);fit(Z.B,Z.V,Z.kid,Z.num);
 const res=share(Float32Array,8*L.length),row=k=>Float32Array.from(L.flatMap(p=>p[k]||[0,0,0])),box=J.box||{},those=Int32Array.from(L.map((_,i)=>i).filter(i=>!/^(keel|glass)$/.test(L[i].kind)));
 await all({S:Z,what:'gaps',list:those,over,at:row('at'),size:row('size'),out:row('out'),up:Int16Array.from(L.map(p=>p.parent)),mid:J.sockets.engine.reduce((s,e)=>s.map((x,k)=>x+(k<2?e.at[k]/4:0)),[0,0,0]),res},those.length,4);for(const w of crew)w.terminate();
 const holes=[...those].filter(i=>res[8*i]>3&&res[8*i]>.04*res[8*i+1]).sort((a,b)=>res[8*b]/res[8*b+1]-res[8*a]/res[8*a+1]),b3=o=>[0,2,1].map(k=>res[o+k].toFixed(2)).join(', ');
 console.log('  '+those.length+' pieces taken off alone, one looks right through the craft behind '+holes.length+', '+took());for(const i of holes.slice(0,40))console.log('    '+(100*res[8*i]/res[8*i+1]).toFixed(0).padStart(3)+' % of what it covers, near ['+b3(8*i+2)+'] seen from ['+b3(8*i+5)+']  '+L[i].name);
 console.log('  '+nt+' triangles, '+(na-hid)+' can be seen while the craft is whole ('+rims+' of them only along a side), '+hid+' cannot, '+(nt-na)+' are glass or show only when something has gone; '+list.length+' places asked for the plates over them, '+took());
}

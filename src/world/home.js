// Home. The country around the valley, measured once at eight metres so
// that arches, beacons and routes can be laid out on the land as it is.
import {along,cross3,dot3,mix,smooth,unit} from '../base/maths.js';
import {clamp,gl,PI,surface} from '../page/observatory.js';
import {courses} from '../fly/course.js';
import {drop} from '../render/draw.js';
import {land} from './land.js';
import {runLand} from './shape.js';

const SPAN=8192,GRID=2048;
export const world={h:null,arches:[],lamps:[],canyon:[]};
export function measureHome(){
 // The generator draws it in strips and each is read back at once.
 const rows=256,t=surface(GRID,rows,gl.RGBA32F),cell=2*SPAN/GRID,px=new Float32Array(GRID*rows*4);world.h=new Float32Array(GRID*GRID);
 for(let y=0;y<GRID;y+=rows){
  runLand(land.shape,t,{residue:land.residue},-SPAN+.5*cell,-SPAN+(y+.5)*cell,cell,GRID);
  gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.readPixels(0,0,GRID,rows,gl.RGBA,gl.FLOAT,px);
  for(let i=0;i<GRID*rows;i++)world.h[y*GRID+i]=px[4*i];
 }
 drop(t);
}
export function rawHeight(x,z){
 const q=clamp((x+SPAN)/8-.5,0,GRID-1.001),r=clamp((z+SPAN)/8-.5,0,GRID-1.001),i=Math.floor(q),j=Math.floor(r),f=q-i,k=r-j,a=world.h,o=j*GRID+i;
 return (a[o]*(1-f)+a[o+1]*f)*(1-k)+(a[o+GRID]*(1-f)+a[o+GRID+1]*f)*k;
}
const level0=(x,z)=>Math.max(0,rawHeight(x,z));
export const rng=seed=>()=>{seed=Math.imul(seed^seed>>>15,2246822519);seed=Math.imul(seed^seed>>>13,3266489917);seed^=seed>>>16;return (seed>>>0)/4294967296};
const GORGE=[[-120,-3080],[640,-2500],[1480,-2620],[2330,-2420],[2090,-1450],[3020,-760],[3370,310],[2690,1120],[3130,2100],[2620,3500]];
export function survey(){
 // Find the canyon floor by looking across each leg for the widest low gap.
 const line=world.canyon=[];
 for(let i=0;i<GORGE.length-1;i++)for(let k=0;k<4;k++){
  const t=(k+.5)/4,a=GORGE[i],b=GORGE[i+1],x=mix(a[0],b[0],t),z=mix(a[1],b[1],t),l=Math.hypot(b[0]-a[0],b[1]-a[1]),nx=(b[1]-a[1])/l,nz=-(b[0]-a[0])/l;
  let from=null,hit=null;
  for(let o=-430;o<=436;o+=6){
   const low=o<=430&&rawHeight(x+nx*o,z+nz*o)<30;
   if(low&&from===null)from=o;
   if(!low&&from!==null){if(o-from>42&&(!hit||o-from<430&&Math.abs((o+from)/2)<Math.abs(hit[0])))hit=[(o+from)/2,o-from];from=null}
  }
  if(hit)line.push({x:x+nx*hit[0],z:z+nz*hit[0],w:Math.min(260,hit[1]),nx,nz});
 }
}
// The rock arches are landmarks: where they stand, how high, how thick and how far they lean was rolled once, over the land as it was then, and is
// part of the country since. A search for the best footing would set them elsewhere with every change of the ground.
const SHORE=[ // two feet, height, thickness, lean
 [[-750.135,-3669.248],[-781.641,-3956.292],89.162,18.78048,[-.0497152,.0432543]],
 [[-5043.267,-3413.67],[-4826.561,-3473.32],99.3023,16.67166,[-.0763987,-.0355888]],
 [[-6514.373,-3722.314],[-6585.482,-4010.349],86.8799,21.16606,[-.0733602,-.041348]]];
const BRIDGES=[ // place in the canyon, height, thickness, lean
 [6,88,14.81603,[.0343581,-.0234668]],[13,64,13.19048,[-.0049467,-.0080617]],[19,64,11.59276,[-.0135069,-.0277489]],[25,64,12.80868,[-.0587496,-.0225548]]];
export function buildArches(){
 const out=[],R=rng(4711);
 const waves=Array.from({length:26},(_,i)=>{const f=.035*Math.pow(1.21,i),a=R()*6.283,b=Math.acos(2*R()-1);return [f*Math.sin(b)*Math.cos(a),f*1.7*Math.cos(b),f*Math.sin(b)*Math.sin(a),R()*6.283,.052*Math.pow(.93,i)]});
 // Weathered in ledges and broken along its joints, so an arch belongs to the beds
 // around it. Each block stands out a little more or less than the next.
 const block=(x,y,z,s)=>{let n=Math.imul(Math.floor(x)*73856093^Math.floor(y)*19349663^Math.floor(z)*83492791^s,2654435761);n=Math.imul(n^n>>>15,2246822519);return ((n^n>>>13)>>>0)/4294967296-.5};
 const lump=p=>{let h=0;for(const w of waves)h+=w[4]*Math.sin(p[0]*w[0]+p[1]*w[1]+p[2]*w[2]+w[3]);const b=(p[1]+30*h+4*Math.sin(p[1]*.13)+1.2*Math.sin(p[1]*.31+1))/11,f=b-Math.floor(b);const u=p[0]+9*h*30,v=p[1]+5*h*30,w=p[2]-7*h*30;return h+.10*block(Math.floor(b)*7.3,1,u/60,5)*(smooth(.0,.25,f)-smooth(.7,1,f))+.13*block(u/17,v/11,w/17,3)+.04*block(u/7.3,v/6.1,w/7.3,8)};
 // A foot is as wide as a house and often stands on a slope. It goes down to the
 // lowest ground beneath it, or it would end in the air.
 const lowest=([x,z],R)=>{let h=1e9;for(let i=0;i<16;i++)for(const k of [.5,1])h=Math.min(h,rawHeight(x+k*R*Math.cos(i*PI/8),z+k*R*Math.sin(i*PI/8)));return h};
 world.lump=lump;
 const add=(a,b,rise,r,bow,dip=10)=>{
  const ya=Math.max(-8,rawHeight(...a))-dip,yb=Math.max(-8,rawHeight(...b))-dip,path=[],N=132,deep=[[a,ya],[b,yb]].map(([p,y])=>clamp(y+dip-lowest(p,r*2.4),0,120));
  const w=Math.hypot(b[0]-a[0],b[1]-a[1]);
  for(let i=0;i<=N;i++){
   const t=i/N,k=Math.abs(2*t-1),e=Math.pow(1-Math.pow(k,2.5),.86),s=Math.sin(PI*t);
   path.push({p:[mix(a[0],b[0],t)+bow[0]*w*s,mix(ya,yb,t)+(rise+dip)*e-mix(deep[0],deep[1],t)*(1-e),mix(a[1],b[1],t)+bow[1]*w*s],r:r*(.86+1.15*Math.pow(k,3))*(1+.07*Math.sin(i*.31+a[0])+.03*Math.sin(i*.83))});
  }
  const xs=path.map(q=>q.p),mid=[(a[0]+b[0])/2,0,(a[1]+b[1])/2];
  out.push({path,mid,reach:w/2+w*.2+r*2+12,top:Math.max(...xs.map(p=>p[1]))+r*2,across:unit([b[1]-a[1],0,a[0]-b[0]])});
 };
 // Along the western shore, and as bridges in the canyon.
 for(const foot of SHORE)add(...foot);
 world.shore=out.length;
 for(const [i,rise,r,bow] of BRIDGES){
  const c=world.canyon[i];if(!c)continue;const w=c.w/2+34;
  add([c.x-c.nx*w,c.z-c.nz*w],[c.x+c.nx*w,c.z+c.nz*w],rise,r,bow,14);
 }
 world.arches=out;
 const pos=[],index=[],M=52;
 for(const a of out){
  const o=pos.length/3;
  a.path.forEach((q,i)=>{
   const A=a.path[Math.max(0,i-1)].p,B=a.path[Math.min(a.path.length-1,i+1)].p,t=unit([B[0]-A[0],B[1]-A[1],B[2]-A[2]]),u=unit(along(a.across.map(x=>-x),t,dot3(t,a.across))),v=cross3(u,t);
   for(let k=0;k<M;k++){
    // Flat on top and on its sides rather than round, as rock breaks.
    const g=k/M*2*PI,box=Math.pow(Math.pow(Math.abs(Math.cos(g)),3)+Math.pow(Math.abs(Math.sin(g)),3),-1/3),at=along(along(q.p,u,Math.cos(g)*q.r*1.1),v,Math.sin(g)*q.r*.94),r=q.r*box*(.93+lump(at));
    pos.push(...along(along(q.p,u,Math.cos(g)*r*1.1),v,Math.sin(g)*r*.94));
   }
   if(i)for(let k=0;k<M;k++){const x=o+(i-1)*M+k,y=o+(i-1)*M+(k+1)%M;index.push(x,y,x+M,y,y+M,x+M)}
  });
 }
 return pos.length?[new Float32Array(pos),new Uint32Array(index)]:null;
}
// The two arches nearest to the camera, as the shading of the land knows them:
// nine places along each, and a ball around it.
export function nearArches(eye){
 const ribs=new Float32Array(72),ball=new Float32Array([0,0,0,-1,0,0,0,-1]);
 world.arches.map(a=>[Math.hypot(a.mid[0]-eye[0],a.mid[2]-eye[2])-a.reach,a]).filter(a=>a[0]<4000).sort((a,b)=>a[0]-b[0]).slice(0,2).forEach(([,a],k)=>{
  let low=1e9;for(let i=0;i<9;i++){const q=a.path[Math.round(i*(a.path.length-1)/8)];low=Math.min(low,q.p[1]);ribs.set([q.p[0]-eye[0],q.p[1],q.p[2]-eye[2],q.r],4*(9*k+i))}
  ball.set([a.mid[0]-eye[0],(low+a.top)/2,a.mid[2]-eye[2],Math.hypot(a.reach,(a.top-low)/2)+40],4*k);
 });
 return [ribs,ball];
}
export function placeLights(){
 const L=world.lamps=[];
 for(const a of world.arches){const m=a.path[a.path.length>>1];L.push({p:[m.p[0],m.p[1]+m.r+1.5,m.p[2]],size:5.5,c:[3.0,.22,.07],beat:a.mid[0]*.01})}
 for(const c of world.canyon.filter((_,i)=>i%3===1))for(const s of [-1,1]){const X=c.x+c.nx*(c.w/2-4)*s,Z=c.z+c.nz*(c.w/2-4)*s;L.push({p:[X,level0(X,Z)+5,Z],size:2.6,c:[.35,1.2,2.1],beat:c.x*.01})}
}
// Rings follow a path that exists. A search finds the open corridor between
// waypoints, and each ring is placed in clear sight of the one before.
function corridor(points,ceiling=9){
 const C=24,N=2*SPAN/C|0,at=v=>clamp(Math.floor((v+SPAN)/C),1,N-2),mid=i=>(i+.5)*C-SPAN,seen=new Map(),solid=new Set();
 for(const a of world.arches)for(const q of a.path)if(q.p[1]-q.r<34)for(let j=-3;j<=3;j++)for(let i=-3;i<=3;i++)solid.add(at(q.p[2]+j*(q.r+9)/3)*N+at(q.p[0]+i*(q.r+9)/3));
 const high=k=>{let h=seen.get(k);if(h===undefined){const x=mid(k%N),z=mid(k/N|0);h=Math.max(0,rawHeight(x,z),rawHeight(x-8,z),rawHeight(x+8,z),rawHeight(x,z-8),rawHeight(x,z+8))+(solid.has(k)?90:0);seen.set(k,h)}return h};
 const toll=k=>{let t=0;for(const o of [0,1,-1,N,-N,N+1,N-1,-N-1,1-N,2,-2,2*N,-2*N]){const h=high(k+o);t+=(o?.16:1)*Math.min(60,Math.max(0,h-ceiling)*.55)}return 1+t};
 const line=[];
 for(let leg=0;leg<points.length-1;leg++){
  const [a,b]=[points[leg],points[leg+1]],start=at(a[1])*N+at(a[0]),end=at(b[1])*N+at(b[0]),ex=end%N,ez=end/N|0;
  const cost=new Map([[start,0]]),from=new Map(),heap=[[0,start]],closed=new Set();
  const push=e=>{let i=heap.push(e)-1;while(i){const p=i-1>>1;if(heap[p][0]<=e[0])break;heap[i]=heap[p];i=p}heap[i]=e};
  const pull=()=>{const top=heap[0],e=heap.pop();if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=e[0])break;heap[i]=heap[c];i=c}heap[i]=e}return top};
  for(let n=0;heap.length&&n<90000;n++){
   const k=pull()[1];if(closed.has(k))continue;closed.add(k);if(k===end)break;
   const x=k%N,z=k/N|0,g=cost.get(k);
   for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
    if(!i&&!j||x+i<3||z+j<3||x+i>N-4||z+j>N-4)continue;
    const q=k+j*N+i,c=g+Math.hypot(i,j)*toll(q);
    if(c<(cost.get(q)??1e9)){cost.set(q,c);from.set(q,k);push([c+Math.hypot(x+i-ex,z+j-ez),q])}
   }
  }
  const part=[];for(let k=end;k!==undefined;k=from.get(k)){part.push([mid(k%N),mid(k/N|0)]);if(k===start)break}
  line.push(...part.reverse().slice(leg?1:0));
 }
 for(let n=0;n<4;n++)for(let i=1;i<line.length-1;i++)line[i]=[0,1].map(k=>.25*line[i-1][k]+.5*line[i][k]+.25*line[i+1][k]);
 return line;
}
const footed=(x,z,y,m)=>world.arches.some(a=>Math.abs(x-a.mid[0])<a.reach+m&&Math.abs(z-a.mid[2])<a.reach+m&&a.path.some(q=>Math.hypot(q.p[0]-x,q.p[1]-y,q.p[2]-z)<q.r+m));
function clearRun(a,b,up,half){
 const d=[b[0]-a[0],b[1]-a[1]],l=Math.hypot(...d)||1,nx=d[1]/l,nz=-d[0]/l;
 for(let s=0;s<=l;s+=7)for(const o of [-half,0,half]){const x=a[0]+d[0]*s/l+nx*o,z=a[1]+d[1]*s/l+nz*o;if(level0(x,z)>up-4||footed(x,z,up,5))return false}
 return true;
}
function ringsAlong(points,up,size,reach){
 const line=corridor(points),out=[];let i=0;
 for(;;){
  const p=line[i],y=Math.max(up,level0(...p)+12);let room=size;
  const q=line[Math.min(line.length-1,i+1)],o=line[Math.max(0,i-1)],l=Math.hypot(q[0]-o[0],q[1]-o[1])||1,nx=(q[1]-o[1])/l,nz=-(q[0]-o[0])/l;
  for(const s of [-1,1])for(let k=8;k<size;k+=3)if(level0(p[0]+s*nx*k,p[1]+s*nz*k)>y+4||footed(p[0]+s*nx*k,p[1]+s*nz*k,y,1)){room=Math.min(room,k);break}
  out.push([[p[0],y,p[1]],Math.max(15,room)]);
  if(i>=line.length-1)break;
  let j=Math.min(line.length-1,i+Math.ceil(reach/24));
  while(j>i+2&&!clearRun(p,line[j],y,9))j--;
  i=j;
 }
 return out;
}
export function layCourses(){
 const build=(name,note,points,more)=>{
  const gates=points.map(([p,r])=>({p,r,z:[0,0,1],passed:-99}));
  gates.forEach((g,i)=>{const a=gates[Math.max(0,i-1)].p,b=gates[Math.min(gates.length-1,i+1)].p;g.z=unit([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);g.x=unit(cross3([0,1,0],g.z));g.y=cross3(g.z,g.x)});
  courses.push({name,note,gates,...more});
 };
 const shore=world.arches.slice(0,world.shore).map(a=>[a.mid[0],a.mid[2]]).filter(a=>a[0]<-2000).sort((a,b)=>b[0]-a[0]);
 build('Canyon Run','Low, narrow and fast, from the lake up the gorge',ringsAlong([[0,-4900],...world.canyon.filter((_,i)=>i%4===1).map(c=>[c.x,c.z])],17,25,430));
 build('Coast Skim','Round the island, then west beneath the sea arches',ringsAlong([[0,-5300],[-60,-3700],[-80,-2500],[-130,-1900],[-540,-1320],[-1050,-1290],[-2100,-2100],[-2700,-2900],...shore],15,28,640));
 build('Skyreach Ascent','From the ice to the edge of space',[[[0,16,-4700],28],[[0,60,-3900],32],[[60,260,-2700],44],[[160,900,-700],60],[[300,2100,1500],85],[[450,4300,4000],125],[[600,8000,7000],185],[[800,13600,10600],275],[[1100,21600,15000],385],[[1500,32000,20500],520],[[2000,46000,27500],700]],{climb:true});
}

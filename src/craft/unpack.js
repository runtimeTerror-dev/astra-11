// A workshop in a thread of its own: makes out of the packed model what goes onto the card. It is handed over as text, so it
// stands alone and knows nothing from outside. Asked once with {pack, J, cols}, it answers with {made} or {wrong}.
//   pack  what pipeline/craft/pack.py wrote   J  the .json beside it   cols  for each piece its column in the table of joints
export function workshop(port){
 const TYPE={int8:Int8Array,uint8:Uint8Array,int16:Int16Array,uint16:Uint16Array,uint32:Uint32Array},NONE=65535;
 const inflate=async b=>new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
 // Corners come as differences from one to the next, their bytes sorted by weight: component, byte, corner.
 const undo=(b,J)=>{
  const out={};let at=0;
  for(const k in J.streams){
   let {type,wide,count}=J.streams[k];if(k==='index'){count*=wide;wide=1}
   const A=new TYPE[type](wide*count),w=A.BYTES_PER_ELEMENT;
   for(let c=0;c<wide;c++,at+=w*count){
    let s=0;const o=at,p=o+count,q=p+count,r=q+count;
    if(w===1)for(let i=0;i<count;i++){const z=b[o+i];s+=z&1?-(z+1>>1):z>>1;A[c+wide*i]=s}
    else if(w===2)for(let i=0;i<count;i++){const z=b[o+i]|b[p+i]<<8;s+=z&1?-(z+1>>1):z>>1;A[c+wide*i]=s}
    else for(let i=0;i<count;i++){const z=(b[o+i]|b[p+i]<<8|b[q+i]<<16|b[r+i]<<24)>>>0;s+=z&1?-(z+1)/2:z/2;A[c+wide*i]=s}
   }
   out[k]=A;
  }
  if(at!==b.length)throw Error('The model has '+b.length+' bytes, '+at+' expected');
  return out;
 };
 const make=(G,J,cols)=>{
  if(J.box!==8||J.metres!==2048)throw Error('The model is measured in other steps than the page');
  const n=J.corners,L=J.pieces,np=L.length,S=J.sockets,I=G.index,nt=I.length/3,pos=G.pos,O=G.piece,K=G.kind,M=8/32767,rows=Math.ceil(n/512);
  const engine=L.map(p=>{const m=/^engine([0-3])$/.exec(p.system||'');return m?+m[1]+1:0}); // 0 none
  // Panes: metres from the middle of each, and how far it is to its edge. The hull takes its edges from the sheet.
  const panes=[],laid=G.metres,leaf=G.sheet,glass=J.parts.glass[0];
  L.forEach((p,i)=>{
   if(p.kind!=='glass')return;
   const mine=[];let a=1e9,b=1e9,c=-1e9,d=-1e9;for(let v=0;v<n;v++)if(O[v]===i&&K[4*v]===4){mine.push(v);const x=laid[2*v],y=laid[2*v+1];if(x<a)a=x;if(x>c)c=x;if(y<b)b=y;if(y>d)d=y}
   if(!mine.length)return;const mx=Math.round((a+c)/2),my=Math.round((b+d)/2);for(const v of mine){laid[2*v]-=mx;laid[2*v+1]-=my}
   // An edge that only one triangle has is where the pane ends. Corners that lie in one place count as one.
   const at=new Map,id=v=>{const k=pos[3*v]+','+pos[3*v+1]+','+pos[3*v+2];let j=at.get(k);if(j===undefined)at.set(k,j=v);return j},side=new Map;
   for(let k=glass;k<I.length;k+=3)if(O[I[k]]===i)for(let j=0;j<3;j++){const x=id(I[k+j]),y=id(I[k+(j+1)%3]),q=x<y?x*n+y:y*n+x;side.set(q,(side.get(q)||0)+1)}
   const rim=[];for(const [q,c] of side)if(c===1){const x=Math.floor(q/n),y=q%n;rim.push([0,1,2].map(j=>pos[3*x+j]*M),[0,1,2].map(j=>pos[3*y+j]*M))}
   for(const v of mine){
    let least=9;const p=[pos[3*v]*M,pos[3*v+1]*M,pos[3*v+2]*M];
    for(let k=0;k<rim.length;k+=2){const a=rim[k],b=rim[k+1],dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy+(p[2]-a[2])*dz)/(dx*dx+dy*dy+dz*dz||1))),l=Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t,p[2]-a[2]-dz*t);if(l<least)least=l}
    leaf[2*v]=Math.min(65535,least*65535);leaf[2*v+1]=0;
   }
   panes.push({i,half:[(c-a)/4096,(d-b)/4096]});
  });
  // Corners as the card takes them. Place and face are filled up to whole rows, because the same bytes also serve as a picture.
  const place=new ArrayBuffer(16*512*rows),a=new Int16Array(place),b=new Uint8Array(place),look=new ArrayBuffer(8*n),l1=new Int16Array(look),l2=new Uint16Array(look),torn=new ArrayBuffer(20*n),t1=new Uint16Array(torn),t2=new Uint8Array(torn);
  for(let i=0;i<n;i++){
   const o=8*i,p=O[i];a[o]=pos[3*i];a[o+1]=pos[3*i+1];a[o+2]=pos[3*i+2];a[o+3]=Math.min(32767,G.far[i]);a[o+4]=G.normal[2*i];a[o+5]=G.normal[2*i+1];
   b[16*i+12]=K[4*i];b[16*i+13]=cols[p];b[16*i+14]=K[4*i+2];b[16*i+15]=K[4*i+3]&3|engine[p]<<2;
   l1[4*i]=laid[2*i];l1[4*i+1]=laid[2*i+1];l2[4*i+2]=leaf[2*i];l2[4*i+3]=leaf[2*i+1];
   const u=10*i;t1[u]=p;t1[u+1]=G.over[i];t1[u+2]=G.mode[i]&15;t1[u+3]=G.tear[i];for(let k=0;k<4;k++){t1[u+4+k]=G.lids[4*i+k];t2[20*i+16+k]=G.share[4*i+k]}
  }
  // How the coordinates of a skin lie in space, summed up over each piece: with it a wind in space turns into one on the skin.
  const flow=new Float64Array(27*np),solid=J.parts.solid[1],X=[0,0,0],Y=[0,0,0];
  for(let i=0;i<solid;i+=3){
   const A=I[i],B=I[i+1],C=I[i+2];if(G.mode[A]&15||K[4*A]>22)continue;
   const x=(pos[3*B]-pos[3*A])*M,y=(pos[3*B+1]-pos[3*A+1])*M,z=(pos[3*B+2]-pos[3*A+2])*M,u=(pos[3*C]-pos[3*A])*M,v=(pos[3*C+1]-pos[3*A+1])*M,w=(pos[3*C+2]-pos[3*A+2])*M,nx=y*w-z*v,ny=z*u-x*w,nz=x*v-y*u,l=nx*nx+ny*ny+nz*nz;if(l<1e-14)continue;
   X[0]=v*nz-w*ny;X[1]=w*nx-u*nz;X[2]=u*ny-v*nx;Y[0]=ny*z-nz*y;Y[1]=nz*x-nx*z;Y[2]=nx*y-ny*x;
   const s1=(laid[2*B]-laid[2*A])/2048,s2=(laid[2*C]-laid[2*A])/2048,h1=(laid[2*B+1]-laid[2*A+1])/2048,h2=(laid[2*C+1]-laid[2*A+1])/2048,o=27*O[A],k=Math.sqrt(l)/(l*l);
   for(let r=0;r<3;r++){const f=s1*X[r]+s2*Y[r],g=h1*X[r]+h2*Y[r];for(let c=0;c<3;c++){const h=s1*X[c]+s2*Y[c],j=h1*X[c]+h2*Y[c];flow[o+3*r+c]+=k*f*h;flow[o+9+3*r+c]+=k*f*j;flow[o+18+3*r+c]+=k*g*j}}
  }
  // The triangles by section of the craft, and in each: small things outside, the outside, near a tear, backs of plates, what
  // stays of torn ones, ribs, the inside, small things inside. Within those by piece. So with a few ranges to a draw call all
  // is left out that has gone, lies outside the picture or cannot be seen for plates.
  const twig=new Set(['plate','cowl','door','lamp','aerial','glass','flap','pipe']),root=j=>{while(j&&J.joints[j-1].parent)j=J.joints[j-1].parent;return j};
  const main=L.map((_,i)=>{for(let k=0;k<99&&twig.has(L[i].kind)&&L[i].parent>=0;k++)i=L[i].parent;return i}),kin=main.map(m=>root(L[m].joint)+' '+L[m].system+' ');
  const all=new Map,subs=new Map,sect=[],key=new Uint32Array(nt),box=L.map(()=>[9,9,9,-9,-9,-9]);
  for(let i=0,k=0;i<solid;i+=3,k++){
   const A=I[i],B=I[i+1],C=I[i+2],o=O[C],name=kin[o]+Math.floor((pos[3*A+2]+pos[3*B+2]+pos[3*C+2])/3*M/1.6);
   let s=all.get(name);if(s===undefined){all.set(name,s=sect.length);sect.push({main:-1,parts:new Set,over:new Set,lo:[9,9,9],hi:[-9,-9,-9],from:0,to:0})}
   const e=sect[s],m=G.mode[C],small=m&16,mode=m&15,only=mode===1||mode===5,hid=only||(G.mode[A]|G.mode[B]|m)&32,tears=G.tear[C]!==NONE&&Math.min(G.far[A],G.far[B],G.far[C])<174,q=!hid?tears?2:small?0:1:only||tears?4:twig.has(L[o].kind)?3:K[4*C]===23?5:small?7:6;
   if(hid){if(twig.has(L[o].kind))e.over.add(o);if(G.over[C]!==NONE)e.over.add(G.over[C]);for(let j=0;j<4&&G.lids[4*C+j]!==NONE;j++)if(G.share[4*C+j]>12)e.over.add(G.lids[4*C+j])}
   e.parts.add(o);const w=q===2?G.tear[C]:q===4&&only?G.over[C]:-1,id=((s*8+q)*512+o)*512+w+1;let u=subs.get(id);if(!u)subs.set(id,u={id,s,q,o,w,n:0,at:0,no:subs.size});u.n++;key[k]=u.no;
   const h=box[o];for(let j=0;j<3;j++)for(const v of [A,B,C]){const x=pos[3*v+j]*M;if(x<h[j])h[j]=x;if(x>h[3+j])h[3+j]=x;if(x<e.lo[j])e.lo[j]=x;if(x>e.hi[j])e.hi[j]=x}
  }
  const list=[...subs.values()].sort((a,b)=>a.id-b.id),by=[];let at=0;list.forEach((u,i)=>{by[u.no]=u;const e=sect[u.s];if(!e.to)e.from=i;e.to=i+1;u.at=u.to=at;at+=3*u.n});
  const index=new Uint32Array(I.length);for(let i=0,k=0;i<solid;i+=3,k++){const u=by[key[k]],p=u.to;u.to+=3;index[p]=I[i];index[p+1]=I[i+1];index[p+2]=I[i+2]}for(let i=solid;i<I.length;i++)index[i]=I[i];
  for(let i=solid;i<I.length;i++){const v=I[i],h=box[O[v]];for(let j=0;j<3;j++){const x=pos[3*v+j]*M;if(x<h[j])h[j]=x;if(x>h[3+j])h[3+j]=x}}
  const parts={sect:sect.map(e=>{const p=[...e.parts];return {mid:e.lo.map((x,j)=>(x+e.hi[j])/2),r:.5*Math.hypot(...e.lo.map((x,j)=>e.hi[j]-x)),parts:p,over:[...e.over],main:main[p.find(i=>main[i]===i)??p[0]],from:e.from,to:e.to}}),
   q:Uint8Array.from(list,u=>u.q),o:Int16Array.from(list,u=>u.o),w:Int16Array.from(list,u=>u.w===NONE?-1:u.w),at:Int32Array.from(list,u=>u.at),n:Int32Array.from(list,u=>3*u.n),ball:box.map(l=>[0,1,2].map(j=>(l[j]+l[3+j])/2).concat(.5*Math.hypot(l[3]-l[0],l[4]-l[1],l[5]-l[2]))),glass:[solid,I.length-solid]};
  // The same triangles for passes that want depth alone: corners that lie in one place and move together become one there, which halves them.
  const thin=new Uint32Array(solid),H=1<<21,seen=new Int32Array(H).fill(-1),first=new Int32Array(n).fill(-1);
  for(let i=0;i<solid;i++){
   const v=index[i];let r=first[v];
   if(r<0){
    const x=pos[3*v],y=pos[3*v+1],z=pos[3*v+2],c=cols[O[v]];let h=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^Math.imul(c,2654435761))>>>0;h=(h^h>>>15)&H-1;
    for(;;h=h+1&H-1){r=seen[h];if(r<0){r=seen[h]=v;break}if(pos[3*r]===x&&pos[3*r+1]===y&&pos[3*r+2]===z&&cols[O[r]]===c)break}
    first[v]=r;
   }
   thin[i]=r;
  }
  // For the shadow map something coarser does: corners of a piece that lie within 5 mm, less than a point of the map, become one,
  // and triangles with nothing left between their corners go. Bevels and bolts are most of a fine model.
  const dark=new Uint32Array(solid),C=.005/M,t=[0,0,0];let nd=0;seen.fill(-1);first.fill(-1);
  for(const u of list)if(u.q===1||u.q===2)for(let i=u.at;i<u.at+3*u.n;i+=3){
   for(let k=0;k<3;k++){
    const v=thin[i+k];let r=first[v];
    if(r<0){
     const x=Math.round(pos[3*v]/C),y=Math.round(pos[3*v+1]/C),z=Math.round(pos[3*v+2]/C),o=O[v];let h=(Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)^Math.imul(o+1,2654435761))>>>0;h=(h^h>>>15)&H-1;
     for(;;h=h+1&H-1){r=seen[h];if(r<0){r=seen[h]=v;break}if(O[r]===o&&Math.round(pos[3*r]/C)===x&&Math.round(pos[3*r+1]/C)===y&&Math.round(pos[3*r+2]/C)===z)break}
     first[v]=r;
    }
    t[k]=r;
   }
   if(t[0]!==t[1]&&t[1]!==t[2]&&t[0]!==t[2]){dark[nd++]=t[0];dark[nd++]=t[1];dark[nd++]=t[2]}
  }
  // What meets the air first: in each of 32 strips from the middle to the tips the foremost line of a wing, and of all the rest together, so
  // that heat knows how far behind it a place lies. And where each wing lets go of the air again.
  const S32=32,far_=(pos.reduce((m,x,i)=>i%3?m:Math.max(m,Math.abs(x)),0)*M+.01)/S32,tips=S.tip||[],wings=tips.map(t=>root(t.joint||0)),flock=L.map(p=>p.joint?1+wings.indexOf(root(p.joint)):0),
   lines=Array.from({length:tips.length+1},()=>({z:new Float32Array(S32).fill(-99),y:new Float32Array(S32),who:new Int16Array(S32).fill(-1),end:new Float32Array(S32).fill(99),low:new Float32Array(S32)})),skip=new Set(['aerial','lamp','pipe','glass']);
  for(let i=0;i<solid;i+=3){
   const o=O[I[i]];if(skip.has(L[o].kind)||G.mode[I[i]]&15||K[4*I[i]]>22||K[4*I[i]]===10)continue;const l=lines[flock[o]];
   for(let k=0;k<3;k++){
    let a=I[i+k],b=I[i+(k+1)%3];if(Math.abs(pos[3*a])>Math.abs(pos[3*b]))[a,b]=[b,a];
    const x0=Math.abs(pos[3*a])*M,x1=Math.abs(pos[3*b])*M;
    for(let s=Math.max(0,Math.ceil(x0/far_-.5));s<S32&&(s+.5)*far_<=x1;s++){
     const t=x1>x0?((s+.5)*far_-x0)/(x1-x0):0,z=(pos[3*a+2]+(pos[3*b+2]-pos[3*a+2])*t)*M,y=(pos[3*a+1]+(pos[3*b+1]-pos[3*a+1])*t)*M;
     if(z>l.z[s]){l.z[s]=z;l.y[s]=y;l.who[s]=o}if(z<l.end[s]){l.end[s]=z;l.low[s]=y}
    }
   }
  }
  const front=new Float32Array(256*S32),fill=l=>{const z=Float32Array.from(l.z);for(let s=1;s<S32;s++)if(z[s]<-90)z[s]=z[s-1];for(let s=S32-2;s>=0;s--)if(z[s]<-90)z[s]=z[s+1];return z},drawn=lines.map(fill);
  for(let c=0;c<256;c++)front.set(drawn[Math.max(0,flock[cols.indexOf(c)]||0)],c*S32);
  // Along each wing no more points than its curve needs, and none where it runs inside an engine.
  const edges=tips.map((t,k)=>{
   const l=lines[k+1],side=Math.sign(t.at[0])||1,all=[];for(let s=0;s<S32;s++)if(l.who[s]>=0&&!(S.intake||S.engine).some(e=>Math.hypot((s+.5)*far_*side-e.at[0],l.y[s]-e.at[1])<e.radius*1.35))all.push([(s+.5)*far_*side,l.y[s],l.z[s],l.who[s],l.low[s],l.end[s]]);
   if(all.length<2)return {lines:[],tail:[]};
   const runs=[];for(const p of all){const r=runs.at(-1);if(r&&Math.abs(p[0]-r.at(-1)[0])<1.5*far_)r.push(p);else runs.push([p])}
   const keep=(all,a,b)=>{let most=.03,at=-1;const p=all[a],q=all[b],d=[0,1,2].map(j=>q[j]-p[j]),n=Math.hypot(...d);for(let i=a+1;i<b;i++){const r=[0,1,2].map(j=>all[i][j]-p[j]),t=(r[0]*d[0]+r[1]*d[1]+r[2]*d[2])/(n*n),e=Math.hypot(...r.map((x,j)=>x-d[j]*t));if(e>most){most=e;at=i}}return at<0?[b]:[...keep(all,a,at),...keep(all,at,b)]};
   return {lines:runs.filter(r=>r.length>1).map(r=>[0,...keep(r,0,r.length-1)].map(i=>r[i].slice(0,4))),tail:[.38,.72].map(f=>all[Math.round(f*(all.length-1))]).map(p=>[p[0],p[4],p[5],p[3]])};
  });
  // How far in the fire of each engine sits, where the displays are, and what the cabin fills.
  const deep=[0,0,0,0],face=[0,1,2,3].map(()=>[0,0,0,0,0,0,0,-9,0,0]),cabin=[9,9,9,-9,-9,-9],eye=J.eye,rim=Math.max(...(S.hood||[]).map(h=>h.at[2]),eye[2]+.3);let crest=null,rise=-9;
  for(let i=0;i<n;i++){
   const c=K[4*i],x=pos[3*i]*M,y=pos[3*i+1]*M,z=pos[3*i+2]*M;
   // What stands highest in the pilot's view ahead of the hood: the beak, or a sight on it.
   if(z>rim&&c!==4&&Math.abs(x)<.2){const up=(y-eye[1])/(z-eye[2]);if(up>rise){rise=up;crest=[x,y,z]}}
   if(c===5&&engine[O[i]]){const e=S.engine[engine[O[i]]-1],w=e.way||[0,0,-1],k=(e.at[0]-x)*w[0]+(e.at[1]-y)*w[1]+(e.at[2]-z)*w[2];if(k>deep[engine[O[i]]-1])deep[engine[O[i]]-1]=k}
   else if(c===10){if(x<cabin[0])cabin[0]=x;if(y<cabin[1])cabin[1]=y;if(z<cabin[2])cabin[2]=z;if(x>cabin[3])cabin[3]=x;if(y>cabin[4])cabin[4]=y;if(z>cabin[5])cabin[5]=z}
   else if(c===11){const f=face[K[4*i+2]&3],u=G.normal[2*i]/32767,v=G.normal[2*i+1]/32767,w=1-Math.abs(u)-Math.abs(v),t=Math.max(-w,0),nx=u-(u<0?-t:t),ny=v-(v<0?-t:t),k=1/Math.hypot(nx,ny,w);f[0]+=x;f[1]+=y;f[2]+=z;f[3]+=nx*k;f[4]+=ny*k;f[5]+=w*k;f[6]++;const under=Math.atan2(eye[1]-y,z-eye[2]);if(under>f[7]){f[7]=under;f[8]=y;f[9]=z}}
  }
  return {n,rows,triangles:nt,place,look,torn,index,thin,dark:dark.slice(0,nd),flow,parts,panes,front:{strips:S32,wide:far_,z:front},edges,deep:deep.map(x=>Math.min(x,2.6)),screens:face.map(f=>f[6]?{at:f.slice(0,3).map(x=>x/f[6]),out:(v=>v.map(x=>x/(Math.hypot(...v)||1)))(f.slice(3,6)),low:[f[8],f[9]]}:null),cabin:cabin[0]<9?cabin:null,crest};
 };
 port.onmessage=async e=>{
  try{
   const {pack,J,cols}=e.data,t0=performance.now(),raw=await inflate(pack),t1=performance.now(),G=undo(raw,J),t2=performance.now(),made=make(G,J,cols);
   made.took=[t1-t0,t2-t1,performance.now()-t2].map(x=>+x.toFixed(1));
   port.postMessage({made},[made.place,made.look,made.torn,made.index.buffer,made.thin.buffer,made.dark.buffer,made.flow.buffer]);
  }catch(x){port.postMessage({wrong:String(x&&x.stack||x)})}
 };
}

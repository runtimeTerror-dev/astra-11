// Neighbours one after the other: puts the triangles of each piece in the order in which a card works out every corner about once, not twice
// (Sander, Nehab and Barczak 2007, "Fast triangle reordering for vertex locality"). The picture stays the same, the hull costs less.
//   node pipeline/craft/order.mjs <folder> [name]      between sight.mjs and pack.py, it changes the order in <name>.bin and nothing else
import fs from 'node:fs';import path from 'node:path';
const [folder,name='fighter']=process.argv.slice(2),file=k=>path.join(folder,name+'.'+k),J=JSON.parse(fs.readFileSync(file('json'))),bin=fs.readFileSync(file('bin')),STORE=24;
const T={int8:Int8Array,uint8:Uint8Array,int16:Int16Array,uint16:Uint16Array,uint32:Uint32Array},A=k=>{const s=J.streams[k];return new T[s.type](bin.buffer,bin.byteOffset+s.at,s.wide*s.count)};
const I=A('index'),O=A('piece'),n=J.corners,[from,count]=J.parts.solid,left=new Int32Array(n),time=new Int32Array(n),start=new Int32Array(n),end=new Int32Array(n);
// Corners worked out for each triangle by a card that remembers the last 32.
const price=()=>{const at=new Int32Array(n).fill(-1e9);let miss=0;for(let i=from;i<from+count;i++)if(miss-at[I[i]]>=32)at[I[i]]=miss++;return (3*miss/count).toFixed(2)};
// t: corners, three for each triangle. Goes from corner to corner, always to one that is still remembered and has the least left to do.
function neighbours(t){
 const own=[],m=t.length/3;for(const v of t)if(!left[v]++)own.push(v);
 let at=0;for(const v of own){start[v]=end[v]=at;at+=left[v];time[v]=0}
 const list=new Int32Array(3*m),done=new Uint8Array(m),out=new Uint32Array(3*m),dead=[];for(let i=0;i<3*m;i++)list[end[t[i]]++]=i/3|0;
 let v=own[0],clock=STORE+1,next=0,o=0;
 while(v>=0){
  const fan=[];for(let q=start[v];q<end[v];q++){const k=list[q];if(done[k])continue;done[k]=1;for(let c=0;c<3;c++){const w=t[3*k+c];out[o++]=w;dead.push(w);fan.push(w);left[w]--;if(clock-time[w]>STORE)time[w]=clock++}}
  let most=-1;v=-1;for(const w of fan)if(left[w]>0){const age=clock-time[w],p=age+2*left[w]<=STORE?age:0;if(p>most){most=p;v=w}}
  while(v<0&&dead.length){const w=dead.pop();if(left[w]>0)v=w}
  while(v<0&&next<own.length){const w=own[next++];if(left[w]>0)v=w}
 }
 if(o!==t.length)throw Error('Triangles were lost');return out;
}
// Frames and what is bolted to them come first in the file and stay there.
const was=price(),by=new Map,frames=J.parts.frame?J.parts.frame[0]+J.parts.frame[1]:0;for(let i=from;i<from+count;i+=3){const p=O[I[i+2]]*2+(i<frames?0:1);let l=by.get(p);if(!l)by.set(p,l=[]);l.push(I[i],I[i+1],I[i+2])}
let at=from;for(const l of by.values()){I.set(neighbours(l),at);at+=l.length}
fs.writeFileSync(file('bin'),bin);console.log('  corners worked out for each triangle: '+was+' before, '+price()+' now');

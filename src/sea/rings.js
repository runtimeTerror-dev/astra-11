// The mesh of the sea, worked out off the card: nested squares of blocks round the eye, each ring twice as coarse as the one inside
// it. Only the blocks the lens can see are drawn. Nothing in here knows the page.
import {SQUARES} from './spectrum.js';

export const SPAN=32;            // cells along a block
export const CELL0=.25,MOST=900; // the finest cell in metres, and the most blocks in one picture
const RP=400000,TOP=9;           // no wave stands higher than this over the calm sea, and none lies deeper
// Two triangles to a cell, their diagonal turned from one to the next so that edges fold onto each other as cells merge. In
// patches of eight by eight, which suits the card's memory of corners.
export function blockIndex(){
 const n=SPAN+1,o=[];
 for(let bz=0;bz<SPAN;bz+=8)for(let bx=0;bx<SPAN;bx+=8)for(let z=bz;z<bz+8;z++)for(let x=bx;x<bx+8;x++){const a=z*n+x,b=a+1,c=a+n,d=c+1;(x+z)&1?o.push(a,c,b,b,c,d):o.push(a,c,d,a,d,b)}
 return new Uint16Array(o);
}
// Where a ring gives way to the next, in cells from the eye: it begins there, and is done after so many.
export const slideAt=half=>[SPAN*(half-1)*.70,SPAN*(half-1)*.28];
// The blocks of one picture into data, four numbers each: corner from the eye, size of a cell, level. half: blocks from the middle of
// a ring to its edge, 8 is fine and 4 is coarse. planes: normals that point into the view, for blocks as spheres.
// This runs in every picture, for some two thousand blocks: nothing in it may leave anything behind to be cleared away.
export function seaBlocks(data,eye,planes,half=8,height=eye[1]){
 const ex=eye[0],ey=eye[1],ez=eye[2],first=Math.max(0,Math.floor(Math.log2(Math.max(1,height)/(16*half*CELL0)))),out=1.02*(Math.sqrt(2*RP*Math.max(1,ey)+ey*ey)+Math.sqrt(2*RP*TOP));
 let n=0;
 for(let l=first;l<first+16;l++){
  const s=CELL0*2**l,S=s*SPAN,cx=2*Math.round(ex/S/2),cz=2*Math.round(ez/S/2),T=S/2,hx=Math.round(ex/T/2),hz=Math.round(ez/T/2),hole=l>first?half/2:0,r=S*.7072+TOP;
  for(let z=cz-half;z<cz+half;z++)for(let x=cx-half;x<cx+half;x++){
   if(hole&&x>=hx-hole&&x<hx+hole&&z>=hz-hole&&z<hz+hole)continue;
   const qx=(x+.5)*S-ex,qz=(z+.5)*S-ez,far2=qx*qx+qz*qz,y=-ey-far2/(2*RP);if(Math.sqrt(far2)-S*.71>out)continue;
   let seen=true;for(let i=0;i<planes.length&&seen;i++){const p=planes[i];seen=p[0]*qx+p[1]*y+p[2]*qz>=-r}
   if(!seen)continue;
   if(n>=MOST)return n;const o=4*n++;data[o]=x*S-ex;data[o+1]=z*S-ez;data[o+2]=s;data[o+3]=l;
  }
  if(S*(half-1)>out)break;
 }
 return n;
}
// Where the pieces of each square lie at the eye. In doubles, for far from home a float is only good to a hand's breadth.
const wrap=(x,n)=>x-n*Math.floor(x/n);
export const PATCH=.83;
export function pieces(x,z,out={raft:new Float32Array(16),raftId:new Int32Array(8)}){
 SQUARES.forEach((L,l)=>{const a=(x-.57735027*z)/(L*PATCH),b=1.15470054*z/(L*PATCH),i=Math.floor(a),j=Math.floor(b);out.raft.set([wrap(x/L,1),wrap(z/L,1),a-i,b-j],4*l);out.raftId.set([wrap(i,65536),wrap(j,65536)],2*l)});
 return out;
}

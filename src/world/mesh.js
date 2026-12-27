// The ground. Nested squares of tiles, each level twice as coarse as the
// one inside it. Vertices slide onto the coarser grid before a level ends, so
// neighbours always share an edge.
import {dot3,wrap} from '../base/maths.js';
import {COASTTOP,LAST,RP} from '../base/planet.js';
import {gl,pass} from '../page/observatory.js';
import {air,give,givePose} from '../render/draw.js';
import {seaRest} from '../sea/waves.glsl.js';
import {bentJs} from '../render/lens.js';
import {F} from '../render/targets.js';
import {countryLimits} from './country.js';
import {MESHTOP} from './globe.glsl.js';
import {globe} from './globe.js';
import {askFor,probe} from './ground.js';
import {land,landVars,LAYERS,spacing} from './land.js';

const CELLS=64,HALF=6; // cells along a tile, tiles from the middle to the edge
export const landVertex=`
uniform sampler2DArray height;uniform vec4 landAt;
layout(location=0) in vec4 node;  // corner relative to the camera, spacing, level
layout(location=1) in vec4 cell;  // corner in samples, layer, coarser layer or -1
out vec3 spot;
void main(){
 ivec2 ij=ivec2(gl_VertexID%${CELLS+1},gl_VertexID/${CELLS+1}),odd=ij&1,m=ivec2(textureSize(height,0).x-1);
 vec2 p=node.xy+vec2(ij)*node.z;
 float far=max(abs(p.x),abs(p.y))/node.z;
 float k=cell.w<0.?0.:max(sat((far-${(CELLS*(HALF-1)*.70).toFixed(1)})/${(CELLS*(HALF-1)*.28).toFixed(1)}),sat(landAt.x-node.w));
 ivec2 c=ivec2(cell.xy)+ij;
 float h=texelFetch(height,ivec3(c&m,int(cell.z)),0).r;
 if(k>0.){
  ivec2 e=(c-odd)/2;int up=int(cell.w);
  h=mix(h,texelFetch(height,ivec3((c-odd)&m,int(cell.z)),0).r,k);
  float a=texelFetch(height,ivec3(e&m,up),0).r;
  if(odd.x+odd.y>0)a=mix(a,texelFetch(height,ivec3((e+odd)&m,up),0).r,.5-.5*k);
  h=mix(h,a,k);p-=vec2(odd)*node.z*k;
 }
 spot=vec3(p.x,h,p.y);
 h*=landAt.z;
 gl_Position=onScreen(bent(vec3(p.x,(mirror>.5?imageOf(eye.y,length(p),h):h)-eye.y,p.y)));
}`;
export const landFragment=seaRest+`
in vec3 spot;uniform float mirror;
layout(location=0) out vec4 frag;
uniform float seaRim;
void main(){
 if(spot.y<=seaHigh(spot.xz))discard;
 // The sea is not in this mesh. Ground beyond its horizon would show through it.
 float rim=seaRim+sqrt(8.e5*spot.y);if(dot(spot.xz,spot.xz)>rim*rim)discard;
 frag=vec4(spot,mirror>.5?-1.:1.);}`;
export const tile={count:0,data:new Float32Array(8*2400)};
export function setupMesh(){
 // Triangles in blocks of eight by eight, which suits the vertex cache.
 const n=CELLS+1,index=[];
 for(let bz=0;bz<CELLS;bz+=8)for(let bx=0;bx<CELLS;bx+=8)for(let z=bz;z<bz+8;z++)for(let x=bx;x<bx+8;x++){
  const a=z*n+x,b=a+1,c=a+n,d=c+1;
  // Turn the diagonal so that edges fold onto each other as cells merge.
  (x+z)&1?index.push(a,c,b,b,c,d):index.push(a,c,d,a,d,b);
 }
 tile.vao=gl.createVertexArray();gl.bindVertexArray(tile.vao);
 const ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(index),gl.STATIC_DRAW);
 tile.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,tile.buffer);gl.bufferData(gl.ARRAY_BUFFER,tile.data.byteLength,gl.DYNAMIC_DRAW);
 for(let i=0;i<2;i++){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,16*i);gl.vertexAttribDivisor(i,1)}
 gl.bindVertexArray(null);tile.indices=index.length;
}
// The four sides of the view, for tiles as spheres. They stay with the lens and are written anew each time: what runs for thousands of tiles
// in every picture may leave nothing behind to be cleared away.
export function viewPlanes(c){
 const k=c.planes??=[[0,0,0],[0,0,0],[0,0,0],[0,0,0]];
 for(let j=0;j<4;j++){
  const e=j&1?1:-1,A=j<2?c.R:c.U,t=j<2?c.tx:c.ty,q=j<2?c.sx:c.sy,o=k[j];for(let i=0;i<3;i++)o[i]=c.F[i]*(1+e*q)+e*A[i]/t;
  const l=Math.hypot(o[0],o[1],o[2])||1;o[0]/=l;o[1]/=l;o[2]/=l;
 }
 return k;
}
export function inView(planes,p,r){for(let i=0;i<planes.length;i++)if(!(dot3(planes[i],p)>-r))return false;return true}
// Exact limits of every tile in a window, asked for whenever it has changed.
export function askLimits(){
 for(const w of land.windows)if(w.stale&&w.ready&&!w.asked){
  const n=land.side,m=n/CELLS,{x,z,level}=w;
  pass(probe.range,probe.limits,{height:land.height},{at:[0,0,w.layer,n-1]});
  w.stale=false;w.asked=true;
  askFor(probe.limits.f,m,m,d=>{w.asked=false;if(w.level===level)w.limits={x,z,level,d}});
 }
}
const limits=[0,0],bent=[0,0,0];
function limitsAt(l,x,z,o){
 // Only trust a tile that lay fully inside the window when it was measured.
 const w=land.windows[l%LAYERS].limits;if(!w||w.level!==l)return null;
 const X=x*CELLS,Z=z*CELLS,n=land.side;
 if(X<w.x||Z<w.z||X+CELLS>=w.x+n||Z+CELLS>=w.z+n)return null;
 const m=n/CELLS,i=4*(wrap(z,m)*m+wrap(x,m));o[0]=w.d[i]-1;o[1]=w.d[i+1]+1;return o;
}
function chooseTiles(c,flip){
 const planes=viewPlanes(c),[ex,ey,ez]=c.eye,n=land.side,d=tile.data;let i=0;
 if(ey>MESHTOP){tile.wet=false;return 0}
 let wet=false;
 const F=Math.floor(land.fine),horizon=Math.sqrt(2*RP*Math.max(ey,1)+ey*ey)*1.02+52000;
 for(let l=F;l<=land.top;l++){
  const s=spacing(l),S=s*CELLS,cx=2*Math.round(ex/S/2),cz=2*Math.round(ez/S/2);
  if(S*HALF>1.2e6)break;
  // What the finer level inside already covers.
  const T=S/2,hx=2*Math.round(ex/T/2)/2,hz=2*Math.round(ez/T/2)/2,hole=l>F?HALF/2:0;
  for(let z=cz-HALF;z<cz+HALF;z++)for(let x=cx-HALF;x<cx+HALF;x++){
   if(hole&&x>=hx-hole&&x<hx+hole&&z>=hz-hole&&z<hz+hole)continue;
   const qx=(x+.5)*S-ex,qz=(z+.5)*S-ez,far=Math.sqrt(qx*qx+qz*qz);
   if(far-S*.71>horizon)continue;
   if(!limitsAt(l,x,z,limits))boundsAt((x+.5)*S,(z+.5)*S,S,limits);let lo=limits[0],hi=limits[1];
   if(hi<=0&&wet)continue;
   const sea=lo<0;lo=flip?0:Math.max(0,lo);
   const mid=(lo+hi)/2,a=S*.7072,b=(hi-lo)/2;
   if(!inView(planes,bentJs(qx,(flip?-mid:mid)-ey,qz,ey,bent),Math.sqrt(a*a+b*b)*1.01))continue;
   if(sea)wet=true;if(hi<=0)continue;
   d[i++]=x*S-ex;d[i++]=z*S-ez;d[i++]=s;d[i++]=l;
   d[i++]=wrap(x*CELLS,2*n);d[i++]=wrap(z*CELLS,2*n);d[i++]=l%LAYERS;d[i++]=l<land.top?(l+1)%LAYERS:-1;
   if(i>=d.length)return i/8;
  }
 }
 if(!flip)tile.wet=wet||ey>3e5;
 return i/8;
}
// Height limits of a square: the country's, and those of the coast at Last Light.
export function boundsAt(x,z,size,o=[0,0]){
 const b=countryLimits(x,z,size,o),r=18200+.71*size;
 if((x-LAST[0])**2+(z-LAST[1])**2<r*r){b[0]=Math.min(b[0],-20);b[1]=Math.max(b[1],COASTTOP)}
 return b;
}
export function drawLand(c,flip){
 const n=tile.count=chooseTiles(c,flip);if(!n)return 0;tile.program=F.P.ground;
 gl.bindBuffer(gl.ARRAY_BUFFER,tile.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,tile.data,0,n*8);
 givePose(tile.program,c);give(tile.program,{height:land.height},{...air,landAt:Object.assign([...landVars(c.eye).landAt],{2:globe.vars.globeBy[0]}),mirror:[flip?1:0],seaRim:[RP*Math.acos(RP/(RP+Math.max(0,c.eye[1])))+40]});
 gl.bindVertexArray(tile.vao);gl.drawElementsInstanced(gl.TRIANGLES,tile.indices,gl.UNSIGNED_SHORT,0,n);gl.bindVertexArray(null);
 return n;
}

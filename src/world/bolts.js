// Lightning on the skin of the column. When and where one strikes, boltAt of eruption.js knows; here it gets its way: a line that is broken
// again and again, with arms that end in the ash. It runs along the billows as they stand at that moment, now over them and now a little within.
import {add} from '../base/systems.js';
import {gl} from '../page/observatory.js';
import {give,givePose,vertexArray} from '../render/draw.js';
import {meshProgram} from '../render/programs.js';
import {flightCommon,flightHead} from '../render/shared.glsl.js';
import {F} from '../render/targets.js';
import {column} from './column.js';
import {skinShape} from './volcano.glsl.js';

const ROWS=2,PARTS=340,SIZE=10;
export const bolts={data:new Float32Array(ROWS*PARTS*SIZE),n:[0,0],who:[null,null],shine:[0,0],ends:[0,1].map(()=>new Float32Array(9))};
const luck=(a,b)=>{const x=Math.sin(a*127.1+b*311.7)*43758.5453;return x-Math.floor(x)};
// One piece of it reaches from a to b: the way round, the height, and how far over the skin that is there, in shares of the girth.
export const boltVertex=`
layout(location=0) in vec4 p0;
layout(location=1) in vec4 p1;
layout(location=2) in vec2 how; // how bright, how thick in metres
uniform mat3 stand;uniform vec3 from;uniform vec4 shine;
`+skinShape+`
out vec3 at_;flat out vec2 lit_;flat out vec4 ends_; // how bright, how thick in pixels; where its two ends lie in the picture
// Where the skin is there: that of the stem or that of the head, whichever reaches farther out.
vec3 place(vec4 q){
 vec2 c=axisAt(q.y),w=vec2(cos(q.x),sin(q.x)),uv;vec3 out_,p=vec3(c+w*girth(q.y),0.).xzy;p.y=q.y;float r,b;
 uv=stemSpot(p,r,b);p=stemRay(uv,out_,b);p+=out_*(textureLod(skinA,uv,1.5).r+q.z)*b;
 float up=(q.y-cap.x)/cap.z;if(abs(up)>1.)return p;
 vec3 v=capAt(),e;uv=capSpot(v+vec3(w*cap.y,0.).xzy*sqrt(1.-up*up)+vec3(0.,up*cap.z,0.),r);e=v+capRay(uv,out_);e+=out_*(textureLod(skinB,uv,1.5).r*cap.z+q.z*b);
 return q.y>cap.w||dot(e.xz-c,w)>dot(p.xz-c,w)?e:p;
}
vec3 bowed(vec3 p){p.y-=dot(p.xz,p.xz)/(2.*RP);return p;}
void main(){
 gl_Position=vec4(2.,2.,2.,1.);at_=vec3(0.);ends_=vec4(0.);lit_=vec2(gl_InstanceID<int(shine.z)?shine.x:shine.y,1.);lit_.x*=how.x;if(lit_.x<=0.)return;
 vec3 a=stand*(bowed(place(p0))-from),b=stand*(bowed(place(p1))-from);vec4 A=onScreen(a),B=onScreen(b);if(min(A.w,B.w)<1.)return;
 ends_=vec4((A.xy/A.w*.5+.5)/lens.yz,(B.xy/B.w*.5+.5)/lens.yz);
 // As thick as it is, but most of a pixel at least. What is thinner is fainter, so it seems to branch finer and finer.
 float thick=how.y/(.5*length(a+b)*lens.x);lit_*=vec2(min(1.,thick/.62),max(thick,.62));
 bool one=gl_VertexID<2;vec4 E=one?A:B;at_=place(one?p0:p1);
 vec2 way_=ends_.zw-ends_.xy;float l=length(way_);way_=l>1.e-4?way_/l:vec2(1.,0.);float out_=3.6*lit_.y,x=float(gl_VertexID&1)*2.-1.;
 vec2 at=(one?ends_.xy-way_*out_:ends_.zw+way_*out_)+vec2(-way_.y,way_.x)*x*out_;
 gl_Position=vec4((at*lens.yz*2.-1.)*E.w,E.z,E.w);
}`;
export const boltFragment=skinShape+`
in vec3 at_;flat in vec2 lit_;flat in vec4 ends_;uniform vec3 from;out vec4 frag;
void main(){
 vec2 uv;float b=girth(at_.y),gap=min(at_.y<cap.w?stemGap(at_,uv):1.e9,capGap(at_,uv)),near_=dot(normalize(at_.xz-axisAt(at_.y)),normalize(from.xz-at_.xz));
 // What lies in the smoke or behind the column is not seen, only its light in the ash.
 float seen=smoothstep(-.045*b,.015*b,gap)*smoothstep(.02,.22,near_);
 // A white thread, and round it a breath of violet. Pieces lie over each other at their ends and the brighter one counts, so no joint is seen.
 // Much brighter than this, and the film would draw a dark line round it.
 vec2 w=ends_.zw-ends_.xy,v=gl_FragCoord.xy-ends_.xy;v-=w*sat(dot(v,w)/max(dot(w,w),1.e-4));float q=dot(v,v)/(lit_.y*lit_.y),edge=sat(1.-q/12.96);
 frag=vec4((vec3(1.,1.03,1.2)*exp(-q*2.2)+vec3(.20,.32,1.)*.008/(1.+q))*edge*lit_.x*seen*16.,0.);
}`;
// The broken line between two places of the skin: metres round it, metres up, girths over it. Each half is pushed aside again, across its
// way and by a share of its length, so it never turns back on itself.
function broken(a,b,deep,rough,seed){
 let l=[a,b];
 for(let i=0;i<deep;i++){const m=[l[0]];for(let j=0;j+1<l.length;j++){const p=l[j],q=l[j+1],x=q[0]-p[0],y=q[1]-p[1],h=k=>luck(seed+i*17.3+j*3.7,k)-.5,s=2*rough*h(1),g=.5+.26*h(2);m.push([p[0]+x*g-y*s,p[1]+y*g+x*s,p[2]+(q[2]-p[2])*g+.03*h(3)],q)}l=m}
 return l;
}
function grow(row,b,q,v){
 const o=bolts,n0=row*PARTS,g=y=>Math.max(q.vent+q.wide*Math.max(0,y),.95*v.cap[1]*Math.sqrt(Math.max(0,1-((y-v.cap[0])/v.cap[2])**2))),h=k=>luck(b.n*1.31+row*7.7,k+40),y=b.p[1],a=Math.atan2(b.p[2],b.p[0]);let n=0;
 const on=p=>[a+p[0]/g(p[1]),Math.max(20,p[1]),p[2],0],put=(l,from,to,wide)=>{for(let i=0;i+1<l.length&&n<PARTS;i++){const k=i/l.length;o.data.set([...on(l[i]),...on(l[i+1]),from+(to-from)*k,wide*(1-.5*k)],SIZE*(n0+n++))}};
 // Up to two kilometres: mostly down along the flank, out of the head toward the foot, now and then up or over to the next billow. In its middle it
 // leaps free of the smoke.
 const len=(700+1700*h(2)**1.5)*(.75+.5*b.size),down=h(1)<.68,w=down?-1.5708+(h(3)-.5)*1.3:(h(3)<.5?.35:2.8)+(h(4)-.5)*1.1,L=down?Math.min(len,Math.max(300,.8*y)):len;
 const main=broken([0,y,0],[Math.cos(w)*L,Math.max(30,y+Math.sin(w)*L),.01],6,.23,b.n*3.1+row);main.forEach((p,i)=>p[2]+=.05*Math.sin(Math.PI*i/(main.length-1)));
 put(main,1,.55,1.7+1.6*b.size);
 [0,main.length>>1,main.length-1].forEach((i,j)=>{const [t,y]=on(main[i]),r=.94*g(y),E=o.ends[row];E[3*j]=Math.cos(t)*r+(y>v.cap[3]?v.lid[0]:0);E[3*j+1]=y;E[3*j+2]=Math.sin(t)*r+(y>v.cap[3]?v.lid[1]:0)});
 // Its arms leave it forward, to both sides, and end somewhere in the ash.
 const fork=(l,i,turn,long,deep,from,to,wide,s)=>{const m=l[i],e=l[Math.min(l.length-1,i+3)],u=Math.atan2(e[1]-m[1],e[0]-m[0])+turn,f=broken(m,[m[0]+Math.cos(u)*long,Math.max(30,m[1]+Math.sin(u)*long),-.012],deep,.22,s);put(f,from,to,wide);return f};
 const side=k=>(h(k)<.5?-1:1)*(.4+.6*h(k+1));
 for(let j=0,k=3+Math.floor(5*h(5)*(.5+b.size));j<k;j++){
  const i=4+Math.floor((main.length*.8)*h(10+j)),s=main[i],e=main[Math.min(main.length-1,i+6)],u=Math.atan2(e[1]-s[1],e[0]-s[0])+(h(30+j)<.5?-1:1)*(.35+.65*h(35+j)),l=L*(.12+.28*h(20+j)),arm=broken(s,[s[0]+Math.cos(u)*l,Math.max(30,s[1]+Math.sin(u)*l),-.012+.05*h(40+j)],4,.21,b.n+j*11.3);put(arm,.5,.16,1.1);
  // Theirs are finer again.
  const t=fork(arm,3+Math.floor(4*h(60+j)),side(70+2*j),l*.5,3,.30,.10,.7,b.n+j*5.1);fork(arm,8+Math.floor(4*h(90+j)),side(100+2*j),l*.34,2,.22,.08,.6,b.n+j*7.9);fork(t,3,side(120+2*j),l*.22,2,.14,.05,.5,b.n+j*3.3);
 }
 for(let j=0;j<6;j++)fork(main,3+Math.floor((main.length-8)*h(140+j)),side(150+2*j),L*(.03+.06*h(170+j)),2,.26,.07,.7,b.n+j*9.7);
 o.data.fill(0,SIZE*(n0+n),SIZE*(n0+PARTS));o.n[row]=n;o.new=true;
}
// Told by the clock of the volcano, once for every row and frame: the bolt of now, or nothing.
export function boltNow(row,b,q,v){const o=bolts;if(!b){o.shine[row]=0;return}if(o.who[row]!==b.n){o.who[row]=b.n;grow(row,b,q,v)}o.shine[row]=b.force}
add({name:'bolts',order:12.6,
 jobs:()=>({bolt:meshProgram(flightHead+flightCommon+boltVertex,flightHead+flightCommon+boltFragment)}),
 ready(){const o=bolts;o.buffer=gl.createBuffer();o.vao=vertexArray([{buffer:o.buffer,data:o.data,usage:gl.DYNAMIC_DRAW,attrs:[[0,4,SIZE,0,1],[1,4,SIZE,4,1],[2,2,SIZE,8,1]]}])},
 glow(c,e){
  const o=bolts,C=column;if(e.flip||!C.seen||!C.now||!C.A||C.far>45000||o.shine[0]+o.shine[1]<=.01)return;const P=F.P.bolt;
  gl.bindBuffer(gl.ARRAY_BUFFER,o.buffer);if(o.new){gl.bufferSubData(gl.ARRAY_BUFFER,0,o.data);o.new=false}
  const {near_,...V}=C.V;givePose(P,c);give(P,{skinA:C.A,skinB:C.B},{...e.shared,...V,shine:[o.shine[0],o.shine[1],PARTS,0]});
  gl.depthMask(false);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendEquation(gl.MAX);gl.disable(gl.CULL_FACE);gl.bindVertexArray(o.vao);
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,PARTS+(o.shine[1]>.01?o.n[1]:0));gl.bindVertexArray(null);gl.blendEquation(gl.FUNC_ADD);gl.disable(gl.BLEND);
 },
 free(){bolts.shine.fill(0);bolts.who.fill(null)}});

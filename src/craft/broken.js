// The craft in pieces on the card: which of its triangles are drawn, and what is bent, torn and burnt.
import {along,cross3,dot3,len3,mix,smooth,unit} from '../base/maths.js';
import {clamp,gl,surface} from '../page/observatory.js';
import {depthFragment,depthVertex,early,earlyVertex,emberJs,glass,GLOWS,hull,roll,vertex,W4,WIDE} from './broken.glsl.js';
import {wreckPose} from './hurt.js';
import {ADRIFT,COLUMNS,FRAME,model,point,still,toward,turned,turnMul} from './model.js';
import {feel,hurt,mouths} from './state.js';
import {drive} from '../fly/drive.js';
import {craft} from '../fly/state.js';
import {abyss} from '../hole/state.js';
import {drop,feed} from '../render/draw.js';
import {meshProgram,SAMPLERS} from '../render/programs.js';

const I9=[1,0,0,0,1,0,0,0,1],act=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]],times=(a,b)=>I9.map((_,i)=>{const r=(i/3|0)*3,c=i%3;return a[r]*b[c]+a[r+1]*b[3+c]+a[r+2]*b[6+c]});
const lerp3=(a,b,t)=>a.map((x,k)=>x+(b[k]-x)*t),UP=[0,1,0],NIL=[0,0,0],near4=[0,0,0,0],here3=[0,0,0];
const LEAF=new Set(['plate','cowl','door','lamp','aerial','glass']),FIRM={keel:1,frame:1,engine:1,cabin:1,vane:1,fin:1,pipe:1,nozzle:.8,flap:.8,glass:.7,plate:.25,cowl:.25,door:.25,lamp:.3,aerial:.5};
const H={
 on:false,n:0,clock:0,arcs:[],volts:[1,1,0,0],drawn:[0,0,1,0],set:0,
 // Their names keep them out of the way of what waits for the craft: they take the longest and are needed last.
 jobs:k=>({hurtHull:meshProgram(vertex(k),hull(k)),hurtGlass:meshProgram(vertex(k),glass(k)),hurtPlain:meshProgram(earlyVertex(k,0),'#version 300 es\nprecision highp float;\nvoid main(){}'),hurtEarly:meshProgram(earlyVertex(k,1),early),hurtCast:meshProgram(depthVertex(k,0),depthFragment(0)),hurtDepth:meshProgram(depthVertex(k,1),depthFragment(1))}),
 // g: what craft/unpack.js made of the model. Its triangles lie by section of the craft, and in each: small things outside, the
 // outside, near a tear, backs of plates, what stays of torn ones, ribs, the inside, small things inside. Within those by piece.
 build(kit,g){
  this.kit=kit;this.pieces=kit.pieces;this.n=kit.pieces.length;this.flow=g.flow;this.panes=g.panes;
  const S=this.subs=g.parts,n=S.q.length,run=()=>({n:0,end:-1,at:new Int32Array(n),count:new Int32Array(n)});this.sect=S.sect;this.ball=S.ball;this.seen=new Uint8Array(this.n);
  this.many=gl.getExtension('WEBGL_multi_draw');this.runs={all:run(),plain:run(),cut:run(),frame:run(),whole:run(),total:0};
  for(const e of this.sect){
   // As long as nothing is missing the first three kinds are all there is to see, and they lie in one run.
   let k=e.from;e.tiny=S.at[k];while(k<e.to&&S.q[k]===0)k++;e.skin=k<e.to?S.at[k]:S.at[k-1]+S.n[k-1];while(k<e.to&&S.q[k]<3)k++;e.end=k>e.from?S.at[k-1]+S.n[k-1]:e.tiny;
   if(e.end>e.tiny)this.put(this.runs.whole,e.tiny,e.end-e.tiny,0);
  }
  for(let k=0;k<n;k++)if(S.q[k]!==4&&FRAME.has(this.pieces[S.o[k]].kind))this.put(this.runs.frame,S.at[k],S.n[k],0);
  this.know();
 },
 // Adds c indices from `at` to a list of draws. A gap of a few triangles that nobody draws costs less than one more call.
 put(r,at,c,gap){const k=r.n-1;if(k>=0&&at-r.end<=gap)r.count[k]+=at+c-r.end;else{r.at[r.n]=at*4;r.count[r.n++]=c}r.end=at+c},
 // What of it can be seen from eye (craft's axes)? foot: size of a pixel a metre away. shared: lens of the picture.
 view(eye,foot,shared){
  const T=this.T,L=this.pieces,R=this.runs,n=this.n,see=this.seen,S=this.subs,home=i=>Math.floor(T[W4*i+27]),long=this.drawn[3],wide=long>.15,F=[];let last=-1;R.total=0;
  R.all.n=R.plain.n=R.cut.n=0;R.all.end=R.plain.end=R.cut.end=-1;
  if(shared){
   const M=shared.viewProj,V=this.kit.V,p=V.craftAt,A=V.craftAxes,flip=shared.mirror[0]>.5;
   for(let k=0;k<4;k++){
    const r=k>>1,s=k&1?-1:1,a=M[3]+s*M[r],b=(M[7]+s*M[4+r])*(flip?-1:1),c=M[11]+s*M[8+r],d=M[15]+s*M[12+r]+a*p[0]+b*p[1]+c*p[2]+(flip?2*shared.eye[1]*b:0),x=a*A[0]+b*A[1]+c*A[2],y=a*A[3]+b*A[4]+c*A[5],z=a*A[6]+b*A[7]+c*A[8],l=1/Math.hypot(x,y,z);F.push(x*l,y*l,z*l,d*l);
   }
  }
  if(!this.on){
   for(const s of this.sect){
    const c=L[s.main].col,m=still(c)?s.mid:point(c,s.mid),r=s.r+.35;let k=0;while(k<F.length&&F[k]*m[0]+F[k+1]*m[1]+F[k+2]*m[2]+F[k+3]>=-r)k+=4;if(k<F.length)continue;
    const at=foot*Math.max(.2,Math.hypot(eye[0]-m[0],eye[1]-m[1],eye[2]-m[2])-s.r)<.0042?s.tiny:s.skin;if(s.end>at){this.put(R.all,at,s.end-at,0);R.total+=(s.end-at)/3}
   }
   return R;
  }
  for(let i=0;i<n;i++){
   see[i]=home(i)>0?1:0;if(!see[i]||!shared)continue;
   const a=this.ball[i],b=still(L[i].col)?a:point(L[i].col,a,model.pose,here3),o=W4*i+12,x=T[o]*b[0]+T[o+1]*b[1]+T[o+2]*b[2]+T[o+3],y=T[o+4]*b[0]+T[o+5]*b[1]+T[o+6]*b[2]+T[o+7],z=T[o+8]*b[0]+T[o+9]*b[1]+T[o+10]*b[2]+T[o+11];let r=a[3]*(1+long)+.05;
   for(let s=this.sit[i],j=0;s&&j<2;j++,s=this.sit[s.up])if(s.w)r+=Math.min(s.w,2)*(Math.hypot(b[0]-s.o[0],b[1]-s.o[1],b[2]-s.o[2])+a[3]);
   for(let k=0;k<16;k+=4)if(F[k]*x+F[k+1]*y+F[k+2]*z+F[k+3]<-r){see[i]=0;break}
  }
  for(const s of this.sect){
   if(!s.parts.some(i=>see[i]))continue;
   const o=W4*s.main+12,h=home(s.main);let e=eye;
   if(T[o]!==1||T[o+5]!==1||T[o+3]||T[o+7]||T[o+11]){const d=[0,1,2].map(r=>eye[r]-T[o+4*r+3]),a=[0,1,2].map(r=>[T[o+4*r],T[o+4*r+1],T[o+4*r+2]]),v=[cross3(a[1],a[2]),cross3(a[2],a[0]),cross3(a[0],a[1])],k=1/(dot3(a[0],v[0])||1);e=[0,1,2].map(j=>(v[0][j]*d[0]+v[1][j]*d[1]+v[2][j]*d[2])*k)}
   {const c=L[s.main].col;if(!still(c)){const P=model.pose,i=4*c,j=i+4*COLUMNS;e=turned([-P[i],-P[i+1],-P[i+2],P[i+3]],[e[0]-P[j],e[1]-P[j+1],e[2]-P[j+2]])}}
   let back=wide,open=wide;
   for(const i of s.over){
    const w=T[W4*i+27],at=home(i);if(at===h&&w-at<.004&&T[W4*i+25]<.76)continue;
    back=true;const p=L[i],a=p.at,q=p.out,x=e[0]-a[0],y=e[1]-a[1],z=e[2]-a[2];if(q[0]*x+q[1]*y+q[2]*z>-.34*Math.hypot(x,y,z)){open=true;break}
   }
   const px=foot*Math.max(.2,Math.hypot(e[0]-s.mid[0],e[1]-s.mid[1],e[2]-s.mid[2])-s.r),near=px<.0042,on=[near,true,true,back,open,open,open,open&&near];
   for(let k=s.from;k<s.to;k++){
    const q=S.q[k],i=S.o[k],w=S.w[k];if(!on[q]||!see[i])continue;const apart=w>=0&&home(w)!==home(i);if(q===4&&w>=0&&!apart)continue;
    const at=S.at[k],c=S.n[k];const to=long>.2||q===4||q===2&&apart||T[W4*i+25]>.76?R.cut:R.plain;this.put(R.all,at,c,R.all.end===last?900:0);this.put(to,at,c,to.end===last?900:0);last=at+c;R.total+=c/3;
   }
  }
  return R;
 },
 // thin: only depth is wanted, of the whole craft.
 solid(r,thin){
  if(!r.n)return;
  gl.bindVertexArray(thin?this.kit.thin:this.kit.vao);
  if(this.many)this.many.multiDrawElementsWEBGL(gl.TRIANGLES,r.count,0,gl.UNSIGNED_INT,r.at,0,r.n);else for(let i=0;i<r.n;i++)gl.drawElements(gl.TRIANGLES,r.count[i],gl.UNSIGNED_INT,r.at[i]);
  gl.bindVertexArray(null);
 },
 glass(){const [a,c]=this.subs.glass;const r=this.pane??={n:1,at:new Int32Array([a*4]),count:new Int32Array([c])};this.solid(r)},
 // What never changes about a piece.
 know(){
  const L=this.pieces,n=this.n,h=n+this.panes.length+2;this.froze=new Array(n).fill(null);
  this.T=new Float32Array(WIDE*4*h);const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,WIDE,h,0,gl.RGBA,gl.FLOAT,this.T);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);this.bits={tex:t};
  this.keel=L.findIndex(p=>p.kind==='keel');
  this.sit=L.map((p,i)=>({leaf:LEAF.has(p.kind),up:p.parent>=0&&p.parent!==this.keel?p.parent:-1,firm:FIRM[p.kind]??1,seat:p.seat||p.at,a:[1,0,0],w:0,d:[0,0,1],o:[...p.at],reach:1,burnt:0,way:[0,0,-1],run:[0,1],phase:i*2.399}));
  for(const [i,p] of L.entries())if(this.sit[i].firm<.5)this.sit[i].firm+=.45*smooth(.6,2.6,p.area);
  // Heat goes over from piece to piece. Neighbours of a kind, and the inverse of how they lie around it.
  this.near=L.map((p,i)=>{
   const N=[],M=[0,0,0,0,0,0,0,0,0];
   L.forEach((q,j)=>{if(i===j||this.sit[i].leaf!==this.sit[j].leaf&&p.parent!==j&&q.parent!==i)return;const d=along(q.at,p.at,-1);if(d.every((x,k)=>Math.abs(x)<p.size[k]+q.size[k]+.05))N.push([j,d,1/(dot3(d,d)+.01)])});
   N.sort((a,b)=>b[2]-a[2]);N.length=Math.min(N.length,9);
   for(const [,d,w] of N)for(let a=0;a<3;a++)for(let b=0;b<3;b++)M[3*a+b]+=w*d[a]*d[b];
   const e=.06*(M[0]+M[4]+M[8])+1e-6;M[0]+=e;M[4]+=e;M[8]+=e;
   const X=cross3([M[3],M[4],M[5]],[M[6],M[7],M[8]]),Y=cross3([M[6],M[7],M[8]],[M[0],M[1],M[2]]),Z=cross3([M[0],M[1],M[2]],[M[3],M[4],M[5]]),k=1/dot3([M[0],M[1],M[2]],X);
   return {to:N.map(q=>q[0]),d:N.map(q=>q[1].map(x=>x*q[2])),M:[X[0],Y[0],Z[0],X[1],Y[1],Z[1],X[2],Y[2],Z[2]].map(x=>x*k)};
  });
  // Where the panes will melt through: place on the pane, how wide at last, a number. The largest holes go into the largest panes.
  this.holes=this.panes.map(({i,half:[a,b]})=>{const most=Math.min(.20,.9*Math.min(a,b)+.02);return {i,half:[a,b],at:Array.from({length:11},(_,k)=>{const c=roll(k+3,i);return [(2*roll(k+31,i)-1)*a*.94,(2*roll(k+17,i)-1)*b*.94,most*(.22+.78*c*c),c]})}});
  const E=model.sockets.engine;this.jet=E.map(e=>e.ring??e.piece);this.motor=E.map(e=>e.piece);this.mounts=E.map(()=>({y:0,v:0}));
  this.sit.forEach((s,i)=>s.by=this.motor.map(k=>{const d=k<0?99:len3(along(L[i].at,L[k].at,-1));return Math.exp(-d*d/5)}));
 },
 // How a piece is bent: about an axis through its seat. A plate lifts at the side that the bend raises, whatever that is.
 // It writes into the lists that each piece has for that.
 hinge(s,p,b){
  const w=len3(b),a=s.a,d=s.d,o=s.o,g=p.size;s.w=w;if(w<1e-5){s.w=0;return}
  const x=b[0]/w,y=b[1]/w,z=b[2]/w;
  if(s.leaf){const n=p.out,t=x*n[0]+y*n[1]+z*n[2],i=x-n[0]*t,j=y-n[1]*t,k=z-n[2]*t,l=Math.hypot(i,j,k);
   if(l>.3){
    a[0]=i/l;a[1]=j/l;a[2]=k/l;s.w=w*l;d[0]=n[1]*a[2]-n[2]*a[1];d[1]=n[2]*a[0]-n[0]*a[2];d[2]=n[0]*a[1]-n[1]*a[0];
    const e=Math.max(.03,Math.abs(d[0])*g[0]+Math.abs(d[1])*g[1]+Math.abs(d[2])*g[2]);for(let q=0;q<3;q++)o[q]=p.at[q]-d[q]*e;s.reach=2*e;return}}
  const c=s.seat,u=p.at[0]-c[0],v=p.at[1]-c[1],h=p.at[2]-c[2],t=x*u+y*v+z*h;let i=u-x*t,j=v-y*t,k=h-z*t,l=Math.hypot(i,j,k);
  if(l<.02){if(Math.abs(y)<.8){i=-z;j=0;k=x}else{i=0;j=z;k=-y}l=Math.hypot(i,j,k)}
  a[0]=x;a[1]=y;a[2]=z;d[0]=i/l;d[1]=j/l;d[2]=k/l;o[0]=c[0];o[1]=c[1];o[2]=c[2];s.reach=Math.max(.05,u*d[0]+v*d[1]+h*d[2]+Math.abs(d[0])*g[0]+Math.abs(d[1])*g[1]+Math.abs(d[2])*g[2]);
 },
 // All of this is found in the craft as its file has it. A wing that has moved carries the hinges of its damage along.
 carry(s,c){if(!still(c)){const P=model.pose;toward(c,s.a,P,s.a);toward(c,s.d,P,s.d);point(c,s.o,P,s.o)}},
 // The same curl as in the shader, for one point and the directions carried with it.
 curl(s,x,E){
  if(!s.w)return x;
  const a=s.a,d=s.d,o=s.o,X=a[1]*d[2]-a[2]*d[1],Y=a[2]*d[0]-a[0]*d[2],Z=a[0]*d[1]-a[1]*d[0],i=x[0]-o[0],j=x[1]-o[1],k=x[2]-o[2],u=i*d[0]+j*d[1]+k*d[2],y=i*X+j*Y+k*Z,l=clamp(u,0,s.reach),f=s.w*l/s.reach,h=f/2,c=l*(Math.abs(h)<.001?1:Math.sin(h)/h),C=Math.cos(f),S=Math.sin(f),w=Math.max(0,u-s.reach);
  for(let n=0;n<3;n++){const v=E[n],p=v[0]*a[0]+v[1]*a[1]+v[2]*a[2],q=v[0]*d[0]+v[1]*d[1]+v[2]*d[2],z=v[0]*X+v[1]*Y+v[2]*Z,g=q*C-z*S,m=q*S+z*C;v[0]=a[0]*p+d[0]*g+X*m;v[1]=a[1]*p+d[1]*g+Y*m;v[2]=a[2]*p+d[2]*g+Z*m}
  const p=i*a[0]+j*a[1]+k*a[2],A=Math.min(u,0)+c*Math.cos(h)+w*C-y*S,B=c*Math.sin(h)+w*S+y*C;
  return [o[0]+a[0]*p+d[0]*A+X*B,o[1]+a[1]*p+d[1]*A+Y*B,o[2]+a[2]*p+d[2]*A+Z*B];
 },
 bent(i){for(let s=this.sit[i];;s=this.sit[s.up]){if(s.w)return true;if(s.up<0)return false}},
 // Point x of piece i as it is now in the craft's axes, and where the three axes point that carry it. x: as the file has it.
 place(i,x){return this.hold(i,point(this.pieces[i].col,x))},
 // The same for a place that the hinges have moved already.
 hold(i,x){
  // What it hangs on deeper than one level is in the matrix already.
  const E=[[1,0,0],[0,1,0],[0,0,1]],s=this.sit[i],T=this.T,o=W4*i+12;let p=this.curl(s,x,E);if(s.up>=0)p=this.curl(this.sit[s.up],p,E);
  const by=(v,t)=>{const a=v[0],b=v[1],c=v[2];return [T[o]*a+T[o+1]*b+T[o+2]*c+t*T[o+3],T[o+4]*a+T[o+5]*b+T[o+6]*c+t*T[o+7],T[o+8]*a+T[o+9]*b+T[o+10]*c+t*T[o+11]]};
  return {at:by(p,1),axes:[by(E[0],0),by(E[1],0),by(E[2],0)]};
 },
 has(i){return !(i>=0)||hurt.parts[i]?.on!==false},
 // Where a socket of the model is now and where it faces. Nothing when its piece has gone.
 here(s){
  if(!s||!this.has(s.piece))return null;const c=s.joint||0,at=point(c,s.at),w=toward(c,s.way||UP);if(!this.on||!(s.piece>=0))return {at,way:w};
  const p=this.hold(s.piece,at),[X,Y,Z]=p.axes;return {at:p.at,way:unit([0,1,2].map(k=>X[k]*w[0]+Y[k]*w[1]+Z[k]*w[2]))};
 },
 // A bent engine blows where it points.
 mouths(){model.sockets.engine.forEach((e,i)=>{const p=this.here(e);if(p){mouths.at[i]=p.at;mouths.way[i]=p.way}})},
 // How every wreck has moved since the last picture, as seen from the craft: three rows of a turn and a shift, in craftKit.way under those of the
 // hinges. render/resolve.js carries the old picture along with it. A piece that has just come off was still part of the craft.
 past:new Map,rows:new Float32Array(12*ADRIFT),
 stir(C){
  const B=hurt.bodies,old=this.past,c=this.lastAxes||C;this.lastAxes=Array.from(C);if(!B.length){if(old.size)old.clear();return}
  const now=new Map,still={at:[0,0,0],axes:[0,1,2].map(k=>[c[3*k],c[3*k+1],c[3*k+2]])},n=Math.min(B.length,ADRIFT);
  for(let j=0;j<n;j++){
   const w=wreckPose(j);if(!w)continue;const p=old.get(B[j])||still,o=12*j;now.set(B[j],{at:[...w.at],axes:w.axes.map(a=>[...a])});
   for(let r=0;r<3;r++){let s=p.at[r];for(let k=0;k<3;k++){const m=p.axes[0][r]*w.axes[0][k]+p.axes[1][r]*w.axes[1][k]+p.axes[2][r]*w.axes[2][k];this.rows[o+4*r+k]=m;s-=m*w.at[k]}this.rows[o+4*r+3]=s}
  }
  this.past=now;gl.bindTexture(gl.TEXTURE_2D,this.kit.way.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,COLUMNS,3,n,gl.RGBA,gl.FLOAT,this.rows);
 },
 // Whether anything is wrong with the craft at all.
 ill(){
  const P=hurt.parts;if(!this.n||P.length!==this.n)return false;
  if(hurt.electric<.999||hurt.engines.some(x=>x<.999)||hurt.strain.some((x,i)=>Math.abs(x-I9[i])>.0005))return true;
  for(let i=0;i<P.length;i++){const p=P[i];if(!p.on||p.heat>650||p.burn>.002||p.loose>.01||p.body>=0||Math.abs(p.bend[0])+Math.abs(p.bend[1])+Math.abs(p.bend[2])>.001)return true}
  return false;
 },
 update(kit,dt){
  this.on=this.ill();if(!this.on){this.volts=[1,1,0,0];this.drawn=[0,0,1,0];this.arcs.length=0;this.set=0;return}
  const P=hurt.parts,L=this.pieces,T=this.T,f=feel,n=this.n,c=kit.V.craftAxes,S=hurt.strain,long=S.some((x,i)=>Math.abs(x-I9[i])>.0005);
  this.clock+=dt;const t=this.clock,wind=typeof abyss==='object'&&abyss.wind&&len3(abyss.wind.v)>.02?unit(abyss.wind.v):[0,0,-1];
 // What is loose answers each shaking in its own way: it drums in the gas, flaps in a gust, twitches with the field, beats with
  // an ill engine, most of all close to it, knocks when the frame works, and gapes and closes in the tide. In metres at its free edge.
  const sin=Math.sin,E=hurt.engines,use=clamp(abyss.on?abyss.used||0:craft.power,0,1),limp=.25+.75*Math.pow(Math.max(0,sin(29.2*t)),2),ill=E.map((e,k)=>P[this.motor[k]]?.on&&e>.02?(1-e)*(.3+.7*use)*limp:0),
   buzz=.5*f.field*(.55+.45*sin(10.7*t))*(.6+.4*sin(33*t)),chatter=(s,l)=>{const h=s.phase,n=s.by[0]*ill[0]+s.by[1]*ill[1]+s.by[2]*ill[2]+s.by[3]*ill[3],k=sin(18.2*t+.4*h);
    return l*(.010+.125*Math.tanh(17*(.55*f.plasma*(.034*sin(61*t+h)+.024*sin(97*t+3*h))+.9*f.gust*(.036*sin(13*t+2*h)+.026*sin(5.3*t+h))+buzz*.055*sin(83*t+h)+.8*n*.055*sin(59.7*t+.3*h)+.7*f.frame*.05*k*k*k+.4*f.tide*.07*sin(1.9*t+.2*h))))};
  // An engine sits in its mount as on a spring and pushes on it. Where it drops out and comes back it jumps, and an ill one runs out of
  // true and shakes it, both the more the worse it is and the looser it sits.
  this.motor.forEach((i,k)=>{const m=this.mounts[k],p=P[i];if(!p?.on){m.y=m.v=0;m.b=null;return}const h=Math.min(dt,.05),w=60*(1-.35*p.loose),z=.10,bad=clamp(1-E[k],0,1),to=-.060*bad*(1+1.2*p.loose)*drive.sick[k]*(.25+.75*use),a=z*w,o=w*Math.sqrt(1-z*z),x=m.y-to,e=Math.exp(-a*h),c=Math.cos(o*h),q=sin(o*h);
   m.y=to+e*(x*c+(m.v+a*x)/o*q);m.v=e*(m.v*c-(a*m.v+w*w*x)/o*q);
   const r=.10*ill[k]*(1+1.2*p.loose),y=clamp(m.y+r*(sin(59.7*t+k)+.3*sin(119*t)),-.13,.13),u=.5*r*Math.cos(59.7*t+k);m.b=Math.abs(y)+Math.abs(u)>2e-5?[.35*y+u,.25*y,k&1?y:-y]:null});
  // Poses of the wrecks in the craft's axes: rows of a matrix and a shift
  const poses=hurt.bodies.map((_,j)=>{const w=wreckPose(j);if(!w)return null;const R=[0,1,2].flatMap(r=>[0,1,2].map(k=>c[3*r]*w.axes[k][0]+c[3*r+1]*w.axes[k][1]+c[3*r+2]*w.axes[k][2]));return {R,t:[0,1,2].map(r=>c[3*r]*w.at[0]+c[3*r+1]*w.at[1]+c[3*r+2]*w.at[2]),S:w.strain||null,fade:w.fade??1}});
  const away=[-wind[0],-wind[1],-wind[2]];
  for(let i=0;i<n;i++){
   const p=P[i],q=L[i],s=this.sit[i];let b=p.bend;
   if(p.loose>.02&&p.on){
    // Slack: it sits a little open, and it rattles with whatever shakes the hull
    const l=p.loose*p.loose,nq=q.out;let d=along(away,nq,dot3(wind,nq));d=len3(d)>.15?unit(d):s.d;
    const a=s.leaf?cross3(d,nq):s.a,r=Math.max(.08,Math.min(1,len3(q.size)));
    s.jar=chatter(s,l)/r;
    if(s.leaf)s.jar=Math.max(0,s.jar+l*.012/r);b=along(b,a,s.jar);
   }
   const g=this.motor.indexOf(i);if(g>=0&&this.mounts[g].b)b=along(b,this.mounts[g].b,1);
   this.hinge(s,q,b);if(s.w)this.carry(s,q.col);
   if(p.burn>s.burnt+1e-4){const k=clamp((p.burn-s.burnt)/Math.max(p.burn,.05)*1.5,0,1)*(1-smooth(.25,.5,s.burnt));if(k>0)s.way=along(s.way.map(x=>x*(1-k)),wind,k);s.burnt=p.burn}else if(p.burn<s.burnt-.02)s.burnt=p.burn;
  }
  const core=[];for(let i=0;i<n;i++)if(P[i].body>=0&&!this.sit[i].leaf)core[P[i].body]=1;
  for(let i=0;i<n;i++){
   const p=P[i],q=L[i],s=this.sit[i],o=W4*i,w=p.body>=0?poses[p.body]:null,home=p.body>=0?w?2+p.body:0:p.on?1:0;
   T[o]=s.o[0];T[o+1]=s.o[1];T[o+2]=s.o[2];T[o+3]=s.reach;T[o+4]=s.a[0];T[o+5]=s.a[1];T[o+6]=s.a[2];T[o+7]=s.w;T[o+8]=s.d[0];T[o+9]=s.d[1];T[o+10]=s.d[2];
   const u=s.up;T[o+11]=u>=0&&this.sit[u].w?u:-1;
   // What hangs deeper than one level moves as if rigid: with the place its parent sits at
   let A=null,m=NIL;
   if(u>=0&&this.sit[u].up>=0&&this.bent(this.sit[u].up)){const E=[[1,0,0],[0,1,0],[0,0,1]],x=point(L[u].col,this.sit[u].seat);let y=x;for(let j=this.sit[u].up;j>=0;j=this.sit[j].up)y=this.curl(this.sit[j],y,E);A=[E[0][0],E[1][0],E[2][0],E[0][1],E[1][1],E[2][1],E[0][2],E[1][2],E[2][2]];m=along(y,act(A,x),-1)}
   // What has come off keeps the pose it had then, however the wings move on without it.
   let f=null;
   if(p.body<0)this.froze[i]=null;else{
    const c=4*q.col,d=c+4*COLUMNS,V=model.pose;f=this.froze[i]??=[V[c],V[c+1],V[c+2],V[c+3],V[d],V[d+1],V[d+2]];const r=turnMul(f,[-V[c],-V[c+1],-V[c+2],V[c+3]]);
    if(1-Math.abs(r[3])>1e-9||Math.abs(f[4]-V[d])+Math.abs(f[5]-V[d+1])+Math.abs(f[6]-V[d+2])>1e-6){const X=turned(r,I9.slice(0,3)),Y=turned(r,I9.slice(3,6)),Z=turned(r,I9.slice(6,9)),G=[X[0],Y[0],Z[0],X[1],Y[1],Z[1],X[2],Y[2],Z[2]],s=act(G,[V[d],V[d+1],V[d+2]]);m=along(act(G,m),[f[4]-s[0],f[5]-s[1],f[6]-s[2]],1);A=A?times(G,A):G}
   }
   // The tides draw out the frame, and plates only in part, so they come away from each other first
   const G=w?w.S:long?S:null;if(G){const k=s.firm,K=G.map((x,j)=>mix(I9[j],x,k)),D=G.map((x,j)=>x-K[j]);A=A?times(K,A):K;m=along(act(K,m),act(D,f?along(turned(f,q.at),f.slice(4),1):point(q.col,q.at)),1)}
   if(w){A=A?times(w.R,A):w.R;m=along(act(w.R,m),w.t,1)}
   A=A||I9;for(let r=0;r<3;r++){T[o+12+4*r]=A[3*r];T[o+13+4*r]=A[3*r+1];T[o+14+4*r]=A[3*r+2];T[o+15+4*r]=m[r]}
   const gap=p.on?Math.min(.9,s.w*s.reach*1.6+.45*smooth(.84,1,p.burn)+(G?.6*smooth(0,.5,len3([G[0]-1,G[4]-1,G[8]-1]))*(1-s.firm):0)):0;
   T[o+24]=p.heat;T[o+25]=p.burn+(w?1-w.fade:0);T[o+26]=p.loose;T[o+27]=home+.9*gap;T[o+28]=s.way[0];T[o+29]=s.way[1];T[o+30]=s.way[2];T[o+31]=s.leaf?w&&!core[p.body]?2:1:0;
  }
  for(let i=0;i<n;i++){
   // Which way the wind blew over the skin of this piece, in the coordinates of that skin. The sign means nothing, but it must not jump.
   const s=this.sit[i],w=s.way,o=W4*i+40;if(s.lay!==w){s.lay=w;const q=j=>{const a=9*i*3+9*j,Q=this.flow;let e=0;for(let r=0;r<3;r++)for(let c=0;c<3;c++)e+=w[r]*w[c]*Q[a+3*r+c];return e},a=.5*Math.atan2(2*q(1),q(0)-q(2)),k=Math.cos(a)*s.run[0]+Math.sin(a)*s.run[1]<0?-1:1;s.run=[k*Math.cos(a),k*Math.sin(a)]}
   T[o]=s.run[0];T[o+1]=s.run[1];
  }
  for(let i=0;i<n;i++){
   const q=this.near[i],h=P[i].heat,home=Math.floor(T[W4*i+27]);let x=0,y=0,z=0;
   for(let j=0;j<q.to.length;j++){const k=q.to[j];if(Math.floor(T[W4*k+27])!==home)continue;const e=(P[k].heat-h)*(1-.5*Math.max(P[i].loose,P[k].loose)),d=q.d[j];x+=e*d[0];y+=e*d[1];z+=e*d[2]}
   const M=q.M,a=L[i].at,g=W4*i+32;T[g]=M[0]*x+M[1]*y+M[2]*z;T[g+1]=M[3]*x+M[4]*y+M[5]*z;T[g+2]=M[6]*x+M[7]*y+M[8]*z;T[g+3]=h-T[g]*a[0]-T[g+1]*a[1]-T[g+2]*a[2];
  }
  this.holes.forEach((h,j)=>{const o=W4*h.i,b=T[o+25];T[o+44]=h.half[0];T[o+45]=h.half[1];T[o+46]=n+j;h.at.forEach(([x,y,r,a],k)=>{const g=W4*(n+j)+4*k;T[g]=x;T[g+1]=y;T[g+2]=r*smooth(0,.16,b-.775-.015*k)+Math.max(0,b-1)*.7;T[g+3]=a})});
  let sum=1;for(let i=0;i<n;i++)if(!P[i].on)sum=(sum*31+i+7)%1000003;this.set=sum;
  this.drawn=[0,0,1,0];if(long){
   // The longest way of S: a few steps of iteration are enough, it only grows
   let v=[.3,.2,1],l=1;for(let k=0;k<12;k++){v=act(S,v);l=len3(v);v=v.map(x=>x/l)}this.drawn=[...v,Math.max(0,l-1)]}
  this.light(dt);this.supply(dt);
  gl.bindTexture(gl.TEXTURE_2D,this.bits.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,WIDE,n+this.panes.length+2,gl.RGBA,gl.FLOAT,T);
 },
 spot(i){const p=this.pieces[i];return this.on?this.place(i,p.at).at:point(p.col,p.at)},
 // Arcs and the hottest pieces light what is around them.
 light(dt){
  const P=hurt.parts,L=this.pieces,T=this.T,o=W4*(this.n+this.panes.length),all=[];
  for(const a of this.arcs)a.age+=dt;this.arcs=this.arcs.filter(a=>a.age<a.last);
  for(const a of this.arcs.slice(-3)){const k=a.force*(1-a.age/a.last)*(.35+.65*Math.abs(Math.sin(a.age*190+a.seed*9)));all.push([9e9,...a.at,.03,...[.50,.68,1].map(x=>x*k*(abyss.on?9:2)),-1])}
  const hot=[];for(let i=0;i<this.n;i++){const p=P[i];if(p.heat>820&&(p.on||p.body>=0&&T[W4*i+27]>=1)){const e=emberJs(p.heat);hot.push([e[0]*Math.sqrt(L[i].area+.02),i,e])}}
  hot.sort((a,b)=>b[0]-a[0]);
  for(const [w,i,e] of hot.slice(0,GLOWS-Math.min(3,this.arcs.length))){const p=L[i],a=this.place(i,along(p.at,p.out,.06)).at,k=Math.min(p.area,1.2)*.20;all.push([w,...a,.02+.30*p.area,...e.map(x=>x*k),i])}
  const m=Math.min(GLOWS,all.length);
  for(let k=0;k<m;k++){const a=all[k],u=o+4*k,v=o+W4+4*k;for(let j=0;j<4;j++){T[u+j]=a[1+j];T[v+j]=a[5+j]}}
  // Each piece is lit by the four that matter most to it.
  for(let i=0;i<this.n;i++){
   const g=W4*i+36,p=still(L[i].col)?L[i].at:point(L[i].col,L[i].at,model.pose,here3),s=near4;s[0]=s[1]=s[2]=s[3]=0;T[g]=T[g+1]=T[g+2]=T[g+3]=-1;if(!m)continue;
   for(let k=0;k<m;k++){
    const a=all[k];if(a[8]===i)continue;const x=a[1]-p[0],y=a[2]-p[1],z=a[3]-p[2],e=(a[5]+a[6]+a[7])/(a[4]+x*x+y*y+z*z);if(e<.004)continue;
    for(let j=0;j<4;j++)if(e>s[j]){for(let q=3;q>j;q--){s[q]=s[q-1];T[g+q]=T[g+q-1]}s[j]=e;T[g+j]=k;break}
   }
  }
 },
 // Current for the displays and the lamps at this moment.
 supply(dt){
  const h=hurt,t=this.clock,noise=(x,s)=>{const i=Math.floor(x),f=x-i,r=j=>{const y=Math.sin(j*127.1+s*311.7)*43758.5453;return y-Math.floor(y)};return mix(r(i),r(i+1),f*f*(3-2*f))};
  const e=clamp(Math.min(h.electric,h.volts??1),0,1);
  this.volts=[e>.995?1:e<.02?0:clamp(e*1.15-(1-e)*1.5*smooth(.60,.92,noise(t*11,31)),0,1),e>.995?1:e<.02?0:clamp(e*1.1-(1-e)*1.8*smooth(.55,.90,noise(t*8.3,57)),0,1),e>.995?0:clamp(1.15*(1-e)+.8*(e<.98?smooth(.75,1,noise(t*3.1,83)):0),0,1),Math.floor(t*17)*.0137%1];
 },
 // The driver finishes a program at its first draw. That belongs behind the loading screen.
 rehearse(kit){
  const s=surface(8,8,gl.RGBA16F),r=gl.createRenderbuffer(),I=new Float32Array(I9),v={craftAt:[0,0,30],craftAxes:I,craftLamp:I,craftBox:[0,.3,.8,5.7],craftFold:[0],eye:[0,1000,0,0],home:[0,0,0,0],lens:[.001,.125,.125,0],viewProj:new Float32Array([1,0,0,0,0,1,0,0,0,0,0,1,0,0,-1,0]),mirror:[0]},maps=kit.maps(),P=kit.P;
  this.T.fill(0);for(let i=0;i<this.n;i++){const o=W4*i;this.T[o+3]=1;this.T[o+11]=-1;this.T[o+12]=this.T[o+17]=this.T[o+22]=1;this.T[o+24]=1200;this.T[o+25]=.9;this.T[o+27]=1;this.T[o+46]=this.n}
  gl.bindTexture(gl.TEXTURE_2D,this.bits.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,WIDE,this.n+this.panes.length+2,gl.RGBA,gl.FLOAT,this.T);
  gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,8,8);gl.bindFramebuffer(gl.FRAMEBUFFER,s.f);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,r);
  gl.viewport(0,0,8,8);gl.enable(gl.DEPTH_TEST);gl.clear(gl.DEPTH_BUFFER_BIT);
  // Every sampler that stays empty here gets a unit of its own.
  const lone=(p,maps)=>{let u=16;for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i--;){const a=gl.getActiveUniform(p,i);if(SAMPLERS.includes(a.type)&&!(a.name in maps))gl.uniform1i(gl.getUniformLocation(p,a.name),u++)}};
  const go=(k,m)=>{feed(P[k],m,v);lone(P[k],m);this.solid({n:1,at:new Int32Array([0]),count:new Int32Array([300])})};
  gl.colorMask(false,false,false,false);for(const k of ['craftEarly','hurtPlain','hurtEarly'])go(k,maps);gl.colorMask(true,true,true,true);for(const k of ['hull','craftGlass','hurtHull','hurtGlass'])go(k,maps);
  gl.bindFramebuffer(gl.FRAMEBUFFER,kit.lamp.f);for(const k of ['craftDepth','hurtCast','hurtDepth'])go(k,{joints:kit.joints,bits:this.bits,wear:kit.wear});
  gl.disable(gl.DEPTH_TEST);drop(s);gl.deleteRenderbuffer(r);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
 },
 event(e){
  if(e.type!=='arc'||!this.on)return;const a=this.pieces[e.from]?this.spot(e.from):[0,0,0],b=this.pieces[e.to]?this.spot(e.to):a;
  this.arcs.push({at:along(lerp3(a,b,.5),this.pieces[e.from]?.out||[0,1,0],.10),force:e.force??.6,age:0,last:.07+.10*(e.force??.5),seed:this.clock});
 },
};export const craftHurt=H;

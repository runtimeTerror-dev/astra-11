// One air for all that moves in it, on the card and off it: flowAt gives the same metres a second in both.
// A steady wind that turns and freshens with height, and gusts that ride along with it, weak over the sea, strong over rock and twice as strong
// behind a ridge. It climbs the slopes that it meets and falls behind them. Over lava it rises in columns, over a vent it shoots up, a blast drives it
// outward and the engines blow it away. What lies below comes from a map of the country round the lens, of which the processor has a copy.
import {axes,cross3,dot3,ease,mix,smooth,wrap} from '../base/maths.js';
import {add} from '../base/systems.js';
import {clamp,gl,PI,surface} from '../page/observatory.js';
import {drop,give} from '../render/draw.js';
import {flatJob} from '../render/programs.js';
import {F} from '../render/targets.js';
import {craft} from '../fly/state.js';
import {abyss} from '../hole/state.js';
import {vapour,windAt} from '../sky/vapour.js';
import {askFor} from './ground.js';
import {rng} from './home.js';
import {land,LAYERS,spacing} from './land.js';

const GUSTN=32,GUSTS=[512,4096,2400]; // cells to a side, and the metres after which the patterns repeat: small gusts, wide ones, and where the lava lets air rise
const MAPN=256,CELL=200,WIDE=MAPN*CELL,EMPTY=[0,0,.13,0]; // the map: height of the country, how fast the wind climbs there, share of gusts, share of lava
const RISERS=16,BANGS=5,JETS=5; // no list may be 9 or 16 numbers long: give() takes that for a matrix
const STRONG=30,STIR=.3; // metres a second from which a column takes a craft along, and how much of its speed goes round in eddies
// low, high: the wind at the ground and far up. vents: air that shoots up, or falls where v is below 0, and that somebody adds and takes away again, {p, r, v, high, lean},
// thick: how many times as heavy as air what falls there is. risers:
// those of now with the plumes among them, the nearest first. blasts: {p, front, thick, v}. jets: {at: mouths, way, r, v}. map: the gusts, repeating.
// country: what lies below. feel: what the craft is in, for whoever wants to know; strong: the part of it that comes from a column or a blast, hard: how
// fast that still goes by the craft. carried: the speed that the craft has got from it. push: metres a second squared that others add to it in a step.
export const winds={low:[0,0],high:[0,0],drift:[[0,0,0],[0,0,0],[0,0,0]],vents:[],risers:[],blasts:[],jets:null,map:null,country:null,feel:{v:[0,0,0],mean:[0,0,0],strong:[0,0,0],hard:0,thick:1,gust:0,warm:0,on:false},carried:[0,0,0],push:[0,0,0],idle:0};
// Swirls without a source or a drain: the curl of a few long waves. Its mean square is 1.
export function makeGusts(){
 const n=GUSTN,R=rng(4711),W=[];
 for(let i=0;i<42;i++){const k=[0,1,2].map(()=>Math.round((R()*2-1)*6));if(!k.some(x=>x)){i--;continue}const l=Math.hypot(...k),a=[0,1,2].map(()=>R()*2-1),c=cross3(k,a);W.push({k,c:c.map(x=>x/l**1.9),f:2*PI*R()})}
 const v=new Float32Array(3*n**3);let e=0;
 for(let z=0,o=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,o+=3)for(const w of W){const s=Math.cos(2*PI*(w.k[0]*x+w.k[1]*y+w.k[2]*z)/n+w.f);for(let m=0;m<3;m++)v[o+m]+=w.c[m]*s}
 for(const x of v)e+=x*x;const g=1/Math.sqrt(e/n**3);for(let i=0;i<v.length;i++)v[i]=clamp(v[i]*g,-2.5,2.5);
 winds.grid=v;const b=new Int8Array(4*n**3);for(let i=0;i<n**3;i++)for(let m=0;m<3;m++)b[4*i+m]=Math.round(v[3*i+m]/2.5*127);
 const tex=gl.createTexture(),k=gl.TEXTURE_3D;gl.bindTexture(k,tex);gl.texStorage3D(k,1,gl.RGBA8_SNORM,n,n,n);gl.texSubImage3D(k,0,0,0,0,n,n,n,gl.RGBA,gl.BYTE,b);
 for(const q of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(k,q,gl.LINEAR);for(const q of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(k,q,gl.REPEAT);
 winds.map={tex,dim:k};
}
function gustAt(x,y,z,i,out){
 const n=GUSTN,c=n/GUSTS[i],d=winds.drift[i],g=winds.grid,u=wrap((x-d[0])*c-.5,n),v=wrap((y-d[1])*c-.5,n),w=wrap((z-d[2])*c-.5,n),a=Math.floor(u),b=Math.floor(v),e=Math.floor(w),p=u-a,q=v-b,r=w-e;
 out[0]=out[1]=out[2]=0;
 for(let k=0;k<8;k++){const s=(k&1?p:1-p)*(k&2?q:1-q)*(k&4?r:1-r),o=3*(((e+(k>>2))%n*n+(b+(k>>1&1))%n)*n+(a+(k&1))%n);out[0]+=g[o]*s;out[1]+=g[o+1]*s;out[2]+=g[o+2]*s}
 return out;
}
export const airFlow=`
uniform vec4 windLow,windHigh;      // east and north at the ground and far up
uniform vec3 gustA,gustB,gustC;     // eye from the three patterns, in their own lengths, height counted from the sea
uniform highp sampler3D gusts;uniform highp sampler2D airMap;
uniform vec4 airAt;                 // where the eye is in the map of the country, one over its width, 1 when there is one
uniform vec4 ventAt[${RISERS}],ventUp[${RISERS}];  // chart offset and height of the mouth, radius; speed there, height it reaches, how far it leans to the east and north
uniform vec4 blastAt[${BANGS}];        // offset and height, radius of the front in metres
uniform vec4 blastHow[${BANGS}];       // metres a second at the front, its thickness
uniform vec4 jetAt[${JETS}];              // mouth of an engine as a chart offset with height, radius
uniform vec4 jetWay;                // the way they all blow, metres a second at the mouth
// q: chart offset from the eye, height above the sea in y. warm: how much lift the air has here, 0 to 1.
vec3 flowAt(vec3 q,float seed,out float warm){
 vec2 w=mix(windLow.xy,windHigh.xy,1.-exp(-max(q.y,0.)/2700.));vec3 v=vec3(w.x,0.,w.y);warm=0.;
 // What the country does to it.
 vec2 u=q.xz*airAt.z+airAt.xy,o=abs(u-.5);vec4 g=mix(vec4(0.,0.,.13,0.),textureLod(airMap,u,0.),airAt.w*smoothstep(.49,.45,max(o.x,o.y)));
 float h=max(q.y-g.x,0.),G=length(w)*mix(.07,g.z,exp(-h/900.))+.15;
 vec3 eddy=2.5*(textureLod(gusts,q/${GUSTS[0]}.+gustA,0.).xyz*.6+textureLod(gusts,q/${GUSTS[1]}.+gustB,0.).xyz*.4);float stir=0.;v+=G*eddy;
 v.y+=g.y*exp(-h/700.);
 if(g.w>.01){float b=clamp(.55+1.375*textureLod(gusts,vec3(q.x,0.,q.z)/${GUSTS[2]}.+gustC,0.).y,0.,1.7);v.y+=10.5*g.w*b*(1.-exp(-h/70.))*exp(-h/1900.);warm=g.w*exp(-h/400.);}
 for(int i=0;i<${RISERS};i++){
  vec4 a=ventAt[i],b=ventUp[i];if(a.w<=0.)break;
  float s=(q.y-a.y)/b.y;if(s<-.05||s>1.3)continue;s=max(s,0.);
  vec2 d=q.xz-a.xz-b.zw*s*s;float R=a.w*(1.+3.2*s),r=length(d)/R;if(r>3.)continue;float core=exp(-r*r);
  float up=b.x*core/(1.+2.*s)*(1.-smoothstep(.7,1.3,s));v.y+=up;if(b.x>0.)warm=max(warm,core*(1.-s*.75));if(abs(b.x)>=${STRONG-6}.)stir+=${STIR}*abs(up);
  // What rises draws air in from all sides.
  v.xz-=d/max(R*r,.1)*b.x*.16*r*exp(-.5*r*r)*(1.-smoothstep(0.,.6,s));
 }
 v+=stir*eddy;
 for(int i=0;i<${BANGS};i++){vec4 a=blastAt[i];if(blastHow[i].x<=0.)continue;vec3 d=q-a.xyz;float l=length(d),x=(l-a.w)/max(blastHow[i].y,1.);v+=d/max(l,.1)*blastHow[i].x*exp(-x*x);}
 if(jetWay.w>0.)for(int i=0;i<4;i++){vec3 d=q-jetAt[i].xyz;float s=dot(d,jetWay.xyz);if(s<=0.||s>90.)continue;float R=jetAt[i].w+.13*s;vec3 o=d-jetWay.xyz*s;v+=jetWay.xyz*jetWay.w*(jetAt[i].w/R)*exp(-dot(o,o)/(R*R));}
 return v;
}
`;
// ---- The map of the country. First what lies there, a cell of it the mean of nine samples of a window of the land; then what the wind makes of it.
const liesShape=`
uniform highp sampler2DArray height,soil;uniform vec4 at,cells; // corner in samples of the window's level, layer, mask; samples to a cell
void main(){
 vec2 c=floor(gl_FragCoord.xy)*cells.x+at.xy;float h=0.,m=0.;
 for(int j=0;j<3;j++)for(int i=0;i<3;i++){ivec3 q=ivec3(ivec2(floor(c+(vec2(i,j)+.5)*cells.x/3.))&int(at.w),int(at.z));h+=max(texelFetch(height,q,0).r,0.);m+=smoothstep(.72,.88,texelFetch(soil,q,0).r);}
 frag=vec4(h/9.,m/9.,0.,1.);
}`;
const drivesShape=`
uniform sampler2D lies;uniform vec4 windLow,windHigh;
vec2 L(ivec2 p){return texelFetch(lies,clamp(p,ivec2(0),ivec2(${MAPN-1})),0).rg;}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec2 z=vec2(0.),g=vec2(0.);float w=0.,ww=0.;
 for(int j=-2;j<3;j++)for(int i=-2;i<3;i++){float k=exp(-float(i*i+j*j)/2.6);vec2 h=L(p+ivec2(i,j));z+=k*h;g+=k*h.x*vec2(i,j);w+=k;ww+=k*float(i*i);}
 z/=w;g/=ww*${CELL}.;g*=min(1.,.6/max(length(g),1.e-4));
 vec2 u=mix(windLow.xy,windHigh.xy,1.-exp(-(z.x+100.)/2700.)),e=u/max(length(u),.1);float lee=0.;
 // How far it lies behind something that stands higher.
 for(int i=0;i<6;i++){float d=float[6](1.5,2.6,4.2,6.5,9.5,14.)[i];lee=max(lee,(L(ivec2(gl_FragCoord.xy-e*d)).x-z.x-d*${CELL}.*.07)/(50.+d*${CELL}.*.13));}
 frag=vec4(z.x,dot(u,g),mix(.12,.25,smoothstep(0.,30.,z.x))*(1.+.95*clamp(lee,0.,1.)),z.y);
}`;
let desk=null;
function survey(eye){
 const W=winds,x0=(Math.round(eye[0]/CELL)-MAPN/2)*CELL,z0=(Math.round(eye[2]/CELL)-MAPN/2)*CELL,l=Math.max(8,Math.floor(land.fine)),w=land.windows[l%LAYERS];if(!w||w.level!==l||!w.ready||!F.P.airLies)return false;
 desk??={lies:surface(MAPN,MAPN,gl.RGBA16F),maps:[0,1].map(()=>surface(MAPN,MAPN,gl.RGBA16F)),turn:0};
 const s=spacing(l),to=desk.maps[desk.turn^=1],run=(P,t,maps,vars)=>{give(P,maps,vars);gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.viewport(0,0,t.w,t.h);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)};
 for(const k of [gl.BLEND,gl.DEPTH_TEST,gl.CULL_FACE,gl.SCISSOR_TEST])gl.disable(k);
 run(F.P.airLies,desk.lies,{height:land.height,soil:land.soil},{at:[x0/s,z0/s,w.layer,land.side-1],cells:[CELL/s,0,0,0]});
 run(F.P.airDrives,to,{lies:desk.lies},{windLow:[...W.low,0,0],windHigh:[...W.high,0,0]});
 // Both sides change to it at the same moment.
 W.asked=true;askFor(to.f,MAPN,MAPN,d=>{W.asked=false;if(desk?.maps.includes(to))W.country={x0,z0,d,tex:to.tex}});return true;
}
function follow(dt,eye){
 const W=winds;W.age=(W.age||0)+dt;if(W.asked||eye[1]>40000)return;
 const m=W.country,off=m?Math.max(Math.abs(eye[0]-m.x0-WIDE/2),Math.abs(eye[2]-m.z0-WIDE/2)):1e9;if(off>40000)W.country=null;
 if((off>5000||W.age>30)&&survey(eye))W.age=0;
}
const under=[0,0,0,0];
function countryAt(x,z){
 const m=winds.country,o=under;for(let i=0;i<4;i++)o[i]=EMPTY[i];if(!m)return o;const u=(x-m.x0)/CELL-.5,v=(z-m.z0)/CELL-.5,e=Math.max(Math.abs((u+.5)/MAPN-.5),Math.abs((v+.5)/MAPN-.5));if(e>.489)return o;
 const i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j,k=4*(j*MAPN+i),n=k+4*MAPN,d=m.d,f=smooth(.49,.45,e);
 for(let c=0;c<4;c++)o[c]+=f*((d[k+c]*(1-a)+d[k+4+c]*a)*(1-b)+(d[n+c]*(1-a)+d[n+4+c]*a)*b-o[c]);return o;
}
// The great wind over a place, as the smoke of the vents knows it, and what rises near by.
export function windsFrame(dt,eye){
 const W=winds,a=windAt([eye[0],0,eye[2]]),b=windAt([eye[0],1e9,eye[2]]),k=ease(.5,dt);
 for(const [o,q] of [[W.low,a],[W.high,b]]){o[0]+=(q[0]-o[0])*(o.set?k:1);o[1]+=(q[2]-o[1])*(o.set?k:1);o.set=1}
 const s=1-Math.exp(-Math.max(0,eye[1])/2700),u=mix(W.low[0],W.high[0],s),v=mix(W.low[1],W.high[1],s);
 GUSTS.forEach((n,i)=>{const d=W.drift[i],f=i>1?.25:1;d[0]=wrap(d[0]+u*f*dt,n);d[2]=wrap(d[2]+v*f*dt,n);d[1]=i>1?0:wrap(d[1]+.4*dt*(1+i),n)});
 W.look=(W.look||0)-dt;if(W.look<=0){
  W.look=.4;const l=W.risers,add=q=>{const x=q.p[0]-eye[0],z=q.p[2]-eye[2];q.off=x*x+z*z-q.r*q.r*9;l.push(q)};l.length=0;for(const q of W.vents)add(q);
  if(eye[1]<40000)for(const e of vapour.vents){const x=e.p[0]-eye[0],z=e.p[2]-eye[2];if(x*x+z*z>9e8||(e.hush||0)>.9)continue;A[0]=e.p[0];A[1]=e.p[1]+e.rise*.45;A[2]=e.p[2];const w=windAt(A,B),n=Math.hypot(w[0],w[2])||1;e.air||={p:e.p,r:0,v:0,high:0,lean:[0,0]};const o=e.air;o.r=Math.max(5,e.r*.9);o.v=(3+13*Math.min(1,e.r/160))*(1-(e.hush||0));o.high=Math.max(60,e.rise*.9);o.lean[0]=w[0]/n*e.drift;o.lean[1]=w[2]/n*e.drift;add(o)}
  // A thousand are put in order here. Whole numbers cost nothing, a broken one from every comparison would be left for the collector.
  l.sort((a,b)=>a.off<b.off?-1:a.off>b.off?1:0);if(l.length>RISERS)l.length=RISERS;
 }
}
const A=[0,0,0],B=[0,0,0],C=[0,0,0];
// p on the chart. out: metres a second east, up and north, and how much lift the air has there, 0 to 1. A list of eight also gets the strong part of it
// and how heavy that is.
export function flowAt(p,out=[0,0,0,0]){
 const W=winds,s=1-Math.exp(-Math.max(0,p[1])/2700),wx=mix(W.low[0],W.high[0],s),wz=mix(W.low[1],W.high[1],s),c=countryAt(p[0],p[2]),h=Math.max(p[1]-c[0],0),g=Math.hypot(wx,wz)*mix(.07,c[2],Math.exp(-h/900))+.15,up=c[1],hot=c[3];
 gustAt(p[0],p[1],p[2],0,A);gustAt(p[0],p[1],p[2],1,B);
 out[0]=wx+g*(.6*A[0]+.4*B[0]);out[1]=g*(.6*A[1]+.4*B[1])+up*Math.exp(-h/700);out[2]=wz+g*(.6*A[2]+.4*B[2]);out[3]=0;
 if(hot>.01){gustAt(p[0],0,p[2],2,C);out[1]+=10.5*hot*clamp(.55+.55*C[1],0,1.7)*(1-Math.exp(-h/70))*Math.exp(-h/1900);out[3]=hot*Math.exp(-h/400)}
 let sx=0,sy=0,sz=0,much=0,mass=0;
 for(const q of W.risers){let z=(p[1]-q.p[1])/q.high;if(z<-.05||z>1.3)continue;z=Math.max(z,0);const dx=p[0]-q.p[0]-q.lean[0]*z*z,dz=p[2]-q.p[2]-q.lean[1]*z*z,R=q.r*(1+3.2*z),l=Math.hypot(dx,dz)/R;if(l>3)continue;
  const core=Math.exp(-l*l),rise=q.v*core/(1+2*z)*(1-smooth(.7,1.3,z)),e=q.v*.16*l*Math.exp(-.5*l*l)*(1-smooth(0,.6,z))/Math.max(R*l,.1);if(q.v>0)out[3]=Math.max(out[3],core*(1-z*.75));
  if(Math.abs(q.v)<STRONG&&!q.thick){out[0]-=dx*e;out[1]+=rise;out[2]-=dz*e}else{const s=STIR*Math.abs(rise);sx+=s*(.6*A[0]+.4*B[0])-dx*e;sy+=s*(.6*A[1]+.4*B[1])+rise;sz+=s*(.6*A[2]+.4*B[2])-dz*e;const w=Math.abs(rise);much+=w;mass+=w*(q.thick||1)}}
 for(const q of W.blasts){const x=p[0]-q.p[0],y=p[1]-q.p[1],z=p[2]-q.p[2],l=Math.hypot(x,y,z),e=(l-q.front)/Math.max(q.thick,1),k=q.v*Math.exp(-e*e)/Math.max(l,.1);sx+=x*k;sy+=y*k;sz+=z*k}
 out[0]+=sx;out[1]+=sy;out[2]+=sz;if(out.length>4){out[4]=sx;out[5]=sy;out[6]=sz;out[7]=much>.1?mass/much:1}
 const J=W.jets;if(J)for(const m of J.at){const x=p[0]-m[0],y=p[1]-m[1],z=p[2]-m[2],w=J.way,l=x*w[0]+y*w[1]+z*w[2];if(l<=0||l>90)continue;const R=J.r+.13*l,a=x-w[0]*l,b=y-w[1]*l,d=z-w[2]*l,k=J.v*J.r/R*Math.exp(-(a*a+b*b+d*d)/(R*R));out[0]+=w[0]*k;out[1]+=w[1]*k;out[2]+=w[2]*k}
 return out;
}
// How hot the air is, 0 to 1: 1 over the mouth of a crater.
export const heatAt=p=>Math.min(1,flowAt(p,hotly)[3]);
const hotly=[0,0,0,0];
// The same numbers for the card. The lists stay, only what is in them changes.
const V={windLow:new Float32Array(4),windHigh:new Float32Array(4),gustA:new Float32Array(3),gustB:new Float32Array(3),gustC:new Float32Array(3),airAt:new Float32Array(4),ventAt:new Float32Array(4*RISERS),ventUp:new Float32Array(4*RISERS),blastAt:new Float32Array(4*BANGS),blastHow:new Float32Array(4*BANGS),jetAt:new Float32Array(4*JETS),jetWay:new Float32Array([0,0,-1,0])},maps={gusts:null,airMap:null},told={maps,vars:V};
let blank=null;
export function windVars(eye){
 const W=winds,m=W.country;V.windLow[0]=W.low[0];V.windLow[1]=W.low[1];V.windHigh[0]=W.high[0];V.windHigh[1]=W.high[1];
 [V.gustA,V.gustB,V.gustC].forEach((o,i)=>{const n=GUSTS[i],d=W.drift[i];o[0]=wrap(eye[0]-d[0],n)/n;o[1]=wrap(-d[1],n)/n;o[2]=wrap(eye[2]-d[2],n)/n});
 V.airAt[0]=m?(eye[0]-m.x0)/WIDE:0;V.airAt[1]=m?(eye[2]-m.z0)/WIDE:0;V.airAt[2]=1/WIDE;V.airAt[3]=m?1:0;
 V.ventAt.fill(0);V.blastHow.fill(0);
 W.risers.forEach((q,i)=>{const k=4*i;V.ventAt[k]=q.p[0]-eye[0];V.ventAt[k+1]=q.p[1];V.ventAt[k+2]=q.p[2]-eye[2];V.ventAt[k+3]=q.r;V.ventUp[k]=q.v;V.ventUp[k+1]=q.high;V.ventUp[k+2]=q.lean[0];V.ventUp[k+3]=q.lean[1]});
 for(let i=0;i<Math.min(BANGS,W.blasts.length);i++){const q=W.blasts[i],k=4*i;V.blastAt[k]=q.p[0]-eye[0];V.blastAt[k+1]=q.p[1];V.blastAt[k+2]=q.p[2]-eye[2];V.blastAt[k+3]=q.front;V.blastHow[k]=q.v;V.blastHow[k+1]=q.thick}
 const J=W.jets;V.jetWay[3]=0;if(J){for(let i=0;i<Math.min(4,J.at.length);i++){const p=J.at[i],k=4*i;V.jetAt[k]=p[0]-eye[0];V.jetAt[k+1]=p[1];V.jetAt[k+2]=p[2]-eye[2];V.jetAt[k+3]=J.r}V.jetWay.set(J.way);V.jetWay[3]=J.v}
 maps.gusts=W.map;maps.airMap=m||(blank??=surface(1,1,gl.RGBA16F));return told;
}
// ---- What it does to the craft. The wings feel how the air changes: a gust from below lifts it, one from the side pushes it, a wing that is
// lifted more than the other makes it roll. Slow, it is simply carried along a little. Where the air is thin all of that is weak.
const at1=[0,0,0],at2=[0,0,0],one=[0,0,0,0,0,0,0,1],two=[0,0,0,0,0,0,0,1];
function lift(c,dt,out){
 const W=winds,f=W.feel,rho=c.rho,y=c.p[1];f.on=false;f.hard=0;if(y>60000||rho<.001||c.down>0)return;
 const [R,U,N]=axes(c.yaw,c.pitch,c.roll),v=Math.hypot(...c.v),half=7;for(let i=0;i<3;i++){at1[i]=c.p[i]+R[i]*half;at2[i]=c.p[i]-R[i]*half}
 flowAt(at1,one);flowAt(at2,two);const e=1-Math.exp(-dt/2.5);let gust=0,tip=0,hard=0;
 for(let i=0;i<3;i++){const all=(one[i]+two[i])/2,s=f.strong[i]=(one[4+i]+two[4+i])/2,w=all-s;if(!f.known)f.mean[i]=w;f.mean[i]+=(w-f.mean[i])*e;f.v[i]=all;at1[i]=i===1?w:w-f.mean[i];gust+=at1[i]*at1[i];tip+=(one[i]-two[i])*U[i];at2[i]=s-W.carried[i];hard+=at2[i]*at2[i]}
 f.known=true;f.on=true;f.hard=Math.abs(f.strong[0])+Math.abs(f.strong[1])+Math.abs(f.strong[2])>.01?Math.sqrt(hard):0;f.thick=(one[7]+two[7])/2;f.gust=Math.sqrt(gust+.2*f.hard*f.hard);f.warm=(one[3]+two[3])/2;
 // Close to the ground the lift plates hold it.
 const free=smooth(3,14,c.agl),k=.006*rho*v*free,a=clamp(k*dot3(at1,U),-38,38),b=clamp(.4*k*dot3(at1,R),-20,20),d=clamp(.22*k*dot3(at1,N),-14,14),slow=.10*rho*free*(1-smooth(25,60,v));
 for(let i=0;i<3;i++)out.a[i]+=U[i]*a+R[i]*b+N[i]*d+slow*(f.v[i]-f.strong[i]);
 const fast=Math.hypot(v,f.hard),swift=smooth(120,420,v),still=smooth(mix(3,5,swift),mix(14,40,swift),c.agl),most=mix(9,4,swift)+.12*f.hard; // in a column the air goes by a craft that stands still
 // At speed any gust is the most it can be. Then the wind of its own flight holds the hull as firmly as the gust rolls it, and low down the plates do: a tip five
 // metres out that hangs by twenty degrees was in the ground, with a man at the stick who had done nothing wrong.
 out.turn[1]-=clamp(.0045*rho*v*dot3(at1,U)*free,-5,5);out.turn[2]-=clamp(.10*rho*fast*tip,-most,most)*still;
 if(f.hard){out.turn[1]-=clamp(.0011*rho*fast*dot3(at2,U)*free,-7,7);out.turn[0]+=clamp(.0011*rho*fast*dot3(at2,R)*free,-5,5)}
}
// Strong air takes the craft along. Its thrusters answer with HOLD at the most, the rest of what the air does throws it, and when it is out of that
// air they bring it to rest again, no faster than that. The law of the flight (step in fly/sim.js) steers the way through that air: it asks for the
// speed that comes on top of its own, once in each step, before it works on c.v, and adds it again afterwards.
const HOLD=10,DRAG=.0034,BITE=.0035,MOST=46,FACES=[.45,1,.16]; // m/s²; for the square of the speed; for the speed times that of the flight; m/s²; side, belly, nose
const got=[0,0,0],want=[0,0,0];
export function carry(c,dt){
 const W=winds,o=W.carried,p=W.push,f=W.feel,on=f.on&&f.hard>0;W.idle=0;
 for(let i=0;i<3;i++){c.v[i]-=o[i];want[i]=got[i]=p[i];p[i]=0}
 if(on){
  const X=axes(c.yaw,c.pitch,c.roll),v=Math.hypot(...c.v),k=c.rho*f.thick*smooth(3,14,c.agl);for(let i=0;i<3;i++)at2[i]=f.strong[i]-o[i];
  for(let j=0;j<3;j++){const x=dot3(at2,X[j]),a=k*FACES[j]*(DRAG*f.hard+BITE*v)*x;for(let i=0;i<3;i++)got[i]+=X[j][i]*a}
 }
 if(!on&&!got[0]&&!got[1]&&!got[2]&&!o[0]&&!o[1]&&!o[2])return o;
 const a=Math.hypot(...got),s=a>MOST?MOST/a:1;for(let i=0;i<3;i++){got[i]*=s;want[i]=got[i]+o[i]/.7}
 const l=Math.hypot(...want),hold=Math.min(1,HOLD*abyss.power/Math.max(l,1e-6)),e=c.touch?Math.exp(-6*dt):1;let all=0;
 for(let i=0;i<3;i++){o[i]=(o[i]+(got[i]-want[i]*hold)*dt)*e;all+=o[i]*o[i]}
 if(all<1e-4&&!on)o.fill(0);else if(all>2e4){const m=Math.sqrt(2e4/all);for(let i=0;i<3;i++)o[i]*=m}
 return o;
}
add({name:'winds',order:-20,
 jobs:()=>({airLies:flatJob(liesShape),airDrives:flatJob(drivesShape)}),
 ready(){makeGusts()},
 reset(why){if(why!=='cut')return;winds.country=null;winds.age=99;winds.feel.known=false;winds.look=0;winds.carried.fill(0);winds.push.fill(0)},
 // On a journey, near the hole and after a crash nobody asks for what it has got from the air.
 tick(dt,q,c){windsFrame(dt,c.eye);follow(dt,c.eye);if((winds.idle+=dt)>.1){winds.carried.fill(0);winds.push.fill(0)}},
 force:lift,
 load(out){
  const f=winds.feel;if(!f.on)return;const free=smooth(3,14,craft.agl),h=f.hard;out.rough=Math.max(out.rough,.055*f.gust*Math.min(1,craft.rho*Math.max(craft.speed,h)/200)*free);if(h<12)return;
  // Strong air bears on the hull until the craft goes along with it.
  const X=axes(craft.yaw,craft.pitch,craft.roll),q=.36*craft.rho*free*(h/110)**2;out.push+=q;for(let j=0;j<3;j++)out.wind[j]+=q*(dot3(f.strong,X[j])-dot3(winds.carried,X[j]))/h;
 },
 hear(h){const f=winds.feel;if(!f.on)return;const g=f.gust/9;h.wind=Math.max(h.wind||0,Math.min(2,.2+g));h.rough=Math.max(h.rough||0,Math.min(1,g*Math.min(1,Math.max(craft.speed,f.hard)/150)));h.temp=Math.max(h.temp||0,f.warm)},
 free(){if(desk){drop(desk.lies);desk.maps.forEach(drop);desk=null}winds.country=null;winds.asked=false;winds.vents.length=winds.risers.length=winds.blasts.length=0;winds.feel.known=winds.feel.on=false;winds.carried.fill(0);winds.push.fill(0)}});

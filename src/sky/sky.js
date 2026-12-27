// The raytraced sky. The page's own raytracer draws the gas into windows that
// follow the view, a slice per frame, about eight pictures a second. Between
// two pictures the gas is carried along its orbits as the light paths show
// them, so it moves at the full frame rate. Stars are evaluated per pixel.
//
// Plane coordinates: x along the disk, y toward its pole, as seen from the
// front, in units of the critical radius. All maps here use them, so the size
// and the roll of the hole can change at any moment.
import {inv3,mul3,skyWrap} from '../base/maths.js';
import {HOLE} from '../base/planet.js';
import {atlas,cells,chart,clamp,criticalCurve,deformation,densityPass,diffuse,fronts,gl,illuminated,lighting,lightPass,locations,nextFrame,noise,pass,phases,plasma,pressurePass,rad,rimMap,s,seedPass,setChartGain,setChartTime,setGasGridGain,setGasGridSpin,setGasGridTime,strands,surface,threadsMap,vapor,weave} from '../page/observatory.js';
import {skyF,skyFrame,skyR,skyU} from '../fly/camera.js';
import {drop} from '../render/draw.js';
import {apartShape,pairSurface} from '../render/pair.js';
import {built,flatJob,order,pageJob,works} from '../render/programs.js';
import {sky} from './state.js';
import {askSource,CELL,choiceSource,dropStack,dropStrip,dustSource,facing,FLOW,flowSource,GASREACH,gasSource,HEAVEN,heavenSource,hitSource,joinSource,lampSource,lensSource,lumenSource,skySpin,skySplit,skyTable,solveSource,stack,stripSpace,tensorSource,traceRows,wideVars,windowMap,windowVars} from './trace.glsl.js';
import {holeF,holeR,holeU} from './turn.js';

// ---- State, windows and schedule ------------------------------------
const skyDot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],skyCross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const skyTurnBy=(v,w)=>{const a=Math.hypot(...w);if(a<1e-9)return v;const u=w.map(x=>x/a),c=Math.cos(a),k=Math.sin(a),n=skyCross(u,v),d=skyDot(u,v)*(1-c);return v.map((x,i)=>x*c+n[i]*k+u[i]*d)};
// Three axes at right angles again, after a frame that leans things over.
const skySquare=([a,,c])=>{const unit=v=>{const l=1/Math.max(1e-9,Math.hypot(...v));return v.map(x=>x*l)},z=unit(c),d=skyDot(a,z),x=unit(a.map((v,i)=>v-d*z[i]));return [x,skyCross(z,x),z]};
export const turnX=a=>[1,0,0,0,Math.cos(a),Math.sin(a),0,-Math.sin(a),Math.cos(a)],turnY=a=>[Math.cos(a),0,Math.sin(a),0,1,0,-Math.sin(a),0,Math.cos(a)];
// Like pass(), with matrices and any kind of texture. Never mix the two on one program.
function skyFeed(p,target,inputs,vars){
 const loc=locations(p);let unit=0;
 gl.useProgram(p);gl.bindFramebuffer(gl.FRAMEBUFFER,target.f);gl.viewport(0,0,target.w,target.h);
 for(const key in inputs){if(!(key in loc))loc[key]=gl.getUniformLocation(p,key);if(loc[key]===null)continue;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(inputs[key].dim||gl.TEXTURE_2D,inputs[key].tex);gl.uniform1i(loc[key],unit++)}
 for(const key in vars){if(!(key in loc))loc[key]=gl.getUniformLocation(p,key);if(loc[key]===null)continue;const v=vars[key],n=v.length;if(n===9)gl.uniformMatrix3fv(loc[key],false,v);else gl['uniform'+n+'fv'](loc[key],v)}
 gl.drawArrays(gl.TRIANGLES,0,3);
}
// Two targets written at once.
function skyPair(w,h,format){
 const a=surface(w,h,format),b=surface(w,h,format);
 for(const t of [a,b]){gl.bindTexture(gl.TEXTURE_2D,t.tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)}
 gl.bindFramebuffer(gl.FRAMEBUFFER,a.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,b.tex,0);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
 return [a,b];
}
function skyLimb(c,now){sky.lampGoal=[.57,.29,.115].map((x,i)=>x+Math.min(Math.sqrt(Math.max(0,c[i])),2.1)*.81);if(now)sky.lamp=sky.lampGoal}
// The light of the limb comes back as 27 answers of an occlusion query, nine bits
// for each colour. Any other way to read it makes the page wait until all that is
// queued is done, some 20 ms when the graphics card is busy.
function skyAsk(){
 const S=sky,T=gl.ANY_SAMPLES_PASSED,p=S.programs.ask;if(S.asked)return;
 S.asks??=Array.from({length:27},()=>gl.createQuery());
 skyFeed(p,S.bit,{lamp:S.lampMap},{pick:[0,0,0,0]});
 S.asks.forEach((q,i)=>{gl.uniform4f(locations(p).pick,Math.floor(i/9),i%9,0,0);gl.beginQuery(T,q);gl.drawArrays(gl.TRIANGLES,0,3);gl.endQuery(T)});
 S.asked=true;
}
function skyHear(){
 const S=sky;if(!S.asked||!gl.getQueryParameter(S.asks[26],gl.QUERY_RESULT_AVAILABLE))return;
 const n=[0,0,0];S.asks.forEach((q,i)=>{if(gl.getQueryParameter(q,gl.QUERY_RESULT))n[Math.floor(i/9)]+=2**(i%9)});
 S.asked=false;skyLimb(n.map(x=>2**((x+.5-300)/40)));
}
Object.assign(sky,{asks:null,asked:false,small:null,plan:null,frames:8,next:8,need:0,peak:[0,0],leap:false,blend:0,step:.0093,tick:0,spin:[0,0,0],sway:[0,0,0],was:[0,0,0],rates:[0,0,0,0],last:[5.2,-26,HOLE,0],delta:[0,0,0,0],widen:0,still:0,pulse:0,quick:false,lamp:[1.6,1.1,.8],lampGoal:[1.6,1.1,.8],wide:null});
export function sizeSky(height,tier=1,aspect=16/9){
 const S=sky,W=2*Math.ceil(Math.min(3060*(tier<1?.76:1),1.15*tier*height*aspect*1.18)/2),H=2*Math.ceil(Math.min(1900*(tier<1?.76:1),1.15*tier*height*1.18)/2);
 S.height=height;
 if(S.w&&S.tier===tier&&Math.abs(W/S.w-1)<.06&&Math.abs(H/S.h-1)<.06)return;
 freeSky();
 Object.assign(S,{w:W,h:H,tier,wideSize:tier<1?768:1024,made:0,row:0,plan:null,blend:0});
 const w=Math.ceil(W/CELL),h=Math.ceil(H/CELL);
 S.film={w:W,h:H,layers:[0,1,2].map(()=>surface(W,H))};S.comb=1;S.lumen=stack(W>>1,H>>1,3,gl.R16F);S.drift=stack(w,h,6,gl.RGBA16F);S.two=pairSurface(w,h);S.fine=surface(w,h);
 for(const i of [0,2,4]){gl.bindFramebuffer(gl.FRAMEBUFFER,S.drift.layers[i].f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,S.drift.tex,0,i+1);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1])}
 S.coarse=surface(w>>1,h>>1);S.tensor=[skyPair(w>>1,h>>1),skyPair(w,h)];
 S.wide=stack(S.wideSize,S.wideSize,2,gl.RGBA16F,true);S.low=surface(S.wideSize/2,S.wideSize/2);
 S.half=surface(W>>1,H);S.strip=stripSpace(Math.max(W>>1,S.wideSize),96);
 S.flowSpace=[0,1].map(()=>skyPair(FLOW,FLOW,gl.RGBA32F));S.flow=stack(FLOW,FLOW,4,gl.RGBA16F);
 gl.bindFramebuffer(gl.FRAMEBUFFER,S.flow.layers[0].f);for(const i of [1,2,3])gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,S.flow.tex,0,i);gl.drawBuffers([0,1,2,3].map(i=>gl.COLOR_ATTACHMENT0+i));
 const fine=!!gl.getExtension('OES_texture_float_linear');
 S.lens=stack(512,256,2,fine?gl.RGBA32F:gl.RGBA16F);gl.bindTexture(S.lens.dim,S.lens.tex);gl.texParameteri(S.lens.dim,gl.TEXTURE_WRAP_S,gl.REPEAT);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(S.lens.dim,k,gl.LINEAR);
 S.lampMap=surface(1,1);S.bit=surface(1,1,gl.RGBA8);
 gl.disable(gl.SCISSOR_TEST);gl.clearColor(0,0,0,1);for(const l of [...S.film.layers,...S.wide.layers,S.low]){gl.bindFramebuffer(gl.FRAMEBUFFER,l.f);gl.clear(gl.COLOR_BUFFER_BIT)}
 S.keys=[0,1,2].map(layer=>({layer,time:NaN,pose:null,look:[0,0,0,0,0,0,0,0,0],u:0,v:0,low:9}));
 S.wides=[0,1].map(layer=>({layer,time:0,slope:0,pitch:0,yaw:0}));S.wideStep=0;S.quick=false;S.poseBaked=NaN;S.lensAt=[NaN,NaN];S.axes=null;
}
export function freeSky(all){
 const S=sky;
 for(const k of ['lumen','drift','wide','flow','lens'])dropStack(S[k]);
 for(const t of [...(S.film?S.film.layers:[]),S.half,S.low,S.coarse,S.fine,S.two,...(S.tensor||[]).flat(),...(S.flowSpace||[]).flat(),S.lampMap,S.bit])drop(t);
 dropStrip(S.strip);
 for(const q of S.asks||[])gl.deleteQuery(q);
 Object.assign(S,{film:null,lumen:null,drift:null,wide:null,half:null,low:null,coarse:null,fine:null,two:null,tensor:null,flowSpace:null,flow:null,lens:null,lampMap:null,bit:null,strip:null,asks:null,asked:false,plan:null,keys:[],w:0,h:0,made:0});
 if(all){dropStack(S.dust);drop(S.heaven);if(S.small)gl.deleteFramebuffer(S.small.f);S.dust=S.heaven=S.small=null;for(const k in S.programs||{})gl.deleteProgram(S.programs[k]);S.programs=null}
}
export function skyPose(p){Object.assign(sky.pose,p)}
const skyPlaneNow=()=>mul3(facing(sky.pose),[0,1,2].flatMap(i=>[skyR[i],skyU[i],skyF[i]]));
const skyTurnNow=()=>mul3(turnX(-.20943951),mul3(turnY(((sky.pose.yaw||0)-sky.turned)*rad),turnX(sky.pose.pitch*rad)));
// Camera and pose, followed so that a picture can be aimed at where they will be.
function skyFollow(view){
 const S=sky,H=[skyR,skyU,skyF],axes=view.axes.map(a=>H.map(h=>skyDot(h,a))),P=S.pose,now=[P.pitch,P.roll,P.size,P.yaw||0];
 if(S.axes){
  let w=[0,0,0];for(let i=0;i<3;i++){const c=skyCross(S.axes[i],axes[i]);w=w.map((x,k)=>x+.5*c[k])}
  if(Math.hypot(...w)>.25)S.spin=S.sway=S.was=[0,0,0];else{S.sway=S.sway.map((x,i)=>x+.2*(w[i]-S.was[i]-x));S.was=w;S.spin=S.spin.map((x,i)=>x+.3*(w[i]-x))}
  const wide=Math.log(view.tanY/S.view.tanY);S.widen=Math.abs(wide)>.1?0:S.widen+.3*(wide-S.widen);
  const d=S.delta=now.map((x,i)=>i&1?skyWrap(x-S.last[i]):x-S.last[i]);
  if(Math.abs(d[0])+Math.abs(d[1])>6||Math.abs(d[2])>.2||Math.abs(d[3])>8){S.rates=[0,0,0,0];S.delta=[0,0,0,0];S.plan=null}else S.rates=S.rates.map((x,i)=>x+.3*(d[i]-x));
  const t=s.time-S.clock;if(t>=0&&(t<.12||t<.5&&Math.abs(t-S.tick)<.3*t))S.step+=.15*(t-S.step);else S.leap=true;S.tick=t;
 }
 if(!S.axes){S.plane=S.turn=null;S.delta=[0,0,0,0];S.rates=[0,0,0,0]}
 S.moved=!S.axes||s.time!==S.clock||s.fibre!==S.fibre||now.some((x,i)=>x!==S.last[i])||axes.some((a,i)=>a.some((x,k)=>Math.abs(x-S.axes[i][k])>1e-6))||view.tanY!==S.view.tanY;
 S.axes=axes;S.last=now;S.clock=s.time;S.fibre=s.fibre;S.view=view;
 S.before=S.plane;S.plane=skyPlaneNow();S.before??=S.plane;
 S.turnBefore=S.turn;S.turn=skyTurnNow();S.turnBefore??=S.turn;
}
const skyVarsAt=k=>({...windowVars(k.map),frame:[sky.w,sky.h,0,0]});
// What each band of 16 rows of a window needs: first column, last column, price.
// Only parts that can show gas above the lowest direction count. The price
// follows what the shaders do: paths that wind around the hole, shells of the
// corona on the way, the open face of the disk.
// Some three thousand places are asked eight times a second, so what they cost goes straight into one table that is kept.
const BAND=16;let bill=new Float32Array(0);
function skyBands(win,pose,w,h,low){
 const {X,Y,Z,k,cx,cy}=win,m=facing(pose),nx=Math.ceil(w/32),ny=Math.ceil(h/BAND),turned=inv3(skyFrame()),up=[turned[1],turned[4],turned[7]],sides=skyTable(GASREACH,pose.pitch),sn=Math.abs(Math.sin(pose.pitch*rad)),cs=Math.cos(pose.pitch*rad),side=pose.pitch<0?-1:1,[above,below]=side<0?sides.reverse():sides;
 // Milliseconds per million texels, fitted to timed strips of 52 poses. Close up, neighbours read the same memory.
 const fine=k*pose.size,K=fine/370,all=(1-.4/(1+Math.exp((fine-216)/10.5)))*(sn>.53?.94:1),air=all*K**-.85*(1+.58*Math.exp(-(((sn-.26)/.045)**2))),ring=all*1.52*K**-.65*(1-.35*Math.exp(-(((sn-.054)/.048)**2)));
 const n=nx+1;if(bill.length<n*(ny+1))bill=new Float32Array(n*(ny+1));
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const at=j*n+i;bill[at]=0;
  const u=(Math.min(w,i*32)-cx)/k,v=(Math.min(h,j*BAND)-cy)/k,a0=X[0]*u+Y[0]*v+Z[0],a1=X[1]*u+Y[1]*v+Z[1],z=X[2]*u+Y[2]*v+Z[2];
  if(a0*up[0]+a1*up[1]+z*up[2]<low*Math.sqrt(a0*a0+a1*a1+z*z)||z<.02)continue;
  const a=(m[0]*a0+m[3]*a1)/z,b=(m[1]*a0+m[4]*a1)/z,r=a*a+b*b;
  let on=r<4;
  if(!on&&r<64){const H=b>0?above:below,i=Math.round(Math.abs(a)*2),h=Math.max(H[i-1]||0,H[i]||0)/5;on=h>0&&Math.abs(b)<h+.1}
  // Seen edge on, a thin bright line runs on outside the gas.
  if(!on&&!(sn<.028&&Math.abs(b)<.12&&r<2500))continue;
  const q=Math.sqrt(r);let shells=0;
  if(sn<.56&&q<5.2&&Math.abs(b)<.86+4.7*sn)for(let i=1;i<14;i+=2){
   const d=q/(1.52+.113*i+.0072*i*i);
   if(d<1&&Math.abs(sn*Math.sqrt(1-d*d)+side*cs*b/Math.max(q,1e-6)*d)<.18)shells++;
  }
  bill[at]=.41+(ring*Math.exp(-(((q-1.03)/(q<1.03?.35:1.77))**2))+air*(.3*shells+(a*a+(b/Math.max(sn,.03))**2<30?1.17:0)))*(1+3*Math.exp(-(((side*b-.07+.23*sn)/.965)**2)));
 }
 const out=[];
 for(let j=0;j<ny;j++){
  let a=-1,b=-1,sum=0;
  for(let i=0,p=j*n,q=p+n;i<nx;i++,p++,q++){if(bill[p]||bill[p+1]||bill[q]||bill[q+1]){if(a<0)a=i;b=i;sum+=bill[p]+bill[p+1]+bill[q]+bill[q+1]}}
  out.push(a<0?null:[a*32,Math.min(w,(b+1)*32),sum*8*BAND*1e-6]);
 }
 return out;
}
// Reference cost in milliseconds, from timer queries on the test machine.
const COST={strip:.07,weave:2.55,density:.9,light:.46,diffuse:1.22,first:.23,flow:.5,lens:.2,lumen:.05,motion:.72,join:.2,mips:.07};
// The same for 48 rows of the wide picture from bottom to top, in units of .07, by pitch.
const WIDECOST=[[0,'001225669hkjc867321000'],[8,'001237aenxrd9888431000'],[14,'00135afkprmgedef752000'],[28,'00139fhhhhdcbccd763100'],[50,'01258eeeecaaabce864100'],[90,'01357eeeca99bdde964100']];
// Smaller copies of a picture, drawn level by level. The browser's own call gives the same to
// the last bit, but waits 30 to 100 ms for it whenever another program uses the graphics card.
const halveSource=kind=>`uniform highp ${kind} src;uniform vec4 pick;
void main(){frag=textureLod(src,${kind==='sampler2D'?'uv':'vec3(uv,pick.x)'},0.);}`;
export function skyMips(t,layer=0){
 const S=sky,dim=t.dim||gl.TEXTURE_2D,out=S.small??={f:gl.createFramebuffer()},only=(a,b)=>{gl.bindTexture(dim,t.tex);gl.texParameteri(dim,gl.TEXTURE_BASE_LEVEL,a);gl.texParameteri(dim,gl.TEXTURE_MAX_LEVEL,b)};
 for(let i=1;Math.max(t.w,t.h)>>i;i++){
  only(i-1,i-1);out.w=Math.max(1,t.w>>i);out.h=Math.max(1,t.h>>i);gl.bindFramebuffer(gl.FRAMEBUFFER,out.f);
  if(t.dim)gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,t.tex,i,layer);else gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,dim,t.tex,i);
  skyFeed(t.dim?S.programs.halves:S.programs.halve,out,{src:t},{pick:[layer,0,0,0]});
 }
 only(0,1000);
}
export function skyGasSteps(K,phys,out){
 const band=(target,parts,cost,draw)=>{for(let i=0;i<parts;i++)out.push([cost/parts,()=>{const n=Math.ceil(target.h/parts/2)*2;gl.enable(gl.SCISSOR_TEST);gl.scissor(0,i*n,target.w,n);draw();gl.disable(gl.SCISSOR_TEST)}])};
 // The page's own caches are invalid while this runs.
 out.push([COST.first,()=>{
  setChartTime(NaN);setGasGridTime(NaN);
  pass(pressurePass,deformation,{rng:noise},{clock:[K.time]});skyMips(fronts);
  pass(seedPass,phases,{rng:noise},{clock:[K.time]});
 }]);
 band(chart,6,COST.weave,()=>pass(weave,chart,{strands,macroFlow:deformation,gas:atlas,turb:plasma,braids:threadsMap,rng:phases},{clock:[K.time],strandGain:[s.fibre]}));
 out.push([COST.diffuse,()=>{skyMips(chart);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);pass(diffuse,lighting,{field:chart});setChartTime(K.time);setChartGain(s.fibre)}]);
 if(!s.depth)return;
 band(vapor,3,COST.density,()=>pass(densityPass,vapor,{cells,volume:chart,fronts},{phase:[K.time,phys.hole[0],phys.hole[1]]}));
 out.push([COST.light,()=>{pass(lightPass,illuminated,{vapor},{steps:[8]});setGasGridTime(K.time);setGasGridGain(s.fibre);setGasGridSpin(phys.hole[0])}]);
}
// Lens maps at two pitches, one on either side of the present one. A blend of them is off
// by about the square of their distance, so they stay within some degrees. As the pitch
// passes one of them, the other makes place for a new one ahead, which changes nothing yet.
// Returns the price.
function skyLensAhead(){
 const S=sky,P=S.programs,spin=skySpin(),now=S.pose.pitch,L=S.lensSpin===spin?S.lensAt:[NaN,NaN],lo=Math.min(...L),hi=Math.max(...L),out=Math.max(lo-now,now-hi);
 if(out<.05)return 0;
 const v=Math.abs(S.rates[0]),d=now<lo?-1:1,p=now+d*clamp(10*v,1,5),most=89.9;
 if(out<1.5+v&&Math.abs(p)<most){const i=Math.abs(L[0]-now)<Math.abs(L[1]-now)?1:0;L[i]=p;S.lensNew=[i]}
 else{S.lensAt=L;L[0]=clamp(now,-most,most);L[1]=Math.abs(p)<most?p:L[0]-d;S.lensNew=[0,1]}
 S.lensSpin=spin;
 for(const i of S.lensNew){
  const phys=criticalCurve(spin,L[i]*rad);
  skyFeed(P.lens,S.lens.layers[i],{criticalMap:rimMap},{hole:phys.hole,constants:phys.constants,frame:[512,256,0,0],...wideVars,cam:[L[i]*rad,0,0,1]});
 }
 if(S.plan)criticalCurve(spin,S.plan.pitch*rad); // the strips still need theirs
 return COST.lens*S.lensNew.length;
}
function skyPoseMaps(pitch,out){
 const S=sky,P=S.programs;
 out.push([COST.flow,()=>{
  const phys=criticalCurve(skySpin(),pitch*rad),step=.01,sn=Math.max(.01,Math.abs(Math.sin(pitch*rad))),vars={hole:phys.hole,constants:phys.constants,frame:[FLOW,FLOW,0,0],...wideVars};
  for(const i of [0,1])skyFeed(P.hits,S.flowSpace[i][0],{criticalMap:rimMap},{...vars,cam:[pitch*rad+i*step,0,0,1]});
  skyFeed(P.flow,S.flow.layers[0],{first:S.flowSpace[0][0],second:S.flowSpace[0][1],tilted:S.flowSpace[1][0],tilted2:S.flowSpace[1][1],criticalMap:rimMap},{hole:phys.hole,orbit:[s.delay,step,FLOW,.0754],deck:[Math.min(5,.045/sn**2),Math.min(1.7,.13/sn)]});
  S.poseBaked=pitch;S.spinBaked=skySpin();
 }]);
}
// Price of rows of the wide picture, N rows high. Quick: at once and at half the size. A pixel
// then costs 1.65 times as much (measured), the picture two fifths.
function skyWideCost(pitch,N,y,n,quick){
 const prices=skyTable(WIDECOST,pitch)[0],q=1024/N/48,a=q*(pitch<0?N-y-n:y),b=a+q*n;let t=.05;
 for(let i=Math.floor(a);i<b;i++)t+=(quick?.1155:.07)*prices[i]*(Math.min(b,i+1)-Math.max(a,i))*(N/1024)**2;
 return t;
}
function skyWideSteps(W,from,to,pose,K,phys,out,quick){
 const S=sky,N=quick?S.low.w:S.wideSize,price=(y,n)=>skyWideCost(pose.pitch,N,y,n,quick),job={target:quick?S.low:S.wide.layers[W.layer],pose:{pitch:pose.pitch,yaw:pose.yaw,roll:0,size:1},phys,clock:K,vars:quick?{...wideVars,chartZ:[0,0,1,4]}:wideVars};
 if(quick){from=0;to=N}
 for(let y=from,n;y<to;y+=n){
  n=[96,64,48,32].find(n=>n<33||price(y,n)<1.3);n=Math.min(n,to-y);
  const e=y<=N/2&&y+n>=N/2?0:Math.min(Math.abs(y-N/2),Math.abs(y+n-N/2))/(N/2),r=Math.sqrt(Math.max(0,.93-e*e))*N/2;
  if(r<=0)continue;
  const y0=y,m=n,x0=2*Math.floor((N/2-r)/2),x1=Math.min(N,2*Math.ceil((N/2+r)/2));
  out.push([price(y,n),()=>traceRows(job,y0,m,x0,x1)]);
 }
 if(quick)out.push([.05,()=>skyFeed(S.programs.halve,S.wide.layers[W.layer],{src:S.low},{pick:[0,0,0,0]})]);
}
function skyWideDone(W,out){
 const S=sky,P=S.programs;
 out.push([COST.mips,()=>{
  skyMips(S.wide,W.layer);
  skyFeed(P.lamp,S.lampMap,{wide:S.wide},{pick:[W.layer,0,Math.log2(S.wideSize/1024*.045*235),0]});
  if(S.made>1){skyAsk();return}
  // At a cut everything waits anyway.
  const c=new Float32Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,c);S.asked=false;skyLimb(c,true);
 }]);
}
// From one picture to the next: seconds of gas motion, and the tilt and yaw of the
// hole in radians. A jump of the clock or of the pose is a cut: nothing moves, one fades into the other.
// Last, whether the gas stood still.
function skyGap(A,B){
 if(!A.pose||!B.pose)return [0,0,0,true,false];
 const t=B.time-A.time,p=B.pose.pitch-A.pose.pitch,y=skyWrap(B.pose.yaw-A.pose.yaw);
 return Math.abs(t)>1||Math.abs(p)>8||Math.abs(y)>16?[0,0,0,true,false]:[t,p*rad,y*rad,false,Math.abs(t)<1e-5&&Math.abs(p)+Math.abs(y)<1e-4];
}
function skyMotion(A,B,comb,out){
 const S=sky,P=S.programs;
 out.push([COST.lumen,()=>skyFeed(P.lumen,S.lumen.layers[B.layer],{half_:S.half},{pick:[2/S.w,2/S.h,0,0]})]);
 const vars={...skyVarsAt(B),toA:A.look,toB:B.look,held:[A.u,A.v,B.u,B.v],pair:[A.layer,B.layer,0,0]};
 const level=(T,size,reach,most,target,before)=>{
  for(const i of [0,1]){
   skyFeed(P.tensor,T[0],{lumen:S.lumen,skyFlow:S.flow,before:before||S.fine},{...vars,which:[i,0,0,0],cell:[size,reach,vars.yaw,before?1:0]});
   gl.colorMask(!i,!i,!!i,!!i);skyFeed(P.solve,target,{S0:T[0],S1:T[1]},{...vars,most:[most,0,0,0]});gl.colorMask(true,true,true,true);
  }
 };
 if(A.pose)out.push([COST.motion,()=>{
  const [sec,tilt,yaw,cut,rest]=skyGap(A,B),most=cut||rest?0:1;vars.pair=[A.layer,B.layer,sec,tilt];vars.yaw=yaw;
  level(S.tensor[0],2*CELL,4,6*most,S.coarse);level(S.tensor[1],CELL,2,4*most,S.fine,S.coarse);
  skyFeed(P.choice,S.two,{lumen:S.lumen,before:S.fine},{...vars,cell:[CELL,0,0,0]});skyFeed(P.apart,S.drift.layers[2*B.layer],{pair:S.two},{});
 }]);
 // Two halves, to keep every step small.
 const w=Math.round(B.u*S.w),h=Math.round(B.v*S.h),m=h>>1;
 for(const [y,n] of [[0,m],[m,h-m]])out.push([COST.join,()=>{
  gl.enable(gl.SCISSOR_TEST);gl.scissor(0,y,w,n);
  skyFeed(P.join,S.film.layers[B.layer],{half_:S.half,film:S.film.layers[A.layer],skyDrift:S.drift},{...vars,frame:[S.w,S.h,w,h],comb:[comb],held:[A.u,A.v,skyGap(A,B)[3]?0:1,skyGap(A,B)[4]?1:0],look:[1/S.w,1/S.h,2*B.layer,0]});
  gl.disable(gl.SCISSOR_TEST);
 }]);
}
function skyPlan(){
 const S=sky;if(!S.made)for(const k of S.keys)Object.assign(k,{pose:null,look:[0,0,0,0,0,0,0,0,0]});
 const [A,B,C]=S.keys,view=S.view,out=[];
 if(!S.made&&!S.wide.ready){
  // First of all the whole plane, coarse, so that nothing is ever missing.
  const pose={...S.pose,yaw:S.pose.yaw||0},time=s.time,K={time},phys=criticalCurve(skySpin(),pose.pitch*rad),W=S.wides[0];
  skyPoseMaps(pose.pitch,out);skyGasSteps(K,phys,out);skyWideSteps(W,0,S.wideSize,pose,K,phys,out);
  Object.assign(W,{time,slope:0,pitch:pose.pitch,yaw:pose.yaw});Object.assign(S.wides[1],{time,slope:0,pitch:pose.pitch,yaw:pose.yaw,layer:1});
  skyWideDone(W,out);
  return {steps:out,pitch:pose.pitch,done:()=>{S.wide.ready=true;S.wideStep=0;S.quick=false}};
 }
 // The picture is on screen from one to three refreshes from now. The window
 // covers every place that the corners of the view pass by then.
 const n=(S.frames+S.next)/2,moving=S.made<2?0:Math.min(1,.45/Math.max(1e-6,n*Math.hypot(...S.spin))),axesAt=(t,more=0)=>{
  // Steady turning, and as far as asked for the turn that is just setting in.
  let g=S.sway.map(x=>x*t*n*(2.3+.5*t*n)*moving);const l=Math.hypot(...g);if(l>.12)g=g.map(x=>x*.12/l);
  return S.axes.map(a=>skyTurnBy(a,S.spin.map((x,i)=>x*t*n*moving+more*g[i])));
 };
 const poseAt=t=>{const f=S.made<2?0:t*n;return {pitch:clamp(S.pose.pitch+S.rates[0]*f,-90,90),roll:S.pose.roll+S.rates[1]*f,size:clamp(S.pose.size+S.rates[2]*f,.6*S.pose.size,1.6*S.pose.size),yaw:(S.pose.yaw||0)+S.rates[3]*f}};
 // It stands alone on screen when the next one is done, one frame short of two rounds.
 const pose=poseAt(2-1/n),[X,Y,Z]=skySquare(axesAt(2,.5)),back=inv3(facing(pose)),lo=[9,9],hi=[-9,-9],far=4.7;
 for(const [t,more] of [[1.15,0],[2,0],[2.85,0],[1.15,1],[2,1],[2.85,1]]){
  const [x,y,z]=axesAt(t,more),m=mul3(back,facing(poseAt(t))),g=S.made<2?1:clamp(Math.exp(S.widen*n*t),1,1.35);
  for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1],[0,1],[0,-1]]){
   const d=z.map((c,i)=>c+a*g*view.tanX*x[i]+b*g*view.tanY*y[i]),e=[0,1,2].map(i=>m[i]*d[0]+m[3+i]*d[1]+m[6+i]*d[2]),k=skyDot(e,Z);
   [skyDot(e,X),skyDot(e,Y)].forEach((v,i)=>{v=k>1e-3?clamp(v/k,-far,far):Math.sign(v)*far;lo[i]=Math.min(lo[i],v);hi[i]=Math.max(hi[i],v)});
  }
 }
 const pad=20,k=Math.min(1.15*S.dense*S.tier*S.height/(2*view.tanY),(S.w-2*pad-4)/(hi[0]-lo[0]),(S.h-2*pad-4)/(hi[1]-lo[1])),w=2*Math.ceil(k*(hi[0]-lo[0])/2+pad),h=2*Math.ceil(k*(hi[1]-lo[1])/2+pad);
 S.share=k*2*view.tanY/S.height;
 const win={X,Y,Z,k,cx:pad-lo[0]*k,cy:pad-lo[1]*k},low=(view.lowest??-1)-.03;
 const map=windowMap(win,pose),i=inv3(map),look=mul3([1/S.w,0,0,0,1/S.h,0,0,0,1],i),phys=criticalCurve(skySpin(),pose.pitch*rad);
 Object.assign(C,{pose,map,look,time:s.time,u:w/S.w,v:h/S.h,low:low>-1?low:-2}); // straight down counts as well
 if(!(Math.abs(pose.pitch-S.poseBaked)<.25)||S.spinBaked!==skySpin())skyPoseMaps(pose.pitch,out);
 skyGasSteps(C,phys,out);
 const comb=S.comb=3-S.comb,job={target:S.half,pose,phys,clock:C,comb,vars:windowVars(map,clamp(S.height/(2*view.tanY)/k,1,S.keen))};
 out.push([.05,()=>{criticalCurve(skySpin(),pose.pitch*rad);gl.bindFramebuffer(gl.FRAMEBUFFER,S.half.f);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT)}]);
 // The wide picture is renewed over four pictures and fades in over four more. While
 // the hole turns before the camera it is renewed at once, every other picture.
 const N=S.wideSize,away=W=>Math.abs(pose.pitch-W.pitch)+Math.abs(skyWrap(pose.yaw-W.yaw))>2.5,settling=S.quick&&S.wideStep===7;
 if(S.wideStep>3&&!settling&&away(S.wides[1])){S.wides=[S.wides[1],S.wides[0]];S.wideStep=0;S.quick=false}
 const quick=S.wideStep<4&&away(S.wides[0]);if(quick)S.wideStep=0;
 const W=S.wides[1],z=S.wideStep,others=skyLeft({steps:out});
 if(z<4){
  skyWideSteps(W,N*z/4,N*(z+1)/4,pose,C,phys,out,quick);
  if(quick||z===3)skyWideDone(W,out);
 }
 const wide=skyLeft({steps:out})-others;
 // The picture itself is cut into strips to fit whatever a frame has left. It comes
 // after all the steps of fixed size, so that the frames end up equally long.
 const bands=skyBands(win,pose,w,h,low),left=()=>bands.slice(row).reduce((t,b)=>t+(b?b[2]+COST.strip/5:0),0);let row=0;
 out.push([left(),room=>{
  while(row<bands.length&&!bands[row])row++;
  let a=1e9,b=0,m=0,c=COST.strip;
  for(;m<96/BAND&&bands[row+m];m++){const [p,q,e]=bands[row+m];if(m&&c+e/2>room)break;a=Math.min(a,p);b=Math.max(b,q);c+=e}
  if(m){const y=row*BAND;traceRows(job,y,Math.min(m*BAND,h-y),a,b);row+=m}
  return [c,row<bands.length?left():0];
 },true]);
 skyMotion(B,C,comb,out);
 return {steps:out,wide,key:C,pitch:pose.pitch,seen:bands.some(b=>b),done:()=>{
  if(!z)W.times=[];if(z<4)W.times.push(C.time);
  if(quick){Object.assign(W,{slope:0,time:C.time,pitch:pose.pitch,yaw:pose.yaw});S.wideStep=7;S.quick=true}
  else{
   if(z===3){const a=W.times[0],b=W.times.at(-1),k=(b-a)*4/3;Object.assign(W,{slope:k,time:(a+b-k)/2,pitch:pose.pitch,yaw:pose.yaw})}
   if(z===7){S.wides=[S.wides[1],S.wides[0]];S.wideStep=0;S.quick=false}else S.wideStep=z+1;
  }
  S.keys=[B,C,A];S.made++;S.blend=0;
 }};
}
const skyLeft=P=>P.steps.reduce((t,x)=>t+x[0],0);
const IDLE=14; // frames for a picture without gas. The wide one is good for three seconds of the gas, that is 16 of these with some room
// One frame's share of the work. ms is the time it may take on the graphics card.
export function skyWork(ms,view){
 const S=sky;if(!S.w||!S.programs||!S.heaven)return;
 if(!(ms>.25))ms=.25; // a budget of nothing would never finish a picture
 gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);
 skyFollow(view);skyHear();
 if(S.moved)S.lamp=S.lamp.map((x,i)=>x+(S.lampGoal[i]-x)*(1-Math.exp(-Math.max(S.step,.008)/.6)));
 const spent=skyLensAhead();let P=S.plan;
 // While nothing moves, a few more pictures make it exact. Then the work can rest.
 S.still=S.moved?0:S.still+1;
 if(!P){
  if(S.made>1&&S.still>9*S.frames){S.blend=1;S.pulse=0;return}
  // Keep the rhythm: gas and hole move evenly only if a picture shows the moment at which it
  // stands alone, at the end of the round after its own. So the length of that round is settled
  // now. It follows the average price, and a dear picture gets dearer frames, by a tenth. What
  // the coming quarter of the wide picture adds is known. Only a picture that is dearer by half
  // makes its own round longer.
  const unit=S.pace*(skySplit()?1:1.2)/ms; // the one long pass costs more
  if(S.need){
   const z=(S.wideStep+1)%8,soon=(S.bare+(z<4?skyWideCost(S.pose.pitch,S.wideSize,S.wideSize*z/4,S.wideSize/4):0))*unit;
   S.frames=S.next;if(!(S.need<S.next+.1&&S.need>S.next-1.1))S.next=Math.ceil(S.need);
   // With no gas in the view only the water and the metal still ask for the wide picture, and they are not in a hurry.
   S.next=Math.max(S.seen===false?IDLE:5,S.next,Math.ceil(Math.max(soon,...S.peak)/1.1));
  }
  const plan=()=>{P=S.plan=skyPlan();P.cost=skyLeft(P);P.frame=0;S.bare=P.cost-(P.wide||0);return P.cost*unit};
  let need=plan();
  if(S.made<2){P.frames=Math.ceil(need);S.need=0}
  else{
   // The rhythm of pictures that nobody saw is of no use to the first one that is seen again.
   if(P.seen&&S.seen===false){S.frames=S.next=Math.max(5,Math.ceil(need));S.comb=3-S.comb;need=plan()}
   S.seen=P.seen;
   if(!S.need){S.frames=S.next=Math.max(5,Math.ceil(need));S.peak=[need,need]}
   // Dearer than thought: the next round takes longer, and this picture is aimed at its new end.
   else if(need>1.2*S.next){S.next=Math.ceil(need/1.2);S.comb=3-S.comb;need=plan()}
   // A larger budget takes effect step by step, a smaller one at once. Dear pictures and
   // cheap ones often take turns, so two count together.
   const both=(need+S.peak[1])/2;
   S.need=Math.abs(both/S.need-1)<.4?S.need+(both-S.need)*.35:Math.max(both,S.need/1.4||0);S.peak=[S.peak[1],need];
   P.frames=S.frames=Math.max(S.frames,Math.ceil(need/1.45));
   // What two pictures have to bridge: a quarter second of the gas or 7 degrees is too much.
   // Then the next ones get coarser rather than rare. About 9 ms of each do not depend on size.
   const far=S.need*(S.step/.25+(Math.abs(S.rates[0])+.5*Math.abs(S.rates[3]))/7);
   if(S.still)S.dense=1;
   else if(far>1||far<.7&&S.dense<1)S.dense=clamp(S.dense*Math.sqrt(Math.max(.1,(.85*Math.max(5,S.need/far)*ms/S.pace-9)/Math.max(1,P.cost-9))),Math.min(1,.55/S.tier),1);
  }
  if(P.key){
   // Never backwards when the clock slows down, and at most a tenth too fast or slow until it is
   // right. Only a clock that was set to another time is followed at once.
   const was=S.keys[1].time,run=S.step*S.next,to=s.time+S.step*(P.frames+S.next-1)-was;
   P.key.time=S.made<2?s.time+S.step*(P.frames-1):was+(S.leap||Math.abs(to)>1+3*run?to:clamp(to,.9*run,1.1*run));S.leap=false;
  }
 }
 P.frame++;
 // Whatever is left, in equal parts for the frames that are left.
 let room=P.frame<P.frames?skyLeft(P)/(P.frames-P.frame+1)-spent:1e9;
 while(P.steps.length){
  const [c,f,cut]=P.steps[0];
  if(room<(cut?.35:c*.7))break;
  if(cut){const [used,left]=f(room);room-=used;if(left)P.steps[0][0]=left;else P.steps.shift()} // as many rows as fit
  else{f();room-=c;P.steps.shift()}
 }
 S.row=P.cost?1-skyLeft(P)/P.cost:0;S.blend=Math.min(1,P.frame/P.frames);S.pulse=1/P.frames;
 if(!P.steps.length&&P.frame>=P.frames){S.plan=null;P.done()}
}

// Uniforms and textures of skyShape, for this frame. A pass with another
// camera only needs its own skyEye: forward axis and tangent per pixel.
export function skyVars(){
 const S=sky,P=S.pose,[A,B]=S.keys,a=S.blend,plane=S.plane=skyPlaneNow(),T=A.pose?A.time+(B.time-A.time)*a:s.time,fade=S.quick&&S.wideStep===7?a:clamp((S.wideStep-4+a)/4,0,1),small=(x,most)=>Math.abs(x)<most?x:0,wide=W=>[W.layer,...(Math.abs(T-W.time)<3?[T-W.time,-W.slope]:[0,0]),small((pitch-W.pitch)*rad,.3)],[gap,tilt,veer,cut]=skyGap(A,B),K=(cut&&a>.5?B:A).pose||B.pose||{pitch:P.pitch,yaw:P.yaw||0},
  // Tilt and yaw only decide how the hole looks, not where it is. So the gas shows the pose
  // on the line between its two pictures: carried past them, crossing layers would bend each other.
  pitch=K.pitch+tilt*a/rad,yaw=K.yaw+veer*a/rad;
 // Turn of the stars since the last frame, as a vector.
 const turn=S.turn=skyTurnNow(),b=S.turnBefore||turn,cell=(i,j)=>[0,1,2].reduce((t,k)=>t+turn[3*k+i]*b[3*k+j],0),swing=[[2,1],[0,2],[1,0]].map(([i,j])=>.5*(cell(i,j)-cell(j,i))),calm=Math.hypot(...swing)>.15?0:1;
 return {skyPlane:plane,skyBack:inv3(S.before||plane),skyTurn:turn,
  skyScale:[.204*P.size/HOLE,.187*P.size/HOLE,P.size,s.deep],skyLamp:[...S.lamp,fade*fade*(3-2*fade)],skyTilt:[Math.sin(P.pitch*rad),Math.cos((P.yaw||0)*rad),Math.sin((P.yaw||0)*rad)],skyWideA:wide(S.wides[0]),skyWideB:wide(S.wides[1]),
  skyToA:A.look,skyToB:B.look,skyFilmA:[A.u,A.v,A.low,A.layer],skyFilmB:[B.u,B.v,B.low,B.layer],skyMix:[a,tilt,veer,gap],
  skyStep:[S.pulse,clamp((P.pitch-S.lensAt[0])/(S.lensAt[1]-S.lensAt[0])||0,-3,4),S.w,S.h],skyEye:[...S.view.axes[2],2*S.view.tanY/S.height],
  skyVeer:S.wides.map(W=>small(skyWrap(yaw-W.yaw)*rad,.4)),skySwing:swing.map(x=>x*calm)};
}
export const skyMaps=()=>({skyBefore:sky.film.layers[sky.keys[0].layer],skyAfter:sky.film.layers[sky.keys[1].layer],skyDrift:sky.drift,skyWide:sky.wide,skyHeaven:sky.heaven,skyFlow:sky.flow,skyLens:sky.lens,skyDusts:sky.dust,skyCells:cells,sky_gas:atlas,sky_turb:plasma});
// Its programs come from the workshop. What is taken from there is gone, so
// the ones that are thrown away after use can be ordered again.
const skyFirst=()=>{const g=gasSource();return {air:'#define AIR_PASS\n'+g,...(skySplit()?{path:'#define TRACE_RAYS\n'+g,material:'#define MATERIAL_PASS\n#define SHADE_RAYS\n'+g,scene:'#define SHADE_RAYS\n'+g}:{whole:g}),
   lens:lensSource(),hits:hitSource(),flow:flowSource(),lumen:lumenSource,tensor:tensorSource,solve:solveSource,choice:choiceSource,apart:apartShape,join:joinSource(),lamp:lampSource,ask:askSource,halve:halveSource('sampler2D'),halves:halveSource('sampler2DArray')}},skyOnce=w=>({near:dustSource(w),all:heavenSource()});
const skyNamed=list=>Object.fromEntries(Object.entries(list).map(([k,x])=>['sky '+k,k==='choice'?flatJob(x,'uvec4 two'):pageJob(x)]));
export const skyJobs=()=>({...skyNamed(skyFirst()),...skyNamed(skyOnce(3072))});
async function skyLink(list,report){
 const jobs=skyNamed(list),names=Object.keys(jobs),P=works.P;order(jobs);
 await built(names,()=>report(1-names.filter(k=>works.left.has(k)).length/names.length));
 return Object.fromEntries(names.map(k=>{const p=P[k];delete P[k];return [k.slice(4),p]}));
}
// Programs and the maps that never change. Once per visit.
export async function bakeHeaven(tell=()=>{},tier=1){
 const S=sky,report=t=>tell(.8*t);
 if(!S.programs){
  S.programs=await skyLink(skyFirst(),t=>report(.7*t));
 }
 if(S.heaven&&S.deep!==s.deep){dropStack(S.dust);drop(S.heaven);S.dust=S.heaven=null} // another setting for the deep sky
 if(!S.heaven){
  const w=tier<1?2048:3072,h=w/2,once=await skyLink(skyOnce(w),t=>report(.7+.1*t));
  gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.bindVertexArray(null);
  const slow=async(p,t,inputs,vars,at)=>{for(let y=0;y<t.h;y+=192){gl.enable(gl.SCISSOR_TEST);gl.scissor(0,y,t.w,192);skyFeed(p,t,inputs,vars);gl.disable(gl.SCISSOR_TEST);gl.flush();if(y%384===192){report(at+.06*y/t.h);await nextFrame()}}};
  S.dust=stack(w,h,1,gl.RGBA8,true);gl.bindTexture(S.dust.dim,S.dust.tex);gl.texParameteri(S.dust.dim,gl.TEXTURE_WRAP_S,gl.REPEAT);
  await slow(once.near,S.dust.layers[0],{gas:atlas},{batch:[2,5,3,4]},.8);
  gl.bindTexture(S.dust.dim,S.dust.tex);gl.generateMipmap(S.dust.dim);
  const t=surface(HEAVEN,HEAVEN/2,gl.R11F_G11F_B10F,null,true,true);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  await slow(once.all,t,{skyDusts:S.dust,skyCells:cells,sky_gas:atlas,sky_turb:plasma},{skyTurn:[1,0,0,0,1,0,0,0,1],skyScale:[.204,.187,HOLE,s.deep]},.92);
  gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT);
  S.heaven=t;S.deep=s.deep;for(const k in once)gl.deleteProgram(once[k]);
 }
 await skyWarm(t=>tell(.8+.2*t));tell(1);
}
// The first use of a program costs far more than its link, seconds for all of
// them. A small sky, step by step, gets that over with while the page is loading.
async function skyWarm(report){
 const S=sky,view={axes:[[...holeR],[...holeU],[...holeF]],tanX:.9,tanY:.5,lowest:-1};
 if(S.w||!(skyDot(holeF,holeF)>.5))return;
 const calm=async()=>{
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush();
  do await nextFrame();while(gl.clientWaitSync(sync,0,0)===gl.TIMEOUT_EXPIRED&&!gl.isContextLost());
  gl.deleteSync(sync);
 };
 sizeSky(160);gl.bindVertexArray(null);gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
 for(let n=0;n<3&&S.w;n++){
  skyFollow(view);skyLensAhead();const P=skyPlan(),all=P.steps.length;if(P.key)P.key.time=s.time;
  for(let i=0;i<all&&S.w;i++){const [,f,cut]=P.steps[i];if(cut)f(1e9);else f();await calm();report((n+(i+1)/all)/3)}
  if(S.w)P.done();
 }
 if(S.w){skyAsk();await calm()}
 freeSky();
}

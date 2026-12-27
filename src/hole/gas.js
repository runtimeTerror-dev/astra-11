// The gas on the card: its maps, painted anew every few seconds, and the flares in it. hole/paint.glsl.js says how it is made.
import {mix,smooth} from '../base/maths.js';
import {atlas,cells,chart,chartTime,criticalCurve,deformation,flow,fronts,gl,illuminated,lighting,PI,plasma,rad,rays,rimMap,s,strands,surface,threadsMap} from '../page/observatory.js';
import {kerr} from './kerr.js';
import {CLOTH,clothBend,clothCast,clothEven,clothPack,clothRaw} from './cloth.glsl.js';
import {GAS,gasDriftPaint,gasGlowPaint,gasLayPaint,gasOverPaint,gasPackPaint,gasRisePaint,gasShellPaint,gasSumPaint,gasTonePaint,gasVeilPaint,GLOW} from './paint.glsl.js';
import {drop,flatPass,sharper} from '../render/draw.js';
import {pageJob} from '../render/programs.js';
import {skyGasSteps,skyMips} from '../sky/sky.js';
import {skySpin} from '../sky/trace.glsl.js';

export const gas={ready:false,sets:[],front:0,mix:0,plan:null,yaw:0,lo:0,span:1,since:0};
// How a place shows to an eye far away: how far from the middle of the hole, how much the spin turns the
// light on its way (times a), and how late the light is. From the orbit of light around a hole at rest,
// u''=3Mu^2-u, over the angle between the place and the eye (columns) and the log of its radius (rows),
// below for the first image, above for the second.
const BENT={w:64,h:64,lo:Math.log(.2),hi:Math.log(6.6)};
function gasBends(){
 const {w,h,lo,hi}=BENT,M=1/Math.sqrt(27),n=2*w,rays=[],star=r=>r+2.296*(.2763*Math.log(Math.max(.002,r-.2763)/(2*M))-.1086*Math.log(Math.max(.002,r-.1086)/(2*M)));
 for(let i=0;i<260;i++){
  const b=i<90?1-.98*Math.exp(-i*.085):1+.0004*Math.exp((i-90)*.0615),f=u=>3*M*u*u-u,at=[];let u=0,v=1/b,turn=0,late=0,out=false;
  for(let k=0;k<n;k++){for(let q=0,e=Math.PI/w/(k?6:12);q<6&&!out;q++){const m=v+.5*e*f(u),x=u+.5*e*v;turn+=e*2*M*x/Math.max(.06,1-2*M*x+.03*x*x)/b;late+=e/Math.max(.03,1/b+m);u+=e*m;v+=e*f(x);if(u<0||u>2.5)out=true}at.push([u<0?0:Math.min(u,9),turn,late])}
  rays.push({b,at});
 }
 // At one angle light from farther out passes farther in: along the rays u falls.
 const find=(k,u)=>{let i=rays.length-1;while(i>0&&rays[i].at[k][0]<u)i--;const A=rays[i],B=rays[Math.min(i+1,rays.length-1)],x=A.at[k][0]-B.at[k][0],q=x>1e-9?Math.min(1,Math.max(0,(A.at[k][0]-u)/x)):0;return [mix(A.b,B.b,q),mix(A.at[k][1],B.at[k][1],q),mix(A.at[k][2],B.at[k][2],q)-star(1/u),0]};
 const d=new Float32Array(8*w*h);
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const u=Math.min(2.45,Math.exp(-lo-(hi-lo)*(j+.5)/h));d.set(find(i,u),4*(j*w+i));d.set(find(n-1-i,u),4*((j+h)*w+i))}
 return d;
}
// The way of the gas from the edge of the disk to the horizon. On circles that sink a little, and inside of the last
// stable one in free fall. For every radius: how long ago it left the top, and how much farther it has come around
// than the top itself, as polynomials in the log of its height over the horizon. Then where that begins, 1/its height
// at the top, turn of the top per unit of time, where it is now, and the phase of the threads along the fall.
function gasPlunge(now=s.time){
 const K=kerr,{m,a,E,L}=K,o=.985*K.outer,top=Math.max(.8,1.5*K.isco),w0=K.orbit(top),n=160,G=gas;
 if(G.fall?.a!==a)for(let sink=.045,go=true;go;){
  const X=[],A=[],B=[];let T=0,W=0,r=top;
  for(let i=0;i<=n;i++){
   const x=-5.2*i/n,q=o+(top-o)*Math.exp(x),c=.5*(q+r),D=Math.max(1e-6,c*c-2*m*c+a*a),t=(((c*c+a*a)**2-a*a*D)*E-2*a*m*c*L)/(c*c*D),f=(2*a*m*c*E+(c*c-2*m*c)*L)/(c*c*D),free=c<K.isco,v=(free?Math.sqrt(2*m/(3*K.isco))*(K.isco/c-1)**1.5/t:0)+sink*D/(c*c),dt=(r-q)/v;
   if(i&&q>K.outer*1.002){T+=dt;W+=((free?f/t:K.orbit(c))-w0)*dt}else if(i)break;r=q;X.push(x);A.push(T);B.push(W);
  }
  if(go=W>16){sink*=W/14;continue}
  const fit=y=>{const M=Array.from({length:6},(_,i)=>[...Array.from({length:6},(_,j)=>X.reduce((p,x)=>p+x**(i+j),0)),X.reduce((p,x,k)=>p+x**i*y[k],0)]);for(let i=0;i<6;i++)for(let j=0;j<6;j++)if(j!==i){const k=M[j][i]/M[i][i];for(let c=i;c<7;c++)M[j][c]-=k*M[i][c]}return M.map((r,i)=>r[6]/r[i])};
  G.fall={a,to:[...fit(A),...fit(B)],X,A,B};
 }
 const t=now/K.clock,part=(x,n)=>x-n*Math.floor(x/n);
 return new Float32Array([...G.fall.to,o,1/(top-o),w0,part(w0*t,2*Math.PI),part(.21*t,1),1/K.clock,0,0]);
}
export const gasJobs=()=>({'gas shell':pageJob(gasShellPaint()),'gas over':pageJob(gasOverPaint),'gas veil':pageJob(gasVeilPaint()),'gas lay':pageJob(gasLayPaint()),'gas rise':pageJob(gasRisePaint),'gas pack':pageJob(gasPackPaint),'gas sum':pageJob(gasSumPaint),'gas tone':pageJob(gasTonePaint),'gas drift':pageJob(gasDriftPaint),'gas raw':pageJob(clothRaw),'gas cast':pageJob(clothCast),'gas even':pageJob(clothEven),'gas cloth':pageJob(clothPack),'gas bend':pageJob(clothBend),'gas glow':pageJob(gasGlowPaint)});
function gasStack(w,h,n,format,levels){
 const dim=gl.TEXTURE_2D_ARRAY,tex=gl.createTexture();gl.bindTexture(dim,tex);gl.texStorage3D(dim,levels,format,w,h,n);
 gl.texParameteri(dim,gl.TEXTURE_MIN_FILTER,levels>1?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(dim,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(dim,gl.TEXTURE_WRAP_S,gl.REPEAT);gl.texParameteri(dim,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 return {tex,dim,w,h,n,levels,out:Array.from({length:n},(_,i)=>Array.from({length:levels},(_,l)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,l,i);return {f,w:Math.max(1,w>>l),h:Math.max(1,h>>l)}}))};
}
export function setupGas(P){
 const G=gas,{w,h}=GAS;G.P=Object.fromEntries(['shell','over','veil','lay','rise','drift','pack','sum','tone','raw','cast','even','cloth','bend','glow'].map(k=>[k,P['gas '+k]]));
 G.sheets=gasStack(w,h,2*GAS.sheets,gl.RGB10_A2,12);if(sharper)gl.texParameterf(gl.TEXTURE_2D_ARRAY,sharper.TEXTURE_MAX_ANISOTROPY_EXT,4);G.lays=gasStack(1024,512,2,gl.getExtension('OES_texture_float_linear')?gl.RGBA32F:gl.RGBA16F,1);G.rises=gasStack(2048,2048,2,gl.R16F,1);G.drifts=gasStack(2048,1024,2,gl.RG32F,1);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D_ARRAY,k,gl.NEAREST);G.turns??=gasBends();G.bent=surface(BENT.w,2*BENT.h,gl.RGBA16F);gl.bindTexture(gl.TEXTURE_2D,G.bent.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,BENT.w,2*BENT.h,gl.RGBA,gl.FLOAT,G.turns);{const flat=(w,h,format)=>{const t=surface(w,h,format,null,true,true);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_NEAREST);return t};
  G.wet=flat(w,h,gl.RGBA16F);G.damp=flat(w/2,h/2,gl.RGBA16F);G.over=flat(w,h,gl.R16F);G.under=flat(w/2,h/2,gl.R16F);G.small=flat(w/4,h/4,gl.RGBA16F);G.bright=[0,1].map(()=>flat(w/4,h/4,gl.RG16F));G.tone=flat(w/8,h/8,gl.RG16F);G.black=flat(1,1,gl.R16F)}
G.glow=gasStack(GLOW.w,GLOW.h,GLOW.tiles,gl.R11F_G11F_B10F,1);
 G.sets=[0,1].map(i=>({i,at:-1e3}));
 gasCloth();
}
// All of it goes when nobody has flown for a while. setupGas makes it again.
export function freeGas(){
 const G=gas;for(const k of ['sheets','lays','rises','drifts','glow','cloth']){gl.deleteTexture(G[k].tex);for(const o of G[k].out.flat())gl.deleteFramebuffer(o.f);G[k]=null}
 for(const t of [G.bent,G.wet,G.damp,G.over,G.under,G.small,...G.bright,G.tone,G.black,G.bend])drop(t);G.sets=[];G.ready=false;G.front=G.mix=0;G.glows=null;
}
// What a painter of the gas gets: the page's maps, and how they are to be read. T: the time it is for. pose: tilt and turn in radians.
const gasSources=()=>({strands,fronts,lut:rays,gas:atlas,whorl:flow,turb:plasma,braids:threadsMap,volume:chart,bounce:lighting,cells,litGas:illuminated,criticalMap:rimMap,macroFlow:deformation,gasBent:gas.bent,gasLays:gas.lays});
const gasHow=(phys,pose,T,look,spot)=>{const G=gas;return {strandGain:[s.fibre],hole:phys.hole,constants:phys.constants,effects:[s.depth,s.deep,2,0],cam:[pose[0],pose[1],0,900],spin:[chartTime,s.glow,s.light],events:[s.delay,s.activity,-1e6,0],counts:[1,1,28,6],gasLand:[G.lo,G.span,0,chartTime-T],gasPane:[0,0,1,1],gasLook:[look,.6,0,0],gasFree:[.2,0,.2,.4],gasSpot:spot,gasHole:[phys.hole[0],phys.hole[1],phys.hole[2],.253*s.delay]}};
const gasRange=phys=>{const lo=Math.log(phys.hole[2]*1.01/1.27);Object.assign(gas,{lo,span:Math.log(6.45/1.27)-lo})};
// The cloth of the threads, cut from the page's disk while a flight is loading: see hole/cloth.glsl.js. Always as the disk leans over the valley at the start.
// Cut under the tilt of the still view one happens to come from it looked like felt from some of them.
function gasCloth(){
 const G=gas,{w:n,at,from,span,sheets,over,time,even}=CLOTH,part=1/(1+over),big=Math.round(n/part),lean=5.2*rad,phys=criticalCurve(skySpin(),lean),steps=[],mips=t=>{gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR)},rows=(to,k,draw)=>{for(let i=0;i<k;i++){const y=Math.floor(to.h*i/k);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,y,to.w,Math.floor(to.h*(i+1)/k)-y);draw();gl.disable(gl.SCISSOR_TEST);gl.flush()}}; // no single draw takes long
 gl.disable(gl.BLEND);gasRange(phys);const depth=s.depth;s.depth=1;try{skyGasSteps({time},phys,steps);for(const x of steps)x[1]()}finally{s.depth=depth}
 const piece=surface(big,big,gl.RGBA16F),raw=surface(big,big,gl.RGBA16F,null,false,true),two=surface(n,n,gl.RGBA16F,null,true,true),how={...gasHow(phys,[lean,0],time,0,[0,99]),gasLook:[0,0,0,0],effects:[1,1,2,0],gasPane:[at,(from-G.lo)/G.span,span/part/(2*PI),span/part/G.span]};
 flatPass(G.P.lay,G.lays.out[0][0],gasSources(),how);gl.bindFramebuffer(gl.FRAMEBUFFER,G.over.f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
 G.cloth=gasStack(n,n,sheets.length,gl.R11F_G11F_B10F,12);gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_WRAP_T,gl.REPEAT);if(sharper)gl.texParameterf(gl.TEXTURE_2D_ARRAY,sharper.TEXTURE_MAX_ANISOTROPY_EXT,8);
 sheets.forEach((j,k)=>{
  const x=j-1;rows(piece,4,()=>flatPass(G.P.shell,piece,{...gasSources(),gasOver:G.over},{...how,gasSheet:[j,j?.005+.0063*x+.00081*x*x:0,1,0]}));
  flatPass(G.P.raw,raw,{src:piece},{});mips(raw);flatPass(G.P.even,piece,{src:raw},{pick:even});flatPass(G.P.cast,two,{src:piece},{pick:[part,j?0:1,0,0]});mips(two);G.cloth.out[k].forEach((to,l)=>flatPass(G.P.cloth,to,{src:two},{pick:[l,0,0,0]}));
 });
 G.bend=surface(512,512,gl.RG16F,null,true);flatPass(G.P.bend,G.bend,{macroFlow:deformation},{pick:[at,from,span/part/(2*PI),span/part],part:[part,0,0,0]});
 for(const x of [piece,raw,two]){gl.deleteTexture(x.tex);gl.deleteFramebuffer(x.f)}
}
// All of one set, as steps small enough for the frames of a flight. T: the time it is for.
// spot: where the eye is then, turns on the map and radius. pose: tilt and turn, in radians, under which the still views would show it.
export function gasSteps(set,T,pose,out,spot=[0,99]){
 const G=gas,phys=criticalCurve(skySpin(),pose[0]);
 const maps=gasSources,vars=()=>gasHow(phys,pose,T,0,spot);
 // One draw in bands from the hole outward. If the page has new maps in between, it begins again: a step gives back what has to be done before the next one.
 // Drawn whole at once instead it took as long as twelve steps, in one picture.
 const bands=(n,draw)=>{let held;const all=Array.from({length:n},(_,k)=>()=>{
  if(k&&chartTime!==held)return all.slice(0,k+1);
  held=chartTime;draw((from,to)=>{const a=Math.floor(to.h*k/n),b=Math.floor(to.h*(k+1)/n);gl.enable(gl.SCISSOR_TEST);gl.scissor(0,a,to.w,b-a);from();gl.disable(gl.SCISSOR_TEST)},k===n-1);
 });out.push(...all)};
 const pack=(from,to,tone=0)=>{skyMips(from);to.forEach((to,l)=>flatPass(G.P.pack,to,{src:from,gasTone:G.tone},{pick:[l,tone,0,0]}))},sheet=i=>G.sheets.out[GAS.sheets*set.i+i];
 gasRange(phys);gl.disable(gl.BLEND);
 out.push(()=>{Object.assign(set,{at:T,spot,hole:[...phys.hole],seed:[37.17,91.43].map(k=>{const x=Math.sin((T+set.i)*k)*43758.5453;return x-Math.floor(x)})});flatPass(G.P.lay,G.lays.out[set.i][0],maps(),vars())});
 out.push(()=>{for(const [p,to] of [[G.P.rise,G.rises],[G.P.drift,G.drifts]])flatPass(p,to.out[set.i][0],{gasLays:G.lays},{...vars(),pick:[set.i,.5,0,0]})}); // carried farther the threads close to rings, one in the other
 // How bright and warm all of it is together, in a small picture of each look. From the disk up, each sheet over the last.
 const low=pose[0]<0?-1:1;
 for(const [i,l] of [[0,1],[1,0]])for(let j=0;j<8;j++)out.push(()=>{
  const x=j-1,to=G.bright[i];flatPass(G.P.shell,G.small,{...maps(),gasOver:G.black},{...gasHow(phys,[low*Math.max(.118,Math.abs(pose[0])),pose[1]],T,l,spot),gasLand:[G.lo,G.span,1,chartTime-T],gasLook:[l,0,0,0],gasSheet:[j,j?.005+.0063*x+.00081*x*x:0,1,set.i]});
  if(j){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.SRC_ALPHA)}flatPass(G.P.sum,to,{src:G.small},{});gl.disable(gl.BLEND);
 });
 out.push(()=>{for(const t of G.bright)skyMips(t);flatPass(G.P.tone,G.tone,{far_:G.bright[0],own_:G.bright[1]},{pick:[.012,.012,.05,40]})});
 // From the top shell down to the disk, on the side of the eye and then on the far side.
 for(const side of [1,-1]){
  const [wet,over]=side>0?[G.wet,G.over]:[G.damp,G.under],all=(j,to,done)=>{
   const x=j-1,into=j?wet:G.wet;
   bands(j?side>0?6:2:12,(cut,last)=>{
    cut(()=>flatPass(G.P.shell,into,{...maps(),gasOver:G.over},{...vars(),gasSheet:[j,j?.005+.0063*x+.00081*x*x:0,side,set.i]}),into);
    if(last&&j){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);flatPass(G.P.over,over,{src:wet},vars());gl.disable(gl.BLEND)}
   });
   out.push(()=>pack(into,to,1));
  };
  out.push(()=>{gl.bindFramebuffer(gl.FRAMEBUFFER,over.f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)});
  if(side>0)for(let j=7;j>=0;j--)all(j,sheet(j));else all(0,sheet(16));
 }
 for(let k=0;k<8;k++){bands(4,cut=>cut(()=>flatPass(G.P.veil,G.wet,maps(),{...vars(),gasSheet:[GAS.first+2*k,0,GAS.top,.5]}),G.wet));out.push(()=>pack(G.wet,sheet(8+k)))}
}
// The flares of a moment, for the picture and for the craft alike: when, azimuth in the frame of the gas, radius, and how much of it is
// to be seen at all. Light that has gone around the hole shows them later.
const gasDie=(x,y)=>{const R=Math.fround,f=v=>R(v-Math.floor(v)),q=R(33.33),p=[f(R(x*R(.1031))),f(R(y*R(.1030))),f(R(x*R(.0973)))],d=R(p[2]*R(p[0]+q)+R(p[1]*R(p[2]+q)+R(p[0]*R(p[1]+q))));return f(R(R(R(p[0]+d)+R(p[1]+d))*R(p[2]+d)))};
function gasFlaring(now=s.time){
 const k=Math.floor((now-2.5)/10),x=kerr.isco-1.1547,R=1.197+mix(.65,.97,smooth(0,.35,x))*x,one=(when,a)=>[when,a,R+.076*Math.sin(5*a),now>when-.9&&now<when+7?s.activity:0];
 return new Float32Array([...one(10*k+3.64+1.76*gasDie(k,39),k?2*PI*gasDie(k,14):-1.88),...one(s.burst,s.azimuth)]);
}
// How a flare heats a place, 0 to about 3. The same rule as in the picture.
export function gasBurning(a,r,h,now=s.time){
 const F=gasFlaring(now),bell=x=>Math.exp(-x*x);let sum=0;
 for(let i=0;i<8;i+=4){
  const age=now-F[i],t=Math.max(0,age),dr=r-F[i+2]+.052*t;if(!(F[i+3]>0)||age<-.53||age>4)continue;
  let x=a-F[i+1]-.091*age-.018*t*t;x-=2*PI*Math.floor(x/(2*PI)+.5);const da=x+dr*(.42+.32*t),dist=Math.hypot(dr,.82*da),front=dist-.33*t+.012*Math.sin(43*x+24*dr),braid=dr+.106*Math.sin(18*da+4.32*t)+.027*Math.cos(46*da-3*t),lift=(.052+.82*(1-Math.exp(-3.3*(t+.14)))*Math.exp(-.47*t))*Math.max(0,1-(da/.137)**2);
  sum+=F[i+3]*smooth(-.53,-.03,age)*Math.exp(-1.41*t)*(1-smooth(2.8,4,age))*(.74*bell(da/(.066+.063*t))*bell(dr/(.098+.038*t))+.045*bell(dist/.3)+.259*(bell(front/(.016+.028*t))+.45*bell((front+.054)/.021))*Math.exp(-2.74*dist)+1.51*bell((Math.abs(h)-lift)/.184)*bell(da/.165)*bell(dr/.078)+.81*(bell(braid/.019)+.53*bell((braid+.042)/.014))*bell(da/.177));
 }
 return sum;
}
// Paint them as an eye sees them. eye: radius, sine of the latitude, azimuth less the turn of the gas, and what a unit of light time is
// on the clock. since: how much light time the march has counted at the eye itself. Gives how the march finds them.
export function gasGlows(now,eye,since){
 const G=gas,F=gasFlaring(now),R=Math.max(F[2],F[6]),how=[Math.log(GLOW.from*R/1.27),1/Math.log(GLOW.to/GLOW.from),1e9,0],s=Math.sqrt(1-eye[1]**2);
 // When the light left a flare that the eye sees now.
 const lag=[0,4].map(i=>{const r=F[i+2],a=F[i+1],d=Math.hypot(eye[0]*s*Math.cos(eye[2])-r*Math.cos(a),eye[0]*s*Math.sin(eye[2])-r*Math.sin(a),eye[0]*eye[1]),both=eye[0]+r;return eye[3]*(since+d+.3849*Math.log((both+d)/Math.max(both-d,.001)))});
 const lit=[0,GLOW.round].map(by=>[0,4].some((o,i)=>{const age=now-F[o]-lag[i]-by*eye[3];return F[o+3]>0&&age>-.9&&age<4.3})),was=G.glows||[false,false];
 if(!lit[0]&&!lit[1])return how;
 const P=G.P.glow,thin=.6*smooth(0,.1116,(G.mix>.5?G.sets[1]:G.sets[0]).hole[0]); for(let k=0;k<GLOW.tiles;k++){const x=(k&7)-1;if(lit[k>>3]||was[k>>3])flatPass(P,G.glow.out[k][0],{},{gasFlares:F,gasGlare:how,eyeThere:eye,pick:[now,(k>>3)*GLOW.round+since,x<0?0:(.005+.0063*x+.00081*x*x)/.074,thin]})}
 G.glows=lit;how[2]=(F[7]>0&&now>F[4]-.5?lag[1]:lag[0])+.5*GLOW.round*eye[3];how[3]=R;return how;
}
export const gasMaps=()=>({gasSheets:gas.sheets,gasLays:gas.lays,gasRises:gas.rises,gasDrift:gas.drifts,gasCloth:gas.cloth,gasBend:gas.bend,gasGlow:gas.glow});
export const gasVars=(now=s.time)=>{const G=gas,[A,B]=G.sets,H=(G.mix>.5?B:A).hole,seed=x=>x.seed||[0,0];return {gasSeeds:[...seed(A),...seed(B)],gasFine:[.005,.0015,0,0],gasKnit:CLOTH.knit,gasWeave:[.75,.7,.6,1],gasSpan:[G.lo,1/G.span,now,G.yaw],gasSets:[now-A.at,now-B.at,G.mix,1/GAS.w],gasPass:[G.front?G.mix:1-G.mix,G.front?1:0,.3,0],gasHole:[H[0],H[1],H[2],1],gasFall:gasPlunge(now),gasGlare:[0,1,1e9,0],gasThinly:[.014,.008,40,3300]}};

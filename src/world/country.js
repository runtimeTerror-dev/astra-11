// The country. Running water made the ranges, valleys and gorges, so once
// at load the GPU lets it run over the whole planet: rock rises, streams gather
// and wear their beds down, slopes that stand too steep fall in. It starts with
// cells of a mile and halves them four times. The planet's map repeats after
// one radian and the country with it, so it has no edge anywhere.
import {mix,wrap} from '../base/maths.js';
import {HOME,NEARBY,RP,VENTS,VOLCANO} from '../base/planet.js';
import {gl,noise,pass,plates,program,surface} from '../page/observatory.js';
import {finerShape,halfShape,kindShape,lowShape,ruleShape,settleShape,TURN,wearShape} from './country.glsl.js';
import {PEAKS} from './shape.js';

export const country={high:null,kind:null,vents:[],low:null,n:512};
// Volcanoes stand near hot faults but clear of the lava, which would cut them
// down: at most one to a square of fifty kilometres.
function placeVents(){
 const n=256,f=gl.createFramebuffer(),px=new Uint8Array(n*n*4);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,plates.tex,4);
 gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,px);gl.deleteFramebuffer(f);
 const out=[{x:VOLCANO[0],z:VOLCANO[1],wide:9000,tall:3400,rim:760,bow:2.,deep:320,lake:true}];let seed=7;const next=()=>(seed=seed*16807%2147483647)/2147483647;
 const map=(i,j,k)=>px[4*((j&n-1)*n+(i&n-1))+k]/255;
 for(let j=0;j<8;j++)for(let i=0;i<8;i++){
  let best=null;for(let t=0;t<60;t++){
   const u=(i+next())/8,v=(j+next())/8,a=Math.floor(u*n),b=Math.floor(v*n),x=(wrap(u-HOME[0]+.5,1)-.5)*RP,z=-(wrap(v-HOME[1]+.5,1)-.5)*RP;
   if(Math.hypot(x,z)<34000)continue;
   let hot=0,warm=0,low=1;for(let q=-6;q<=6;q++)for(let p=-6;p<=6;p++){const d=Math.hypot(p,q),h=map(a+p,b+q,1)**2;if(d<3.2)hot=Math.max(hot,h);if(d<6.5)warm+=h;if(d<2.2)low=Math.min(low,map(a+p,b+q,0)-.494)}
   if(hot>.2||low<.03)continue;const good=warm/20+low+.3*next();if(!best||good>best.good)best={good,x,z}}
  if(!best||next()<.1)continue;
  const steep=next(),wide=mix(9500,5200,steep)*(.8+.4*next());out.push({x:best.x,z:best.z,wide,tall:wide*mix(.2,.42,steep),rim:mix(.12,.055,steep)*wide,bow:mix(1.4,2.2,steep),deep:mix(110,300,next()),lake:next()<.45});
 }
 return country.vents=out.slice(0,VENTS);
}
// Those with a crater that touches a rectangle of samples, as seen from its
// corner. Craters smaller than the samples can carry are left out.
const ventWay=new Float32Array(NEARBY*4),ventCell=new Float32Array(NEARBY*4);
export function ventsNear(x,z,texel,n){
 let many=0;const s=texel*n;
 if(texel<130)for(const v of country.vents){
  const near=(a,b)=>{const d=a-b-s/2;return d-RP*Math.round(d/RP)+s/2},dx=near(v.x,x),dz=near(v.z,z),r=v.wide*1.15;
  if(dx<-r||dz<-r||dx>s+r||dz>s+r||many===NEARBY)continue;
  ventWay.set([dx,dz,v.rim,v.deep],4*many);ventCell.set([Math.floor(wrap(HOME[0]+v.x/RP,1)*TURN),Math.floor(wrap(HOME[1]-v.z/RP,1)*TURN),v.lake?1:0,v.wide],4*many++);
 }
 return {many,way:ventWay,cell:ventCell};
}
// Limits of the land in a square, before the exact ones have come back.
export function countryLimits(x,z,size,o=[0,0]){
 const n=country.n,d=country.low,u=(HOME[0]+x/RP)*n-.5,v=(HOME[1]-z/RP)*n-.5,r=size*.5*n/RP+1.2;
 if(r>9){o[0]=-90;o[1]=country.top+260;return o}
 let lo=1e9,hi=-1e9;
 for(let j=Math.floor(v-r);j<=v+r;j++)for(let i=Math.floor(u-r);i<=u+r;i++){const k=4*(wrap(j,n)*n+wrap(i,n));lo=Math.min(lo,d[k]);hi=Math.max(hi,d[k+1])}
 o[0]=Math.max(-90,Math.min(2*lo-160,0));o[1]=Math.max(20,hi+260);return o;
}
export function makeCountry(o={}){
 const P=country.P??={rule:program(ruleShape),wear:program(wearShape),finer:program(finerShape),settle:program(settleShape),kind:program(kindShape),half:program(halfShape),low:program(lowShape)};
 const near=t=>{gl.bindTexture(gl.TEXTURE_2D,t.tex);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);return t},free=t=>{gl.deleteTexture(t.tex);gl.deleteFramebuffer(t.f)};
 const state=n=>near(surface(n,n,gl.RGBA32F,null,true)),maps={rng:noise,plates};
 // The plan.
 const vents=placeVents(),pack=f=>{const a=new Float32Array(VENTS*4);vents.forEach((v,i)=>a.set(f(v),4*i));return a};
 const rule=surface(1024,1024,gl.RGBA16F,null,true),kind=surface(1024,1024,gl.RGBA8,null,true);
 gl.useProgram(P.rule);gl.uniform4fv(gl.getUniformLocation(P.rule,'vents'),pack(v=>[v.x,v.z,v.wide,v.tall]));gl.uniform4fv(gl.getUniformLocation(P.rule,'craters'),pack(v=>[v.rim,0,0,v.bow]));
 pass(P.rule,rule,maps,{many:[vents.length],which:[0]});pass(P.rule,kind,maps,{which:[1]});
 // The wear.
 let a,b;const steps=o.steps||[[256,400],[512,90],[1024,70],[2048,60],[4096,32]],pace=[o.floors??70,o.uneven??.8,o.follow??.35,0],begin=[0,0,0,1];
 const work=(count,vars)=>{for(let i=0;i<count;i++){pass(P.wear,b,{...maps,was:a,rule},vars);[a,b]=[b,a]}};
 // Without filtered 32-bit textures half floats have to do: a metre at the summits.
 const high=surface(TURN,TURN,gl.getExtension('OES_texture_float_linear')?gl.R32F:gl.R16F,null,true,true),type=surface(TURN/2,TURN/2,gl.RGBA8,null,true,true);
 for(const [n,count] of steps){
  const grid=[n,RP/n,Math.log2(TURN/n),0],last=n===steps.at(-1)[0];
  if(!a){a=state(n);b=state(n);pass(P.wear,a,{...maps,was:b,rule},{grid,corner:[0,0,n-1,0],pace:begin})}
  else if(n<TURN){const c=state(n),d=state(n);pass(P.finer,c,{...maps,was:a,rule},{grid,corner:[0,0,n-1,0],pace});free(a);free(b);a=c;b=d}
  if(n<TURN){work(count,{grid,corner:[0,0,n-1,0],pace});if(last)country.state=a;continue}
  // The finest cells take turns, or they would need half a gigabyte. A step
  // carries news two cells far, so a margin of two cells a step hides the cuts.
  const part=1024,rim=2*count+24,coarse=a;free(b);a=state(part+2*rim);b=state(part+2*rim);
  gl.enable(gl.SCISSOR_TEST);
  for(let y=0;y<TURN;y+=part)for(let x=0;x<TURN;x+=part){
   const corner=[x-rim+TURN,y-rim+TURN,0,0];
   gl.scissor(0,0,part+2*rim,part+2*rim);pass(P.finer,a,{...maps,was:coarse,rule},{grid,corner,pace});work(count,{grid,corner,pace});
   gl.scissor(x,y,part,part);pass(P.settle,high,{...maps,was:a},{grid,corner});
   gl.scissor(x/2,y/2,part/2,part/2);pass(P.kind,type,{...maps,was:a,rule:kind},{grid,corner});
  }
 gl.disable(gl.SCISSOR_TEST);free(coarse);
 }
 if(!country.state){free(a);free(b)}free(rule);free(kind);
 // Coarser copies for samples that lie far apart.
 near(high);const down=gl.createFramebuffer();
 for(let l=1;l<8;l++){
  gl.bindTexture(gl.TEXTURE_2D,high.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_BASE_LEVEL,l-1);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,l-1);
  gl.bindFramebuffer(gl.FRAMEBUFFER,down);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,high.tex,l);pass(P.half,{f:down,w:TURN>>l,h:TURN>>l},{was:high});
 }
 gl.deleteFramebuffer(down);gl.bindTexture(gl.TEXTURE_2D,high.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_BASE_LEVEL,0);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,7);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_NEAREST);
 gl.bindTexture(gl.TEXTURE_2D,type.tex);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
 country.high=high;country.kind=type;
 gl.bindBuffer(gl.UNIFORM_BUFFER,country.peaks??=gl.createBuffer());gl.bufferData(gl.UNIFORM_BUFFER,new Float32Array(PEAKS),gl.STATIC_DRAW);
 const n=country.n,t=surface(n,n,gl.RGBA32F);pass(P.low,t,{was:high});country.low=new Float32Array(n*n*4);gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,country.low);free(t);
 country.top=0;for(let i=1;i<country.low.length;i+=4)country.top=Math.max(country.top,country.low[i]);
}

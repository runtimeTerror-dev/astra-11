// The four squares of waves as the card holds them. gl and the programs come from outside, so the flight, a small page of its own and a
// test all roll the same sea. sea/roll.glsl.js says what is in the pictures.
import {halveText,leanText,moveText,rollText,turnText} from './roll.glsl.js';
import {GRID,LAP,SEA,SQUARES,STORM,seaMixed,seaSeed} from './spectrum.js';

const N=GRID,LAYERS=12,STEPS=Math.log2(N);
// Full screen passes: text of each program by its name.
export const rollTexts={seaRoll:rollText,seaTurn:turnText,seaMove:moveText,seaLean:leanText,seaHalve4:halveText(4),seaHalve8:halveText(8)};
export const FRESH=2.2,LASTS=9; // seconds in which fresh foam and old foam lose two thirds
// The first phases of the two seas and of their mixture, a tenth of a second of work each. Whoever has the time asks for them ahead.
const grown=[];
export function seedsOf(part){return grown[part]??=part===0?seaSeed(SEA):part===1?seaSeed(STORM):seaMixed(seedsOf(0).data,seedsOf(1).data)}

// P: the built programs. at(p,name): where a program keeps a value.
export function newRoll(gl,P,at){
 const own=[],frames=[],stack=gl.TEXTURE_2D_ARRAY;let now=0,seeds=null,known=false,mixed=null,parts=null;
 const texture=(dim,fmt,w,levels,filter,wrap)=>{
  const t=gl.createTexture();own.push(t);gl.bindTexture(dim,t);dim===stack?gl.texStorage3D(dim,levels,fmt,w,w,LAYERS):gl.texStorage2D(dim,levels,fmt,w,w);
  gl.texParameteri(dim,gl.TEXTURE_MIN_FILTER,levels>1?gl.LINEAR_MIPMAP_LINEAR:filter);gl.texParameteri(dim,gl.TEXTURE_MAG_FILTER,filter);gl.texParameteri(dim,gl.TEXTURE_WRAP_S,wrap);gl.texParameteri(dim,gl.TEXTURE_WRAP_T,wrap);return t;
 };
 const target=(w,n,hang)=>{const f=gl.createFramebuffer();frames.push(f);gl.bindFramebuffer(gl.FRAMEBUFFER,f);for(let i=0;i<n;i++)hang(gl.COLOR_ATTACHMENT0+i,i);gl.drawBuffers(Array.from({length:n},(_,i)=>gl.COLOR_ATTACHMENT0+i));return {f,w}};
 const layers=(t,first,n,level)=>target(N>>level,n,(a,i)=>gl.framebufferTextureLayer(gl.FRAMEBUFFER,a,t,level,first+i));
 gl.activeTexture(gl.TEXTURE0);
 const ping=[0,1].map(()=>{const a=texture(gl.TEXTURE_2D,gl.RGBA32F,2*N,1,gl.NEAREST,gl.CLAMP_TO_EDGE),b=texture(gl.TEXTURE_2D,gl.RGBA32F,2*N,1,gl.NEAREST,gl.CLAMP_TO_EDGE);return {a,b,to:target(2*N,2,(q,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,q,gl.TEXTURE_2D,i?b:a,0))}});
 // Two stacks, because foam is made out of the foam of the picture before.
 const sharp=gl.getExtension('EXT_texture_filter_anisotropic'),stacks=[0,1].map(()=>{
  const tex=texture(stack,gl.RGBA16F,N,STEPS+1,gl.LINEAR,gl.REPEAT);if(sharp)gl.texParameterf(stack,sharp.TEXTURE_MAX_ANISOTROPY_EXT,8);
  return {tex,dim:stack,move:layers(tex,0,4,0),lean:layers(tex,4,8,0),mips:Array.from({length:STEPS},(_,i)=>[layers(tex,0,4,i+1),layers(tex,4,8,i+1)])};
 });
 const units=new WeakMap();
 const use=(p,maps)=>{gl.useProgram(p);let set=units.get(p);maps.forEach(([k,dim,t],i)=>{if(!set)gl.uniform1i(at(p,k),i);gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(dim,t)});if(!set)units.set(p,true)};
 const draw=to=>{gl.bindFramebuffer(gl.FRAMEBUFFER,to.f);gl.viewport(0,0,to.w,to.w);gl.drawArrays(gl.TRIANGLES,0,3)};
 const plain=()=>{for(const c of [gl.BLEND,gl.DEPTH_TEST,gl.SCISSOR_TEST,gl.CULL_FACE])gl.disable(c);gl.bindVertexArray(null)};
 const roller={
  // tall: mean height of each square in metres. steep: mean square of its slopes. more: how much higher than a common sea it stands, full:
  // how much higher it does in the worst of the storm.
  has:{tall:new Float32Array(4),steep:new Float32Array(4),more:new Float32Array([1,1,1,1]),full:[1,1]},storm:-1,
  // The waves: their first phases, worked out off the card, for a common sea and for a storm. Both grow out of the same ones, so one
  // passes into the other without a wave losing its place.
  sow(o,key,gale=STORM){
   const r=o?seaSeed(o,key):seedsOf(0),b=o?seaSeed(gale,key):seedsOf(1);seeds??=[0,1].map(()=>texture(gl.TEXTURE_2D,gl.RGBA32F,2*N,1,gl.NEAREST,gl.CLAMP_TO_EDGE));
   [r,b].forEach((x,i)=>{gl.bindTexture(gl.TEXTURE_2D,seeds[i]);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,2*N,2*N,gl.RGBA,gl.FLOAT,x.data)});mixed=o?seaMixed(r.data,b.data):seedsOf(2);parts=r.parts;roller.has.full=mixed(1).high.slice(0,2);roller.storm=-1;roller.blow(0);return r;
  },
  // 0 a common sea, 1 the worst.
  blow(m){if(m===roller.storm)return;roller.storm=m;const q=mixed(m),h=roller.has;for(let l=0;l<4;l++){h.tall[l]=Math.sqrt(parts[l].m0)*q.high[l];h.steep[l]=parts[l].steep*q.steep[l]**2;h.more[l]=l<2?q.high[l]:q.steep[l]}},
  // The sea at a time in seconds, dt after the picture before. mark(name): for whoever wants to time the steps.
  roll(t,dt,mark){
   t=(t%LAP+LAP)%LAP;const T=t/LAP,hi=Math.floor(T*512)/512;let r=0;plain();
   mark?.('roll');use(P.seaRoll,[['seed',gl.TEXTURE_2D,seeds[0]],['gale',gl.TEXTURE_2D,seeds[1]]]);gl.uniform1f(at(P.seaRoll,'storm'),roller.storm);gl.uniform4f(at(P.seaRoll,'side'),...SQUARES);gl.uniform2f(at(P.seaRoll,'lap'),hi,T-hi);draw(ping[0].to);
   mark?.('turn');for(const down of [0,1])for(let n=1;n<N;n*=4){use(P.seaTurn,[['a',gl.TEXTURE_2D,ping[r].a],['b',gl.TEXTURE_2D,ping[r].b]]);gl.uniform4f(at(P.seaTurn,'step_'),n,down,0,0);r=1-r;draw(ping[r].to)}
   const was=stacks[now];now=1-now;const s=stacks[now],e=[['a',gl.TEXTURE_2D,ping[r].a],['b',gl.TEXTURE_2D,ping[r].b]];
   mark?.('lay');use(P.seaMove,e);gl.uniform4fv(at(P.seaMove,'tall'),roller.has.tall);draw(s.move);
   use(P.seaLean,[...e,['was',stack,was.tex]]);gl.uniform4fv(at(P.seaLean,'tall'),roller.has.tall);gl.uniform2f(at(P.seaLean,'fade'),known?Math.exp(-dt/FRESH):0,known?Math.exp(-dt/LASTS):0);draw(s.lean);known=true;
   // Mips by hand: the browser's own call waits for the card. While one level is read and the next written, no other may be seen.
   mark?.('mips');gl.activeTexture(gl.TEXTURE0);gl.bindTexture(stack,s.tex);
   for(let i=0;i<STEPS;i++){
    gl.texParameteri(stack,gl.TEXTURE_BASE_LEVEL,i);gl.texParameteri(stack,gl.TEXTURE_MAX_LEVEL,i);
    use(P.seaHalve4,[['src',stack,s.tex]]);gl.uniform2f(at(P.seaHalve4,'from'),0,0);draw(s.mips[i][0]);
    use(P.seaHalve8,[['src',stack,s.tex]]);gl.uniform2f(at(P.seaHalve8,'from'),4,0);draw(s.mips[i][1]);
   }
   gl.texParameteri(stack,gl.TEXTURE_BASE_LEVEL,0);gl.texParameteri(stack,gl.TEXTURE_MAX_LEVEL,STEPS);mark?.(null);
  },
  // Foam needs a past. After a jump in time the sea rolls through its last seconds once, coarsely.
  recall(t,seconds=12,dt=.1){known=false;for(let s=seconds;s>0;s-=dt)this.roll(t-s,dt)},
  get waves(){return stacks[now]},
  free(){for(const f of frames)gl.deleteFramebuffer(f);for(const t of own)gl.deleteTexture(t);own.length=frames.length=0;seeds=null},
 };
 return roller;
}

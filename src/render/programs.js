// The workshop. Shaders are built side by side on other cores while the
// page stays alive. What needs only a few of them goes ahead in the meantime.
import {gl,head,nextFrame,vs} from '../page/observatory.js';
import {flatHead,flightCommon,flightHead,tileHead} from './shared.glsl.js';

export const parallel=gl.getExtension('KHR_parallel_shader_compile');
// A value that is the same all over a triangle is read from its first corner, as Direct3D has it. From the last one, which is the custom here, it costs a stage of its
// own in every program that has such a value, and the first strip that the program draws has that stage built on the spot: the picture stood still for half a second,
// every time that a cloud of dust, a wash or a trail came into the flight.
{const e=gl.getExtension('WEBGL_provoking_vertex');e?.provokingVertexWEBGL(e.FIRST_VERTEX_CONVENTION_WEBGL)}
export const meshProgram=(vertex,fragment)=>({vertex,fragment});
export const meshJob=(vertex,fragment)=>meshProgram(flightHead+flightCommon+vertex,flightHead+fragment);
// out: what it paints. One picture for whatever is long, see pair.js.
export const flatJob=(body,out='vec4 frag')=>meshProgram(flatHead,flightHead+'in vec2 uv;layout(location=0) out '+out+';\n'+body);
export const flightJob=(body,out)=>flatJob(flightCommon+body,out);
export const pageJob=body=>meshProgram(gl.getShaderSource(vs),head+body); // as the page writes its own
export const TILES=24; // the map of the squares has a place among the textures that no fragment program ever has
// May be drawn on those squares alone that show something of it, see tiles.js. uv is worked out from the pixel and not from the corners: two programs
// that ask on which side of the horizon it lies have to come to the same answer to the last bit, or a pixel there belongs to neither.
export const tiled=j=>({...j,vertex:tileHead,tiled:true,fragment:j.fragment.replace('in vec2 uv;','uniform vec2 pixelOf;vec2 uv;').replace(/void main\(\)\s*\{/,'void main(){uv=gl_FragCoord.xy*pixelOf;')});
// P: what is there. left: what is not yet, count: how many were ordered, sum and done: the same in seconds of work.
export const works={P:{},left:new Map(),count:0,sum:0,done:0};
// Chrome keeps a program that was built in the background for the next visit
// only if Direct3D still has to add something at its first draw, as it does for
// a flat value (without one it is a matter of luck). So the programs that take
// longest to build carry one, and only their vertex shader knows of it: a
// fragment shader that reads it and writes a depth of its own as well runs a
// sixth slower, though either alone is free. A job says heavy:true or false
// itself, else a long one that paints one picture counts as such, and some short
// ones that take their time: tools/test/weigh.mjs says which would need it.
const WEIGHTY=/^(shape|loose|land|water|waterHigh|cloudMarch|rest|vap(Air|Curl|Scout)|resolve|develop|crust\d|craftProbe|craftSkin5|skinLit|squeeze(Colour|Two)|wreck(Scars|Melt)|plateTears|lavaRun|lumps|shoreSurf|sea(Foams|Plumb)|close(Probe|Calm)|map (rule|wear|finer)|sky (air|material|all|join|choice)|plateGather)$/;
const heavy=(k,j)=>j.heavy??(WEIGHTY.test(k)||(j.tiled||j.vertex===flatHead)&&j.fragment.length>15000&&/layout\(location=0\) out (vec4 frag|uvec4 pair);/.test(j.fragment)&&!/layout\(location\s*=\s*1\)\s*out/.test(j.fragment));
export const lasting=j=>({...j,vertex:j.vertex.replace('out vec2 uv;','out vec2 uv;flat out float nil;').replace('void main(){','void main(){nil=0.;')});
// Two programs of one name would paint with each other's shader, and nobody would hear of it.
const texts=new Map;
export function order(jobs,soon){ // soon: the names of those that others wait for
 for(const k in jobs){
  const j=jobs[k],there=works.P[k]||works.left.has(k);
  if(there){if(texts.has(k)&&texts.get(k)!==j.fragment)console.error('Two programs are called '+k);continue}
  const o=heavy(k,j)?lasting(j):{...j};[o.first,o.second]=timeOf(k,j);o.rank=(soon?.test(k)?100:0)+o.first+3*o.second;texts.set(k,j.fragment);works.left.set(k,o);works.count++;works.sum+=o.first+o.second;row=null;
 }
}
// Seconds that Direct3D takes for each of the long ones on a quiet machine (tools/test/weigh.mjs prints this table), and for the second time where a program paints
// several pictures: it is built for the first of them beside the page, and once more on the thread that draws when it meets the others.
const LONG={lava:[6],water:[5.2],closeMarch:[2.3,2.7],heavens:[3.9],land:[3.8],hurtHull:[3.6],closeKeen:[3.2],shape:[2.9],waterOpen:[2.5],'sky material':[2.4],hurtGlass:[2.1],volMarch:[2],'gas shell':[1.8],rest:[1.8],closeShow:[1.8],cloudMarch:[1.7],crust4:[1.5],hull:[1.5],crust5:[1.4],closeFlow:[1.3],plateMove:[.5,.6],plateSheet:[1.1],crust0:[1.1],vapPlume:[.5,.5],plateGather:[.4,.5],'sky path':[.2,.7],plume:[.4,.4],heapLight:[.8],crust6:[.8],'sky choice':[.3,.3],'map rule':[.3,.3]};
const several=/layout\(location\s*=\s*[1-9]\)\s*out/,timeOf=(k,j)=>{const [a,b=0]=LONG[k]||[Math.min(1,j.fragment.length/4e4)];return [a,b||(several.test(j.fragment)&&!LONG[k]?.7*a:0)]};
// What is ordered passes through two hands. The browser builds it on threads of its own, one fewer than the machine has, first come, first
// served, and paints the page with the same ones. When all programs were handed over at once, one small brush of the page stood behind two
// hundred of them in that row, and nothing moved for 14 seconds. So two threads stay free, and the next program goes in when one is done.
const PLACES=Math.max(2,(navigator.hardwareConcurrency||4)-3);
let row=null;
function engage(j){
 const p=j.p=gl.createProgram(),make=(t,x)=>{const o=gl.createShader(t);gl.shaderSource(o,x);gl.compileShader(o);gl.attachShader(p,o);return o};
 j.a=make(gl.VERTEX_SHADER,j.vertex);j.b=make(gl.FRAGMENT_SHADER,j.fragment);gl.linkProgram(p);j.at=performance.now();
}
// First goes what a part of the loading waits for: it does its work while the rest is still being built. Then the longest, and before them
// what has to be built twice: nothing long may be left over at the end. more: seconds for which the thread that draws will be busy. So much
// is handed over on top, or the others would run dry meanwhile.
function feed(more=0){
 let busy=0;for(const j of works.left.values())if(j.p&&!j.made)busy++;
 row??=[...works.left].filter(([,j])=>!j.p).sort(([,a],[,b])=>b.rank-a.rank).map(([k])=>k);
 for(more*=PLACES;row.length&&(busy<PLACES||more>0);){const j=works.left.get(row.shift());if(!j||j.p)continue;engage(j);if(busy++>=PLACES)more-=j.first}
}
// Take in what is finished, and ask here all that is ever asked about it: once a point is being painted every answer would have to wait for
// that, and with it the files that are still to be asked for. Without the extension the first question waits for the answer, so then it is
// one program at a time.
function gather(){
 for(const [k,j] of works.left){
  if(!j.p||j.made||parallel&&!gl.getProgramParameter(j.p,parallel.COMPLETION_STATUS_KHR))continue;
  if(!gl.getProgramParameter(j.p,gl.LINK_STATUS))throw Error(k+': '+(gl.getShaderInfoLog(j.a)||'')+(gl.getShaderInfoLog(j.b)||'')+(gl.getProgramInfoLog(j.p)||''));
  gl.deleteShader(j.a);gl.deleteShader(j.b);j.made=true;j.kinds=[];
  for(const m of j.fragment.matchAll(/layout\(location\s*=\s*\d\)\s*out\s+(?:(?:low|medium|high)p\s+)?(\w+)\s+(\w+)/g)){const l=gl.getFragDataLocation(j.p,m[2]);if(l>=0)j.kinds[l]=m[1]}
  j.maps=[];for(let i=gl.getProgramParameter(j.p,gl.ACTIVE_UNIFORMS);i--;){const a=gl.getActiveUniform(j.p,i);if(SAMPLERS.includes(a.type))for(let e=0;e<a.size;e++)j.maps.push(gl.getUniformLocation(j.p,a.name.replace('[0]','['+e+']')))}
  j.whole=[];for(let i=gl.getProgramParameter(j.p,gl.ACTIVE_ATTRIBUTES);i--;){const a=gl.getActiveAttrib(j.p,i),k=WHOLE.indexOf(a.type),l=k<0?-1:gl.getAttribLocation(j.p,a.name);if(l>=0)j.whole.push([l,k])}
  j.blocks=gl.getProgramParameter(j.p,gl.ACTIVE_UNIFORM_BLOCKS);j.dots=/gl_PointSize/.test(j.vertex);
  if(!parallel)return;
 }
}
// The second hand: every program paints one point. Direct3D builds what paints several pictures a second time then, and the driver does
// its own part of all of them. That goes on beside the other builds, not after them, and nothing is left of it for the flight.
let point=null,trying=false;
function tryOut(){
 if(point){
  if(gl.clientWaitSync(point.sync,0,0)===gl.TIMEOUT_EXPIRED)return;
  gl.deleteSync(point.sync);for(const k of point.of){const j=works.left.get(k);works.P[k]=j.p;works.left.delete(k);works.done+=j.first+j.second;if(j.p.tiled=!!j.tiled){gl.useProgram(j.p);gl.uniform1i(gl.getUniformLocation(j.p,'tileMap'),TILES)}}point=null;
 }
 if(!trying)return feed();
 // One that takes long goes alone, of the small ones a handful goes at once.
 const of=[];let time=0;for(const [k,j] of [...works.left].filter(([,j])=>j.made).sort(([,a],[,b])=>b.second-a.second)){if(of.length&&time+j.second>.2||of.length>11)break;of.push(k);time+=j.second}
 feed(time);if(!of.length)return;
 for(const k of of)paintPoint(works.left.get(k));
 point={of,sync:gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)};gl.flush();
}
let blank=null;
const WHOLE=['INT','INT_VEC2','INT_VEC3','INT_VEC4','UNSIGNED_INT','UNSIGNED_INT_VEC2','UNSIGNED_INT_VEC3','UNSIGNED_INT_VEC4'].map(k=>gl[k]);
const points=new Map,kindOf=k=>/^u/.test(k||'')?gl.RGBA32UI:/^i/.test(k||'')?gl.RGBA32I:gl.RGBA16F;
function paintPoint({p,kinds,maps,whole,blocks,dots}){
 // Where it paints nothing, as one that only leaves its depth, the target must not wait for anything either.
 const n=Math.max(1,kinds.length),name=Array.from({length:n},(_,i)=>kinds[i]?kindOf(kinds[i]):0).join();let f=points.get(name);
 if(f)gl.bindFramebuffer(gl.FRAMEBUFFER,f.f);else{
  points.set(name,f={f:gl.createFramebuffer(),t:Array.from({length:n},(_,i)=>{const x=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,x);gl.texStorage2D(gl.TEXTURE_2D,1,kindOf(kinds[i]),1,1);return x})});
  gl.bindFramebuffer(gl.FRAMEBUFFER,f.f);f.t.forEach((x,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,x,0));gl.drawBuffers(f.t.map((_,i)=>kinds[i]?gl.COLOR_ATTACHMENT0+i:gl.NONE));
 }
 // For this once every sampler gets a unit of its own with nothing in it. A new program has them all at unit 0.
 gl.useProgram(p);maps.forEach((l,u)=>{gl.activeTexture(gl.TEXTURE0+u);for(const d of [gl.TEXTURE_2D,gl.TEXTURE_2D_ARRAY,gl.TEXTURE_3D,gl.TEXTURE_CUBE_MAP])gl.bindTexture(d,null);gl.uniform1i(l,u)});
 // A mesh's whole numbers must meet whole numbers, and a block of uniforms some buffer, or nothing would be drawn.
 gl.bindVertexArray(null);for(const [l,k] of whole)k<4?gl.vertexAttribI4i(l,0,0,0,0):gl.vertexAttribI4ui(l,0,0,0,0);
 if(blocks){if(!blank){gl.bindBuffer(gl.UNIFORM_BUFFER,blank=gl.createBuffer());gl.bufferData(gl.UNIFORM_BUFFER,16384,gl.STATIC_DRAW)}gl.bindBufferBase(gl.UNIFORM_BUFFER,0,blank)}
 gl.viewport(0,0,1,1);for(const c of [gl.DEPTH_TEST,gl.BLEND,gl.CULL_FACE,gl.SCISSOR_TEST])gl.disable(c);
 gl.drawArrays(dots?gl.POINTS:gl.TRIANGLES,0,dots?1:3);for(const l of maps)gl.uniform1i(l,0);for(const [l] of whole)gl.vertexAttrib4f(l,0,0,0,1);
 gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.activeTexture(gl.TEXTURE0);
}
// Goes on by itself until everything that was ordered is there, in a hidden window as well. all: also paint the points. Before the flight
// is asked for only the first hand works, because the second would be seen in the still view.
let wrong=null,going=false;
export function begin(all=false){
 trying||=all;if(going)return;going=true;wrong=null;
 const stop=()=>{going=false;for(const x of points.values()){gl.deleteFramebuffer(x.f);for(const t of x.t)gl.deleteTexture(t)}points.clear();gl.deleteBuffer(blank);blank=null};
 const turn=()=>{
  if(gl.isContextLost()){going=false;points.clear();point=blank=null;return}
  // While a point is being painted no question to the card would be answered.
  try{if(!point)gather();tryOut()}catch(e){wrong=Object.assign(e,{say:'Flight could not start on this graphics card'});stop();return}
  if(!works.left.size){stop();return}
  let done=false;const go=()=>{if(!done){done=true;clearTimeout(late);turn()}},late=setTimeout(go,100);requestAnimationFrame(go);
 };turn();
}
export async function built(names,tick){
 begin(true);
 for(;;){
  if(wrong)throw wrong;if(!names.some(k=>works.left.has(k)))return works.P;
  tick?.();await nextFrame();if(gl.isContextLost())throw Error('context lost');begin(true);
 }
}
// How far all of it is, 0 to 1, in seconds of work: what is in the making counts by the time it has had. pace: seconds here to one of the table.
export function made(){
 const t=performance.now();let x=works.done;for(const j of works.left.values())if(j.made)x+=j.first;else if(j.p)x+=j.first*(1-Math.exp(-(t-j.at)/1000/Math.max(.05,2*j.first)));
 return works.sum?x/works.sum:1;
}
// What the loading waits for: the longest that is still in the making.
export function longest(){let best='',w=-1;for(const [k,j] of works.left){const x=(j.made?0:j.first)+j.second;if(x>w){w=x;best=k}}return best}
export const SAMPLERS=['SAMPLER_2D','SAMPLER_3D','SAMPLER_CUBE','SAMPLER_2D_ARRAY','SAMPLER_2D_SHADOW','INT_SAMPLER_2D','UNSIGNED_INT_SAMPLER_2D','UNSIGNED_INT_SAMPLER_2D_ARRAY'].map(k=>gl[k]);

// One full screen draw of the flight taken home, to look at it, change it and time it on a small page in three seconds a try.
// In a steps file of fly.mjs:   import {take} from './replay.mjs';  await take(f,'volMarch','near',{flip:1})   writes near.json and near.bin into f.out:
// the program's text, all its values, the pictures it reads, where it draws. The last: which draw of that program, by its values. The draw has to be one without buffers of its own (flatPass, pass).
//   node tools/test/replay.mjs <folder> steps.mjs [out]      the page beside them, through turn.mjs short by itself
// steps.mjs: export default async ({ev,shot,out,draws})=>{...}. In the page there are
//   await load('near')                    a draw D: D.text, D.values, D.maps, D.w, D.h
//   build(fragment,vertex)                a program, or it throws what is wrong. await all({a:[fragment,vertex],b:[...]}): several side by side
//   play(D,P,{values,maps,n})             draws it once into D's own targets; returns them: [{tex,f,w,h}...]
//   look(target,{gain,over})              the first picture on the screen, tone mapped; over: [r,g,b] behind it, for premultiplied light and cover
//   await time(D,{a:P,b:Q},{n,...})       milliseconds, the middle of n draws each, taken in turn, so other work on the card hits all alike
//   read(target)                          its numbers
import http from 'node:http';import fs from 'node:fs';import path from 'node:path';import {pathToFileURL,fileURLToPath} from 'node:url';import {spawnSync} from 'node:child_process';import {ROOT} from './shared.mjs';
const RECORD=`async(name,want)=>{
 const T=A.flight.T,gl=A.gl,P=T.F.P[name];if(!P)return 'no program '+name;const own={};let got=null,bad='';const fits=()=>Object.entries(want).every(([k,v])=>{const l=gl.getUniformLocation(P,k);return l&&[gl.getUniform(P,l)].flat().every((x,i)=>Math.abs(x-[v].flat()[i])<1e-4)});
 const keep=()=>{
  const out={name,view:[...gl.getParameter(gl.VIEWPORT)],scissor:gl.isEnabled(gl.SCISSOR_TEST)?[...gl.getParameter(gl.SCISSOR_BOX)]:null,blend:gl.isEnabled(gl.BLEND)?['BLEND_SRC_RGB','BLEND_DST_RGB','BLEND_SRC_ALPHA','BLEND_DST_ALPHA'].map(k=>gl.getParameter(gl[k])):null,values:{},maps:{},targets:[]},parts=[];let at=0;
  const K={[gl.SAMPLER_2D]:'2D',[gl.SAMPLER_3D]:'3D',[gl.SAMPLER_2D_ARRAY]:'2D_ARRAY'},fb=gl.getParameter(gl.FRAMEBUFFER_BINDING),unit=gl.getParameter(gl.ACTIVE_TEXTURE),buffers=[];
  for(let i=0;i<8;i++){const b=gl.getParameter(gl.DRAW_BUFFER0+i);if(b!==gl.NONE)buffers.push(i)}out.targets=buffers.length;
  for(const s of gl.getAttachedShaders(P))out[gl.getShaderParameter(s,gl.SHADER_TYPE)===gl.VERTEX_SHADER?'vertex':'fragment']=gl.getShaderSource(s);
  const f=gl.createFramebuffer(),size=(tex,k)=>{const q=window.__size??={},s=(t,x)=>{const s=gl.createShader(t);gl.shaderSource(s,'#version 300 es\\nprecision highp float;precision highp int;'+x);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s};
   if(!q[k]){const S={'2D':'sampler2D','3D':'highp sampler3D','2D_ARRAY':'highp sampler2DArray'}[k],p=gl.createProgram();gl.attachShader(p,s(gl.VERTEX_SHADER,'void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}'));
    gl.attachShader(p,s(gl.FRAGMENT_SHADER,'uniform '+S+' m;uniform ivec4 at;out vec4 o;void main(){if(at.z>0){ivec3 s='+(k==='2D'?'ivec3(textureSize(m,at.x),1)':'textureSize(m,at.x)')+';o=vec4(s,0);return;}o=texelFetch(m,'+(k==='2D'?'ivec2(gl_FragCoord.xy)':'ivec3(gl_FragCoord.xy,at.y)')+',at.x);}'));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));q[k]={p,m:gl.getUniformLocation(p,'m'),at:gl.getUniformLocation(p,'at')}}return q[k]};
  const plain=()=>{for(const c of [gl.BLEND,gl.SCISSOR_TEST,gl.DEPTH_TEST,gl.CULL_FACE])gl.disable(c)};
  const units=[];for(let i=0;i<16;i++){gl.activeTexture(gl.TEXTURE0+i);units.push([gl.getParameter(gl.TEXTURE_BINDING_2D),gl.getParameter(gl.TEXTURE_BINDING_3D),gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY)])}
  const list=[];for(let i=gl.getProgramParameter(P,gl.ACTIVE_UNIFORMS);i--;){
   const a=gl.getActiveUniform(P,i),n=a.name.replace('[0]','');if(K[a.type]){list.push([n,K[a.type],gl.getUniform(P,gl.getUniformLocation(P,a.name))]);continue}
   const v=[];for(let j=0;j<a.size;j++){const x=gl.getUniform(P,gl.getUniformLocation(P,a.size>1?n+'['+j+']':a.name));typeof x==='number'||typeof x==='boolean'?v.push(+x):v.push(...x)}out.values[n]={type:a.type,size:a.size,v};
  }
  const on={blend:gl.isEnabled(gl.BLEND),scissor:gl.isEnabled(gl.SCISSOR_TEST),depth:gl.isEnabled(gl.DEPTH_TEST),cull:gl.isEnabled(gl.CULL_FACE)};plain();
  gl.activeTexture(gl.TEXTURE15);const old15=units[15],samp=(k,tex)=>{for(const q of ['2D','3D','2D_ARRAY'])gl.bindTexture(gl['TEXTURE_'+q],q===k?tex:null)};
  for(const [n,k,u] of list){
   const tex=units[u][['2D','3D','2D_ARRAY'].indexOf(k)];if(!tex){out.maps[n]=null;continue}
   const q=size(tex,k),dim=gl['TEXTURE_'+k];samp(k,tex);const par=x=>gl.getTexParameter(dim,gl[x]),base=par('TEXTURE_BASE_LEVEL'),top=par('TEXTURE_MAX_LEVEL'),fil=[par('TEXTURE_MIN_FILTER'),par('TEXTURE_MAG_FILTER')],wrap=[par('TEXTURE_WRAP_S'),par('TEXTURE_WRAP_T'),k==='3D'?par('TEXTURE_WRAP_R'):0],levels=par('TEXTURE_IMMUTABLE_LEVELS')||1;
   gl.useProgram(q.p);gl.uniform1i(q.m,15);const small=gl.createTexture();gl.activeTexture(gl.TEXTURE14);gl.bindTexture(gl.TEXTURE_2D,small);
   const one=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,one);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,1,1);gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,one,0);
   const ask=l=>{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.viewport(0,0,1,1);gl.uniform4i(q.at,l,0,1,0);gl.drawArrays(gl.TRIANGLES,0,3);const o=new Float32Array(4);gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,o);return [o[0],o[1],Math.max(1,o[2])]};
   gl.activeTexture(gl.TEXTURE15);const min=fil[0];gl.texParameteri(dim,gl.TEXTURE_MIN_FILTER,min>=gl.NEAREST_MIPMAP_NEAREST?gl.NEAREST_MIPMAP_NEAREST:gl.NEAREST);gl.texParameteri(dim,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
   const s=ask(0),lev=min>=gl.NEAREST_MIPMAP_NEAREST?levels:1,m=out.maps[n]={dim:k,w:s[0],h:s[1],d:s[2],levels:lev,fil,wrap,at:[]};
   // What kind of numbers it holds.
   const g=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,g);k==='2D'?gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,dim,tex,0):gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,0,0);
   let bits=[8,8,8,8],kind='u8';if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE){const a=x=>gl.getFramebufferAttachmentParameter(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl[x]);bits=['RED','GREEN','BLUE','ALPHA'].map(x=>a('FRAMEBUFFER_ATTACHMENT_'+x+'_SIZE'));kind=a('FRAMEBUFFER_ATTACHMENT_COMPONENT_TYPE')===gl.FLOAT?bits[0]>16?'f32':'f16':'u8'}else if(gl.getError()!==0||n==='depth'){kind='f32';bits=[32,0,0,0]}
   gl.deleteFramebuffer(g);while(gl.getError());const ch=bits.filter(b=>b>0).length;m.kind=kind;m.ch=ch;
   for(let l=0;l<lev;l++){const [w,h,d]=l?ask(l):s,big=gl.createTexture();gl.activeTexture(gl.TEXTURE14);gl.bindTexture(gl.TEXTURE_2D,big);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,w,h);const e=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,e);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,big,0);gl.viewport(0,0,w,h);
    const all=kind==='u8'?new Uint8Array(w*h*d*ch):new Float32Array(w*h*d*ch),o=new Float32Array(w*h*4);
    for(let z=0;z<d;z++){gl.uniform4i(q.at,l,z,0,0);gl.drawArrays(gl.TRIANGLES,0,3);gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,o);const b=z*w*h*ch;for(let i=0;i<w*h;i++)for(let c=0;c<ch;c++)all[b+i*ch+c]=kind==='u8'?Math.round(255*o[4*i+c]):o[4*i+c]}
    m.at.push({w,h,d,at,n:all.length});parts.push(new Uint8Array(all.buffer));at+=Math.ceil(all.byteLength/4)*4;if(all.byteLength%4)parts.push(new Uint8Array(4-all.byteLength%4));
    gl.deleteTexture(big);gl.deleteFramebuffer(e)}
   gl.activeTexture(gl.TEXTURE15);gl.bindTexture(dim,tex);gl.texParameteri(dim,gl.TEXTURE_MIN_FILTER,fil[0]);gl.texParameteri(dim,gl.TEXTURE_MAG_FILTER,fil[1]);gl.deleteTexture(one);gl.deleteTexture(small);
  }
  units.forEach((u,i)=>{gl.activeTexture(gl.TEXTURE0+i);['2D','3D','2D_ARRAY'].forEach((k,j)=>gl.bindTexture(gl['TEXTURE_'+k],u[j]))});gl.activeTexture(unit);gl.deleteFramebuffer(f);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.viewport(...out.view);gl.useProgram(P);for(const [k,c] of [['blend',gl.BLEND],['scissor',gl.SCISSOR_TEST],['depth',gl.DEPTH_TEST],['cull',gl.CULL_FACE]])if(on[k])gl.enable(c);
  const a=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let o=0;for(const p of parts){a.set(p,o);o+=p.length}out.bytes=a.length;got=[out,a];
 };
 const draw=gl.drawArrays.bind(gl);gl.drawArrays=(...a)=>{if(!got&&!bad&&gl.getParameter(gl.CURRENT_PROGRAM)===P&&fits()){delete gl.drawArrays;try{keep()}catch(e){bad=String(e.stack||e)}}draw(...a)};
 const f0=T.F.frame;for(let i=0;i<400&&!got&&!bad&&T.F.frame<f0+6;i++){await new Promise(r=>requestAnimationFrame(r))}delete gl.drawArrays;
 if(!got)return bad||'it is not drawn here';window.__kept=got[1];return JSON.stringify(got[0])}`;
// The numbers come over a small server of its own: what the page says to the tests is for words, not for a hundred megabytes.
const fetched=(f,file)=>new Promise((ok,no)=>{
 const srv=http.createServer((q,r)=>{const w=fs.createWriteStream(file);q.pipe(w);w.on('finish',()=>{r.writeHead(200,{'access-control-allow-origin':'*'});r.end();srv.close();ok()})});
 srv.listen(0,'127.0.0.1',()=>f.ev(`fetch('http://127.0.0.1:${srv.address().port}/',{method:'POST',mode:'no-cors',headers:{'content-type':'text/plain'},body:new Blob([__kept])}).then(()=>1,e=>String(e))`).then(r=>{if(r!==1){srv.close();no(Error('replay: '+r))}},no));
});
export async function take(f,name,label=name,want={}){
 const t0=Date.now(),r=await f.ev('('+RECORD+')('+JSON.stringify(name)+','+JSON.stringify(want)+')');if(r[0]!=='{')throw Error('replay: '+r);const d=JSON.parse(r);await fetched(f,path.join(f.out,label+'.bin'));
 await f.ev('void(window.__kept=null)');fs.writeFileSync(path.join(f.out,label+'.json'),JSON.stringify(d));console.log('  taken '+label+' in '+((Date.now()-t0)/1000).toFixed(1)+' s: '+Object.keys(d.values).length+' values, '+Object.entries(d.maps).map(([k,m])=>m?k+' '+m.w+'x'+m.h+(m.d>1?'x'+m.d:'')+' '+m.kind+m.ch:k+' none').join(', ')+', '+(d.bytes/1e6).toFixed(0)+' MB');
}
const PAGE=`<!DOCTYPE html><meta charset="utf-8"><title>replay</title><style>body{margin:0;background:#000}canvas{display:block}</style><canvas id="c"></canvas><script>
const gl=document.getElementById('c').getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'}),far=gl.getExtension('KHR_parallel_shader_compile'),clock=gl.getExtension('EXT_disjoint_timer_query_webgl2');for(const e of ['EXT_color_buffer_float','OES_texture_float_linear','EXT_float_blend'])gl.getExtension(e);
const FULL='#version 300 es\\nvoid main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}',HEAD='#version 300 es\\nprecision highp float;precision highp int;precision highp sampler3D;precision highp sampler2DArray;\\n',where=new WeakMap;
// Several at once are built side by side: await all({name:[fragment,vertex]}).
function begin(fragment,vertex=FULL){const p=gl.createProgram(),s=[[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]].map(([k,t])=>{const s=gl.createShader(k);gl.shaderSource(s,t);gl.compileShader(s);gl.attachShader(p,s);return s});gl.linkProgram(p);return {p,s,fragment}}
function finish({p,s,fragment}){
 if(!gl.getProgramParameter(p,gl.LINK_STATUS)){const why=s.map(x=>gl.getShaderInfoLog(x)).join('')+gl.getProgramInfoLog(p),lines=fragment.split('\\n');throw Error(why.slice(0,1500)+[...why.matchAll(/0:(\\d+):/g)].slice(0,4).map(m=>'\\n'+m[1]+': '+(lines[m[1]-1]||'').slice(0,300)).join(''))}where.set(p,{});return p}
const build=(f,v)=>finish(begin(f,v));
async function all(list){const w=Object.entries(list).map(([k,a])=>[k,begin(...a)]),o={};for(const [k,j] of w){while(far&&!gl.getProgramParameter(j.p,far.COMPLETION_STATUS_KHR))await new Promise(r=>setTimeout(r,8));o[k]=finish(j)}return o}
const at=(p,k)=>{const l=where.get(p);return k in l?l[k]:l[k]=gl.getUniformLocation(p,k)};
const FORM={u8:[gl.R8,gl.RG8,gl.RGB8,gl.RGBA8],f16:[gl.R16F,gl.RG16F,gl.RGBA16F,gl.RGBA16F],f32:[gl.R32F,gl.RG32F,gl.RGBA32F,gl.RGBA32F]},FMT=[gl.RED,gl.RG,gl.RGB,gl.RGBA];
function target(w,h,n=1,form=gl.RGBA16F){const f=gl.createFramebuffer(),out=[];gl.bindFramebuffer(gl.FRAMEBUFFER,f);for(let i=0;i<n;i++){const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE15);gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,form,w,h);for(const q of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,q,gl.NEAREST);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,tex,0);out.push({tex,dim:gl.TEXTURE_2D,w,h,f,i})}gl.drawBuffers(out.map((_,i)=>gl.COLOR_ATTACHMENT0+i));return out}
const drawn={};
async function load(label){
 if(drawn[label])return drawn[label];const [D,b]=await Promise.all([fetch(label+'.json').then(r=>r.json()),fetch(label+'.bin').then(r=>r.arrayBuffer())]);D.text=D.fragment;
 for(const n in D.maps){const m=D.maps[n];if(!m)continue;const dim=gl['TEXTURE_'+m.dim],tex=gl.createTexture(),form=FORM[m.kind][m.ch-1],type=m.kind==='u8'?gl.UNSIGNED_BYTE:gl.FLOAT;gl.activeTexture(gl.TEXTURE15);gl.bindTexture(dim,tex);gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  m.dim==='2D'?gl.texStorage2D(dim,m.levels,form,m.w,m.h):gl.texStorage3D(dim,m.levels,form,m.w,m.h,m.d);
  m.at.forEach((l,i)=>{let a=m.kind==='u8'?new Uint8Array(b,l.at,l.n):new Float32Array(b,l.at,l.n),ch=m.ch;if(ch===3&&m.kind!=='u8'){const q=new Float32Array(l.n/3*4);for(let i=0;i<l.n/3;i++){q[4*i]=a[3*i];q[4*i+1]=a[3*i+1];q[4*i+2]=a[3*i+2];q[4*i+3]=1}a=q;ch=4}
   m.dim==='2D'?gl.texSubImage2D(dim,i,0,0,l.w,l.h,FMT[ch-1],type,a):gl.texSubImage3D(dim,i,0,0,0,l.w,l.h,l.d,FMT[ch-1],type,a)});
  gl.texParameteri(dim,gl.TEXTURE_MIN_FILTER,m.fil[0]);gl.texParameteri(dim,gl.TEXTURE_MAG_FILTER,m.fil[1]);gl.texParameteri(dim,gl.TEXTURE_WRAP_S,m.wrap[0]);gl.texParameteri(dim,gl.TEXTURE_WRAP_T,m.wrap[1]);if(m.wrap[2])gl.texParameteri(dim,gl.TEXTURE_WRAP_R,m.wrap[2]);m.tex=tex;m.gl=dim}
 [, ,D.w,D.h]=D.view;D.out=target(D.w,D.h,Math.max(1,D.targets));return drawn[label]=D}
const SET={[gl.FLOAT]:'1fv',[gl.FLOAT_VEC2]:'2fv',[gl.FLOAT_VEC3]:'3fv',[gl.FLOAT_VEC4]:'4fv',[gl.INT]:'1iv',[gl.BOOL]:'1iv',[gl.INT_VEC2]:'2iv',[gl.INT_VEC3]:'3iv',[gl.INT_VEC4]:'4iv',[gl.FLOAT_MAT3]:'Matrix3fv',[gl.FLOAT_MAT4]:'Matrix4fv',[gl.FLOAT_MAT2]:'Matrix2fv'};
function set(P,D,{values={},maps={}}={}){
 gl.useProgram(P);for(const n in D.values){if(n in values)continue;const l=at(P,n);if(!l)continue;const q=D.values[n],k=SET[q.type];k[0]==='M'?gl['uniform'+k](l,false,q.v):gl['uniform'+k](l,q.v)}
 for(const n in values){const l=at(P,n);if(!l)continue;const v=values[n],q=D.values[n],k=q?SET[q.type]:v.length===16?'Matrix4fv':v.length===9?'Matrix3fv':v.length%4===0?'4fv':v.length+'fv';k[0]==='M'?gl['uniform'+k](l,false,v):gl['uniform'+k](l,v)}
 let u=0;for(const n of new Set([...Object.keys(D.maps),...Object.keys(maps)])){const l=at(P,n),m=maps[n]||D.maps[n];if(!l||!m)continue;gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(m.gl||m.dim,m.tex);gl.uniform1i(l,u++)}}
function play(D,P,more={}){
 set(P,D,more);const out=more.into||D.out;gl.bindFramebuffer(gl.FRAMEBUFFER,out[0].f);gl.viewport(0,0,D.w,D.h);gl.disable(gl.SCISSOR_TEST);if(!more.keep){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}
 if(D.scissor){gl.enable(gl.SCISSOR_TEST);gl.scissor(...D.scissor)}if(more.add){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE)}else gl.disable(gl.BLEND);gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.BLEND);return out}
let show=null;
function look(t,{gain=1,over=[0,0,0],w=t.w,h=t.h,crop=null,scale=1}={}){
 show??=build(HEAD+'uniform sampler2D m;uniform vec4 a,b,c;out vec4 o;void main(){vec2 p=b.xy+vec2(gl_FragCoord.x,gl_FragCoord.y)/b.z;vec4 v=texelFetch(m,ivec2(p),0)*c.x;vec3 x=(v.rgb+(1.-v.a)*a.rgb)*a.w;x=x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);o=vec4(pow(clamp(x,0.,1.),vec3(1./2.2)),1.);}');
 const c=gl.canvas,[x0,y0,x1,y1]=crop||[0,0,w,h];c.width=(x1-x0)*scale;c.height=(y1-y0)*scale;gl.useProgram(show);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t.tex);gl.uniform1i(at(show,'m'),0);gl.uniform4f(at(show,'a'),...over,gain);gl.uniform4f(at(show,'b'),x0,y0,scale,0);gl.uniform4f(at(show,'c'),t.part||1,0,0,0);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,c.width,c.height);gl.drawArrays(gl.TRIANGLES,0,3)}
const read=t=>{gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.readBuffer(gl.COLOR_ATTACHMENT0+(t.i||0));const o=new Float32Array(4*t.w*t.h);gl.readPixels(0,0,t.w,t.h,gl.RGBA,gl.FLOAT,o);gl.readBuffer(gl.COLOR_ATTACHMENT0);return o};
async function time(D,list,{n=24,...more}={}){
 const q=Object.fromEntries(Object.keys(list).map(k=>[k,[]])),run=k=>typeof list[k]==='function'?list[k]():play(D,list[k],more);for(const k in list)run(k);gl.finish();
 for(let i=0;i<n;i++){for(const k in list){const x=gl.createQuery();gl.beginQuery(clock.TIME_ELAPSED_EXT,x);run(k);gl.endQuery(clock.TIME_ELAPSED_EXT);q[k].push(x)}gl.flush();if(i%4===3)await new Promise(r=>setTimeout(r,10))}
 const out={};for(const k in q){const ms=[];for(const x of q[k]){for(let i=0;i<400&&!gl.getQueryParameter(x,gl.QUERY_RESULT_AVAILABLE);i++)await new Promise(r=>setTimeout(r,5));ms.push(gl.getQueryParameter(x,gl.QUERY_RESULT)/1e6);gl.deleteQuery(x)}ms.sort((a,b)=>a-b);out[k]=[+ms[ms.length>>1].toFixed(2),+ms[Math.floor(ms.length*.15)].toFixed(2)]}return out}
window.ready=true;
</script>`;
if(process.argv[1]&&path.basename(process.argv[1])==='replay.mjs'){
 const [folder,steps,out]=process.argv.slice(2),page=path.join(path.resolve(folder),'replay.html');fs.writeFileSync(page,PAGE);
 const r=spawnSync(process.execPath,[path.join(ROOT,'tools/test/turn.mjs'),'short','40',process.execPath,path.join(ROOT,'tools/test/small.mjs'),page,path.resolve(steps),path.resolve(out||folder)],{stdio:'inherit'});process.exit(r.status??1);
}

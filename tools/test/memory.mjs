// Does the flight leave anything behind? In and out again, each time with a craft in pieces, and counted after each: textures, buffers and
// render buffers with their megabytes, programs, framebuffers, arrays, queries, and the script's memory after its rubbish is gone.
//   node tools/test/turn.mjs 150 node tools/test/memory.mjs [times, ten without] [Double Boosts in the first flight, none without]
import {open,takeoff} from './browser.mjs';
const times=+(process.argv[2]||10),boosts=+(process.argv[3]||0);
const COUNT=`(()=>{const P=WebGL2RenderingContext.prototype,N=window.N={tex:new Map,buf:new Map,ren:new Map,n:{Program:0,Framebuffer:0,VertexArray:0,Query:0,Sampler:0}},V=ArrayBuffer.isView;
 const size={R8:1,RG8:2,RGBA8:4,RGBA16F:8,RGBA32F:16,R16F:2,RG16F:4,R32F:4,RG32F:8,R11F_G11F_B10F:4,SRGB8_ALPHA8:4,RGB10_A2:4,RGBA8UI:4,RGBA16UI:8,RGBA32UI:16,RGBA:4,RGB:3,RED:1,RG:2,DEPTH_COMPONENT24:4,DEPTH_COMPONENT32F:4,DEPTH24_STENCIL8:4,DEPTH_COMPONENT16:2},by=new Map([[0x8E8D,[1,'BC7 sRGB']],[0x8E8C,[1,'BC7']],[0x8DBD,[1,'BC5']]]);
 for(const k in size)by.set(P[k],[size[k],k]);const f=x=>by.get(x)||[4,'? '+x],at={[P.TEXTURE_2D]:P.TEXTURE_BINDING_2D,[P.TEXTURE_3D]:P.TEXTURE_BINDING_3D,[P.TEXTURE_2D_ARRAY]:P.TEXTURE_BINDING_2D_ARRAY,[P.TEXTURE_CUBE_MAP]:P.TEXTURE_BINDING_CUBE_MAP};
 const wrap=(k,after)=>{const o=P[k];P[k]=function(...a){const r=o.apply(this,a);after(this,a,r);return r}},before=(k,first)=>{const o=P[k];P[k]=function(...a){first(this,a);return o.apply(this,a)}};
 const put=(g,t,b,what,more)=>{const x=g.getParameter(at[t]||at[P.TEXTURE_CUBE_MAP]),o=N.tex.get(x);if(o&&more)o.b+=b;else N.tex.set(x,{b,what})};
 const levels=(n,w,h,d,deep)=>{let b=0;for(let i=0;i<n;i++){b+=w*h*d;w=Math.max(1,w>>1);h=Math.max(1,h>>1);if(deep)d=Math.max(1,d>>1)}return b};
 wrap('texStorage2D',(g,[t,n,i,w,h])=>{const [s,k]=f(i);put(g,t,levels(n,w,h,t===P.TEXTURE_CUBE_MAP?6:1)*s,k+' '+w+'x'+h+(n>1?' mips':''))});
 wrap('texStorage3D',(g,[t,n,i,w,h,d])=>{const [s,k]=f(i);put(g,t,levels(n,w,h,d,t===P.TEXTURE_3D)*s,k+' '+w+'x'+h+'x'+d+(n>1?' mips':''))});
 wrap('texImage2D',(g,a)=>{const [s,k]=f(a[2]);let w=a[3],h=a[4];if(a.length<8){w=a[5].width||0;h=a[5].height||0}put(g,a[0],w*h*s,k+' '+w+'x'+h,a[1]>0||a[0]!==P.TEXTURE_2D&&a[0]!==P.TEXTURE_CUBE_MAP_POSITIVE_X)});
 wrap('texImage3D',(g,a)=>{const [s,k]=f(a[2]);put(g,a[0],a[3]*a[4]*a[5]*s,k+' '+a[3]+'x'+a[4]+'x'+a[5],a[1]>0)});
 wrap('generateMipmap',(g,[t])=>{const o=N.tex.get(g.getParameter(at[t]));if(o&&!/mips/.test(o.what)){o.b*=4/3;o.what+=' mips'}});
 const dead=new WeakSet;before('deleteTexture',(g,[x])=>{N.tex.delete(x);if(x)dead.add(x)});before('bindTexture',(g,[,x])=>{if(x&&dead.has(x))console.error('a texture that is gone is bound: '+new Error().stack.split('\\n').slice(2,7).join(' < '))});
 wrap('bufferData',(g,a)=>{const t=a[0]===P.ELEMENT_ARRAY_BUFFER?P.ELEMENT_ARRAY_BUFFER_BINDING:a[0]===P.UNIFORM_BUFFER?P.UNIFORM_BUFFER_BINDING:a[0]===P.PIXEL_PACK_BUFFER?P.PIXEL_PACK_BUFFER_BINDING:a[0]===P.PIXEL_UNPACK_BUFFER?P.PIXEL_UNPACK_BUFFER_BINDING:a[0]===P.COPY_WRITE_BUFFER?P.COPY_WRITE_BUFFER_BINDING:P.ARRAY_BUFFER_BINDING,d=a[1];N.buf.set(g.getParameter(t),{b:typeof d==='number'?d:V(d)&&a[4]?a[4]*d.BYTES_PER_ELEMENT:d?.byteLength||0,what:'buffer'})});
 before('deleteBuffer',(g,[x])=>N.buf.delete(x));
 wrap('renderbufferStorage',(g,a)=>{const [s,k]=f(a[1]);N.ren.set(g.getParameter(P.RENDERBUFFER_BINDING),{b:a[2]*a[3]*s,what:k+' '+a[2]+'x'+a[3]})});before('deleteRenderbuffer',(g,[x])=>N.ren.delete(x));
 for(const k in N.n){wrap('create'+k,()=>N.n[k]++);before('delete'+k,(g,[x])=>{if(x)N.n[k]--})}
 N.say=()=>{const all=m=>{let b=0;for(const o of m.values())b+=o.b;return [m.size,+(b/1048576).toFixed(2)]};return {textures:all(N.tex),buffers:all(N.buf),render:all(N.ren),...N.n,script:+(performance.memory.usedJSHeapSize/1048576).toFixed(1)}};
 N.list=()=>{const l=new Map;for(const o of [...N.tex.values(),...N.buf.values(),...N.ren.values()]){const k=o.what==='buffer'?'buffer of '+o.b:o.what,e=l.get(k)||[0,0];e[0]++;e[1]+=o.b;l.set(k,e)}return l};
})()`;
const HARM=`(()=>{const T=A.flight.T;T.hurt.parts.forEach((p,i)=>{const r=(i*.61803)%1;if(r<.35&&/plate|cowl|door|flap/.test(T.craftKit.pieces[i].kind))p.on=false;else p.heat=900})})()`;
const c=await open({w:1280,h:800,early:COUNT}),bad=[],look=async()=>{for(let i=0;i<2;i++)await c.send('HeapProfiler.collectGarbage');return c.ev('N.say()')},line=(k,v)=>console.log(k.padEnd(15),Object.entries(v).map(([a,b])=>a+' '+(Array.isArray(b)?b[0]+' ('+b[1]+' MB)':b)).join(', '));
try{
 line('still',await look());let last;const seen=[];
 for(let i=1;i<=times;i++){
  if(i===1){if(!await takeoff(c)){bad.push('no flight');break}}else{await c.ev('void A.flight.enter()');for(let k=0;k<200&&await c.ev('A.flight.state')!=='fly';k++)await c.sleep(100)}
  if(await c.ev('A.flight.state')!=='fly'){bad.push('entry '+i+' did not fly');break}
  if(i===1&&boosts){
   // The second press as a hand gives it, .7 s of fire, let go, and again as soon as it has ended.
   const press=`(async()=>{const T=A.flight.T,K=T.input.keys,w=ms=>new Promise(r=>setTimeout(r,ms));K.add('KeyW');for(let i=0;i<${Math.ceil(boosts/5)};i++){T.craft.energy=100;if(T.craft.burst)T.craft.burst.locked=false;K.add('ShiftLeft');await w(70);K.delete('ShiftLeft');await w(90);K.add('ShiftLeft');await w(700);if(T.craft.over>.2)window.__twice=(window.__twice||0)+1;K.delete('ShiftLeft');await w(500);if(T.craft.p[1]>3e4)T.restart(null,0,T.places[0])}K.clear()})()`;
   await c.sleep(6000);const a=[];for(let k=0;k<5;k++){await c.ev(press);await c.sleep(1500);a.push(await look());line('boosts '+await c.ev('window.__twice||0'),a.at(-1))}
   for(const k in a[0])for(let i=0;i<[].concat(a[0][k]).length;i++){const p=[].concat(a[1][k])[i],q=[].concat(a[4][k])[i];if(q>p+(k==='script'?3:i?.02*p+1:k==='buffers'||k==='Query'?4:k==='textures'||k==='Framebuffer'?6:0))bad.push('Double Boosts: '+k+(i?' (MB)':'')+' grew from '+p+' to '+q)}
  }
  await c.sleep(i===1?9000:900);await c.ev(HARM);await c.sleep(700);if(i===1||i===times){line('flying '+i,await look());if(process.env.LIST)console.log(await c.ev("[...N.list()].filter(([k])=>/^buffer/.test(k)).sort((a,b)=>b[1][1]-a[1][1]).slice(0,14).map(([k,e])=>k+' x'+e[0]).join(', ')"))}
  await c.ev('void A.flight.exit()');await c.sleep(900);last=await look();line('left '+i,last);seen.push(last);if(i===2)await c.ev('void(window.was=N.list())')
 }
 // Pools breathe a little: a few buffers more or less from one time to the next are no loss. What counts is whether the last three times
 // hold more than the second to the fourth did at most. The script may keep 60 KB each time, notes of what has been shown.
 if(seen.length>6){
  const early=seen.slice(1,4),late=seen.slice(-3);
  for(const k in last){const of=(l,i,f)=>f(...l.map(x=>[].concat(x[k])[i]));for(let i=0;i<[].concat(last[k]).length;i++){const a=of(early,i,Math.max),b=of(late,i,Math.min);if(b>a+(k==='script'?.06*times:i?.02*a:k==='buffers'||k==='Query'?2:0))bad.push(k+(i?' (MB)':'')+' grew from '+a+' to '+b)}}
  const more=await c.ev("[...N.list()].filter(([k,e])=>e[0]>(was.get(k)?.[0]||0)).map(([k,e])=>k+': '+(was.get(k)?.[0]||0)+' became '+e[0])");if(bad.length)console.log(more.slice(0,20).join('\\n'));
 }
 const e=await c.ev('A.gl.getError()');if(e)bad.push('gl error '+e);
 const l=c.logs.filter(l=>/^(EXC|error|log:)/.test(l)&&!/AudioContext|pointer lock|favicon/i.test(l));if(l.length)bad.push(l.join(' | ').slice(0,900));
}catch(e){bad.push(String(e).slice(0,900))}
console.log(bad.length?'NOT right:\n'+bad.join('\n'):'nothing is left behind');await c.close();process.exit(bad.length?1:0);

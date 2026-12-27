// What a test build puts on the page: window.A, and A.flight.T with every name of every module.
export function gather(names){
 const T={},put=(k,d)=>{if(!(k in T))Object.defineProperty(T,k,{get:d.get,set:d.set||(()=>{throw TypeError(k+' is a constant')}),configurable:true})},mods=Object.values(names).sort((a,b)=>a.late-b.late);
 // Where two have the same name, T.of['hole/abyss.js'] tells them apart.
 for(const m of mods){
  for(const [out,name] of m.given){const d=Object.getOwnPropertyDescriptor(m.own,name);if(d)put(out,d)}
  for(const [k,d] of Object.entries(Object.getOwnPropertyDescriptors(m.own)))put(k,d)}
 Object.defineProperty(T,'of',{value:Object.fromEntries(Object.entries(names).map(([f,m])=>[f,m.own]))});return T;
}
export function hook(names){
 const T=gather(names),{gl,s,F,land,craft}=T;
 Object.assign(T,{
  diskVec:v=>T.inDisk(v,craft.p[0],craft.p[2]),heardNow:()=>T.heard,setGas:f=>{T.gasHere=f},gasField:T.gas,
  info:()=>({state:T.state,paused:T.paused,rate:T.rate,scale:T.scale,w:T.full.w,h:T.full.h,iw:F.iw,ih:F.ih,time:s.time,gateAt:T.gateAt,raceTime:T.raceTime,course:T.course}),
  // Heights and lava of a square of land, as the generator makes them.
  mapOf(x0,z0,cell,n){
   const t=T.surface(n,n,gl.RGBA32F),s2=T.surface(n,n,gl.RGBA8),f=gl.createFramebuffer(),h=new Float32Array(4*n*n),m=new Uint8Array(4*n*n);
   gl.bindFramebuffer(gl.FRAMEBUFFER,f);[t,s2].forEach((q,i)=>gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,q.tex,0));gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
   T.runLand(land.shape,{f,w:n,h:n},{residue:land.residue},x0,z0,cell,n);
   gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.readPixels(0,0,n,n,gl.RGBA,gl.FLOAT,h);gl.bindFramebuffer(gl.FRAMEBUFFER,s2.f);gl.readPixels(0,0,n,n,gl.RGBA,gl.UNSIGNED_BYTE,m);
   return {h:Float32Array.from({length:n*n},(_,i)=>h[4*i]),melt:Float32Array.from({length:n*n},(_,i)=>m[4*i]/255)}}});
 T.flight.T=T;
 globalThis.A={s,gl,T,flight:T.flight,preset:(...a)=>T.preset(...a),get list(){return T.list},get scale(){return T.scale}};
}

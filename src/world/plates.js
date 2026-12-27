// Runs the plates of world/plates.glsl.js on the card: their lives, the maps of who is near, and the relief around the lens.
// It imports nothing of the page, so a small page of its own can run exactly this. kit: {gl, P: programs by the names of plateParts,
// give(program,maps,vars)}, give as in render/draw.js.
import {apartMarks,BUBS,CRUST,crustField,gatherMarks,GRID,halveSheet,jumpMarks,LATTICE,markFragment,markVertex,movePlates,packPlates,ROWS,seenFragment,seenVertex,SHEET,sheetPlates,SIDE,tearShape,WINDOWS,youngFragment,youngVertex} from './plates.glsl.js';

// flow: text with vec2 runAt(vec2 p), vec2 homeOf(vec2 p) and float wetAt(vec2 p,vec2 v), see movePlates and crustField. Fragments come without a head,
// {vertex} says it is no full screen pass.
export const plateParts=flow=>({
 plateTears:{fragment:tearShape,plain:true},plateCrust:{fragment:crustField(flow),plain:true},plateMove:{fragment:movePlates(flow)},platePack:{fragment:packPlates},plateMark:{vertex:markVertex,fragment:markFragment},
 plateJump:{fragment:jumpMarks},plateYoung:{vertex:youngVertex,fragment:youngFragment},plateGather:{fragment:gatherMarks},plateApart:{fragment:apartMarks},plateSeen:{vertex:seenVertex,fragment:seenFragment},plateSheet:{fragment:sheetPlates},
 plateHalf:{fragment:halveSheet,plain:true}});

export function makePlates({gl,P,give}){
 const near=gl.NEAREST,line=gl.LINEAR,all=[];
 const make=(w,h,fmt,{layers=0,levels=1,min=near,mag=near,wrap=gl.CLAMP_TO_EDGE}={})=>{
  const dim=layers?gl.TEXTURE_2D_ARRAY:gl.TEXTURE_2D,tex=gl.createTexture();gl.bindTexture(dim,tex);
  layers?gl.texStorage3D(dim,levels,fmt,w,h,layers):gl.texStorage2D(dim,levels,fmt,w,h);
  for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,min],[gl.TEXTURE_MAG_FILTER,mag],[gl.TEXTURE_WRAP_S,wrap],[gl.TEXTURE_WRAP_T,wrap]])gl.texParameteri(dim,k,v);
  all.push(tex);return {tex,dim,w,h};
 };
 const frames=[],into=(list,layer=0,level=0)=>{
  const f=gl.createFramebuffer();frames.push(f);gl.bindFramebuffer(gl.FRAMEBUFFER,f);
  list.forEach((t,i)=>t.dim===gl.TEXTURE_2D_ARRAY?gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,t.tex,level,layer+i):gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+i,gl.TEXTURE_2D,t.tex,level));
  gl.drawBuffers(list.map((_,i)=>gl.COLOR_ATTACHMENT0+i));return {f,w:list[0].w>>level,h:list[0].h>>level};
 };
 const TALL=ROWS[0]+ROWS[1],MAPS=WINDOWS.length,state=[0,1].map(()=>{const t=[0,1,2,3].map(()=>make(SIDE,TALL,gl.RGBA32F));return {t,to:into(t)}});
 const list=make(SIDE,2*TALL,gl.RGBA32UI),packed=into([list]);
 const marks=[0,1].map(()=>{const t=make(GRID,GRID,gl.RGBA16UI);return {t,to:into([t])}});
 const nearest=make(GRID,GRID,gl.RGBA16UI,{layers:2*MAPS}),gathered=WINDOWS.map((_,m)=>into([nearest,nearest],2*m)),pair=make(GRID,GRID,gl.RGBA32UI),paired=into([pair]);
 const young=make(GRID,GRID,gl.R16UI),youth=into([young]),deep=gl.createRenderbuffer();
 gl.bindRenderbuffer(gl.RENDERBUFFER,deep);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,GRID,GRID);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,deep);
 const seen=make(SIDE,TALL,gl.RG8),witness=into([seen]);
 const bare=[0,1].map(()=>{const t=make(CRUST[0],CRUST[0],gl.RGBA32F,{min:line,mag:line,wrap:gl.REPEAT});return {t,to:into([t])}}),crustAt=[0,0];
 const tears=make(1024,1024,gl.RGBA16F,{levels:11,min:gl.LINEAR_MIPMAP_LINEAR,mag:line,wrap:gl.REPEAT}),torn=into([tears]);
 const [N,LEVELS,FINE]=SHEET,steps=Math.log2(N)-1; // mips down to 4 texels
 const relief=make(N,N,gl.RGBA16F,{layers:LEVELS,levels:steps,min:gl.LINEAR_MIPMAP_LINEAR,mag:line,wrap:gl.REPEAT}),sheets=Array.from({length:LEVELS},(_,l)=>Array.from({length:steps},(_,i)=>into([relief],l,i)));
 const pool=new Float32Array(4*MAPS),sheetAt=new Float32Array(4*LEVELS),sheetLag=new Float32Array(4*LEVELS);
 const none=new Uint32Array(4),one_=new Float32Array([1]),LEAPS=[[16,8,4,2,1],[8,4,2,1],[8,4,2,1]],TURNS=[0,1,0,2];
 let now=0,turn=0,origin=null,fresh=-1,frame=0,old=0;const blast=[0,0,0,0],blown=[1,0,0,0];
 const draw=(p,to,maps,vars)=>{give(p,maps,vars);gl.bindFramebuffer(gl.FRAMEBUFFER,to.f);gl.viewport(0,0,to.w,to.h);gl.drawArrays(gl.TRIANGLES,0,3)};
 const plain=()=>{for(const c of [gl.BLEND,gl.DEPTH_TEST,gl.SCISSOR_TEST,gl.CULL_FACE])gl.disable(c);gl.bindVertexArray(null)};
 // blast: x, z from and x, z to on the chart; blown: see crustField.
 const out={nearest,list,tears,relief,pool,sheetAt,seat:[0,0],origin:[0,0],first:0,every:4,blast:[0,0,0,0],blown:[1,0],timed:(name,f)=>f(), // every: frames from one flood to the next
  life:{bub:new Float32Array(4*BUBS),bubHow:new Float32Array(4*BUBS),bubs:[0],sunk:new Float32Array(8),crest:[.5]},laid:null}; // what stirs in the skin; laid(origin): called when the places of a step are known
 const table=()=>({plateTable:list,nearest,tears,crust:bare[old].t});
 plain();draw(P.plateTears,torn,{},{});gl.bindTexture(gl.TEXTURE_2D,tears.tex);gl.generateMipmap(gl.TEXTURE_2D);{const x=gl.getExtension('EXT_texture_filter_anisotropic');if(x)gl.texParameterf(gl.TEXTURE_2D,x.TEXTURE_MAX_ANISOTROPY_EXT,4)}
 // One step of dt seconds. eye: chart metres. more: maps and values the flow needs.
 function live(eye,dt,first,more,clock=0){
  const o=[0,2].map(i=>LATTICE*Math.round(eye[i]/LATTICE)),by=origin?[o[0]-origin[0],o[1]-origin[1]]:[0,0];origin=o;out.origin=o;out.seat=[eye[0]-o[0],eye[2]-o[1]];out.laid?.(o);
  if(by[0]||by[1])for(let m=0;m<MAPS;m++){pool[4*m]-=by[0];pool[4*m+1]-=by[1]}
  const was=state[now].t,m=[6*Math.round(out.seat[0]/6),6*Math.round(out.seat[1]/6)],e=more(out),middle=[m[0],m[1],first?1:0,0];
  for(let i=0;i<2;i++)crustAt[i]=(o[i]%CRUST[1]+CRUST[1])%CRUST[1];
  for(let i=0;i<4;i++)blast[i]=out.blast[i]-o[i&1];blown[0]=out.blown[0];blown[1]=out.blown[1];
  draw(P.plateCrust,bare[1-old].to,{was:bare[old].t,tears,...e.maps},{...e.vars,seat:out.seat,origin:o,crustAt,middle,blast,blown,beat:[dt,first?1:0,clock,0]});old=1-old;
  draw(P.plateMove,state[1-now].to,{s0:was[0],s1:was[1],s2:was[2],s3:was[3],seen,...table(),...e.maps},{...e.vars,sunk:out.life.sunk,seat:out.seat,origin:o,pool,beat:[dt,++turn%65536,by[0],by[1]],middle,fresh:[fresh]});fresh=-1;
  now=1-now;const s=state[now].t;draw(P.platePack,packed,{s0:s[0],s1:s[1],s2:s[2],s3:s[3],crust:bare[old].t},{crustAt});
 }
 function flood(m){
  const s=state[now].t,[wide,k]=WINDOWS[m],texel=wide/GRID,plates=SIDE*ROWS[k],beat=[0,turn,0,0];for(let i=0;i<2;i++)pool[4*m+i]=texel*Math.round(out.seat[i]/texel)-wide/2;pool[4*m+2]=1/texel;pool[4*m+3]=texel;let i=0;
  out.timed('jump',()=>{
   gl.bindFramebuffer(gl.FRAMEBUFFER,marks[0].to.f);gl.viewport(0,0,GRID,GRID);gl.clearBufferuiv(gl.COLOR,0,none);
   give(P.plateMark,{s0:s[0],s3:s[3]},{pool,which:[m]});gl.drawArrays(gl.POINTS,0,plates);
   for(const leap of LEAPS[m]){draw(P.plateJump,marks[1-i].to,{marks:marks[i].t},{which:[m],leap:[leap],pool});i=1-i}
  });
  out.timed('young',()=>{
   gl.bindFramebuffer(gl.FRAMEBUFFER,youth.f);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.depthFunc(gl.LESS);gl.clearBufferuiv(gl.COLOR,0,none);gl.clearBufferfv(gl.DEPTH,0,one_);
   give(P.plateYoung,{s0:s[0],s1:s[1],s2:s[2],s3:s[3]},{pool,which:[m]});gl.drawArrays(gl.POINTS,0,plates);gl.disable(gl.DEPTH_TEST);fresh=m;
  });
  out.timed('gather',()=>{draw(P.plateGather,paired,{marks:marks[i].t,young,plateTable:list},{which:[m],pool});draw(P.plateApart,gathered[m],{pair},{})});
  out.timed('seen',()=>{
   gl.enable(gl.SCISSOR_TEST);gl.scissor(0,k*ROWS[0],SIDE,ROWS[k]);gl.bindFramebuffer(gl.FRAMEBUFFER,witness.f);gl.viewport(0,0,SIDE,TALL);gl.colorMask(m!==1,m===1,false,false);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
   give(P.plateSeen,{nearest,plateTable:list},{which:[m],beat});gl.drawArrays(gl.POINTS,0,GRID*GRID/4);gl.disable(gl.SCISSOR_TEST);gl.colorMask(true,true,true,true);
  });
 }
 // The relief: squares around the lens, each twice as wide as the last, wrapped so that a texel keeps its place while the lens moves.
 function sheet(l,clock){
  const texel=FINE*2**l,c=[0,1].map(i=>Math.round(out.seat[i]/texel)-N/2),k=gl.TEXTURE_2D_ARRAY,only=(a,b)=>{gl.texParameteri(k,gl.TEXTURE_BASE_LEVEL,a);gl.texParameteri(k,gl.TEXTURE_MAX_LEVEL,b)};
  sheetAt.set([c[0]*texel,c[1]*texel,1/(texel*N),texel],4*l);sheetLag.fill(0,4*l,4*l+4);
  out.timed('sheet',()=>draw(P.plateSheet,sheets[l][0],table(),{pool,crustAt,eye:[0,0,0,clock],from:sheetAt.subarray(4*l,4*l+4),...out.life}));
  out.timed('mips',()=>{for(let i=1;i<steps;i++){give(P.plateHalf,{src:relief},{pick:[l]});only(i-1,i-1);draw_(sheets[l][i])}only(0,1000)});
 }
 const draw_=to=>{gl.bindFramebuffer(gl.FRAMEBUFFER,to.f);gl.viewport(0,0,to.w,to.h);gl.drawArrays(gl.TRIANGLES,0,3)};
 // Also while nothing moves, and the lens is somewhere else by now.
 out.vars=eye=>{if(eye&&origin)out.seat=[eye[0]-origin[0],eye[2]-origin[1]];return {pool,crustAt,sheetAt,sheetLag,seat:out.seat,...out.life}};out.maps=()=>({...table(),relief});
 // Lays them anew, and lets them live for a while before anybody looks.
 out.begin=(eye,clock,more,seconds=60)=>{plain();live(eye,0,true,more,clock);for(let m=MAPS;m--;)flood(m);out.ahead(eye,clock,more,seconds)};
 // On by so many seconds at once.
 out.ahead=(eye,clock,more,seconds)=>{plain();live(eye,0,false,more,clock);for(let m=MAPS;m--;)flood(m);for(let t=0,i=0;t<seconds;t+=.4,i++){live(eye,.4,false,more,clock);flood(i%MAPS)}for(let m=MAPS;m--;)flood(m);out.look(clock,0,true)};
 // high: metres from the lens down to the lava. flow: how fast the lava runs under it. far: none is so near that its relief shows.
 out.step=(eye,dt,clock,more,high=0,flow=null,far=false)=>{
  plain();out.timed('move',()=>live(eye,dt,false,more,clock));if(flow)for(let l=0;l<LEVELS;l++){sheetLag[4*l]+=flow[0]*dt;sheetLag[4*l+1]+=flow[1]*dt}
  frame++;if(frame%out.every===0)flood(TURNS[(frame/out.every)&3]);
  // Then only the widest square is drawn, now and then, for what it says about the light.
  if(far){out.idle=true;if(!(frame&7))sheet(LEVELS-1,clock)}else{out.look(clock,high,out.idle);out.idle=false}
 };
 // The finest square that is of any use from that height is drawn in every other frame, in between one of the others, the wide ones seldom. What it shows
 // goes on with the stream all the while.
 out.look=(clock,high,whole)=>{
  const first=Math.max(0,Math.min(LEVELS-1,Math.floor(Math.log2(Math.max(high,.1)*.9/(N*FINE*.5)))));out.first=first;let l=first,n=frame;while(!(n&1)&&l<LEVELS-1){n>>=1;l++}
  if(whole)for(let i=0;i<LEVELS;i++)sheet(i,clock);else sheet(l,clock);
 };
 out.flood=flood;
 out.free=()=>{gl.deleteRenderbuffer(deep);for(const t of all)gl.deleteTexture(t);for(const f of frames)gl.deleteFramebuffer(f)};
 return out;
}

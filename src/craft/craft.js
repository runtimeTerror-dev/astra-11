// The craft as a thing to draw: read from its file once, then moved and lit in every frame.
import {along,cross3,dot3,ease,len3,mix,smooth,unit} from '../base/maths.js';
import {asJson,letGo,load} from '../base/assets.js';
import {add} from '../base/systems.js';
import {gl,nextFrame,noise,PI,rad,surface} from '../page/observatory.js';
import {craftHurt} from './broken.js';
import {flareFragment,flareVertex,heatFragment,heatVertex} from './flame.glsl.js';
import {glassFragment,hullFragment} from './hull.glsl.js';
import {craftInk} from './ink.js';
import {ADRIFT,back,COLUMNS,model,now,place,point,pose,poseAt,read,table,unpacked} from './model.js';
import {behindEdge,craftCommon,craftPose,depthFragment,depthVertex,earlyFragment,flatVertex,hullVertex,openPack,openSum,skinBake,skinSlope,skyProbe,thinVertex} from './skin.glsl.js';
import {dress,sheetFiles,sheetJobs,unpackSheets} from './sheets.js';
import {hurt,shape} from './state.js';
import {streams} from './streams.js';
import {drive} from '../fly/drive.js';
import {craft,view} from '../fly/state.js';
import {horizonFar} from '../hole/abyss.js';
import {closeLightShape} from '../hole/close.glsl.js';
import {close,closeMaps,closeNear} from '../hole/close.js';
import {abyss} from '../hole/state.js';
import {air,at as placeOf,drop,feed,mipmap,mipmapNow,vertexArray} from '../render/draw.js';
import {meshProgram} from '../render/programs.js';
import {F} from '../render/targets.js';
import {holeF} from '../sky/turn.js';
import {askFor} from '../world/ground.js';

const PACK='craft/fighter.pack',TELL='craft/fighter.json';
// Stands in for the light round the craft near the hole until the tracer brings its own: the disk below, dark
// above, and its bright side.
const closeStand=`
vec3 closeLight(vec3 d,float width){
 float e=.10+width,low=smoothstep(e,-e,d.y+.05),side=exp(-pow(atan(d.x,d.z)/(1.1+width),2.));
 return low*(vec3(1.05,.52,.20)*(.55+1.5*side)*(1.+.8*smoothstep(-.5,-.02,d.y)))+vec3(2.6,1.7,1.0)*side*exp(-pow((d.y-.02)/(.07+width),2.))*(.10/(.10+width))+vec3(.004,.005,.008);
}`;
const SHARE=.8,     // of the light from its brightest side, for the lamp
 NONE=new Float32Array([1,0,0,0,1,0,0,0,1]),
 BLUR=[[.012,4,5,14],[.03,4.4,8,12],[.06,5,12,10],[.13,6,16,8],[.28,6.6,24,6],[.60,7,32,5],[2,6.6,56,1.6]]; // for each level of the sky in its skin, and for matt paint: radius, lod, samples, ceiling
const texture=(fmt,w,h,type,data,kind=gl.RGBA)=>{const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,fmt,w,h,0,kind,type,data);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return {tex}};
const lampMap=size=>{const m=surface(size,size,gl.RG16F,null,false,true);m.deep=texture(gl.DEPTH_COMPONENT24,size,size,gl.UNSIGNED_INT,null,gl.DEPTH_COMPONENT);gl.bindFramebuffer(gl.FRAMEBUFFER,m.f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,m.deep.tex,0);gl.bindTexture(gl.TEXTURE_2D,m.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);return m};
// The model is taken apart in a thread of its own as soon as it is there, while the shaders are still being built.
let work=null;
const begin=()=>work??=Promise.all([load(PACK),load(TELL)]).then(([p,j])=>{const M=read(asJson(j));return unpacked(p,M.J,M.cols)}).catch(e=>{work=null;letGo(PACK);throw e});

export const craftKit={
 // pieces: as the file has them. posed: where they are and what they face at this moment, the wings may have taken them along.
 pieces:[],get posed(){return model.posed},back:(i,v)=>back(model.pieces[i].col,v),
 jobs(){return {
  hull:meshProgram(hullVertex,hullFragment),craftGlass:meshProgram(hullVertex,glassFragment),craftFlare:meshProgram(flareVertex,flareFragment),craftHeat:meshProgram(heatVertex,heatFragment),
  craftEarly:meshProgram(thinVertex,earlyFragment),craftDepth:meshProgram(depthVertex,depthFragment),craftProbe:meshProgram(flatVertex,skyProbe.replace('//:close',()=>typeof closeLightShape==='string'?closeLightShape:closeStand)),
  craftOpen:meshProgram(flatVertex,openSum),craftPack:meshProgram(flatVertex,openPack),craftSlope:meshProgram(flatVertex,skinSlope),
  ...craftHurt.jobs({behindEdge,craftCommon,craftPose,hullFragment,glassFragment}),...sheetJobs(),
  ...Object.fromEntries([0,1,2,3,4,5].map(i=>['craftSkin'+i,meshProgram(flatVertex,skinBake.replace('\n',`\n#define LAYER ${i}\n`))]))};},
 fill(p,target,inputs,vars){feed(p,inputs,vars);gl.bindFramebuffer(gl.FRAMEBUFFER,target.f);gl.viewport(0,0,target.w,target.h);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3)},
 // Puts the model on the card. In steps, so that the page stays alive while it does.
 async build(P,made){
  this.P=P;this.pieces=model.pieces;this.made=made;
  shape.crest=made.crest||shape.hood[shape.hood.length>>1];
  shape.foot=Math.max(0,...made.screens.map(s=>s?Math.atan2(shape.seat[1]-s.low[0],s.low[1]-shape.seat[2]):0));
  const vao=this.vao=gl.createVertexArray(),buffer=async(data,target=gl.ARRAY_BUFFER)=>{const b=gl.createBuffer();gl.bindVertexArray(target===gl.ARRAY_BUFFER?null:vao);gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);gl.bindVertexArray(null);await nextFrame();return b};
  const spots=texture(gl.RGBA32UI,512,made.rows,gl.UNSIGNED_INT,new Uint32Array(made.place),gl.RGBA_INTEGER),places=await buffer(made.place),looks=await buffer(made.look),torn=await buffer(made.torn);await buffer(made.index,gl.ELEMENT_ARRAY_BUFFER);
  const attr=(b,loc,size,type,norm,stride,at)=>{gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(loc);if(norm===null)gl.vertexAttribIPointer(loc,size,type,stride,at);else gl.vertexAttribPointer(loc,size,type,norm,stride,at)};
  // Where depth alone is wanted, the craft has corners of its own, and for its shadow coarser ones.
  const lean=list=>{const v=gl.createVertexArray();gl.bindVertexArray(v);attr(places,0,4,gl.SHORT,true,16,0);attr(places,3,4,gl.UNSIGNED_BYTE,null,16,12);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,list,gl.STATIC_DRAW);return v};
  this.thin=lean(made.thin);this.dark=lean(made.dark);this.darkCount=made.dark.length;
  gl.bindVertexArray(vao);attr(places,0,4,gl.SHORT,true,16,0);attr(places,1,2,gl.SHORT,true,16,8);attr(places,3,4,gl.UNSIGNED_BYTE,null,16,12);attr(looks,2,2,gl.SHORT,null,8,0);attr(looks,10,2,gl.UNSIGNED_SHORT,true,8,4);
  attr(torn,5,4,gl.UNSIGNED_SHORT,null,20,0);attr(torn,6,4,gl.UNSIGNED_SHORT,null,20,8);attr(torn,7,4,gl.UNSIGNED_BYTE,true,20,16);gl.bindVertexArray(null);
  this.joints=texture(gl.RGBA32F,COLUMNS,2,gl.FLOAT,model.pose);this.way=texture(gl.RGBA32F,3,COLUMNS+ADRIFT,gl.FLOAT,null);craftHurt.build(this,made);
  // The displays: art, and which one shows what. The middle one has the horizon, left of it are the engines, right of it the way.
  {const art=craftInk(),W=art.canvas.width,H=art.canvas.height,of=k=>{const [x,y,w,h]=art.at[k];return [x/W,(y+h)/H,w/W,-h/H]},tex=gl.createTexture();
   gl.bindTexture(gl.TEXTURE_2D,tex);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,art.canvas);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
   for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);this.inks={tex};mipmap(this.inks,8);
   const s=made.screens,row=[0,1,2].filter(i=>s[i]).sort((a,b)=>s[a].at[0]-s[b].at[0]),dials=[0,0,0,3],mid=row.length===2?0:row.length>>1;row.forEach((i,k)=>dials[i]=k===mid?0:k<mid?1:2);
   this.fixed={inkAt:['SCREEN0','SCREEN1','SCREEN2','WARN','DIGITS'].flatMap(of),dials,sheets:[0],paints:Float32Array.from({length:256},(_,i)=>{const l=model.J.looks?.[i>>2];return l?i%4<3?l[i%4]:l[4]?-l[3]:l[3]:0}),...this.room(s[row[mid]],made.cabin)}}
  this.blank=(()=>{const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);gl.texImage3D(gl.TEXTURE_2D_ARRAY,0,gl.RGBA8,1,1,2,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(8).fill(128));gl.texParameteri(gl.TEXTURE_2D_ARRAY,gl.TEXTURE_MIN_FILTER,gl.NEAREST);return {tex,dim:gl.TEXTURE_2D_ARRAY}})();
  await this.look(spots,made);gl.deleteTexture(spots.tex);
  this.lamp=lampMap(2048);
  // Outline from above, for the ambient shadow on the ground and for the instruments.
  this.plan=surface(256,256,gl.RGBA8,null,false,true);const r=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,256,256);gl.bindFramebuffer(gl.FRAMEBUFFER,this.plan.f);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,r);
  this.above={craftAxes:NONE,craftLamp:new Float32Array([1,0,0,0,0,1,0,1,0]),craftBox:[shape.plan[0],shape.mid[1],shape.plan[1],shape.plan[2]]};this.cast(this.above,this.plan);mipmap(this.plan);this.survey();
  await nextFrame();
  // Detail maps.
  const S=1024;
  {const high=surface(S,S,gl.RGBA32F),tex=gl.createTexture(),f=gl.createFramebuffer(),L=11;
   // Full floats that ask for smooth filtering count as missing where that is not supported.
   for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]){gl.bindTexture(gl.TEXTURE_2D,high.tex);gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST)}
   gl.bindTexture(gl.TEXTURE_2D_ARRAY,tex);gl.texStorage3D(gl.TEXTURE_2D_ARRAY,L,gl.RGBA8,S,S,5);
   [[0,18],[1,26],[2,14],[3,20],[4,30]].forEach(([k,s])=>{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,0,k);this.fill(P['craftSkin'+k],high,{noise},{});this.fill(P.craftSlope,{f,w:S,h:S},{high},{steep:[s]})});drop(high);
   gl.deleteFramebuffer(f);this.skins={tex,dim:gl.TEXTURE_2D_ARRAY};mipmap(this.skins,8)}
  this.wear=surface(2048,2048,gl.RGBA8,null,true,true);this.fill(P.craftSkin5,this.wear,{noise},{});mipmap(this.wear,8);
  // Panorama, one framebuffer per level.
  this.sky=surface(256,128,gl.RGBA16F,null,true,true);gl.bindTexture(gl.TEXTURE_2D,this.sky.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAX_LEVEL,5);
  this.steps=Array.from({length:6},(_,i)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,this.sky.tex,i);return {f,w:256>>i,h:128>>i}});
  this.soft=surface(32,16,gl.RGBA16F,null,true);gl.bindTexture(gl.TEXTURE_2D,this.soft.tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  {const o=this.hot;o.buffer=gl.createBuffer();o.array=vertexArray([{buffer:o.buffer,data:o.data,usage:gl.DYNAMIC_DRAW,attrs:[[0,4,12,0,1],[1,4,12,4,1],[2,4,12,8,1]]}])}
  // How far in front the air is met, for each column of the table of joints.
  this.edges=made.edges;this.ahead=texture(gl.R32F,made.front.strips,256,gl.FLOAT,made.front.z,gl.RED);this.fixed.aheadWide=[made.front.wide];
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);craftHurt.rehearse(this);this.made=null;
 },
 // Which piece lies uppermost and which lowest where one looks at it from above, its wings open. The instruments draw it from that
 // and leave out what is gone.
 survey(){
  const n=512,t=surface(n,n),r=gl.createRenderbuffer(),joints=texture(gl.RGBA32F,COLUMNS,2,gl.FLOAT,poseAt(0)),S=this.made.parts,p=this.P.craftDepth,mark=placeOf(p,'mark');
  gl.bindRenderbuffer(gl.RENDERBUFFER,r);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,n,n);gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,r);
  gl.viewport(0,0,n,n);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
  for(const up of [1,-1]){
   feed(p,{joints},{...this.above,craftLamp:[1,0,0,0,0,1,0,up,0]});gl.bindVertexArray(this.thin);gl.colorMask(up>0,false,up<0,false);gl.clear(gl.DEPTH_BUFFER_BIT);
   for(let k=0;k<S.q.length;k++)if(S.q[k]!==4){gl.uniform1f(mark,S.o[k]+1);gl.drawElements(gl.TRIANGLES,S.n[k],gl.UNSIGNED_INT,S.at[k]*4)}
  }
  gl.colorMask(true,true,true,true);gl.uniform1f(mark,0);gl.bindVertexArray(null);
  askFor(t.f,n,n,d=>{const who=new Uint16Array(2*n*n);for(let i=0;i<n*n;i++){who[2*i]=d[4*i];who[2*i+1]=d[4*i+2]}this.chart={n,who};drop(t);gl.deleteTexture(joints.tex);gl.deleteRenderbuffer(r)});
 },
 // What light finds in the cabin and on the hull: the room, its displays, the small lamps. Two of the cabin are here if the model names none.
 room(face,box){
  const e=shape.seat,b=box||shape.cabin,mid=[0,1,2].map(k=>(b[k]+b[k+3])/2),half=[0,1,2].map(k=>(b[k+3]-b[k])/2+.05),D=face?.at||[e[0],e[1]-.41,e[2]+.76],out=face?.out||[0,.503,-.864],lip=shape.hood[shape.hood.length>>1],L=[];
  mid[1]+=.06;half[1]+=.06;
  const inside=p=>p.every((x,k)=>Math.abs(x-mid[k])<half[k]+.12),all=model.sockets.flood||[],hull=all.filter(f=>!inside(f.at)),cabin=all.filter(f=>inside(f.at));
  const put=(at,kind,rgb,way=0)=>{if(L.length<56)L.push(...at,kind,...rgb,way)},E=model.sockets.engine,U=E[1].at,O=E[3].at,r=1.35*(model.sockets.intake?.[1]?.radius||E[1].radius),front=model.sockets.intake?.[1]?.at[2]??1;
  // Over the shoulders behind the canopy, over the upper engines, over the tail and over the roots of the lower wings, on both sides alike.
  // The upper wings rise: the second one stands so high that it looks down on them as far as the tips. The third shines on the shells of the
  // nozzles, which are burnt nearly black and most of what one sees from behind.
  if(hull.length)hull.slice(0,4).forEach((f,i)=>put([Math.abs(f.at[0]),f.at[1],f.at[2]],1,(f.rgb||[1,.9,.78]).map(x=>2.6*x),i?0:1));
  else{put([.39*U[0],U[1]+.45*r,e[2]-1.85],1,[2.6,2.34,2.03],1);put([U[0]+1.1*r,U[1]+2.3*r,front+.1],1,[3.26,3.2,3.17]);put([.26*U[0],U[1]+1.9*r,U[2]+.25],1,[2.8,2.74,2.6]);put([O[0]+1.1*r,O[1]+1.4*r,front-1.6],1,[1.6,1.57,1.54])}
  if(cabin.length)cabin.slice(0,3).forEach(f=>{const c=f.rgb||[1,.8,.58],m=Math.max(...c,1e-3);put(f.at,2,c.map(x=>.055*x/m))});
  else{put([e[0],e[1]-.59,e[2]+.64],2,[.040,.016,.0052]);put([e[0]-.16,e[1]+.15,e[2]-.43],2,[.060,.048,.035])}
  while(L.length<56)L.push(0,0,0,0);
  return {flood:L,cabin:[...mid,0,...half,0,...D,face?1:.6,...out,0,lip[1],lip[2],0,e[1]-.36,...e,0]};
 },
 // Visibility of the sky from every corner, drawn from 128 directions: with all plates on, with none of them, and with the wings shut.
 async look(spots,made){
  const M=128,W=512,H=made.rows,lamp=this.lamp=lampMap(1024),P=this.P,rest=table(),folded=poseAt(1),shut=texture(gl.RGBA32F,COLUMNS,2,gl.FLOAT,folded),open=texture(gl.RGBA32F,COLUMNS,2,gl.FLOAT,rest),mid=shape.mid,
   // Far enough for every piece, wherever its hinges take it.
   far=.05+Math.max(...model.pieces.flatMap(p=>[rest,folded].map(t=>len3(along(point(p.col,p.at,t),mid,-1))+len3(p.size)))),
   heap=()=>{const t=surface(W,H);gl.bindFramebuffer(gl.FRAMEBUFFER,t.f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);return t},whole=heap(),bare=heap(),fold=heap(),
   sum=(to,joints,v)=>{gl.disable(gl.DEPTH_TEST);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);this.fill(P.craftOpen,to,{spots,joints,craftDeep:lamp.deep},v);gl.disable(gl.BLEND)};
  for(let i=0;i<M;i++){
   const y=1-2*(i+.5)/M,r=Math.sqrt(1-y*y),a=i*2.39996323,d=[r*Math.cos(a),y,r*Math.sin(a)],x=unit(cross3(Math.abs(y)<.9?[0,1,0]:[1,0,0],d)),u=cross3(d,x),v={craftAxes:NONE,craftLamp:new Float32Array([...x,...u,...d]),craftBox:[...mid,far]};
   this.cast(v,lamp,false,open);sum(whole,open,v);this.cast(v,lamp,true,open);sum(bare,open,v);this.cast(v,lamp,false,shut);sum(fold,shut,v);
   if(i%6===5)await nextFrame();
  }
  for(const [t,loc] of [[whole,4],[bare,8],[fold,9]]){
   const out=surface(W,H,gl.RGBA8),b=gl.createBuffer();this.fill(P.craftPack,out,{sums:t},{total:[M*.25,0,0,0]});
   gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);gl.bufferData(gl.PIXEL_PACK_BUFFER,W*H*4,gl.STATIC_DRAW);gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
   gl.bindVertexArray(this.vao);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,4,gl.UNSIGNED_BYTE,true,0,0);gl.bindVertexArray(null);drop(t);drop(out);
  }
  gl.deleteTexture(shut.tex);gl.deleteTexture(open.tex);gl.deleteTexture(lamp.deep.tex);drop(lamp);await nextFrame();
 },
 // Depth of the craft along craftLamp[2], and its coverage. bare: the frame alone.
 cast(v,target=this.lamp,bare=false,joints=this.joints){
  gl.bindFramebuffer(gl.FRAMEBUFFER,target.f);gl.viewport(0,0,target.w,target.h);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
  gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);const h=craftHurt;
  if(bare){feed(this.P.craftDepth,{joints},v);h.solid(h.runs.frame,true);return}
  if(!h.on){ // the light looks at closed bodies, so their far sides can stay away. The map for the instruments is drawn the other way round
   feed(this.P.craftDepth,{joints},v);if(target!==this.plan)gl.enable(gl.CULL_FACE);gl.bindVertexArray(this.dark);gl.drawElements(gl.TRIANGLES,this.darkCount,gl.UNSIGNED_INT,0);gl.bindVertexArray(null);gl.disable(gl.CULL_FACE);return;
  }
  // In the craft's axes the light looks from here.
  const l=v.craftLamp,A=v.craftAxes,m={joints,bits:h.bits,wear:this.wear},w={...v,craftDrawn:h.drawn},R=h.view([0,1,2].map(k=>90*(l[6]*A[3*k]+l[7]*A[3*k+1]+l[8]*A[3*k+2])),9);
  feed(this.P.hurtCast,m,w);h.solid(R.plain);if(R.cut.n){feed(this.P.hurtDepth,m,w);h.solid(R.cut)}
 },
 s:{pitch:0,yaw:0,roll:0,brake:0,hover:0,boost:0,thrust:0},
 // The controls as the craft follows them, and with them every hinge.
 move(dt){
  const c=craft,s=this.s,to=(k,v,r)=>{s[k]+=(v-s[k])*(1-Math.exp(-r*dt))},cap=x=>Math.max(-1,Math.min(1,x)),v=now.v;
  to('pitch',cap((c.aimPitch-c.pitch)*1.6)*(1-.7*c.hover),9);to('yaw',cap(c.yawRate*.9),8);to('roll',cap(c.steer),9);to('brake',c.brake,7);to('hover',c.hover*(1-smooth(30,90,c.speed)),3);to('boost',c.boost,5);to('thrust',c.down?0:c.thrust,5);
  v[0]=1-drive.wing;v[1]=s.pitch;v[2]=s.roll;v[3]=s.yaw;v[4]=s.brake;v[5]=s.hover;
  // An engine that has gone is neither seen nor heard where it was.
  for(let i=0;i<4;i++)if(!craftHurt.has(model.sockets.engine[i].piece))drive.rpm[i]=drive.push[i]=drive.burn[i]=drive.back[i]=0;
  // The breath before Double Boost closes the mouths to a point, the white fire opens them wide.
  const wind=streams.white.wind,over=streams.white.amount;for(let i=0;i<4;i++){v[6+i]=Math.min(1,drive.push[i])+.9*wind*(1-Math.min(1,over[i]));v[10+i]=Math.min(1,drive.burn[i])*(1-wind*(1-Math.min(1,over[i])))+.22*Math.min(1,over[i]);v[14+i]=(v[14+i]+dt*62*drive.rpm[i])%(2*PI)}
  now.pitch=s.pitch;now.roll=s.roll;now.lever=.75*Math.min(1,s.thrust/.62)+.25*s.boost;now.seat=view.seat;pose();place();
 },
 // Close to the hole the light comes from all sides. The lamp that throws the shadows stands where most of it comes from,
 // and what it gives is taken out of the light from all sides.
 ring:{way:[0,-1,0],tone:[0,0,0],to:null,asked:false,on:0},
 near(dt,sun){
  const o=this.ring,C=typeof close==='object'&&close.on&&close.view?close:null,on=o.on=air.closeOn?air.closeOn[0]:C?C.mix:0;
  if(!on)o.to=o.way=null;else if(o.to){const k=o.way?1-Math.exp(-dt*5):1;o.way=unit([0,1,2].map(i=>mix(o.way?o.way[i]:0,o.to.way[i],k)));o.tone=[0,1,2].map(i=>mix(o.tone[i],o.to.tone[i],k))}
  // The old lamp goes out before the new one lights up.
  return {on,mine:on>.5&&o.way,key:on>.5?o.way?2*on-1:0:sun*(1-2*on),lamp:[...o.tone,F.skyVars?.skyLamp?.[3]||0]};
 },
 ask(){
  const o=this.ring,s=this.steps[4];if(o.asked||!o.on)return;o.asked=true;
  askFor(s.f,s.w,s.h,d=>{
   o.asked=false;const n=s.w*s.h,W=[],D=[0,0,0],K=[0,0,0];
   for(let i=0;i<n;i++){const b=((Math.floor(i/s.w)+.5)/s.h-.5)*PI,a=((i%s.w+.5)/s.w-.5)*2*PI,w=[Math.cos(b)*Math.sin(a),Math.sin(b),Math.cos(b)*Math.cos(a)],l=.27*d[4*i]+.62*d[4*i+1]+.11*d[4*i+2],k=Math.cos(b)*l*l;W.push(w);for(let j=0;j<3;j++)D[j]+=k*w[j]}
   if(!(len3(D)>1e-9))return;const way=unit(D);
   for(let i=0;i<n;i++){const c=dot3(W[i],way),k=Math.hypot(W[i][0],W[i][2])*2*PI*PI/n*smooth(.3,.95,c)*Math.max(0,c);for(let j=0;j<3;j++)K[j]+=k*d[4*i+j]}
   o.to={way,tone:K.map(x=>x*SHARE/PI/1.35)};
  });
 },
 // The light on it and where it is. The parts move later in the frame, once the machinery has said what it does, see stand().
 update(q,dt,env){
  // While it is down it leaves neither shade nor light behind.
  const c=craft,[X,Y,Z]=q.axes,at=c.down?[0,1e6,0]:[0,1,2].map(i=>q.p[i]-env.eye[i]),N=this.near(Math.min(dt,.1),env.sun),L=N.mine?this.ring.way:env.sunDir,far=env.hole||holeF,s=this.s;
  let x=along(Z,L,-dot3(Z,L));if(len3(x)<.2)x=along(X,L,-dot3(X,L));x=unit(x);
  const M=shape.mid,mid=[0,1,2].map(i=>X[i]*M[0]+Y[i]*M[1]+Z[i]*M[2]),O=shape.plan,hull=O[2]*2,night=(1-smooth(.05,.6,env.sun*env.open))*(1-smooth(500,1500,env.eye[1]));
  this.V={...this.fixed,craftAt:at,craftAxes:[...X,...Y,...Z],craftLamp:[...x,...cross3(L,x),...L],craftBox:[...mid,shape.half],craftOver:[O[0],O[1],hull,-shape.belly],
   craftFloor:env.ground,craftSun:[env.sun,env.open],craftAir:[N.key,env.open,s.boost,c.heat||0],closeOn:[N.on],closeDim:[close.E?closeNear(close.E.r)*N.on:0],closeKey:[...(N.mine?L:[0,1,0]),N.mine?N.key*SHARE:0],...(N.mine?{sunDir:L,skyLamp:N.lamp}:{}),craftFlow:c.v&&len3(c.v)>50?unit(c.v):Z,
   craftDial:this.told(dt,q,Math.atan2(dot3(far,X),dot3(far,Z)),env.clock)};
  this.night=night;this.unlit=env.lamp||0;
 },
 // How every part of it stands now, what the engines do, and which lamps burn.
 stand(q,dt,eye){
  const V=this.V,c=craft,s=this.s,h=craftHurt,D=drive;this.move(dt);h.update(this,dt);
  if(h.on)h.mouths();gl.bindTexture(gl.TEXTURE_2D,this.joints.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,COLUMNS,2,gl.RGBA,gl.FLOAT,model.pose);this.ways();
  V.craftFold=[1-D.wing];V.craftVolts=h.volts;V.craftDrawn=h.drawn;V.craftWork=[0,1,2,3].map(i=>.25*D.rpm[i]+.75*(D.push[i]+D.burn[i]));
  V.engineRest=this.rest??=model.sockets.engine.flatMap((e,i)=>[...e.at,e.radius,...(e.way||[0,0,-1]),this.deep(i)]);
  V.enginePush=D.push;V.engineBurn=D.burn;const hot=V.engineHot=this.metal??=[0,0,0,0];for(let i=0;i<4;i++)hot[i]=D.hot[i]+360*streams.white.wind*D.lit[i];V.engineSick=D.sick;
  const soak=V.engineSoak=this.soak??=[1,1,1,1];for(let i=0;i<4;i++)soak[i]+=(1-Math.min(1,D.burn[i])-soak[i])*ease(2,dt);
  const up=c.down?0:1,here=(type,i)=>h.here(model.sockets[type]?.[i]);
  // At speed the wings carry it. Standing cold only a few small lamps are left.
  V.craftGlows=[up*s.hover*mix(1,.20,smooth(30,140,c.speed))*Math.min(1,1.6*D.rpm[0]+1.6*D.rpm[3]),up*h.volts[1]*mix(.05,1,this.night)*mix(.12,1,c.wake??1),h.volts[1]*mix(.16,1,c.wake??1)*(1.1+1.1*s.boost),0];
  const S=[],G=[],put=(p,w)=>S.push(...(p||[0,0,0]),w),wide=model.sockets,flare=(p,size,rgb,k)=>{if(G.length<48)G.push(...p,size,...rgb.map(x=>x*k),1)};
  for(let i=0;i<4;i++){const p=here('lift',i);put(p?.at,p?1:0)}
  for(let i=0;i<2;i++){const p=here('headlight',wide.headlight?.length>1?i:i?9:0);put(p?.at,p?h.volts[1]:0)}
  const o=[0,1,2].map(k=>-(V.craftAt[0]*V.craftAxes[3*k]+V.craftAt[1]*V.craftAxes[3*k+1]+V.craftAt[2]*V.craftAxes[3*k+2])),blink=Math.max(.22*this.unlit,Math.pow(Math.max(0,Math.cos(this.clock*3.6)),30)*2.2)*Math.min(1,h.volts[1]*1.4);
  // A white one is no brighter to the eye than a red one.
  (wide.beacon||[]).forEach((b,i)=>{const p=here('beacon',i),t=b.rgb||(b.at[0]<0?[1,.07,.015]:[.85,.95,1.1]);if(p)flare(p.at,.55,t,blink*Math.min(1,.32/(.27*t[0]+.62*t[1]+.11*t[2])))});
  (wide.headlight||[]).forEach((b,i)=>{const p=here('headlight',i);if(p)flare(p.at,.55,[1,.93,.82],1.6*V.craftGlows[1]*smooth(0,.9,dot3(unit(along(o,p.at,-1)),p.way)))});
  this.lamps=G.length/8;while(G.length<48)G.push(0);V.craftSpots=S;V.flares=G;
  this.sheath(dt);
  // The outline changes while the wings move and when a piece has gone.
  const set=h.set+(D.wing*200|0)*1e7;if(set!==this.drawnSet){this.drawnSet=set;this.cast(this.above,this.plan);mipmapNow(this.plan);gl.bindFramebuffer(gl.FRAMEBUFFER,null)}
 },
 deep(i){return Math.max(.3,this.depth?.[i]||1)},
 // The air that glows on an entry: a line of it before every edge of the wings, round the lips of the intakes and at the beak, and long
 // streaks that let go behind. All of it is measured from the model and goes where the wings and the pieces go. The gas round the hole has a
 // glow of its own (plasma.js).
 hot:{most:160,n:0,data:new Float32Array(12*160)},circle:Array.from({length:21},(_,i)=>[Math.cos(i*PI/10),Math.sin(i*PI/10)]),
 sheath(dt){
  const o=this.hot,D=o.data,h=craftHurt,V=this.V,A=V.craftAxes,f=V.craftFlow,S=model.sockets,P=model.pieces,burn=abyss.on?0:craft.heat||0,seat=view.seat>.5,
   way=[0,1,2].map(k=>f[0]*A[3*k]+f[1]*A[3*k+1]+f[2]*A[3*k+2]),eye=[0,1,2].map(k=>-(V.craftAt[0]*A[3*k]+V.craftAt[1]*A[3*k+1]+V.craftAt[2]*A[3*k+2])),G=1.5*Math.pow(burn,1.25);
  // The metal follows slowly. After a jump cut it is as warm as it would have become.
  const goal=1-Math.pow(1-Math.min(1,burn),2.6);this.warm=this.warm===undefined?goal:this.warm+(goal-this.warm)*ease(goal>this.warm?.31:.23,dt);V.craftGlows[3]=this.warm<.004?0:this.warm;
  o.n=0;if(burn<=.01)return;
  const put=(p,v,q,w,a,b,hot,own)=>{if(o.n>=o.most)return;const i=12*o.n++;D[i]=p[0];D[i+1]=p[1];D[i+2]=p[2];D[i+3]=v;D[i+4]=q[0];D[i+5]=q[1];D[i+6]=q[2];D[i+7]=w;D[i+8]=a*G;D[i+9]=b*G;D[i+10]=hot;D[i+11]=own},
   // An edge that lies along the flow stops no air.
   stops=(p,q)=>{const d=[q[0]-p[0],q[1]-p[1],q[2]-p[2]],k=dot3(d,way)/(len3(d)||1);return .22+.78*(1-k*k)},
   // Behind the eye nothing of it is wanted.
   streak=(p,l,v,w,a,hot,own)=>{l=Math.min(l,dot3(way,p)-dot3(way,eye)-3);if(l>.6&&!seat)put(p,v,along(p,way,-l),w,a,0,hot,own)},here=e=>h.has(e[3])?point(P[e[3]].col,e):null;
  this.edges.forEach((e,i)=>{
   for(const l of e.lines){let p=here(l[0]),k=p&&stops(p,here(l[1])||p),run=1+.37*i;for(let j=1;j<l.length;j++){const q=here(l[j]);if(p&&q){const g=stops(p,q);put(p,.050,q,.050,.5*(k+g),g,1,-run);k=g;run+=.09*Math.hypot(q[0]-p[0],q[1]-p[1],q[2]-p[2])}p=q}}
   e.tail.forEach((t,j)=>{const p=here(t);if(p)streak(p,2.5+3.5*burn,.045,.20,.26,.42,.11+.23*i+.07*j)});
  });
  for(let i=0;i<4;i++){
   const t=h.here(S.tip?.[i]);if(t)streak(t.at,4+5*burn,.040,.24,.62,.85,.05+.29*i);
   const m=h.here(S.intake?.[i]);if(m){
    const x=unit(cross3(m.way,[.02,1,.01])),y=cross3(m.way,x),r=S.intake[i].radius*1.10,at=c=>[0,1,2].map(k=>m.at[k]+r*(x[k]*c[0]+y[k]*c[1])),
     // The side of the lip that faces the wind glows, the one in its lee hardly.
     lit=c=>.82*Math.min(1,Math.max(.14,.42+2.3*(dot3(x,way)*c[0]+dot3(y,way)*c[1])));let p=at(this.circle[0]),a=lit(this.circle[0]);
    for(let j=1;j<=20;j++){const q=at(this.circle[j]),b=lit(this.circle[j]);put(p,.044,q,.044,a,b,.92,-3-.31*i-.028*r*j);p=q;a=b}
   }
   const e=h.here(S.engine[i]);if(e)streak(along(e.at,way,.5),3.5+3*burn,.36,.72,.10,.30,.17+.21*i);
  }
  // The beak, and the breath of light round all of it.
  const b=this.beak??=(()=>{let k=-1,z=-9;P.forEach((p,i)=>{const e=p.at[2]+p.size[2];if(!p.joint&&p.kind!=='keel'&&e>z){z=e;k=i}});return {i:k,at:[0,P[k].at[1],z]}})();
  if(h.has(b.i)){put(along(b.at,way,.03),.060,along(b.at,way,-1.9),.17,1,.10,1,-20);if(!seat)put(along(b.at,way,.6),.9,along(b.at,way,-10),1.7,.040,.036,.45,.77)}
 },
 clock:0,
 // How every hinge has moved since the last picture: for each column of the table of joints three rows that take a point from where it is
 // to where it was, both in the craft's axes. render/resolve.js carries the old picture along with it, or whatever a hinge moves would lose
 // its past and be as rough as a single picture. A fan turns too far in one picture for that and goes with what it hangs on.
 rows:new Float32Array(12*COLUMNS),was:null,moving:true,
 ways(){
  const P=model.pose,R=this.rows,n=model.columns,o=this.was??=Float32Array.from(P),J=4*COLUMNS;let any=false;
  for(let i=4;i<4*n&&!any;i++)any=P[i]!==o[i]||P[J+i]!==o[J+i];
  if(!any&&!this.moving)return;this.moving=any;
  for(let c=1;c<n;c++){
   const i=4*c,k=12*c,a=o[i],b=o[i+1],d=o[i+2],e=o[i+3],f=-P[i],g=-P[i+1],h=-P[i+2],m=P[i+3],
    x=e*f+a*m+b*h-d*g,y=e*g+b*m+d*f-a*h,z=e*h+d*m+a*g-b*f,w=e*m-a*f-b*g-d*h,X=P[J+i],Y=P[J+i+1],Z=P[J+i+2];
   R[k]=1-2*(y*y+z*z);R[k+1]=2*(x*y-z*w);R[k+2]=2*(x*z+y*w);R[k+4]=2*(x*y+z*w);R[k+5]=1-2*(x*x+z*z);R[k+6]=2*(y*z-x*w);R[k+8]=2*(x*z-y*w);R[k+9]=2*(y*z+x*w);R[k+10]=1-2*(x*x+y*y);
   for(let r=0;r<3;r++)R[k+4*r+3]=o[J+i+r]-R[k+4*r]*X-R[k+4*r+1]*Y-R[k+4*r+2]*Z;
  }
  for(const [c,on] of this.fans??=model.steps.filter(s=>s.by?.some((k,i)=>!(i&1)&&k>=14)).map(s=>[s.c,s.on]))for(let j=0;j<12;j++)R[12*c+j]=on?R[12*on+j]:j%5?0:1;
  o.set(P);gl.bindTexture(gl.TEXTURE_2D,this.way.tex);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,3,n,gl.RGBA,gl.FLOAT,R);
 },
 shadow(tex,shared){
  craftHurt.stir(this.V.craftAxes);this.cast(this.V);mipmapNow(this.lamp);
  if(tex)this.lastTex=tex;if(shared)this.lastShared=shared;if(!this.lastShared)return;
  gl.disable(gl.DEPTH_TEST);
  const s={...this.lastShared,...this.V,mirror:[0]},t=typeof closeMaps==='function'?{...this.lastTex,...closeMaps()}:this.lastTex,n=this.turn=(this.turn??-1)+1,level=i=>this.fill(this.P.craftProbe,this.steps[i]||this.soft,t,{...s,probe:BLUR[i]});
  // The sky that its skin shows is renewed in four pictures, the sharp level by halves. At first, and when it was put somewhere else, all at once.
  if(!n)for(let i=0;i<7;i++)level(i);
  else if(n&1)for(const i of n&2?[2,3,4,6]:[1,5])level(i);
  else{gl.enable(gl.SCISSOR_TEST);gl.scissor(n&2?128:0,0,128,128);level(0);gl.disable(gl.SCISSOR_TEST)}
  if(!n||(n&3)===3)this.ask();
 },
 vars(){return this.V},
 maps(){const b=this.blank,s=this.sheets;return {joints:this.joints,craftMask:this.lamp,craftDeep:this.lamp.deep,craftPlan:this.plan,craftSky:this.sky,craftFill:this.soft,skins:this.skins,wear:this.wear,inks:this.inks,bits:craftHurt.bits,sheetSkin:s?.skin||b,sheetRough:s?.rough||b,sheetBump:s?.bump||b,sheetRim:s?.rim||b,ahead:this.ahead}},
 face(shared,back){gl.enable(gl.CULL_FACE);gl.frontFace(shared.mirror[0]>.5?gl.CCW:gl.CW);gl.cullFace(back?gl.FRONT:gl.BACK)},
 done(){gl.disable(gl.CULL_FACE);gl.frontFace(gl.CCW);gl.cullFace(gl.BACK);gl.bindVertexArray(null)},
 draw(tex,shared){
  const inputs={...tex,...this.maps()},vars={...shared,...this.V},h=craftHurt,torn=h.on,P=this.P;
  this.face(shared);if(torn)gl.disable(gl.CULL_FACE); // torn plates show their backs
  // Depth first: the parts are small and overlap a lot, so this halves the shading.
  gl.colorMask(false,false,false,false);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(torn?0:1,torn?0:1);
  // Where the eye is in the craft's axes. In the mirror of the ground it looks from below.
  const e=this.V.craftAt,A=this.V.craftAxes,up=shared.mirror[0]>.5?2*shared.eye[1]:0,R=h.view([0,1,2].map(k=>-(e[0]*A[3*k]+(e[1]+up)*A[3*k+1]+e[2]*A[3*k+2])),shared.lens[0],shared);
  if(torn){feed(P.hurtPlain,inputs,vars);h.solid(R.plain);if(R.cut.n){feed(P.hurtEarly,inputs,vars);h.solid(R.cut)}}
  else{feed(P.craftEarly,inputs,vars);h.solid(R.all,true)}
  // Set, not restored: asking the driver what it was takes longer than drawing the craft.
  // A shader that can throw points away is run for hidden ones too, unless it leaves the depth alone.
  if(torn){gl.polygonOffset(0,-8);gl.depthMask(false)}else gl.disable(gl.POLYGON_OFFSET_FILL);gl.colorMask(true,true,true,true);
  feed(torn?P.hurtHull:P.hull,inputs,vars);h.solid(R.all);if(torn){gl.disable(gl.POLYGON_OFFSET_FILL);gl.depthMask(true)}this.done();
 },
 // Where piece i is now, with all that has bent it.
 spot(i){return craftHurt.spot(i)},
 // Socket i of a kind as it is now in the craft's axes: {at, way}, or null when its piece has gone.
 socket(type,i){return craftHurt.here(model.sockets[type]?.[i])},
 sockets:type=>model.sockets[type]||[],
 // Clear panes are drawn with the hull, before the clouds. Soot and cracks have to lie over clouds and smoke, so wounded panes
 // come with the glows. From the seat they also cover the fire outside, if the scene calls panes(tex,shared) after it.
 // What the displays say. The digits change five times a second, or nobody could read them: speed, height, heading, kilometres to the hole.
 // They count in the units of the instruments on the glass: km/h or km/s, metres or kilometres.
 dial:new Float32Array(16),
 told(dt,q,bearing,clock){
  const c=craft,d=this.dial,turn=((q.yaw??c.yaw)/rad%360+360)%360;
  if((this.next=(this.next??0)-dt)<=0){
   const h=Math.max(0,q.p[1]),fast=c.speed>=9000,high=h>=99999.5,n=x=>Math.min(99999,Math.round(x));this.next=Math.max(this.next+.2,0);
   d[0]=n(fast?c.speed/1000:c.speed*3.6);d[1]=n(high?h/1000:h);d[11]=(fast?1:0)+(high?2:0);d[3]=Math.round(turn)%360;d[6]=n(horizonFar()/1000);
  }
  d[2]=turn;d[4]=q.pitch??c.pitch;d[5]=q.roll??c.roll;d[7]=abyss.on?Math.min(1,abyss.load.field):0;d[8]=(c.energy??100)/100;d[9]=1-Math.min(hurt.whole,hurt.lost?.99:1);d[10]=c.steer||0;
  d[12]=bearing;d[13]=this.warns();d[14]=clock;d[15]=(Math.max(...drive.hot)-290)/1800;return d;
 },
 // Two bits for each light in the cabin, with the limits of the gauges: plasma, field, heat, tide, seal, power.
 warns(){const A=abyss,h=hurt,at=(x,a,b)=>x>b?2:x>a?1:0,on=A.on?1:0,L=A.load;
  return [at(on*(L.ram*.4+L.burn),.004,.35),at(on*L.field,.06,.9),at(Math.max(on*L.burn,craft.heat||0,1-h.skin),.12,.6),at(on*A.pull,.5,2.5),at(1-h.cabin,.02,.4),at(1-h.electric,.03,.35)].reduce((s,x,i)=>s+x*4**i,0)},
 panes(tex,shared){this.asked=true;if(craftHurt.on&&view.seat>.5)this.glass(tex,shared,true)},
 glass(tex,shared,late){
  if(craftHurt.on&&!late)return;
  feed(craftHurt.on?this.P.hurtGlass:this.P.craftGlass,{...tex,...this.maps(),lately:F.past[0]},{...shared,...this.V});
  // From the seat what lies on the panes stays where it is while the world runs by behind it: their alpha marks it as part of the craft.
  if(craftHurt.on&&view.seat>.5)gl.blendEquationSeparate(gl.FUNC_ADD,gl.MAX);
  this.face(shared,true);craftHurt.glass();if(view.seat<.5){this.face(shared);craftHurt.glass()}this.done();gl.blendEquation(gl.FUNC_ADD);
 },
 glow(tex,shared){
  if(craftHurt.on&&!(this.asked&&view.seat>.5))this.glass(tex,shared,true);
  this.done();
  if(this.hot.n||!F.wrote){const o=this.hot;feed(this.P.craftHeat,tex,{...shared,...this.V});gl.bindBuffer(gl.ARRAY_BUFFER,o.buffer);gl.bufferSubData(gl.ARRAY_BUFFER,0,o.data,0,12*Math.max(1,o.n));gl.bindVertexArray(o.array);gl.drawArraysInstanced(gl.TRIANGLES,0,6,Math.max(1,o.n));gl.bindVertexArray(null)}
  if(view.seat<.5&&this.lamps){feed(this.P.craftFlare,tex,{...shared,...this.V});gl.drawArraysInstanced(gl.TRIANGLES,0,6,this.lamps)}
 }
};
let early=false,dressed=null;const dressing=P=>dressed??=dress(P).catch(e=>{dressed=null;throw e});
// What is not as fine as it came is said in the settings.
const less=()=>{const s=craftKit.sheets;return sheetFiles.length&&!s?'Plain, this browser cannot read the pictures':s&&!s.whole?'Reduced, this graphics card cannot hold them compressed':''};
add({name:'craft',order:-6,
 // Asked for when a flight is being loaded, and only then. The files are on their way at that moment.
 get assets(){if(!early){early=true;setTimeout(()=>{early=false;if(!craftKit.P){begin().catch(()=>{});unpackSheets().catch(()=>{})}},0)}return [PACK,TELL,...sheetFiles]},
 // A hundred strips of pictures go to the card, two in a frame.
 early:{needs:/^squeeze/,make:dressing},
 async ready(P){const made=await begin();work=null;letGo(PACK);craftKit.depth=made.deep;await craftKit.build(P,made);const s=craftKit.sheets=await dressing(P);craftKit.fixed.sheets=[s?.which||0]},
 get settings(){const w=less();return w?[{label:'Craft textures',of:[[0,w]],get:()=>0,set(){}}]:null},
 tick(dt,q,c){craftKit.clock=(craftKit.clock+dt)%4096;craftKit.stand(q,Math.min(dt,.1),c.eye)},
 event(e){craftHurt.event(e)},
 reset(why){if(why==='cut'){craftKit.turn=-1;craftKit.warm=undefined}},
});

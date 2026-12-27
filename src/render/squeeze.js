// Pictures travel as AVIF, one or two megabytes for a sheet of 4096 by 4096, and lie on the card in blocks, a quarter of what they would take
// there as they are. The browser unpacks them in threads of its own, the card squeezes them. All of it goes in strips, so that the page
// stays alive meanwhile. Nothing here knows the flight: a small page can use it as it is.
//   const q=squeezing(gl,P,rest)          P: the programs of squeezers. rest() is waited for after every strip and may give the page a frame
//   const raw=await q.lift(picture,srgb)  on the card as it is, with its smaller levels. srgb: colours, so those are averaged as light. Closes the picture
//   const s=q.stack(w,h,layers,kind)      kind 'colour': BC7. 'two': two numbers that have nothing to do with each other, BC5
//   await q.lay(s,layer,raw,want,also)    want says what of it, see WANT
//   q.done()                              lets go of what was needed on the way
// A stack is {tex,dim,w,h,whole}. On a card without such blocks it is as it came, at most 2048 wide, and whole is false.
export const WANT={colour:0,slopes:1, // red and green
 rough:2, // green and blue. The first is a roughness, and grows in the smaller levels by what the slopes in `also` scatter there
 red:3};  // the red of this one and the red of `also`
// also may be larger than what it goes with, by a power of two.
const UP=256,DOWN=256; // rows of a picture on its way up, rows of blocks to be squeezed at once
const FMT={colour:{ext:'EXT_texture_compression_bptc',to:'COMPRESSED_SRGB_ALPHA_BPTC_UNORM_EXT'},two:{ext:'EXT_texture_compression_rgtc',to:'COMPRESSED_RED_GREEN_RGTC2_EXT'}};
const take=`uniform highp sampler2D s,also;uniform int level,from,want,larger;
vec4 taken(ivec2 p){
 p=min(p,textureSize(s,level)-1);vec4 x=texelFetch(s,p,level);if(want==0)return vec4(x.rgb,1.);if(want==1)return vec4(x.rg,0.,1.);
 if(want==3)return vec4(x.r,texelFetch(also,p,level+larger).r,0.,1.);
 if(level+larger>0){float l=length(texelFetch(also,p,level+larger).rgb*2.-1.);x.g=min(1.,sqrt(sqrt(x.g*x.g*x.g*x.g+max(0.,(1.-l)/max(l,.05)-.006))));}
 return vec4(x.gb,0.,1.);
}
`,bits=`layout(location=0) out highp uvec4 blocks;uint B[4];
void put(int at,int n,int v){int w=at>>5,b=at&31;B[w]|=uint(v)<<b;if(b+n>32)B[w+1]|=uint(v)>>(32-b);}
`;
export const squeezers={
 // BC7 in its sixth mode: one line through the sixteen colours of a block, seven bits and a shared one at each end, sixteen steps.
 squeezeColour:take+bits+`
const int W[16]=int[16](0,4,9,13,17,21,26,30,34,38,43,47,51,55,60,64);
vec3 coded(vec3 c){return mix(1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,c*12.92,vec3(lessThan(c,vec3(.0031308))));}
void main(){
 ivec2 b=(ivec2(gl_FragCoord.xy)+ivec2(0,from))*4;vec3 c[16],mean=vec3(0.);
 for(int i=0;i<16;i++){c[i]=coded(taken(b+ivec2(i&3,i>>2)).rgb)*255.;mean+=c[i];}mean/=16.;
 // Start with the colour farthest from the mean, then let the others turn the line.
 vec3 ax=vec3(0.);float far=0.;for(int i=0;i<16;i++){vec3 d=c[i]-mean;float l=dot(d,d);if(l>far){far=l;ax=d;}}
 for(int k=0;k<4;k++){vec3 n=vec3(0.);for(int i=0;i<16;i++){vec3 d=c[i]-mean;n+=d*dot(d,ax);}float l=max(abs(n.x),max(abs(n.y),abs(n.z)));if(l<1.e-5)break;ax=n/l;}
 float l=dot(ax,ax);ax=l>0.?ax/sqrt(l):vec3(0.);float t0=0.,t1=0.;for(int i=0;i<16;i++){float t=dot(c[i]-mean,ax);t0=min(t0,t);t1=max(t1,t);}
 vec3 e0=clamp(mean+ax*t0,0.,255.),e1=clamp(mean+ax*t1,0.,255.);
 // Twice: the two ends that suit the steps chosen best.
 for(int r=0;r<2;r++){vec3 d=e1-e0;float dd=dot(d,d);if(dd<.25)break;float aa=0.,ab=0.,bb=0.;vec3 ca=vec3(0.),cb=vec3(0.);
  for(int i=0;i<16;i++){float w=float(W[int(clamp(dot(c[i]-e0,d)/dd,0.,1.)*15.+.5)])/64.,v=1.-w;aa+=v*v;ab+=v*w;bb+=w*w;ca+=v*c[i];cb+=w*c[i];}
  float det=aa*bb-ab*ab;if(det<1.e-3)break;e0=clamp((ca*bb-cb*ab)/det,0.,255.);e1=clamp((cb*aa-ca*ab)/det,0.,255.);}
 ivec3 E[2];int P[2];for(int k=0;k<2;k++){vec3 e=k==0?e0:e1;float best=1.e9;for(int p=0;p<2;p++){vec3 q=clamp(floor((e-float(p))*.5+.5),0.,127.),d=q*2.+float(p)-e;float g=dot(d,d);if(g<best){best=g;E[k]=ivec3(q);P[k]=p;}}}
 vec3 q0=vec3(E[0]*2+P[0]),d=vec3(E[1]*2+P[1])-q0;float dd=max(dot(d,d),1.e-6);int I[16];
 for(int i=0;i<16;i++)I[i]=int(clamp(dot(c[i]-q0,d)/dd,0.,1.)*15.+.5);
 if(I[0]>7){ivec3 t=E[0];E[0]=E[1];E[1]=t;int p=P[0];P[0]=P[1];P[1]=p;for(int i=0;i<16;i++)I[i]=15-I[i];}
 for(int i=0;i<4;i++)B[i]=0u;put(6,1,1);for(int k=0;k<3;k++){put(7+14*k,7,E[0][k]);put(14+14*k,7,E[1][k]);}put(49,14,16383);put(63,1,P[0]);put(64,1,P[1]);put(65,3,I[0]);for(int i=1;i<16;i++)put(64+4*i,4,I[i]);
 blocks=uvec4(B[0],B[1],B[2],B[3]);
}`,
 // BC5: for each of the two numbers its own two ends and eight steps between them.
 squeezeTwo:take+bits+`
void one(int at,float v[16]){
 float lo=255.,hi=0.;for(int i=0;i<16;i++){lo=min(lo,v[i]);hi=max(hi,v[i]);}
 float e0=lo,e1=hi;
 if(hi-lo>4.){ // the two ends that suit the steps chosen best
  float aa=0.,ab=0.,bb=0.,ca=0.,cb=0.;for(int i=0;i<16;i++){float w=floor((v[i]-lo)/(hi-lo)*7.+.5)/7.,u=1.-w;aa+=u*u;ab+=u*w;bb+=w*w;ca+=u*v[i];cb+=w*v[i];}
  float det=aa*bb-ab*ab;if(det>1.e-3){e0=clamp((ca*bb-cb*ab)/det,0.,255.);e1=clamp((cb*aa-ca*ab)/det,0.,255.);}
 }
 int a=int(e1+.5),b=int(e0+.5);if(a<=b){a=min(255,b+1);b=a-1;}
 put(at,8,a);put(at+8,8,b);
 for(int i=0;i<16;i++){int k=int(clamp((v[i]-float(b))/float(a-b),0.,1.)*7.+.5);put(at+16+3*i,3,k==7?0:k==0?1:8-k);}
}
void main(){
 ivec2 b=(ivec2(gl_FragCoord.xy)+ivec2(0,from))*4;float x[16],y[16];for(int i=0;i<16;i++){vec4 t=taken(b+ivec2(i&3,i>>2))*255.;x[i]=t.r;y[i]=t.g;}
 for(int i=0;i<4;i++)B[i]=0u;one(0,x);one(64,y);blocks=uvec4(B[0],B[1],B[2],B[3]);
}`,
 squeezeNot:take+'layout(location=0) out vec4 frag;void main(){frag=taken(ivec2(gl_FragCoord.xy));}'
};
export function squeezing(gl,P,rest=()=>{}){
 const T=gl.TEXTURE_2D,A=gl.TEXTURE_2D_ARRAY,f=gl.createFramebuffer(),raws=[],at=new Map;let blocks=null,b=null,wide=0;
 // Asked for now, while the card has nothing to do. Later the question would wait behind all that is on its way up.
 for(const k in squeezers)at.set(P[k],Object.fromEntries(['s','also','level','from','want','larger'].map(n=>[n,gl.getUniformLocation(P[k],n)])));
 const levels=(w,h)=>Math.floor(Math.log2(Math.max(w,h)))+1;
 return {
  async lift(pic,srgb=false){
   const {width:w,height:h}=pic,tex=gl.createTexture(),r={tex,w,h};raws.push(r);
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(T,tex);gl.texStorage2D(T,levels(w,h),srgb?gl.SRGB8_ALPHA8:gl.RGBA8,w,h);gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.NEAREST_MIPMAP_NEAREST);
   for(let y=0;y<h;y+=UP){
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(T,tex);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,y);gl.texSubImage2D(T,0,0,y,w,Math.min(UP,h-y),gl.RGBA,gl.UNSIGNED_BYTE,pic);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);await rest();
   }
   pic.close();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(T,tex);gl.generateMipmap(T);return r;
  },
  drop(r){gl.deleteTexture(r.tex);raws.splice(raws.indexOf(r),1)},
  stack(w,h,layers,kind){
   const F=FMT[kind],x=gl.getExtension(F.ext),to=x?x[F.to]:kind==='two'?gl.RG8:gl.SRGB8_ALPHA8,tex=gl.createTexture();let off=0;if(!x)while(w>>off>2048)off++;
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(A,tex);gl.texStorage3D(A,levels(w,h)-off,to,w>>off,h>>off,layers);
   for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(A,k,v);
   return {tex,dim:A,w:w>>off,h:h>>off,whole:!off,off,to,kind,blocks:!!x};
  },
  async lay(s,layer,raw,want,also=raw){
   const {w,h}=raw,L=levels(w,h),p=P[!s.blocks?'squeezeNot':s.kind==='two'?'squeezeTwo':'squeezeColour'],u=at.get(p);
   if(s.blocks&&wide<w){
    gl.deleteTexture(blocks);gl.deleteBuffer(b);wide=w;blocks=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(T,blocks);gl.texStorage2D(T,1,gl.RGBA32UI,Math.ceil(w/4),DOWN);gl.texParameteri(T,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(T,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
    b=gl.createBuffer();gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);gl.bufferData(gl.PIXEL_PACK_BUFFER,Math.ceil(w/4)*DOWN*16,gl.STREAM_COPY);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
   }
   for(let l=s.off;l<L;l++){
    const lw=Math.max(1,w>>l),lh=Math.max(1,h>>l),cols=s.blocks?Math.ceil(lw/4):lw,rows=s.blocks?Math.ceil(lh/4):lh,step=s.blocks?DOWN:lh;
    for(let y=0;y<rows;y+=step){
     const n=Math.min(step,rows-y);
     for(const c of [gl.DEPTH_TEST,gl.BLEND,gl.CULL_FACE,gl.SCISSOR_TEST])gl.disable(c);gl.useProgram(p);
     gl.uniform1i(u.s,0);gl.uniform1i(u.also,1);gl.uniform1i(u.level,l);gl.uniform1i(u.from,y);gl.uniform1i(u.want,want);gl.uniform1i(u.larger,Math.round(Math.log2(also.w/w)));
     gl.activeTexture(gl.TEXTURE1);gl.bindTexture(T,also.tex);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(T,raw.tex);
     gl.bindFramebuffer(gl.FRAMEBUFFER,f);if(s.blocks)gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,T,blocks,0);else gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,s.tex,l-s.off,layer);
     gl.viewport(0,0,cols,n);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
     if(s.blocks){
      // From the picture of blocks into a buffer and out of it into the stack. The page never sees them.
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER,b);gl.readPixels(0,0,cols,n,gl.RGBA_INTEGER,gl.UNSIGNED_INT,0);gl.bindBuffer(gl.PIXEL_PACK_BUFFER,null);
      gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,b);gl.bindTexture(A,s.tex);gl.compressedTexSubImage3D(A,l,0,4*y,layer,lw,Math.min(4*n,lh-4*y),1,s.to,cols*n*16,0);gl.bindBuffer(gl.PIXEL_UNPACK_BUFFER,null);
     }
     gl.bindFramebuffer(gl.FRAMEBUFFER,null);if(l<2)await rest();
    }
   }
  },
  done(){gl.deleteFramebuffer(f);for(const r of raws)gl.deleteTexture(r.tex);gl.deleteTexture(blocks);gl.deleteBuffer(b)}
 };
}

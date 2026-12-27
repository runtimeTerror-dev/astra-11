// The page's raytracer, cut up for the flight: gas, stars and dust, a slice of a window at a time.
import {det3,mul3} from '../base/maths.js';
import {atlas,cells,chart,echoes,flow,fronts,gl,illuminated,lighting,pass,plasma,rad,rays,rimMap,s,sceneKerrBase,strands,surface,threadsMap} from '../page/observatory.js';
import {drop} from '../render/draw.js';
import {pairShape} from '../render/pair.js';
import {sky} from './state.js';

// Exact edits of the original shaders. A silent mismatch would change the picture.
export const carve=(t,list)=>list.reduce((t,[a,b,n=1])=>{const p=t.split(a);if(p.length!==n+1)throw Error('sky source: '+a.slice(0,60)+' x'+(p.length-1));return p.join(b)},t);
// Pixel to plane. A window is a homography; the wide chart holds the whole
// plane in one square that is finest at the hole.
const WIDE=[1.6,.84];
const skyAim=`
uniform vec4 chartX,chartY,chartZ;
uniform float comb;  // 1 or 2: one half of a chequered grid, so that columns count double
float texel;         // pixels per critical radius
vec2 aim(vec2 t){
 if(comb>.5)t.x+=mod(floor(t.y)+comb-1.,2.)-.5;
 if(chartX.w>0.){
  vec2 c=t/frame.xy*2.-1.;
  float q=dot(c,c)*chartY.w,k=max(.02,1.-q);
  texel=chartZ.w*.5*frame.x/chartX.w*k*sqrt(k/(1.+q));
  return c*chartX.w/k;
 }
 vec3 q=chartX.xyz*t.x+chartY.xyz*t.y+chartZ.xyz;
 q.z=max(q.z,.01);
 texel=chartZ.w*q.z*sqrt(q.z);
 return q.xy/q.z;
}
// Derivatives per pixel, whatever the grid.
vec2 slope(float v){
 vec2 g=vec2(dFdx(v),dFdy(v));
 if(comb>.5){g.x*=.5;g.y-=(3.-2.*comb)*g.x;}
 return g;
}
`;
// The gas alone: light in rgb, what it lets through in alpha.
export function gasSource(){
 const t=sceneKerrBase().replaceAll('cam.w','texel'),a=t.indexOf('// The stellar populations and intervening dust'),b=t.indexOf('// Kerr coordinate flight time with');
 return carve(t.slice(0,a)+t.slice(b),[
  ['const float pi=3.14159265,tau=6.28318531;','const float pi=3.14159265,tau=6.28318531;'+skyAim],
  [' vec2 p=(uv*frame.xy-frame.zw)/texel;\n vec2 xy=rot(-cam.z)*p;',' vec2 xy=aim(uv*frame.xy);',2],
  ['   if(planet>.5&&moonCenter.z>-1.33&&mid.x>.206&&mid.x<.534&&impact<3.46)\n     approach(y,mid,end,accum.x,delta.x,sn,cs,float(before),split);\n',''],
  ['length(vec2(dFdx(radial),dFdy(radial)))','length(slope(radial))'],['length(vec2(dFdx(hit.x),dFdy(hit.x)))','length(slope(hit.x))'],
  // One output for the light of a layer. The strength of the filaments, which only
  // the front one needs, rides in the whole part of the opacity.
  ['layout(location=1) out vec4 densityOut;\n',''],[' frag=vec4(0.);densityOut=vec4(0.);',' frag=vec4(0.);'],
  [' frag=light;densityOut=vec4(filament,0.,0.,0.);',' frag=vec4(light.rgb,clamp(light.a,0.,1.)+(direct?2.*floor(clamp(filament,0.,1.)*1000.+.5):0.));'],
  [' filament=texelFetch(layers,ivec3(pixel,3),0).r;',' filament=floor(front.a*.5);front.a-=2.*filament;filament*=.001;'],
  // The higher images one after the other through the same lines. Four copies of them would be built twice, a second longer each time. (The count is
  // one that only the card knows, or the builder would write the loop out again.)
  [' arc+=echoLight(h2,3.6,1.47*(1.-secondary)*smoothstep(.7*pi,.9*pi,theta));\n arc+=echoLight(h3,3.78,1.73);\n arc+=echoLight(h4,4.8,1.19);\n arc+=echoLight(h5,5.24,.83);',
   ' for(int i=0;i<4+min(0,int(cam.w));i++)arc+=echoLight(i<1?h2:i<2?h3:i<3?h4:h5,i<1?3.6:i<2?3.78:i<3?4.8:5.24,i<1?1.47*(1.-secondary)*smoothstep(.7*pi,.9*pi,theta):i<2?1.73:i<3?1.19:.83);',2],
  ['layout(location=4) out vec4 starsAndOrder;\nlayout(location=5) out vec4 planetSample;\nlayout(location=6) out vec4 echoes;','layout(location=4) out vec4 echoes;'],
  [' planetSample=world(xy,b/bc);\n starsAndOrder=vec4(escaped,travel);\n',''],
  [' vec4 field=texelFetch(distant,pixel,0);\n escaped=field.xyz;travel=field.w;\n',''],
  ['vec3 c=d>0.&&travel>0.?sky(dir,bc,b):vec3(.000002);','vec3 c=vec3(0.);float through=d>0.?1.:0.,open=through;',2],
  // The faint veil lies behind the gas, so it goes with the stars. That leaves clear sky empty.
  [' c+=vec3(.0028,.00255,.00275)*gauss((d-.98)/1.18)*smoothstep(.0,.55,d)*(.55+.52*key.y);\n',''],
  ['vec4 globe=texelFetch(planetHit,pixel,0);','vec4 globe=vec4(0.);'],
  ['vec4 globe=world(xy,b/bc);','vec4 globe=vec4(0.);'],
  [' c=transmit(farGas,c)*(1.-front.a*.999)+front.rgb;',' c=transmit(farGas,c)*(1.-front.a*.999)+front.rgb;through*=farGas.a*(1.-front.a*.999);'],
  ['  c=mix(limit,c,smoothstep(.0001,.009,abs(sn)));','  c=mix(limit,c,smoothstep(.0001,.009,abs(sn)));through=mix(open,through,smoothstep(.0001,.009,abs(sn)));'],
  ['texelFetch(transport,ivec2(gl_FragCoord.xy),0);\n   c=c*veil.a+veil.rgb;','texelFetch(transport,ivec2(gl_FragCoord.xy-vec2(0.,bandY)),0);\n   c=c*veil.a+veil.rgb;through*=veil.a;'],
  [' if(ym<0.&&abs(sn)<.009)c=',' if(ym<0.&&abs(sn)<.009)through*=mix(farGas.a,1.,smoothstep(.0001,.009,abs(sn)));\n if(ym<0.&&abs(sn)<.009)c='],
  [' c=foreground(c,sn,b);',' c=foreground(c,sn,b);through*=nearGas.a;'],
  [' frag=vec4(c*(radianceMax/max(.000001,peak)),1.);',' frag=vec4(c*(radianceMax/max(.000001,peak)),through);'],
 ]);
}
// Directions in the frame of the hole (right, up, front) to the plane.
export const facing=p=>{const c=Math.cos(p.roll*rad),t=Math.sin(p.roll*rad),k=1/p.size;return [c*k,-t*k,0,t*k,c*k,0,0,0,1]};
// A window: axes X,Y,Z in the hole's frame, k texels per unit tangent, the
// texel cx,cy where Z passes. Returns texel to plane.
export const windowMap=(v,p)=>{const {X,Y,Z,k,cx,cy}=v;return mul3(facing(p),[...X.map(a=>a/k),...Y.map(a=>a/k),...Z.map((a,i)=>a-X[i]*cx/k-Y[i]*cy/k)])};
// keen: how much finer than its own pixels the gas is to be drawn. The raytracer dims strands
// that are thinner than a pixel, so a coarse picture would be darker than a fine one. The
// picture of the whole plane needs a factor of two, else it is up to a tenth too dark.
export const windowVars=(m,keen=1)=>({chartX:[m[0],m[1],m[2],0],chartY:[m[3],m[4],m[5],0],chartZ:[m[6],m[7],m[8],keen/Math.sqrt(Math.abs(det3(m)))]});
export const wideVars={chartX:[1,0,0,WIDE[0]],chartY:[0,1,0,WIDE[1]],chartZ:[0,0,1,2]};
// A layered target.
export function stack(w,h,n,format,mips){
 const tex=gl.createTexture(),dim=gl.TEXTURE_2D_ARRAY,layers=[];
 gl.bindTexture(dim,tex);gl.texStorage3D(dim,mips?1+Math.floor(Math.log2(Math.max(w,h))):1,format,w,h,n);
 for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(dim,k,format===gl.RGBA32F?gl.NEAREST:mips&&k===gl.TEXTURE_MIN_FILTER?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);
 for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(dim,k,gl.CLAMP_TO_EDGE);
 for(let i=0;i<n;i++){const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,0,i);layers.push({f,w,h,layer:i})}
 return {tex,dim,w,h,layers};
}
export const dropStack=t=>{if(t){gl.deleteTexture(t.tex);for(const l of t.layers)gl.deleteFramebuffer(l.f)}};
// Working space for one strip: ray hits and gas columns, then surface light.
// Without five targets at once, one longer pass does it all.
export const skySplit=()=>gl.getParameter(gl.MAX_DRAW_BUFFERS)>=5;
export function stripSpace(w,rows){
 if(!skySplit())return {w,rows,f:null,hits:{},light:null,air:surface(w,rows)};
 const f=gl.createFramebuffer(),hits={},out=[];
 for(const name of ['path1','path2','insideGas','outsideGas','higher']){
  const tex=gl.createTexture(),slot=gl.COLOR_ATTACHMENT0+out.length;
  gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,w,rows);
  for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
  gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,slot,gl.TEXTURE_2D,tex,0);
  out.push(slot);hits[name]={tex};
 }
 gl.drawBuffers(out);
 const light=stack(w,rows,3,gl.RGBA32F);
 return {w,rows,f,hits,light,air:surface(w,rows)};
}
export function dropStrip(S){if(S){gl.deleteFramebuffer(S.f);for(const k in S.hits)gl.deleteTexture(S.hits[k].tex);dropStack(S.light);drop(S.air)}}
export const skySpin=()=>s.kerr&&Math.abs(s.chi)>.004?s.chi:.004;
// Rows y to y+n of one picture, between columns x0 and x1.
export function traceRows(job,y,n,x0,x1){
 const S=sky.strip,P=sky.programs,{target,pose,phys,comb=0}=job,time=job.clock.time,{w,h}=target,W=comb?2*w:w,k=w/W,sn=Math.abs(Math.sin(pose.pitch*rad));
 const at=(f,o)=>({f,w,h,dy:o});
 const vars={strandGain:[s.fibre],hole:phys.hole,constants:phys.constants,ordersK:[2],moonCenter:[0,0,9],planet:[0],batch:[2,5,3,4],effects:[s.depth,s.deep,1,.754877666],cam:[pose.pitch*rad,(pose.yaw||0)*rad,0,1],frame:[W,h,0,0],comb:[comb],spin:[time,s.glow,s.light],counts:[7,14,28,6],events:[s.delay,s.activity,s.burst,s.azimuth],bandY:[y],...job.vars};
 const base={strands,fronts,gas:atlas,whorl:flow,turb:plasma,braids:threadsMap,volume:chart,bounce:lighting,litGas:illuminated,criticalMap:rimMap};
 gl.disable(gl.BLEND);gl.enable(gl.SCISSOR_TEST);gl.scissor(x0*k,0,(x1-x0)*k,n);
 if(sn<.53001)pass(P.air,at(S.air.f,-y),{...base,lut:rays},vars);
 if(P.whole){gl.scissor(x0*k,y,(x1-x0)*k,n);pass(P.whole,target,{...base,lut:rays,returns:echoes,cells,transport:S.air},vars);gl.disable(gl.SCISSOR_TEST);return}
 pass(P.path,at(S.f,-y),{...base,lut:rays,returns:echoes,cells},vars);
 for(let o=0;o<(sn<.00901?3:2);o++)pass(P.material,at(S.light.layers[o].f,-y),{...base,transport:S.air,...S.hits},{...vars,imageOrder:[o]});
 gl.scissor(x0*k,y,(x1-x0)*k,n);
 pass(P.scene,target,{...base,cells,...S.hits,layers:S.light,transport:S.air},vars);
 gl.disable(gl.SCISSOR_TEST);
}
// Light paths without the gas, for the maps that only depend on the pose.
function raySourceBare(){
 const t=sceneKerrBase(),cut=(a,b)=>t.slice(t.indexOf(a),t.indexOf(b));
 return carve(cut('uniform vec4 cam,frame;','// Closest approach to a finite body')+cut('const float massBH=','float weakDrag('),[
  ['const float pi=3.14159265,tau=6.28318531;','const float pi=3.14159265,tau=6.28318531;'+skyAim],
  ['   if(planet>.5&&moonCenter.z>-1.33&&mid.x>.206&&mid.x<.534&&impact<3.46)\n     approach(y,mid,end,accum.x,delta.x,sn,cs,float(before),split);\n   if(effects.x>.0 && before<2)integrateGas(y,end,mid,accum,delta,h,before,split,float(j),h*max(.62,impact));\n',''],
 ])+`
float rim(float x){return textureLod(criticalMap,vec2((512.5+512.*x)/1025.,.5),0.).r;}
void shoot(vec2 xy,float d){
 float sn=sin(cam.x),cs=cos(cam.x);sn=(sn>=0.?1.:-1.)*max(abs(sn),.00001);
 impact=length(xy);march(xy,xy/impact,sn,cs,d);
}
`;
}
// How far a light path turns, by direction around the hole and distance from
// its critical curve. The bulk is a formula; the texture holds the remainder.
const LENS=[.004,64];
export const lensSource=()=>raySourceBare()+`
void main(){
 float a=uv.x*tau,bc=rim(cos(a)),g=${LENS[0]}*pow(${(LENS[1]/LENS[0]).toFixed(1)},uv.y),b=bc+g;
 vec2 dir=vec2(cos(a),sin(a));
 shoot(b*dir,g);
 float turn=travel-pi,side=atan(-dot(escaped.xy,dir),escaped.z)-turn;
 frag=vec4(turn+.84*log(1.-bc/b),mod(side+pi,tau)-pi,dot(escaped.xy,vec2(-dir.y,dir.x)),bc);
}`;
// Star kernels of the original, under names that can share any shader.
const skyNames=/\b(pi|tau|sq|gauss|rot|hash|stars|stardust|cirrus|spiral|smallGalaxies|resolvedStars|clusterLight|deepField|sky|starDirection|gas|turb)\b/g;
const starBasics=`const float pi=3.14159265,tau=6.28318531;
float sq(float x){return x*x;}
float gauss(float x){return exp(-x*x);}
mat2 rot(float x){return mat2(cos(x),sin(x),-sin(x),cos(x));}
`;
const cutOut=(a,b)=>{const t=sceneKerrBase(),i=t.indexOf(a),j=t.indexOf(b,i);if(i<0||j<0)throw Error('sky source: '+a);return t.slice(i,j)};
// The star clouds of the galaxy are smooth, so they are baked. Eight bits hold them:
// colour as a square root, with the blue noise of the page against steps.
export const dustSource=size=>`uniform sampler2D gas;uniform vec4 batch;
`+starBasics+cutOut('vec4 stardust(','// The sky points away from')+`
void main(){
 vec2 a=(uv-.5)*vec2(tau,pi);vec3 d=vec3(sin(a.x)*cos(a.y),sin(a.y),cos(a.x)*cos(a.y));
 vec4 c=stardust(d,tau/${size}.);
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 frag=vec4(sqrt(max(c.rgb,0.)*4.),c.a*.25)+(grain-.5)/255.;
}`;
// Stars behind the hole, evaluated for the view at hand so that they stay points.
export function starKernel(){
 return carve(starBasics+cutOut('float hash(vec2 p)','// Closest approach to a finite body')+cutOut('vec3 stars(vec2 p,','// Integrate blue reflected light')+cutOut('vec3 spiral(vec3 ray','vec4 world('),[
  [' vec3 base=starDirection(dir,atan(.204*b));',' vec3 base=starDirection(dir,skyFar);'],
  [' vec3 tangentX=dFdx(v),tangentY=dFdy(v);',' vec3 tangentX=skyStepX,tangentY=skyStepY;'],
  ['int(batch.z)','3'],['int(starCount)','9'],
  // The page fades its stars out at the poles of their chart. Up there a second chart takes over.
  ['vec3 flux=stars(i<3?p:local,spec.x,spec.y,i<3?px:minPx,i<3?cs:tilt)*spec.z;','vec3 flux=(stars(i<3?p:local,spec.x,spec.y,i<3?px:minPx,i<3?cs:tilt)+skyPolar(i<3?v:w,spec.x,spec.y,i<3?px:minPx,i<3?cs:tilt))*spec.z;'],
  [' return folded*visibility+deepField(',' skyTwo=vec2(dot(pin*.82+folded*visibility,vec3(.27,.62,.11)),dot(specks,vec3(.27,.62,.11))*(.80+.21*field));\n return folded*visibility+deepField('],
  [' float deflect=travel-pi;\n float beta=atan(.204*b)-deflect;\n float fov=atan(.204*b);\n float x=dot(escaped.xy,dir);\n vec2 t=rot(-fov)*vec2(x,escaped.z);\n vec3 v=vec3(escaped.xy+(t.x-x)*dir,t.y);\n v.yz=rot(cam.x)*v.yz;\n v.xz=rot(cam.y)*v.xz;\n v.yz=rot(-.20943951)*v.yz;\n',' float deflect=skyTurned,beta=skyFar-deflect;\n vec3 v=skyBehind;\n'],
  [' float px=(.204/(1.+sq(.204*b))+.84/(b*max(.01,b-bc)))/cam.w;\n float minPx=.187/(cam.w*sqrt(1.+sq(.187*b)))+.142*px;\n',' float px=skyFoot.x,minPx=skyFoot.y+.142*px;\n'],
  ['atan(.187*b)','skyNear'],
  ['vec4 band=stardust(w,minPx);','vec4 band=skyDust(w,minPx);'],
  ['vec4 echo=stardust(v,px);','vec4 echo=skyDust(v,px);'],
  ['vec3 ux=dFdx(v),uy=dFdy(v);','vec3 ux=skyStepX,uy=skyStepY;'],
 ]).replaceAll('effects.y','skyScale.w').replaceAll('(cells,','(skyCells,').replace(skyNames,'sky_$1').replace(/vec3 sky_starDirection[^}]*}/,'').replace('vec3 sky_sky(vec2 dir',`vec3 skyPolar(vec3 d,float scale,float limit,float px,float c){
 float k=skyCap*(1.-smoothstep(.03,.29,c));
 return k>0.?k*sky_stars(vec2(atan(d.y,d.z),asin(clamp(d.x,-1.,1.)))/sky_tau+.2,scale,limit,px,length(d.yz)):vec3(0.);
}
vec3 sky_sky(vec2 dir`);
}
// Shader text that is put together on first use, not while the page loads. It can
// be called, and reads as a string wherever it is joined to one.
export const skyText=make=>{let t;const f=()=>t??=make();f.toString=f;f.again=()=>{t=undefined};return f};
// Light from the sky for any shader: rough reflections, fill light and the key light.
export const HEAVEN=2048;
export const skyShade=skyText(()=>`
uniform mat3 skyPlane;    // direction to plane coordinates, third component the cosine to the hole
uniform mat3 skyTurn;     // frame of the hole to the frame of the stars
uniform vec4 skyScale;    // framing of far and near stars, size of the hole, deep sky
uniform vec4 skyLamp;     // key light; blend of the two wide pictures
uniform vec3 skyTilt;     // sine of the pitch, cosine and sine of the yaw
uniform vec4 skyWideA,skyWideB; // layer, age of the lowest row, age per height, tilt since
uniform highp sampler2DArray skyWide;
uniform highp sampler2D skyHeaven;
vec2 skyChart(vec2 p){return p*(2./(${WIDE[0]}+sqrt(${(WIDE[0]**2).toFixed(4)}+${(4*WIDE[1]).toFixed(4)}*dot(p,p))));}
// Impact of a light path, from far away and from behind as well.
float skySlant(float l,float z){return z>1.e-4?min(l/z,1.e4):1.e4;}
vec3 lampLight(){return skyLamp.rgb;}
// Faint light around the hole, at a distance d from its critical curve.
vec3 skyVeil(vec2 dir,float d){
 float x=(d-.98)/1.18,s=skyTilt.x,k=mix(dir.y,(s<0.?-1.:1.)*(skyTilt.z*dir.x+skyTilt.y*dir.y*s),s*s);
 return vec3(.0028,.00255,.00275)*exp(-x*x)*smoothstep(0.,.55,d)*(.55+.52*k);
}
// Radiance of hole and stars all around. lod counts halvings of 652 pixels per radian.
vec3 heavens(vec3 dir,float lod){
 vec3 q=skyPlane*dir;
 float l=max(length(q.xy),1.e-6),b=skySlant(l,q.z);
 float a=atan(skyScale.x*l,q.z)+.84*log(1.-min(1./b,.996));
 vec3 v=skyTurn*vec3(sin(a)*q.xy/l,cos(a));
 vec3 c=textureLod(skyHeaven,vec2(atan(v.x,v.z)*.15915494+.5,asin(clamp(v.y,-1.,1.))*.31830989+.5),max(0.,lod+SKYSTARS)).rgb;
 if(q.z>.02){
  c+=skyVeil(q.xy/l,b-1.);
  vec2 p=q.xy/q.z,at=skyChart(p);float s=dot(at,at)*${WIDE[1]},k=max(.02,1.-s),e=1.+dot(p,p)*skyScale.z*skyScale.z;
  float edge=1.-smoothstep(.911,.958,dot(at,at));
  if(edge>0.){
   float m=max(0.,lod+log2(float(textureSize(skyWide,0).x)*SKYWIDE*k*sqrt(k/(1.+s))*sqrt(e*sqrt(e))/skyScale.z));
   at=at*.5+.5;
   vec4 G=mix(textureLod(skyWide,vec3(at,skyWideA.x),m),textureLod(skyWide,vec3(at,skyWideB.x),m),skyLamp.w);
   c=mix(c,c*G.a+G.rgb,edge);
  }
 }
 return c;
}
`.replace('SKYSTARS',(Math.log2(HEAVEN/4096)).toFixed(2)).replace('SKYWIDE',(1/2/WIDE[0]/652).toFixed(8)));
// The sharp view, for the pixel's own ray.
const skySharp=()=>(`
uniform mat3 skyToA,skyToB; // plane to the pictures before and after
uniform vec4 skyFilmA,skyFilmB; // part in use, lowest direction, layer
uniform vec4 skyMix;      // blend; tilt, yaw and seconds from A to B
uniform mat3 skyBack;     // plane to direction, one frame ago
uniform vec4 skyStep;     // blend of one frame, place between the two lens maps, texels of a picture
uniform vec4 skyEye;      // view axis, tangent per pixel
uniform vec2 skyVeer;     // yaw since the two wide pictures
uniform vec3 skySwing;    // turn of the starry sky in one frame
uniform highp sampler2D skyBefore,skyAfter;
uniform highp sampler2DArray skyDrift,skyFlow;
uniform mediump sampler2DArray skyDusts;
uniform highp sampler3D skyCells; // noise of the dark lanes, finer than any map of them
uniform highp sampler2DArray skyLens; // at two pitches
uniform sampler2D sky_gas,sky_turb;
vec3 skyWas;              // direction of the same gas or star one frame ago
float skyRest=0.;         // share that no sharp picture covers
float skyFar,skyNear,skyTurned;
vec2 skyFoot;
vec3 skyBehind,skyStepX,skyStepY;
float skyCap;             // stars at the poles of their chart
vec2 skyTwo;              // light of the far and of the near stars
float skySkew=0.;         // in a jump: how much of the sky a pixel holds, in radians, 0 without
float skySoft=0.;         // and no sharp picture fits any more
vec3 skyAcross,skyUp;     // to the lines of sight beside this one
vec3 skyStir=vec3(0.);    // how far the star here has moved in one frame, in plane coordinates
vec4 skyDust(vec3 d,float px){
 vec4 c=textureLod(skyDusts,vec3(atan(d.x,d.z)*.15915494+.5,asin(clamp(d.y,-1.,1.))*.31830989+.5,0.),log2(px*.15915494*float(textureSize(skyDusts,0).x)));
 return vec4(c.rgb*c.rgb*.25,c.a*4.);
}
vec3 sky_starDirection(vec2 dir,float angle){return skyTurn*vec3(sin(angle)*dir,cos(angle));}
// The bend of light depends on the pitch, since the hole spins. Read between two maps, the
// stars glide while it tilts.
vec4 skyBent(vec2 at){
 vec4 a=textureLod(skyLens,vec3(at,0.),0.),b=textureLod(skyLens,vec3(at,1.),0.);
 b.y+=6.28318531*round((a.y-b.y)*.15915494);
 return mix(a,b,skyStep.y);
}
// Where a view ray ends up among the stars.
vec3 skyLensed(vec3 q,out float turned,out float bc){
 float l=max(length(q.xy),1.e-6),b=skySlant(l,q.z);
 vec2 dir=q.xy/l;
 float at=atan(dir.y,dir.x)*.15915494;
 bc=skyBent(vec2(at,.5)).a;
 vec4 e=skyBent(vec2(at,clamp(log(max(b-bc,${LENS[0]})*${1/LENS[0]}.)*${(1/Math.log(LENS[1]/LENS[0])).toFixed(6)},0.,1.)));
 turned=(e.x-.84*log(1.-min(bc/b,1.-${LENS[0]})));
 float a=atan(skyScale.x*l,q.z)-turned-e.y,k=sqrt(max(0.,1.-e.z*e.z));
 return skyTurn*vec3(sin(a)*k*dir+e.z*vec2(-dir.y,dir.x),cos(a)*k);
}
`+starKernel()+`
// The near stars bend less.
vec3 skyNearer(vec3 q,float turned){float l=max(length(q.xy),1.e-6),a=atan(skyScale.y*l,q.z)-.165*turned;return skyTurn*vec3(sin(a)*q.xy/l,cos(a));}
// Pixels along both steps to where a star was before the sky turned.
vec2 skyStirred(vec3 v,vec3 X,vec3 Y){
 vec3 D=cross(skySwing,v);
 float A=dot(X,X),B=dot(X,Y),C=dot(Y,Y),m=1.e-3*(A+C)+1.e-12;A+=m;C+=m;
 vec2 e=vec2(dot(X,D),dot(Y,D)),o=vec2(C*e.x-B*e.y,A*e.y-B*e.x)/max(A*C-B*B,1.e-24);
 return o*min(1.,80./max(1.e-3,length(o)));
}
vec3 skyStars(vec3 dir){
 vec3 q=skyPlane*dir;
 float l=max(length(q.xy),1.e-6),bc,bo;
 skyBehind=skyLensed(q,skyTurned,bc);
 float b=skySlant(l,q.z);
 if(b-bc<=.006)return q.z>0.?skyVeil(q.xy/l,b-bc):vec3(0.);
 float c=max(.1,dot(dir,skyEye.xyz)),a=c*c*skyEye.w,w_=c*skyEye.w;
 vec3 t=normalize(cross(dir,abs(dir.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),n=cross(t,dir);
 if(skySkew>0.){a=w_=skySkew;t=skyAcross/a;n=skyUp/a;}
 vec3 qx=q+skyPlane*t*a,qy=q+skyPlane*n*a;float ox,oy;
 skyStepX=skyLensed(qx,ox,bo)-skyBehind;
 skyStepY=skyLensed(qy,oy,bo)-skyBehind;
 skyFar=atan(skyScale.x*l,q.z);skyNear=atan(skyScale.y*l,q.z);skyCap=smoothstep(.7,1.,skyFar);
 float z=skyScale.z;
 skyFoot.x=a*(skyScale.x/z/(q.z*q.z+l*l*skyScale.x*skyScale.x)+(q.z>0.?.84/(z*l*l)*b/max(.01,b-bc):0.));
 skyFoot.y=w_*skyScale.y/z/sqrt(q.z*q.z+l*l*skyScale.y*skyScale.y);
 vec3 lit=max(sky_sky(q.xy/l,bc,b),vec3(0.))+(q.z>0.?skyVeil(q.xy/l,b-bc):vec3(0.));
 if(dot(skySwing,skySwing)>0.){
  // Two layers of stars move apart near the hole. The brighter one counts.
  vec2 o;
  if(skyTwo.x>skyTwo.y)o=skyStirred(skyBehind,skyStepX,skyStepY);
  else{vec3 w=skyNearer(q,skyTurned);o=skyStirred(w,skyNearer(qx,ox)-w,skyNearer(qy,oy)-w);}
  skyStir=skyPlane*((t*o.x+n*o.y)*a);
 }
 return lit;
}
// Bicubic in five taps. s is .5 for the interpolating kernel, more is crisper.
// The light of the taps comes along, the middle one on its own.
vec4 skyFilmed(highp sampler2D film,vec2 uv,float s,out vec4 ring,out float core){
 vec2 n=skyStep.zw,q=uv*n-.5,i=floor(q),f=q-i,f2=f*f,f3=f2*f;
 vec2 a=s*(2.*f2-f-f3),b=1.+(s-3.)*f2+(2.-s)*f3,c=s*f+(3.-2.*s)*f2+(s-2.)*f3,d=s*(f3-f2),bc=b+c;
 vec2 x0=(i-.5)/n,x1=(i+.5+c/bc)/n,x2=(i+2.5)/n;
 float w0=bc.x*a.y,w1=a.x*bc.y,w2=bc.x*bc.y,w3=d.x*bc.y,w4=bc.x*d.y;
 vec4 d0=textureLod(film,vec2(x1.x,x0.y),0.),l=textureLod(film,vec2(x0.x,x1.y),0.),m=textureLod(film,x1,0.),r=textureLod(film,vec2(x2.x,x1.y),0.),u=textureLod(film,vec2(x1.x,x2.y),0.);
 const vec3 W=vec3(.27,.62,.11);
 ring=vec4(dot(d0.rgb,W),dot(l.rgb,W),dot(r.rgb,W),dot(u.rgb,W))+.02;core=dot(m.rgb,W)+.02;
 // Beside light this strong the kernel would swing down to black.
 return max((d0*w0+l*w1+m*w2+r*w3+u*w4)/(w0+w1+w2+w3+w4),.7*min(m,min(min(d0,l),min(r,u))));
}
// Two pictures never agree in every grain, so a blend of them is flatter than either, and
// the sharpness would pulse with their rhythm. This is the contrast that got lost, as a factor.
float skyGrain(float light,vec4 a,float a0,vec4 b,float b0,float w){
 const vec4 one=vec4(1.);
 float round_=(1.-w)*dot(a,one)+w*dot(b,one);
 a=log(a);a0=log(a0);b=log(b);b0=log(b0);
 float p=(dot(a,one)+a0)*.2,q=(dot(b,one)+b0)*.2;a-=p;a0-=p;b-=q;b0-=q;
 float aa=dot(a,a)+a0*a0,bb=dot(b,b)+b0*b0,ab=dot(a,b)+a0*b0,v=1.-w;
 float gain=min(2.,sqrt((v*aa+w*bb+.002)/(max(0.,v*v*aa+w*w*bb+2.*v*w*ab)+.002)));
 return clamp(pow((light+.02)*4./round_,gain-1.),.5,2.);
}
// One where a picture holds complete data, falling to zero at its border.
float skyHeld(vec3 u,vec4 film,float y){
 if(u.z<=1.e-4)return 0.;
 vec2 t=u.xy/u.z,e=min(t,film.xy-t)*skyStep.zw;
 return smoothstep(2.,18.,min(e.x,e.y))*smoothstep(0.,.012,y-film.z);
}
// The level of the wide picture for a pixel that holds so many radians, as heavens() has it.
float skyLevel(vec2 p,float px){
 vec2 at=skyChart(p);float s=dot(at,at)*${WIDE[1]},k=max(.02,1.-s),e=1.+dot(p,p)*skyScale.z*skyScale.z;
 return max(0.,log2(px*652.*float(textureSize(skyWide,0).x)*SKYWIDE*k*sqrt(k/(1.+s))*sqrt(e*sqrt(e))/skyScale.z));
}
// The wide picture, up to a second old, where its gas is by now. Followed back in four
// steps: in one, strands would fold over wherever two layers pass each other.
vec4 skyWidely(vec2 p,vec4 v,vec2 w,float veer,vec4 W){
 float t=W.y+W.z*(skyChart(p).y*.5+.5);
 for(int i=0;i<4;i++){
  if(i>0){vec3 at=vec3(skyChart(p)*.5+.5,0.);v=textureLod(skyFlow,at,0.);w=textureLod(skyFlow,at+vec3(0.,0.,1.),0.).xy;}
  p-=.25*(v.xy*t+v.zw*W.w+w*veer);
 }
 return textureLod(skyWide,vec3(skyChart(p)*.5+.5,W.x),skySkew>0.?skyLevel(p,skySkew):0.);
}
// The gas in front of a direction: light, and what it lets through.
vec4 skyGas(vec3 q,float y){
 vec4 none=vec4(0.,0.,0.,1.);
 if(q.z<.02)return none;
 vec2 p=q.xy/q.z,at=skyChart(p);
 // The gas thins out before the border of the wide picture.
 float edge=1.-smoothstep(.911,.958,dot(at,at));
 if(edge<=0.)return none;
 vec4 v=textureLod(skyFlow,vec3(at*.5+.5,0.),0.);vec2 w=textureLod(skyFlow,vec3(at*.5+.5,1.),0.).xy;
 vec3 a=skyToA*vec3(p,1.),b=skyToB*vec3(p,1.);
 float A=skyHeld(a,skyFilmA,y),B=skyHeld(b,skyFilmB,y);
 // Measured between the two pictures where both hold, from the orbits elsewhere.
 vec4 d=(v.xy*skyMix.w+v.zw*skyMix.y+w*skyMix.z).xyxy;float two=0.;
 if(min(A,B)>0.){
  vec3 at=vec3(b.xy/b.z,2.*skyFilmB.w);
  d=mix(d,textureLod(skyDrift,at,0.),min(A,B));two=textureLod(skyDrift,at+vec3(0.,0.,1.),0.).x*min(A,B);
 }
 A*=(1.-skyMix.x)*(1.-skySoft);B*=skyMix.x*(1.-skySoft);
 float s=.5+SKYEDGE*skyMix.x*(1.-skyMix.x);
 // Where the two motions part, both are tried. A thin bright thing like the
 // ring shows up twice under the wrong one, so every pixel checks for itself.
 vec3 far=skyToA*vec3(d.xy-d.zw,0.);
 bool both=A>0.&&B>0.&&length(far.xy/a.z*skyStep.zw)>.8;
 vec4 c=vec4(0.);float all=0.,best=0.;vec2 go=two>.5?d.zw:d.xy;
 for(int i=0;i<2;i++){
  if(!both&&(i==0)==(two>.5))continue;
  vec2 D=i==0?d.xy:d.zw;
  vec3 x=a-skyToA*vec3(D*skyMix.x,0.),z=b+skyToB*vec3(D*(1.-skyMix.x),0.);vec4 f=vec4(0.),g=f,fr,gr;float f0,g0;
  if(A>0.)f=skyFilmed(skyBefore,x.xy/x.z,s,fr,f0);
  if(B>0.)g=skyFilmed(skyAfter,z.xy/z.z,s,gr,g0);
  float k=1.;
  if(both){float e=dot(abs(f-g),vec4(.27,.62,.11,.05))/(dot(f+g,vec4(.27,.62,.11,.05))+.01);k=(.04+(i==0?1.-two:two))/(.01+e*e);if(k>best){best=k;go=D;}}
  vec4 h=A*f+B*g;
  if(A>0.&&B>0.)h.rgb*=skyGrain(dot(h.rgb,vec3(.27,.62,.11))/(A+B),fr,f0,gr,g0,B/(A+B));
  c+=k*h;all+=k;
 }
 c/=max(all,1.e-6);
 // What was seen here one frame ago follows the motion that this very pixel shows.
 skyWas.xy=go*skyStep.x;
 float rest=1.-A-B;skyRest=rest;
 if(rest>.002){
  vec4 far=skyWidely(p,v,w,skyVeer.x,skyWideA);
  if(skyLamp.w>0.)far=mix(far,skyWidely(p,v,w,skyVeer.y,skyWideB),skyLamp.w);
  c+=rest*far;
 }
 return mix(none,vec4(c.rgb,min(c.a,1.)),edge);
}
// After skyGas and skyStars: turns skyWas into the direction this pixel had one
// frame ago. Gas and stars move apart, so what gives most of the light decides.
// Through a mere haze the stars lead, or each would drag a tail.
void skyMoved(vec3 q,vec4 gas,vec3 far){
 float g=dot(gas.rgb,vec3(.27,.62,.11)),k=smoothstep(.35,.65,g/(g+dot(far,vec3(.27,.62,.11))+.02*gas.a*gas.a+1.e-5));
 skyWas=normalize(skyBack*(q-vec3(skyWas.xy*k*q.z,0.)+skyStir*(1.-k)));
}
`).replace('SKYEDGE',sky.edge.toFixed(2)).replace('SKYWIDE',(1/2/WIDE[0]/652).toFixed(8));
// Everything: what the pass that draws the sky needs.
export const skyShape=skyText(()=>skyShade()+skySharp());
// The starry sky without hole or gas, in the frame of the stars, for reflections.
export const heavenSource=()=>skyShape()+`
void main(){
 vec2 a=(uv-.5)*vec2(sky_tau,sky_pi);vec3 d=vec3(sin(a.x)*cos(a.y),sin(a.y),cos(a.x)*cos(a.y));
 float px=sky_tau/${HEAVEN}.;
 skyTurned=0.;skyCap=1.;skyBehind=d;skyFar=skyNear=acos(clamp(d.z,-1.,1.));skyFoot=vec2(px);
 vec3 t=normalize(cross(d,abs(d.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.)));
 skyStepX=t*px;skyStepY=cross(t,d)*px;
 frag=vec4(clamp(sky_sky(d.xy/max(1.e-6,length(d.xy)),0.,1.e3),0.,60.),1.);
}`;
// Where light paths first meet the gas from either side, over the wide chart. What one sees
// is not the middle plane but a surface above it, at a height that grows with the distance
// (fitted to tilting pictures from above and below). Close to edge on, that surface moves by
// up to a fifth more than the plane when the hole tilts.
export const FLOW=512;
export const hitSource=()=>carve(raySourceBare(),[
 [' int count=0;',' int count=0;float face=sn<0.?-1.:1.,lid=min(FACELID*(sn<0.?.5:1.),.6*abs(sn));'],
 ['   if(end.w*y.w<=0. && y.w!=0.){','   if(face*y.w>lid && face*end.w<=lid){'],
 ['float t=clamp(y.w/(y.w-end.w),0.,1.);','float t=clamp((y.w-face*lid)/(y.w-end.w),0.,1.);'],
 ['t=clamp(t+p.w/(y.w-end.w),0.,1.);','t=clamp(t+(p.w-face*lid)/(y.w-end.w),0.,1.);'],
 ['t=clamp(t-p.w/(h*slopeZ),0.,1.);','t=clamp(t-(p.w-face*lid)/(h*slopeZ),0.,1.);'],
 ['split=t;count++;','split=t;count++;face=-face;'],
]).replace('FACELID',sky.lid.toFixed(3))+`
layout(location=1) out vec4 second;
void main(){
 vec2 xy=aim(uv*frame.xy);float b=max(1.e-5,length(xy));
 shoot(xy,b-rim(xy.x/b));
 frag=h1;second=h2;
}`;
// How the picture of a parcel of gas moves over the plane. First layer: xy per
// second of its orbit, zw per radian of tilt. Second: xy per radian of yaw, and
// the orbital rates of the two crossings. Then each crossing on its own: xy per
// radian of yaw, zw per radian of tilt. Both invert the map from the plane to
// orbit coordinates, measured at one pose and at a second one tilted by a bit.
export const flowSource=()=>`
uniform sampler2D first,second,tilted,tilted2,criticalMap;
uniform vec4 hole,orbit; // orbit: lag, tilt step, chart size, rate
uniform vec2 deck; // how much farther out the near side is dense, how much less far the other one
layout(location=1) out vec4 veer;
layout(location=2) out vec4 front;
layout(location=3) out vec4 back;
const float massBH=.19245008973,pi=3.14159265,tau=6.28318531;
float rateAt(float l){float v=exp(-1.5*l);return v/max(.38,1.+hole.x*.30652*v);}
float lagOf(vec4 h){
 const float rs=2.*massBH;
 float r=1./h.x,rm=rs-hole.z;
 return .253*orbit.x*(h.y-(r+rs/(hole.z-rm)*(hole.z*log(max(.00001,(r-hole.z)/rs))-rm*log(max(.00001,(r-rm)/rs)))));
}
float speed(float l){return orbit.w*rateAt(l);}
vec2 place(vec4 h){float l=-log(1.27*max(h.x,1.e-4));return vec2(l,h.z+speed(l)*lagOf(h));}
vec2 gap(vec2 a,vec2 b){vec2 d=a-b;d.y=mod(d.y+pi,tau)-pi;return d;}
// The motion goes on some way beyond the last of the gas, so that nothing tears at its edge.
bool there(vec4 h){return h.x>.1&&h.x*hole.z<.999;}
// What a layer lets through at a radius, half of the light at halfway. Measured from
// pictures: the flatter one looks at the near side, the farther out it hides what lies behind.
float clear(float r,float halfway){float w=1.45+.3*max(0.,halfway-4.87);return smoothstep(halfway-w,halfway+w,r);}
vec4 solve(sampler2D m,sampler2D t,ivec2 i,mat2 toPlane,out float seen,out vec2 round_){
 vec4 h=texelFetch(m,i,0);seen=0.;round_=vec2(0.);
 if(!there(h))return vec4(0.);
 vec4 l=texelFetch(m,i-ivec2(1,0),0),r=texelFetch(m,i+ivec2(1,0),0),d=texelFetch(m,i-ivec2(0,1),0),u=texelFetch(m,i+ivec2(0,1),0),q=texelFetch(t,i,0);
 vec2 c=place(h),x,y;
 bool L=there(l),R=there(r),D=there(d),U=there(u);
 if(!(L||R)||!(D||U))return vec4(0.);
 x=L&&R?.5*gap(place(r),place(l)):R?gap(place(r),c):gap(c,place(l));
 y=D&&U?.5*gap(place(u),place(d)):U?gap(place(u),c):gap(c,place(d));
 // Damped inverse: near a fold the picture of a parcel has no single motion.
 mat2 J=mat2(x,y),Jt=transpose(J),N=Jt*J;
 float mu=1.e-7+3.e-3*(N[0][0]+N[1][1]);N[0][0]+=mu;N[1][1]+=mu;
 mat2 I=inverse(N)*Jt;
 seen=1.;
 round_=toPlane*(I*vec2(0.,1.));
 vec2 go=round_*speed(c.x),lean=there(q)?-(toPlane*(I*gap(place(q),c)))/orbit.y:vec2(0.);
 return vec4(go,lean);
}
void main(){
 ivec2 i=ivec2(gl_FragCoord.xy);
 vec2 c=uv*2.-1.;float s=dot(c,c)*${WIDE[1]},k=max(.02,1.-s);
 // Derivative of the chart, per texel.
 mat2 to=${WIDE[0]}*2./orbit.z*(mat2(1./k)+mat2(c*c.x,c*c.y)*(2.*${WIDE[1]}/(k*k)));
 vec2 p=c*${WIDE[0]}/k;float b=max(1.e-5,length(p));
 float s1,s2;vec2 w1,w2;
 vec4 a=solve(first,tilted,i,to,s1,w1),z=solve(second,tilted2,i,to,s2,w2);
 if(s2<.5){z=a;w2=w1;}
 vec4 h=texelFetch(first,i,0);
 // The brighter layer counts. One changes into the other smoothly, since a
 // jump in the motion would break strands of gas.
 float r1=1./max(.01,h.x),r2=1./max(.01,texelFetch(second,i,0).x),side=sin(h.z),halfway=4.87+side*(side>0.?deck.x:deck.y);
 float w=s1*(1.-clear(r1,halfway)),l1=w*exp(-.9*r1),l2=s2*exp(-.9*r2)*(1.-clear(r2,4.87))*(1.-w),k1=smoothstep(.15,.85,l1*l1/max(1.e-20,l1*l1+l2*l2));
 float held=max(s1*(1.-smoothstep(6.6,9.,r1*4.87/max(4.87,halfway))),s2*(1.-smoothstep(6.6,9.,r2)));
 vec4 v=mix(z,a,k1)*held;vec2 e=mix(w2,w1,k1)*held;
 float d=abs(b-textureLod(criticalMap,vec2((512.5+512.*p.x/b)/1025.,.5),0.).r);
 // The ring itself stands still, down to where the near side of the disk hides it. This
 // motion carries the wide picture for up to a second, and would bend the ring or fray it.
 float still=mix(smoothstep(.01,.1,d),1.,w*smoothstep(.5,.9,side));v*=still;e*=still;
 // No parcel outruns the inner orbits.
 v.xy*=min(1.,.3/max(1.e-5,length(v.xy)));v.zw*=min(1.,4./max(1.e-5,length(v.zw)));
 frag=v;
 veer=vec4(e*min(1.,6./max(1.e-5,length(e))),s1*speed(place(h).x),s2*speed(place(texelFetch(second,i,0)).x));
 front=vec4(w1*min(1.,6./max(1.e-5,length(w1))),a.zw*min(1.,4./max(1.e-5,length(a.zw))));
 // Behind the first crossing lies the second, or the ring, which stands still.
 back=vec4(w2*min(1.,6./max(1.e-5,length(w2))),z.zw*min(1.,4./max(1.e-5,length(z.zw))))*smoothstep(.004,.037,d);
}`;

// The orbits only give first guesses. Several layers of gas cross each other
// at different speeds, so the motion that the eye would follow is measured
// from the pictures, by least squares on log light, coarse to fine. That is
// done twice, once from each of the two foremost crossings of the disk.
export const CELL=8;
export const lumenSource=`uniform highp sampler2D half_;uniform vec4 pick; // texel
void main(){
 vec2 d=pick.xy;vec3 c=vec3(0.);
 for(int i=0;i<4;i++)c+=textureLod(half_,uv+d*vec2(i&1,i>>1)-.5*d,0.).rgb;
 frag=vec4(log2(.02+dot(c,vec3(.0675,.155,.0275))),0.,0.,1.);
}`;
export const tensorSource=`uniform vec4 frame;uniform highp sampler2DArray lumen,skyFlow;uniform sampler2D before;
uniform mat3 toA,toB;      // plane to the two pictures
uniform vec4 pair,cell,held; // layers, seconds, tilt between; size of a cell, reach, yaw between, use before
uniform vec4 which; // crossing
layout(location=1) out vec4 second;
`+skyAim+`
vec2 chart(vec2 p){return p*(2./(${WIDE[0]}+sqrt(${(WIDE[0]**2).toFixed(4)}+${(4*WIDE[1]).toFixed(4)}*dot(p,p))));}
float at(vec3 u,float layer){return textureLod(lumen,vec3(u.xy/u.z,layer),0.).r;}
bool out_(vec2 a,vec2 b){return min(min(a.x,a.y),min(b.x,b.y))<.004||a.x>held.x-.004||a.y>held.y-.004||b.x>held.z-.004||b.y>held.w-.004;}
void main(){
 vec2 c=uv*frame.xy,p=aim(c),jx=.5*(aim(c+vec2(1.,0.))-aim(c-vec2(1.,0.))),jy=.5*(aim(c+vec2(0.,1.))-aim(c-vec2(0.,1.)));
 vec2 k=chart(p)*.5+.5,D;
 if(cell.w>.5){vec4 e=textureLod(before,uv,0.);D=which.x<.5?e.xy:e.zw;}
 else{vec4 g=textureLod(skyFlow,vec3(k,1.),0.),f=textureLod(skyFlow,vec3(k,which.x<.5?2.:3.),0.);D=f.xy*((which.x<.5?g.z:g.w)*pair.z+cell.z)+f.zw*pair.w;}
 mat2x3 A=mat2x3(toA*vec3(jx,0.),toA*vec3(jy,0.)),B=mat2x3(toB*vec3(jx,0.),toB*vec3(jy,0.));
 vec3 a0=toA*vec3(p-.5*D,1.),b0=toB*vec3(p+.5*D,1.);
 frag=vec4(0.);second=vec4(0.,0.,D);
 if(a0.z<1.e-4||b0.z<1.e-4)return;
 vec2 X=vec2(cell.y,0.),Y=vec2(0.,cell.y);
 vec3 S=vec3(0.);vec2 q=vec2(0.);
 for(int j=0;j<4;j++)for(int i=0;i<4;i++){
  vec2 o=(vec2(i,j)-1.5)*cell.x*.25;
  vec3 a=a0+A*o,b=b0+B*o;
  vec2 ea=a.xy/a.z,eb=b.xy/b.z;
  if(out_(ea,eb))continue;
  vec2 G=.25/cell.y*vec2(at(a+A*X,pair.x)-at(a-A*X,pair.x)+at(b+B*X,pair.y)-at(b-B*X,pair.y),
                         at(a+A*Y,pair.x)-at(a-A*Y,pair.x)+at(b+B*Y,pair.y)-at(b-B*Y,pair.y));
  float e=at(b,pair.y)-at(a,pair.x),w=1./(1.+4.*e*e);
  S+=w*vec3(G.x*G.x,G.x*G.y,G.y*G.y);q+=w*G*e;
 }
 frag=vec4(S,1.)*.0625;second=vec4(q*.0625,D);
}`;
export const solveSource=`uniform vec4 frame,most;uniform sampler2D S0,S1;
`+skyAim+`
void main(){
 ivec2 x=ivec2(gl_FragCoord.xy),n=textureSize(S0,0)-1;
 vec2 o=uv*frame.xy,jx=.5*(aim(o+vec2(1.,0.))-aim(o-vec2(1.,0.))),jy=.5*(aim(o+vec2(0.,1.))-aim(o-vec2(0.,1.))),D=texelFetch(S1,x,0).zw;
 mat2 J=mat2(jx,jy),I=inverse(J);
 vec3 S=vec3(0.);vec2 q=vec2(0.);float t=0.;
 for(int j=-2;j<3;j++)for(int i=-2;i<3;i++){
  ivec2 y=clamp(x+ivec2(i,j),ivec2(0),n);vec3 s=texelFetch(S0,y,0).xyz;vec4 e=texelFetch(S1,y,0);
  // Everything relative to the guess of this cell.
  vec2 d=I*(e.zw-D);float w=exp(-.28*float(i*i+j*j)-dot(d,d)*.008);
  S+=w*s;q+=w*(e.xy-vec2(s.x*d.x+s.y*d.y,s.y*d.x+s.z*d.y));t+=w;
 }
 S/=t;q/=t;
 float mu=.02*(S.x+S.z)+.0002,a=S.x+mu,c=S.z+mu,N=max(1.e-12,a*c-S.y*S.y);
 vec2 d=-vec2(c*q.x-S.y*q.y,a*q.y-S.y*q.x)/N;
 d*=min(1.,most.x/max(1.e-5,length(d)));
 frag=(D+J*d).xyxy;
}`;
// Both motions, and how much the second one fits better. The view dissolves
// between the two results. Bending one motion into the other would tear strands.
// Two pictures packed into one, see render/pair.js.
export const choiceSource=`uniform vec4 frame,pair,cell,held;uniform highp sampler2DArray lumen;uniform sampler2D before;uniform mat3 toA,toB;
`+pairShape+skyAim+`
const ivec2 at4[5]=ivec2[5](ivec2(0),ivec2(2,0),ivec2(-2,0),ivec2(0,2),ivec2(0,-2));
float at(vec3 u,float layer){return textureLod(lumen,vec3(u.xy/u.z,layer),0.).r;}
void main(){
 vec2 c=uv*frame.xy,p=aim(c),jx=.5*(aim(c+vec2(1.,0.))-aim(c-vec2(1.,0.))),jy=.5*(aim(c+vec2(0.,1.))-aim(c-vec2(0.,1.)));
 ivec2 x0=ivec2(gl_FragCoord.xy),n0=textureSize(before,0)-1;vec4 D=vec4(0.);
 mat2x3 A=mat2x3(toA*vec3(jx,0.),toA*vec3(jy,0.)),B=mat2x3(toB*vec3(jx,0.),toB*vec3(jy,0.));
 vec2 off=vec2(0.);
 for(int n=0;n<2;n++){off[n]=9.;for(int k=0;k<5;k++){
  // Where a cell went astray, what a neighbour found fits better.
  vec4 t4=texelFetch(before,clamp(x0+at4[k],ivec2(0),n0),0);
  vec2 T=n==0?t4.xy:t4.zw;vec3 a0=toA*vec3(p-.5*T,1.),b0=toB*vec3(p+.5*T,1.);float e=0.,m=0.;
  if(a0.z>1.e-4&&b0.z>1.e-4)for(int j=0;j<5;j++)for(int i=0;i<5;i++){
   vec2 o=(vec2(i,j)-2.)*cell.x*.5;vec3 a=a0+A*o,b=b0+B*o;vec2 x=a.xy/a.z,y=b.xy/b.z;
   if(min(min(x.x,x.y),min(y.x,y.y))<.004||x.x>held.x-.004||x.y>held.y-.004||y.x>held.z-.004||y.y>held.w-.004)continue;
   float w=exp(-.3*dot(vec2(i,j)-2.,vec2(i,j)-2.));e+=w*min(1.,abs(at(b,pair.y)-at(a,pair.x)));m+=w;
  }
  e=m>1.?e/m:1.;if(k>0)e=e*1.25+.01;
  if(e<off[n]){off[n]=e;if(n==0)D.xy=T;else D.zw=T;}
 }}
 two=pairOf(D,vec4(smoothstep(-.25,.35,(off.x-off.y)/(off.x+off.y+.03)),0.,0.,1.));
}`;
// A picture is traced on every other pixel, like a chequered board, and the
// board swaps from picture to picture. The gaps take their fine detail from
// the picture before, moved along with the gas, as far as that agrees with
// the pixels around the gap. Where nothing moves the result is exact.
export const joinSource=()=>`uniform vec4 frame,held,pair,look; // held: extent before, valid, nothing moved; look: texel, layer here
uniform mat3 toA;uniform highp sampler2D half_,film;uniform highp sampler2DArray skyDrift;
`+skyAim+`
vec4 now(ivec2 t){t=clamp(t,ivec2(0),ivec2(frame.zw)-1);return texelFetch(half_,ivec2(t.x>>1,t.y),0);}
vec4 old(vec2 uv){
 vec2 n=1./look.xy,q=uv*n-.5,i=floor(q),f=q-i,f2=f*f,f3=f2*f;
 vec2 a=.5*(2.*f2-f-f3),b=1.-2.5*f2+1.5*f3,c=.5*f+2.*f2-1.5*f3,d=.5*(f3-f2),bc=b+c;
 vec2 x0=(i-.5)/n,x1=(i+.5+c/bc)/n,x2=(i+2.5)/n;
 float w0=bc.x*a.y,w1=a.x*bc.y,w2=bc.x*bc.y,w3=d.x*bc.y,w4=bc.x*d.y;
 vec4 o=textureLod(film,vec2(x1.x,x0.y),0.),l=textureLod(film,vec2(x0.x,x1.y),0.),m=textureLod(film,x1,0.),r=textureLod(film,vec2(x2.x,x1.y),0.),u=textureLod(film,vec2(x1.x,x2.y),0.);
 return max((o*w0+l*w1+m*w2+r*w3+u*w4)/(w0+w1+w2+w3+w4),.7*min(m,min(min(o,l),min(r,u))));
}
// Compared as logarithms: a difference of light would leave black dots in bright gas.
vec4 dim(vec4 v){return vec4(log(max(v.rgb,0.)+.02),v.a);}
vec4 lit(vec4 v){return vec4(max(exp(v.rgb)-.02,0.),clamp(v.a,0.,1.));}
void main(){
 ivec2 t=ivec2(gl_FragCoord.xy);
 bool seen=((t.x^t.y^int(comb))&1)==1;
 // The nearest traced pixels: beside a gap, across the corners of one that was traced itself.
 ivec2 e1=ivec2(1,seen?1:0),e2=ivec2(seen?-1:0,1);
 vec4 l0=now(t-e1),r0=now(t+e1),d0=now(t-e2),u0=now(t+e2),n0=seen?now(t):l0;
 if(l0==r0&&d0==u0&&l0==d0&&n0==l0){frag=l0;return;}
 vec4 L=dim(l0),R=dim(r0),D=dim(d0),U=dim(u0),lo=min(min(L,R),min(D,U)),hi=max(max(L,R),max(D,U));
 // Without history, along the direction of the lesser change.
 const vec4 W=vec4(.27,.62,.11,.5);
 vec4 dx=(L-R)*W,dy=(D-U)*W;float gx=dot(dx,dx)+1.e-3,gy=dot(dy,dy)+1.e-3,k=gy/(gx+gy);
 vec4 c=dim(.5*mix(d0+u0,l0+r0,k));
 if(seen&&held.z<.5){frag=n0;return;}
 if(held.z>.5){
  vec2 at=vec2(t)+.5;
  vec3 q=vec3(chartX.xy*at.x+chartY.xy*at.y+chartZ.xy,chartX.z*at.x+chartY.z*at.y+chartZ.z);
  vec2 p=q.xy/q.z;
  vec4 M=textureLod(skyDrift,vec3(at*look.xy,look.z),0.);
  vec3 a=toA*vec3(p-(textureLod(skyDrift,vec3(at*look.xy,look.z+1.),0.).x>.5?M.zw:M.xy),1.);
  vec2 u=a.xy/a.z,e=min(u,held.xy-u)/look.xy;
  bool ok=a.z>1.e-4&&min(e.x,e.y)>2.;
  if(seen){
   // One ray per pixel leaves thin strands dotted. The mean with what the picture before
   // saw of the same gas is smooth.
   frag=n0;if(!ok)return;
   vec4 n=dim(n0);lo=min(lo,n);hi=max(hi,n);
   frag=mix(lit(clamp(dim(old(u)),lo-.2*(hi-lo),hi+.8*(hi-lo))),n0,FRESH);
   return;
  }
  if(ok){
   // The step from pixel to pixel, there.
   vec3 px=toA*(chartX.xyz-vec3(p,1.)*chartX.z)/q.z,py=toA*(chartY.xyz-vec3(p,1.)*chartY.z)/q.z;
   vec2 X=(px.xy-u*px.z)/a.z,Y=(py.xy-u*py.z)/a.z;
   vec4 l1=old(u-X),r1=old(u+X),d1=old(u-Y),u1=old(u+Y),l=dim(l1),r=dim(r1),d=dim(d1),o=dim(u1),m=dim(old(u));
   vec4 E=abs(l-L)+abs(r-R)+abs(d-D)+abs(o-U),V=abs(L-R)+abs(D-U)+abs(L+R-D-U)+abs(l-r)+abs(d-o)+abs(l+r-d-o);
   float off=dot(E,W)/(dot(V,W)+.05),sure=1./(1.+pow(off*TRUST,2.));
   // Grain that no longer fits still looks like the grain around it, so most of it stays.
   vec4 slack=(.3+SLACK*sure)*(hi-lo);
   c=held.w>.5?m:clamp(c+(m-dim(.5*mix(d1+u1,l1+r1,k)))*(.7+.3*sure),lo-.35*slack,hi+slack);
  }
 }
 frag=lit(c);
}`.replace('FRESH',sky.fresh.toFixed(2)).replace('TRUST',sky.trust.toFixed(2)).replace('SLACK',sky.slack.toFixed(2));
// How far the gas reaches above and below the line of the disk, in fifths of a
// critical radius, for columns half a radius wide: the most of eight times and
// both signs, by pitch. Below the disk the two sides change places.
export const GASREACH=[[0,'bba974433333330','bba974433333330'],[5,'ddcba8544333220','aa9766666555444'],[9,'feedb9865443220','a99998888777665'],[14,'gggeecba8855300','aaaaaa998887400'],
 [20,'iiihggedba97400','bbbbba998875300'],[28,'llkkjiigfdc9700','fffeeedccb98400'],[38,'noonmmlkjgfb900','kkkjjihgfeca700'],[50,'srrrrppnmkheb00','noooonmljifb900'],[65,'vuvuusrqonjgd00','sttssqqomkheb00'],[90,'vxwwvvtsqnlgd00','vxwxvvtsqnlgd00']];
// Lines of such a table for one pitch, digits of base 36.
export function skyTable(T,pitch){
 const p=Math.min(90,Math.abs(pitch)),j=Math.max(1,T.findIndex(r=>r[0]>=p)),A=T[j-1],B=T[j],k=(p-A[0])/(B[0]-A[0]);
 return A.slice(1).map((l,n)=>[...l].map((c,i)=>parseInt(c,36)*(1-k)+parseInt(B[n+1][i],36)*k));
}
// Light of the hot limb.
export const lampSource=`uniform highp sampler2DArray wide;uniform vec4 pick;
void main(){
 vec4 c=vec4(0.);
 for(int j=-4;j<5;j++)for(int i=-4;i<5;i++){
  vec2 o=vec2(i,j)*.045,p=vec2(1.036,0.)+o;float w=exp(-dot(o,o)*70.);
  c+=w*vec4(textureLod(wide,vec3(p*(2./(${WIDE[0]}+sqrt(${(WIDE[0]**2).toFixed(4)}+${(4*WIDE[1]).toFixed(4)}*dot(p,p))))*.5+.5,pick.x),pick.z).rgb,1.);
 }
 frag=vec4(c.rgb/c.w,1.);
}`;
// One bit of the logarithm of one colour: a point is drawn or it is not.
export const askSource=`uniform sampler2D lamp;uniform vec4 pick;
void main(){
 float v=texelFetch(lamp,ivec2(0),0)[int(pick.x)];
 if((int(clamp(log2(max(v,1.e-4))*40.+300.,0.,511.))>>int(pick.y)&1)==0)discard;
 frag=vec4(1.);
}`;

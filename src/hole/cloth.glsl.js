// The threads of the gas, at every scale below that of its maps. They are the gas itself once more: pieces of the page's own
// disk, painted fine, made to close at their borders and brought to a mean of one everywhere. So what comes up when an eye goes
// nearer is of the same kind as what it saw before: strands, whorls, knots and gaps. Each size follows the eddies of the one above it.
//
// Light, mass and warmth are kept in plain steps. A mean over many places is then the true one, and nothing grows
// brighter or darker with the distance.
export const CLOTH={w:2048,span:1.8,from:-.75,at:.1,over:.125,time:40.137,sheets:[0,3,5,7],knit:[24,192,1536,.7],even:[5,.7,.65,.65]};
// What a piece shows: light, mass, light times warmth.
export const clothRaw=`
uniform sampler2D src;
void main(){vec4 c=textureLod(src,uv,0.);frag=vec4(c.r,c.a,c.r*.001*4120./log(2.346/clamp(c.g/max(c.r,1.e-6),.0001,2.2)),1.);}`;
// Over the mean of what lies around, warmth by light.
export const clothEven=`
uniform sampler2D src;uniform vec4 pick; // how wide the mean is, in levels. Powers of light, mass and warmth
void main(){
 vec3 m=vec3(0.);float all=0.;vec2 e=exp2(pick.x)/vec2(textureSize(src,0));
 for(int i=-3;i<=3;i++)for(int j=-3;j<=3;j++){vec2 q=uv+vec2(i,j)*e;if(q!=clamp(q,0.,1.))continue;float w=exp(-.25*float(i*i+j*j));m+=w*textureLod(src,q,pick.x).rgb;all+=w;}
 vec3 c=textureLod(src,uv,0.).rgb;m/=all;frag=vec4(pow(max(vec3(c.r/m.r,c.g/m.g,c.b*m.r/max(c.r*m.b,1.e-9)),vec3(0.)),pick.yzw),1.);
}`;
// A piece has something over at two of its sides. There it goes over into what lies beyond the other ones, as rough as elsewhere.
export const clothCast=`
uniform sampler2D src;uniform vec4 pick; // how much of the piece is the cloth, how much the mass follows the light alone
vec3 raw(vec2 q){vec3 c=textureLod(src,q,0.).rgb;c.g=mix(c.g,1.+.3*(c.r-1.),pick.y);return c-1.;}
vec3 join(vec3 a,vec3 b,float k){return (a*k+b*(1.-k))/sqrt(k*k+(1.-k)*(1.-k));}
void main(){
 vec2 k=smoothstep(0.,1.,uv/(1./pick.x-1.));
 frag=vec4(max(vec3(0.),1.+join(join(raw(uv*pick.x),raw((uv+vec2(1.,0.))*pick.x),k.x),join(raw((uv+vec2(0.,1.))*pick.x),raw((uv+1.)*pick.x),k.x),k.y)),1.);
}`;
export const clothPack=`
uniform sampler2D src;uniform vec4 pick;
void main(){frag=vec4(textureLod(src,uv,pick.x).rgb/textureLod(src,vec2(.5),20.).rgb,1.);}`;
// How the great eddies of the piece carry what lies on it, in parts of the cloth.
export const clothBend=`
uniform sampler2D macroFlow;uniform vec4 pick,part; // corner and size of the piece in turns and log radius
// Drawn large, a map that is read plainly has a corner at every one of its cells. This has none.
vec2 at(vec2 q){
 vec2 n=vec2(textureSize(macroFlow,0)),p=vec2(pick.x+q.x*pick.z,(pick.y+q.y*pick.w+1.735)/3.36)*n-.5,i=floor(p),f=p-i,g=1.-f,a=g*g*g/6.,d=f*f*f/6.,b=2./3.-f*f*(1.-.5*f),c=1.-a-b-d,u=a+b,v=c+d;
 vec2 A=(i-1.+b/u+.5)/n,B=(i+1.+d/v+.5)/n;
 return mix(mix(textureLod(macroFlow,A,0.),textureLod(macroFlow,vec2(B.x,A.y),0.),v.x),mix(textureLod(macroFlow,vec2(A.x,B.y),0.),textureLod(macroFlow,B,0.),v.x),v.y).xy/pick.zw/part.x;
}
void main(){vec2 k=smoothstep(0.,1.,uv/(1./part.x-1.));frag=vec4(mix(mix(at((uv+1.)*part.x),at((uv+vec2(0.,1.))*part.x),k.x),mix(at((uv+vec2(1.,0.))*part.x),at(uv*part.x),k.x),k.y),0.,1.);}`;
export const clothShape=`
uniform highp sampler2DArray gasCloth; // light, mass and warmth, each with a mean of one: of the disk, of the low, the middle and the high sheets
uniform highp sampler2D gasBend;       // how the eddies on it carry what is finer
uniform vec4 gasKnit;                  // how many of it go around the disk: three sizes. How much the eddies carry
uniform vec4 gasWeave;                 // powers of light and mass of the second and of the third size, of warmth, how much of all shows
float clothKind(float j){j=abs(j);return j<.5?0.:j<3.5?1.:j<5.5?2.:3.;}
// How it is carried at a place, and the slope of that. The card mixes in steps of 1/256 from texel to texel, which is far too
// coarse for what is drawn this large. So it is done by hand.
vec2 clothPull(vec2 p,out mat2 slope){
 p=p*512.-.5;ivec2 i=ivec2(floor(p)),j=(i+1)&511;vec2 f=p-vec2(i);i&=511;vec2 a=texelFetch(gasBend,i,0).xy,b=texelFetch(gasBend,ivec2(j.x,i.y),0).xy,c=texelFetch(gasBend,ivec2(i.x,j.y),0).xy,d=texelFetch(gasBend,j,0).xy;
 slope=512.*mat2(mix(b-a,d-c,f.y),mix(c-a,d-b,f.x));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
}
// The threads at a place. q: turns and log radius, a and b: footprint of a pixel there, in radians and log radius.
// pull: how the eddies of the first size carry it, in turns and log radius.
vec3 clothAt(vec2 q,float kind,vec2 seed,vec2 a,vec2 b,out vec2 pull){
 const float o=.15915494;float N=gasKnit.x;vec2 p=fract(vec2(q.x,q.y*o)*N+seed),A=a*o*N,B=b*o*N;pull=vec2(0.);
 vec3 c=textureGrad(gasCloth,vec3(p,kind),A,B).rgb;
 float n=${2048*2048}.*max(dot(A,A),dot(B,B)),far_=kind<.5?100.:8.; // of its smallest places in a pixel, squared. How many are too many for the second size
 if(n<far_){
  mat2 s;float in_=1.-smoothstep(.25*far_,far_,n);vec2 w=gasKnit.w*clothPull(p,s);s*=gasKnit.w;pull=in_*w*vec2(1.,6.2831853)/N;float K=gasKnit.y/N;A=(A+s*A)*K;B=(B+s*B)*K;p=fract((p+w)*K+seed.yx*7.13);
  c*=mix(vec3(1.),pow(textureGrad(gasCloth,vec3(p,kind),A,B).rgb,gasWeave.xxz),in_);
  if(n<1.5){w=gasKnit.w*clothPull(p,s);s*=gasKnit.w;K=gasKnit.z/gasKnit.y;A=(A+s*A)*K;B=(B+s*B)*K;p=fract((p+w)*K+seed*3.7);c*=mix(vec3(1.),pow(textureGrad(gasCloth,vec3(p,kind),A,B).rgb,gasWeave.yyz),1.-smoothstep(.4,1.5,n));}
 }
 return mix(vec3(1.),c,gasWeave.w);
}
`;

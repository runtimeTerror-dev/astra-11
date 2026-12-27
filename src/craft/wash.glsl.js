// Dust and powder snow that run over the ground in a thin sheet: outward in a ring under a craft that hovers, along the furrows where
// the streams come down, in a front that runs away when an engine lights. Grains (render/grains.js) carry what rises out of it.
// The last metres of each line of sight are searched for it with a few steps, and the map of the heights says how far above the ground
// each of them is: so it lies on every stone, hides what is behind a crest and has no outline.
import {airShape} from '../sky/air.glsl.js';
import {lampShape} from '../render/lamps.js';
import {flightCommon,flightHead} from '../render/shared.glsl.js';
import {skyShade} from '../sky/trace.glsl.js';

export const SHEETS=6; // a ring, two furrows, two fronts, what the craft itself presses aside
const uniforms=`
uniform vec4 sheetAt[${SHEETS}];  // chart offset of its middle, height of the ground there; how high it reaches, metres
uniform vec4 sheetHow[${SHEETS}]; // half its length and width; how strong; which kind: 0 ring, 1 furrow, 2 front, 3 aside
uniform vec4 sheetWay[${SHEETS}]; // the way it runs, x and z; metres it has run; front: radius of it now
uniform vec4 washAir;             // light of the disk, open sky, one over the size of the picture
uniform vec2 washFine;            // steps through it; how far the water here is frozen
`;
const vertex=flightHead+flightCommon+skyShade()+airShape+uniforms+`
flat out int which;flat out vec3 sunny,skyward;flat out vec4 air;
void main(){
 which=gl_InstanceID;vec4 a=sheetAt[which],h=sheetHow[which],w=sheetWay[which];
 if(h.z<=.02){gl_Position=vec4(2.,2.,2.,1.);sunny=skyward=vec3(0.);air=vec4(0.);return;}
 // A box as one strip.
 int v=1<<gl_VertexID;vec3 p=vec3((0x287a&v)!=0?1.:-1.,(0x02af&v)!=0?1.:-1.,(0x31e3&v)!=0?1.:-1.);
 vec2 q=a.xy+w.xy*p.x*h.x+vec2(-w.y,w.x)*p.z*h.y;
 vec3 rel=bent(vec3(q.x,a.z-eye.y+(p.y>0.?a.w+2.5:-6.),q.y));gl_Position=onScreen(rel);gl_Position.z=min(gl_Position.z,gl_Position.w*.999);
 sunny=lampLight()*washAir.x;skyward=(heavens(vec3(0.,1.,0.),7.)*2.2+vec3(.05,.07,.11))*washAir.y;air=airTo(bent(vec3(a.x,a.z-eye.y,a.y)),max(a.z,0.));
}`;
const fragment=flightHead+flightCommon+lampShape+uniforms+`
flat in int which;flat in vec3 sunny,skyward;flat in vec4 air;out vec4 frag;
uniform sampler2D spot;uniform highp sampler3D curls;uniform sampler2DArray soil,height;uniform vec4 tiles[11],landAt;
int layerOf(vec2 q){return int(floor(clamp(max(1.,log2(max(1.,max(abs(q.x),abs(q.y)))/landAt.w)+1.),landAt.x,landAt.y)+.5))%11;}
vec4 soilOf(vec2 q){int l=layerOf(q);vec4 t=tiles[l];return textureLod(soil,vec3(t.xy+q*t.z,float(l)),0.);}
float groundOf(vec2 q){int l=layerOf(q);vec4 t=tiles[l];return max(textureLod(height,vec3(t.xy+q*t.z,float(l)),0.).r,0.);}
// What there is to be blown off: little on bare rock, much on ice, ash and folds, nothing on melt and on open water.
float looseAt(vec2 q,bool dry){vec4 m=soilOf(q);return dry?clamp(.22+.35*m.g+.9*m.b+1.*m.a,0.,1.)*(1.-smoothstep(.2,.6,m.r)):max(washFine.y,smoothstep(.45,.8,m.a))*.62;}
void main(){
 vec4 S=texelFetch(spot,ivec2(gl_FragCoord.xy),0),at=sheetAt[which],how=sheetHow[which],way=sheetWay[which];if(S.a<0.)discard;
 // Water is not in that picture, at most the ground below it. So near it is a plane, and where it is frozen powder lies on it.
 vec3 d=normalize(sight(gl_FragCoord.xy*washAir.zw));bool wet=S.a==0.||S.y<0.&&d.y<-1.e-4;float far=wet?d.y<-1.e-4?eye.y/-d.y:1.e6:length(vec3(S.x,S.y-eye.y,S.z));
 // Where the line of sight is in the box.
 vec2 side=vec2(-way.y,way.x);vec3 o=vec3(-dot(at.xy,way.xy),eye.y-at.z,-dot(at.xy,side)),q=vec3(dot(d.xz,way.xy),d.y,dot(d.xz,side)),i3=1./mix(q,vec3(1.e-5),lessThan(abs(q),vec3(1.e-5))),
  lo=(vec3(-how.x,-6.,-how.y)-o)*i3,hi=(vec3(how.x,at.w+2.5,how.y)-o)*i3,a3=min(lo,hi),b3=max(lo,hi);float t0=max(max(a3.x,a3.y),max(a3.z,.3)),t1=min(min(b3.x,b3.y),min(b3.z,far));if(t1<=t0)discard;
 // Over level ground only its last metres are in the sheet.
 if(t1>=far-.01)t0=max(t0,t1-2.6*at.w/max(-d.y,.05));
 int kind=int(how.w+.5);float R=how.x,R2=R*R*(kind==0?.86:1.);bool round_=kind==0||kind==2; // the last of a ring is too thin to be seen
 {vec2 a=d.xz*t0-at.xy,b=d.xz*(t1-t0);a+=b*clamp(-dot(a,b)/max(dot(b,b),1.e-4),0.,1.);if(round_&&dot(a,a)>R2)discard;} // it passes by the ring
 float steps=max(3.,floor(washFine.x*min(1.,.45+1.3*how.z)+.5)),ds=(t1-t0)/steps,j=white(gl_FragCoord.xy),sum=0.,mean=0.,top=0.,fix_=wet?0.:S.y-groundOf(S.xz);
 float full_=smoothstep(.12,.55,how.z);
 for(int i=0;i<9;i++){
  if(float(i)>=steps)break;float t=t0+ds*(float(i)+j);vec3 p=d*t;vec2 e=p.xz-at.xy;if(round_&&dot(e,e)>R2)continue;float dens,l0,h=max(p.y+eye.y-groundOf(p.xz)-fix_*exp(-.6*(far-t)),0.)/at.w;vec3 u;if(h>2.6)continue;
  if(round_){
   // Air that spreads out slows down as it goes: what is thrown outward piles up at the rim and rolls up there.
   float r=length(e),x=r/R;vec2 c=e/max(r,.01);float psi=r*r/(.7*R)-way.z,H=kind==2?.9:.20+1.5*x*x;
   dens=(kind==2?exp(-pow((r-way.w)/(.9+.12*way.w),2.))*(1.-smoothstep(.75,1.,x)):smoothstep(.05,.30,x)*(1.-smoothstep(.42,1.,x)))*exp(-h/H*1.3);
   l0=min(r,.55*R)/(2.+.10*R)*mix(.16,1.,smoothstep(.10,.42,x));u=vec3(c*(2.+.10*R),psi/11.)+vec3(0.,0.,h*.5);
  }else{
   float a=dot(e,way.xy),b=dot(e,side),x=a/R,w=how.y*(.35+.5*sat(x*.5+.5));if(abs(x)>1.||abs(b)>how.y)continue;
   if(kind==1)dens=exp(-b*b/(w*w)*1.6)*smoothstep(-1.,-.62,x)*(1.-smoothstep(.0,1.,x))*exp(-h*mix(2.2,.8,sat(x*.5+.5)));
   else{float y=abs(b)/how.y;dens=smoothstep(.10,.45,y)*(1.-smoothstep(.5,1.,y))*smoothstep(1.,.5,x)*smoothstep(-1.,-.1,x)*exp(-h*1.2);}
   u=vec3(b/(2.6+.9*x),h*.6,(a-way.z)/14.)+vec3(.3,.1,.7);l0=2.6;
  }
  if(dens<=.004)continue;
  // Veils that roll, and a few threads that run through them. Where it blows softly only the threads are left.
  float lod=max(0.,log2(96.*t*lens.x*2./l0));vec4 n=textureLod(curls,u,lod),k=textureLod(curls,u*vec3(2.7,2.7,2.3)+.37+.12*vec3(n.ba-.5,0.),lod+1.);
  float thread=1.-smoothstep(.0,.12,abs(k.b-.5+.35*(n.g-.72))),veil=smoothstep(.56,1.08,n.r*.70+k.r*.44);
  dens*=mix(1.5*thread*veil*veil*exp(-2.*h)+.45*veil*veil*veil,.05+1.25*veil*veil+.40*thread*veil*exp(-2.*h),full_);sum+=dens;mean+=dens*t;top+=dens*h;
 }
 if(sum<=.002)discard;mean/=sum;top/=sum;
 vec3 P=d*mean;vec4 m=soilOf(P.xz);if(wet)m.a=max(m.a,washFine.y);
 // It comes from farther in, so it also flies over a gap in the ice.
 vec2 back=P.xz-at.xy;back=kind==1||kind==3?way.xy*2.5:back*min(1.,2.5/max(length(back),.1));
 float loose=max(looseAt(P.xz,!(wet&&t1>=far-.01)),.9*looseAt(P.xz-back,groundOf(P.xz-back)>.05));if(loose<=.01)discard;
 float a=(1.-exp(-sum*ds*how.z*loose*.62))*.86*smoothstep(.4,3.,mean);
 vec3 own=mix(mix(vec3(.33,.285,.24),vec3(.26,.242,.225),m.b),vec3(.76,.84,.94),m.a);float f=max(0.,dot(d,sunDir));
 vec3 c=own*(sunny*(.24+mix(.9,2.2,m.a)*pow(f,6.))+skyward*.8+lampair(P)*1.1)*mix(.72,1.12,sat(top*1.4)); // against the light it shines, with the light it is as dim as the ground
 vec4 at4=viewProj*vec4(bent(P),1.);gl_FragDepth=depthOf(at4.w);
 frag=vec4((c*air.a+air.rgb)*a,a);
}`;
// Only the far sides of the boxes are drawn, so that the eye may be inside.
export const sheetJobs=()=>({washSheet:{vertex,fragment}});

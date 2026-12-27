// What hangs in the air and streams past the lens while Double Boost burns: dust and powder snow near the ground, drops over the sea, embers over the
// melt, fine ash, crystals of ice high up, and in space the few grains of dust that fly there.
// Nothing is kept from picture to picture: every grain lies at its place in a box that repeats around the lens, so it stands still in the world, and only
// the flight moves it through the picture. It is drawn as the way it goes while the shutter is open and not a metre more: next to nothing in the middle,
// where the pilot looks, and long at the edges. The soil below says what it is, and the lamps of the engines light it as they light everything else.
import {level} from '../base/detail.js';
import {ease,smooth} from '../base/maths.js';
import {add} from '../base/systems.js';
import {gl,surface} from '../page/observatory.js';
import {craftCommon} from '../craft/skin.glsl.js';
import {craft} from '../fly/state.js';
import {abyss} from '../hole/state.js';
import {drop,flatPass,give} from './draw.js';
import {lampShape} from './lamps.js';
import {flatJob,meshProgram} from './programs.js';
import {flightHead} from './shared.glsl.js';
import {iris,softAt,softShape} from './resolve.js';
import {lit} from './scene.js';
import {F} from './targets.js';
import {landWindows} from '../sky/air.glsl.js';
import {land,landVars} from '../world/land.js';

const GRAINS=3200,BOX=128,OPEN=.0065; // of the near box; as many again lie in one four times as wide, for those who fly at a mile a second; seconds the shutter is open
const vertex=flightHead+craftCommon+lampShape+landWindows+`
uniform vec4 rushHow,rushAir; // how much of the near and of the wide box, seconds of the shutter, gain; light of the disk, open sky, height of the sea, how thick the air is
uniform vec3 rushWay; // metres a second at which the air comes toward the lens
out vec2 at;flat out vec4 tone;flat out float long_;
vec4 luck(uint n){uvec3 v=uvec3(n,n*7u+3u,n*13u+11u)*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return vec4(vec3(v&0xffffffu)/16777216.,float((v.x^v.y)&0xffffu)/65536.);}
void main(){
 gl_Position=vec4(2.,2.,2.,1.);at=vec2(0.);tone=vec4(0.);long_=0.;
 int i=gl_InstanceID;bool wide=i>=${GRAINS};float much=wide?rushHow.y:rushHow.x,box=wide?${4*BOX}.:${BOX}.;if(much<.004)return;
 vec4 h=luck(uint(i)),e=luck(uint(i)+7919u);float U=length(rushWay);vec3 way=rushWay/max(U,.01),p=mod(h.xyz*box-eye.xyz,box)-.5*box;
 float d=length(p),alt=p.y+eye.y;if(alt<rushAir.z)return;
 vec3 o=p-way*U*rushHow.z; // where it was when the shutter opened
 vec4 A=viewProj*vec4(bent(p),1.),B=viewProj*vec4(bent(o),1.);if(B.w<.5)return;if(A.w<.5)A=mix(B,A,(B.w-.5)/(B.w-A.w));
 // Nobody looks at grains right before him: in the middle there are few, and those are small.
 float off=length(cross(p,way))/d,seen=smoothstep(.05,.34,off)*smoothstep(2.5,9.,d)*smoothstep(.5*box,.32*box,d);if(seen<.01)return;
 // What it is. x melt, y folds, z ash, w ice. Dust lies low, and over the sea there are drops.
 float low=land(p.xz,3.),g=alt-max(low,rushAir.z),sea=step(low,rushAir.z-.4);vec4 s=dirt(p.xz,3.);if(g<.15)return;
 float near=exp(-g/mix(24.,7.,sea)),share=mix(.20,1.,near)*rushAir.w+.10*(1.-rushAir.w);if(e.x>share)return;
 vec3 hue=mix(mix(mix(vec3(.42,.34,.27),vec3(.15,.14,.14),s.z),vec3(.86,.91,.97),max(s.w,.75*(1.-near))),vec3(.80,.88,.95),sea);
 // Crumbs of dust, clots of snow, drops: most are small, a few are as large as a pea, and what is close to the lens is as soft as it is wide.
 float size=(.0018+.0095*h.w*h.w*h.w)*(wide?3.:1.),least=d*lens.x*.85,thin=min(1.,size/least);size=max(size,least);
 float tall=lens.z/lens.y,half_=2.*size/(A.w*lens.x)*lens.z;vec2 a=A.xy/A.w,b=B.xy/B.w,r=a-b;r.x*=tall;float l=length(r);vec2 to=l>1.e-6?r/l:vec2(0.,1.);l=min(l,1.6)*.5;
 float x=float(gl_VertexID&1)*2.-1.,y=float(gl_VertexID>>1)*2.-1.;long_=1.9*l/half_;at=vec2(1.9*x,1.9*y*(1.+l/half_));
 vec2 q=-to*l+to*y*(l+1.9*half_)+vec2(-to.y,to.x)*x*half_*1.9;q.x/=tall;
 gl_Position=vec4(a+q,2.*log2(max(A.w,NEAR*1.01)/NEAR)*DEPTHS-1.,1.);
 float f=max(0.,dot(p/d,sunDir));vec3 sky=(heavens(vec3(0.,1.,0.),7.)*2.2+vec3(.05,.07,.11))*rushAir.y,light=lampLight()*rushAir.x*(.42+3.2*pow(f,10.))+sky+lampair(p)*2.6;
 float cover=much*seen*pow(thin,.70)/(1.+.030*l/half_)*mix(.16,1.,h.w*h.w)*mix(mix(.55,.26,rushAir.w),.8,near);
 vec3 hot=vec3(1.,.40,.10)*22.*s.x*(1.-sea)*near*step(.35,e.y);vec4 air=airTo(bent(p),alt);
 tone=vec4((hue*light*air.a+air.rgb)*cover+hot*cover*air.a,cover);tone.rgb*=rushHow.w;
}`;
const fragment=flightHead+`
in vec2 at;flat in vec4 tone;flat in float long_;out vec4 frag;
uniform sampler2D depth;uniform vec4 shake;
void main(){
 ivec2 n=textureSize(depth,0);if(gl_FragCoord.z>texelFetch(depth,clamp(ivec2((gl_FragCoord.xy*shake.zw+.5*shake.xy)*vec2(n)),ivec2(0),n-1),0).r)discard;
 // The end it comes from is faint: the eye keeps less of what is gone.
 float y=max(0.,abs(at.y)-long_),k=(exp(-(at.x*at.x+y*y)*1.25)-.011)*mix(.10,1.,smoothstep(-long_-1.,long_+1.,at.y));if(k<=0.)discard;frag=min(tone*k,vec4(80.,80.,80.,1.));
}`;
export const rush={much:0,wide:0,hold:null}; // hold: tests set how much there is
// The soft picture for the longest smears of the shutter, or what is given if there are none.
let soft=null;
export function softFor(src,now,J){
 const k=craft,on=softAt.on=k.down?0:smooth(.02,.25,Math.max(k.over,k.punch,k.wind||0));if(on<=0)return src;
 const w=src.w>>1,h=src.h>>1;if(soft?.w!==w||soft.h!==h){drop(soft);soft=surface(w,h)}
 flatPass(F.P.softPicture,soft,{src,now},{open:[0,0,J[0],J[1]]});return soft;
}
add({name:'rush',order:12,jobs:()=>({rushGrain:meshProgram(vertex,fragment),softPicture:flatJob(softShape)}),
 reset(){rush.much=rush.wide=0},
 free(){drop(soft);soft=null},
 tick(dt){
  const k=craft,v=k.speed,on=k.down?0:k.over+.22*k.boost*(1-k.over)*smooth(240,345,v),R=rush;
  R.much+=(on*smooth(140,420,v)*(1-smooth(900,1900,v))-R.much)*ease(9,dt);R.wide+=(on*smooth(600,1500,v)-R.wide)*ease(9,dt);if(R.hold!=null){R.much=R.hold;R.wide=0}
 },
 after(c,e){
  const R=rush,n=Math.round(GRAINS*[.35,.6,.8,1][level('grains')]);if(R.much<.01&&R.wide<.01||abyss.on||!F.wind)return;
  gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.bindVertexArray(null);
  give(F.P.rushGrain,{depth:F.depth,height:land.height,soil:land.soil,...F.skyMaps},{...e.shared,...landVars(c.eye),rushHow:[R.much,R.wide,OPEN,iris.gain],rushAir:[lit.sun,lit.open,0,Math.min(1,craft.rho??1)],rushWay:F.wind,shake:[e.jitter?.[0]||0,e.jitter?.[1]||0,1/F.w,1/F.h]});
  gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,R.wide<.01?n:GRAINS+n);gl.disable(gl.BLEND);gl.depthMask(true);
 }});

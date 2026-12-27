// The look of the ground. The still views' own rock, lit by the same hole,
// laid over the planet in the same units. One unit is the valley's, 260 m.
import {smooth,wrap} from '../base/maths.js';
import {LAST,NOX_Z} from '../base/planet.js';
import {atlas,coastStone,flow,gl,noxStone,PI,plates} from '../page/observatory.js';
import {craftKit} from '../craft/craft.js';
import {craftLight} from '../craft/skin.glsl.js';
import {air,at,flatPass,givePose,SHOWS} from '../render/draw.js';
import {F} from '../render/targets.js';
import {airShape} from '../sky/air.glsl.js';
import {coverShape} from '../sky/clouds.glsl.js';
import {cloudMaps,cloudVars} from '../sky/clouds.js';
import {skyShade} from '../sky/trace.glsl.js';
import {crustShape} from './crust.glsl.js';
import {crustMaps,dressCrust,TALL} from './crust.js';
import {globeShape,globeShapeHead,MESHTOP,orbitShade,ownClock} from './globe.glsl.js';
import {nearArches} from './home.js';
import {land,landVars} from './land.js';
import {glowShape} from './lava.glsl.js';
import {lava} from './lava.js';
import {archShade,lieShape,meltShape} from './lie.glsl.js';
import {mapShape,planetShape} from './planet.glsl.js';

// Every pixel shows either the ground as it stands or, from high up, the planet's map, never both. So these are two programs: in one
// Direct3D takes twice as long for them, and below 2500 m the second is not drawn at all.
const landHead=()=>`
uniform sampler2D spot,gas,flow,plates;
uniform vec4 lay[9];
`+'\n#define PLATES\n#define GAS\n'+globeShapeHead+skyShade()+airShape+mapShape;
// What both have to agree on: is there ground, where, and does it belong to the map?
const landStart=`
 vec4 f=texelFetch(spot,ivec2(gl_FragCoord.xy),0);
 vec3 d=normalize(sight(uv));
 // The sea is drawn here only as on a map, from high up where a wave is less than a pixel: its level will do, and F.sea needs no place. A hair too
 // high, for no two programs round alike: a pixel on the horizon that neither this one nor the sky takes is black. What is the sky's it paints over.
 float sea=f.w>0.?-1.:shell(d,1.e-6*eye.y);
 bool pool=sea>0.;
 // The sky pass takes what is not ground, and the planet once it is small.
 if(!(f.w>0.||pool)||globeAt.w>0.&&dice(7.)<globeAt.w)discard;
 vec3 rel=f.w>0.?bent(vec3(f.x,f.y-eye.y,f.z)):d*sea;
 float far=length(rel),foot=far*lens.x;
 bool high=dice(3.)<mapped(foot);
`;
export const landMap=()=>landHead()+ownClock(planetShape)+coverShape+globeShape+orbitShade+lieShape+`
void main(){`+landStart+`
 if(!high)discard;
 float h=UNKNOWN;vec3 N=vec3(0.);
 if(dice(5.)>smoothstep(${(MESHTOP*.72).toFixed(1)},${(MESHTOP*.97).toFixed(1)},eye.y)){
  h=-20.;N=vec3(0.,1.,0.);
  if(f.w>0.){vec4 m;float held;vec2 e=lieOf(f.xz,foot,m,held);h=f.y;N=normalize(vec3(-e.x,1.,-e.y));}
 }
 frag=vec4(max(fromAbove(rel,h,N),vec3(0.)),0.);gl_FragDepth=1.; // no melt, see word
}`;
export const landShade=()=>landHead()+coverShape+globeShape+noxStone+coastStone+`
const float U=260.;
`+lieShape+`
uniform sampler2D rng,still;uniform sampler2DArray tile;uniform float melted; // how bright the lava round here is, 1 is that of a calm river
uniform vec4 sides[5]; // phases of the tiles on walls, seen along x and along z
`+crustShape()+meltShape+archShade+glowShape+`
// One size of one material: slope and height as sharp as the pixel, and as the
// land already has them. shade is how much light gets in, stone what lies in
// ash, lift how far the land has raised it to meet its neighbour.
struct Bed{vec2 fine,held;float up,low,shade,stone,lift;vec3 st;mat2 to;};
// The ground as one pixel has it: place on the plane it is drawn on, how that
// runs across the pixel, spacing the land holds, a lot drawn by the place
// itself, and which plane.
struct Eye{vec2 q,x,y;float held,n;int face;};
// A wall that runs aslant stands in steps. Measured along both axes at once no step is seen edge on, which would smear the tile into bars.
float bend=0.;
vec4 layOf(int j,int face){return face==1?laid[j]:vec4(face==0?sides[j].xy+bend*sides[j].zw:sides[j].zw+bend*sides[j].xy,laid[j].zw);}
// Standing rock splits into columns: large tiles are drawn narrow and tall on it.
vec2 tallOf(int j,int face){return face==1||j==2||j==4?vec2(1.):vec2(${TALL});}
// Held closer than its texels, a tile shows them as braids along every crack.
// This rounds them off.
vec4 rounded(vec3 st){
 vec2 p=st.xy*1024.-.5,i=floor(p),f=p-i,g=1.-f,a=g*g*g/6.,b=2./3.-f*f*(1.-.5*f),d=f*f*f/6.,u=a+b,v=1.-u,l=(i-.5+b/u)/1024.,r=(i+1.5+d/v)/1024.;
 return u.y*(u.x*textureLod(tile,vec3(l,st.z),0.)+v.x*textureLod(tile,vec3(r.x,l.y,st.z),0.))+v.y*(u.x*textureLod(tile,vec3(l.x,r.y,st.z),0.)+v.x*textureLod(tile,vec3(r,st.z),0.));
}
// level: height the land holds here, or below zero for the tile's own.
void put(inout Bed o,vec3 st,vec4 at,vec2 k2,float r,Eye e,float size,float level,float lod){
 float inv=length(at.zw);vec2 c=at.zw/inv;
 o.st=st;o.to=mat2(turned(at.zw,r)*k2.x,turned(vec2(-at.w,at.z),r)*k2.y);
 vec2 gx=o.to*e.x,gy=o.to*e.y;vec4 s=textureGrad(tile,st,gx,gy),l=textureLod(tile,st,lod+.7);
 float close=smoothstep(.7,.3,1024.*sqrt(max(dot(gx,gx),dot(gy,gy))));if(close>0.)s=mix(s,rounded(st),close);
 vec2 a=unturned(s.rg-.5,r),b=unturned(l.rg-.5,r);
 o.fine+=vec2(dot(a,c),a.y*c.x-a.x*c.y)*4.*size*k2;o.held+=vec2(dot(b,c),b.y*c.x-b.x*c.y)*4.*size*k2;
 float lift=level<0.?0.:level-l.b,k1=size*RISE/inv;
 o.up+=(s.b+lift-.5)*k1;o.low+=(l.b+lift-.5)*k1;o.lift+=lift*k1;
 // Each skin has its own mean. In ash whatever is dark is a stone.
 float k=st.z==3.?smoothstep(.58,.44,s.a):0.;
 o.stone=max(o.stone,k);o.shade*=st.z==3.?mix(s.a*1.55,.62+.75*s.a,k):s.a*1.8;
}
// kind: -1 as the band has it, -2 for a standing face, else what to lay.
float rockBed(inout Bed o,int j,Eye e,vec2 q,float size,float kind){
 vec4 at=layOf(j,e.face);vec2 tall=tallOf(j,e.face),p=upon(at,e.q*tall);float b=bandOf(j,q),i=floor(b),t=smoothstep(.25,.75,b-i),level=-1.,lod=j==0?bigLod(e.held):log2(e.held*1024.*length(at.zw))+HOLD;
 vec4 k=piece(j,i);if(kind<-1.5)k.w=k.w==0.?0.:5.;else if(kind>=0.)k.w=kind;
 if(t>.05){
  // Where two bands meet, weigh them as the land did. The winner takes it all.
  vec4 l=piece(j,i+1.);if(kind<-1.5)l.w=l.w==0.?0.:5.;else if(kind>=0.)l.w=kind;
  if(t<.95){
   float u=textureLod(tile,vec3(turned(p,k.z)+k.xy,k.w),lod).b,v=textureLod(tile,vec3(turned(p,l.z)+l.xy,l.w),lod).b;
   t=bandEdge(t,u,v);level=mix(u,v,t);
  }
  if(t>.4+.2*e.n)k=l;
 }
 put(o,vec3(turned(p,k.z)+k.xy,k.w),at,tall,k.z,e,size,level,lod);return k.w;
}
void ashBed(inout Bed o,int j,Eye e,vec2 q,float size){
 float b=bandOf(j-2,q),i=floor(b),t=smoothstep(.25,.75,b-i),level=-1.;vec4 at=layOf(j,e.face);float lod=log2(e.held*1024.*length(at.zw))+HOLD;
 vec2 tall=tallOf(j,e.face),p=upon(at,e.q*tall),k=piece(j-2,i).xy,l=piece(j-2,i+1.).xy;
 if(t>.02&&t<.98)level=mix(textureLod(tile,vec3(p+k,3.),lod).b,textureLod(tile,vec3(p+l,3.),lod).b,t);
 put(o,vec3(p+(e.n<t?l:k),3.),at,tall,0.,e,size,level,lod);
}
// Within a few steps of the eye even the small tiles run out of texels. The same
// one at a fifth of its size carries on: grit on rock, sand on ash.
void finer(inout Bed o,Eye e,float size,float inv){
 mat2 to=o.to*5.;vec4 s=textureGrad(tile,vec3(o.st.xy*5.,o.st.z),to*e.x,to*e.y);
 float k=o.st.z==3.?smoothstep(.58,.44,s.a):0.;
 // Not to up: small shadows start from there and do not know of this layer.
 o.fine+=(s.rg-.5)*to*(.8*size/inv);
 o.stone=max(o.stone,k*size);o.shade*=mix(1.,o.st.z==3.?mix(s.a*1.55,.62+.75*s.a,k):s.a*1.8,size);
}
// A normal, tipped by the slope of what was laid on it from one side.
vec3 leant(vec3 N,int face,vec2 d,float least){return normalize(face==1?N/max(N.y,least)-vec3(d.x,0.,d.y):N-(face==0?vec3(0.,d.y,d.x):vec3(d.x,d.y,0.)));}
// Flow upon flow of lava built the walls. Each ends in a ledge, and under the
// next one is a hollow. x tips the face up or down, y is what light is left, z
// how much paler or darker this flow is than the others.
vec3 flows(float h,float tall,float fp,int j){
 float t=h/tall;t+=.36*sin(t*2.4)+.12*sin(t*5.3+1.);float i=floor(t),a=lot(int(i),j),b=lot(int(i),j+1),w=max(.05+.16*b*b,1.4*fp/tall);t-=i;
 float k=a*a*(1.6-.6*a)*sat(2.-fp*9./tall)*min(1.,(.05+.16*b*b)/w),top=smoothstep(1.-w,1.-.45*w,t),under=smoothstep(w,.25*w,t);
 return vec3(k*(1.5*top-.8*under),1.-k*(.62*under-.10*top),(lot(int(i),j+2)-.5)*sat(2.-fp*9./tall));
}
`+craftLight+`
float overcast=1.; // the shadow of the clouds
float word=1.;     // for the lava: 1 no melt in this pixel, .25 some of it, 0 all of it
vec3 coastFire(vec2 q,float h,float fp){
 vec2 v=home.xz+q-vec2(${LAST[0]}.,${LAST[1]}.);float d=length(v)/260.;if(d>34.||d<1.)return vec3(0.);
 float a=atan(v.x,v.y),u=log(d);if(abs(a)>.8)return vec3(0.);
 h/=260.;float e=max(-1.3,log2(fp*4.2/d));vec2 st=vec2(a+.018*u,.048*u+h/d*.95);
 vec4 stone=textureLod(gas,st,max(0.,.35+e)),fleck=textureLod(gas,vec2(st.x*4.2+.068*stone.r,st.y*1.95+st.x*.82),max(0.,1.35+e)),cracks=textureLod(flow,vec2(st.x*1.28-.17*st.y,.49*st.y)+stone.rg*.048,max(0.,.65+e));
 float veins=exp(-abs(cracks.a-.42)*94.)*exp(-abs(stone.r-.51)*10.),caldera=g((a+.184)/.054)*g((u-2.91)/.17),cut=smoothstep(.55,.815,stone.a*.63+.28*fleck.g+.35*cracks.r);
 float lava=veins*cut*(.21+11.*caldera)+caldera*pow(cracks.b,4.)*2.8,wide=max(.00163,.7*fp/(260.*d));
 lava+=caldera*g((a+.183+.009*(stone.g-.54)+.016*sin(h*.93)-.017*sin(u*12.)+.004*(fleck.g-.5))/wide)*.00163/wide*(.037+.916*cut);
 lava*=smoothstep(.8,.66,abs(a))*smoothstep(1.,2.5,d)*smoothstep(34.,28.,d)*step(0.,h);
 return vec3(1.,.077,.008)*lava*(1.+.15*sin(eye.w*1.71+12.*stone.r))+vec3(.82,.31,.045)*max(lava-.55,0.);
}
vec3 surface(vec2 q,float h,vec3 packed,vec3 V,float dist,out float solid){
 float n=white(gl_FragCoord.xy),fp=dist*lens.x,held;
 vec4 m;vec2 e=lieOf(q,fp,m,held);
 vec3 N=normalize(vec3(-e.x,1.,-e.y));bool land_=packed.y<-1.;
 if(!land_){N=packed;m=vec4(0.,.5,.3,m.a);}
 // Two sides of the patch of ground under this pixel.
 vec3 across=cross(N,V);across*=.75*fp/max(1.e-4,length(across));vec3 away=cross(across,N)/max(dot(N,V),.03);
 float liquid=land_?molten(q,m,e,held,across.xz,away.xz):0.;
 // Melt alone is not the land's. World/lava.glsl.js draws it, and the rest of it over the banks.
 if(liquid>=1.){word=0.;return vec3(0.);}
 overcast=cloudShade(tileAt(home.xz+q),restAt(sunDir,upAt(q)),fp,1.,h);
 // Where two pictures of the rock compete, the ground itself decides between
 // them and the pixel only feathers the border. So borders stay where they are,
 // and new ground is nearly clean from its first frame.
 vec4 lots=textureLod(gas,upon(laid[1],q+h*vec2(.61,.37))*3.,max(0.,log2(fp*2048.*3./47.3)));
 float n2=clamp(smoothstep(.32,.68,lots.r)*.6+.4*fract(n*7.13+.31),.001,.999),n3=.998*smoothstep(.32,.68,lots.g)+.001;
 // In the still view's valley the rock is lit as it is there, and shows no more
 // than it does there until one comes nearer than its eye ever did.
 float vale=smoothstep(3400.,2300.,length(home.xz+q-vec2(0.,-5600.))),calm=smoothstep(60.,170.,dist);
 {vec2 v=(home.xz+q-vec2(0.,-5600.))/260.;calm*=smoothstep(.3,.6,v.y)*smoothstep(12.5,10.5,v.y)*smoothstep(1.6,1.,abs(v.x)/max(v.y,.1));}
 vec3 sun=normalize(vec3(sunDir.x,max(sunDir.y,.02),sunDir.z)),second=normalize(holeF*.79-holeR*.76+vec3(0.,.07,0.));
 second.y=max(second.y,.1);
 vec3 o=trace(q,h,dist,sun,second,n),craftFrom=vec3(q.x,h-eye.y,q.y);
 if(land_)spanned(q,h,sun,N,o);
 float under=1.;{vec2 k=craftShade(craftFrom,N);o.x*=k.x;o.z*=k.y;under=k.y;}
 vec3 lamp=lampLight();
 float day=smoothstep(-.2,.1,sunDir.y);
 // The stone was tuned for a held picture, a little too sharp for flight, and a
 // low view stretches a pixel over more ground.
 float graze=max(dot(N,V),.06),wide=.3*smoothstep(.15,1.2,fp)-.5*log2(graze),level=log2(552.*fp/U)+wide,y=h/U;vec2 p=q/U;solid=m.a;
 Eye z1=Eye(q,across.xz,away.xz,held,n3,1);
 vec4 z,far1,far2;float reach=max(landAt.x+4.,log2(max(8.,dist*.02))+3.);
 vec3 c=vec3(0.);
 // Which way to look at the ground from. The lie of the land decides, not the
 // stone that happens to be here, or two patterns would show at once.
 vec3 a=N;vec2 slant=vec2(0.);if(land_){slant=lieIn(q,max(landAt.x+2.,log2(max(held,.01)*4.)+1.),z).rg;a=normalize(vec3(-slant.x,1.,-slant.y));
  // A wall has few samples, and those run down it like wax. It takes its lie from
  // afar, and the rock laid on it says the rest.
  N=normalize(mix(N,a,(.75-.6*vale)*smoothstep(1.2,2.6,length(slant))));}
 // The still view's own ground is finer than the samples the land has so far off.
 // Where it is still that ground, the lie of it is taken from there.
 if(calm>0.){
  vec2 v=(home.xz+q-vec2(0.,-5600.))/260.,st=vec2(v.x/(3.64*v.y)+.5,(log2(v.y)+1.82)/7.8),d=vec2(1./2048.,0.),k=vec2(0.,1./512.);
  float here=calm*smoothstep(12.,4.,abs(textureLod(still,st,0.).r*260.-h)/(1.+.5*length(e)));
  if(here>0.){float x=(textureLod(still,st+d,0.).r-textureLod(still,st-d,0.).r)/(v.y*.00355469),z0=(textureLod(still,st+k,0.).r-textureLod(still,st-k,0.).r)/(v.y*.021119)-v.x/v.y*x;N=normalize(mix(N,normalize(vec3(-x,1.,-z0)),here));}
 }
 // From above does well up to some 50 degrees.
 a=abs(a)*vec3(1.,1.2,1.);a*=a;a*=a;a*=a;a*=a;a*=a;a/=a.x+a.y+a.z;
 bend=land_?slant.x*slant.y>0.?-1.:1.:0.;
 Eye zx=Eye(vec2(q.y+bend*q.x,h),vec2(across.z+bend*across.x,across.y),vec2(away.z+bend*away.x,away.y),1.e4,n3,0),zz=Eye(vec2(q.x+bend*q.y,h),vec2(across.x+bend*across.z,across.y),vec2(away.x+bend*away.z,away.y),1.e4,n3,2),z0=z1,z2=z1;
 if(n2>=a.y){if(n2<a.y+a.x)z0=zx;else z0=zz;}
 // The side of a single slab is steep where the land is not. The small tile goes
 // by that, or it smears down it.
 vec3 a2=abs(N)*vec3(1.,1.3,1.);a2*=a2;a2*=a2;a2*=a2;a2/=a2.x+a2.y+a2.z;
 if(n2>=a2.y){if(n2<a2.y+a2.x)z2=zx;else z2=zz;}
 int face=z0.face,side=z2.face;vec2 lit=side==1?sun.xz:side==0?sun.zy:sun.xy;
 float flat_=face==1?smoothstep(.45,.75,N.y):1.;
 Bed rock=Bed(vec2(0.),vec2(0.),0.,0.,1.,0.,0.,vec3(0.),mat2(1.)),grit=rock,sand=rock,dust=rock,big=rock;
 float near=sat(2.2-fp*9.),lie=length(slant),far=1.-smoothstep(1.5,5.,fp),wide_=1.-smoothstep(10.,32.,fp);
 // The small tile bends the large one a little, or its texels would show. Not
 // where it is seen from above on a steep side, there it would fray the cracks.
 float nigh=.8*smoothstep(.0075,.003,fp);
  if(near>0.){rockBed(grit,2,z2,q,FINE*near,5.);if(nigh>0.)finer(grit,z2,nigh,length(laid[2].zw));z0.q+=near*(face==1?.20*smoothstep(.45,.85,N.y):.20)*(textureLod(tile,grit.st,3.2).rg-.5);}
 // The biggest tile is in the land. Where the land stands up it is laid on anew.
 // It is so large that a slope has to be all but a wall before that shows.
 int front=!land_||face!=1&&lie>1.6+.8*n2?face:1;
 float grand=front==1?land_?bigOf(m.b)*leanOf(lie):0.:.8*smoothstep(1.3,3.,lie);
 if(grand>0.&&wide_>0.){float k=max(1.,.35/fp);Eye e=z1;if(front!=1)e=z0;e.x*=k;e.y*=k;rockBed(big,0,e,q,grand,5.);}
 rockBed(rock,1,z0,q,MID,face==1?-1.:-2.);
 if(face==1){float k=laysOn(lie),gone=(1.-k)*rock.low;rock.held*=k;rock.up-=gone;rock.low-=gone;rock.lift-=gone;}
 // The ash finds its level by the height of the biggest.
 float swell=front==1?big.low:0.;
 rock.up+=swell+grit.up;rock.low+=swell;
 // Where the land was smoothed by ash there must be ash to see, or cracks would be
 // painted on dunes. Only a wall sheds it.
 float full=land_?fillOf(m.b,swell)-9.*(face==1?smoothstep(2.,3.2,lie):smoothstep(1.2,2.1,lie)):-99.,bare=1.,bare0=1.;
 sand.up=sand.low=full;
 if(rock.up<full+1.7){
  ashBed(sand,3,z0,q,1.);if(near>0.){ashBed(dust,4,z0,q,.8*near);if(nigh>0.)finer(dust,z0,nigh,length(laid[4].zw));}
  sand.up+=dust.up;
  bare=sat(.5+(rock.up-sand.up)/max(.07,.13*fp));bare0=sat(.5+(rock.low-sand.low)/max(.5,.13*fp));
 }
 // What the large tile adds is stretched on such a side too, so it stands back.
 rock.fine=mix(rock.held,rock.fine,flat_);rock.shade=mix(1.,rock.shade,.35+.65*flat_);
 vec2 add=(mix(sand.fine+dust.fine,rock.fine,bare)-mix(sand.held,rock.held,bare0))*far,crag=(big.fine-big.held)*bare*wide_*(front==1?smoothstep(.35,.62,N.y):1.),chips=grit.fine*bare;
 // Mips even stone out. From afar it gets back the bite that costs it, most of
 // all where it stands. A wall is massive in one place and shattered in another.
 float wall=face==1?0.:smoothstep(1.1,2.2,lie)*(land_?1.:0.),bite=1.;
 if(wall>0.)bite=mix(bite,min(bite,mix(.8,3.4,smoothstep(.38,.62,textureLod(gas,upon(bands[0],q)*3.,max(0.,log2(fp*2048.*3./1370.))).g))),wall);
 add*=bite;crag*=bite;
 float shade=mix(1.,mix(sand.shade*dust.shade,rock.shade*mix(1.,grit.shade,near),bare),far)*mix(1.,big.shade,.8*bare*wide_);
 // Under the open sky alone nothing tells a stone's sides apart but how much of it
 // they see, so there that counts for more.
 shade=.88*pow(max(shade,.01)/.88,min(bite,2.4)+.9*(1.-o.x)*near);chips*=1.+.6*(1.-o.x);
 // On a wall the flows show, set off against each other by every block.
 vec3 step_=vec3(0.,1.,0.);
 if(wall>0.){
  float b=bandOf(1,q),t=h+2.6*b+1.6*(rock.up-rock.low)+1.2*(big.up-big.low);
  vec3 u=flows(t,27.,fp,95),v=flows(t+4.*b,7.1,fp,97);
  // Rubble and old falls hide them here and there.
  float seen=smoothstep(.30,.62,textureLod(gas,upon(bands[2],q+h*vec2(.31,.19))*.25,max(0.,log2(fp*2048.*.25/22.7))).b);
  // In full light no shadow tells the flows apart, but their tone does, and the
  // dust and wet that have run down from them.
  vec4 run=textureLod(gas,upon(bands[0],q)*8.,max(0.,log2(fp*2048.*8./1370.)));
  float tone=1.5*flows(t+11.*b,131.,fp,99).z+1.1*u.z+.6*v.z+1.6*(run.r-.59)+1.2*(run.b-.5);
  step_=vec3(u.x*(.4+.6*seen)+.7*v.x*seen,mix(1.,u.y,.4+.6*seen)*mix(1.,v.y,.8*seen),tone);step_=mix(vec3(0.,1.,0.),step_,wall);shade*=step_.y;
 }
 // Small things throw shadows too, most of all under a low light.
 float cast_=1.;
 if(fp<.10&&o.x>.02){
  float rise=face==1&&side==1?sun.y-dot(e-mix(sand.held,rock.held,bare0),sun.xz):.25,top=max(rock.up,sand.up),t=max(.035,2.2*fp)*(.7+.6*n),k=sat(3.-fp*30.);
  for(int i=0;i<4;i++){
   vec2 d=lit*t,d0=(face==1?sun.xz:face==0?sun.zy:sun.xy)*t;float lod=log2(max(fp,t*.10)*1024.);
   float a=swell+rock.lift+(textureLod(tile,vec3(rock.st.xy+rock.to*d0,rock.st.z),lod+log2(length(laid[1].zw))).b-.5)*MID*RISE/length(laid[1].zw);
   if(i<3)a+=(textureLod(tile,vec3(grit.st.xy+grit.to*d,grit.st.z),lod+log2(length(laid[2].zw))).b-.5)*FINE*near*RISE/length(laid[2].zw);
   if(bare0<1.){
    float b=full+sand.lift+(textureLod(tile,vec3(sand.st.xy+sand.to*d0,3.),lod+log2(length(laid[3].zw))).b-.5)*RISE/length(laid[3].zw);
    if(i<3)b+=(textureLod(tile,vec3(dust.st.xy+dust.to*d0,3.),lod+log2(length(laid[4].zw))).b-.5)*.8*near*RISE/length(laid[4].zw);
    a=max(a,b);
   }
   cast_=min(cast_,smoothstep(-.10,.16,rise-(a-top)/t));t*=2.7;
  }
  cast_=mix(1.,cast_,k);
 }
 o.x*=cast_;
 add*=1.-calm;crag*=1.-calm;chips*=1.-calm;shade=mix(shade,1.,calm);bare=mix(bare,1.,calm);step_=mix(step_,vec3(0.,1.,0.),calm);
 N=leant(N,front,crag,.05);N=leant(N,face,add*(face==1?1.:.8),.05);N=leant(N,side,chips,.2);N=normalize(N+vec3(0.,step_.x*.7,0.));
 o.y=1.-(1.-o.y)*mix(1.,min(1.,shade*1.1),.7);
 // Dust settles on what faces up, slab by slab. Broken sides stay dark.
 float slab=textureLod(tile,rock.st,4.5).a*1.8,stone=max(bare,max(sand.stone,dust.stone));
 float fresh=stone*(1.-smoothstep(.70,.97,N.y)*smoothstep(.75,1.25,slab+.25*(1.-bare)));
 // The still views' textures have texels of half a metre. Any closer their dents
 // are blobs that drown the real ones, so those are held down. Their colours stay,
 // and every block takes them from a place of its own, so tone breaks where it does.
 float blob=sat(1.-fp*9.);vec3 M=N*(1.+1.9*smoothstep(.55,.10,fp));level=max(level,2.*blob);
 float cut=(6.*(rock.up-rock.low)*far+3.*(big.up-big.low)*wide_)*bare/U;y+=cut;
 // Beds are a sine in the originals, which the stone's own noise breaks up. From
 // afar that noise is gone and the sine would rule lines, so it wanders and fades.
 float cold=smoothstep(.35,.65,m.a+.3*(n-.5)),even=smoothstep(2.6,.7,fp),wander=1.3*bandOf(1,q)+1.6*sin(y*17.);
 if(cold>0.){
  // Mirror the bedding by the way a face looks, or it smears along it.
  vec2 k=vec2(N.x+.16*(n2-.5)>0.?-1.:1.,N.z+.16*(n2-.5)>0.?-1.:1.);
  vec2 st=vec2(k.x*(.407*p.x+lay[0].x)-k.y*(.27*p.y+lay[0].z)+.102*y,.226*y+k.x*(.112*p.x+lay[0].y)+k.y*(.138*p.y+lay[0].w));
  vec2 stratum=vec2(k.x*(.35*p.x+lay[1].x)-k.y*(.264*p.y+lay[1].z)+.068*y,.28*y+k.x*(.036*p.x+lay[1].y)+k.y*(.021*p.y+lay[1].w));
  float beds=1.5*even*sin(mod(157.*y,2.*pi)+k.x*(157.*.17*p.x+lay[2].x)-k.y*(157.*.09*p.y+lay[2].y)+wander)-1.7;
  c+=cold*noxStone(length(M)*normalize(N+vec3(0.,.6*(1.-vale)*smoothstep(.1,.8,fp),0.)),V,h/U,st,stratum,beds,clamp(level,0.,6.),m.g,sun,second,lamp*day,o.x,1.-(1.5-.5*vale)*(1.-o.y),o.z*day)*mix(1.,.62,fresh*blob);
 }
 if(cold<1.){
  vec2 b=face==0?p.yx:p,st,up;float beds;vec4 L=face==1?lay[5]:face==0?lay[4]:lay[3];
  if(face==1){st=vec2(b.x+.018*y,.95*b.y+.048*y)*.25+L.xy;up=vec2(2.9*b.x,3.32*b.y+.77*b.x)*.25+L.zw;beds=63.*.25*3.32*y;} // level, or flat ground is ruled with lines
  else{st=vec2(b.x+.018*b.y,.048*b.y+.95*y)*.25+L.xy;up=vec2(2.9*b.x+.056*b.y,3.32*y+.77*b.x+.036*b.y)*.25+L.zw;beds=(face==0?lay[6].y:lay[6].x)+63.*.25*(3.32*y+.77*b.x+.036*b.y);}
  beds=1.5*even*sin(beds+wander)-4.1;Crag t;
  vec3 warm=coastStone(M/max(.35,N.y),V,st,up,beds,max(-.35+2.*blob,log2(fp/1.19)+wide),h/U*.25*mix(1.,.45,fresh),exp(-h/U*11.),sun,second,vec3(.68,.357,.18)*day+.64*max(vec3(0.),lamp-vec3(.57,.29,.115)),o.x,o.z*day,o.y,t);
  c+=(1.-cold)*warm*mix(1.,.47+.75*m.b,.6);
 }
 c*=mix(1.,shade,.95-.475*smoothstep(.1,.8,fp))*exp2(step_.z);
 vec3 key=lamp*day*o.x;
 // The disk fills half the sky, and what it lights throws light back. The still views
 // never show a face that looks away from it, and their formulas leave those black.
 c+=mix(vec3(.088,.083,.080),vec3(.060,.055,.053),stone)*vec3(.13,.18,.27)*sat(.25-.75*dot(N,sun))*(.55+.45*N.y)*(1.-o.y)*(.45+.55*day)*(.35+.65*shade)*(.55+.45*slab)*(1.-.9*vale);
 if(stone<1.){
  // Ash is matt and greyer than the rock it came from, and as pale in shade.
  // Wind sorts it: heavy dark grains here, pale dust there.
  vec4 sift=textureLod(gas,upon(bands[1],q)*vec2(1.296875,.546875),max(0.,log2(fp*2048.*1.3/167.)));
  float k=dot(N,sun),mull=sat(.5+.9*(slab-1.)+.4*(m.g-.5)+1.5*(sift.g-.5)+.9*(sift.a-.5));
  vec3 dull=mix(vec3(.034,.034,.036),vec3(.079,.074,.071),mull)*(vec3(.115,.185,.30)*(.45+.55*N.y)*(1.-o.y)+key*sat(.12+.88*k)*1.55+vec3(.30,.16,.07)*o.z*day*sat(dot(N,second)))*mix(1.,shade,.8)*mix(vec3(1.),vec3(.62,.60,.56),vale);
  c=mix(mix(mix(vec3(dot(c,vec3(.3,.5,.2))),c,.62)*.72,dull,.7),c,stone);
 }
 vec3 H=normalize(sun+V);float nh=sat(dot(N,H)),slip=pow(1.-sat(dot(V,H)),5.);
 // Fresh basalt is glass at its edges. Near the water everything is.
 float wet=smoothstep(1.7,.25,h+1.2*(shade-1.))*sat(1.6-fp*.4)*step(.0,h),gloss=fresh*(.25+.75*smoothstep(.7,1.2,slab));
 c*=1.-.5*wet;
 c+=key*(0.*gloss*(.05+slip)*(.35*pow(nh,20.)+1.3*pow(nh,110.))+wet*(.035+slip)*(.6*pow(nh,40.)+4.*pow(nh,240.)));
 // Rime where it is cold, on what faces up and lies out of the light.
 float rime=smoothstep(.62,.92,m.a)*smoothstep(.66,.94,N.y+.25*(slab-1.))*sat(.25+.9*(1.-bare)+.5*(1.-o.x)+.8*(1.-shade))*smoothstep(1.5,6.,h);
 rime*=sat(1.3-fp*1.4)*.62*(1.-.75*vale)*mix(1.,smoothstep(.45,1.05,grit.shade),near);
 c=mix(c,vec3(.20,.24,.30)*(vec3(.089,.17,.312)*2.2*(1.-o.y)+key*sat(dot(N,sun))*1.15),rime);
 c*=overcast;
 // Cold mist over the foot of the warm coasts, white where the surf throws it up. None from above 500 m, none nearer than 60 m.
 if(cold<1.&&eye.y<500.&&dist>60.){
  float away=acos(clamp(dot(normalize(q+vec2(1.e-3,0.)),normalize(sunDir.xz)),-1.,1.)),near_=smoothstep(500.,80.,eye.y)*smoothstep(60.,400.,dist),thick=.23+.77*(1.-exp(-dist*.043/U)),line=h/U*56./sqrt(dist/U);
  vec2 at_=vec2(atan(q.x,q.y)*.42+.0013*eye.w,log(dist/U)*.112+h/dist*1.72);vec4 humid=textureLod(gas,at_,1.),vapor=textureLod(gas,at_*vec2(1.1,3.03)+.051*humid.rg-vec2(.0018*eye.w,0.),.85);
  c+=(1.-cold)*near_*(.83*mix(vec3(.021,.047,.085),vec3(.194,.071,.024),exp(-away*away/.22))*exp(-max(h,0.)/dist*18.)*(.41+.47*humid.r+.66*vapor.r)*thick+vec3(.014,.035,.058)*exp(-line*line)*smoothstep(.25,.94,vapor.g+.38*humid.a));
 }
 c*=under;c+=(craftGlow(craftFrom,N)+lamplight(craftFrom,N,0.))*mix(vec3(.088,.083,.080),vec3(.060,.055,.053),stone)*(.35+.65*shade)*(.6+.4*slab);
 // Lava lights the rock around it, from where it is and from below, and has
 // baked and stained it. A river between high walls reaches far up them; right beside it the ground stays darker than the melt.
 // From however far it is seen the light reaches as far: far2 has steps of 256 m wherever there are any, wider ones would paint whole hills.
 vec2 fall=lieIn(q,reach,far1).rg;lieIn(q,max(10.,log2(max(max(abs(q.x),abs(q.y)),1.)/landAt.w)+1.),far2);
 if(far1.r+far2.r>.004){
  // A face takes light from the side it looks to. Where the melt lies the coarse maps do not know well enough: whoever asks them for the way sees their
  // squares on the rock. So the face itself says it, and the noise spreads it.
  float least=log2(max(dist,1.)/85.),turn=1.5*(fract(n*7.13+.31)-.5);vec4 k_;vec2 to=.7*N.xz/max(N.y,.25)-fall;to/=max(.15,length(to));to=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*to;
  // That way the ground is asked at six distances: how steeply does one look down there, does a ledge in between cut it off, and is it melt? Every stretch
  // of it that is seen gives light by the angle it fills. So a wall is bright at its foot and dark at its top, and behind the brink there is none.
  float lid=1.5,seen_=0.;
  for(int i=0;i<6;i++){
   float r=max(7.,fp*2.)*exp2(1.05*(float(i)+n)),l=max(least,log2(r)-.5);vec2 a=q+to*r;l=max(l,reachOf(a,fract(n*5.71+.17)));lieIn(a,l,k_);float down=h-land(a,l);
   float near_=min(atan(down,r*.69),lid),far_=atan(down,r*1.44),mid_=.5*(near_+far_);
   seen_+=smoothstep(.45,.8,k_.r)*max(0.,near_-far_)*sat(dot(N,vec3(to.x*cos(mid_),-sin(mid_),to.y*cos(mid_))))/(1.+r*r*1.6e-4);lid=min(lid,atan(down,r)+.05);
  }
  // The wide steps end in a straight line somewhere: the light has gone out before it.
  float glow=(.34*seen_+.003*far2.r*exp(-max(0.,h-land(q+to*150.,max(9.,least)))/90.))*smoothstep(0.,.35,far1.r+far2.r);
  vec4 mid;lieIn(q,reach+2.,mid);float stain=smoothstep(.02,.35,mid.r)*(1.-smoothstep(.35,.8,far1.r));vec4 where=textureLod(gas,upon(bands[1],q)*1.703125,max(0.,log2(fp*2048.*1.7/167.)));
  c=mix(c,dot(c,vec3(.3,.5,.2))*vec3(2.1,.80,.40),stain*.55*smoothstep(.50,.70,where.r));
  c=mix(c,dot(c,vec3(.3,.5,.2))*vec3(1.75,1.35,.36)*1.5,stain*.8*smoothstep(.56,.70,where.g)*smoothstep(1.05,.75,shade));
  c*=1.-.55*smoothstep(.25,.7,m.r);
  // Rock takes little of it: a deep red, orange only right beside the melt. The light comes in flat over the ground, so every hollow stays dark and the
  // grain of the stone stands out as it does by day.
  glow*=melted;glow*=.5/(1.+glow);c+=mix(vec3(1.,.10,.010),vec3(1.,.17,.024),sat(glow*2.6))*glow*pow(shade,2.7)*slab*mix(slab,1.,.4)*1.2*(1.-.6*o.y);
  // The last heat of the bank shows in its cracks. The biggest are wider than a
  // step and would be flat stripes, and light has no say in it.
  float deep=mix(1.,rock.shade*mix(1.,grit.shade,near),bare*far);
  c+=incandescent(.75*smoothstep(.55,.12,deep)*smoothstep(.35,.80,m.r))*stone;
 }
 if(liquid>0.)word=.25;
 return c+coastFire(q,h,fp);
}
vec3 unpackN(float w){
 if(w<2.)return vec3(-2.);
 float k=floor((w-2.)*4194304.+.5),b=floor(k/2048.);vec2 o=vec2(k-b*2048.,b)/2047.*2.-1.;
 vec3 n=vec3(o,1.-abs(o.x)-abs(o.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x<0.?-1.:1.,n.y<0.?-1.:1.);
 return normalize(n);
}
void main(){`+landStart+`
 if(high||f.w==0.)discard;
 // The mirrored world is lit as it stands and seen from under the water.
 float none;
 if(f.w<0.)rel=bent(vec3(f.x,-f.y-eye.y,f.z));
 far=length(rel);
 vec3 V=f.w<0.?-normalize(vec3(f.x,f.y+eye.y,f.z)):-rel/far,c=surface(f.xz,f.y,unpackN(abs(f.w)),V,far,none);
 if(word>0.){vec4 a=airTo(f.w<0.?vec3(rel.x,-rel.y,rel.z):rel,f.y);c=c*a.a+a.rgb;}
 frag=vec4(max(c,vec3(0.)),pool?1.:0.);gl_FragDepth=word;
}`;
// Where the patterns sit at the camera, worked out in doubles and folded by a
// length that every one of them repeats over.
function layVars(e){
 const X=e[0]/260,Z=(e[2]-NOX_Z)/260,m=(v,n)=>wrap(v,n),T=2*PI,q=.25;
 const A=[X+.018*Z,.048*Z,2.9*X+.056*Z,.77*X+.036*Z],B=[Z+.018*X,.048*X,2.9*Z+.056*X,.77*Z+.036*X],C=[X,.95*Z,2.9*X,3.32*Z+.77*X];
 const put=a=>[m(a[0]*q,100),m(a[1]*q,100),m(a[2]*q,1),m(a[3]*q,1)];
 return new Float32Array([m(.407*X,200),m(.112*X,200),m(.27*Z,200),m(.138*Z,200),m(.35*X,200),m(.036*X,200),m(.264*Z,200),m(.021*Z,200),
  m(157*.17*X,T),m(157*.09*Z,T),0,0,...put(A),...put(B),...put(C),m(63*q*A[3],T),m(63*q*B[3],T),m(63*q*C[3],T),0]);
}
// What everything that shades the ground is told in this frame. Each program takes what it knows, and maps first come first.
const all={maps:null,vars:null,tiles:null,lay:null,ribs:null,ball:null};
export function tellGround(p,c,own){
 givePose(p,c);dressCrust(p,c.eye[0],c.eye[2]);for(const k of ['tiles','lay','ribs','ball'])gl.uniform4fv(at(p,k),all[k]);
 return [{...own,...all.maps},all.vars];
}
export function shadeLand(c,spot,maps={},vars={}){
 const v=landVars(c.eye);[all.ribs,all.ball]=nearArches(c.eye);all.tiles=v.tiles;all.lay=layVars(c.eye);
 all.maps={gas:atlas,flow,plates,height:land.height,slope:land.slope,soil:land.soil,...F.skyMaps,...cloudMaps(),...craftKit.maps(),rng:land.lots,tile:crustMaps().tile,still:land.still,...maps};
 all.vars={...air,melted:[lava.lit.melted],landAt:v.landAt,...F.skyVars,...cloudVars(),...craftKit.vars(),...vars};
 // The word goes into a depth buffer. So where there is no melt the card's own depth test turns the lava away, see shadeLava in world/lava.js.
 gl.bindFramebuffer(gl.FRAMEBUFFER,F.underZ.f);gl.depthMask(true);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.ALWAYS);
 // The finest footprint there is lies straight below, on the highest summit. Is even that one the map's, no ground is left: mapped() in globe.glsl.js.
 const y=c.eye[1],low=y<9000||Math.log2(Math.max(1,(y-5000)*air.lens[0]/Math.max(1,1080*air.lens[2])))-1.5*(1-smooth(9000,30000,y))<5.1;
 if(low)flatPass(F.P.land,F.underZ,...tellGround(F.P.land,c,{spot}),SHOWS.land|SHOWS.glass);
 if(y>2500)flatPass(F.P.landMap,F.underZ,...tellGround(F.P.landMap,c,{spot}),SHOWS.land);
 gl.depthFunc(gl.LEQUAL);gl.disable(gl.DEPTH_TEST);
}

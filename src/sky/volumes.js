// Smoke that systems bring: eruption clouds, falls of ash, currents along the ground, steam, spray. It is marched into the two
// half-size images of the plumes, sorted among them by distance. So clouds, haze, the way back to full size, depth, motion
// and the water's mirror need nothing of their own. There are two ways to take part.
//
// 1. A DENSITY, for everything that may pass through something else. All densities together are one march, so no seam is seen
//    between a column, the ash that falls out of it and the current at its foot. A system says what lies where, and no more:
//
//    add({name:'column',order:10,places:1,density:`
//     uniform vec4 columnAt;                       // uniforms, maps and helpers of its own begin with its name
//     void column(vec3 q,float t,inout float thick,inout vec3 glow,inout float ash){ // called like the system
//      vec3 p=q-columnAt.xyz;float r=length(p)-columnAt.w;
//      if(r>90.){room=r-80.;return;}               // nothing here, and nothing for so many metres
//      thick=.03*smoothstep(0.,60.,(lumps(p,900.,t).r-.75)*200.-r);room=60.;ash=1.;go=vec3(0.,40.,0.);
//     }`,
//     bounds(c){return on?{p:[x,y,z],r:1200}:null},
//     vars(c){return {columnAt:[x-c.eye[0],y,z-c.eye[2],1000]}},maps(c){return {}}});
//
//    q      the place: metres east and north of the eye, height above the sea in y. The same in the water's mirror
//    t      metres from the eye, for the size of what can be seen: fine(t) metres. Light is asked for with a larger one
//    thick  what a metre takes away: 1/thick is about how far one sees in it. .002 a haze of ash, .02 steam, .05 a dense column
//    glow   light it gives off, a metre. Within dense smoke glow/thick is what the eye gets. It has to have some thickness
//    ash    0 white steam to 1 dark ash
//    It may also set, and should:
//    room   how far one may go on before anything changes. Where thick is 0: metres to the nearest smoke, there must be none before that
//           (but in a haze add the size of its lumps: nobody has to find its rim, and looks that creep up to it are lost behind it).
//           Inside: the size of its lumps, in thin haze also .4/thick if that is more. The march goes by it, so this is what makes it
//           both fine and fast. Without it the steps are even, so say it on every way out. The skin of a dense body is found by itself, however thick it is
//    go     metres a second in which it moves, east, up, north. Without it the picture smears where it is quick
//    open   how much sky the place sees by itself: 0 deep in a crease, 1 on the back of a lump, .6 if nobody says so
//    which  for reading: the number of the bounds, 0 to places-1, when a system has several of its kind at once
//    rough  for reading: true when only a shadow is asked for. The finest lumps may be left out then, that saves a third of the light
//    There are: curl, 96 cells to a side, repeats after 1: r, g rounded lumps (mean .75), b, a soft fields (mean .5);
//    lumps(p,size,t) reads it with as many metres to its side and no finer than can be seen; fine(t); sat, g, rot, white, eye.
//    It is asked some twenty times for every pixel, for the light too, but only inside its bounds. Three looks into curl are fine.
//    bounds: {p,r} a ball, {lo,hi} a box, {lo,hi,round:true} the ellipsoid in it, a list of up to `places` of them, or null.
//    Corners on the chart, height above the sea in y. The tighter, the faster and the finer. What overlaps is one march.
//    maps: texture places are counted, 8 of 16 are taken here, F.sea among them. All densities together may have 5. A map that is not there yet is black.
//    unseen: true for a body that a program of its own draws (2.): it is not marched, but it stands in the light. A rough shape is enough,
//    nothing finer than 100 metres is seen of it: so the ash beside a column and the land behind it lie in its shadow, and its glow lights them.
//
// 2. A PROGRAM OF ITS OWN, for what stands alone: volumeHead() starts its fragment shader, lineOfSight, put and leave do the rest.
//    far(c,flip)   metres to its middle, or undefined when nothing of it is in view. A list of distances when it has several pieces,
//                  each then has a place of its own among the smoke. flip: -1 for the world that the water shows
//    volume(c,e,m) draws it: give(P,e.maps,{...e.vars,...}). Both images are bound, it blends front over back. m.part: which of the list
//
// How fine it all is: level('smoke') of base/detail.js, volumes.steps for the governor (1 to .7).
import {cross3,smooth,unit,wrap} from '../base/maths.js';
import {level,part} from '../base/detail.js';
import {RP} from '../base/planet.js';
import {add,having,systems} from '../base/systems.js';
import {gl} from '../page/observatory.js';
import {air,airMaps,at,drop,give,givePose} from '../render/draw.js';
import {lampShape,LAMPS,lamps,lampVars} from '../render/lamps.js';
import {bentJs} from '../render/lens.js';
import {PAIR,pairShape,pairSurface} from '../render/pair.js';
import {meshProgram} from '../render/programs.js';
import {flatHead,flightCommon,flightHead} from '../render/shared.glsl.js';
import {expect} from '../render/pace.js';
import {F} from '../render/targets.js';
import {airShape} from './air.glsl.js';
import {boreShape,boreVars} from './bore.js';
import {cloudVeil,overcastMaps,overcastShape,overcastVars,skyPart} from './veil.js';
import {globe} from '../world/globe.js';
import {inView,viewPlanes} from '../world/mesh.js';

export const volumes={steps:1,list:[],n:0,box:null,shown:0,main:0,side:0,full:0,curl:null,pair:null,dense:null,around:null,paint:null,now:null,next:null};
export const volumeVars=lampVars;
// What the fragment shader of a volume starts with. packed: its two pictures go into one, see render/pair.js, and whoever draws it lays them out.
export const volumeHead=(packed=false)=>`
precision highp sampler3D;
`+(packed?pairShape+`layout(location=0) out ${PAIR};vec4 frag,where;
`:'layout(location=0) out vec4 frag;layout(location=1) out vec4 where;\n')+`uniform sampler2D depth,spot;uniform sampler3D curl;uniform vec4 pick;uniform float flip;
`+skyPart()+airShape+cloudVeil()+overcastShape()+lampShape+`
struct Sum{vec4 c;float trans,mean,hid;}; // light and cover, what still gets through, depth, share behind a cloud
ivec2 px;vec3 way;float stretch,end,fade=1.;Cloud cloud; // way: from the eye through this pixel; end: metres to land, sea or sky
// The place on the chart of what lies p from the eye: offsets in xz, height above the sea in y. The inverse of bent().
vec3 placeAt(vec3 p){
 float l=dot(p.xz,p.xz),y=p.y+eye.y,R=RP+y,k=l/(R*R);
 return vec3(p.xz*(RP/R*(1.-k*(.33333333-k*(.2-k*.14285714)))),flip*(l+y*(y+2.*RP))/(sqrt(l+R*R)+RP)).xzy;
}
// The line of sight of this pixel. False: nothing to do here.
bool lineOfSight(){
 px=ivec2(gl_FragCoord.xy)*2+ivec2(pick.xy);way=sight((vec2(px)+.5)*lens.yz);stretch=length(way);way/=stretch;
 float z=texelFetch(depth,px,0).r,sea=seaAlong(way,px);end=z<1.?reachOf(z)*stretch:sea>0.?sea:1.e9;
 // In the water's mirror only where there is water, and as far as the mirrored land.
 if(flip<0.){vec4 f=texelFetch(spot,px,0);if(f.w>0.||sea<=0.)return false;end=f.w<0.?length(bent(vec3(f.x,-f.y-eye.y,f.z))):1.e9;}
 cloud=cloudOver(px);return true;
}
// One step: a, how much of what is behind it hides; light, its own. t: metres from the eye.
void put(inout Sum s,float t,float a,vec3 light){
 float part=s.trans*a,far=beyond(cloud,t);s.c+=part*vec4(light*(1.-cloud.c.a*far),1.);s.hid+=part*far;s.mean+=part*depthOf(t/stretch);s.trans*=1.-a;
}
// The sum goes into both images. go: metres a second in which the smoke moves on the chart.
void leave(Sum s,vec3 go){
 if(s.c.a<1.e-5||max(s.c.a,max(s.c.r,s.c.g))<.003)discard;
 // The sky behind is so bright that the last parts in a hundred of it would still show.
 float at=reachOf(s.mean/s.c.a)*stretch,a=1.-s.trans*smoothstep(.02,.25,s.trans),k=a/s.c.a;s.c*=k;s.mean*=k;s.hid*=k;
 vec3 rel=way*at;float high=placeAt(rel).y;rel.y*=flip;vec4 haze=airTo(rel,max(0.,high));
 frag=vec4(max(s.c.rgb*haze.a+haze.rgb*(a-s.hid*cloud.c.a)+cloud.c.rgb*s.hid,vec3(0.)),a)*fade;
 vec3 was=rel-go*vec3(1.,flip,1.)*pick.z;vec4 c0=viewProj*vec4(rel,1.),c1=viewProj*vec4(was,1.);
 where=vec4(s.mean,(c1.w>.1&&c0.w>.1?clamp(.5*(c0.xy/c0.w-c1.xy/c1.w),-.05,.05):vec2(0.))*a,a)*fade;
`+(packed?' pair=pairOf(frag,where);\n':'')+`}
`;
// ---- The march of all densities.
const UNIT=.004;
const PER=6; // vec4 for every place: middle in the bent world and its kind; three axes over their half lengths; two corners on the chart
const each_=(list,f)=>list.map(q=>Array.from({length:q.places},(_,j)=>f(q,j,q.first+j)).join('')).join(''),seen_=list=>list.filter(q=>!q.s.unseen);
// What the march and the cells of light have in common: everything that is at one place, added up.
const gatherText=(list,n)=>`
uniform vec4 volBox[${PER*n}];
int which;vec3 go;float room,open;bool rough=false;
float fine(float t){return t*lens.x*2.;}
vec4 lumps(vec3 p,float size,float t){return textureLod(curl,p/size,log2(fine(t)/size*96.));}
`+list.map(q=>q.s.density).join('\n')+boreShape+`
float thick_,ash_,open_,room_,lump_,size_,blind=1.e9;vec3 glow_,go_; // room_: metres to the next smoke that is not here yet, blind where one of them does not say; lump_: the size of what is here
bool inside(int k,vec3 q){return volBox[${PER}*k].w>.5&&all(greaterThan(q,volBox[${PER}*k+4].xyz))&&all(lessThan(q,volBox[${PER}*k+5].xyz));}
// Everything that is at one place, added up.
void gather(vec3 q,float t){
 thick_=ash_=open_=size_=0.;glow_=go_=vec3(0.);room_=lump_=1.e9;
`+each_(list,(q,j,k)=>` if(inside(${k},q)){
  which=${j};go=vec3(0.);room=1.e9;open=.6;float a=0.,b=0.;vec3 c=vec3(0.);${q.s.name}(q,t,a,c,b);a=max(a,0.);
  thick_+=a;ash_+=a*b;open_+=a*open;go_+=a*go;glow_+=c;if(a>0.)lump_=min(lump_,room);else room_=min(room_,room<1.e8?room:blind);size_=max(size_,volBox[${PER*k+4}].w);
 }
`)+` if(thick_>0.){float k=1./thick_;ash_*=k;open_*=k;go_*=k;k=boreLeft(q);thick_*=k;glow_*=k;}
}
`;
const marchText=(list,n)=>volumeHead(true)+gatherText(list,n)+`
uniform vec4 volHow; // steps, steps toward the light, looks around for the sky and the lamps, what is left of it from afar
uniform highp sampler3D volAround;uniform vec4 cellAt,cellTo; // light from farther away, in cells: their corner from the eye, metres to a cell; how many, 1 if there are any
// From where to where the line of sight runs through one of them.
vec2 through(int k){
 vec4 m=volBox[${PER}*k];if(m.w<.5)return vec2(1.,0.);
 vec3 X=volBox[${PER}*k+1].xyz,Y=volBox[${PER}*k+2].xyz,Z=volBox[${PER}*k+3].xyz,o=-vec3(dot(m.xyz,X),dot(m.xyz,Y),dot(m.xyz,Z)),d=vec3(dot(way,X),dot(way,Y),dot(way,Z));vec2 r;
 if(m.w<1.5){
  d=mix(d,vec3(1.e-12),lessThan(abs(d),vec3(1.e-12)));vec3 a=(-1.-o)/d,b=(1.-o)/d,u=min(a,b),v=max(a,b);r=vec2(max(u.x,max(u.y,u.z)),min(v.x,min(v.y,v.z)));
 }else{float a=dot(d,d),b=dot(o,d),h=b*b-a*(dot(o,o)-1.);if(h<=0.)return vec2(1.,0.);h=sqrt(h);r=vec2(-b-h,h-b)/a;}
 return vec2(max(r.x,0.),min(r.y,end));
}
vec3 L,lamp;float day,shade,phase;bool known;
// How many looks toward the disk smoke of this thickness needs. What stands farther off than a cell is known, and in thin smoke that is all
// there is to ask. In dense smoke the first cell is looked at here, first the lump before it, last the end of the cell.
int looksFor(float thick){float full=thick*cellAt.w;return known?full<.6?0:full>12.?3:2:int(volHow.y);}
float reachFor(float lump,float size){return known?1.3*cellAt.w:max(size*.6,lump*4.);}
// What smoke at q sends to the eye. tau: smoke before the disk, up: above, near: before the lamp, all as far as it was looked for.
vec3 litAs(vec3 q,float thick,float ash,float sees,float tau,float up,float near,float far,bool looked,vec3 glare,float dist){
 // Known from the cells: the rest of the smoke before the disk, how much of the sky is seen, the glow of all that is around.
 vec4 around=vec4(0.);float sky=volHow.z>.5?exp(-.55*up):.6;
 if(known){
  vec3 k=1./(cellAt.w*cellTo.xyz),o=(q-cellAt.xyz)*k;around=textureLod(volAround,(o+(L+vec3(0.,1.,0.))*.5*cellAt.w*k).xzy,0.);
  tau+=.45*(looked?textureLod(volAround,(o+L*far*k).xzy,0.).r:around.r);sky=around.g;
 }
 vec3 cool=mix(vec3(.052,.074,.108),vec3(.0150,.0180,.0265),ash),warm=mix(vec3(.58,.55,.53),vec3(.124,.114,.111),ash);
 // Light goes astray in smoke, and part of it gets much deeper than a straight ray would.
 float beam=.64*exp(-tau)+.30*exp(-.34*tau)+mix(.18,.07,ash)*exp(-.1*tau);
 vec3 c=cool*(.09+.24*sky+(.28+.95*sky)*sees)+warm*lamp*day*beam*mix(shade,1.,smoothstep(1600.,3400.,q.y))*phase*(.45+.75*sees);
 c+=glare*mix(vec3(.30),vec3(.082,.074,.070),ash)*(.60*exp(-near)+.28*exp(-.25*near)+.12*exp(-.04*thick*dist))*(.45+.75*sees);
 // Glowing smoke lights its neighbours. Blue goes with red and green as it does for whatever glows of heat.
 return c+vec3(around.ba,around.a*around.a/max(around.b,1.e-6))*mix(vec3(.75),vec3(.24,.21,.20),ash)*(.3+.9*sees);
}
// The line of sight is cut into pieces that end at the same places for all its neighbours: one, two, four... units long, ending at
// multiples of that, the unit growing with the distance. Every pixel looks at one place in each piece, at the same share of all of them.
// So what the nine pixels around see together is even, where steps that go their own way leave dust at every rim.
// Smoke that is dense for such a piece would turn all of it dark at once, and the pieces would show on it as rings. There its skin is
// looked for first, and from the skin on it has pieces of its own, as long as light gets into it. Neighbours find the same skin.
float cutAt(int u){return 250.*(exp(${UNIT}*float(u))-1.);}
int cutOf(float t){return int(log(1.+t/250.)/${UNIT}+1.e-3);}
void main(){
 if(!lineOfSight())discard;
 float t=1.e9,t1=-1.,len=0.;
`+each_(list,(q,j,k)=>` vec2 r${k}=through(${k});if(r${k}.y>r${k}.x){t=min(t,r${k}.x);t1=max(t1,r${k}.y);len+=r${k}.y-r${k}.x;}
`)+` if(t1<=t)discard;
 len=min(len,t1-t);fade=volHow.w;known=cellTo.w>.5;
 // A line that grazes a body needs half as many looks again, or it would end before it is past.
 float even=max(len/volHow.x,.2),n=1.5*volHow.x,dice=white(vec2(px)*.5+.5);blind=even;
 vec3 mid=placeAt(way*(t+.5*min(len,30000.)));L=restAt(sunDir,upAt(mid.xz));lamp=lampLight();
 float toward=dot(vec3(way.x,way.y*flip,way.z),sunDir);day=smoothstep(-.12,.06,sunDir.y);shade=1.;if(!known)shade=overcast(mid.xz);phase=.75+.25*toward*toward+3.2*exp(-6.*(1.-toward));
 // Thin smoke is taken to change evenly from one look to the next, so its sum is the same however long the pieces are. Counted by one
 // look a piece, lumps between two looks are lost, and wherever pieces change their length a border would stand in the haze.
 // done: as far as this all is added up; from: where the next piece begins; free: as far as this nothing dense stands; own: in dense smoke;
 // thin: how thick it was at the last look, -1 for unknown; rich: the most of the last few; owe: what was passed and has no light yet.
 Sum s=Sum(vec4(0.),1.,0.,0.);vec3 drift=vec3(0.),light=vec3(0.),on=vec3(0.),hot=vec3(0.);
 float f=0.,litBy=1.,lit=0.,done=t,from=t,want=even,free=t,thin=t>0.?0.:-1.,rich=0.,dense=0.,lo=0.,hi=0.,owe=0.;int hunt=0;bool own=false,over=false;
 // The smoke that waits for its light, and how many looks toward that are still to come: to the disk, up, to the lamp that does most.
 vec3 qL=vec3(0.);float tL=0.,thickL=0.,ashL=0.,seesL=0.,lumpL=1.,sizeL=1.,partL=0.,tau=0.,up=0.;int ask=0,suns=0;
 int others=(!known&&volHow.z>.5?1:0)+(lampsOn>.5?1:0);
 // When there are no looks left, a skin that is being looked for is still found and lit, or all that is behind it would shine through.
 // One look a round, whatever it is for. Neighbours then never wait for each other, as they do when one loop stands in another.
 for(int i=0;i<160;i++){
  if(ask<1&&(over||s.trans<.02||f>=n&&hunt<1&&(!own||litBy<1.)))break;
  bool aside=ask>0,ready=false;vec3 q,glare=vec3(0.),to=vec3(0.,1.,0.);float p,run=0.,near=0.,dist=1.,a=from,b=min(from+want,t1),unit=${UNIT}*(from+250.);
  int turn=suns+others-ask;bool sun=turn<suns,last=ask==1;
  if(aside){
   vec3 d=L;float s;
   if(sun){
    // In steps that grow.
    float far=reachFor(lumpL,sizeL),w=clamp(lumpL*.45,.5*fine(tL),far*.2),grow=pow(far/w,1./max(float(suns)-1.,1.)),k=pow(grow,float(turn)),e=sqrt(grow);
    s=w*k;run=min(s*e,far)-(turn>0?s/e:0.);
   }else{
    s=lumpL*1.2;run=lumpL*2.5;d=vec3(0.,1.,0.);
    if(last&&lampsOn>.5){
     float best=0.;vec3 m=vec3(qL.x,qL.y-eye.y,qL.z);
     for(int i=0;i<${LAMPS};i++){
      if(float(i)>=lampsOn)break;
      vec3 d=lampPoint(i,m);float k=dot(d,d);if(k>=lampAt[i].w*lampAt[i].w)continue;
      vec3 c=lampTint[i].rgb*lampFall(i,k);glare+=c;float w=c.r+c.g+c.b;if(w>best){best=w;dist=sqrt(k);to=d/max(dist,.01);}
     }
     d=to;s=min(lumpL,dist*.6);run=min(lumpL*2.,dist);
    }
   }
   q=qL+d*s;p=max(tL,s*.4/(lens.x*2.));
  }else{
   if(hunt>0){a=lo;b=hi;p=.5*(a+b);}
   else{
    if(!own){
     float next=1.e9;bool here=false;
`+each_(list,(q,j,k)=>`     if(r${k}.y>r${k}.x&&r${k}.y>a+.01){if(r${k}.x<=a+.01)here=true;else next=min(next,r${k}.x);}
`)+`     if(!here){
      // Out of it. What the last look met thins out as far as its bounds.
      if(thin>0.){float x=1.-exp(-.5*thin*(from-done));drift+=s.trans*x*on;put(s,.5*(from+done),x,light);}
      a=done=from=free=next;want=even;thin=0.;unit=${UNIT}*(from+250.);
     }
     // How long the next piece may be: as far as the last look says, a power of two. It ends where such a piece ends for all neighbours.
     int S=int(exp2(clamp(floor(log2(max(want,.01)/unit)+.1),0.,7.))),u=cutOf(from),e=(u/S+1)*S;if(float(e-u)<.3*float(S))e+=S;
     b=min(cutAt(e),t1);
    }
    p=a+(b-a)*dice;
   }
   q=placeAt(way*p);f+=1.;
  }
  rough=aside;gather(q,aside||own||hunt>0?p:max(p,.12*(b-a)/(lens.x*2.)));
  if(aside){
   float x=thick_*run;if(sun)tau+=x;else if(last&&lampsOn>.5)near=x+.35*thickL*(dist-run);else up+=x; // of the way to the lamp the first lump is looked at, the rest is taken to be like here
   ask--;ready=ask<1;
  }else if(from>=t1)over=true;
  else{
   // No farther than to where something else may begin. Nobody speaks for a body whose bounds are still ahead, or that the line is in only as the bent world has it.
   float ahead=1.e9;
`+each_(list,(q,j,k)=>`   if(r${k}.y>max(p,r${k}.x)&&!inside(${k},q))ahead=min(ahead,r${k}.x>p?r${k}.x:p+blind);
`)+`   if(!own&&hunt<1)b=min(b,p+max(room_,unit));
   if(thin<0.)thin=thick_;
   float ds=own?b-a:p-done;
   if(hunt>0){
    if(thick_>.4*dense)hi=p;else{owe+=.5*(thin+thick_)*(p-lo);lo=p;thin=thick_;}
    hunt--;
    if(hunt<1){
     // There it is, between the two. The haze as far as that, then on in pieces of its own.
     float at=.5*(lo+hi);owe+=thin*(at-lo);if(lit>0.){float x=1.-exp(-owe);drift+=s.trans*x*on;put(s,.5*(at+done),x,light);owe=0.;}
     done=from=at;own=true;want=.5/dense;litBy=1.;
    }
   }else if(!own&&thick_*ds>.8){
    if(thin>.35*thick_){own=true;want=.5/thick_;from=done;} // no skin, it was as dense before
    else{dense=thick_;lo=free<p?free:done;owe=thin*(lo-done);hi=p;hunt=int(clamp(ceil(log2((hi-lo)*dense*2.)),1.,4.));}
   }else{
    // Half of what lies between two looks is like the one, half like the other. Behind the last one it goes on to the land or thins out to its bounds.
    float before=own?0.:.5*thin*ds,here=thick_*(own?ds:.5*ds+(b<t1-.05?0.:(t1-p)*(t1>end-.1?1.:.5)))+owe,both=before+here,thick=max(thick_,1.e-6),o=1.-exp(-both);owe=0.;
    if(both>1.e-7){
     // Its light may have to wait, all else of it is added up at once.
     float at=own?p:.5*(done+p),part=s.trans*o,far=beyond(cloud,at),k=part*(1.-cloud.c.a*far),w=here/both;vec3 glowing=glow_/thick;
     on=mix(on,go_,w);drift+=part*on;s.c+=vec4(k*mix(hot,glowing,w),part);s.hid+=part*far;s.mean+=part*depthOf(at/stretch);s.trans*=1.-o;litBy+=part;hot=glowing;
     if(thick_>0.&&(litBy>(own?.4:.07)||thick>2.5*lit)){
      qL=q;tL=p;thickL=thick;ashL=ash_;seesL=open_;lumpL=clamp(lump_,fine(p),1.e4);sizeL=size_;partL=k;tau=up=0.;litBy=0.;lit=thick;
      suns=looksFor(thick);ask=suns+others;ready=ask<1;
     }else s.c.rgb+=k*light;
    }
    thin=thick_;rich=max(thick,rich*.75);
    // When there are few looks left it goes on in even strides, for the line has to get to its end; the end of dense smoke is near.
    float rest=min(t1-b,4./thick)/max(n-f,1.)*smoothstep(.35,.95,f/n),more=1.+3.*(1.-s.trans);bool deep=own&&rich*max(lump_,unit*4.)>.6,told=room_<1.e8; // deep: a lump of it hides what is behind
    // In the clear on to where something may begin, in haze to the end of the piece. The next piece may reach a little farther.
    bool clear=!deep&&thin<=0.&&told;free=told?min(p+room_,ahead):p;from=clear?max(b,free):b;done=own?from:clear?max(p,free):p;
    // It is shorter among dense lumps, also when this look fell into the gap between two, and longer the less is still seen through what is before it.
    want=deep?max(min(lump_,.5/rich)*more,rest):max(min(min(lump_,.8/rich)*more,told?min(p+1.2*room_,ahead+blind)-from:thin>0.?1.e9:even),max(rest,unit));
    own=deep;over=from>=t1-.05;
   }
  }
  if(ready){light=litAs(qL,thickL,ashL,seesL,tau,up,near,reachFor(lumpL,sizeL),suns>0,glare,dist);s.c.rgb+=partL*light;}
 }
 // Out of looks within dense smoke: the rest of it is like the last.
 if(own&&s.trans>=.02&&!over){drift+=.95*s.trans*on;put(s,from,.95,light);}
 leave(s,drift/max(s.c.a,1.e-5));
}`;
// ---- Light from farther away than a lump, for the smoke that fills most of the picture. First how dense it is and how it glows, in
// cells, and in coarser and coarser ones; then for each cell what stands between it and the disk, how much of the sky it sees,
// and how much glow comes from around it. That is one look for the march instead of many, without noise, and the cloud above shades
// the column under it. All of it is made again and again, a few layers in every frame.
// A layer is all cells of one height, the third axis of the textures, for there are fewest of them. Each is a draw of its own: a program that paints
// several at once has its whole text once for each, and Direct3D builds it a second time while the page waits.
const CELLS=[128,72,128],COARSE=4;
const layer=`
layout(location=0) out vec4 frag;
uniform vec4 cellAt,cellTo,cellBy; // corner from the eye, metres to a cell; how many; this layer, the finer level it is made of
vec3 here(){return vec3(gl_FragCoord.x,cellBy.x+.5,gl_FragCoord.y);} // in cells
`;
// Red and green of the glow, blue goes with them; how white it is; how dense.
const denseText=(list,n)=>`uniform sampler3D curl;
`+layer+gatherText(list,n)+`
void main(){rough=true;gather(cellAt.xyz+here()*cellAt.w,cellAt.w/(lens.x*2.));float o=1.-exp(-thick_*cellAt.w);frag=vec4(glow_.rg/max(thick_,1./cellAt.w),(1.-ash_)*o,thick_);}`;
const coarseText=()=>`uniform sampler3D volDense;
`+layer+`
// The finer level is the only one that may be read while this one is painted, so it counts as the first here, for the size of a level as well.
void main(){frag=textureLod(volDense,(here()*exp2(cellBy.y+1.)/cellTo.xyz).xzy,0.);}`;
// What the disk leaves in each cell is known from the last round, so light goes from smoke to smoke, a bit farther in every round.
const aroundText=()=>`uniform sampler3D volDense,volAround;uniform vec3 sunHere;uniform vec4 wasAt;
`+skyPart()+overcastShape()+layer+`
// p in cells
vec4 cell(vec3 p,float lod){vec3 e=p/cellTo.xyz;return any(lessThan(e,vec3(0.)))||any(greaterThan(e,vec3(1.)))?vec4(0.):textureLod(volDense,e.xzy,lod);}
// What lies from here on in the direction d.
float along(vec3 p,vec3 d,float grow,int n){float a=0.,s=0.,w=1.;for(int i=0;i<n;i++){a+=cell(p+d*(s+.5*w),0.).a*w;s+=w;w*=grow;}return a*cellAt.w;}
void main(){
 vec3 p=here();vec2 sum=vec2(0.);float open=0.,all=0.;
 // Fourteen cones reach all around, in coarser cells the farther they get.
 for(int k=0;k<14;k++){
  float a=float(1-2*(k&1)),b=float(1-(k&2)),c=float(1-((k-6)&4)/2),s=1.25,left=1.;
  vec3 d=k<2?vec3(a,0.,0.):k<4?vec3(0.,a,0.):k<6?vec3(0.,0.,a):vec3(a,b,c)*.57735;
  for(int i=0;i<4;i++){
   vec3 at=p+d*s;vec4 q=cell(at,min(log2(1.2*s),${COARSE-1}.));float w=.7071*s,o=q.a*cellAt.w,full=min(w,1./clamp(o,.01,1.));
   float tau=wasAt.w>0.?textureLod(volAround,((cellAt.xyz+at*cellAt.w-wasAt.xyz)/(wasAt.w*cellTo.xyz)).xzy,0.).r:1.e3;
   vec2 sun=skyLamp.rg*(.64*exp(-tau)+.30*exp(-.34*tau)+.09*exp(-.1*tau))*(.12*(1.-exp(-o))+.45*q.b)*.8;
   sum+=left*(q.rg+sun*smoothstep(-.12,.06,sunDir.y))*full;left*=exp(-o*w);s*=2.;
  }
  // Most of the sky's light comes from above, a good part from the sides, a little back from the ground.
  float w=d.y<-.1?.12:.6+.4*d.y;open+=w*left;all+=w;
 }
  // The shadow of the deck of clouds counts as smoke before the disk. It is known for the ground, so ask where that ray would land.
 vec3 q=cellAt.xyz+p*cellAt.w;float deck=mix(overcast(q.xz-sunHere.xz/max(sunHere.y,.1)*q.y),1.,smoothstep(1600.,3400.,q.y));
 frag=vec4(along(p,sunHere,1.14,20)-log(max(deck,.03))/.45,open/all,sum/14.);
}`;
// The shadow of all that smoke on land and craft: how much of it lies between a place and the disk. Drawn as black in front of them,
// like the shadows of the plumes. Water mirrors the sky and hardly shows one, only from high up.
const shadeText=()=>`uniform sampler2D depth;uniform highp sampler3D volDense;uniform vec4 pick,cellAt,cellTo;uniform vec3 sunHere;
layout(location=0) out vec4 frag;layout(location=1) out vec4 where;
`+cloudVeil()+`
void main(){
 ivec2 px=ivec2(gl_FragCoord.xy)*2+ivec2(pick.xy);float z=texelFetch(depth,px,0).r,high=1.;if(z>=1.&&eye.y<12000.)discard;
 vec3 p=sight((vec2(px)+.5)*lens.yz)*reachOf(z);
 if(z>=1.){vec3 d=normalize(p);float t=shell(d,0.);if(t<=0.)discard;high=smoothstep(12000.,36000.,eye.y);p=d*t;}
 // In cells, from half of one on, to where the line toward the disk leaves them.
 vec3 o=(unbent(p)-cellAt.xyz)/cellAt.w,d=mix(sunHere,vec3(1.e-6),lessThan(abs(sunHere),vec3(1.e-6))),a=-o/d,b=(cellTo.xyz-o)/d,u=min(a,b),v=max(a,b);
 float t0=max(.5,max(u.x,max(u.y,u.z))),t1=min(v.x,min(v.y,v.z)),w=(t1-t0)/16.,tau=0.,lod=log2(max(w*.7,1.));if(w<=0.)discard;
 for(int i=0;i<16;i++)tau+=textureLod(volDense,((o+d*(t0+(float(i)+.5)*w))/cellTo.xyz).xzy,lod).a;
 float dark=.66*(1.-exp(-.6*tau*w*cellAt.w))*high*smoothstep(.03,.12,sunHere.y)*cellTo.w;if(dark<.004)discard;
 Cloud cloud=cloudOver(px);frag=vec4(cloud.c.rgb*beyond(cloud,length(p))*dark,dark);where=vec4(0.);
}`;
// Which densities there are is settled when the programs are ordered. After that the march is as it is.
function jobs(){
 const V=volumes;V.list=[];V.n=0;
 for(const s of systems)if(s.density){
  if(!RegExp('void\\s+'+s.name+'\\s*\\(').test(s.density))throw Error('volumes: the density of '+s.name+' has no function '+s.name);
  const places=Math.max(1,s.places|0);V.list.push({s,places,first:V.n});V.n+=places;
 }
 if(!V.n)return {};
 V.box=new Float32Array(4*PER*V.n);V.send=new Float32Array(4*PER*V.n);V.seats=Array.from({length:V.n},()=>({on:false,seen:false,drawn:false,m:[0,0,0],lo:[0,0,0],hi:[0,0,0],r:0,far:0,tall:0,group:0,corner:new Float32Array(24)}));
 const job=t=>({...meshProgram(flatHead,flightHead+flightCommon+t),heavy:true});
 return {volMarch:job(marchText(seen_(V.list),V.n)),volDense:job(denseText(V.list,V.n)),volCoarse:job(coarseText()),volAround:job(aroundText()),volShade:job(shadeText())};
}
// Samplers that nobody has filled yet would all look at the same place, and one of the wrong kind stops the draw.
function blanks(P){
 const V=volumes;
 for(let i=gl.getProgramParameter(P,gl.ACTIVE_UNIFORMS);i--;){
  const a=gl.getActiveUniform(P,i),dim={[gl.SAMPLER_2D]:gl.TEXTURE_2D,[gl.SAMPLER_3D]:gl.TEXTURE_3D,[gl.SAMPLER_2D_ARRAY]:gl.TEXTURE_2D_ARRAY}[a.type];if(!dim||V.blank[a.name])continue;
  const tex=gl.createTexture();gl.bindTexture(dim,tex);dim===gl.TEXTURE_2D?gl.texStorage2D(dim,1,gl.RGBA8,1,1):gl.texStorage3D(dim,1,gl.RGBA8,1,1,1);V.blank[a.name]={tex,dim};
 }
}
const fill=maps=>{const B=volumes.blank;for(const n in B)if(!maps[n]&&!airMaps[n])maps[n]=B[n]};
// The axes of the chart, x metres east and z north of the eye, in the world as it is bent there: east, up, north.
function chartAt(x,z){
 const r=Math.hypot(x,z),l=r>1?Math.sin(r/RP)/r:1/RP,U=[x*l,Math.cos(r/RP),z*l],X=unit([1-U[0]*U[0],-U[0]*U[1],-U[0]*U[2]]);return [X,U,cross3(X,U)];
}
// One of the bounds: its middle, axes and corners, as the shader wants them, and whether it is in view.
function seat(k,b,c,flip,planes){
 const V=volumes,B=V.box,o=4*PER*k,S=V.seats[k],[ex,ey,ez]=c.eye,ball=b.r>0,p=b.p,lo=ball?null:b.lo,hi=ball?null:b.hi;
 const x0=(ball?p[0]-b.r:lo[0])-ex,x1=(ball?p[0]+b.r:hi[0])-ex,y0=ball?p[1]-b.r:lo[1],y1=ball?p[1]+b.r:hi[1],z0=(ball?p[2]-b.r:lo[2])-ez,z1=(ball?p[2]+b.r:hi[2])-ez;
 const x=(x0+x1)/2,z=(z0+z1)/2,a=(x1-x0)/2,d=(z1-z0)/2,wide=1.004+y1/RP,sag=(a*a+d*d)/(2*RP); // the ground falls off under a wide one
 const low=y0-sag,h=(y1-low)/2+(ball||b.round?sag:0),m=bentJs(x,flip*(y1+low)/2-ey,z,ey),r=Math.hypot(x,z),[X,U,Z]=chartAt(x,z),H=[a*wide,h,d*wide];
 S.m=m;S.r=Math.hypot(...H);S.far=Math.hypot(...m);S.tall=h;S.lo[0]=x0;S.lo[1]=y0;S.lo[2]=z0;S.hi[0]=x1;S.hi[1]=y1;S.hi[2]=z1;
 B[o]=m[0];B[o+1]=m[1];B[o+2]=m[2];B[o+3]=ball||b.round?2:1;
 [X,U,Z].forEach((A,i)=>{for(let j=0;j<3;j++)B[o+4+4*i+j]=A[j]/H[i];B[o+7+4*i]=H[i]});
 for(let j=0;j<3;j++){B[o+16+j]=S.lo[j];B[o+20+j]=S.hi[j]}B[o+19]=Math.min(...H);
 for(let i=0;i<8;i++)for(let j=0;j<3;j++)S.corner[3*i+j]=m[j]+(i&1?1:-1)*X[j]*H[0]+(i&2?1:-1)*U[j]*H[1]*flip+(i&4?1:-1)*Z[j]*H[2];
 // Out of view, or behind the curve of the ground.
 const past=r-Math.hypot(a,d)-Math.sqrt(Math.max(0,ey)*(2*RP+ey));return inView(planes,m,S.r)&&!(past>0&&past*past>2*RP*Math.max(y1,0));
}
// What there is, and what of it hangs together.
function survey(c,flip){
 const V=volumes,planes=viewPlanes(c);V.box.fill(0);
 for(const q of V.list){const b=q.s.off?null:q.s.bounds(c);for(let j=0;j<q.places;j++){const one=Array.isArray(b)?b[j]:j?null:b,S=V.seats[q.first+j];S.on=!!one;S.seen=S.on&&seat(q.first+j,one,c,flip,planes);S.drawn=S.seen&&!q.s.unseen;S.group=q.first+j}}
 const all=V.seats,touch=(a,b)=>[0,1,2].every(i=>a.lo[i]<b.hi[i]&&b.lo[i]<a.hi[i]);
 for(let i=0;i<V.n;i++)for(let j=0;j<i;j++){const a=all[i],b=all[j];if(a.on&&b.on&&a.group!==b.group&&touch(a,b)){const from=a.group,to=b.group;for(const s of all)if(s.on&&s.group===from)s.group=to}}
}
// What overlaps goes into one march, and also what of it is out of view, for it stands in the light of the rest. Each march covers a
// rectangle of the half-size picture.
function groups(c,flip,out){
 const V=volumes,all=V.seats;survey(c,flip);
 for(let g=0;g<V.n;g++){
  let x0=1,x1=-1,y0=1,y1=-1,far=0,tall=-1,m=c.vp;
  for(const s of all){
   if(!s.drawn||s.group!==g)continue;if(s.tall>tall){tall=s.tall;far=s.far}
   for(let i=0;i<8;i++){
    const x=s.corner[3*i],y=s.corner[3*i+1],z=s.corner[3*i+2],w=m[3]*x+m[7]*y+m[11]*z+m[15];
    if(w<.2){x0=y0=-1;x1=y1=1;break} // a corner behind the lens: the whole picture
    const u=(m[0]*x+m[4]*y+m[8]*z+m[12])/w,v=(m[1]*x+m[5]*y+m[9]*z+m[13])/w;x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);
   }
  }
  x0=Math.max(x0,-1);y0=Math.max(y0,-1);x1=Math.min(x1,1);y1=Math.min(y1,1);
  if(tall>=0&&x1>x0&&y1>y0)out.push({s:shared,far,group:g,view:[x0,y0,x1,y1]});
 }
}
// ---- The cells of light, from this side. A round: the densities, their coarser levels, the light, layer by layer from below.
function makeCells(){
 const V=volumes,k=gl.TEXTURE_3D,[nx,ny,nz]=CELLS,one=levels=>{
  const tex=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(k,tex);gl.texStorage3D(k,levels,gl.RGBA16F,nx,nz,ny);
  gl.texParameteri(k,gl.TEXTURE_MIN_FILTER,levels>1?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(k,gl.TEXTURE_MAG_FILTER,gl.LINEAR);for(const q of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T,gl.TEXTURE_WRAP_R])gl.texParameteri(k,q,gl.CLAMP_TO_EDGE);
  return {tex,dim:k}};
 V.dense=[one(COARSE),one(COARSE)];V.around=[one(1),one(1)];V.paint=gl.createFramebuffer();V.now=V.next=null;
}
function freeCells(){const V=volumes;if(V.dense){for(const t of [...V.dense,...V.around])gl.deleteTexture(t.tex);gl.deleteFramebuffer(V.paint)}drop(V.pair);V.pair=V.dense=V.around=V.now=V.next=null}
// They cover all of the smoke that hangs together, and stand still in the world while it grows.
function newRound(c,mask){
 const V=volumes,lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],E=[c.eye[0],0,c.eye[2]];
 V.seats.forEach((s,k)=>{if(mask>>k&1)for(let i=0;i<3;i++){lo[i]=Math.min(lo[i],s.lo[i]+E[i]);hi[i]=Math.max(hi[i],s.hi[i]+E[i])}});
 const cell=2**(Math.ceil(4*Math.log2(Math.max(...CELLS.map((n,i)=>(hi[i]-lo[i])/(n-2)))))/4),at=CELLS.map((n,i)=>Math.floor(i===1?lo[i]/cell-1:(lo[i]+hi[i])/2/cell-n/2)*cell),S=air.sunDir;
 return {mask,at,cell,mid:[0,1,2].map(i=>(lo[i]+hi[i])/2),sun:chartAt(at[0]+CELLS[0]/2*cell-E[0],at[2]+CELLS[2]/2*cell-E[2]).map(a=>a[0]*S[0]+a[1]*S[1]+a[2]*S[2]),level:0,layer:0,again:0};
}
const cellsFrom=(q,c,on)=>({cellAt:[q.at[0]-c.eye[0],q.at[1],q.at[2]-c.eye[2],q.cell],cellTo:[...CELLS,on]});
// The next layers of a round, no more than n and all of one level. Level COARSE is the light. Says how many it were.
function nextLayers(c,q,n){
 const V=volumes,D=V.dense[1-V.full],k=gl.TEXTURE_3D,l=q.level,last=l===COARSE,size=CELLS.map(x=>last?x:x>>l),P=last?F.P.volAround:l?F.P.volCoarse:F.P.volDense;
 const maps=last?{volDense:D,volAround:V.around[V.side],...overcastMaps()}:l?{volDense:D}:{curl:V.curl};
 // What air holds is of the last frame, and that may have been somewhere else.
 const vars={...air,...F.skyVars,...overcastVars(),...boreVars(c),home:[c.eye[0],0,c.eye[2],0],...cellsFrom(q,c,1),sunHere:q.sun,wasAt:V.now?cellsFrom(V.now,c,1).cellAt:[0,0,0,0]};
 if(!last&&!l)for(const s of V.list){Object.assign(maps,s.s.maps?.(c));Object.assign(vars,s.s.vars?.(c))}
 fill(maps);give(P,maps,vars);if(!last&&!l)sendBoxes(P,q.mask);
 // While one level is painted, the one before it is all that may be read.
 if(l){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(k,D.tex);gl.texParameteri(k,gl.TEXTURE_BASE_LEVEL,last?0:l-1);gl.texParameteri(k,gl.TEXTURE_MAX_LEVEL,last?1000:l-1)}
 const to=last?V.around[1-V.side]:D,by=at(P,'cellBy');n=Math.min(n,size[1]-q.layer);gl.bindFramebuffer(gl.FRAMEBUFFER,V.paint);gl.viewport(0,0,size[0],size[2]);
 for(let i=0;i<n;i++,q.layer++){gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,to.tex,last?0:l,q.layer);gl.uniform4f(by,q.layer,l-1,0,0);gl.drawArrays(gl.TRIANGLES,0,3)}
 if(q.layer<size[1])return n;
 q.layer=0;if(++q.level<=COARSE)return n;
 V.side=1-V.side;V.now={...q,clock:air.eye[3]};if(q.again-->0)q.level=COARSE;else{V.full=1-V.full;V.next=null}
 return n;
}
const sendBoxes=(P,mask)=>{const V=volumes;V.send.set(V.box);for(let i=0;i<V.n;i++)if(!(mask>>i&1))V.send[4*PER*i+3]=0;gl.uniform4fv(at(P,'volBox'),V.send)};
const maskOf=group=>volumes.seats.reduce((m,s,i)=>s.on&&s.group===group?m|1<<i:m,0);
const A_FRAME=22; // layers
function lightCells(c){
 const V=volumes;if(!V.n||!V.curl||!F.P.volAround)return;
 survey(c,1);let main=-1,most=.05;for(const s of V.seats)if(s.on){const w=s.r/Math.max(s.far,s.r)*(s.seen?1:.4);if(w>most){most=w;main=s.group}} // what is out of view still throws its shadow
 V.main=main<0?0:maskOf(main);if(main<0)return;if(!V.dense)makeCells();
 gl.bindVertexArray(null);for(const k of [gl.BLEND,gl.DEPTH_TEST,gl.SCISSOR_TEST,gl.CULL_FACE])gl.disable(k);
 // Something else, or not looked at for a while: all of it at once.
 const n=V.now,q=newRound(c,V.main),fresh=!n||!(n.mask&V.main)||Math.abs(wrap(air.eye[3]-n.clock,4096))>.8||[0,1,2].some(i=>Math.abs(q.mid[i]-n.mid[i])>.3*CELLS[i]*n.cell);
 if(fresh){V.now=null;V.next=q;q.again=2}V.next??=q;for(let k=fresh?1e4:A_FRAME;k>0&&V.next;)k-=nextLayers(c,V.next,k);
}
// The shadow on the land, in the half-size picture before any smoke is drawn. True when there is one to draw.
export const shadeReady=()=>!!(F.P.volShade&&volumes.now&&volumes.main&volumes.now.mask);
export function shadeVolumes(c,all){
 const V=volumes,P=F.P.volShade;if(!shadeReady())return;
 const maps={...all.maps,volDense:V.dense[V.full]};fill(maps);givePose(P,c);give(P,maps,{...all.vars,...cellsFrom(V.now,c,from(c)),sunHere:V.now.sun});
 gl.disable(gl.CULL_FACE);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
}
// From space the planet is another drawing, and there is less and less of all this.
const from=c=>1-(globe.vars.globeAt?.[3]||0)*smooth(30000,75000,c.eye[1]);
const STEPS=[22,30,40,54],SUNS=[2,3,4,5],NOTHING=new Uint32Array(4);
const shared={volume(c,e,m){
 const V=volumes,P=F.P.volMarch,o=m.view,w=F.iw>>1,h=F.ih>>1,k=level('smoke'),cover=(o[2]-o[0])*(o[3]-o[1])/4,maps={...e.maps},vars={...e.vars,...boreVars(c)};if(!P)return;
 if(V.pair?.w!==w||V.pair.h!==h){drop(V.pair);V.pair=pairSurface(w,h)}
 for(const q of V.list)if(!q.s.unseen){Object.assign(maps,q.s.maps?.(c));Object.assign(vars,q.s.vars?.(c))}
 fill(maps);
 // What fills the picture has fewer steps, for from close up there is nothing sharp in it. The mirror is blurred by the waves.
 const n=STEPS[k]*V.steps*(1-.25*smooth(.45,1,cover))*(e.flip<0?.55:1);
 if(e.flip>0&&cover>.15)expect('smoke',3.5*cover*V.steps); // whoever dives into it has a smaller picture before the first heavy one
 const mask=maskOf(m.group),known=V.now&&mask&V.now.mask?1:0;maps.volAround=known?V.around[V.side]:V.blank.volAround;Object.assign(vars,known?cellsFrom(V.now,c,1):{cellTo:[1,1,1,0]});
 givePose(P,c);give(P,maps,{...vars,volHow:[Math.max(8,Math.round(n)),e.flip<0?2:SUNS[k],e.flip<0||!k?0:lamps.n?2:1,from(c)]});sendBoxes(P,mask);
 const px=(v,n)=>Math.round((v*.5+.5)*n),x=Math.max(0,px(o[0],w)-2),y=Math.max(0,px(o[1],h)-2);
 // Into one picture of whole numbers first, and from there over what stands behind it.
 gl.bindFramebuffer(gl.FRAMEBUFFER,V.pair.f);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.enable(gl.SCISSOR_TEST);gl.scissor(x,y,Math.min(w,px(o[2],w)+2)-x,Math.min(h,px(o[3],h)+2)-y);
 gl.clearBufferuiv(gl.COLOR,0,NOTHING);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);
 gl.bindFramebuffer(gl.FRAMEBUFFER,e.both);gl.enable(gl.BLEND);give(F.P.pairApart,{pair:V.pair},{});gl.drawArrays(gl.TRIANGLES,0,3);gl.disable(gl.SCISSOR_TEST);V.shown++;
}};
// All that is in view, farthest first. flip: -1 for the world that the water shows.
export function volumesIn(c,flip=1){
 const out=[];for(const s of having('volume')){const far=s.far(c,flip);if(typeof far==='number')out.push({s,far,part:0});else if(far)for(let i=0;i<far.length;i++)out.push({s,far:far[i],part:i})}
 if(volumes.n)groups(c,flip,out);
 return out.sort((a,b)=>b.far-a.far);
}
part('smoke','Smoke and ash');
add({name:'volumes',order:-50,jobs,ready(P){volumes.blank={};for(const k of ['volMarch','volDense','volAround','volShade'])if(P[k])blanks(P[k])},before:lightCells,free:freeCells});

// The light of the water: the mirrored world has been drawn and lit in place, here the sea and the frozen lake bend it. Waves come from
// sea/surface.js, how the water looks is in sea/water.glsl.js.
import {smooth,wrap} from '../base/maths.js';
import {HOME,NOX_Z,RP} from '../base/planet.js';
import {atlas,clamp,flow,gl,pass,plates,surface} from '../page/observatory.js';
import {craftKit} from '../craft/craft.js';
import {clockNow} from '../fly/sim.js';
import {view} from '../fly/state.js';
import {air,at,drawTiles,drop,flatPass,give,givePose,mipmapNow,sharper,SHOWS,tiles} from '../render/draw.js';
import {flatJob,flightJob,tiled} from '../render/programs.js';
import {F} from '../render/targets.js';
import {overcastMaps,overcastShape,overcastVars} from '../sky/veil.js';
import {globe} from '../world/globe.js';
import {land,landVars} from '../world/land.js';
import {WINDTO} from './spectrum.js';
import {pushVars,seaGive,seaMaps} from './surface.js';
import {highShade,openShade} from './water.glsl.js';
import {seaCommon,seaWeather} from './weather.glsl.js';
import {laidAt} from './weather.js';

// Width of a glint over its length. Grains smaller than a hand are round.
const longOf=i=>1-.58*clamp((i-8)/3,0,1);
// The mirrored image at half size with a mip chain, for blurred reflections.
const dimShape=`
uniform sampler2D below;
void main(){
 vec2 e=.5/vec2(textureSize(below,0));vec4 sum=vec4(0.);
 for(int i=0;i<4;i++){vec4 s=textureLod(below,uv+e*vec2((i&1)*2-1,(i>>1)*2-1),0.);sum+=vec4(min(s.rgb,vec3(40.)),1.)*s.a;}
 frag=.25*sum;
}`;
// Cells of broken ice, metres across and along, drift in metres a second. The
// first two are the plates of the still view.
export const FLOES=[
 ['PLATE',260/6.81,260/7.25,0],['SPLIT',260/19.9,260/16.1,0],['FIELD',790,660,0],
 ['BERG',290,250,.10],['FLOE',77,68,.13],['CAKE',20.3,18.1,.16],['PAN',5.3,4.9,.2],
 ['RIFT',3.4,2.9,0],['RUBBLE',.82,.61,0],['BUBBLE',.24,.24,0],['NET',.57,.46,.5]
];
const moodWeather=`
float calm,deep,lie,off,iced,fine;vec2 rise;vec4 broad,paws,turn,eddy,flaw,rows;float wind,slick;
// Gusts darken the sea in patches, slicks lie smooth along the currents, and
// there is a calm behind whatever stands in the wind.
void weather(vec2 q,float fp,float down){
 Q=q;
 broad=laid(gas,BROAD,vec2(0.));paws=laid(gas,PAWS,.6*(broad.gb-.5));
 // The narrow maps are carried far along by the wide ones, or from a few
 // kilometres up each would be seen to repeat.
 flaw=laid(gas,FLAW,.34*(paws.rg-.5));rows=laid(gas,ROWS,vec2(0.,.12*(paws.r-.5)+.03*(flaw.g-.5)));
 fine=log2(max(.25,2.*fp/sqrt(max(down,.05)))*4.);
 float cold=coldAt(q,max(4.5,fine));
 iced=sat(cold+4.*cold*(1.-cold)*(.55*(paws.r-.59)+.5*(flaw.r-.59)));
 // Under a closed sheet nothing moves, and nothing more need be known.
 if(iced>.985){wind=slick=calm=0.;deep=lie=off=99.;rise=vec2(0.);turn=eddy=vec4(.5);return;}
 turn=laid(flow,TURN,.03*(broad.rg-.5)+.006*(paws.rg-.5));eddy=laid(flow,EDDY,.09*(broad.gb-.5)+.05*(turn.rg-.5));
 float blow=smoothstep(.25,.85,broad.r+.5*(turn.r-.59)),gust=.55*paws.g+.45*flaw.g;
 wind=.42+.75*blow+(.35+.5*blow)*(smoothstep(.3,.72,gust)-.5)+.5*(rows.g-.5)*blow;
 slick=smoothstep(.10,.55,turn.b+.55*eddy.b)*mix(1.,.35,blow);
 // The floor as it is, its lie at the scale of a breaker, and from depth over
 // slope how far off the shore is. A cliff counts no more than a beach, and a
 // level floor under a few metres of water is none.
 deep=-groundIn(q,fine);
 float r=max(24.,2.*fp),x=max(4.,fine);vec4 e=min(vec4(groundIn(q+vec2(r,0.),x),groundIn(q-vec2(r,0.),x),groundIn(q+vec2(0.,r),x),groundIn(q-vec2(0.,r),x)),2.);
 lie=-.25*(e.x+e.y+e.z+e.w);rise=vec2(e.x-e.y,e.z-e.w)/(2.*r);off=max(0.,lie)/max(.045,length(rise));
 calm=0.;
 for(int i=0;i<3;i++){float r=60.*exp2(2.1*float(i)),y=groundIn(q-LEE*r,log2(r)-1.)/r;calm=max(calm,smoothstep(.015,.16,y)*(1.-.2*float(i)));}
 // A bay with land on most sides is quiet whatever the wind.
 {float shut=0.;for(int i=0;i<4;i++){float o=1.5707963*float(i)+.5;shut+=.25*smoothstep(-20.,60.,groundIn(q+1300.*vec2(cos(o),sin(o)),9.));}calm=max(calm,.62*smoothstep(.27,.72,shut));}
 wind=mix(wind,.06,smoothstep(0.,.5,calm));
}
`;
// All of that is wide and smooth. Four pictures a quarter the size hold it, made
// ahead of the water: how much of each square of waves there is; what the hills
// leave of the disk's light, how foam stays, calm and ice; tints, and what is
// left of that light after the clouds; the lie of the shore.
const moodShape=()=>'vec3 lampLight(){return vec3(1.);}\n'+seaCommon()+seaWeather+moodWeather+overcastShape()+`
layout(location=1) out vec4 mood;layout(location=2) out vec4 tint;layout(location=3) out vec4 shore;
void main(){
 // Rays that pass over the sea show its horizon.
 vec3 d=normalize(sight(uv));float dip=sqrt(eye.y*(2.*RP+eye.y))/(RP+eye.y)+1.e-5;if(d.y>-dip)d=vec3(normalize(d.xz+vec2(0.,1.e-6))*sqrt(1.-dip*dip),-dip).xzy;
 float far=max(.01,seaLevel(d));vec3 P=d*far;vec2 q=unbent(P).xz;
 float down=max(1.e-4,-dot(d,upAt(q))),fp=4.*far*lens.x;vec2 ahead=normalize(d.xz+vec2(0.,1.e-6));
 GX=vec2(ahead.y,-ahead.x)*fp;GY=ahead*(fp/down);weather(q,fp,down);
 frag=seaForce(q);
 // What stands in the light of the hole, up to six kilometres off. That light is
 // a hand wide in the sky, so its shadows are soft. Every step sees as much of the
 // ground as lies between it and the next, so none has to be left to chance: on
 // bright foam that would show as a weave.
 float lit=1.,n=white(gl_FragCoord.xy);vec2 to=normalize(sunDir.xz+1.e-5);
 for(int i=0;i<16;i++){float r=9.*exp2(.64*float(i));lit=min(lit,smoothstep(-.086,.19,max(sunDir.y,.03)-groundIn(q+to*r,log2(r)-1.6)/r+r*1.25e-6));}
 // Clouds take from it what they take from the land. The lake of the still view lies as it does there.
 mood=vec4(lit,seaMood(q).y,calm,iced);lit*=mix(1.,overcast(q),smoothstep(6500.,9000.,length(q+home.xz+vec2(0.,2600.))));
 tint=vec4(.55*turn.r+.45*broad.g,.22*(paws.r-.59)+.30*(flaw.r-.59)+.16*(rows.g-.5),flaw.b+.4*(paws.a-.5),lit);
 // Lava by the sea lights the water, felt out in a ring of directions.
 float hot=0.;if(lie<70.)for(int i=0;i<6;i++){float o=1.0471976*(float(i)+n),r=4.+70.*sq(fract(n+.618*float(i))),x=max(fine,log2(r));vec2 a=q+r*vec2(cos(o),sin(o));hot+=soilIn(a,x).r*exp(.07*min(0.,groundIn(a,x)))/6.;}
 shore=vec4(rise,lie,hot);
}`;
const seenShape=`uniform sampler2D squares;void main(){if((int(texelFetch(squares,ivec2(gl_FragCoord.xy),0).r*255.+.5)&${SHOWS.sea})==0)discard;frag=vec4(1.);}`;
export const waterJobs=()=>({dim:flatJob(dimShape),seaSeen:flatJob(seenShape),mood:flightJob(moodShape()),waterOpen:tiled(flightJob(openShade())),waterHigh:tiled(flightJob(highShade())),
 waterNone:tiled(flatJob('uniform sampler2D below;void main(){frag=vec4(texelFetch(below,ivec2(gl_FragCoord.xy),0).rgb,0.);}'))});
// ice, deep: the water near the craft as it was sounded last, see sea/surface.js. dry: how often in a row the card said that no water is seen.
export const tide={ice:0,deep:90,dry:0,late:0,asks:[],spare:[]};
// Is there water in the picture? The squares of render/tiles.js know it once ground and sea stand, but the waves are rolled and laid out before
// that. So the card is asked, and the answer is some pictures old when it comes: after three times no the waves rest, the first yes wakes them, and
// so does a cut.
export const atRest=()=>tide.dry>2;
function lookOut(){
 const o=tide.asks,T=gl.ANY_SAMPLES_PASSED_CONSERVATIVE;
 while(o.length&&gl.getQueryParameter(o[0],gl.QUERY_RESULT_AVAILABLE)){const q=o.shift();tide.dry=gl.getQueryParameter(q,gl.QUERY_RESULT)?Math.min(0,tide.dry):tide.dry+1;tide.spare.push(q);tide.late=0}
 // An answer that never comes would silence all that follow it.
 if(!tiles.on||tide.late>90)return forgetAsked();
 if(o.length>3){tide.late++;return}
 const q=tide.spare.pop()||gl.createQuery();o.push(q);
 give(F.P.seaSeen,{squares:tiles.map},{});gl.bindFramebuffer(gl.FRAMEBUFFER,tide.dim.f);gl.viewport(0,0,tiles.map.w,tiles.map.h);
 gl.colorMask(false,false,false,false);gl.beginQuery(T,q);gl.drawArrays(gl.TRIANGLES,0,3);gl.endQuery(T);gl.colorMask(true,true,true,true);
}
function forgetAsked(){for(const q of [...tide.asks.splice(0),...tide.spare.splice(0)])gl.deleteQuery(q);tide.dry=tide.late=0}
function setupTide(){
 const P=F.P,most=sharper?gl.getParameter(sharper.MAX_TEXTURE_MAX_ANISOTROPY_EXT):1;
 if(!P.dim)for(const [k,{p}] of Object.entries(waterJobs()))P[k]=p;
 moodSurface(2,2);
 // The page's noise is shared with the still views, so its own settings stay
 // as they are and a sampler of ours filters it along the line of sight.
 const k=tide.sampler=gl.createSampler();
 gl.samplerParameteri(k,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.samplerParameteri(k,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 for(const w of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.samplerParameteri(k,w,gl.REPEAT);
 if(sharper)gl.samplerParameterf(k,sharper.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(2,most));
}
function dimBelow(below){
 const w=Math.max(2,below.w>>1),h=Math.max(2,below.h>>1);
 if(!tide.dim||tide.dim.w!==w||tide.dim.h!==h){drop(tide.dim);tide.dim=surface(w,h,gl.RGBA16F,null,false,true);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);if(sharper)gl.texParameterf(gl.TEXTURE_2D,sharper.TEXTURE_MAX_ANISOTROPY_EXT,4)}
 if(atRest()&&F.frame&3)return;
 pass(F.P.dim,tide.dim,{below});mipmapNow(tide.dim);
}
function moodSurface(w,h){
 const k=tide.moods,dim=gl.TEXTURE_2D_ARRAY;if(k&&k.w===w&&k.h===h)return k;
 drop(k);const tex=gl.createTexture(),f=gl.createFramebuffer(),parts=[0,1,2,3].map(i=>gl.COLOR_ATTACHMENT0+i);
 gl.bindTexture(dim,tex);gl.texStorage3D(dim,1,gl.RGBA16F,w,h,4);
 for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(dim,a,b);
 gl.bindFramebuffer(gl.FRAMEBUFFER,f);parts.forEach((a,i)=>gl.framebufferTextureLayer(gl.FRAMEBUFFER,a,tex,0,i));gl.drawBuffers(parts);
 return tide.moods={tex,dim,f,w,h};
}
// Coast and ice, which the open water is laid over. BARE: nothing of that here.
const BARE=new Float32Array([0,0,0,-1]);
function under(target){
 const k=tide.under;if(k&&k.w===target.w&&k.h===target.h)return k;
 drop(k);return tide.under=surface(target.w,target.h,gl.RGBA16F);
}
// Where the patterns lie at the camera, worked out in doubles.
function seaVars(e,t,wrapped){
 const cells=[],X=e[0],Z=e[2],N=Z-NOX_Z,f=v=>wrap(v,1),c=v=>wrap(Math.floor(v),1024),u=X/260,v=N/260,s=Math.sin(WINDTO),k=Math.cos(WINDTO);
 for(const [,w,h,go] of FLOES){const a=(X-s*go*t)/w,b=(N-k*go*t)/h;cells.push(f(a),f(b),c(a),c(b))}
 const G=[HOME[0]+X/RP,HOME[1]-Z/RP];
 return {...laidAt(X,Z,t),cells:new Float32Array(cells),
  pane:new Float32Array([f(.216*u),f(.128*v),f(1.73*u),f(2.37*v),f(.27*u),f(.71*v),0,0,f(6.81*u),f(7.25*v),c(6.81*u),c(7.25*v),f(19.9*u),f(16.1*v),c(19.9*u),c(16.1*v),0,0,0,0,0,0,0,0]),
  gritP:new Float32Array(Array.from({length:24},(_,i)=>{const T=2**(i-4);return [f((k*X-s*Z)*longOf(i)/T+.37*i),f((s*X+k*Z)/T+.61*i)]}).flat()),
  orbitP:new Float32Array([f(G[0]),f(G[1]),f(6*G[0]),f(6*G[1]),f(4.16*G[0]+.0011*wrapped),f(9.34*G[1]+.0043*wrapped),0,0])};
}
const fourths={laidM:4,cells:4,pane:4};
function giveSea(p,o,v,e){
 gl.useProgram(p);if(at(p,'tiles'))gl.uniform4fv(at(p,'tiles'),v.tiles);
 for(const k in o){const l=at(p,k);if(!l)continue;fourths[k]?gl.uniform4fv(l,o[k]):gl.uniform2fv(l,o[k])}
 seaGive(p,e);
}
function drawSea(p,target,shows){
 gl.bindFramebuffer(gl.FRAMEBUFFER,target.f);gl.viewport(0,0,target.w,target.h);
 gl.bindSampler(0,tide.sampler);gl.bindSampler(1,tide.sampler);drawTiles(p,target.w,target.h,shows);gl.bindSampler(0,null);gl.bindSampler(1,null);
}
// When a flight ends. The programs and the sampler stay.
export function dropTide(){for(const k of ['dim','moods','under']){drop(tide[k]);tide[k]=null}tide.was=null;forgetAsked()}
function drawOver(p,target,a,b,own){
 gl.bindFramebuffer(gl.FRAMEBUFFER,target.f);gl.viewport(0,0,target.w,target.h);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(a,b,own,b);drawTiles(p,target.w,target.h,SHOWS.sea);gl.disable(gl.BLEND);
}
export function shadeWater(c,target,below,maps={},vars={}){
 if(!tide.sampler)setupTide();
 const was=tide.was||c.eye,pace=Math.hypot(...c.eye.map((x,i)=>x-was[i]));tide.was=[...c.eye];
 const P=F.P,e=c.eye,t=clockNow,v=landVars(e),o=seaVars(e,t,air.eye[3]),waves=seaMaps(),high=air.home[1];
 // In the frame of the still view the lake lies as it does there, bare of drifts.
 const held=typeof view==='object'&&view.frame?smooth(0,1,view.hold)*(1-smooth(20,70,Math.hypot(e[0],e[1]-55,e[2]-NOX_Z))):0;
 const ways={...air,landAt:v.landAt,pace:[pace],held:[held],...craftKit.vars(),...F.skyVars,...pushVars(),...vars};
 const put=(p,m)=>{giveSea(p,o,v,e);givePose(p,c);give(p,{gas:atlas,flow,below,dim:tide.dim,...waves,...m,moods:tide.moods,...craftKit.maps(),...F.skyMaps,...maps},ways)};
 if(high<1){
  dimBelow(below);lookOut();
  const m=P.mood,s=moodSurface(Math.ceil(target.w/4),Math.ceil(target.h/4));giveSea(m,o,v,e);givePose(m,c);
  give(m,{gas:atlas,flow,height:land.height,soil:land.soil,...waves,...overcastMaps()},{...air,landAt:v.landAt,...overcastVars()});drawSea(m,s);
 }
 // Coast and ice, then the water itself over them. From far up the view from orbit has all of the sea.
 if(high<1){
  const u=under(target);gl.bindFramebuffer(gl.FRAMEBUFFER,u.f);gl.clearBufferfv(gl.COLOR,0,BARE);
  for(const [p,shows] of [[P.wetRock,SHOWS.low],[P.water,SHOWS.sea]]){put(p,{height:land.height,soil:land.soil,slope:land.slope,spot:F.spot});drawSea(p,u,shows)}
  // Only a square with sea or low ground in it has any of the two. The others are carried over as they are.
  const wet=SHOWS.sea|SHOWS.low;put(P.waterOpen,{coastal:u});gl.bindFramebuffer(gl.FRAMEBUFFER,target.f);gl.viewport(0,0,target.w,target.h);drawTiles(P.waterOpen,target.w,target.h,wet);
  flatPass(P.waterNone,target,{below},{},-wet);
 }else{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,below.f);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,target.f);gl.blitFramebuffer(0,0,below.w,below.h,0,0,target.w,target.h,gl.COLOR_BUFFER_BIT,gl.NEAREST)}
 // In deep space the planet with its sea is a part of the sky, sky/heavens.js.
 if(high>0&&globe.vars.globeAt[3]<1){put(P.waterHigh,{plates});drawOver(P.waterHigh,target,gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO)}
}

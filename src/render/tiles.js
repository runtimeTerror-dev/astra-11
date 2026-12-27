// Squares. A pass over the whole picture costs a tenth of a millisecond or two even where it throws every pixel away again, and there are a dozen
// of them: lava in a valley without any, two kinds of water, wet rock, the smoke in the water. So the card first gathers what each square of 32
// pixels shows, and a program that says what it is after is drawn on those squares alone which have some of it. The corners of the others fall onto
// one point. Nothing is read back, so nothing comes late, and a square that shows even one pixel of a thing is painted whole, so nothing is missing.
//
//   jobs:()=>({fume:tiled(flightJob(text))})                      a program that can be drawn so, from programs.js. Drawn as ever it covers the whole picture
//   flatPass(F.P.fume,target,maps,vars,SHOWS.land|SHOWS.sky)      from draw.js: only where land or sky is seen
//   drawTiles(P,w,h,SHOWS.sea)                                    the same in the place of gl.drawArrays, for a program that has its values already
//
// The target has the size of the picture, F.iw by F.ih, or any other with the same view: that of the window, or half of it.
// What a closed cloud hides shows nothing. sky/clouds.js marches before anything is painted, and where all marches round a pixel found no way
// through and began before whatever stands there, neither land nor water nor sky is worked out.
import {add} from '../base/systems.js';
import {gl,surface} from '../page/observatory.js';
import {globe} from '../world/globe.js';
import {mappedShape} from '../world/globe.glsl.js';
import {air,drop,flatPass,givePose,SHOWS,tiles} from './draw.js';
import {flatJob,flightJob,tiled} from './programs.js';
import {F} from './targets.js';

const OPEN=128,HIDDEN=SHOWS.none,TILE=32,PART=4,WIDE=TILE/PART+2;
const partShape=mappedShape+`
uniform sampler2D spot,mist;uniform vec4 pick;uniform float hiding;
void main(){
 ivec2 first=${PART}*ivec2(gl_FragCoord.xy),last=textureSize(spot,0)-1;int is=0;float nearest=1.e18;
 for(int k=0;k<${PART*PART};k++){
  ivec2 px=min(first+ivec2(k%${PART},k/${PART}),last);vec4 f=texelFetch(spot,px,0);
  if(f.w>0.){is|=${SHOWS.land};float far=dot(f.xz,f.xz);if(f.y<=14.&&far<2.8e7)is|=${SHOWS.low};nearest=min(nearest,far+(f.y-eye.y)*(f.y-eye.y));}
  else{
   if(f.w<0.)is|=${SHOWS.glass};
   float sea=seaAlong(normalize(sight((vec2(px)+.5)*lens.yz)),px);
   if(sea>0.){is|=${SHOWS.sea};if(mapped(sea*lens.x)>0.)is|=${SHOWS.land};nearest=min(nearest,sea*sea);}else is|=${SHOWS.sky};
  }
 }
 // Closed is where all the marches that these pixels are joined from hold whole cover, which is 2 as half a float.
 int open=${OPEN};
 if(hiding>.5){
  ivec2 n=textureSize(mist,0)-1,a=clamp((first-ivec2(pick.xy))/int(pick.z)-1,ivec2(0),n),b=clamp((first+${PART-1})/int(pick.z)+1,ivec2(0),n);open=0;float start=0.;
  for(int y=a.y;y<=b.y;y++)for(int x=a.x;x<=b.x;x++){
   uvec4 u=floatBitsToUint(texelFetch(mist,ivec2(x,y),0));if((u.z>>16)!=0x4000u)open=${OPEN};start=max(start,unpackHalf2x16(u.y).y-1.);
  }
  start=1.05*exp2(start);if(nearest<start*start)open=${OPEN};
 }
 frag=vec4(float(is|open)/255.,0.,0.,1.);
}`;
// A square is asked for one part more on each side: whoever paints at another size, or reads beside its own pixel, has to find something there.
const joinShape=`
uniform sampler2D parts;
void main(){
 ivec2 at=${TILE/PART}*ivec2(gl_FragCoord.xy)-1,n=textureSize(parts,0)-1;int is=0;
 for(int k=0;k<${WIDE*WIDE};k++){ivec2 o=at+ivec2(k%${WIDE},k/${WIDE});if(o.x>=0&&o.y>=0&&o.x<=n.x&&o.y<=n.y)is|=int(texelFetch(parts,o,0).r*255.+.5);}
 frag=vec4(float(is)/255.,0.,0.,1.);
}`;
// What is hidden goes out: the sky wherever its square is closed, all else only when those around are closed as well, for the water looks for what
// it mirrors some way beside itself.
const seenShape=`
uniform sampler2D squares;
void main(){
 ivec2 t=ivec2(gl_FragCoord.xy),n=textureSize(squares,0)-1;int is=int(texelFetch(squares,t,0).r*255.+.5),round_=0;
 for(int k=0;k<9;k++)round_|=int(texelFetch(squares,clamp(t+ivec2(k%3-1,k/3-1),ivec2(0),n),0).r*255.+.5);
 if(round_<${OPEN})is=${HIDDEN};else if(is<${OPEN})is=is&~${SHOWS.sky}|${HIDDEN};
 frag=vec4(float(is&${OPEN-1})/255.,0.,0.,1.);
}`;
// Squares that lie together in fours of four and all show a thing are drawn as one: along the seam of its two triangles every square shades some
// pixels twice, and that would be a fifteenth of all the ground.
const wholeShape=`
uniform sampler2D squares;
void main(){
 ivec2 t=ivec2(gl_FragCoord.xy),n=textureSize(squares,0)-1,b=t/4*4;int all_=127;
 for(int k=0;k<16;k++)all_&=int(texelFetch(squares,min(b+ivec2(k%4,k/4),n),0).r*255.+.5);
 frag=vec4(texelFetch(squares,t,0).r,float(all_)/255.,0.,1.);
}`;
const T=tiles,MAPS=['parts','any','seen','map'];
add({name:'tiles',order:0,jobs:()=>({tileParts:flightJob(partShape),tileJoin:flatJob(joinShape),tileSeen:flatJob(seenShape),tileWhole:flatJob(wholeShape),tileBlank:tiled(flatJob('void main(){frag=vec4(0.);}'))}),
 size(w,h,iw,ih){
  for(const k of MAPS)drop(T[k]);const make=n=>{const t=surface(Math.ceil(iw/n),Math.ceil(ih/n),gl.RGBA8);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);return t};
  T.parts=make(PART);T.any=make(TILE);T.seen=make(TILE);T.map=make(TILE);T.wide=TILE/iw;T.high=TILE/ih;T.on=false;
 },
 free(){for(const k of MAPS){drop(T[k]);T[k]=null}T.on=false}});
// Once a frame, when ground and sea stand and before any of it is painted. In deep space the planet is a part of the sky and all is painted whole. mist: what sky/clouds.js has marched, pick: how, or nothing.
export function gatherTiles(c,mist,pick){
 T.on=false;if(!T.map||T.off||globe.vars.globeAt[3]>=1)return;gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);
 const p=F.P.tileParts;givePose(p,c);flatPass(p,T.parts,{spot:F.spot,mist:mist||F.spot},{...air,pick:pick||[0,0,1,0],hiding:[mist?1:0]});
 flatPass(F.P.tileJoin,T.any,{parts:T.parts},{});flatPass(F.P.tileSeen,T.seen,{squares:T.any},{});flatPass(F.P.tileWhole,T.map,{squares:T.seen},{});T.on=true;
 // What nobody paints because it is hidden must not be what stood there a picture ago: whoever joins pictures reads it all the same.
 if(mist)flatPass(F.P.tileBlank,F.under,{},{},SHOWS.none);
}

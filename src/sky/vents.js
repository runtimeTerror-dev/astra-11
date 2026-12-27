// Where the vents are. The land's own generator draws a country of 33 km at
// one sample to 128 m, and one small pass picks from every square kilometre the
// best place in the lava, the place where it meets the sea, and warm ground
// beside it. The choice depends on the land alone, so it never moves.
import {wrap} from '../base/maths.js';
import {LAST,RP,VOLCANO} from '../base/planet.js';
import {clamp,gl,pass,surface} from '../page/observatory.js';
import {air,at} from '../render/draw.js';
import {F,lens} from '../render/targets.js';
import {chanceAt,vapour} from './vapour.js';
import {country} from '../world/country.js';
import {askFor} from '../world/ground.js';
import {land} from '../world/land.js';
import {runLand} from '../world/shape.js';

const SCOUT=256,ACRE=128,SHIRE=SCOUT*ACRE,PARISH=8,STRIP=32;
export const scoutShape=`
uniform sampler2D high,soil;uniform vec4 marks[4]; // the summits in it, in samples
float rnd(ivec2 p){return fract(sin(dot(vec2(p),vec2(12.9898,78.233)))*43758.5453);}
void main(){
 ivec2 c=ivec2(gl_FragCoord.xy);int n=${SCOUT/PARISH},kind=c.x/n;c.x%=n;
 vec4 best=vec4(-1.,0.,0.,0.);float hot=0.;
 for(int k=0;k<${PARISH*PARISH};k++){
  ivec2 p=c*${PARISH}+ivec2(k%${PARISH},k/${PARISH});
  float h=texelFetch(high,p,0).r,m=texelFetch(soil,p,0).r,most=0.,least=1.,low=1.e9;
  for(int i=0;i<4;i++){
   ivec2 o=clamp(p+ivec2(i==0?1:i==1?-1:0,i==2?1:i==3?-1:0),ivec2(0),ivec2(${SCOUT-1}));
   float e=texelFetch(soil,o,0).r;most=max(most,e);least=min(least,e);low=min(low,texelFetch(high,o,0).r);
  }
  if(m>.5)hot+=1.;
  float s=kind==0?(m>.6&&h>1.?m+2.*least+.8*rnd(p):-1.):kind==1?(m>.4&&h>-20.&&h<20.&&low<-.5?1.+rnd(p):-1.):(m<.1&&most>.5&&h>4.&&low>1.?1.+rnd(p):-1.);
  if(s>best.x)best=vec4(s,float(p.x)+float(p.y)*${SCOUT}.,h,0.);
 }
 best.w=hot/${PARISH*PARISH}.;
 // The first places of the other two kinds carry what lies at the summits.
 if(kind>0&&c.y==0&&c.x<4){
  // A small lake may lie beside the middle: the most molten place, or the lowest.
  float top=-1.e9;for(int i=0;i<9;i++){
   ivec2 p=clamp(ivec2(marks[c.x].xy)+ivec2(i%3,i/3)-1,ivec2(0),ivec2(${SCOUT-1}));float h=texelFetch(high,p,0).r,m=texelFetch(soil,p,0).r,s=floor(m*4.)*1.e4-h;
   if(s>top){top=s;best.w=kind==1?h:m;}
  }
 }
 frag=best;
}`;
export function setupScout(){
 const n=SCOUT,f=gl.createFramebuffer(),v=vapour,tex=gl.createTexture();
 gl.bindTexture(gl.TEXTURE_2D,tex);gl.texStorage2D(gl.TEXTURE_2D,1,gl.R32F,n,n);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,gl.NEAREST);
 const soil=surface(n,n,gl.RGBA8);
 gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT1,gl.TEXTURE_2D,soil.tex,0);
 gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);
 v.scout={f,w:n,h:n,high:{tex},soil,out:surface(3*n/PARISH,n/PARISH,gl.RGBA32F)};
}
function survey33(i,j,wait){
 const v=vapour,key=i+'/'+j;if(v.tiles.has(key))return;
 const t={i,j,vents:null};v.tiles.set(key,t);v.work={t,tops:summitsIn(i,j),row:0};
 if(wait)while(v.work)surveyOn(true);
}
// One strip a frame, for a whole country at once would be felt in the flight.
function surveyOn(wait){
 const v=vapour,s=v.scout,{t,tops,row}=v.work,{i,j}=t,marks=new Float32Array(16),p=F.P.vapScout;
 gl.enable(gl.SCISSOR_TEST);gl.scissor(0,row,SCOUT,STRIP);
 runLand(land.shape,s,{residue:land.residue},i*SHIRE,j*SHIRE+row*ACRE,ACRE,SCOUT,[0,row]);gl.disable(gl.SCISSOR_TEST);
 v.work.row+=STRIP;if(v.work.row<SCOUT)return;
 v.work=null;tops.forEach((q,k)=>marks.set([Math.round((q.x-i*SHIRE)/ACRE),Math.round((q.z-j*SHIRE)/ACRE)],4*k));
 gl.useProgram(p);gl.uniform4fv(at(p,'marks'),marks);pass(p,s.out,{high:s.high,soil:s.soil});
 const done=d=>{t.vents=foundVents(i,j,d,tops);const born=wait||sinceArrival()<1?-9:air.eye[3];for(const q of t.vents)q.born=born;v.fresh=true;v.busy--};v.busy++;
 if(wait){const d=new Float32Array(s.out.w*s.out.h*4);gl.bindFramebuffer(gl.FRAMEBUFFER,s.out.f);gl.readPixels(0,0,s.out.w,s.out.h,gl.RGBA,gl.FLOAT,d);done(d)}
 else askFor(s.out.f,s.out.w,s.out.h,done);
}
// The volcanoes in a country. The land may keep a list of them, else there is the
// one near home. The map of the land repeats after one radian, and they with it.
// Over the coast of Last Light stands the column of the still view.
function summitsIn(i,j){
 const x0=i*SHIRE,z0=j*SHIRE,all=typeof country==='object'&&country.vents?.length?country.vents:[{x:VOLCANO[0],z:VOLCANO[1],rim:750,lake:true}];
 return [...typeof LAST==='object'?[{x:LAST[0]-941,z:LAST[1]+5058,rim:200,plume:{r:82,rise:1040,drift:3200,end:420,glow:1}}]:[],...all].map(q=>({...q,x:q.x+RP*Math.ceil((x0-q.x)/RP),z:q.z+RP*Math.ceil((z0-q.z)/RP)})).filter(q=>q.x<x0+SHIRE&&q.z<z0+SHIRE).slice(0,4);
}
// From the two places of the still views the sky over the hole stays open.
const EYES=[[0,-5600],...typeof LAST==='object'?[LAST]:[]],inTheWay=(x,z)=>EYES.some(([a,b])=>Math.abs(Math.atan2(x-a,z-b))<.8&&Math.hypot(x-a,z-b)<60000);
function foundVents(i,j,d,tops){
 const n=SCOUT/PARISH,out=[],x0=i*SHIRE,z0=j*SHIRE;
 tops.forEach((q,k)=>{
  const y=d[4*(n+k)+3],lava=q.lake&&d[4*(2*n+k)+3]>.4,a=Math.round(q.x/ACRE),b=Math.round(q.z/ACRE),u=chanceAt(a,b,3),seed=chanceAt(a,b,4),p=[q.x,Math.max(y,0),q.z];
  if(q.plume)out.push({p,...q.plume,kind:'ash',ash:1.16,force:.14,seed});
  else if(lava&&!inTheWay(q.x,q.z)){const rise=clamp(2600+6*q.rim*(.7+.6*u),2500,8500);out.push({p,r:clamp(q.rim*.31,50,250),rise,drift:rise*(.85+.4*u),end:rise*.19,kind:'ash',ash:1,force:1,glow:1.25,seed})}
  else if(u<.7){const rise=450+2.6*q.rim*u;out.push({p,r:clamp(q.rim*.07,9,60),rise,drift:rise*(1.2+u),end:rise*.24,kind:'smoke',ash:.4,force:.7,glow:lava?.6:.08,seed})}
 });
 for(let b=0;b<n;b++)for(let a=0;a<n;a++)for(let k=0;k<3;k++){
  const o=4*(b*3*n+k*n+a);if(d[o]<0)continue;
  const e=d[o+1],x=x0+(e%SCOUT)*ACRE,z=z0+Math.floor(e/SCOUT)*ACRE,y=Math.max(d[o+2],0),hot=d[o+3],c=chanceAt(Math.round(x/ACRE),Math.round(z/ACRE),k),u=chanceAt(Math.round(x/ACRE),Math.round(z/ACRE),k+7);
  if(k===0&&tops.some(q=>Math.hypot(x-q.x,z-q.z)<Math.max(2600,q.rim*2.5)))continue;
  const field=chanceAt(Math.floor(x/9000),Math.floor(z/9000),5),open=inTheWay(x,z);
  if(open&&EYES.some(([a,b])=>Math.hypot(x-a,z-b)<9000))continue;
  let v=null;
  if(k===0){
   // Most of the lava only smokes. A few places throw ash into the high wind.
   const q=(c-.05*hot)*(field<.36?1:6);
   if(q<.009&&!open)v={r:55+75*u,rise:2900+4600*u*u,ash:1,force:1,glow:1};
   else if(q<.027&&!open)v={r:22+34*u,rise:1000+2300*u*u,ash:.8+.2*u,force:.95,glow:.9};
   else if(q<.10)v={r:10+14*u,rise:380+700*u,ash:.35+.5*u,force:.8,glow:.8};
   else if(q<.24)v={r:4+7*u,rise:90+240*u,ash:.15,force:.6,glow:.7};
   if(v)v.kind=v.ash>.6?'ash':'smoke';
  }else if(k===1){
   if(c<.40)v={r:30+50*u*u,rise:180+560*u*u,ash:0,force:.95,glow:.75,kind:'sea'};
  }else if(c<.35)v={r:2.5+5*u,rise:50+150*u,ash:0,force:.55,glow:.12,kind:'steam'};
  if(!v)continue;
  v.end??=v.rise*(v.kind==='ash'?.17+.07*u:.26);v.drift=v.rise*(v.kind==='ash'?.9+1.1*u:1.6+1.6*u);v.seed=chanceAt(Math.round(x),Math.round(z),k+31);v.p=[x,y,z];out.push(v);
 }
 return out;
}
// After a jump the picture comes up out of black. That is the time to look around.
const sinceArrival=()=>wrap((air.eye?.[3]||0)-vapour.since,4096);
// Ask for the nearest country not yet seen, one at a time.
export function scoutAhead(eye,all){
 // From higher up no plume is as tall as nine pixels.
 const v=vapour,high=eye[1];if(high>6e5){v.vents=[];v.hot=[];v.at='';return}
 if(!v.last||Math.hypot(eye[0]-v.last[0],eye[2]-v.last[2])>8000)v.since=air.eye?.[3]||0;v.last=[eye[0],0,eye[2]];
 for(let k=sinceArrival()<1?SCOUT/STRIP:high>5000?2:1;k>0&&v.work;k--)surveyOn();
 const reach=clamp(90000+high*3.4,90000,230000),n=Math.ceil(reach/SHIRE),I=Math.floor(eye[0]/SHIRE),J=Math.floor(eye[2]/SHIRE);
 if(v.at===I+'/'+J+'/'+n&&!v.fresh&&!v.left)return;
 const want=[];
 for(let b=-n;b<=n;b++)for(let a=-n;a<=n;a++){const i=I+a,j=J+b,far=Math.hypot(Math.max(0,Math.abs((i+.5)*SHIRE-eye[0])-SHIRE/2),Math.max(0,Math.abs((j+.5)*SHIRE-eye[2])-SHIRE/2));if(far<reach)want.push([far,i,j])}
 want.sort((a,b)=>a[0]-b[0]);
 const lack=want.filter(([,i,j])=>!v.tiles.has(i+'/'+j));
 if(all){while(v.work)surveyOn();for(const [,i,j] of lack)survey33(i,j,true)}else if(lack.length&&v.busy<3&&!v.work)survey33(lack[0][1],lack[0][2],false);
 v.left=lack.length>0||v.busy>0||!!v.work;v.at=I+'/'+J+'/'+n;v.fresh=false;
 if(v.tiles.size>700)for(const [key,t] of v.tiles)if(Math.abs(t.i-I)>n+3||Math.abs(t.j-J)>n+3)v.tiles.delete(key);
 v.vents=want.flatMap(([,i,j])=>v.tiles.get(i+'/'+j)?.vents||[]);v.hot=v.vents.filter(q=>q.r>24&&q.glow>.6);
 // From 34 km up twelve thousand of them lie within sight, and which one is tall enough to be seen is asked for every picture. So what that takes
 // stands in one row: east, height, north, how tall it is, its own number, how far it reaches.
 const m=v.vents.length;if(!(v.row?.length>=6*m))v.row=new Float64Array(6*Math.max(m,4096));
 for(let i=0,o=0;i<m;i++,o+=6){const q=v.vents[i],d=v.row;d[o]=q.p[0];d[o+1]=q.p[1];d[o+2]=q.p[2];d[o+3]=q.rise;d[o+4]=q.seed;d[o+5]=spanOf(q)}
}
// No part of a plume is farther from its vent than this, however it leans, seen from high up and round the curve of the planet as well.
export const spanOf=q=>100+1.5*(Math.hypot(q.rise,1.4*q.drift)+1.4*q.end);
// For the sound: what is near the camera, where and how strong.
export const vents=(reach=9000)=>{const e=lens.eye,w=vapour,d=w.row,out=[];for(let i=0,o=0;i<w.vents.length;i++,o+=6){const x=d[o]-e[0],z=d[o+2]-e[2],r=reach+d[o+3];if(x*x+z*z<r*r){const v=w.vents[i];out.push({p:v.p,size:v.r*v.force,kind:v.kind})}}return out};

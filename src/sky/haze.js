// The air over the ground. What the terrain does to it is worked out once
// for squares of country that stand still in the world, in two sizes: how high
// the shadows of the ridges reach, where cold air has pooled, and where the wind
// tears snow or ash off a crest. The march below then never looks at the land.
import {wrap} from '../base/maths.js';
import {gl,pass} from '../page/observatory.js';
import {air,at} from '../render/draw.js';
import {pairShape,pairSurface} from '../render/pair.js';
import {F} from '../render/targets.js';
import {airShape,landWindows} from './air.glsl.js';
import {sunDir} from './turn.js';
import {vapour,windAt} from './vapour.js';
import {cloudVeil,overcastShape,skyPart} from './veil.js';
import {surfaceAt} from '../world/ground.js';
import {land,landVars} from '../world/land.js';

export const leeShape=landWindows+pairShape+`
uniform vec4 part,blow; // corner from the camera, cell, height to count from; where the wind goes
void main(){
 float cell=part.z,own=log2(cell*4.);
 vec2 q=part.xy+floor(gl_FragCoord.xy)*cell;
 float G=max(land(q,own),seaHigh(q));
 // Above this height the light comes over the ridges.
 vec2 way=normalize(sunDir.xz);float climb=sunDir.y/max(length(sunDir.xz),.05),D=cell;
 // The bright side of the disk is wide, so three lines are followed toward it.
 vec3 edge=vec3(-1.e4);
 for(int i=0;i<48;i++){
  int k=i%3;float a=(float(k)-1.)*.13,run=cell*1.2*exp2(float(i/3)*.52),h=land(q+(way*cos(a)+vec2(-way.y,way.x)*sin(a))*run,max(own,log2(run*.5)))-run*climb-run*run*1.25e-6;
  if(h>edge[k]){edge[k]=h;if(k==1)D=run;}
 }
 float S=dot(edge,vec3(1./3.)),apart=max(edge.x,max(edge.y,edge.z))-min(edge.x,min(edge.y,edge.z));
 // Cold air runs down and lies level over the lowest ground around it.
 float sum=0.;
 for(int i=0;i<20;i++){
  float a=float(i)*2.3999632,r=sqrt((float(i)+.5)/20.)*900.;
  vec2 p=q+r*vec2(cos(a),sin(a));sum+=exp(clamp((G-max(land(p,max(own,log2(r))),seaHigh(p)))/28.,-40.,40.));
 }
 float cold=smoothstep(.25,.75,dirt(q,own+2.).a),deep=min(9.*cold-3.-28.*log(sum/20.),70.),pooled=0.;
 // Its banks thin out toward the slopes. Cut off where the ground rises they would
 // end in a wall, and seen from the right place that wall stands upright.
 for(int i=0;i<9;i++){float a=float(i)*2.3999632+.7,r=sqrt(float(i)/9.)*230.;vec2 p=q+r*vec2(cos(a),sin(a));pooled+=smoothstep(1.,20.,G+deep-max(land(p,max(own,log2(r+1.)-1.)),seaHigh(p)))/9.;}
 // Every crest upwind throws a banner over this place. The strongest decides. Three
 // lines side by side, so that neighbours agree. Where there is no crest the sheet
 // lies on the ground, or the cells between would slope down to nothing.
 float s=cell*2.,most=0.,all=1.e-5,high=-1.e4,low=1.e4;vec2 sheet=vec2(G+3.,8.)*all;
 for(int j=-1;j<2;j++){
  vec2 o=q+vec2(-blow.y,blow.x)*cell*1.4*float(j);float h[24],top=0.;vec2 mine=vec2(G+3.,1.)*1.e-5;
  for(int i=0;i<24;i++)h[i]=land(o-blow.xy*s*float(i-3),own+1.);
  for(int i=3;i<21;i++){
   // Every place samples the crest elsewhere and cuts another piece off its tip, so
   // neighbours would disagree. Its two sides, drawn on, meet where the tip is.
   float d=max(h[i-1]-h[i-2],0.),e=max(h[i+1]-h[i+2],0.),tip=h[i-1]+d*clamp((h[i+1]-h[i-1]+2.*e)/max(d+e,.01),0.,2.);
   tip=clamp(tip,h[i],h[i]+max(d,e));
   float run=s*float(i-3),drop=(tip-h[i-3])/(3.*s),rise=(tip-h[i+3])/(3.*s);
   float k=smoothstep(.20,.55,drop)*smoothstep(-.02,.24,rise+.15*drop)*exp(-run/(180.+cell*3.));top=max(top,k);
   k*=k;k*=k;all+=k;vec2 at=vec2(tip+2.+.3*cell*(drop+max(rise,0.))+run*.03,3.+run*.07+cell*.12);sheet+=k*at;mine+=k*vec2(at.x,1.);
  }
  most+=top/3.;mine.x/=mine.y;high=max(high,mine.x);low=min(low,mine.x);
 }
 // Behind a row of spikes a thin sheet would draw their outline into the air. The
 // more jagged a crest is across the wind, the less it holds to be blown away, and
 // the deeper and thinner the veil.
 float jag=max(high-low-.4*cell,0.);sheet/=all;sheet.y+=.6*jag;most/=1.+jag/(1.5*cell);
 float snow=smoothstep(.3,.7,dirt(q-blow.xy*s*2.,own+1.).a);
 pair=pairOf(vec4(S-part.w,6.+D*.055+cell*.25+.6*apart,G+max(deep,-45.)-part.w,pooled*mix(-.42,1.,cold)),
  vec4(sheet.x-part.w,most*mix(-1.,1.,snow),sheet.y,dirt(q,own+3.).r*smoothstep(-2.,3.,land(q,own+2.))));
}`;
const LEE=512,LEES=[16,64],BEAM=1100;
export const airShade=()=>`
precision highp sampler3D;
uniform sampler2D depth,soft,where,gas,lit;uniform sampler3D curl;uniform sampler2DArray lee,more;
// Corners of the two squares from the camera, their cell and the height they count
// from. Way of the mist so far, wind. The camera among the threads and the beams.
uniform vec4 pick,part0,part1,blow,gust;uniform vec2 snake;
`+skyPart()+airShape+landWindows+cloudVeil()+overcastShape()+`
uniform float share; // the march thins out as the camera climbs away from it
// Shadow height, its half width, height and strength of the pool over a place.
vec4 leeOf(vec2 q,float dice,out float level){
 vec2 c=(q-part0.xy)/(part0.z*${LEE}.);bool near=max(abs(c.x-.5),abs(c.y-.5))<.40+.08*dice;
 vec3 at=near?vec3(c,0.):vec3((q-part1.xy)/(part1.z*${LEE}.),1.);at.xy+=.5/${LEE}.;level=near?part0.w:part1.w;
 return textureLod(lee,at,0.);
}
void main(){
 ivec2 here=ivec2(gl_FragCoord.xy),px=here*2+ivec2(pick.xy);
 vec3 w=sight((vec2(px)+.5)*lens.yz);float stretch=length(w);w/=stretch;
 float z=texelFetch(depth,px,0).r,end=z<1.?reachOf(z)*stretch:1.e9,sea=seaAlong(w,px);
 bool wet=sea>0.&&sea<end;if(wet)end=sea;
 // The plumes are drawn already. Air before them veils them, they hide the air behind.
 vec4 plume=texelFetch(soft,here,0),seat=texelFetch(where,here,0);float plumeAt=seat.a>.001?reachOf(seat.r/seat.a)*stretch:1.e9;
 float far=min(end,16000.),n=white(vec2(here)+.5),fall=.5*(1.-w.y*w.y)/RP,trans=1.,t=1.+12.*n,ds=12.,had;vec3 sum=vec3(0.);Cloud cloud=cloudOver(px);
 vec3 lamp=lampLight()*smoothstep(-.12,.05,sunDir.y);float toward=dot(w,sunDir);
 // Seen from high up, beams that lie in the mist would comb it into strokes. Opposite the
 // light one looks along them, and they would spread into a dark star.
 float high=max(.85*smoothstep(350.,1500.,eye.y),smoothstep(.93,.995,-toward));
 float key=exp(-11.9*(1.-toward)),back=exp(-4.1*(1.-dot(w,holeF))),side=exp(-3.5*(1.-toward));
 vec3 A=normalize(vec3(sunDir.z,0.,-sunDir.x)),B=cross(sunDir,A);vec2 cross0=vec2(dot(w,A),dot(w,B)),W=blow.zw;
 // Mist lies in thin sheets, one over the other. The line of sight meets each of them
 // once, and where it runs along them the wisps draw together into streaks.
 vec4 film=vec4(0.);float filmAt=0.,level0;
 // Clouds are wide. Two places along the way will do, and low light still comes in under them.
 vec2 dull=.25+.75*vec2(overcast(w.xz*min(end,900.)),overcast(w.xz*min(end,7000.)));
 vec4 pool=leeOf(w.xz*(w.y>0.?0.:min(end,15000.)),n,level0);
 for(int k=0;k<3;k++){
  float lift=w.y<0.?5.-3.7*float(k):-2.4+3.7*float(k),Y=pool.z+level0+lift,D=0.,t2=-1.,level=level0,off=0.;vec4 a=pool;
  for(int j=0;j<2;j++){
   D=Y-eye.y;float s=w.y*w.y+4.*fall*D;t2=-1.;if(s<=0.||D*w.y<=0.)break;
   t2=2.*D/(w.y+sign(w.y)*sqrt(s));if(t2>15000.)break;
   a=leeOf(w.xz*t2,n,level);off=Y;Y=a.z+level+lift;off=abs(off-Y);
  }
  // Where the pool climbs a slope two steps do not find the sheet, and it would hang there like a stain.
  if(t2<8.||t2>min(end,15000.)||abs(a.w)<.02||off>9.)continue;
  float slope=max(abs(w.y+2.*fall*t2),.004),fp=t2*lens.x*2.;
  vec2 P=eye.xz+w.xz*t2-blow.xy,along=normalize(w.xz+vec2(0.,1.e-5)),dx=vec2(-along.y,along.x)*fp,dy=along*min(fp/slope,400.),shift=float(k)*vec2(.37,.21);
  // Few and wide, with torn edges. The line of sight runs through hundreds of metres of
  // them, and many small ones would add up to a plain gray.
  vec4 roll=textureGrad(gas,P/2730.667+.245+shift*.3,dx/2730.667,dy/2730.667);
  vec4 dust=textureGrad(gas,P/vec2(2048.,1638.4)+.05*roll.rg+shift,dx/vec2(2048.,1638.4),dy/vec2(2048.,1638.4));
  vec4 fine=textureGrad(gas,P/vec2(585.143,431.158)+.06*dust.rg+shift,dx/vec2(585.143,431.158),dy/vec2(585.143,431.158));
  float m=smoothstep(.50,.84,.44*roll.r+.26*dust.r+.30*dust.g+.20*(fine.g-.5)+.14*(fine.r-.6));
  float tau=.036*smoothstep(1200.,4200.,t2)*m*abs(a.w)/max(slope,.018)*smoothstep(8.,80.,t2)*smoothstep(1.,12.,abs(D))*(D>0.?.4:1.)*smoothstep(0.,4.,(end-t2)*slope)*smoothstep(9.,2.,off)*share*(1.-smoothstep(9000.,15000.,t2));
  float alpha=1.-exp(-min(tau,.5)),open=smoothstep(-a.y,a.y,Y-a.x-level)*mix(dull.x,dull.y,smoothstep(900.,7000.,t2)),ray=textureLod(gas,(gust.zw+cross0*t2)/${BEAM}.,max(4.,log2(fp*1.9))).r,beam=open*mix(.18+2.*smoothstep(.42,.92,ray),.66,high),over0=beyond(cloud,t2);
  vec3 veil=mix(vec3(.061,.109,.193),vec3(.49,.208,.077),.15*back+.67*key*open);
  veil=veil*(.26+.34*m)+lamp*vec3(1.,.80,.60)*beam*(.030+.20*key+.035*side)*(.5+1.1*dust.g);
  float part=(1.-film.a)*alpha;film+=part*vec4(veil*(1.-cloud.c.a*over0)+cloud.c.rgb*over0,1.);filmAt+=part*t2;
 }
 filmAt=film.a>.001?filmAt/film.a:1.e9;
 // The wisps of the far banks lie on what is behind them, as in the still view. Taken
 // anew at every step they would blur each other into level bars. Over water that is the
 // far shore, unless one looks down on it: then a pool has the mist of the land around it.
 float down1=smoothstep(.06,.16,-w.y),off1=wet?mix(6000.,min(end,8000.),down1):min(end,8000.),y1=abs(eye.y+(w.y+fall*off1)*off1),turn=smoothstep(.3,.7,w.z*w.z/max(w.x*w.x+w.z*w.z,1.e-6)),lod=max(.66,log2(off1*lens.x*0.16)),billow=0.,thread=0.;
 float elev=max(0.,y1-(wet?0.:max(pool.z+level0,0.)))/off1;vec2 Q=home.xz+vec2(0.,8192.)-blow.xy,G=Q+w.xz*min(end,8000.);Q+=w.xz*off1;
 // Looked down upon, the ground is flat: a pattern by height would only draw straight lines away from the eye.
 for(int j=0;j<3;j++){
  float part=j==2?down1:(j==0?turn:1.-turn)*(1.-down1);if(part<.01)continue;
  if(j==2)lod+=log2(max(1.,.5/max(-w.y,.06)));
  vec2 o=(j==0?vec2(Q.x+.12*Q.y,y1):j==1?vec2(Q.y+.12*Q.x+9000.,y1):vec2(G.x+.12*G.y,.3*G.y))/5000.;
  vec4 r0=textureLod(gas,o*vec2(.29,1.41)+vec2(0.,.245),lod),r1=textureLod(gas,o*vec2(.609,3.9)+.054*r0.rg,lod+.24);
  vec2 s=o*vec2(.49,6.3)+vec2(0.,.32+.017*r0.r);vec4 s0=textureLod(gas,s,lod+.1),s1=textureLod(gas,s*2.72+.038*s0.rg,lod+.4);
  billow+=part*smoothstep(.26,.85,.56*r0.r+.38*r1.r+.21*r1.g);thread+=part*smoothstep(.33,.87,.38*s0.g+.59*s0.r+.27*(s1.r-.4));
 }
 float crossed=0.,cloud1=exp(-19.*elev)*billow,wisp=min(1.,share*1.9)*(wet?mix(smoothstep(700.,3600.,end),1.,down1):1.)*(0.56*cloud1+0.32*exp(-31.*elev)*thread+0.34*exp(-9.*elev));
 for(int i=0;i<36;i++){
  if(t>=far||trans<.02)break;
  float y=eye.y+(w.y+fall*t)*t,fp=max(t*lens.x*2.,.08);vec2 q=w.xz*t;
  // The fine square near the camera, the coarse one beyond. The seam is dithered.
  vec2 c=(q-part0.xy)/(part0.z*${LEE}.);bool near=max(abs(c.x-.5),abs(c.y-.5))<.40+.08*fract(n*7.+float(i)*.618034);
  vec3 at=near?vec3(c,0.):vec3((q-part1.xy)/(part1.z*${LEE}.),1.);at.xy+=.5/${LEE}.;
  vec4 a=textureLod(lee,at,0.),b=textureLod(more,at,0.);float level=near?part0.w:part1.w;
  float over=y-a.z-level,down=max(-w.y-2.*fall*t,0.);
  if(over>1100.&&w.y>.02)break;
  had=ds;ds=12.+.30*t;
  ds=over>0.?min(ds,over/(down+.10)+6.):min(ds,12./(down+.03)+4.);
  if(over>700.)ds=max(ds,(over-500.)/(down+.35));
  // Short steps through what blows off a crest, as long as enough are left for the rest of the way.
  if(i<20&&abs(b.y)>.08&&abs(y-b.x-level)<3.*b.z+8.)ds=min(ds,25.+.05*t);
  float step0=min(.5*(had+ds),far-t+.5*had),edge=share*(1.-smoothstep(11000.,16000.,t));
  if(filmAt<t&&filmAt<=plumeAt){sum+=trans*film.rgb;trans*=1.-film.a;filmAt=1.e9;film=vec4(0.);}
  if(plumeAt<t){sum+=trans*plume.rgb;trans*=1.-plume.a;plumeAt=1.e9;seat.a=1.;}
  // Light between the ridges, broken into beams across its own direction.
  float open=smoothstep(-a.y,a.y,y-a.x-level)*mix(mix(dull.x,dull.y,smoothstep(900.,7000.,t)),1.,smoothstep(1600.,3400.,y)),ray=textureLod(gas,(gust.zw+cross0*t)/${BEAM}.,max(4.,log2(fp*1.9))).r;
  float beam=open*mix(.18+2.*smoothstep(.42,.92,ray),.66,high);
  vec2 P=eye.xz+q-blow.xy;float dose=0.;vec3 glow=vec3(0.);
  // Mist: thin sheets in the hollows, torn at the top, level like water, and drawn
  // out from east to west, as the wind mostly blows.
  if(over<19.&&abs(a.w)>.02){
   // No finer than two metres. Finer levels only cost time and shimmer.
   vec4 roll=textureLod(gas,P/1365.333+.245,max(2.,log2(fp*1.5))),dust=textureLod(gas,P/vec2(819.2,356.174)+.11*roll.rg,max(3.,log2(fp*4.)));
   float swell0=smoothstep(.40,.98,.66*roll.r+.30*dust.r+.18*dust.g),lift=30.*swell0-15.;
   vec4 fold=textureLod(curl,vec3(P.x/1365.333+.1*roll.r,(y+eye.w*.3515625)/60.+.5*roll.g,P.y/512.+.06*dust.b),max(0.,log2(fp*.19)));
   // However far the way through it, more than half of what lies behind comes through.
   float k=abs(a.w)*smoothstep(4.,-14.,over-lift)*smoothstep(.37,.74,fold.b+.35*(swell0-.5))*(.10+.90*swell0)*edge*.0026*smoothstep(900.,3600.,t)*sat(trans*2.6-1.4);
   vec3 veil=mix(vec3(.061,.109,.193),vec3(.49,.208,.077),.15*back+.67*key*open);
   dose+=k;glow+=k*(veil*(.26+.34*swell0)+lamp*vec3(1.,.80,.60)*beam*(.030+.20*key+.035*side)*(.45+1.4*roll.b));
  }
  // Far off it gathers in low banks along the shores, drawn out level.
  if(t>800.&&over<600.){
   // No more of it than its pattern allows, however long the way through. A line of sight
   // that only just crosses a hollow sees less, or the bank would end in a wall. Each step
   // looks for the hollow a little farther to one side, which blurs its outline.
   vec3 beside=at;beside.xy+=(fract(n*3.+float(i)*.754878)-.5)*900./((near?part0.z:part1.z)*${LEE}.)*vec2(-w.z,w.x);
   float bank=smoothstep(.01,.4,textureLod(lee,beside,0.).w);crossed+=bank*step0;
   float k=min(bank*exp(-max(over,0.)/110.)*smoothstep(800.,2100.,t)*edge*0.003,log(max(trans/(1.-min(wisp,.9)*smoothstep(0.,1500.,crossed)),1.))/step0);
   vec3 veil=mix(vec3(.061,.109,.193),vec3(.49,.208,.077),.15*back+.67*key*open);
   dose+=k;glow+=k*(veil*(.36+.36*billow)+lamp*vec3(1.,.80,.60)*beam*(.091+.39*key)*1.3*(.25+cloud1));
  }
  // Snow or ash blown off a crest, in long threads.
  float v=(y-b.x-level)/b.z,torn=smoothstep(.05,.14,abs(b.y))*edge;
  if(torn>0.&&abs(v)<2.3){
   vec2 s=gust.xy+vec2(dot(q,W)/1300.,dot(q,vec2(-W.y,W.x))/90.);
   // It comes in gusts, here from one part of the crest, there from another.
   float gusty=smoothstep(.57,.92,textureLod(gas,vec2(s.x*.45,s.y/12.+.3),max(5.,log2(fp*1.9))).r);
   if(gusty>.03){
    // The threads run level. Laid out by the height over the crest they would follow
    // its outline down every peak.
    float u=y*.1;vec4 f=textureLod(gas,s+vec2(0.,.04*u),max(4.5,log2(fp*9.))),g=textureLod(curl,vec3(s.x*6.,u*.22+.12*f.r,s.y*.75),max(0.,log2(fp*.6)));
    v+=(f.r-.59)*2.+(g.a-.52)*3.+(gusty-.5)*.9;
    // Small eddies tear the threads, or they would look like rays of light. Close to
    // the eye a thread seen end on is a smear, so it thins out there.
    vec4 h=textureLod(curl,vec3(s.x*31.,u*.7+.25*g.b,s.y*5.),max(0.,log2(fp*2.4)));
    float k=gusty*torn*smoothstep(.40,.80,g.b+.35*(f.r-.59)+.75*(h.b-.5)+.35*(h.a-.5))*exp(-v*v*1.4)*smoothstep(120.,620.,t)*abs(b.y)*.20/(b.z+3.);
    dose+=k;glow+=k*(b.y>0.?1.:.30)*(vec3(.030,.048,.080)+lamp*open*(.04+.62*key+.14*side));
   }
  }
  // The thin haze shows only where light comes over the ridges toward the eye.
  float haze=exp(-max(over,0.)/300.-15.*max(0.,w.y-.1)*max(0.,w.y-.1))*edge*2.5e-5;
  glow+=haze*lamp*beam*(1.1*key+.14*side)*vec3(1.,.80,.62);
  // The lava lights the air over it.
  glow+=vec3(1.,.126,.016)*b.w*exp(-max(over,0.)/60.)*6.e-5*edge;
  float thin=1.-exp(-dose*step0),over0=beyond(cloud,t);
  sum+=trans*(glow*(dose>1.e-5?thin/dose:step0)*(1.-cloud.c.a*over0)+cloud.c.rgb*thin*over0);trans*=1.-thin;t+=ds;
 }
 if(filmAt<=plumeAt){sum+=trans*film.rgb;trans*=1.-film.a;film=vec4(0.);}
 // Here too if there is only the shadow of one, which lies on the ground.
 if(plumeAt<1.e9||seat.a<=.001&&plume.a>.001){sum+=trans*plume.rgb;trans*=1.-plume.a;}
 sum+=trans*film.rgb;trans*=1.-film.a;
 // Close to the ground the wind drives snow and ash along in snakes. They pass over
 // the land and over closed ice, never over the craft, whose pixels have an alpha of one.
 if(end<1500.&&texelFetch(lit,px,0).a<.5){
  // A thin layer a little over the smoothed ground. What sticks out hides it, for laid
  // on the ground itself it would run down the sides of every boulder.
  vec2 q=w.xz*end;float S=max(land(q,5.),seaHigh(q)),gap=S+.9-(eye.y+(w.y+fall*end)*end);
  vec3 ring=max(vec3(land(q+vec2(12.,0.),5.),land(q+vec2(-6.,10.4),5.),land(q+vec2(-6.,-10.4),5.)),0.)-S;
  vec2 tilt=vec2(ring.x-.5*(ring.y+ring.z),.866*(ring.y-ring.z))/18.;
  float dive=max(dot(tilt,w.xz)-w.y-2.*fall*end,.03),far1=max(end-max(gap,0.)/dive,end*.4);
  // Not down the cliffs, nor along their edges.
  vec4 e=dirt(q,3.);float cover=(wet?smoothstep(.80,.97,e.a):max(e.a,e.b*.8))*smoothstep(0.,.8,gap)*smoothstep(7.,2.5,gap)*(1.-smoothstep(.14,.40,length(tilt)));
  float fp=far1*lens.x*2.;vec2 V=vec2(-W.y,W.x),along=normalize(w.xz+vec2(0.,1.e-5)),P=w.xz*far1,dx=vec2(-along.y,along.x)*fp,dy=along*min(fp/dive,60.),s=snake+vec2(dot(P,W),dot(P,V));
  dx=vec2(dot(dx,W),dot(dx,V));dy=vec2(dot(dy,W),dot(dy,V));
  // Streams ten metres wide and a hundred long, within gusts that pass, and in
  // the streams threads as thin as a hand's breadth.
  // The patterns are so drawn out that a level fine enough across them would show its
  // texels along them. So the level stops, and each size fades where a pixel is wider.
  vec2 a0=vec2(520.,171.),a1=vec2(520.,57.),a2=vec2(130.,9.);float wide=abs(dx.y)+abs(dy.y),g0=min(1.,9./wide),g1=min(1.,3.5/wide),g2=min(1.,.35/wide);
  vec4 f=textureGrad(gas,s/a0,g0*dx/a0,g0*dy/a0);s.y+=14.*(f.g-.5);
  vec4 g=textureGrad(gas,s/a1+.37,g1*dx/a1,g1*dy/a1);s.y+=2.*(g.g-.5);
  vec4 h=textureGrad(gas,s/a2,g2*dx/a2,g2*dy/a2);
  float k=mix(.30,smoothstep(.50,.86,.62*g.r+.40*g.g),smoothstep(18.,5.,wide))*(.30+1.5*mix(.38,smoothstep(.46,.92,.62*h.r+.46*h.g),smoothstep(1.6,.35,wide)))*smoothstep(.44,.72,f.r)*cover*(1.-smoothstep(90.,420.,end))*(1.-.85*smoothstep(15.,60.,eye.y-S))*smoothstep(1.5,9.,far1);
  float veil=.55-.55*exp(-k*.17/max(dive,.06)),y=S+.9;
  vec4 a=textureLod(lee,vec3((q-part0.xy)/(part0.z*${LEE}.)+.5/${LEE}.,0.),0.);
  float over0=beyond(cloud,end);
  sum+=trans*veil*(cloud.c.rgb*over0+(1.-cloud.c.a*over0)*mix(vec3(.75,.62,.52),vec3(1.),e.a)*(vec3(.036,.058,.094)+lamp*dull.x*smoothstep(-a.y,a.y,y-a.x-part0.w)*(.06+.7*key+.2*side)));trans*=1.-veil;
 }
 frag=vec4(max(sum,vec3(0.)),1.-trans);
}`;
export function setupLee(){
 const v=vapour,k=gl.TEXTURE_2D_ARRAY,make=()=>{const tex=gl.createTexture();gl.bindTexture(k,tex);gl.texStorage3D(k,1,gl.RGBA16F,LEE,LEE,2);for(const q of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(k,q,gl.LINEAR);for(const q of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(k,q,gl.CLAMP_TO_EDGE);return {tex,dim:k}};
 v.lee=make();v.crests=make();v.pair=pairSurface(LEE,LEE);
 // The page's noise keeps its own settings. This filters it along a flat line of sight.
 const s=v.grazing=gl.createSampler(),x=gl.getExtension('EXT_texture_filter_anisotropic');
 gl.samplerParameteri(s,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.samplerParameteri(s,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
 for(const q of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.samplerParameteri(s,q,gl.REPEAT);
 if(x)gl.samplerParameterf(s,x.TEXTURE_MAX_ANISOTROPY_EXT,Math.min(4,gl.getParameter(x.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
 v.squares=LEES.map((cell,i)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);[v.lee,v.crests].forEach((t,j)=>gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+j,t.tex,0,i));gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);return {f,w:LEE,h:LEE,cell,key:''}});
}
// Make a square again when the camera has crossed sixteen of its cells, the light
// has turned, or more of the land is known. The cells lie on the same spots of the
// country every time, so nothing moves when it changes. One a frame is enough.
export function followLee(c){
 const v=vapour,e=c.eye,w=windAt([e[0],150,e[2]]),l=Math.hypot(w[0],w[2]),W=[w[0]/l,w[2]/l],o=landVars(e),g=surfaceAt(e[0],e[2]);let made=false;
 for(const s of v.squares){
  const X=Math.round(e[0]/s.cell/16)*16-LEE/2,Z=Math.round(e[2]/s.cell/16)*16-LEE/2,far=!s.key||Math.abs(X-s.X)>64||Math.abs(Z-s.Z)>64,level=far||Math.abs(g-s.level)>400?256*Math.round(g/256):s.level;
  const key=[X,Z,level,Math.round(sunDir[1]*400),Math.max(Math.log2(s.cell*4),Math.floor(o.landAt[0])),o.landAt[1]].join('/');
  if(s.key===key||made&&!far)continue;
  made=true;Object.assign(s,{key,X,Z,level,x:X*s.cell,z:Z*s.cell});const p=F.P.vapLee;gl.useProgram(p);gl.uniform4fv(at(p,'tiles'),o.tiles);
  pass(p,v.pair,{height:land.height,soil:land.soil},{...air,landAt:o.landAt,part:[s.x-e[0],s.z-e[2],s.cell,level],blow:[...W,0,0]});pass(F.P.pairApart,s,{pair:v.pair},{});
 }
 carryAir(e,air.eye[3]||0,W);
}
// What drifts is carried on from frame to frame. Worked out from the place and the
// clock alone, the patterns would swing about whenever the wind or the light turns.
function carryAir(e,clock,W){
 const v=vapour,r=Math.hypot(sunDir[0],sunDir[2])||1,A=[sunDir[2]/r,0,-sunDir[0]/r],B=[sunDir[1]*A[2],sunDir[2]*A[0]-sunDir[0]*A[2],-sunDir[1]*A[0]];
 let o=v.way,dt=o?wrap(clock-o.t,4096):9;
 if(dt>1||Math.hypot(e[0]-o.e[0],e[2]-o.e[2])>8000){o=v.way={e:[0,0,0],mist:[0,0],thread:[0,0],snake:[0,0],beam:[0,0]};dt=clock}
 const d=[0,1,2].map(i=>e[i]-o.e[i]),a=d[0]*W[0]+d[2]*W[1],b=d[2]*W[0]-d[0]*W[1];
 o.e=[...e];o.t=clock;
 o.mist=o.mist.map((x,i)=>wrap(x+W[i]*dt*3.2,8192));
 o.thread=[wrap(o.thread[0]+(a-15*dt)/1300,20),wrap(o.thread[1]+b/90,12)];
 o.snake=[wrap(o.snake[0]+a-13*dt,520),wrap(o.snake[1]+b,171)];
 o.beam=[wrap(o.beam[0]+d[0]*A[0]+d[2]*A[2]+2*dt,BEAM),wrap(o.beam[1]+d[0]*B[0]+d[1]*B[1]+d[2]*B[2],BEAM)];
 v.blow=[...o.mist,...W];v.gust=[...o.thread,...o.beam];
}

// Where things are on the planet. Ground and clouds both need it, after airShape.
// A shader that declares plates or gas itself says so with #define PLATES or GAS.
export const mapShape=`
#ifndef PLATES
#define PLATES
uniform sampler2D plates;
#endif
const float SHORE=.494,RELIEF=1953.; // sea level in plates.r, metres per unit of it
// The bright limb's own colour, without the constant part of the lamp.
vec3 arcLight(){return max(vec3(0.),lampLight()-vec3(.57,.29,.115))/.81;}
// Where a camera-relative position lies on the map, the inverse of bent().
vec2 chartAt(vec3 rel){
 float l=length(rel.xz);
 return home.xz+rel.xz*(l<1.?1.:RP*atan(l,RP+eye.y+rel.y)/l);
}
vec2 tileAt(vec2 chart){return vec2(.6343,.972)+vec2(chart.x,-chart.y)/RP;}
vec3 upOf(vec3 rel){return normalize(rel+vec3(0.,RP+eye.y,0.));}
// Turn a direction from the camera's frame into the frame of a place with up n.
vec3 restAt(vec3 v,vec3 n){vec3 k=n+vec3(0.,1.,0.);return v-k*(dot(v,k)/max(1.e-4,1.+n.y))+vec3(0.,2.*dot(v,n),0.);}
// Heading of the light across the map, north up. It shortens as the light climbs.
vec2 leeward(vec3 L){float l=length(L.xz);return vec2(L.x,-L.z)/max(l,1.e-4)*clamp(.7*l/max(.02,L.y),.5,1.);}
`;
// The planet from high above: the crust, sea and faults of the low-orbit view.
export const planetShape=`
#ifndef GAS
#define GAS
uniform sampler2D gas;
#endif
// The same blurred HDR sky that lights the ground lights the deck in orbit.
vec3 skyGlow(vec3 d){return min(sqrt(max(heavens(d,5.),vec3(0.))),vec3(2.6));}
const float UNKNOWN=-1.e9;
// The key light at one place. L points to the light in the local frame (x east,
// y up, z north). dir is its heading on the map, arc the colour of the bright limb.
struct Sun{vec3 L,arc;vec2 dir;float path;};
// view: columns across, up the view and toward the eye, in the local frame.
// h: true height or UNKNOWN. N: true normal in the local frame, or zero.
vec3 orbitSurface(vec2 G,Sun s,mat3 view,float foot,vec2 toEye,float h,vec3 N,out vec4 fire){
 float face=view[2].y,sun=s.L.y,time=eye.w,path=s.path;
 vec2 dir=s.dir,loc=(G+vec2(.566,.418))*.5;
 float lod=clamp(log2(foot/(342.319*(.33+1.22*face))),0.,5.);
 // Below 90 m to the pixel, closer than low orbit ever comes, the finer maps
 // sharpen and two more octaves of the same crust appear.
 float close=clamp(log2(90.*max(1.,1080.*lens.z)/max(foot,.01)),0.,6.),grit=sat(close-.7),sand=sat(close-2.7),skin=smoothstep(.1,1.2,close);
 float known=h>UNKNOWN*.5?1.:0.;
 vec2 ground=G;
 vec4 dust=textureLod(plates,ground*6.,lod+1.78-close);
 ground+=.00089*(dust.ar-.5);
 // Relief projected toward the camera. At the limb fade the offset
 // before it can stretch a single fault across the line of sight.
 vec4 strata=textureLod(plates,ground,lod+.78);
 ground-=toEye*(max(.0,strata.r-.471)*.0047*smoothstep(.043,.25,face)*(1.-known));
 vec4 surf=textureLod(plates,ground,lod+.08);
 vec4 ridge=textureLod(plates,ground*3.0+.05,lod+1.19-close);
 vec4 scree=textureLod(gas,ground*4.6+.009*ridge.ra,lod+1.29-close);
 float height=surf.r+.088*(ridge.r-.5)+.102*(dust.b-.5)+.038*(scree.g-.5);
 // Horizon tracing over progressively coarser versions of the height
 // field for contact shading and directional shadows across fault lines.
 vec2 span=vec2(.00039,0.);
 float dx=textureLod(plates,ground+span,lod).r-textureLod(plates,ground-span,lod).r;
 float dy=textureLod(plates,ground+span.yx,lod).r-textureLod(plates,ground-span.yx,lod).r;
 vec2 slope=vec2(dx,dy)*6.26;
 if(N.y>0.)slope=mix(slope,vec2(-N.x,N.z)/max(.05,N.y),.35+.65*sat(close));
 slope+=(scree.rg-.5)*.23+(ridge.ba-.5)*.27;
 vec4 flint=vec4(.5),shale=vec4(.5);
 if(close>0.){
  // Relief of the finer maps along the light, which is all that shading needs.
  float e=.00011*exp2(-.5*close),ro=log2(foot/5.14)-.6,so=log2(foot/1.6)-.6;
  float rise=.22*(textureLod(plates,(ground+dir*e)*3.+.05,1.19-close).r-ridge.r);
  if(skin>0.){
   vec2 at=ground*19.+.27+.02*ridge.gb;
   flint=textureLod(plates,at,ro);shale=textureLod(plates,ground*61.+.6,so);
   if(grit>0.)rise+=.115*grit*(textureLod(plates,at+dir*e*7.6,ro).r-flint.r);
  }
  if(sand>0.){
   vec2 at=ground*61.+.6;
   rise+=.09*sand*(textureLod(plates,at+dir*e*12.2,so).r-shale.r);
  }
  slope*=1.+.45*sat(close*.6)*(1.-known);
  slope+=dir*rise*RELIEF/(e*RP)*sat(close);
  slope+=(flint.ba-.5)*.3*grit+(shale.ba-.5)*.3*sand;
  height+=.024*grit*(flint.r-.5)+.012*sand*(shale.r-.5);
 }
 // A known height decides where the sea begins, the map still tells how deep it is.
 if(known>0.)height=mix(height,h>0.?SHORE+.014+h/RELIEF+.01*grit*(flint.r-.5):min(height,.482),sat(close));
 float solid=smoothstep(.48,.508,height);
 float dusk=1.-smoothstep(-.33,.13,sun);
 float day=smoothstep(-.19,.34,sun);
 float exposure=1.;
 float rest=max(.488,surf.r);
 float valley=0.;
 for(int i=0;i<6;i++){
  float s0=exp2(.88*float(i));
  float above=textureLod(plates,ground+dir*(.00051*s0),lod+.47*float(i)).r-rest;
  float f=above*8.2/s0;
  exposure=min(exposure,1.-smoothstep(-.048,.28,f-max(.0,sun)));
  valley+=sat(f*2.)*.097;
 }
 vec3 normal=normalize(vec3(-slope,1.));
 float diffuse=sat(dot(normal,normalize(vec3(dir,.24+.39*sun))));
 vec3 worldKey=vec3(.69,.339,.167)+.32*s.arc;
 vec3 ambientKey=vec3(.087,.169,.317)*(.241+.56*day+.18*normal.z);
 vec3 light=ambientKey+worldKey*(.071+.51*day+.35*path)*exposure*diffuse;
 float rough=sat(.39+.24*scree.r+.46*dust.b+.3*grit*(flint.b-.5)+.2*sand*(shale.b-.5));
 vec3 crust=mix(vec3(.037,.041,.071),vec3(.233,.152,.089),sat(rough*surf.b+.33*surf.a));
 // Close by the rust gives way to the grey of the land.
 crust=mix(crust,dot(crust,vec3(.35,.45,.2))*vec3(1.24,1.05,.88),.75*skin);
 vec3 bed=crust*light*(.38+.89*ridge.b)*(.37+.8*scree.g)*(1.-valley);
 bed*=1.+grit*1.1*(flint.r-.55)+sand*.8*(shale.r-.55);
 bed+=vec3(.006,.021,.032)*pow(sat(ridge.a),3.)*normal.z;
 // Rough patches of vitrified rock and the dark basins reflect different
 // widths of the same disk. Preserve small breaks in the grazing glint.
 vec4 rip=textureLod(gas,ground*vec2(4.16,9.34)+vec2(.0011*time,.0043*time),lod+1.17-close);
 if(grit>0.)rip=mix(rip,.45*rip+.55*textureLod(gas,ground*vec2(33.,61.)+vec2(-.006*time,.021*time),log2(foot/4.7)),grit*.6);
 vec3 polished=normalize(vec3(0.,1.,0.)+view*vec3(.078*(rip.r-.5),.12*(rip.g-.5),.061*(dust.b-.5)));
 vec3 R=reflect(-view[2],polished);
 float spec=pow(sat(dot(R,s.L)),51.);
 float fres=.063+.937*pow(1.-face,5.);
 vec3 reflection=skyGlow(R);
 vec3 ocean=vec3(.00092,.0054,.0136)*(.46+surf.b)+vec3(.001,.026,.062)*day;
 float ripple=smoothstep(.2,.84,.67*rip.a+.42*dust.b);
 ocean+=worldKey*spec*(.24+1.57*ripple)*(.32+.68*fres)*(.27+.73*path);
 ocean+=reflection*reflection*.29*(.52+.48*ripple)*fres;
 ocean+=vec3(.001,.022,.039)*fres*(.41+.9*rip.g);
 bed+=worldKey*pow(sat(dot(normal,normalize(vec3(dir,.637)))),37.)*surf.a*exposure*path*.36;
 vec3 color=mix(ocean,bed,solid);
 float shelf=g((height-.489)/.016)*(.1+.76*surf.a)*(.53+ridge.b);
 color+=vec3(.006,.057,.093)*shelf*(.36+rip.g)*mix(.2,1.,smoothstep(6000.,60000.,eye.y));
 float heat=surf.g*surf.g*(.17+2.51*smoothstep(.44,.79,dust.b))+.29*ridge.g*ridge.g*smoothstep(.43,.88,surf.a);
 float cut=smoothstep(.245,.69,scree.r+.35*ridge.b);
 float lava=heat*(.139+smoothstep(.27,.89,surf.a)*1.356)*(.37+ridge.b)*(.36+.81*cut);
 // Close by lava keeps to its banks, where the land has it too, under a dark skin
 // that glows along its cracks. The banks close in on the way down.
 if(skin>0.){
  float feed=surf.g*surf.g+.4*(dust.b-.5),bank=mix(.09,.27,smoothstep(.4,1.8,close)),melt=smoothstep(bank,bank+.11,surf.g*surf.g+.14*(ridge.g-.3)+.14*(dust.b-.5)+.10*(flint.b-.5));
  float fine=smoothstep(.10,.50,shale.g),wide=smoothstep(.16,.80,flint.g),crack=max(wide,fine*(.55+.45*smoothstep(.2,.9,feed)));
  lava=mix(lava,melt*(.04+.24*smoothstep(.35,.75,shale.b)*smoothstep(.2,.9,feed)+.62*crack+1.25*crack*crack*crack),skin);
  // The land knows its water, and under water nothing glows.
  lava*=mix(1.,solid,skin);
  color*=1.-.62*melt*skin*mix(1.,solid,skin);
 }
 float flicker=.93+.07*sin(.016+time*.84+loc.x*61.+loc.y*106.);
 vec4 glow=textureLod(plates,ground,4.55);
 vec4 mantle=textureLod(plates,ground,6.15);
 vec3 incandescent=vec3(1.,.081,.005)*1.71*lava;
 incandescent+=vec3(1.,.374,.045)*pow(min(1.,lava*1.09),2.)*1.41;
 incandescent+=vec3(1.,.741,.262)*max(.0,lava-.92)*1.44;
 incandescent+=vec3(.92,.082,.013)*(glow.g*glow.g*.47+.16*mantle.g*mantle.g)*(.41+.93*diffuse)*(1.-.65*smoothstep(.4,1.8,close));
 color+=incandescent*(.23+.77*dusk)*flicker;
 fire=vec4(lava,glow.g,solid,height);
 return color;
}
// G: map position in tiles. L, V: directions to the key light and to the eye in the
// local frame. foot: metres per pixel across the view.
vec3 orbitGround(vec2 G,vec3 L,vec3 V,float foot,float h,vec3 N,out vec4 fire){
 Sun s;s.L=L;s.arc=arcLight();
 s.dir=normalize(vec2(L.x,-L.z)+vec2(0.,1.e-5));
 s.path=toward(-V,L,narrow())*litAt(L.y);
 float l=length(V.xz);
 vec2 way=l<1.e-3?vec2(0.,-1.):V.xz/l;
 vec3 X=vec3(-way.y,0.,way.x);
 return orbitSurface(G,s,mat3(X,cross(X,V),V),foot,vec2(way.x,-way.y)*smoothstep(0.,.5,l),h,N,fire);
}
`;

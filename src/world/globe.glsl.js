// The planet as a whole. Close by it is the land and the sea. With height
// the map of the low-orbit view takes over, and from deep space the small
// planet of the outer views, each in the place and the light of the last.
export const MESHTOP=75000; // above this no single mountain breaks the line of the limb
export const globeShapeHead=`
uniform vec4 globeAt; // from the middle of the planet to the hole; w: share of the outer views' planet
uniform vec4 globeBy; // x: height left in the land, y: how far it is behind the hole, z: clock of the still views, w: metres to the hole
uniform mat3 globeTurn; // camera frame to the frame of the disk, with the planet's turn
`;
// How much of a pixel belongs to the map of the low-orbit view.
export const mappedShape=`
float mapped(float foot){return smoothstep(2500.,9000.,eye.y)*smoothstep(3.5,5.1,log2(max(foot/max(1.,1080.*lens.z),1.))-1.5*(1.-smoothstep(9000.,30000.,eye.y)));}
`;
export const globeShape=`
float dice(float k){return fract(white(gl_FragCoord.yx+k*13.)+k*.381966);}`+mappedShape+`
// The small planet of the outer views, from the raytracer's own code. m: where
// the line of sight passes its middle, in planet radii. px: a pixel in those.
vec4 outerPlanet(vec3 m,vec3 d,float px,float behind,float near){
 float r=length(m);
 if(r>1.37)return vec4(0.);
 vec3 L=globeAt.xyz,normal=r<1.?m-d*sqrt(1.-r*r):m/r,model=normalize(globeTurn*normal);
 float foreshorten=max(0.,-dot(normal,d));
 vec2 coord=vec2(atan(model.z,model.x),asin(clamp(model.y,-1.,1.)))/(2.*pi);
 float mip=clamp(log2(198.*px),0.,6.);
 vec4 land=textureLod(gas,coord,mip),rock=textureLod(gas,coord*3.+.5,mip+.65),weather=textureLod(flow,coord*vec2(1.,4.)-.26,mip+.55);
 float surface=.69*land.r+.31*rock.g;
 vec4 valleys=textureLod(gas,coord*vec2(6.,6.)+.37,mip+.2),detail=textureLod(flow,coord*vec2(3.,9.)+.071,mip);
 float cloud=smoothstep(.43,.85,.53*weather.r+.29*weather.g+.18*detail.b);
 vec3 albedo=mix(vec3(.11,.105,.113),vec3(.32,.215,.119),smoothstep(.25,.63,surface));
 albedo=mix(albedo,vec3(.64,.57,.49),cloud);
 vec3 side=L-d*dot(L,d);float limbLight=clamp(dot(normal,side/max(1.e-5,length(side))),0.,1.);
 float ndotl=dot(normal,L)+.155*(rock.g-.5)+.064*(valleys.g-.5)+.048*(detail.a-.5);
 vec3 light=albedo*vec3(.0018,.0027,.0042)+albedo*vec3(1.,.56,.31)*3.3*pow(max(0.,ndotl),1.22);
 vec2 fault=coord*2.+.194;float fine=max(0.,log2(900.*px));
 vec4 ground=textureLod(plates,fault,fine),sparks=textureLod(plates,fault,fine+1.65);
 vec3 sun=globeTurn*L,tangent=normalize(vec3(-model.z,.00001,model.x)),north=normalize(cross(tangent,model));
 vec2 beam=vec2(dot(tangent,sun),dot(north,sun)),del=beam*max(.00069,px*.215);
 float height=ground.r+.11*valleys.g,bias=textureLod(plates,fault+del,fine).r-ground.r,cavity=textureLod(plates,fault+del*3.58,fine+.97).r-ground.r;
 float occlusion=1.-smoothstep(.016,.18,max(0.,.85*bias+.68*cavity)),face=clamp(.45-3.21*bias+.95*(detail.g-.47),0.,1.);
 light*=.23+.77*occlusion*(.32+1.18*face);
 float vents=smoothstep(.34,.86,ground.a)*ground.g*ground.g*(.16+.82*rock.r);
 light+=vec3(.014,.034,.057)*occlusion*face*(.28+.89*ground.b)*(.17+cloud+.38*weather.g)*smoothstep(-.79,.025,ndotl)*(.29+height);
 float dark=1.-smoothstep(-.14,.08,ndotl),facing=dark*smoothstep(0.,.46,foreshorten)*smoothstep(0.,.16,length(model.xz));
 light+=vec3(1.,.137,.014)*(.91*vents+.032*sparks.g*sparks.g)*facing+vec3(1.,.492,.126)*vents*vents*1.66*facing;
 light+=vec3(.007,.009,.013)*weather.g*cloud*dark;
 float fresnel=pow(max(0.,1.-foreshorten),3.);
 light+=vec3(.003,.005,.008)*fresnel+vec3(.085,.091,.107)*smoothstep(-.27,.12,ndotl)*fresnel;
 float far=smoothstep(-.53,1.26,behind);
 light*=mix(vec3(1.),vec3(.68,.81,1.08)*(.46+.73*albedo.r),far);light+=far*vec3(.3,.055,.011)*vents;
 vec3 glow=vec3(1.,.57,.32)*mix(pow(limbLight,3.6),.068,smoothstep(.3,2.59,behind));
 float whole=(1.-smoothstep(1.-.6*px,1.+.6*px,r))*near;
 return vec4(light*whole+near*glow*(g((r-.995)/max(.011,.61*px))*5.4+.20*g((r-.98)/.065)+.012*g((r-.98)/.16)),whole);
}
`;
// What the planet's map shows at a point of the ground, lit, shaded by clouds
// and seen through the air. h and N: true height and normal, if they are known.
export const orbitShade=`
vec4 iceOver(vec2 q,float a,float foot){
 vec4 m=textureLod(gas,q/9000.+.31,log2(foot/8.8)),s=textureLod(gas,q/3700.+.7,log2(foot/3.6));
 float k=max(smoothstep(.40,.26,a+.2*(m.r-.57)),1.-smoothstep(.8,1.12,length((q-vec2(0.,-2600.))/vec2(3300.,4600.))+.9*(m.r-.57)));
 return vec4(vec3(.047,.056,.084)*(.45+1.1*smoothstep(.35,.8,.6*s.r+.4*m.g)),k*(1.-smoothstep(32000.,60000.,eye.y)));
}
vec3 fromAbove(vec3 rel,float h,vec3 N){
 float t=length(rel),foot=t*lens.x;
 vec3 up=upOf(rel),L=restAt(sunDir,up),V=restAt(-rel/t,up);vec2 G=tileAt(chartAt(rel));vec4 fire;
 vec3 c=orbitGround(G,L,V,foot,h,N,fire);
 if(eye.y<60000.&&fire.z<1.){vec4 ice=iceOver(chartAt(rel),textureLod(plates,G,log2(foot/342.)).a,foot);c=mix(c,ice.rgb,ice.a*(1.-fire.z));}
 c*=cloudShade(G,L,foot,V.y,max(h,0.));
 vec4 a=airTo(rel,max(h,0.));return max(c,vec3(0.))*a.a+a.rgb;
}
`;
// Weather and lava of the low-orbit view run on its own clock.
export const ownClock=t=>t.replaceAll('eye.w','globeBy.z');

// The air over melt: how it bends what is seen through it, and how it glows.
const warmth=`
uniform sampler2DArray height,soil;uniform vec4 tiles[11],landAt;
// Height of the ground, and how much of it is melt, in the steps of level l of the land's maps.
vec2 groundAt(vec2 q,float l){int k=int(clamp(l,floor(landAt.x),landAt.y))%11;vec3 st=vec3(tiles[k].xy+q*tiles[k].z,float(k));return vec2(textureLod(height,st,0.).r,smoothstep(.45,.9,textureLod(soil,st,0.).r));}
// The way of a look over the round ground: chart offset and altitude.
vec3 wayOf(vec3 d,float t){vec2 q=d.xz*t;return vec3(q.x,eye.y+d.y*t+dot(q,q)/(2.*RP),q.y);}
`;
// Hot air lies some ten metres thick on the melt and climbs in ragged threads. Every stretch of it on the way to what is seen pushes that aside a
// little. So the far shore swims, what is close stands still, and from above there is next to nothing.
export const shimmerShade=warmth+`
uniform sampler2D depth;uniform highp sampler3D gusts;uniform float power;
void main(){
 vec3 d=sight(gl_FragCoord.xy*2.*lens.yz);float l=length(d),z=texelFetch(depth,min(ivec2(gl_FragCoord.xy)*2,textureSize(depth,0)-1),0).r,far=min(reachOf(z)*l,1300.);if(far<14.)discard;d/=l;vec2 off=vec2(0.);
 for(int i=0;i<6;i++){
  float a=(float(i)+.5)/6.,t=far*a*a;vec3 p=wayOf(d,t);vec2 m=groundAt(p.xz,t<300.?5.:7.);
  float heat=m.y*exp(-max(p.y-m.x,0.)/11.)*smoothstep(7.,60.,t);if(heat<.003)continue;
  float k=log2(1.+t/200.),o=floor(k);vec3 u=vec3(eye.x+p.x,p.y-2.6*eye.w,eye.z+p.z)/(38.*exp2(o));
  vec2 v=mix(textureLod(gusts,u,0.).xz,textureLod(gusts,u*.5+.37,0.).xz,k-o)+.5*textureLod(gusts,u*2.3+.7,0.).zy;
  off+=heat*2.*far*a/6.*v*vec2(.8,1.);
 }
 off*=power;frag=vec4(off/(1.+length(off)*300.),0.,1.);
}`;
// What dust and fume over the lava catch of its light. light: colour of it for a metre of the way. A little of it stands everywhere, most over the pools that
// lie bare, so there is a glow around each of them.
export const fumeShade=warmth+`
uniform sampler2D spot,crust;uniform vec3 light;uniform vec2 crustAt,seat;
void main(){
 vec4 f=texelFetch(spot,min(ivec2(gl_FragCoord.xy)*2,textureSize(spot,0)-1),0);if(f.w<0.)discard;
 vec3 d;float far;if(f.w>0.){d=bent(vec3(f.x,f.y-eye.y,f.z));far=length(d);d/=far;}else{d=normalize(sight(gl_FragCoord.xy*2.*lens.yz));far=d.y>.004?min(5000.,170./d.y):5000.;}
 if(far<45.)discard;far=min(far,5000.);float n=white(gl_FragCoord.xy),sum=0.;
 for(int i=0;i<5;i++){
  float a=(float(i)+n)/5.,t=far*a*a;vec3 p=wayOf(d,t);vec2 m=groundAt(p.xz,t<1200.?7.:8.);
  float up=max(p.y-m.x,0.),hot=t<1400.?textureLod(crust,(seat+p.xz+crustAt)*${(1/3072).toFixed(10)},0.).g:.25;
  sum+=2.*far*a/5.*m.y*(.45*exp(-up/42.)+2.4*hot*exp(-up/15.))*exp(-t/4200.);
 }
 if(sum<=0.)discard;frag=vec4(light*sum,0.);
}`;
// It is soft, so it is worked out in a picture of half the size.
export const fumeLay=`uniform sampler2D src;void main(){frag=vec4(textureLod(src,gl_FragCoord.xy*lens.yz,0.).rgb,0.);}`;

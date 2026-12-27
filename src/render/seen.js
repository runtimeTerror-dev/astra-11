// How far one sees through each pixel of the finished picture, for whatever is thin and drawn over it at full size. The depth is a smaller
// picture: its four neighbours are asked, each with its share, so that the edge of a wing before mist or fire has no steps.
// Smoke that hangs before it takes it away as well (vapourWay() of sky/vapour.js goes with the maps).
// Needs sampler2D depth and vec4 shake (jitter of the depth picture, one over the size of the target): shakeOf(e).
import {F} from './targets.js';
export const shakeOf=e=>[e.jitter?.[0]||0,e.jitter?.[1]||0,1/F.w,1/F.h];
export const seenShape=`
uniform sampler2D plumeWay;
vec4 stops,shares;float last_;vec2 hid_; // metres along the ray to what stands behind the four, their shares, the farthest of them; how much smoke hides and where its middle is
void seenAt(vec2 st,float l){ // l: length of sight(st)
 vec2 n=vec2(textureSize(depth,0)),p=(st+.5*shake.xy)*n-.5,f=fract(p);ivec2 c=ivec2(floor(p)),top=ivec2(n)-1;shares=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
 for(int i=0;i<4;i++)stops[i]=l*reachOf(texelFetch(depth,clamp(c+ivec2(i&1,i>>1),ivec2(0),top),0).r);last_=max(max(stops.x,stops.y),max(stops.z,stops.w));
 vec4 w=texelFetch(plumeWay,ivec2(clamp(st,0.,.99999)*vec2(textureSize(plumeWay,0))),0);hid_=w.a>.01?vec2(w.a,l*reachOf(w.r/w.a)):vec2(0.,1.);
}
float openAt(float t,float soft){return dot(shares,clamp((stops-t)/soft+.5,0.,1.))*(1.-.95*hid_.x*smoothstep(.15,1.2,t/hid_.y));} // how much of the pixel lets through what is t metres away, faded over soft metres
`;

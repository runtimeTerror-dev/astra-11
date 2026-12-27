// The glow round every lamp: what the haze between it and the lens takes out of its light. Each lamp has a pane as large as its glow can be
// seen, so what shines faintly or far away costs nothing. How thick the air is it knows from the same haze that lies over the land, and that
// haze takes the light away again: some hundred metres off a lamp has its glow, a few kilometres off it has none, there the smoke does it.
import {level} from '../base/detail.js';
import {add} from '../base/systems.js';
import {craft} from '../fly/state.js';
import {gl} from '../page/observatory.js';
import {give} from './draw.js';
import {LAMPS,lamps,lampShape} from './lamps.js';
import {iris} from './resolve.js';
import {seenShape,shakeOf} from './seen.js';
import {flightCommon,flightHead} from './shared.glsl.js';
import {F} from './targets.js';
import {airShape} from '../sky/air.glsl.js';
import {skyShade} from '../sky/trace.glsl.js';
import {vapourPick,vapourWay} from '../sky/vapour.js';

// more: how much stronger than haze this thin would be, for the eye expects it; least: what is fainter is not drawn; along: somebody else draws it
// this time, into a picture half as large that he lays over this one (craft/jets.js)
export const aura={more:4,least:.0016,along:false};
const vertex=flightHead+flightCommon+skyShade()+airShape+`
uniform vec4 lampAt[${LAMPS}],lampTo[${LAMPS}],lampTint[${LAMPS}],auraHow;uniform float lampsOn;
flat out int which;flat out float strong,ring;
void main(){
 which=gl_InstanceID;gl_Position=vec4(2.,2.,2.,1.);strong=ring=0.;if(float(which)>=lampsOn)return;
 float y=max(eye.y,0.),thick=min(-log(clamp(airTo(vec3(400.,0.,0.),y).a,.02,1.))/400.,.004);
 vec3 b=lampTo[which].xyz,m=lampAt[which].xyz+.5*b,t=lampTint[which].rgb*lampTint[which].w;float l=.5*length(b),far=length(m);
 strong=thick*.25*auraHow.x*auraHow.y*exp(-auraHow.x*thick*max(0.,far-l))*(1.-smoothstep(3000.,6000.,far-l));
 // Past a line of sight h metres off the light falls as 1/h.
 ring=min(lampAt[which].w,(t.r+t.g+t.b)*strong*pi/auraHow.w);if(ring<.7*lampTo[which].w)return;
 float R=ring+l;vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;
 if(far<R*1.1)gl_Position=vec4(c,0.,1.);
 else{vec3 z=m/far,x=normalize(cross(vec3(0.,1.,.001),z)),u=cross(z,x);gl_Position=viewProj*vec4(m+(x*c.x+u*c.y)*R/sqrt(1.-R*R/(far*far)),1.);gl_Position.z=0.;}
}`;
const fragment=flightHead+flightCommon+lampShape+`
flat in int which;flat in float strong,ring;uniform sampler2D depth;uniform vec4 shake,auraHow,plumePick;out vec4 frag;
`+seenShape+`
vec4 arc(vec4 x){vec4 a=abs(x),n=min(a,1./max(a,1.e-6)),r=n*(1.0024+n*n*(-.3012+.0842*n*n));return sign(x)*mix(r,1.5708-r,step(1.,a));} // atan, good to a hundredth
void main(){
 // The place of the lamp that lies nearest to the line of sight, and how the light along that line adds up.
 vec2 st=gl_FragCoord.xy*shake.zw;vec3 ray=sight(st);float l=length(ray);vec3 d=ray/l,P=lampAt[which].xyz,b=lampTo[which].xyz;float bb=dot(b,b),R=lampTo[which].w;
 if(bb>0.){float k=dot(d,b),n=bb-k*k;P+=b*clamp(n>1.e-3?(dot(d,P)*k-dot(P,b))/n:0.,0.,1.);}
 float c=dot(P,d),h2=max(dot(P,P)-c*c,0.),x=1.-h2/(ring*ring);if(x<=0.)discard;
 if(auraHow.z>.5){ivec2 n=textureSize(depth,0);stops=vec4(l*reachOf(texelFetch(depth,clamp(ivec2((st+.5*shake.xy)*vec2(n)),ivec2(0),n-1),0).r));shares=vec4(1.,0.,0.,0.);}else seenAt(st,l);
 float H=sqrt(h2+R*R+.04),L=(dot(shares,arc((stops-c)/H))+arc(vec4(c/H)).x)/H;
 // Dense smoke has written its depth in blocks. A glow that ends in it would show them.
 vec4 w=textureLod(plumeWay,(st*vec2(textureSize(depth,0))+1.-plumePick.xy)*.5/vec2(textureSize(plumeWay,0)),0.);
 if(w.a>.004)L*=1.-smoothstep(.0,.40,w.a)*smoothstep(.01,.15,H/max(l*reachOf(w.r/w.a)-c,.01));
 frag=vec4(min(lampTint[which].rgb*(lampTint[which].w*max(L,0.)*x*x*strong),vec3(4.)),0.);
}`;
// into a picture w wide and h high that is open now. half: each point of it stands for one depth
export function drawAura(e,w,h,half){
 // The white lamps of Double Boost would fill the picture with rings whose rims nobody sees.
 const least=aura.least*(1+1.8*craft.over);
 gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.ONE,gl.ONE,gl.ZERO,gl.ONE);gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.bindVertexArray(null);const s=shakeOf(e);
 give(F.P.lampAura,{depth:F.depth,...vapourWay(),...F.skyMaps},{...e.shared,...vapourPick(),auraHow:[aura.more,iris.gain,half?1:0,least],shake:[s[0],s[1],1/w,1/h]});gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,lamps.n);
 gl.disable(gl.BLEND);gl.depthMask(true);
}
export const auraWanted=c=>lamps.n>0&&c.eye[1]<26000&&level('jets')>0;
add({name:'aura',order:-6,jobs:()=>({lampAura:{vertex,fragment}}),after(c,e){if(!aura.along&&auraWanted(c))drawAura(e,F.w,F.h,false)}});

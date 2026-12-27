// The programs of the pressed air in blows.js: how it bends what is behind it, and the breath of mist in it. Only text here, so that
// tools/test/jets/lab.html takes it as it is.
import {bendHead} from '../render/bend.glsl.js';
import {flightCommon,flightHead} from '../render/shared.glsl.js';

export const BLOWS=5;
const vertex=flightHead+flightCommon+`
uniform vec4 blowAt[${BLOWS}],blowHow[${BLOWS}]; // middle from the eye, radius of the front; force, thickness, how far it has faded, how damp the air is
flat out vec4 it,how;flat out float skin; // how much of its skin is seen: where it runs over the lens itself there is nothing to see
void main(){
 it=blowAt[gl_InstanceID];how=blowHow[gl_InstanceID];vec2 c=vec2(float(gl_VertexID&1),float(gl_VertexID>>1))*2.-1.;float far=length(it.xyz),R=it.w+2.5*how.y;skin=smoothstep(1.,1.7,(far-how.y)/max(it.w,.1));
 // A pane before the ball, or the whole picture when the lens is near its skin.
 if(far<R*1.3){gl_Position=vec4(c,0.,1.);return;}
 vec3 z=it.xyz/far,x=normalize(cross(vec3(0.,1.,.001),z)),y=cross(z,x);float w=R/sqrt(1.-R*R/(far*far));gl_Position=viewProj*vec4(it.xyz+(x*c.x+y*c.y)*w,1.);gl_Position.z=0.;
}`;
const shell=`
flat in vec4 it,how;flat in float skin;out vec4 frag;
uniform vec4 shake;
`+bendHead+`
void main(){
 vec3 d=normalize(sight(gl_FragCoord.xy*shake.zw+.5*shake.xy));float t=dot(it.xyz,d);
 vec3 o=d*t-it.xyz;float b=length(o),w=how.y*.55,x=(b-it.w)/w;
`;
const bendShape=shell.replace('uniform vec4 shake;','uniform vec4 shake;uniform float thump;')+`
 // Its skin, seen along it, and the line where it runs over the ground.
 float fade=how.x*(1.-how.z),pushed=-x*exp(-x*x)*skin*smoothstep(0.,2.,t)*bendsBefore(t,how.y);
 vec3 ray=sight(gl_FragCoord.xy*shake.zw);float end=reachOf(texelFetch(depth,min(ivec2(gl_FragCoord.xy)*2,textureSize(depth,0)-1),0).r);vec3 land=ray*end-it.xyz;float y=(length(land)-it.w)/w;
 vec2 way=vec2(dot(o,aim[0]),dot(o,aim[1]))/max(b,.01),over_=vec2(dot(land,aim[0]),dot(land,aim[1]));over_/=max(length(over_),.01);
 // Where the wall runs over the lens itself all of the picture is pressed together for the blink of an eye.
 float past=(length(it.xyz)-it.w)/(1.+how.y);vec2 mid=(gl_FragCoord.xy*shake.zw-.5)*vec2(shake.w/shake.z,1.);
 frag=vec4((way*pushed+over_*(end<400.?-y*exp(-y*y):0.)*.6)*fade*.42/max(t,3.)/lens.x*lens.z+mid*fade*thump*exp(-past*past),0.,0.);
}`;
const mistShape=shell+`
 float a=how.x*(1.-how.z)*(1.-how.z)*how.w*skin*smoothstep(0.,2.,t)*exp(-2.*x*x)*bendsAt(t,how.y);if(a<.02)discard;
 // It is drawn out of the air it runs through, in rags, and sharp only where it runs into fresh air.
 vec3 c=o/max(b,.01);vec4 m=textureLod(curls,c*(.55+.02*it.w)+it.w*.013,0.),e=textureLod(curls,c*(1.7+.05*it.w)+.4,0.);
 a*=.11*smoothstep(.62,1.12,m.r*.62+e.r*.5)*(x>0.?exp(-3.*x*x):1.);if(a<.002)discard;frag=vec4(tone*a,a);
}`;
export const blowJobs=()=>({jetBlow:{vertex,fragment:flightHead+flightCommon+bendShape},
 jetMist:{vertex,fragment:flightHead+flightCommon+'uniform highp sampler3D curls;\n'+mistShape.replace('uniform vec4 shake;','uniform vec4 shake;uniform vec3 tone;').replace('void main(){','float bendsAt(float far,float thick){float z=textureLod(depth,gl_FragCoord.xy*shake.zw+.5*shake.xy,0.).r;return clamp((reachOf(z)-far)/max(thick,.01)+.5,0.,1.);}\nvoid main(){')}});

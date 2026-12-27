// Points of light, all placed relative to the camera: the lamps on arches and canyon walls. Below them the ash that hangs in the air and the
// rings of a course. All else that flies are grains (render/grains.js).
import {craftCommon} from './skin.glsl.js';

export const spriteVertex=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
layout(location=0) in vec2 corner;
layout(location=1) in vec4 site; // position from the eye, radius
layout(location=2) in vec3 tint;
uniform vec3 camX,camY;
out vec2 at;flat out vec3 colour;
`+craftCommon+`
void main(){
 vec3 p=site.xyz;float thin=airTo((dot(p,p)<9.e4?p:bent(p)),p.y+eye.y).a;
 if(mirror>.5)p.y=-p.y-2.*eye.y;
 vec3 rel=(dot(p,p)<9.e4?p:bent(p));
 // Never thinner than a pixel: what would be lost in width is taken from the light.
 float w=max(site.w,length(rel)*lens.x*.75),keep=min(1.,site.w/w);
 at=corner;colour=tint*thin*keep*keep;
 rel+=camX*corner.x*w+camY*corner.y*w;gl_Position=onScreen(rel);
}`;
export const spriteFragment=`#version 300 es
precision highp float;
in vec2 at;flat in vec3 colour;out vec4 frag;
void main(){
 float r=length(at);if(r>1.)discard;
 float a=(.9*exp(-r*r*90.)+.20*exp(-r*7.)+.22*exp(-abs(at.y)*60.)*exp(-abs(at.x)*4.5))*(1.-smoothstep(.8,1.,r));
 frag=vec4(min(colour*a,vec3(60.)),0.);
}`;
// Ash that hangs in the air. It has no state: each fleck wraps around the camera.
export const moteVertex=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
layout(location=0) in vec2 corner;
layout(location=1) in vec4 seed;
uniform vec3 drift;uniform vec4 motes,craftAir; // box, streak seconds, strength, width
out vec2 at;out vec3 tone;
`+craftCommon+`
void main(){
 // The box divides the span over which the eye position folds, so the fold never shows.
 float box=motes.x*mix(.35,1.,seed.w);box=8192./ceil(8192./box);
 vec3 fall=vec3(.9,-.35,.4)*eye.w*mix(.6,2.2,seed.w);fall.xz+=vec2(sin(eye.w*.9+seed.x*40.),cos(eye.w*.7+seed.y*40.))*.5;
 vec3 p=mod(seed.xyz*box-eye.xyz+fall,box)-.5*box,s=drift*motes.y;float d=length(p);
 vec3 dir=p/max(d,.01),f=s-dir*dot(s,dir);float l=length(f);
 vec3 y=l>1.e-4?f/l:normalize(cross(dir,vec3(1.,0.,.1))),x=cross(y,dir);
 float own=motes.w*mix(.35,1.5,seed.y*seed.y),w=max(own,d*lens.x*.8);
 float a=motes.z*(1.-smoothstep(.3*box,.5*box,d))*smoothstep(1.2,5.,d)*min(1.,own/(d*lens.x*.8))*(w*2.2/(w*2.2+l));
 if(eye.y+p.y<.2)a=0.;
 // Flakes turn over as they fall; toward the light they shine through.
 float flash=.45+.55*pow(abs(sin(eye.w*mix(1.5,7.,seed.x)+seed.z*50.)),3.)*2.;
 float sun=lens.w>.5?1.:craftAir.x>0.||craftAir.y>0.?craftAir.x:1.;
 tone=(lampLight()*sun*(.16+1.7*pow(sat(dot(dir,sunDir)),6.))*flash+vec3(.05,.09,.15))*a;
 at=corner;p+=x*corner.x*w+y*corner.y*(w+.5*l);
 gl_Position=a<.0005?vec4(2.,2.,2.,1.):onScreen(p);
}`;
export const moteFragment=`#version 300 es
precision highp float;
in vec2 at;in vec3 tone;out vec4 frag;
void main(){frag=vec4(min(tone*exp(-dot(at,at)*2.6),vec3(20.)),0.);}`;
export const ringVertex=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
layout(location=0) in vec3 at; // angle, across, depth
uniform vec4 gate;uniform vec3 gateX,gateY,gateZ; // centre from the eye, radius; axes
out vec3 q;out vec3 rel;out float alt;
`+craftCommon+`
void main(){
 // The band keeps a pixel or two of width far away.
 float far=length(gate.xyz),grow=max(1.,far*lens.x*2.4/(.055*gate.w)),r=gate.w*(1.+at.y*grow);
 vec3 p=gate.xyz+(gateX*cos(at.x)+gateY*sin(at.x))*r+gateZ*at.z*grow*gate.w;
 alt=p.y+eye.y;if(mirror>.5)p.y=-p.y-2.*eye.y;
 q=at;rel=bent(p);gl_Position=onScreen(rel);
}`;
export const ringFragment=`#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
in vec3 q,rel;in float alt;uniform vec4 look; // colour, age since passed
out vec4 frag;
uniform sampler2D solid;
`+craftCommon+`
void main(){
 if(mirror>.5&&(alt<0.||texelFetch(solid,ivec2(gl_FragCoord.xy),0).a>.5))discard; // a ring's reflection only shows in water
 float t=q.x/6.2831853,x=max(abs(q.y)/.055,abs(q.z)/.05),px=max(fwidth(x),.001);
 // Two bright edges, a graduated band between them, and light running round.
 float edge=smoothstep(px*1.2+.05,0.,abs(x-.93)),band=(1.-smoothstep(.96,1.,x));
 float cell=fract(t*96.),tick=smoothstep(.10,.16,cell)*(1.-smoothstep(.56,.62,cell)),major=step(.875,fract(t*12.+.0625+.875));
 float gap=smoothstep(.02,.03,abs(fract(t*4.)-.5));
 float run=pow(fract(-t*2.+eye.w*.42),7.)+.55*pow(fract(t*3.+eye.w*.23),12.);
 float glow=edge*(.75+2.6*run)+band*(.10+tick*(.18+.45*major)*(.6+1.6*run));
 frag=vec4(min(look.rgb*glow*gap*look.a*airTo(rel,alt).a,vec3(24.)),0.);
}`;

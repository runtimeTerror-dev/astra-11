// The glow and the film, last of all. The page's own last pass reads some forty places for every pixel of the window, and most of them lie in
// pictures of an eighth of its size and less: the streak a lens draws through a bright light, and the arms of its star. Those are worked out here
// for every fourth pixel each way, and what is one number for the whole picture once at its corners. The rest is the page's own text, word for word.
import {add} from '../base/systems.js';
import {blur,final,full,gl,list,pass,s,surface} from '../page/observatory.js';
import {drop} from './draw.js';
import {pageJob} from './programs.js';
import {F} from './targets.js';

const moved=x=>{throw Error('The last pass of the page has changed at: '+x)};
// A text in three, around what stands between two marks. The first mark is there once.
function part(t,from,to){
 const a=t.indexOf(from),b=t.indexOf(to,a);if(a<0||b<0||t.indexOf(from,a+1)>=0)moved(from);
 return [t.slice(0,a),t.slice(a,b),t.slice(b)];
}
export function presentJobs(){
 let t=gl.getAttachedShaders(final).map(x=>gl.getShaderSource(x).split('out vec4 frag;\n')[1]).find(Boolean),a,streak,field,arms,c;
 [a,streak,c]=part(t,' // Horizontal diffusion of intense highlights',' veil+=streak*.44;');t=a+' vec2 half_=vec2(.5/float(textureSize(glare,0).x),.5);half_.y-=half_.x;\n vec3 streak=textureLod(glare,vec2(clamp(.5*uv.x,half_.x,half_.y),uv.y),0.).rgb;\n'+c;
 [a,field,c]=part(t,' vec3 surround=texture(b7',' float metering=');t=a+c;
 [a,arms,c]=part(t,' vec2 ray=vec2(',' vec3 aureole=');t=a+' vec3 hotWing=textureLod(glare,vec2(.5+clamp(.5*uv.x,half_.x,half_.y),uv.y),0.).rgb;\n'+c;
 t='flat in float field;uniform sampler2D glare;'+t;
 const size=' vec2 texel=1./vec2(textureSize(src,0));\n';if(!streak.includes(size))moved(size);if(!field.includes(' float field='))moved('float field');
 const sharp=x=>x.replace(/texture\((b\d),([^()]*)\)/g,'textureLod($1,$2,0.)');
 return {present:{vertex:'#version 300 es\nprecision highp float;uniform sampler2D b7;out vec2 uv;flat out float field;\nvoid main(){\n const vec3 luma=vec3(.27,.62,.11);uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(uv*2.-1.,0.,1.);\n'+field.replace(' float field=',' field=')+'}',fragment:pageJob(t).fragment},
  // Two pictures side by side, the streak and the arms.
  presentGlare:pageJob('uniform sampler2D b2,b3,b4,b5;uniform vec2 glass;\nvoid main(){\n vec2 texel=1./glass,st=uv,uv=vec2(fract(2.*st.x),st.y);\n if(st.x>.5){\n'+sharp(arms)+' frag=vec4(hotWing,1.);\n }else{\n'+sharp(streak.replace(size,''))+' frag=vec4(streak,1.);\n }\n}')};
}
let glare=null;
add({name:'present',order:0,jobs:presentJobs,
 size(w,h){w=2*Math.max(1,w>>2);h=Math.max(1,h>>2);if(glare?.w===w&&glare.h===h)return;drop(glare);glare=surface(w,h)},
 free(){drop(glare);glare=null}});
export function present(fade=1){
 const inputs={src:full};
 for(let i=1;i<9;i++){const prev=list[i-1];pass(blur,list[i],{src:prev},{delta:[.87/prev.w,.87/prev.h]});inputs['b'+(i-1)]=list[i]}
 const vars={sensor:[s.sensor],params:[s.glow,s.light,s.tone,fade]};
 if(!glare)return pass(final,null,inputs,vars);
 pass(F.P.presentGlare,glare,inputs,{glass:[full.w,full.h]});pass(F.P.present,null,{...inputs,glare},vars);
}

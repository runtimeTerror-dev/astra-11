// The weather over the sea as the card holds it: five windows round the eye, one of them made anew in every frame. gl and the program come
// from outside. sea/weather.glsl.js says what is in the pictures.
import {SEA,STORMWIND,WINDTO,seaTable} from './spectrum.js';

export const WINDOWS=[1536,6144,24576,98304,393216],SIDE=128; // metres to a side, and cells
const AXIS=.33; // the lie of streaks and gusts, the same line the wind runs along
// Maps of wind and current, laid over the chart at sizes that never line up.
// Period along and across, heading of the first axis, drift in metres a second.
export const SEAMAPS=[
 ['PAWS',6100,3300,AXIS+.1,3.1],['FLAW',1430,640,AXIS-.16,4.3],['ROWS',11300,1170,AXIS-.03,1.1],
 ['TURN',37900,29300,.7,.25],['EDDY',8300,7100,2.1,.35],['BROAD',131000,97000,1.2,0],
 ['LACE',61,53,AXIS+.6,.3],['TAIL',230,38,AXIS,.5],['SUDS',17,14,AXIS-.9,.5],['SETS',930,810,1.9,0],['BED',23,19,.4,0],['DRIFT',43,19,AXIS+1.2,0],['PULL',2310,1870,.5,0],['HAUL',11900,9700,1.9,0],['FIRN',9.7,3.1,AXIS+.9,0],['SNOWS',470,290,AXIS+.06,0]
];
const turns=x=>x-Math.floor(x);
// Where the maps lie at a place, worked out in doubles.
export function laidAt(X,Z,t,M=new Float32Array(4*SEAMAPS.length),P=new Float32Array(2*SEAMAPS.length)){
 SEAMAPS.forEach(([,u,v,a,go],i)=>{const s=Math.sin(a),c=Math.cos(a),x=X-Math.sin(WINDTO)*go*t,z=Z-Math.cos(WINDTO)*go*t;M[4*i]=s/u;M[4*i+1]=c/v;M[4*i+2]=c/u;M[4*i+3]=-s/v;P[2*i]=turns((s*x+c*z)/u+.37*i);P[2*i+1]=turns((c*x-s*z)/v+.61*i)});
 return {laidM:M,laidP:P};
}
// The two cyclones of sky/clouds.glsl.js on the chart: the middle at rest, how wide, the wind at its worst. The sky repeats after 800 km.
export const STORMS=[[-88120,-141600,32800,26],[79080,-238400,26400,20]],REPEAT=800000;
export function stormsAt(eye,gale=[0,0],out=new Float32Array(8)){
 STORMS.forEach(([x,z,r,v],i)=>{const near=d=>d-REPEAT*Math.round(d/REPEAT);out[4*i]=near(x-gale[0]*REPEAT-eye[0]);out[4*i+1]=near(z+gale[1]*REPEAT-eye[2]);out[4*i+2]=r;out[4*i+3]=v});return out;
}
// How much of the storm's own sea there is at the eye: long waves reach farther than the wind that made them.
export function stormIn(s){
 let v=0;for(const i of [0,4]){const x=Math.max(1,Math.hypot(s[i],s[i+1])/s[i+2]*2.38*.8);v=Math.max(v,s[i+3]*(x*Math.exp(1-x))**.75)}
 const t=Math.min(1,Math.max(0,(v-6)/(STORMWIND-6)));return t*t*(3-2*t);
}
export function newWeather(gl,p,at){
 const n=WINDOWS.length,dim=gl.TEXTURE_2D_ARRAY,tex=gl.createTexture(),table=seaTable(SEA),shares=new Float32Array(table.length),windows=new Float32Array(4*n),lies=WINDOWS.map(()=>null),order=[0,1,0,2,0,3,0,4],worst=[1,1];let turn=0,more=[1,1,1,1],full=[1,1];
 gl.activeTexture(gl.TEXTURE0);gl.bindTexture(dim,tex);gl.texStorage3D(dim,1,gl.RGBA16F,SIDE,SIDE,2*n);
 for(const [a,b] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(dim,a,b);
 const to=WINDOWS.map((_,i)=>{const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);for(const k of [0,1])gl.framebufferTextureLayer(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0+k,tex,0,2*i+k);gl.drawBuffers([gl.COLOR_ATTACHMENT0,gl.COLOR_ATTACHMENT1]);return f});
 // give(p,middle): sets everything else the program wants, for windows that lie round the eye.
 const make=(i,eye,give)=>{for(let k=0;k<table.length;k++)shares[k]=table[k]/more[k&3];worst[0]=full[0]/more[0];worst[1]=full[1]/more[1];
  const W=WINDOWS[i],c=W/SIDE,x=Math.round(eye[0]/c)*c,z=Math.round(eye[2]/c)*c;gl.useProgram(p);give(p);
  gl.uniform4f(at(p,'middle'),x-eye[0],z-eye[2],W,0);gl.uniform4fv(at(p,'table'),shares);gl.uniform2fv(at(p,'worst'),worst);gl.uniform4f(at(p,'lens'),0,1/SIDE,1/SIDE,0);
  gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.bindFramebuffer(gl.FRAMEBUFFER,to[i]);gl.viewport(0,0,SIDE,SIDE);gl.drawArrays(gl.TRIANGLES,0,3);lies[i]=[x,z];
 };
 return {
  maps:{weathers:{tex,dim}},
  // One window, or all of them after a jump. has.more: how much higher each square is rolled than in a common sea, has.full: in the worst.
  blow(eye,give,has){
   more=has.more;full=has.full;
   const jumped=lies.some((o,i)=>!o||Math.max(Math.abs(o[0]-eye[0]),Math.abs(o[1]-eye[2]))>.06*WINDOWS[i]);
   if(jumped)for(let i=0;i<n;i++)make(i,eye,give);else make(order[turn=(turn+1)%order.length],eye,give);
  },
  vars(eye){lies.forEach((o,i)=>{if(o){windows[4*i]=o[0]-eye[0];windows[4*i+1]=o[1]-eye[2];windows[4*i+2]=1/WINDOWS[i]}});return windows},
  free(){for(const f of to)gl.deleteFramebuffer(f);gl.deleteTexture(tex)},
 };
}

// Lenses: where the eye is, which way it looks, and the matrix of it, with the bend of light the still views use.
import {NOX_Z,RP} from '../base/planet.js';
import {holeF,holeR,holeU} from '../sky/turn.js';

// A lens is a rotation, two tangents and a shift. The shift moves the horizon
// the way the still views do, so a flight can begin inside one of them.
export const newLens=()=>({eye:[0,55,NOX_Z],R:[1,0,0],U:[0,1,0],F:[0,0,1],tx:1,ty:.56,sx:0,sy:0,vp:new Float32Array(16),still:new Float32Array(16),aim:new Float32Array(9),holeF:[...holeF],holeR:[...holeR],holeU:[...holeU]});
export function aimLens(c,jx=0,jy=0){
 const put=(m,sx,sy)=>{for(let i=0;i<3;i++){m[4*i]=c.R[i]/c.tx+sx*c.F[i];m[4*i+1]=c.U[i]/c.ty+sy*c.F[i];m[4*i+2]=0;m[4*i+3]=c.F[i]}m[12]=m[13]=m[15]=0;m[14]=1};
 put(c.vp,c.sx+jx,c.sy+jy);put(c.still,c.sx,c.sy);
 for(let i=0;i<3;i++){c.aim[i]=c.R[i]*c.tx;c.aim[3+i]=c.U[i]*c.ty;c.aim[6+i]=c.F[i]-c.R[i]*c.tx*(c.sx+jx)-c.U[i]*c.ty*(c.sy+jy)}
 return c;
}
// Into o, for whoever asks thousands of times in a picture.
export const bentJs=(x,y,z,alt,o=[0,0,0])=>{const r=Math.sqrt(x*x+z*z),a=r/RP,h=y+alt,s=Math.sin(a/2),k=r>1?(RP+h)*Math.sin(a)/r:1+h/RP;o[0]=x*k;o[1]=y-2*(RP+h)*s*s;o[2]=z*k;return o};

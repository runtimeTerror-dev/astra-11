// Numbers and vectors.
import {clamp,PI} from '../page/observatory.js';

export const mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
export const dot3=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],len3=a=>Math.hypot(a[0],a[1],a[2]);
export const cross3=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const unit=a=>{const l=len3(a)||1;return [a[0]/l,a[1]/l,a[2]/l]};
export const along=(a,d,t)=>[a[0]+d[0]*t,a[1]+d[1]*t,a[2]+d[2]*t];
export const wrap=(x,n)=>x-n*Math.floor(x/n);
export const put3=(out,v)=>{out[0]=v[0];out[1]=v[1];out[2]=v[2]};
export const mul3=(a,b)=>{const o=[];for(let c=0;c<3;c++)for(let r=0;r<3;r++)o.push(a[r]*b[3*c]+a[3+r]*b[3*c+1]+a[6+r]*b[3*c+2]);return o};
export const inv3=m=>{const [a,b,c,d,e,f,g,h,i]=m,A=e*i-f*h,B=c*h-b*i,C=b*f-c*e,k=1/(a*A+d*B+g*C);return [A,B,C,f*g-d*i,a*i-c*g,c*d-a*f,d*h-e*g,b*g-a*h,a*e-b*d].map(x=>x*k)};
export const det3=m=>m[0]*(m[4]*m[8]-m[5]*m[7])-m[3]*(m[1]*m[8]-m[2]*m[7])+m[6]*(m[1]*m[5]-m[2]*m[4]);
export const skyWrap=a=>((a+540)%360+360)%360-180;
// A 4 by 4 projection of directions after a 3 by 3 aim, as clip x, y and w.
export function mul3x(m,a){const o=new Float32Array(9);for(let c=0;c<3;c++)[0,1,3].forEach((r,i)=>{o[3*c+i]=m[r]*a[3*c]+m[4+r]*a[3*c+1]+m[8+r]*a[3*c+2]});return o}
export const wrapPi=a=>a-2*PI*Math.floor((a+PI)/(2*PI));
export const ease=(rate,dt)=>1-Math.exp(-rate*dt);
export function axes(yaw,pitch,roll){
 const cy=Math.cos(yaw),sy=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll);
 const f=[sy*cp,sp,cy*cp],r=[cy,0,-sy],u=[-sy*sp,cp,-cy*sp];
 return [[r[0]*cr-u[0]*sr,r[1]*cr-u[1]*sr,r[2]*cr-u[2]*sr],[u[0]*cr+r[0]*sr,u[1]*cr+r[1]*sr,u[2]*cr+r[2]*sr],f];
}

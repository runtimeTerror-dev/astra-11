// Where things are: the planet, the hole over it, and the places that shapes are built around.
//
// Flight. One planet, from the valley floor to orbit.
//
// World space is metric and left handed: x east, y up, z north. Physics and
// terrain live on a flat chart that has no edge. Drawing wraps the chart over
// a sphere of radius RP around the camera. Positions stay in doubles here and
// everything the GPU sees is relative to the camera, so nothing trembles far
// from home.
import {cross3,dot3,unit} from './maths.js';
import {rad} from '../page/observatory.js';

export const RP=400000,HOME=[.6343,.972],NOX_Z=-5600;

// The hole hangs due north at home, seven kilometres of ground to one degree.
// Its hot, approaching limb is the key light. The planet is as far from it as
// the distant planet of the still views, and as large.
export const HOLE=.318;                        // critical radius from home, as a tangent
export const UNIT=RP/.067,RANGE=UNIT/HOLE;     // metres in one critical radius, and to the hole
export const SLANT=-26*rad;                    // how the disk leans over the valley
export const FACE=[0,Math.sin(16.2*rad),Math.cos(16.2*rad)],HOLEAT=[0,FACE[1]*RANGE+RP,FACE[2]*RANGE];
export const ASIDE=[Math.cos(SLANT),Math.sin(SLANT)*FACE[2],-Math.sin(SLANT)*FACE[1]];
export const POLE=(()=>{const p=5.2*rad,Y=cross3(FACE,ASIDE);return [0,1,2].map(i=>Math.cos(p)*Y[i]-Math.sin(p)*FACE[i])})();
export const FRONT=unit([0,1,2].map(i=>-FACE[i]+dot3(FACE,POLE)*POLE[i]));
export const NOXAT=[ASIDE,FRONT,POLE].map(v=>-dot3(HOLEAT,v)/UNIT); // where the planet stands, in the axes of the disk and critical radii
// Vectors from the axes of home to those of a place on the chart, and back.
function rolled(v,x,z,sign){
 const l=Math.hypot(x,z),a=l/RP,c=Math.cos(a),k=Math.sin(a)*sign,ux=l>1e-6?x/l:0,uz=l>1e-6?z/l:0,h=v[0]*ux+v[2]*uz,o=c*h-k*v[1]-h;
 return [v[0]+o*ux,c*v[1]+k*h,v[2]+o*uz];
}
export const fromHome=(v,x,z)=>rolled(v,x,z,1),toHome=(v,x,z)=>rolled(v,x,z,-1);
export const VOLCANO=[-26500,-1200],VENTS=64,NEARBY=26; // volcanoes in all, and at most around one window
export const NOX_EYE='0.,-5600.',NOX_S=260,NOX_UP=.212; // where its eye stands, what it calls one, and how high it is in that
export const WEST=66; // so many points lie to the west
export const LAST=[240000,22000],COASTTOP=1500; // and no summit there is higher than this

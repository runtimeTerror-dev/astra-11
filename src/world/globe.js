// The planet as a whole, for the frame that is drawn next. Its shaders are in world/globe.glsl.js.
import {mix,smooth,unit} from '../base/maths.js';
import {fromHome,HOLE,HOLEAT,RP,UNIT} from '../base/planet.js';
import {rad,s} from '../page/observatory.js';
import {diskAxes} from '../fly/places.js';
import {view} from '../fly/state.js';
import {hole,holeR,holeU,sunDir} from '../sky/turn.js';
import {MESHTOP} from './globe.glsl.js';

// For this frame: where the hole stands as seen from the planet, how the outer
// views' planet is turned, and how much of each picture to use.
export const globe={sun:[0,0,1],vars:{}};
export function globeVars(c){
 const [x,y,z]=c.eye,to=fromHome(HOLEAT,x,z),[X,Y,F]=diskAxes();
 // The light falls on the planet from its own side, wherever the camera is.
 const hot=[0,1,2].map(i=>to[i]+UNIT*(.225/HOLE*holeR[i]-.052/HOLE*holeU[i])),near=unit(hot),k=smooth(1e5,1.2e6,y);
 globe.sun=k<=0?[...sunDir]:unit([0,1,2].map(i=>mix(sunDir[i],near[i],k)));
 const p=hole.pitch*rad,w=hole.yaw*rad-s.time*.025,cp=Math.cos(p),sp=Math.sin(p),cw=Math.cos(w),sw=Math.sin(w);
 // The raytracer's own two turns, applied to the axes of the view.
 const V=[0,1,2].map(i=>-F[i]),y1=[0,1,2].map(i=>cp*Y[i]+sp*V[i]),z1=[0,1,2].map(i=>cp*V[i]-sp*Y[i]),x2=[0,1,2].map(i=>cw*X[i]+sw*z1[i]),z2=[0,1,2].map(i=>cw*z1[i]-sw*X[i]);
 // The small planet comes in once ours is small in the picture. That must not hang
 // on the lens alone, or a wide one would bring it down to the ground.
 const wide=Math.log2((RP+y)*2*c.ty/RP),outer=smooth(Math.log2(1/.30),Math.log2(1/.16),wide)*smooth(5e5,9e5,y);
 return globe.vars={sunDir:globe.sun,globeAt:[...unit(to),outer*Math.max(smooth(3e6,9e6,y),view.frame?smooth(0,1,view.hold):0)],globeBy:[1-smooth(12000,MESHTOP-4000,y),hole.planet[2],s.time,hole.far],globeTurn:new Float32Array([x2[0],y1[0],z2[0],x2[1],y1[1],z2[1],x2[2],y1[2],z2[2]])};
}

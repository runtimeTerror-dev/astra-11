// The craft, the controls and the view, for everybody who asks. Takes next to nothing itself, so any module may need it while it loads.
import {NOX_Z} from '../base/planet.js';

export const STEP=1/120,START=[0,3.2,-5330];
export const craft={};
export const input={keys:new Set(),mx:0,my:0,hand:0,left:false,right:false};
export const lost=[];// impacts and other events since the last frame, for effects
export const STEERED=[[craft,'yaw','pitch'],[craft,'aimYaw','aimPitch']];
export const view={behind:0,yaw:0,pitch:0,roll:0,back:0,drop:0,seat:0,seated:false,fov:62,shake:0,p:[0,55,NOX_Z],axes:[[1,0,0],[0,1,0],[0,0,1]],lift:0,near:1,sweep:0,dist:15.5,height:3.4,kick:0,shift:0,frame:null,hold:0,held:0,holdTo:0,swing:0,idle:0,gaze:0,deep:0,closer:1,side:0,tilt:0,open:1,from:61};
STEERED.push([view,'yaw','pitch']);

// How far the jump is, for the picture. render/jump.js drives it, the sky and the resolve ask.
// stage: 0 none, 1 gathering, 2 through the ring, 3 the ring that leads out. bends: the sky is bent. size: of the first ring, 0 to 1. rim: tan of
// half the angle it takes up. squeeze: of the sky in the other room. flown: metres in it. drawn: how far stars are lines. pulse: light of the drop.
export const jump={stage:0,bends:false,t:0,size:0,rim:0,squeeze:1,flown:0,fast:0,drawn:0,pull:0,pulse:0,strong:1,near:false,next:false,up:[0,1,0],now:null,was:null};
// What the pass that draws the sky has to know: the ring now and one picture ago.
const none={jumpWay:[0,0,1,0],jumpRing:[0,1,1,0],jumpWayWas:[0,0,1],jumpRingWas:[0,1,1]};
export function jumpVars(){
 const n=jump.now,w=jump.was||n;if(!jump.bends||!n)return none;return {jumpWay:n.way,jumpRing:n.ring,jumpWayWas:w.way.slice(0,3),jumpRingWas:w.ring.slice(0,3)};
}

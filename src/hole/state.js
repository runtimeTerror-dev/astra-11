// How the craft stands near the hole. Read by everybody, written by hole/abyss.js.
export const abyss={
 on:false,free:false,gone:false, // the hole's own ground, engines off, through the horizon
 S:null,         // place, momentum and far time, in the units of hole/kerr.js
 sight:0,        // how far the sky is seen from where the craft really is. 0: as from infinitely far. The gas acts as far as it is seen, see drawnFrom in hole/eye.js
 waits:false,    // it stays small until the sky from close up is there. Written by hole/close.js
 R:.56,unit:7,   // the page's time scale, and seconds of the craft's own time in one unit
 slow:1,         // seconds of own time in one second of the player's. Below 1 in slow motion
 pace:1,         // far time per own time
 own:0,far:0,    // seconds on the craft's clock and on that of the far observer since it came here
 r:9,h:0,phi:0,  // radius, sine of the latitude over the disk, azimuth on the map
 fall:0,         // radial speed, units per unit of own time. Negative goes in
 beta:0,         // speed against those who rest on the map, as a part of light's
 hold:0,         // force it takes to stand still over the force there is without boost
 fell:0,         // speed along the nose that the fall gave while the drives are on
 goal:null,rate:1,most:0, // the motion that the drives work towards, how fast, and with how much force at most. null: they are at rest
 asks:{go:0,more:1,open:0}, // the speed along the nose that is asked for here, and how it goes on elsewhere: askedAt() in hole/abyss.js
 used:0,push:[0,0,0], // how hard the drives work, and which way they push, in the axes of the craft
 fate:{},        // where a fall without engines leads
 wind:{v:[0,0,0],speed:0,G:1,along:0}, // the gas as it meets the craft, in its axes. along: 1 with the gas, -1 against it
 gas:{rho:0,within:false,heat:0,glow:[0,0,0],rough:0,ahead:null}, // what is there. within: so much of it that one stands in it and sees it. ahead: density on the way to come
 load:{ram:0,burn:0,field:0}, // pressure, heating and magnetism of the wind on the craft
 tide:[[0,0,0],[0,0,0],[0,0,0]],pull:0,squeeze:0, // per second squared in the axes of the craft, and from end to end in g
 axes:[[1,0,0],[0,1,0],[0,0,1]], // right, up and nose, in the axes of the disk
 frame:null,eye:null,            // four axes of the craft, and place and motion of the lens
 // What damage leaves of it. Written by the damage model.
 power:1,grip:1,twist:[0,0,0],
};
export let gasHere=null; // set by the renderer: ()=>({rho,heat,glow,rough,ahead}) from the picture, or null
// Written from outside.
export const setGasHere=v=>gasHere=v;

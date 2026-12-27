// What is hurt, and how it shakes. Read by everybody, written by craft/hurt.js.
export const hurt={
 parts:[],     // {on, heat, burn, loose, bend:[x,y,z], body}: still on, kelvin, coating lost 0 to 1, slack in its seat 0 to 1, turned about its seat in radians, number of the wreck it flies in or -1
 bodies:[],    // wrecks: {parts:[numbers], p, v, q:[x,y,z,w], w, age, heat, mid, mass, area, fade, strain}: p is where its own middle is, metres from the craft along the axes of the disk, mid the same point in the craft's axes when it broke off
 strain:[1,0,0,0,1,0,0,0,1], // how the tides have drawn the craft out, in its own axes
 shield:1,skin:1,frame:1,electric:1,engines:[1,1,1,1],cabin:1, // 1 whole, 0 gone. Engines: upper left, upper right, lower left, lower right
 volts:1,      // the current at this moment, dips when something arcs or an engine coughs
 whole:1,      // the least of what keeps it flying
 lost:0,       // how many pieces are gone
 dead:false,   // nothing left that flies
};
// The mouths of the four engines in the craft's axes, right, up and nose, and their radius when wide open: upper left, upper
// right, lower left, lower right. For ears, instruments and damage. Where they are in the world is in fly/drive.js.
export const mouths={at:[[-1.95,.72,-3.45],[1.95,.72,-3.45],[-1.95,-.52,-3.45],[1.95,-.52,-3.45]],way:[[0,0,-1],[0,0,-1],[0,0,-1],[0,0,-1]],wide:.40};
// The outline of the craft and the places on it that the flight, the lens, the instruments and the ears need, in its axes and
// in metres. craft/model.js reads them out of the model's file. touch moves with the wings, the rest is as the file has it.
export const shape={
 lo:[-5,-1.1,-5.2],hi:[5,1.4,5.6],mid:[0,.15,.2],half:6.7, // its box with the wings open; middle and half width of what the shadow map takes in
 plan:[0,.2,5.8],        // seen from above: middle, right and nose, and half the width of the square round it
 belly:-.45,stand:1.32,  // how low the hull reaches; how high its middle is when it stands
 skin:.1,                // how far the places in touch keep off the rock. Less where the skids are hardly longer than the hull is deep
 seat:[0,.83,-.12],      // the lens in the pilot's place
 foot:0,                 // how far under the nose the lowest corner of the displays lies from there, in radians. 0: there are none
 hood:[[-.26,.524,.92],[-.13,.544,.92],[0,.551,.92],[.13,.544,.92],[.26,.524,.92]], // the edge of the glare shield, left to right
 crest:[0,.551,.92],     // what stands highest ahead of that, in the middle of the pilot's view
 cabin:[-.45,-.15,-1,.45,1.05,1.4],
 touch:[[0,0,5.2],[-4,-.4,-1.8],[4,-.4,-1.8],[0,1,-1.5],[0,-.5,0],[0,0,-3.4]],
};
// How it shakes, by cause, 0 to 1 each. turn and move are what the hull does because of them: radians and metres in the craft's axes.
export const feel={plasma:0,gust:0,field:0,engine:0,frame:0,tide:0,turn:[0,0,0],move:[0,0,0]};

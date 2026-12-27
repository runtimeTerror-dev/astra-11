// How the flight stands, for whoever draws or sounds it.
export const tale={
 stage:'fly',  // hulk: nothing works any more, but it still falls. last: the end itself. far: what is seen of it from far away
 t:0,          // seconds of the player in that stage
 away:false,   // no craft is there, to be seen or to be steered
 word:'',level:0, // the warning on the screen, and how urgent it is, 1 to 3
};
export const T=tale,G={k:0,old:1,now:0,boost:1,rest:1,past:false,way:.5};
export {G as gauges};

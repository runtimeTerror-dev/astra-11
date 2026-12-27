// Parts of the flight that plug themselves in. A system is one object with the stages it takes part in, and the frame,
// the tick, the simulation, the ears and the menu ask all of them in turn. So nobody has to edit those to add something.
//
//  name, order      smaller numbers go first
//  jobs()           shader programs, built behind the loading screen, afterwards F.P[name]
//  assets           paths under assets/ it needs before the first picture
//  early            {needs, make(P)}: work on the card that can begin with a few programs, those whose names fit the pattern needs, while all the
//                   others are still being built. ready has to wait for it itself
//  ready(P,got)     once, when programs and files are there; may be async. got: path to ArrayBuffer, gone afterwards
//  size(w,h,iw,ih)  the picture has another size: w by h on the screen, iw by ih where it is drawn. Also when a flight begins
//  free()           the flight has ended: let go of targets and other great things, they are asked for again in size
//  detail(name,k)   somebody wants more or less of a part, see base/detail.js
//  reset(why)       'cut': the craft was put somewhere else. 'round': the chart turned over beneath it, it goes on flying
//  lens(dt,q)       the camera has set the lens for this frame in `view` (p, axes, wide). Who has to may set it elsewhere
//  tick(dt,q,c)     once a frame after the simulation, before anything is drawn: state, lamps, grains, winds. q the craft's pose, c the lens
//  force(c,dt,out)  inside each step of the simulation in free flight: adds to out.a, m/s² along the axes of the chart, and
//                   to out.turn, rad/s² about up, right and nose, which make the craft rock
//  load(out,dt)     adds to what wears the craft down: out.push, heat, light, rough, wind, hits, see craft/hurt.js
//  event(e,q)       something happened, said once in `lost` of fly/state.js by whoever made it happen: {type, p, ...}, the list is
//                   in the design. Picture, light, damage and sound of it all start from this
//  hear(h,dt,q)     fills in what the ears need to know: h.near gets {id,cue,p,v,size,level} for what goes on sounding at a place
//  settings         rows for the menu: {label, get, set} for a switch, with of:[[number, words]...] for a list
//
// In the frame, in this order. e: {dt, cut, flip, shared, maps}; shared are the uniforms that every flight shader knows.
//  before(c,e)      work on the card that needs no picture yet: waves, fields, particles
//  lit(c,e)         over the shaded land and sky, before the water
//  body(c,e)        solid things of their own light, with depth, where the craft is drawn: before clouds and smoke. Also mirrored, with e.flip
//  volume(c,e)      smoke of its own program in the half-size picture. far(c,flip) says how many metres off its middle is, or nothing
//                   when it is out of view, and so it is sorted among the plumes. flip and e.flip: -1 for the water's mirror. e.maps, e.vars
//  density          the way for smoke that may pass through other smoke: a function in GLSL, with bounds(c), places, vars(c), maps(c).
//                   All of them together are one march. Both are explained at the head of sky/volumes.js
//  glow(c,e)        with depth, before the picture is gathered over time; also mirrored
//  bend(c,e)        into the picture of hot air
//  after(c,e)       over the finished picture, at its full size
export const systems=[];
export function add(s){s.order??=0;systems.push(s);systems.sort((a,b)=>a.order-b.order);return s}
export function each(stage,...a){for(const s of systems)if(s[stage]&&!s.off)s[stage](...a)}
export const having=stage=>systems.filter(s=>s[stage]&&!s.off);

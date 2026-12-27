// What happens once: each blow has a rhythm of its own, for that is what a hand knows with closed eyes. How strong it is says how much it matters, and there
// are three of that: about .5, .7 and 1. The numbers are how hard the motors shake (touch/motors.js): seconds, then the heavy motor, the light one, the
// triggers. Between two lines it goes straight from the one to the other. Nothing is shorter than .05 s, the time between two orders over Bluetooth, and
// what shall be counted lies .14 s apart.
//  kind   which of the four settings it belongs to
//  room   how much of all that hums it takes away while it lasts, 0 to 1: a blow is felt by what is not there round it
//  rank   what matters more has the hands for itself: 4 the great ones, 1 the small ones. 0: goes along with whatever else there is
//  wait   for how long one of the same weight or a greater one may keep it waiting. What says something new about the craft is told all the same, a little later
import {WIND} from '../fly/boost.js';

// The great blow is known .17 s ahead, and its flash is seen some 40 ms after the frame that makes it. The motors are told as much earlier as they are slow, so
// that they are all at their height when the eye and the ear have it. A heavier motor than this, or a slower way: here is where it is changed.
export const LEAD={heavy:.116,light:.064,trigger:.012};
const A=WIND-LEAD.heavy,B=WIND-LEAD.light,C=WIND-LEAD.trigger,E=C+.135,e=.0005;
const blow=(kind,room,rank,keys,wait=.12)=>({kind,room,rank,keys,wait,end:keys[keys.length-1][0]});
export const BLOWS={
 // ---- Boost: the finger has its answer at once, then all that hums holds still until the burners light, and that is one round push.
 press:blow('boosts',.95,1,[[0,0,.34,.55],[.058,0,.34,.55],[.060,0,0,0],[.15,0,0,0]]),
 burner:blow('boosts',.95,2,[[0,.80,.60,.40],[.115,.80,.60,.40],[.117,0,0,0],[.21,0,0,0]]),
 // One of the four white fires fails for a moment, and catches again.
 miss:blow('boosts',.4,1,[[0,.40,.30,.60],[.060,.40,.30,.60],[.062,0,0,0],[.12,0,0,0]]),
 catch:blow('boosts',0,1,[[0,.42,.30,.50],[.055,.42,.30,.50],[.057,0,0,0]]),
 // ---- Double Boost: both triggers swell in the breath and the grips fall silent, then nothing, then everything at once, and a gap behind it.
 double:blow('boosts',1,4,[[0,0,0,.24],[A-e,0,0,.42],[A,1,0,.66],[B-e,1,0,.66],[B,1,1,0],[C-e,1,1,0],[C,1,1,1],[E-e,1,1,1],[E,0,0,0],[E+.06,0,0,0]]),
 again:blow('boosts',1,3,[[0,1,.85,.85],[.12,1,.85,.85],[.122,0,0,0],[.18,0,0,0]]),
 heart:blow('boosts',.9,2,[[0,.62,.20,.18],[.078,.62,.20,.18],[.08,0,0,0],[.205,0,0,0],[.207,.46,.14,.12],[.27,.46,.14,.12],[.272,0,0,0],[.36,0,0,0]]),
 // Used up: a wave that breaks, and the four go out one after the other, each on its side and weaker than the last (they come from the machinery itself).
 spent:blow('boosts',1,3,[[0,.90,.55,.50],[.075,.90,.55,.50],[.077,0,0,0],[.52,0,0,0]]),
 // Let go of before that: the valves close, one dull knock, and what is left of the push sinks away.
 close:blow('boosts',.95,2,[[0,.90,.42,.44],[.110,.90,.42,.44],[.112,0,0,0],[.21,0,0,0]]),
 out:blow('boosts',1,0,[[0,.78,.42,.80],[.062,.78,.42,.80],[.064,0,0,0],[.12,0,0,0]]),
 no:blow('boosts',.8,2,[[0,.46,0,.22],[.075,.46,0,.22],[.077,0,0,0],[.19,0,0,0],[.192,.40,0,.18],[.265,.40,0,.18],[.267,0,0,0]]),
 // A single tick has one meaning, that it can be lit again; two that the charge is full.
 open:blow('boosts',.95,2,[[0,0,.38,.62],[.058,0,.38,.62],[.060,0,0,0]],.8),
 full:blow('boosts',.95,1,[[0,0,.30,.40],[.052,0,.30,.40],[.054,0,0,0],[.16,0,0,0],[.162,0,.44,.66],[.222,0,.44,.66],[.224,0,0,0]]),
 // ---- Faster than sound: the wave from the nose, then the one from the tail, then it is quiet.
 mach:blow('surroundings',1,2,[[0,.92,.62,.34],[.085,.92,.62,.34],[.087,0,0,0],[.175,0,0,0],[.177,.72,.72,.40],[.255,.72,.72,.40],[.257,0,0,0],[.75,0,0,0]]),
 // The same in the middle of the great push: one crack, and the push goes on.
 bang:blow('surroundings',.6,3,[[0,.70,1,.70],[.075,.70,1,.70],[.077,.10,.05,0],[.15,.10,.05,0]]),
 // ---- Something meets the hull. Short, on the side where it struck, and the metal rings twice after a hard one.
 hit:blow('impacts',1,2,[[0,1,.90,1],[.085,1,.90,1],[.087,0,0,0],[.165,0,0,0],[.167,0,.50,.30],[.222,0,.50,.30],[.224,0,0,0],[.310,0,0,0],[.312,0,.36,.14],[.366,0,.36,.14],[.368,0,0,0],[.42,0,0,0]]),
 stone:blow('impacts',.7,1,[[0,.24,.90,.70],[.050,.24,.90,.70],[.052,0,0,0],[.112,0,0,0],[.114,.10,.46,.34],[.164,.10,.46,.34],[.166,0,0,0],[.22,0,0,0]]),
 crack:blow('impacts',.7,2,[[0,0,.95,.75],[.050,0,.95,.75],[.052,0,0,0],[.14,0,0,0],[.142,0,.55,.40],[.192,0,.55,.40],[.194,0,0,0],[.25,0,0,0]]),
 // A part goes: it breaks loose, and strikes once more on its way.
 tear:blow('impacts',1,3,[[0,1,1,1],[.135,1,1,1],[.137,0,0,0],[.262,0,0,0],[.264,.86,.42,.50],[.375,.86,.42,.50],[.377,0,0,0],[.52,0,0,0]]),
 // Plates and small things that come off: one bite of metal each.
 plate:blow('impacts',.7,1,[[0,.84,.44,.58],[.085,.84,.44,.58],[.087,0,0,0],[.15,0,0,0]]),
 crash:blow('impacts',1,4,[[0,1,1,1],[.32,1,1,1],[.322,0,0,0],[.41,0,0,0],[.412,.86,.62,.70],[.51,.86,.62,.70],[.512,0,0,0],[.67,0,0,0],[.672,.62,.72,.34],[.75,.62,.72,.34],[.752,0,0,0],[.96,0,0,0],[.962,.44,.30,.20],[1.03,.44,.30,.20],[1.032,0,0,0],[1.34,0,0,0],[1.342,.28,.14,0],[1.41,.28,.14,0],[1.412,0,0,0],[1.6,0,0,0]]),
 // ---- Water.
 slap:blow('surroundings',.5,1,[[0,.34,.62,.14],[.058,.34,.62,.14],[.060,0,0,0],[.11,0,0,0]]),
 skim:blow('surroundings',.9,2,[[0,.82,.80,.36],[.080,.82,.80,.36],[.082,.12,.46,.12],[.30,0,.24,0],[.36,0,0,0]]),
 splash:blow('surroundings',1,3,[[0,1,.85,.60],[.15,1,.85,.60],[.152,.30,.62,.22],[.34,.24,.44,.12],[.62,0,.22,0],[.78,0,0,0]]),
 // ---- Pressed air: one hard push, and the wind that comes behind it.
 front:blow('surroundings',1,3,[[0,1,.62,.95],[.14,1,.62,.95],[.142,0,.05,.10],[.24,0,.05,.10],[.242,.60,.32,.26],[.55,.42,.24,.12],[1.0,.22,.14,0],[1.2,0,0,0]]),
 gust:blow('surroundings',.6,1,[[0,.46,.24,.82],[.085,.46,.24,.82],[.087,.10,.10,.24],[.22,0,0,0]]),
 rock:blow('surroundings',.4,1,[[0,.14,.18,.16],[.06,.30,.42,.66],[.13,.30,.42,.66],[.26,0,0,.08],[.30,0,0,0]]),
 quake:blow('surroundings',.3,0,[[0,.10,0,0],[.12,.54,.12,0],[.26,.12,0,0],[.36,.12,0,0],[.46,.46,.10,0],[.62,.12,0,0],[.80,.34,0,0],[.96,.10,0,0],[1.2,0,0,0]]),
 // ---- Machinery. It misses a beat, and catches it with a knock.
 cough:blow('impacts',1,1,[[0,0,0,0],[.075,0,0,0],[.077,.66,.55,.85],[.145,.66,.55,.85],[.147,0,0,0],[.29,0,0,0],[.292,.36,.30,.45],[.345,.36,.30,.45],[.347,0,0,0],[.42,0,0,0]]),
 dies:blow('impacts',1,3,[[0,.72,.55,.85],[.080,.72,.55,.85],[.082,0,0,0],[.20,0,0,0],[.202,.44,.32,.44],[.27,.44,.32,.44],[.272,0,0,0],[.46,0,0,0],[.462,.30,.24,.26],[.52,.30,.24,.26],[.522,0,0,0],[.80,0,0,0],[.802,.24,.14,.14],[.86,.24,.14,.14],[.862,0,0,0],[1.2,0,0,0]],.6),
 lights:blow('engines',.7,2,[[0,0,0,.14],[.16,0,.16,.40],[.162,.62,.46,.62],[.25,.62,.46,.62],[.252,.12,.24,.10],[.42,0,.14,0],[.50,0,0,0]],.6),
 // The four catch one after the other when they are started, each on its side and each a little stronger: what `out` is at the end, the other way round.
 fires:blow('engines',.7,0,[[0,.70,.50,.78],[.060,.70,.50,.78],[.062,0,0,0],[.10,0,0,0]]),
 lock:blow('engines',0,0,[[0,.34,.44,.64],[.055,.34,.44,.64],[.057,0,0,0]]),
 down:blow('impacts',.9,2,[[0,1,.55,.40],[.095,1,.55,.40],[.097,0,0,0],[.21,0,0,0],[.212,.46,.28,.16],[.275,.46,.28,.16],[.277,0,0,0],[.36,0,0,0]]),
 // ---- Electricity: hard points without a body.
 arc:blow('impacts',.7,1,[[0,0,.62,1],[.050,0,.62,1],[.051,0,0,0],[.102,0,0,0],[.103,0,.40,.72],[.153,0,.40,.72],[.154,0,0,0],[.255,0,0,0],[.256,0,.70,.95],[.306,0,.70,.95],[.307,0,0,0]]),
 shut:blow('impacts',.8,2,[[0,.24,.70,.80],[.055,.24,.70,.80],[.057,0,.10,.36],[.14,0,.10,.30],[.142,0,0,0],[.21,0,.30,.22],[.30,0,.24,.16],[.42,0,0,0]]),
 rises:blow('impacts',0,1,[[0,0,.12,.14],[.26,0,.34,.50],[.262,0,0,0]]),
 whole:blow('impacts',0,1,[[0,0,.26,.30],[.052,0,.26,.30],[.054,0,0,0],[.16,0,0,0],[.162,.22,.42,.52],[.225,.22,.42,.52],[.227,0,0,0]]),
 // ---- The jump.
 leap:blow('engines',1,4,[[0,1,1,1],[.17,1,1,1],[.172,.10,.10,0],[.25,.10,.10,0],[.252,.56,.46,.24],[.60,.36,.28,.10],[.95,0,0,0]]),
 drop:blow('engines',1,3,[[0,1,.62,.50],[.12,1,.62,.50],[.122,0,0,0],[.27,0,0,0],[.272,.56,.30,.16],[.35,.56,.30,.16],[.352,0,0,0],[.56,0,0,0],[.562,.30,.14,0],[.62,.30,.14,0],[.622,0,0,0],[.75,0,0,0]]),
};

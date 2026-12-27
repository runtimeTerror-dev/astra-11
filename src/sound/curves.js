// How loud everything that goes on is, in LUFS at the ear with every slider at its standard: input:level, straight lines
// in between. So the mix can be added up on paper (sound.md 6.3 and 6.10) and checked with tools/sound. -80 is off.
import {amp,lim} from './parts.js';
const row=t=>t.split(' ').map(p=>p.split(':').map(Number));
export const CURVES={};for(const [k,v] of Object.entries({
 // The four engines together. By revolutions,
 turbine_air:'0:-80 .1:-62 .26:-47 .58:-41 .75:-38 1:-31 1.05:-30',turbine_tone:'.05:-80 .1:-60 .26:-46 .58:-42 .8:-39 1:-38 1.05:-38',turbine_low:'.1:-80 .2:-60 .58:-41 .8:-38 1:-34 1.05:-33',idle:'.1:-80 .4:-42 .58:-34.8 .7:-39.5 .85:-80',
 // by thrust,
 core:'0:-70 .1:-43 .25:-37 .5:-32 1:-26 1.1:-25',exhaust:'0:-70 .1:-45 .25:-37 .5:-32 1:-25 1.1:-24',
 // by the burner,
 core_hot:'0:-80 .3:-34 1:-25.5 1.4:-24.5',burn:'0:-80 .3:-31 1:-21 1.4:-20',
 // by what ails them, and by the charge before the jump.
 grind:'.15:-80 .3:-40 .6:-32 1:-26',howl:'.5:-80 .6:-38 1:-28',gather:'0:-80 .04:-42 .5:-30 1:-20',
 // by the white fire of Double Boost, and by the speed of its pumps: below .55 they are not heard, 1 is full speed, they go up to 1.12.
 roar:'0:-80 .04:-40 .3:-23 1:-14.5 1.4:-13.7',crackle:'0:-80 .1:-44 .4:-28 1:-17.5 1.4:-16.5',scream:'.54:-80 .62:-36 .8:-27 1:-21 1.1:-19.5',growl:'.56:-80 .66:-44 .85:-30 1:-21.5 1.1:-19.5',throb:'.56:-80 .7:-42 .9:-27 1:-20.5 1.1:-19',
 hover:'0:-80 .3:-38 1:-29.5',reverse:'0:-80 .1:-34 1:-20',
 // Air on the hull, by its pressure in Pa.
 air_low:'0:-80 500:-58 5000:-43 20000:-36 40000:-31 80000:-26',air_mid:'0:-80 2000:-54 5000:-46 20000:-37 40000:-32 80000:-27',air_high:'2000:-80 5000:-58 20000:-46 80000:-36',
 hull:'0:-80 .3:-36 1:-26',cabin:'0:-80 1:-38',orbit:'0:-80 1:-42',heat:'.05:-80 .2:-60 1:-34',rattle_on:'.1:-80 .12:-60 .5:-34 1:-31',scrape:'0:-80 .05:-34 1:-20',wing_go:'0:-80 .05:-40 1:-32',
 // The world round about.
 wind_valley:'0:-80 1:-49',wind_canyon:'.1:-80 .2:-44 .6:-29 1:-25',gale:'0:-80 .05:-56 .3:-34 .6:-26 1:-20',sea:'0:-80 .1:-60 1:-36',skim:'0:-80 .1:-50 1:-26',spray:'.05:-80 .2:-50 1:-30',tremor:'0:-80 .04:-52 .4:-32 1:-23',ash_air:'.02:-80 .1:-60 1:-34',ash_glass:'.02:-80 .1:-56 1:-30',thin:'0:-80 1:-46',
 // Near the hole.
 gas:'0:-80 .1:-39 .3:-19.5 .6:-13 1:-11',field:'0:-80 .05:-62 .25:-46 .5:-37 1:-30',edge:'0:-80 .01:-50 1:-24',depth:'0:-80 .1:-58 1:-36',fire:'0:-80 .1:-50 1:-26',sail:'0:-80 .05:-52 1:-34',
}))CURVES[k]=row(v);
export function at(P,x){
 if(!(x>P[0][0]))return P[0][1];for(let i=1;i<P.length;i++)if(x<=P[i][0]){const a=P[i-1],b=P[i];return a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0])}return P[P.length-1][1];
}
// What filters, places and halves of a pair take away or add, found by playing each layer alone (tools/sound/trim.mjs), dB.
export const TRIM={turbine_air:.7,turbine_tone:5.2,turbine_low:1.2,idle:1.3,core0:-1,core1:-.9,core2:-.3,exhaust0:.7,exhaust1:.3,exhaust2:.6,burn0:-.5,burn1:-1.3,grind:.1,howl:.8,gather:-2.4,hover:.5,reverse:.7,air_low:0,air_mid:1,air_high:1,hull:5.2,orbit:5.8,heat:5.8,rattle_on:6,wing_go:6.1,wind_valley:.6,wind_canyon:.3,sea:.7,skim0:.6,skim1:1.3,spray:5.8,ash_air:1.1,thin:.3,sail:-.3,cabin:-1.2,ash_glass0:-.5,ash_glass1:-1.3,gas0:.1,gas1:.5,gas2:.1,field:5.6,edge:5.5,fire:5.8,roar:-.4,crackle:-1.1,scream:-4.2,growl:-.5,throb:-1.6};
export const toGain=(lufs,file)=>lufs<=-70?0:amp(lufs-file);
// A slider: v of 1, .8 is the standard.
export const slider=v=>(lim(v,0,1)/.8)**2;

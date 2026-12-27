// What the browser remembers: best times and settings.
export const best=(()=>{try{return JSON.parse(localStorage.getItem('astra-flight')||'{}')}catch{return {}}})();
// Times flown on the first version's courses, which ran elsewhere, do not count.
if(best.routes!==2){for(const k in best)if(k!=='prefs')delete best[k];best.routes=2}
// All settings are stored as soon as one is changed. Where the lens stood behind the first craft was nobody's choice then.
for(const [k,v] of [['dist',13.5],['height',3.1]])if(best.prefs?.[k]===v)delete best.prefs[k];
delete best.prefs?.auto; // nor was how much detail a busy graphics card had taken away
delete best.prefs?.endless; // boost has no end any more, so there is nothing to switch
// What the hands have chosen for the controller, its vibration and the two boosts. map: buttons that were moved, by action. sticks: which axis does what.
// turn, nose, roll, look: how much a stick gives. soft: how gentle its middle is. dead, edge: where the left one begins and where it is all the way out,
// dead2: the same beginning for the right one. slack, full: of the triggers. tap: seconds from letting go to the second press that makes Double Boost, over: 'auto', or 'hold' when it
// ends with the key. feel: vibration at all, strength: of all of it, then its four kinds.
const PAD={map:{},sticks:{steer:0,nose:1,roll:2,tilt:3},turn:1,nose:1,roll:1,look:1,soft:.45,dead:.1,edge:.96,dead2:.12,slack:.04,full:.95,invert:0,invertLook:0,tap:.28,over:'auto',
 feel:1,strength:1,engines:1,boosts:1,surroundings:1,impacts:1};
export const prefs={sens:1,invert:0,shake:1,dist:15.5,height:3.4,scale:0,fps:0,sound:true,keys:{},...best.prefs,pad:{...PAD,...best.prefs?.pad}};
export const padDefaults=()=>structuredClone(PAD);
export const savePrefs=()=>{best.prefs=prefs;try{localStorage.setItem('astra-flight',JSON.stringify(best))}catch{}};

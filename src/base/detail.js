// How much of everything. One setting for all of it, and one for each part that somebody may want to change by itself.
// level('water') is 0 low, 1 medium, 2 high, 3 ultra. A system reads it where it needs it, and hears of a change in detail(name), '' for all of them.
import {prefs,savePrefs} from './prefs.js';
import {each} from './systems.js';

export const LEVELS=['Low','Medium','High','Ultra'];
export const parts=[]; // {name, label}: what the menu offers
export const detail={auto:2}; // what is chosen while nobody has chosen: high, and less only while the card cannot do it, render/pace.js
export function part(name,label){if(!parts.some(p=>p.name===name))parts.push({name,label})}
export const whole=()=>prefs.detail>0?prefs.detail-1:detail.auto;
export const level=name=>{const k=prefs.parts?.[name];return k>0?k-1:whole()};
export function setDetail(name,k){
 const was=parts.map(p=>level(p.name));
 if(name)prefs.parts={...prefs.parts,[name]:k};else prefs.detail=k;
 savePrefs();parts.forEach((p,i)=>{if(level(p.name)!==was[i])each('detail',p.name,level(p.name))});
}

// The menu while the flight is paused: places, courses, settings.
import {detail,LEVELS,parts,setDetail,whole} from '../base/detail.js';
import {best,prefs,savePrefs} from '../base/prefs.js';
import {having} from '../base/systems.js';
import {$} from '../page/observatory.js';
import {board,clock,course,courses} from '../fly/course.js';
import {placeNear,places,sights} from '../fly/places.js';
import {craft,view} from '../fly/state.js';
import {cannot,inGas,travel,trip} from '../fly/trip.js';
import {abyss} from '../hole/state.js';
import {gov,paces} from '../render/pace.js';
import {F} from '../render/targets.js';
import {sky} from '../sky/state.js';
import {sound} from '../sound/sound.js';
import {again,distance,gapTo,leave,pause,paused,ping,rate,setCourse} from './flight.js';
import {noWay} from './instruments.js';
import {newCraft} from './story.js';
import {tale} from './tale.js';

function listing(box,rows,why){
 box.textContent='';
 if(why){const p=document.createElement('p');p.textContent=why;p.style.cssText='margin:0 12px 8px;color:var(--gold);font-size:12.5px;line-height:1.45';box.append(p)}
 for(const r of rows){
  const b=document.createElement('button'),n=document.createElement('span'),v=document.createElement('b'),d=document.createElement('small');
  n.textContent=r.name;v.textContent=r.value||'';d.textContent=r.note;b.append(n,v,d);b.setAttribute('aria-pressed',!!r.on);b.disabled=!!r.off;if(r.off)b.style.cssText='opacity:.42;pointer-events:none';b.onclick=()=>{ping('click');r.go()};b.onpointerenter=()=>ping('hover');box.append(b);
 }
}
// A row with a list to choose from. of: [value, words]
function choice(label,of,now,set){
 const l=document.createElement('label'),e=document.createElement('select');l.append(label+' ',e);fill(e,of,now,set);return l;
}
function fill(e,of,now,set){
 e.replaceChildren(...of.map(([v,words])=>{const o=document.createElement('option');o.value=v;o.textContent=words;return o}));e.value=String(now);e.onchange=()=>{set(+e.value);ping('click')};
}
// What the systems bring to the menu. They are all there only once the page has loaded, so it is filled when it first opens.
let filled=false;
function fillSettings(){
 if(filled)return;filled=true;
 fill($('f_detail'),['Automatic',...LEVELS].map((w,i)=>[i,w]),prefs.detail||0,k=>{setDetail('',k);readings()});
 $('parts').append(...parts.map(p=>choice(p.label,['As above',...LEVELS].map((w,i)=>[i,w]),prefs.parts?.[p.name]||0,k=>setDetail(p.name,k))));$('parts').hidden=!parts.length;
 for(const s of having('settings'))for(const o of s.settings){
  if(Array.isArray(o.of)){$('own').append(choice(o.label,o.of,o.get(),v=>{o.set(v);savePrefs()}));continue}
  const l=document.createElement('label'),e=document.createElement('input');e.type='checkbox';e.checked=!!o.get();e.onchange=()=>{o.set(+e.checked);savePrefs();ping('click')};l.append(o.label+' ',e);$('own').append(l);
 }
}
// The frame rates by what they really are on this display. Where nothing lies between the automatic one and 60, there is one less to choose.
function nameRates(){const e=$('f_fps'),l=paces();e.replaceChildren(...l.map(([v,t])=>Object.assign(document.createElement('option'),{value:v,textContent:t})));e.value=String(l.some(([v])=>v===+prefs.fps)?prefs.fps:0)}
export function drawLists(){
 fillSettings();nameRates();
 const here=placeNear(craft.p),why=noWay(),over=why&&(tale.away||tale.stage==='hulk');
 $('respawn').textContent=!why?'Back to the start':abyss.gone&&!over?'On to the end':'Another craft on Nox';
 for(const e of document.querySelectorAll('#hold .row>kbd'))if(e.textContent==='R')e.previousSibling.data=$('respawn').textContent+' ';
 listing($('places'),places.map((p,i)=>{const d=gapTo(p.craft),near=i===here&&d<400+p.eye[1]*.3;return why?{name:p.name,note:i?p.note:'Another craft waits here',value:i?'':'new craft',off:i>0,go:()=>{pause(false);newCraft()}}:{name:p.name,note:p.note,value:near?'here':distance(d),on:(trip.on||trip.first>=0)&&trip.to===p,off:!near&&!!(inGas()||cannot(p)),go:()=>{pause(false);if(!near)travel(i)}}}),why?why+', so no trip can start.':[inGas(),...places.map(p=>cannot(p))].find(x=>x)?.concat('.'));
 $('down').hidden=!!why;listing($('sights'),why?[]:sights.map((p,i)=>{const d=gapTo(p.craft),near=d<300;return {name:p.name,note:p.note,value:near?'here':distance(d),on:(trip.on||trip.first>=0)&&trip.to===p,off:!near&&!!(inGas()||cannot(p)),go:()=>{pause(false);if(!near)travel(places.length+i)}}}));
 listing($('courses'),[{name:'Free flight',note:'No clock and no route'},...courses].map((c,i)=>({name:c.name,note:c.note,value:best[board(c)]?clock(best[board(c)]):'',on:course===i-1,off:why&&!over,go:()=>{setCourse(i-1);pause(false)}})));
}
// What the machine is doing right now, in words.
export function readings(){
 const W=Math.round(innerWidth*devicePixelRatio),H=Math.round(innerHeight*devicePixelRatio),part=sky.share*F.h/H;
 $('v_now').textContent=(prefs.detail>0?'':'Detail is '+LEVELS[whole()].toLowerCase()+(detail.auto<2?' for now: neither a smaller picture nor a slower rhythm was enough for the graphics card. It goes up by itself when there is room. ':'. '))+'Now '+F.iw+' × '+F.ih+' in a window of '+W+' × '+H+(part<.97?', the hole at '+Math.round(100*part)+'%':'')+', '+Math.round(rate)+' FPS'+(gov.cost?', '+gov.cost.toFixed(1)+' ms on the graphics card':'');
}
$('f_resume').onclick=()=>pause(false);$('leave').onclick=()=>leave();
$('respawn').onclick=()=>{again();pause(false)};
for(const [id,key] of [['f_sens','sens'],['f_dist','dist'],['f_height','height'],['f_invert','invert'],['f_shake','shake']]){
 const el=$(id),box=el.type==='checkbox',sync=()=>{const o=$('v_'+id);if(o)o.textContent=key==='sens'?prefs.sens.toFixed(2)+'×':prefs[key].toFixed(1)+' m'};
 if(box)el.checked=!!prefs[key];else el.value=prefs[key];sync();
 el.oninput=()=>{prefs[key]=box?+el.checked:+el.value;view.dist=prefs.dist;view.height=prefs.height;sync();savePrefs()};
}
view.dist=prefs.dist;view.height=prefs.height;

let trying=0;
for(const k of ['master','engine','environment','mechanical','interface','music']){
 const el=$('f_'+k),sync=()=>{$('v_f_'+k).textContent=Math.round(100*el.value)+'%'};el.value=sound.levels[k];sync();
 el.oninput=()=>{sound.level(k,+el.value);sync();if(paused){sound.hold(false);clearTimeout(trying);trying=setTimeout(()=>{if(paused)sound.hold(true)},1500)}};el.onchange=()=>ping('click');
}
$('f_sound').checked=sound.on;$('f_sound').onchange=()=>{if($('f_sound').checked!==sound.on)sound.toggle()};
for(const k of ['scale','fps']){const el=$('f_'+k);el.value=String(prefs[k]||0).replace(/^0\./,'.');el.onchange=()=>{prefs[k]=+el.value;savePrefs();gov.changed=0;if(k==='scale'){gov.scale=F.res=+prefs.scale||1;F.stale=60}ping('click')}}

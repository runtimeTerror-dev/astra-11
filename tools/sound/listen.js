// The page with every sound by itself: recorded flights live through the engine, a craft at the stick, held states, events, scenes of the music, and every take.
import {make,stems,theBank} from './play.js';
import {makeMusic,SCENES} from '/src/sound/music.js';
const $=id=>document.getElementById(id),el=(tag,o={},...kids)=>{const e=Object.assign(document.createElement(tag),o);e.append(...kids);return e},json=u=>fetch(u).then(r=>r.json()),text=u=>fetch(u).then(r=>r.ok?r.text():'');
const PARTS={engine:'Engines',environment:'Surroundings',mechanical:'Hull and cabin',interface:'Interface',music:'Music'},FLIGHTS={ramp:'Throttle up and down',burner:'Burner on and off',glide:'Faster, same throttle',stop:'Engines off',valley:'Valley, take-off to landing',canyon:'Canyon',sea:'Coast and sea',lava:'Volcano',ascent:'Up to orbit',jump:'The jump',trip:'The journey to the hole',disk:'Along the disk',horizon:'Past the horizon'};
// What the engine calls them, and what they are.
const STATES={cold:'Cold on the ground',idle:'Engines idling',hover:'Hovering',cruise:'Cruise',full:'Full thrust',boost:'Full burner',coast:'Gliding',canyon:'In the canyon',high:'14 km up',orbit:'Orbit, engines low',orbitgo:'Orbit, full burner',burn60:'60 km up, full thrust',seat:'From the seat',surf:'Before the surf',skim:'Low over the water',lava:'Before the lava',column:'Beside the ash column',storm:'In the storm cloud',disk:'In the disk'},STILLS={valley:'Nox Valley',coast:'Last Light',storm:'Eye of the Storm',void:'Deep Space',disk:'Polar View',orbit:'Low Orbit'};
const EVENTS={hot:'Burner too hot',ready:'Burner ready','hit 5':'Light touch','hit 16':'Hit','hit 45':'Heavy hit',crash:'Crash','debris 6':'Sheet lands','debris 420':'Wing lands',repair:'Repair','repair done':'Whole again',back:'Back again','land 2':'Soft landing','land 8':'Hard landing',lift:'Lift-off',boom:'Speed of sound',pass:'Rock passes',gate:'Gate',finish:'Course finished',course:'Course chosen',warn:'Ground ahead',click:'Click',hover:'Pointer over a button',notice:'Notice',seat:'Into the seat',open:'Menu opens',close:'Menu closes',yes:'On',no:'Off',arrive:'Arrival',crank:'Starter',ignite:'Engine lights',arm:'Breath before the burner',burner:'Burner lights','burner off':'Burner goes out',surge:'Engine surges',flameout:'Flame goes out',wings:'Wings move',wingsLocked:'Wings lock',impact:'Fragment strikes',crack:'Frame cracks',arc:'Arc',short:'Short circuit',burnt:'Coating burns through',break:'Plate goes',tear:'Wing tears off',engineOut:'Engine dies',engineOn:'Engine back',cough:'Engine coughs',breaker:'Breaker',bubble:'Bubble in the lava',crust:'Crust breaks',throw:'Lava thrown up',eruption:'Eruption, one kilometre','eruption far':'Eruption, eight kilometres',bomb:'Rock out of the volcano lands',slide:'Rockslide',bolt:'Lightning in the ash',ice:'Ice breaks',splash:'Into the water',skim:'Touches the water',hiss:'Lava meets water',tremor:'The ground trembles',puff:'Small thruster',gustfront:'Front of the blast',blast:'Explosion near',gather:'Gathering for the jump',leap:'The jump',drop:'Out of the jump',thunder:'Thunder','thunder far':'Thunder far off'};
const SCENE={valley:'Valley',sea:'Sea',fire:'Volcano',high:'High up',orbit:'Orbit',storm:'Storm',hole:'Before the hole',disk:'The disk',sail:'Inside the jump',end:'The end'};
let ctx=null,out=null,ear=null,run=null,raw=null,bank=null;const levels={master:.8,...Object.fromEntries(stems().map(k=>[k,.8]))},say=t=>{$('now').textContent=t};
async function wake(){if(!ctx){ctx=new AudioContext();out=ctx.createGain();out.connect(ctx.destination);ear=ctx.createAnalyser();ear.fftSize=16384;out.connect(ear);requestAnimationFrame(meter)}if(ctx.state!=='running')await ctx.resume()}
const heard=new Float32Array(16384);let shown=-70;
function meter(){requestAnimationFrame(meter);ear.getFloatTimeDomainData(heard);let s=0;for(const v of heard)s+=v*v;const l=10*Math.log10(s/heard.length*2+1e-9);shown+=(l-shown)*.2;$('meter').firstElementChild.style.width=Math.max(0,Math.min(100,(shown+60)/50*100))+'%';$('lufs').textContent=shown<-65?'silent':shown.toFixed(0)+' dB'}
function stop(){clearInterval(run?.timer);run?.E.E.stop();run?.off?.();run=null;if(raw){try{raw.stop()}catch{}raw=null}for(const b of document.querySelectorAll('.on'))b.classList.remove('on');$('fly').setAttribute('aria-pressed','false');say('')}
// Plays a tape. state(t) gives what is to be heard instead, for the stick.
const blend=(a,b,u)=>{if(typeof a==='number')return typeof b==='number'?a+(b-a)*u:a;if(Array.isArray(a))return a.map((v,i)=>blend(v,b?.[i],u));if(a&&typeof a==='object'){const o={};for(const k in a)o[k]=blend(a[k],b?.[k],u);return o}return a};
async function play(name,{button,state,label,music=true}={}){
 stop();const mine=run={E:{E:{stop(){}}}};await wake();button?.classList.add('on');const T=typeof name==='string'?await json('/tape/'+name):name,E=await make(ctx,out,{tape:T,levels,master:levels.master,music:music?(c,m)=>makeMusic(c,m,{file:n=>'/assets/sound/music/'+n+'.ogg'}):undefined});
 if(run!==mine){E.E.stop();return null}mine.E=E;const t0=performance.now();let i=0,j=0,last=t0;
 mine.timer=setInterval(()=>{
  const now=performance.now(),t=(now-t0)/1000,dt=Math.min(.1,(now-last)/1000);last=now;if(t>T.seconds&&!state){stop();return}
  while(i<T.frames.length-1&&T.frames[i+1][0]<=t)i++;const f=T.frames[i],n=T.frames[i+1],S=state?state(dt):n?blend(f[2],n[2],(t-f[0])/(n[0]-f[0])):structuredClone(f[2]);
  while(!state&&j<T.events.length&&T.events[j][0]<=t){E.event(T.events[j][1],T.events[j][2]||{});j++}E.frame(S,dt);
  const m=(T.marks||[]).filter(m=>m[0]<=t).at(-1);say(state?label:`${label||name}, ${t.toFixed(0)} of ${T.seconds.toFixed(0)} s${m&&T.marks.length>1?', '+m[1]:''}`);
 },16);return E;
}
// ---- What is not good ----
const bad=new Set(JSON.parse(localStorage.getItem('astra-not-good')||'[]')),keep=()=>{localStorage.setItem('astra-not-good',JSON.stringify([...bad]));$('list').value=[...bad].join('\n')};
function sound(label,id,go){
 const b=el('button',{textContent:label,className:'bad'}),x=el('button',{textContent:'✕',title:'Not good: '+id,ariaLabel:'Not good: '+id,ariaPressed:String(bad.has(id))});b.onclick=()=>go(b);x.onclick=()=>{bad.has(id)?bad.delete(id):bad.add(id);x.ariaPressed=String(bad.has(id));keep()};return el('span',{className:'two'},b,x);
}
$('copy').onclick=()=>navigator.clipboard.writeText($('list').value).then(()=>say('Copied'),()=>$('list').select());$('clear').onclick=()=>{bad.clear();keep();for(const x of document.querySelectorAll('.bad+button'))x.ariaPressed='false'};
$('stop').onclick=stop;$('loud').oninput=e=>{levels.master=+e.target.value;run?.E.E.level?.('master',levels.master)};addEventListener('keydown',e=>{if(e.key==='Escape')stop()});
// ---- Flights, parts, states ----
const names=await json('/tape/');
for(const n of [...Object.keys(FLIGHTS),...names.filter(n=>!FLIGHTS[n]&&!/^(held-|still-|ten-|events)/.test(n))])if(names.includes(n))$('flights').append(sound(FLIGHTS[n]||n,'flight '+n,b=>play(n,{button:b,label:FLIGHTS[n]||n})));
for(const k of stems()){const b=el('button',{textContent:PARTS[k],ariaPressed:'true'});b.onclick=()=>{const on=b.ariaPressed!=='true';b.ariaPressed=String(on);levels[k]=on?.8:0;run?.E.E.level?.(k,levels[k])};$('parts').append(b)}
for(const n of names.filter(n=>n.startsWith('held-')))$('states').append(sound(STATES[n.slice(5)]||n.slice(5),'state '+n.slice(5),b=>play(n,{button:b,label:STATES[n.slice(5)]||n.slice(5)})));
for(const n of names.filter(n=>n.startsWith('still-')))$('states').append(sound('Still view, '+STILLS[n.slice(6)],'still '+n.slice(6),b=>play(n,{button:b,label:'Still view, '+STILLS[n.slice(6)]})));
// ---- At the stick ----
const HAND=[['thrust','Throttle',0,1,.3,v=>Math.round(v*100)+' %'],['burner','Burner',0,1,0,v=>v>.22?'on':'off'],['speed','Speed',0,700,150,v=>v.toFixed(0)+' m/s'],['height','Height',.5,4.8,1.9,v=>{const h=10**v;return h<1000?h.toFixed(0)+' m':(h/1000).toFixed(1)+' km'}],['seat','Outside, seat',0,1,0,v=>v<.5?'outside':'seat'],['rock','Walls',0,1,0,v=>Math.round(v*100)+' %'],['sea','Water',0,1,0,v=>Math.round(v*100)+' %'],['ash','Ash',0,1,0,v=>Math.round(v*100)+' %'],['load','Pull',1,8,1,v=>v.toFixed(1)+' g'],['health','Engines',0,1,1,v=>Math.round(v*100)+' %']],hand={};
for(const [k,label,a,b,v,show] of HAND){const o=el('output',{textContent:show(v)}),i=el('input',{type:'range',min:a,max:b,step:(b-a)/200,value:v});hand[k]=v;i.oninput=()=>{hand[k]=+i.value;o.textContent=show(hand[k])};$('hand').append(el('label',{},el('span',{textContent:label}),i,o))}
const idle=await json('/tape/held-idle');let boost=0;
$('fly').onclick=async()=>{
 if($('fly').ariaPressed==='true')return stop();const base=idle.frames[0][2];
 await play({...idle,name:'stick',seconds:1e9,events:[],marks:[]},{label:'At the stick',state(dt){
  const h=10**hand.height,v=hand.speed,k=hand.thrust;boost+=((hand.burner>.22?1:0)-boost)*Math.min(1,8*dt);
  return {...base,power:1,throttle:+(k>.02),thrust:Math.max(.1,boost>.1?1:.1+.52*k),boost,speed:v,along:v,agl:h,alt:h,rho:Math.exp(-h/6500),space:Math.min(1,Math.max(0,(h-6000)/36000)),hover:v<40&&h<200?1-v/40:0,seat:hand.seat,rock:hand.rock,sea:hand.sea,ash:hand.ash,yawRate:Math.max(0,hand.load-1)*9.8/Math.max(60,v),engines:[hand.health,hand.health,hand.health],x:{p:[0,h,0],v:[0,0,v],eye:[0,h+3,-13],axes:[[1,0,0],[0,1,0],[0,0,1]]}};
 }});if(run)$('fly').ariaPressed='true';
};
// ---- Events ----
const E=await json('/tape/events');let still=null;
E.events.forEach(([t,n,d],i)=>{const label=E.marks[i][1];$('events').append(sound(EVENTS[label]||label,'event '+label,async b=>{
 if(!run||run!==still){await play({...E,seconds:1e9,events:[],marks:[]},{label:'At rest',state:()=>structuredClone(E.frames[0][2]),music:false});still=run;await new Promise(d=>setTimeout(d,250))}
 for(const q of document.querySelectorAll('#events .on'))q.classList.remove('on');b.classList.add('on');run?.E.event(n,structuredClone(d||{}));
}))});
// ---- Music ----
for(const n in SCENES)$('scenes').append(sound(SCENE[n]||n,'music '+n,async b=>{
 stop();const mine=run={E:{E:{stop(){}}}};await wake();if(run!==mine)return;b.classList.add('on');const m=ctx.createGain();m.gain.value=10**(18/20);m.connect(out);const s=makeMusic(ctx,m,{file:f=>'/assets/sound/music/'+f+'.ogg'});s.scene(n,2);run.off=()=>{s.stop(.3);setTimeout(()=>m.disconnect(),700)};let last=performance.now();run.timer=setInterval(()=>{const t=performance.now();s.frame((t-last)/1000);last=t},50);say('Music, '+(SCENE[n]||n)+', 18 dB louder than in flight');
}));
// ---- Recordings ----
bank=await theBank({nopacks:1});const list=await json('/assets/sound/bank.json'),credits=new Map();
for(const l of (await text('/assets/CREDITS.md')).split('\n')){const c=l.split('|').map(s=>s.trim());if(c.length>7&&list.cues[c[1]]){if(!credits.has(c[1]))credits.set(c[1],[]);credits.get(c[1]).push(c.slice(2,7))}}
const packs={};for(const [n,d] of Object.entries(list.cues))(packs[d.pack]??=[]).push([n,d]);
for(const [p,cues] of Object.entries(packs)){
 const body=el('tbody');for(const [n,d] of cues){
  const takes=el('div',{className:'many'});d.takes.forEach((f,i)=>takes.append(sound(d.takes.length>1?String(i+1):'Play','recording '+f,async b=>{stop();await wake();b.classList.add('on');say(f+', '+(d.seconds?.[i]??'')+' s');const s=raw=ctx.createBufferSource(),g=ctx.createGain();s.buffer=await ctx.decodeAudioData(await (await fetch('/assets/sound/'+f)).arrayBuffer());if(raw!==s)return;g.gain.value=levels.master**2;s.connect(g).connect(out);s.start();s.onended=()=>{if(raw===s){b.classList.remove('on');say('')}}})));
  const from=credits.get(n)||[],more=from.length?el('details',{},el('summary',{textContent:from.length>1?from.length+' sources':'Source'}),...from.map(([file,title,who,licence,where])=>el('div',{textContent:`${file}: ${title}, ${who}, ${licence}, ${where}`}))):'';
  body.append(el('tr',{},el('td',{textContent:n}),el('td',{textContent:`${PARTS[d.bus]||d.bus}, ${{one:'single',bed:'goes on',loop:'goes round',ramp:'by revolutions'}[d.kind]||d.kind}`}),el('td',{},takes,more)));
 }
 $('packs').append(el('h3',{textContent:p}),el('table',{},body));
}
keep();document.querySelector('main').hidden=false;await Promise.all([...bank.packs.keys()].map(p=>bank.loadPack(p)));say(`${Object.keys(list.cues).length} sounds, ${Object.values(list.cues).reduce((s,d)=>s+d.takes.length,0)} recordings, all here`);window.ready=true;

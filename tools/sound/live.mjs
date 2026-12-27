// The sound in the page: first gesture, flight, sliders, pause, mute, hidden tab, leaving and coming back, what it costs. Needs the flight, so the card:
//   node tools/test/turn.mjs 170 node tools/sound/live.mjs [hands] [again=10] [cost] [round=1,2,5] [crash] [storm] [still] [sick] [missing] [noworklet] [nothing] [hang]
// round: from place to place as a visitor flies, by their numbers in src/fly/places.js, about thirty seconds each. What is heard on the way, what lies in memory, and nothing may fail.
// crash: into rock, ice, the sea and lava. Which sounds that sets off, when and how loud they are at the lens.
// storm: the same cruise in clear air and in the clouds of the great cyclone, and the thunder of its lightning.
// still: the sound of the still views, how a flight takes it over and gives it back, and the old score behind ?sound=old.
// sick: what is no number is let into the desk, first in a still view, then in flight. Every filter behind it dies, and a second later all of it has to be back.
//   'sick still' stays on the ground: that needs no card.  SOFT=1 node tools/sound/live.mjs sick still
// missing: every third recording is not there. nothing: none is. hang: some never answer. noworklet: a browser without AudioWorklet.
import {launch} from '../test/browser.mjs';
const args=process.argv.slice(2),poor=args.filter(a=>/^(missing|nothing|noworklet|hang)$/.test(a)),want=n=>args.length===poor.length&&n!=='round'&&n!=='crash'&&n!=='still'&&n!=='storm'&&n!=='sick'||args.some(a=>a.startsWith(n)),times=+(args.find(a=>a.startsWith('again='))||'=10').split('=')[1];
const T0=Date.now(),bad=[],say=(...a)=>console.log(((Date.now()-T0)/1000).toFixed(1).padStart(6),...a),ok=(name,yes,seen='')=>{if(!yes)bad.push(name);say(yes?'ok  ':'MISS',name,seen)};
// Nobody has to hear it: the browser counts and plays everything as ever, but gives nothing to the loudspeakers.
const c=await launch({args:['--mute-audio'],hook:'window.A={s,flight,gl,preset:(...a)=>preset(...a),travel:i=>travel(i),get trip(){return trip}};',w:1000,h:600,early:[poor.includes('noworklet')?'delete window.AudioWorkletNode;delete window.AudioWorklet;Object.defineProperty(BaseAudioContext.prototype,"audioWorklet",{get:()=>undefined});':'',poor.includes('missing')||poor.includes('nothing')?`{const f=window.fetch,all=${poor.includes('nothing')};let n=0;window.fetch=(u,o)=>{const s=String(u?.url||u),mine=s.includes('sound/')&&(s.includes('.ogg')||all&&s.includes('bank'));return mine&&(all||n++%3===0)?Promise.resolve(new Response('',{status:404})):f(u,o)}}`:'',poor.includes('hang')?`{const f=window.fetch;let n=0;window.fetch=(u,o)=>String(u?.url||u).includes('sound/first/')&&n++%80===7?new Promise(()=>{}):f(u,o)}`:''].join(''),args:['--autoplay-policy=document-user-activation-required']});
// Every node of the page is counted from the outside.
const live=new Map();let ctx=null;c.ws.addEventListener('message',e=>{const m=JSON.parse(e.data),p=m.params;if(m.method==='WebAudio.audioNodeCreated')live.set(p.node.nodeId,p.node.nodeType);else if(m.method==='WebAudio.audioNodeWillBeDestroyed')live.delete(p.nodeId);else if(m.method==='WebAudio.contextCreated'&&p.context.contextType==='realtime')ctx=p.context.contextId});await c.send('WebAudio.enable');
const S="A.flight.T.of['sound/sound.js'].sound",AC='A.flight.T.ac',info=()=>c.ev(`JSON.stringify(${S}.info)`).then(JSON.parse),state=()=>c.ev(AC+'?.state||"none"'),until=async(x,ms=8000)=>{for(let t=0;t<ms;t+=100){if(await c.ev(x))return true;await c.sleep(100)}return false};
// How loud it is right now, dB full scale over the last .7 s, at the very end of the graph.
const ear=`(()=>{const T={ac:${AC}},m=${S}.engine?.mixer;if(!m)return;if(window.EAR?.m!==m){const a=T.ac.createAnalyser();a.fftSize=32768;m.front.connect(a);window.EAR={m,a,x:new Float32Array(32768)}}})()`;
const level=async(ms=750)=>{await c.ev(ear);await c.sleep(ms);return c.ev(`(()=>{const E=window.EAR;if(!E||!${S}.engine)return -200;E.a.getFloatTimeDomainData(E.x);let s=0;for(const v of E.x)s+=v*v;return +(10*Math.log10(s/E.x.length+1e-20)).toFixed(1)})()`)};
const set=(id,v)=>c.ev(`(()=>{const e=document.getElementById('f_${id}');e.value=${v};e.dispatchEvent(new Event('input'))})()`);
const press=async(k,ms=60)=>{await c.key(k);await c.sleep(ms);await c.key(k,false)};
for(let i=0;i<200;i++){await c.sleep(200);if(await c.ev("!!window.A&&!document.getElementById('loading')"))break}
await c.ev("void(A.gl.canvas.requestPointerLock=()=>Promise.reject(new Error('off in tests')))");
// Poison: 64 samples that are no numbers go where the engines go. ms until the engine is another one, what is heard then, and whether the music has played on.
async function poison(where){
 const before=await level();
 await c.ev(`(()=>{const ac=${AC},E=${S}.engine,b=ac.createBuffer(1,64,ac.sampleRate),s=ac.createBufferSource();b.getChannelData(0).fill(NaN);s.buffer=b;s.connect(E.mixer.air);window.ILL=E;window.CURED=0;const t=performance.now();window.EYE=setInterval(()=>{const e=${S}.engine;if(e&&e!==window.ILL){window.CURED=performance.now()-t;clearInterval(window.EYE)}},5);s.start()})()`);
 const back=await until('window.CURED>0',6000),ms=Math.round(await c.ev('window.CURED'));await c.sleep(1200);const after=await level(),I=await info();
 ok('sick '+where+': the engine is made anew within a second',back&&ms<1000,ms+' ms');ok('and is heard again',after>before-6&&after<before+9,`${before} dB, then ${after}, scene ${I.scene}, ${I.layers}`);
}
if(args.includes('sick')&&args.includes('still')){
 await c.ev('A.preset(0,true)');await press('KeyM');await until(`!!${S}.engine&&${AC}?.state==='running'`,20000);await until(`${S}.info.packs?.first==='there'`,90000);await c.sleep(6000);await poison('in a still view');await poison('and once more');
 const l=c.logs.filter(x=>/bad|anew|number/.test(x));say('the page says:',[...new Set(l)].join(' | ').slice(0,500));await c.close();console.log(bad.length?bad.length+' to look at: '+bad.join('; '):'All right');process.exit(bad.length?1:0);
}
if(want('still')){
 const music=async()=>+(await c.ev(`(async()=>{const T={ac:${AC}},m=${S}.engine?.mixer;if(!m)return -200;const a=T.ac.createAnalyser(),x=new Float32Array(32768);a.fftSize=32768;m.group.music.connect(a);let top=-200;for(let i=0;i<6;i++){await new Promise(d=>setTimeout(d,700));a.getFloatTimeDomainData(x);let s=0;for(const v of x)s+=v*v;top=Math.max(top,10*Math.log10(s/x.length+1e-20))}m.group.music.disconnect(a);return top})()`)).toFixed(1);
 await c.ev('A.preset(12,true)');ok('nothing is made or fetched before the button',await state()==='none'&&(await info()).packs===null,await state());
 const t0=Date.now();await press('KeyM');ok('M: the engine plays',await until(`!!${S}.engine&&${AC}?.state==='running'`,20000),((Date.now()-t0)/1000).toFixed(1)+' s, the first pack after '+(await until(`${S}.info.packs?.first==='there'`,40000)?((Date.now()-t0)/1000).toFixed(1)+' s':'never'));
 for(const [n,name] of [[12,'Nox Valley'],[0,'Last Light'],[8,'Eye of the Storm'],[2,'Deep Space']]){await c.ev(`A.preset(${n},true)`);await c.sleep(9000);const l=await level(),m=await music(),i=await info();ok('still view '+name,l>-55&&l<-15,`${l} dB, music ${m}, scene ${i.scene}, ${i.layers}, ${i.MB} MB, packs `+Object.entries(i.packs).filter(([,s])=>s==='there').map(([p])=>p).join(' '))}
 await c.ev('A.preset(12,true)');await c.sleep(8000);await c.ev(`window.WAS=${S}.engine`);await level(100);
 // Every tenth of a second from the still view into the flight, over the last .17 s each.
 await c.ev(`(()=>{const E=window.EAR,L=window.WAY=[];E.a.fftSize=8192;const x=new Float32Array(8192);window.TICK=setInterval(()=>{E.a.getFloatTimeDomainData(x);let s=0;for(const v of x)s+=v*v;L.push([performance.now(),10*Math.log10(s/8192+1e-20),A.flight.state])},100)})()`);
 await c.ev('void A.flight.enter()');await until('A.flight.state==="fly"',120000);await c.sleep(7000);const way=JSON.parse(await c.ev('clearInterval(window.TICK),JSON.stringify(window.WAY)')),same=await c.ev(`window.WAS===${S}.engine`),low=Math.min(...way.map(w=>w[1])),go=way.findIndex(w=>w[2]==='fly');
 ok('the flight takes it over without a gap',same&&low>-75,`the same engine ${same}, least ${low.toFixed(0)} dB, `+way.filter((_,i)=>i>=go-10&&(i-go)%8===0).map(w=>w[1].toFixed(0)).join(' '));
 await c.ev('void A.flight.exit()');await c.sleep(7000);const back=await level();ok('after the flight the still view is heard again',back>-55&&await state()==='running'&&await c.ev(`window.WAS!==${S}.engine`),back+' dB, scene '+(await info()).scene+', '+live.size+' nodes');
 await c.ev("Object.defineProperty(document,'hidden',{configurable:true,get:()=>true}),document.dispatchEvent(new Event('visibilitychange'))");await c.sleep(900);const hid=await state();await c.ev("Object.defineProperty(document,'hidden',{configurable:true,get:()=>false}),document.dispatchEvent(new Event('visibilitychange'))");ok('a hidden tab sleeps and wakes',hid==='suspended'&&await until(`${AC}?.state==='running'`),hid);
 await press('KeyM');await c.sleep(1800);ok('M again: it sleeps',await state()==='suspended'&&!await c.ev(`!!${S}.engine`),await state());
 const at=await c.ev('location.href');await c.send('Page.navigate',{url:at+(at.includes('?')?'&':'?')+'sound=old'});await c.sleep(1500);for(let i=0;i<300;i++){await c.sleep(200);if(await c.ev("!!window.A&&!document.getElementById('loading')").catch(()=>0))break}
 await press('KeyM');await c.sleep(2500);ok('?sound=old has the first score',await c.ev(`A.flight.T.master?.gain.value>.2&&!${S}.engine`),'master '+await c.ev('A.flight.T.master?.gain.value.toFixed(2)'));await c.close();console.log(bad.length?bad.length+' to look at: '+bad.join('; '):'All right');process.exit(bad.length?1:0);
}
// The flight begins without a gesture: a script calls it. So nothing may sound, and it has to say so.
await c.ev('void A.flight.enter()');await until('A.flight.state!=="load"',120000);say('flying:',await c.ev('A.flight.state'));
if(args.includes('sick')){
 await press('KeyW');await until(`!!${S}.engine&&${AC}?.state==='running'`);await c.sleep(6000);await c.key('KeyW');await c.sleep(2500);await poison('in flight');await c.key('KeyW',false);
}
if(want('hands')){
 ok('silent before the first gesture',await state()!=='running'&&await c.ev(S+'.blocked'),await state()+', blocked '+await c.ev(S+'.blocked'));
 await press('KeyW');ok('the first key wakes it',await until(`!!${S}.engine&&${AC}?.state==='running'`),await state());
 await c.sleep(6000);let i=await info();say('packs',JSON.stringify(i.packs),i.MB+' MB, worklet '+i.worklet+', layers '+i.layers);
 const rest=await level();ok('something is to be heard',rest>-75,rest+' dB');
 await c.key('KeyW');await c.sleep(4000);const go=await level();await c.key('ShiftLeft');await c.sleep(2500);const burn=await level();await c.key('ShiftLeft',false);await c.key('KeyW',false);ok('thrust and burner are louder',go>rest+4&&burn>go+2.5,`${rest} ${go} ${burn} dB`);
 if(!poor.includes('nothing')){const heard=await c.ev(`(async()=>{const T={ac:${AC}},m=${S}.engine.mixer,a=T.ac.createAnalyser(),x=new Float32Array(32768);a.fftSize=32768;m.group.music.connect(a);let top=-200;for(let i=0;i<14;i++){await new Promise(d=>setTimeout(d,700));a.getFloatTimeDomainData(x);let s=0;for(const v of x)s+=v*v;top=Math.max(top,10*Math.log10(s/x.length+1e-20))}m.group.music.disconnect(a);return top})()`),i=await info();ok('music plays, far below',heard>-75&&heard<-35,heard.toFixed(1)+' dB, scene '+i.scene)}
 // Sliders, in the menu.
 await press('Escape');await c.sleep(900);const paused=await c.ev('document.body.classList.contains("held")'),low=await level();ok('the pause is quiet, but not dead',paused&&low<burn-15&&low>-90,`${low} dB, paused ${paused}`);
 await set('master',1);const up=await level(900);await set('master',.2);const down=await level(900);ok('a slider can be heard in the pause',up>low+8&&down<up-15,`${up} ${down} dB`);await set('master',.8);
 for(const k of ['engine','environment','mechanical','interface','music']){await set(k,.3);await c.sleep(30)}const v=JSON.parse(await c.ev(`JSON.stringify(${S}.levels)`));ok('five sliders for the parts',['engine','environment','mechanical','interface','music'].every(k=>v[k]===.3),JSON.stringify(v));for(const k of ['engine','environment','mechanical','interface','music'])await set(k,.8);
 await c.sleep(1700);await press('Escape');await c.sleep(900);const back=await level();ok('and it comes back',back>low+5||back>-60,back+' dB');
 await press('KeyM');await c.sleep(1000);ok('muted it sleeps',await state()==='suspended'&&!await c.ev(`!!${S}.engine`),await state());await press('KeyM');ok('and wakes',await until(`!!${S}.engine&&${AC}?.state==='running'`),(await level(1500))+' dB');
 const before=await level();const hide=on=>c.ev(`(()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>${on}});document.dispatchEvent(new Event('visibilitychange'))})()`);
 await hide(true);await c.sleep(900);ok('a hidden tab is silent and sleeps',await state()==='suspended',await state());await hide(false);await until(`${AC}?.state==='running'`);if(await c.ev('document.body.classList.contains("held")'))await press('Escape');const again=await level(1500);ok('and comes back',await state()==='running'&&Math.abs(again-before)<14,before+' dB, then '+again);
 await c.ev('void A.flight.exit()');await c.sleep(3400);ok('after the flight the context sleeps',await state()==='suspended'&&!await c.ev(`!!${S}.engine`),await state()+', '+live.size+' nodes');
}else{await press('KeyW');await until(`!!${S}.engine`)}
if(want('again')){
 const kinds=()=>{const k={};for(const t of live.values())k[t]=(k[t]||0)+1;return k},seen=[];let early;await c.ev('void A.flight.exit()');await c.sleep(3200);
 for(let k=0;k<times;k++){await c.ev('void A.flight.enter()');await until('A.flight.state==="fly"');await press('KeyW');const on=await until(`!!${S}.engine&&${AC}?.state==='running'`);await c.sleep(700);const n=live.size,mb=(await info()).MB;await c.ev('void A.flight.exit()');await c.sleep(3100);await c.send('HeapProfiler.collectGarbage');await c.sleep(200);seen.push([on?1:0,n,live.size,mb,await state()]);if(k===1)early=kinds()}
 const late=kinds(),more=Object.keys(late).filter(k=>late[k]>(early?.[k]||0)).map(k=>k+' +'+(late[k]-(early?.[k]||0)));if(more.length)say('     left behind since the second time:',more.join(', '));
 const a=seen[1]||seen[0],b=seen.at(-1);ok(times+' times in and out: nodes and memory stay',b[2]<=a[2]*1.1+10&&b[3]<=a[3]+9&&seen.every(s=>s[0]&&s[4]==='suspended'),seen.map(s=>`${s[1]}/${s[2]} ${s[3]}`).join(', '));
}
if(want('round')){
 if(await c.ev('A.flight.state')!=='fly'){await c.ev('void A.flight.enter()');await until('A.flight.state==="fly"');await press('KeyW');await until(`!!${S}.engine`)}
 for(const n of args.find(a=>a.startsWith('round')).split('=')[1].split(',').map(Number)){
  if(!await c.ev(`A.travel(${n})`)){ok('to place '+n,false,'no way');continue}
  const seen={},MB=[];let most=0;for(let k=0;k<60&&await c.ev('A.trip.on');k++){const l=await level(600),p=await c.ev('A.trip.phase')||'before',i=await info();(seen[p]??=[]).push(l);MB.push(i.MB);most=Math.max(most,i.voices)}
  const there=await level(1500),i=await info();ok('to '+await c.ev('A.trip.to.name'),!await c.ev('A.trip.on')&&Math.max(...MB)<=100.5,Object.entries(seen).map(([p,l])=>p+' '+Math.min(...l).toFixed(0)+(l.length>1?' to '+Math.max(...l).toFixed(0):'')).join(', ')+', there '+there.toFixed(0)+' dB; '+Math.max(...MB)+' MB, '+most+' voices, packs '+Object.entries(i.packs).filter(([,s])=>s==='there').map(([p])=>p).join(' '));
 }
 const f=c.logs.filter(l=>/sound|audio|go on with/i.test(l)&&!/not allowed to start/.test(l));ok('no sound has failed',!f.length,f.slice(0,3).join(' | ').slice(0,600));
}
if(want('crash')){
 if(await c.ev('A.flight.state')!=='fly'){await c.ev('void A.flight.enter()');await until('A.flight.state==="fly"');await press('KeyW');await until(`!!${S}.engine`)}
 for(const [on,x,z,way,down,speed] of [['rock',500,1700,70,34,320],['ice',-2150,-1150,20,48,200],['sea',139502,-54932,0,50,200],['lava',-10800,6300,0,50,185]]){
  const a=way/57.29578,b=-down/57.29578,v=[Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)].map(k=>+(k*speed).toFixed(2));
  // Held where it will strike until the ground is there, then nine tenths of a second back and on its way.
  const got=JSON.parse(await c.ev(`(async()=>{const T=A.flight.T,L=T.lost,own=L.push,told=[],heard=[],V=${S}.engine.voices,wait=s=>new Promise(d=>setTimeout(d,1000*s)),k=T.craft,v=[${v}],put=t=>{const y=T.surfaceAt(${x},${z})+1;k.p=[${x}-v[0]*t,y-v[1]*t+(t?0:60),${z}-v[2]*t];k.yaw=k.aimYaw=${a};k.pitch=k.aimPitch=${b};k.last.p=[...k.p];k.last.yaw=k.yaw;k.last.pitch=k.pitch;k.v=t?[...v]:[0,0,0]};
   T.trip.on=false;T.restart(null,0,{craft:[${x},400,${z}],heading:${a},tip:${b}});const pin=setInterval(()=>put(0),8);await wait(2.5);clearInterval(pin);
   L.push=function(...E){for(const e of E)told.push([e.type,${AC}.currentTime,e,[...T.view.p]]);return own.apply(this,E)};V.tally=(n,l,s,t)=>heard.push([n,+l.toFixed(1),t]);
   put(.9);const hold=setInterval(()=>{if(told.some(e=>e[0]==='crash')){clearInterval(hold);return}k.v=[...v];k.pitch=k.aimPitch=${b}},8);await wait(10);clearInterval(hold);L.push=own;V.tally=null;
   const hit=told.find(e=>e[0]==='crash'),t0=hit?.[1]??0,d=hit?Math.hypot(...hit[2].at.map((q,i)=>q-hit[3][i])):0;
   return JSON.stringify({d,force:hit?.[2].force,told:told.filter(e=>e[1]>=t0).map(e=>e[0]),heard:heard.filter(h=>h[2]>=t0-.01).map(([n,l,t])=>[n,l,+(t-t0).toFixed(2)])})})()`)),n=k=>got.told.filter(e=>e===k).length;
  ok('a crash into '+on,got.force>0&&got.heard.some(h=>h[0]==='hit_heavy'&&h[2]<.5)&&got.heard.some(h=>h[0]==='blast_near'&&h[2]<.5)===(on!=='sea'),`${(got.force||0).toFixed(0)} m/s, lens ${got.d.toFixed(0)} m off; ${n('debris')} parts strike, ${n('splash')+n('throw')} go under, repaired ${n('repair')}`);
  say('     ',got.heard.slice(0,16).map(([k,l,t])=>`${t} ${k} ${l}`).join(', ')+' ... '+got.heard.length+' sounds in 9 s');
 }
}
if(want('storm')){
 if(await c.ev('A.flight.state')!=='fly'){await c.ev('void A.flight.enter()');await until('A.flight.state==="fly"');await press('KeyW');await until(`!!${S}.engine`)}
 const cruise=async p=>{await c.ev(`A.flight.T.trip.on=false,A.flight.T.restart(null,0,{craft:[${p}],heading:2,tip:0})`);await c.key('KeyW');await c.sleep(9000);const l=[];for(let k=0;k<8;k++)l.push(10**(await level()/10));await c.key('KeyW',false);return 10*Math.log10(l.reduce((a,b)=>a+b)/8)},calm=await cruise([0,1500,-3000]);
 await c.ev(`(()=>{const E=${S}.engine,own=E.event,T=window.THUNDER={told:[],heard:[]};E.event=(n,d)=>{if(n==='thunder')T.told.push([${AC}.currentTime,Math.hypot(...d.p.map((q,i)=>q-A.flight.T.view.p[i]))]);own(n,d)};E.voices.tally=(n,l,s,t)=>{if(/ash_thunder|blast_far|eruption_far/.test(n))T.heard.push([n,+l.toFixed(1),t])}})()`);
 const wild=await cruise([-88120,3300,-124600]);await c.sleep(20000);const T=JSON.parse(await c.ev('JSON.stringify(window.THUNDER)')),i=await info(),t0=T.told[0]?.[0]||0;await c.ev(`${S}.engine.voices.tally=null`);
 ok('the storm is louder than a calm cruise',wild>calm+3,`${calm.toFixed(1)} and ${wild.toFixed(1)} dB, ${i.layers}, ${i.MB} MB, scene ${i.scene}`);
 ok('its lightning has thunder',T.heard.length>2,`${T.told.length} flashes within 30 km, first: `+T.told.slice(0,6).map(([t,d])=>`${(t-t0).toFixed(1)} s ${(d/1000).toFixed(0)} km`).join(', ')+'; heard: '+T.heard.slice(0,8).map(([n,l,t])=>`${(t-t0).toFixed(1)} s ${n} ${l}`).join(', '));
}
if(want('cost')){
 if(await c.ev('A.flight.state')!=='fly'){await c.ev('void A.flight.enter()');await until('A.flight.state==="fly"');await press('KeyW');await until(`!!${S}.engine`)}
 await c.ev(`(()=>{const E=${S}.engine,f=E.frame,w=window.COST=[];E.frame=(...a)=>{const t=performance.now();f(...a);w.push(performance.now()-t)}})()`);await c.key('KeyW');await c.key('ShiftLeft');
 const cap=[];for(let k=0;k<24;k++){await c.sleep(500);const r=await c.send('WebAudio.getRealtimeData',{contextId:ctx});if(r.result?.realtimeData)cap.push(r.result.realtimeData.renderCapacity*100)}await c.key('KeyW',false);await c.key('ShiftLeft',false);
 cap.sort((a,b)=>a-b);const w=JSON.parse(await c.ev('JSON.stringify(window.COST)')).sort((a,b)=>a-b);
 ok('audio thread: median below 25 %, never above 60 %',cap.length&&cap[cap.length>>1]<25&&cap.at(-1)<60,`median ${cap[cap.length>>1]?.toFixed(1)} %, most ${cap.at(-1)?.toFixed(1)} % (${cap.length} readings)`);
 ok('main thread: .3 ms a frame, worst 2',w.reduce((a,b)=>a+b,0)/w.length<.3&&w[w.length*.995|0]<2,`mean ${(w.reduce((a,b)=>a+b,0)/w.length).toFixed(3)}, 99 % ${w[w.length*.99|0].toFixed(2)}, worst ${w.at(-1).toFixed(2)} ms of ${w.length} frames`);
}
const l=[...new Set(c.logs)].filter(l=>!/pointer lock|favicon|off in tests/i.test(l));if(l.length)console.log('LOGS',l.slice(0,12).join('\n').slice(0,3000));
await c.close();console.log(bad.length?bad.length+' to look at: '+bad.join('; '):'All right');process.exit(bad.length?1:0);

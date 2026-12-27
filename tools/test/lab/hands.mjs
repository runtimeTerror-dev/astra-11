import {fly,S,trail} from './lib.mjs';
// A player who presses everything, everywhere. Watched: exceptions, numbers that are none, keys that stay, states without a way out, settings not given back.
const seed=+process.argv[2]||1,secs=+process.argv[3]||400,hz=[60,82.5,144,165,30][seed%5];
let r_=seed*7919+13;const R=()=>{r_=Math.imul(r_^r_>>>15,2246822507);r_=Math.imul(r_^r_>>>13,3266489909);return ((r_^=r_>>>16)>>>0)/4294967296},pick=a=>a[Math.floor(R()*a.length)];
const P=await fly({w:pick([1024,1280,900]),h:pick([600,720]),dpr:pick([1,1.25,2]),hz,quiet:true,lockDelay:pick([0,40,200]),lockPause:pick([0,1200]),store:{'astra-flight':JSON.stringify({routes:2,prefs:{fps:pick([0,1,30]),scale:pick([0,0,.68])}})}});
const log=[],did=x=>{log.push((P.time/1000).toFixed(1)+' '+x+'  ['+(()=>{const s=S(P);return s.state+(s.paused?' paused':'')+' '+s.stage+(s.on?' on':'')+(s.gone?' in':'')+(s.trip?' trip':'')+' r'+s.r})()+']');if(log.length>60)log.shift()};
const report=(t,x)=>{found.set(t,(found.get(t)||0)+1);if(found.get(t)<=2)console.log('!! seed '+seed+' '+t+'\n   '+(x||'')+'\n   '+log.slice(-9).join('\n   '))},found=new Map();
let kept=null;const plain=()=>{const {time,burst,pitch,yaw,roll,zoom,x,y,follow,horizon,ground,moon,...s}=P.s;return JSON.stringify(s)};
const KEYS='KeyW KeyA KeyS KeyD KeyQ KeyE KeyR KeyV KeyG KeyC KeyH KeyP KeyF KeyM KeyX Space ShiftLeft ControlLeft Tab Escape Enter ArrowUp ArrowLeft Digit1 KeyN KeyK'.split(' ');
P.trace=true;P.onSoft=(k,m)=>{if(/spin|eyeForm is/.test(k)){const s=S(P);console.log('SOFT at '+(P.time/1000).toFixed(2)+' '+m+'\n   '+JSON.stringify(s)+'\n   abyss '+P.ev('JSON.stringify({r:abyss.r,h:abyss.h,S:abyss.S&&{p:abyss.S.p,u:abyss.S.u},slow:abyss.slow,own:abyss.own,eye:abyss.eye,view:view.p,craft:craft.p})')+'\n   '+log.slice(-6).join('\n   ')+'\n   '+trail(Error('in')))}};
const start=plain();kept=start;
const check=w=>{const q=P.ev('({p:[...craft.p,...craft.v,craft.yaw,craft.pitch,craft.roll,craft.energy,craft.power],v:[...view.p,...view.axes.flat(),view.wide],a:[abyss.r,abyss.slow,abyss.own,abyss.far,abyss.pull,abyss.sight],h:[hurt.shield,hurt.skin,hurt.frame,hurt.electric],s:[s.light,s.glow,s.sensor,s.time,s.fade],t:[tale.t]})');
 for(const k in q)if(q[k].some(x=>!Number.isFinite(x)))report('not a number in '+k,JSON.stringify(q[k])+' '+w);
 while(P.errors.length){const e=P.errors.shift();report('EXCEPTION '+(e.err?.message||e.err),trail(e.err))}
 const s=S(P);if(s.state==='fly'&&!s.paused&&P.held.size===0&&s.keys)report('keys that stay',s.keys);
 if(s.state==='fly'&&s.paused&&(s.keys||s.left||s.right))report('keys while paused',JSON.stringify(s));
 if(s.state==='off'&&plain()!==kept)report('settings not given back','  '+kept+'\n   '+plain());
 if(s.state==='off'&&P.doc.lock)P.offLock=(P.offLock||0)+1;else P.offLock=0;if(P.offLock===20)report('pointer caught in the still view','');
 if(s.state==='off'&&(P.$('ui').inert!==!P.ev('visible')))report('the panel is dead in the still view','');
 for(const t of P.texts)if(/NaN|undefined|Infinity/.test(t.t))report('words: '+t.t,'');
 if(P.rafs!==undefined&&P.rafs===0&&!P.doc.hidden)report('no frame asked for any more','');
};
const T0=P.time,stay=x=>P.frame(Math.max(1,Math.round(x*hz)));
while((P.time-T0)/1000<secs){
 const s=S(P),x=R();
 if(s.state==='off'){
  if(x<.35){const c=P.$('chi');c.value=pick([.998,-.998,.9,.5,-.5,.05,0]);P.fire(c,'input',{});did('spin '+c.value);kept=plain()}
  else if(x<.45){P.down('KeyK');P.up('KeyK');did('K');kept=plain()}
  else if(x<.55){const c=P.$('rate');c.value=pick([.01,.2,.56,2,4]);P.fire(c,'input',{});did('rate '+c.value);kept=plain()}
  else if(x<.62){for(const k of ['light','glow','sensor']){const c=P.$(k);c.value=pick([.15,.4,1]);P.fire(c,'input',{})}did('light');kept=plain()}
  else if(x<.70){P.down('Space');P.up('Space');did('Space: play '+P.ev('playing'))}
  else{P.down('KeyN');P.up('KeyN');await stay(.1);kept=plain();P.down('Enter');P.up('Enter');did('enter');await stay(pick([0,.02,.1,1.5]))}
  await stay(.1);check('off');continue;
 }
 if(s.state==='load'){if(x<.4){P.down('Escape');P.up('Escape');did('cancel')}else await stay(.3);check('load');continue}
 if(x<.10&&!s.on&&!s.paused&&s.stage==='fly'&&!P.ev('view.leaving')){const o={r:pick([.34,.5,.7,1.05,1.5,2.4,3.8]),h:pick([-.6,-.05,.02,.3,.9]),phi:R()*6.28,way:[0,(R()-.4),-R()*1.5]};if(o.r<P.ev('kerr.outer*1.1'))o.r=P.ev('kerr.outer')*1.2;P.ev('gasHere=null');P.ev('abyssAt('+JSON.stringify(o)+')');did('at the hole '+JSON.stringify(o));if(R()<.6){P.press('KeyV');did('V')}await stay(.4)}
 else if(x<.42){const k=pick(KEYS),long=R()<.35;did('key '+k+(long?' held':''));P.down(k);await stay(long?R()*2.5:.05);P.up(k)}
 else if(x<.50){const b=pick([0,0,1,2]);did('button '+b);P.mouse('mousedown',{button:b});await stay(R()*1.2);P.mouse('mouseup',{button:b})}
 else if(x<.58){did('mouse');for(let i=0;i<12;i++){P.move((R()-.5)*160,(R()-.5)*90);await P.frame()}}
 else if(x<.61){did('wheel');P.mouse('wheel',{deltaY:(R()-.5)*300})}
 else if(x<.64){did('focus lost');P.blur();await stay(R()*2);P.refocus()}
 else if(x<.67){did('tab hidden');P.hide();await stay(R()*2);P.unhide()}
 else if(x<.70){const w=pick([1024,1280,820,1600]),h=pick([600,720,900]);did('window '+w+' x '+h);P.resize(w,h)}
 else if(x<.80&&s.paused){const all=P.$('hold').querySelectorAll('button').filter(b=>!b.disabled&&b.id!=='leave'),b=pick(all);did('menu: '+(b.id||b.textContent.slice(0,22)));b.click()}
 else if(x<.815){did('Leave');if(!s.paused&&!P.ev('view.leaving')){P.down('Escape');P.up('Escape');await stay(.1)}if(S(P).paused)P.$('leave').click()}
 else if(x<.86){did('full screen left');if(P.doc.full)P.document.exitFullscreen()}
 else if(x<.90&&(s.stage==='far'||s.stage==='hulk')){const k=P.$('flight').children.find(e=>e.tagName==='BUTTON');if(k){did('the offer');k.click()}}
 else await stay(R()*4);
 await stay(.05);check('fly');
}
// From wherever it ended: out, and the settings are back.
for(let i=0;i<4&&P.A.flight.state!=='off';i++){if(S(P).paused||P.A.flight.state==='load')0;else{P.down('Escape');P.up('Escape');await stay(.1)}if(P.A.flight.state==='load'){P.down('Escape');P.up('Escape')}else if(S(P).paused)P.$('leave').click();await stay(6)}
if(P.A.flight.state!=='off')report('no way out',JSON.stringify(S(P)));check('end');
console.log('#### seed '+seed+' '+hz+' Hz '+P.w+'x'+P.h+': '+((P.time-T0)/1000).toFixed(0)+' s of play, '+(found.size?[...found].map(([k,v])=>v+'x '+k).join('; '):'nothing')+'\n   soft: '+[...P.softs].map(([k,v])=>v.n+'x '+v.first).join(' | ').slice(0,700));
process.exit(0);

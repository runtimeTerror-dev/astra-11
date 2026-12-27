// The panel with a controller in the hands: signs, the ring of Double Boost, the pages of the menu, in three sizes of the window.
//   W=1707 H=1067 node tools/test/turn.mjs 150 node tools/test/fly.mjs tools/test/scenes/panel.mjs [out]      ONLY=still,fly,menu,sizes,keys  picks parts
import {simPad} from '../simpad.mjs';
const only=(process.env.ONLY||'').split(',').filter(Boolean),want=k=>!only.length||only.includes(k);
// His own controller, as Chrome names it over Bluetooth.
const ELITE='Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b22)';
export const options={early:simPad({id:ELITE}),before:async c=>{await c.sleep(500);await c.ev("__pad.stick('left',.9,0)");await c.sleep(120);await c.ev('__pad.rest()');await c.sleep(500);const to=n=>c.shot((process.env.OUT||'.test/fly')+'/'+n+'.jpg',93);if(want('still'))await to('still');
 // By the button of the controller into flight, with the picture that waits.
 if(want('load')){await c.ev("void(A.gl.canvas.requestPointerLock=()=>Promise.reject(new Error('off in tests')))");await c.ev('__pad.tap(0,120)');for(let i=0;i<40&&await c.ev('A.flight.state')==='off';i++)await c.sleep(25);await c.sleep(120);await to('load');console.log('  loads '+await c.ev('A.flight.state'))}}};
// Every text and every sign in the menu as the browser has laid it out: what lies over something else, sticks out of its button or out of the frame.
const LAID=`(()=>{const hold=document.getElementById('hold'),F=hold.querySelector('section').getBoundingClientRect(),z=F.width/hold.querySelector('section').offsetWidth,out=[],seen=n=>n.checkVisibility({visibilityProperty:true,opacityProperty:true});
 for(const part of [hold.querySelector('header'),document.getElementById('leaf'),hold.querySelector('footer')]){
  const all=[],w=document.createTreeWalker(part,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){const t=n.textContent.trim(),e=n.parentElement;if(!t||e.tagName==='OPTION'||!seen(e))continue;const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects())if(q.width>1)all.push({t:t.slice(0,40),x0:q.left,x1:q.right,y0:q.top+3*z,y1:q.bottom-3*z,e})}
  for(const e of part.querySelectorAll('svg.g,select,input'))if(seen(e)){const q=e.getBoundingClientRect();all.push({t:'<'+(e.getAttribute('aria-label')||e.id||e.tagName)+'>',x0:q.left+1,x1:q.right-1,y0:q.top+2,y1:q.bottom-2,e})}
  for(let i=0;i<all.length;i++){const a=all[i];
   if(a.x0<F.left+6||a.x1>F.right-6)out.push('OUT '+a.t);const b=a.e.closest('button,kbd');if(b){const q=b.getBoundingClientRect();if(a.x0<q.left-1||a.x1>q.right+1||a.y0<q.top-1||a.y1>q.bottom+1)out.push('STICKS OUT '+a.t)}
   for(let j=i+1;j<all.length;j++){const c=all[j];if(Math.min(a.x1,c.x1)-Math.max(a.x0,c.x0)>2&&Math.min(a.y1,c.y1)-Math.max(a.y0,c.y0)>2)out.push('OVER '+a.t+' | '+c.t)}}
  if(part.id==='leaf'&&part.scrollWidth>part.clientWidth+1)out.push('WIDER than the page by '+(part.scrollWidth-part.clientWidth));
 }
 return JSON.stringify([...new Set(out)])})()`;
// Where everything stands: it must not move when the hands change over from the controller to the keys and back.
const STAND="JSON.stringify([...document.querySelectorAll('#hold :is(h2,h3,p,button,label,input,select,output,#g_art,.group,.move,.sign,.row),#brief,#brief :is(div,.sign),#fly,#fly *')].map(e=>{const r=e.getBoundingClientRect();return [(e.id||e.className?.baseVal||e.className||e.tagName)+' '+(e.textContent||'').trim().slice(0,24),r.left,r.top,r.width,r.height].map(x=>x.toFixed?+x.toFixed(1):x)}))";
const moved=(a,b)=>a.map((x,i)=>[x,b[i]]).filter(([x,y])=>!y||[1,2,3,4].some(k=>Math.abs(x[k]-y[k])>.6)).map(([x,y])=>x[0]+' '+x.slice(1)+' -> '+(y?y.slice(1):'gone'));
// Is everything reachable by the cross from where one begins, and is what is chosen always in sight?
const WALK=`(async()=>{const T=A.flight.T;
 const wait=ms=>new Promise(r=>setTimeout(r,ms)),name=e=>(e.id||e.getAttribute('data-does')||e.getAttribute('data-key')&&'key '+e.getAttribute('data-key')||e.getAttribute('data-button')&&'button '+e.getAttribute('data-button')||e.textContent.trim().slice(0,30)||e.type)+'';
 const out={},L=document.getElementById('leaf');L.scrollBy=o=>{L.scrollTop+=o.top}; // at once, a hand would wait for it
 for(const p of ['go','set','pad','keys']){
  T.turnTo(p,true);await wait(60);const all=T.room(),seen=new Set(),todo=[document.getElementById('f_resume')];seen.add(todo[0]);
  while(todo.length){const e=todo.pop();for(const [x,y] of [[0,-1],[0,1],[-1,0],[1,0]]){if(x&&(e.type==='range'||e.tagName==='SELECT'))continue;e.focus({preventScroll:true});T.toward(x,y);const n=document.activeElement;if(!seen.has(n)&&all.includes(n)){seen.add(n);todo.push(n)}}}
  const lost=all.filter(e=>!seen.has(e)).map(name);
  // Down through the page as a hand would do it, and up again.
  let hidden=[];L.scrollTop=0;all.find(e=>e.closest('#leaf'))?.focus({preventScroll:true});let steps=0;
  for(const [dir,n] of [[1,60],[-1,60]])for(let i=0;i<n;i++){const was=document.activeElement;T.toward(0,dir);if(document.activeElement===was)break;steps++;await wait(20);const e=document.activeElement;if(!e.closest('#leaf'))break;const a=L.getBoundingClientRect(),b=e.getBoundingClientRect();if(b.top<a.top-1||b.bottom>a.bottom+1)hidden.push(name(e))}
  out[p]={all:all.length,lost,steps,hidden};
 }
 delete L.scrollBy;T.turnTo('go',true);return JSON.stringify(out)})()`;
export default async f=>{
 const P=x=>f.ev('__pad.'+x),st=()=>f.T("JSON.stringify({by:T.hand.by,e:Math.round(T.craft.energy),ph:T.craft.burst.phase,lk:T.craft.burst.locked,o:+T.craft.over.toFixed(2),l:+T.craft.lasts.toFixed(1),v:Math.round(T.craft.speed),leaf:document.querySelector('#tabs [aria-selected=true]')?.textContent,at:document.activeElement?.textContent?.slice(0,30)||document.activeElement?.id})"),say=async n=>console.log('  '+n+' '+await st());
 const size=(w,h,z=1)=>f.c.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:z,mobile:false});
 await f.run("T.prefs.scale='.52';T.gov.scale=.52");await f.hud(true);
 if(want('fly')){
  await f.sleep(900);await f.shot('0_start');
  await f.at('valley',{speed:170,wait:1.2});await P('button(7,1)');await f.sleep(500);await say('gas');
  for(let i=0;i<3;i++){await P('button(4,1)');await f.sleep(900);if(i===2){await f.shot('1_boost_hint');await say('boost')}await P('button(4,0)');await f.sleep(700)}
  await P('tap(4,70)');await f.sleep(160);await P('button(4,1)');await f.sleep(330);await f.shot('2_double');await f.sleep(900);await f.shot('3_double');await say('double');
  await f.run('T.craft.energy=21');await f.sleep(500);await f.shot('4_low');await say('low');await f.run('T.craft.energy=1.5');await f.sleep(1100);await f.shot('5_empty');await say('empty');await P('button(4,0)');await f.sleep(900);await f.run('T.craft.energy=22');await f.sleep(200);await f.shot('6_fills');
  await f.run('T.craft.energy=29.7');await f.sleep(350);await f.shot('7_gleam');await say('again');await f.run('T.craft.energy=70');await f.sleep(300);await f.shot('8_part');
  await P('rest()');
 }
 if(want('vain')){ // asked for before there is enough of it
  await f.at('valley',{speed:170,wait:1});await P('button(7,1)');await f.run('T.craft.energy=9;T.craft.burst.locked=true');await f.sleep(300);await P('tap(4,70)');await f.sleep(160);await P('button(4,1)');await f.sleep(110);await f.shot('v0_vain');await f.sleep(200);await f.shot('v1_vain');await P('rest()');
 }
 if(want('lost')){ // the controller goes in flight, comes back, and is gone again while the menu is open
  await f.at('valley',{speed:170,wait:1});await P('button(7,1)');await f.sleep(400);await P('plug(false)');await f.sleep(700);await f.shot('l0_lost');const head=()=>f.ev("document.querySelector('#hold header h2').textContent");console.log('  lost: '+await head());
  await P('plug(true)');await P('rest()');await P('tap(13,60)');await f.sleep(500);console.log('  back: '+await head()+', the menu is open: '+await f.T('T.paused'));await f.shot('l1_back');await P('tap(8,80)');await f.sleep(300);console.log('  View closes the map: '+!await f.T('T.paused'));if(await f.T('T.paused')){await P('tap(9,80)');await f.sleep(300)}
 }
 if(want('comes')){ // the next course: named by a touch, begun by holding
  await f.at('valley',{speed:120,wait:1});await f.run("Object.assign(T.coming,{name:'Canyon Run',part:0,at:performance.now()/1000})");await f.sleep(250);await f.shot('n0_named');await f.run("Object.assign(T.coming,{part:.6,at:performance.now()/1000})");await f.sleep(120);await f.shot('n1_held');await f.run("T.coming.name=''");
 }
 if(want('heat')){ // so fast in the air that the hull glows: which boost burns has still to be read
  await f.at('valley',{speed:170,wait:1});await f.run('T.craft.p[1]+=2600;T.craft.v=T.craft.v.map(x=>x*7);T.craft.aimPitch=.12');await P('button(7,1)');await P('button(4,1)');await f.sleep(1500);await f.shot('x0_boost');await P('button(4,0)');await f.sleep(900);await f.shot('x1_hot');
  await P('tap(4,70)');await f.sleep(160);await P('button(4,1)');await f.sleep(1500);await f.shot('x2_double');await P('rest()');
 }
 if(want('sharp')){ // on a screen like his: 2560x1600 at one and a half
  await size(1707,1067,1.5);await f.sleep(1500);await f.at('valley',{speed:170,wait:1.2});await P('button(7,1)');await P('tap(4,70)');await f.sleep(160);await P('button(4,1)');await f.sleep(1300);await f.shot('d0_double');await P('rest()');await P('tap(9,80)');await f.sleep(700);
  await f.ev("document.getElementById('t_pad').click()");await f.sleep(400);await f.shot('d1_pad');await f.ev("document.getElementById('t_keys').click()");await f.sleep(300);await f.shot('d2_keys');await P('tap(9,80)');await size(f.w,f.h);await f.sleep(900);
 }
 if(want('seat')){
  await f.at('valley',{speed:200,wait:1});await P('button(7,1)');await P('tap(3,80)');await f.sleep(1500);await f.shot('c0_seat');await P('button(4,1)');await f.sleep(900);await f.shot('c1_boost');await P('button(4,0)');await f.sleep(500);
  await P('tap(4,70)');await f.sleep(160);await P('button(4,1)');await f.sleep(1100);await f.shot('c2_double');await say('seat');await P('rest()');await f.sleep(200);await P('tap(3,80)');await f.sleep(900);
 }
 if(want('hole')){
  await f.run('T.abyssAt({r:2.4,h:.09,phi:1.2,way:[0,.35,-.15],yaw:.4,pitch:-.05})');await f.sleep(2600);await f.shot('h0_near');await P('button(7,1)');await P('button(4,1)');await f.sleep(1200);await f.shot('h1_boost');await P('button(4,0)');await f.sleep(300);
  await P('tap(4,70)');await f.sleep(160);await P('button(4,1)');await f.sleep(1300);await f.shot('h2_double');await say('hole');await P('rest()');await P('tap(2,80)');await f.sleep(900);await f.shot('h3_free');
  await f.run("T.lost.push({type:'end',by:'gas'});T.hurt.dead=true");await f.sleep(4500);await f.shot('h4_end');await f.sleep(4000);await f.shot('h5_end');await say('end');await P('tap(2,80)');await f.sleep(2500);await f.shot('h6_again');
 }
 if(want('trip')){await f.at('valley',{speed:60,wait:.6});await f.run('T.travel(5)');await f.sleep(1800);await f.shot('t0_trip');await P('tap(2,80)');await f.sleep(700);await f.shot('t1_taken');await f.run('T.chooseCourse(1)');await f.sleep(1500);await f.shot('t2_course');await f.run('T.chooseCourse(0)')}
 if(want('menu')){
  await P('tap(9,80)');await f.sleep(700);await say('halted');await f.shot('m0_places');
  await P('tap(5,80)');await f.sleep(300);await f.shot('m1_settings');await P('tap(5,80)');await f.sleep(350);await say('page');
  await P("stick('left',.7,-.45)");await P('button(7,.6)');await P('button(0,1)');await f.sleep(200);await f.shot('m2_pad');await P('rest()');await P('tap(5,80)');await f.sleep(300);await f.shot('m3_keys');await say('keys');
 }
 if(want('laid')){
  if(!await f.T('T.paused')){await P('tap(9,80)');await f.sleep(500)}let n=0;
  for(const [w,h] of [[1024,600],[1280,720],[1366,768],[1707,1067],[1920,1080],[2560,1440],[3840,2160]]){await size(w,h);await f.sleep(500);
   for(const p of ['t_go','t_set','t_pad','t_keys']){let was=null;for(const by of ['pad','keys']){await f.ev("(()=>{document.body.classList.toggle('pad',"+(by==='pad')+");document.getElementById('"+p+"').click()})()");await f.sleep(60);const l=JSON.parse(await f.ev(LAID)),at=JSON.parse(await f.ev(STAND));if(was)l.push(...moved(was,at).map(x=>'JUMPS '+x));was=at;n+=l.length;if(l.length)console.log('  '+w+'x'+h+' '+by+' '+p+': '+l.length+'  '+l.slice(0,6).join('  ;  '))}}}
  console.log('  laid out: '+n+' things to look at');await f.ev("document.body.classList.add('pad')");await size(f.w,f.h);await f.sleep(400);
 }
 if(want('reach')){
  if(!await f.T('T.paused')){await P('tap(9,80)');await f.sleep(600)}let n=0;
  for(const [w,h] of [[1707,1067],[1024,600]]){await size(w,h);await f.sleep(700);const r=JSON.parse(await f.ev(WALK));
   for(const p in r){n+=r[p].lost.length+r[p].hidden.length;console.log('  '+w+'x'+h+' '+p+': '+r[p].all+' things, not reached: '+(r[p].lost.join(', ')||'none')+'; '+r[p].steps+' steps down and up, out of sight: '+(r[p].hidden.join(', ')||'never'))}}
  console.log('  reach: '+n+' wrong');await size(f.w,f.h);await f.sleep(400);
 }
 if(want('try')){
  if(!await f.T('T.paused')){await P('tap(9,80)');await f.sleep(500)}const to=id=>f.ev("(()=>{const e=document.getElementById('"+id+"')||document.querySelector('[data-does="+'"'+id+'"'+"]');e.scrollIntoView({block:'center'});e.focus();e.click()})()");
  await to('t_pad');await f.sleep(300);await to('g_try');await P('button(5,1)');await P('button(3,1)');await P("stick('right',.5,.6)");await f.sleep(160);await f.shot('y0_test');await P('rest()');await to('g_try');
  await to('left');await f.sleep(250);await f.shot('y1_stick');await P('tap(1,80)');await f.sleep(250);await to('4');await f.sleep(250);await f.shot('y2_button');await P('tap(1,80)');await f.sleep(250);
  await to('g_twice');await f.sleep(150);await P('tap(4,70)');await f.sleep(230);await P('tap(4,70)');await f.sleep(200);await P("stick('left',.35,-.55)");await f.sleep(100);await f.shot('y3_twice');await say('twice');await P('rest()');await P('tap(1,80)');await f.sleep(150);
  await f.ev("document.getElementById('leaf').scrollTop=9e3");await f.sleep(250);await f.shot('y4_below');
  // A stick that lies a little beside its middle, and one motor by itself.
  await P("stick('left',.07,-.05)");await f.ev("(()=>{const b=[...document.querySelectorAll('#p_pad button')].find(b=>/^Measure/.test(b.textContent));b.focus();b.click()})()");await f.sleep(500);await f.shot('y6_measures');await f.sleep(1900);await f.ev("document.getElementById('g_said').scrollIntoView({block:'center'})");await f.sleep(150);await f.shot('y7_measured');
  console.log('  middle: '+await f.ev("document.getElementById('g_said').textContent")+' '+await f.T('JSON.stringify(T.prefs.pad.centre)'));await P('rest()');
  await f.ev("(()=>{document.getElementById('leaf').scrollTop=9e3;const b=document.querySelectorAll('#g_motors button')[2];b.focus();b.click()})()");await f.sleep(330);await f.shot('y8_motor');console.log('  sent: '+await f.ev("JSON.stringify(__pad.sent.slice(-3))"));
  await f.ev("(()=>{document.getElementById('f_resume').focus()})()");await P('tap(15,70)');await f.sleep(250);await P('tap(15,70)');await f.sleep(250);await P('tap(0,70)');await f.sleep(300);await f.shot('y5_leave');console.log('  still there: '+await f.ev('A.flight.state'));await f.sleep(2700);
 }
 if(want('sizes'))for(const [w,h] of [[1024,600],[3840,2160]]){
  await size(w,h);await f.sleep(1500);if(!await f.T('T.paused')){await P('tap(9,80)');await f.sleep(500)}
  for(const p of ['t_go','t_set','t_pad','t_keys']){await f.ev("document.getElementById('"+p+"').click()");await f.sleep(250);await f.shot('s'+h+'_'+p)}
  await P('tap(9,80)');await f.sleep(900);await f.shot('s'+h+'_fly');
 }
 if(want('keys')){
  if(await f.T('T.paused')){await P('tap(9,80)');await f.sleep(500)}await size(f.w,f.h);await f.sleep(900);await f.c.key('KeyW',true);await f.sleep(200);await f.c.key('KeyW',false);await f.sleep(400);await say('keys');await f.shot('k0_fly');await f.c.key('Escape',true);await f.c.key('Escape',false);await f.sleep(500);
  for(const p of ['t_go','t_pad','t_keys']){await f.ev("document.getElementById('"+p+"').click()");await f.sleep(250);await f.shot('k_'+p)}
 }
};

// Between the page and the sound. Everything one hears is in engine.js; here is when, how loud, and from which files.
// The still views have it too, once their button is pressed: the same engine tells of a place without a craft (still.js). A flight that begins
// takes the engine over as it stands, with its music, and only what there is to hear changes. With ?sound=old the still views have the score of the
// first version, which falls silent while one flies and comes back as it was found.
import {address,asJson,has,letGo,load,traffic} from '../base/assets.js';
import {prefs,savePrefs} from '../base/prefs.js';
import {ac,active,ambience,compose,master,oldScore,s as picture,setSuspendTimer,soundOn,suspendTimer,toast} from '../page/observatory.js';
import {makeBank} from './bank.js';
import {createEngine} from './engine.js';
import {makeMusic,sceneOf} from './music.js';
import {makePacks} from './packs.js';
import {still} from './still.js';

const HOME=.285; // the level of the old score
export const sound=(()=>{
 const levels={},old=prefs.vol||{};
 // There was one slider for the whole world. It sets the two that took its place.
 for(const k of ['master','engine','environment','mechanical','interface','music']){const v=old[k]??(k==='environment'||k==='mechanical'?old.world:undefined);levels[k]=v>=0&&v<=1?+v:.8}
 // `turn` counts openings and closings, so that whatever was awaited for an older one gives up.
 let flying=false,held=false,blocked=false,engine=null,bank=null,packs=null,first=null,turn=0,entered=0,how=null,flown=false,leaving=null,home=null,homeOff=0,seen=null;
 const isOn=()=>prefs.sound!==false,later=ms=>new Promise(d=>setTimeout(d,ms));
 // ---- Recordings ----
 // The flight waits for the first of them, so a file that never answers must not hold it up: once nothing at all has come for twelve seconds, whoever still waits gives up.
 const hoping=new Set();let clock=0,bytes=0,dry=0;
 const watch=()=>{clock||=setInterval(()=>{dry=traffic.bytes===bytes?dry+1:0;bytes=traffic.bytes;if(dry>5)for(const no of hoping)no(Error('no answer'));if(!hoping.size){clearInterval(clock);clock=dry=0}},2000)};
 const file=f=>{const p='sound/'+f;return has(p)?new Promise((yes,no)=>{hoping.add(no);watch();load(p,4).then(yes,no).finally(()=>{hoping.delete(no);letGo(p)})}):Promise.reject(Error('there is no '+p))};
 // The first pack comes with the other files of the flight and needs no gesture. It never fails: what is missing is left out, and comes later (bank.js).
 // Without the list nothing can be asked for. So the list itself is asked for again, later and later, and then the engine is made anew.
 let listed=null,again=0,pause=1e4;
 const lists=()=>listed??=(async()=>{
  let list={cues:{}};try{list=asJson(await file('bank.json'));pause=1e4}catch(e){console.warn('Flight has no recordings:',e?.message||e);listed=first=null;again=performance.now()+(pause*=2)}
  bank=makeBank(list,file,{worklet:typeof AudioWorkletNode!=='undefined',gives:true});packs=makePacks(bank,{said:(n,there)=>{try{engine?.packed(n,there)}catch(e){failed(e)}}});
 })();
 const prepare=()=>first??=lists().then(()=>bank.loadPack('first'));
 async function relist(){if(listed||performance.now()<again)return;again=1e12;await prepare();const e=engine;if(!listed||!e)return;engine=null;e.fade(0,.2);setTimeout(()=>e.stop(),700);flying?open():rise()}
 // Whoever hears nothing has to know why: a line for the screen, once in every flight and every time the button of the still views is pressed.
 let told=false;
 function why(){if(told||!engine||!bank||bank.state('first')!=='there'&&listed)return '';told=true;return bank.MB(true)?'':bank.deaf?'No sound: this browser cannot play the recordings':'No sound yet: the recordings have not come'}
 // Stems that are not there are left out by the music itself. Without any there is none.
 const stem=n=>'sound/music/'+n+'.ogg',song=(c,m)=>has(stem('floor'))?makeMusic(c,m,{file:n=>has(stem(n))?address(stem(n)):'data:,'}):null;
 // ---- The old score ----
 // Silent it is taken off the graph, because it costs more than the engines. Its way out has a limiter, which only the page knows, so it gets one like it.
 function away(){if(!oldScore)return;if(!home||home.context!==ac){home=ac.createDynamicsCompressor();home.threshold.value=-15;home.ratio.value=5;home.connect(ac.destination);master.disconnect();master.connect(home);home.on=true}}
 function hushScore(){if(!oldScore)return;away();master.gain.cancelScheduledValues(ac.currentTime);master.gain.setTargetAtTime(0,ac.currentTime,.55);clearTimeout(homeOff);homeOff=setTimeout(()=>{if(flying&&home?.on&&home.context===ac){home.on=false;home.disconnect()}},3500)}
 function wakeScore(){if(!oldScore)return;clearTimeout(homeOff);if(home&&home.context===ac&&!home.on){home.on=true;home.connect(ac.destination)}master.gain.cancelScheduledValues(ac.currentTime);master.gain.setTargetAtTime(soundOn?HOME:0,ac.currentTime,soundOn?.85:.3)}
 // A sound that fails is left out. It must never stop the picture.
 let fault=false;
 function failed(e){if(!fault){fault=true;console.warn('A sound failed:',e)}}
 function clear(){if(leaving){clearTimeout(leaving.timer);const e=leaving.engine;leaving=null;e.fade(0,.03);setTimeout(()=>e.stop(),200)}}
 // A browser lets sound start only after a click or a key press. Until one comes, wait for it.
 const wakers=['pointerdown','pointerup','keydown','touchend'],nudge=()=>{if(flying&&isOn()&&blocked)open()};
 for(const n of wakers)addEventListener(n,nudge,true);
 // A context that was closed, with a lost device for instance, cannot come back. The score starts over in a new one, and the recordings that went to the old one are fetched again.
 function renew(){if(leaving){clearTimeout(leaving.timer);leaving=null}drop();engine=null;home=null;first=listed=null;compose()}
 const make=fade=>createEngine(ac,ac.destination,{bank,levels:{...levels},ground:(x,z)=>seen?.ground?seen.ground(x,z):-1e4,scene:sceneOf,music:(c,m)=>{const s=playing;playing=null;return s?s.move(m):song(c,m)},fade});
 // A filter that was once given what is no number gives nothing else for ever. The end of the desk notices (limit.worklet.js), and here the engine is made anew,
 // all but its music. Should it happen again and again, it waits longer every time.
 let playing=null,ill=0,healed=-1e9,often=0;const drop=()=>{playing?.stop(0);playing=null};
 function heal(){
  const e=engine,t=performance.now();if(!e?.sick||t<ill)return;often=t-healed<3e4?often+1:0;healed=t;ill=t+Math.min(3e4,500*2**often);
  console.warn('The sound had gone bad and is made anew');engine=null;drop();playing=e.give();e.fade(0,.01);setTimeout(()=>e.stop(),200);flying?open(.2):rise(.2);
 }
 async function open(up=flown?.5:0){
  const mine=++turn;
  try{
   if(!ac)compose();else if(ac.state==='closed')renew();clearTimeout(suspendTimer);
   // Asked for before anything is awaited, while the gesture still counts.
   const woken=ac.state==='running'?0:ac.resume().catch(()=>{});hushScore();
   ac.onstatechange=()=>{if(!flying||!isOn())return;if(ac.state==='running'){if(blocked)open()}else if(engine&&!document.hidden)blocked=true};
   const files=prepare();if(woken)await Promise.race([woken,later(900)]);
   if(mine!==turn)return false;
   if(ac.state!=='running'){blocked=true;return false}
   blocked=false;
   if(engine)engine.fade(1,.2);else{
    await files;if(mine!==turn)return false;
    // Switched on in the air, the engines are already turning and only have to come up.
    const E=await make(up);
    if(mine!==turn){E.stop();return false}
    clear();engine=E;if(!flown&&performance.now()-entered<2500)E.event('enter',how);if(held)E.hold(true);
   }
   if(document.hidden)hide();
   return true;
  }catch(e){drop();console.warn('No sound in flight:',e);return false}
 }
 // ---- The still views ----
 // Ten times a second is enough for a place where nobody moves. The music plays at once, the wind comes with the first recordings.
 let ticker=0,ticked=0;
 function tick(){
  const t=performance.now(),dt=Math.min(.3,(t-ticked)/1000);ticked=t;if(!engine||ac.state!=='running')return;
  relist();heal();if(!engine)return;const w=why();if(w)toast(w);
  try{const S=seen=still(active,picture.time,(n,d)=>engine.event(n,d));packs.look(S,dt,1);engine.frame(S,dt,false)}catch(e){failed(e)}
 }
 const pack=()=>{clearInterval(ticker);ticker=0};
 async function rise(up=1.2){
  const mine=++turn;
  try{
   if(!ac)compose();else if(ac.state==='closed')renew();clearTimeout(suspendTimer);if(ac.state!=='running')await Promise.race([ac.resume().catch(()=>{}),later(900)]);await lists();if(mine!==turn)return;
   if(engine)engine.fade(1,.3);else{const E=await make(up);if(mine!==turn){E.stop();return}engine=E;prepare().then(()=>{if(engine===E)E.packed('first',true)})}
   ticked=performance.now();ticker||=setInterval(tick,100);if(document.hidden)hide();
  }catch(e){drop();console.warn('No sound in the still views:',e)}
 }
 function sink(){turn++;pack();drop();const e=engine;engine=null;if(!ac)return;if(e){e.fade(0,.15);setTimeout(()=>e.stop(),700)}clearTimeout(suspendTimer);rest(1000)}
 ambience.turn=on=>{told=false;if(!flying)on?rise():sink()};
 // A tab in the background is silent and costs nothing.
 function hide(){
  if(!flying&&soundOn&&!oldScore){if(!document.hidden)rise();else if(engine){turn++;pack();engine.fade(0,.08);clearTimeout(suspendTimer);rest(500)}return}
  if(!flying||!isOn())return;if(!document.hidden){open();return}
  if(!engine)return;turn++;clearTimeout(suspendTimer);engine.fade(0,.08);rest(500);
 }
 document.addEventListener('visibilitychange',hide);
 // Silence in flight, by choice.
 function mute(){
  turn++;blocked=false;clear();drop();if(!ac)return;const e=engine;engine=null;if(e){e.fade(0,.05);setTimeout(()=>e.stop(),400)}
  clearTimeout(suspendTimer);rest(700);
 }
 // The context rests as well, unless somebody else has closed it by then.
 function rest(ms){setSuspendTimer(setTimeout(()=>{ac.suspend().catch(()=>{})},ms))}
 return {
  levels,prepare:()=>isOn()?prepare():null,
  get on(){return isOn()},
  why,
  get blocked(){return blocked&&flying&&isOn()},
  // Call it in the click or key press that starts flight. True once there is something to hear.
  async start(){if(!flying){flying=true;held=false;flown=false;told=false;entered=0;if(ticker&&!isOn())sink()}return isOn()?open():false},
  stop(){
   if(!flying)return;flying=false;turn++;blocked=false;held=false;if(ticker)return;clear();drop();if(!ac)return; // called off while it loaded: the still view was never silent
   ac.onstatechange=null;clearTimeout(suspendTimer);if(ac.state==='closed'){renew();if(!soundOn)rest(0);else if(oldScore)master.gain.value=HOME;else rise();return}
   const e=engine;engine=null;if(e){e.hold(false);e.event('exit');leaving={engine:e,timer:setTimeout(()=>{leaving=null;e.stop()},2600)}}
   wakeScore();if(!soundOn)rest(e?2900:900);else if(!oldScore)setTimeout(()=>{if(!flying&&soundOn&&!engine)rise()},e?1500:0);else if(ac.state!=='running')ac.resume().catch(()=>{});
  },
  frame(S,dt){
   if(!flying)return;if(ticker)pack();seen=S;if(S.speed>4||S.agl>5)flown=true;if(packs&&!held)packs.look(S,dt);
   if(!engine||ac.state!=='running')return;relist();heal();try{engine?.frame(S,dt,held)}catch(e){failed(e)}
  },
  event(name,data){if(name==='enter'){entered=performance.now();how=data}try{engine?.event(name,data)}catch(e){failed(e)}},
  level(name,v){
   if(!(name in levels))return;levels[name]=Math.min(1,Math.max(0,+v||0));prefs.vol={...levels};savePrefs();engine?.level(name,levels[name]);
  },
  // Returns the new setting. It is remembered for the next flight.
  toggle(){prefs.sound=!isOn();savePrefs();if(flying)isOn()?open():mute();return isOn()},
  hold(on){held=!!on;engine?.hold(held)},
  // For tests and for the page with every sound.
  get info(){return {...engine?.info(),state:ac?.state,blocked,packs:bank?Object.fromEntries([...bank.packs].map(([n,p])=>[n,p.state])):null,MB:bank?.MB(),seen:!!seen}},
  get bank(){return bank},get engine(){return engine},
 };
})();

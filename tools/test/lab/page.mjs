// The whole page in Node: a small DOM, a WebGL 2 that draws nothing, a strict 2D canvas that keeps what was written,
// a strict Web Audio, and a clock of its own. No browser and no graphics card.
//   const P=await boot({w,h,hz,cut:[[old,new],...]});await P.frame(10);P.ev('craft.p[1]');P.T.craft.p
// noWebgl:true: a browser without WebGL 2. record:true keeps every call to the card, the 2D canvas and the sound as text in P.calls, to compare two builds.
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {createHash} from 'node:crypto';
import {width as realWidth} from './font.mjs';import {build} from '../../build.mjs';import {own,small} from '../flat.mjs';import {ROOT} from '../shared.mjs';

export async function boot(o={}){
 const P={w:1280,h:720,dpr:1,hz:60,store:{},focus:true,...o,errors:[],logs:[],toasts:[],texts:[],gl:null,time:1000};
 // LAB_PAGE: a test page built before, so that many tests need not build it again.
 let html;if(o.flat)html=fs.readFileSync(o.flat,'utf8').replace('const flight=(()=>{','const flight=globalThis.flight$=(()=>{');else if(process.env.LAB_PAGE&&!o.cut)html=fs.readFileSync(process.env.LAB_PAGE,'utf8');else{const r=await build({root:process.env.PROJECT||ROOT,test:true,cut:o.cut||[],give:small});if(r.errors.length)throw Error(r.errors.join('\n'));html=r.html}
 const from=html.indexOf('<script>'),body=html.slice(html.indexOf('<body'),from),code=html.slice(from+8,html.indexOf('</script>',from)).replaceAll('<\\/script','</script');
 // ---- What was asked for ----
 P.calls=[];
 const word=v=>v===null||v===undefined||typeof v==='number'||typeof v==='boolean'?String(v):typeof v==='string'?v.length>90?'text '+v.length+' '+createHash('md5').update(v).digest('hex').slice(0,10):v:typeof v==='function'?'function':ArrayBuffer.isView(v)?v.constructor.name+' '+v.length+' '+createHash('md5').update(new Uint8Array(v.buffer,v.byteOffset,v.byteLength)).digest('hex').slice(0,10):Array.isArray(v)?'['+(v.length>40?v.length+' '+createHash('md5').update(v.map(word).join()).digest('hex').slice(0,10):v.map(word).join(' '))+']':v.p&&v.k?v.k+' of '+v.p.id:v.id!==undefined&&v.id!==''?(v.kind||v.tagName||'thing')+' '+v.id:v.serial?'node '+v.serial:v.tagName||'object';
 P.word=word;P.told=(what,x)=>!o.record?x:new Proxy(x,{get(t,k){const v=t[k];return typeof v!=='function'?v:(...a)=>{const q=v.apply(t,a);P.calls.push(what+'.'+String(k)+' '+a.map(word).join(', ')+(q?.id?' -> '+q.id:''));return q}},set(t,k,v){P.calls.push(what+'.'+String(k)+' = '+word(v));t[k]=v;return true}});
 // ---- DOM ----
 const VOID=new Set(['input','meta','link','br','img','path','circle','ellipse','rect']);
 let doc;
 class Style{constructor(){this._={}}
  set cssText(t){this._={};for(const p of t.split(';')){const i=p.indexOf(':');if(i>0){const k=p.slice(0,i).trim().replace(/-(\w)/g,(_,c)=>c.toUpperCase());this[k]=p.slice(i+1).trim()}}}
  setProperty(k,v){this[k]=v}}
 class El{
  constructor(tag){this.tagName=tag.toUpperCase();this.attrs={};this.kids=[];this.parentNode=null;this.style=new Style();this.on={};this.dataset={};this._text='';this._v=undefined;this._c=undefined;
   const self=this;this.classList={_:new Set(),add(...c){c.forEach(x=>this._.add(x))},remove(...c){c.forEach(x=>this._.delete(x))},contains(c){return this._.has(c)},toggle(c,f){const on=f===undefined?!this._.has(c):!!f;on?this._.add(c):this._.delete(c);return on}};}
  get id(){return this.attrs.id||''}
  get children(){return this.kids.filter(k=>k instanceof El)}
  get firstChild(){return this.kids[0]||null}
  get previousSibling(){const p=this.parentNode,k=p?.kids[p.kids.indexOf(this)-1];if(k&&!(k instanceof El)&&!('data' in k))Object.defineProperty(k,'data',{get(){return this.t},set(v){this.t=String(v)}});return k||null}
  get lastChild(){return this.kids.at(-1)||null}
  get lastElementChild(){return this.kids.at(-1)||(this.ghost_||={style:{},textContent:''})}
  get hidden(){return 'hidden' in this.attrs}set hidden(v){if(v){this.attrs.hidden='';if(doc.active&&this.has(doc.active))doc.setActive(doc.body)}else delete this.attrs.hidden}
  get inert(){return 'inert' in this.attrs}set inert(v){if(v){this.attrs.inert='';if(doc.active&&this.has(doc.active))doc.setActive(doc.body)}else delete this.attrs.inert}
  get disabled(){return 'disabled' in this.attrs}set disabled(v){if(v)this.attrs.disabled='';else delete this.attrs.disabled}
  get type(){return this.attrs.type||(this.tagName==='BUTTON'?'submit':'')}
  get checked(){return this._c??('checked' in this.attrs)}set checked(v){this._c=!!v}
  get value(){if(this.tagName==='SELECT'){if(this._v!==undefined)return this._v;const a=this.all().filter(e=>e.tagName==='OPTION'),s=a.find(e=>'selected' in e.attrs)||a[0];return s?s.attrs.value:''}return this._v??this.attrs.value??''}
  set value(v){if(this.tagName==='SELECT'){const a=this.all().filter(e=>e.tagName==='OPTION');this._v=a.some(e=>e.attrs.value===String(v))?String(v):'';if(this._v==='')P.logs.push('select '+this.id+' set to '+v+', which it does not have');return}this._v=String(v)}
  get textContent(){return this.kids.length?this.kids.map(k=>k instanceof El?k.textContent:k.t).join(''):this._text}
  set textContent(t){for(const k of this.kids)if(k instanceof El)k.parentNode=null;this.kids=[];this._text='';if(t!=='')this.kids=[{t:String(t),get textContent(){return this.t},set textContent(v){this.t=String(v)}}];if(this.id==='toast')P.toasts.push(String(t))}
  get innerText(){return this.textContent}set innerText(t){this.textContent=t}
  get innerHTML(){return ''}set innerHTML(h){this.kids=[];parse(h,this)}
  setAttribute(k,v){this.attrs[k]=String(v)}hasAttribute(k){return k in this.attrs}toggleAttribute(k,on=!(k in this.attrs)){if(on)this.attrs[k]='';else delete this.attrs[k];return on}getAttribute(k){return this.attrs[k]??null}removeAttribute(k){delete this.attrs[k]}
  has(e){for(;e;e=e.parentNode)if(e===this)return true;return false}
  append(...a){for(const x of a){if(x instanceof El){x.remove();x.parentNode=this;this.kids.push(x)}else this.kids.push({t:String(x),get textContent(){return this.t},set textContent(v){this.t=String(v)}})}}
  appendChild(x){this.append(x);return x}
  prepend(...a){const was=this.kids;this.kids=[];this.append(...a);this.kids.push(...was)}
  replaceChildren(...a){for(const k of [...this.kids])if(k instanceof El)k.remove();this.kids=[];this._text='';this.append(...a)}
  insertBefore(x,b){x.remove();x.parentNode=this;const i=this.kids.indexOf(b);if(b&&i<0)throw Error('NotFoundError: insertBefore');this.kids.splice(b?i:this.kids.length,0,x);return x}
  remove(){if(doc?.active&&this.has(doc.active))doc.setActive(doc.body);const p=this.parentNode;if(p){p.kids.splice(p.kids.indexOf(this),1);this.parentNode=null}}
  all(out=[]){for(const k of this.kids)if(k instanceof El){out.push(k);k.all(out)}return out}
  matches(s){return s.split(',').some(x=>one(this,x.trim()))}
  querySelectorAll(s){return this.all().filter(e=>e.matches(s))}
  querySelector(s){return this.querySelectorAll(s)[0]||null}
  closest(s){for(let e=this;e;e=e.parentNode)if(e.matches?.(s))return e;return null}
  shown(){for(let e=this;e;e=e.parentNode)if(e.hidden)return false;return doc.root.has(this)}
  usable(){if(!this.shown()||this.disabled)return false;for(let e=this;e;e=e.parentNode)if(e.inert)return false;return /^(BUTTON|INPUT|SELECT)$/.test(this.tagName)||'tabindex' in this.attrs}
  focus(){if(this.usable()&&doc.active!==this){doc.setActive(this)}}
  blur(){if(doc.active===this)doc.setActive(doc.body)}
  // Of a sound or a film: it never gets anywhere, but nothing asks in vain.
  play(){return Promise.resolve()}pause(){}load(){}get seekable(){return {length:0}}
  addEventListener(t,f,c){(this.on[t]??=[]).push({f,c:typeof c==='object'?!!c.capture:!!c})}
  removeEventListener(t,f){this.on[t]=(this.on[t]||[]).filter(x=>x.f!==f)}
  click(){if(this.disabled)return;if(this.type==='checkbox'&&this.tagName==='INPUT'){this.checked=!this.checked;fire(this,'click',{});fire(this,'input',{});fire(this,'change',{});return}if(this.tagName==='A'){P.downloads=(P.downloads||0)+1;return}fire(this,'click',{})}
  getBoundingClientRect(){const w=P.w,h=P.h;if(this.classList.contains('tall')){const W=Math.min(h*.5,w),H=Math.min(h,w*2);return {left:(w-W)/2,top:0,width:W,height:H}}return {left:0,top:0,width:w,height:h}}
  get clientWidth(){return P.w}get clientHeight(){return P.h}
  setPointerCapture(){}
  getContext(kind){if(kind==='webgl2')return o.noWebgl?null:P.gl;return this.ctx??=P.told('2d '+(this.attrs.id||this.width+'x'+this.height),context2d(this))}
  toBlob(f){setTimeout_(()=>f({size:1}),5)}
  requestPointerLock(){P.lockAsked=(P.lockAsked||0)+1;const c=this;
   return new Promise((ok,no)=>{const go=()=>{if(P.lockRefused||!P.focus||P.lockWait>P.time){fire(doc.node,'pointerlockerror',{});no(Error('NotAllowedError'));return}doc.lock=c;fire(doc.node,'pointerlockchange',{});ok()};P.lockDelay?setTimeout_(go,P.lockDelay):P.micro.push(go)})}
  requestFullscreen(){return new Promise(ok=>P.micro.push(()=>{doc.full=this;fire(doc.node,'fullscreenchange',{});ok()}))}
 }
 const one=(e,s)=>{const c_=s.lastIndexOf('>');if(c_>0){const u=e.parentNode;return one(e,s.slice(c_+1).trim())&&!!u?.tagName&&one(u,s.slice(0,c_).trim())}const d_=s.replace(/\([^)]*\)/g,x=>x.replace(/ /g,'_')).lastIndexOf(' ');if(d_>0){if(!one(e,s.slice(d_+1).trim()))return false;for(let u=e.parentNode;u?.tagName;u=u.parentNode)if(one(u,s.slice(0,d_).trim()))return true;return false}let m=s.match(/^(\w+)?((?:[.#][\w-]+|\[[^\]]+\]|:[\w-]+(?:\((?:[^()]|\([^)]*\))*\))?)*)$/);if(!m)throw Error('selector '+s);if(m[1]&&e.tagName!==m[1].toUpperCase())return false;
  for(const p of (m[2].match(/[.#][\w-]+|\[[^\]]+\]|:[\w-]+(?:\((?:[^()]|\([^)]*\))*\))?/g)||[])){if(p[0]==='.'){if(!e.classList.contains(p.slice(1)))return false}else if(p[0]==='#'){if(e.id!==p.slice(1))return false}else if(p[0]==='['){if(!(p.slice(1,-1) in e.attrs))return false}else if(p===':disabled'){if(!e.disabled)return false}else if(p===':focus-visible'){if(doc.active!==e)return false}else if(p.startsWith(':not(')){if(one(e,p.slice(5,-1)))return false}else throw Error('selector '+p)}return true};
 function parse(h,root){let at=root;const re=/<!--[\s\S]*?-->|<\/([\w-]+)\s*>|<([\w-]+)((?:\s+[\w:-]+(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|([^<]+)/g;let m;
  while(m=re.exec(h)){if(m[1]){for(let e=at;e!==root.parentNode&&e;e=e.parentNode)if(e.tagName===m[1].toUpperCase()){at=e===root?root:e.parentNode||root;break}}
   else if(m[2]){const e=new El(m[2]);for(const a of m[3].matchAll(/([\w:-]+)(?:=(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)){const v=a[2]??a[3]??a[4]??'';e.attrs[a[1]]=v;if(a[1]==='class')v.split(/\s+/).forEach(c=>c&&e.classList.add(c));if(a[1]==='style')e.style.cssText=v;if(a[1].startsWith('data-'))e.dataset[a[1].slice(5)]=v}e.parentNode=at;at.kids.push(e);if(!VOID.has(m[2])&&!m[4])at=e}
   else if(m[5]&&m[5].trim())at.append(m[5].replace(/&amp;/g,'&'))}}
 const root=new El('html'),bodyEl=new El('body');root.append(bodyEl);
 doc={root,body:bodyEl,active:bodyEl,lock:null,full:null,hidden:false,setActive(e){const was=doc.active;if(was===e)return;doc.active=e;if(was&&was!==bodyEl)fire(was,'blur',{},false);if(e!==bodyEl)fire(e,'focus',{},false)},node:null,on:{}};
 parse(body.slice(body.indexOf('>')+1),bodyEl);
 const ids=new Map();
 const document={documentElement:root,body:bodyEl,get activeElement(){return doc.active},getElementById(id){let e=ids.get(id);if(!e||!root.has(e)){e=root.all().find(x=>x.attrs.id===id)||null;if(e)ids.set(id,e)}return e},createElement:t=>new El(t),querySelector:s=>root.querySelector(s),querySelectorAll:s=>root.querySelectorAll(s),
  get hidden(){return doc.hidden},hasFocus:()=>P.focus,get pointerLockElement(){return doc.lock},exitPointerLock(){if(doc.lock)P.micro.push(()=>{if(doc.lock){doc.lock=null;P.lockWait=P.time+(P.lockPause||0);fire(doc.node,'pointerlockchange',{})}})},get fullscreenElement(){return doc.full},exitFullscreen(){return new Promise(ok=>P.micro.push(()=>{doc.full=null;fire(doc.node,'fullscreenchange',{});ok()}))},on:{},addEventListener:El.prototype.addEventListener,removeEventListener:El.prototype.removeEventListener};
 doc.node=document;
 const win={on:{},addEventListener:El.prototype.addEventListener,removeEventListener:El.prototype.removeEventListener};
 // Capture from the window down, then the target, then up again.
 function fire(target,type,props={},bubbles=true){
  const e={type,target,defaultPrevented:false,stop:false,now:false,preventDefault(){this.defaultPrevented=true},stopPropagation(){this.stop=true},stopImmediatePropagation(){this.stop=this.now=true},repeat:false,ctrlKey:false,altKey:false,metaKey:false,shiftKey:false,...props};
  const up=[];if(target!==win){if(target!==document){for(let x=target;x;x=x.parentNode)up.push(x)}up.push(document);if(type!=='visibilitychange'||true)up.push(win)}else up.push(win);
  const call=(x,cap,phase)=>{const h=[...(x.on[type]||[])];if(!cap&&x['on'+type])h.push({f:x['on'+type],c:false,h:true});for(const l of h){if(phase!==2&&l.c!==cap||phase===2&&l.c!==cap)continue;if(e.now)break;try{l.f.call(x,e)}catch(err){P.errors.push({where:'event '+type,err});if(P.strict)throw err}}};
  for(let i=up.length-1;i>0;i--){call(up[i],true,1);if(e.stop)return e}
  call(up[0],true,2);if(!e.now)call(up[0],false,2);if(e.stop)return e;
  if(bubbles)for(let i=1;i<up.length;i++){call(up[i],false,3);if(e.stop)return e}
  return e;
 }
 P.fire=fire;P.doc=doc;P.document=document;P.window=win;P.$=id=>document.getElementById(id);P.micro=[];
 // ---- 2D ----
 const COLOUR=/^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*(,\s*[\d.eE+-]+\s*)?\)|white|black)$/i;
 function context2d(cv){
  const fin=(n,...a)=>{for(const x of a)if(typeof x!=='number'||!Number.isFinite(x)){P.soft(n+'('+a.join(',')+')');return false}return true},hard=(n,...a)=>{for(const x of a)if(typeof x!=='number'||!Number.isFinite(x))throw TypeError(n+': The provided double value is non-finite. ('+a.join(',')+')')};
  const st={globalAlpha:1,shadowBlur:0,lineWidth:1,font:'10px sans-serif',textAlign:'left',globalCompositeOperation:'source-over',_f:'#000',_s:'#000'},stack=[];
  const c={canvas:cv,letterSpacing:'0px',filter:'none',lineJoin:'miter',lineCap:'butt',imageSmoothingQuality:'low',imageSmoothingEnabled:true,shadowColor:'',shadowOffsetX:0,shadowOffsetY:0,
   get globalAlpha(){return st.globalAlpha},set globalAlpha(v){if(!Number.isFinite(v))P.soft('globalAlpha='+v);else if(v>=0&&v<=1)st.globalAlpha=v},
   get fillStyle(){return st._f},set fillStyle(v){if(typeof v==='string'&&!COLOUR.test(v))P.soft('fillStyle='+v);st._f=v},
   get strokeStyle(){return st._s},set strokeStyle(v){if(typeof v==='string'&&!COLOUR.test(v))P.soft('strokeStyle='+v);st._s=v},
   get lineWidth(){return st.lineWidth},set lineWidth(v){st.lineWidth=v},get shadowBlur(){return st.shadowBlur},set shadowBlur(v){st.shadowBlur=v},
   get font(){return st.font},set font(v){st.font=v},get textAlign(){return st.textAlign},set textAlign(v){st.textAlign=v},
   get globalCompositeOperation(){return st.globalCompositeOperation},set globalCompositeOperation(v){st.globalCompositeOperation=v},
   save(){stack.push({...st})},restore(){Object.assign(st,stack.pop()||{})},setTransform(){},translate(){},rotate(){},scale(){},beginPath(){},closePath(){},clip(){},fill(){},stroke(){},rect(...a){fin('rect',...a)},
   moveTo(...a){fin('moveTo',...a)},lineTo(...a){fin('lineTo',...a)},quadraticCurveTo(...a){fin('quadraticCurveTo',...a)},bezierCurveTo(...a){fin('bezierCurveTo',...a)},
   arc(x,y,r,a,b){if(fin('arc',x,y,r,a,b)&&r<0)throw Error('IndexSizeError: arc radius '+r)},ellipse(x,y,a,b,r,s,t){if(fin('ellipse',x,y,a,b,r,s,t)&&(a<0||b<0))throw Error('IndexSizeError: ellipse radius '+a+' '+b)},
   setLineDash(a){for(const x of a)if(!(x>=0))P.soft('setLineDash '+a)},
   fillRect(...a){if(fin('fillRect',...a)&&cv.attrs.id==='ink')P.rects?.push({x:a[0],y:a[1],w:a[2],h:a[3],a:st.globalAlpha,f:st._f})},clearRect(...a){fin('clearRect',...a);if(cv.attrs.id==='ink'){P.texts.length=0;if(P.rects)P.rects.length=0}},
   measureText(t){return {width:realWidth(String(t),st.font,parseFloat(c.letterSpacing)||0)}},
   fillText(t,x,y){if(!fin('fillText '+t,x,y))return;if(/NaN|undefined|Infinity|\[object/.test(t))P.soft('text: '+t);if(cv.attrs.id!=='ink')return;const w=c.measureText(t).width,z=+(/([\d.]+)px/.exec(st.font)||[0,10])[1],l=st.textAlign==='center'?x-w/2:st.textAlign==='right'?x-w:x;if(st.globalAlpha>.03&&String(t)!=='')P.texts.push({t:String(t),x0:l,x1:l+w,y0:y-z*.74,y1:y+z*.2,a:st.globalAlpha,z,c:st._f})},strokeText(){},
   drawImage(img,...a){if(!img)throw TypeError('drawImage: no image');if(img.width===0||img.height===0)throw Error('InvalidStateError: drawImage of an empty canvas');fin('drawImage',...a)},
   createLinearGradient(...a){hard('createLinearGradient',...a);return grad()},createRadialGradient(...a){hard('createRadialGradient',...a);if(a[2]<0||a[5]<0)throw Error('IndexSizeError: createRadialGradient');return grad()},createPattern(){return {setTransform(){}}},
   createImageData(w,h){return {width:w,height:h,data:new Uint8ClampedArray(4*w*h)}},getImageData(x,y,w,h){return {width:w,height:h,data:new Uint8ClampedArray(4*w*h)}},putImageData(){}};
  const grad=()=>({addColorStop(t,k){if(!Number.isFinite(t))throw TypeError('addColorStop: non-finite');if(t<0||t>1)throw Error('IndexSizeError: addColorStop '+t);if(!COLOUR.test(k))throw Error('SyntaxError: addColorStop colour '+k)}});
  return c;
 }
 // Widths of Segoe UI, in parts of its size, near enough for boxes.
 const wide=ch=>/[il.,'|:;!]/.test(ch)?.235:/[ftjrI()\- ]/.test(ch)?.32:/[mwMW]/.test(ch)?.86:/[A-HJ-LN-VX-Z]/.test(ch)?.62:/\d/.test(ch)?.54:.53;
 P.softs=new Map();P.soft=m=>{const k=String(m).replace(/-?[\d.]+(e[+-]?\d+)?/g,'#');const v=P.softs.get(k);if(v)v.n++;else P.softs.set(k,{n:1,first:m,at:P.time,where:P.onSoft?.(k,m),stack:P.trace?Error().stack.split('\n').slice(2,8).join('\n'):''})};
 // The HUD canvas is cleared when its size is set.
 // ---- GL ----
 P.gl=P.told('gl',makeGl(P));
 // ---- Audio ----
 const Audio=makeAudio(P);
 // ---- Clock ----
 let rafs=[],timers=[],tid=0;
 const requestAnimationFrame_=f=>{rafs.push(f);return ++tid},setTimeout_=(f,ms=0)=>{const id=++tid;timers.push({id,at:P.time+Math.max(0,ms),f});return id},clearTimeout_=id=>{timers=timers.filter(t=>t.id!==id)},
  setInterval_=(f,ms=4)=>{const id=++tid,on=()=>{timers.push({id,at:P.time+Math.max(4,ms),f:on});f()};timers.push({id,at:P.time+Math.max(4,ms),f:on});return id};
 const settle=async()=>{for(let i=0;i<6;i++){const m=P.micro.splice(0);for(const f of m)f();await null;await null;if(!P.micro.length&&i>1)break}await new Promise(r=>setImmediate(r));};
 // Browsers call their frames on a grid, with the time of the grid.
 P.frame=async(n=1)=>{for(let i=0;i<n;i++){
  P.time+=1000/P.hz;for(const t of [...timers].sort((a,b)=>a.at-b.at))if(t.at<=P.time&&timers.includes(t)){timers=timers.filter(x=>x!==t);try{t.f()}catch(err){P.errors.push({where:'timer',err})}}
  // Sources that have come to their end say so, as in a browser.
  for(const c of P.ctxs||[])if(c.state==='running'&&c.ends.length){const now=c.currentTime,due=c.ends.filter(e=>e.t<=now);if(due.length){c.ends=c.ends.filter(e=>e.t>now);for(const e of due)if(!e.n.over){e.n.over=true;try{e.n.onended?.({})}catch(err){P.errors.push({where:'onended',err})}}}}
  const r=doc.hidden?[]:rafs;if(!doc.hidden)rafs=[];const began=P.time;
  for(const f of r)try{f(P.time)}catch(err){P.errors.push({where:'frame',err,at:P.time});if(!P.quiet)console.log('FRAME EXCEPTION',err.stack.split('\n').slice(0,6).join('\n'))}
  P.rafs=rafs.length;await settle()}};
 P.run=async s=>{await P.frame(Math.round(s*P.hz))};
 P.settle=settle;
 // ---- Input ----
 const CODE={Enter:'Enter',Escape:'Escape',Tab:'Tab',Space:' ',ShiftLeft:'Shift',ShiftRight:'Shift',ControlLeft:'Control',ControlRight:'Control'};
 const keyOf=c=>CODE[c]||(c.startsWith('Key')?c.slice(3).toLowerCase():c.startsWith('Digit')?c.slice(5):c),held=new Set();
 const mods=()=>({ctrlKey:held.has('ControlLeft')||held.has('ControlRight'),shiftKey:held.has('ShiftLeft')||held.has('ShiftRight'),altKey:held.has('AltLeft')});
 P.down=(code,more={})=>{if(!P.focus)return;const repeat=held.has(code);held.add(code);const t=doc.active||bodyEl,e=fire(t,'keydown',{code,key:keyOf(code),repeat,...mods(),...more});if((code==='Enter'||code==='Space')&&t.tagName==='BUTTON'&&!e.defaultPrevented&&code==='Enter')t.click();
  // The browser takes Escape for itself first when the pointer is locked or the page is full screen without a keyboard lock.
  return e};
 P.up=code=>{held.delete(code);if(!P.focus)return;const t=doc.active||bodyEl;const e=fire(t,'keyup',{code,key:keyOf(code),...mods()});if(code==='Space'&&t.tagName==='BUTTON'&&!e.defaultPrevented&&P.spaceOn===t)t.click();return e};
 P.press=async(code,frames=2)=>{if(code==='Space')P.spaceOn=doc.active;P.down(code);await P.frame(frames);P.up(code);await settle()};
 P.held=held;
 P.mouse=(type,p={},target)=>fire(target||P.$('sky'),type,{button:0,buttons:0,clientX:P.w/2,clientY:P.h/2,movementX:0,movementY:0,pointerId:1,...p});
 P.move=(x,y)=>P.mouse('mousemove',{movementX:x,movementY:y});
 P.esc=async()=>{if(doc.lock){doc.lock=null;P.lockWait=P.time+(P.lockPause||0);fire(document,'pointerlockchange',{})}else P.down('Escape'),P.up('Escape');await settle()};
 P.blur=()=>{P.focus=false;for(const c of held)0;held.clear();if(doc.lock){doc.lock=null;fire(document,'pointerlockchange',{})}fire(win,'blur',{},false)};
 P.refocus=()=>{P.focus=true;fire(win,'focus',{},false)};
 P.hide=()=>{doc.hidden=true;P.focus=false;held.clear();if(doc.lock){doc.lock=null;fire(document,'pointerlockchange',{})}fire(document,'visibilitychange',{});fire(win,'blur',{},false)};
 P.unhide=()=>{doc.hidden=false;P.focus=true;fire(document,'visibilitychange',{});fire(win,'focus',{},false)};
 P.resize=(w,h,dpr=P.dpr)=>{P.w=w;P.h=h;P.dpr=dpr;fire(win,'resize',{},false)};
 // ---- Files beside the page, out of assets/ of the project. P.offline: there is no net. P.away(path): what is wrong with this file alone, if anything:
 // 'gone' it breaks off, 404 the server does not have it, 'silent' no answer ever comes, 'short' half of it is missing. The craft is the small one of the tests, see small() in flat.mjs. ----
 const HOME='http://localhost/';
 const fetch_=async(u,{signal}={})=>{
  P.asked=(P.asked||0)+1;const at=new URL(u,HOME),f=path.join(process.env.PROJECT||ROOT,decodeURIComponent(own?at.pathname:at.pathname.replace(/^\/assets\/craft\//,'/assets/test/craft/')));signal?.throwIfAborted();const wrong=P.away?.(at.pathname);
  if(wrong==='silent')return new Promise((_,no)=>signal?.addEventListener('abort',()=>no(signal.reason)));if(P.offline||wrong==='gone'||at.origin!=='http://localhost')throw TypeError('Failed to fetch');
  const ok=wrong!==404&&/^\/(assets|mobile)\//.test(at.pathname)&&fs.existsSync(f)&&fs.statSync(f).isFile();let b=ok?fs.readFileSync(f):Buffer.from('');if(wrong==='short')b=b.subarray(0,b.length>>1);return new Response(b,{status:ok?200:404,headers:{'content-length':String(b.length)}})};
 // ---- Go ----
 const g=globalThis,def=(k,d)=>Object.defineProperty(g,k,{configurable:true,...d}),val=v=>({value:v,writable:true});
 def('document',val(document));def('window',val(new Proxy(win,{get:(t,k)=>k in t?t[k]:g[k],has:()=>true})));def('navigator',val({keyboard:o.noKeyboardLock?undefined:{lock:async()=>{P.keyLock=true},unlock(){P.keyLock=false}},userAgent:'node',getGamepads:()=>P.pads||[]}));
 def('localStorage',val({getItem:k=>P.store[k]??null,setItem:(k,v)=>{P.store[k]=String(v)}}));def('performance',val({now:()=>P.time}));
 def('requestAnimationFrame',val(requestAnimationFrame_));def('cancelAnimationFrame',val(()=>{}));def('setTimeout',val(setTimeout_));def('clearTimeout',val(clearTimeout_));if(o.intervals){def('setInterval',val(setInterval_));def('clearInterval',val(clearTimeout_))}
 def('addEventListener',val((...a)=>win.addEventListener(...a)));def('removeEventListener',val((...a)=>win.removeEventListener(...a)));def('matchMedia',val(q=>({matches:!!(o.media&&q.includes(o.media)),addEventListener(){}})));
 def('innerWidth',{get:()=>P.w});def('innerHeight',{get:()=>P.h});def('devicePixelRatio',{get:()=>P.dpr});def('location',val({protocol:'http:',href:HOME,origin:'http://localhost',pathname:'/',search:'',hash:'',reload(){P.reloaded=true}}));document.baseURI=HOME;
 def('fetch',val(fetch_));def('createImageBitmap',val(async x=>{const b=x?.arrayBuffer?new Uint8Array(await x.arrayBuffer()):null,[width,height]=b?sizeOf(b):[x.width||1,x.height||1];return {width,height,close(){}}}));def('Image',val(class{decode(){return Promise.resolve()}}));
 def('AudioContext',val(Audio));def('OfflineAudioContext',val(Audio.Offline));def('AudioWorkletNode',val(Audio.Worklet));def('AudioBuffer',val(Audio.Buffer));def('screen',val({width:P.w,height:P.h}));
 g.URL.createObjectURL=()=>'blob:x';g.URL.revokeObjectURL=()=>{};
 const cons=console.error;if(o.muteErrors)console.error=(...a)=>P.logs.push(a.map(String).join(' '));
 try{new vm.Script(code,{filename:'page.js'}).runInThisContext()}catch(err){if(!o.noWebgl)throw err;const e=fire(win,'error',{error:err},false);if(!e.defaultPrevented)P.errors.push({where:'script',err})}
 if(o.flat||o.noWebgl){P.flight=g.flight$;await P.frame(3);return P}
 // What a test asks for by name, or changes: P.ev('gasHere=null').
 P.A=g.A;P.T=P.A.T;P.s=P.A.s;const say=new Function('T','c$','with(T)return eval(c$)');P.ev=c=>say(P.T,c);
 await P.frame(3);
 return P;
}

// Width and height out of the head of a picture.
function sizeOf(b){
 const v=new DataView(b.buffer,b.byteOffset,b.length),is=(i,t)=>[...t].every((c,k)=>b[i+k]===c.charCodeAt(0));
 if(is(1,'PNG'))return [v.getUint32(16),v.getUint32(20)];
 if(is(8,'WEBPVP8X'))return [1+(b[24]|b[25]<<8|b[26]<<16),1+(b[27]|b[28]<<8|b[29]<<16)];
 if(is(8,'WEBPVP8L')){const x=v.getUint32(21,true);return [1+(x&16383),1+(x>>14&16383)]}
 if(is(8,'WEBPVP8 '))return [v.getUint16(26,true)&16383,v.getUint16(28,true)&16383];
 for(let i=2;i+9<b.length&&b[i]===255;i+=2+v.getUint16(i+2))if(b[i+1]>=192&&b[i+1]<=195)return [v.getUint16(i+7),v.getUint16(i+5)];
 return [16,16]}

// ---- WebGL 2 that keeps books ----
const SIZE={RGBA16F:8,RGBA32F:16,RGBA32UI:16,RGBA8:4,RG16F:4,RG32F:8,R16F:2,R32F:4,R8:1,RGB10_A2:4,R11F_G11F_B10F:4,DEPTH_COMPONENT24:4,SRGB8_ALPHA8:4,RG8:2,RGBA:4,RED:1,RG:2,R32UI:4,RG32UI:8,RGBA16UI:8,DEPTH_COMPONENT32F:4,DEPTH_COMPONENT16:2,RGB16F:6,RGB8:3};
function makeGl(P){
 const names={},back={};let nextConst=100000;const konst=k=>{if(k in names)return names[k];const v=k==='TEXTURE0'?0x84C0:k==='COLOR_ATTACHMENT0'?0x8CE0:k==='NONE'||k==='NO_ERROR'?0:nextConst+=64;names[k]=v;back[v]=k;return v};
 const on=new Set(),st={fb:null,viewport:[0,0,300,150],mask:true,lost:false,active:0,bound:{},pack:null,prog:null,vao:null};
 const live=P.live={tex:new Map(),fb:new Set(),buf:new Set(),prog:new Set(),vao:new Set()};let n=0;
 const bytes=(f,w,h,d=1,levels=1)=>{const b=SIZE[back[f]]??4;let s=0;for(let l=0;l<levels;l++)s+=Math.max(1,w>>l)*Math.max(1,h>>l)*d*b;return s};
 const cur=t=>st.bound[t+'|'+st.active];
 // As strict as the browser: what is bound is null or a thing of that kind.
 const real=(who,x,kind)=>{if(x===undefined||x!==null&&x?.kind!==kind)throw TypeError(`Failed to execute '${who}': parameter is ${x===undefined?'undefined':typeof x==='object'?x.kind||'some object':typeof x+' '+x}`)};
 const M={
  getExtension:k=>k==='KHR_parallel_shader_compile'?(P.parallel===false?null:{COMPLETION_STATUS_KHR:konst('COMPLETION_STATUS_KHR')}):k==='EXT_disjoint_timer_query_webgl2'?(P.timer?{TIME_ELAPSED_EXT:konst('TIME_ELAPSED_EXT'),GPU_DISJOINT_EXT:konst('GPU_DISJOINT_EXT')}:null):k==='WEBGL_provoking_vertex'?null:k==='WEBGL_multi_draw'?null:k==='EXT_texture_filter_anisotropic'?{TEXTURE_MAX_ANISOTROPY_EXT:konst('TEXTURE_MAX_ANISOTROPY_EXT'),MAX_TEXTURE_MAX_ANISOTROPY_EXT:konst('MAX_TEXTURE_MAX_ANISOTROPY_EXT')}:{},
  createTexture(){const t={id:++n,kind:'tex',bytes:0,at:P.traceTex?Error().stack.split('\n').slice(3,7).join('|'):''};live.tex.set(t,t);return t},deleteTexture(t){if(t){live.tex.delete(t);t.dead=true}},
  createFramebuffer(){const f={id:++n,kind:'fb'};live.fb.add(f);return f},deleteFramebuffer(f){if(f){live.fb.delete(f);f.dead=true;if(st.fb===f)st.fb=null}},
  createBuffer(){const f={id:++n,kind:'buf',size:0};live.buf.add(f);return f},deleteBuffer(f){if(f){live.buf.delete(f);f.dead=true}},createProgram(){const f={id:++n,kind:'prog'};live.prog.add(f);return f},deleteProgram(f){if(f){live.prog.delete(f);f.dead=true}},createVertexArray(){const f={id:++n,kind:'vao'};live.vao.add(f);return f},deleteVertexArray(f){live.vao.delete(f)},
  createShader(){return {id:++n}},createSampler(){return {id:++n}},createQuery(){return {id:++n}},createRenderbuffer(){return {id:++n}},fenceSync(){return {id:++n}},
  shaderSource(o,x){o.src=x},getShaderSource:o=>o?.src||'',compileShader(){},getShaderParameter:()=>true,getShaderInfoLog:()=>'',getProgramInfoLog:()=>'',attachShader(p,o){(p.src??=[]).push(o.src||'');(p.parts??=[]).push(o)},getAttachedShaders:p=>p.parts||[],linkProgram(p){const s=new Set();for(const x of p.src||[])for(const m of x.replace(/\/\/[^\n]*/g,'').matchAll(/\buniform\s+(?:(?:highp|mediump|lowp)\s+)?\w+\s+([^;{]+);/g))for(const n of m[1].split(','))s.add(n.replace(/\[.*$/,'').trim());p.names=s},deleteShader(){},
  getProgramParameter:(p,k)=>/^ACTIVE_/.test(back[k])?0:true,getActiveUniform:()=>null,getUniformLocation:(p,k)=>{if(!p||p.dead){P.soft('getUniformLocation of a dead program '+k);return null}return p.names.has(k.replace(/\[.*$/,''))?{p,k}:null},getUniform:()=>0,getFragDataLocation:()=>0,getUniformBlockIndex:()=>0,uniformBlockBinding(){},
  useProgram(p){if(p?.dead)P.soft('useProgram: deleted program');real('useProgram',p,'prog');st.prog=p},
  bindFramebuffer(t,f){real('bindFramebuffer',f,'fb');if(f?.dead)P.soft('bindFramebuffer: deleted');st.fb=f},bindTexture(t,x){real('bindTexture',x,'tex');if(x?.dead)P.soft('bindTexture: deleted '+(x.at||''));st.bound[t+'|'+st.active]=x},activeTexture(u){st.active=u},
  bindBuffer(t,b){real('bindBuffer',b,'buf');if(back[t]==='PIXEL_PACK_BUFFER')st.pack=b},bufferData(){},bufferSubData(){},getBufferSubData(t,o,out){out.fill(0)},
  bindVertexArray(v){real('bindVertexArray',v,'vao');st.vao=v},
  texStorage2D(t,l,f,w,h){size('texStorage2D',w,h);const x=cur(t);if(x)x.bytes=bytes(f,w,h,1,l),x.dim=[back[f],w,h,1,l]},texStorage3D(t,l,f,w,h,d){size('texStorage3D',w,h);const x=cur(t);if(x)x.bytes=bytes(f,w,h,d,l),x.dim=[back[f],w,h,d,l]},texImage2D(t,l,f,w,h){const x=cur(t);if(x&&typeof w==='number'&&typeof h==='number'&&l===0&&arguments.length>7){size('texImage2D',w,h);x.bytes=bytes(f,w,h);x.dim=[back[f],w,h,1,1]}},
  readPixels(x,y,w,h,f,t,d){if(d===undefined)throw TypeError('readPixels: undefined');if(st.pack&&typeof d!=='number')P.soft('readPixels into an array with a pack buffer bound')},
  getParameter(k){const b=back[k];return b==='MAX_DRAW_BUFFERS'?8:b==='FRAMEBUFFER_BINDING'?st.fb:b==='VIEWPORT'?new Int32Array(st.viewport):b==='DEPTH_WRITEMASK'?st.mask:b==='MAX_TEXTURE_MAX_ANISOTROPY_EXT'?16:b==='GPU_DISJOINT_EXT'?false:b==='MAX_TEXTURE_SIZE'?16384:16},
  getQueryParameter:(q,k)=>back[k]==='QUERY_RESULT_AVAILABLE'?true:P.timer?P.timer*1e6:0,clientWaitSync:()=>konst('ALREADY_SIGNALED'),getSyncParameter:()=>konst('SIGNALED'),deleteSync(){},
  enable(k){on.add(back[k])},disable(k){on.delete(back[k])},isEnabled:k=>on.has(back[k]),depthMask(v){st.mask=v},viewport(...a){for(const x of a)if(!Number.isFinite(x))P.soft('viewport '+a);st.viewport=a},isContextLost:()=>st.lost,getError:()=>0,
  scissor(...a){for(const x of a)if(!Number.isFinite(x))P.soft('scissor '+a)},
 };
 const size=(n,w,h)=>{if(!(w>=1&&h>=1)||w%1||h%1)P.soft(n+' '+w+' x '+h)};
 const check=(k,l,v)=>{if(l===null||l===undefined)return;if(v===undefined||v===null)throw TypeError(k+' '+l.k+': undefined');let bad=false;if(typeof v==='number')bad=!Number.isFinite(v);else for(let i=0;i<v.length;i++)if(!Number.isFinite(+v[i])){bad=true;break}if(bad&&!(P.okNaN&&P.okNaN(l.k)))P.soft(k+' '+l.k+' is not finite: '+(typeof v==='number'?v:Array.from(v).slice(0,4)))};
 for(const k of ['1fv','2fv','3fv','4fv','1iv','2iv','3iv','4iv'])M['uniform'+k]=(l,v)=>check('uniform'+k,l,v);
 for(const k of ['1f','2f','3f','4f','1i','2i','3i','4i'])M['uniform'+k]=(l,...a)=>{for(const x of a)check('uniform'+k,l,x)};
 for(const k of ['2fv','3fv','4fv'])M['uniformMatrix'+k]=(l,t,v)=>check('uniformMatrix'+k,l,v);
 const NOOP=new Set('compressedTexSubImage3D texParameteri texParameterf framebufferTexture2D generateMipmap drawBuffers framebufferTextureLayer drawArraysInstanced drawArrays clear clearColor blendFuncSeparate colorMask blendFunc samplerParameteri samplerParameterf cullFace bindSampler vertexAttribPointer enableVertexAttribArray drawElementsInstanced drawElements depthFunc readBuffer flush blendColor vertexAttribDivisor renderbufferStorage polygonOffset pixelStorei frontFace framebufferRenderbuffer endQuery beginQuery deleteQuery copyTexSubImage3D blendEquation blendEquationSeparate bindRenderbuffer vertexAttribIPointer deleteRenderbuffer clearDepth blitFramebuffer bindBufferBase texSubImage2D texSubImage3D copyTexSubImage2D copyTexImage2D finish depthRange invalidateFramebuffer detachShader deleteSampler validateProgram bindAttribLocation disableVertexAttribArray stencilFunc clearBufferfv clearBufferuiv clearBufferiv drawRangeElements texImage3D hint sampleCoverage bufferDataX getContextAttributes checkFramebufferStatus'.split(' '));
 P.glState={on,st};P.mb=()=>{let b=0;for(const t of live.tex.values())b+=t.bytes;return b/1048576};
 return new Proxy(M,{get(t,k){if(k in t)return t[k];if(typeof k!=='string')return undefined;if(/^[A-Z]/.test(k))return konst(k);if(NOOP.has(k))return t[k]=()=>{};if(k==='canvas')return P.$('sky');P.soft('gl.'+k+' does not exist');return undefined}});
}

// ---- Web Audio that throws where a browser throws ----
function makeAudio(P){
 let made=0;
 const num=(n,...a)=>{for(const x of a)if(typeof x!=='number'||!Number.isFinite(x))throw TypeError("Failed to execute '"+n+"' on 'AudioParam': The provided float value is non-finite. ("+a.join(',')+')')},time=(n,t)=>{if(t<0)throw RangeError(n+' time '+t)};
 class Param{constructor(v=0){this._=v;this.now=v}get value(){return this._}set value(v){num('value',v);this._=v}
  setValueAtTime(v,t){num('setValueAtTime',v,t);time('setValueAtTime',t);this._=v;return this}linearRampToValueAtTime(v,t){num('linearRampToValueAtTime',v,t);time('linear',t);this._=v;return this}exponentialRampToValueAtTime(v,t){num('exponentialRampToValueAtTime',v,t);if(v===0)throw RangeError('exponentialRamp to 0');this._=v;return this}
  setTargetAtTime(v,t,c){num('setTargetAtTime',v,t,c);time('setTarget',t);if(c<0)throw RangeError('time constant '+c);this._=v;return this}cancelScheduledValues(t){num('cancel',t);return this}cancelAndHoldAtTime(t){num('hold',t);return this}setValueCurveAtTime(a,t,d){num('curve',t,d);if(!(d>0))throw RangeError('curve duration '+d);if(a.length<2)throw Error('curve too short');for(const x of a)num('curve',x);this._=a.at(-1);return this}}
 class Node_{constructor(c){this.context=c;this.out=[];this.channelCount=2;this.channelCountMode='max';this.channelInterpretation='speakers';this.type='sine';this.on={};P.nodes=(P.nodes||0)+1}
  connect(x){if(!x||!(x instanceof Node_||x instanceof Param))throw TypeError('connect: not an AudioNode');this.out.push(x);return x}disconnect(x){if(x&&!this.out.includes(x))throw Error('InvalidAccessError: disconnect: not connected');if(x)this.out.splice(this.out.indexOf(x),1);else this.out=[]}
  start(t=0,o=0,d){num('start',t,o);if(t<0||o<0)throw RangeError('start '+t+' '+o);if(this.started)throw Error("InvalidStateError: cannot call start more than once.");this.started=true;P.playing=(P.playing||0)+1}
  stop(t=0){num('stop',t);if(t<0)throw RangeError('stop '+t);if(!this.started)throw Error('InvalidStateError: cannot call stop without calling start first.');if(!this.stopped){this.stopped=true;P.playing--;this.context.ends.push({t:Math.max(t,this.context.currentTime),n:this})}}
  addEventListener(t,f){this['on'+t]=f}
  setPeriodicWave(){}getByteFrequencyData(){}getFloatTimeDomainData(){}getByteTimeDomainData(){}getFrequencyResponse(){}setPosition(){}setOrientation(){}}
 class Buffer_{constructor(n,l,r){if(!(n>0&&l>0&&l%1===0)||!(r>=3000))throw Error('NotSupportedError: createBuffer '+n+' '+l+' '+r);this.numberOfChannels=n;this.length=l;this.sampleRate=r;this.duration=l/r;this.d=Array.from({length:n},()=>new Float32Array(l))}getChannelData(i){return this.d[i]}copyToChannel(){}copyFromChannel(){}}
 const make=(c,...ps)=>{const n=new Node_(c);for(const [k,v] of ps)Object.defineProperty(n,k,{value:new Param(v),writable:false});return n};
 class Ctx{constructor(){made++;P.contexts=made;(P.ctxs??=[]).push(this);this.sampleRate=48000;this.state='suspended';this.t0=null;this.base=0;this.destination=new Node_(this);this.listener={setPosition(){},setOrientation(){}};this.ends=[];this.onstatechange=null;this.baseLatency=.01;P.audio=this;
   setInterval(()=>{},1e9).unref?.()}
  get currentTime(){return this.base+(this.state==='running'?(P.time-this.t0)/1000:0)}
  async resume(){if(P.audioBlocked)return new Promise(()=>{});if(this.state==='closed')throw Error('closed');if(this.state!=='running'){this.t0=P.time;this.state='running';this.tell('statechange')}}
  async suspend(){if(this.state==='running'){this.base=this.currentTime;this.state='suspended';this.tell('statechange')}}
  async close(){this.state='closed'}
  tell(t){this['on'+t]?.();for(const [n,f] of [...this.hears||[]])if(n===t)f()}addEventListener(t,f){(this.hears??=[]).push([t,f])}removeEventListener(t,f){this.hears=(this.hears||[]).filter(h=>h[0]!==t||h[1]!==f)}
  createMediaElementSource(e){if(!e?.play)throw TypeError('createMediaElementSource: not an element that plays');return new Node_(this)}
  createGain(){return make(this,['gain',1])}createOscillator(){return make(this,['frequency',440],['detune',0])}createBufferSource(){const n=make(this,['playbackRate',1],['detune',0]);n.buffer=null;n.loop=false;return n}createBiquadFilter(){return make(this,['frequency',350],['Q',1],['gain',0],['detune',0])}createStereoPanner(){return make(this,['pan',0])}createDelay(m=1){if(!(m>0&&m<180))throw Error('delay '+m);return make(this,['delayTime',0])}createDynamicsCompressor(){return make(this,['threshold',-24],['knee',30],['ratio',12],['attack',.003],['release',.25])}createWaveShaper(){const n=new Node_(this);n.curve=null;return n}createConvolver(){const n=new Node_(this);n.buffer=null;return n}createAnalyser(){return new Node_(this)}createChannelSplitter(){return new Node_(this)}createChannelMerger(){return new Node_(this)}createConstantSource(){return make(this,['offset',1])}createPanner(){return make(this,['positionX',0],['positionY',0],['positionZ',0],['orientationX',1],['orientationY',0],['orientationZ',0])}
  createBuffer(a,b,c){return new Buffer_(a,b,c)}createPeriodicWave(a,b){if(a.length!==b.length||a.length<2)throw Error('IndexSizeError periodic wave');return {}}
  // Nothing is decoded: a second of silence of the right kind.
  get audioWorklet(){return {addModule:async()=>{}}}
  async decodeAudioData(b){if(!b?.byteLength)throw Error('EncodingError: Unable to decode audio data');return new Buffer_(2,this.sampleRate,this.sampleRate)}}
 Ctx.Buffer=class extends Buffer_{constructor(o){super(o.numberOfChannels||1,o.length,o.sampleRate)}};
 Ctx.Offline=class extends Ctx{constructor(n,length,rate){super();if(typeof n==='object')({numberOfChannels:n=1,length,sampleRate:rate}=n);P.ctxs.pop();this.sampleRate=rate;this.want=[n,length,rate]}async startRendering(){return new Buffer_(...this.want)}};
 Ctx.Worklet=class extends Node_{constructor(c,name,o={}){super(c);const all=new Map;this.parameters={get:k=>{if(!all.has(k))all.set(k,new Param(o.parameterData?.[k]||0));return all.get(k)}};this.port={postMessage(){},onmessage:null}}};
 // The same for the sound, by the number of the node.
 if(P.record)for(const [C,what] of [[Param,'param'],[Node_,'node'],[Ctx,'context']])for(const [k,d] of Object.entries(Object.getOwnPropertyDescriptors(C.prototype))){
  if(k==='constructor')continue;const f=d.value,s=d.set;if(typeof f==='function')d.value=function(...a){P.calls.push(what+' '+(this.serial??=P.serial=(P.serial||0)+1)+'.'+k+' '+a.map(P.word).join(', '));return f.apply(this,a)};
  if(s)d.set=function(v){P.calls.push(what+' '+(this.serial??=P.serial=(P.serial||0)+1)+'.'+k+' = '+P.word(v));s.call(this,v)};Object.defineProperty(C.prototype,k,d)}
 return Ctx;
}
export const overlap=(a,b,pad=0)=>a.x0<b.x1-pad&&b.x0<a.x1-pad&&a.y0<b.y1-pad&&b.y0<a.y1-pad;
export function clashes(P,least=.12){const T=P.texts.filter(t=>t.a>least),out=[];for(let i=0;i<T.length;i++)for(let j=0;j<i;j++)if(overlap(T[i],T[j],1))out.push([T[j],T[i]]);return out}
export function outside(P,least=.12){return P.texts.filter(t=>t.a>least&&(t.x0<-1||t.x1>P.w+1||t.y0<-1||t.y1>P.h+1))}

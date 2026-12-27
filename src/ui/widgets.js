// What the pages of the menu are made of. Everything that shows a setting is told by syncAll() when the settings have changed behind its back.
export const el=(tag,what,...kids)=>{const e=document.createElement(tag);if(what?.[0]==='#')e.setAttribute('id',what.slice(1));else if(what)e.classList.add(...what.split(' '));e.append(...kids);return e}; // what: a name for #, or classes, or nothing
export const drawn=(html,what)=>{const e=el('div',what);e.innerHTML=html;return e};
export const button=(words,cls,go,label)=>{const e=el('button',cls,words);e.onclick=go;if(label)e.setAttribute('aria-label',label);return e};
export const column=(heading,...kids)=>el('div','',el('h3','',heading),...kids);
const all=[];
export const sync=f=>{all.push(f);return f},syncAll=()=>{for(const f of all)f()};
// How far a slider has come, for the line behind its knob.
export const paint=e=>e.style?.setProperty?.('--f',((e.value-e.min)/(e.max-e.min||1)).toFixed(3));
// id: of the element, get and set: the setting, show: how it is written, done: when it is let go of.
export function slider({id,words,min,max,step,get,set,show,done}){
 const e=el('input','#'+id),o=el('output'),l=el('label','',words+' ',o,e);for(const [n,v] of [['type','range'],['min',min],['max',max],['step',step]])e.setAttribute(n,v);l.setAttribute('for',id);
 sync(()=>{e.value=get();o.textContent=show(+get());paint(e)});e.oninput=()=>{set(+e.value);o.textContent=show(+e.value)};if(done)e.onchange=()=>done(+e.value);return l;
}
export function check({id,words,get,set}){const e=el('input','#'+id);e.setAttribute('type','checkbox');sync(()=>{e.checked=!!get()});e.onchange=()=>set(e.checked);return el('label','',words+' ',e)}
export function choice({id,words,of,get,set}){const e=el('select','#'+id);for(const [v,t] of of){const o=el('option','',t);o.setAttribute('value',v);e.append(o)}sync(()=>{e.value=get()});e.onchange=()=>set(e.value);return el('label','',words+' ',e)}

// The controller as a drawing that lives: every button, trigger and stick of it does what the real one does at that moment. Our own lines, nobody's product.
import {SIGNS} from './glyphs.js';

const LEFT=[160,150],RIGHT=[338,212],CROSS=[222,212],FACE=[400,150];
const O=(x,y,r)=>'M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+-2*r+' 0Z';
const BODY='M280 92H332C346 92 352 82 370 80C404 76 440 84 458 110C484 150 508 222 514 274C518 312 500 336 474 334C450 332 438 308 422 280C412 262 400 254 380 254H180C160 254 148 262 138 280C122 308 110 332 86 334C60 336 42 312 46 274C52 222 76 150 102 110C120 84 156 76 190 80C208 82 214 92 228 92Z';
const over=d=>d.replace(/([MCLHZ])([^A-Z]*)/g,(_,c,r)=>{const n=(r.match(/-?[\d.]+/g)||[]).map(Number);return c+(c==='H'?n.map(v=>560-v):n.map((v,i)=>i%2?v:560-v)).join(' ')}); // the same on the other side
const BUMPER='M95 104C109 66 148 50 190 52C214 53 227 62 231 80L230 86C215 83 208 75 190 73.500C155 70.500 121 80 103 107Z',TRIGGER='M128 51C123 27 138 7 166 5C191 3 207 13 209 30L210 46C184 40 154 41 128 51Z';
// The lines that make a sign, taken from its own box to a place in the drawing.
const lines=(k,x,y,z)=>'<g class="l" transform="translate('+(x-SIGNS[k].w/2*z).toFixed(2)+' '+(y-12*z).toFixed(2)+') scale('+z+')">'+SIGNS[k].parts.slice(2).map(([w,d])=>w==='fill'?'<path class="lf" d="'+d+'"/>':'<path d="'+d+'" stroke-width="'+w+'"/>').join('')+'</g>';
const part=(b,inside)=>'<g class="b" data-b="'+b+'">'+inside+'</g>',f=(d,c='f')=>'<path class="'+c+'" d="'+d+'"/>';
const stick=(n,b,[x,y])=>part(b,f(O(x,y,34),'w')+f(O(x,y,28),'h')+'<path class="arc '+n+'" d=""/><g class="cap '+n+'">'+f(O(x,y,21))+f(O(x,y,14.5),'h')+'</g>');
const [cx,cy]=CROSS,arm=(b,x,y)=>part(b,f(x?'M'+(cx+x*9.5)+' '+(cy-9)+'H'+(cx+x*28)+'Q'+(cx+x*31)+' '+(cy-9)+' '+(cx+x*31)+' '+(cy-6)+'V'+(cy+6)+'Q'+(cx+x*31)+' '+(cy+9)+' '+(cx+x*28)+' '+(cy+9)+'H'+(cx+x*9.5)+'L'+cx+' '+cy+'Z':'M'+(cx-9)+' '+(cy+y*9.5)+'V'+(cy+y*28)+'Q'+(cx-9)+' '+(cy+y*31)+' '+(cx-6)+' '+(cy+y*31)+'H'+(cx+6)+'Q'+(cx+9)+' '+(cy+y*31)+' '+(cx+9)+' '+(cy+y*28)+'V'+(cy+y*9.5)+'L'+cx+' '+cy+'Z')+f(x?'M'+(cx+x*22)+' '+(cy-3.4)+'L'+(cx+x*25.6)+' '+cy+'L'+(cx+x*22)+' '+(cy+3.4):'M'+(cx-3.4)+' '+(cy+y*22)+'L'+cx+' '+(cy+y*25.6)+'L'+(cx+3.4)+' '+(cy+y*22),'t'));
const face=(b,dx,dy)=>part(b,f(O(FACE[0]+dx*27,FACE[1]+dy*27,14.5))+lines(b,FACE[0]+dx*27,FACE[1]+dy*27,1.12)),small=(b,x,y,r)=>part(b,f(O(x,y,r))+lines(b,x,y,r/12.4));
const trigger=(b,d,x)=>part(b,f(d)+'<clipPath id="in'+b+'"><path d="'+d+'"/></clipPath><rect class="fill" data-fill="'+b+'" x="120" y="51" width="320" height="0" clip-path="url(#in'+b+')"/><path class="e" d="'+d+'"/>'+lines(b,x,27,1));
export const ART='<svg class="art" viewBox="14 0 532 356" aria-hidden="true"><defs><linearGradient id="skin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffeedb" stop-opacity=".13"/><stop offset=".55" stop-color="#ffeedb" stop-opacity=".05"/><stop offset="1" stop-color="#ffeedb" stop-opacity=".02"/></linearGradient><clipPath id="shell"><path d="'+BODY+'"/></clipPath></defs>'+
 // How the motors in the grips run, and those in the triggers
 ['M30 262C26 294 38 326 62 340','M20 256C14 296 30 336 58 352'].map((d,i)=>'<path class="hum" data-hum="0" data-i="'+i+'" d="'+d+'"/><path class="hum" data-hum="1" data-i="'+i+'" d="'+over(d)+'"/>').join('')+
 trigger(6,TRIGGER,167)+trigger(7,over(TRIGGER),393)+part(4,f(BUMPER)+lines(4,166,62.5,.74))+part(5,f(over(BUMPER))+lines(5,394,62.5,.74))+
 '<path d="'+BODY+'" fill="#0d0a08" fill-opacity=".72"/><path d="'+BODY+'" fill="url(#skin)"/><g clip-path="url(#shell)"><path class="rim" d="'+BODY+'"/>'+[0,1,2,3].map(i=>{const d='M'+(66+i*11)+' '+(214+i*4)+'C'+(56+i*11)+' '+(250+i*2)+' '+(54+i*11)+' '+(286-i*3)+' '+(66+i*10)+' '+(312-i*5);return '<path class="h" d="'+d+'"/><path class="h" d="'+over(d)+'"/>'}).join('')+'</g><path class="edge" d="'+BODY+'"/>'+
 '<path class="h" d="M232 100H328M236 246H324"/>'+stick('left',10,LEFT)+stick('right',11,RIGHT)+f(O(cx,cy,39),'w')+arm(12,0,-1)+arm(13,0,1)+arm(14,-1,0)+arm(15,1,0)+
 face(0,0,1)+face(1,1,0)+face(2,-1,0)+face(3,0,-1)+small(8,247,146,9.5)+small(9,313,146,9.5)+small(16,280,121,11.5)+small(17,280,172,7.5)+'</svg>';
// Moves it. value, axes: as the browser gives them, now: what the motors do, or nothing.
const all=(svg,s)=>[...svg.querySelectorAll(s)],num=(e,n)=>+e.getAttribute(n);
const known=svg=>({b:all(svg,'.b').map(e=>[e,num(e,'data-b')]),fill:all(svg,'.fill').map(e=>[e,num(e,'data-fill')]),hum:all(svg,'.hum').map(e=>[e,num(e,'data-hum'),num(e,'data-i')]),sticks:[['left',0,LEFT],['right',2,RIGHT]].map(([n,i,p])=>[svg.querySelector('.cap.'+n),svg.querySelector('.arc.'+n),i,p])});
let of=null,K=null;
export function moveArt(svg,{value,axes},now){
 if(of!==svg){of=svg;K=known(svg)}
 for(const [e,b] of K.b)e.classList.toggle('on',(value[b]||0)>(b===6||b===7?.95:.5));
 for(const [e,b] of K.fill){const h=47*(value[b]||0);e.setAttribute('y',(51-h).toFixed(1));e.setAttribute('height',(h+1).toFixed(1))}
 for(const [cap,arc,i,[x,y]] of K.sticks){
  const u=axes[i]||0,v=axes[i+1]||0,l=Math.min(1,Math.hypot(u,v)),a=Math.atan2(v,u);
  // The cap tilts as it goes over: it gets narrow in the direction it leans to.
  cap.setAttribute('transform','translate('+(10*u).toFixed(2)+' '+(10*v).toFixed(2)+') rotate('+(a*57.3).toFixed(1)+' '+x+' '+y+') translate('+x+' '+y+') scale('+(1-.14*l).toFixed(3)+' 1) translate('+-x+' '+-y+') rotate('+(-a*57.3).toFixed(1)+' '+x+' '+y+')');
  const w=.62,p=t=>(x+34*Math.cos(t)).toFixed(1)+' '+(y+34*Math.sin(t)).toFixed(1);arc.setAttribute('d',l<.06?'':'M'+p(a-w)+'A34 34 0 0 1 '+p(a+w));arc.style.opacity=l.toFixed(2);
 }
 for(const [e,m,i] of K.hum)e.style.opacity=now?(now[m]*(i?.6:1)).toFixed(2):0;
}

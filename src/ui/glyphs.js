// Signs for what lies under the fingers: buttons, triggers, sticks and the cross of a controller, drawn as lines, 24 units high. The page takes them as
// SVG and the instruments draw the same lines on their canvas, so they are sharp at any size and look alike in both. No page is needed here.
//
// A sign is {w, parts}: how wide, and [what, path, how strong, colour] from the back to the front. what: 'fill' or a number, the width of a line.
export const INK={pale:'#fff4e4',ring:'#eedfcd',dark:'#0d0a08',gold:'#ffc38a',a:'#b5d3a6',b:'#f0a08a',x:'#afd0f0',y:'#f1d095'};
const round=(x,y,r)=>'M'+(x-r)+' '+y+'a'+r+' '+r+' 0 1 0 '+2*r+' 0a'+r+' '+r+' 0 1 0 '+-2*r+' 0Z';
// Letters of our own, one line each, ten units high round the middle.
const LETTER={A:'M-3.7 5L0-5L3.7 5M-2.4 1.7H2.4',B:'M-2.9-5V5H.6A2.72 2.72 0 0 0 .6-.44H-2.9M-2.9-5H.2A2.28 2.28 0 0 1 .2-.44',X:'M-3.4-5L3.4 5M3.4-5L-3.4 5',Y:'M-3.6-5L0 .3L3.6-5M0 .3V5',L:'M-2.2-5V5H2.8',R:'M-2.8 5V-5H.3A2.7 2.7 0 0 1 .3 .4H-2.8M.3 .4L3.2 5',
 T:'M-3.5-5H3.5M0-5V5',P:'M-2.7 5V-5H.3A2.85 2.85 0 0 1 .3 .7H-2.7',0:'M0-5C-2.4-5-3-2.6-3 0S-2.4 5 0 5S3 2.6 3 0S2.4-5 0-5Z',1:'M-2-3L.6-5V5',2:'M-2.8-2.6C-2.6-4.2-1.4-5 0-5C1.7-5 2.8-3.9 2.8-2.5C2.8-.6-1.6 2.2-2.9 5H3',3:'M-2.6-4C-1.8-4.7-1-5 0-5C1.5-5 2.5-4 2.5-2.7S1.4-.4 0-.4C1.7-.4 2.9.6 2.9 2.2S1.7 5 0 5C-1.3 5-2.2 4.6-2.9 3.7',
 4:'M1.4 5V-5L-3.2 2H3.2',5:'M2.5-5H-2L-2.4-.4C-1.6-1-1-1.2 0-1.2C1.7-1.2 2.9 0 2.9 1.8S1.7 5 0 5C-1.2 5-2 4.6-2.8 3.8',6:'M2.2-4.4C-1-5.6-3 -2-2.9 1.6C-2.9 3.7-1.7 5 0 5S2.9 3.7 2.9 1.9S1.7-1 0-1S-2.8.2-2.9 1.6',7:'M-3-5H3L-.8 5',8:'M0-5C-1.5-5-2.4-4-2.4-2.8S-1.4-.6 0-.6S2.4-1.6 2.4-2.8S1.5-5 0-5ZM0-.6C-1.8-.6-2.8.6-2.8 2.2S-1.7 5 0 5S2.8 3.8 2.8 2.2S1.8-.6 0-.6Z',9:'M-2.2 4.4C1 5.6 3 2 2.9-1.6C2.9-3.7 1.7-5 0-5S-2.9-3.7-2.9-1.9S-1.7 1 0 1S2.8-.2 2.9-1.6'};
const num=/-?(?:\d+\.?\d*|\.\d+)/g;
// A letter at another place and size: every number is moved, so one path is enough and nothing needs a transform.
function put(ch,x,y,k){
 return LETTER[ch].replace(/([A-Za-z])([^A-Za-z]*)/g,(_,c,rest)=>{
  const n=(rest.match(num)||[]).map(Number),up=c.toUpperCase(),at=(v,o,rel)=>+(v*k+(rel?0:o)).toFixed(2),low=c!==up;if(up==='Z')return c;
  if(up==='H')return c+n.map(v=>at(v,x,low)).join(' ');if(up==='V')return c+n.map(v=>at(v,y,low)).join(' ');
  if(up==='A')return c+n.map((v,i)=>i%7<2?+(v*k).toFixed(2):i%7<5?v:at(v,i%7===5?x:y,low)).join(' ');
  return c+n.map((v,i)=>at(v,i%2?y:x,low)).join(' ')});
}
const say=(word,x,y,k,wide=1.75,ink='pale',step=8.1)=>[...word].map((c,i)=>[wide,put(c,x+(i-(word.length-1)/2)*step*k,y,k),1,ink]);
const face=(ch,ink)=>({w:24,parts:[['fill',round(12,12,10.6),.74,'dark'],[1.5,round(12,12,10.2),.95,ink],...say(ch,12,12,1.02,2,ink)]});
const flip=(d,w)=>d.replace(/([A-Za-z])([^A-Za-z]*)/g,(_,c,rest)=>{const n=(rest.match(num)||[]).map(Number),up=c.toUpperCase(),m=v=>+(c===up?w-v:-v).toFixed(2);if(up==='Z'||up==='V')return c+n.join(' ');if(up==='H')return c+n.map(m).join(' ');if(up==='A')return c+n.map((v,i)=>i%7===5?m(v):i%7===4?1-v:v).join(' ');return c+n.map((v,i)=>i%2?v:m(v)).join(' ')});
const BUMPER='M9.5 4.6H26A3 3 0 0 1 29 7.6V16.4A3 3 0 0 1 26 19.4H4A3 3 0 0 1 1 16.4V13.4C1 8 4 4.6 9.5 4.6Z',TRIGGER='M11.5 1.6H22A3 3 0 0 1 25 4.6V19.4A3 3 0 0 1 22 22.4H4A3 3 0 0 1 1 19.4V13.4C1 6 5 1.6 11.5 1.6Z';
const shoulder=(word,d,w,right,low)=>{const p=right?flip(d,w):d;return {w,parts:[['fill',p,.74,'dark'],[1.4,p,.9,'ring'],...say(word,w/2+(right?-.3:.3),low,.86,1.75)]}};
const small=(...parts)=>({w:24,parts:[['fill',round(12,12,10.6),.74,'dark'],[1.4,round(12,12,10.2),.9,'ring'],...parts]});
// A stick: a cap with its letter, and where it is moved to. pushed: the whole cap is lit.
const HEADS={left:'M3.6 8.9L.9 12L3.6 15.1',right:'M26.4 8.9L29.1 12L26.4 15.1',up:'M11.9 3.3L15 .8L18.1 3.3',down:'M11.9 20.7L15 23.2L18.1 20.7'};
function stick(ch,...ways){
 const r=ways.includes('up')?6.9:8.2;return {w:30,parts:[['fill',round(15,12,r+.3),.74,'dark'],[1.4,round(15,12,r),.9,'ring'],...say(ch,15,12,ways.includes('up')?.62:.72,1.6),...ways.flatMap(w=>[[4.2,HEADS[w],.5,'dark'],[1.9,HEADS[w],1,'gold']])]};
}
const pushed=ch=>({w:24,parts:[['fill',round(12,12,10.6),.74,'dark'],[1.4,round(12,12,10.2),.9,'ring'],['fill',round(12,12,7),1,'gold'],...say(ch,12,12,.72,1.9,'dark')]});
const CROSS='M8.6 2.4H15.4V8.6H21.6V15.4H15.4V21.6H8.6V15.4H2.4V8.6H8.6Z',ARMS=['M9.4 3.2H14.6V9.2L12 11.6L9.4 9.2Z','M9.4 20.8H14.6V14.8L12 12.4L9.4 14.8Z','M3.2 9.4V14.6H9.2L11.6 12L9.2 9.4Z','M20.8 9.4V14.6H14.8L12.4 12L14.8 9.4Z'];
const cross=(...on)=>({w:24,parts:[['fill',CROSS,.74,'dark'],[1.4,CROSS,.9,'ring'],...on.map(i=>['fill',ARMS[i],1,'gold'])]});
const plate=word=>({w:24,parts:[['fill','M5 3.4H19A3 3 0 0 1 22 6.4V17.6A3 3 0 0 1 19 20.6H5A3 3 0 0 1 2 17.6V6.4A3 3 0 0 1 5 3.4Z',.74,'dark'],[1.4,'M5 3.4H19A3 3 0 0 1 22 6.4V17.6A3 3 0 0 1 19 20.6H5A3 3 0 0 1 2 17.6V6.4A3 3 0 0 1 5 3.4Z',.9,'ring'],...say(word,12,12,.78,1.6)]});
// By the number the browser gives a button, and by name for the sticks and their ways: 'x0' is the first axis, sideways, 'x1' the second, up and down.
export const SIGNS={0:face('A','a'),1:face('B','b'),2:face('X','x'),3:face('Y','y'),4:shoulder('LB',BUMPER,30,false,12),5:shoulder('RB',BUMPER,30,true,12),6:shoulder('LT',TRIGGER,26,false,12.4),7:shoulder('RT',TRIGGER,26,true,12.4),
 8:small(['fill','M10.6 10.6H17.4V16H10.6Z',.0,'dark'],[1.5,'M9.4 13.6H6.6V8H13.6V9.6',1,'pale'],[1.5,'M10.4 10.4H17.4V16H10.4Z',1,'pale']),9:small([1.7,'M7.4 8.4H16.6M7.4 12H16.6M7.4 15.6H16.6',1,'pale']),
 10:pushed('L'),11:pushed('R'),12:cross(0),13:cross(1),14:cross(2),15:cross(3),16:small([1.6,round(12,12,4.4),1,'pale'],['fill',round(12,12,1.5),1,'pale']),17:small([1.6,'M12 14V6.6M9 9.2L12 6.4L15 9.2M7.2 12.6V17H16.8V12.6',1,'pale']),
 x0:stick('L','left','right'),x1:stick('L','up','down'),x2:stick('R','left','right'),x3:stick('R','up','down'),left:stick('L','left','right','up','down'),right:stick('R','left','right','up','down'),cross:cross()};
export const signOf=k=>SIGNS[k]??=plate(k>17?'P'+(k-17)%10:'0');
// For the page. It stands on the line of the text beside it and grows with it, see .g in style.css.
export function svgOf(k,name=''){
 const s=signOf(k);
 return '<svg class="g" viewBox="0 0 '+s.w+' 24" style="width:'+(s.w/24).toFixed(3)+'em" '+(name?'role="img" aria-label="'+name+'"':'aria-hidden="true"')+'>'+s.parts.map(([how,d,a,ink])=>how==='fill'?'<path d="'+d+'" fill="'+INK[ink]+'" fill-opacity="'+a+'" stroke="none"/>':'<path d="'+d+'" stroke="'+INK[ink]+'" stroke-opacity="'+a+'" stroke-width="'+how+'"/>').join('')+'</svg>';
}
// For the instruments: h high, its left edge at x, its middle at y. Gives back how wide it is.
const paths=new Map(),pathOf=d=>{let p=paths.get(d);if(!p)paths.set(d,p=new Path2D(d));return p};
export const wideOf=(k,h)=>signOf(k).w*h/24;
export function drawSign(g,k,x,y,h){
 const s=signOf(k),z=h/24;if(typeof Path2D==='undefined')return s.w*z;
 const was=g.globalAlpha;g.save();g.translate(x,y-h/2);g.scale(z,z);g.lineCap=g.lineJoin='round';
 for(const [how,d,a,ink] of s.parts){g.globalAlpha=was*a;if(how==='fill'){g.fillStyle=INK[ink];g.fill(pathOf(d))}else{g.strokeStyle=INK[ink];g.lineWidth=how;g.stroke(pathOf(d))}}
 g.restore();return s.w*z;
}

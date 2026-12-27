// Advance widths out of the real fonts, so that boxes of words are the ones the browser draws.
import fs from 'fs';
function load(file){
 const b=fs.readFileSync(file),n=b.readUInt16BE(4),T={};for(let i=0;i<n;i++){const o=12+16*i;T[b.toString('latin1',o,o+4)]={o:b.readUInt32BE(o+8),l:b.readUInt32BE(o+12)}}
 const em=b.readUInt16BE(T.head.o+18),many=b.readUInt16BE(T.hhea.o+34),adv=g=>b.readUInt16BE(T.hmtx.o+4*Math.min(g,many-1))/em;
 const c=T.cmap.o,k=b.readUInt16BE(c+2);let sub=0;for(let i=0;i<k;i++){const p=b.readUInt16BE(c+4+8*i),e=b.readUInt16BE(c+6+8*i),o=c+b.readUInt32BE(c+8+8*i);if(p===3&&(e===1||e===10)&&b.readUInt16BE(o)===4)sub=o}
 const sx=b.readUInt16BE(sub+6)/2,E=sub+14,S=E+2*sx+2,D=S+2*sx,R=D+2*sx;
 const glyph=u=>{for(let i=0;i<sx;i++)if(b.readUInt16BE(E+2*i)>=u){const s=b.readUInt16BE(S+2*i);if(s>u)return 0;const d=b.readUInt16BE(D+2*i),r=b.readUInt16BE(R+2*i);if(!r)return (u+d)&65535;const g=b.readUInt16BE(R+2*i+r+2*(u-s));return g?(g+d)&65535:0}return 0};
 const memo=new Map();return ch=>{let v=memo.get(ch);if(v===undefined){v=adv(glyph(ch.codePointAt(0)));memo.set(ch,v)}return v};
}
const F='C:/Windows/Fonts/',fonts={};const get=f=>fonts[f]??=load(F+f);
export function width(text,font,space=0){
 const m=/^(?:(\d+|bold)\s+)?([\d.]+)px\s+(.*)$/.exec(font);if(!m)return 0;const w=m[1]==='bold'?700:+(m[1]||400),z=+m[2],f=/Consolas/.test(m[3])?'consola.ttf':w<=350?'segoeuil.ttf':w<=500?'segoeui.ttf':w<=600?'seguisb.ttf':'segoeuib.ttf',a=get(f);
 let s=0;for(const ch of text)s+=a(ch)*z+space;return s;
}
if(process.argv[1]?.endsWith('font.mjs')){console.log(width('Seen from far away','300 20px "Segoe UI"'),width('SECONDS LEFT ON YOUR CLOCK','500 10.5px "Segoe UI"',1.6),width('0:07.85','400 11.5px Consolas'))}

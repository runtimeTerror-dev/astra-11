// What stands on the displays, in a stroke font of the craft's own. The live parts are drawn over it in the shader.
// Returns the drawing and the box of every face in it. Drawn at twice the size of its own numbers.
export function craftInk(){
 const BIG=2,c=document.createElement('canvas'),x=c.getContext('2d'),at={},ice='#7fd4ff',dim='#2c5e7c',label='#5196bd',hot='#ff9a3c';c.width=1200*BIG;c.height=480*BIG;x.scale(BIG,BIG);
 const F={A:'000416364440 0343',B:'000636454433423100 0333',C:'4536160501103041',D:'000626442000',E:'46060040 0333',F:'460600 0333',G:'45361605011030414323',H:'0006 4046 0343',I:'1016',K:'0006 4603 1340',L:'060040',M:'0006244640',N:'00064046',O:'010516364541301001',P:'000636454433 0333',R:'000636454433 0333 2340',S:'4536160504133342413010 1001',T:'0646 2620',U:'060110304146',V:'062046',W:'0610233046',X:'0046 0640',Y:'062346 2320',Z:'06460040',
  0:'010516364541301001',1:'152620 1030',2:'0516364544000040',3:'0516364544334241301001 1333',4:'30360242',5:'460604344341301001',6:'4536160501103041423303',7:'064610',8:'130405163645443342413010010213 1333',9:'01103041453616050413 1343','-':'1333','.':'1011','/':'0046',':':'2122 2425','+':'0343 2125'};
 let px=0,py=0,ph=0;
 const say=(s,X,Y,h,ink=ice,bold=.16,wide=1)=>{const k=h/6;x.lineWidth=h*bold;x.strokeStyle=ink;x.lineJoin='miter';x.lineCap='butt';for(const q of String(s)){for(const l of (F[q]||'').split(' ')){if(!l)continue;x.beginPath();for(let i=0;i<l.length;i+=2)x[i?'lineTo':'moveTo'](X+l[i]*k*wide,Y-l[i+1]*k);if(l.length>6&&l.slice(0,2)===l.slice(-2))x.closePath();x.stroke()}X+=(q===' '?3.4:q==='.'||q==='I'?3.6:5.7)*k*wide}return X};
 const put=(name,w,h,f)=>{if(px+w>1200){px=0;py+=ph+10;ph=0}at[name]=[px,py,w,h].map(v=>v*BIG);x.save();x.translate(px,py);x.beginPath();x.rect(0,0,w,h);x.clip();f(w,h);x.restore();px+=w+10;ph=Math.max(ph,h)};
 const box=(a,b,w,h,ink)=>{x.fillStyle=ink;x.fillRect(a,b,w,h)},face=(name,f)=>put(name,384,288,()=>{x.lineWidth=2;f()}),ln=(ink,w,...p)=>{x.strokeStyle=ink;x.lineWidth=w;x.beginPath();p.forEach(([a,b],i)=>x[i?'lineTo':'moveTo'](a,b));x.stroke()},frame=(a,b,w,h,ink=dim)=>ln(ink,2,[a+8,b],[a+w,b],[a+w,b+h-8],[a+w-8,b+h],[a,b+h],[a,b+8],[a+8,b]);
 face('SCREEN0',()=>{frame(8,8,368,272);say('SPD',16,30,11,label,.18);say('ALT',330,30,11,label,.18);say('HDG',179,277,9,label,.18);
  say('KM/H',42,174,9,label,.18);say('KM/S',42,190,9,label,.18);say('M',336,174,9,label,.18);say('KM',328,190,9,label,.18);
  for(let i=0;i<17;i++){const y=52+i*11.5,l=i%4?6:12;ln(dim,2,[18,y],[18+l,y]);ln(dim,2,[366,y],[366-l,y])}
  ln(hot,4,[128,144],[166,144],[174,152]);ln(hot,4,[256,144],[218,144],[210,152]);box(189,141,6,6,hot);
  x.strokeStyle=dim;x.lineWidth=2;x.beginPath();x.arc(192,144,104,-2.5,-.64);x.stroke();for(let i=-4;i<5;i++){const a=-Math.PI/2+i*.22,c=Math.cos(a),s=Math.sin(a);ln(ice,i?2:4,[192+104*c,144+104*s],[192+(i%2?110:116)*c,144+(i%2?110:116)*s])}
  frame(22,128,62,32,ice);frame(300,128,62,32,ice)});
 face('SCREEN1',()=>{frame(8,8,368,272);say('PROPULSION',18,32,12,ice,.17);ln(dim,2,[18,42],[366,42]);
  ['1','2','3','4'].forEach((s,i)=>{say(s,34+i*46,268,13,ice,.17);frame(24+i*46,60,30,188);for(let k=0;k<9;k++)ln(dim,1.5,[19+i*46,72+k*21],[24+i*46,72+k*21])});
  say('DOUBLE BOOST',222,64,11,label,.17);say('CORE TEMP',222,186,11,label,.17);frame(222,196,140,18);say('HULL',222,238,11,label,.17);frame(222,246,140,18);x.strokeStyle=dim;x.lineWidth=12;x.beginPath();x.arc(292,124,40,2.36,7.06);x.stroke()});
 face('SCREEN2',()=>{frame(8,8,368,272);say('NAV',18,32,12,ice,.17);say('BEARING TO PRIMARY',74,32,11,label,.17);ln(dim,2,[18,42],[366,42]);
  for(const r of [34,68,102]){x.strokeStyle=dim;x.lineWidth=r>90?2.5:1.5;x.beginPath();x.arc(192,160,r,0,7);x.stroke()}for(let i=0;i<24;i++){const a=i*Math.PI/12,c=Math.cos(a),s=Math.sin(a),l=i%6?4:9;ln(ice,2,[192+102*c,160+102*s],[192+(102-l)*c,160+(102-l)*s])}
  ln(ice,3,[184,170],[192,150],[200,170],[192,165],[184,170]);['LINK','FIELD','TRIM'].forEach((s,i)=>{say(s,20,84+i*34,10,label,.17);box(20,90+i*34,40,4,i?'#12283a':ice)});say('RNG',250,264,11,label,.17);say('KM',342,264,11,label,.17)});
 put('DIGITS',330,45,()=>{for(let i=0;i<11;i++)say('0123456789-'[i],30*i+6,38,31,'#fff',.15,.9)});
 // Six lamps, three to a row.
 put('WARN',336,168,()=>{['PLASMA','FIELD','HEAT','TIDE','SEAL','POWER'].forEach((s,i)=>{const X=112*(i%3),Y=84*(i/3|0),k=s.length>5?.86:1,l=[...s].reduce((n,q)=>n+(q==='I'?3.6:5.7),-1.7)*20/6*k;frame(X+5,Y+6,102,72);say(s,X+56-l/2,Y+52,20,ice,.18,k)})});
 return {canvas:c,at};
}

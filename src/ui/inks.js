// Every kind of drawing on a canvas is a program for the browser too. The first time that a filling, a picture or a run of colours is laid down in a way it
// has not had to draw before, it writes one, and all pictures wait until the card has it: 1.5 s for a run of 25 colours, .1 to .3 s for each of the others. A
// colour that is quite opaque counts as another kind than the same one a little fainter, a picture on whole pixels as another than one between them. The
// instruments use all of them sooner or later, some only in the gas of the hole or in Double Boost, so each is drawn here once while the page is loading.
// tools/test/inks.mjs lists which ones came in flight for the first time.
import {glass,ink} from './hud.js';
let stamp=null;
const plate=()=>{if(stamp)return stamp;stamp=document.createElement('canvas');stamp.width=stamp.height=16;const g=stamp.getContext('2d');g.fillStyle='#fff8';g.fillRect(0,0,16,16);return stamp};
// Behind drawHud, in the same picture. A sheet with bent lines on it is drawn finer than one without, and one that goes on from what lay there in another way
// than an empty one: that is one kind more for each. So their own sheet begins empty and with a circle, as it always does, and the glass has none.
export function everyInk(){
 for(const g of [ink,glass]){
  const own=g===ink,run=g.createLinearGradient(0,2,0,40);for(let i=0;i<=24;i++)run.addColorStop(i/24,'rgba(255,'+(120+4*i)+','+(50+4*i)+','+(.2+.03*i)+')');
  g.save();g.setTransform(1,0,0,1,0,0);g.shadowColor='rgba(0,0,0,0)';g.shadowBlur=0;g.strokeStyle='rgba(160,90,40,.5)';
  if(own){g.clearRect(0,0,g.canvas.width,g.canvas.height);g.beginPath();g.arc(12,40,6,0,7);g.stroke()}
  for(const over of own?['source-over']:['source-over','destination-over'])for(const a of [1,.6]){
   g.globalCompositeOperation=over;g.globalAlpha=a;g.fillStyle='rgba(160,90,40,.5)';g.fillRect(4,4,16,16);g.fillRect(4.4,24.3,13.3,.9);
   g.drawImage(plate(),24,4);g.drawImage(plate(),44.3,4.4,13.2,13.7);
   if(own){g.beginPath();g.moveTo(64,4);g.lineTo(70.5,14);g.lineTo(57.5,14);g.fill();g.fillStyle=run;g.fillRect(74,2,5,38);g.fillRect(82.3,2.4,5,38)}
  }
  g.restore();
 }
}

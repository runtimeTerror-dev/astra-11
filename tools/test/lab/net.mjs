import {boot} from './page.mjs';import {trail} from './lib.mjs';
// Files that do not come. What breaks off once is asked for again and nobody hears of it. What stays away ends the start at once, with the reason in
// words, and the next press of the button works as soon as it is there. No try leaves more on the card than the one before, and nothing is made twice.
console.warn=()=>{};
const page=async()=>{const P=await boot({w:1280,h:720,muteErrors:true});P.T.ink.canvas.setAttribute('id','ink');await P.frame(5);return P};
const card=P=>[P.mb().toFixed(1)+' MB',...Object.entries(P.live).map(([k,m])=>m.size+' '+k)].join(', ');
// Presses the button and waits until it flies or has given up, then until nothing goes on behind the still view and no file is asked for any more. stop: Escape after so many frames.
async function press(P,what,stop=0){
 const at=P.time,said=P.toasts.length,real=Date.now(),asked=new Map,was_=P.away;P.away=p=>{if(!/\/sound\//.test(p))asked.set(p,(asked.get(p)||0)+1);return was_?.(p,asked.get(p))};
 P.down('Enter');P.up('Enter');let k=0;do{await P.frame();if(++k===stop)await P.press('Escape')}while(P.A.flight.state==='load'&&Date.now()-real<2e5);
 const state=P.A.flight.state,took=(P.time-at)/1000,word=P.toasts.slice(said).join(' / ');let was='',n=0;for(const t=Date.now();state!=='fly'&&n<150&&Date.now()-t<3e4;){await P.frame();const now=card(P);n=now===was?n+1:0;was=now}
 if(state!=='fly')await P.run(8);P.away=was_;const more=[...asked].filter(([,n])=>n>1).map(([p,n])=>p.split('/').pop()+' '+n+' times');
 console.log(what+': '+(state==='fly'?'flies':state!=='off'?state:stop?'on the ground':'on the ground after '+took.toFixed(took<2?1:0)+' s')+', '+(word?'"'+word+'"':'nothing said')+(stop?'':', '+asked.size+' files asked for'+(more.length?', '+more.join(', '):''))+(P.errors.length?', errors '+P.errors.splice(0).map(e=>trail(e.err)).join('; '):''));return was;
}
// A few things are made at their first use in the air.
let P=await page();await press(P,'all is there');await P.run(2);const right=card(P),same=async P=>{await P.run(2);const c=card(P);console.log('  on the card in flight: '+(c===right?'as without all that':right+', here '+c))};
P=await page();P.away=(p,n)=>/fighter\.pack|works_orm|cells/.test(p)&&n<2&&(/pack/.test(p)?'gone':/orm/.test(p)?'short':'silent');await press(P,'three files fail once');await same(P);
P=await page();P.offline=true;const first=await press(P,'no net'),second=await press(P,'and again');console.log('  on the card after the second try: '+(first===second?'the same':first+', then '+second));
// Then one file after the other comes back.
P.offline=false;const away={pack:'gone',works_orm:'gone',cells:'gone'},say=async(what,k,how)=>{away[k]=how;await press(P,what)};P.away=p=>away[Object.keys(away).find(k=>p.includes(k))];
await say('the craft breaks off','pack','gone');delete away.pack;await say('another sheet than the page knows','works_orm','short');delete away.works_orm;
await say('no answer for the flames','cells','silent');await say('no flames on the server','cells',404);delete away.cells;await press(P,'all is there again');await same(P);
P=await page();for(const n of [3,12,30])await press(P,'Escape after '+n+' pictures',n);P.away=p=>/\/sound\//.test(p)&&'gone';await press(P,'then without sounds');await same(P);
process.exit(0);

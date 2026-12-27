// The four motors of the controller as a hand has them, 0 to 1 each: the heavy one in the left grip, the light one in the right grip, and those in the
// triggers, left and right. What counts here is how hard they shake (the amplitude), not what they are told.
//
// The numbers are those of an Xbox controller, as others have measured them (sites/pad/RESEARCH.md): a grip needs 110 to 190 ms from rest to full, does not
// move at all below .3 of an order, gives half at .5 and everything from .86 on. So there is no soft hum in the grips: what is soft has to be short, or rare.
// The motors in the triggers are small and quick. What the owner's own controller does goes in here and nowhere else.
export const HEAVY=0,LIGHT=1,LEFT=2,RIGHT=3;
export const UP=[.085,.055,.020,.020],OUT=[.10,.07,.030,.030]; // seconds in which the speed comes up by two thirds, and runs out by as much
export const FLOOR=[.30,.30,.10,.10],LEAST=[.22,.22,.10,.10],FULL=[.86,.86,1,1]; // the smallest order that moves it, how hard it shakes then, and the order that gives everything
const SOFT=.55;
// How fast it turns in the end if it is told c: 1 is full. The shaking goes with the square of that. Told more than FULL it does not shake harder, but gets there sooner.
const speedOf=(i,c)=>c<FLOOR[i]-.004?0:Math.sqrt(LEAST[i]+(1-LEAST[i])*(c-FLOOR[i])/(FULL[i]-FLOOR[i]));
// is: how fast they turn, sent: what they are told.
export function turn(is,sent,dt){
 for(let i=0;i<4;i++){const to=speedOf(i,sent[i]);is[i]+=(to-is[i])*(1-Math.exp(-dt/(to>is[i]?UP[i]:OUT[i])));if(is[i]>1)is[i]=1;else if(!to&&is[i]<.02)is[i]=0}
}
// What to tell it now so that it shakes as hard as `want` when the next order can go out, `gap` seconds from now. A small change it follows by itself. A great
// one gets more than it needs for a moment, or nothing at all on the way down: so a blow has an edge in spite of the weight of the motor. A hum that begins
// has none, whatever the motor weighs.
export function ask(i,is,want,gap){
 if(want<.5*LEAST[i])return 0;
 const w=Math.sqrt(want),far=w-is,s=Math.abs(far)<.16?w:is+far/(1-Math.exp(-gap/(far>0?UP[i]:OUT[i])));if(s<=0)return 0;
 const c=Math.min(1,FLOOR[i]+Math.max(0,s*s-LEAST[i])/(1-LEAST[i])*(FULL[i]-FLOOR[i]));return want<1.4*LEAST[i]?Math.min(c,SOFT):c;
}

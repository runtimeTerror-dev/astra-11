// Kinds of grains, what each does by itself, and how much room it has.
export const GRAINS=512;
// rows of 512 grains; fall and rise in m/s²; drag 1/s; cool 1/s; bounce; grow in its own size per second;
// ground, what rock does with it: 0 passes, 1 dies, 2 bounces, 3 comes to rest, 4 slides over it. sea, what water does: 0 passes, 1 takes it. Melt takes all of them.
// look: 0 light that leaves a streak, 1 a puff, 2 a flake. thin: 1 wet and white, light goes through it, 0 dust and soot.
// trail: how much longer than the shutter is open a light draws its line, as in a film of 24 pictures a second.
// soft: 0 a puff with lumps and edges of its own, 1 a veil that shows only together with others. torn: 1 its lumps are drawn out with it, a lick.
export const KINDS={
 spark: {rows:40,fall:9.8,drag:.9, rise:0,  cool:.55,bounce:.34,grow:0,  ground:2,sea:1,look:0,trail:2.4},
 ember: {rows:48,fall:2.4,drag:2.6,rise:.7, cool:.16,bounce:.05,grow:0,  ground:3,sea:1,look:0},
 drop:  {rows:72,fall:9.8,drag:.35,rise:0,  cool:0,  bounce:0,  grow:0,  ground:1,sea:1,look:2},
 flake: {rows:64,fall:3.6,drag:4.2,rise:0,  cool:0,  bounce:0,  grow:0,  ground:1,sea:1,look:2},
 chip:  {rows:24,fall:9.8,drag:.12,rise:0,  cool:.3, bounce:.42,grow:0,  ground:2,sea:1,look:2},
 plasma:{rows:24,fall:0,  drag:.5, rise:0,  cool:.8, bounce:0,  grow:0,  ground:0,sea:0,look:0},
 dust:  {rows:40,fall:.7, drag:2.2,rise:0,  cool:0,  bounce:0,  grow:.80,ground:4,sea:0,look:1,thin:.25,soft:.85},
 spray: {rows:56,fall:9.8,drag:1.1,rise:0,  cool:0,  bounce:0,  grow:1.1,ground:1,sea:1,look:1,thin:1},
 mist:  {rows:40,fall:.3, drag:3.2,rise:0,  cool:0,  bounce:0,  grow:.50,ground:4,sea:0,look:1,thin:1,soft:.75},
 steam: {rows:32,fall:0,  drag:1.7,rise:5.5,cool:.35,bounce:0,  grow:.85,ground:0,sea:0,look:1,thin:1},
 smoke: {rows:32,fall:0,  drag:1.5,rise:3.2,cool:.22,bounce:0,  grow:.70,ground:0,sea:0,look:1,thin:0},
 flame: {rows:40,fall:0,  drag:2.4,rise:11, cool:1.5,bounce:0,  grow:1.3,ground:0,sea:0,look:1,thin:0,torn:1},
};
{let row=0,id=0;for(const k in KINDS){const K=KINDS[k];K.id=id++;K.row=row;row+=K.rows;K.size=K.rows*GRAINS;K.head=0;K.until=-1;K.count=0;K.marks=[]}if(row>GRAINS)throw Error('too many grains')}
export const kindList=Object.values(KINDS),kindRow=f=>kindList.flatMap(f);

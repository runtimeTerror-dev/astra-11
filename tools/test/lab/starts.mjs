// Free flight from which a journey may be asked for. p metres on the chart, yaw pitch roll in degrees, v right, up and along the nose in m/s; above: metres
// over the ground instead of p[1]; abyss: a place near the hole as abyssAt() takes it; to: the place that is asked for from there.
export const STARTS=[
 {name:'Fast and away: 3 km up, 1.2 km/s to the west, the goal in the east',p:[30000,3000,8000],yaw:-90,v:[0,0,1200],to:1},
 {name:'Upside down at 900 m, 280 m/s, 11 km from the goal',p:[4000,900,5200],yaw:60,roll:180,v:[0,0,280],to:0},
 {name:'Low in the canyon, 150 m/s',p:[2600,0,-560],above:14,yaw:55,v:[0,0,150],to:0},
 {name:'Low in the canyon, 150 m/s, up to orbit',p:[2600,0,-560],above:14,yaw:55,v:[0,0,150],to:3},
 {name:'In orbit at 300 km, 40 km/s, far side of the planet',p:[-900000,300000,150000],yaw:100,v:[0,0,40000],to:1},
 {name:'Dive at 60 degrees from 22 km, 2 km/s',p:[60000,22000,-90000],yaw:200,pitch:-60,v:[0,0,2000],to:2},
 {name:'Just over the disk, falling in at .4 c',abyss:{r:1.5,h:.2,phi:1.1,way:[.3,-.3,-.05],yaw:.6,pitch:-.2},to:0},
 {name:'Under the disk behind the hole',abyss:{r:2,h:-.2,phi:-1.2,way:[.2,0,.05]},to:5},
 {name:'Far out, 2000 km/s away from the hole',p:[-300000,44000000,200000],yaw:-70,pitch:10,v:[0,0,2000000],to:6},
 {name:'Standing before a mountain in the west',p:[-9200,0,-1500],above:3.2,yaw:-60,to:1},
];
export const ROUTES=[];for(let i=0;i<12;i++)for(let j=0;j<12;j++)if(i!==j)ROUTES.push(i+'_'+j);STARTS.forEach((s,i)=>ROUTES.push('f'+i+'_'+s.to));
// To the sights, which come after the twelve places, and from them.
ROUTES.push('0_12','0_13','0_14','0_15','0_16','1_13','2_14','4_12','6_16','9_15','11_13','12_0','13_1','14_3','15_5','16_10','12_14','14_16','16_13','f1_12','f5_14');

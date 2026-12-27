// Places worth a picture: east, height, north on the chart, heading and tip in degrees. '+30' is thirty metres above the ground.
// Found by the survey of the whole planet: 80.8 % land, 19.2 % sea, 8,259 km² of molten ground, 45 volcanoes.
export const PLACES={
 // Home
 valley:[0,'+3.2',-5330,0,0],
 // Open sea: 21 km to the nearest land, 143 km of water for the wind to work on. The other one has 170 km along 105 degrees
 sea:[139502,'+3',-54932,0,0],seaEast:[139502,'+3',-54932,90,0],seaSouth:[139502,'+20',-54932,180,-4],seaHigh:[139502,'+60',-54932,90,-6],seaLong:[188135,'+8',-64307,105,0],
 // Coasts with cliffs and rocks in the water, and two bays
 coast:[23779,'+40',-45459,0,-6],coastB:[110400,'+40',-43506,0,-6],coastC:[-88428,'+40',-127197,0,-6],bay:[45264,'+60',-25830,0,-8],bayB:[-35889,'+60',-39307,0,-8],
 // Molten rock: a lake 3 km across, a river, a canyon with a river in it, a fjord where it meets the sea, a tongue
 lake:[-10800,'+4',6300,0,0],lakeHigh:[-10800,'+30',6300,0,-6],river:[-9300,'+12',2500,-35,-4],canyon:[44050,'+15',40600,12,0],canyonC:[21900,'+15',83500,32,0],fjord:[28800,'+40',38600,45,-4],tongue:[-30500,'+40',-40900,18,-4],
 // Volcanoes. The summit of number 0 lies at (-26500,-1200), of number 2 at (-118147,-37994), where sea, coast and slopes come together
 volcano0:[-26500,900,-11500,0,0],volcano2:[-111500,'+60',-38000,270,4],volcano44:[-98500,'+80',38500,284,4],volcano36:[-187106,2400,89500,0,-4],volcano25:[32000,'+60',-200500,46,4],
 // Above
 clouds:[-20000,3400,-60000,30,0],deck:[-20000,6200,-60000,30,-8],storm:[-70970,262990,-384110,0,-54],orbit:[-27440,260310,-375470,20,-10],
};

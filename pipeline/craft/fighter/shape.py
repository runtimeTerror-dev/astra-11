# The lines of the craft. Everything else is laid onto these. Metres: x right, y nose, z up.
from kit import *

# ---- body. Half sections from the top of the middle to the bottom of the middle: (x,z)
# beak and cabin: 0 top middle, 1 deck edge / sill of the canopy, 2 chine, 3 lower break, 4 keel edge, 5 bottom middle
FRONT={
 7.20:[(.000,-.300),(.012,-.300),(.022,-.312),(.016,-.324),(.008,-.330),(.0,-.330)],
 6.70:[(.000,-.163),(.045,-.165),(.120,-.225),(.078,-.300),(.025,-.322),(.0,-.322)],
 5.90:[(.000,-.016),(.085,-.020),(.245,-.150),(.155,-.318),(.060,-.348),(.0,-.348)],
 5.10:[(.000, .100),(.125, .095),(.360,-.080),(.225,-.368),(.090,-.403),(.0,-.403)],
 4.35:[(.000, .200),(.150, .192),(.480,-.010),(.300,-.428),(.130,-.468),(.0,-.468)],
 3.45:[(.000, .250),(.415, .240),(.620, .070),(.385,-.500),(.170,-.555),(.0,-.555)],
 2.60:[(.000, .335),(.500, .330),(.740, .150),(.460,-.560),(.200,-.625),(.0,-.625)],
 1.70:[(.000, .420),(.530, .415),(.810, .240),(.500,-.600),(.220,-.675),(.0,-.675)],
 1.20:[(.000, .430),(.530, .425),(.840, .280),(.500,-.600),(.220,-.675),(.0,-.675)]}
# lower beak: 0 top middle, 1 upper edge, 2 lower break, 3 keel edge, 4 bottom middle
JAW={
 5.75:[(.0,-.545),(.014,-.545),(.012,-.560),(.006,-.568),(.0,-.568)],
 5.10:[(.0,-.540),(.165,-.536),(.150,-.622),(.065,-.682),(.0,-.682)],
 4.35:[(.0,-.585),(.290,-.575),(.255,-.705),(.110,-.780),(.0,-.780)],
 3.45:[(.0,-.645),(.395,-.630),(.350,-.785),(.150,-.880),(.0,-.880)],
 2.60:[(.0,-.690),(.480,-.665),(.420,-.850),(.180,-.945),(.0,-.945)],
 1.60:[(.0,-.730),(.530,-.690),(.455,-.885),(.200,-.985),(.0,-.985)],
  .60:[(.0,-.690),(.450,-.620),(.385,-.795),(.170,-.890),(.0,-.890)]}
# spine: 0 top middle, 1 ridge edge, 2 shoulder, 3 flank, 4 lower break, 5 keel edge, 6 bottom middle
REAR={
 1.75:[(.0,.905),(.150,.898),(.515,.545),(.555,.060),(.440,-.600),(.180,-.900),(.0,-.900)],
  .85:[(.0,.865),(.150,.858),(.480,.540),(.470,.050),(.370,-.540),(.160,-.820),(.0,-.820)],
 -.30:[(.0,.810),(.145,.803),(.450,.510),(.445,.060),(.340,-.440),(.140,-.640),(.0,-.640)],
 -1.90:[(.0,.690),(.130,.683),(.405,.440),(.410,.050),(.310,-.330),(.125,-.480),(.0,-.480)],
 -3.20:[(.0,.540),(.110,.534),(.335,.350),(.350,.040),(.260,-.240),(.105,-.350),(.0,-.350)],
 -4.35:[(.0,.385),(.090,.380),(.250,.255),(.270,.035),(.200,-.165),(.085,-.235),(.0,-.235)]}
# canopy: 0 top middle, 1 upper rail, 2 sill
CANOPY={
 4.30:[(.0,.225),(.120,.220),(.152,.208)],
 3.45:[(.0,.735),(.165,.722),(.418,.252)],
 2.55:[(.0,.925),(.240,.898),(.505,.343)],
 1.72:[(.0,.955),(.275,.925),(.530,.420)]}
front=Loft(hull_rows(FRONT));jaw=Loft(hull_rows(JAW));rear=Loft(hull_rows(REAR));bubble=Loft(hull_rows(CANOPY))

# ---- wings. Local axes of a right wing: x along the span from its hinge, y nose, z away from the other wing of the pair (the lower one is built upside down)
HU=(.60,.46);HL=(.50,-.38)             # x,z of the hinges, axes along y
OPEN=(34.7,-8.);SHUT=(8.6,4.5)            # degrees of the root plane, up is plus
def bow(pts):
 "angle of the middle surface along the span (degrees, out is plus) -> where it runs"
 c=Curve(pts);S=np.linspace(0,5,501);a=c(np.clip(S,c.x[0],c.x[-1]))*rad;X=np.concatenate([[0],np.cumsum(np.cos(a[:-1]))*.01]);Z=np.concatenate([[0],np.cumsum(np.sin(a[:-1]))*.01])
 return lambda s:(float(np.interp(s,S,X)),float(np.interp(s,S,Z)),float(np.interp(s,S,a)))
# s: leading edge, trailing edge, half thickness
# edge: s, leading edge, trailing edge, half thickness. bow: how the wing bends away. twist: the trailing edge sinks, so that one sees more of it from behind
UP=dict(edge=[(.10,.70,-2.05,.085),(.60,.72,-1.85,.082),(1.10,.70,-1.62,.078),(1.50,.72,-1.30,.072),(2.05,.92,-.66,.062),(2.75,1.38,.16,.050),(3.45,2.02,1.10,.036),(4.00,2.60,2.06,.022),(4.36,3.02,2.88,.010)],bow=[(0,0),(1.4,0),(2.2,-8),(3.2,-18),(4.36,-27)],twist=[(0,0),(1.4,0),(2.4,5),(4.36,8)])
LO=dict(edge=[(.10,.80,-1.95,.088),(.80,.58,-2.02,.086),(1.60,.30,-1.98,.080),(2.20,.12,-1.72,.072),(2.75,-.10,-1.42,.060),(3.35,-.50,-1.38,.044),(3.86,-1.00,-1.47,.027),(4.22,-1.44,-1.56,.010)],bow=[(0,0),(2.1,0),(2.8,8),(3.5,19),(4.22,32)],twist=[(0,0),(2.1,0),(3.0,-5),(4.22,-8)])
def wing(W,front=.17,rear=.62,te=.016):
 "closed section: 0 trailing edge outer, 1 rear break, 2 front break, 3 leading edge, 4,5,6 the same on the inner side, 6 -> 0 the blunt trailing edge"
 E=Curve(W['edge']);b=bow(W['bow']);tw=Curve(W['twist']);R=[]
 for s in sorted(set([p[0] for p in W['edge']]+list(np.round(np.linspace(W['edge'][0][0],W['edge'][-1][0],15),3)))):
  le,tr,h=E.raw(np.array([s]))[0];x,z,a=b(s);n=np.array([-math.sin(a),0,math.cos(a)]);o=np.array([x,0,z]);c=le-tr;t=min(te,.5*h);w=float(tw(np.array([s]))[0])*rad;m=le-.35*c
  q=lambda y,k:tuple(o+n*(k*math.cos(w)+(y-m)*math.sin(w))+np.array([0,m+(y-m)*math.cos(w)-k*math.sin(w),0]))
  R.append((s,[q(tr,t),q(tr+c*(1-rear),h),q(le-c*front,h),q(le,0),q(le-c*front,-h),q(tr+c*(1-rear),-h),q(tr,-t)]))
 return Loft(R,closed=True,sign=-1)
upper=wing(UP);lower=wing(LO)

# ---- engines, all four alike. Local axes: x along the wing outward, z away from the other wing of the pair, y nose, 0 at the front of the intake lip
R0=.53                                 # the widest armour
LEN=4.80
EU=(.950,.070);EL=(1.800,-.020)        # x,z of the engine's axis in its wing
YU=1.15;YL=.66                        # y of the lip
def side(k,sx,pose):
 "k 0 upper, 1 lower; sx 1 right, -1 left; pose 0 open .. 1 shut -> matrix from the wing's axes to the craft"
 h=(HU,HL)[k];a=OPEN[k]+(SHUT[k]-OPEN[k])*pose;return scaleM(sx,1,1)@turnY(a,h)@scaleM(1,1,1 if k==0 else -1)
def pod(k):e=(EU,EL)[k];return shiftM(e[0],(YU,YL)[k],e[1])

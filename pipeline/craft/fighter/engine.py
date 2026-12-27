# One engine, used four times. Local axes: x along the wing outward, z away from the other wing of the pair, y nose, 0 at the front of the lip, the mouth at -4.80.
# Angles: 0 outward, 90 away from the pair, 180 to the hinge, 270 toward the other engine. Armour stands on the machine, the machine sits in two rings of the wing.
from shape import *
C0=(0,0);cyl=lambda R:Round(C0,R)
RING1=(-.440,-.560);RING2=(-1.500,-1.660)          # the wing's rings run here (wing.py)
fore=Facets(C0,Curve([(-1.50,.529),(-1.30,.529),(-.85,.516),(-.55,.500)]),16,11.25)     # u in sixteenths of a turn
aft=Facets(C0,Curve([(-2.64,.530),(-2.40,.529),(-1.95,.514),(-1.66,.498)]),16,11.25)
hotR=Curve([(-3.18,.502),(-2.95,.498),(-2.60,.478),(-2.45,.470)]);hotS=cyl(hotR)
pol=lambda r,a,y:A(r*math.cos(a*rad),y,r*math.sin(a*rad))
def round_box(a,r,y,size,lean=0):
 "box standing on the round case at angle a: size across, along y, up"
 u=A(-math.sin(a*rad),0,math.cos(a*rad));n=A(math.cos(a*rad),0,math.sin(a*rad));t=A(0,1,0);return box(pol(r+size[2]/2,a,y),size,(u,t,n))
def ring_bolts(r,y,n,rb,a0=0,skip=lambda a:False,out=True):
 "heads round a flange, looking along y (out: outward)"
 return join(*[bolt(pol(r,a0+k*360/n,y),A(0,-1,0) if not out else A(math.cos((a0+k*360/n)*rad),0,math.sin((a0+k*360/n)*rad)),rb) for k in range(n) if not skip((a0+k*360/n)%360)])
def gill(S,u0,u1,v0,v1,h,t=.007):
 "a hood that opens aft: v0 its front, v1 its rear edge, h how far it stands up. Returns hood and what glows in it"
 U=sorted(set([u0]+[k for k in range(math.ceil(u0+1e-6),math.floor(u1-1e-6)+1)]+[u1])) if getattr(S,'breaks',False) else list(np.linspace(u0,u1,max(2,int(abs(u1-u0)/9)+1)));n=len(U);U=np.array(U,float)
 row=lambda v,d:S(U,np.full(n,v),d);f=v0+(v1-v0)*.45;T=[row(v0,.001),row(f,h*.72),row(v1,h)];B=[row(v0+(v1-v0)*.08,-.012),row(f,h*.72-t),row(v1,h-t)];k=3
 V=np.concatenate(T+B);F=[]
 for j in range(k-1):
  for i in range(n-1):a=j*n+i;F+=[(a,a+1,a+n+1,a+n)];b=a+k*n;F+=[(b+n,b+n+1,b+1,b)]
 L=[j*n for j in range(k)]+[(k+j)*n for j in range(k-1,-1,-1)];R=[j*n+n-1 for j in range(k)]+[(k+j)*n+n-1 for j in range(k-1,-1,-1)];F+=[tuple(L),tuple(reversed(R))]
 for i in range(n-1):F+=[((k-1)*n+i,(k-1)*n+i+1,(2*k-1)*n+i+1,(2*k-1)*n+i),(k*n+i,k*n+i+1,i+1,i)]
 # the cheeks close it to the skin
 def cheek(u,s):
  du=(.012/metric(S,u,v1)[0])*s;q=[S(np.array([u+x]),np.array([v]),d)[0] for x in(0,du) for v,d in((v0,-.004),(v1,-.004),(v1,h-.001),(f,h*.72-.001))];return rings([q[:4],q[4:]])
 inner=plate(S,[(u0,f),(u1,f),(u1,v1-.004 if v1>v0 else v1+.004),(u0,v1-.004 if v1>v0 else v1+.004)],-.010,-.004)
 return join((V,F),cheek(u0,1),cheek(u1,-1)),inner
class Leafy:
 "outside of a petal: u -1..1 across, v 0..1 from the hinge to its end. One edge lies over the neighbour, the other under it"
 flat=False
 def __init__(s,a,half,R,y0,y1,tilt,scallop,inner=0):s.a=a;s.h=half;s.R=Curve(R);s.y0=y0;s.y1=y1;s.t=tilt;s.k=scallop;s.i=inner
 def __call__(s,u,v,d=0.):
  u=np.asarray(u,float);v=np.asarray(v,float);u,v=np.broadcast_arrays(u,v);y=s.y0+(s.y1-s.y0)*v*(1-s.k*np.abs(u)**2.2);r=s.R(s.y0+(s.y1-s.y0)*v)+s.t*u+d;t=(s.a+u*s.h)*rad;return np.stack([r*np.cos(t),y,r*np.sin(t)],-1)
class Sealed(Leafy):
 "the sheet of a petal: u=-2 is the far edge of a seal leaf that goes on under the neighbour, or the open nozzle has slits. One straight column from the last place in sight at rest: export.py leaves out what has no corner in sight. Numbers from work/lap2.py"
 def __call__(s,u,v,d=0.):
  u,v=np.broadcast_arrays(np.asarray(u,float),np.asarray(v,float));P=Leafy.__call__(s,np.maximum(u,-1),v,d);y=s.y0+(s.y1-s.y0)*v*.89;r=s.R(y)-s.t-.006-.002*(1-v)+np.where(np.asarray(d,float)<0,-.0062,d);t=(s.a-s.h-1-7*v)*rad
  return np.where((u<-1)[...,None],np.stack([r*np.cos(t),y,r*np.sin(t)],-1),P)
class Lean:
 "a surface whose u is counted from a line f(v)"
 flat=False
 def __init__(s,S,f):s.S=S;s.f=f
 def __call__(s,u,v,d=0.):v=np.asarray(v,float);return s.S(np.asarray(u,float)+s.f(v),v,d)
def slab(S,U,V,d0,d1):
 "closed grid between two heights (numbers or functions of v)"
 g=np.array([(u,v) for v in V for u in U]);h=lambda d:np.array([d(v) for _,v in g])[:,None] if callable(d) else d;lo=S(g[:,0],g[:,1],0.)*0;n=len(U);m=len(V)
 def lift(d):
  if not callable(d):return S(g[:,0],g[:,1],d)
  return np.array([S(np.array([u]),np.array([v]),d(v))[0] for u,v in g])
 a=lift(d0);b=lift(d1);k=len(g);F=[]
 for j in range(m-1):
  for i in range(n-1):q=j*n+i;F+=[(q,q+1,q+n+1,q+n),(k+q+n,k+q+n+1,k+q+1,k+q)]
 for i in range(n-1):F+=[(i+1,i,k+i,k+i+1),((m-1)*n+i,(m-1)*n+i+1,k+(m-1)*n+i+1,k+(m-1)*n+i)]
 for j in range(m-1):F+=[(j*n,(j+1)*n,k+(j+1)*n,k+j*n),((j+1)*n+n-1,j*n+n-1,k+j*n+n-1,k+(j+1)*n+n-1)]
 return np.concatenate([a,b]),F
PETALS=12;HINGE=(-3.860,.440)                       # y and radius of the petals' hinges

def machine(p):
 "the heavy part: everything under the armour, the throat and what burns in it"
 # intake duct and what stands behind the fan
 p('duct',0,lathe([(.402,-.20),(.402,-.70),(.418,-.70),(.418,-.24),(.445,-.22),(.445,-.20)],n=40))
 p('dark',0,lathe([(.0,-.80),(.40,-.80),(.40,-.84),(.0,-.84)],n=32,closed=False))
 for k in range(24):
  a=k*15.;p('gun',0,rings([[pol(.13,a,-.66),pol(.13,a+4,-.78),pol(.13,a+5.5,-.78),pol(.13,a+1.5,-.66)],[pol(.402,a,-.66),pol(.402,a+3,-.78),pol(.402,a+4,-.78),pol(.402,a+1,-.66)]]))
 # cases: compressor, middle, burner, turbine
 p('gun',0,lathe([(.0,-.70),(.424,-.70),(.424,-.78),(.360,-.80),(.352,-1.10),(.372,-1.12),(.372,-1.16),(.350,-1.18),(.345,-1.44),(.418,-1.46),(.418,-1.70),(.392,-1.72),(.0,-1.72)],n=36,closed=False))
 p('case',0,lathe([(.0,-1.70),(.392,-1.70),(.412,-1.80),(.412,-2.30),(.392,-2.36),(.392,-2.40),(.424,-2.41),(.424,-2.47),(.396,-2.48),(.400,-3.00),(.440,-3.02),(.440,-3.08),(.374,-3.12),(.374,-3.285),(.0,-3.285)],n=40,closed=False))
 for y in(-.90,-1.02,-1.24,-1.35):p('steel',0,lathe([(.352,y+.016),(.384,y+.014),(.384,y-.014),(.352,y-.016)],n=28))
 for y,n in((-.96,20),(-1.295,20)):p('worn',0,join(*[round_box(k*18.,.372,y,(.012,.10,.012)) for k in range(n)]))
 # manifolds and injectors round the burner
 for y,r in((-1.86,.430),(-2.20,.432)):p('brass',0,turned((0,y,0),(0,1,0),[(r+.013*math.cos(t),.013*math.sin(t)) for t in np.linspace(0,2*math.pi,6,endpoint=False)],28,closed=True))
 for k in range(16):
  a=k*22.5+11.25;p('steel',.002,round_box(a,.408,-1.86,(.036,.050,.050)));p('worn',0,tube([pol(.440,a,-1.86),pol(.452,a,-1.98),pol(.450,a+3,-2.10),pol(.436,a+3,-2.20)],.0075,5,.04,2))
 # what stands on the case under the armour: gear box below, pumps, tanks, looms
 p('gun',.008,round_box(270,.345,-1.10,(.34,.60,.115)),round_box(292,.34,-1.24,(.13,.30,.13)),round_box(248,.34,-.98,(.13,.26,.13)));p('steel',.004,rod(pol(.44,262,-.80),pol(.44,262,-1.02),.050,16),rod(pol(.445,280,-1.18),pol(.445,280,-1.42),.044,16))
 p('prime',.006,round_box(60,.350,-1.16,(.20,.34,.105)),round_box(118,.350,-1.02,(.17,.44,.100)));p('nickel',.004,rod(pol(.420,38,-.86),pol(.420,38,-1.40),.046,16),rod(pol(.424,142,-.92),pol(.424,142,-1.38),.040,16));p('gun',.006,round_box(210,.35,-1.12,(.16,.42,.100)),round_box(330,.35,-1.16,(.16,.40,.100)))
 for a,r,b in((76,.012,'steel'),(80,.009,'brass'),(98,.014,'rubber'),(103,.010,'steel'),(256,.012,'steel'),(262,.012,'rubber'),(285,.009,'brass'),(24,.011,'steel'),(30,.011,'rubber'),(156,.012,'steel'),(204,.010,'brass'),(336,.012,'steel')):
  w=lambda y,q=a:q+5*math.sin(y*3.1+q);p(b,0,tube([pol(.452,w(y),y) for y in(-1.44,-1.62,-1.82,-2.04,-2.26,-2.46)],r,6,.05,2))
 # rails at both sides carry it in the rings of the wing
 for a in(0,180):p('steel',.007,round_box(a,.395,-1.05,(.150,.86,.075)),round_box(a,.395,-2.02,(.150,.70,.075)))
 # hot end: stand-off shield, manifold, boxes, lines that run aft
 p('hot',0,lathe([(.372,-3.10),(.392,-3.12),(.392,-3.16),(.380,-3.18),(.392,-3.20),(.392,-3.24),(.380,-3.26),(.392,-3.28),(.392,-3.32),(.380,-3.34),(.392,-3.36),(.392,-3.42),(.372,-3.44)],n=48))
 p('brass',0,turned((0,-3.165,0),(0,1,0),[(.430+.014*math.cos(t),.014*math.sin(t)) for t in np.linspace(0,2*math.pi,8,endpoint=False)],48,closed=True))
 for k in range(12):
  a=k*30+15.
  if k%3==0:p('gun',.005,round_box(a,.388,-3.29,(.085,.150,.052)));p('steel',0,tube([pol(.438,a,-3.225),pol(.446,a+5,-3.18),pol(.434,a+9,-3.165)],.008,5,.02,2))
  else:p('worn',0,tube([pol(.434,a,-3.165),pol(.430,a+2,-3.26),pol(.408,a-3,-3.38),pol(.404,a,-3.47)],.0075,5,.04,2))
 # the throat, seen through the mouth: turbine, struts behind it, cone, flame holder, liner. A dead engine has to show all of it, so it stands far aft
 p('core',0,lathe([(.0,-3.30),(.352,-3.30),(.352,-3.31),(.0,-3.31)],n=36,closed=False))
 for k in range(26):
  a=k*360/26;p('blade',0,rings([[pol(.176,a,-3.335),pol(.176,a+8,-3.420),pol(.176,a+10.5,-3.420),pol(.176,a+3,-3.335)],[pol(.346,a,-3.335),pol(.346,a+6.5,-3.420),pol(.346,a+8,-3.420),pol(.346,a+2,-3.335)]]))
 p('blade',0,lathe([(.330,-3.424),(.356,-3.424),(.356,-3.436),(.330,-3.436)],n=40))
 p('tail',.004,lathe([(.0,-3.33),(.176,-3.33),(.182,-3.43),(.180,-3.50),(.160,-3.60),(.122,-3.71),(.078,-3.80),(.040,-3.845),(.0,-3.855)],n=28,closed=False))
 for k in range(8):                                           # exit struts between cone and liner
  a=k*45.;f=lambda r,w:[pol(r,a-w*.4,-3.455),pol(r,a+w*.4,-3.455),pol(r,a+w,-3.50),pol(r,a+w*.35,-3.585),pol(r,a-w*.35,-3.585),pol(r,a-w,-3.50)];p('tail',0,rings([f(.165,5.2),f(.356,2.9)]))
 prof=[];y=-3.29;r0=.350
 for k in range(6):q=y-k*.096;prof+=[(r0,q),(r0-.002,q-.060),(r0+.018,q-.072)]
 prof+=[(r0+.008,-3.872),(.374,-3.872),(.374,-3.29)];p('throat',0,lathe(prof,n=44))
 for r,w in((.150,.050),(.262,.050)):p('holder',0,lathe([(r,-3.730),(r+w/2,-3.838),(r+w/2-.009,-3.842),(r,-3.756),(r-w/2+.009,-3.842),(r-w/2,-3.838)],n=36))
 for k in range(8):                                           # gutters outward, fuel bars between them
  a=k*45+22.5;p('holder',0,rings([[pol(.150,a-4,-3.735),pol(.150,a+4,-3.735),pol(.150,a+8.5,-3.835),pol(.150,a+4,-3.835),pol(.150,a,-3.765),pol(.150,a-4,-3.835),pol(.150,a-8.5,-3.835)],[pol(.356,a-1.7,-3.700),pol(.356,a+1.7,-3.700),pol(.356,a+3.6,-3.800),pol(.356,a+1.7,-3.800),pol(.356,a,-3.730),pol(.356,a-1.7,-3.800),pol(.356,a-3.6,-3.800)]]));p('steel',0,rod(pol(.352,a+22.5,-3.655),pol(.205,a+22.5,-3.690),.0085,6,0))

def build():
 "the pieces of one engine. {T} is top or under, {U} the other"
 n0=len(LIB);S='engine';P=lambda name,kind,parent,**p:Piece(name,kind,S,parent,**p)
 machine(P('engine','engine','spar',mass=560.,hold=3))
 # ---- fan
 p=P('fan','engine','engine',mass=95.,hold=2);p('nickel',.004,lathe([(.0,-.225),(.030,-.232),(.078,-.300),(.118,-.400),(.132,-.500),(.132,-.620),(.0,-.620)],n=28,closed=False))
 for k in range(18):
  a=k*20.;q=[]
  for r,tw,ch in((.128,8,.13),(.26,17,.15),(.392,27,.15)):
   c=math.degrees(ch*math.sin((22+tw)*rad)/r)/2;h=ch*math.cos((22+tw)*rad)/2;t=.010/r/rad*(1-.55*(r-.12)/.28);w=8*(r-.12)/.27
   q.append([pol(r,a-c+w,-.52+h),pol(r,a+t/2+w,-.52+.004),pol(r,a+c+w,-.52-h),pol(r,a-t/2+w,-.52-.004)])
  p('fan',0,rings(q))
 p('mark',0,lathe([(.0601,-.268),(.0745,-.292),(.0725,-.294),(.058,-.270)],n=24))
 # ---- intake lip
 p=P('intake lip','cowl','engine',mass=46.)
 p('lip',0,lathe([(.500,-.150),(.498,-.080),(.489,-.038),(.474,-.010),(.456,.0),(.438,-.004),(.422,-.020),(.411,-.060),(.408,-.190),(.440,-.190),(.440,-.150)],n=48))
 p('paint dark',0,lathe([(.500,-.162),(.508,-.166),(.514,-.176),(.514,-.418),(.510,-.424),(.485,-.424),(.485,-.162)],n=48));p('mark',0,lathe([(.516,-.345),(.516,-.385),(.505,-.385),(.505,-.345)],n=48))
 for a in(38,142,218,322):p('gun',.004,plate(cyl(.513),rect(a-9,-.215,a+9,-.325,.02) if 0 else [(a-9,-.325),(a+9,-.325),(a+9,-.225),(a-9,-.225)],0,.010))
 p.fine('worn',0,ring_bolts(.514,-.195,24,.009))
 # ---- armour in two rows. u: sixteenths of a turn, 0 is outward
 SEG=[('outer {T}',.66,3.80),('inner {T}',4.20,7.34),('inner {U}',8.66,11.80),('outer {U}',12.20,15.34)]
 for nm,u0,u1 in SEG:
  um=(u0+u1)/2;first=u0<4 or u0>12;lo=u0 if first else u1;hi=u1 if first else u0       # lo: at the wing, hi: at the pipes
  p=P('fore cowl '+nm,'cowl','engine')
  p.skin('paint',.005,leaf(fore,rect(u0,-1.488,u1,-.572,(.30,.07),(.30,.07),0,0),0,.030,.0,dv=.5));p('paint dark',0,wall(fore,u0+.1,u1-.1,-1.47,-.60,-.034,flip=True) if 0 else None)
  p('mark',.002,plate(fore,[(u0+.05,-.640),(u1-.05,-.640),(u1-.05,-.600),(u0+.05,-.600)],-.002,.0025))
  s=1 if first else -1;a,b=(um-.98,um+.98)
  p('paint dark',.005,plate(fore,rect(a,-1.400,b,-.800,(.30,.06),(.30,.06),(.30,.06),(.30,.06)),-.004,.014))                    # plate on plate
  h,g=gill(fore,a+.26,b-.26,-1.10,-1.30,.034);p('gun',.003,h);p('ember',0,g)
  p.fine('worn',0,bolts(fore,[(x,y) for x in(a+.16,b-.16) for y in(-.86,-.98,-1.10,-1.22,-1.34)],.0085,.014),bolts(fore,[(x,y) for x in(u0+.14,u1-.14) for y in(-.70,-.90,-1.10,-1.30)],.0075,.0))
  p.print('stencil dark',chevrons(fore,u0+.30,-1.05,.050,3,up=(0,-1,0)),chevrons(fore,u1-.30,-1.05,.050,3,up=(0,-1,0)));p.print('stencil mark',warn(fore,um,-.720,.066))
  p=P('aft cowl '+nm,'cowl','engine')
  p.skin('paint',.005,leaf(aft,rect(u0,-2.632,u1,-1.672,0,0,0,0),0,.034,.0,dv=.5))
  p('case',.004,plate(aft,[(u0+.04,-2.632),(u1-.04,-2.632),(u1-.04,-2.520),(u0+.04,-2.520)],-.004,.006))                       # scorched edge strip
  for v in(-1.86,-2.06,-2.26):h,g=gill(aft,um-1.02,um+1.02,v,v-.155,.030);p('gun',.003,h);p('ember hot',0,g)
  p('paint dark',.004,plate(aft,rect(um-1.22,-2.46,um-1.08,-1.80),-.004,.012),plate(aft,rect(um+1.08,-2.46,um+1.22,-1.80),-.004,.012))
  p.print('stencil mark',warn(aft,um-.40,-1.752,.070),warn(aft,um+.40,-1.752,.070));p.print('stencil dark',chevrons(aft,u0+.24,-2.12,.050,3,up=(0,-1,0)),chevrons(aft,u1-.24,-2.12,.050,3,up=(0,-1,0)))
  p.fine('worn',0,bolts(aft,[(x,y) for x in(um-1.15,um+1.15) for y in(-1.84,-2.0,-2.16,-2.32,-2.42)],.008,.012),bolts(aft,[(x,-2.58) for x in np.linspace(u0+.2,u1-.2,6)],.0075,.006))
 # ---- shingles over the hot part
 for nm,a0,a1 in(('outer',-58,58),('{T}',62,178),('{U}',182,298)):
  p=P('heat shield '+nm,'cowl','engine')
  for k in range(3):
   y=-2.56-k*.190;S_=cyl(lambda v,y=y:hotR(np.full_like(np.asarray(v,float),0)+v)*0+hotR(v)-.012+.016*np.clip((y-v)/.19,0,1.1)-.004*k)
   p('hot',.003,plate(S_,[(a0,y-.200),(a1,y-.200),(a1,y),(a0,y)],-.006,.004,du=8))
  m=max(3,int((a1-a0)/20));p('hot',.003,*[strip(hotS,[(a,-2.60),(a,-3.12)],.030,-.006,.010) for a in np.linspace(a0+9,a1-9,m)])
  p.fine('worn',0,*[bolts(hotS,[(a,-2.60-k*.190) for k in range(3)],.0085,.010) for a in np.linspace(a0+9,a1-9,m)])
 # ---- nozzle: ring with rams, twelve petals
 p=P('nozzle ring','nozzle','engine',mass=64.,hold=2)
 p('petal',0,lathe([(.374,-3.44),(.420,-3.45),(.426,-3.47),(.426,-3.53),(.400,-3.56),(.398,-3.66),(.428,-3.72),(.436,-3.76),(.436,-3.845),(.374,-3.845)],n=48))
 for k in range(PETALS):
  a=k*30.+15;p('steel',.003,round_box(a,.400,-3.500,(.070,.090,.070)));q,w=pol(.492,a,-3.40),pol(.492,a,-3.74);p('gun',0,turned(pol(.490,a,-3.372),pol(.496,a,-3.70)-pol(.490,a,-3.372),[(.0225,0),(.0225,.283)],10));p('brass',0,turned(pol(.4895,a,-3.345),A(0,-1,0),[(.021,0),(.0255,.005),(.0255,.027)],10),turned(pol(.4958,a,-3.655),A(0,-1,0),[(.0265,0),(.0265,.032),(.019,.040)],10));p('steel',.002,round_box(a,.390,-3.345,(.030,.034,.100)))
  p('worn',0,tube([pol(.512,a+1.2,-3.42),pol(.500,a+6,-3.46),pol(.440,a+9,-3.49),pol(.430,a+9,-3.52)],.0055,5,.02,2))
  for s in(-1,1):p('steel',.003,round_box(a+s*8.2,.428,-3.835,(.030,.062,.040)))
 for k in range(PETALS):
  a=k*30.+15;p=P('petal %d'%(k+1),'nozzle','nozzle ring',mass=5.2,hold=.8,hinge=k);R=[(-3.850,.448),(-4.10,.462),(-4.38,.455),(-4.62,.428),(-4.80,.398)]
  G=(a,16.6,R,-3.862,-4.800,.0065,.075);O=Leafy(*G);V=[0,.09,.30,.52,.75,1.]
  p('petal',.003,slab(Sealed(*G),[-2,-.76,-.4,0,.35,.68,1],V,lambda v:-.012-.006*(1-v),0.))
  # inside: four tiles, each with its rear edge over the next, and a seal strip that rides over the seam to the neighbour
  IR=[(y,r-.0285+.010*max(0,(-3.85-y)/.95)) for y,r in R];I=Leafy(a,12.5,IR,-3.880,-4.775,.0,.055)
  for v0,v1 in((.0,.255),(.235,.505),(.485,.755),(.735,1.)):p('petal in',0,slab(I,[-1,-.5,0,.5,1],[v0,v1],lambda v,v0=v0,v1=v1:-.003-.012*(v-v0)/(v1-v0),lambda v,v0=v0,v1=v1:.002-.012*(v-v0)/(v1-v0)))
  W=Leafy(a+15,1.75,IR,-3.875,-4.735,.0,0.);p('seal',0,slab(W,[-1,1],[0,.35,.7,1.],-.017,-.004))
  # spine that takes the ram, side ribs, straps. Shut, the neighbour slides over u < -.80+.42v: nothing may stand up there
  p('petal',.003,slab(O,[-.105,.105],[.03,.20,.45,.74],-.004,lambda v:.034-.030*max(0,(v-.2)/.54)));p('petal',.002,*[slab(Lean(O,lambda v,s=s:s*(.70-.40*v)),[-.035,.035],[.05,.32,.62,.88],-.003,lambda v:.012-.006*v) for s in(-1,1)])
  for v,h,e in((.26,.009,-.63),(.55,.008,-.515)):p('petal',.002,slab(O,[e,-.3,0,.5,.92],[v,v+.045],-.003,h))
  p('steel',.002,round_box(a,.455,-4.035,(.050,.060,.056)));p('chrome',0,rod(pol(.4945,a,-3.62),pol(.500,a,-4.03),.0115,10,0));p('worn',0,rod(pol(.500,a-3.6,-4.035),pol(.500,a+3.6,-4.035),.010,8,0))
  p('steel',.002,round_box(a,.436,-3.862,(.062,.050,.034)))
  p.fine('worn',0,*[bolt(O(np.array([u]),np.array([v+.022]),h)[0],pol(1,a+u*16.6,0),.0068) for v,h,L in((.26,.009,(-.36,.36,.80)),(.55,.008,(-.29,.29,.64,.82))) for u in L])
 # ---- lines on the outside, in the gaps between the cowls
 for nm,a in(('pipes {T}',90),('pipes {U}',270)):
  p=P(nm,'pipe','engine',mass=9.);X=(-.034,0,.034)
  for i,(x,r,b) in enumerate(zip(X,(.0125,.016,.0125),('steel','rubber','brass'))):
   d=x/.50/rad;z=.018*(i-1);p(b,0,tube([pol(.452,a+d,-.60),pol(.497,a+d,-.66),pol(.507,a+d,-1.00),pol(.512,a+d,-1.44),pol(.531,a+d,-1.50),pol(.531,a+d,-1.66),pol(.492,a+d,-1.74),pol(.503,a+d,-2.10),pol(.516,a+d,-2.50),pol(.500,a+d+z*60,-2.70),pol(.512,a+d+z*200,-3.05),pol(.492,a+d+z*240,-3.165)],r,7,.05,2))
  p('steel',.002,*[round_box(a,.480,y,(.108,.022,.044)) for y in(-.80,-1.05,-1.30,-1.90,-2.15,-2.40)]);p('gun',.003,round_box(a,.455,-1.18,(.10,.10,.075)))
 return LIB[n0:]

# The body: keel, frames with what lies under the skin, plates, spine of overlapping scales, shoulders, jaw with guns, tail, skids, lamps, aerials.
from shape import *
from engine import gill,slab
from wing import quad,Swap
SIDES=(('left',-1),('right',1));BAY=((-2.475,-1.80,4.13,5.36),(-1.80,-1.135,4.21,5.20))      # where the frame opens for a main skid: y, y, u, u. The belly narrows aft, and the skin inside is mitred at its edges
MOUTHS=[];HOOK={}
# shoulder: 0 inner upper edge, 1 upper break, 2 point, 3 flank, 4 lower edge. Swept edges, so the points carry their own y
SHOULDER={
 0.:[(.455, .93,.640),(.720, .88,.590),(.905, .80,.335),(.640, .93,-.470),(.470, .97,-.680)],
 .6:[(.465,1.42,.650),(.735,1.40,.590),(.945,1.36,.330),(.630,1.40,-.500),(.470,1.42,-.730)],
 1.:[(.500,1.98,.545),(.650,2.02,.480),(.800,2.16,.225),(.535,2.02,-.560),(.420,1.96,-.735)]}
shoulder=Loft([(t,P) for t,P in SHOULDER.items()],sign=1)
P_=lambda name,kind='plate',system='hull',parent='keel',**p:Piece(name,kind,system,parent,**p)
X=lambda s,L:[(s*u,v) for u,v in L]                       # the same outline on the left side
def hoop(S,u0,u1,y,w=.045,d0=-.075,d1=-.024):return strip(S,[(u0,y),(u1,y)],w,d0,d1)
def hoops(p,S,u,ys,look='rib',**k):
 for y in ys:p(look,0,hoop(S,-u,u,y,**k))
def stringers(p,S,us,y0,y1,look='rib',w=.026,d0=-.074,d1=-.030):
 for u in us:
  for s in(-1,1) if u else(1,):p(look,0,strip(S,[(s*u,y0),(s*u,y1)],w,d0,d1,.6))
def lines(p,S,L,d=-.052):
 "looms and pipes on the wall: (u, radius, look), they wander a little"
 for i,(u,r,b,y0,y1) in enumerate(L):
  n=max(2,int(abs(y1-y0)/.35));P=[(u+.05*math.sin(j*1.9+i*2.3),y0+(y1-y0)*j/n) for j in range(n+1)];p(b,0,follow(S,P,r,d,5,.4,.10,2))
def boxes(p,S,L,look='gun',b=.004):
 "equipment on the wall: (u,y, half size in u, half length, height)"
 for u,y,a,l,h in L:p(look,b,plate(S,rect(u-a,y-l,u+a,y+l),-.074,-.074+h))
def rim(p,S,P,look='worn',step=.11,off=.028,r=.0075,d=0.):
 "screws along the edge of a plate, only baked"
 Q=shy(S,P,off);out=[]
 for a,b in zip(Q,Q[1:]+Q[:1]):
  A_,B_=S(np.array([a[0],b[0]]),np.array([a[1],b[1]]),d);n=max(1,int(np.linalg.norm(B_-A_)/step))
  for i in range(n):t=(i+.5)/n;out.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
 p.fine(look,0,bolts(S,out,r,d))

def frames():
 k=P_('keel','keel','hull','',mass=1150.,hold=9);k.p['parent']=''
 KZ=Curve([(6.3,-.255),(4.4,-.30),(2.4,-.47),(.9,-.48),(-1.2,-.22),(-4.1,.02)]);ys=np.linspace(6.25,-4.15,22)
 sec=lambda y,a,h,z:[A(-a,y,z-h),A(a,y,z-h),A(a,y,z+h),A(-a,y,z+h)];w=Curve([(6.3,.018),(5.,.060),(2.4,.11),(-1.2,.10),(-4.1,.07)]);k('steel',.004,rings([sec(y,float(w(np.array([y]))[0]),.060 if y<5.2 else .026,float(KZ(np.array([y]))[0])) for y in ys]))
 for s in(-1,1):
  for z in(-1,1):k('gun',0,rings([sec(y,.012,.012,float(KZ(np.array([y]))[0])+z*.062)[0:0]+[q+A(s*float(w(np.array([y]))[0]),0,0) for q in sec(y,.020,.012,float(KZ(np.array([y]))[0])+z*.062)] for y in ys if y<5.3]))
 # ---- nose
 p=P_('nose frame','frame','sense',mass=150.);p.skin('dark',0,wall(front,-3,3,4.42,6.52,-.045,dv=.7),wall(front,3,5,4.42,6.52,-.030,dv=.7),wall(front,-5,-3,4.42,6.52,-.030,dv=.7));hoops(p,front,5,(4.48,5.05,5.52,6.05,6.48),d0=-.045,d1=-.023);stringers(p,front,(0,1.5,2.5),4.45,6.5,d0=-.045,d1=-.026)
 shut=lambda S,y,d,e:(lambda r:bent(r,A(0,e,0)))((lambda r:np.concatenate([r,(r*np.array([-1,1,1]))[-2:0:-1]]))(S(np.arange(S.k,dtype=float),np.full(S.k,y),d)));p('dark',0,shut(front,4.42,-.040,.012),shut(front,6.51,-.040,-.012))
 p('dark',0,*[strip(front,[(s*3,4.43),(s*3,6.5)],.10,-.052,-.026) for s in(-1,1)])
 lines(p,front,[(1.3,.010,'rubber',4.45,6.3),(1.7,.008,'brass',4.45,6.4),(2.3,.012,'steel',4.45,5.9),(-1.4,.010,'steel',4.45,6.4),(-2.4,.011,'rubber',4.45,6.),(-1.75,.008,'brass',4.5,5.6)],-.034);boxes(p,front,[(2.5,4.8,.22,.16,.05),(-2.5,5.0,.25,.12,.05),(1.5,5.25,.25,.12,.045),(-1.5,4.75,.22,.14,.045)])
 # ---- around the cabin
 p=P_('cabin frame','frame','canopy',mass=230.,hold=2.);p.skin('dark',0,wall(front,1,5,1.25,4.44,-.076,dv=.6),wall(front,-5,-1,1.25,4.44,-.076,dv=.6));p.skin('dark',0,wall(front,-1,1,4.13,4.47,-.030));p('rib',0,strip(front,[(-1,4.30),(0,4.30),(1,4.30)],.040,-.030,-.004));hoops_=[2.02,2.62,3.22,3.82,4.38]
 for y in hoops_:
  for s in(-1,1):p('rib',0,strip(front,[(s*1.02,y),(s*5,y)],.046,-.076,-.024))
 for u in(1.5,2.5,3.5):
  for s in(-1,1):p('rib',0,strip(front,[(s*u,1.28),(s*u,4.42)],.026,-.074,-.030,.5))
 lines(p,front,[(s*u,r,b,1.3,4.4) for s in(-1,1) for u,r,b in((1.25,.012,'steel'),(1.38,.010,'rubber'),(1.72,.010,'brass'),(2.22,.016,'rubber'),(2.34,.011,'steel'),(2.72,.013,'steel'),(3.2,.012,'rubber'))]);boxes(p,front,[(s*u,y,a,l,h) for s in(-1,1) for u,y,a,l,h in((1.62,3.52,.22,.13,.045),(1.62,2.32,.20,.18,.045),(2.5,4.08,.22,.14,.05),(2.48,2.92,.26,.20,.05),(2.5,2.30,.20,.12,.045))]);p('prime',.005,*[plate(front,rect(s*2.3,1.40,s*2.7,1.90),-.074,-.028) for s in(-1,1)])
 # ---- jaw
 p=P_('jaw frame','frame','hull',mass=170.);dj=lambda v:np.interp(v,[4.1,5.1],[-.055,-.020]);p.skin('dark',0,*[wall(jaw,min(s*u0,s*u1),max(s*u0,s*u1),v0,v1,dj,dv=.45) for s in(-1,1) for u0,u1,v0,v1 in((0,4,.68,3.495),(0,3.24,3.495,4.325),(0,4,4.325,5.12))]);p('paint dark',.003,plate(jaw,rect(-.975,.70,.975,5.10),-.050,-.010,dv=.5));p('dark',0,*[(lambda g:bent(g,A(0,e,0)))((lambda r:np.concatenate([r,(r*np.array([-1,1,1]))[-2:0:-1]]))(jaw(np.arange(5.),np.full(5,y),-.050 if y<4 else -.018))) for y,e in((.70,.012),(5.10,-.012))]);hoops(p,jaw,4,(5.06,4.62,3.0,2.45,1.9,1.35,.8),d0=-.055,d1=-.024);hoops(p,jaw,3.22,(4.1,3.55),d0=-.055,d1=-.024);lines(p,jaw,[(s*u,r,b,.8,4.9) for s in(-1,1) for u,r,b in((1.3,.012,'steel'),(1.55,.010,'brass'),(2.4,.012,'rubber'),(2.7,.010,'steel'))],-.042);boxes(p,jaw,[(s*1.6,y,.25,.14,.032) for s in(-1,1) for y in(4.35,3.25,2.2,1.1)])
 # ---- the rear half: four frames, each with its own fill
 F=(('middle frame',1.78,.10,260.),('centre frame',.10,-1.12,240.),('aft frame',-1.12,-2.62,220.),('tail frame',-2.62,-4.22,190.))
 for i,(nm,a,b,m) in enumerate(F):
  p=P_(nm,'frame',mass=m,hold=2.2);D=-.088;bay=nm=='aft frame';ys=np.arange(a-.06,b+.02,-.36);R=((0,6,b,a),) if not bay else [(0,6,b,BAY[0][0]),(0,6,BAY[1][1],a)]+[r for y0,y1,u0,u1 in BAY for r in((0,u0,y0,y1),(u1,6,y0,y1))]
  p.skin('dark',0,*[wall(rear,min(s*u0,s*u1),max(s*u0,s*u1),v0,v1,D,dv=.6) for s in(-1,1) for u0,u1,v0,v1 in R]);stringers(p,rear,(.5,1.5,2.5,3.5,5.5) if bay else (.5,1.5,2.5,3.5,4.5,5.5),b,a,d0=D,d1=-.036)
  if bay:p('rib',0,*[hoop(rear,u0,u1,y,d0=D,d1=-.024) for y in ys for u0,u1 in((-6,-5.42),(-4.10,4.10),(5.42,6))])
  else:hoops(p,rear,6,ys,d0=D,d1=-.024)
  lines(p,rear,[(s*u,r,bb,b+.02,a-.02) for s in(-1,1) for u,r,bb in((2.22,.018,'steel'),(2.40,.012,'rubber'),(2.62,.014,'brass'),(2.80,.020,'rubber'),(3.18,.016,'steel'),(3.36,.011,'brass'),(3.72,.014,'rubber'),(4.4,.014,'steel'),(1.3,.012,'rubber'),(1.7,.012,'steel')) if not(bay and u==4.4)],-.050)
  boxes(p,rear,[(s*u,a-(a-b)*t,.16,.15,h) for s in(-1,1) for u,t,h in((2.5,.30,.05),(3.45,.62,.055),(1.5,.45,.045),(4.5,.35,.05),(3.5,.18,.05)) if not(bay and u==4.5)]);p('prime',.005,*[plate(rear,rect(s*2.36,a-(a-b)*.62,s*2.72,a-(a-b)*.90),D,-.030) for s in(-1,1)])
 # cross walls close the body at both ends of the rear half
 sec=lambda S,y,d:(lambda r:np.concatenate([r,(r*np.array([-1,1,1]))[-2:0:-1]]))(S(np.arange(S.k,dtype=float),np.full(S.k,y),d))
 LIB[-1]('dark',0,rings([sec(rear,-4.20,-.09),sec(rear,-4.215,-.09)]));m=[q for q in LIB if q.name=='middle frame'][0];m('dark',0,rings([sec(rear,1.735,-.03),sec(rear,1.72,-.03)]))
 # ---- behind the shoulders: the face one sees from behind, with couplings, a grille and what runs into the wings
 for n,s in SIDES:
  a,b,c,d,e=[shoulder(np.array([u]),np.array([.0]),-.03)[0]*A(s,1,1) for u in(0.,1.,2.,3.,4.)];g=[a,b,c,d,e,A(s*.36,e[1],e[2]),A(s*.36,a[1],a[2])];y=A(0,.03,0);m('gun',.004,bent(g,y))
  m.skin('dark',0,wall(shoulder,min(s*0,s*4),max(s*0,s*4),0.,.972,-.055,dv=.25));a1,b1,c1,d1,e1=[shoulder(np.array([u]),np.array([.982]),-.0235)[0]*A(s,1,1) for u in(0.,1.,2.,3.,4.)];g1=[a1,b1,c1,d1,e1,A(s*.36,e1[1],e1[2]),A(s*.36,a1[1],a1[2])];m('dark',0,bent(g1,-y*.6));m('rib',0,*[strip(shoulder,[(s*.02,v),(s*3.98,v)],.05,-.055,-.024) for v in(.04,.5,.94)])
  o=(b+c+d)/3+A(-s*.05,-.004,.02);m('steel',.003,turned(o+A(s*.02,0,.10),(0,-1,0),[(.105,0),(.105,.035),(.086,.040),(.080,.012),(.0,.012)],20));m('ember hot',0,*[box(o+A(s*.02,-.014,.10+z),(.150*math.sqrt(max(0.,1-(z/.082)**2)),.018,.007)) for z in np.linspace(-.066,.066,8)])
  for i,(dz,r) in enumerate(((-.09,.026),(-.17,.020),(-.24,.024))):m('brass',0,turned(o+A(-s*.02,0,dz),(0,-1,0),[(r*1.45,0),(r*1.45,.022),(r*1.1,.030),(r*1.1,.05),(0,.05)],8));m('rubber' if i!=1 else 'steel',0,tube([o+A(-s*.02,-.03,dz),o+A(-s*.03,-.16,dz-.02),o+A(-s*(.10+.02*i),-.30,dz-.04),o+A(-s*(.20+.01*i),-.52,dz+.02)],r,6,.10,3))

def nose():
 p=P_('nose cap','plate','sense','nose frame',mass=18.,out=(0,1,0));ys=np.array([7.195,7.05,6.86,6.70,6.525]);R=[(lambda r:np.concatenate([r,(r*np.array([-1,1,1]))[-2:0:-1]]))(front(np.arange(6.),np.full(6,y),0.)) for y in ys];p('edge',.003,rings(R));p('gun',0,plate(front,rect(-2,6.53,2,6.57),-.002,.004))
 p=P_('nose probe','aerial','sense','nose cap',mass=2.);t=A(0,7.12,-.312);p('steel',0,turned(t,(0,1,0),[(.0165,0),(.0135,.06),(.0085,.07),(.0075,.262),(.0,.272)],8));p('worn',0,tube([A(0,6.98,-.338),A(0,7.02,-.372),A(0,7.16,-.376)],.0055,6,.02,3))
 for i,(nm,a,b) in enumerate((('nose deck',6.52,5.46),('fore deck',5.46,4.36))):
  q=P_(nm,'plate','sense','nose frame');Pq=[(-1,b+.0),(1,b+.0),(1,a),(-1,a)];top=(lambda u,v,a=a,b=b:.026*(a-v)/(a-b)) if i<9 else 0.;q.skin('paint dark',.004,leaf(front,Pq,top,.030,.012,dv=.3))
  if i==0:q('gun',.003,strip(front,[(0,6.35),(0,5.60)],.034,.0,.034));q.fine('worn',0,bolts(front,[(u,y) for u in(-.72,.72) for y in np.linspace(5.6,6.2,6)],.007,.014))
  else:
   q('paint',.004,plate(front,rect(-.60,4.50,.60,5.26,(.2,.10)),.0,.034));q.print('stencil dark',label('NO STEP',front,-.30,4.86,.030,d=.0354),label('NO STEP',front,.30,4.86,.030,d=.0354));q('gun',.003,strip(front,[(0,5.22),(0,4.56)],.040,.02,.046));q('glass dark',.002,box(A(0,5.285,.118),(.060,.050,.030)));q.fine('worn',0,bolts(front,[(u,y) for u in(-.5,.5) for y in np.linspace(4.58,5.14,6)],.007,.034))
 YY=(6.52,5.42,4.20,2.98,1.72);sl=lambda u:{1:0.,2:-.15,3:-.36}[u]
 for n,s in SIDES:
  for i,(a,b) in enumerate(zip(YY,YY[1:])):
   par='nose frame' if i<2 else 'cabin frame';sy='sense' if i<2 else 'hull';word=('nose','fore','cabin','shoulder')[i]
   q=P_('%s %s flank upper'%(n,word),'plate',sy,par);e0=0. if i else .10;Pq=X(s,[(1,a+sl(1)-0*e0),(2,min(6.5,a+sl(2)+.15*(i==0))),(2,b+sl(2)),(1,b+sl(1))]);q.skin('paint' if i!=2 else 'paint light',.005,leaf(front,Pq,0.,.024,.016,dv=.3));rim(q,front,Pq)
   if i==1:
    q('paint dark',.004,plate(front,X(s,[(1.16,a-.16),(1.80,a-.24),(1.80,b+.10),(1.16,b+.22)]),-.003,.013));g=gill(front,s*1.30,s*1.66,b+.62,b+.46,.024);q('gun',.003,g[0]);q('ember',0,g[1]);g=gill(front,s*1.30,s*1.66,b+.44,b+.28,.024);q('gun',.003,g[0]);q('ember',0,g[1])
   if i==0:q.print('stencil dark',label('ASTRA',front,s*1.50,6.07,.074,up=(0,0,1)))
   if i==2:q.print('stencil mark',label('RESCUE',front,s*1.64,3.62,.036,up=(0,0,1)),chevrons(front,s*1.64,3.46 if s>0 else 3.46,.034,2,up=(0,0,1)))
   if i==2:q('paint dark',.004,plate(front,X(s,[(1.10,a-.10),(1.10,b+.16),(1.42,b+.10),(1.42,a-.20)]),-.003,.012));q('mark',.002,plate(front,X(s,[(1.50,a-.30),(1.86,a-.34),(1.86,a-.42),(1.50,a-.38)]),-.002,.0024))
   if i==3:q('paint dark',.004,plate(front,X(s,[(1.14,a-.14),(1.80,a-.22),(1.80,b+.30),(1.50,b+.12),(1.14,b+.12)]),-.003,.014));q('steel',.003,plate(front,X(s,[(1.30,a-.50),(1.62,a-.53),(1.62,a-.74),(1.30,a-.71)]),.0,.020))
   q=P_('%s %s flank lower'%(n,word),'plate',sy,par);Pq=X(s,[(2,min(6.5,a+sl(2)+.15*(i==0))),(3,min(6.5,a+sl(3)+.36*(i==0))),(3,b+sl(3)),(2,b+sl(2))]);q.skin('paint dark' if i%2 else 'paint',.005,leaf(front,Pq,0.,.024,.016,dv=.3));rim(q,front,Pq)
   if i==1:q('paint',.004,plate(front,X(s,[(2.12,a-.32),(2.72,a-.42),(2.72,b-.10),(2.12,b+.02)]),-.003,.013))
   if i==2:
    q('paint',.004,plate(front,X(s,[(2.10,a-.30),(2.55,a-.38),(2.55,b-.02),(2.10,b+.06)]),-.003,.014))
    for j in range(3):g=gill(front,s*2.16,s*2.49,a-.52-.17*j,a-.66-.17*j,.026);q('gun',.003,g[0]);q('ember',0,g[1])
   if i==3:q('gun',.004,plate(front,X(s,rect(2.2,b+.34,2.7,b+.78,.05)),-.003,.012))
   # the chine carries a hard edge
   q=LIB[-2];q('edge',.003,strip(front,[(s*1.985,min(6.42,a+sl(2)-.02)),(s*1.985,b+sl(2)+.02)],.030,-.012,.013,.3))
  q=P_('%s nose thrusters'%n,'plate','sense','nose frame',mass=6.);p0=front(np.array([s*2.45]),np.array([5.72]),.0)[0];p1=front(np.array([s*2.45]),np.array([5.72]),.1)[0];MOUTHS.extend([(n+' nose thrusters',m,d) for m,d in quad(q,p0,p1-p0,.036)[:1]])
 q=P_('beak floor','plate','hull','nose frame');q.skin('paint dark',.004,leaf(front,[(3,6.42),(4,6.42),(5,6.42),(5,4.40),(4,4.40),(3,4.40)],0.,.022,(.014,.014,0,.014,.014,.014),dv=.4),leaf(front,[(-3,6.42),(-4,6.42),(-5,6.42),(-5,4.40),(-4,4.40),(-3,4.40)],0.,.022,(.014,.014,0,.014,.014,.014),dv=.4))

def chin():
 p=P_('chin cap','plate','sense','jaw frame',mass=24.,out=(0,1,-.3));sec=lambda y:(lambda r:np.concatenate([r,(r*np.array([-1,1,1]))[-2:0:-1]]))(jaw(np.arange(5.),np.full(5,y),0.));p('edge',.004,rings([sec(y) for y in(5.745,5.58,5.36,5.115)]));p('glass dark',.003,box(A(0,5.50,-.640),(.085,.10,.060)))
 YJ=(5.10,3.98,2.62,.78)
 for n,s in SIDES:
  for i,(a,b) in enumerate(zip(YJ,YJ[1:])):
   w=('fore','middle','rear')[i];q=P_('%s %s jaw'%(n,w),'plate','hull','jaw frame');Pq=X(s,[(1,a),(3,a-.16*(i>0)),(3,b-.16*(i<2)),(1,b)]);q.skin('paint' if i!=1 else 'paint dark',.005,leaf(jaw,Pq,0.,.024,.016,dv=.35));rim(q,jaw,Pq)
   if i==0:q('paint dark',.004,plate(jaw,X(s,[(1.12,a-.14),(1.86,a-.20),(1.86,b+.16),(1.12,b+.10)]),-.003,.013))
   if i==1:
    q('gun',.003,plate(jaw,X(s,rect(1.18,b+.20,1.84,b+.86,.06)),-.003,.010));q('ember',0,*[strip(jaw,[(s*1.24,y),(s*1.78,y)],.010,.0,.016) for y in np.linspace(b+.27,b+.79,9)])
   if i==2:q('paint light',.004,plate(jaw,X(s,[(1.12,a-.16),(1.86,a-.24),(1.86,b+.60),(1.50,b+.30),(1.12,b+.30)]),-.003,.014));q('steel',.003,strip(jaw,[(s*2.02,a-.2),(s*2.02,b+.1)],.05,-.004,.012,.5))
 # lamps in the cheeks of the jaw
  q=P_('%s headlight'%n,'lamp','sense','jaw frame',mass=3.,hold=.4);c=jaw(np.array([s*1.5]),np.array([4.62]),.022)[0];q('gun',.004,rings([[c+A(x,-.10,z) for x,z in((-.020*s,-.036),(.024*s,-.030),(.024*s,.030),(-.020*s,.036))],[c+A(x,.055,z) for x,z in((-.020*s,-.040),(.034*s,-.034),(.034*s,.034),(-.020*s,.040))]]));q('lamp',0,box(c+A(.010*s,.055,0),(.036,.008,.050)));HOOK['headlight '+n]=(c+A(.010*s,.062,0),(s*.03,1,-.06))
 # belly of the jaw: door of the nose skid (with the skid), two plates
 for nm,a,b in(('chin plate',5.10,4.34),('jaw belly',3.496,.78)):q=P_(nm,'plate','lift' if nm=='jaw belly' else 'hull','jaw frame');Pq=[(-3,a),(3,a),(3,b),(-3,b)];Pq=[(3,a),(4,a),(4,b),(3,b)];q.skin('paint dark',.004,leaf(jaw,Pq,0.,.022,(.014,0,.014,.014),dv=.4),leaf(jaw,X(-1,Pq),0.,.022,(.014,0,.014,.014),dv=.4))
 q=LIB[-1];q('gun',.003,plate(jaw,rect(3.1,1.2,4,2.5),-.002,.010),plate(jaw,rect(-4,1.2,-3.1,2.5),-.002,.010));q('lift',0,*[plate(jaw,rect(s*3.25,y,s*3.9,y+.17,.02),.009,.014) for s in(-1,1) for y in np.arange(1.26,2.35,.205)])
 # guns in the gap between beak and jaw
 for n,s in SIDES:
  q=P_('%s gun'%n,'pipe','hull','jaw frame',mass=88.);c=A(s*.150,0,0);z=lambda y:-.468-.036*(y-3.3)/2.6;B=lambda y:c+A(-s*.030*(y-3.3)/2.6,y,z(y));d=B(6.0)-B(3.3);r=lambda y,L:turned(B(y),d,L,12)
  q('gun',0,r(3.30,[(.060,0),(.060,.90),(.052,.93),(.052,1.30),(.0,1.30)]));q('dark',0,r(4.58,[(.043,0),(.043,.52),(.036,.55),(.030,.56),(.030,1.10),(.0,1.10)]));q('steel',0,r(5.62,[(.030,0),(.041,.03),(.041,.10),(.033,.11),(.033,.15),(.042,.16),(.042,.24),(.033,.25),(.033,.29),(.042,.30),(.042,.385),(.036,.40),(.021,.40),(.021,.33),(.0,.33)]))
  q('worn',0,*[r(4.62+.075*i,[(.050,0),(.050,.030),(.0,.030)]) for i in range(6)]);q('steel',.004,box(B(3.95)+A(0,0,-.01),(.150,.16,.110)),box(B(4.52)+A(0,0,-.01),(.130,.05,.125)));q('brass',0,tube([B(3.6)+A(s*.05,0,.03),B(4.0)+A(s*.075,0,.03),B(4.5)+A(s*.060,0,.0)],.010,5,.1,2))

SC=(1.70,.98,.22,-.58,-1.40,-2.24,-3.10,-3.98)             # front edges of the scales on the middle line
def spine():
 SW=.30;LAP=.15
 for i,(a,b) in enumerate(zip(SC,SC[1:])):
  a0=a+(LAP if i else .02);b0=b;U=1.97;par=('middle frame','middle frame','centre frame','centre frame','aft frame','aft frame','tail frame')[i];h=.086 if i<6 else .070
  sw=lambda u:-SW*min(1.,abs(u)/2.)*(1 if abs(u)<=1 else 1);q=P_('spine scale %d'%(i+1),'plate','hull',par);O=[(-U,a0-SW),(-1,a0-SW*.42),(0,a0),(1,a0-SW*.42),(U,a0-SW),(U,b0-SW),(1,b0-SW*.42),(0,b0),(-1,b0-SW*.42),(-U,b0-SW)]
  t=lambda v,u:(a0-SW*np.interp(abs(u),[0,1,2],[0,.42,1.])-v)/(a0-b0);T=lambda u,v,h=h:.010+h*float(np.clip(t(v,u),0,1))**1.25
  q.skin('paint',.006,leaf(rear,O,T,.026,.0,dv=.25))
  # the edge that faces aft is a thick one, with a lighter rub strip on it
  for s in(-1,1):
   L=[(0,b0+.045),(s*1,b0+.045-SW*.42),(s*U,b0+.045-SW)];q('edge',.004,*[strip(rear,[L[j],L[j+1]],.085,h-.030,h+.006) for j in range(2)])
   f=lambda x,y:(s*x,b0+(a0-b0)*y-SW*float(np.interp(x,[0,1,2],[0,.42,1.])));R=[f(1.14,.20),f(1.80,.20),f(1.80,.66),f(1.14,.66)];q('paint dark',.004,plate(rear,R,lambda u,v:T(u,v)-.004,lambda u,v:T(u,v)+.013));q.fine('worn',0,*[bolt(on(rear,u,v,T(u,v)+.013)[0],on(rear,u,v)[1],.0085) for u,v in(f(1.20,.26),f(1.74,.26),f(1.74,.60),f(1.20,.60),f(1.47,.26),f(1.47,.60))],*[bolt(on(rear,*f(x,.06),T(*f(x,.06))+.004)[0],on(rear,*f(x,.06))[1],.008) for x in np.linspace(1.08,1.9,6)])
  for s in(-1,1):u,v=s*1.33,b0+(a0-b0)*.50-SW*float(np.interp(1.33,[0,1,2],[0,.42,1.]));q.print('stencil',label('%d'%(i+1),rear,u,v,.062,d=T(abs(u),v)+.0146))
  # vertebra on the ridge
  z=.022;q('paint dark',.006,plate(rear,[(-.70,b0+.13),(.70,b0+.13),(.86,b0+(a0-b0)*.62),(-.86,b0+(a0-b0)*.62)],lambda u,v:T(u,v)-.004,lambda u,v:T(u,v)+z))
  q('gun',.003,plate(rear,rect(-.32,b0+.20,.32,b0+.40,(.08,.03)),lambda u,v:T(u,v),lambda u,v:T(u,v)+z+.010))
  if i==6:q('dark',0,*[strip(rear,[(s*x0,y0),(s*x1,y1)],.012,-.060,h-.016) for s in(-1,1) for (x0,y0),(x1,y1) in(((0,b0+.075),(1,b0+.075-SW*.42)),((1,b0+.075-SW*.42),(1.94,b0+.075-SW*.97)))])
  if i in(1,3,5):q('mark',.002,*[plate(rear,X(s,[(1.24,b0+.075-SW*.52),(1.72,b0+.075-SW*.84),(1.72,b0+.115-SW*.84),(1.24,b0+.115-SW*.52)]),h-.002,h+.0085) for s in(-1,1)])
  # radiator in the mouth under the edge
  if i<6:
   r=P_('spine radiator %d'%(i+1),'plate','cool',par,mass=14.)
   for s in(-1,1):
    L=[(0,b0-.012),(s*1,b0-.012-SW*.42),(s*(U-.06),b0-.012-SW*.97)]
    r('dark',0,*[strip(rear,[L[j],L[j+1]],.15,-.028,-.012) for j in range(2)],*[strip(rear,[(x0,y0+.098),(x1,y1+.098)],.012,-.060,h-.016) for (x0,y0),(x1,y1) in zip(L,L[1:])]);r('ember hot',0,*[plate(rear,[(s*(u-.010/k),y+.085),(s*(u+.010/k),y+.085),(s*(u+.010/k),y-.050),(s*(u-.010/k),y-.050)],-.014,h-.026) for u,k in[(x,1) for x in np.linspace(.12,.90,5)]+[(x,2.2) for x in np.linspace(1.07,1.86,17)] for y in[b0-SW*float(np.interp(u,[0,1,2],[0,.42,1.]))]])

def flanks():
 for n,s in SIDES:
  # shoulder armour: two plates in front of the wing roots
  q=P_('%s shoulder upper'%n,'plate','hull','middle frame');Pq=X(s,[(0,.015),(2,.015),(2,.985),(0,.985)]);q.skin('paint',.006,leaf(shoulder,Pq,0.,.030,.014,dv=.25));rim(q,shoulder,Pq,off=.035);q('paint dark',.005,plate(shoulder,X(s,[(1.10,.10),(1.86,.10),(1.86,.70),(1.55,.86),(1.10,.86)]),-.003,.016));g=gill(shoulder,s*1.24,s*1.70,.44,.26,.032);q('gun',.003,g[0]);q('ember',0,g[1]);q('mark',.002,plate(shoulder,X(s,[(.10,.05),(1.0,.05),(1.0,.09),(.10,.09)]),-.002,.003));q.print('stencil dark',label('07',shoulder,s*.52,.80,.155));q.print('stencil dark',label('LIFT HERE',shoulder,s*.52,.30,.026))
  q('edge',.004,strip(shoulder,[(s*1.985,.02),(s*1.985,.98)],.040,-.012,.014,.25))
  q=P_('%s shoulder lower'%n,'plate','hull','middle frame');Pq=X(s,[(2,.015),(4,.015),(4,.985),(2,.985)]);q.skin('paint dark',.006,leaf(shoulder,Pq,0.,.030,.014,dv=.25));rim(q,shoulder,Pq,off=.035);q('paint',.005,plate(shoulder,X(s,rect(2.12,.14,2.80,.80,(.10,.08))),-.003,.015));q('gun',.003,plate(shoulder,X(s,rect(2.30,.30,2.62,.62,(.04,.04))),.012,.022));q('ember',0,*[strip(shoulder,[(s*2.33,v),(s*2.59,v)],.012,.020,.030) for v in np.linspace(.335,.585,6)])
  # between the hinges: two armour plates that stand off the pipes
  for nm,a,b in(('fore',.70,-.52),('aft',-.56,-1.98)):
   q=P_('%s flank armour %s'%(n,nm),'plate','hull','centre frame');Pq=X(s,[(2.42,a),(3.44,a-.10),(3.44,b-.0),(2.42,b+.10)]);SL=[] if nm=='fore' else [X(s,rect(u-a_,y-.095,u+a_,y+.095)) for u,y,a_ in((3.20,-1.42,.20),(2.78,-1.72,.21))]      # slots for the feet of the rams
   q.skin('paint',.006,leaf(rear,Pq,.030,.034,.0,dv=.4,holes=SL));rim(q,rear,Pq,d=.030);q('edge',.003,*[plate(rear,shy(rear,L,-.022),.026,.037,holes=[shy(rear,L,-.002)]) for L in SL]);q('gun',.004,*[strip(rear,[(s*u,a-.06),(s*u,b+.06)],.05,-.080,.006,.6) for u in(2.55,3.3)]);c=(a+b)/2
   if nm=='fore':q('paint dark',.004,plate(rear,X(s,rect(2.56,c-.30,3.26,c+.34,(.08,.08))),.026,.044))
   else:
    for j in range(2):g=gill(rear,s*2.60,s*3.22,c+.46-.22*j,c+.30-.22*j,.030);v,f=g[0];q('gun',.003,(v+A(s*.030,0,0),f));v,f=g[1];q('ember',0,(v+A(s*.030,0,0),f))
  # aft of the hinges
  for nm,a,b in(('fore',-2.02,-3.08),('aft',-3.08,-4.18)):
   q=P_('%s tail flank %s upper'%(n,nm),'plate','cool' if nm=='fore' else 'hull','aft frame' if nm=='fore' else 'tail frame');Pq=X(s,[(2.03,a),(3,a-.08),(3,b-.08*(nm=='fore')),(2.03,b)]);q.skin('paint dark' if nm=='fore' else 'paint',.005,leaf(rear,Pq,0.,.024,.016,dv=.4));rim(q,rear,Pq)
   if nm=='fore':q('gun',.003,plate(rear,X(s,rect(2.20,b+.16,2.84,a-.24,(.08,.05))),-.003,.012));q('ember',0,*[strip(rear,[(s*2.26,y),(s*2.78,y)],.010,.002,.020) for y in np.linspace(b+.24,a-.32,10)])
   else:q('paint dark',.004,plate(rear,X(s,rect(2.18,b+.42,2.84,a-.16,(.08,.05))),-.003,.012));q.print('stencil dark',label('07',rear,s*2.50,b+.225,.150,up=(0,0,1)));q.print('stencil',label('COOLANT RETURN',rear,s*2.36,(a+b)/2+.13,.026,up=(0,0,1),d=.0134))
   q=P_('%s tail flank %s lower'%(n,nm),'plate','hull','aft frame' if nm=='fore' else 'tail frame');Pq=X(s,[(3,a-.08),(4,a-.18),(4,b-.08*(nm=='fore')-.10*(nm=='fore')),(3,b-.08*(nm=='fore'))]);q.skin('paint',.005,leaf(rear,Pq,0.,.024,.016,dv=.4));rim(q,rear,Pq)
  # lower wing roots: a plate under the hinge line, a plate along the keel
  q=P_('%s belly plate fore'%n,'plate','lift','middle frame');Pq=X(s,[(4.02,.66),(5,.66),(5,-1.12),(4.42,-1.12),(4.42,-.98),(4.02,-.98)]);q.skin('paint',.005,leaf(rear,Pq,0.,.024,.016,dv=.4));rim(q,rear,Pq);q('gun',.003,plate(rear,X(s,rect(4.2,-.60,4.86,.30,(.1,.05))),-.003,.012));q('lift',0,*[plate(rear,X(s,rect(4.26,y,4.80,y+.10,.015)),.010,.016) for y in np.arange(-.54,.20,.135)])
  q=P_('%s belly plate aft'%n,'plate','hull','aft frame');Pq=X(s,[(4,-2.470),(5,-2.470),(5,-4.18),(4,-4.18)]);q.skin('paint dark',.005,leaf(rear,Pq,0.,.024,.016,dv=.4));rim(q,rear,Pq)
 for nm,a,b,f in(('keel plate fore',.66,-.98,'middle frame'),('keel plate middle',-.98,-2.12,'centre frame'),('keel plate aft',-2.12,-4.18,'tail frame')):
  q=P_(nm,'plate','hull',f);Pq=[(5,a),(6,a),(6,b),(5,b)];q.skin('paint dark',.004,leaf(rear,Pq,0.,.022,(.014,0,.014,.014),dv=.5),leaf(rear,X(-1,Pq),0.,.022,(.014,0,.014,.014),dv=.5));q('steel',.003,strip(rear,[(5.9,a-.1),(5.9,b+.1)],.05,-.002,.014,.6))
  if 'middle' in nm:LIB[-1]

def hinges():
 "what the wings turn on: forks, pins and turning motors at the body, rams with both ends"
 for k,(h,hy,sn) in enumerate((((HU),(.22,-1.20),1),((HL),(.16,-1.36),-1))):
  w=('upper','lower')[k];root=lambda y:(float(rear.sec(np.array([y]))[0][2 if k==0 else 3][0]),)
  for n,s in SIDES:
   q=P_('%s %s wing hinge'%(n,w),'frame','steer','centre frame',mass=74.,hold=3.,touch=1)
   for y in hy:
    for d in(-.162,.162):
     yc=y+d;c=A(s*h[0],yc,h[1]);r=.080;xb=.30;T=np.linspace(-.5*math.pi,.5*math.pi,9);g=[c+A(s*r*math.cos(t),0,r*math.sin(t)) for t in T]+[A(s*xb,yc,h[1]+.13)]+([A(s*xb,yc,h[1]-.13)] if k==0 else [A(s*xb,yc,h[1]-.030),A(s*(xb+.065),yc,h[1]-.074)]);g=g[-1-k:]+g[:-1-k];e=A(0,.030,0);q('steel',.005,rings([[a-e for a in g],[a+e for a in g]]))
    q('worn',0,rod(A(s*h[0],y-.215,h[1]),A(s*h[0],y+.215,h[1]),.034,12,.004));q('gun',0,*[turned(A(s*h[0],y+d,h[1]),(0,1 if d>0 else -1,0),[(.050,0),(.050,.018),(.030,.024),(.0,.024)],6) for d in(-.194,.194)])
   y0,y1=hy[0]-.24,hy[1]+.24;L=y0-y1;q('gun',0,turned(A(s*h[0],y0,h[1]),(0,-1,0),[(.030,0),(.058,.004),(.062,.02)]+[x for i in range(6) for x in((.062,.05+i*(L-.1)/6),(.054,.06+i*(L-.1)/6),(.054,.04+(i+1)*(L-.1)/6-.004),(.062,.05+(i+1)*(L-.1)/6-.004))][0:]+[(.062,L-.02),(.058,L-.004),(.030,L)],14))
   q('steel',.004,*[box(A(s*(h[0]-.10),y0-L*t,h[1]),(.20,.05,.085)) for t in(.12,.5,.88)]);q('brass',0,tube([A(s*(h[0]-.02),y0-.10,h[1]+.066),A(s*(h[0]-.05),y0-L*.5,h[1]+.078),A(s*(h[0]-.02),y1+.10,h[1]+.066)],.009,5,.1,2))
RAMS=((0,-1.42,(.445,-.030),(.350,-.062)),(1,-1.72,(.445,.130),(.640,-.075)))        # wing, y, foot on the body (x,z), head on the wing (its own x,z)
def rams():
 "body and rod of the four rams, built along +y from their ends"
 for k,y,foot,head in RAMS:
  for n,s in SIDES:
   w=('upper','lower')[k];M=side(k,s,0);a=A(s*foot[0],y,foot[1]);b=(M@np.array([head[0],y,head[1],1.]))[:3];M1=side(k,s,1);b1=(M1@np.array([head[0],y,head[1],1.]))[:3];L=min(np.linalg.norm(b-a),np.linalg.norm(b1-a));d=unit(b-a)
   p=P_('%s %s wing ram'%(n,w),'pipe','steer','centre frame',mass=26.,ram_from=tuple(a),ram_to=tuple(b),touch=1);u=A(0,1,0)
   p('gun',0,turned(a+d*.05,d,[(.040,0),(.052,.012),(.052,L*.62),(.060,L*.62+.004),(.060,L*.70),(.046,L*.70+.012),(.0,L*.70+.012)],14));p('steel',.004,eye(a,u,-d,.050,.060,.07));p('brass',0,turned(a+d*(.05+L*.18),d,[(.057,0),(.057,.022),(.0,.022)],14));p('steel',0,tube([a+d*.12+u*.055,a+d*.30+u*.066,a+d*(L*.60)+u*.060],.008,5,.05,2))
   p('gun',.004,box(a-A(s*.055,0,0),(.09,.15,.12)))
   p=P_('%s %s wing ram rod'%(n,w),'pipe','steer','%s %s wing spar'%(n,w),mass=11.,joint='%s %s wing'%(n,w),ram_from=tuple(a),ram_to=tuple(b),touch=1);p('chrome',0,turned(b-d*.055,-d,[(.026,0),(.026,L*.60),(.0,L*.60)],14));p('steel',.004,eye(b,u,d,.046,.056,.075));yb=(-1.20,-1.36)[k]-.055;m=(M@np.array([head[0],(y-.035+yb)/2,head[1]+.022,1.]))[:3];p('gun',.004,box(m,(.050,yb-y+.035,.060),(M[:3,0],M[:3,1],M[:3,2])));p.ram=(k,s,a,(head[0],y,head[1]))

def tail():
 q=P_('tail outlet','cowl','cool','tail frame',mass=38.);sec=lambda y,d,g=1.:(lambda r:np.concatenate([r,(r*np.array([-1,1,1]))[-2:0:-1]]))(rear(np.arange(7.),np.full(7,y),d));R=[sec(-4.19,.004),sec(-4.33,.022),sec(-4.42,.016),sec(-4.42,-.030),sec(-4.26,-.045)];q('edge',.004,rings(R,caps=False));q('dark',0,rings([sec(-4.255,-.03),sec(-4.262,-.03)]))
 X_=lambda z:float(np.interp(z,[-.205,-.145,.033,.238,.350],[.075,.178,.240,.222,.078]))
 # above: a radiator behind slats
 for z in np.linspace(.146,.322,6):
  x=X_(z)-.010;q('ember hot',0,rings([[A(-x,-4.27,z+.008),A(x,-4.27,z+.008),A(x,-4.27,z+.016),A(-x,-4.27,z+.016)],[A(-x,-4.372,z-.011),A(x,-4.372,z-.011),A(x,-4.372,z-.003),A(-x,-4.372,z-.003)]]));q('gun',.002,rings([[A(-x,-4.368,z-.018),A(x,-4.368,z-.018),A(x,-4.368,z+.002),A(-x,-4.368,z+.002)],[A(-x,-4.400,z-.021),A(x,-4.400,z-.021),A(x,-4.400,z-.006),A(-x,-4.400,z-.006)]]))
 q('steel',.003,*[box(A(x,-4.385,.222),(.016,.062,.222)) for x in(-.072,.072)])
 # a beam across, below it a plate with the port of the small turbine that starts the engines, and two perforated panels
 F=Flat((0,-4.350,0),(1,0,0),(0,0,1));x=X_(.104);q('steel',.005,box(A(0,-4.350,.104),(2*x+.02,.116,.036)));q.fine('worn',0,*[bolt(A(a,-4.408,.104),(0,-1,0),.0075) for a in np.linspace(-x+.03,x-.03,8)])
 zz=(.086,.033,-.145,-.200);O=[(-X_(z)-.006,z) for z in zz]+[(X_(z)+.006,z) for z in zz[::-1]];q('gun',.003,plate(F,O,-.016,.0,holes=[ngon((0,-.046),.084,20)]));c=A(0,-4.350,-.046);a=A(0,-1,0)
 q('steel',0,turned(c,a,[(.084,-.092),(.084,.0),(.103,.0),(.106,.004),(.106,.018),(.100,.024),(.092,.024),(.092,.040),(.078,.040),(.076,.0),(.076,-.092)],24,closed=True));q('petal',.0015,*[turned(c,a,[(.093,.020),(.099,.020),(.088,.056),(.083,.056)],2,a0=k*45+3,a1=k*45+42,closed=True) for k in range(8)])
 q('ember hot',0,turned(c,a,[(.074,-.086),(.024,-.086),(.024,-.082),(.074,-.082)],20,closed=True))
 for k in range(11):t=k*2*math.pi/11;d=A(math.cos(t),0,math.sin(t));h=A(-math.sin(t),0,math.cos(t));y=unit(a+h*.75);q('blade',0,box(c+d*.049-a*.062,(.052,.026,.0022),(d,y,np.cross(d,y))))
 q('steel',0,turned(c-a*.080,a,[(.026,0),(.026,.030),(.016,.048),(.0,.054)],14))
 for s in(-1,1):
  G=Flat(A(0,-4.350,0),(1,0,0),(0,0,1));e=lambda z:X_(z)-.012;O=[(s*.120,.066),(s*e(.066),.066),(s*e(.033),.033),(s*e(-.132),-.132),(s*.120,-.132)];H=[ngon((s*x,z),.0082,8,22.5) for z in np.linspace(.046,-.112,7) for x in np.linspace(.137,.217,4) if x<e(z)-.013];q('edge',0,plate(G,O,.0,.011,holes=H));q('ember',0,plate(G,[(s*.128,.058),(s*(e(.058)-.006),.058),(s*(e(.033)-.008),.033),(s*(e(-.124)-.006),-.124),(s*.128,-.124)],.0005,.0025))
  q('brass' if s>0 else 'rubber',0,tube([A(s*.112,-4.352,.074),A(s*.112,-4.372,.050),A(s*.113,-4.372,-.100),A(s*.094,-4.366,-.150),A(s*.060,-4.350,-.160)],.0062,6,.02,3))
 q('worn',.003,clevis(A(0,-4.350,-.176),(1,0,0),(0,-1,0),.015,.050,.022,.045))
 W=sec(-4.4205,-.007);q.fine('worn',0,*[bolt(W[k]+(W[(k+1)%len(W)]-W[k])*t,(0,-1,0),.0068) for k in range(len(W)) for t in(.27,.73) if np.linalg.norm(W[(k+1)%len(W)]-W[k])>.06])
 # coupling on top, lamps, thrusters, aerials
 q('steel',.006,box(A(0,-4.30,.425),(.12,.16,.050)));q('gun',.004,clevis(A(0,-4.40,.430),(1,0,0),(0,-1,0),.030,.080,.034,.07))
 for n,s in SIDES:
  l=P_('%s tail lamp'%n,'lamp','sense','tail outlet',mass=.8,hold=.4);c=A(s*.225,-4.405,.262);l('gun',.003,box(c+A(0,.004,0),(.090,.046,.056)));l('edge',.002,box(c+A(0,-.026,.030),(.094,.032,.007)),*[box(c+A(x,-.022,0),(.007,.024,.056)) for x in(-.0435,.0435)]);l('lamp red',0,box(c+A(0,-.0195,-.001),(.070,.004,.032)));l('gun',0,*[box(c+A(x,-.0225,-.001),(.005,.008,.034)) for x in(-.0175,.0175)]);HOOK['tail lamp '+n]=c
  t=P_('%s tail thrusters'%n,'plate','sense','tail frame',mass=6.);p0=rear(np.array([s*2.72]),np.array([-3.98]),.0)[0];p1=rear(np.array([s*2.72]),np.array([-3.98]),.1)[0];MOUTHS.extend([(n+' tail thrusters',m,d) for m,d in quad(t,p0,p1-p0,.044)[:1]])
  a=P_('%s tail aerial'%n,'aerial','sense','tail frame',mass=2.);b=rear(np.array([s*2.12]),np.array([-3.70]),.0)[0];e=b+A(s*.20,-.52,.30);a('gun',.003,box(b,(.05,.12,.03)));a('dark',0,rings([[b+A(0,.030,0),b+A(0,-.030,0),b+A(s*.008,0,-.006)],[e+A(0,.008,0),e+A(0,-.008,0),e+A(s*.003,0,-.003)]]))
 a=P_('spine aerial','aerial','sense','middle frame',mass=3.);b=A(0,1.36,.985);x=.010;O=[b+A(0,.16,-.03),b+A(0,.0,.16),b+A(0,-.11,.165),b+A(0,-.06,-.03)];a('paint dark',.003,rings([[p-A(x*w,0,0) for p,w in zip(O,(1,.5,.5,1))],[p+A(x*w,0,0) for p,w in zip(O,(1,.5,.5,1))]]))

def bay(G,w,y0,y1,d0,d1,n=4,back=False):
 "walls and roof of a well, seen from its mouth. back: from behind"
 V=[];F=[];Y=np.linspace(y0,y1,n+1);c=G(np.array([0.]),np.array([(y0+y1)/2]),(d0+d1)/2)[0]
 def q(*P):
  P=[G(np.array([x]),np.array([y]),d)[0] for x,y,d in P];m=sum(P)/4;k=len(V);V.extend(P);f=(k,k+1,k+2,k+3);F.append(f if (np.dot(np.cross(P[1]-P[0],P[3]-P[0]),c-m)>0)!=back else f[::-1])
 for a,b in zip(Y,Y[1:]):
  for x in(-w,w):q((x,a,d0),(x,b,d0),(x,b,d1),(x,a,d1))
  q((-w,a,d1),(w,a,d1),(w,b,d1),(-w,b,d1))
 for y in(y0,y1):q((-w,y,d0),(w,y,d0),(w,y,d1),(-w,y,d1))
 return np.array(V),F
def skids():
 "strut and foot, each on a joint of its own. Folded, the foot is part of the belly, whatever its slope; down, it stands level. The strut lies in a bay of the frame"
 out=[];GR=-1.235;Dp=.078;H=.010                          # the ground, depth of the strut's axis, height of the grips
 def one(n,G,w,wf,by,yp,fy,lean,rake,parent,door=None):
  at=lambda x,y,d=0.:G(np.array([x]),np.array([y]),d)[0]
  N=G.N;T=-unit(G.V);X_=np.cross(T,N);p=at(0,yp,-Dp);g=unit(A(lean,-rake,-1.));L=(p[2]-GR-Dp-H)/-g[2];e=p+T*L;ye=yp-L
  ax=unit(np.cross(T,g));q=math.acos(float(T@g));R1=np.array(Matrix.Rotation(q,3,Vector(ax)))
  T1,N1=A(0,-1,0),A(0,0,-1);R2=R1.T@np.stack([np.cross(T1,N1),T1,N1],1)@np.stack([np.cross(T,N),T,N],1).T
  fa,fq=Matrix(R2.tolist()).to_quaternion().to_axis_angle();fa=A(*fa)
  if fq>math.pi:fa,fq=-fa,2*math.pi-fq
  k=lambda s,x=0.,z=0.:p+T*s+X_*x+N*z                      # along the strut, across it, out of the belly
  # strut: barrel, gland, piston, ball, torque links, hose
  l=P_('%s skid leg'%n,'frame','lift',parent,mass=34.,joint='%s skid leg'%n);b=.50*L
  l('gun',.002,rod(p-ax*.040,p+ax*.040,.036,16,.004),rod(k(.0),k(b),.033,16),*[turned(k(s),T,[(.0385,0),(.0385,.014)],16) for s in(.075,b*.62)],turned(k(b-.012),T,[(.036,0),(.042,.005),(.042,.034),(.036,.040),(.0235,.040)],16))
  l('mark',0,turned(k(b*.62+.03),T,[(.0338,0),(.0338,.030)],16));l('chrome',0,rod(k(b),k(L-.02),.022,16,0))
  l('steel',.002,turned(k(L-.080),T,[(.026,0),(.033,.005),(.033,.032),(.024,.040)],16),turned(k(L-.030),T,[(.0,0),(.015,.004),(.026,.015),(.030,.030),(.026,.045),(.015,.056),(.0,.060)],16))
  def link(a,c,w0,w1,t=.011):d=unit(c-a);y=np.cross(N,d);return rings([[a+y*i*w0+N*j*t/2 for i,j in((-1,-1),(1,-1),(1,1),(-1,1))],[c+y*i*w1+N*j*t/2 for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]])
  u0,u1,u2=k(b+.012,.036),k((b+L)/2-.022,.055),k(L-.064,.028);l('steel',.002,link(u0,u1,.016,.009),link(u2,u1,.014,.009));l('worn',0,*[rod(c-N*z,c+N*z,r,8,0) for c,z,r in((u0,.013,.008),(u1,.013,.0085),(u2,.012,.007))])
  l('rubber',0,tube([k(.050,-.036,-.012),k(.10,-.034,-.030),k(b,-.036,-.030),k(b+.22*L,-.052,-.018),k(L-.066,-.034,-.010)],.0062,6,.06,3))
  if door:
   a,c=yp-door[0],yp-door[1];l.skin('paint dark',.004,leaf(G,rect(-wf,c,wf,a),0.,.022,.0,dv=.3));l('rib',0,*[strip(G,[(x,c+.01),(x,a-.01)],.010,-.020,-.003) for x in(-.045,.045)]);l('gun',.002,*[box(at(0,yp-s,-.034),(.052,.020,.034),(X_,T,N)) for s in(door[0]+.05,door[1]-.05)]);l.fine('worn',0,bolts(G,[(x,y) for x in(-wf+.014,wf-.014) for y in np.linspace(c+.025,a-.025,4)],.006,.0))
  # foot: plate, grips, rails, seat of the ball
  y1,y0=fy;f=P_('%s skid foot'%n,'plate','lift','%s skid leg'%n,mass=22.,joint='%s skid foot'%n,out=tuple(float(t) for t in N))
  f('paint dark',.004,plate(G,rect(-wf,y0,wf,y1,(.026,.045)),-.020,.0));f('steel',.002,*[strip(G,[(x,y0+.07),(x,y1-.07)],.016,-.002,H) for x in(-wf+.018,wf-.018)],*[strip(G,[(-wf+.030,y),(wf-.030,y)],.018,-.002,H) for y in np.linspace(y0+.10,y1-.10,max(4,round((y1-y0)/.14)))])
  f('rib',0,*[strip(G,[(x,y0+.05),(x,y1-.05)],.010,-.046,-.018) for x in(-.056,.056)],*[strip(G,[(x0,y),(x1,y)],.008,-.040,-.018) for y in np.linspace(y0+.09,y1-.09,max(4,round((y1-y0)/.15))) for x0,x1 in((-wf+.006,-.058),(.058,wf-.006))])
  f('gun',.003,turned(at(0,ye,-.019),-N,[(.049,0),(.049,.013),(.042,.019),(.038,.048),(.031,.053)],16));f.fine('worn',0,*[bolt(at(.044*math.cos(t),ye+.044*math.sin(t),-.032),-N,.0055) for t in np.arange(6)*math.pi/3+.3])
  # bay in the frame: walls, ribs on the roof, pipes, a sill round the mouth, the fork that carries the strut
  F=[q_ for q_ in LIB if q_.name==parent][0];b1,b0=by;R=-.150
  F.skin('prime',0,bay(G,w,b0,b1,-.026,R));F.skin('dark',0,bay(G,w+.006,b0-.006,b1+.006,-.028,R-.006,back=True));F('rib',0,*[strip(G,[(-w+.003,y),(w-.003,y)],.018,R,R+.018) for y in np.linspace(b0+.10,yp-.16,max(2,round((yp-b0)/.30)))],*[strip(G,[(x,b0+.004),(x,b1-.004)],.012,R,R+.012) for x in(-w+.012,w-.012)])
  F('brass',0,tube([at(-.030,b0+.02,R+.007),at(-.030,(b0+yp)/2,R+.007),at(-.026,yp-.10,R+.007)],.005,6,.3,2));F('rubber',0,tube([at(-.014,b0+.02,R+.008),at(-.012,(b0+yp)/2,R+.008),at(-.016,yp-.10,R+.008)],.006,6,.3,2))
  F('gun',.002,*[strip(G,[(x,b0-.012),(x,b1+.006)],.020,-.042,-.027) for x in(-w-.010,w+.010)],*[strip(G,[(-w-.020,y),(w+.020,y)],.014,-.042,-.027) for y in(b0-.007,b1+.007)]);F('gun',.003,clevis(p,ax,unit(N-ax*(N@ax)),.040,.118,.084,.070))
  out.append(dict(name=n,pivot=tuple(p),ankle=tuple(e),axis=tuple(ax),turn=math.degrees(q),faxis=tuple(fa),fturn=math.degrees(fq),foot=tuple(at(0,(y0+y1)/2,H)),parent=parent))
 def patch(S,u,ya,yb,s,du=.3):
  "a flat piece of the belly, x across, y forward, both in metres"
  V=unit(S(np.array([s*u]),np.array([yb]))[0]-S(np.array([s*u]),np.array([ya]))[0]);ym=(ya+yb)/2;o=S(np.array([s*u]),np.array([ym]))[0];U=S(np.array([s*(u-du)]),np.array([ym]))[0]-S(np.array([s*(u+(0 if u>3.99 and S.k==5 else du))]),np.array([ym]))[0];h=S(np.array([s*u]),np.array([ym]),.05)[0]-o
  U=np.cross(V,unit(np.cross(U,V)));G=Flat(o,U,V);G=G if G.N@h>0 else Flat(o,-U,V);G.y0=ym;return G      # V keeps to the edges of the belly, U gives way
 G=patch(jaw,4.,3.5,4.3,1);z=G.y0;one('nose',G,.094,.079,(4.322-z,3.498-z),4.225-z,(4.150-z,3.512-z),0,.06,'jaw frame')
 for n,s in SIDES:
  G=patch(rear,4.60,-2.475,-1.135,s);z=G.y0;one(n+' main',G,.084,.0725,(-1.135-z,-2.475-z),-1.225-z,(-1.572-z,-2.462-z),s*.53,.10,'aft frame',(.086,.332))
  F=[q for q in LIB if q.name=='aft frame'][0];F('paint dark',.004,plate(rear,X(s,[(4.03,-1.61),(4.248,-1.61),(4.196,-2.462),(4.03,-2.462)]),-.024,-.001));F.fine('worn',0,bolts(rear,[(s*u,y) for u in(4.075,4.160) for y in np.linspace(-1.65,-2.42,7)],.007,-.001))
 return out

def studs():
 "emitters of the shield"
 L=[('left bow',front,-1.55,5.70,'nose frame'),('right bow',front,1.55,5.70,'nose frame'),('left',shoulder,-.55,.55,'middle frame'),('right',shoulder,.55,.55,'middle frame'),('keel',rear,5.99,-1.60,'centre frame'),('tail',rear,.02,-4.06,'tail frame')]
 for n,S,u,v,par in L:
  q=P_('%s shield emitter'%n,'plate','shield',par,mass=5.,hold=.7);p,m=on(S,u,v,.0);r=.075 if n not in('tail','left bow','right bow') else .050;q('gun',.003,turned(p-m*.005,m,[(r*1.3,0),(r*1.3,.022),(r,.034),(r*.72,.036),(r*.70,.022),(0,.022)],8));q('brass',0,turned(p,m,[(r*.52,.018),(r*.52,.036),(r*.40,.040),(r*.40,.020)],12,closed=True));q('field',0,turned(p,m,[(r*.36,.018),(r*.30,.034),(.0,.040)],10))
def build():
 n0=len(LIB);MOUTHS.clear();frames();nose();chin();spine();flanks();hinges();rams();tail();HOOK['skids']=skids();studs();return LIB[n0:]
VIEWS=dict(bq=((5.2,-9.,4.2),(0,.6,-.1),36),bf=((5.5,11.,2.8),(0,2.2,-.1),36),btop=((0,.8,17),(0,.81,0),44),blow=((4.6,6.,-5.5),(0,1.,-.2),50),bchase=((0,-13.5,3.1),(0,0,.1),24),bback=((-1.5,-6.8,2.4),(0,-1.6,.3),34),bside=((12,.8,.6),(0,.9,0),50))

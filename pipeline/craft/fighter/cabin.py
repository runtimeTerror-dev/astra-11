# Cabin: tub, consoles, panel with four displays, seat with straps, stick and lever, canopy, and the pilot. The eye decides where everything sits.
from shape import *
from engine import slab
EYE=A(0,2.40,.68)                      # high enough to see the foot of the windscreen 14 degrees below the horizon: two thirds of a level picture are glass
# inside of the tub: 0 middle of the floor, 1 edge of the floor, 2 foot of the side, 3 widest, 4 under the sill
TUB={1.80:[(0,-.40),(.28,-.40),(.40,-.27),(.465,.05),(.440,.385)],2.40:[(0,-.40),(.29,-.40),(.40,-.27),(.470,.05),(.425,.325)],3.00:[(0,-.40),(.28,-.40),(.355,-.27),(.425,.05),(.385,.272)],3.72:[(0,-.36),(.22,-.36),(.28,-.24),(.330,.03),(.285,.222)]}
tub=Loft(hull_rows(TUB),sign=-1);HOOK={}
P_=lambda name,kind='cabin',system='canopy',parent='cabin tub',**p:Piece(name,kind,system,parent,**p)
def capsule(a,b,r0,r1,n=12,m=3):
 "limb: a tapered body with round ends"
 a=np.asarray(a,float);b=np.asarray(b,float);L=np.linalg.norm(b-a);t=np.linspace(0,math.pi/2,m+1);prof=[(r0*math.sin(x),-r0*math.cos(x)) for x in t]+[(r1*math.cos(x),L+r1*math.sin(x)) for x in t];return turned(a,b-a,prof,n)
def blob(c,R,n=20,m=10,k=2.,top=None):
 "ellipsoid, k: how square; top(t) scales x,y with height"
 T=np.linspace(-math.pi/2,math.pi/2,m+1);out=[]
 for t in T:
  s=math.cos(t)**(2/k) if math.cos(t)>1e-6 else .001;z=(1 if t>0 else -1)*abs(math.sin(t))**(2/k);g=top(z) if top else 1.;out.append([A(c[0]+R[0]*s*g*math.copysign(abs(math.cos(a))**(2/k),math.cos(a)),c[1]+R[1]*s*g*math.copysign(abs(math.sin(a))**(2/k),math.sin(a)),c[2]+R[2]*z) for a in np.linspace(0,2*math.pi,n,endpoint=False)])
 return rings(out)
def knobs(p,F,rows,u0,u1,v0,v1,seed=3,dens=1.):
 "switches, keys, dials on a small panel; F: Flat"
 g=np.random.RandomState(seed)
 for i in range(rows[0]):
  for j in range(rows[1]):
   u=u0+(u1-u0)*(i+.5)/rows[0];v=v0+(v1-v0)*(j+.5)/rows[1];w=min((u1-u0)/rows[0],(v1-v0)/rows[1])*.36;q=g.rand();o,n=on(F,u,v)
   if g.rand()>dens:continue
   if q<.36:p('cab black',.0012,plate(F,rect(u-w,v-w,u+w,v+w),-.001,.006))
   elif q<.60:p('cab metal',0,turned(o,n,[(w*.62,0),(w*.62,.004),(.0022,.005),(.0032,.018),(.0,.019)],6))
   elif q<.80:p('cab black',0,turned(o,n,[(w*.95,0),(w*.95,.009),(w*.72,.015),(0,.015)],10));p('cab white',0,plate(F,rect(u-.0012,v,u+.0012,v+w*.7),.015,.0156))
   elif q<.93:p('key glow' if g.rand()<.55 else 'key cold',0,plate(F,rect(u-w*.8,v-w*.5,u+w*.8,v+w*.5),0,.0045))
   else:p('cab metal',.001,plate(F,rect(u-w*.4,v-w,u+w*.4,v+w),0,.004))
def inner(p,look,S,u0,u1,v0,v1,d=0.,dv=.3):p.skin(look,0,wall(S,u0,u1,v0,v1,d,dv=dv,flip=True))
def build_tub():
 p=P_('cabin tub',parent='cabin frame',mass=190.,hold=2.2);inner(p,'cab',tub,0,4,1.80,3.72);inner(p,'cab',tub,-4,0,1.80,3.72);p.skin('dark',0,wall(tub,0,4,1.80,3.72,.012,dv=.5),wall(tub,-4,0,1.80,3.72,.012,dv=.5))
 sec=lambda y:(lambda r:np.concatenate([r,(r*np.array([-1,1,1]))[:0:-1]]))(tub(np.arange(5.),np.full(5,y)))
 for y,s in((1.80,1),(3.72,-1)):g=sec(y);p('cab',0,rings([g,g-A(0,s*.012,0)]))
 # sill: from the edge of the tub to the skin of the body
 for s in(-1,1):
  Y=np.linspace(1.80,3.72,8);a=tub(np.full(8,s*4.),Y);b=front(np.full(8,s*1.),Y,-.004);b[:,0]+=s*.010;w=A(0,0,-.010);p('cab black',0,rings([[a_,b_,b_+w,a_+w] for a_,b_ in zip(a,b)]));p('cab',.003,strip(tub,[(s*3.97,1.84),(s*3.97,3.66)],.045,-.004,.016,.4) if 0 else rings([[A(s*(abs(x[0])-.018),x[1],x[2]-.03),A(s*(abs(x[0])+.004),x[1],x[2]-.03),A(s*(abs(x[0])+.004),x[1],x[2]+.012),A(s*(abs(x[0])-.018),x[1],x[2]+.012)] for x in a]))
  # ribs, looms and boxes on the side walls
  for y in(1.95,2.28,2.62,2.96,3.30,3.60):p('cab',.002,strip(tub,[(s*1.05,y),(s*3.95,y)],.030,-.004,-.020) if 0 else strip(tub,[(s*2.0,y),(s*3.9,y)],.028,.004,-.018))
  for i,(u,r,b) in enumerate(((3.62,.009,'cab black'),(3.72,.007,'cab metal'),(3.80,.007,'cab black'))):p(b,0,follow(tub,[(s*u,1.86),(s*(u+.03),2.5),(s*u,3.1),(s*u,3.6)],r,-.016,5,.3,.08,2))
  # ---- console: a sloping top with panels
  w0,w1=.235,.452;top=lambda y:.115-.030*(y-2.15);R=[]
  for y in(1.98,2.40,2.90,3.02):
   lim=float(tub(np.array([3.]),np.array([y]))[0][0])-.012;i=w0+(.03 if y>2.95 else 0);R.append([A(s*i,y,top(y)-.030),A(s*(i+.012),y,top(y)),A(s*lim,y,top(y)+.030),A(s*lim,y,-.26),A(s*(i+.02),y,-.30)])
  p('cab',.005,rings(R));F=Flat((s*.340,2.50,top(2.50)+.0158),(s*1,0,s*.0*1+.14*1),(0,1,-.030));F=Flat((.340*s,2.50,top(2.5)+.0145),(1,0,s*.138),(0,1,-.030))
  sl=[(-.44,-.30),(-.285,-.12),(-.105,.02)] if s>0 else [(-.44,-.30),(-.285,-.16),(.30,.46)];sl+=[(.31,.47)] if s>0 else [(-.145,-.04)]
  for j,(a,b) in enumerate(sl):p('cab black',.002,plate(F,rect(-.088,a,.082,b,.008),.0,.006));G=Flat(F(np.array([0.]),np.array([0.]),.006)[0],F.U,F.V);knobs(p,G,((5,4),(5,6),(4,4),(6,5))[j],-.078,.072,a+.008,b-.008,7*j+3+(s>0));p('cab metal',0,*[bolt(G(np.array([x]),np.array([y]))[0],G.N,.0032) for x in(-.083,.077) for y in(a+.005,b-.005)])
 # pedals and the bar at the feet
 for s in(-1,1):p('cab metal',.003,box(A(s*.115,3.40,-.215),(.105,.018,.155),((1,0,0),(0,.94,.34),(0,-.34,.94))),box(A(s*.115,3.44,-.10),(.030,.030,.26)))
 p('cab metal',0,rod(A(-.21,3.46,.02),A(.21,3.46,.02),.014,10))
 p('cab black',.002,*[box(A(0,y,-.392),(.42,.07,.012)) for y in np.arange(2.75,3.55,.10)])
 # bulkhead behind the seat: rails, bottles, a grille
 p('cab metal',.003,*[box(A(s*.125,1.835,.06),(.040,.05,.78)) for s in(-1,1)]);p('cab black',.004,box(A(0,1.82,.30),(.18,.03,.20)));p('cab metal',0,*[capsule((s*.27,1.875,-.12),(s*.27,1.875,.18),.050,.050,12,2) for s in(-1,1)])
 # rear wall of the cabin, from the tub up to the frame of the canopy: ribs, a shelf, two cooling grilles
 sec=lambda y,g:[A(0,y,.13+(q[2]-.13)*g)+A(q[0]*g,0,0) for q in(lambda r:[*r,*[x*A(-1,1,1) for x in r[-1:0:-1]]])(bubble(np.arange(3.),np.full(3,1.80),0.))]
 g=[A(-.44,1.788,.30),A(.44,1.788,.30)]+[A(q[0],1.788,q[2]) for q in sec(1.8,.972) if q[2]>.33 and q[0]>=0][::-1]+[A(q[0],1.788,q[2]) for q in sec(1.8,.972) if q[2]>.33 and q[0]<0][::-1]
 p('cab',.003,rings([g,[q+A(0,-.016,0) for q in g]]));p('cab',.003,*[box(A(x,1.798,.60),(.022,.022,.52)) for x in(-.27,-.09,.09,.27)],box(A(0,1.800,.40),(.80,.030,.026)));p('cab black',.002,*[box(A(s*.18,1.800,.50+.022*i),(.13,.010,.009)) for s in(-1,1) for i in range(6)])
 HOOK['sill']=float(front(np.array([1.]),np.array([2.4]))[0][2])
SCREENS=[]
def display(p,look,c,w,h,yaw,tone,rim_=.022):
 "flat glass with its own map (0..1), a frame with keys round it"
 c=np.asarray(c,float);n=unit(EYE-c);n=unit(A(n[0]*yaw,n[1],n[2]));u=unit(np.cross(A(0,0,1),n));v=np.cross(n,u);F=Flat(c,u,v);SCREENS.append((c,u,v,n,w,h,tone))
 p.skin(look,0,(np.array([F(np.array([x*w/2]),np.array([y*h/2]),.0005)[0] for x,y in((-1,-1),(1,-1),(1,1),(-1,1))]),[(0,1,2,3)]))
 W,H=w/2+rim_,h/2+rim_;big=rim_>=.02;p('cab black',.003 if big else .0012,plate(F,rect(-W,-H,W,H,.010 if big else .003),-.050,.006,holes=[rect(-w/2,-h/2,w/2,h/2)]));p('cab black',0,plate(F,rect(-w/2-.002,-h/2-.002,w/2+.002,h/2+.002),-.030,-.0005))
 if rim_<.02:return F
 for i in range(5):
  t=(i-2)/2*.80
  for s in(-1,1):p('cab metal',0,plate(F,rect(t*w/2-.009,s*(h/2+.011)-.006,t*w/2+.009,s*(h/2+.011)+.006),.005,.010))
 for i in range(4):
  t=(i-1.5)/1.5*.72
  for s in(-1,1):p('cab metal',0,plate(F,rect(s*(w/2+.011)-.006,t*h/2-.008,s*(w/2+.011)+.006,t*h/2+.008),.005,.010))
 return F
def sight(y,deg):return EYE[2]-math.tan(deg*rad)*(y-EYE[1])      # height that lies deg below the horizon for the pilot
HOODY=[(2.965,18.0,1.),(3.10,16.7,1.),(3.225,15.7,.96),(3.45,15.0,.85),(3.72,14.8,.66),(4.00,14.65,.42),(4.232,14.35,.20)]     # y, degrees below the horizon, how far the sides fall
def hood_row(y,deg,k):
 "half a section of the coaming: middle, flat, shoulder, side, skirt on the sill"
 z=sight(y,deg);q=bubble(np.array([1.,2.]),np.array([y,y]));zs=z-.066*k;w=float(q[1][0]-(zs-q[1][2])/(q[0][2]-q[1][2])*(q[1][0]-q[0][0]))-.026;w=min(w,float(q[1][0])-.020)
 sill=max(float(q[1][2])-.012,.18);return [(0,z),(w*.34,z),(w*.72,z-.013*k),(w*.93,z-.036*k),(w,zs),(w+.010,min(zs-.02,sill))]
def build_hood(p):
 "the coaming: a shell with a padded lip, a seam across and two along, screws, a sight sunk into it, two guarded switches, slots that keep the glass clear"
 H=[hood_row(*h) for h in HOODY];row=lambda j,d=0.:[A(-x,HOODY[j][0],z-d) for x,z in H[j][:0:-1]]+[A(x,HOODY[j][0],z-d) for x,z in H[j]];N=len(row(0));T=[row(j) for j in range(len(H))];L=[row(j,.014) for j in range(len(H))]
 V=np.concatenate([np.array(r) for r in T+L]);m=N*len(H);F=[]
 for j in range(len(H)-1):
  for i in range(N-1):a=j*N+i;F+=[(a,a+1,a+N+1,a+N),(m+a+N,m+a+N+1,m+a+1,m+a)]
 for i in range(N-1):F+=[(i+1,i,m+i,m+i+1),((len(H)-1)*N+i,(len(H)-1)*N+i+1,m+(len(H)-1)*N+i+1,m+(len(H)-1)*N+i)]
 for j in range(len(H)-1):F+=[(j*N,(j+1)*N,m+(j+1)*N,m+j*N),((j+1)*N+N-1,j*N+N-1,m+j*N+N-1,m+(j+1)*N+N-1)]
 p('hood',.004,(V,F));HOOK['hood']=[tuple(T[0][i]) for i in(1,2,5,8,9)] if N==11 else [tuple(T[0][i]) for i in(1,3,N//2,N-4,N-2)]
 S=Loft([(HOODY[j][0],[tuple(q) for q in T[j][N//2:]]) for j in range(len(H))]);up=lambda u,y,d=0.:S(np.array([float(u)]),np.array([float(y)]),d)[0]
 if up(1.5,3.1,.01)[2]<up(1.5,3.1,0.)[2]:S=Loft([(HOODY[j][0],[tuple(q) for q in T[j][N//2:]]) for j in range(len(H))],sign=-1)
 HOOK['hood face']=S;up=lambda u,y,d=0.:S(np.array([float(u)]),np.array([float(y)]),d)[0]
 # lip: a padded roll with stitches
 lip=[q+A(0,-.004,-.007) for q in T[0]];p('cab pad',0,tube(lip,.0115,8,.018,2))
 for i in range(N-1):
  a,b=lip[i],lip[i+1];k=max(1,int(np.linalg.norm(b-a)/.022))
  for t in(np.arange(k)+.5)/k:q=a+(b-a)*t;d=unit(b-a);p.fine('cab strap',0,box(q+A(0,-.0085,.0085),(.008,.0016,.0016),(d,unit(np.cross(A(0,0,1),d)),A(0,0,1))))
 # seams: raised beads with screws
 for s in(-1,1):p('cab black',.0012,strip(S,[(s*u,3.225) for u in(0,1,2,3,4)],.020,-.002,.0045) if s>0 else flip_x(strip(S,[(u,3.225) for u in(0,1,2,3,4)],.020,-.002,.0045)))
 bead=strip(S,[(1.,3.236),(1.,3.72),(1.,4.12)],.013,-.002,.0038,.12);p('cab black',.0010,bead,flip_x(bead));B=[]
 for u in(.35,1.35,2.05,2.8,3.5):B.append((u,3.225,.0045,.0046))
 for y in(3.33,3.47,3.61,3.75,3.89,4.03):B.append((1.,y,.0038,.0034))
 for u,y,d,r in B:q=up(u,y,d);n=unit(up(u,y,.02)-up(u,y,0.));k=turned(q,n,[(r,0),(r,.0014),(r*.72,.0022),(0,.0022)],8);p('cab metal',0,k,flip_x(k))
 # a label plate and the slots along the glass
 for y0 in(3.32,3.46,3.60,3.74,3.88):
  g=plate(S,rect(2.12,y0,2.80,y0+.085,.01 if 0 else 0),-.001,.0035);p('cab black',.001,g,flip_x(g));g=plate(S,rect(2.30,y0+.012,2.62,y0+.073),.0035,.0042);p('void',0,g,flip_x(g))
 # sight: housing sunk in the middle, lens, folded bracket with its hinge, two knurled knobs. It stays under the line of sight to the foot of the glass
 a,b=3.030,3.185;za,zb=sight(a,14.7),sight(b,14.75);lo=lambda y:float(up(.3,y)[2])-.006;w=.058
 p('cab black',.003,rings([[A(-w,a,lo(a)),A(w,a,lo(a)),A(w*.90,a+.006,za),A(-w*.90,a+.006,za)],[A(-w,b,lo(b)),A(w,b,lo(b)),A(w*.90,b-.004,zb+.001),A(-w*.90,b-.004,zb+.001)]]))
 G=Flat(((0,(a+b)/2+.004,(za+zb)/2+.0012)),(1,0,0),unit(A(0,b-a,zb-za)));p('cab metal',.001,plate(G,rect(-.040,-.060,.040,.056,.008),-.001,.0022,holes=[rect(-.033,-.052,.033,.048,.007)]));p('lens',0,plate(G,rect(-.034,-.053,.034,.049,.007),-.001,.0008))
 for s in(-1,1):p('cab metal',0,turned(A(s*w*.95,a+.045,(za+lo(a))/2+.004),(s,0,0),[(.0095,0),(.0095,.012),(.0080,.014),(0,.014)],12))
 p('cab metal',0,tube([G(np.array([-.046]),np.array([-.040]),.004)[0],G(np.array([-.046]),np.array([.064]),.004)[0],G(np.array([.046]),np.array([.064]),.004)[0],G(np.array([.046]),np.array([-.040]),.004)[0]],.0028,6,.010,3))
 # guarded switches on both sides of it
 for s,u in((-1,1.55),(1,1.55),(-1,2.35),(1,2.35)):
  y=3.022;q=up(u,y);n=unit(up(u,y,.02)-q);q=q*A(s,1,1);n=n*A(s,1,1);f=unit(np.cross(n,A(1,0,0))*-1);f=f if f[1]>0 else -f;x=np.cross(f,n);M=(x,f,n)
  p('cab black',.0015,box(q+n*.002,(.050,.044,.008),M))
  if u<2:p('cab mark',.0012,box(q+n*.0135+f*.004,(.017,.030,.015),M));p('cab metal',0,rod(q+n*.012-f*.006-x*.016,q+n*.012-f*.006+x*.016,.0022,6,0))
  else:p('cab metal',0,turned(q+n*.006,unit(n-f*.35),[(.0058,0),(.0058,.005),(.0026,.007),(.0036,.022),(0,.0235)],8),*[box(q+n*.010+x*k*.014,(.004,.026,.012),M) for k in(-1,1)])
def build_panel():
 p=P_('instrument panel',mass=62.);SCREENS.clear();a=32*rad;D=.775;c=EYE+A(0,D*math.cos(a),-D*math.sin(a))
 display(p,'screen 1',c,.240,.180,1,1)
 for s in(-1,1):display(p,'screen 0' if s<0 else 'screen 2',c+A(s*.279,-.030,.0),.205,.154,.72,0 if s<0 else 2)
 # board they sit in
 F=Flat(c+A(0,.060,-.040),(1,0,0),(0,math.sin(a),math.cos(a)));p('cab',.005,plate(F,[(-.400,-.10),(-.33,-.23),(.33,-.23),(.400,-.10),(.400,.120),(-.400,.120)],-.05,.010));p('cab black',.003,box(c+A(0,.13,-.21),(.20,.20,.22)))
 G=Flat(c+A(0,.050,-.153),(1,0,0),(0,math.sin(a),math.cos(a)));G=Flat(G.o+G.N*.004,G.U,G.V);p('cab black',.002,plate(G,rect(-.30,-.052,.30,.022,.01),-.002,.006));knobs(p,Flat(G.o+G.N*.006,G.U,G.V),(20,2),-.29,.29,-.046,.016,11)
 # warning lights (two to one) and small dials between displays and hood
 b=21.6*rad;w=EYE+A(0,.655*math.cos(b),-.655*math.sin(b));display(p,'screen 3',w,.092,.046,1,3,.008)
 for s in(-1,1):
  for i in range(2):o=w+A(s*(.092+.066*i),-.002-.008*i,-.006-.010*i);n=unit(EYE-o);p('cab black',0,turned(o-n*.02,n,[(.029,0),(.029,.024),(.025,.028),(.0235,.022),(.0,.022)],18));p('dial',0,turned(o+n*.0025,n,[(.0230,0),(.0,.0004)],16));x=unit(np.cross(A(0,0,1),n));z=np.cross(n,x);t=(.9-1.1*i)*s;d=x*math.sin(t)+z*math.cos(t);e=np.cross(n,d);p('cab white',0,rings([[o+n*.0032+q for q in(d*-.004+e*.0012,d*-.004-e*.0012,d*.0185-e*.0004,d*.0185+e*.0004)],[o+n*.0040+q for q in(d*-.004+e*.0012,d*-.004-e*.0012,d*.0185-e*.0004,d*.0185+e*.0004)]]));p.fine('cab white',0,*[box(o+n*.0032+(x*math.sin(k)+z*math.cos(k))*.0200,(.0010,.0036,.0004),(np.cross(n,x*math.sin(k)+z*math.cos(k)),x*math.sin(k)+z*math.cos(k),n)) for k in np.linspace(-2.3,2.3,13)])
 build_hood(p)
def build_seat():
 p=P_('pilot seat',mass=92.);t=14*rad;up=A(0,-math.sin(t),math.cos(t));fw=A(0,math.cos(t),math.sin(t));B=A(0,2.165,-.12)
 back=lambda z,y,x:B+up*z+fw*y+A(x,0,0)
 p('cab',.006,rings([[back(z,-.075,-w),back(z,-.075,w),back(z,-.020,w+.012),back(z,-.020,-w-.012)] for z,w in((-.10,.215),(.30,.225),(.52,.205),(.62,.150),(.90,.130),(.935,.105))]))
 for z0,z1,w in((.02,.17,.150),(.185,.33,.160),(.345,.50,.155)):p('cab cloth',.016,rings([[back(z0,-.02,-w),back(z0,-.02,w),back(z0,.028,w*.94),back(z0,.028,-w*.94)],[back(z1,-.02,-w),back(z1,-.02,w),back(z1,.028,w*.94),back(z1,.028,-w*.94)]]),seg=2)
 for s in(-1,1):
  p('cab cloth',.012,rings([[back(z,-.02,s*.165),back(z,-.02,s*.222),back(z,.075,s*.214),back(z,.055,s*.170)] for z in(.02,.26,.46)]),seg=2);p('cab',.005,rings([[back(z,-.05,s*.226),back(z,-.05,s*.246),back(z,.10-.05*(z>.2),s*.246),back(z,.10-.05*(z>.2),s*.226)] for z in(-.06,.14,.42)]))
 p('cab',.006,rings([[A(-.225,y,z-.075),A(.225,y,z-.075),A(.235,y,z),A(-.235,y,z)] for y,z in((2.10,-.145),(2.38,-.145),(2.63,-.105))]));p('cab cloth',.020,rings([[A(-.205,y,z-.03),A(.205,y,z-.03),A(.190,y,z+.030),A(-.190,y,z+.030)] for y,z in((2.13,-.135),(2.38,-.142),(2.61,-.100),(2.66,-.116))]),seg=2)
 # head rest, well behind the head
 p('cab pad',.010,rings([[back(z,-.035,-w),back(z,-.035,w),back(z,.075,w*.9),back(z,.075,-w*.9)] for z,w in((.665,.100),(.70,.125),(.86,.125),(.90,.095))]),seg=2)
 p('cab metal',0,*[rod(back(.56,-.06,s*.10),back(.92,-.06,s*.10),.012,8) for s in(-1,1)]);p('cab mark',0,tube([A(-.055,2.665,-.085),A(-.050,2.685,-.040),A(.050,2.685,-.040),A(.055,2.665,-.085)],.009,8,.03,3))
 p('cab metal',.003,*[box(A(s*.235,2.34,-.19),(.03,.42,.05)) for s in(-1,1)],box(A(0,2.34,-.275),(.38,.30,.24)))
 for s in(-1,1):p('cab strap',.001,rings([[back(z,y-.002,s*x-.024),back(z,y-.002,s*x+.024),back(z,y+.002,s*x+.024),back(z,y+.002,s*x-.024)] for z,y,x in((.60,-.018,.075),(.56,.018,.078),(.50,.034,.080),(.44,.036,.082))]))
def build_hands():
 "stick on the right console, lever on the left, each on its hinge"
 p=P_('stick',mass=2.6,joint='stick');o=A(.330,2.775,.100);HOOK['stick']=tuple(o);p('cab black',0,turned(o,(0,0,1),[(.040,-.012),(.040,.010),(.030,.022),(.016,.030),(.013,.060),(.017,.075)],14))
 up=unit(A(-.06,-.10,1));f=unit(A(0,1,.10));x=np.cross(f,up);R=[]
 for z,a,b,k in((.070,.015,.017,0),(.090,.021,.023,.002),(.115,.019,.024,-.002),(.140,.020,.022,.000),(.165,.022,.026,.006),(.185,.018,.023,.012),(.194,.010,.014,.014)):R.append([o+up*z+x*a*math.cos(t)+f*(k+b*math.sin(t)) for t in np.linspace(0,2*math.pi,12,endpoint=False)])
 p('cab black',0,rings(R));p('cab mark',0,rod(o+up*.172+f*.030,o+up*.160+f*.044,.007,6));p('cab metal',0,turned(o+up*.192-x*.004+f*.010,up,[(.006,0),(.004,.010),(.0065,.014),(0,.016)],8));p('cab mark',0,turned(o+up*.186-x*.016+f*.004,unit(up-x),[(.005,0),(.005,.007),(0,.008)],8))
 p=P_('lever',mass=2.4,joint='lever');o=A(-.330,2.640,.090);HOOK['lever']=tuple(o);up=unit(A(.04,.22,1))
 p('cab metal',.002,box(o+up*.045,(.014,.030,.11),((1,0,0),np.cross(up,A(1,0,0)),up)));p('cab black',.007,box(o+up*.115,(.090,.046,.050),((1,0,0),np.cross(up,A(1,0,0)),up)),seg=2);p('cab mark',.001,box(o+up*.132+A(.020,-.024,0),(.016,.006,.010)),box(o+up*.112+A(.040,-.018,0),(.012,.010,.014)));p('cab metal',0,turned(o+up*.108+A(.046,.006,0),(1,0,0),[(.008,0),(.008,.006),(0,.007)],8))
ARCH=[(-2,2.87),(-1,2.67),(0,2.64),(1,2.67),(2,2.87)]                # from the seat only its two posts show, at the borders of the picture
def build_canopy():
 p=P_('canopy frame','frame',parent='cabin frame',mass=74.,hold=1.6);S=bubble
 p('paint dark',.004,*[strip(S,[a,b],.032,-.003,.013) for a,b in zip(ARCH,ARCH[1:])]);p('cab black',.002,*[strip(S,[a,b],.022,-.010,-.003) for a,b in zip(ARCH,ARCH[1:])]);rear_=[(-2,1.80),(-1,1.77),(0,1.765),(1,1.77),(2,1.80)];p('paint',.006,*[strip(S,[a,b],.095,-.034,.024) for a,b in zip(rear_,rear_[1:])]);p('edge',.004,*[strip(S,[(a[0],a[1]+.052),(b[0],b[1]+.052)],.020,-.02,.029) for a,b in zip(rear_,rear_[1:])])
 for s in(-1,1):
  p('paint dark',.005,strip(S,[(s*1.955,4.22),(s*1.955,3.45),(s*1.955,2.55),(s*1.955,1.75)],.058,-.022,.014,.22));p('gun',.003,*[strip(S,[(s*1.90,y),(s*1.90,y-.09)],.040,.010,.024) for y in(3.62,2.72,2.28)])
  p('cab black',.002,strip(S,[(s*1.94,4.10),(s*1.94,3.45),(s*1.94,2.55),(s*1.94,1.80)],.060,-.034,-.022,.22))
 p('paint dark',.005,strip(S,[(-1.0,2.55),(-1.0,2.56)],.01,-.001,.0) if 0 else strip(S,[(0,2.64),(0,1.77)],.050,-.020,.014,.3));p('paint dark',.004,strip(S,[(-2,4.24),(-1,4.255),(0,4.26),(1,4.255),(2,4.24)],.055,-.016,.012,.3))
 g=lambda n,u0,u1,L0,L1,d=0.:P_(n,'glass',parent='canopy frame').skin('glass',0,(lambda V2F:(S(V2F[0][:,0],V2F[0][:,1],d),V2F[1]))(sheet(S,[(u0,L0(u0))]+[(u,L0(u)) for u in range(math.ceil(u0+1e-6),math.floor(u1-1e-6)+1)]+[(u1,L0(u1)),(u1,L1(u1))]+[(u,L1(u)) for u in range(math.floor(u1-1e-6),math.ceil(u0+1e-6)-1,-1)]+[(u0,L1(u0))],None,.12)))
 a=lambda u:float(np.interp(abs(u),[0,1,2],[v for _,v in ARCH[2:]]));r=lambda u:float(np.interp(abs(u),[0,1,2],[1.80,1.80,1.83]))
 for n,u0,u1,L0,L1 in(('windscreen',-1.94,1.94,a,lambda u:4.245),('left canopy glass',-1.94,-.03,r,a),('right canopy glass',.03,1.94,r,a)):g(n,u0,u1,L0,L1)
def build_pilot():
 H=EYE+A(0,-.082,.012);C=A(0,2.318,0)                        # middle of the head, axis of the neck
 p=P_('pilot helmet',parent='pilot',mass=4.,hold=2.,pilot=1)
 # shell from its lower edge to the crown: height, half width, half length, shift
 PR=[(-.128,.090,.104,.004),(-.119,.103,.120,.003),(-.080,.119,.139,.0),(-.025,.128,.151,-.006),(.035,.127,.151,-.010),(.082,.111,.133,-.014),(.115,.082,.099,-.018),(.134,.043,.052,-.020),(.139,.004,.005,-.020)]
 c2=Curve([(z,x) for z,x,_,_ in PR]);c3=Curve([(z,y) for z,_,y,_ in PR]);c4=Curve([(z,d) for z,_,_,d in PR]);val=lambda c,z:float(c(np.array([z]))[0])
 def at(a,z,d=0.):
  t=a*rad;e=2/2.25;return H+A((val(c2,z)+d)*math.copysign(abs(math.sin(t))**e,math.sin(t)),val(c4,z)+(val(c3,z)+d)*math.copysign(abs(math.cos(t))**e,math.cos(t)),z)
 Z=np.concatenate([[z for z,*_ in PR[:2]],np.linspace(-.080,.115,8),[z for z,*_ in PR[-2:]]]);p('helmet',0,rings([[at(a,z) for a in np.linspace(0,360,28,endpoint=False)][::-1] for z in Z]))
 def patch(look,A0,Zs,d0,d1):
  g=[[at(a,z,d) for a in A0] for d in(d0,d1) for z in Zs];n=len(A0);m=len(Zs);V=np.array([q for r in g for q in r]);F=[];k=n*m
  for j in range(m-1):
   for i in range(n-1):q=j*n+i;F+=[(q,q+1,q+n+1,q+n),(k+q+n,k+q+n+1,k+q+1,k+q)]
  for i in range(n-1):F+=[(i+1,i,k+i,k+i+1),((m-1)*n+i,(m-1)*n+i+1,k+(m-1)*n+i+1,k+(m-1)*n+i)]
  for j in range(m-1):F+=[(j*n,(j+1)*n,k+(j+1)*n,k+j*n),((j+1)*n+n-1,j*n+n-1,k+j*n+n-1,k+(j+1)*n+n-1)]
  p(look,.002 if look!='visor' else 0,(V,F))
 patch('visor',np.linspace(-74,74,17),np.linspace(-.046,.050,6),-.010,.0065);patch('suit dark',np.linspace(-82,82,17),[.046,.062,.074],-.006,.0115);patch('suit dark',[-83,-78,-73],np.linspace(-.05,.05,4),-.006,.010);patch('suit dark',[73,78,83],np.linspace(-.05,.05,4),-.006,.010);patch('cab mark',[-6,0,6],np.linspace(.076,.128,5),-.004,.0022)
 for s in(-1,1):p('suit dark',.004,turned(H+A(s*.112,-.022,-.034),(s,0,0),[(.044,0),(.046,.016),(.036,.028),(.0,.030)],16))
 patch('suit dark',np.linspace(-180,180,33)[:-1].tolist()+[180],[-.128,-.114],-.004,.0045)                      # rim of the shell
 p('suit dark',0,capsule(H+A(0,.090,-.078),H+A(0,.146,-.096),.050,.040,12,3));p('cab metal',0,turned(H+A(0,.180,-.108),(0,.8,-.4),[(.024,0),(.024,.018),(.016,.024),(0,.024)],10));p('cab black',0,tube([H+A(0,.183,-.120),H+A(.03,.196,-.205),H+A(.10,.130,-.300),H+A(.145,.030,-.390)],.016,8,.08,4))
 p=P_('pilot',parent='pilot seat',mass=88.,hold=2.,pilot=1);c=lambda z,y:A(0,2.255+.02*(z+.2)+y-.06*max(0.,z-.30),z+.08)
 R=[]
 for z,x,y,o in((-.175,.165,.120,.03),(-.08,.160,.118,.028),(.06,.155,.112,.026),(.18,.175,.118,.026),(.29,.190,.112,.03),(.345,.172,.092,.035),(.385,.100,.068,.045)):R.append([c(z,o)+A(x*math.copysign(abs(math.cos(a))**.8,math.cos(a)),y*math.copysign(abs(math.sin(a))**.85,math.sin(a)),0) for a in np.linspace(0,2*math.pi,20,endpoint=False)])
 p('suit',0,rings(R));p('suit dark',.012,rings([[c(z,o)+A(-x,.088,0),c(z,o)+A(x,.088,0),c(z,o)+A(x*.92,.128,0),c(z,o)+A(-x*.92,.128,0)] for z,x,o in((.02,.105,.02),(.13,.120,.02),(.24,.118,.022),(.30,.080,.022))]),seg=2)
 # collar: base on the shoulders, bearing ring, neck. The shell of the helmet sits on the ring
 z0=c(.36,0)[2];zr=H[2]-.128;p('suit dark',0,turned(A(C[0],C[1],z0-.02),(0,0,1),[(.118,0),(.122,.018),(.108,zr-z0-.012),(.0,zr-z0-.012)],22));p('cab metal',0,turned(A(C[0],C[1],zr-.034),(0,0,1),[(.100,0),(.114,.002),(.1165,.010),(.1165,.022),(.112,.029),(.098,.031),(.0,.031)],28));p('suit',0,rod(A(C[0],C[1],z0),A(C[0],C[1],H[2]-.06),.066,14,0))
 for k in range(3):a=(k*120+90)*rad;p('cab mark',.001,box(A(C[0]+.118*math.cos(a),C[1]+.118*math.sin(a),zr-.018),(.020,.010,.016),((-math.sin(a),math.cos(a),0),(math.cos(a),math.sin(a),0),(0,0,1))))
 p('cab metal',.002,box(c(.115,.155),(.062,.012,.050)))
 for s in(-1,1):
  hand=A(.330,2.772,.215) if s>0 else A(-.330,2.660,.212);sh=c(.310,.020)+A(s*.185,0,0);el=A(s*.335,2.395,.130) if s>0 else A(s*.335,2.320,.130)
  p('suit',0,capsule(sh,el,.064,.050,12,3),capsule(el,hand+A(0,-.075,-.012),.050,.036,12,3));p('suit dark',.004,turned(hand+A(0,-.090,-.014),unit(hand-el),[(.040,0),(.043,.020),(.040,.040)],12));p('glove',.010,box(hand+A(0,-.030,.0),(.076,.092,.060)),box(hand+A(-s*.030,.012,.006),(.028,.072,.030)),box(hand+A(s*.006,.024,-.016),(.066,.040,.044)),seg=2)
  hip,kn,ft=A(s*.095,2.33,-.045),A(s*.155,2.80,.045),A(s*.120,3.29,-.235);p('suit',0,capsule(hip,kn,.090,.066,14,3),capsule(kn,ft,.063,.045,12,3));p('suit dark',.004,turned(kn+unit(kn-hip)*-.045,unit(kn-hip),[(.072,0),(.075,.03),(.070,.075)],12));p('glove',.012,box(ft+A(0,.035,-.028),(.092,.225,.085),((1,0,0),(0,.93,.36),(0,-.36,.93))),seg=2)
  L=[c(.345,.0)+A(s*.088,-.09,.014),c(.372,.055)+A(s*.086,.0,.012),c(.30,.145)+A(s*.080,0,0),c(.20,.158)+A(s*.066,0,0),c(.125,.160)+A(s*.030,0,0)];p('cab strap',.001,rings([[q-A(.022,0,0),q+A(.022,0,0),q+A(.022,.004,.004),q+A(-.022,.004,.004)] for q in L]))
  L=[c(-.13,.06)+A(s*.185,0,0),c(-.05,.145)+A(s*.145,0,0),c(.05,.163)+A(s*.075,0,0),c(.095,.165)+A(s*.030,0,0)];p('cab strap',.001,rings([[q-A(0,0,.022),q+A(0,0,.022),q+A(0,.004,.022),q+A(0,.004,-.022)] for q in L]))
def build():
 n0=len(LIB);build_tub();build_panel();build_seat();build_hands();build_canopy();build_pilot();return LIB[n0:]
VIEWS=dict(seat=((0,2.40,.68),0.,74),over=((-1.4,.9,2.1),(0,2.75,.25),34),cside=((2.6,3.2,1.3),(0,2.6,.3),34),cfront=((1.5,5.6,1.6),(0,2.6,.35),24))

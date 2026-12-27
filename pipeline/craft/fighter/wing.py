# One wing without its engine. Local axes: x along the span from the hinge, y nose, z away from the other wing of the pair. k: 0 upper, 1 lower (built upside down).
# u on its surface: 0 trailing edge outer side, 1 rear break, 2 front break, 3 leading edge, 4 5 6 the same on the side of the other wing.
from shape import *
from engine import RING1,RING2,gill,pol,round_box,slab,cyl
class Swap:
 "a surface with its two directions changed over"
 flat=False
 def __init__(s,S):s.S=S
 def __call__(s,u,v,d=0.):return s.S(v,u,d)
def pt(S,u,s,d=0.):return S(np.array([float(u)]),np.array([float(s)]),d)[0]
def beam(x0,x1,y,z0,z1,h0,h1,w,holes,t=.026,fl=.022):
 "forged beam along x: web across the nose direction, flanges, round holes with rims"
 F=Flat((0,y+t/2,0),(1,0,0),(0,0,1));top=lambda x:(z0+(z1-z0)*(x-x0)/(x1-x0))+(h0+(h1-h0)*(x-x0)/(x1-x0))/2;bot=lambda x:(z0+(z1-z0)*(x-x0)/(x1-x0))-(h0+(h1-h0)*(x-x0)/(x1-x0))/2;L=x1-x0;H=[];R=[]
 for i in range(holes):
  x=x0+L*(i+.5)/holes;r=min(.36*(top(x)-bot(x)-2*fl),.38*L/holes);c=(x,(top(x)+bot(x))/2);H.append(ngon(c,r,14));R.append(turned((c[0],y-t/2-.006,c[1]),(0,1,0),[(r,0),(r+.013,0),(r+.013,t+.012),(r,t+.012)],14,closed=True))
 web=plate(F,[(x0,bot(x0)),(x1,bot(x1)),(x1,top(x1)),(x0,top(x0))],0,t,holes=H)
 f=[rings([[A(x,y-w/2,q(x)-fl*s),A(x,y+w/2,q(x)-fl*s),A(x,y+w/2,q(x)),A(x,y-w/2,q(x))] for x in(x0,x1)]) for q,s in((top,1),(bot,-1))]
 st=[box((x0+L*i/holes,y,(top(x0+L*i/holes)+bot(x0+L*i/holes))/2),(.016,w*.62,(top(x0+L*i/holes)-bot(x0+L*i/holes))-.03)) for i in range(1,holes)]
 return web,join(*f,*st),(join(*R) if R else None)
def aileron(S,s0,s1,uh=.90,n=9,w=.012):
 "moving part of the trailing edge, closed, and the ends of its hinge. w: how much its inner end draws back behind the hinge"
 R=[]
 for i,s in enumerate(np.linspace(s0,s1,n)):
  a,b,c,d,e,f=[pt(S,u,s+(w if i==0 and u in(.45,0,6,5.55) else 0.)) for u in(uh,.45,0,6,5.55,6-uh)];m=(a+f)/2;y=unit(a-c);R.append([a,b,c,d,e,f,m+y*.022])
 return rings(R),R[0][6]-A(0,.02,0),R[-1][6]-A(0,.02,0),R
def sweep(R,t,h0,ax,lim=35):
 "where the front of a flap comes on its way: its section at t (0..1 along the hinge), turned from -lim to lim"
 i=min(int(t*(len(R)-1)),len(R)-2);w=t*(len(R)-1)-i;q=[a*(1-w)+b*w for a,b in zip(R[i],R[i+1])];L=[(q[1]*.5+q[0]*.5,q[0]),(q[0],q[6]),(q[6],q[5]),(q[5],q[4]*.5+q[5]*.5)]
 P=np.concatenate([a+(b-a)*np.linspace(0,1,13)[:,None] for a,b in L])-h0;o=[]
 for g in np.linspace(-lim,lim,29)*rad:o.append(P*math.cos(g)+np.cross(ax,P)*math.sin(g)+np.outer(P@ax,ax)*(1-math.cos(g))+h0)
 return np.concatenate(o)
def quad(p,p0,n,w=.052):
 "block of small thrusters: p(look,...) at p0, n the way it stands off. Returns mouths and ways"
 n=unit(n);u=unit(np.cross(n,A(0,1,0)));y=np.cross(u,n);p('gun',.006,rings([[p0-n*.02+u*a*w+y*b*w*1.5 for a,b in((-1,-1),(1,-1),(1,1),(-1,1))],[p0+n*.030+u*a*w*.78+y*b*w*1.2 for a,b in((-1,-1),(1,-1),(1,1),(-1,1))]]));out=[]
 for d,q in((n,p0+n*.028),(-y,p0+n*.004-y*w*1.36),(y,p0+n*.004+y*w*1.36)):
  p('steel',0,turned(q,d,[(.0155,-.008),(.0245,.026),(.0205,.026),(.0125,.004)],12,closed=True));p('dark',0,turned(q,d,[(.0,.004),(.0135,.004),(.0135,.006),(.0,.006)],10));out.append((q+d*.026,d))
 return out
def build(k):
 n0=len(LIB);W=(UP,LO)[k];S=(upper,lower)[k];e=(EU,EL)[k];Y=(YU,YL)[k];tip=S.hi;R=.470;si=e[0]-.478;so=e[0]+.478;Z=Swap(S);sg=1 if k==0 else -1
 P=lambda name,kind,parent='wing spar',system='steer',**p:Piece('{w} '+name,kind,system,('{w} '+parent) if parent else '',joint='{w} wing',**p)
 up,dn=('upper','under') if k==0 else('under','upper')         # which side is z plus in the craft
 hy=((.22,-1.20),(.16,-1.36))[k];r1=tuple(Y+y for y in RING1);r2=tuple(Y+y for y in RING2)
 # ---- the spar: what carries everything else and stays when plates and engine are gone
 # the spar tears off a hand's breadth outside the hinge: the root stays, and on it the stub, which shows only then
 root=P('wing root','frame',None,mass=(44.,52.)[k],hold=4);root.p['parent']='{w} wing hinge';XT=(.27,.33)[k]
 p=P('wing spar','vane',None,mass=(96.,112.)[k],hold=3);p.p.update(parent='{w} wing root',tear='{w} wing root');p.cut=((XT,0,0),(1,0,0));st=Piece('{w} wing spar stub');st.p=dict(of='{w} wing root',over='{w} wing spar',mode=5)
 h=2*float(Curve([(q[0],q[3]) for q in W['edge']])(np.array([.6]))[0])
 for y in hy:
  wb,b,rim=beam(.055,si+.01,y,0,e[1]*.6,h*.98,h*.80,.150,(1,4)[k]);p('steel',0,wb);p('steel',.005,b);p('worn',.002,rim)
  t=(XT+.02-.055)/(si+.01-.055);wb,b,rim=beam(.055,XT+.02,y,0,e[1]*.6*t,h*.98,h*(.98-.18*t),.150,1);st('steel',0,wb);st('steel',.005,b);st('worn',.002,rim)
  root('gun',.006,turned((0,y+.12,0),(0,-1,0),[(.040,0),(.078,0),(.082,.01),(.082,.23),(.078,.24),(.040,.24)],18,closed=True),box((.055,y,0),(.10,.20,h*.95)))
 # rails along both sides of the engine, and the two rings it hangs in
 for x,s,y0,y1 in((si,-1,max(r1[0],hy[0])+.10,min(hy[1],r2[1])-.12),(so,1,W and r1[0]+.05,r2[1]-.55)):
  p('steel',.007,box((x,(y0+y1)/2,e[1]),(.052,y0-y1,.170)));p('gun',.004,*[box((x+s*.028,y,e[1]),(.030,.050,.205)) for y in np.arange(y1+.12,y0-.06,.21)])
 for i,(a,b) in enumerate((r1,r2)):
  p('steel',0,lathe([(R,a),(.515,a),(.522,a-.008),(.522,a-.034),(.507,a-.044),(.507,b+.044),(.522,b+.034),(.522,b+.008),(.515,b),(R,b)],e,40));c=(a+b)/2
  for q in(90,270):
   for s in(-1,1):p('gun',.005,moved(box((0,0,0),(.030,abs(a-b)*.86,.078)),np.array(shiftM(e[0]+.532*math.cos((q+s*3.0)*rad),c,e[1]+.532*math.sin((q+s*3.0)*rad))@turnY(q-90))))
   for y in(c-.035,c+.035):p('worn',.0015,rod(A(e[0]+.543*math.cos((q-6)*rad),y,e[1]+.543*math.sin((q-6)*rad)),A(e[0]+.543*math.cos((q+6)*rad),y,e[1]+.543*math.sin((q+6)*rad)),.0105,6,.002))
  p.fine('worn',0,*[bolt(A(e[0]+.508*math.cos(q*rad),c,e[1]+.508*math.sin(q*rad)),A(math.cos(q*rad),0,math.sin(q*rad)),.0095) for q in range(8,360,15) if abs((q%180)-90)>9])
 # blade: two spars, ribs, a wall in the middle, looms
 T=np.linspace(so+.02,tip-.55,9);d=-.026
 for ut,ub in((1.04,4.96),(1.94,4.06)):
  A_=[];
  for s in T:a,b=pt(S,ut,s,d),pt(S,ub,s,d);y=A(0,.009,0);A_.append([a-y,a+y,b+y,b-y])
  p('rib',.0,rings(A_))
  for i in range(len(T)-1):
   s=(T[i]+T[i+1])/2;a,b=pt(S,ut,s,d),pt(S,ub,s,d);m=(a+b)/2;r=.30*np.linalg.norm(a-b)
   if r>.016:p('gun',0,turned(m-A(0,.0115,0),(0,1,0),[(r*.72,0),(r,0),(r,.023),(r*.72,.023)],10,closed=True))
 for s in np.linspace(so+.05,tip-.60,8 if k==0 else 7):
  q=[pt(S,u,s,d) for u in(1.06,1.35,1.65,1.92,4.08,4.35,4.65,4.94)];x=A(.007,0,0);p('rib',0,rings([[q[i]-x,q[i]+x,q[7-i]+x,q[7-i]-x] for i in range(4)]))
 M=[];
 for s in T:
  f,r=(pt(S,2,s)+pt(S,4,s))/2,(pt(S,1,s)+pt(S,5,s))/2;z=A(0,0,.007);M.append([f+z,(f+r)/2+z,r+z,r-z,(f+r)/2-z,f-z])
 p('dark',0,rings(M))
 for u,r_,b in((1.80,.011,'rubber'),(1.70,.008,'brass'),(1.18,.012,'steel'),(4.22,.011,'rubber'),(4.80,.009,'steel')):p(b,0,tube([pt(S,u+.03*math.sin(s*9),s,-.038) for s in np.linspace(so+.04,tip-.75,12)],r_,5,.2,1))
 p('gun',.004,*[box((pt(S,u,s,-.045)),(.13,.16,.030)) for u,s in((1.45,so+.42),(1.62,so+.86),(4.5,so+.55),(4.35,so+1.05))]);p('prime',.004,*[box(pt(S,u,s,-.045),(.10,.24,.028)) for u,s in((1.5,so+.20),(4.6,so+.25))])
 # root rib and the closed piece of trailing edge beside it
 rib=lambda s:[pt(S,u,s,-.012) for u in(.02,1,2,2.92,4,5,5.98)];p('steel',.005,rings([rib(so-.012),rib(so+.040)]))
 rr=lambda s,w=0.:[pt(S,u,s-(w if u<.9 or u>5.1 else 0.),x) for u,x in((1.0,-.010),(.5,0),(0,0),(6,0),(5.5,0),(5.0,-.010))];p('gun',.004,rings([rr(so+.044),rr(so+(.100,.112)[k],.008)]))
 # ---- inner arm: covers over the machinery between the beams, a nose in front of them
 zc=h*.44;y0,y1=hy[1]+.105,hy[0]-.105;s0,s1=.155,si-.036;tops=(Flat((0,0,zc),(1,0,0),(0,1,0)),Flat((0,0,-zc),(-1,0,0),(0,1,0)))
 mid=lambda s:[A(s,y1+.02,.012),A(s,y0-.02,.012),A(s,y0-.02,-.012),A(s,y1+.02,-.012)];p('dark',0,*[box(((s0+s1)/2,y,0),(s1-s0-.03,.012,zc*1.9)) for y in(y0+.012,y1-.012)]);p('dark',0,rings([mid(s0+.02),mid(s1)]))
 p('rib',0,box((s0+.022,(y0+y1)/2,0),(.014,y1-y0-.02,zc*1.95)))                 # shuts the arm at its root
 for x in np.linspace(s0+.14,s1-.06,2 if k==0 else 4):p('rib',0,box((x,(y0+y1)/2,0),(.014,y1-y0-.02,zc*1.55)))
 for y in np.linspace(y0+.25,y1-.25,3):p('rib',0,box(((s0+s1)/2,y,0),(s1-s0,.014,zc*1.45)))
 for i,(y,r_,b) in enumerate(((y0+.12,.016,'rubber'),(y0+.42,.012,'steel'),(y0+.50,.012,'brass'),(y1-.16,.018,'steel'),(y1-.42,.010,'rubber'))):
  for z in(-1,1):p(b,0,tube([A(s0,y,z*zc*.52),A((s0+s1)/2,y+.03*(-1)**i,z*zc*.52),A(s1+.02,y,z*zc*.52)],r_,5,.1,2))
 for side_,F,f in((up,tops[0],1),(dn,tops[1],-1)):
  xs=lambda a,b:(min(a*f,b*f),max(a*f,b*f));seen=side_=='upper';a,b=xs(s0,s1);q=P('inner wing plate '+side_,'plate',system='lift')
  if k==0:
   c=.05;q.skin('paint',.005,leaf(F,rect(a,y0,b,y1,(c,c),(c,c),(c,c),(c,c)),.0,.026,.0));V_=(y0+y1)/2
   for i in range(4):g=gill(F,a+.05,b-.05,y1-.22-.16*i,y1-.35-.16*i,.026);q('gun',.003,g[0]);q('ember',0,g[1])
   q('steel',.003,strip(F,[(a+.04,y0+.10),(b-.04,y0+.10)],.040,-.002,.012),strip(F,[(a+.04,y0+.26),(b-.04,y0+.26)],.040,-.002,.012));q.fine('worn',0,bolts(F,[(x,y) for x in(a+.03,b-.03) for y in np.linspace(y0+.09,y1-.09,9)],.0085,0.))
  else:
   w=(b-a);H=rect(a+w*.20,y0+.24,b-w*.20,y1-.20,.06);q.skin('paint',.006,leaf(F,rect(a,y0,b,y1,.07),.0,.028,.0,holes=[H]));q('paint dark',.004,plate(F,rect(a+.05,y0+.05,b-.05,y0+.17,.03),-.003,.012),plate(F,rect(a+.05,y1-.15,b-.05,y1-.05,.03),-.003,.012))
   q.fine('worn',0,bolts(F,[(x,y) for x in(a+.035,b-.035) for y in np.linspace(y0+.22,y1-.22,7)],.009,0.),bolts(F,[(x,y) for x in np.linspace(a+.10,b-.10,7) for y in(y0+.11,y1-.10)],.0085,.012))
   q=P(('radiator ' if seen else 'lift plate ')+side_,'plate',system='cool' if seen else 'lift');I=shy(F,H,.007)
   if seen:
    q('dark',0,plate(F,I,-.056,-.048));q('ember',0,*[strip(F,[(a+w*.21,y),(b-w*.21,y)],.007,-.050,-.008) for y in np.linspace(y0+.27,y1-.23,26)]);q('steel',.003,*[strip(F,[(x,y0+.245),(x,y1-.205)],.018,-.012,.010) for x in np.linspace(a+w*.21,b-w*.21,5)],*[strip(F,[(a+w*.205,y),(b-w*.205,y)],.022,-.012,.008) for y in(y0+.25,y1-.21)])
   else:
    q('gun',.003,plate(F,I,-.050,-.012));q('lift',0,*[plate(F,rect(x-.055,y-.055,x+.055,y+.055,.02),-.014,-.007) for x in np.linspace(a+w*.20+.09,b-w*.20-.09,4) for y in np.linspace(y0+.34,y1-.30,6)])
 yn=y1+.23;un=lambda s:1+(yn-pt(S,1,s)[1])/(pt(S,2,s)[1]-pt(S,1,s)[1]);q=P('inner leading edge','plate');v0,v1=s0+.02,s1
 q.skin('edge',.005,leaf(S,[(un(v0),v0),(6-un(v0),v0),(6-un(v1),v1),(un(v1),v1)],.002,.026,.0,dv=.30))
 sec=lambda s:[pt(S,u,s,-.008) for u in((un(v0)+.02,2,2.92,4,5.98-un(v0)) if un(v0)<1.97 else (un(v0)+.02,2.92,5.98-un(v0)))];p('rib',0,rings([sec(v0+.012),sec(v0+.026)]))
 for f in(lambda u:u,lambda u:6-u):q('paint dark',.003,plate(S,[(f(un(v0)+.06),v0+.03),(f(2.02),v0+.03),(f(2.02),v1-.03),(f(un(v1)+.06),v1-.03)],-.002,.010))
 # lines from the body to the engine, over the rear beam and in the open bay behind it
 yb=hy[1]-.115;zt=h*.40
 for i,(dy,z,r_,b) in enumerate(((0,.35,.016,'steel'),(-.045,.05,.020,'rubber'),(-.03,-.40,.013,'brass'),(-.085,-.22,.013,'steel'))):
  p(b,0,tube([A(.03,yb+dy,z*h*.55),A(.16,yb+dy-.02,z*h*.7),A(si*.55,yb+dy-.015,z*h*.8),A(si-.10,yb+dy-.02,z*h*.8),A(si-.02,yb+dy-.10,z*h*.6),A(si+.01,yb+dy-.30,z*h*.5)],r_,6,.05,2))
 # ---- skins of the blade
 a0,a1,a2=((so+.045,2.36,3.22),(so+.045,2.92,3.46))[k];st=((.07,.12),(.05,.10))[k];fe=(3.205,3.475)[k]                          # fe: where the outer flap ends
 for side_,f in((up,lambda u:u),(dn,lambda u:6-u)):
  for nm,s0,s1,look in(('inner',a0,a1,'paint'),('outer',a1,a2,'paint')):
   q=P('wing skin %s %s'%(nm,side_),'plate');sl=0 if nm=='inner' else st[0];e2,e1=(s1+st[0],s1-st[0]) if nm=='inner' else (fe+.054,fe+.014);q.skin(look,.004,leaf(S,[(f(1),s0-sl),(f(2),s0+sl),(f(2),e2),(f(1),e1)],0.,.022,(.016),dv=.24))
   if nm=='inner':
    c=(s0+s1)/2;q('paint dark',.004,plate(S,[(f(1.12),s0+.03),(f(1.88),s0+.03),(f(1.88),c+.10),(f(1.62),s1-.13),(f(1.12),s1-.20)],-.003,.012,dv=.25))
    for i in range(2 if k else 3):
     v=1.74-.20*i;g=gill(Z,s0+.10,s0+(.40,.34)[k],f(v),f(v-.155),.024);q('gun',.003,g[0]);q('ember',0,g[1])
    q.fine('worn',0,bolts(S,[(f(u),s) for u in(1.17,1.83) for s in np.linspace(s0+.07,c,5)],.008,.012),bolts(S,[(f(u),s) for u in(1.05,1.95) for s in np.linspace(s0+.05,s1-.05,8)],.007,0.))
   else:
    c=(s0+s1)/2;q('paint dark',.003,plate(S,[(f(1.30),c-.16),(f(1.72),c-.12),(f(1.72),c+.14),(f(1.30),c+.10)],-.003,.009));q.fine('worn',0,bolts(S,[(f(u),s) for u in(1.06,1.94) for s in np.linspace(s0+.10,s1-.10,7)],.007,0.))
 for nm,s0,s1 in(('inner',so+.040,(a1+a2)/2-.25),('outer',(a1+a2)/2-.25,fe+.054)):
  q=P('leading edge '+nm,'plate');q.skin('edge',.004,leaf(S,[(2,s0),(4,s0),(4,s1),(2,s1)],.005,.026,.014,dv=.20));q.fine('worn',0,bolts(S,[(u,s) for u in(2.10,3.90) for s in np.linspace(s0+.06,s1-.06,8)],.007,.005))
 J=[]
 # ---- flaps: two, each short enough for a straight hinge
 fs=((so+.134,2.42),(2.438,fe)) if k==0 else((so+.130,2.90),(2.918,fe))
 for nm,(s0,s1) in zip(('inner','outer'),fs):
  b,h0,h1,R_=aileron(S,s0,s1,w=.012 if nm=='inner' else .018);ax=unit(h1-h0);q=P(nm+' flap','flap',out=(0,0,sg));q.joint=q.p['joint']='{w} %s flap'%nm;q('paint',.004,b);q('mark',.002,plate(S,[(.62,s1-.16),(.76,s1-.16),(.76,s1-.04),(.62,s1-.04)],-.002,.002))
  q('steel',.003,*[strip(S,[(.10,s),(.79,s)],.026,-.004,.010) for s in(s0+.10,s1-.10)],*[strip(S,[(5.90,s),(5.21,s)],.026,-.004,.010) for s in(s0+.10,s1-.10)]);J.append(('{w} %s flap'%nm,h0,h1))
  for f in(lambda u:u,lambda u:6-u):
   q('edge',.0015,plate(S,[(f(.012),s0+.035),(f(.090),s0+.035),(f(.090),s1-.012),(f(.012),s1-.012)],-.003,.0035,dv=.10))
   q.fine('worn',0,bolts(S,[(f(.835),s) for s in np.arange(s0+.05,s1-.03,.085)]+[(f(.125),s) for s in np.arange(s0+.06,s1-.03,.085)]+[(f(u),s) for s in(s0+.036,s1-.030) for u in(.28,.45,.62)],.0065,0.))
   if nm=='outer':c=(s0+s1)/2;v=(.13,.09)[k];q('paint dark',.003,plate(S,[(f(.36),c-v),(f(.70),c-v*.8),(f(.70),c+v*.8),(f(.36),c+v)],-.003,.008,dv=.10));q.fine('worn',0,bolts(S,[(f(u),c+x) for u in(.40,.66) for x in(-v*.72,v*.72)],.007,.008))
  for s in(s0+.10,s1-.10):
   # fittings: a foot on the skin, an arm over the gap, clear of what turns under it, and inside a lug from the spar to the hinge
   Q=sweep(R_,(s-s0)/(s1-s0),h0,ax);m=lambda u,v:(pt(S,u,v)+pt(S,6-u,v))/2;c=h0+ax*np.dot(m(.90,s)-h0,ax);fw=unit(np.cross(A(0,0,1),ax));hi=np.cross(ax,fw);z=(Q-c)@hi
   for f in(lambda u:u,lambda u:6-u):
    o,y=pt(S,f(.92),s),pt(S,f(1.10),s);n=unit(pt(S,f(1.),s,.02)-pt(S,f(1.),s));y=unit(y-o);n=unit(n-y*np.dot(n,y));l=np.cross(n,y);T=np.concatenate([Q-o+((e-(Q-o)@l)/np.dot(ax,l))[:,None]*ax for e in(-.014,0.,.014)]);v=T@n;d=max(.004,v[(T@y>-.005)&(v>-.03)].max()+.006)
    p('gun',.003,strip(S,[(f(1.035),s),(f(1.21),s)],.034,-.002,.022));p('gun',.002,strip(S,[(f(.92),s),(f(1.10),s)],.024,d,max(.026,d+.014)))
   g0=((Q-c)@fw)[abs(z)<.034].max()+.007;L=[m(1.04,v)-c for v in np.linspace(s-.15,s+.15,121)];g1=np.dot(min(L,key=lambda a:abs(np.dot(a,ax))),fw)+.004
   if g1-g0>.010:p('steel',.002,rings([[c+fw*g+ax*i*.007+hi*j*b for i,j in((-1,-1),(1,-1),(1,1),(-1,1))] for g,b in((g1,.028),(g0,.017))]))
 # ---- lettering: a mirrored wing gets its own, so that it reads from left to right on both sides
 top=(lambda u:u) if k==0 else (lambda u:6-u)
 for hand in(1,-1):
  def ink(name,on,joint,*L):
   t=Piece('{w} ink '+name);t.p=dict(on='{w} '+on,joint='{w} '+joint,hand=hand)
   for look,s_ in L:t.print(look,s_)
  s0,s1=fs[0];c=(s0+s1)/2;g=(.125,.062)[k];ink('number','inner flap','inner flap',*[('stencil dark',label(z,S,top(.46),c+(i*2-1)*g*hand*sg,(.200,.165)[k],tall=(1.75,1.85)[k],hand=hand)) for i,z in enumerate('07')])
  c=sum(fs[1])/2;ink('step','outer flap','outer flap',('stencil',label('NO STEP',S,top(.53),c,(.021,.018)[k],d=.0094,hand=hand)))
  c=(a1+a2)/2;n_=('upper','upper')[k];ink('sign','wing skin outer '+n_,'wing',('stencil',emblem(S,top(1.51),c+.01,(.21,.17)[k],d=.0104,hand=hand)))
  c=(a0+a1)/2;ink('notes','wing skin inner '+n_,'wing',('stencil',label('HYD 3',S,top(1.30),c-.10,.030,d=.0134,hand=hand)),('stencil dark',label('NO STEP',S,top(1.055),c+.20,.026,hand=hand)))
 # ---- fence on the blade, tip with thrusters and lamp
 sf=((2.62),(3.02))[k];q=P('wing fence','fin',mass=7.);f0,f1=pt(S,1.95,sf,-.004),pt(S,.99,sf,-.004);nz=unit(pt(S,1.5,sf,.1)-pt(S,1.5,sf));x=unit(np.cross(A(0,1,0),nz))*.007
 O=[f0,f0*.80+f1*.20+nz*.055,f0*.35+f1*.65+nz*.105,f1+nz*.115,f1+nz*.02,f1];q('paint dark',.003,rings([[a-x for a in O],[a+x for a in O]]));q('edge',.002,rings([[O[0]-x*1.4,O[1]-x*1.4,O[2]-x*1.4,O[2]*.96+O[5]*.04-x*1.4,O[1]*.93+O[5]*.07-x*1.4],[O[0]+x*1.4,O[1]+x*1.4,O[2]+x*1.4,O[2]*.96+O[5]*.04+x*1.4,O[1]*.93+O[5]*.07+x*1.4]]))
 q.p['tear']='{w} wing spar';q.cut=(tuple(f0+nz*.036),tuple(nz));st=Piece('{w} wing fence stub');st.p=dict(of='{w} wing spar',over='{w} wing fence',mode=5);O=[f0,f0*.82+f1*.18+nz*.050,f1+nz*.050,f1+nz*.02,f1];st('paint dark',.003,rings([[a-x for a in O],[a+x for a in O]]))
 q=P('wing tip','vane',mass=21.);q('paint dark',.004,rings([S(np.arange(7.),fe+np.array([.018,.018,.058,.058,.058,.018,.018]),-.001)]+[S(np.arange(7.),np.full(7,s),-.001) for s in np.linspace(a2+.16,tip,7)]))
 q('mark',.002,*[plate(S,[(f(1.02),a2+.14),(f(1.98),a2+.14),(f(1.98),a2+.21),(f(1.02),a2+.21)],-.002,.0022) for f in(lambda u:u,lambda u:6-u)])
 sq=a2+.34;TH=quad(q,pt(S,1.48,sq,.002),pt(S,1.5,sq,.1)-pt(S,1.5,sq),.040);TH2=quad(q,pt(S,4.52,sq,.002),pt(S,4.5,sq,.1)-pt(S,4.5,sq),.040)
 L=[pt(S,6.5,s,.0015) for s in np.linspace(sq+.10,tip-.07,6)];q('strip',0,rings([[a+A(0,.004,-.0045),a+A(0,.004,.0045),a+A(0,-.002,.0045),a+A(0,-.002,-.0045)] for a in L]))
 b=P('tip lamp','lamp','wing tip','sense',mass=1.2,hold=.4);c=pt(S,3,tip-.055,.0);b('gun',.002,box(c,(.10,.030,.030)));b('lamp tip',0,box(c+A(.004,.013,0),(.082,.016,.018)))
 g=dict(k=k,flaps=J,mouths=TH+TH2,tip=(pt(S,0,tip)+pt(S,6,tip))/2,lamp=c,engine=e,y=Y)
 return LIB[n0:],g
def dress(a):pass

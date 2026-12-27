# Fire: the lava, what bubbles, cracks and hisses on it, vents, the eruption near and far, what falls out of it, and the ash. python -I pipeline/sound/fire.py [cue ...]
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from worldlib import *
P=Pack('fire')
YASUR='58757_67414';BENBOW='21162_24586';THICK='Scifi_lava_bubbling';POOL='020102BlackSandBasin';BUB=168861
@P.cue('lava','bed','environment',top=-31,rate=24000,what='thick, low, slow')
def lava():
 # Thick bubbles at two speeds, a mud pot, the breath of the Benbow lava lake, and a boiling spring an octave down as the mass below.
 # The wet of it lies between 700 and 3000 Hz, again from thick bubbles and the pot, slow enough not to be rain: without it only the wind of the valley is heard up there, and the whole is taken for hot gas
 a=lp(raw(BENBOW,1,22.5),900);b=lp(speed(raw(THICK,2,17.5),.72),1700);c=lp(speed(raw(THICK,27.5,47),.88),1900);d=lp(speed(raw('YELLBerylSpring',22,34),.5),420);e=lp(speed(raw(343743,.5,16),.7),1500);wet=lambda x,to:lp(hp(x,700),to,3)
 return [even(mix((b,0),(c,-2),(a,-9),(d,-9),(e,-2),(wet(speed(raw(THICK,2,22),.8),3200),-3),(wet(speed(raw(343743,.5,16),.6),3000),-4),sec=20.5),.6,.5,6)]
@P.cue('glug','one','environment',top=-32,rate=24000,what='a bubble domes and bursts',slow=True,hit=.32)
def glug():
 # the dome: a hot spring falling in on itself, slowed. The burst: single bubbles and plops at a third of their speed. What closes over it: thick bubbles
 A=[2.57,4.09,5.06,5.82,11.52,13.08,21.74,28.94,40.54,42.65,45.73,47.79];C=[13.2,15.3,16.85,12.15,11.33,19.76]
 B=[(BUB,.21,.22,.30),(164591,.84,.5,.40),(BUB,1.33,.22,.36),(164595,.9,.45,.34),(BUB,2.49,.22,.26),(BUB,4.07,.22,.42),(164595,1.36,.45,.46),(BUB,5.48,.22,.33),(164591,1.22,.45,.33),(BUB,7.23,.22,.28),(BUB,8.5,.22,.38),(164595,.9,.45,.52)];o=[]
 for i,(k,t,l,r) in enumerate(B):
  burst=speed(raw(k,t,t+l),r);dome=lp(speed(raw(POOL,C[i%6]-.2,C[i%6]+.3),[.55,.7,.48][i%3]),380);q=[.62,.78,.55,.7,.85,.6][i%6];after=lp(speed(raw(THICK,A[i]-.2,A[i]+.45),q),900);D,u=apex(dome),.32
  x=put(1.35,(one(shape(dome,(0,-30),(D*.7,-9),(D,0),(D+.15,-10),(D+.4,-40))),u-D,-3),(one(burst),u-.02,0),(one(shape(after,(0,-40),(.2/q,-4),(.2/q+.15,0),(.2/q+.5,-30))),u+.02,-9))
  x=trim(lp(hp(x,42),2900,3),-48,.12);o.append(fade(x[:n_(1.35)],.05,.3))
 return o
@P.cue('crust','one','environment',top=-34,rate=48000,what='pottery cracks')
def crust():
 # A vase, shells and lake ice at half their speed and less: brittle, but as thick as a hand. A little of it at full speed keeps the edge
 V=[q for k in (194682,194684) for q in busy(raw(k),5,sec=.32,gap=.1,over=8)];S1=[q for k in (336630,336624,336623) for q in busy(raw(k),6,sec=.35,gap=.12,over=9)];I=[q for k in (342546,262632,177214) for q in busy(raw(k),4,sec=.35,gap=.15,over=9)];T=busy(raw(389692),6,sec=.22,gap=.2);o=[]
 for i in range(12):
  a=speed(V[(i*3)%len(V)],[.5,.42,.58,.46][i%4]);b=speed(S1[(i*5)%len(S1)],[.44,.55,.38][i%3]);c=speed(I[(i*7+2)%len(I)],[.6,.48][i%2]);d=speed(T[i%len(T)],.38);e=hp(S1[(i*3+2+(i==7))%len(S1)],2500)
  M=[(a,0),(b,-3),(c,-6)] if i%3==0 else [(b,0),(c,-3),(a,-6)] if i%3==1 else [(c,0),(a,-3),(b,-5)]
  x=put(.7,(one(M[0][0]),0,0),(one(M[1][0]),.05+.03*(i%4),M[1][1]),(one(M[2][0]),.12+.04*(i%3),M[2][1]),(one(d),0,-7),(one(e),0,-13));o.append(tame(fade(shape(hp(x,80),(0,0),(.2,-1),(.42,-13),(.7,-42)),.001,.15),19.5))
 return o
@P.cue('hiss','one','environment',top=-34,rate=48000,what='gas out of a crack')
def hiss():
 # bursts of steam as they were recorded, slowed a little, and water that dies on a hot plate as their tail
 S_=raw('Brst_Steam',0,34);b=lambda t,l,r:begin(speed(S_[n_(t):n_(t+l)],r),.15);w=lambda k,t:begin(dehum(hp(raw(k,t,t+3.2),260),50,10));gas=lambda t,l:raw('G39_23',t,t+l);E=[]
 E+=[[(b(.02,1.1,.62),0,0),(w(181480,3.25),.05,-6),(shape(gas(24,2.4),(0,-30),(.3,0),(2.4,-26)),.25,-9)]]
 E+=[[(shape(b(21.4,3.0,1.1),(0,-26),(.9,-4),(1.35,0),(1.5,-16),(2.6,-40)),0,0),(w(181483,0)[:n_(1.8)],1.3,-9)]]
 E+=[[(shape(hp(raw(155516,8.05,10.7),300),(0,-10),(.05,-2),(.35,0),(1.1,-4),(1.9,-10),(2.6,-34)),0,0),(shape(gas(21.6,3.0),(0,-26),(.6,-3),(1.6,0),(3.0,-30)),0,-4),(w(181481,10.75),.4,-11)]]
 E+=[[(shape(hp(raw(155516,4.0,6.6),300),(0,-12),(.06,0),(.9,-3),(1.6,-8),(2.6,-34)),0,0),(b(12.7,1.4,.55),0,-5),(shape(gas(27,3.1),(0,-20),(.3,-3),(1.9,-8),(3.1,-34)),.05,-6)]]
 E+=[[(w(181482,9.15),0,0),(b(16.0,1.5,.9),0,-1),(b(7.96,1.1,.6),.8,-9)]]
 return [fade(shape(hp(lp(put(3.05,*[(one(x),t,g) for x,t,g in L]),15000,1),110),(0,0),(1.6,-1),(2.5,-14),(3.05,-40)),.004,.6) for L in E]
@P.cue('tremor','bed','environment',top=-28,rate=16000,what='18 to 80 Hz',allow={'flat':'a wave of 40 Hz is that round at its top'})
def tremor():
 # what a geophone in the slope of Etna heard, with an earthquake under it
 a=lp(raw('63878_73647',20,42),105,2);b=lp(raw('G43_11',9,31),95,2);return [hp(even(mix((a,0),(b,-2),sec=20.5),.6,.6,8),18,3)]
@P.cue('vent_hot','bed','environment',top=-24,rate=24000,what='hot gas under pressure')
def vent_hot():
 # A steam eruption, close, and nothing else: two steady stretches of it one after the other (between them the tape has a spoken slate), with more of what lies above 900 Hz and larger movement than the recording has.
 # Evenly loud and dull it is taken for the sea; an octave lower beneath it, or with other hissing gas on top, for less of a vent. It flutters a little, as a swept flame does
 g=lambda a,b:raw('G43_13',a,b);x=lively(eq(chain(g(3.95,13),g(58.6,68.6),cross=1.5,alike=.8),(60,1),(250,-4),(900,1),(2200,4),(5000,4),(9000,0)),1.6);return [breathe(x,raw(166544,.6,17.4),.45)]
@P.cue('throw','one','environment',top=-22,rate=24000,what='a lava burst, wet and heavy',slow=True,hit=.06)
def throw():
 # strokes of Yasur, a heavy splash at less than half its speed inside each, and lumps that land: plops, slowed until they weigh something
 T=[5.44,24.01,46.66,82.71,91.82,95.32,142.51,278.61];W=[(280219,0),(280220,.15),(316744,0),(250317,0),(186747,0),(243519,1.0),(389987,0),(391943,0)];L=[(164591,.84),(164595,.9),(BUB,4.07),(164591,1.22),(164595,1.36),(BUB,.21),(164595,1.8),(BUB,7.23)];o=[]
 for i,t in enumerate(T):
  blow=begin(raw(YASUR,t-.4,t+2.2),.3,.05);k,s=W[i];wet=lp(speed(begin(raw(k,s,s+1.1)),.42),2600);mud=lp(speed(raw(THICK,28+i*2.2,30+i*2.2),.8),1800);x=[(one(shape(blow,(0,0),(.7,-2),(2.2,-24))),0,0),(one(shape(wet,(0,0),(.5,-3),(2,-26))),.1,-4),(one(shape(mud,(0,-24),(.5,0),(1.2,-4),(2.2,-26))),.2,-8)]
  g=np.random.default_rng(i)
  for j in range(6):k,q=L[(i+j*3)%8];x.append((one(lp(speed(raw(k,q,q+.4),.32+.2*g.random()),2400)),.62+.22*j+.13*g.random(),-9-1.6*j-3*g.random()))
  o.append(fade(shape(hp(put(2.25,*x),32),(0,0),(1.3,0),(2.25,-30)),.02,.4))
 return o
@P.cue('column','bed','environment',top=-20,rate=24000,what='a roar that boils',allow={'clicks':'the crackle of launch noise, 20 dB below its roar'})
def column():
 # A volcano roars like a jet, only far bigger: launch noise with its crackle at half its speed; a steam eruption, a boiling spring an octave down and the breath of Yasur keep it moving
 a=tame(lp(speed(raw('nasa_sls_pad2',33,44),.5),6000,1),12,'bed',.6);b=raw('BlackGrowler',20,41.5);c=lp(speed(raw('YELLBerylSpring',20,31),.5),900);d=raw(YASUR,150,172);e=hp(speed(raw('G43_13',58,73.5),.72),200);x=mix((a,0),(e,-3),(c,-3),(d,-3),(b,-8),sec=20.6)
 return [tame(breathe(x,speed(raw(THICK,2,20),.8),.3,((20,200),(200,1200),(1200,8000)),8),14,'bed',.6)]
ST=lambda k,a,b,w=1.:stereo(k,a,b,w)
@P.cue('eruption','one','environment',top=-12,rate=48000,what='near',slow=True,hit=.4)
def eruption():
 # felt before it is heard: the low half of a blast at a quarter of its speed swells for .4 s, then the blow, then the roar, then what comes down
 o=[];E=[(251759,0,253953,.0,46.4,'68337_79126',51.6,'R28_38',2.2),(253953,.0,251759,0,175.0,'55843_70906',12.0,'R30_06',9.9),(354023,None,251759,0,120.0,'68337_79126',149.0,'R28_38',22.0)]
 for i,(k1,a1,k2,a2,ty,kt,tt,kr,tr) in enumerate(E):
  boom=begin(raw(251759),.05);push=lp(speed(boom,.25),70,3);push=shape(push[n_(.05):],(0,-30),(.35,0),(1.6,-3),(4.5,-30))
  x1=raw(k1) if a1 is None else raw(k1,a1,a1+9);x1=begin(x1,.3,.004)[:n_(8)];x2=begin(raw(k2),.3,.004)[:n_(6)];blow=punch(x1,4,0);big=speed(x2,.55)
  yas=ST(YASUR,ty,ty+11.5,1.2);far=ST(kt,tt,tt+11.5,1.1);r=begin(raw(kr,tr-.1,tr+3.6),.2);jet=speed(raw('nasa_sls_pad2',36+i*4,42+i*4),.55);dbr=raw('Rocks_falling',[31,20,40][i],[41,30,50][i]);stones=speed(raw('G43_05',4+i*7,10+i*7),.6)
  # the first is one clean blast, the second blows twice, the third is the deep one: more push, less crack
  p_,g_,b_,r_=[(-1,-1,-3,-4),(-3,-3,-2,-6),(1,1,-9,-9)][i]
  if i==1:x2b=one(punch(begin(raw(354023),.3,.004)[:n_(6)],4,0))
  x=put(12.1,(one(push),0,p_),(one(big),.4,g_),(one(blow),.4,b_),(one(r),.4,r_),*([(x2b,1.55,-2),(one(speed(x1,.6)),1.55,-3)] if i==1 else []),
   (one(shape(yas,(0,-24),(.6,-2),(2.5,0),(7,-10),(11.5,-34))),.45,-3),(one(shape(far,(0,-14),(1.2,0),(5,-6),(11.5,-30))),.7,-5),
   (one(decorrelate(shape(lp(jet,2500),(0,-20),(1.,0),(4,-5),(10.5,-34)),13,i+1)),.6,-6),
   (one(shape(pan(lp(dbr,5500),-.5+.5*i),(0,-40),(1.5,-6),(3.2,0),(6,-6),(10,-30))),1.6,-13),(one(shape(pan(stones,.6-.5*i),(0,-40),(2,0),(5,-6),(9,-30))),2.4,-13))
  o.append(fade(shape(hp(x,20),(0,0),(6,-1),(9,-9),(12.1,-34)),.06,1.6))
 return o
@P.cue('eruption_far','one','environment',top=-22,rate=16000,what='far: only its low end is left',slow=True,hit=.5,allow={'flat':'a wave of 40 Hz is that round at its top'})
def eruption_far():
 # thunder as a house hears it, slowed until it is a mountain, and long rolls from the open
 o=[]
 for i,(k,s,r,k2,t2,k3,t3,k4) in enumerate([(397952,0,.62,'68337_79126',51.0,434155,1.,187772),(432163,0,.55,'55843_70906',60.0,414064,1.,243779),(243780,0,.7,'55843_70906',106.0,434156,3.,236996)]):
  a=lp(speed(raw(k,s),r),190,1);b=lp(raw(k2,t2,t2+16.4),190,1);c=lp(speed(raw(k3,t3),.72),150,1);q=lp(speed(raw(k4),.8),170,1);p=lp(speed(raw(251759,0,2.),.3),90,2)
  e=np.abs(a);j=max(0,int(np.argmax(nd.maximum_filter1d(e,4800)>e.max()*.35))-n_(.5));a=a[j:]
  x=put(16.2,(one(a),0,0),(one(shape(b,(0,-30),(1.2,0),(6,-4),(16,-30))),.2,-2),(one(shape(q,(0,-24),(2.5,0),(7,-3),(16,-26))),.8,-3),(one(shape(c,(0,-30),(4,-3),(8,0),(14,-26))),1.5,-9),(one(shape(p,(0,-24),(.5,0),(1.2,-6),(3,-34))),0,-6))
  o.append(fade(shape(lp(hp(x,20),700,1),(0,-4),(.6,0),(8,-3),(13,-14),(16.2,-36)),.25,2.5))
 return o
@P.cue('bomb','one','environment',top=-20,rate=48000,what='strikes and breaks')
def bomb():
 # Heavy stone falling onto stone, twice in each, the second a moment later and at another speed: a block that lands and breaks. Pieces run away from it; the same blow at half its speed is the ground.
 # All of it stays near the speed it was recorded at: slower than about .85 the listening model takes the stone for mud
 H=[.45,2.7,4.59,6.72,8.63];F=[(19.2,20.8),(21.2,22.8),(23.5,25.1),(29.5,31.1),(35.3,36.9)];o=[];s=lambda i,r:begin(speed(raw('Crsh_Heavy_stone',H[i]-.15,H[i]+1.35),r),.2,.005)
 for i,(a,b,r,q,d,c,g) in enumerate([(3,4,.92,1.12,.045,0,21.0),(4,2,.92,1.06,.06,0,26.8),(0,1,.9,1.05,.07,4,26.6),(4,1,.86,1.14,.05,3,26.1),(0,2,.98,.88,.035,2,27.0),(0,3,.86,1.02,.09,0,27.4),(1,4,1.04,1.2,.04,3,26.1),(4,3,.96,.86,.06,1,25.7)]):
  x=s(a,r);y=speed(raw('G43_05',g,g+1.9),1.1);k=raw('Rocks_falling',*F[c])
  x=put(1.75,(one(punch(x,3,0)),0,0),(one(punch(s(b,q),3,0)),d,-3),(one(shape(y,(0,-6),(.15,0),(1.4,-24))),.03,-5-(i%3)),(one(shape(k,(0,-10),(.2,0),(1.5,-26))),.06,-11),(one(shape(lp(speed(x,.5),140),(0,0),(.25,-3),(.9,-26))),0,-12))
  o.append(tame(fade(shape(hp(x,34),(0,0),(.5,-1),(1.1,-9),(1.75,-34)),.004,.4),20))
 return o
@P.cue('ash_thunder','one','environment',top=-20,rate=48000,what='dry, near, without the long roll')
def ash_thunder():
 # Lightning inside the ash cloud: near strokes, and the ash swallows the roll that would follow
 L=[(259316,None),(354023,None),(361772,None),(186907,None),(253953,.0),(399656,None),(200990,None),(264826,None)];o=[]
 for i,(k,s) in enumerate(L):
  x=raw(k) if s is None else raw(k,s);e=nd.maximum_filter1d(np.abs(hp(x,60)),960);j=int(np.argmax(e>e.max()*.3));x=x[max(0,j-n_(.01)):][:n_(3.7)];x=punch(x,3,0);x=sweep(x,(0,16000),(.25,9000),(.9,2200),(2.2,500),(3.6,220));o.append(fade(shape(hp(x,28),(0,0),(.7,0),(1.4,-8),(2.4,-24),(3.6,-46)),.002,.6))
 return o
@P.cue('slide','one','environment',top=-24,rate=48000,what='rock coming down',slow=True,hit=1.)
def slide():
 # boulders lead, gravel runs with them, the ground answers below
 o=[]
 for i,(k,a,b,c) in enumerate([('Boulders_fall',1.6,9.0,2.0),('Boulders_crashing',21.0,16.0,20.),('Boulders_fall',10.8,24.0,34.),('Boulders_crashing',26.0,3.0,47.)]):
  x=raw(k,a,a+5.4);y=raw('G43_05',b,b+5.4);z=lp(raw('Landslide_starts_and_stops',c+2,c+7.4),500);r=raw('Rocks_falling',30+i*2.5,35.4+i*2.5);p=busy(raw(369981),8,sec=.5,gap=.8);q=mix((x,0),(y,-3),(z,-7),(r,-5),sec=5.4)
  for j in range(4):q=q+put(5.4,(level(speed(p[(i*2+j*3)%len(p)],[.5,.42,.6,.36][j]),lufs(q)-2,'one'),.9+.75*j+.2*((i+j)%3),-1.5*(j%2)))
  o.append(fade(shape(sweep(q,(0,1500),(.9,14000),(3.4,9000),(5.4,1400)),(0,-28),(.8,-3),(1.4,0),(3.2,-3),(4.5,-16),(5.4,-42)),.05,.8))
 return o
@P.cue('cloud_run','bed','environment',top=-18,rate=24000,what='a train without wheels that never ends')
def cloud_run():
 # a landslide without its ends, an earthquake, launch noise at half its speed; what moves it is the swaying of a train that goes by, not its wheels
 a=raw('Landslide_starts_and_stops',14,35.5);b=raw('G43_11',28,49.5);c=speed(raw('nasa_sls_pad2',46,57),.5);d=speed(raw('Boulders_crashing',2,15.5),.62);x=mix((lp(a,900),0),(lp(b,300),-2),(lp(c,420),-3),(lp(d,600),-4),sec=20.6)
 return [breathe(eq(x,(60,2),(300,0),(1000,-5),(4000,-12)),speed(raw(331885,4,18),.65),.35,((20,120),(120,400),(400,2000)),6)]
@P.cue('ash_air','bed','environment',top=-34,rate=48000,what='everything damped, sand running')
def ash_air():
 # A howling wind without its top, and dust that runs with it: the powder of a fire extinguisher, in runs of a second or two, a storm behind it. The top is taken off everything
 w=raw('55629_63589',20,34);e=raw(155516);e=shuffle(hp(np.concatenate([e[n_(.8):n_(3.2)],e[n_(4.4):n_(6.4)],e[n_(8.3):n_(10.6)]]),900),13,(1.,1.9),.6,3);e=breathe(e,w,1.2,((20,250),(250,1500),(1500,9000)),2.,11)
 return [lp(mix((raw('30717_35328',172,186),0),(runs(e,2),-8),(lp(raw('Landslide_starts_and_stops',20,33),260),-9),sec=12.5),6000,1)]
@P.cue('ash_glass','bed','mechanical',top=-30,rate=48000,piece=(2,4),cross=.7,what='grit on the panes; light and heavy by how many layers of it play',allow={'clicks':'grit on a pane is made of clicks','cut':'grit comes by the handful: in one recording without a cut it stops and starts at once'})
def ash_glass():
 # Stone in a crusher, near: grit that runs, stops and runs again. Light: nothing else (a second stretch under its pauses made a rockslide of it). Heavy: another stretch, the dust in runs, and the wind that throws them
 c=hp(raw(164747,0,27.4),500);C=lambda a,b:even(c[n_(a):n_(b)],.5,.5,8);e=raw(155516);e=shuffle(hp(np.concatenate([e[n_(.8):n_(3.2)],e[n_(4.4):n_(6.4)],e[n_(8.3):n_(10.6)]]),900),13,(1.,1.9),.6,3)
 return [tame(C(0,12.5),17,'bed',.35),tame(mix((C(12.8,25.4),0),(speed(c[n_(1.):n_(18.)],1.35),-5),(runs(e,4,12),-15),(lp(raw('30717_35328',172,186),900),-13),sec=12.5),17,'bed',.35)]
if __name__=='__main__':P.main()

# The pack `first`: the machine itself, its air, its cabin, blows and switches. `python -I pipeline/sound/first.py [cue ...]`
# Why each recording was chosen stands in choices.md. Times are seconds of the raw recordings.
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from lib import *
P=Pack('first')
# ---- the drives ----
# A General Dynamics F-16 on its test stand, one camera, the whole cycle: idle, up to full power, burner, back, switched off. (second, Hz of its strongest line); the line is at 4000 Hz at full speed.
F16='dvids_512154'
F16_STOP=[(337.0,1789),(337.4,1769),(337.8,1713),(338.1,1635),(338.8,1419),(339.1,1324),(339.4,1246),(339.8,1184),(340.6,1060),(341.9,905),(342.9,813),(343.9,752),(344.7,706),(345.0,697),(347.2,606),(347.7,561),(349.4,498),(350.9,478),(352.7,435),(353.6,404),(355.0,389),(356.0,365),(364,262),(376,170)]
F16_UP=[(257.0,1805),(257.6,1837),(258.6,1943),(259.9,2112),(262.5,2330),(262.9,2380),(263.6,2524),(263.9,2572),(266.1,2785),(267.3,2950),(271.6,3215),(273.2,3379),(274.6,3485),(279.9,3754),(281.6,3867),(282.6,3900)]
F16_BACK=[(321.6,3051),(321.9,2990),(322.6,2677),(323.1,2482),(323.6,2339),(324.1,2245),(325.4,2094),(326.6,1975),(327.9,1830),(328.5,1802),(332.1,1801)]
F16_FULL=[(285.6,4100),(303.6,4200)]
# A Lockheed F-80 from outside: idle, up in 25 s, 35 s of full speed, down. The line is at 3310 Hz at full speed.
F80='usc_G09_02'
F80_RUN=[(91,.303),(110,.33),(138,.346),(142,.40),(146,.48),(150,.58),(154,.70),(158,.83),(162,.93),(166,.99),(198,1.0),(205,.93),(210,.85),(216,.72),(222,.60),(228,.48),(234,.40),(239.5,.394)]
def shaft(k,name):
 """the speed of the shaft in recording k over time, as its lines were followed: [(second, share of full speed)]"""
 return [tuple(v) for v in json.load(open(HERE+'/shafts.json',encoding='utf8'))[name]]
@P.cue('turbine_air','ramp','engine',top=-30,rate=48000,kbps=108,what='the breath of a jet engine from standstill to more than full, its tones taken out')
def turbine_air():
 lo,hi,sec=.04,1.08,20.
 # Below idle there is only the F-16 running out, above it both jets. Half speed makes them the size of this craft.
 a=raw(F16,257,392);n=speeds([[(t-257,f) for t,f in q] for q in (F16_UP,F16_FULL,F16_BACK,F16_STOP)],135,4000);_,a=split(a,over=5.);T,_=ramp(a,n,sec,lo,hi,seed=9);a=speed(a,.5);n=np.interp(np.arange(0,270,.01)/2,np.arange(len(n))*.01,np.where(np.isnan(n),-9,n));n[n<0]=np.nan
 A,m=ramp(a,n,sec,lo,hi)
 q=shaft(F80,'f80_out');b=raw(F80,91,240);_,b=split(dehum(b),over=5.);b=speed(b,.8);k=np.interp(np.arange(0,149/.8,.01)*.8,[t-91 for t,_ in q],[v for _,v in q]);u=(.34-lo)/(hi-lo);C,_=ramp(b,k,sec*(1-u),.34,hi)
 # At half speed both end at 7.5 kHz, like a telephone. Above that goes the F-16 once more as it was, laid out by the same revolutions, falling off as a jet does on an apron (aporee_29285).
 A=even(A,1,1.5,40,True);C=even(C,1,1.5,40,True);A,C=level(A,-23),level(C,-23);z=np.zeros(len(A));z[-len(C):]=C[:len(A)];up=np.clip((m-.34)/.2,0,1);up=np.interp(np.arange(len(A))/R,np.arange(len(m))*.01,np.sin(up*np.pi/2))
 y=A*np.sqrt(1-.62*up**2)+z*up*.9;return crown(lp(even(y,1,.8,40,True),6000,1),T,7200,8,soft=5000),m
def tone(k,run,full,t,n,s,half=1.4,lo=180,ch=None):
 """the lines of a jet at the revolutions n, played at the speed s: t seconds, half seconds before and behind"""
 a,b=t-half,t+half;x=raw(k,a,b,ch);v=np.interp(np.arange(0,b-a+.02,.01)+a,*zip(*run))/full;y,_=pull(steady(x,v,n*s));return hp(y,lo)
@P.cue('turbine_tone','loop','engine',top=-34,rate=24000,kbps=72,at=[.25,.42,.58,.74,.9,1.05],drift=.0015,allow={'lines':'a shaft is a line','note':'a shaft is a line'},what='only its tones, held at six speeds')
def turbine_tone():
 out=[];q=[(t,v) for t,v in shaft('usc_G09_04','f80_in')]
 for n,t,run,h in ((.25,340.9,F16_STOP,1.1),(.42,338.3,F16_STOP,.9),(.58,262.5,F16_UP,1.5),(.74,267.4,F16_UP,1.5),(.9,276.3,F16_UP,1.8),(1.05,281.1,F16_UP,1.5)):
  a=tone(F16,run,4000,t,n,.5,h)
  # Inside the F-80 five lines stand side by side and beat. Laid round the line of the F-16 they make one rough whine of many blades instead of a whistle.
  v=max(.3,min(.995,n));j=min((p for p in q if 57<p[0]<110),key=lambda p:abs(p[1]-v))[0];b=tone('usc_G09_04',[(s,u*3193.8) for s,u in q],3193.8,min(j,110),n,.5*4000/3193.8*.965,1.9)
  # Above 6.5 kHz there is only what the camera's coder left over.
  k=min(len(a),len(b));y=lp(mix((a[:k],0),(b[:k],-4)),6500,4);out.append(loop(even(y,.7,.8),min(3.,k/R-.75),.35,.3))
 return out
@P.cue('turbine_low','ramp','engine',top=-33,rate=24000,what='two other jets at half speed: a bigger machine behind the first')
def turbine_low():
 # Both were recorded while they ran down. ramp() lays that out the other way round. A power plant's generator stood here first: its lines sang like an organ.
 def low(k,name,cut):q=shaft(k,name);a,b=q[0][0],q[-1][0];n=np.interp(np.arange(0,(b-a)*2,.01)/2,[t-a for t,_ in q],[v for _,v in q]);return ramp(lp(speed(dehum(raw(k,a,b)),.5),cut),n,20.,.26,1.08,piece=.4)
 x,m=low('usc_G09_19','g19_down',3200);y,_=low('usc_G10_01','g10_down',2200);return even(mix((even(x,1,1.,30,True),0),(even(y,1,1.,30,True),-3)),1,1.,30,True),m
@P.cue('idle','bed','engine',top=-40,rate=24000,what='engine at idle, furnace, a hall that breathes')
def idle():return [mix((bed('aporee_29285',28,42,.8,0),0),(bed(187734,1,15,.8),-4),(lp(bed('usc_Ind_Generator',0,9.6,.55),500),-7),sec=17)]
@P.cue('core','bed','engine',top=-22,rate=16000,kbps=24,what='weight, 50 to 250 Hz, three strengths')
def core():
 # Rockets push unevenly, and that is what four engines at once average away: so stretches one after the other, their movement doubled in three bands, instead of layers.
 w=lambda k,a,b,s,ch=None:lively(hp(lp(bed(k,a,b,s,ch),260,3),34,2),2.,edges=(70,130),fast=.05,slow=2.5)
 return [chain(w('usc_G10_08',14,23,.8),w('aporee_29285',30,39,.8,0)),chain(w('usc_G10_04',30,38,.7),w('usc_Rckt_Titan',6,15,.8)),chain(w('nasa_sls_pad2',32,40,.8),w('nasa_falcon13_pad',62,69,.8,0),w(387924,.5,7.5,.8))]
@P.cue('hull','loop','mechanical',top=-24,rate=16000,kbps=24,allow={'lines':'a frame of three octaves below 60 Hz'},what='the frame, 22 to 60 Hz')
def hull():
 w=lambda x:hp(lp(x,62,4),21,3);return [loop(mix((w(bed('usc_G43_11',5,30,.8)),0),(w(bed(328616,1,26,.7)),-3)),11,1.,2),loop(mix((w(bed('usc_G43_11',32,62,.9)),0),(w(bed('nasa_sls_pad1',70,100,.8)),-3)),11,1.,2)]
f22=lambda a,b,s=.8,much=1.7,w=1.5:lively(even(bed(478567,a,b,s),1,w),much) # an F-22 takes off in full burner; its coming and going is taken back. The film is cut at 18.5, 34.6, 52.6, 63.9, 70.5, 84.0, 91.4, 117.5, 127.7 and 133.1 s: no stretch may run across
@P.cue('exhaust','bed','engine',top=-22,rate=48000,kbps=88,what='the jet: turbulent, dense, grainy, three strengths')
def exhaust():
 # One recording leads each strength. Two or three of equal weight, times four engines, average out into plain noise.
 return [crown(mix((shut(declick(bed('aporee_29285',30,40.5,.7,0)),11600),0),(bed('usc_G10_04',10,21.5,.7),-5),sec=13.5),bed('nasav_2018',100,114,1.,0),11300,3),
  crown(mix((chain(lively(bed('usc_G10_04',34,42,.75),1.7),lively(notch(bed('usc_G09_18',20,28,.78),[2320],8),1.7)),0),(f22(18.6,29.2,.72),-7),sec=14),bed('nasav_2018',100,114,1.,0),5300,3,soft=6000),
  crown(mix((f22(54.1,63.85,.7),0),(hp(bed('dvids_833680',102,113.5,.8,0),2500),-15),sec=13.5),bed('dvids_833680',102,116,1.,0),11000,4)]
@P.cue('burn','bed','engine',top=-17,rate=48000,kbps=92,allow={'clicks':'crackle'},what='afterburner: tearing sheet; crackle on top')
def burn():
 # Sheet: the four loudest moments of the F-22, one after the other; in the others the camera's codec has thrown the top away. Above 12 kHz it has done so everywhere: there a passing F-16 goes on. Crackle: a rocket leaves its pad, heard at the fence, and a passing F-16 in burner.
 pad=declip(mono(raw('nasa_sls_pad1',33,46)));pad=lively(eq(hp(speed(even(pad,1,.8),.9),150),(300,0),(1200,2),(4000,5),(12000,5)),1.4)
 return [crown(shut(chain(*[f22(a,b,.8,w=1.2) for a,b in ((65.75,70.3),(129.9,133.),(31.2,34.5),(81.,83.85))]),11800),bed('dvids_833680',102,116,1.,0),11500,4),mix((pad,0),(lively(even(bed(276291,5,12.5,.55),1,1.),1.6),-3),sec=13.5)]
@P.cue('hover','bed','engine',top=-36,rate=24000,what='hot gas against the ground')
def hover():
 # Geysers tear the air as a jet does that hits the ground; behind them a rocket's steam.
 g=lambda a,c:mix((lively(bed('nps_050301',a,a+7,.7),2.2),0),(lively(hp(bed('usc_G43_13',c,c+8,.8),140,4),1.8),-5),sec=9.8)
 return [chain(g(20,30),g(140,62))]
# ---- the drives start, fire, fail ----
@P.cue('starter','one','engine',top=-32,what='relays, pump, compressed air, the first turns')
def starter():
 # The F-16's own starter: air that swells, in it a small turbine that whistles higher and higher. Under it two electric motors that take up a load.
 out=[]
 for i,(t,c,a) in enumerate(((17.6,1.36,13.2),(35.0,2.99,14.0),(52.4,4.36,12.6),(17.9,0,14.6))):
  relay=one(386202,c,.12,.6,tail=.7);motor=raw('usc_G45_23',t,t+2.6*(.8+.05*i));motor=fade(speed(hp(motor,45),.8+.05*i),.12,.8)[:n_(2.6)];x,h=split(raw(F16,a,a+2.65));air=env(lp(hp(h+.6*x,900),8000,1),1.5,.35,.75);low=fade(lp(raw('usc_G45_26',7.6+.4*i,10.4+.4*i),700),.05,1.)
  out.append(fade(mix((relay,-3),(motor,0,.10),(air,-5,.05),(low,-3,.06),kind='one',sec=2.7),.001,.7))
 return out
@P.cue('spark','one','engine',top=-38,what='igniters ticking, dry')
def spark():return [hp(mix((one(262582,t,.1,s,tail=.8,look=.03,after=.03,fall=.05),0),*([(one(386381,u,.1,.8,tail=.8,look=.03,after=.03,fall=.04),-9)] if u else []),kind='one',sec=.1),600) for t,u,s in ((.27,0,1.),(.41,.01,1.),(.54,0,.92),(.67,.29,1.),(.81,0,1.06),(.27,.08,.88),(.54,.35,1.1),(.14,.29,1.03))]
puh=lambda k,t,s,sec,fall:one(k,t,sec,s,tail=.6,fall=fall) # gas catches: a dull blow
@P.cue('ignite','one','engine',top=-24,rate=24000,what='dull blow with breath behind it')
def ignite():
 out=[]
 for (k,s),(t,r),(f,q) in (((386162,.5),(14.54,.6),(57.2,.6)),((386163,.45),(19.24,.55),(59.6,.55)),((386164,.5),(14.54,.5),(33.0,.5)),((386163,.55),(19.24,.65),(66.0,.6)),((386162,.42),(14.54,.7),(38.5,.55))):
  blow=puh(k,.02,s,.9,.5);gas=one('usc_R30_15',t,1.5,r,tail=.6);breath=env(hp(even(bed('usc_Brst_Flame',f,f+1.1,q),1,.3),200),.22,.25,1.1);out.append(mix((blow,0),(gas,-5),(breath,-6),kind='one',sec=1.5))
 return [fade(y,.001,.5) for y in out]
@P.cue('burner_on','one','engine',top=-13,rate=24000,what='a stroke in the chest')
def burner_on():
 # The flame thrower's own ignition, slowed, on two close explosions: one dark, one only below 170 Hz. A bright edge from an F-22 or a rocket made it a firecracker.
 out=[]
 for (f,r),e,(k,t,s) in (((1.06,.7),8.79,(251759,.02,.65)),((6.62,.66),16.04,(182429,.12,.65)),((11.93,.72),22.05,(187767,.02,.65)),((17.79,.66),62.92,(251759,.02,.58)),((25.77,.7),75.6,(182429,.12,.58)),((19.82,.62),83.32,(187767,.02,.72))):
  tear=one('usc_Brst_Flame',f,1.2,r,tail=.55);chest=lp(one('usc_R28_38',e,1.2,.7,tail=.7),220);edge=hp(one('usc_R28_38',e,.5,.9,tail=.8),500);kick=hp(lp(one(k,t,1.2,s,tail=.5),170),28)
  out.append(fade(sat(mix((punch(tear,4),0),(chest,-3),(edge,-8),(kick,-3),kind='one',sec=1.2),4,.6),.001,.4))
 return out
@P.cue('burner_off','one','engine',top=-20,rate=24000,what='pop, ragged end, a wisp')
def burner_off():
 out=[]
 # The flame tears off in rags: pieces of flame thrower that get shorter, after a pop.
 g=np.random.default_rng(8)
 for i,(k,t,s) in enumerate(((386163,.02,.6),('usc_R30_13',7.24,.6),(386162,.02,.65),('usc_R28_07',5.46,.7),(386164,.02,.6),('usc_R30_13',4.56,.5))):
  f=(57.5,60.5,64,26.3,33.5,38.5)[i];rag=even(bed('usc_Brst_Flame',f,f+.8,.8),1,.3);q=np.ones(len(rag));t0=.1
  while t0<.75:w=.03+.05*g.random();a=n_(t0);j=np.arange(a,min(len(q),a+n_(w)));q[j]*=1-np.hanning(len(j)+2)[1:-1]*(.5+.5*g.random());t0+=w+.03+.07*g.random()
  wisp=env(hp(bed('usc_Brst_Steam',9.2+.3*i,10.4+.3*i,.8),1500),.15,.1,.6);out.append(fade(mix((puh(k,t,s,.5,.3),0),(env(rag*q,.004,.08,.8),-3),(wisp,-17),kind='one',sec=.85),.001,.35))
 return out
@P.cue('surge','one','engine',top=-15,rate=24000,what='hard bang through the intake, flutter')
def surge():
 # Nobody recorded a stall. The air turns round in the engine, again and again within hundredths of a second: every blow is another recording, so that it is a machine and not a drum roll.
 B=[('usc_R28_07',5.46,.75),(251759,.02,.9),('usc_R30_13',7.24,.6),(401609,.02,.6),(386163,.02,.9),('usc_R28_07',19.85,.8),(268553,1.67,.8),('usc_R30_13',4.56,.6),(386162,.02,.8),('usc_R28_07',2.77,.8)];out=[];g=np.random.default_rng(3)
 for i in range(6):
  y=np.zeros(n_(.75));t=0;m=int(g.integers(4,7));o=[(i*3)%10]+list(g.permutation(10)[:m-1])
  for k in range(m):
   h,u,s=B[o[k]];z=level(mix((one(h,u,.3,s,tail=.7,fall=.16 if k else .3),0),(lp(one(251759,.02,.3,.6,tail=.7,fall=.2),150),-3 if not k else -9),kind='one',sec=.3),-23,'one');z=lp(z,11000*.72**k)*amp(-2.6*k-1.5*g.random());j=n_(t);y[j:j+len(z)]+=z[:len(y)-j];t+=.028+.006*k+.012*g.random()
  tail=env(hp(even(bed('usc_G10_04',40+3*i,41.2+3*i,.7),1,.3),120),.03,.1,.6);out.append(fade(sat(mix((y,0),(tail,-12),kind='one',sec=.75),4,.6),.001,.3))
 return out
@P.cue('cough','one','engine',top=-20,what='an ill engine drops out for a moment')
def cough():
 return [fade(mix((puh(k,t,s,.42,.28),0),(env(hp(one('usc_Brst_Steam',u,.42,.6,tail=.5),300),.015,.04,.25),-8),(env(even(bed('usc_Brst_Flame',f,f+.5,.8),1,.2),.01,.05,.35),-5),kind='one',sec=.42),.001,.2) for k,t,s,u,f in ((386162,.02,.8,1.3,57.5),('usc_R30_13',7.24,.7,2.45,60.5),(386164,.02,.9,3.5,64),('usc_R30_15',19.24,.8,5.56,26.3),(386163,.02,1.,6.61,33.5),('usc_R30_13',4.56,.6,9.09,38.5),(386385,.09,.7,11.11,59),('usc_R28_07',5.46,.8,12.75,66))]
@P.cue('grind','loop','engine',top=-26,rate=24000,what='bearings that go')
def grind():return [loop(mix((bed(319152,1,8,.55),0),(bed('usc_G16_09',56,64,.6),-3),(bed(340521,.2,7.6,.5),-5)),8,.8,1.5)]
@P.cue('howl','loop','engine',top=-28,rate=24000,what='dry metal, wandering')
def howl():return [loop(mix((even(bed('usc_R16_42',8,16,.45),.8,.8,20),0),(bed(417657,4,15,.6),-4)),8,.8,2)] # steel on steel, and a tram in a bend
@P.cue('rundown','one','engine',top=-58,rate=24000,slow=1,what='the last turns until it stands')
def rundown():
 # It takes over below n .16, where the shaft still turns for two or three seconds: the end of a real jet's run-down, and behind it a vacuum cleaner that runs out. Both grow quiet by themselves.
 # Plan: -32. But the four ramps lie at -56 there, together at -50: at -32 a dying engine swells up as if it started again, at -58 it goes on falling.
 j=lambda a,b,s:hp(lp(speed(dehum(mono(raw('usc_G10_01',a,b))),s),2600),45)
 return [fade(mix((j(a,b,s),0),(lp(bed(386080,c,11.95,r),3000),l),kind='one',sec=3.9),.6,.7) for a,b,s,c,r,l in ((133.6,139.6,1.5,9.2,.75,-8),(132.7,139.5,1.7,8.8,.8,-10),(134.4,139.5,1.28,9.6,.62,-9))]
@P.cue('tick','one','mechanical',top=-44,what='metal cooling')
def tick():return [hp(one(k,t,.055,s,tail=.6,look=.04,after=.04,fall=.05),500) for k,t,s in ((366897,.83,.7),(366897,2.08,.55),(366897,4.98,.8),(366897,9.21,.62),(336608,.17,.7),(336608,.4,.55),(336608,2.62,.8),(340577,.12,.6),(340577,.44,.48),(386220,2.98,.75),(386185,.18,.42),(340084,.62,.75))]
@P.cue('puff','one','mechanical',top=-30,what='small steering jets')
def puff():
 # The valve knocks, the gas is there at once, stays as long as the jet burns and is gone.
 return [fade(mix((env(one('usc_Brst_Steam',t,d+.02,s,tail=.05),.006,d*.45,d*.45),0),(one(386185,v,.05,.6,tail=.7,look=.03,after=.03),-9),kind='one',sec=d),.001,.05) for t,d,s,v in ((.3,.26,1.,.18),(1.45,.3,.9,.37),(2.6,.24,1.1,.56),(3.65,.28,.95,.18),(6.76,.32,.85,.37),(9.24,.26,1.05,.56),(12.9,.24,1.15,.18),(16.3,.3,.9,.37))]
# ---- wings, frame ----
@P.cue('wing_go','loop','mechanical',top=-32,rate=24000,what='hydraulics under load, gears')
def wing_go():return [loop(mix((dehum(bed('usc_Cnst_Construction_crane',16,26,.8)),0),(bed(340647,.6,4.2,.6),-3),(dehum(bed('usc_G16_09',56,64,.9)),-5)),4,.6,1.2)]
@P.cue('wing_lock','one','mechanical',top=-22,what='a blow, then the ring of the spar')
def wing_lock():
 L=((('usc_G45_30',2.55,.8),(369924,.05,.75)),((369924,2.25,.7),('usc_R19_29',3.35,.8)),((406197,.3,.75),(369924,3.85,.8)),((369924,6.1,.72),('usc_G45_30',3.55,.75)))
 return [sat(mix((one(k,t,.95,s,tail=.5,fall=.8),0),(one(q,u,.95,r,tail=.5,fall=1.1),0),(env(raw('usc_Cnst_Construction_crane',30+i,31+i),.01,.05,.5),-14),kind='one',sec=.95),3,.4) for i,((k,t,s),(q,u,r)) in enumerate(L)]
@P.cue('buffet','one','mechanical',top=-22,rate=24000,slow=1,what='single blows of a hard turn or a gust')
def buffet():
 return [fade(mix((lp(one(280205,t,.6,.6,tail=.7,pre=.02),900),0),(lp(one('usc_R28_07',u,.6,.45,tail=.7,pre=.02),500),-4),kind='one',sec=.62),.012,.3) for t,u in ((2.2,2.77),(2.44,5.46),(3.05,6.53),(3.4,8.58),(.34,15.49),(1.05,19.85),(1.4,16.13),(2.79,23.48))]
@P.cue('creak','one','mechanical',top=-32,slow=1,kbps=64,what='seats, frames, spars: light, middle, heavy')
def creak():
 # Metal and wood that stick and slip. Each is cut where it begins by itself and ends by itself. Doors that creak at one pitch are left out: slowed down they are cattle and foghorns. So are long even rows of clicks: a machine gun.
 c=lambda k,a,b,s,f=60:fade(hp(shut(bed(k,a,b,s),10200) if k==429130 else bed(k,a,b,s),f,3),.008,.3);SHIP=73257;GIR='usc_Mvmt_GIRDERS'
 return [c(*v) for v in ((273466,3.15,4.3,1.,160),(273466,4.99,5.6,.75,130),(125956,.15,1.25,.95,150),(273466,3.9,4.7,.85,150),(GIR,44.7,46.1,.8,90),
  (SHIP,4.98,5.8,.7,110),(429130,3.9,5.1,.7,90),(SHIP,1.72,2.65,.72,110),(429130,1.1,2.4,.7,90),(273466,4.99,5.9,.6,110),('usc_R29_47',45.,46.2,.8),
  (GIR,6.3,7.6,.8,90),('usc_R29_47',7.0,8.3,.85),('usc_R29_47',31.8,33.1,.85),('usc_R29_47',33.4,34.8,.85),('usc_G27_11',43.25,44.3,.75,75))]
@P.cue('groan','one','mechanical',top=-24,rate=24000,slow=1,what='the whole frame gives')
def groan():
 # A ship against its quay, a giant door, an old door, all at about half speed, a girder that wrenches under them.
 SHIP=73257;out=[]
 for (k,a,b,s),g in (((SHIP,6.42,8.3,.5),3.2),(('usc_R29_47',27.8,30.0,.6),8.6),((SHIP,14.25,16.75,.65),12.4),((SHIP,4.6,6.5,.5),20.6),(('usc_R29_47',57.4,59.6,.6),30.2),(('usc_R29_47',31.0,33.3,.6),34.8),((323554,2.3,4.5,.65),41.1),(('usc_R29_47',6.9,9.3,.65),48.7)):
  y=fade(hp(notch(bed(k,a,b,s),[60*s,120*s]) if 'usc' in str(k) else bed(k,a,b,s),40),.03,.9);wrench=env(lp(bed('usc_Mvmt_GIRDERS',g,g+3.5*.6,.6),1800),.5,.8,1.6);out.append(fade(mix((y,0),(wrench,-8),kind='one',sec=3.5),.01,1.1))
 return out
@P.cue('rattle','one','mechanical',top=-34,what='something small and loose')
def rattle():return [hp(one(k,t,.6,s,tail=.6,look=.05,after=.05,fall=.7),180) for k,t,s in ((340574,.32,.8),(340574,.5,.75),(340576,.26,.7),(340576,2.03,.7),(340576,3.84,.75),(340504,.02,.7),(340504,.93,.7),(340504,1.57,.75),(340505,.41,.7),(340552,.07,.7),('usc_R27_37',2.44,.8),('usc_R27_37',18.03,.8))]
@P.cue('rattle_on','loop','mechanical',top=-34,what='the same, going on')
def rattle_on():return [loop(even(mix((bed('usc_R16_43',10,18,.8),0),(bed(421154,1,9,.8),-9)),.6,.5,10),6,.6,1.2)]
@P.cue('strap','one','mechanical',top=-46,what='cloth, buckle, glove')
def strap():return [hp(one(k,t,.32,s,tail=.6),110) for k,t,s in ((97171,1.45,.9),(97171,5.97,.9),(97167,.57,.9),(97167,4.16,.9),(249159,1.78,.8),(52286,8.19,.8))]
@P.cue('stone','one','mechanical',top=-30,what='ash and pebbles on the hull, three sizes')
def stone():
 # Small strokes on a real stone, slowed until they weigh something, and quietly behind each a thing of iron that answers: a hull, not a path of gravel.
 I='usc_Impt_Misc';Q=340494;B=244985
 def st(t,s,k,u,v,g,f):return mix((one(389692,t,.18,s,tail=.6,look=.02,after=.03,fall=.06),0),(lp(one(k,u,.18,v,tail=.5,look=.05,after=.05,fall=.09),f),g),kind='one',sec=.18)
 return [st(*a,-10,9000) for a in ((5.44,.85,I,5.56,1.2),(5.97,.95,I,2.24,1.3),(2.58,.9,386214,0,1.1),(2.2,.8,I,4.25,1.4),(3.81,.9,386215,0,1.),(2.94,.85,I,14.94,1.3))]+[st(*a,-9,4000) for a in ((5.97,.6,Q,.1,.9),(1.73,.65,Q,.48,.9),(5.1,.6,I,17.36,.8),(5.44,.62,Q,.82,.85),(2.94,.65,I,20.87,.8))]+[st(*a,-5,3000) for a in ((5.44,.45,B,.68,.6),(5.97,.42,B,.01,.6),(2.58,.48,Q,.82,.6),(5.27,.45,'usc_R27_37',1.65,.7),(1.73,.45,B,1.33,.6))]
@P.cue('hit_light','one','mechanical',top=-26,what='a touch')
def hit_light():return [mix((one(k,t,d,s,tail=.5,look=.05,after=.05,fall=.45),0),(one('usc_R27_37',u,.4,.8,tail=.6,look=.06,after=.06,fall=.3),-6),(lp(one(340494,v,.3,.8,tail=.6,look=.06,after=.06,fall=.2),400),-8),kind='one',sec=.45) for k,t,s,d,u,v in ((386215,0,.7,.45,1.65,.1),(386214,0,.7,.45,5.24,.48),(386213,.04,.75,.45,7.86,.82),(244985,.01,.8,.4,12.67,1.17),(244985,.68,.75,.42,16.8,.1),(244985,1.33,.8,.4,24.6,.48))]
@P.cue('hit_mid','one','mechanical',top=-20,what='a knock that rings through the frame')
def hit_mid():
 hollow=lambda u:notch(raw('usc_R15_07',u-.12,u+.9),[2200,2960,3150],9)
 out=[]
 for (k,t,s,f,d),u in (((164561,.24,.75,.6,.8),2.85),((164562,.25,.75,.6,.85),12.83),((319529,.01,.62,.35,.85),16.74),((340494,.1,.7,.45,.5),20.91),((340494,1.17,.65,.45,.6),29.6),((214232,3.6,.8,.7,.85),31.32)):
  h=hollow(u);i=attack(h[:n_(.26)]);h=speed(h[max(0,i-90):],.7);h=h[:n_(.85)]*on_(10**(-np.arange(min(len(h),n_(.85)))/R/.45),h);out.append(fade(sat(mix((one(k,t,d,s,tail=.5,look=.05,after=.05,fall=f),0),(h,-2),(lp(one(369924,2.25,.6,.6,tail=.6,fall=.4),180),-6),kind='one',sec=.85),3,.4),.001,.4))
 return out
@P.cue('hit_heavy','one','mechanical',top=-13,what='a blow')
def hit_heavy():
 out=[]
 for (k,t,s),(q,u,r),x in ((('usc_Crsh_Heavy_metal',.02,.62),(369924,.05,.65),2.65),((214232,3.6,.6),('usc_Mvmt_Moving',6.47,.7),6.65),(('usc_Crsh_Heavy_metal',2.22,.58),(406197,.3,.62),.2),((369924,3.85,.6),('usc_Mvmt_Moving',5.15,.7),4.55),(('usc_Crsh_Heavy_metal',3.93,.6),(214232,1.58,.6),2.65),((406197,.3,.55),('usc_Mvmt_Moving',.15,.65),6.65)):
  low=lp(one('usc_Crsh_Heavy_stone',x,1.2,.55,tail=.6,fall=.7),220);out.append(fade(sat(mix((one(k,t,1.65,s,tail=.5,fall=1.5),0),(one(q,u,1.65,r,tail=.5,fall=1.),-1),(low,-4),kind='one',sec=1.65),5,.6),.001,.5))
 return out
@P.cue('scrape','loop','mechanical',top=-20,rate=24000,what='hull along rock')
def scrape():
 # A great weight dragged, at half speed. Scraping by hand comes and goes in strokes and is heard as filing and sawing.
 return [loop(even(mix((bed('usc_Fric',2,9,.5),0),(bed('usc_R16_42',22,30,.6),-6)),.6,.3,12),6,.6,1.5)]
# ---- air ----
@P.cue('air_low','bed','environment',top=-24,rate=16000,kbps=24,allow={'cut':'wind beats'},what='buffeting, 30 to 200 Hz, never regular')
def air_low():return [even(hp(lp(bed('aporee_65561',26,47,1.,0),230,3),26,3),.75,1.6,14)]
@P.cue('air_mid','bed','environment',top=-26,rate=24000,what='the rush, 200 to 2000 Hz')
def air_mid():return [hiss(even(hp(lp(bed('aporee_58770',5,23,1.,0),2600),150),.3,1.5,10),4800)] # birds above that, faint as they are
@P.cue('air_high','bed','environment',top=-34,rate=48000,what='its edge, 2 to 9 kHz, thin')
def air_high():return [hiss(hp(bed('aporee_58770',100,116,1.,0),1800),6200)] # three birds between 7 and 9 kHz
@P.cue('wind_valley','bed','environment',top=-47,rate=24000,kbps=44,what='cold, slow, far away')
def wind_valley():return [hiss(even(bed('aporee_58770',29,51,.8,1),.3,1.5,10),3100)] # birds and crickets above that
@P.cue('gust','one','environment',top=-38,rate=24000,slow=1,kbps=44,what='a gust comes and goes')
def gust():
 g=lambda k,t,c:fade(bed(k,t,t+4.8,.8,c),1.6,2.4)
 return [g('aporee_55644',20,0),g(82270,8.6,0),hiss(g('aporee_55644',55,1),2700),g(82270,18.2,0),g('aporee_55644',180,0),g(82270,.05,0)] # in the third a bird, 3.3 and 8 kHz
@P.cue('ice','one','environment',top=-34,slow=1,rate=24000,kbps=48,what='cracks that run through the lake')
def ice():
 # High tones run faster through a plate of ice than low ones: from afar every crack is a falling whip, and alone that is the ray gun of an arcade (heard as "sound effect" at .3). So the crack from close by leads, and the whip lies below it at half speed, as weight.
 L='aporee_39246';M='aporee_62548';W='aporee_51900';hiss=raw(W,21.5,33,0)
 def far(t,s):return fade(lp(hp(denoise(one(W,t,3*s+.3,s,ch=0,tail=.1,look=.4,after=.3,pre=.01),hiss,12),45,3),600)[:n_(3.)],.004,1.8)
 def near(k,a,b,s):return fade(hp(bed(k,a,b,s,0),150),.002,min(1.5,.55*(b-a)/s))
 def hit(t,s):return one(342546,t,1.,s,tail=.7)
 T=[((hit(2.05,.6),0),(near(L,41.2,43.4,.8),-3),(far(85.2,.5),-3)),((near(L,105.12,107.2,.7),0),(far(104.5,.5),-2)),((near(M,4.3,6.,.7),0),(far(55.1,.5),-3)),((fade(bed(263925,2.8,4.3,.5),.002,1.5),0),(far(19.45,.5),-4)),((near(L,19.94,22.05,.75),0),(far(60.5,.45),-5)),
 ((near(L,22.52,24.6,.75),0),(far(53.6,.5),-6)),((near(L,175.37,177.4,.75),0),(far(45.95,.5),-3)),((near(L,11.59,13.7,.7),0),(far(85.2,.42),-6)),((hit(2.72,.6),0),(near(L,122.73,124.8,.7),-2),(far(55.1,.42),-4)),((near(L,205.43,207.6,.75),0),(far(104.5,.42),-3))]
 return [mix(*a,kind='one',sec=3.) for a in T]
@P.cue('boom','one','environment',top=-13,what='the shock at the sound barrier')
def boom():
 out=[]
 for k,t,s in (('nasa_falcon_landing_pad',10.8,2.1),('nasa_falcon_landing_causeway',13.4,3.),('nasa_falcon_landing_causeway',22.5,3.)): # the first one ends before its rocket's crackle arrives
  a=one(k,t,s,1.,ch=0,tail=.6);b=one(k,t,s,1.,ch=1,tail=.6);k_=min(len(a),len(b));out.append(np.stack([a[:k_],b[:k_]*np.sqrt((a**2).mean()/(b**2).mean())],1))
 return out
@P.cue('blast_near','one','environment',top=-11,what='an explosion close by')
def blast_near():
 out=[]
 for i,(t,u,f) in enumerate(((3.17,14.3,251759),(9.75,35.,182429),(24.72,41.,251759))):
  # The tape was driven until every explosion stood like a wall for a second. The front comes back from a cleaner one, and the wall gets its slope.
  a=one('usc_R30_06',t,4.,.8,tail=.6,look=.06,after=.1,fall=3.2);l=lp(one('usc_G45_35',u,4.,.75,tail=.6,look=.3,after=.3),130);f_=one(f,.02 if f==251759 else .12,1.4,.75-.07*i,tail=.6,look=.05,after=.05,fall=.7);y=mix((a,0),(f_,0),(l,-8),kind='one',sec=4.)
  b=one('usc_R30_06',(9.75,24.72,3.17)[i],4.,.77,tail=.6,look=.06,after=.1,fall=3.);w=hp(at(b,.017),250)[:len(y)];w=np.pad(w,(0,len(y)-len(w)))*(y.std()/w.std())*.45;out.append(np.stack([y+w,y-w],1))
 return out
@P.cue('cabin','bed','mechanical',top=-38,rate=24000,what='breath of the vents, fans, something large far below')
def cabin():return [mix((bed(320786,1.6,21.6,1.),0),(lp(bed('aporee_63743',120,140,1.,0),500),-8),sec=19.5)]
# ---- switches: small things of metal and bakelite, close by ----
@P.cue('tap','one','interface',top=-32,what='relay')
def tap():return [one(k,t,.12,s,tail=.6,look=.04,after=.04) for k,t,s in ((414763,.14,.85),(386208,.28,.6),(340577,.45,.6),(386208,3.27,.55))]
@P.cue('over','one','interface',top=-40,what='felt')
def over():return [lp(one(202909,t,.06,.6,tail=.6),3500) for t in (.42,4.04,7.61)]
@P.cue('open','one','interface',top=-32,what='a latch')
def open_():return [one(386402,.07,.22,.8,tail=.5),one(345312,1.84,.22,.8,tail=.5)]
@P.cue('close','one','interface',top=-32,what='the same, back')
def close():return [one(386402,.23,.22,.8,tail=.5),one(345312,1.02,.22,.8,tail=.5)]
@P.cue('yes','one','interface',top=-32,what='key')
def yes():return [one(340520,.06,.15,.7,tail=.5),one(249931,.7,.15,.7,tail=.5)]
@P.cue('no','one','interface',top=-32,what='key that does not turn')
def no():return [lp(one(386206,.12,.2,.5,tail=.5),4000),lp(one(386206,.33,.2,.5,tail=.5),4000)]
@P.cue('note','one','interface',top=-34,what='switch with a small lamp')
def note():return [one(364775,.63,.2,.6,tail=.6),one(191489,0,.2,.5,tail=.6)]
@P.cue('arrive','one','interface',top=-32,what='a cover set down')
def arrive():
 # The thump alone lies below 100 Hz, where a laptop has nothing: a latch at half speed gives it a rim.
 return [mix((one(104370,t,.4,.7,tail=.6),0),(lp(one(k,u,.4,.5,tail=.5),4000),-3),kind='one',sec=.4) for t,k,u in ((.55,386402,.07),(3.89,345312,1.02))]
PULL=lambda t:one(369924,t,.25,.6,tail=.6) # a contactor pulls in: a blow on a big iron plate
@P.cue('relay','one','interface',top=-24,what='a contactor chatters: something is wrong')
def relay():
 # Runs of a real ratchet as they are, dull as behind a panel. Single clicks laid in a row by hand were heard as coins and typewriters, bright runs without the contactor as coins as well.
 return [mix((fade(lp(hp(bed(k,a,b,s),70),f),.001,.06),0),(PULL(t),l),kind='one',sec=(b-a)/s) for k,a,b,s,f,t,l in ((386205,.15,.56,.75,3000,3.85,-6),(386205,1.68,2.12,.72,3000,2.25,-6),(386208,1.48,1.95,.75,3500,6.1,-8),(386205,3.2,3.67,.75,3000,.05,-6))]
@P.cue('buzzer','one','interface',top=-22,rate=24000,what='behind a panel: now')
def buzzer():
 # A clacker, as airliners have for too much speed: the ratchet that holds a rollercoaster, faster and dull. Every buzzer with a tone, old door bells too, was heard as the game that this must not be. The pawl rings at 2217 Hz: 12 dB of that go.
 return [mix((fade(lp(hp(bell(bed(171510,a,a+1.1,1.5),2217,-12,.12),70),3000),.001,.06),0),(PULL(t),-6),kind='one',sec=.74) for a,t in ((2.18,3.85),(4.98,2.25))]
# ---- the second boost ----
# Its own machine: four pumps that scream, white fire that tears, and what the frame makes of it. The blow is the loudest thing of an ordinary flight, so everything here is cut dry and hard: the walls answer in the engine, not in the file.
def steep(x,k):
 """what a long way through air does to a very loud sound: high pressure travels faster, so every rise becomes a wall and every fall a slope. That is the crackle of a great rocket. k: how many samples a pressure of one rms gains"""
 def f(v):
  y=S.resample_poly(v,4,1);p=y/(y.std()+EPS);t=np.arange(len(y))-4*k*np.clip(p,-3,9);keep=t>=np.maximum.accumulate(np.r_[-1e9,t[:-1]]);z=np.interp(np.arange(len(y)),t[keep],y[keep]);return hp(S.resample_poly(z,1,4)[:len(v)],18)
 return on(f,x)
def sweep(x,f,wide=1.2,N=512):
 """a band that glides: f(t) its middle in Hz, wide octaves. For air that is drawn through a throat that closes"""
 X=stft(x,N);q=np.fft.rfftfreq(N,1/R)+1;t=(np.arange(len(X))*N//4-N/2)/R;return istft(X*np.exp(-.5*(np.log2(q[None]/f(np.clip(t,0,len(x)/R))[:,None])/(wide/2.35))**2),len(x),N)
def press(x,over=9.,ms=2.,back=.05):
 """holds the peaks at `over` dB above the middle of the sound, a moment ahead so that a front keeps its foot: four of these at once have to fit under one ceiling"""
 t=x.std()*amp(over);k=n_(ms/1000);p=nd.maximum_filter1d(np.abs(x),2*k+1);g=np.minimum(1,t/(p+EPS));a=np.exp(-1/(back*R));d=-20*np.log10(g);n=24;D=nd.maximum_filter1d(d,n)[::n];o=np.empty(len(D));h=0.;q=a**n
 for i,v in enumerate(D):h=max(v,h*q);o[i]=h
 return x*amp(-nd.uniform_filter1d(np.interp(np.arange(len(x)),np.arange(len(o))*n,o),k))
SLS=lambda k,a,b,s=.8,much=1.5:lively(even(speed(declip(mono(raw(k,a,b))),s),1,1.2),much) # the shuttle's successor leaves its pad, heard at the fence
@P.cue('draw','one','engine',top=-19,max=2,cents=20,dB=.5,allow={'end':'it is cut off, that is the point'},what='the breath before the second boost: something huge draws in, and it is cut off')
def draw():
 out=[]
 for i,(a,e,t) in enumerate(((1.,182429,.12),(3.1,187767,.02),(9.6,251759,.02))):
  T=.135;n=n_(T);u=np.arange(n)/R;g=np.exp((u-T)/.03) # 36 dB in the time of the breath
  air=sweep(bed('usc_R28_35',a,a+.6,1.)[:n+n_(.2)],lambda t:190*(11+i)**np.clip(t/T,0,1),1.5)[:n]*g
  chest=lp(one(e,t,.5,.6,tail=.5),190)[:n][::-1]*np.exp((u-T)/.06) # a blow, backwards
  mill=speed(bed('386339',.04,.3,1.),1.5)[:n]*g # a mill runs up
  out.append(fade(mix((air,0),(chest,-3),(fade(mill,.01,.003),-14),kind='one',sec=T),.012,.0025))
 return out
@P.cue('white_on','one','engine',top=-11,max=6,cents=60,dB=1.,what='white fire catches: a wall of pressure, and a sheet torn behind it')
def white_on():
 out=[]
 # Real shocks stand in front: a rocket stage that comes down faster than sound, thunder close by, tanks blown out, a shuttle engine that lights. Behind each a piece of the sheet, torn off.
 for i,((k,t,s),(f,r)) in enumerate(((('nasa_falcon_landing_pad',10.605,.86),(11.2,.9)),((186907,5.33,.9),(12.6,.86)),(('nasa_falcon_landing_pad',10.78,.8),(13.9,.92)),(('usc_Sub_Submarine_ballast_tubes_blowing_out_expl',1.17,.95),(15.1,.88)),(('nasav_2026',11.02,.8),(16.0,.9)),(('nasa_falcon_landing_pad',10.87,.92),(10.4,.86)))):
  # What lies below 110 Hz belongs to the blow: four times the same bass would eat the room that the one needs.
  front=punch(hp(one(k,t,.6,s,tail=.7,fall=.32),110),8);sheet=env(hp(SLS('nasa_sls_pad4',f,f+1.3,r,1.8)[:n_(.75)],130),.0015,.05,.3);bite=env(hp(speed(declip(mono(raw('dvids_478567',66+.5*i,67+.5*i))),1.),1400)[:n_(.4)],.0004,.012,.12)
  out.append(fade(press(steep(sat(mix((front,0),(sheet,-3),(bite,-4),kind='one',sec=.75),12,.85,.15),2.5),15,.6,.03),.0004,.35))
 return out
@P.cue('blow','one','engine',top=-10,rate=24000,kbps=64,max=2,cents=30,dB=.5,what='the blow of all four: 35 to 70 Hz, a body, and an end')
def blow():
 out=[]
 # A stage of a rocket falls through the sound barrier: two walls of pressure, slowed until they lie where a chest feels them. Overloaded, so that a small loudspeaker still knows that something came.
 for (k,t,s),(e,q),(b,v) in ((('nasa_falcon_landing_pad',10.605,.5),('usc_R28_38',8.79),(182429,.12)),((186907,5.33,.52),('usc_R28_38',62.92),(187767,.02)),(('nasav_2026',11.02,.55),('usc_R28_38',75.6),(251759,.02)),(('nasa_falcon_landing_pad',10.605,.44),('usc_R28_38',83.32),(182429,.12))):
  low=env(lp(one(k,t,1.,s,tail=.5),105),.002,.16,.4);kick=env(lp(hp(one(b,v,1.,.5,tail=.5),30),90),.002,.12,.36);chest=env(bp(one(e,q,1.,.62,tail=.6),80,330),.002,.05,.3)
  # Dense: what counts under a ceiling is how long it pushes, not how far it once reaches.
  out.append(fade(press(sat(mix((low,0),(kick,0),(chest,-5),kind='one',sec=1.),17,.95,.2),12.5,1.5,.06),.0012,.4))
 return out
@P.cue('roar','bed','engine',top=-13,rate=48000,kbps=96,width=1.,allow={'clicks':'crackle'},what='white fire: a deep sheet that never stops tearing')
def roar():
 # Rockets, not jets: at the fence of the pad, where the fronts have grown steep. A jet in burner is a hiss beside it. The camera there ducks behind every crack, so two of them lie over each other: one fills what the other leaves open.
 a=mix((SLS('nasa_sls_pad4',10.4,17.2,.7),0),(SLS('nasa_sls_pad6',30,37.3,.75),-2));b=mix((SLS('nasa_sls_pad6',17.4,24,.68),0),(SLS('nasa_sls_pad1',44.4,51.8,.76),-1.5))
 w=lambda x:press(eq(sat(steep(hp(x,34),3.),8,.8,.25),(30,-5),(50,1),(80,1),(140,-1),(300,3),(500,6),(900,5),(1500,4),(3500,4),(8000,4),(12000,2)),8.5);return [crown(w(a),bed('dvids_833680',102,120,1.,0),10500,5),crown(w(b),bed('dvids_833680',84,96,1.,0),9500,5)]
@P.cue('crackle','bed','engine',top=-19,rate=48000,kbps=88,width=1.,allow={'clicks':'crackle','event':'crackle','cut':'volleys'},what='shocks: steep, uneven, in volleys')
def crackle():
 a=SLS('nasa_sls_pad4',10.4,17.2,.95,2.6);b=SLS('nasa_sls_azimuth1',21,28,.9,2.6);x=steep(hp(chain(a,b,cross=1.),260),4.);e=np.sqrt(nd.uniform_filter1d(x**2,n_(.006)));m=np.sqrt(np.maximum(nd.uniform_filter1d(x**2,n_(.8)),EPS));return [press(x*np.clip((e/m)**1.1,.12,3.),13.5,.8,.02)]
@P.cue('throb','loop','engine',top=-21,rate=16000,kbps=40,at=[1.],drift=.003,allow={'lines':'a pump turns','note':'a pump turns'},what='the pumps below: 50 to 160 Hz. Four of them, none as fast as the next, beat')
def throb():
 x=bed('usc_Comb_Large_industrial_generator',30,39,.42);y=bed(328616,2,11.5,.45);return [loop(eq(sat(mix((lp(pull(x,5.)[0],190),0),(lp(pull(hp(y,30),4.)[0],150),1),(bp(y,34,105),-3)),8,.7,.25),(48,3),(80,4),(160,0),(320,-5),(700,-10)),7.,.6,.5)]
@P.cue('growl','loop','engine',top=-19,rate=24000,kbps=64,at=[.82,1.04],drift=.004,allow={'lines':'gears','cut':'gears'},what='pumps, gears and plates under a load they were not made for')
def growl():
 # An air wrench that runs against its stop, at half speed; the engine room of a submarine; a plate that is dragged. Driven until they stand in each other's way.
 out=[]
 for (a,b),(c,d),(g,h) in (((.45,2.75),(3,12),(30,39)),((.7,2.8),(14,23),(39.5,48.5))):
  w=bed(340553,a,b,.46);w=np.concatenate([w]*2)[:n_(4.6)];r=bed('usc_G45_24',c,d,.8)[:n_(8)];q=bed('usc_Comb_Large_industrial_generator',g,h,.62)[:n_(8)];w=loop(w,3.2,.5,.4);w=np.tile(w,4)[:n_(8)]
  x=mix((lp(w,1800),-3),(r,0),(q,-2),sec=8);x=sat(x,14,.85,.3);t=np.arange(len(x))/R;x=lively(x,2.1,edges=(160,400,1000),fast=.012);out.append(loop(eq(x,(60,-3),(120,2),(300,3),(700,1),(1600,-2),(4000,-8)),6.2,.6,.6))
 return out
@P.cue('scream','loop','engine',top=-17,rate=48000,kbps=80,at=[.62,.82,1.02],drift=.003,allow={'cliff':'the wall of fire lies over it','lines':'a turbine is a line','note':'a turbine is a line'},what='the pumps above: a whine, high, close and dangerous, with air all round it')
def scream():
 out=[];q=[(t,v) for t,v in shaft('usc_G09_04','f80_in')]
 # The compressor of a jet, its line at 3400 Hz, and it is not alone: a twin that is .6 percent faster makes it rough, a smaller wheel turns above it in no
 # simple ratio, the five blades of an old jet lie below. Overloaded together. An air wrench at full speed gives the teeth, the duct its breath.
 for i,(n,t,run,h,at) in enumerate(((.58,262.5,F16_UP,1.5,.62),(.74,267.4,F16_UP,1.5,.82),(1.05,281.1,F16_UP,1.5,1.02))):
  v=.85*at/n;y=tone(F16,run,4000,t,n,v,h);w_=max(.3,min(.995,n));j=min((p for p in q if 57<p[0]<110),key=lambda p:abs(p[1]-w_))[0];z=tone('usc_G09_04',[(s,u*3193.8) for s,u in q],3193.8,min(j,110),n,.71*v*4000/3193.8,1.9)
  y,z=(even(loop(k,min(2.4,len(k)/R-.75),.35,.3),.7,.8) for k in(y,z));T=lambda x:np.tile(x,8)[:n_(6)];a,b=T(y),T(z);c=T(speed(y,1.0062));d=T(speed(y,1.381))
  _,B=split(bed('usc_G09_04',(96,101,105)[i],(96,101,105)[i]+6.5*(.7,.9,1.13)[i],(.7,.9,1.13)[i])[:n_(6)],8192,5.);w=bed(340553,.5,2.8,(.8,1.,1.25)[i]);w=T(loop(w,1.2,.3,.2))
  x=lp(sat(hp(mix((a,0),(c,-2),(d,-7),(b,-6),sec=5.6),700),9,.6,.2),9000);x=mix((x,0),(hp(w,1200),-12),(bp(B,1200,9000),-8),sec=5.6);out.append(loop(eq(x,(500,-10),(1200,-3),(2400,0),(5000,0),(9000,-3)),3.4,.5,.6))
 return out
@P.cue('white_off','one','engine',top=-18,max=4,cents=60,dB=1.,what='white fire tears off: a pop, rags, a wisp')
def white_off():
 out=[];g=np.random.default_rng(12)
 for i,(k,t,s) in enumerate(((182429,.12,.7),('usc_R28_38',62.92,.75),(187767,.02,.7),('usc_R28_38',9.,.7))):
  rag=SLS('nasa_sls_pad4',10.5+1.6*i,12.2+1.6*i,.9,2.2)[:n_(1.)];q=np.ones(len(rag));t0=.07
  while t0<.95:w=.03+.07*g.random();a=n_(t0);j=np.arange(a,min(len(q),a+n_(w)));q[j]*=1-np.hanning(len(j)+2)[1:-1]*(.55+.45*g.random());t0+=w+.02+.08*g.random()
  wisp=env(hp(bed('usc_Brst_Steam',9.2+.4*i,10.6+.4*i,.8),1300),.2,.1,.6)
  out.append(fade(mix((one(k,t,.6,s,tail=.6,fall=.3),0),(env(rag*q,.003,.06,.55),-2),(wisp,-16),kind='one',sec=1.05),.001,.4))
 return out
@P.cue('valve','one','mechanical',top=-26,slow=1,max=2,cents=40,dB=1.,what='a relief valve lets go of what is left in the lines')
def valve():
 out=[]
 for k,a,s,c in (('usc_Sub_Submarine_ballast_tubes_blowing_out_quic',.45,.9,386402),('usc_Sub_Submarine_ballast_tubes_blowing_out_quic',2.6,.8,345312)):
  x=bed(k,a,a+2.3,s)[:n_(2.2)];t=np.arange(len(x))/R;x=sweep(x,lambda t:3400*np.exp(-t/1.5)+500,2.6)+.25*lp(x,260);x=env(x,.012,.5,1.15);x*=1+.22*np.sin(2*np.pi*(9*t-1.6*t*t))*np.exp(-t/.8)
  out.append(fade(mix((x,0),(one(c,.07 if c==386402 else 1.84,.2,.6,tail=.5),-8),(one(c,.07 if c==386402 else 1.84,.2,.5,tail=.5),-15,1.75),kind='one',sec=2.1),.001,.4))
 return out
# The voice of the instruments for the second boost: one bar of iron, struck softly. Falling it says less, rising it says there is enough.
BAR=lambda s,sec=.5,soft=.004:fade(lp(hp(one(386116,.0,sec,s,tail=.8,fall=.34),160),2600),soft,sec*.6)
@P.cue('low','one','interface',top=-33,max=2,cents=0,dB=.5,what='two soft strokes on iron, falling: little is left')
def low():
 return [mix((BAR(s),0),(BAR(s*.842),-1,g),(one(364775,.63,.12,.5,tail=.6),-13),(one(364775,.63,.12,.45,tail=.6),-13,g),kind='one',sec=g+.5) for s,g in ((.40,.17),(.43,.1))]
@P.cue('ready','one','interface',top=-32,max=2,cents=0,dB=.5,what='a latch falls, and the same iron rises: there is enough. The second is full')
def ready():
 return [mix((one(386402,.07,.22,.7,tail=.5),-5),(BAR(.40,.6,.006),-2,.045),(lp(one(104370,.55,.5,1.1,tail=.7),900),-8,.03),kind='one',sec=.66),
  mix((one(386402,.07,.22,.6,tail=.5),-5),(lp(one(104370,3.89,.6,.9,tail=.7),900),-6,.02),(BAR(.40,.6,.006),-3,.05),(BAR(.50,.9,.006),0,.19),(BAR(.60,.9,.008),-8,.2),kind='one',sec=1.1)]
if __name__=='__main__':P.main()

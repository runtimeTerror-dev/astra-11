# The sea: open water, waves, what the hull does to it, the coast. python -I pipeline/sound/sea.py [cue ...]
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from worldlib import *
P=Pack('sea')
SURF='58002_66467';FAR='34705_39901';STORM='65330_75450'
@P.cue('sea','bed','environment',top=-36,rate=48000,what='deep wash, wind on water')
def sea():
 # heavy swell from a middle distance, the weight of a North Sea storm under it, whitecaps kept low
 a=raw(FAR,262,288);b=lp(raw(STORM,420,446),420);c=hp(raw('63160_72668',52,78),700)
 return [mix((a,0),(b,-1),(eq(c,(700,0),(4000,-3),(12000,-9)),-9),sec=24.5)]
@P.cue('wave','one','environment',top=-34,rate=48000,what='a crest that tips over',slow=True,hit=1.1)
def wave():
 # Single waves with the rise and the end they have by themselves; only what other waves lie before and behind them is taken away, and a little weight laid below.
 # Most come from one beach, recorded from some steps away: nearer ones are heard as somebody jumping into the water. (recording, second of the crest, speed, second of the weight, its level, tilt of the colour, from where it dies)
 o=[]
 for k,t,r,T,g,e,z in [(372020,8.6,1.,66.0,-14,0,.75),(372020,10.8,1.,102.0,-11,-2.5,.9),(372020,3.5,1.,47.0,-17,1,.9),(425072,9.82,1.,88.4,-13,0,.9),(372020,13.8,.94,114.0,-15,2.5,.9),(391974,20.0,1.,138.0,-14,0,.9),(372020,21.8,1.1,127.0,-17,3,.9),(425072,6.8,.82,75.0,-14,0,.9)]:
  p=1.1;x=speed(raw(k,t-p*r,t+3.*r),r);low=lp(speed(raw('61015_70140',T,T+2.4),.8),190);x=mix((x,0),(shape(put(4.,(low,p-.7,0)),(0,-20),(p,0),(p+1,-8),(3.4,-30)),g),kind='one',sec=3.95)
  x=eq(x,(150,0),(1000,0),(6000,e));x=sweep(x,(0,1800),(p*.7,6000),(p,18000),(p+.9,14000),(3.9,3500));o.append(fade(shape(hp(x,50),(0,-22),(p*.6,-7),(p,0),(p+z,-2),(p+z+1.,-12-20*(z<.8)),(3.95,-34)),.15,.9))
 return o
@P.cue('slap','one','mechanical',top=-24,rate=48000,what='water under the hull')
def slap():
 # single claps and gulps of water, a paddle for the smack, and a deep thump for the hull that takes it; the bow of a boat, heard through its wood, holds them together
 G=[(164591,.86,.45,.62),(164595,.92,.45,.7),(164595,1.38,.4,.8),(164591,.86,.45,.5),(164595,.92,.45,.55),(164591,.86,.4,.8),(164595,1.38,.4,.6),(164595,.92,.42,.85)];K=[316568,316593,316580,316570,316582,316574,316596,316579];U=[.29,3.16,6.16,8.82,11.1,13.66];B=[18.55,20.46,22.46,14.70,17.52,27.96,25.07,12.47];o=[]
 for i,(k,t,l,r) in enumerate(G):
  g=begin(speed(raw(k,t,t+l),r));p=begin(raw(K[i],0,.6),.2);t=begin(raw(400997,U[i%6]-.1,U[i%6]+.6),.1);h=notch(dehum(raw(100400,max(0,B[i]-.6),B[i]+.7),50,8),[158.,316.,445.,460.],6);h=h[n_(.58):]
  x=put(.6,(one(hp(p,120)),0,-1),(one(g),.012,[0,-2,-1,1,0,-3,0,-1][i]),(one(shape(lp(t,240),(0,0),(.1,-1),(.3,-16),(.6,-40))),.004,-5),(one(h),0,-10));o.append(tame(fade(shape(hp(x,55),(0,0),(.14,0),(.34,-10),(.6,-34)),.002,.15),19))
 return o
@P.cue('skim','bed','environment',top=-26,rate=48000,piece=(2,4),cross=.7,what='hiss and tear of water behind the craft')
def skim():
 # a waterfall seen from its edge has the tear of torn water, rapids give it a body; the flutter is that of a spray that is swept around
 by=raw(166544,.6,18.);a=raw(352902,.5,13.);b=raw(349068,2,14.5);c=raw(319220,.5,13.);d=raw(348818,3,15.5);k=raw(316744,0,1.6);w=lp(raw(205177,0,13),500)
 return [breathe(mix((eq(a,(120,-4),(400,0),(3000,2),(9000,1)),0),(c,-3),(w,-5),sec=12.3),by,.6),breathe(mix((eq(d,(150,0),(800,1),(4000,0),(9000,-3)),0),(b,-2),(lp(speed(a,.5),600),-4),(w,-6),sec=12.3),by[n_(3.):],.65)]
@P.cue('splash','one','environment',top=-22,rate=48000,kbps=64,what='water thrown up, and down again',slow=True)
def splash():
 # A jump into water and a second one behind it, the blow of a wave on rock below; then what was thrown up comes down (a stroke of the rocky shore from behind its blow, and foam), with single drops
 L=[(243519,1.0,.88,280220),(280220,.15,.94,316744),(243519,1.0,1.,280219),(316744,0,.92,250317),(250317,0,.88,316744),(280220,.15,1.12,391969)];K=[(392647,14.9),(391974,8.2),(333923,16.6),(391974,16.9),(391974,20.0),(425073,14.9)];o=[]
 W=[(-10,-5,-2,-9),(-9,-4,-3,-10),(-12,-3,-1,-12),(-10,-6,-2,-8),(-8,-4,-4,-9),(-9,-5,-2,-9)];foam=raw('44998_51128',44,60)
 for i,(k,a,r,k2) in enumerate(L):
  x=speed(begin(raw(k,a,a+1.7)),r);y=begin(raw(k2,1.0 if k2==243519 else 0,2.6 if k2==243519 else 1.6));t=[39.14,55.64,70.80,44.19,83.75,131.44][i];kb,sb=K[i];w=W[i]
  down=shape(hp(raw(SURF,t-.35,t+2.6),250),(0,-30),(.3,-9),(.7,-1),(1.1,0),(1.7,-7),(2.9,-36));white=shape(hp(foam[n_(2.1*i):][:n_(2.9)],1200),(0,-40),(.7,-10),(1.3,0),(2.9,-30))
  low=shape(lp(raw(kb,sb-.02,sb+1.6),190),(0,0),(.35,-4),(1.5,-32));drops=shape(hp(raw(243519,1.5,3.3),2200),(0,-26),(.45,0),(1.75,-22))
  z=put(3.2,(one(shape(x,(0,0),(.5,-4),(1.7,-26))),0,0),(one(shape(y,(0,-8),(.3,0),(1.5,-20))),.1+.03*(i%3),-4),(one(drops),.25,w[0]),(one(low),0,w[1]),(one(down),.12,w[2]),(one(white),.3,w[3]))
  o.append(tame(fade(shape(hp(z,34),(0,0),(1.4,-1),(2.4,-12),(3.2,-40)),.002,.5),19))
 return o
@P.cue('spray_glass','one','mechanical',top=-32,rate=48000,what='water on the pane')
def spray_glass():
 # drops on a windscreen and a window, thrown by the hand full: one blow, two, or a row of them, with the fine tail of a splash; the booming of the car round the first one is taken out
 g=hp(raw(369492,0,15.7),420,3);q=hp(raw(54964,.3,12.8),500,3);f=hp(raw(243519,1.0,3.6),2500);h=hp(raw(415236,0,10),900);w=[hp(begin(raw(k,0,.8),.25),700) for k in (316582,316596,316579,164593,164594,316581,186748,316570)];o=[]
 T=[.55,2.35,4.2,5.9,7.7,9.6,11.4,13.4]
 # when, how loud, and how fast each blow dies (s for 30 dB); how bright the whole is
 B=[[(0,0,.5)],[(0,-4,.2),(.16,0,.42)],[(0,0,.22),(.12,-3,.2),(.27,-6,.34)],[(0,0,.28)],[(0,-9,.25),(.1,-4,.25),(.22,0,.4)],[(0,0,.18),(.3,-5,.3)],[(0,-2,.6)],[(0,0,.14),(.09,-4,.14),(.2,-8,.2),(.33,-11,.25)]];E=[3,-2,0,5,-4,2,-6,1]
 for i,t in enumerate(T):
  a=begin(g[n_(t):n_(t+.75)],.35);b=g[n_((t+6.1)%14.5):][:n_(.66)];c=q[n_(1+i*1.35):][:n_(.66)];s=f[n_(.02+.2*(i%4)):][:n_(.66)];v=h[n_(i*1.1):][:n_(.66)]
  x=put(.66,(one(a),0,0),(one(b),.02,-2),(one(c),0,-1),(one(s),0,-5-(i%3)),(one(v),0,-6),(one(w[i]),0,[-3,-7,-1,-5,-8,-2,-9,-4][i]));y=0
  for u,d,l in B[i]:y=y+put(.7,(fade(x[:n_(.66-u)]*amp(-30*np.arange(n_(.66-u))/R/l),.0015,.1),u,d))
  o.append(tame(fade(eq(hp(y,350),(400,-E[i]),(1500,0),(6000,E[i])),.002,.1),19))
 return o
@P.cue('spray_hull','bed','mechanical',top=-30,rate=48000,piece=(2,4),cross=.7,what='water on the hull')
def spray_hull():
 # a tin roof, a windscreen and a window all the way, the roof of a car in the middle: drops on metal from inside. Single drops are held down, a bed must not be known by one of them
 a=raw(73260,.3,7.9);b=raw(415236,0,10);c=raw(369492,1,11.2);d=raw(54964,1,11.2);x=mix((b,0),(eq(c,(200,0),(2000,1)),-1),(d,-4),sec=10.)+put(10.,(level(fade(a,1.4,1.4),-23),1.2,-1));return [declick(lp(tame(hp(x,60),11.5,'bed',.7),8500,1),11)]
@P.cue('surf','bed','environment',top=-30,rate=48000,piece=(4.5,7.5),cross=1.6,what='far, wide, low')
def surf():
 # One long beach on a rocky coast, and the rumble of the same coast from farther off. Three beaches on top of each other had been in here: their waves filled each other's gaps, and from two hundred metres nothing was left but a rumble.
 # The pieces are longer than those of other beds, so that a wave stays whole; therefore the file is longer too, or they would come round.
 return [mix((raw('44998_51128',40,74.5),0),(lp(raw('44997_51127',60,94.5),220),-4),sec=34)]
ROCK=[(39.14,392647,14.9,425072,6.0),(55.64,391974,8.2,333923,6.9),(70.80,333923,16.6,425074,5.6),(44.19,391974,16.9,333923,18.2),(83.75,391974,20.0,425072,9.0),(131.44,425073,14.9,392647,14.0),(106.89,333923,5.4,425073,13.6),(133.59,391974,12.1,425074,6.4)]
@P.cue('breaker','one','environment',top=-24,rate=48000,what='rise, fall, burst on rock, run back',slow=True,hit=1.9)
def breaker():
 # It rises (a wave from the side), falls and bursts on rock (24 bits from a rocky shore), booms in a hollow, and runs back over pebbles while the foam dies
 o=[];peb=raw(245674,0,4.4);roll=raw(164764,3,18.4);D=[47.0,66.0,102.0,88.4,114.0,127.0,138.0,75.0]
 for i,(t,k,s,k2,s2) in enumerate(ROCK):
  hit=1.9+.12*(i%3);body=raw(SURF,t-hit,t+4.4);body=shape(body,(0,-24),(hit*.5,-13),(hit-.25,-6),(hit,0),(hit+.7,-1),(hit+1.6,-7),(hit+3,-18),(hit+4.4,-32))
  rise=raw(k2,max(0,s2-1.4),s2+2.4);rise=sweep(shape(rise,(0,-32),(1.,-10),(hit-.1,0),(hit+.5,-12),(3.6,-40)),(0,350),(hit*.6,1500),(hit,7000),(3.6,1500))
  bang=raw(k,s-.1,s+2.4);low=shape(lp(speed(bang,.5),150),(0,0),(.7,-2),(2.6,-30));bang=shape(bang,(0,-8),(.1,0),(.8,-4),(2.4,-32));cave=shape(lp(raw('61015_70140',D[i]-.2,D[i]+2.4),260),(0,-10),(.3,0),(2.5,-28))
  a=n_(1.3*i%10);n=n_(3.6);st=np.concatenate([speed(peb,.85),speed(peb,.7)]);back=mix((hp(roll[a:a+n],450),0),(hp(st[n_(.35*i):][:n],300),-1),(hp(raw(333923,[6.4,18.6][i%2],[10.0,22.2][i%2]),900),-3),kind='bed');back=shape(sweep(back,(0,3000),(1.4,10000),(3.5,3000)),(0,-34),(1.,-7),(1.8,0),(2.6,-5),(3.6,-36))
  # how much of each: some only fall, some hit the rock, some boom in the hollow, some are mostly the water that runs back
  r_,b_,l_,c_,w_=[(-7,-4,-7,-7,-9),(-4,-9,-9,-12,-6),(-10,-1,-5,-9,-12),(-7,-6,-8,-3,-9),(-5,-3,-12,-12,-7),(-9,-7,-3,-5,-13),(-6,-10,-8,-8,-5),(-8,-2,-8,-4,-11)][i]
  x=put(6.6,(one(body),0,0),(one(rise),0,r_),(one(bang),hit-.1,b_),(one(low),hit-.03,l_),(one(cave),hit-.1,c_),(one(back),hit+1.0,w_))
  o.append(tame(fade(shape(hp(x,28),(0,0),(4.6,0),(6.6,-28)),.2,.8),19))
 return o
if __name__=='__main__':P.main()

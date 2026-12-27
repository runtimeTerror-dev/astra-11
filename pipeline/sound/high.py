# High up: the hull in heat, thin air, and orbit. python -I pipeline/sound/high.py [cue ...]
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from worldlib import *
P=Pack('high')
@P.cue('heat','bed','mechanical',top=-34,rate=48000,what='hull in heat: ticking, stretching, a low hiss',allow={'cut':'a groan of the ship begins at once; the hum of the hull below it runs on, so it is no cut'})
def heat():
 # The groans of a ship's hull at seven tenths of their speed; over them single ticks of thin metal, each at its own speed, half a second apart and never regular; very little hiss, slowed to half.
 # Twenty seconds of it: in the first twelve one groan came back every few seconds and could be learnt
 T=[(340523,t) for t in (.25,.94,1.16,2.1,2.97,3.92,4.81,5.71,6.52,7.42)]+[(125343,t) for t in (.3,1.9,3.6,3.75,3.95,4.15,6.9)];q=np.random.default_rng(4);L=[];t=.1
 while t<19.3:
  k,s=T[q.integers(len(T))];r=.7+.9*q.random();x=lp(hp(speed(raw(k,max(0,s-.02),s+.3),r),600),4000+4000*q.random());L.append((one(fade(begin(x,.2,.003),.003,.072)),t,-9*q.random()));t+=.2+.85*q.random()**1.4
 a=hp(even(lp(speed(raw(73257,4.5,20),.7),3000),.75,.8,9),45);h=lp(speed(raw(327534,4,12.6),.42),2500)
 return [declick(tame(even(mix((a,0),(put(19.8,*L),-6),(h,-20),sec=19.6),.5,.5,8),13,'bed',.6),11)]
@P.cue('thin','bed','environment',top=-46,rate=48000,what='hardly there, very high and very low')
def thin():
 # a soft wind that is nearly over; far below it the lowest of a storm, far above it the finest of another
 s=raw(337692,.4,8.8);s=np.concatenate([s[:-n_(.05)],s[::-1][n_(.05):],s])[:n_(21.5)];w=raw('55629_63589',60,82)
 return [mix((even(s,.7,1.2,9),0),(lp(w,110),-7),(breathe(hp(raw('G56_18',5,27),4500),w,.7,((20,250),(250,1500),(1500,9000)),2),-15),sec=20.6)]
@P.cue('orbit','bed','mechanical',top=-42,rate=24000,piece=(4,7),cross=1.2,what='the machine and nothing else',allow={'lines':'a machine hums; its hum lies on A, a note of the score'})
def orbit():
 # The breath of a heating plant and the air in a submarine, their mains hum held down to a quarter; under it the motor of a submarine's compressor, a little slower, so that its turns (18.68 a second) are a comb on A, and the slow beat of a big drum in a factory, 72 a minute.
 # From outside the engine lets through what lies below 420 Hz, in a vacuum: a hum alone is a gong there, a rhythm stays a machine. Of the motor only what lies below 160 Hz: its throb above that is a helicopter in the seat
 c=lp(wander(shuffle(speed(raw('G45_16',6.6,20.2),13.75/18.68),21.2,(4.,6.),1.4,2),.002,2.1,3),160);d=hp(lp(raw('Ind_Large_machine',1,30),900),30)
 r=55/60.05;t,b=split(raw(326986));h=wander(shuffle(speed(b+t*.25,r),23,(3.,4.5),1.2,2),.002,1.6,1);t2,b2=split(raw('G45_22',4,27));s=wander(speed(b2*.7+t2*.25,r),.002,2.1,2)
 return [mix((h,0),(s,-4),(c,-3),(d,-3),sec=20.6)]
if __name__=='__main__':P.main()

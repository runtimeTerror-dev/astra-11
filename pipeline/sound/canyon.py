# The canyon: wind that blows over edges and sounds hollow below them. python -I pipeline/sound/canyon.py
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from worldlib import *
P=Pack('canyon')
@P.cue('wind_canyon','bed','environment',top=-34,rate=24000,what='hollow, one or two resonances that wander')
def wind_canyon():
 # A whistle over an edge at a little under half and at three quarters of its speed: two notes that wander past each other between 200 and 700 Hz. With it wind in a ruin, wind in wires, real gusts, and the slow body of a storm below.
 # Nothing in it lies above 10 kHz: 24 kHz are enough
 a=raw(45642,0,11.2);a=np.concatenate([a[:-n_(.05)],a[::-1][n_(.05):]]);low=dehum(speed(a[:n_(11.3)],.455),35,3);mid=speed(a[n_(3.):n_(21.6)],.74);ruin=shuffle(raw(69509,.1,9.6),25,(3,4.5),1.2,1);g=raw(352421,2,11);g=np.concatenate([g,g[::-1],g])[:n_(25)]
 return [lp(hiss(mix((low,1.5),(mid,-.5),(ruin,-3.5),(raw('71909_83976',30,55),-4),(g,-4.5),(lp(raw('55629_63589',20,45),200),-9),sec=24.6),3600),8000,2)] # a ping near 7 kHz came with the ruin
if __name__=='__main__':P.main()

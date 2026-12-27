# The pack `jump`: the drives gather, the leap, the voyage, the arrival, the counter thrust. `python -I pipeline/sound/jump.py [cue ...]`
# Why each recording was chosen stands in choices.md. Times are seconds of the raw recordings.
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from lib import *
P=Pack('jump')
PAD_,F22='nasa_falcon_landing_pad',478567
def slide(x,f0,f1,sec,law=1.,slope=18.):
 """a low-pass that slides from f0 to f1 Hz within sec seconds, down or up"""
 X=stft(mono(x),2048);t=np.arange(len(X))*512/R;c=f0*(f1/f0)**(np.clip(t/sec,0,1)**law);f=np.fft.rfftfreq(2048,1/R)[None];return istft(X*amp(-slope*np.maximum(0,np.log2(np.maximum(f,1)/c[:,None]))),len(x),2048)
def sides(f,low=130.):
 """two different stretches left and right, one common ground below `low` Hz: wide, and still there in mono"""
 a,b=f(0),f(1);n=min(len(a),len(b));a,b=a[:n],b[:n]*np.sqrt((a**2).mean()/((b[:n]**2).mean()+EPS));g=lp(a,low,2,True);return np.stack([hp(a,low,2,True)+g,hp(b,low,2,True)+g],1)
@P.cue('gather','ramp','engine',top=-24,rate=48000,what='four voices that become one, held at any point: 0 is the first breath, 1 the moment before the leap')
def gather():
 # The rising and falling into step is done by the four shafts themselves. This is the force behind them: the ground shakes, a jet's exhaust opens, an electric load whose hum climbs an octave, at last a jet in full burner.
 # No single event in it, or the grains would repeat it as long as somebody waits.
 sec=8.;N=n_(sec);t=np.arange(N)/N
 def side(i):
  rum=lp(even(bed('usc_G43_11',5+13*i,15+13*i,.95),1,.8),220)[:N];jet=slide(lively(even(bed('usc_G10_04',30-8*i,38-8*i,.8),1,1.),1.5)[:N],300,6000,sec);arc=warp(even(raw('Arc_Huge',142+4*i,178),1,.4),np.cumsum(.5+.55*t));full=slide(lively(even(bed(F22,(61,82.5)[i],(68.5,90.)[i],.85),1,1.),1.6)[:N],300,11000,sec)
  k=min(len(rum),len(jet),len(full),N);return mix((rum[:k],0),(jet[:k],0),(arc[:k],-7),(full[:k]*t[:k],-4))
 return even(sides(side),1,.8,30,True),np.linspace(0,1,801)
@P.cue('leap','one','engine',top=-11,what='the deepest blow of the game')
def leap():
 # A booster of 25 tons comes back through the sound barrier over the microphones of its own landing pad; below it a long tube struck at 38 Hz and a far explosion at 22 Hz; behind it the ballast tank of a submarine that empties, sinking away.
 def one_(i):
  boom=lambda c:one(PAD_,10.6,2.9,.8,ch=c,tail=.5);wall=lambda c:one('nasa_falcon_landing_causeway',22.4,3.2,.7,ch=c,tail=.5)
  if not i:return lambda c:mix((boom(c),0),(one(378558,.05,4.,1.,tail=.4,pre=.01),0),(slide(even(bed('blowing_out_quic',.4+.2*c,4.4+.2*c,.95-.03*c),.7,.8),7000,150,2.2),-5,.03),(one((251759,182429)[c],(.02,.12)[c],1.5,.6,tail=.5),-2),kind='one',sec=4.)
  return lambda c:mix((wall(c),0),(one('vcsl_Bass_Drum_2_bassdrum_hit_ff',.02,4.,.8,tail=.4),1),(one(149966,.02,3.5,.9,tail=.5,pre=.01),1),(slide(even(bed('usc_G10_04',(12,24)[c],(15.2,27.2)[c],.75),.6,.8),6000,120,2.4),-6,.02),(one((182429,251759)[c],(.12,.02)[c],1.5,.55,tail=.5),-2),kind='one',sec=4.)
 return [fade(sat(sides(one_(i),160.),4,.5),.001,1.6) for i in range(2)]
@P.cue('sail','bed','environment',top=-34,rate=24000,kbps=48,what='deep moving air, one high thread')
def sail():
 # Air that a cave by the sea breathes in and out, slowed, without the slapping of the water; far above it the cables of a bridge in the wind, two stretches one after the other.
 air=lp(chain(*[even(bed('aporee_62602',a,b,.7,c),.8,1.2,14) for a,b,c in ((85.8,91.2,0),(17.6,24,1),(48,55.5,0))],cross=1.5),1800);thread=hp(chain(*[even(bed('aporee_54141',a,b,1.),1,2,14) for a,b in ((17.5,30),(63,75))],cross=2),700);k=min(len(air),len(thread),n_(20))
 return [mix((air[:k],0),(thread[:k],-12),sec=k/R)]
@P.cue('drop','one','engine',top=-13,what='blow, hull rings out, vapour')
def drop():
 hall=lambda s:one(372901,.02,5.,s,tail=.35)
 L=[lambda c:mix((one('blowing_out_expl',14.03,4.8,.9-.02*c,tail=.4),0),(hall(.6-.03*c),-1),(one(PAD_,10.6,2.5,.9,ch=c,tail=.5),-1),(slide(bed(174628,2.1+c,7.2+c),14000,1500,4.),-14,.05),kind='one',sec=5.),
  lambda c:mix((one('blowing_out_expl',26.9,4.8,.8-.02*c,tail=.4),0),(hall(.5-.03*c),-1),(lp(one('nasa_falcon_landing_causeway',13.4,2.5,.8,ch=c,tail=.5),6000,4),-1),(one(149966,.02,3.,1.1,tail=.5,pre=.01),-3),(slide(bed(405407,.13,1.7,.45),14000,900,3.),-13,.02),kind='one',sec=5.)]
 return [fade(sat(sides(f,160.),4,.5),.001,2.) for f in L]
@P.cue('reverse','bed','engine',top=-20,rate=24000,what='the drives push against the way')
def reverse():
 # A jet in full burner at not quite two thirds of its speed, over it one that crackles, and the wind that beats against a microphone: it pushes against something.
 return [mix((lively(even(bed(F22,18.6,26.4,.6),1,1.5),1.6),0),(lively(even(bed(276291,5,11.6,.5),1,1.),1.6),-4),(lively(lp(bed(382591,1.5,14.5),260),1.8),-4),(lp(hp(lively(bed('dvids_833680',101,112.5,.88,0),1.6),1500),7000,3),-11),sec=12.5)]
if __name__=='__main__':P.main()

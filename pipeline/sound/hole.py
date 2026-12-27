# The hole: the gas of the disk on the hull, threads of it that go by, the field in the metal, the tide in the frame, and what lies below everything. python -I pipeline/sound/hole.py [cue ...]
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from worldlib import *
P=Pack('hole')
HOOKS='Barrage_of_hooks';WIRE='71909_83976';BRIDGE='54141_61884'
@P.cue('gas','bed','environment',top=-19,rate=48000,piece=(2,4),cross=.7,what='gas against the hull in three densities')
def gas():
 # The threads in it are the only sound of a plasma there is: what an antenna near the pole hears of particles in the field of the Earth, at a quarter of its speed. Around them fire that is blown, a steam eruption, launch noise; all of it laid over the blow on a steel barrel, so that it rings with the hull it meets
 h=lambda a:bp(speed(raw(HOOKS,a,a+3.9),.25),160,3500);spray=raw(166544,.5,17.4);g=raw('G43_13',58.4,73.4);f=even(raw(33943,3.8,10.5),.8,2.);f=chain(f,speed(f[::-1],.72),cross=1.2,alike=.5);S1=((60,300),(300,1200),(1200,6000))
 a=runs(hull(mix((hp(f,300),0),(h(14.6),-5),(hp(speed(spray[:n_(13)],.85),260),-7),sec=14.8),340496,0,1.2,-3,sec=.9),5,7,.3,.8)
 b=breathe(hull(mix((speed(g,.95),0),(h(44.2),-4),(raw(WIRE,40,55.5),-5),(hp(f,300),-8),sec=14.8),340496,0,1.2,-3,sec=.9),np.abs(h(49)),.5,S1,5,4)
 c=runs(hull(mix((tame(lp(speed(raw('nasa_sls_pad2',34,43),.6),9000,1),13,'bed',.6),0),(raw('BlackGrowler',22,37),-5),(g,-1),(lp(raw('63878_73647',20,35),160),-6),(h(98.6),-9),sec=14.8),340567,0,1.4,-4,sec=.9),11,6,.22,.95)
 return [declick(tame(even(x,e,.7,6),t,'bed',.8),11) for x,t,e in ((a,16,.5),(b,16,.4),(c,15,.2))]
@P.cue('strand','one','environment',top=-22,rate=48000,what='a thread of the disk goes by',slow=True,hit=.8)
def strand():
 # torches swung past a microphone, jets at two and three times their speed, wind that a window lets in, and a plasma wave; all of them nearest at the same moment
 torch=raw(249809,0,4.35);win=raw(204347);W=[(.0,.62),(.8,1.68),(1.62,2.62),(2.5,3.38),(3.25,4.33)];V=[(.1,2.4),(4.4,6.6),(8.9,11.3),(11.6,14.0)];J=[(251961,7.4),(251962,9.2),(251963,6.2)];H=[15.4,44.6,98.6,144.,205.2,211.6,247.,50.1,15.6,144.4];o=[]
 for i in range(10):
  a,b=W[i%5];t=hp(speed(torch[n_(a):n_(b)],[.5,.62,.55,.7,.58,.8,.72,.9,.78,.66][i]),[45,70,55,90,60,120,80,70,110,65][i]);a,b=V[(i*3)%4];w=split(speed(win[n_(a):n_(b)],[1.1,.8,1.4,1.,1.7,.7,1.25,.9,1.5,1.15][i]));w=w[1]+w[0]*.25;k,p=J[i%3];j=speed(raw(k,p-2.6,p+2.6),[2.4,1.9,3.,2.1,2.7,3.4,1.7,2.9,2.2,2.6][i]);h=speed(raw(HOOKS,H[i],H[i]+.75),.35)
  L=len(j)/R;x=meet(2.1,.8,(shape(j,(0,-16),(L*.5,0),(L,-18)),0),(t,[-1,-3,0,-4,-2,-5,-1,-3,-4,-2][i]),(shape(w,(0,-20),(len(w)/R*.4,0),(len(w)/R*.7,-6),(len(w)/R,-40)),[-7,-10,-6,-9,-5,-11,-8,-6,-9,-7][i]),(bp(h,150,3000),-11))
  o.append(fade(shape(hp(x,34),(0,-26),(.45,-9),(.74,0),(.9,0),(1.4,-12),(2.1,-40)),.05,.4))
 return o
@P.cue('field','bed','mechanical',top=-28,rate=24000,what='metal that sings',allow={'lines':'metal that sings is made of lines; they lie on D, A and E','line':'the strongest line is the E, A or D of the score'})
def field():
 # A steel bridge in the wind hums E, A and A by itself; every band of it is moved the last few cents. Wind in wires rings on the same notes; a gong gives a little D and A below
 f=lambda r:speed(raw(BRIDGE,10,10+22.*r),r);br=lp(f(82.407/82.),150)+bp(f(220/222.7),150,320)+bp(f(440/430.7),320,900)*1.6
 g=notch(raw(155462,.5,11.5),[278.3,282.7,416.,549.3,629.9,832.,937.5],6);g=lp(even(g,1.,.7,30),500);G=shuffle(speed(g,73.416/73.2),21.4,(3.5,5.),2.,3)
 w=sing(raw(WIRE,60,81.5),15,30,lo=140,hi=1400);c=sing(speed(raw('GIRDERS',3,14),.5),12,34,lo=70,hi=900)
 return [even(mix((br,0),(w,-2),(c,-7),(G,-12),sec=20.8),.4,1.2,6)]
@P.cue('tide','one','mechanical',top=-22,rate=16000,what='space pulls at the frame',slow=True,hit=1.8,allow={'lines':'steel that groans is made of lines','flat':'a wave of 40 Hz is that round at its top'})
def tide():
 # A door as big as a house, the frame of a ship and the hatch of a submarine groan at two fifths of their speed: heavy enough for the ribs of the craft. An earthquake at half its speed leans on each of them, and the longest of the groans answers from further away
 L=[('R29_47',45.35,.42,2.4),('R29_47',56.6,.42,2.4),('G27_11',18.75,.46,2.6),('R29_47',23.8,.40,2.3),('G27_11',51.0,.44,2.5),('G45_30',.9,.40,1.65)];o=[];q=raw('G43_11',4,34)
 for i,(k,t,r,s) in enumerate(L):
  a=speed(raw(k,t,t+s),r);a=lp(hp(dehum(a,60*r,5),34),[1500,1700,1300,1400,1200,1600][i]);p=lp(speed(q[n_(4*i):][:n_(3)],.5),110,1);b=lp(speed(raw('R29_47',[48.6,57.,47.4,48.,45.6,56.9][i],[51.,59.4,49.8,50.4,48.,59.3][i]),[.36,.42,.42,.32,.4,.38][i]),800)
  u=[1.7,1.5,1.9,1.6,2.0,1.8][i];x=put(5.7,(one(shape(a,(0,-22),(u,0),(u+1.4,-3),(4.4,-14),(5.6,-34))),0,0),(one(shape(p,(0,-20),(u,0),(u+.8,-3),(5.6,-30))),0,-5),(one(shape(b,(0,-34),(u+.4,-4),(u+1.2,0),(5.6,-28))),0,-8));o.append(fade(hp(x,24),.25,1.2))
 return o
@P.cue('edge','bed','mechanical',top=-24,rate=16000,what='below everything: the last way down',allow={'flat':'a wave of 40 Hz is that round at its top','lines':'the hum of the stairwell is the D and the A of the score'})
def edge():
 # The stairwell of a lighthouse in a storm hums on 36.6 and 54 Hz, D and A; only that is taken, for what it sings at 240 Hz is heard as a whale. An earthquake at half its speed, the tremor of Etna, and far off the roll of a volcano, which is all that a small speaker has of it
 a=bell(lp(raw('72709',10,31.5),120,2),47.5,-5,.12);b=lp(hp(speed(raw('G43_11',6,17),.5),17),110,1);c=lp(raw('63878_73647',20,42),105,2);d=lp(speed(raw('58757_67414',150,166),.72),350)
 return [hp(even(mix((a,-1),(b,0),(c,-4),(d,-9),sec=20.8),.5,1.,6),18)]
if __name__=='__main__':P.main()

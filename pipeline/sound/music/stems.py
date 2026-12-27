# The score. Twelve pieces of 84 s that fit over one another at any moment, see README.md for the thought behind them.
# Which notes who may play, so that no two stems ever quarrel: floor D (and a breath of A). strings, swell D E G A. metal, thread D E A. organ, voices, glass, home D E Fs G A B. dark and call F, and dark alone Bb.
# Who lives where: floor 25 to 75 Hz and its own overtones, strings from 70, everybody else from 110 up.
from kit import *
from kit import _spec,_gain
SEC=84.;S0=10. # a sheet begins S0 seconds early: whoever is in the middle of a bow at second 0 has begun before
FAM=dict(cello='Cello_Section/susvib',viola='Viola_Section/susvib',violin='Violin_Section/susVib',bass='Solo_Contrabass/Sus(NV|Vib)',tremolo='_Section/[tT]rem/',growl='Contrabass/Trem',pedal='Quiet_Pedal',pipe='Pipe_Organ/Quiet/',open='Pipe_Organ/Loud/',ren8='Organ/8ft',ren4='Organ/4ft',
 horn='F_Horn/sus',mute='F_Horn/mute',tuba='Tuba/sus',trombone='Trombone/sus',bassoon='Bassoon/sus',clarinet='Clarinet/susLong',flute='Flute/susNV',recorder='Recorder/Sustain',vibes='Vibraphone/Bowed',glass='Glasses/Sustains',psaltery='Psaltery',solo='Solo_Violin/Arco')
TRUE,HALF,QUARTER=(.8,1.22),(.4,.61),(.2,.31) # tape speeds. At half speed everything sinks by an octave, takes twice as long and seems twice as large
def who(fam,f,at=TRUE,v='1'):
 """the notes of an instrument that give the pitch f at a speed within `at`, v: which of its loudnesses"""
 f=hz(f) if isinstance(f,str) else f;L=[k for k in pick(FAM[fam],f/at[1],f/at[0]) if not re.search(r'_v\d',k) or re.search(rf'_v[{v}]',k)]
 if not L:raise ValueError(f'{fam} has nothing for {f:.1f} Hz at {at}')
 return L
def wave(T,at=0,deep=-9):
 """how a held note breathes: full at second `at` and every T seconds after, `deep` dB lower in between"""
 return lambda t:deep*np.abs(np.sin(np.pi*(t-at)/T))**1.5
def crest(f):
 """where a recorded swell is at its loudest, in seconds"""
 x=mono(read(f'{RAW}/{f}'));e=nd.uniform_filter1d(x**2,n_(.6));return float(e.argmax()/R)
class Page:
 """an empty sheet and those who write on it, times counted from the start of the stem"""
 def __init__(s):s.o=sheet(SEC+S0+16,0);s.k=0
 def play(s,fam,f,a,b,at=TRUE,v='1',loud=None,swell=None,**k):
  """swell: (T, at, deep) of wave(). With the level the colour changes: near the top of a wave the louder notes of the instrument are taken, as a player would"""
  s.k+=1;k.setdefault('seed',s.k)
  if swell:
   w=wave(*swell);k['shape']=(lambda w,h:lambda t:w(t)+h(t))(w,k['shape']) if 'shape' in k else w
   if loud:k.setdefault('glow',lambda t:np.clip(.85+1.1*w(t)/abs(swell[2]),0,1))
  if loud:k['bright']=who(fam,f,at,loud)
  for c in('glow','bend','shape'):
   if c in k:k[c]=(lambda h:lambda t:h(t-S0))(k[c])
  section(s.o,who(fam,f,at,v),f,a+S0,b+S0,**k);return s
 def lay(s,f,t,**k):lay(s.o,f,t+S0,**k);return s
def cut(x,low=0):
 """the stem itself, out of the sheet. low: nothing below that many Hz. It comes last, because a tape makes low tones out of the distance between two high ones"""
 return (hp(x,low,3) if low else x)[n_(S0):n_(S0+SEC)]
def floor():
 """What the scene stands on: a sixteen foot pipe and double basses an octave below where they were played. It breathes like a sleeper, never evenly"""
 P,Q=Page(),Page()
 for a,b,d in((-9,25,-3),(19,50,-5),(45,73,-3),(67,97,-4)):P.play('pedal','D1',a,b,HALF,n=3,dB=d,up=8,down=8,cents=1.5,breath=2,wide=.15,narrow=.2,bow=(9,16),cross=(2,4))
 for a,b,d,w in((-9,18,0,(19,2)),(11,40,1,(17,25)),(33,62,0,(21,48)),(55,82,1,(18,68)),(75,97,0,(19,90))):P.play('bass','D1',a,b,(.45,.95),v='1',loud='3',n=5,dB=d,up=6,down=7,cents=3,breath=3,wide=.3,narrow=.3,swell=(*w,-8))
 for a,b,d,w in((-9,23,-3,(15,9)),(16,44,-1,(18,31)),(39,68,-3,(16,54)),(61,97,-2,(19,78))):Q.play('bass','D2',a,b,v='1',loud='3',n=5,dB=d,up=7,down=8,cents=3,wide=.6,swell=(*w,-9))
 # What fills the room between a hundred and three hundred hertz belongs to the others. The bow is still there, far above.
 return cut(tape(eq(P.o+stand(Q.o,'hall',wet=-9,cut=110,top=2500),(30,1),(76,0),(98,-7),(125,-11),(240,-11),(420,-6),(1500,-3)),-20,1.))
def strings():
 """Four voices of a very large, very soft orchestra. One of them moves at a time, every note is held for some twenty seconds and swells and sinks in its own time, like the sea. A third of the desks play at half speed"""
 P=Page();k=dict(up=5,down=6,late=2.)
 for f,a,b in(('D2',-9,25),('G2',22,45),('A2',42,65),('D2',62,97)):P.play('bass',f,a,b,n=3,dB=-7,loud='3',swell=(16,4,-8),**k).play('cello',f,a,b,(.4,1.2),n=4,dB=-7,swell=(16,5,-8),**k)
 for f,a,b in(('A2',-9,21),('D3',18,50),('E3',47,69),('A2',66,97)):P.play('cello',f,a,b,n=6,dB=-1,loud='3',swell=(13,9,-9),**k).play('viola',f,a,b,HALF if f!='A2' else (.4,.85),n=3,dB=-6,swell=(13,8,-7),**k)
 for f,a,b in(('E3',-9,30),('A3',27,47),('G3',44,62),('E3',59,97)):P.play('viola',f,a,b,n=6,dB=-2,loud='2',swell=(15,1.5,-10),**k).play('violin',f,a,b,HALF,n=3,dB=-7,swell=(15,2,-8),**k)
 for f,a,b in(('A3',-9,19),('E4',16,46),('D4',43,72),('A3',69,97)):P.play('violin',f,a,b,(.7,1.35),n=6,dB=-7,loud='2',swell=(17,12,-13),**k).play('violin',f,a,b,HALF,n=3,dB=-11,swell=(17,12,-9),**k)
 return cut(tape(stand(P.o,'vault',wet=-5,cut=170,top=7500),-22,1.))
def metal():
 """Gongs, scraped and rolled, at a half to a quarter of their speed, the wash of a cymbal under them and two bowed bars far inside. No bowed cymbal: that slow, it howls like a siren"""
 P=Page();k=dict(late=3,cents=3,cross=(1.5,3.5),bow=(6,13),up=8,down=10,breath=3)
 def gong(f,t,s,d,p,skip=.8,up=9,down=9,top=False):
  """top: t is when it is loudest"""
  f=pick(f)[0];P.lay(f,t-(crest(f)-skip)/s if top else t,part=(skip,NOTES[f]['sec']-.2),speed=s,dB=d,up=up,down=down,pan=p,cut=110,narrow=.8)
 for f,t,s,d,p in(('gong_scrape_mf',-9,.3,0,-.4),('gongscrape_pp',7,.26,-1,.3),('gong_scrape_mf',13,.36,0,.6),('gongscrape_pp',28,.24,-1,-.6),('gong_scrape_mf',36,.27,0,-.1),('gongscrape_pp',52,.3,-2,.5),('gong_scrape_mf',59,.33,-1,-.5),('gongscrape_pp',74,.26,-1,.2)):gong(f,t,s,d,p)
 for f,t,s,d,p in(('gong_roll_long_f.wav',4,.5,-5,.2),('gong_roll_medium_f.wav',36,.4,-5,-.3),('gong_roll_long_f.wav',68,.42,-5,0)):gong(f,t,s,d,p,up=9,down=14,top=True)
 for f,t,s,d,p in(('susCymb1_roll_mp1_nloop',-9,.5,-10,-.5),('susCymb2_roll_pp1_nloop',36,.5,-10,.5),('susp_hit_softmall_roll5',55,.5,-10,0)):gong(f,t,s,d,p,up=9,down=12)
 for f,a,b,at,w in(('D3',-9,31,QUARTER,(17,6)),('A3',20,56,(.2,.52),(14,31)),('D3',46,97,QUARTER,(17,58)),('E4',62,97,QUARTER,(15,73))):P.play('vibes',f,a,b,at,n=3,dB=-10,swell=(*w,-9),**k)
 return cut(tape(stand(hp(P.o,120,3),'vault',wet=-3,cut=150,top=8000,seed=5),-20),110)
def organ():
 """An old organ in the next room: soft flutes of two instruments that are a few cents apart. Four chords without a third that asks for anything, and after each one hears the room"""
 P=Page();k=dict(late=1.5,cents=3,breath=1.5,bow=(5,9),cross=(1.2,2.5),up=5,down=6)
 for L,a,b in((('D3','A3','Fs4','A4'),-9,19),(('D3','B3','E4','A4'),21,44),(('G3','D4','Fs4','B4'),46,67),(('D3','A3','Fs4','D5'),69,97)):
  for i,f in enumerate(L):
   e=i*1.;d=(0,-1,-3,-6)[i];P.play('pipe',f,a+e,b+e*.6,(.75,1.3),n=2,dB=d,**k).play('ren8',f,a+e+.7,b+e*.6,(.75,1.3),n=2,dB=d-2,**k).play('ren4',2*hz(f),a+e+2,b-2,(.75,1.3),n=1,dB=d-14,**k)
 return cut(tape(stand(hp(P.o,120,3),'vault',wet=-3,cut=130,top=7000,seed=7),-22,1.),110)
FAR=(('flute',HALF,-1,3),('recorder',HALF,-1,3),('viola',(.7,1.4),0,6),('horn',(.6,1.4),-5,3)) # an instrument, its tape speed, dB, how many
def humming(P,f,a,b,dB,who_=FAR,**k):
 """The far voices. No choir is free of rights, and violas behind the filter of a mouth were heard as a synthesizer. Flutes and recorders at half speed hum an octave below themselves, all breath, and violas and horns behind them make them many"""
 for fam,at,d,n in who_:
  try:P.play(fam,f,a,b,at,n=n,dB=dB+d,**k)
  except ValueError:pass
def voices():
 """Someone hums, far away and not in one place. Every note comes, stays for a breath or two and goes, and there is always one that has not gone yet"""
 P=Page();k=dict(late=1.5,up=5,down=7,bow=(3.5,7),breath=2)
 for f,a,b,d,w in(('D3',-9,33,0,(14,4)),('A3',-6,24,-1,(12,10)),('E4',7,31,-5,(13,18)),('G3',24,54,-1,(15,37)),('D4',19,49,-2,(13,31)),('B3',41,66,-3,(12,54)),('D3',46,97,0,(16,61)),('A3',58,97,-1,(14,75)),('Fs4',34,60,-7,(12,46)),('E4',62,88,-5,(13,70)),('A4',68,86,-9,(14,77))):humming(P,f,a,b,d,swell=(*w,-11),**k)
 return cut(tape(stand(hp(P.o,120,3),'vault',wet=0,cut=150,top=6500,seed=9),-22),110)
def breath():
 """Air: what is left of flutes and recorders when their tone is taken out, the wind chest of an organ, and pipes that almost speak. In and out, six to twelve seconds each"""
 g=np.random.default_rng(12);n=n_(SEC+S0+16);A=[]
 for i,f in enumerate(pick(FAM['flute']+'.*_(C3|E3|A3|C4)_v1')+pick('Recorder_Sus_(D3|E3|D4|Fs4)_')):x=note(f).x;x=soxr.resample(x,2*R,R/(.5,.62,.8)[i%3],'HQ').astype(float);r=split(x,4096,5)[1];A.append(put(hp(r,150),-23))
 w=put(hp(split(note(pick('Rode_Blower')[0]).x[::2].astype(float),8192,4)[1],150),-23);bed=np.zeros((n,2))
 for c in(0,1):
  for i,a in enumerate(A):bed[:,c]+=shuffle(mono(a),n/R,(2,4.5),1.2,seed=40+i+100*c)*amp(wander(n,6,g,-12,0))
  bed[:,c]+=shuffle(mono(w),n/R,(4,8),2,seed=90+c)*amp(4)
 o=bed*amp(-9)
 n_1,m,X,F=_spec(bed)
 for f,d in(('D3',-4),('A3',0),('D4',0),('E4',-5),('A4',-3),('D5',-8),('A5',-13)):
  # A pipe that almost speaks: a narrow window in the noise, wide enough to stay air.
  c=hz(f);y=sfft.irfft(X*_gain(lambda q:-10*np.log10(1+((q/c-c/q)*9)**2),F)[:,None],m,axis=0)[:n];o+=y*amp(d+9+wander(n,7,g,-14,2))[:,None]
 t=0;e=np.zeros(n//960+1)
 while t<len(e):k=int(50*g.uniform(9,17));q=min(k,len(e)-t);e[t:t+q]=(np.sin(np.pi*(np.arange(k)/k)**.8)**1.3)[:q]*g.uniform(.75,1);t+=int(k*.93)
 e=np.interp(np.arange(n),np.arange(len(e))*960,nd.gaussian_filter1d(e,25));o=colour(o,700,5200,9,12)*(.28+.72*e)[:,None];return cut(stand(o,'hall',wet=-4,dry=-2,cut=180,top=7000,seed=11))
def thread():
 """One line, so thin that one is not sure of it: a single violin, and an octave under it a few more who hardly touch the string. It comes, stays a little longer than expected and is gone.
 A whole section up there, or the rim of a glass, was heard as a theremin"""
 P=Page();k=dict(late=1.2,up=5,down=6.5,breath=3)
 for f,g,a,b,d in(('A5','A4',2,20,0),('E5','E4',17.5,31,-2),('D5','D4',33,51,0),('A5','A4',48,62,-1),('E5','E4',65,80,-2)):
  P.play('solo',f,a,b,(.6,1.2),n=1,dB=d,cents=2,**k).play('viola',g,a+.5,b,(.7,1.4),n=5,dB=d-10,**k).play('violin',g,a+1,b,(.4,.7),n=3,dB=d-12,**k)
 return cut(tape(stand(hp(P.o,180,3),'vault',wet=-3,cut=300,top=8500,seed=13),-26,1.),180)
def swell():
 """Three great waves. Tremolo, horns, rolls on gong and cymbal at half speed. They ebb before they break: nothing strikes"""
 P=Page();Q=Page();g=np.random.default_rng(14)
 for T,L,d,up,down in((17,('D3','A3','E4'),-4,12,10),(47,('G3','D4','A4'),0,23,13),(70.5,('D3','A3','D4'),-6,9,11)):
  rise=lambda t,T=T,up=up,down=down:-26*np.clip((T-t)/up,0,1)**1.4-22*np.clip((t-T)/down,0,1)**1.2
  for i,f in enumerate(L):P.play('tremolo',f,T-up,T+down,(.42,1.2),v='1',loud='2',glow=lambda t,T=T:np.exp(-((t-T)/6)**2)*.8,n=8,dB=d-i,up=3,down=5,late=1.5,cents=6,shape=rise,breath=1.5)
  for f,e in((L[0],0),(L[1],-3)):P.play('horn',f,T-up*.7,T+down*.85,(.6,1.25),v='12',loud='3',glow=lambda t,T=T:np.exp(-((t-T)/5)**2)*.7,n=5,dB=d-4+e,up=3,down=5,late=1.2,cents=5,shape=rise,breath=1.5)
  for f,s,e,p in(('susCymb1_cresc_7.5s',.5,-9,-.5),('susCymb2_cresc_7s',.5,-10,.5),('gong_roll_long_f.wav',.5,-6,0),('gong_roll_medium_f.wav',.4,-9,.3)):
   f=pick(f)[0];c=crest(f);P.lay(f,T+g.uniform(-1,.8)-c/s,part=(0,NOTES[f]['sec']-.2),speed=s,dB=d+e,up=6,down=7,pan=p,cut=160,narrow=.9)
  f=pick('bassdrum_cresc_med')[0];Q.lay(f,T-crest(f)/.8,part=(0,NOTES[f]['sec']-.2),speed=.8,dB=d-15,up=4,down=6,cut=34)
 return cut(tape(stand(hp(P.o,90,2),'vault',wet=-2,cut=150,top=8000,seed=15)+Q.o,-13))
def glass():
 """Eight single tones in eighty seconds: bars and glasses under the bow, never struck. Light on water, or stars that have just been noticed"""
 P=Page();k=dict(late=.7,cents=3,breath=2,cross=(1,2))
 for f,a,s,d in(('A5',2,9,-1),('D5',11.5,11,0),('Fs5',23,8,-3),('E6',31,7,-7),('B5',41,10,-3),('A4',49,12,-2),('D6',56.5,8,-5),('Fs5',66,10,-3)):
  P.play('vibes',f,a,a+s,(.4,1.5),n=2,dB=d,up=4,down=4.5,bow=(5,9),wide=.7,**k).play('glass',f,a+.6,a+s+1,(.4,1.45),n=3,dB=d-4,up=5,down=4.5,bow=(4,8),wide=.9,**k)
 return cut(tape(stand(eq(hp(P.o,300,3),(4000,0),(9000,-6),(16000,-14)),'vault',wet=-1,dry=-2,cut=300,top=8000,seed=17),-24,1.),280)
def dark():
 """Low brass so soft that it hardly speaks, basses that shiver, the skin of a drum rubbed with a wet thumb. Two of the notes sink by a half step, very slowly, and nobody stops them"""
 P=Page();Q=Page();k=dict(up=8,down=9,late=2.5,breath=3,bow=(5,10),cross=(1.2,2.5));sink=lambda a,b:lambda t:-111.7*np.clip((t-a)/(b-a),0,1)**1.3
 for f,a,b,bend,d,w in(('Bb2',-9,46,sink(22,42),0,(17,6)),('D3',-9,32,0,-3,(14,12)),('F3',-6,48,sink(25,44),-3,(19,23)),('A3',4,42,0,-8,(12,15)),('D3',33,97,0,-3,(15,48)),('Bb2',41,97,0,-1,(18,54)),('F3',49,97,0,-3,(16,63)),('A3',55,97,0,-8,(13,70))):
  q=dict(swell=(*w,-9));q.update(dict(bend=bend) if bend else {});P.play('trombone',f,a,b,(.38,.72),n=5,dB=d,loud='2',**q,**k)
  if f!='A3':P.play('tuba',f,a,b,(.38,.8),n=4,dB=d-2,loud='2',**q,**k).play('cello',f,a,b,HALF,n=6,dB=d-6,**q,**k)
 for f,a,b in(('Bb2',2,38),('F3',18,40),('Bb2',52,90),('D3',58,94)):P.play('growl',f,a,b,(.35,1.25),v='1',n=5,dB=-9,**k)
 g=np.random.default_rng(18)
 for f,t,s,d in(('bassdrum_rub10',9,.4,-10),('bassdrum_rub2.wav',27,.5,-12),('bassdrum_rub7',41,.33,-12),('bassdrum_rub4_v1',61,.5,-12),('bassdrum_rub10',76,.33,-13)):Q.lay(pick(f)[0],t,speed=s,dB=d,up=2.5,down=4,pan=g.uniform(-.6,.6),cut=90)
 return cut(tape(stand(hp(P.o+Q.o,105,3),'vault',wet=-4,cut=150,top=5000,seed=19),-18),100)
def far(o,a,b,lo=700,hi=5000):
 """a note one flies away from: from second a to b its colour sinks to the low end"""
 return colour(o,lo,hi,line=lambda t:1-np.clip((t-S0-a)/(b-a),0,1)**.8)
def call():
 """The thought that belongs to the hole. Four notes that fall, D A F E, each step smaller than the last and each note longer: 5, 8, 13, 21 seconds. It comes nearer to its ground and never gets there.
 What has been left behind does not end, it grows dim and red and sinks a little, like the light of something that falls in"""
 o=0;k=dict(late=.9,breath=2,up=2.4,down=9)
 for i,(f,a,s,end) in enumerate((('D5',15,5,58),('A4',20.5,8,63),('F4',29,13,68),('E4',42.5,21,76))):
  P=Page();dim=lambda t,a=a,s=s:-4*np.clip((t-a)/s,0,1)**2-17*np.clip((t-a-s)/13,0,1)**.9-6*np.clip((t-a-s-13)/20,0,1);red=lambda t,a=a,s=s:-45*np.clip((t-a-s-6)/28,0,1)**1.5;q=dict(shape=dim,bend=red,**k)
  P.play('horn',f,a,end,(.6,1.35) if i!=1 else (.7,1.75),v='12',n=4,dB=-9,**q).play('viola',f,a+.3,end,n=9,dB=0,loud='2',glow=lambda t:.3,**q).play('violin',f,a+.6,end,HALF,n=6,dB=-3,**q)
  humming(P,f,a-.3,end,-8,FAR[:2],**q);o=o+far(P.o,a+s,a+s+22)
 P=Page();k=dict(up=8,down=10,late=3,breath=3)
 for f,a,b,d in(('D3',-9,73,-13),('A3',-9,70,-15),('A2',24,72,-16)):P.play('viola' if f!='A2' else 'cello',f,a,b,HALF,n=6,dB=d,**k);humming(P,f,a,b,d-3,FAR[:2],**k)
 return cut(tape(stand(hp(o+P.o,100,2),'vault',wet=0,dry=-1,cut=170,top=6500,seed=21),-20),95)
def home():
 """The same four notes the other way round, and in the light: E Fs A D. The steps grow, the notes hurry a little, and the last one is the ground. Then it rests"""
 P=Page();rise=lambda t:-11+11*np.clip((t-8)/30,0,1)-5*np.clip((t-50)/22,0,1);k=dict(late=1.2,breath=2,shape=rise)
 for f,a,b in(('E4',9,24),('Fs4',22,32),('A4',30,38),('D5',35.5,68)):P.play('viola',f,a,b,n=8,dB=-3,loud='2',glow=lambda t:.35,up=2.5,down=4 if f!='D5' else 11,**k).play('violin',f,a+.4,b,(.45,1.2),n=8,dB=-4,up=3,down=4 if f!='D5' else 11,**k).play('horn',f,a+.2,b,(.6,1.75),v='12',n=4,dB=-8,up=3,down=4 if f!='D5' else 10,**k);humming(P,f,a,b,-4,FAR[:2],up=2.5,down=4 if f!='D5' else 11,**k)
 for L,a,b in((('A2','E3','B3'),-9,24),(('D3','A3','D4'),21.5,32.5),(('G2','D3','B3'),29.5,38.5),(('D2','A2','D3','A3','Fs4'),35,72)):
  z=dict(up=5 if a>0 else 9,down=5 if b<40 else 12,**k)
  for i,f in enumerate(L):P.play('cello' if hz(f)<200 else 'viola',f,a,b,(.4,1.25),n=6,dB=-4-i,**z).play('pipe',f,a+.5,b,(.55,1.4),n=3,dB=-7-i,**z)
  for f in L[1:4]:humming(P,f,a,b,-9,FAR[:2],**z)
 return cut(tape(stand(hp(P.o,60,2),'vault',wet=-1,dry=-1,cut=170,top=7500,seed=23),-20))
ALL=['floor','strings','metal','organ','breath','voices','thread','swell','glass','dark','call','home']

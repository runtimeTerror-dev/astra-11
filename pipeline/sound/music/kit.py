# Workbench of the music: single notes of real instruments become players, players become sections, sections stand in a real room.
# Everything is tuned in pure steps over D1 = 36.708 Hz (the pitch of the old score). Stems know nothing of each other's time, so whatever they play together must not beat.
# Sounds are [n,2] at 48 kHz as in ../lib.py. A score writes into a sheet, an array that is longer than the stem at both ends.
import os,sys;MUSIC=os.path.dirname(os.path.abspath(__file__)).replace('\\','/');sys.path.insert(0,os.path.dirname(MUSIC))
import lib;from lib import *
from functools import lru_cache
import scipy.fft as sfft
# A sheet of 110 s is long: the same filter as in lib.py, in single precision and at a length that suits the transform.
_GRID=np.r_[1.,np.geomspace(8,R/2,3000)]
def _spec(x):n=len(x);m=sfft.next_fast_len(n+R//4,True);return n,m,sfft.rfft(x.astype('f4'),m,axis=0,workers=2),sfft.rfftfreq(m,1/R).astype('f4')
def _gain(H,f):return np.interp(f,_GRID,amp(np.broadcast_to(H(_GRID),_GRID.shape))).astype('f4')
def curve(x,H):n,m,X,f=_spec(x);g=_gain(H,f);return sfft.irfft(X*(g if x.ndim==1 else g[:,None]),m,axis=0,workers=2)[:n].astype(float)
lib.curve=curve
RAW=AUDIO+'/raw/music';ROOMS=AUDIO+'/raw/pub/rooms';NOTES=json.load(open(MUSIC+'/notes.json'));USED=set()
# What the measuring of single notes gets wrong: a tremolo has no clear pitch (the names are right, an octave low), and a rubbed glass swells so much that it seems to end.
for f,o in NOTES.items():
 if re.search('[tT]rem_',f) and 'name' in o:o['hz']=2*o['name'];o['drift']=[0]
 if 'Glasses/Sustains' in f:o['hold']=[.8,o['sec']-1.2];o['drift']=[0]
D1=36.708;STEP=dict(C=8/9,D=1,E=9/8,F=6/5,Fs=5/4,G=4/3,A=3/2,Bb=8/5,B=27/16)
def hz(n):
 """D4, Fs3, Bb2: a pitch by its name"""
 return D1*2**(int(n[-1])-1)*STEP[n[:-1]]
# ---- notes ----
def pick(pat,lo=0,hi=1e9):
 """all notes whose path fits, lowest first"""
 return sorted((f for f,o in NOTES.items() if re.search(pat,f) and lo<=o.get('hz',1)<=hi),key=lambda f:NOTES[f].get('hz',0))
class Note:pass
@lru_cache(None)
def note(f,part=None,cut=30.):
 """what holds of a note, at 96 kHz so that it can be read at any speed, at an rms of .1. part: seconds of the file instead of the part that was measured as steady"""
 o=NOTES[f];a,b=part or o['hold'];x=read(f'{RAW}/{f}',max(0,a),b);x=two(x[:,0]) if x.shape[1]==1 else x[:,:2];x=x-x.mean(0);x=hp(x,cut,2,True);q=Note();q.f=f;q.hz=o.get('hz',0);q.drift=np.array(o.get('drift',[0]));q.sec=len(x)/R;USED.add(f)
 q.x=(soxr.resample(x,R,2*R,'HQ')*(.1/np.sqrt((x**2).mean()+EPS))).astype('f4');return q
def at_(x,p):
 """x at places p, cubic"""
 i=p.astype(np.int64);np.clip(i,1,len(x)-3,out=i);f=(p-i).astype('f4')[:,None];a,b,c,d=x[i-1],x[i],x[i+1],x[i+2];return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
def wander(n,period,g,lo=-1.,hi=1.,rate=R):
 """a line that moves slowly and never the same way: a new goal about every `period` seconds"""
 k=int(n/rate/period*1.6)+6;t=np.cumsum(g.uniform(.5,1.5,k))*period-2*period*g.uniform(.6,1);v=g.uniform(lo,hi,k)
 from scipy.interpolate import PchipInterpolator as P;m=max(2,int(n/rate*50)+2);return np.interp(np.arange(n)/rate,np.arange(m)/50,P(t,v,extrapolate=True)(np.arange(m)/50))
ramp_=lambda n,k=1.:np.sin(np.linspace(0,np.pi/2,max(1,n)))**k
def section(o,names,f,a,b,n=8,dB=0.,up=5.,down=6.,cents=5.,late=1.5,bow=(4.,8.),cross=(.9,1.9),wide=.8,breath=2.5,seed=0,bright=None,glow=None,bend=None,shape=None,vib=0.,narrow=.5):
 """n players hold the pitch f in the sheet o from second a to b. Each has his place, his own small errors in time and pitch, and changes his bow when he has to: never all at once.
 names: notes to choose from, bright and glow(t): louder ones and how often (0..1) they are taken. bend(t): cents for all of them. shape(t): dB for all of them. vib: cents of a singer's vibrato"""
 f=hz(f) if isinstance(f,str) else f;g=np.random.default_rng(seed*7919+int(f*16));N=len(o);S_=[note(k) for k in names];B=[note(k) for k in bright or []]
 for p in range(n):
  a1=a+g.uniform(-.2,1)*late;b1=b+g.uniform(-1,.6)*late;m=n_(b1-a1);i0=n_(a1)
  if m<R//2:continue
  y=np.zeros((m,2),'f4');t=0;off=g.normal(0,cents);sway=wander(m,g.uniform(3,6),g,-.45*cents,.45*cents)
  if vib:u=np.arange(m)/R;sway=sway+vib*g.uniform(.6,1.4)*wander(m,2.5,g,.25,1)*np.sin(2*np.pi*(g.uniform(4.7,6.1)*u+.35*wander(m,1.5,g))+g.uniform(0,6.3))
  while t<m:
   T=B if B and g.random()<glow(a1+t/R) else S_;q=T[g.integers(len(T))];v0=f/q.hz;c=n_(g.uniform(*cross));L=min(n_(g.uniform(*bow)),int((q.sec-.12)/v0/1.02*R));c=min(c,L//3);end=t+L>=m;L=min(L,m-t)
   if L<c+R//5:break
   u=np.arange(L)/R;w=sway[np.minimum(np.arange(t,t+L),m-1)]+off+g.normal(0,cents*.35)+(bend(a1+(t+np.arange(L))/R) if bend else 0);s0=g.uniform(.05,max(.06,q.sec-.06-L/R*v0*1.02));w=w-np.interp((s0+u*v0)*5,np.arange(len(q.drift)),q.drift)
   z=at_(q.x,(s0*R+np.cumsum(v0*2**(w/1200)))*2);e=np.ones(L);k=ramp_(c)
   if t:e[:c]=k
   e[-c:]*=k[::-1];e*=1-.16*np.cos(np.linspace(0,2*np.pi,L))**2
   y[t:t+L]+=z*(e*amp(g.normal(0,.8)))[:,None];t=m if end else t+L-c
  e=np.ones(m);k=min(n_(up*g.uniform(.8,1.25)),m//2);e[:k]*=ramp_(k,1.6);k=min(n_(down*g.uniform(.8,1.25)),m//2);e[-k:]*=ramp_(k,1.6)[::-1];e*=amp(wander(m,g.uniform(4,8),g,-breath,breath)+(shape(a1+np.arange(m)/R) if shape else 0))
  # His own chair: the recorded picture is made narrower and set to a place of its own.
  s=(p+.5+g.uniform(-.3,.3))/n*2-1;s=np.clip(s*wide*(1 if p%2 else -1),-1,1);M=y.mean(1);W=(y[:,0]-y[:,1])*.5*narrow;l,r=np.cos((s+1)*np.pi/4)*1.414,np.sin((s+1)*np.pi/4)*1.414;y=np.stack([M*l+W,M*r-W],1)*(e*amp(dB)/n**.5)[:,None]
  j0,j1=max(0,i0),min(N,i0+m)
  if j1>j0:o[j0:j1]+=y[j0-i0:j1-i0]
 return o
def lay(o,f,t,speed=1.,dB=0.,part=None,up=.5,down=1.,pan=0.,narrow=.8,cut=30.,back=False):
 """one recorded sound as it is (a gong, a bowed cymbal), at a tape speed, from second t on"""
 q=note(f,part,cut);x=q.x[::-1] if back else q.x;m=int((len(x)-8)/2/speed);y=at_(x,np.arange(m)*2*speed+2);e=np.ones(m);k=min(n_(up),m//2);e[:k]*=ramp_(k,1.5);k=min(n_(down),m//2);e[-k:]*=ramp_(k,1.5)[::-1]
 M=y.mean(1);W=(y[:,0]-y[:,1])*.5*narrow;l,r=np.cos((pan+1)*np.pi/4)*1.414,np.sin((pan+1)*np.pi/4)*1.414;y=np.stack([M*l+W,M*r-W],1)*(e*amp(dB))[:,None];i=n_(t);j0,j1=max(0,i),min(len(o),i+m)
 if j1>j0:o[j0:j1]+=y[j0-i:j1-i]
 return o
# ---- the room ----
# Seconds in which the sound of the room falls by 60 dB, over pitch. vault: a stone church as big as the cisterns and churches that were measured. hall: a wooden one.
RT=dict(vault=((63,5.5),(125,7.5),(250,9.5),(500,9.5),(1000,8.2),(2000,6.),(4000,3.4),(8000,1.6),(16000,.7)),hall=((63,2.6),(125,3.6),(250,4.6),(500,4.8),(1000,4.3),(2000,3.3),(4000,2.2),(8000,1.1),(16000,.6)))
@lru_cache(None)
def space(kind,seed=3):
 """[2 ways in][n,2]: the first 160 ms are those of a real church, the rest is noise that dies as such a room lets it die"""
 a,b=np.log2([p[0] for p in RT[kind]]),[p[1] for p in RT[kind]];n=n_(max(b)*1.15);g=np.random.default_rng(seed);H=1024;f=np.fft.rfftfreq(4096,1/R);T=np.interp(np.log2(np.maximum(f,20)),a,b)
 c,r=sf.read(ROOMS+'/room_SaintLawrenceChurchMolenbeekWersbeekBelgium.flac',always_2d=True);c=c[int(np.abs(c).max(1).argmax()):];c=hp(soxr.resample(c,r,R,'VHQ'),60,1);e=n_(.16);out=[]
 for way in(0,1):
  w=[g.normal(size=n) for _ in range(3)];X=[stft(v,4096,H) for v in w];t=np.arange(len(X[0]))[:,None]*H/R;G=10**(-3*t/T);same=np.sqrt(.75/(1+(f/170)**2)) # low waves are longer than the way between two ears
  y=np.stack([istft((X[2]*same+X[i]*np.sqrt(1-same**2))*G,n,4096,H) for i in(0,1)],1);k=np.ones(n);k[:e]=np.linspace(0,1,e)**1.5;y*=k[:,None]
  q=soxr.resample(c,R,R*(1+.035*way),'VHQ')[:e];q=q[:,::-1] if way else q;q=q*(ramp_(e)[::-1]**2)[:,None];q*=np.sqrt((y[e:2*e]**2).sum()/((q[e//4:]**2).sum()+EPS))*1.25;y[:e]+=q;y/=np.sqrt((y**2).sum()/2);out.append(y.astype('f4'))
 return out
def stand(x,kind='vault',wet=-3.,dry=0.,cut=140.,top=9000.,pre=.018,seed=3):
 """sets x into the room. cut: what lies lower stays out of it, mud is made of low notes that do not die"""
 s=lp(hp(x,cut,2),top,1).astype('f4');A,B=space(kind,seed);k=n_(pre);y=S.oaconvolve(s[:,:1],A,axes=0)+S.oaconvolve(s[:,1:],B,axes=0);o=x*amp(dry);m=len(x)-k;o[k:]+=y[:m]*amp(wet);return o
# ---- tape and colour ----
def tape(x,drive=-14.,cents=1.5,seed=0):
 """a good old machine: it runs a little uneven and rounds what is loud. drive: rms of the sound under full scale of the tape"""
 g=np.random.default_rng(seed);n=len(x);v=2**((wander(n,1.6,g)*cents+wander(n,.17,g)*cents*.18)/1200);x=at_(soxr.resample(x,R,2*R,'HQ').astype('f4'),np.cumsum(v)*2);l=np.sqrt((x**2).mean())+EPS;y=eq(x,(150,0),(3000,2),(9000,5));y=y*amp(drive)/l;z=S.resample_poly(y,2,1,axis=0);z=np.tanh(z+.04)-np.tanh(.04);y=eq(S.resample_poly(z,1,2,axis=0)[:n],(150,0),(3000,-2),(9000,-5));return y*l/np.sqrt((y**2).mean())
def colour(x,lo,hi,period=16.,seed=0,line=None):
 """a window that opens and closes slowly: low pass between lo and hi Hz. line(t) 0..1 instead of chance"""
 K=np.geomspace(lo,hi,5);n,m,X,f=_spec(x);g=np.random.default_rng(seed+77);u=(wander(len(x),period,g,0,1) if line is None else line(np.arange(len(x))/R))*4;y=np.zeros_like(x,dtype=float)
 for i,c in enumerate(K):y+=sfft.irfft(X*_gain(lambda q:-10*np.log10(1+(q/c)**4),f)[:,None],m,axis=0,workers=2)[:n]*np.maximum(0,1-np.abs(u-i))[:,None]
 return y
def sheet(sec,pre=10.):return np.zeros((n_(sec+pre),2))
rms=lambda x:float(10*np.log10((x**2).mean()+EPS))
def put(x,f=-23.):return x*amp(f-lufs(x))

# What the packs of the world (canyon, sea, fire, high, hole) share beyond lib.py.
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from lib import *
def shape(x,*P):
 """a level drawn through points (second, dB), smooth in between"""
 t=np.array([p[0] for p in P])*R;v=np.array([p[1] for p in P],float);g=amp(np.interp(np.arange(len(x)),t,v));g=nd.uniform_filter1d(g,481);return x*(g if x.ndim==1 else g[:,None])
def sweep(x,*P,o=2):
 """a lowpass whose edge moves through points (second, Hz): what gets nearer opens up, what goes away closes"""
 n=2048;h=512;t=np.array([p[0] for p in P]);v=np.log2([p[1] for p in P])
 def one(x):
  X=stft(x,n,h);f=np.fft.rfftfreq(n,1/R);T=(np.arange(len(X))*h-n+n/2)/R;e=2**np.interp(T,t,v);return istft(X/np.sqrt(1+(f[None]/e[:,None])**(2*o)),len(x),n,h)
 return on(one,x)
def put(n,*L):
 """lays sounds at seconds into n seconds: (sound, second, dB). Levels stay as they are: use level(...,kind='one') before"""
 N=n_(n);c=max(l[0].ndim for l in L);o=np.zeros((N,2) if c==2 else N)
 for l in L:
  x,t,g=(l+(0.,0.))[:3];x=two(x) if c==2 else x;a=n_(t)
  if a<0:x=x[-a:];a=0
  k=min(len(x),N-a)
  if k>0:o[a:a+k]+=x[:k]*amp(g)
 return o
def cutout(k,t,sec,pre=.02,a=.01,b=.4,ch=None,**q):
 """one event out of a long recording: from pre before second t"""
 return fade(raw(k,max(0,t-pre),t-pre+sec,ch,**q),a,b)
def pan(x,p):
 """places a mono sound: p from -1 (left) to 1, equal power"""
 a=(p+1)*np.pi/4;return np.stack([mono(x)*np.cos(a),mono(x)*np.sin(a)],1)*np.sqrt(2)
def stereo(k,a,b,w=1.,gain=0):
 """a stereo recording, w: how wide (1 as it is)"""
 x=raw(k,a,b,'st',gain);m=x.mean(1,keepdims=True);return m+(x-m)*w
def decorrelate(x,ms=11.,seed=1):
 """two sides out of one: short noise tails, different left and right, colour kept"""
 g=np.random.default_rng(seed);n=n_(ms/1000);e=np.exp(-np.arange(n)/(n*.3))
 def ir():
  q=g.standard_normal(n)*e;q[0]=2.2;Q=np.fft.rfft(q,4*n);return np.fft.irfft(Q/np.maximum(np.abs(Q),1e-6)**.85)
 m=mono(x);return np.stack([S.fftconvolve(m,ir())[:len(m)] for _ in range(2)],1)
def busy(x,n=1,**k):
 """takes() with the loudest first"""
 return sorted(takes(x,n,**k),key=lambda y:-loudest(y))
def pick(k,sec,*T,pre=.03,a=.02,b=.5,how=None,**q):
 """the same length at several places of a recording"""
 o=[cutout(k,t,sec,pre,a,b,**q) for t in T];return [how(x) for x in o] if how else o
def breathe(x,by,depth=1.,bands=((20,250),(250,1500),(1500,9000)),rate=12.,limit=9.):
 """gives a sound that stands still the movement of another recording: its level in three bands, up to `rate` times a second, laid over the same bands of x"""
 def e(y):
  l=10*np.log10(nd.gaussian_filter1d((y**2)[:len(y)//48*48].reshape(-1,48).mean(1),1000/rate/2.5,mode='nearest')+1e-12);return l
 m=mono(by);m=m if len(m)>=len(x) else np.tile(m,len(x)//len(m)+1);m=m[:len(x)];o=0;rest=x
 for a,b in bands:
  p=bp(x,a,b,2,True) if a>20 else lp(x,b,2,True);q=bp(m,a,b,2,True) if a>20 else lp(m,b,2,True);l=e(q);d=np.clip((l-np.median(l))*depth,-limit,limit);g=np.interp(np.arange(len(x)),np.arange(len(d))*48+24,amp(d));o=o+p*(g if x.ndim==1 else g[:,None]);rest=rest-p
 return o+rest
def even(x,amount=1.,w=1.,limit=12.):
 """as in lib, with the level taken every 5 ms: slow rides are a hundred times faster"""
 m=mono(x);h=240;e=(np.pad(m,(0,-len(m)%h)).reshape(-1,h)**2).mean(1);l=np.sqrt(nd.gaussian_filter1d(e,w*R/2/h,mode='nearest'))+1e-9;g=np.clip((np.median(l)/l)**amount,amp(-limit),amp(limit));g=np.interp(np.arange(len(m)),np.arange(len(g))*h+h/2,g);return x*(g if x.ndim==1 else g[:,None])
def tame(x,top=20.,kind='one',ms=1.2):
 """holds single peaks down to `top` dB over the loudness, looking ahead, so that a crack can be as loud as the others and stays a crack"""
 L=n_(ms/1000)
 for _ in range(5):
  t=amp(loud(x,kind)+top);p=np.abs(two(x)).max(1)
  if p.max()<=t*1.03:break
  g=np.minimum(1,t/(nd.maximum_filter1d(p,2*L+1)+1e-12));g=nd.gaussian_filter1d(nd.minimum_filter1d(g,L),L/2.5);x=x*(g if x.ndim==1 else g[:,None])
 return x
def runs(x,seed=1,depth=11,every=.5,more=1.1):
 """a stream that comes in runs: its level falls by up to depth dB and is back, every half to one and a half seconds"""
 q=np.random.default_rng(seed);t=[0.];v=[-depth*.5]
 while t[-1]<len(x)/R:t.append(t[-1]+every+more*q.random());v.append(-depth*q.random() if len(v)%2 else -1.5*q.random())
 return shape(x,*zip(t,v))
def wander(x,by=.004,sec=2.,seed=1):
 """lets the speed of a recording drift by a few thousandths, a new value every sec seconds: hums stop being the same wave for ever"""
 g=np.random.default_rng(seed);n=len(x);k=int(n/R/sec)+4;v=np.interp(np.arange(0,n,480)/R/sec,np.arange(k),np.clip(g.standard_normal(k),-1.6,1.6)*by);v=nd.gaussian_filter1d(v,sec*100/4);p=np.cumsum(np.interp(np.arange(n),np.arange(len(v))*480,1+v));return warp(x,p[p<n-2])
ROOT=36.708 # D, the note that everything which sings here is tuned to
def tuned(f,notes=(0,7,2)):
 """nearest D, A or E: (Hz, cents away)"""
 c=[(abs(q),n,q) for n in notes for q in [((1200*np.log2(f/ROOT)-100*n)+600)%1200-600]];q=min(c)[2];return f*2**(-q/1200),q
def sing(x,g=12.,q=30.,notes=(0,7,12,19,24,26,31,36,38,43),lo=60,hi=2500,tilt=-1.):
 """lets a noisy piece of metal ring on D, A and E: narrow bells laid over the recording. notes: half tones over D"""
 F=[ROOT*2**(n/12+o) for n in (0,7,2) for o in range(0,8)] if notes is None else [ROOT*2**(n/12) for n in notes];F=[f for f in F if lo<=f<=hi]
 def H(f):
  y=np.zeros_like(f)
  for v in F:y=np.maximum(y,(g+tilt*np.log2(v/F[0]))*np.exp(-.5*(np.log2(f/v)*q)**2))
  return y
 return curve(x,H)
one=lambda x,g=0:level(x,-23+g,'one')
def begin(x,part=.12,pre=.002):
 """cuts what lies before the first strong moment"""
 m=np.abs(mono(x));return x[max(0,int(np.argmax(m>m.max()*part))-n_(pre)):]
def apex(x,w=.12):
 """the second in which a sound that comes and goes is loudest"""
 return float(np.argmax(nd.uniform_filter1d(np.pad(S.sosfilt(KW,mono(x))**2,(0,-len(x)%48)).reshape(-1,48).mean(1),n_(w)//48)))/1000
def meet(n,t,*L):
 """lays sounds (sound, dB) into n seconds so that all of them are loudest at second t"""
 return put(n,*[(one(x),t-apex(x),g) for x,g in L])
def hull(x,k,a=0,b=None,wet=-6.,dry=0.,sec=.6,top=6000):
 """a stream against metal: x laid over the blow on a real piece of steel, so that it rings with what it meets"""
 i=begin(raw(k,a,b),.3,.001)[:n_(sec)];i=fade(lp(i,top),0,sec*.6);y=S.fftconvolve(mono(x),i)[:len(x)];return mono(x)*amp(dry)+level(y,lufs(x))*amp(wet)
def trim(x,floor=-55.,end=.06):
 """as in lib, safe where the sound is followed by perfect silence"""
 e=np.sqrt(np.maximum(nd.uniform_filter1d(mono(x)**2,240),0));i=np.flatnonzero(e>e.max()*amp(floor));return fade(x[:min(len(x),i[-1]+n_(end))],0,end)

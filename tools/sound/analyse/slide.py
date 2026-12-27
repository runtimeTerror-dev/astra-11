# Does a machine that speeds up slide as a whole (a tape played faster) or do only its lines move while its body stays? python slide.py label=file@a-b@c-d ...
# Fine structure and body of two moments, both on a scale of octaves: the shift at which they fit best, how well, and how well they fit without any shift.
import sys;sys.path.insert(0,__file__.replace('\\','/').rsplit('/',1)[0]);from ear0 import *
import scipy.signal as sg
def spec(x):
 f,p=sg.welch(x.mean(1) if x.ndim>1 else x,R,nperseg=16384,noverlap=12288);o=np.arange(np.log2(50),np.log2(9000),1/48);return np.interp(o,np.log2(f[1:]),10*np.log10(p[1:]+1e-14))
def fit(a,b,w):
 # w: what is taken off as the slow trend, octaves
 q=lambda y:(lambda z:z-nd.gaussian_filter1d(z,48*w))(nd.gaussian_filter1d(y,1.5));a,b=q(a),q(b);best=(0,-1);zero=0
 for s in range(-24,97):
  u,v=(a[:len(a)-s],b[s:]) if s>=0 else (a[-s:],b[:s]);c=np.corrcoef(u,v)[0,1]
  if s==0:zero=c
  if c>best[1]:best=(s/48,c)
 return best+(zero,)
if __name__=='__main__':
 print(f"{'':34}{'level':>8}   lines and colour together: best shift, fit, fit unshifted")
 for l in sys.argv[1:]:
  k,r=l.split('=',1);f,a,b=r.split('@');a,b=[[float(v) for v in z.split('-')] for z in(a,b)];x=load(f,*a);y=load(f,*b);s,c,z=fit(spec(x),spec(y),1.0)
  e=10*np.log10((y**2).mean()/(x**2).mean());print(f'{k:34}{e:+7.1f}dB {s:+8.2f} octaves  {c:5.2f}  {z:5.2f}')

# How far do tones stand out of the noise round them? For every width the ear listens in (critical bands): what is in lines against what is noise, dB.
# Above 8 dB a tone is prominent (after ECMA-74), below 0 nobody hears it.  python tones.py "label=file.wav[@from-to]" ...
import sys,re;sys.path.insert(0,__file__.replace('\\','/').rsplit('/',1)[0]);from ear0 import *
def tones(x,f0=200,f1=9000):
 m=x.mean(1) if x.ndim>1 else x;N=16384;h=np.hanning(N);P=np.mean([np.abs(np.fft.rfft(m[i:i+N]*h))**2 for i in range(0,len(m)-N,N//4)],0);f=np.fft.rfftfreq(N,1/R);out=[]
 fc=f0
 while fc<f1:
  w=25+75*(1+1.4*(fc/1000)**2)**.69;k=(f>=fc-w/2)&(f<fc+w/2);p=P[k];n=np.percentile(p,40)*1.08*len(p);out.append((10*np.log10(max(p.sum()-n,1e-20)/n),fc,10*np.log10(p.sum())));fc*=1.03
 return out
def top(x,k=4):
 o=sorted(tones(x),reverse=True);got=[]
 for d,f,_ in o:
  if all(abs(np.log2(f/g))>.12 for _,g in got):got.append((d,f))
  if len(got)>=k:break
 return got
if __name__=='__main__':
 for a in sys.argv[1:]:
  l,v=a.split('=',1);m=re.match(r'(.*)@([\d.]+)-([\d.]+)$',v);x=load(m[1],float(m[2]),float(m[3])) if m else load(v);print(l.ljust(18),'  '.join(f'{d:5.1f} dB at {f:5.0f} Hz' for d,f in top(x)))

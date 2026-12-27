# Measures what tools/test/music.mjs has recorded in the browser. python -I heard.py <folder>
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from kit import *;from measure import scenes
D=sys.argv[1].replace('\\','/');T,OWN=scenes();bad=0
def ok(name,yes,seen=''):
 global bad;bad+=not yes;print(('ok   ' if yes else 'BAD  ')+name+'  '+str(seen),flush=True)
def get(n):x,r=sf.read(f'{D}/{n}.wav',dtype='float64',always_2d=True);return x,json.load(open(f'{D}/{n}.json'))
has=lambda n:os.path.exists(f'{D}/{n}.wav')
power=lambda s:sum(g*g for _,g,_ in s)
def short(x,w=3.,h=.5):return LU(_run(x,w,h))
def holes(x,w=.02):
 """moments in which everything falls 25 dB below its middle within a fiftieth of a second: the elements ran dry. How many, and how long together"""
 n=n_(w);m=len(x)//n;l=10*np.log10((x[:m*n].reshape(m,-1)**2).mean(1)+1e-14);k=l<np.median(l)-25;return int((np.diff(k.astype(int))==1).sum()),float(k.sum()*w)
def back(x):
 """the strongest return of the same waveform within a minute and when. Held tones always resemble themselves a little"""
 return max((abs(v),t) for v,t in again(x,1.5,60))
from lib import _run,again
if __name__=='__main__':
 for n in T:
  if has('level-'+n):
   x,j=get('level-'+n);y=x[n_(8):];l=lufs(y);ok(f'{n:7} at {T[n]["lufs"]} LUFS',abs(l-T[n]['lufs'])<=2,f'{l:.1f}, loudest 3 s {loudest(y,3):.1f}, peak {peak(y):.1f} dBTP, {"%d holes, %.2f s"%holes(y)}, {j["cost"]*1000:.0f} us a frame, worst {j["most"]:.1f} ms, the same again {"%.2f after %.0f s"%back(y)}')
 if has('fades'):
  x,j=get('fades');M=j['marks']+[[len(x)/R,'']];P=np.array([[t,power(s)] for t,s in j['seen']]);l=short(x,3,.25);tl=np.arange(len(l))*.25+1.5
  for (t,a),(u,_) in zip(M[1:-1],M[2:]):
   was=np.interp(t-.2,P[:,0],P[:,1]);to=np.interp(u-.2,P[:,0],P[:,1]);k=(P[:,0]>t)&(P[:,0]<t+11);dip=10*np.log10(P[k,1].min()/min(was,to));k=(tl>t-1)&(tl<t+12);lo=min(np.median(l[(tl>t-7)&(tl<t-1.5)]),np.median(l[(tl>t+12.5)&(tl<u)]));ok(f'into {a}: no hole',dip>-.7,f'gains {dip:+.2f} dB under the quieter side, the sound itself {l[k].min()-lo:+.1f}')
 if has('turn'):
  x,j=get('turn');S={}
  for t,s in j['seen']:
   if t<6:continue
   q={}
   for n,g,a in s:
    if n not in OWN:q[n]=q.get(n,0)+g*g
   for n,v in q.items():S.setdefault(n,[]).append(v)
  w=max((max(v)/min(v),n) for n,v in S.items());ok('stems take turns without a hole',10*np.log10(w[0])<.5,f'worst {w[1]}, its power moves by {10*np.log10(w[0]):.2f} dB; two at a time {sum(len([1 for n,_,_ in s if n=="strings"])==2 for _,s in j["seen"])/len(j["seen"])*len(x)/R:.0f} s')
 if has('dry'):
  x,j=get('dry');l=short(x,.4,.05);t=np.arange(len(l))*.05+.2;low=[]
  for m,_ in j['marks']:k=(t>m)&(t<m+5);low.append(l[k].min()-np.median(l[(t>m-4)&(t<m)]))
  ok('elements that stand still for .6 and for 3 s are not heard to do so',holes(x[n_(8):])[0]==0 and min(low)>-6,f'{holes(x[n_(8):])[0]} holes, the quietest .4 s within 5 s lies {low[0]:+.1f} and {low[1]:+.1f} dB from the middle before')
 if has('canyon'):
  x,j=get('canyon');t,u=[m[0] for m in j['marks']];q=x[n_(t+7.5):n_(u)];ok('silence in the canyon',np.abs(q).max()<1e-5,f'peak {20*np.log10(np.abs(q).max()+1e-9):.0f} dBFS; before {lufs(x[n_(5):n_(t)]):.1f}, after {lufs(x[n_(u+4):]):.1f} LUFS')
 if has('stop'):
  x,j=get('stop');t=j['marks'][0][0];a=20*np.log10(np.sqrt(np.maximum(0,nd.uniform_filter1d((x**2).mean(1),n_(.05))))+1e-9);i=n_(t);ok('stop fades and does not click',a[n_(t+2.2):].max()<-120 and np.abs(np.diff(x[:,0]))[i:].max()<=1.05*np.abs(np.diff(x[:,0]))[i-n_(1):i].max(),f'{a[i]:.0f}, after .5 s {a[i+n_(.5)]:.0f}, 1 s {a[i+n_(1)]:.0f}, 1.9 s {a[i+n_(1.9)]:.0f}, 2.3 s {a[min(len(a)-1,i+n_(2.3))]:.0f} dB')
 sys.exit(1 if bad else 0)

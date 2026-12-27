# Attack shapes: every event of a take on its own, or single recordings. python events.py take.wav [clip.wav ...]
import sys,json,os;sys.path.insert(0,__file__.replace('\\','/').rsplit('/',1)[0]);from ear0 import *
sys.stdout.reconfigure(encoding='utf8')
g=lambda v,n=0:'-' if v is None else f'{v:.{n}f}'
def row(k,x):
 a=attack(x)
 if not a:print(k.ljust(26),'silent');return None
 e=blocks(x);print(k.ljust(26),f"M {LU(running(e,4)).max():6.1f}  rise {a['rise']:6.1f} ms  hits {a['hits']:2d}  start {g(a['start'][0]):>5} Hz (95% {g(a['start'][1]):>5})  later {g(a['later'][0]):>5}  main {' > '.join(g(v) for v in a['glide']):24}  lines {g(a['lines'] and 100*a['lines']):>3}%  -40 dB after {a['t40'] or 0:.2f} s");return a
if __name__=='__main__':
 f=sys.argv[1];out={};j=f[:-4]+'.json'
 if os.path.exists(j):
  x=load(f);M=json.load(open(j))['marks'];T=[t for t,_ in M]+[len(x)/R]
  for i,(t,k) in enumerate(M):out[k]=row(k,x[int((t-.01)*R):int((T[i+1]-.05)*R)])
 for c in sys.argv[2:]:out[c]=row(os.path.basename(c),load(c))
 json.dump(out,open(f[:-4]+'.attacks.json','w'),indent=1)

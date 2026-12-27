# Numbers of recordings side by side. python measure.py out.json label=file.wav[@from-to] ...
import sys,json,re;sys.path.insert(0,__file__.replace('\\','/').rsplit('/',1)[0]);from ear0 import *
sys.stdout.reconfigure(encoding='utf8')
f1=lambda v,n=1:'    -' if v is None else f'{v:.{n}f}'
def table(D):
 K=list(D);w=max(len(k) for k in K)+1
 print('sound'.ljust(w)+' '.join(h.rjust(6) for h in 'sec I M.max S.max LRA peak crest lines stead count tuned HNR roll95'.split()))
 for k in K:
  d=D[k];print(k.ljust(w)+' '.join(v.rjust(6) for v in [f1(d['sec'],0),f1(d['I']),f1(d['M']),f1(d['S']),f1(d['LRA']),f1(d['peak']),f1(d['crest']),f1(100*d['lines'],0)+'%',f1(100*d['steady'],0)+'%',str(d['nlines']),f1(100*d['tuned'],0)+'%',f1(d['hnr']),f1(d['roll'],0)]))
 print('\nflatness by octave, dB (noise near 0)'.ljust(w+1)+'\n'+''.ljust(w)+' '.join(str(int((a*b)**.5)).rjust(6) for a,b in OCT))
 for k in K:print(k.ljust(w)+' '.join(f1(v).rjust(6) for v in D[k]['flat']))
 print('\nlevel by octave, dB of the whole')
 for k in K:print(k.ljust(w)+' '.join(f1(v,0).rjust(6) for v in D[k]['level']))
 print('\nmovement: third octaves after .1 .3 1 3 10 s, rms dB, then colour alone | swing at .1-1, 1-4, 4-16 Hz | left-right correlation 30- 150- 800- 4000- Hz')
 for k in K:d=D[k];print(k.ljust(w)+' '.join(f1(d['motion'][t][0]).rjust(5) for t in d['motion'])+'  '+' '.join(f1(d['motion'][t][1]).rjust(5) for t in d['motion'])+' | '+' '.join(f1(v).rjust(5) for v in d['beat'])+' | '+' '.join(f1(v,2).rjust(5) for v in d['width']))
 print('\nstrongest exact return of the waveform, by band 30- 150- 800- 4000- Hz: correlation at lag s')
 for k in K:print(k.ljust(w)+'  '.join((f1(a,2)+' at '+f1(b,2)).rjust(14) for a,b in D[k]['again']))
if __name__=='__main__':
 D={}
 for a in sys.argv[2:]:
  k,f=a.split('=',1);m=re.match(r'(.*)@([\d.]+)-([\d.]+)$',f);D[k]=all_of(load(m[1],float(m[2]),float(m[3])) if m else load(f))
 json.dump(D,open(sys.argv[1],'w'),indent=1);table(D)

# Fetches the recordings the bank is made of, each from its publisher as sources.json names it, one after the other. They go into the folder of raw recordings:
# ASTRA_AUDIO if that is set, else audio/ beside this repository, where lib.py finds it by itself.
# python -I pipeline/sound/fetch.py [part of a name ...]     what is not there yet: 289 recordings, 1.6 GB to keep and about 2.5 GB to fetch
#   -n        only says what is missing                -c   compares what is there with the sums
# Of a film only the sound track is kept, of a long recording only the seconds that stand under "part". What comes without loss is kept as FLAC, MP3 and AAC are never coded again.
# The sum is made over the samples (MP3 and AAC: over the coded packets), so neither the packing nor the version of ffmpeg counts.
import os,sys,json,time,subprocess
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from lib import AUDIO,FF,HERE,ROOT
sys.stdout.reconfigure(encoding='utf8')
A=AUDIO or os.path.dirname(ROOT)+'/audio';WHO='sample-fetch/1.0';VIA=os.environ.get('MIRROR','') # stands before every address, for a mirror or a test
run=lambda *a:subprocess.run(a,capture_output=True,text=True,encoding='utf8',errors='replace')
coded=lambda f:f.endswith(('.mp3','.m4a'))
def stamp(f):return run(FF+'ffmpeg','-v','error','-i',f,'-map','0:a:0',*(['-c','copy'] if coded(f) else ['-c:a','pcm_s32le']),'-f','md5','-').stdout.strip()[4:]
def pack(c,i,o,*net):
 """input i, a file or an address, becomes o"""
 a,b=c.get('part',(0,0));E=['-c','copy']
 if not coded(o):
  r=run(FF+'ffprobe',*net,'-v','error','-select_streams','a:0','-show_entries','stream=sample_rate','-of','csv=p=0',i).stdout.strip().strip(',')
  E=['-c:a','flac','-compression_level','8']+(['-sample_fmt','s16'] if c.get('bits')==16 else ['-sample_fmt','s32','-bits_per_raw_sample','24'])+([] if r==str(c.get('rate',r)) else ['-af',f"aresample={c['rate']}:resampler=soxr:precision=28"])
 q=run(FF+'ffmpeg','-v','error','-y',*net,*(['-ss',str(a),'-t',str(b-a)] if b else []),'-i',i,'-map','0:a:0','-map_metadata','-1',*E,o);return q.stderr[-200:] or 'ffmpeg gave up' if q.returncode else ''
def get(c):
 o=f"{A}/{c['file']}";e=os.path.splitext(o)[1];t=o[:-len(e)]+'.part'+e;u=VIA+c['from'];w=''
 os.makedirs(os.path.dirname(o),exist_ok=True)
 for k in range(3):
  time.sleep(.2+4*k)
  if u.endswith('.mp4') or u.endswith('.wav') and 'part' in c:w=pack(c,u,t,'-user_agent',WHO,'-multiple_requests','1') # gigabytes: only what is needed is read. Without a lasting connection ffmpeg 8.1 loses bytes where it jumps
  else:
   r=run('curl','-sSL','-m','900','-A',WHO,'-w','%{http_code}','-o',t+'.raw',u);w='' if r.stdout.strip()=='200' else r.stdout+r.stderr[:80]
   if not w:w=pack(c,t+'.raw',t) if e!='.wav' else os.replace(t+'.raw',t) or ''
  if not w and os.path.exists(t):break
 if os.path.exists(t+'.raw'):os.remove(t+'.raw')
 if w or not os.path.exists(t):return 'NOT FETCHED '+w.strip()
 s=stamp(t)
 if s!=c.get('sum',s):os.remove(t);return 'IS ANOTHER RECORDING NOW'
 os.replace(t,o);return 'fetched' if 'sum' in c else f'fetched, "sum": "{s}"'
if __name__=='__main__':
 a=[v for v in sys.argv[1:] if v[0]!='-'];L=[c for c in json.load(open(HERE+'/sources.json',encoding='utf8')) if not a or any(v in c['file'] for v in a)];n={};print('into',A)
 for c in L:
  o=f"{A}/{c['file']}";s=('there' if '-c' not in sys.argv or stamp(o)==c.get('sum') else 'HAS ANOTHER SUM') if os.path.exists(o) else 'missing' if '-n' in sys.argv or '-c' in sys.argv else get(c)
  k='NOT FETCHED' if s.startswith('NOT') else s.split(',')[0];n[k]=n.get(k,0)+1
  if s!='there':print(s,c['file'],c['from'] if s[0].isupper() else '',flush=True)
 print(len(L),'recordings:',', '.join(f'{v} {k}' for k,v in n.items()));sys.exit(any(k[0].isupper() for k in n))

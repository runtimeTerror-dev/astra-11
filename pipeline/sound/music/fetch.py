# Fetches the single notes the score is played with, from their publishers' own repositories, one file at a time, and compares each with its sum in sources.json.
# python -I fetch.py          whatever is not there yet, into <recordings>/raw/music and raw/pub/rooms (see AUDIO in ../lib.py)
import os,sys,json,time,hashlib,subprocess,urllib.parse
HERE=os.path.dirname(os.path.abspath(__file__));sys.path.insert(0,os.path.dirname(HERE))
from lib import AUDIO,sf
OWNER={'VSCO-2-CE':'sgossner','VCSL':'sgossner','Reverb.js':'andigamesandmusic'}
name=lambda p:p.replace("'",'ft').replace('#','s').replace(', ','_').replace(' ','_') # as the files are called here
def place(c):return f"{AUDIO}/raw/pub/rooms/room_{os.path.basename(c['path'])[:-4]}.flac" if c['lib']=='Reverb.js' else f"{AUDIO}/raw/music/{c['lib']}/{name(c['path'])}"
def get(c):
 o=place(c)
 if os.path.exists(o):return 'there'
 os.makedirs(os.path.dirname(o),exist_ok=True);t=o+'.part';u=f"https://raw.githubusercontent.com/{OWNER[c['lib']]}/{c['lib']}/HEAD/"+urllib.parse.quote(c['path'])
 for k in range(3):
  time.sleep(.15+3*k);r=subprocess.run(['curl','-sSL','-m','300','-A','sample-fetch/1.0','-w','%{http_code}','-o',t,u],capture_output=True,text=True)
  if r.stdout.strip()=='200':break
 else:return 'NOT FETCHED '+r.stdout+r.stderr[:80]
 if c['lib']=='Reverb.js':x,q=sf.read(t,always_2d=True);sf.write(o,x,q,subtype='PCM_24',format='FLAC');os.remove(t);return 'fetched'
 if hashlib.sha256(open(t,'rb').read()).hexdigest()!=c['sha256']:os.remove(t);return 'IS ANOTHER FILE NOW'
 os.replace(t,o);return 'fetched'
if __name__=='__main__':
 L=json.load(open(HERE+'/sources.json',encoding='utf8'));n={}
 for c in L:
  s=get(c);n[s]=n.get(s,0)+1
  if s[0].isupper():print(s,c['lib'],c['path'],flush=True)
 print(len(L),'files:',', '.join(f'{v} {k}' for k,v in n.items()))

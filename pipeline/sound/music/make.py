# Plays the score and makes the files of the page.
# python -I make.py [stem ...] [jobs=4]      without names: all twelve. About three minutes each, four at a time
# python -I make.py files [stem ...]         only codes again what has been played before
# python -I make.py papers                    CREDITS.md, and out of notes.json and sources.json goes what no stem has used
# A stem is first a wav beside the raw recordings (aaa/audio/music), then assets/sound/music/<name>.ogg at -23 LUFS.
import os,sys;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import time;from kit import *;import stems
WAV=AUDIO+'/music'
# kbit/s that are asked for. Opus gives held tones up to half as much again.
KBPS=dict(floor=48,strings=64,organ=52,metal=52,breath=64,voices=52,thread=44,swell=56,glass=44,dark=52,call=52,home=56)
def play(name):
 t=time.time();USED.clear();x=getattr(stems,name)();os.makedirs(WAV,exist_ok=True);sf.write(f'{WAV}/{name}.wav',put(hp(x,18,2,True)).astype('f4'),R,subtype='FLOAT');json.dump(sorted(USED),open(f'{WAV}/{name}.used.json','w'));return f'{name:8} {len(USED):3} notes, played in {time.time()-t:.0f} s'
def code(name):
 x,r=sf.read(f'{WAV}/{name}.wav',always_2d=True);l,s,b=finish(f'{SOUND}/music/{name}.ogg',x,'bed',R,KBPS[name]);return f'{name:8} {s:5.1f} s {l:6.2f} LUFS {b/1000:5.0f} kB'
FROM={'VSCO-2-CE':('VS Chamber Orchestra 2, Community Edition','Versilian Studios, recorded by Sam Gossner and Simon Dalzell','https://github.com/sgossner/VSCO-2-CE'),'VCSL':('Versilian Community Sample Library','Versilian Studios','https://github.com/sgossner/VCSL')}
def what(lib,p):
 """the instrument by its path in the library"""
 q=p.split('/');return q[2] if lib=='VCSL' else 'Gong' if '/gong' in p or '/Gong' in p else 'Bass Drum' if 'bassdrum' in p else 'Suspended Cymbal' if 'susp' in p else q[1]
def papers():
 U={n:json.load(open(f'{WAV}/{n}.used.json')) for n in stems.ALL};all_=set().union(*U.values());src=[c for c in json.load(open(MUSIC+'/sources.json',encoding='utf8')) if not c['file'] or c['file'] in all_]
 lines=lambda f,L:open(f,'w',encoding='utf8',newline='\n').write(L);lines(MUSIC+'/sources.json','[\n'+',\n'.join(json.dumps(c,ensure_ascii=False) for c in src)+'\n]\n');lines(MUSIC+'/notes.json','{\n'+',\n'.join(f'{json.dumps(k)}:{json.dumps(v)}' for k,v in NOTES.items() if k in all_)+'\n}\n')
 P={c['file']:c for c in src};T='# Sources of the music\n\nEvery recording is CC0 or in the public domain. Single notes were played by many, at other speeds and in a room, after a score of our own (`pipeline/sound/music`). Every file and its sum: `pipeline/sound/music/sources.json`.\n\n| stem | file | title | author | licence | address |\n|---|---|---|---|---|---|\n'
 for n in stems.ALL:
  for lib,(t,a,u) in FROM.items():
   I=sorted({what(lib,P[f]['path']) for f in U[n] if f in P and P[f]['lib']==lib})
   if I:T+=f"| {n} | {n}.ogg | {t}: {', '.join(I)} | {a}{'. Pipe organ: Simon Dalzell, Ivy Audio' if 'Pipe Organ' in I else ''} | CC0 1.0 (public domain dedication) | {u} |\n"
 T+='| all | all twelve | Saint Lawrence Church, Molenbeek-Wersbeek, Belgium: the first 160 ms of the room | OpenAIR Library, by way of Reverb.js | public domain (note of the room) | https://github.com/andigamesandmusic/Reverb.js/tree/HEAD/Library |\n';lines(f'{SOUND}/music/CREDITS.md',T);return f'{len(all_)} raw notes in use, {sum(c.get("bytes",0) for c in src)/1e6:.0f} MB'
def both(name):a=play(name);return code(name)+a[8:]
if __name__=='__main__':
 a=sys.argv[1:]
 if 'papers' in a:print(papers());sys.exit()
 N=[n for n in a if n in stems.ALL] or stems.ALL;jobs=int(next((x[5:] for x in a if x.startswith('jobs=')),4))
 from concurrent.futures import ProcessPoolExecutor
 with ProcessPoolExecutor(min(jobs,len(N))) as ex:
  for r in ex.map(code if 'files' in a else both,N):print(r,flush=True)

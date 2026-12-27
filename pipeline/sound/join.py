# Joins the packs: cues/*.json into assets/sound/bank.json, which the page reads, and the sources of all packs into assets/CREDITS.md. python -I pipeline/sound/join.py
# In bank.json every file name is an address below "path": "first/idle.ogg". Nobody edits bank.json by hand.
import os,sys,json,glob;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));from lib import SOUND,ROOT,HERE
sys.stdout.reconfigure(encoding='utf8')
ORDER=['first','canyon','sea','fire','high','break','hole','jump']
# These lie with the first pack, but come with the one that calls for them: a first flight does not wait for what it cannot meet.
LATER={'ice':'sea','groan':'break'}
# What the publishers ask to be said along with their recordings.
HEAD='''Every sound of the machine, the planet and the hole is made from recordings that are CC0 or in the public domain; none of them needs a credit, all of them get one. Each was cut, layered and shaped (`pipeline/sound`), so none is heard here as its maker published it.

The appearance of U.S. Department of War (DoW) visual information does not imply or constitute DoW endorsement. Recordings of NASA name NASA as their source; that is no approval of this game by NASA. Recordings from Yellowstone: credit the National Park Service. FSD50K is the collection through which the clips of single authors came; their numbers are those of the original pages.
'''
def join():
 F={os.path.basename(f)[:-5]:f for f in glob.glob(HERE+'/cues/*.json')};N=[n for n in ORDER if n in F]+sorted(set(F)-set(ORDER));C={};bad=[];S={}
 for n in N:
  for k,d in json.load(open(F[n],encoding='utf8')).items():
   if k[0]=='_':continue
   if k in C:bad.append(f"{k} is in {C[k]['pack']} and in {n}")
   d=dict(d,pack=LATER.get(k,n),takes=[f'{n}/{t}' for t in d['takes']]);d.pop('what',None)
   if isinstance(d.get('n'),dict) and 'file' in d['n']:d['n']=dict(d['n'],file=f"{n}/{d['n']['file']}")
   miss=[t for t in d['takes']+([d['n']['file']] if isinstance(d.get('n'),dict) and 'file' in d['n'] else []) if not os.path.exists(f'{SOUND}/{t}')]
   if miss:bad.append(f'{k}: missing '+', '.join(miss))
   C[k]=d;b=sum(os.path.getsize(f'{SOUND}/{t}') for t in d['takes'] if t not in miss);s=S.setdefault(n,[0,0,0,0.]);s[0]+=1;s[1]+=len(d['takes']);s[2]+=b
   s[3]+=sum(d.get('seconds',[]))*d.get('channels',1)*d['rate']*(2 if d['kind']=='ramp' or k=='turbine_tone' else 4)/2**20
 with open(SOUND+'/bank.json','w',encoding='utf8',newline='\n') as f:f.write('{"version":1,"path":"assets/sound/","cues":{\n'+',\n'.join(f' {json.dumps(k)}:{json.dumps(v,ensure_ascii=False)}' for k,v in C.items())+'\n}}\n')
 # Other subjects keep their credits in the same file: only what stands between the two marks is ours.
 A,B='<!-- sound -->','<!-- /sound -->';p=ROOT+'/assets/CREDITS.md';old=open(p,encoding='utf8').read() if os.path.exists(p) else '# Credits\n';t='## Sound\n\n'+HEAD+'\n'+'\n'.join('##'+open(q,encoding='utf8').read().strip()+'\n' for n in N+['music'] for q in [f'{SOUND}/{n}/CREDITS.md'] if os.path.exists(q))
 i,j=old.find(A),old.find(B);new=old[:i]+A+'\n'+t+B+old[j+len(B):] if 0<=i<j else old.rstrip()+'\n\n'+A+'\n'+t+B+'\n'
 open(p,'w',encoding='utf8',newline='\n').write(new);return C,S,bad
if __name__=='__main__':
 C,S,bad=join();print(f"{'pack':8}{'cues':>6}{'files':>7}{'MB':>8}{'MB decoded':>12}")
 for n,s in S.items():print(f'{n:8}{s[0]:6}{s[1]:7}{s[2]/1e6:8.2f}{s[3]:12.1f}')
 print(f"{'all':8}{len(C):6}{sum(s[1] for s in S.values()):7}{sum(s[2] for s in S.values())/1e6:8.2f}{sum(s[3] for s in S.values()):12.1f}");[print('WRONG',b) for b in bad];sys.exit(1 if bad else 0)

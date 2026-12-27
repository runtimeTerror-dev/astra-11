# The laid out craft as arrays: what lies where on the two sheets, and which copy of a shared place is the one to bake
import json,numpy as np
import os
HERE=os.path.dirname(os.path.abspath(__file__)).replace('\\','/')+'/'
class Atlas:
 def __init__(s):
  G=np.load(HERE+'uv/geo.npz');s.info=json.loads(str(G['info']));s.O=s.info['objects'];s.looks=s.info['looks'];s.mats=s.info['mats'];s.V,s.F,s.C,s.K,s.L=(G[k] for k in 'VFCKL');n=len(s.F);L=np.load(HERE+'uv/laid.npz');S=np.load(HERE+'uv/stuck.npz');Y=np.load(HERE+'uv/copies.npz');s.like=Y['like'];s.scale=L['scale']
  s.obj=np.zeros(n,int);s.fine=np.zeros(n,bool);at={o['name']:i for i,o in enumerate(s.O)};s.on=np.arange(len(s.O))
  for i,o in enumerate(s.O):
   a,b=o['f'];s.obj[a:b]=i
   if o['p'].get('fine'):s.fine[a:b]=True;s.on[i]=at[o['p']['on']]
  f=s.fine;s.uv=np.where(f[:,None,None],S['uv'],L['uv']);s.sheet=np.where(f,S['sheet'],L['sheet']);s.chart=np.where(f,S['chart'],L['chart']);s.up=S['up'];s.high=S['high'] if 'high' in S else np.zeros(n)
  # one owner for each chart: the master, or the right hand piece where it has a place of its own
  m=(~f)&(s.chart>=0);nc=int(s.chart.max())+1;s.owner=np.full(nc,-1);o=m&(s.like[s.obj]!=s.obj);s.owner[s.chart[o]]=s.obj[o];o=m&(s.like[s.obj]==s.obj);s.owner[s.chart[o]]=s.obj[o]
  # the marks of the dials stay a drawing of their own, see lay.py
  mark=np.array([l=='cab white' for l in s.looks])[s.K];c=np.maximum(s.chart,0);s.main=m&(s.owner[c]==s.obj);s.extra=f&~mark&(s.chart>=0)&s.up&(s.owner[c]==s.on[s.obj]);s.print=np.array([l.startswith(('stencil','cab white')) for l in s.looks])[s.K]&f
 def look(s,t):
  "names of the materials of these triangles, with ~ where they lie on the other sheet"
  N=[];J=np.zeros(len(t),np.int32);code=s.K[t].astype(int)*3+s.sheet[t]
  for k in np.unique(code):
   l,sh=s.looks[k//3],k%3;home=1 if l.startswith('stencil') else s.mats[l]['sheet'];f=s.fine[t[np.nonzero(code==k)[0][0]]];nm=l if home==0 or sh==home else ('buried' if sh==0 and not f else l if sh==0 else l+'~')
   if nm not in N:N.append(nm)
   J[code==k]=N.index(nm)
  return N,J
 def tone(s):
  "the number each piece was dealt; a piece that shares its place with another shares the number too"
  from looks import dice
  d=np.array([dice(o['name']) for o in s.O]);who=s.obj.copy();q=(~s.fine)&(s.chart>=0);who[q]=s.owner[s.chart[q]];r=d[who];q=s.fine&(s.chart>=0);on=s.owner[np.maximum(s.chart,0)];own=on==s.on[s.obj];name={o['name']:i for i,o in enumerate(s.O)}
  for i in np.unique(s.obj[q&~own]):
   # bolts on a copy: those of the master
   a,b=s.O[i]['f'];w=on[a:b][s.chart[a:b]>=0]
   for m in np.unique(w):
    j=name.get(s.O[m]['name']+' fine')
    if j is not None:r[a:b][on[a:b]==m]=d[j]
  return r.astype(np.float32)

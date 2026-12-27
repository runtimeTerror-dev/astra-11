# The saved craft as plain numbers, for everything that works without Blender: b.sh dump.py [file.blend] [to.npz]
import bpy,sys,json,numpy as np
import os
a=sys.argv[sys.argv.index('--')+1:];SP=os.path.dirname(os.path.abspath(__file__)).replace('\\','/')+'/';F=a[0] if a else SP+'fighter.blend';TO=a[1] if len(a)>1 else SP+'uv/geo.npz'
bpy.ops.wm.open_mainfile(filepath=F);D=dict(V=[],F=[],C=[],K=[],L=[]);J=[];nv=nf=0;looks=[]
def get(c,k,w,t):x=np.empty(len(c)*w,t);c.foreach_get(k,x);return x.reshape(-1,w)
for o in bpy.data.objects:
 if o.type!='MESH' or not(o.get('kind') or 'of' in o or o.get('fine')):continue
 me=o.data;M=np.array(o.matrix_world);V=get(me.vertices,'co',3,np.float32)@M[:3,:3].T+M[:3,3];T=get(me.loops,'vertex_index',1,np.int32).reshape(-1,3);C=get(me.corner_normals,'vector',3,np.float32)@M[:3,:3].T;K=get(me.polygons,'material_index',1,np.int32)[:,0]
 l=[m.name for m in me.materials]
 for x in l:
  if x not in looks:looks.append(x)
 K=np.array([looks.index(x) for x in l])[K];L=get(me.attributes['loc'].data,'vector',3,np.float32)
 q={k:(list(v) if hasattr(v,'to_list') else v) for k,v in o.items() if k not in('cycles',)}
 J.append(dict(name=o.name,v=[nv,nv+len(V)],f=[nf,nf+len(T)],p={k:(v.to_list() if hasattr(v,'to_list') else v) for k,v in q.items() if isinstance(v,(int,float,str,list)) or hasattr(v,'to_list')}))
 for k,x in zip('VFCKL',(V.astype(np.float32),T+nv,C.reshape(-1,3,3).astype(np.float32),K.astype(np.int16),L)):D[k].append(x)
 nv+=len(V);nf+=len(T)
mats={m.name:dict(cls=m.get('class',-1),sheet=m.get('sheet',0),coat=m.get('coat',0)) for m in bpy.data.materials}
np.savez(TO,info=json.dumps(dict(objects=J,looks=looks,mats=mats)),**{k:np.concatenate(v) for k,v in D.items()});print(len(J),'objects',nv,'corners',nf,'triangles')

# Lays the finished unwrap onto the craft: UV map sheet, the look's twin where a face lies on the other sheet, a plain look for what is buried, one tone for pieces that share a place. b.sh lay.py [from.blend] [to.blend]
# The craft must have the same triangles as when it was laid out: sh unwrap.sh makes the layout anew
import bpy,bmesh,sys,json,os,numpy as np
SP=os.path.dirname(os.path.abspath(__file__)).replace('\\','/')+'/';sys.path.insert(0,SP);from atlas import Atlas
a=sys.argv[sys.argv.index('--')+1:];FROM=a[0] if a else SP+'fighter.blend';TO=a[1] if len(a)>1 else FROM
bpy.ops.wm.open_mainfile(filepath=FROM);A=Atlas();M=bpy.data.materials;own={o['name'] for o in A.O};here={o.name for o in bpy.data.objects if o.type=='MESH' and (o.get('kind') or 'of' in o or o.get('fine'))};R=A.tone();swapped=buried=0
if own!=here:raise SystemExit('other pieces than when it was laid out: %s'%sorted(own^here)[:12])
for r in A.O:
 o=bpy.data.objects[r['name']];me=o.data;s,e=r['f'];n=e-s
 if len(me.polygons)!=n or len(me.vertices)!=r['v'][1]-r['v'][0]:raise SystemExit('%s has %d triangles, it was laid out with %d: run unwrap.sh'%(o.name,len(me.polygons),n))
 V=np.empty(3*len(me.vertices),np.float32);me.vertices.foreach_get('co',V);W=np.array(o.matrix_world);V=V.reshape(-1,3)@W[:3,:3].T+W[:3,3];d=np.abs(V-A.V[r['v'][0]:r['v'][1]]).max();K=np.empty(n,np.int32);me.polygons.foreach_get('material_index',K);was=np.array([m.name.rstrip('~') for m in me.materials],object)[K];now=np.array(A.looks,object)[A.K[s:e]]
 if d>2e-4:raise SystemExit('%s moved by %.4f m since it was laid out'%(o.name,d))
 if ((was!=now)&(was!='buried')).any():raise SystemExit('%s has other looks than when it was laid out'%o.name)
 l=me.uv_layers.get('sheet') or me.uv_layers.new(name='sheet');l.data.foreach_set('uv',A.uv[s:e].astype(np.float32).ravel());me.uv_layers.active=l;t=np.arange(s,e);N,J=A.look(t);swapped+=sum(int((J==i).sum()) for i,x in enumerate(N) if x[-1]=='~');buried+=sum(int((J==i).sum()) for i,x in enumerate(N) if x=='buried')
 me.materials.clear()
 for x in N:me.materials.append(M[x])
 me.polygons.foreach_set('material_index',J);q=me.attributes.get('rnd')
 if q:me.attributes.remove(q)
 q=me.attributes.new('rnd','FLOAT','FACE');q.data.foreach_set('value',R[s:e]);me.update()
# the marks of the dials are finer than a point of the sheet: they go out as a drawing of their own, a part of the panel
f=bpy.data.objects['instrument panel fine'];o=f.copy();o.data=f.data.copy();o.name='instrument panel marks';bpy.data.collections['craft'].objects.link(o)
for k in list(o.keys()):del o[k]
o['of']='instrument panel'
for x,keep in((o,True),(f,False)):
 bm=bmesh.new();bm.from_mesh(x.data);n=[m.name for m in x.data.materials];bmesh.ops.delete(bm,geom=[p for p in bm.faces if (n[p.material_index]=='cab white')!=keep],context='FACES');bm.to_mesh(x.data);bm.free()
m=M['cab white'].copy();m.name='cab white own';m['sheet']=0
for i,x in enumerate(o.data.materials):
 if x.name=='cab white':o.data.materials[i]=m
# what shows its back to somebody outside (allbacks.py) gets a second face half a millimetre behind it that looks that way: the page draws no backs
n=0
for k,L in (json.load(open(SP+'uv/backs.json')) if os.path.exists(SP+'uv/backs.json') else {}).items():
 f=bpy.data.objects[k];me=f.data;V=[];F=[]
 for i in L:
  p=me.polygons[i];F.append([len(V)+j for j in range(3)]);V+=[me.vertices[v].co-p.normal*.0005 for v in reversed(p.vertices)]
 b=bpy.data.meshes.new(k+' backs');b.from_pydata(V,[],F);b.materials.append(M['buried']);b.update();o=f.copy();o.data=b;o.name=k+' backs';bpy.data.collections['craft'].objects.link(o);n+=len(L)
 for q in list(o.keys()):del o[q]
 o['of']=k
print('%d faces look both ways'%n)
bpy.ops.wm.save_as_mainfile(filepath=TO,compress=False);print('laid: %d objects, %d triangles on the other sheet than their look, %d buried'%(len(own),swapped,buried))

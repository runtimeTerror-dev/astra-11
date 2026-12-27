# The craft as the page gets it: what export.py wrote and the finished sheets, read back into Blender, under the same light and lenses as the source.
# sh prove.sh does it on the card, sh b.sh proof.py ... cpu on the processor: <folder with fighter.bin and .json> <folder with the pictures> views=chase155,engine [size=2560x1600] [spp=64] [tag=p] [cpu] [lit=dark] [cam=name:x,y,z:x,y,z:degrees]
import sys,os,json,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import low
import bpy,numpy as np,looks,stage,model
from looks import Net
arg=sys.argv[sys.argv.index('--')+1:];kv=dict(x.split('=',1) for x in arg if '=' in x);D,PIC=[os.path.abspath(x).replace(os.sep,'/')+'/' for x in arg[:2]]
def read():
 J=json.load(open(D+'fighter.json'));B=open(D+'fighter.bin','rb').read();g=lambda k:(lambda s:np.frombuffer(B,s['type'],s['count']*s['wide'],s['at']).reshape(-1,s['wide']))(J['streams'][k]);pos=g('pos').astype(np.float64)*J['box']/32767;o=g('normal').astype(np.float64)/32767;z=1-np.abs(o).sum(1);n=np.concatenate([np.where(z[:,None]>=0,o,(1-np.abs(o[:,::-1]))*np.where(o>=0,1,-1)),z[:,None]],1);n/=np.linalg.norm(n,axis=1,keepdims=True)
 I=g('index').reshape(-1,3)[:,[0,2,1]].astype(np.int64);keep=(g('over')[I[:,0],0]==65535);I=I[keep];uv=g('sheet').astype(np.float64)/65535;uv[:,1]=1-uv[:,1];return J,pos[:,[0,2,1]],n[:,[0,2,1]],uv,g('metres').astype(np.float64)/J['metres'],g('kind'),g('piece')[:,0],I
def baked(s,cls):
 "colour, roughness, metal and slopes as src/craft/hull.glsl.js reads them"
 nm={1:'hull',2:'works'}[s];n=Net('baked %d %d'%(s,cls));u=n.new('UVMap');u.uv_map='sheet'
 def pic(k,data):t=n.new('TexImage');t.image=bpy.data.images.load(PIC+'%s_%s.png'%(nm,k),check_existing=True);t.image.colorspace_settings.name='Non-Color' if data else 'sRGB';n.put(t.inputs[0],u.outputs[0]);return t.outputs[0]
 def vec(op,*a):
  v=n.new('VectorMath',operation=op)
  for i,x in enumerate(a):n.put(v.inputs[3 if op=='SCALE' and i==1 else i],x)
  return v.outputs['Value' if op=='DOT_PRODUCT' else 'Vector']
 def at(k):a=n.new('Attribute');a.attribute_name=k;return a.outputs['Vector']
 orm=n.new('SeparateColor');n.put(orm.inputs[0],pic('orm',True));b=n.new('SeparateColor');n.put(b.inputs[0],pic('bump',True));x=n.sub(n.mul(b.outputs[0],2.),1.);y=n.sub(n.mul(b.outputs[1],2.),1.);z=n.math('SQRT',n.math('MAXIMUM',n.sub(1.,n.add(n.mul(x,x),n.mul(y,y))),0.))
 N=n.new('NewGeometry').outputs['Normal'];gu,gv,f=at('gu'),at('gv'),at('fn');X=vec('NORMALIZE',vec('SUBTRACT',gu,vec('SCALE',f,n.math('DIVIDE',vec('DOT_PRODUCT',gu,N),vec('DOT_PRODUCT',f,N)))));Y=vec('CROSS_PRODUCT',N,X);Y=vec('SCALE',Y,n.math('SIGN',vec('DOT_PRODUCT',Y,gv)));nor=vec('ADD',vec('ADD',vec('SCALE',X,x),vec('SCALE',Y,y)),vec('SCALE',N,z));k=dict(color=pic('base',False),rough=orm.outputs[1],metal=orm.outputs[2],normal=nor)
 if cls==99:                             # slits of a radiator: the deeper, the more they glow. The page needs the same two lines
  g=n.mul(n.span(orm.outputs[0],.62,.05),1/1.5);k.update(emit=n.ramp(g,[(0,(.10,.008,.0)),(.5,(.80,.10,.01)),(1,(1.,.34,.07))]),power=n.mul(n.mul(n.math('POWER',g,1.5),1.1),n.value('ember',1.)))   # the sheet holds one and a half times what shines
 n.bsdf(**k);return n.m
OWN={3:'buried',4:'glass',6:'strip',7:'lamp white',98:'lamp red',8:'lift',16:'lamp'}   # the page makes flashing lamps red on the left, white on the right
def scene():
 J,P,N,uv,me_,kind,piece,I=read();c=kind[I[:,0]].astype(int);eng=np.array([p['system'].startswith('engine') for p in J['pieces']])[piece[I[:,0]]];cl=np.where((c[:,0]==12)&~eng&(c[:,3]>0),99,c[:,0]);cl=np.where((c[:,0]==7)&(P[I].mean(1)[:,0]<0),98,cl);key=cl*4+c[:,3]+4096*np.where((c[:,3]==0)&np.isin(c[:,0],(1,10)),c[:,2]%64+1,0);U=np.unique(key);me=bpy.data.meshes.new('page');n=len(I);use,inv=np.unique(I,return_inverse=True);inv=inv.reshape(-1,3);me.vertices.add(len(use));me.vertices.foreach_set('co',P[use].astype(np.float32).ravel());me.loops.add(3*n);me.loops.foreach_set('vertex_index',inv.astype(np.int32).ravel());me.polygons.add(n);me.polygons.foreach_set('loop_start',np.arange(0,3*n,3,dtype=np.int32))
 Q=P[I];e1,e2=Q[:,1]-Q[:,0],Q[:,2]-Q[:,0];fn=np.cross(e1,e2);fn/=np.maximum(np.linalg.norm(fn,axis=1),1e-14)[:,None];T=uv[I];d1,d2=T[:,1]-T[:,0],T[:,2]-T[:,0];a,b,d=(e1*e1).sum(1),(e1*e2).sum(1),(e2*e2).sum(1);det=np.maximum(a*d-b*b,1e-24)[:,None];r1=(d[:,None]*e1-b[:,None]*e2)/det;r2=(a[:,None]*e2-b[:,None]*e1)/det;gu=r1*d1[:,:1]+r2*d2[:,:1];gv=r1*d1[:,1:]+r2*d2[:,1:]
 slot=np.searchsorted(U,key)
 for k in U:
  own,k=k//4096-1,k%4096;s,m=k%4,k//4
  if m==11:x=None
  elif s:x=baked(s,m)
  elif own>=0:l=J['looks'][own];x=Net('own %d'%own);x.bsdf(color=l[:3],rough=l[3],metal=l[4]);x=x.m
  else:x=bpy.data.materials[OWN.get(m,'gun')]
  me.materials.append(x)
 me.polygons.foreach_set('material_index',slot.astype(np.int32));me.update(calc_edges=True)
 for k,v in(('gu',gu/np.maximum(np.linalg.norm(gu,axis=1),1e-12)[:,None]),('gv',gv/np.maximum(np.linalg.norm(gv,axis=1),1e-12)[:,None]),('fn',fn)):q=me.attributes.new(k,'FLOAT_VECTOR','FACE');q.data.foreach_set('vector',v.astype(np.float32).ravel())
 for k,v in(('sheet',uv),('metres',me_)):l=me.uv_layers.new(name=k);l.data.foreach_set('uv',v[I].astype(np.float32).ravel())
 me.shade_smooth();me.normals_split_custom_set(N[I].reshape(-1,3));o=bpy.data.objects.new('page',me);bpy.context.scene.collection.objects.link(o)
 # displays by their number, the pilot apart: from the seat he is out of the picture
 t=c[:,2];q=c[:,0]==11
 if q.any():
  m=np.empty(n,np.int32);me.polygons.foreach_get('material_index',m);base=len(me.materials)
  for i in range(4):me.materials.append(bpy.data.materials['screen %d'%i])
  m[q]=base+t[q];me.polygons.foreach_set('material_index',m);me.update()
 pil=np.array([bool(p.get('pilot')) for p in J['pieces']])[piece[I[:,0]]];print('%d triangles, classes %s, pilot %d'%(n,sorted({int(k//4) for k in U%4096}),pil.sum()))
 import bmesh;d=me.copy();r=bpy.data.objects.new('pilot',d);bpy.context.scene.collection.objects.link(r)
 for x,w in((me,pil),(d,~pil)):
  bm=bmesh.new();bm.from_mesh(x);bm.faces.ensure_lookup_table();bmesh.ops.delete(bm,geom=[bm.faces[i] for i in np.nonzero(w)[0]],context='FACES');bm.to_mesh(x);bm.free()
 return r
if __name__=='__main__':
 bpy.ops.wm.read_factory_settings(use_empty=True);looks.build();pilot=scene();L=kv.get('lit','dark');looks.state(**dict(dark=dict(idle=0.,burn=0.,ember=.25,heat=0.,lamp=1.))[L]);W=stage.world();stage.lights(1.)
 # the cabin's own lamps, as model.inside() sets them
 J=json.load(open(D+'fighter.json'))
 for i,f in enumerate(J['sockets'].get('flood',[])):
  a=f['at'];e=bpy.data.objects.new('flood %d'%i,None);e['type']='flood';e['rgb']=f['rgb'];e.location=(a[0],a[2],a[1]);bpy.context.scene.collection.objects.link(e)
 bpy.context.view_layer.update();model.inside(W);w,h=map(int,kv.get('size','2560x1600').split('x'));stage.setup(w,h,int(kv.get('spp',64)),cpu='cpu' in arg)
 for c in kv.get('cam','').split('/'):               # cam=name:x,y,z of the lens:x,y,z it looks at:degrees upright, several with /
  if c:n,e,t,g=c.split(':');model.VIEWS[n]=(tuple(map(float,e.split(','))),tuple(map(float,t.split(','))),float(g))
 for v in kv['views'].split(','):
  t0=time.time();seat=v.startswith(('seat','hood'));bpy.data.objects['land'].hide_render=not seat;W.node_tree.nodes['what the lens sees'].inputs[0].default_value=0. if seat else 1.;pilot.hide_render=seat;stage.camera(v,view=model.VIEWS[v]);stage.shoot(model.HERE+'work/%s_%s.png'%(kv.get('tag','p'),v));print(v,'%.0f s'%(time.time()-t0))

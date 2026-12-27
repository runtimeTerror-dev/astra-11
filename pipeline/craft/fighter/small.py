# The finished model as one small file for the project: packed, pictures inside, no path of this machine in it. sh b.sh small.py [from.blend] [to.blend]
import bpy,sys,os,re
H=os.path.dirname(os.path.abspath(__file__)).replace('\\','/')+'/';a=sys.argv[sys.argv.index('--')+1:];A=os.path.abspath(a[0]) if a else H+'fighter.blend';B=os.path.abspath(a[1]) if len(a)>1 else H+'fighter_small.blend'
bpy.ops.wm.open_mainfile(filepath=A);bpy.context.preferences.filepaths.save_version=0
for i in bpy.data.images:
 if i.source=='FILE' and not i.packed_file:i.pack()
 i.filepath_raw='//'+i.name
 for p in i.packed_files:p.filepath='//'+i.name
for s in bpy.data.scenes:s.render.filepath='//'
bpy.ops.wm.save_as_mainfile(filepath=B,compress=False,relative_remap=False)
# what the windows of Blender remember of this machine's folders
d=open(B,'rb').read();q=re.compile(rb'(?:[A-Za-z]:[\\/]|/)(?:[Uu]sers|home)[\\/][^\x00]*');f=q.findall(d);d=q.sub(lambda m:b'\0'*len(m.group()),d);open(B,'wb').write(d);print('paths taken out:',len(f),{os.path.basename(x.replace(b'\\',b'/')) for x in f})
bpy.ops.wm.open_mainfile(filepath=B);bpy.context.preferences.filepaths.save_version=0;bpy.ops.wm.save_as_mainfile(filepath=B,compress=True,relative_remap=False)
import zstandard,io
z=zstandard.ZstdDecompressor().stream_reader(open(B,'rb'),read_across_frames=True).read();print('%s: %.1f MB, %.1f MB unpacked, paths left: %s'%(os.path.basename(B),os.path.getsize(B)/1e6,len(z)/1e6,[x[:60] for x in q.findall(z)]),'pictures',[(i.name,i.filepath,bool(i.packed_file)) for i in bpy.data.images])

# Source beside the exported craft with its baked sheets. sh p.sh pairs.py rNN [source=src] [proof=p]
#  sheets/rNN.jpg: whole views, left the source, right what the page gets. sheets/rNN_close.jpg: the same places point by point, 1 to 1 out of 2560x1600
import sys,os
from PIL import Image,ImageDraw,ImageFont
kv=dict(x.split('=') for x in sys.argv[2:]);A,B=kv.get('source','src'),kv.get('proof','p');N=sys.argv[1];W,H=1600,1000
V=[('chase155','from behind, 15.5 m, 65 degrees'),('engine','one engine from 3.5 m'),('cockpit','cabin from outside'),('seat','from the seat, 74 degrees'),('top','from above')]
# middle of each place in the picture of 2560x1600
C=dict(chase155=[(1280,1210)],engine=[(1450,560),(1750,1150),(450,900)],cockpit=[(560,560),(1000,900),(1900,1050)],seat=[(1280,1200),(560,1320),(2160,900)],top=[(1280,800),(1280,300)])
try:f=ImageFont.truetype('arial.ttf',26)
except OSError:f=ImageFont.load_default()
load=lambda t,v:next((Image.open(p).convert('RGB') for p in('work/%s_%s_dark.png'%(t,v),'work/%s_%s.png'%(t,v)) if os.path.exists(p)),None)
def note(d,x,y,t):d.rectangle((x,y,x+d.textlength(t,font=f)+20,y+36),fill=(0,0,0));d.text((x+10,y+3),t,font=f,fill=(230,230,230))
P=[(v,t,load(A,v),load(B,v)) for v,t in V];P=[p for p in P if p[2] and p[3]];s=Image.new('RGB',(2*W+8,len(P)*(H+8)));d=ImageDraw.Draw(s)
for i,(v,t,a,b) in enumerate(P):
 for j,(x,k) in enumerate(((a,'source, '),(b,'exported, baked, '))):s.paste(x.resize((W,H),Image.LANCZOS),(j*(W+8),i*(H+8)));note(d,j*(W+8)+10,i*(H+8)+10,k+t)
s.save('sheets/%s.jpg'%N,quality=92);w,h=800,560;n=sum(len(C[p[0]]) for p in P);s=Image.new('RGB',(2*(2*w+4)+12,((n+1)//2)*(h+8)));d=ImageDraw.Draw(s);k=0
for v,t,a,b in P:
 for x,y in C[v]:
  X=(k%2)*(2*w+16);Y=(k//2)*(h+8);x=min(max(x,w//2),a.width-w//2);y=min(max(y,h//2),a.height-h//2);q=(x-w//2,y-h//2,x+w//2,y+h//2);s.paste(a.crop(q),(X,Y));s.paste(b.crop(q),(X+w+4,Y));note(d,X+8,Y+8,'source');note(d,X+w+12,Y+8,'exported');k+=1
s.save('sheets/%s_close.jpg'%N,quality=93);print('sheets/%s.jpg, sheets/%s_close.jpg:'%(N,N),[p[0] for p in P])

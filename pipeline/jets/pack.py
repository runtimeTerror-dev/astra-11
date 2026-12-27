# Makes assets/jets/cells.webp out of what cells.html has solved: one strip for each ratio of pressures, from 1.4 at the bottom of
# the air to 42 at its top, the way along the stream to the right, the way out from its middle downward.
#   python pipeline/jets/pack.py .test/cells/f assets/jets/cells.webp
# Lengths along are counted in the way to the first shock, so that it stands at the same place in every strip and the streams can
# go from one to the next. Red: how much the gas glows, two to the power of 14 (red - 1) times 2, the mouth being 1. Green: share of
# exhaust. Blue: how steeply the pressure rises, the fronts of the shocks. What it prints belongs into src/craft/jets.glsl.js.
import array,base64,json,math,sys
from PIL import Image
RATIOS=[1.4,2.4,4.2,7.5,13,24,42];NS,NR,SPAN,ALONG,OUT,WIDE=512,48,13.5,1.25,1.3,2.3
def faces(L,k,n):return [L*math.sinh(k*i/n)/math.sinh(k) for i in range(n+1)]
img=Image.new('RGB',(NS,NR*len(RATIOS)));px=img.load();first=[];wide=[]
for l,ratio in enumerate(RATIOS):
    d=json.load(open(f'{sys.argv[1]}/c{ratio:g}.json'));q=array.array('f',base64.b64decode(d['mean']));nx,nr=d['nx'],d['nr']
    fx,fr=faces(d['X'],d['kx'],nx),faces(d['W'],d['kr'],nr);xc=[(a+b)/2 for a,b in zip(fx,fx[1:])];rc=[(a+b)/2 for a,b in zip(fr,fr[1:])]
    at=lambda i,j,k:q[6*(max(0,min(nr-1,j))*nx+max(0,min(nx-1,i)))+k]
    # The first shock on the axis: where the pressure has come half way back from its first low.
    p=[at(i,0,3) for i in range(nx)];low=0
    while p[low+1]<p[low] or xc[low]<.5:low+=1
    top=low
    while p[top+1]>p[top]*1.0005:top+=1
    half=(p[low]+p[top])/2;i=low
    while p[i]<half:i+=1
    x1=xc[i];first.append(x1);wide.append(d['Rj'])
    glow=lambda i,j:(lambda r,y,t:y*r*r*math.exp(-26/t))(at(i,j,0),at(i,j,4),at(i,j,5))
    e0=(ratio/d['HOT'])**2*math.exp(-26/d['HOT'])
    def front(i,j):
        i=max(0,min(nx-1,i));j=max(0,min(nr-1,j));a,b=max(0,i-1),min(nx-1,i+1);c,e=max(0,j-1),min(nr-1,j+1)
        gx=(math.log(at(b,j,3))-math.log(at(a,j,3)))/(xc[b]-xc[a]);gr=(math.log(at(i,e,3))-math.log(at(i,c,3)))/(rc[e]-rc[c])
        # Only where the gas runs into higher pressure: a shock, not a fan.
        u,v=at(i,j,1),at(i,j,2);return max(0,(gx*u+gr*v)/math.hypot(u,v,.05))*at(i,j,4)
    def find(L,x):
        a,b=0,len(L)-1
        while b-a>1:
            m=(a+b)//2
            if L[m]<=x:a=m
            else:b=m
        return a,max(0,min(1,(x-L[a])/(L[b]-L[a])))
    ax=[find(xc,min(xc[-1],SPAN*x1*((s+.5)/NS)**ALONG)) for s in range(NS)];ar=[find(rc,WIDE*d['Rj']*((r+.5)/NR)**OUT) for r in range(NR)]
    lay=lambda g,i,a,j,b:(g(i,j)*(1-a)+g(i+1,j)*a)*(1-b)+(g(i,j+1)*(1-a)+g(i+1,j+1)*a)*b
    G=[[glow(i,j) for i in range(nx)] for j in range(nr)];S=[[front(i,j) for i in range(nx)] for j in range(nr)];Y=[[at(i,j,4) for i in range(nx)] for j in range(nr)]
    pick=lambda T:lambda i,j:T[min(nr-1,j)][min(nx-1,i)]
    peak=0
    for r,(j,b) in enumerate(ar):
        for s,(i,a) in enumerate(ax):
            e=lay(pick(G),i,a,j,b)/e0;y=lay(pick(Y),i,a,j,b);f=lay(pick(S),i,a,j,b)*d['Rj'];peak=max(peak,e if s>40 else 0)
            # What was not solved any more fades.
            u=SPAN*x1*((s+.5)/NS)**ALONG;k=max(0,min(1,(d['X']*.98-u)/(.12*d['X'])));e*=k;f*=k
            px[s,l*NR+r]=(round(255*max(0,min(1,1+math.log2(max(e,1e-9)/2)/14))),round(255*max(0,min(1,y))),round(255*(max(0,min(1,f/4))**.5)))
    print(ratio,'first shock',round(x1,3),'Rj',round(d['Rj'],3),'brightest behind it',round(peak,4),'length',round(d['X']/x1,1))
img.save(sys.argv[2],lossless=True,quality=100,method=6);img.save('.test/cells/cells.png')
print('FIRST=['+','.join(f'{x:.3f}' for x in first)+'],BROAD=['+','.join(f'{x:.3f}' for x in wide)+']')
import os;print(os.path.getsize(sys.argv[2]),'bytes')

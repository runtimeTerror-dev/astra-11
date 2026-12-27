# What the displays show in the pictures (the page draws its own): four small images, drawn from nothing
from PIL import Image,ImageDraw
import math,random
import os
H=os.path.dirname(os.path.abspath(__file__))+'/work/screen%d.png'
O,C,W,D=(255,150,50),(120,200,255),(235,235,225),(60,70,80)
def new(w=640,h=480):i=Image.new('RGB',(w,h),(2,4,6));return i,ImageDraw.Draw(i)
i,d=new();cx,cy=320,235                                           # middle: attitude and rings
for r in(70,130,190):d.ellipse((cx-r,cy-r,cx+r,cy+r),outline=D,width=2)
for a in range(0,360,15):r0=190 if a%45 else 176;d.line((cx+r0*math.cos(math.radians(a)),cy+r0*math.sin(math.radians(a)),cx+200*math.cos(math.radians(a)),cy+200*math.sin(math.radians(a))),fill=C if a%45 else W,width=2)
for k in range(-4,5):y=cy+k*34+10;w=80 if k%2==0 else 40;d.line((cx-w,y-k*3,cx-18,y),fill=C,width=2);d.line((cx+18,y,cx+w,y+k*3),fill=C,width=2)
d.line((cx-60,cy,cx-16,cy,cx-8,cy+10,cx,cy,cx+8,cy+10,cx+16,cy,cx+60,cy),fill=O,width=4)
for x,s in((30,1),(560,-1)):
 d.rectangle((x,70,x+50,400),outline=D,width=2)
 for k in range(12):d.line((x+(0 if s<0 else 30),80+k*28,x+(20 if s<0 else 50),80+k*28),fill=C,width=2)
 d.rectangle((x-6,216,x+56,254),fill=(2,4,6),outline=O,width=2);d.text((x+8,226),'0421' if s>0 else '1180',fill=O)
i.save(H%1)
i,d=new()                                                        # left: the four engines
for k in range(4):
 x=60+k*145;d.rectangle((x,60,x+90,330),outline=D,width=2);f=(.62,.58,.66,.61)[k];d.rectangle((x+6,330-int(262*f),x+84,326),fill=(130,70,20));d.line((x,330-int(262*f),x+90,330-int(262*f)),fill=O,width=4)
 for j in range(10):d.line((x+90,70+j*26,x+100,70+j*26),fill=C,width=2)
 d.arc((x+5,360,x+85,440),150,390,fill=C,width=4);a=math.radians(150+240*f);d.line((x+45,400,x+45+34*math.cos(a),400+34*math.sin(a)),fill=W,width=3)
i.save(H%0)
i,d=new();random.seed(5)                                         # right: map with rings
for r in(60,120,180,240):d.ellipse((320-r,260-r*.62,320+r,260+r*.62),outline=D,width=2)
d.arc((140,150,500,370),200,340,fill=O,width=6);d.ellipse((296,245,344,275),fill=(0,0,0),outline=O,width=3);P=[(120,420),(200,330),(300,350),(420,300),(520,180),(600,120)];d.line(P,fill=C,width=3)
for p in P:d.rectangle((p[0]-5,p[1]-5,p[0]+5,p[1]+5),outline=W,width=2)
for k in range(40):x,y=random.randint(20,620),random.randint(20,460);d.point((x,y),fill=C)
for k in range(6):d.line((20,40+k*16,20+random.randint(60,140),40+k*16),fill=(70,110,140),width=4)
i.save(H%2)
i,d=new(600,200)                                                 # row of warning lights
for k in range(5):
 for j in range(2):c=[(40,44,48),(150,80,20),(40,44,48),(40,90,50),(40,44,48)][(k+j*2)%5];d.rectangle((12+k*117,12+j*92,117+k*117,92+j*92),fill=c,outline=(80,84,88),width=2)
i.save(H%3)

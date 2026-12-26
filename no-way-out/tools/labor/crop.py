# crop.py <out> <x0> <x1> <y0> <y1> <hoehe> <bilder…>  – gleiche Ausschnitte nebeneinander (Anteile 0…1)
import sys
from PIL import Image
o,x0,x1,y0,y1,h=sys.argv[1],*map(float,sys.argv[2:6]),int(sys.argv[6]); l=[]
for p in sys.argv[7:]:
    im=Image.open(p).convert('RGB'); W,H=im.size; c=im.crop((int(W*x0),int(H*y0),int(W*x1),int(H*y1))); l.append(c.resize((int(c.width*h/c.height),h),Image.LANCZOS))
w=Image.new('RGB',(sum(i.width for i in l),h)); x=0
for i in l: w.paste(i,(x,0)); x+=i.width
w.save(o,quality=88)

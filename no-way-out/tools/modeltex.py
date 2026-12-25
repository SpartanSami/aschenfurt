# 3D-Modelle (Poly Haven, CC0) – Teil 2: Bilder. Aufruf: python3 -I tools/modeltex.py <roh-ordner> <ausgabe von models.mjs>
# Farbe (mit eingerechneter Verschattung) und vier graue Kacheln (Relief x, y, Rauheit, Metall) als WebP nach assets/tex/m_*,
# dazu alle Geometrien in assets/models.bin und das Verzeichnis src/data/models.js.
import sys,os,json,io
import numpy as np
from PIL import Image
from concurrent.futures import ProcessPoolExecutor
raw,out=sys.argv[1:3]; ROOT=os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')); info=json.load(open(os.path.join(out,'info.json')))
LST=json.load(open(os.path.join(ROOT,'tools/model_list.json')))
def img(d,p,mode,n):
    q=os.path.normpath(os.path.join(d,p)); assert q.startswith(os.path.normpath(d)+os.sep)
    im=Image.open(q).convert(mode); return np.asarray(im.resize((n,n),Image.LANCZOS),np.float32)/255
def enc(a,goal,mode,lo=30,hi=88):
    im=Image.fromarray(np.uint8(np.clip(a,0,1)*255+.5),mode); best=None
    for q in range(hi,lo-1,-6):
        b=io.BytesIO(); im.save(b,'WEBP',quality=q,method=6,alpha_quality=70); best=b.getvalue()
        if len(best)<=goal: break
    return best
def one(name):
    m=info[name]; d=os.path.join(raw,m['id']); n=m['tex']; r=max(128,n//2); C=[];R=[]; alpha=any(x['alpha']=='MASK' for x in m['mats'])
    for x in m['mats']:
        c=img(d,x['c'],'RGBA' if alpha else 'RGB',n) if x['c'] else np.ones((n,n,4 if alpha else 3),np.float32)*.6
        if x['cf']: c[...,:3]*=np.array(x['cf'][:3],np.float32)**(1/2.2)
        if x['ao']: c[...,:3]*=1-.75*(1-img(d,x['ao'],'RGB',n)[...,:1])
        if alpha:   # Farbe in durchsichtige Bereiche ausdehnen (keine hellen Ränder)
            a=c[...,3:]; k=np.asarray(Image.fromarray(np.uint8(np.concatenate([c[...,:3]*a,a],-1)*255),'RGBA').resize((n//16,n//16),Image.BOX).resize((n,n),Image.BILINEAR),np.float32)/255
            c[...,:3]=c[...,:3]*a+(k[...,:3]/np.maximum(k[...,3:],.02))*(1-a)
        C.append(c)
        nm=img(d,x['n'],'RGB',r)*2-1 if x['n'] else np.zeros((r,r,3),np.float32)+np.array([0,0,1],np.float32)
        mr=img(d,x['mr'],'RGB',r) if x['mr'] else np.ones((r,r,3),np.float32)
        R.append(np.stack([nm[...,0]*x['ns'],nm[...,1]*x['ns'],mr[...,1]*x['rf'],mr[...,2]*x['mf']],0))
    c=np.concatenate(C,1); g=np.concatenate(R,2); k=max(.05,float(np.percentile(np.abs(g[:2]),99.7))); r0,r1=[float(v) for v in np.percentile(g[2],[.5,99.5])]; r1=max(r1,r0+.02); met=g[3]
    tiles=[g[0]/k*.5+.5,g[1]/k*.5+.5,(g[2]-r0)/(r1-r0)]; mt=round(float(met.mean()),2); var=float(met.std())>.08
    if var: tiles.append(met)
    s=LST[name][4].get('goal',1) if len(LST[name])>4 else 1
    a=enc(c,int(n*n*.17*len(C)*s),'RGBA' if alpha else 'RGB'); b=enc(np.concatenate(tiles,0),int(r*r*len(tiles)*.085*len(C)*s),'L',24,80)
    return name,a,b,{'nk':round(k,3),'rr':[round(r0,3),round(r1,3)],'mt':'t' if var else mt,**({'al':1} if alpha else {})}
def main():
    names=[n for n in LST if n!='_' and n in info]; blob=b''; man={}; tot=0
    for f in os.listdir(os.path.join(ROOT,'assets/tex')):
        if f.startswith('m_'): os.remove(os.path.join(ROOT,'assets/tex',f))
    draw=[n for n in names if not info[n]['opt'].get('same')]
    with ProcessPoolExecutor(4) as ex: res={r[0]:r for r in ex.map(one,draw)}
    for n in names:
        m=info[n]; b=open(os.path.join(out,n+'.bin'),'rb').read(); same=m['opt'].get('same')
        e={'o':len(blob),'l':len(b),'n':m['n'],'i':[m['i0'],m['i1']],'p':m['p'],'u':m['u'],**(res[same][3] if same else res[n][3]),**({'t':same} if same else {})}; blob+=b; man[n]=e
        if not same:
            open(os.path.join(ROOT,'assets/tex/m_'+n+'_c.webp'),'wb').write(res[n][1]); open(os.path.join(ROOT,'assets/tex/m_'+n+'_n.webp'),'wb').write(res[n][2]); tot+=len(res[n][1])+len(res[n][2])
    open(os.path.join(ROOT,'assets/models.bin'),'wb').write(blob)
    open(os.path.join(ROOT,'src/data/models.js'),'w').write('// Automatisch erzeugt (tools/models.mjs + tools/modeltex.py): Modelle von Poly Haven (CC0).\n// o/l Lage in models.bin, n Ecken, i Dreiecks-Ecken (normal/Handy), p Grenzen, u UV-Grenzen, nk Reliefstärke, rr Rauheit von/bis, mt Metall (Zahl oder Kachel)\nexport const MODELS = '+json.dumps(man,separators=(',',':')).replace('},','},\n')+';\n')
    print(len(man),'Modelle, Geometrie',round(len(blob)/1024),'KB, Bilder',round(tot/1024),'KB')
if __name__=='__main__': main()

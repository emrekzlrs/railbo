# Makes a version of every train sprite in each of the 6 station colors: t_<base>_<color>_{l,c}.webp
import json, numpy as np
from PIL import Image
from recolor import recolor
A="/home/claude/railbo-app/public/a/"
BASES=['tr','it','jp','ch','metro','night','service','freight','steam','bullet','gold']
COLS=['red','blue','green','yellow','purple','orange','grey']  # grey = hidden in fog
man=json.load(open(A+"manifest.json"))
for b in BASES:
    for p in 'lc':
        src=Image.open(A+f"t_{b}_{p}.webp").convert('RGBA')
        a=np.asarray(src).astype(np.float32)/255
        lit=(a[...,0]>.75)&(a[...,1]>.62)&(a[...,2]<.55) if b=='night' else None   # keep lit windows
        for c in COLS:
            im=recolor(src,c)
            if lit is not None:
                o=np.asarray(im).copy(); o[lit]=(a[lit]*255).astype(np.uint8); im=Image.fromarray(o,'RGBA')
            k=f"t_{b}_{c}_{p}"; im.save(A+k+".webp","WEBP",quality=86,method=4)
            man[k]=dict(man[f"t_{b}_{p}"])
# classic skin in grey (t_grey_*) made from the red classic train
for p in 'lc':
    recolor(Image.open(A+f"t_red_{p}.webp").convert('RGBA'),'grey').save(A+f"t_grey_{p}.webp","WEBP",quality=86,method=4); man[f"t_grey_{p}"]=dict(man[f"t_red_{p}"])
json.dump(man,open(A+"manifest.json","w"),indent=0)
print(len(man))

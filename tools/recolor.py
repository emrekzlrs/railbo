import numpy as np, sys
from PIL import Image
COL={'red':'#e0392b','blue':'#2f6fd6','green':'#2ea14a','yellow':'#f2b51f','purple':'#8e44ad','orange':'#f07f16','grey':'#9aa0a8'}
def hx(h): return np.array([int(h[i:i+2],16) for i in (1,3,5)],np.float32)/255
def recolor(im, color, keep_dark=0.22):
    a=np.asarray(im.convert('RGBA')).astype(np.float32)/255
    rgb=a[...,:3]; L=rgb@np.array([.299,.587,.114],np.float32)
    t=hx(COL[color]); tl=float(t@np.array([.299,.587,.114]))
    # map luminance so mid-body tone -> target color, highlights -> lighter tint, shadows darker
    Lref=np.median(L[(a[...,3]>.5)&(L>keep_dark)])
    k=L/Lref
    out=np.where(k[...,None]<=1, t*k[...,None], t+(1-t)*np.clip((k[...,None]-1)*0.9,0,0.7))
    w=np.clip((L-keep_dark)/0.12,0,1)[...,None]   # keep dark details (windows, wheels)
    res=rgb*(1-w)+out*w
    o=np.concatenate([np.clip(res,0,1),a[...,3:]],-1)
    return Image.fromarray((o*255).astype(np.uint8),'RGBA')
if __name__=='__main__':
    src=sys.argv[1]
    for k in ['tr','it','jp','ch','metro','night']:
        pass

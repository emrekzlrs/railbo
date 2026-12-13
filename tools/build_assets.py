# Builds web assets (WebP) + manifest from cut sprites.
import json, os, numpy as np, cv2
from PIL import Image
R="/home/claude/railbo/"; P="/home/claude/oyun/parca/"; U="/mnt/user-data/uploads/"
OUT="/home/claude/railbo-app/public/a/"; os.makedirs(OUT,exist_ok=True)
man={}
def largest(im):
    a=np.array(im.split()[3]); n,lab,st,_=cv2.connectedComponentsWithStats((a>30).astype(np.uint8),8)
    if n<=2: return im
    big=1+np.argmax(st[1:,4]); keep=cv2.dilate((lab==big).astype(np.uint8),np.ones((15,15),np.uint8))
    arr=np.array(im); arr[...,3]=np.where(keep>0,arr[...,3],0); im=Image.fromarray(arr); return im.crop(im.getbbox())
def degreen(im):
    a=np.array(im).astype(np.int16); r,g,b=a[...,0],a[...,1],a[...,2]
    m=np.maximum(r,b); gg=np.where(g>m+25,m+6,g); a[...,1]=gg; return Image.fromarray(a.clip(0,255).astype(np.uint8))
def save(key,src,maxd=256,crop=None,ops=(),q=86,meta=None,img=None):
    im=img if img is not None else Image.open(src).convert("RGBA")
    if crop: im=im.crop(crop)
    for o in ops: im=o(im)
    if im.mode=="RGBA" and im.getbbox(): im=im.crop(im.getbbox())
    s=min(1,maxd/max(im.size)); 
    if s<1: im=im.resize((max(1,round(im.width*s)),max(1,round(im.height*s))),Image.LANCZOS)
    im.save(OUT+key+".webp","WEBP",quality=q,method=4)
    man[key]=dict(w=im.width,h=im.height,**(meta or {}))
def ui(n): return R+"ui/"+n+".png"
def g3(n): return R+"g3p/"+n+".png"
def g4(n): return R+"g4p/"+n+".png"
# ---------- UI ----------
for k,n,m in [("ust","ust_0",1100),("alt","alt_0",1100),("star","ikon_0",160),("star_off","ikon_1",160),("heart","ikon_2",128),("heart_off","ikon_3",128),
  ("pause","ikon_4",160),("lever","ikon_5",200),("lever_off","ikon_6",200),("clock","ikon_7",128),("tunnel_ico","ikon_8",160),
  ("ticket_gold","bilet_0",300),("ticket","bilet_1",300),("lvl_lock","seviye_0",200),("lvl_open","seviye_1",200),("lvl_done","seviye_2",200),("lvl_cur","seviye_3",240),
  ("btn_green","buton_0",560),("btn_red","buton_1",560),("btn_yellow","buton_2",560),("btn_gear","buton_3",160),("btn_sound","buton_4",160),("btn_music","buton_5",160),
  ("btn_vib","buton_6",160),("btn_home","buton_7",160),("btn_retry","buton_8",160),("btn_arrow","buton_9",160),
  ("coin","efekt_13",128),("conf1","efekt_10",64),("conf2","efekt_11",64),("conf3","efekt_14",64),("conf4","efekt_15",64),("sparkle","efekt_12",256),
  ("smoke0","efekt_0",160),("smoke1","efekt_1",160),("smoke2","efekt_2",160),("spark","efekt_9",128),
  ("panel_win","panel_0",1000),("panel_lose","panel_1",1000),("bubble","balon_0",300),("warn","balon_1",160),("noads","balon_2",160),("check","balon_3",128),
  ("boom","patlama_0",400),("logo","logo_0",900),("sig_red","sinyal_0",120),("sig_green","sinyal_1",120)]:
    save(k,ui(n),m)
for i in range(6): save(f"face{i}",ui(f"yuz_{i}"),220)
for i in range(12):
    if os.path.exists(ui(f"yolcu_{i}")): save(f"pax{i}",ui(f"yolcu_{i}"),160)
for i in range(4): save(f"mascot{i}",ui(f"maskotlar_{i}"),420)   # 0 jump,1 point,2 whistle,3 worried
save("mascot_main",P+"maskot_0.png",420)
# gold glow ticket fix (green glow -> gold)
def goldglow(im):
    a=np.array(im).astype(np.float32); r,g,b=a[...,0],a[...,1],a[...,2]; green=(g>r+15)&(g>b+15)
    k=np.clip((g-np.maximum(r,b))/120,0,1); a[...,0]=np.where(green,255,r); a[...,1]=np.where(green,215-20*k,g); a[...,2]=np.where(green,90,b)
    return Image.fromarray(a.clip(0,255).astype(np.uint8))
save("ticket_gold",ui("bilet_0"),300,ops=(goldglow,)); save("lvl_cur",ui("seviye_3"),240,ops=(goldglow,)); save("sparkle",ui("efekt_12"),256,ops=(goldglow,))
# ---------- trains: loco + car ----------
def train(key, src, cuts, body=None):
    im=Image.open(src).convert("RGBA")
    lo=im.crop((0,0,cuts[0],im.height)); ca=im.crop((cuts[0],0,cuts[1],im.height))
    save(key+"_l",None,400,img=lo); save(key+"_c",None,300,img=ca)
TR={"tr":(g3("trenler1_0"),(1016,1675)),"it":(g3("trenler1_1"),(1016,1675)),"jp":(g3("trenler1_2"),(1016,1675)),
    "ch":(g3("trenler2_0"),(1016,1675)),"metro":(g3("trenler2_1"),(1016,1675)),"night":(g3("trenler2_2"),(1016,1675))}
for k,(s,c) in TR.items(): train("t_"+k,s,c)
SK={"red":(P+"tren_0.png",(706,1357)),"blue":(P+"tren_1.png",(706,1357)),"green":(P+"tren_2.png",(706,1357)),"yellow":(P+"tren_3.png",(706,1357)),
    "purple":(ui("renk_0"),(674,1348)),"orange":(ui("renk_1"),(674,1348)),"steam":(ui("ozel_0"),(987,1618)),"gold":(ui("ozel_1"),(982,1615)),
    "service":(ui("ozel_2"),(965,1595)),"bullet":(ui("ekspres_0"),(672,1100)),"freight":(ui("ekspres_1"),(670,1340))}
for k,(s,c) in SK.items(): train("t_"+k,s,c)
# ---------- stations (6 colors: red blue green yellow purple orange) ----------
ST={"tr":[P+"istasyon_0.png",P+"istasyon_1.png",P+"istasyon_2.png",P+"istasyon_3.png",ui("renk_2"),ui("renk_3")],
    "it":[g3(f"it_istasyon_{i}") for i in range(6)],"jp":[g3(f"jp_istasyon_{i}") for i in range(6)],
    "ch":[g4(f"kar_ist_{i}") for i in range(6)],"metro":[g4(f"mod_ist_{i}") for i in range(6)],"night":[g4(f"ahs_ist_{i}") for i in range(6)],
    "autumn":[g4(f"sonb_ist_{i}") for i in range(6)]}
COL=["red","blue","green","yellow","purple","orange"]
TRK={"tr":.935,"it":.895,"jp":.895,"ch":.93,"metro":.92,"night":.92,"autumn":.92}
for w,lst in ST.items():
    for c,s in zip(COL,lst): save(f"st_{w}_{c}",s,460,meta=dict(trk=TRK[w]),ops=((degreen,) if w in ("metro","ch") else ()))
# ---------- tunnels (mouth = rail point at portal face, fraction of w/h after trim) ----------
TU={"rock":(g4("tunel_kaya_0"),.70,.50),"rock2":(g4("tunel_kaya_1"),.68,.50),"snow":(g4("tunel_tema_0"),.82,.33),"autumn":(g4("tunel_tema_1"),.80,.42),"concrete":(g4("tunel_tema_2"),.62,.40)}
for k,(s,mx,my) in TU.items():
    im=Image.open(s).convert("RGBA"); W0,H0=im.size; im2=largest(im) if k!="concrete" else im.crop((int(W0*.07),0,W0,H0))
    # recompute mouth after trim
    a=np.array(im.split()[3]); a2=np.array(im2.split()[3])
    # find offset of im2 in im via bbox of kept component
    arr=np.array(im); 
    full=Image.open(s).convert("RGBA"); 
    from PIL import ImageChops
    # offset: largest() crops getbbox of kept mask; locate by template of alpha bbox
    n,lab,st,_=cv2.connectedComponentsWithStats((a>30).astype(np.uint8),8)
    if k=="concrete": x0,y0=int(W0*.07),0
    elif n>2:
        big=1+np.argmax(st[1:,4]); x0=st[big,0]; y0=st[big,1]
    else: x0,y0=0,0
    mxp=(mx*W0-x0)/im2.width; myp=(my*H0-y0)/im2.height
    save("tun_"+k,None,420,img=im2,meta=dict(mx=round(mxp,3),my=round(myp,3)))
# ---------- decor per theme ----------
DEC={"tr":[g3(f"tr_dekor_{i}") for i in range(11)]+[P+f"dekor_{i}.png" for i in (0,1,5,6,10,13,2,4,12,14,16,17)],
     "it":[g3(f"it_dekor_{i}") for i in range(12)],"jp":[g3(f"jp_dekor_{i}") for i in range(11)]+[g4(f"sonb_dekor_{i}") for i in range(10)],
     "ch":[g3(f"ch_dekor_{i}") for i in range(12)]+[g4(f"kis_dekor_{i}") for i in (0,1,2,3,4,5,6,9,10,11,12)],
     "metro":[g3(f"metro_dekor_{i}") for i in range(9)]+[g4(f"sehir_{i}") for i in (0,1,2,3,4,10,11)],
     "night":[g3(f"gece_dekor_{i}") for i in range(11)]}
for w,lst in DEC.items():
    for i,s in enumerate(lst):
        if os.path.exists(s): save(f"d_{w}_{i}",s,260)
# ---------- obstacles / props ----------
for k,s,m in [("cow0",g4("ciftlik_1"),200),("cow1",g4("ciftlik_2"),220),("cow2",g4("ciftlik_3"),220),("sheep",g4("ciftlik_4"),180),
              ("car_red",g4("sehir_7"),140),("car_blue",g4("sehir_8"),140),("car_green",g4("sehir_9"),140),("taxi",g4("sehir_6"),140),
              ("cross_open",g4("gecit_0"),420),("cross_closed",g4("gecit_1"),420),("windmill",g4("ciftlik_0"),260)]:
    save(k,s,m)
# ---------- landmarks / features ----------
for k,n in [("lm_tr","tr_simge_0"),("lm_it","it_simge_0"),("lm_jp","jp_simge_0"),("lm_ch","ch_simge_0"),("lm_metro","metro_simge_0"),("lm_night","gece_simge_0")]:
    save(k,g3(n),420)
for i in range(6): save(f"stamp{i}",g3(f"damgalar_{i}"),300)
save("passport",g3("pasaport_0"),300); save("passport_open",g3("pasaport_1"),900)
for i,n in enumerate(["splash0","splash1","splash2","puddle0","puddle1","fog0","fog1","snowpile","flake"]): save("fx_"+n,g3(f"hava_efekt_{i}"),300)
for i,n in enumerate(["frozen","ice","rain","fog","snow","sun"]): save("w_"+n,g3(f"hava_ikon_{i}"),200)
for i,n in enumerate(["tip","love","angry","hurry"]): save("bub_"+n,g3(f"bahsis_{i}"),200)
for i,n in enumerate(["bronze","silver","gold","diamond"]): save("lg_"+n,g3(f"lig_{i}"),260)
for i,n in enumerate(["rail","chest_open","chest","chest_locked","pticket"]): save("ps_"+n,g3(f"sezon_{i}"),420 if i==0 else 300,ops=((goldglow,) if i==1 else ()))
# ---------- grounds ----------
for k,s in [("tr",U+"45b275a7-image.jpg"),("it",R+"g3/3-17_zemin_toskana.jpg"),("jp",U+"ccf7204e-image.jpg"),("ch",U+"2ebbdf5d-image.jpg"),
            ("metro",R+"g3/3-18_zemin_kaldirim.jpg"),("night",R+"g3/3-19_zemin_gece.jpg")]:
    im=Image.open(s).convert("RGB").resize((768,768),Image.LANCZOS); im.save(OUT+f"g_{k}.webp","WEBP",quality=80); man["g_"+k]=dict(w=768,h=768)
im=Image.open(U+"84a5a53a-image.jpg").convert("RGB"); im.thumbnail((1080,1920)); im.save(OUT+"mapbg.webp","WEBP",quality=80); man["mapbg"]=dict(w=im.width,h=im.height)
im=Image.open(U+"87ca1e9d-image.jpg").convert("RGB"); im.thumbnail((512,512)); im.save(OUT+"appicon.webp","WEBP",quality=85); man["appicon"]=dict(w=im.width,h=im.height)
json.dump(man,open(OUT+"manifest.json","w"),indent=0)
tot=sum(os.path.getsize(OUT+f) for f in os.listdir(OUT)); print(len(man),"assets",round(tot/1e6,2),"MB")

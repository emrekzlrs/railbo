# Draws the train tokens for the match-3 stage (own vector art) -> public/a/m_*.webp
import json, sys
from playwright.sync_api import sync_playwright
from PIL import Image
import io
A='/home/claude/railbo-app/public/a/'
OL='#3f1f10'
C={'red':('#ff8a72','#e0392b','#96160f'),'blue':('#8fc4ff','#2f6fd6','#173c8c'),'green':('#8fe08a','#2ea14a','#125c2a'),
   'yellow':('#ffe98a','#f5b91f','#b06f05'),'purple':('#d9a3f2','#8e44ad','#4f1c69'),'orange':('#ffc27a','#f07f16','#a24a05'),'gold':('#fff6b8','#ffcb2e','#b87708')}
def defs(k):
    l,m,d=C[k]
    return f'''<defs><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{l}"/><stop offset=".42" stop-color="{m}"/><stop offset="1" stop-color="{d}"/></linearGradient>
<radialGradient id="r" cx=".36" cy=".28" r=".85"><stop offset="0" stop-color="{l}"/><stop offset=".45" stop-color="{m}"/><stop offset="1" stop-color="{d}"/></radialGradient>
<linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#dff4ff"/><stop offset=".45" stop-color="#7fb6d6"/><stop offset="1" stop-color="#2c4f74"/></linearGradient>
<linearGradient id="br" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0b0"/><stop offset=".5" stop-color="#e2ab3c"/><stop offset="1" stop-color="#9a6416"/></linearGradient>
<linearGradient id="ir" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8b8f99"/><stop offset="1" stop-color="#33353d"/></linearGradient>
<linearGradient id="cr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset="1" stop-color="#dcc9a4"/></linearGradient>
<radialGradient id="la" cx=".45" cy=".4" r=".6"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fff3b0"/><stop offset="1" stop-color="#f3b93a"/></radialGradient></defs>'''
S=f'stroke="{OL}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round"'
T=f'stroke="{OL}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"'
def lamp(x,y,r): return f'<circle cx="{x}" cy="{y}" r="{r}" fill="url(#la)" {T}/><circle cx="{x-r*.3}" cy="{y-r*.3}" r="{r*.28}" fill="#fff"/>'
def gloss(d,o=.45): return f'<path d="{d}" fill="#fff" opacity="{o}"/>'
def rivets(pts): return ''.join(f'<circle cx="{x}" cy="{y}" r="3" fill="#ffe7a0" stroke="{OL}" stroke-width="1.5"/>' for x,y in pts)
def steam(gold=False):
    return f'''<path d="M84 44 L78 14 L122 14 L116 44Z" fill="url(#ir)" {S}/><rect x="72" y="8" width="56" height="13" rx="6" fill="url(#br)" {S}/>
<path d="M34 150 L166 150 L184 190 L16 190Z" fill="url(#br)" {S}/><path d="M58 152 L46 188 M84 152 L78 188 M116 152 L122 188 M142 152 L154 188" {T}/>
<rect x="22" y="132" width="156" height="24" rx="8" fill="url(#ir)" {S}/>
<circle cx="100" cy="92" r="60" fill="url(#ir)" {S}/><circle cx="100" cy="92" r="49" fill="url(#r)" {T}/>
{gloss("M62 78 Q70 50 102 48 Q82 60 74 86Z",.55)}
<circle cx="100" cy="100" r="24" fill="url(#br)" {T}/>{lamp(100,100,14)}
{rivets([(100+42*__import__("math").cos(a*.7854+.39),92+42*__import__("math").sin(a*.7854+.39)) for a in range(8)])}
{lamp(38,143,9)}{lamp(162,143,9)}'''
def bullet():
    return f'''<path d="M100 10 C148 10 172 62 178 118 C182 160 160 188 100 188 C40 188 18 160 22 118 C28 62 52 10 100 10Z" fill="url(#cr)" {S}/>
<path d="M100 10 C148 10 172 62 178 118 C179 128 178 138 175 146 C150 122 128 112 100 112 C72 112 50 122 25 146 C22 138 21 128 22 118 C28 62 52 10 100 10Z" fill="url(#b)" {S}/>
<path d="M100 34 C126 34 142 62 146 88 C130 96 116 98 100 98 C84 98 70 96 54 88 C58 62 74 34 100 34Z" fill="url(#g)" {T}/>
{gloss("M70 76 C74 56 84 44 98 41 C88 54 84 70 84 84 C78 82 74 80 70 76Z",.7)}{gloss("M48 50 Q66 18 98 17 Q70 30 56 62Z",.45)}
<path d="M38 134 Q52 122 68 122 Q62 142 42 148Z" fill="url(#la)" {T}/><path d="M162 134 Q148 122 132 122 Q138 142 158 148Z" fill="url(#la)" {T}/>
<path d="M66 162 Q100 174 134 162" fill="none" {T}/><path d="M100 118 L100 156" {T} opacity=".5"/>'''
def electric():
    return f'''<path d="M70 26 L56 8 M130 26 L144 8 M50 8 L150 8" fill="none" {S}/>
<path d="M34 176 L34 58 Q34 26 66 26 L134 26 Q166 26 166 58 L166 176Z" fill="url(#b)" {S}/>
<path d="M34 118 L166 118 L166 142 L34 142Z" fill="url(#cr)" {T}/><path d="M78 118 L100 142 L122 118" fill="url(#b)" {T}/>
<rect x="46" y="52" width="48" height="46" rx="9" fill="url(#g)" {T}/><rect x="106" y="52" width="48" height="46" rx="9" fill="url(#g)" {T}/>
{gloss("M52 88 L66 57 L76 57 L62 93Z",.6)}{gloss("M112 88 L126 57 L136 57 L122 93Z",.6)}{gloss("M44 50 Q46 34 66 33 L132 33 Q92 38 44 50Z",.45)}
{lamp(54,158,11)}{lamp(146,158,11)}<rect x="80" y="149" width="40" height="18" rx="5" fill="url(#ir)" {T}/>
<rect x="22" y="172" width="156" height="20" rx="8" fill="url(#ir)" {S}/>'''
def tram():
    return f'''<circle cx="100" cy="18" r="10" fill="url(#br)" {T}/>
<path d="M28 180 L28 84 Q28 26 100 26 Q172 26 172 84 L172 180 Q172 188 164 188 L36 188 Q28 188 28 180Z" fill="url(#b)" {S}/>
<rect x="62" y="38" width="76" height="22" rx="8" fill="#2d1a10" {T}/><path d="M74 49 H126" stroke="#ffd84a" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 11"/>
<path d="M44 76 Q100 62 156 76 L156 124 Q100 132 44 124Z" fill="url(#g)" {T}/><path d="M100 70 L100 128" {T}/>
{gloss("M52 116 L66 78 L80 75 L64 119Z",.6)}{gloss("M112 122 L122 76 L132 77 L122 122Z",.4)}{gloss("M38 78 Q42 42 84 33 Q56 50 48 78Z",.5)}
{lamp(56,154,13)}{lamp(144,154,13)}<circle cx="100" cy="154" r="15" fill="url(#cr)" {T}/><path d="M92 154 L100 145 L108 154 L100 163Z" fill="#c0392b"/>'''
def sleeper():
    return f'''<path d="M22 176 L22 74 Q24 50 48 46 Q58 14 100 14 Q142 14 152 46 Q176 50 178 74 L178 176Z" fill="url(#b)" {S}/>
<path d="M48 46 Q58 14 100 14 Q142 14 152 46 Q100 34 48 46Z" fill="url(#cr)" {T}/>
<path d="M72 176 L72 86 Q72 62 100 62 Q128 62 128 86 L128 176Z" fill="url(#cr)" {T}/><path d="M82 122 L82 90 Q82 73 100 73 Q118 73 118 90 L118 122Z" fill="url(#g)" {T}/>
{gloss("M87 112 L95 80 L103 79 L94 116Z",.7)}<circle cx="116" cy="142" r="5" fill="url(#br)" stroke="{OL}" stroke-width="2.5"/>
<rect x="34" y="82" width="28" height="40" rx="9" fill="url(#la)" {T}/><rect x="138" y="82" width="28" height="40" rx="9" fill="url(#la)" {T}/>
{gloss("M32 72 Q36 58 58 54 Q44 62 40 76Z",.5)}<path d="M28 142 L70 142 M130 142 L172 142" stroke="#ffd84a" stroke-width="5"/>
<rect x="14" y="170" width="172" height="20" rx="8" fill="url(#ir)" {S}/>'''
def diesel():
    ch=''.join(f'<path d="M{x} 176 L{x+14} 150 L{x+28} 150 L{x+14} 176Z" fill="#2d1a10"/>' for x in (30,62,94,126))
    return f'''<path d="M56 60 L62 18 Q64 10 74 10 L126 10 Q136 10 138 18 L144 60Z" fill="url(#b)" {S}/>
<path d="M20 180 L30 72 Q32 56 50 56 L150 56 Q168 56 170 72 L180 180Z" fill="url(#b)" {S}/>
<path d="M68 48 L72 22 L96 22 L96 48Z" fill="url(#g)" {T}/><path d="M132 48 L128 22 L104 22 L104 48Z" fill="url(#g)" {T}/>{gloss("M75 44 L80 25 L88 25 L83 44Z",.7)}
<rect x="60" y="72" width="80" height="62" rx="10" fill="url(#ir)" {T}/><path d="M68 86 H132 M68 98 H132 M68 110 H132 M68 122 H132" stroke="#1d1e24" stroke-width="5" stroke-linecap="round"/>
{lamp(43,100,12)}{lamp(157,100,12)}{gloss("M38 84 Q40 64 58 62 L120 62 Q70 68 38 84Z",.5)}
<path d="M24 146 L176 146 L179 180 L21 180Z" fill="#ffd84a" {T}/><g>{ch}</g><path d="M24 146 L176 146 L179 180 L21 180Z" fill="none" {S}/>'''
def crate(cr=False):
    x=f'<path d="M70 40 L88 72 L74 96 L98 122 M88 72 L120 80 M74 96 L44 108" fill="none" {S}/>' if cr else ''
    return f'''<defs><linearGradient id="w" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d99a56"/><stop offset="1" stop-color="#8a4f22"/></linearGradient></defs>
<rect x="12" y="12" width="176" height="176" rx="18" fill="url(#w)" {S}/><path d="M16 70 H184 M16 130 H184" {T}/><path d="M36 164 L164 36" stroke="{OL}" stroke-width="32"/><path d="M36 164 L164 36" stroke="#c07f3e" stroke-width="22"/>
<path d="M30 30 H170 V170 H30Z" fill="none" stroke="#b06f33" stroke-width="16"/><path d="M39 39 H161 V161 H39Z M20 20 H180" fill="none" {T}/>
{''.join(f'<path d="M{a} {b} h{34*sx} v{14*sy} h{-20*sx} v{20*sy} h{-14*sx}Z" fill="url(#bb)" {T}/>' for a,b,sx,sy in ((14,14,1,1),(186,14,-1,1),(14,186,1,-1),(186,186,-1,-1)))}
<defs><linearGradient id="bb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe08a"/><stop offset="1" stop-color="#b57a1e"/></linearGradient></defs>{x}{gloss("M52 50 H146 L132 58 H52Z",.25)}'''
def ring(): # boiler bomb: brass gear ring around the token
    import math
    t=''.join(f'<rect x="90" y="2" width="20" height="26" rx="5" fill="url(#br)" {T} transform="rotate({i*30} 100 100)"/>' for i in range(12))
    return defs('red')+t+f'<circle cx="100" cy="100" r="84" fill="none" stroke="{OL}" stroke-width="20"/><circle cx="100" cy="100" r="84" fill="none" stroke="#ffcf4d" stroke-width="12"/><circle cx="100" cy="100" r="86" fill="none" stroke="#fff3b8" stroke-width="3"/>'
def arrows():
    a=f'<path d="M2 100 L34 66 L34 134Z" fill="url(#br)" {S}/><path d="M198 100 L166 66 L166 134Z" fill="url(#br)" {S}/>'
    return defs('red')+a
P={'m_red':defs('red')+steam(),'m_blue':defs('blue')+bullet(),'m_green':defs('green')+electric(),'m_yellow':defs('yellow')+tram(),'m_purple':defs('purple')+sleeper(),'m_orange':defs('orange')+diesel(),
   'm_gold':defs('gold')+steam(),'m_crate':crate(),'m_crate1':crate(True),'m_ring':ring(),'m_arrows':arrows()}
man=json.load(open(A+'manifest.json'))
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={'width':216,'height':216},device_scale_factor=1); sheet=[]
    for k,s in P.items():
        pg.set_content(f'<body style="margin:0;background:transparent"><svg xmlns="http://www.w3.org/2000/svg" width="216" height="216" viewBox="-8 -2 216 204">{s}</svg>')
        im=Image.open(io.BytesIO(pg.screenshot(omit_background=True))).convert('RGBA')
        im.save(A+k+'.webp','WEBP',quality=90,method=5); man[k]={'w':216,'h':216}; sheet.append(im)
    b.close()
json.dump(man,open(A+'manifest.json','w'),indent=0)
S2=Image.new('RGB',(6*230,470),(70,45,28))
for i,im in enumerate(sheet): S2.paste(im,(i%6*230+7,i//6*232+7),im)
S2.save('/tmp/pieces.png')

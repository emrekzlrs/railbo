import numpy as np, wave, subprocess, os
SR=44100; OUT="/home/claude/railbo-app/public/s/"; rng=np.random.default_rng(3)
def env(n,a=0.005,d=0.3):
    t=np.arange(n)/SR; return np.minimum(t/a,1)*np.exp(-t/d)
def tone(f,dur,d=0.3,harm=((1,1),),a=0.005,glide=0):
    n=int(dur*SR); t=np.arange(n)/SR; ff=f*(1+glide*t/dur)
    ph=2*np.pi*np.cumsum(ff)/SR
    return sum(w*np.sin(ph*h) for h,w in harm)*env(n,a,d)
def noise(dur,d=0.1,a=0.002,hp=True):
    n=int(dur*SR); z=rng.normal(0,1,n)
    if hp: z=np.diff(z,prepend=0)
    return z*env(n,a,d)
def nf(m): return 440*2**((m-69)/12)
def write(name,sig,vol=0.8):
    sig=sig/ (np.abs(sig).max()+1e-9)*vol
    pad=np.zeros(int(0.02*SR)); sig=np.concatenate([sig,pad])
    w=OUT+name+".wav"
    with wave.open(w,"wb") as f:
        f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes((sig*32767).astype(np.int16).tobytes())
    subprocess.run(["ffmpeg","-y","-loglevel","error","-i",w,"-c:a","libmp3lame","-b:a","96k",OUT+name+".mp3"],check=True); os.remove(w)
def mix(*parts):
    L=max(int(t*SR)+len(s) for s,t in parts); o=np.zeros(L)
    for s,t in parts: i=int(t*SR); o[i:i+len(s)]+=s
    return o
# switch clunk
write("switch", mix((noise(0.08,0.025),0),(tone(180,0.12,0.04,((1,1),(2,.5),(3,.3))),0.005),(tone(1200,0.05,0.015),0.0)),0.7)
write("tap", tone(900,0.06,0.02,((1,1),(2,.2))),0.5)
write("locked", mix((tone(220,0.12,0.05,((1,1),(3,.3))),0),(tone(200,0.12,0.05,((1,1),(3,.3))),0.1)),0.5)
write("ice", mix((noise(0.3,0.08),0),(tone(2400,0.25,0.06,((1,1),(1.5,.5))),0.0),(tone(3100,0.2,0.05),0.05)),0.6)
# horn (two-tone)
h=lambda f,d: tone(f,d,1.0,((1,1),(2,.5),(3,.35),(4,.2)),a=0.03)
write("horn", mix((h(nf(66),0.45)*0.6,0),(h(nf(70),0.45)*0.6,0)),0.55)
write("deliver", mix((tone(nf(84),0.4,0.15,((1,1),(2,.2))),0),(tone(nf(88),0.5,0.2,((1,1),(2,.2))),0.09)),0.55)
write("wrong", mix((tone(150,0.35,0.2,((1,1),(2,.6),(3,.4)),glide=-0.2),0),(tone(140,0.35,0.2,((1,1),(2,.6)),glide=-0.2),0.12)),0.6)
cr=mix((noise(0.9,0.35,hp=False)*0.9,0),(noise(0.6,0.12)*0.8,0.02),(tone(70,0.8,0.4,((1,1),(2,.5))),0),(noise(0.4,0.1),0.25))
write("crash", cr,0.9)
write("coin", mix((tone(nf(88),0.12,0.06,((1,1),(2,.3))),0),(tone(nf(95),0.3,0.12,((1,1),(2,.3))),0.07)),0.5)
write("star", mix((tone(nf(84),0.35,0.15,((1,1),(2,.3),(3,.1))),0),(tone(nf(91),0.4,0.2,((1,1),(2,.3))),0.06),(noise(0.3,0.08)*0.1,0)),0.55)
fan=[]; seq=[(72,0),(76,0.12),(79,0.24),(84,0.36),(79,0.56),(84,0.68)]
write("win", mix(*[(tone(nf(m),0.5 if i<5 else 0.9,0.25 if i<5 else 0.6,((1,1),(2,.35),(3,.15))),t) for i,(m,t) in enumerate(seq)]),0.6)
write("lose", mix(*[(tone(nf(m),0.5,0.3,((1,1),(2,.3))),t) for m,t in [(67,0),(63,0.2),(60,0.4),(55,0.6)]]),0.55)
write("button", mix((tone(600,0.07,0.03,((1,1),(2,.3))),0),(noise(0.03,0.01)*0.3,0)),0.45)
write("whoosh", noise(0.45,0.18,a=0.15,hp=False)*np.linspace(0.3,1,int(0.45*SR)),0.35)
write("signal", mix((tone(1000,0.08,0.03),0),(tone(1500,0.1,0.04),0.06)),0.45)
moo=tone(150,0.9,1.5,((1,1),(2,.6),(3,.4),(4,.2)),a=0.15,glide=-0.15)*np.sin(np.linspace(0,np.pi,int(0.9*SR)))
write("moo", moo,0.55)
bell=mix(*[(tone(1800,0.12,0.05,((1,1),(2.7,.4))),k*0.18) for k in range(4)])
write("bell", bell,0.4)
write("tip", mix((tone(nf(96),0.1,0.05),0),(tone(nf(100),0.1,0.05),0.06),(tone(nf(103),0.25,0.1),0.12)),0.45)
# music loop (~27.7s, 104bpm, 12 bars)
bpm=104; beat=60/bpm; bars=12; D=bars*4*beat; N=int(D*SR)+SR; out=np.zeros(N)
def add(sig,t,v): i=int(t*SR); e=min(N,i+len(sig)); out[i:e]+=sig[:e-i]*v
prog=[(60,64,67),(57,60,64),(53,57,60),(55,59,62)]
mel=[76,79,81,79,76,74,72,74, 72,76,74,72,69,72,74,76, 77,76,74,72,74,72,71,72, 74,76,74,72,71,67,71,74]
for b in range(bars):
    t=b*4*beat; ch=prog[b%4]
    for n_ in ch: add(tone(nf(n_),beat*4.2,1.6,((1,1),(2,.22)),a=0.15),t,0.04)
    add(tone(nf(ch[0]-24),beat*1.8,0.7,((1,1),(2,.4),(3,.15)),a=0.01),t,0.11)
    add(tone(nf(ch[2]-24),beat*1.8,0.7,((1,1),(2,.4)),a=0.01),t+beat*2,0.09)
    if b>=4:
        for k in range(8):
            m=mel[(b%4)*8+k]; add(tone(nf(m),beat*0.6,0.25,((1,1),(2,.25),(3,.1)),a=0.01),t+k*beat/2,0.05)
    for k in range(8):
        nz=rng.normal(0,1,int(0.04*SR))*env(int(0.04*SR),0.002,0.012); add(np.diff(nz,prepend=0),t+k*beat/2,0.035 if k%2 else 0.02)
    for k in (0,2): add(tone(55,0.2,0.08,((1,1),(2,.3))),t+k*beat,0.12)
out=out[:int(D*SR)]
# crossfade tail into head for seamless loop
f=int(0.05*SR); out[:f]=out[:f]*np.linspace(0,1,f)+0; 
write("music", out,0.5)
print(sorted(os.listdir(OUT)))

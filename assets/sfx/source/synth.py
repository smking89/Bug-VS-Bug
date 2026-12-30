"""Small synthesis toolkit. Every sound is generated from scratch, no samples."""
import numpy as np, math, zlib
from scipy.signal import butter, sosfilt, fftconvolve
SR=44100
rng=np.random.default_rng(1)
def seed(name):
    global rng; rng=np.random.default_rng(zlib.crc32(name.encode()))
def n(d): return max(1,int(d*SR))
def t(d): return np.arange(n(d))/SR
def curve(d,pts,exp=False):
    """pts [(time,value)...]"""
    x,y=zip(*pts); y=np.array(y,float)
    return np.exp(np.interp(t(d),x,np.log(y))) if exp else np.interp(t(d),x,y)
def env(d,a=.003,dec=None,p=1.0):
    """attack then exponential decay (dec = time to -60 dB), faded to zero at the end"""
    dec=dec or d; x=t(d)
    e=np.minimum(1,x/max(a,1e-4))*np.exp(-6.9*np.maximum(0,x-a)/dec)**p
    f=min(len(x),n(.012)); e[-f:]*=np.linspace(1,0,f); return e
def hump(d,peak=.5,p=1.5):
    x=t(d)/d; return np.where(x<peak,(x/peak),(1-x)/(1-peak)).clip(0)**p
def ph(f,d): 
    f=np.broadcast_to(np.asarray(f,float),(n(d),)); return 2*np.pi*np.cumsum(f)/SR
def sine(f,d): return np.sin(ph(f,d))
def tri(f,d): return 2/np.pi*np.arcsin(np.sin(ph(f,d)))
def saw(f,d,k=14):
    p=ph(f,d); top=np.max(f); return sum(np.sin(p*i)/i for i in range(1,k+1) if top*i<16000)*.6
def square(f,d,k=13):
    p=ph(f,d); top=np.max(f); return sum(np.sin(p*i)/i for i in range(1,k+1,2) if top*i<16000)*.9
def fm(f,d,ratio=1.,idx=2.): return np.sin(ph(f,d)+idx*np.sin(ph(np.asarray(f)*ratio,d)))
def noise(d): return rng.standard_normal(n(d))*.35
def filt(x,lo=None,hi=None,o=2):
    if lo and hi: s=butter(o,[lo,hi],'band',fs=SR,output='sos')
    elif lo: s=butter(o,lo,'high',fs=SR,output='sos')
    else: s=butter(o,hi,'low',fs=SR,output='sos')
    return sosfilt(s,x)
def sweep(x,fc,q=1.5,mode='bp'):
    """state-variable filter with moving cutoff"""
    fc=np.broadcast_to(np.asarray(fc,float),x.shape); g=np.tan(np.pi*np.minimum(fc,18000)/SR); k=1/q
    out=np.empty_like(x); a=b=0.
    for i,(v,gg) in enumerate(zip(x.tolist(),g.tolist())):
        h=(v-(gg+k)*a-b)/(1+gg*(gg+k)); bp=gg*h+a; a=gg*h+bp; lp=gg*bp+b; b=gg*bp+lp
        out[i]=bp*k if mode=='bp' else lp if mode=='lp' else h
    return out
def modal(d,modes,a=.0008):
    """struck object: (freq, amp, decay seconds)"""
    return sum(A*np.sin(2*np.pi*f*t(d)+rng.uniform(0,.6))*env(d,a,dc) for f,A,dc in modes)
def pluck(f,d,damp=.996,bright=.5):
    N=int(SR/f); buf=(rng.uniform(-1,1,N)).tolist(); out=[]
    for i in range(1,N): buf[i]=bright*buf[i]+(1-bright)*buf[i-1]
    for i in range(n(d)):
        j=i%N; v=buf[j]; out.append(v); buf[j]=damp*.5*(v+buf[(j+1)%N])
    return np.array(out)*env(d,.001,d*1.6)
def drive(x,g=2.): return np.tanh(x*g)/np.tanh(g)
def mix(*parts):
    """parts: (start seconds, signal, gain)"""
    L=max(n(s)+len(x) for s,x,g in parts); o=np.zeros(L)
    for s,x,g in parts: i=n(s) if s>0 else 0; o[i:i+len(x)]+=x*g
    return o
def verb(x,size=.5,wet=.2,hi=6000):
    ir=filt(rng.standard_normal(n(size))*np.exp(-6.9*t(size)/size),200,hi); ir/=np.sqrt((ir**2).sum())
    return np.concatenate([x,np.zeros(n(size))])+wet*np.concatenate([fftconvolve(x,ir),np.zeros(1)])[:len(x)+n(size)]
def grains(d,rate,f=(2000,7000),gd=(.004,.02),dens=None):
    """many tiny clicks: crunch, rustle, skitter, fizz"""
    o=np.zeros(n(d)+n(.1)); 
    for _ in range(int(rate*d)):
        s=rng.uniform(0,d)
        if dens and rng.uniform()>dens(s/d): continue
        g=rng.uniform(*gd); fr=rng.uniform(*f); x=(sine(fr,g)*.5+noise(g))*env(g,.0005,g)*rng.uniform(.2,1)
        o[n(s):n(s)+len(x)]+=x
    return o
def bubble(f,d=.07,r=2.2): return sine(curve(d,[(0,f),(d,f*r)],True),d)*env(d,.004,d)
# ---- game vocabulary ----
def thump(f0=220,f1=60,d=.2,g=2.5): return drive(sine(curve(d,[(0,f0),(d*.35,f1*1.3),(d,f1)],True),d)*env(d,.002,d),g)
def whoosh(d,f0,f1,q=1.2,peak=.5): return sweep(noise(d),curve(d,[(0,f0),(d*peak,f1),(d,f0*.8)],True),q)*hump(d,peak)*3
def chitin(b=1.,d=.12):
    m=modal(d,[(620*b,.8,.05),(1130*b,.7,.04),(1870*b,.55,.03),(2960*b,.4,.02),(4300*b,.2,.012)])
    return mix((0,m,1),(0,filt(noise(.02),1500)*env(.02,.0005,.015),1.2),(.006,grains(.05,260,(1800*b,5200*b)),.8))
def metal(b=1.,d=.5): return modal(d,[(1240*b,.6,.35*d/.5),(1987*b,.5,.45*d/.5),(3110*b,.45,.35*d/.5),(4390*b,.3,.25*d/.5),(6230*b,.22,.15*d/.5),(8110*b,.12,.1)])
def wood(b=1.,d=.12): return modal(d,[(420*b,1,.07),(1090*b,.5,.04),(2180*b,.25,.02)])
def buzz(f,d,am=0): 
    f=np.broadcast_to(np.asarray(f,float),(n(d),))*(1+.02*sine(27,d))
    return filt(saw(f,d,30)*(1+am*sine(31,d)),300,6500)
def squelch(d=.14,f=(1400,350)): return sweep(noise(d)+.5*saw(90,d),curve(d,[(0,f[0]),(d*.6,f[1]),(d,f[1]*1.8)],True),4)*env(d,.004,d)*3
def bell(f,d=.7,br=1.): return modal(d,[(f,1,d),(f*2,.45*br,d*.6),(f*3.01,.25*br,d*.4),(f*5.4,.12*br,d*.2)],.002)
def marimba(f,d=.35): return modal(d,[(f,1,d),(f*3.93,.35,d*.3),(f*9.2,.12,d*.1)],.001)
def horn(f,d,a=.03,vib=0):
    fr=np.asarray(f)*(1+vib*sine(5.5,d)); s=saw(fr,d,16)+saw(fr*1.004,d,16)
    e=np.minimum(1,t(d)/a)*np.minimum(1,(d-t(d))/min(.12,d*.4)).clip(0)
    return sweep(s,curve(d,[(0,500),(a*2,2600),(d,1500)]),.8,'lp')*e*.6
def N(s):
    k={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}[s[0]]+(1 if '#' in s else -1 if 'b' in s else 0)
    return 440*2**((k-9)/12+int(s[-1])-4)
def arp(notes,step,inst,d=.5,last=None,g=.7): return mix(*[(i*step,inst(N(x),last if last and i==len(notes)-1 else d),g) for i,x in enumerate(notes)])
def chord(notes,inst,d): return sum(inst(N(x),d) for x in notes)/len(notes)**.6
def sparkle(d,rate=40,lo=2500,hi=7000):
    return mix(*[(rng.uniform(0,d),sine(rng.uniform(lo,hi),.12)*env(.12,.002,.1),rng.uniform(.1,.5)) for _ in range(int(rate*d))])
def riser(d,f0,f1): return mix((0,sine(curve(d,[(0,f0),(d,f1)],True),d)*t(d)/d,.4),(0,sweep(noise(d),curve(d,[(0,f0*2),(d,f1*4)],True),2)*(t(d)/d)**1.5,2))

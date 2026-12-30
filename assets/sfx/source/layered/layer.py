"""Layered sound design from public-domain (CC0) recordings."""
import sys,json,os,wave,subprocess,numpy as np,soundfile as sf,soxr
from scipy.signal import butter,sosfiltfilt,sosfilt,fftconvolve
SR=44100;SRC=os.environ.get('CLIPS','/tmp/src/clips');USED={}
_c={};n=lambda s:int(s*SR)
def raw(i):
    if i not in _c:
        x,r=sf.read(f'{SRC}/{i}.wav',always_2d=True);_c[i]=soxr.resample(x.mean(1),r,SR)
    return _c[i]
def f(x,lo=None,hi=None):
    if lo:x=sosfilt(butter(2,lo,'high',fs=SR,output='sos'),x)
    if hi:x=sosfilt(butter(2,hi,'low',fs=SR,output='sos'),x)
    return x
def cut(i,at,d,pitch=1.,lo=None,hi=None,a=.002,r=None,snap=True,p=1.):
    """slice of a recording. at: rough start; snap: move to its first strong onset. pitch>1 = smaller/higher. p: decay curve"""
    USED.setdefault(NOW,set()).add(i);x=raw(i);s=n(at)
    if snap:
        w=np.abs(x[s:s+n(.35)]);k=np.convolve(w,np.ones(64)/64,'same');j=np.nonzero(k>.3*k.max())[0][0];s=max(0,s+j-n(.004))
    if s>len(x)-n(d*pitch)*.3:print('late start',NOW,i,at,'clip is %.2fs'%(len(x)/SR));s=max(0,len(x)-n(d*pitch))
    y=x[s:s+n(d*pitch)].copy();y=soxr.resample(y,SR*pitch,SR) if pitch!=1 else y
    y=f(y,lo,hi);y/=np.abs(y).max()+1e-9;L=len(y);k=min(n(a),L//2);y[:k]*=np.linspace(0,1,k)
    q=min(n(r or d*.6),L);y[-q:]*=np.linspace(1,0,q)**p;return y
def mix(*P):
    o=np.zeros(max(n(t)+len(x) for t,x,g in P))
    for t,x,g in P:o[n(t):n(t)+len(x)]+=x*g
    return o
def glide(x,a,b):
    """pitch glide by variable-rate reading: a -> b playback speed"""
    v=np.linspace(a,b,int(len(x)/((a+b)/2)));p=np.cumsum(v);p=p[p<len(x)-1];return np.interp(p,np.arange(len(x)),x)
def room(x,size=.22,wet=.1):
    g=np.random.default_rng(3);ir=f(g.standard_normal(n(size))*np.exp(-6.9*np.arange(n(size))/n(size)),400,5000);ir/=np.sqrt((ir**2).sum());return np.r_[x,np.zeros(n(size)-1)]+wet*fftconvolve(x,ir)
def master(x,drive=1.6):
    x=f(x,60);x/=np.abs(x).max()
    e=np.sqrt(np.maximum(1e-9,sosfiltfilt(butter(1,30,'low',fs=SR,output='sos'),x**2)));x=x*(1/(1+(e/.25)))**.5   # gentle compression: brings out tails
    return np.tanh(x/np.abs(x).max()*drive)
hear=butter(1,[500,8000],'band',fs=SR,output='sos')
def loud(x):return np.sqrt(np.convolve(sosfilt(hear,x)**2,np.ones(n(.05))/n(.05)).max())
S={};NOW=''
def sfx(fn):S[fn.__name__]=fn;return fn
def finish(x):
    a=np.abs(x);last=np.nonzero(a>.004*a.max())[0][-1];x=x[:last+1];k=min(n(.03),len(x)//4);x[-k:]*=np.linspace(1,0,k)
    for _ in range(4):
        x=x*.16/loud(x);a=np.abs(x);x=np.where(a>.5,np.sign(x)*(.5+.22*np.tanh((a-.5)/.22)),x)
    return np.pad(x,(0,max(0,n(.3)-len(x))))
def render(out):
    global NOW
    for k,fn in S.items():
        NOW=k;x=finish(master(room(fn())));w=f'/tmp/work/{k}.wav';sf.write(w,x,SR,'PCM_16')
        subprocess.run(['ffmpeg','-v','error','-y','-i',w,'-map_metadata','-1','-c:a','libmp3lame','-b:a','128k',f'{out}/{k}.mp3'],check=True);print('%-26s %.2fs'%(k,len(x)/SR))
    json.dump({k:sorted(v) for k,v in USED.items()},open(f'{out}/used.json','w'))

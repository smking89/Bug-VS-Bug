import sys,json,subprocess,os
import numpy as np
from multiprocessing import Pool
from scipy.signal import butter,sosfilt
D=sys.argv[1]; SR=44100
hear=butter(1,[500,8000],'band',fs=SR,output='sos'); hp=butter(4,300,'high',fs=SR,output='sos')
def chk(m):
    f=f"{D}/{m['file']}"
    r=subprocess.run(['ffmpeg','-v','error','-i',f,'-f','f32le','-ac','1','-ar',str(SR),'-'],capture_output=True)
    x=np.frombuffer(r.stdout,'<f4').astype(float); e=[]
    if r.stderr or not len(x): return m['name'],0,0,0,0,0,['decode error']
    pk=np.abs(x).max(); w=int(.05*SR); L=20*np.log10(np.sqrt(np.convolve(sosfilt(hear,x)**2,np.ones(w)/w).max()))
    on=np.nonzero(np.abs(x)>.1*pk)[0][0]/SR*1000; ph=(sosfilt(hp,x)**2).sum()/(x**2).sum()
    tgt=-20 if m['loop'] else -15.9
    if pk>=.99: e.append('clips')
    if abs(L-tgt)>1.5: e.append('loudness')
    if abs(len(x)/SR-m['seconds'])>.06: e.append('length')
    if on>90 and not m['loop']: e.append('late start')
    if ph<.25: e.append('weak on phone speaker')
    if abs(x.mean())>.005: e.append('dc')
    if m['loop']:
        d=np.abs(np.diff(x)); 
        if abs(x[0]-x[-1])>np.percentile(d,99.9)*1.5: e.append('seam click')
        q=int(.25*SR); s=20*np.log10(x[:q].std()/x[-q:].std())
        if abs(s)>4: e.append(f'seam level {s:.1f}dB')
    elif np.abs(x[-200:]).max()>.02: e.append('abrupt end')
    return m['name'],pk,L,len(x)/SR,on,ph,e
if __name__=='__main__':
    M=json.load(open(D+'/manifest.json'))
    with Pool(min(4,os.cpu_count())) as p: R=p.map(chk,M)
    P=[r[1] for r in R];L=[r[2] for r in R]
    print(len(R),'files; peak max %.2f; loudness %.1f..%.1f; seconds %.2f..%.2f'%(max(P),min(L),max(L),min(r[3] for r in R),max(r[3] for r in R)))
    for r in R:
        if r[6]: print('%-24s pk %.2f L %.1f %.2fs on %dms ph %.2f'%r[:6],r[6])

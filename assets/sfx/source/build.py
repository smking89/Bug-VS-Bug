import sys,os,json,subprocess,wave
import synth; from synth import *; from sounds import S
OUT=sys.argv[1]; os.makedirs(OUT,exist_ok=True); man=[]
hear=butter(1,[500,8000],'band',fs=SR,output='sos')  # rough ear/phone-speaker weighting
def loud(x): 
    p=np.convolve(sosfilt(hear,x)**2,np.ones(n(.05))/n(.05)); return np.sqrt(p.max())
def make(name):
    m=S[name]
    seed(name); x=np.asarray(m['fn'](),float); assert np.isfinite(x).all(),name
    if not m['loop']:
        x=filt(x,45); a=np.abs(x); a/=a.max(); last=np.nonzero(a>.003)[0][-1]; x=x[:min(len(x),last+n(.02))]
        k=min(n(.03),len(x)//4); x[-k:]*=np.linspace(1,0,k); x[:20]*=np.linspace(0,1,20)
    tgt=.16 if not m['loop'] else .10
    for _ in range(4):                   # bring to equal loudness, soft-limit peaks
        x=x*tgt/loud(x); c=.6; a=np.abs(x); x=np.where(a>c,np.sign(x)*(c+(.84-c)*np.tanh((a-c)/(.84-c))),x)
    if not m['loop']: x=np.pad(x,(0,max(0,n(.3)-len(x))))   # very short MP3s do not open reliably
    ext='wav' if m['loop'] else 'mp3'; f=f'{OUT}/{name}.{ext}'; w=f'/tmp/{name}.wav'
    with wave.open(w,'wb') as h: h.setnchannels(1);h.setsampwidth(2);h.setframerate(SR);h.writeframes((x*32767).astype('<i2').tobytes())
    arg=['-ar','24000','-c:a','pcm_s16le'] if m['loop'] else ['-c:a','libmp3lame','-b:a','96k']
    subprocess.run(['ffmpeg','-v','error','-y','-i',w,'-map_metadata','-1',*arg,f],check=True); os.remove(w)
    return dict(name=name,file=f'{name}.{ext}',category=m['cat'],use=m['use'],volume=m['vol'],loop=m['loop'],seconds=round(len(x)/SR,2))
from multiprocessing import Pool
if __name__=='__main__':
    with Pool(min(4,os.cpu_count())) as p: man=p.map(make,list(S),chunksize=1)
    json.dump(man,open(f'{OUT}/manifest.json','w'),indent=1)
    print(len(man),'sounds')

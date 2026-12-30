import json,os,sys,numpy as np,soundfile as sf,soxr,torch
from multiprocessing import Pool
W=json.load(open('/tmp/work/cand.json'));meta={o['id']:o for o in json.load(open('/tmp/src/fsd/cc0.json'))}
def seg(i):
    try:x,sr=sf.read(f'/tmp/src/clips/{i}.wav',always_2d=True)
    except Exception:return []
    x=soxr.resample(x.mean(1),sr,48000)
    if len(x)<2400:return []
    h=480;e=np.sqrt(np.add.reduceat(x**2,np.arange(0,len(x),h))/h);db=20*np.log10(e+1e-7);fl=np.percentile(db,10);pk=db.max()
    # up to 4 loudest onsets, each a 1.2 s window
    r=np.r_[0,np.maximum(0,db[1:]-np.minimum.reduce([db[:-1],np.r_[db[0],db[:-2]]]))]*(db>pk-20)
    out=[]
    for j in np.argsort(-(r+.5*(db-pk))):
        if all(abs(j-o)>60 for o in out): out.append(int(j))
        if len(out)==(1 if len(x)<240000 else 2):break
    return [(i,max(0,(j-2)*h/48000),x[max(0,(j-2)*h):(j-2)*h+57600].astype('f4'),float(pk-fl),float(np.abs(x).max())) for j in out]
if __name__=='__main__':
    from transformers import ClapModel,ClapProcessor
    torch.set_num_threads(4);D='/tmp/src/clap';m=ClapModel.from_pretrained(D).eval();p=ClapProcessor.from_pretrained(D)
    ids=sorted({i for a in W['J'].values() for _,i,_ in a})
    with Pool(4) as q: S=[s for l in q.map(seg,ids) for s in l if len(s[2])>4800]
    print(len(S),'segments',flush=True);E=[]
    f=lambda r:(r.pooler_output if hasattr(r,'pooler_output') else r)
    with torch.no_grad():
        for k in range(0,len(S),32):
            a=[s[2]/(abs(s[2]).max()+1e-9) for s in S[k:k+32]]
            try:b=p(audio=a,sampling_rate=48000,return_tensors='pt')
            except TypeError:b=p(audios=a,sampling_rate=48000,return_tensors='pt')
            E.append(f(m.get_audio_features(**b)))
        E=torch.cat(E);E=E/E.norm(dim=1,keepdim=True)
        T=f(m.get_text_features(**p(text=list(W['Q'].values())+['background noise, low quality recording, hum','a person talking'],return_tensors='pt',padding=True)));T=T/T.norm(dim=1,keepdim=True)
    R=(E@T.T).numpy();np.savez('/tmp/work/emb.npz',E=E.numpy(),ids=[s[0] for s in S],t=[s[1] for s in S])
    for c,k in enumerate(W['Q']):
        ok={i for _,i,_ in W['J'][k]};sc=R[:,c]-.4*R[:,-2:].max(1);seen=set();print('==',k)
        for j in np.argsort(-sc):
            s=S[j]
            if s[0] in ok and s[0] not in seen:
                seen.add(s[0]);print('%s @%.2f sc%.2f snr%d pk%.2f | %s | %s'%(s[0],s[1],sc[j],s[3],s[4],meta[s[0]]['t'][:60],meta[s[0]]['l'][:50]))
            if len(seen)==9:break

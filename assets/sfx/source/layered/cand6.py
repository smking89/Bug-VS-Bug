import json,re,subprocess,os,concurrent.futures as cf
C=json.load(open('/tmp/src/fsd/cc0.json'))
Q={'gust':(r'gust|wind.*(strong|storm|howl|blow)|whoosh|gale',r'Wind','a sudden strong gust of wind blowing past'),
'siren':(r'siren|air.?raid|klaxon|alarm',r'Siren','an air raid siren wailing, nuclear warning'),
'blast':(r'explo|blast|bomb|deton|nuke|nuclear|boom',r'Explosion|Boom','a huge nuclear explosion with a long deep rumbling tail'),
'ember':(r'fire|ember|crackl|campfire|burn',r'Fire|Crackle','soft crackling embers of a dying fire')}
bad=re.compile(r'music|song|speech|beat|synth',re.I);J={}
for k,(r,l,p) in Q.items():
    a=[]
    for o in C:
        s=3*bool(re.search(r,o['t'],re.I))+bool(re.search(r,' '.join(o['tags']),re.I))+bool(re.search(l,o['l']))-2*bool(bad.search(o['t']))
        if s>=3:a.append((s,o['id'],o['s']))
    a.sort(reverse=True);J[k]=a[:20];print(k,len(a),end='; ')
json.dump(dict(J=J,Q={k:v[2] for k,v in Q.items()}),open('cand6.json','w'))
ids={(i,s) for a in J.values() for _,i,s in a}
def get(x):
    f=f'/tmp/src/clips/{x[0]}.wav'
    return 0 if os.path.exists(f) else subprocess.run(['curl','-sfL','--retry','3','-m','60','-o',f,f'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{x[1]}/{x[0]}.wav']).returncode
with cf.ThreadPoolExecutor(12) as e:print(len(ids),'failed',sum(map(bool,e.map(get,ids))))

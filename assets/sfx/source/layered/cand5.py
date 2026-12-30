import json,re,subprocess,os,concurrent.futures as cf
C=json.load(open('/tmp/src/fsd/cc0.json'))
Q={'creak':(r'creak|squeaky.*door|wood.*door|old door',r'Squeak','an old wooden door creaking open slowly'),
'coin':(r'\bcoins?\b|money|purse',r'Coin','a handful of coins jingling'),
'hammer':(r'hammer.*(wood|nail)|nail|carpent',r'Hammer','hammering a nail into wood'),
'mumble':(r'mumbl|grunt|grumbl|mutter|gibberish|goblin|gremlin|creature.*(talk|voice)',r'Growling|Human_voice','a small gravelly creature mumbling nonsense'),
'stamp':(r'stamp|chisel|carv|engrav|gavel',r'NOPE','a heavy stamp hitting a carved plate'),
'turf':(r'grass|leaves|rustl|foliage|carpet|rug',r'Crumpling','unrolling a heavy roll of grass turf, rustling'),
'tension':(r'tension|suspense|sting|heartbeat|heart.?beat|alarm.?bell|braam',r'NOPE','a tense dramatic warning sting')}
bad=re.compile(r'music|song|speech|beat|synth',re.I);J={}
for k,(r,l,p) in Q.items():
    a=[]
    for o in C:
        s=3*bool(re.search(r,o['t'],re.I))+bool(re.search(r,' '.join(o['tags']),re.I))+bool(re.search(l,o['l']))-2*bool(bad.search(o['t']))
        if s>=3:a.append((s,o['id'],o['s']))
    a.sort(reverse=True);J[k]=a[:20];print(k,len(a),end='; ')
json.dump(dict(J=J,Q={k:v[2] for k,v in Q.items()}),open('cand4.json','w'))
ids={(i,s) for a in J.values() for _,i,s in a}
def get(x):
    f=f'/tmp/src/clips/{x[0]}.wav'
    return 0 if os.path.exists(f) else subprocess.run(['curl','-sfL','--retry','3','-m','60','-o',f,f'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{x[1]}/{x[0]}.wav']).returncode
with cf.ThreadPoolExecutor(12) as e:print(len(ids),'failed',sum(map(bool,e.map(get,ids))))

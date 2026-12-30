import json,re,subprocess,os,concurrent.futures as cf
C=json.load(open('/tmp/src/fsd/cc0.json'))
Q={'thunder':(r'thunder|lightning',r'Thunder','a very close loud thunder crack and lightning strike'),
'rumble':(r'rumble|earthquake|quake|avalanche|landslide',r'Boom','deep earthquake rumble'),
'rock':(r'rock|stone|boulder|rubble|gravel|debris|brick',r'NOPE','rocks and stones cracking and tumbling'),
'dirt':(r'dirt|dig|shovel|soil|earth\b|grave',r'NOPE','digging and clawing in dirt and soil'),
'zombie':(r'zombie|groan|undead|moan.*(monster|ghost)|monster|ghoul|creature',r'Growling','a zombie monster groaning'),
'night':(r'night|cricket',r'^Cricket|,Cricket','calm night with crickets chirping'),
'owl':(r'\bowl\b',r'NOPE','an owl hooting at night'),
'metal':(r'anvil|metal.*(hit|impact|slam|clang|bang|door)|hammer|forge',r'NOPE','a huge heavy metal slam impact'),
'grind':(r'grind|scrap|drag|stone.*slid|slab',r'NOPE','heavy stone slab grinding and scraping'),
'zap':(r'electric|zap|spark|arc\b|tesla|taser|power.?up|charge',r'NOPE','electric energy power surge'),
'shimmer':(r'chime|shimmer|cymbal.*(swell|roll|reverse)|bell.?tree|swell|reverse',r'Wind_chime','a magical shimmering rising swell')}
bad=re.compile(r'music|song|speech|beat|synth',re.I);J={}
for k,(r,l,p) in Q.items():
    a=[]
    for o in C:
        s=3*bool(re.search(r,o['t'],re.I))+bool(re.search(r,' '.join(o['tags']),re.I))+bool(re.search(l,o['l']))-2*bool(bad.search(o['t']))
        if s>=3:a.append((s,o['id'],o['s']))
    a.sort(reverse=True);J[k]=a[:32];print(k,len(a),end='; ')
json.dump(dict(J=J,Q={k:v[2] for k,v in Q.items()}),open('cand.json','w'))
ids={(i,s) for a in J.values() for _,i,s in a}
def get(x):
    f=f'/tmp/src/clips/{x[0]}.wav'
    return 0 if os.path.exists(f) else subprocess.run(['curl','-sfL','--retry','3','-m','60','-o',f,f'https://huggingface.co/datasets/Fhrozen/FSD50k/resolve/main/clips/{x[1]}/{x[0]}.wav']).returncode
with cf.ThreadPoolExecutor(12) as e:print(len(ids),'failed',sum(map(bool,e.map(get,ids))))

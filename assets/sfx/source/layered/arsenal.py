"""Weapons, explosions, weather, night, zombies and power-ups, layered from CC0 recordings."""
import layer;from layer import *
from multiprocessing import Pool
VOL={};USE={};LOOP=set()
def make(name,use,vol=.65,k=3):
    def w(fn):
        for v in range(k):
            m=name+('' if v==0 else f'_{v+1}');S[m]=(lambda fn=fn,v=v:fn(v,[1.,1.09,.92][v]));VOL[m]=vol;USE[m]=use+(f', version {v+1}' if v else '')
        return fn
    return w
def rev(x):return x[::-1].copy()
def wob(x,hz,depth):
    t=np.arange(len(x));p=t+depth*SR*np.sin(2*np.pi*hz*t/SR);return np.interp(p.clip(0,len(x)-1),t,x)
GUN=[(370304,0),(371041,0),(388054,0)];WOOD=[(183450,.08),(183451,.58),(403645,0)];GLS=[(203375,0),(244238,.28),(328611,.31)]
BOOM=[(94185,.18),(435414,.18),(67464,0),(435415,.46),(95058,.02)];BUCK=[(415670,.2),(417752,.2),(415669,.33)]
g=lambda L,v,d,p=1.,**o:cut(*L[v%len(L)],d,p,**o)
thud=lambda v,d=.16,p=1.,**o:cut([348244,338181,405705][v%3],[.03,.06,0][v%3],d,p,lo=o.pop('lo',60),**o)
siz=lambda v,d,p=1.,lo=1600:cut([181483,181486,181483][v%3],[.02,.34,.5][v%3],d,p,lo=lo,a=.02,r=d*.9,snap=False,p=1.6)
spark=lambda v,d,p=1.:cut(396240,.1+.35*v,d,p,lo=900,r=d*.6)
# ----- firing: each starts at the strike
@make('attack_spitter','Spitter fires a burning stinger',.55)
def _(v,p):return mix((0,cut(394178,.04,.12,1.6*p,lo=250),.8),(0,cut([423809,423811,423810][v],[.1,.02,.37][v],.34,1.15*p,lo=500,r=.26),.8),
   (.01,cut(72189,.05,.18,1.7*p,lo=700,a=.01,snap=False),.55),(0,cut(197177,.85,.1,1.5*p,lo=300,r=.06),.3))
@make('attack_web_weaver','Web Weaver slings sticky silk',.55)
def _(v,p):return mix((0,cut([394185,336975,394185][v],[.06,.12,.06][v],.18,1.25*p,lo=150),.9),(.015,cut([409232,409233,409236][v],1.26,.2,1.5*p,lo=900,r=.14),.55),
   (.02,cut(402189,.1,.2,1.5*p,lo=900,a=.02,snap=False),.4),(.05,cut(148972,.17,.16,1.5*p,lo=300),.4))
@make('attack_thorn_cannon','Thorn Cannon blasts out thorns',.75)
def _(v,p):return mix((0,g(GUN,v,.4,.72*p,lo=60,hi=3200,r=.32),1.),(0,thud(1,.22,.8*p),.7),(.005,g(WOOD,v,.16,1.1*p,lo=400),.6),
   (.0,cut(403570,1.12,.1,.8*p,lo=200),.4),(.05,cut(394004,2.8,.22,1.1*p,lo=900,a=.02),.35))
@make('attack_scorpwasp','Scorpwasp buzzes and stings with venom',.6)
def _(v,p):return mix((0,cut([197177,352075,197177][v],[.85,.27,1.0][v],.24,1.25*p,lo=250,r=.15),.75),(0,cut(411743,.66,.12,1.6*p,lo=500),.6),
   (.02,cut([352389,352391,352389][v],[1.13,.42,1.13][v],.12,1.35*p,lo=700),.5),(.04,g([(360942,0),(361030,0)],v,.16,1.8*p,lo=400),.45))
@make('attack_voltwasp','Voltwasp fires a lightning bolt',.6)
def _(v,p):return mix((0,cut([397952,397952,96079][v],[5.8,5.85,5.2][v],.16,2.1*p,lo=700,r=.12),.7),(0,spark(v,.34,1.25*p),.95),(0,cut(341612,.05+.4*v,.26,1.6*p,lo=300,a=.001,snap=False,r=.2),.45),
   (0,cut(197177,.9,.12,1.8*p,lo=500),.25))
@make('attack_crystal_scorpion','Crystal Scorpion launches ice shards',.6)
def _(v,p):return mix((0,cut(342546,1.28,.14,1.5*p,lo=500),.8),(0,cut(72189,.05,.2,1.4*p,lo=600,a=.01,snap=False),.5),(.01,g(GLS,v,.26,1.7*p,lo=2200,r=.22),.5),(.03,cut(361427,.65,.4,1.5*p,lo=1200,r=.34),.45))
@make('attack_venom_tanker','Venom Tanker lobs a heavy acid shell',.7)
def _(v,p):return mix((0,g(GUN,v+1,.24,.6*p,lo=60,hi=1200,r=.2),.9),(0,thud(2,.2,.8*p),.5),(.02,g(BUCK,v,.34,.85*p,lo=150,hi=5000,r=.24),.65),(.04,cut(167454,4.5,.3,.8*p,lo=150),.45),(.08,siz(v,.35),.2))
@make('attack_twin_bombard','Twin Bombard fires both barrels',.8)
def _(v,p):
    a=lambda q,i:mix((0,g(GUN,i,.42,.58*q,lo=50,hi=4200,r=.32),1.),(0,thud(1,.24,.7*q),.7),(0,cut(414848,0,.14,.8*q,lo=300),.25))
    return mix((0,a(p,v),1.),(.12,a(1.08*p,v+1),.95))
@make('attack_ant_swarm','Ant Swarm jabs and bites',.5)
def _(v,p):
    r=np.random.default_rng(v+5);return mix(*[(i*.042+r.uniform(0,.012),mix((0,cut([371544,378288,336624][(i+v)%3],[.55,1.28,.78][(i+v)%3],.06,r.uniform(1.8,2.4)*p,lo=700),.8),(0,cut(411743,.66,.05,2.1*p,lo=1200),.35)),r.uniform(.6,1)) for i in range(5)])
@make('attack_rhino_beetle','Rhinoceros Beetle swings its horn',.65)
def _(v,p):return mix((0,cut([254871,402189,72189][v],[.22,.1,.05][v],.26,.62*p,lo=120,a=.008,snap=False),1.),(.02,cut(266394,10.75,.22,.8*p,lo=120,hi=3000),.4),(.03,cut(342546,1.28,.1,.8*p,lo=300),.4))
@make('attack_slash','A blade slashes',.5)
def _(v,p):return mix((0,cut([394877,395264,37596][v],[.05,0,.05][v],.26,1.05*p,lo=300,a=.004),1.),(.02,cut([351366,351367,178079][v],[.4,.13,.39][v],.24,1.2*p,lo=1200),.35))
# ----- impacts
@make('hit_spitter','The burning stinger lands',.55)
def _(v,p):return mix((0,thud(v,.12,1.25*p,hi=3500),.55),(0,cut(371544,.55,.09,1.3*p,lo=400),.6),(0,cut([423809,386384,423810][v],[.1,.06,.37][v],.42,.85*p,lo=250,r=.36),1.))
@make('hit_web_weaver','The web wraps its target',.5)
def _(v,p):return mix((0,thud(2,.12,1.3*p,hi=2500),.5),(0,cut(148972,.17,.24,1.15*p,lo=150),.9),(.03,cut([409236,409232,409234][v],1.27,.26,.95*p,lo=600,r=.2),.5),(.12,cut(365844,16.7,.18,1.3*p,lo=300),.35))
@make('hit_thorn_cannon','Thorns burst across the group',.65)
def _(v,p):return mix((0,g(BOOM,v,.34,1.25*p,lo=70,hi=5000,r=.28),.8),(0,g(WOOD,v+1,.2,1.*p,lo=300),.8),(.03,cut(354099,.66,.3,1.3*p,lo=700,r=.2),.55),(.05,cut(336975,.12,.12,1.4*p,lo=800),.4),(.09,cut(336975,.12,.12,1.7*p,lo=800),.3))
@make('hit_scorpwasp','The venom sting lands',.6)
def _(v,p):return mix((0,cut(411743,.66,.14,1.3*p,lo=300),.8),(0,thud(v,.12,1.3*p,hi=3000),.45),(.01,g([(361030,0),(360942,0)],v,.2,1.4*p),.6),(.04,siz(v,.36,1.35,2200),.4),(0,cut(378288,1.28,.09,1.5*p,lo=600),.5))
@make('hit_electric','Lightning strikes a bug',.6)
def _(v,p):return mix((0,cut(397952,5.82,.12,1.7*p,lo=400),.55),(0,thud(v,.12,1.2*p,hi=3000),.3),(0,spark(v+1,.42,.95*p),1.2),(.05,spark(v,.3,1.6*p),.35),(0,cut(341609,.1+.3*v,.34,1.2*p,lo=200,snap=False,r=.3),.35))
@make('hit_ice','Ice shatters on a bug',.6)
def _(v,p):return mix((0,thud(v,.12,1.15*p,hi=2500),.5),(0,cut(342546,1.28,.18,1.05*p,lo=300),.85),(.005,g(GLS,v,.42,1.2*p,lo=1200,r=.34),.6),(.05,cut(361427,.65,.4,1.9*p,lo=1800,r=.35),.2))
@make('hit_venom_tanker','The acid shell bursts',.7)
def _(v,p):return mix((0,g(BOOM,v+2,.3,.9*p,lo=60,hi=2200,r=.26),.7),(0,g(BUCK,v,.5,.95*p,lo=150,r=.36),.8),(0,g([(360942,0),(361030,0)],v,.26,.75*p),.8),(.08,siz(v,.75,.9,1300),.5),(.12,cut(148972,.17,.26,.8*p,lo=150),.4))
@make('hit_twin_bombard','Twin shells explode',.8)
def _(v,p):return mix((0,g(BOOM,v,.7,.85*p,lo=50,r=.58),1.),(0,thud(1,.26,.65*p),.7),(.1,g(BOOM,v+1,.6,1.*p,lo=60,r=.5),.75),(.12,cut(354099,.66,.4,.9*p,lo=500,r=.3),.35),(.2,cut(394859,.5,.5,.9*p,lo=400,r=.45),.3))
@make('hit_ant_swarm','Ant bites land',.45)
def _(v,p):return mix(*[(i*.05,cut([378288,336624,371544][(i+v)%3],[1.28,.78,.55][(i+v)%3],.08,(1.45+.15*i)*p,lo=450),1-.2*i) for i in range(3)],(0,cut(148972,.17,.1,1.9*p,lo=500),.35))
@make('hit_rhino_beetle','The horn slams home',.7)
def _(v,p):return mix((0,thud(1,.26,.8*p),.9),(0,cut([414848,48980,414848][v],[0,.01,0][v],.24,.95*p,lo=200,r=.18),.6),(0,cut(249811,3.18,.16,.8*p,lo=250),.7),(.02,cut([371544,379010,378288][v],[.55,11.7,1.28][v],.12,.8*p,lo=250),.6))
# ----- explosions
@make('explosion_small','A small explosion',.7)
def _(v,p):return mix((0,g(BOOM,v,.6,1.2*p,lo=60,r=.5),1.),(0,thud(v,.18,.9*p),.6),(.04,cut(354099,.66,.35,1.2*p,lo=700,r=.3),.35),(.08,cut(394859,.5+.4*v,.4,1.2*p,lo=700,r=.35),.3))
@make('explosion_big','A big explosion',.9)
def _(v,p):return mix((0,g(GUN,v,.3,.7*p,lo=60),.6),(0,g(BOOM,v+1,1.5,.75*p,lo=45,r=1.3),1.),(.02,g(BOOM,v+3,1.2,.9*p,lo=60,r=1.),.6),(0,thud(1,.34,.55*p),.8),(.12,cut(354099,.66,.6,.8*p,lo=350,r=.5),.35),(.3,cut(394859,.5+.5*v,.9,.8*p,lo=350,r=.8),.35))
@make('bomb_explode','The lane bomb goes off',1.)
def _(v,p):return mix((0,g(GUN,v+1,.3,.6*p,lo=50),.7),(0,g(BOOM,v,2.,.62*p,lo=40,r=1.8),1.),(.03,g(BOOM,v+2,1.6,.75*p,lo=50,r=1.4),.75),(0,thud(1,.4,.5*p),.9),(.2,cut(397952,6.0,1.7,.8*p,lo=50,hi=1500,a=.05,r=1.5,snap=False),.5),(.15,g(WOOD,v,.3,.6*p,lo=200),.4),(.4,cut(394859,.5+.4*v,1.2,.7*p,lo=300,r=1.1),.4))
# ----- features
@make('weather_thunder','A close lightning strike',.85)
def _(v,p):
    i,a=[(397952,5.8),(96079,5.2),(50053,2.25)][v];return mix((0,spark(v,.12,.9),.35),(.01,cut(397952,5.8,.25,1.3*p,lo=300),.7),(.03,cut(i,a,3.,.95*p,lo=40,r=2.6,a=.004),1.),(.05,g(GUN,v,.4,.5*p,lo=50,hi=2500),.45))
@make('earthquake','The ground shakes and splits',.95,1)
def _(v,p):
    e=np.interp(np.arange(n(2.5))/SR,[0,.25,.9,1.7,2.5],[0,.8,1,.7,0]);q=np.random.default_rng(2)
    def fit(x):return np.pad(x,(0,max(0,n(2.5)-len(x))))[:n(2.5)]*e
    return mix((0,fit(cut(397952,6.2,2.5,.55,lo=40,hi=900,a=.1,snap=False)),1.),(0,fit(cut(234736,2.5,2.5,.7,lo=40,hi=1500,a=.1,snap=False)),1.1),(0,fit(cut(394859,.4,2.5,.6,lo=200,a=.1,snap=False)),.4),
      *[(t,mix((0,cut([183451,183450,342546][i%3],[.58,.08,1.28][i%3],.34,.5+.08*(i%3),lo=120),1.),(0,thud(1,.25,.6),.7)),.45+.3*q.uniform()) for i,t in enumerate((.12,.5,.82,1.1,1.45,1.8))])
@make('night_fall','Night falls: crickets and a low swell',.55,1)
def _(v,p):
    c=cut(403294,10.,2.4,1.,lo=1500,a=1.1,r=.9,snap=False);s=rev(cut(361427,.65,1.5,.45,lo=100,r=1.4));o=cut(397952,7.,2.2,.5,lo=60,hi=500,a=1.1,r=1.,snap=False)
    return mix((0,c,.35),(0,s,.5),(0,o,.5),(1.35,cut(72718,5.1,.9,.9,lo=250),.35))
@make('night_loop','Night background, loops',.3,1)
def _(v,p):
    d=9.;k=n(1.);x=mix((0,cut(403294,1.6,d,1.,lo=1200,a=.001,r=.001,snap=False),.6),(0,cut(268955,4.,d,1.,lo=900,a=.001,r=.001,snap=False),.3),(2.2,cut(115608,9.2,1.6,1.,lo=200,hi=1500,a=.1,r=.6,snap=False),.16),(6.,cut(400663,.3,.7,1.1,lo=2000),.2))
    x=x[:n(d)];w=np.linspace(0,1,k);o=x[:-k].copy();o[:k]=x[:k]*np.sqrt(w)+x[-k:]*np.sqrt(1-w);return o
LOOP.add('night_loop')
ZG=[(196718,.18),(196723,.37),(193759,.12)]
@make('zombie_groan','A zombie bug groans',.55)
def _(v,p):return mix((0,cut(*ZG[v],1.1,[.72,.68,.7][v],lo=90,a=.05,r=.5,snap=False),1.),(.05,cut(320345,3.,.8,.75*p,lo=300,a=.1,r=.5,snap=False),.35),(.1,cut(352633,3.9+.4*v,.5,.6,lo=400,r=.4),.25),(.25,cut(365844,16.7,.3,.8*p,lo=200),.25))
@make('zombie_rise','A dead bug claws out of the dirt',.65)
def _(v,p):
    D=[(278930,21.1),(162254,13.6),(394859,.5)];return mix((0,g(D,v,.35,.85*p,lo=150),.7),(.22,g(D,v+1,.35,.95*p,lo=150),.85),(.42,g(D,v+2,.45,.8*p,lo=150),.9),(.12,cut(249811,3.18,.2,.8*p,lo=250),.45),(.5,cut(378288,1.28,.16,.7*p,lo=250),.5),(.5,thud(1,.25,.7*p),.55),(.45,cut(*ZG[v],.9,.62,lo=90,a=.15,r=.5,snap=False),.6))
@make('guardian_merge','Two Apex Guardians fuse',.9,1)
def _(v,p):return mix((0,cut(392055,13.9,.6,.5,lo=150,a=.15,snap=False),.5),(0,cut(394859,.5,.6,.6,lo=150,a=.1,r=.2,snap=False),.5),(.28,cut(414848,0,.3,.7,lo=100),.6),(.5,cut(406197,.3,1.1,.75,lo=50,r=1.),1.),(.5,cut(386374,.34,.3,.7,lo=80),.7),(.5,thud(1,.35,.55),.9),(.5,cut(183451,.58,.3,.55,lo=150),.6),(.52,spark(0,.5,.8),.35),(.55,cut(361427,.65,.95,.8,lo=500,r=.9),.45))
@make('powerup_all_directions','Every bug lights up and fires all around',.75,1)
def _(v,p):
    r=rev(cut(423492,3.3,.42,1.,lo=500,r=.4));return mix((0,r,.7),(.05,cut(341612,0,.4,1.2,lo=200,a=.3,snap=False,r=.05),.4),(.4,thud(1,.25,.8),.7),(.4,cut(397952,5.82,.3,1.2,lo=200),.5),(.4,spark(1,.5,1.1),.55),*[(.4+i*.05,cut(402189,.1,.18,1.1+.12*i,lo=600,a=.01,snap=False),.4) for i in range(5)],(.42,cut(361427,.65,.7,1.2,lo=700,r=.6),.6))
@make('powerup_mutiny','Enemies turn on each other',.7,1)
def _(v,p):
    c=wob(cut(50404,3.1,1.1,.55,lo=200,r=.8),5.5,.0045);return mix((0,rev(cut(361427,.65,.35,.7,lo=300,r=.33)),.6),(.3,glide(c,1.15,.75),.9),(.3,glide(cut(352613,0,.8,.8,lo=300,r=.6),1.2,.7),.4),(.3,thud(1,.2,.7),.5),(.35,cut(196723,.37,.7,1.3,lo=300,a=.1,r=.4,snap=False),.35))
@make('powerup_earned','Earn a power-up',.6,1)
def _(v,p):return mix((0,cut(411883,1.38,.08,1.4,lo=300),.6),(.03,cut(423491,2.58,.6,1.4,lo=900,r=.5),.8),(.0,cut(402189,.1,.14,1.6,lo=800,snap=False),.3))
@make('powerup_merge','Two power-ups fuse into a higher tier',.7,1)
def _(v,p):return mix((0,rev(cut(361427,.65,.28,1.1,lo=500,r=.26)),.6),(.06,cut(72189,.05,.22,1.1,lo=400,a=.05,snap=False),.5),(.27,cut(414848,0,.16,1.5,lo=500),.45),(.27,thud(1,.18,.95),.5),(.27,spark(2,.22,1.4),.4),(.29,cut(423491,2.58,.6,1.15,lo=800,r=.5),.8),(.33,cut(361427,.65,.5,1.7,lo=1200,r=.45),.4))
@make('nectar_make','Nectar Firefly makes a drop of Nectar',.32)
def _(v,p):
    h=cut([117145,421726,117145][v],[1.8,4.3,2.0][v],.23,.8*p,lo=120,hi=2500,a=.19,r=.03,snap=False)
    return mix((0,h,.45),(.208,cut(411883,1.38,.09,.85*p,lo=200,hi=5000),.9),(.212,cut(148972,.17,.12,1.7*p,lo=300,hi=5000),.4),(.23,cut(423491,2.58,.3,1.2*p,lo=900,r=.27),.18))
@make('powerup_nectar_rush','Nectar rush: a rich pour of Nectar',.7,1)
def _(v,p):return mix((0,cut(402189,.1,.2,.9,lo=300,a=.03,snap=False),.35),(.04,cut(415670,.2,.85,.85,lo=150,hi=5000,a=.03,r=.6),.8),(.1,cut(167454,4.4,.6,1.1,lo=200,r=.4),.5),
   *[(.12+i*.09,cut(411883,1.38,.07,.8+.13*i,lo=250),.4) for i in range(6)],(.15,cut(423491,2.58,.85,1.1,lo=900,r=.75),.6),(.4,cut(361427,.65,.6,1.5,lo=1200,r=.55),.35))
@make('bug_burst','A defeated bug bursts',.6)
def _(v,p):
    return mix((0,cut([361030,159663,360942][v],[0,.1,0][v],.28,.85*p,lo=100),.95),(0,cut([249811,371544,378288][v],[3.18,.55,1.28][v],.16,.9*p,lo=250),.75),(0,thud(v,.16,.9*p,hi=2500),.5),
      (.05,cut(336624,.78,.22,1.1*p,lo=500),.5),(.09,cut(148972,.17,.28,.85*p,lo=150),.55),(.16,cut(402402,0,.22,1.2*p,lo=400),.4),(.24,cut(378288,1.28,.1,1.7*p,lo=700),.22))
OUT='/tmp/work/out2'
def one(k):
    layer.NOW=k;USED.clear();x=S[k]()
    if k in LOOP:x=x*.1/loud(x);x=.8*np.tanh(x/.8)
    else:x=finish(master(room(x,*((.5,.14) if len(x)>n(1.) else (.22,.1)))))
    w=f'/tmp/work/{k}.wav';sf.write(w,x,SR,'PCM_16');L=k in LOOP
    subprocess.run(['ffmpeg','-v','error','-y','-i',w,'-map_metadata','-1',*(['-ar','24000','-c:a','pcm_s16le',f'{OUT}/{k}.wav'] if L else ['-c:a','libmp3lame','-b:a','128k',f'{OUT}/{k}.mp3'])],check=True);os.remove(w)
    return dict(name=k,file=k+('.wav' if L else '.mp3'),use=USE[k],volume=VOL[k],loop=L,seconds=round(len(x)/SR,2),src=sorted(map(int,USED.get(k,[]))))
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    with Pool(4) as q:R=q.map(one,list(S),chunksize=1)
    json.dump(R,open(OUT+'/manifest.json','w'),indent=1);print(len(R),'sounds; total',sum(os.path.getsize(f"{OUT}/{r['file']}") for r in R)//1024,'KB')
    if 0:print(' '.join(f"{r['name']}:{r['seconds']}" for r in R if not r['name'][-2:] in('_2','_3')))

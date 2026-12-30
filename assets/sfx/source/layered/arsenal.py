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
# ----- the other 17 bugs, and the 4 hybrids that borrowed sounds
c3=lambda v,L,d,p=1.,**o:cut(*L[v%len(L)],d,p,**o)
DRAG=[(323496,.65),(244926,3.05),(276577,1.3)];CICA=[(321591,.3),(243044,.4),(321591,2.)];FLOW=[(415670,.2),(417752,.2),(415669,.33)]
SNIP=[(426820,.5),(426819,.35),(408561,7.62)];STONE=[(183451,.58),(183450,.08),(342546,1.28)]
@make('attack_leaf_archer','Leaf Archer looses a leaf arrow',.55)
def _(v,p):return mix((0,cut([394178,394185,394180][v],[.04,.06,.02][v],.24,1.*p,lo=120),1.),(.02,cut(394004,2.8+.02*v,.2,1.2*p,lo=900,a=.01),.6),(.03,cut(90801,3.38,.08,1.6*p,lo=1500),.25))
@make('hit_leaf_archer','A leaf arrow slices in',.5)
def _(v,p):return mix((0,cut([93346,424817,90801][v],[.11,3.02,3.38][v],.14,1.35*p,lo=900),.7),(0,c3(v,WOOD,.07,1.4*p,lo=400),.55),(.01,cut(336975,.12,.16,.9*p,lo=300),.7),(.05,cut(354103,1.05,.14,1.4*p,lo=900),.3))
@make('attack_needle_mosquito','Needle Mosquito zips a needle',.32)
def _(v,p):return mix((0,glide(cut(188708,9.4+.1*v,.2,2.*p,lo=600,a=.004,r=.14,snap=False),1.5,.9),.6),(0,cut(402181,.02,.12,2.2*p,lo=1800,a=.004,snap=False),.7),(0,cut(271010,.69,.03,1.8*p,lo=1500),.35))
@make('hit_needle_mosquito','A needle pricks',.32)
def _(v,p):return mix((0,cut(148972,.17,.1,2.2*p,lo=500),1.),(0,cut(271010,.69,.03,1.6*p,lo=1200),.45),(.03,cut(352389,1.13,.07,2.*p,lo=900),.5))
@make('attack_frost_moth','Frost Moth beats out a burst of ice',.55)
def _(v,p):return mix(*[(i*.05,cut(60010,2.4,.09,.95*p,lo=150,hi=5000,a=.01),.75-.12*i) for i in range(4)],(.02,cut(90143,0,.3,1.25*p,lo=2500,a=.02,snap=False),.35),(.04,cut(361427,.65,.45,1.8*p,lo=1500,r=.4),.45))
@make('hit_frost_moth','Frost bites into a bug',.55)
def _(v,p):return mix((0,cut(342546,1.28+.0*v,.12,1.35*p,lo=600),.8),(0,cut(398768,0,.2,1.3*p,lo=1500),.45),(.02,cut(405432,0,.34,1.2*p,lo=2500,a=.01,r=.3),.35),(.06,cut([203372,203373,203375][v],[0,.24,0][v],.3,2.*p,lo=3000,r=.26),.3))
@make('attack_volt_dragonfly','Volt Dragonfly throws chain lightning',.55)
def _(v,p):return mix(*[(i*.075,mix((0,spark(v+i,.12,(1.2+.2*i)*p),1.),(0,cut(397952,5.82,.05,2.6*p,lo=1200),.45)),1.-.17*i) for i in range(4)],(0,cut(433018,.84,.16,1.3*p,lo=200),.4))
@make('hit_volt_dragonfly','The current jumps between bugs',.55)
def _(v,p):return mix(*[(t,mix((0,spark(v+i+1,.1,(1.7-.25*i)*p),1.),(0,cut(378288,1.28,.04,1.9*p,lo=900),.4)),.95-.2*i) for i,t in enumerate((0,.06,.15))],(0,thud(2,.09,1.5*p,hi=2500),.35),(0,cut(341612,.1+.3*v,.3,1.*p,lo=200,snap=False,r=.26),.3))
@make('attack_stick_sniper','Stick Sniper fires one heavy shot',.8)
def _(v,p):return mix((0,c3(v,[(392226,0),(391180,0),(386845,0)],.5,.95*p,lo=150,r=.45),1.),(0,cut(164472,.14,.12,1.1*p,lo=500),.7),(.06,cut(397952,6.,1.1,1.3*p,lo=200,hi=3000,a=.03,r=1.05,snap=False),.35))
@make('hit_stick_sniper','The heavy shot punches through',.7)
def _(v,p):return mix((0,thud(0,.16,1.*p,lo=130),.4),(0,cut(249811,3.18,.16,.9*p,lo=250),1.),(0,c3(v,WOOD,.18,.85*p,lo=250),.9),(.01,cut(414848,0,.1,1.3*p,lo=500),.3),(.05,cut(354099,.66,.25,1.4*p,lo=900),.3))
@make('attack_boulder_dung','Boulder Beetle heaves its rock',.65)
def _(v,p):return mix((0,cut(266394,10.75,.2,.62*p,lo=90,hi=1800),.5),(0,cut(394859,.5+.3*v,.42,.6*p,lo=120,a=.03,r=.3),.85),(.02,cut(402189,.1,.3,.6*p,lo=100,a=.03,snap=False),.7),(.1,thud(1,.2,.65*p),.6))
@make('hit_boulder_dung','The rock bursts',.75)
def _(v,p):return mix((0,thud(1,.3,.55*p),.9),(0,c3(v,STONE,.3,.55*p,lo=100),1.),(.05,c3(v+1,STONE,.24,.7*p,lo=150),.6),(.06,cut(394859,.5+.3*v,.5,.75*p,lo=250,r=.45),.6),(0,cut(386007,.62,.2,.7*p,lo=80),.5))
@make('attack_tide_strider','Tide Strider blasts a jet of water',.6)
def _(v,p):return mix((0,cut(167118,[.6,.9,1.2][v],.32,1.15*p,lo=400,a=.004,r=.22,snap=False),.7),(0,cut(403570,1.12,.07,.9*p,lo=200,hi=4000),.4),(0,c3(v,FLOW,.26,1.35*p,lo=250,r=.2),.7))
@make('hit_tide_strider','Water crashes over a bug',.6)
def _(v,p):return mix((0,cut([9508,425140,417786][v],[.16,.53,2.42][v],.5,1.*p,lo=120,r=.42),1.),(0,thud(2,.14,1.*p,hi=2000),.45),(.12,cut(167454,4.5,.25,1.4*p,lo=300),.35))
@make('attack_magma_beetle','Magma Beetle rams with burning horns',.7)
def _(v,p):return mix((0,c3(v,DRAG,.42,.85*p,lo=100,a=.008,r=.34),.95),(0,cut(254871,.22,.24,.6*p,lo=100,a=.01,snap=False),.55),(.03,cut(266394,10.75,.2,.7*p,lo=100,hi=2500),.4))
@make('hit_magma_beetle','The burning ram lands',.7)
def _(v,p):return mix((0,thud(1,.26,.7*p),.9),(0,cut(249811,3.18,.14,.85*p,lo=250),.6),(.01,c3(v+1,DRAG,.42,1.1*p,lo=300,r=.36),.6),(.02,cut([424383,423809,423811][v],[4.6,.1,.02][v],.35,.7*p,lo=300,r=.3),.45))
@make('attack_steel_stag','Steel Stag swings its jaws open',.6)
def _(v,p):return mix((0,cut([387957,412430,426317][v],[5.23,1.3,.13][v],.26,.8*p,lo=300),.8),(.0,cut(402189,.1,.2,.8*p,lo=200,a=.01,snap=False),.5),(.05,c3(v,SNIP,.12,.75*p,lo=300),.5))
@make('hit_steel_stag','Steel jaws crunch shut',.7)
def _(v,p):return mix((0,cut([48980,414848,48980][v],[.01,0,.01][v],.26,1.15*p,lo=200,r=.2),.8),(0,c3(v,SNIP,.16,.7*p,lo=250),1.),(.05,cut(336624,.78,.24,.9*p,lo=300),.8),(.09,cut(371544,.55,.12,.95*p,lo=300),.6),(.1,c3(v+1,SNIP,.12,.9*p,lo=600),.5))
@make('attack_blade_mantis','Blade Mantis swings a heavy scythe',.6)
def _(v,p):return mix((0,cut([395264,394877,37596][v],[0,.05,.05][v],.36,.72*p,lo=120,a=.004,r=.26),1.),(.02,cut([351367,351366,351367][v],[.13,.4,.13][v],.34,.8*p,lo=700,r=.28),.45))
@make('hit_blade_mantis','The scythe cuts deep',.65)
def _(v,p):return mix((0,cut(411743,.66,.2,.8*p,lo=150),1.),(0,cut([326838,178079,326838][v],[0,.39,0][v],.24,.95*p,lo=600,r=.2),.35),(.02,cut([159663,361030,360942][v],[.1,0,0][v],.2,.95*p,lo=150),.55),(0,thud(0,.14,.95*p),.45))
@make('attack_blade_centipede','Blade Centipede slashes rapidly',.36)
def _(v,p):return mix(*[(i*.06,cut([51164,426819,426820][(i+v)%3],[2.62,.35,.5][(i+v)%3],.08,(1.5+.12*i)*p,lo=900),.9-.12*i) for i in range(4)],(0,cut(402181,.02,.16,1.6*p,lo=1200,a=.01,snap=False),.35))
@make('hit_blade_centipede','Light cuts land',.36)
def _(v,p):return mix(*[(i*.055,mix((0,cut(411743,.66,.06,(1.6+.1*i)*p,lo=700),1.),(0,cut(336624,.78,.05,1.8*p,lo=900),.5)),1.-.25*i) for i in range(3)])
@make('attack_dune_antlion','Dune Antlion erupts from the sand',.65)
def _(v,p):return mix((0,cut([162254,420061,162254][v],[13.6,10.2,13.9][v],.4,.8*p,lo=250,a=.01,r=.3),.9),(0,cut(320345,5.4,.36,.8*p,lo=150,r=.28),.55),(.02,cut(278930,21.1,.24,.7*p,lo=100),.5))
@make('hit_dune_antlion','Giant jaws bite down',.7)
def _(v,p):return mix((0,cut([249811,379010,249811][v],[3.18,11.7,3.3][v],.22,.68*p,lo=150),1.),(0,thud(1,.22,.75*p),.7),(.05,cut(398774,1.57,.24,.8*p,lo=250),.55),(.08,cut([162254,420061,162254][v],[13.6,10.2,13.9][v],.32,1.*p,lo=700,r=.28),.4))
@make('attack_digger_cricket','Digger Cricket kicks',.5)
def _(v,p):return mix((0,cut([254871,72189,254871][v],[.22,.05,.22][v],.14,1.05*p,lo=200,a=.004,snap=False),.8),(0,cut(268866,7.85+.2*v,.1,1.*p,lo=1500),.3),(.0,cut(386007,.62,.12,1.2*p,lo=100),.6))
@make('hit_digger_cricket','The kick thumps home',.6)
def _(v,p):return mix((0,cut(386007,.62,.2,1.3*p,lo=130),.75),(0,thud(2,.14,1.3*p,lo=130),.5),(.01,cut(371544,.55,.08,1.*p,lo=400),.65),(.04,cut(278931,13.48,.2,1.*p,lo=400),.6))
@make('attack_bombardier','Bombardier blasts a jet of flame',.7)
def _(v,p):return mix((0,cut(214456,.3+.15*v,.55,1.*p,lo=90,a=.02,r=.35,snap=False),.95),(0,c3(v,DRAG,.4,1.05*p,lo=250,r=.32),.5),(0,cut(405407,.08,.3,.9*p,lo=900,r=.25),.35),(0,thud(1,.16,.85*p),.45))
@make('hit_bombardier','Flames wash over the group',.55)
def _(v,p):return mix((0,cut(166550,[8.47,5.1,8.7][v],.45,.8*p,lo=150,a=.01,r=.38),.85),(.02,cut([424383,423810,423809][v],[4.6,.37,.1][v],.45,.6*p,lo=200,r=.4),.6),(.05,siz(v,.4,.9,1200),.35))
@make('attack_gale_cicada','Gale Cicada sends out a wave of sound',.6)
def _(v,p):
    d=.6;x=cut(*CICA[v],d,.8*p,lo=300,a=.03,r=.4,snap=False);x=x*(.55+.45*np.sin(2*np.pi*24*np.arange(len(x))/SR));return mix((0,x,1.),(0,cut(432056,5.2,.55,1.6*p,lo=150,a=.03,r=.4,snap=False),.55),(0,cut(402236,.24,.3,.7*p,lo=150,a=.01,snap=False),.5))
@make('hit_gale_cicada','The sound wave slams in',.5)
def _(v,p):
    x=cut(*CICA[v],.3,.55*p,lo=200,a=.003,r=.26,snap=False);return mix((0,thud(1,.2,1.*p),.7),(0,x*(.5+.5*np.sin(2*np.pi*38*np.arange(len(x))/SR)),.7),(0,cut(402236,.24,.26,1.2*p,lo=300,a=.003,snap=False),.55),(.02,cut(278931,13.48,.12,1.3*p,lo=700),.25))
@make('attack_toxic_caterpillar','Toxic Caterpillar vents poison gas',.55)
def _(v,p):return mix((0,cut([405407,398077,405432][v],[.08,1.08,0][v],.7,.8*p,lo=350,a=.006,r=.5),.8),*[(.06+.09*i,cut(411883,1.38,.06,(.7+.12*((i*2+v)%4))*p,lo=200,hi=3500),.4) for i in range(5)],(.05,cut(167454,4.5,.45,.75*p,lo=120),.5))
@make('hit_toxic_caterpillar','Poison gas eats at a bug',.5)
def _(v,p):return mix((0,siz(v,.45,.8,900),.6),(0,cut(167454,4.42+.05*v,.4,1.05*p,lo=200,r=.3),.75),(.03,cut(365844,16.7,.22,1.1*p,lo=250),.5),(.1,cut(405431,0,.3,1.1*p,lo=1500,r=.26),.25))
@make('attack_ladybug_medic','Ladybug Medic sends out a healing pulse',.45)
def _(v,p):return mix((0,cut([378847,378846,378848][v],[.01,.02,.02][v],.35,1.15*p,lo=600,r=.3),.45),(.02,cut([423491,423492,423491][v],[2.58,3.32,2.58][v],.8,1.*p,lo=700,a=.02,r=.72),.8),(.1,cut(375555,.05,.8,2.2*p,lo=300,a=.06,r=.7),.35),(0,cut(402189,.1,.3,.8*p,lo=200,hi=3000,a=.08,snap=False),.2))
@make('attack_spider_commander','Spider Commander thrusts four spears',.55)
def _(v,p):return mix(*[(t,mix((0,cut([395264,394877][(i+v)%2],[0,.05][(i+v)%2],.12,(1.25+.1*i)*p,lo=500,a=.003),.9),(.01,cut([424383,423811][i%2],[4.6,.02][i%2],.14,1.3*p,lo=600),.4)),1.-.12*i) for i,t in enumerate((0,.07,.13,.2))])
@make('hit_spider_commander','Burning spears pierce',.55)
def _(v,p):return mix(*[(t,mix((0,cut(411743,.66,.1,(1.1+.15*i)*p,lo=300),1.),(0,cut(378288,1.28,.07,1.2*p,lo=400),.55)),1.-.2*i) for i,t in enumerate((0,.07,.14))],(.02,cut(423809,.1,.3,1.1*p,lo=500,r=.26),.45))
@make('attack_steel_centistag','Steel Centistag rattles its armored coils',.6)
def _(v,p):return mix((0,cut([386206,376195,386206][v],[.09,10.95,.2][v],.3,1.*p,lo=400),.85),(0,cut(402189,.1,.24,.75*p,lo=150,a=.01,snap=False),.55),(.04,cut(369321,1.13,.22,.75*p,lo=500),.4))
@make('hit_steel_centistag','Steel coils and jaws clamp',.65)
def _(v,p):return mix((0,cut(414848,0,.24,1.2*p,lo=250,r=.2),.75),(.04,cut(386206,.09,.18,1.25*p,lo=500),.55),(0,cut(379010,11.7,.16,.85*p,lo=250),.7),(.09,cut(326838,0,.18,1.2*p,lo=900),.25),(0,thud(2,.14,.9*p),.5))
@make('attack_magmafrost_beetle','Magmafrost Beetle charges in fire and ice',.7)
def _(v,p):return mix((0,c3(v,DRAG,.36,.8*p,lo=120,r=.3),.75),(.03,cut(342546,1.28,.18,.9*p,lo=300),.7),(.05,cut(361427,.65,.4,1.3*p,lo=1200,r=.36),.4),(0,cut(254871,.22,.22,.6*p,lo=100,a=.01,snap=False),.4))
@make('hit_magmafrost_beetle','Fire and ice collide',.7)
def _(v,p):return mix((0,thud(1,.24,.75*p),.8),(0,c3(v,GLS,.32,1.05*p,lo=900,r=.28),.55),(.02,cut([424383,423809,423811][v],[4.6,.1,.02][v],.4,.75*p,lo=300,r=.35),.6),(.06,cut(90143,0,.4,.9*p,lo=1200,a=.02,r=.34,snap=False),.4))
@make('attack_dragon_emperor','Dragon Emperor roars green fire',.8)
def _(v,p):return mix((0,cut([185069,320345,185069][v],[4.3,5.45,4.4][v],.75,.85*p,lo=110,a=.01,r=.5),.95),(.04,cut(323496,.65,.65,.75*p,lo=100,a=.03,r=.5),.75))
@make('hit_dragon_emperor','Dragon fire crashes down',.8)
def _(v,p):return mix((0,g(BOOM,v+1,.6,.95*p,lo=60,r=.5),.7),(0,thud(1,.28,.6*p),.8),(0,cut(249811,3.18,.2,.65*p,lo=150),.55),(.04,cut(276577,1.3,.5,1.*p,lo=200,r=.42),.5))
@make('boulder_roll','The dung ball rolls down the lane, loops',.5,1)
def _(v,p):
    d=4.4;k=n(.4);t=np.arange(n(d))/SR
    def bed(i,at,pt,lo,hi):
        y=cut(i,at,1.8,pt,lo=lo,hi=hi,a=.25,r=.3,snap=False);y=y/(np.sqrt((y**2).mean())+1e-9)*.2;o=np.zeros(n(d)+len(y))
        for j in range(0,n(d),n(1.5)):o[j:j+len(y)]+=y
        return o[:n(d)]
    x=bed(397952,6.4,.8,60,900)*.9+bed(394859,.5,.62,150,3500)*.9+bed(278930,21.,.7,120,2500)*.5
    x=x*(.62+.38*np.sin(2*np.pi*2.5*t)**2)                       # the lumpy ball turns: two bumps a turn
    q=np.random.default_rng(4)
    for i in range(int(d*5)):
        b=cut([183450,386007,183451][i%3],[.08,.62,.58][i%3],.13,.5+.12*q.uniform(),lo=80,hi=2600);j=n(i*.2);e=min(len(x),j+len(b));x[j:e]+=b[:e-j]*(.16+.12*q.uniform())
    w=np.linspace(0,1,k);o=x[:-k].copy();o[:k]=x[:k]*np.sqrt(w)+x[-k:]*np.sqrt(1-w);return o
LOOP.add('boulder_roll')
@make('boulder_crush','The dung ball rolls over an enemy',.7)
def _(v,p):return mix((0,thud(1,.24,.7*p,lo=80),.7),(0,cut([249811,336624,379010][v],[3.18,.78,11.7][v],.26,.75*p,lo=200),1.),(.05,c3(v+1,CRK2,.14,.95*p,lo=350),.7),(.03,cut([159663,361030,360942][v],[.1,0,0][v],.24,.8*p,lo=120),.6),(.1,cut(394859,.5+.3*v,.24,.75*p,lo=300),.4))
CRK2=[(371544,.55),(378288,1.28),(249811,3.18)]
@make('sod_roll','Turf unrolls along a lane',.5,1)
def _(v,p):
    def b(i,at,pt,d,**o):return cut(i,at,d,pt,a=.12,r=.2,snap=False,**o)
    x=mix((0,b(48248,3.6,.85,1.4,lo=300,hi=6500),.6),(0,b(411148,1.2,.9,1.4,lo=400,hi=7000),.6),(0,b(397952,6.4,.8,1.4,lo=70,hi=600),.7),(.02,b(278930,20.9,.8,1.35,lo=150,hi=3000),.4))
    t=np.arange(len(x))/SR;x=x*(.55+.45*np.sin(np.pi*(3.*t+.9*t*t))**2)      # turns quicken as the roll gets thinner
    return mix((0,x,1.),(1.32,cut(386007,.62,.24,.85,lo=80,hi=2500),.75),(1.32,cut(127955,1.9,.26,1.,lo=600,r=.22),.35))
SYL=[(427972,.0),(196723,.37),(196720,.22)]
@make('guide_talk','The guide bug mumbles',.45)
def _(v,p):
    q=np.random.default_rng(v+11);o=[];t=0.
    for i in range([3,4,3][v]):
        d=q.uniform(.09,.15);z=q.uniform(1.15,1.6)*p;y=glide(cut(*TALK[(i+v)%len(TALK)],d*1.2,z,lo=180,hi=4200,a=.012,r=.06),q.uniform(.95,1.2),q.uniform(.85,1.1))
        m=np.arange(len(y))/SR;y=y*(.7+.3*np.sin(2*np.pi*46*m));o+=[(t,y,q.uniform(.75,1.)),(t+.01,cut(352633,3.9+.13*i,.07,.9*p,lo=700,r=.05),.18)];t+=d+q.uniform(.02,.05)
    return mix(*o)
TALK=[(233175,.85),(427972,6.8),(196723,.37),(427972,6.8)]
@make('name_set','A name is stamped into its plate',.7,1)
def _(v,p):return mix((0,cut(80448,3.05,.16,.85,lo=90),1.),(0,cut(414848,0,.22,1.35,lo=400,r=.18),.55),(0,thud(1,.18,.8),.5),(.1,cut(423491,2.58,.65,1.05,lo=800,r=.55),.6),(.14,cut(361427,.65,.55,1.5,lo=1200,r=.5),.35))
@make('nest_open','The nest opens, creaking wood',.55,1)
def _(v,p):return mix((0,cut(173941,1.2,.1,1.1,lo=150),.45),(.03,cut(398746,7.05,.5,1.05,lo=200,a=.03,r=.25,snap=False),1.),(.3,cut(48248,4.65,.25,1.1,lo=500,a=.05),.2),(.42,cut(173941,1.2,.14,.75,lo=90),.6))
@make('nest_upgrade','The nest is built bigger',.75,1)
def _(v,p):return mix(*[(t,mix((0,cut(204946,8.2,.14,z,lo=120),1.),(0,cut(173941,1.2,.1,z*.9,lo=100),.5)),k) for t,z,k in((0,1.,.8),(.19,1.05,.85),(.38,1.1,1.))],(.42,glide(cut(352987,.4,.55,.9,lo=200,a=.08,r=.2,snap=False),.85,1.35),.55),(.5,cut(354099,.66,.35,.9,lo=400,r=.28),.35),
   (.9,cut(204946,8.2,.16,.8,lo=90),.8),(.9,cut(423491,2.58,.75,1.2,lo=800,r=.65),.8),(.93,cut(361427,.65,.6,1.7,lo=1300,r=.55),.5),(.96,cut(423492,3.32,.6,1.5,lo=1200,r=.5),.35))
@make('nest_loop','Inside the tree-stump nest at dusk, loops',.3,1)
def _(v,p):
    d=9.;k=n(1.);h=lambda i,at,z,g,**o:(0,cut(i,at,d,z,a=.001,r=.001,snap=False,**o),g)
    x=mix(h(403294,1.6,1.,.22,lo=1500,hi=6000),h(268955,4.,1.,.12,lo=900,hi=5000),h(432056,.5,.7,.3,lo=80,hi=700),(1.9,cut(323564,.4,.5,.7,lo=120,hi=1800,a=.08,r=.3,snap=False),.09),(5.3,cut(390124,.02,.6,.65,lo=120,hi=1600,a=.1,r=.35,snap=False),.08),(3.8,cut(115608,9.2,1.5,.95,lo=200,hi=1400,a=.1,r=.6,snap=False),.08),(7.1,cut(411883,1.38,.06,.7,lo=200,hi=2500),.06))
    x=np.pad(x,(0,max(0,n(d)-len(x))))[:n(d)];w=np.linspace(0,1,k);o=x[:-k].copy();o[:k]=x[:k]*np.sqrt(w)+x[-k:]*np.sqrt(1-w);return o
LOOP.add('nest_loop')
@make('coin_gain','Earn coins',.55,1)
def _(v,p):return mix((0,cut(85645,4.18,.3,1.15,lo=500,r=.22),1.),(.07,cut(97373,.23,.3,1.2,lo=700,r=.26),.6),(.1,cut(423491,2.58,.35,1.5,lo=1200,r=.3),.3))
@make('coin_spend','Spend coins',.55,1)
def _(v,p):return mix((0,cut(402189,.1,.14,1.2,lo=400,a=.01,snap=False),.35),(.03,cut(410798,.72,.34,.95,lo=350,r=.26),1.),(.2,cut(173941,1.2,.1,1.,lo=150),.5))
@make('match_point','The last 30 seconds begin',.75,1)
def _(v,p):return mix(*[(t,thud(1,.2,.62,lo=60),k) for t,k in((0,.8),(.16,.55),(.5,.9),(.66,.6))],(0,cut(375555,.05,1.1,.8,lo=90,r=.9),.8),(0,cut(326838,0,.4,.7,lo=500,r=.35),.25),(.0,rev(cut(411370,.33,.5,1.1,lo=200,r=.45)),.4),(.5,cut(411370,.33,.7,.9,lo=120,r=.6),.7))
@make('score_up','One point scored',.4,1)
def _(v,p):return mix((0,cut(271010,.69,.03,1.2,lo=700),.5),(0,cut(97373,.23,.12,1.5,lo=1200,r=.1),.7))
@make('powerup_shockwave','Gale: a sudden gust shoves enemies back',.8,1)
def _(v,p):
    def env(x,a,b):t=np.arange(len(x))/SR;return x*np.interp(t,[0,.06,.16,.5,1.,1.5],a)*b
    E=[.05,.6,1.,.75,.3,0]
    return mix((0,env(glide(cut(407025,9.3-7.05,1.9,1.1,lo=150,a=.02,r=.5,snap=False),1.6,.8),E,1.),1.1),(0,env(cut(407011,1.2,1.5,1.7,lo=300,a=.02,r=.5,snap=False),E,1.),.7),(0,env(cut(407025,2.2,1.5,.5,lo=80,hi=900,a=.02,r=.5,snap=False),E,1.),.7),
      (.1,thud(1,.26,.7),.8),(.08,cut(402189,.1,.3,.6,lo=150,a=.05,r=.2,snap=False),.6),(.25,cut(48248,3.6,.9,1.1,lo=700,a=.1,r=.6,snap=False),.3))
@make('nuke_siren','Nuke: the warning siren',.7,1)
def _(v,p):return mix((0,cut(371179,.2,1.5,.85,lo=180,hi=5000,a=.08,r=.35,snap=False),1.),(.03,cut(371179,.2,1.47,.64,lo=150,hi=3500,a=.1,r=.35,snap=False),.6),(.06,cut(371179,.2,1.42,.857,lo=300,hi=4000,a=.1,r=.4,snap=False),.35))
@make('nuke_blast','Nuke: the explosion, with a long tail',1.,1)
def _(v,p):
    def tail(i,at,z,lo,hi):x=cut(i,at,3.5,z,lo=lo,hi=hi,a=.25,r=1.8,snap=False);return x*np.exp(-np.arange(len(x))/SR/1.5)
    return mix((0,cut(388054,0,.2,.8,lo=300),.5),(0,cut(435415,.46,1.9,.7,lo=40,r=1.3),1.),(0,cut(67464,0,1.6,.75,lo=40,r=1.2),.8),(0,thud(1,.3,.5),.8),(.13,cut(94185,.18,2.2,.6,lo=40,r=1.7),1.),(.35,cut(95058,.02,3.,.6,lo=40,r=2.2),.8),
      (.1,tail(397952,5.8,.7,45,1200),1.2),(.2,tail(234736,2.5,.8,60,1800),.6),(.45,tail(407025,2.2,.6,150,2500),.35),(.5,cut(394859,.4,1.6,.6,lo=300,a=.2,r=1.2,snap=False),.3),(1.2,cut(394859,.9,1.4,.75,lo=400,a=.3,r=1.,snap=False),.15))
@make('nuke_aftermath','Nuke: embers crackle out',.4,1)
def _(v,p):
    e=lambda x:x*np.interp(np.arange(len(x))/SR,[0,.3,1.4,2.7],[.4,1,.7,0])
    return mix((0,e(cut(422741,0,2.7,.85,lo=300,a=.15,r=1.2,snap=False)),1.),(0,e(cut(422742,0,2.4,1.,lo=500,a=.15,r=1.2,snap=False)),.7),(0,e(cut(87168,13.4,2.7,.9,lo=450,hi=6000,a=.3,r=1.4,snap=False)),.45),(0,e(cut(407014,4.,2.7,.7,lo=200,hi=1200,a=.4,r=1.5,snap=False)),.12))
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

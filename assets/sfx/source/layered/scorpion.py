from layer import *
WHIP=[(72189,.05),(254871,.22),(402189,.10)]
CRK=[(371544,.55),(379010,11.7),(378288,1.28),(249811,3.18),(336624,.78)]
def crk(k,d,pitch=1.,**o):i,a=CRK[k%5];return cut(i,a,d,pitch,lo=250,**o)
def attack(v):
    w,a=WHIP[v];p=[1.,1.1,.92][v]
    T=.208   # the stinger lands here: frame 5 of the 24 fps attack animation. Play the sound from frame 0.
    return mix((0,cut(352633,3.9+.3*v,.16,1.2*p,lo=900,r=.07),.3),           # legs brace and chitter: wind-up
      (.03,crk(v+3,.08,1.6*p),.3),(.08,crk(v,.09,1.5*p),.35),               # tail plates click as it coils
      (T-.13,cut(w,a,.26,1.15*p,lo=250,a=.03,r=.12,snap=False),[.7,.6,.38][v]),         # tail whips over
      (T,cut(411743,.66,.16,1.25*p,lo=300),.55),                            # stinger stabs
      (T,cut([348244,338181,405705][v],[.03,.06,0][v],.16,1.2*p,lo=90,hi=3500),.55),
      (T,crk(v+1,.13,1.1*p),.6),                                             # shell snap on the strike
      (T+.012,cut([360942,361030,360942][v],0,.2,[1.35,1.2,1.5][v],lo=200),.65),  # venom glob leaves
      (T+.02,cut([352389,352391,352389][v],[1.13,.42,1.13][v],.12,1.1*p,lo=700),.35),
      (T+.04,cut(181483,.02+.2*v,.34,1.1,lo=1800,a=.02,r=.3,snap=False,p=1.8),.28))   # sizzle trail
@sfx
def attack_glow_scorpion():return attack(0)
@sfx
def attack_glow_scorpion_2():return attack(1)
@sfx
def attack_glow_scorpion_3():return attack(2)
def venom(v):
    p=[1.,1.13,.9][v]
    return mix((0,cut([360942,361030,159663][v],[0,0,.1][v],.24,1.05*p),.9),
      (0,cut([405705,348244,338181][v],[0,.03,.06][v],.14,1.15*p,lo=90,hi=2800),.5),
      (.004,crk(v+2,.09,1.25*p),.4),
      (.05,cut(148972,.17,.22,1.1*p,lo=200),.5),
      (.05,cut([181483,181486,181483][v],[.02,.34,.5][v],.5,1.05*p,lo=1600,a=.03,r=.46,snap=False,p=1.6),.5),  # acid eats in
      (.16,cut(402402,0,.2,1.3*p,lo=300),.3))
@sfx
def hit_toxic():return venom(0)
@sfx
def hit_toxic_2():return venom(1)
@sfx
def hit_toxic_3():return venom(2)
def hurt(v):
    p=[1.,1.12,.9][v]
    return mix((0,crk(v,.13,1.05*p),.9),(0,cut([348244,405705,369073][v],[.03,0,0][v],.13,1.1*p,lo=90,hi=3500),.5),
      (.008,cut(336623+v*0,1.1,.14,1.2*p,lo=500),.45),
      (.03,glide(cut([413826,233175,413826][v],[.02,.85,.12][v],.24,[1.9,1.7,2.1][v],lo=500,a=.008,r=.16),1.12,.88),.42),  # short squeal
      (.06,cut(352633,4.0+.3*v,.18,1.4*p,lo=1200,r=.14),.28))
@sfx
def glow_scorpion_hurt():return hurt(0)
@sfx
def glow_scorpion_hurt_2():return hurt(1)
@sfx
def glow_scorpion_hurt_3():return hurt(2)
def death(v):
    p=[1.,.9][v]
    return mix((0,crk(v,.14,p),.8),(0,cut(348244,.03,.15,p,lo=90,hi=3500),.5),
      (.03,glide(cut([413826,233175][v],[.02,.85][v],.62,[1.6,1.45][v],lo=350,a=.01,r=.35),1.25,.62),.55),     # falling shriek
      (.30,crk(3,.2,.9*p),.75),(.36,crk(v+1,.16,.8*p),.6),                                                 # shell gives way
      (.42,cut([346693,332661][v],[.1,0][v],.26,1.05*p,hi=3000),.9),                                       # body drops
      (.44,cut([361030,360942][v],0,.3,.85*p),.7),(.5,cut(148972,.17,.26,.85*p,lo=150),.5),                # venom sac bursts
      (.52,cut(181483,.05,.6,.95,lo=1500,a=.04,r=.55,snap=False,p=1.6),.32),
      (.62,cut(352633,4.0,.3,.9,lo=900,r=.28,p=1.5),.22))                                                   # last twitch
@sfx
def glow_scorpion_death():return death(0)
@sfx
def glow_scorpion_death_2():return death(1)
if __name__=='__main__':render(sys.argv[1])

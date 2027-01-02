from lib import *
P=math.pi
def M():
    g=globals()
    g.update(must=mat('must','#E9A51B',.42,coat=.5),red=mat('red','#E2452F',.42,coat=.5),teal=mat('teal','#0E7467',.42,coat=.5),blue=mat('blue','#2F6BE0',.42,coat=.5),white=mat('white','#F4F2EE',.4,coat=.3),cream=mat('cream','#EFE3CF',.5),black=mat('black','#1B1C1F',.42,coat=.3),dark=mat('dark','#33363B',.5),
     chrome=mat('chrome','#E3E6EA',.09,1),steel=mat('steel','#B9BEC5',.24,1),brass=mat('brass','#D9A441',.2,1),glass=mat('glass','#FFFFFF',.0,0,1),bglass=mat('bglass','#3FA9E0',.05,0,.75),wood=mat('wood','#B9783F',.5),lens=mat('lens','#10182C',.03,0,0,1),warm=mat('warm','#FFC25A',.4,emit=9),pink=mat('pink','#F0899C',.42,coat=.5),choc=mat('choc','#6B3B22',.35,coat=.6),green=mat('green','#3E8E4B',.5),plastic=mat('plastic','#DDE1E6',.35))
def cleaning():
    a=[lathe([(0,.02),(.5,.02),(.54,.05),(.68,.98),(.74,1.0),(.75,1.05),(.7,1.07),(.65,1.03),(.5,.1),(0,.1)],must),torus(.71,.028,must,(0,0,1.03)),
       tube([(-.71,0,1.02),(-.66,-.3,1.3),(0,-.52,1.5),(.66,-.3,1.3),(.71,0,1.02)],.022,steel),tube([(-.18,-.5,1.49),(0,-.52,1.5),(.18,-.5,1.49)],.05,white)]
    # spray bottle
    a+=[lathe([(0,0),(.27,0),(.3,.04),(.3,.55),(.27,.72),(.11,.9),(.1,1.0),(0,1.0)],teal,smooth=5,loc=(.98,-.25,0)),cyl(.125,.13,white,(.98,-.25,1.05)),box(.2,.2,.2,white,(.98,-.25,1.2),bevel=.05),box(.5,.15,.15,white,(.86,-.25,1.33),bevel=.05),cyl(.06,.1,black,(.58,-.25,1.33),(0,P/2,0)),tube([(.82,-.25,1.27),(.74,-.25,1.12),(.76,-.25,1.0)],.032,black),
       lathe([(.302,.16),(.306,.16),(.306,.46),(.302,.46)],white,loc=(.98,-.25,0))]
    # sponge
    a+=[box(.52,.34,.13,must,(-.35,-.95,.2),(0,0,.25),.04),box(.52,.34,.07,green,(-.35,-.95,.1),(0,0,.25),.02)]
    return a,(.18,0,.72),3.0
def electrical():
    gl=lathe([(.24,.62),(.26,.72),(.36,.95),(.56,1.22),(.64,1.5),(.58,1.8),(.36,2.03),(0,2.12)],glass,smooth=8)
    s=gl.modifiers.new('s','SOLIDIFY'); s.thickness=.012
    a=[gl]
    for i in range(6): a.append(torus(.245-.004*i,.034,brass,(0,0,.56-i*.075),(.06,0,0)))
    a+=[cyl(.225,.5,brass,(0,0,.38)),lathe([(0,0),(.09,0),(.12,.03),(.2,.13),(0,.14)],black),cyl(.08,.5,glass,(0,0,.85)),
        tube([(-.05,0,.8),(-.13,0,1.15),(-.26,0,1.5)],.011,steel),tube([(.05,0,.8),(.13,0,1.15),(.26,0,1.5)],.011,steel),
        tube([(-.26+.52*i/60,.055*math.cos(i*P/4),1.5+.06*math.sin(i*P/4)+.12*math.sin(P*i/60)) for i in range(61)],.02,warm)]
    e=group(a,(-.12,0,.0),(0,.13,.4))
    b=[lathe([(0,0),(.36,0),(.42,.03),(.42,.12),(.36,.16),(.3,.17),(0,.17)],black),torus(.3,.03,brass,(0,0,.17))]
    e.location=(-.02,0,.1)
    c=[tube([(.4,0,.06),(.8,-.1,.04),(1.0,-.5,.04),(.7,-.85,.04),(.25,-.8,.04)],.03,must),cyl(.09,.2,black,(.17,-.79,.09),(0,P/2,.12),.03)]+[cyl(.017,.14,brass,(.03,-.8+d,.09),(0,P/2,.12),.004) for d in(-.04,.04)]
    return [e]+b+c,(.1,-.05,1.05),2.8
def painting():
    a=[lathe([(0,0),(.6,0),(.63,.03),(.63,.95),(.67,.99),(.67,1.05),(.6,1.06),(.59,.98),(.59,.9),(0,.9)],steel),lathe([(0,.93),(.585,.93),(.585,.9)],red),lathe([(.634,.2),(.64,.2),(.64,.8),(.634,.8)],white),lathe([(.641,.42),(.645,.42),(.645,.58),(.641,.58)],red),
       tube([(-.66,0,.86),(-.6,-.45,.55),(0,-.72,.4),(.6,-.45,.55),(.66,0,.86)],.017,chrome)]
    drip=[(-.12,.62),(.08,.7),(.24,.55)]
    for x,z in drip: a.append(tube([(x,-math.sqrt(.67**2-x*x)+.02,1.055),(x,-math.sqrt(.67**2-x*x)-.0,1.0),(x,-math.sqrt(.645**2-x*x),z)],.045,red,taper=lambda t:.8+.45*t))
    e=group(a,(-.45,.1,0))
    b=[cyl(.2,.95,red,(0,0,0),(0,P/2,0),.06),cyl(.07,1.02,steel,(0,0,0),(0,P/2,0)),tube([(.5,0,0),(.62,0,0),(.62,0,0),(.62,0,-.32),(.62,0,-.32),(0,0,-.45),(0,0,-.45),(0,0,-.75)],.026,chrome,smooth=1),lathe([(0,-1.5),(.075,-1.48),(.095,-1.3),(.08,-1.05),(.1,-.85),(.075,-.72),(0,-.71)],must,smooth=5)]
    r=group(b,(.78,-.35,1.22),(-.28,.12,-.35))
    return [e,r],(.12,0,.72),2.9
def plumbing():
    a=[cyl(.36,.09,chrome,(0,0,.045),bevel=.03),lathe([(.24,.05),(.22,.12),(.19,.3),(.19,.95),(.22,1.0),(.22,1.12),(.17,1.17),(0,1.18)],chrome),
       tube([(0,0,.92),(0,-.0,1.25),(0,-.22,1.62),(0,-.62,1.72),(0,-.95,1.5),(0,-1.0,1.18)],.105,chrome,smooth=12),cyl(.135,.14,chrome,(0,-1.0,1.14),bevel=.03),
       cyl(.075,.5,chrome,(.3,0,.72),(0,P/2,0)),cyl(.12,.1,brass,(.5,0,.72),(0,P/2,0)),tube([(.58,0,.5),(.58,0,.72),(.58,0,1.12)],.05,must,smooth=3),ball(.06,must,(.58,0,1.12))]
    a+=[lathe([(0,0),(.09,.03),(.13,.12),(.1,.24),(.04,.36),(0,.44)],bglass,smooth=6,loc=(0,-1.0,.5))]
    pud=lathe([(0,.03),(.3,.03),(.38,.012),(.4,0)],bglass,smooth=4,loc=(0,-1.0,0)); pud.scale=(1.1,.8,1); a.append(pud)
    e=group(a,(.35,.35,0),(0,0,-.95))
    return [e],(.0,0,.84),2.75
def photography():
    a=[box(1.7,.62,1.02,black,(0,0,.56),bevel=.11),box(1.72,.64,.5,mat('lea','#6A4528',.7),(0,0,.52),bevel=.1),box(.62,.5,.26,black,(0,0,1.15),bevel=.09),box(.36,.05,.14,lens,(0,-.25,1.16),bevel=.02),
       cyl(.44,.2,black,(0,-.4,.56),(P/2,0,0),.03),cyl(.41,.26,dark,(0,-.55,.56),(P/2,0,0),.03),cyl(.38,.18,black,(0,-.72,.56),(P/2,0,0),.03),torus(.36,.022,must,(0,-.81,.56),(P/2,0,0)),torus(.29,.03,black,(0,-.8,.56),(P/2,0,0)),
       ball(.3,lens,(0,-.72,.56),(1,.42,1)),cyl(.1,.1,steel,(.6,0,1.11),bevel=.025),cyl(.15,.12,steel,(-.58,0,1.11),bevel=.025),cyl(.05,.07,red,(.38,-.1,1.09)),cyl(.05,.03,red,(.66,-.32,.9),(P/2,0,0))]
    e=group(a,(0,.1,0),(0,0,-.42)); return [e],(0,-.05,.6),2.7
def catering():
    a=[lathe([(0,.05),(.8,.05),(1.02,.12),(1.05,.15),(1.02,.165),(.8,.1),(0,.1)],white,smooth=3),lathe([(1.0,.158),(1.03,.166),(1.045,.158)],brass),
       lathe([(.86,.14),(.86,.2),(.84,.2),(.83,.4),(.72,.7),(.48,.93),(.2,1.02),(0,1.03)],chrome,smooth=6),torus(.855,.025,brass,(0,0,.17)),cyl(.06,.1,brass,(0,0,1.06)),ball(.1,brass,(0,0,1.17))]
    f=[tube([(0,0,0),(0,0,.7)],.028,brass,smooth=1),box(.17,.03,.2,brass,(0,0,.78),bevel=.014)]+[tube([((i-1)*.06,0,.85),((i-1)*.06,0,1.08)],.014,brass,smooth=1) for i in range(3)]
    e=group(f,(-1.12,-.62,.03),(P/2,0,P-.1))
    k=[tube([(0,0,0),(0,0,.62)],.028,brass,smooth=1),box(.11,.022,.52,brass,(.01,0,.88),bevel=.01)]
    e2=group(k,(1.12,-.62,.03),(P/2,0,P+.1))
    return [group(a),e,e2],(0,-.05,.5),3.0
def dj():
    a=[tube([(math.cos(t)*.78,0,math.sin(t)*.86+.1) for t in [P*i/40 for i in range(41)]],.075,teal,smooth=0),tube([(math.cos(t)*.72,0,math.sin(t)*.8+.1) for t in [P*(.2+.6*i/30) for i in range(31)]],.085,black,smooth=0)]
    for s in(-1,1):
        a+=[tube([(s*.78,0,.1),(s*.84,0,-.05),(s*.84,0,-.3)],.045,brass),cyl(.36,.2,teal,(s*.86,0,-.3),(0,P/2,0),.07),cyl(.33,.2,black,(s*.7,0,-.3),(0,P/2,0),.09),cyl(.2,.04,brass,(s*.97,0,-.3),(0,P/2,0),.015)]
    e=group(a,(0,.1,.69),(-.12,0,.55)); return [e],(0,0,.82),2.7
def decoration():
    a=[];pos=[(-.5,0,1.35,red,.46),(.42,.1,1.5,must,.48),(-.02,-.3,1.95,teal,.44),(.02,-.35,1.12,pink,.36)]
    for x,y,z,m,r in pos:
        a.append(lathe([(0,-1.18*r),(.12*r,-1.1*r),(.5*r,-.85*r),(.92*r,-.3*r),(1.0*r,.2*r),(.8*r,.68*r),(.42*r,.93*r),(0,1.0*r)],m,smooth=6,loc=(x,y,z)));a.append(lathe([(.02,0),(.05,-.05),(.0,-.05)],m,loc=(x,y,z-1.16*r)))
        a.append(tube([(x,y,z-1.18*r),(x*.6,y*.6,z*.5),(0,0,.3)],.007,dark))
    a+=[box(.42,.42,.36,white,(0,0,.18),(0,0,.4),.03),box(.44,.09,.37,must,(0,0,.18),(0,0,.4),.01),box(.09,.44,.37,must,(0,0,.18),(0,0,.4),.01)]
    a+=[torus(.1,.025,must,(-.09,0,.44),(P/2,.5,.3)),torus(.1,.025,must,(.09,0,.44),(P/2,-.5,.3))]
    return a,(0,0,1.16),3.05
def planning():
    a=[lathe([(0,.22),(.72,.22),(.8,.25),(.8,.27),(0,.28)],white),lathe([(.3,0),(.26,.04),(.08,.1),(.08,.18),(.14,.22),(0,.22)],white),cyl(.62,.42,pink,(0,0,.49),bevel=.06),cyl(.42,.36,cream,(0,0,.87),bevel=.05)]
    for i in range(14):
        t=2*P*i/14;l=.1+.09*((i*5)%3); a.append(tube([(.6*math.cos(t),.6*math.sin(t),.69),(.628*math.cos(t),.628*math.sin(t),.64),(.63*math.cos(t),.63*math.sin(t),.62-l)],.045,white,taper=lambda k:.9+.3*k))
    a.append(cyl(.615,.05,white,(0,0,.7),bevel=.02))
    for i in range(9): t=2*P*i/9; a.append(ball(.055,red,(.32*math.cos(t),.32*math.sin(t),1.08)))
    for i,(x,y) in enumerate([(-.13,0),(.13,.03),(0,-.12)]): a+=[cyl(.025,.34,[teal,must,blue][i],(x,y,1.2),bevel=.005),lathe([(0,0),(.03,.03),(.024,.08),(0,.15)],warm,smooth=4,loc=(x,y,1.4))]
    return a,(0,0,.76),2.6
def other():
    a=[box(1.6,.78,.6,must,(0,0,.33),bevel=.06),box(1.64,.82,.12,black,(0,0,.66),bevel=.04),box(1.56,.74,.22,must,(0,0,.8),bevel=.07),tube([(-.42,0,.9),(-.4,0,1.14),(-.3,0,1.2),(.3,0,1.2),(.4,0,1.14),(.42,0,.9)],.055,black),box(.2,.06,.26,steel,(-.45,-.42,.64),bevel=.02),box(.2,.06,.26,steel,(.45,-.42,.64),bevel=.02),box(.5,.03,.22,white,(0,-.4,.34),bevel=.015)]
    e=group(a,(0,.15,0),(0,0,-.38))
    h=[tube([(0,0,0),(0,0,1.0)],.045,wood,smooth=1,taper=lambda t:1.25-.3*t),box(.44,.14,.15,steel,(.02,0,1.05),bevel=.035)]
    e2=group(h,(-.62,-1.0,.09),(P/2,0,1.75)); return [e,e2],(0,-.05,.55),3.0
def hair():
    # dryer: a barrel lying along x, standing on its handle
    a=[lathe([(0,-.62),(.3,-.6),(.42,-.5),(.46,-.25),(.45,.1),(.36,.42),(.31,.5),(.31,.56),(.27,.56),(.27,.45),(0,.4)],red,smooth=5,rot=(0,P/2,0),loc=(0,0,1.42)),
       cyl(.33,.09,brass,(.52,0,1.42),(0,P/2,0)),lathe([(.3,0),(.34,.02),(.3,.3),(.24,.42),(.21,.42),(.26,.28),(.26,0)],black,rot=(0,P/2,0),loc=(.55,0,1.42)),
       cyl(.33,.06,black,(-.6,0,1.42),(0,P/2,0),.02)]+[torus(.1+.075*i,.012,steel,(-.635,0,1.42),(0,P/2,0)) for i in range(3)]
    a+=[tube([(-.12,0,1.1),(-.14,0,.8),(-.2,0,.42),(-.25,0,.16)],.17,red,taper=lambda t:1-.12*t),cyl(.15,.1,black,(-.262,0,.1),(0,.2,0)),box(.1,.08,.24,white,(-.13,-.165,.86),(0,.1,0),.03)]
    e=group(a,(-.12,.15,0),(0,0,.42))
    c=[box(1.15,.12,.09,must,(0,0,0),bevel=.03)]+[box(.03,.34,.05,must,(-.52+i*.065,-.2,0),bevel=.01) for i in range(17)]
    return [e,group(c,(.55,-.55,.06),(0,0,.28))],(.12,0,.86),3.0
def garden():
    a=[lathe([(0,.02),(.52,.02),(.56,.05),(.5,.86),(.47,.9),(.43,.9),(.45,.84),(.5,.1),(0,.1)],teal),torus(.475,.03,brass,(0,0,.9)),torus(.55,.028,brass,(0,0,.08)),
       tube([(.44,0,.26),(.78,0,.5),(1.12,0,1.12)],.07,teal,smooth=8,taper=lambda t:1.25-.45*t),lathe([(.05,0),(.09,.05),(.19,.2),(.19,.23),(0,.25)],brass,loc=(1.1,0,1.08),rot=(0,.62,0)),
       tube([(-.46,0,.78),(-.86,0,.86),(-.96,0,.55),(-.52,0,.2)],.05,must,smooth=10),tube([(-.36,0,.88),(-.26,0,1.28),(.26,0,1.28),(.36,0,.88)],.045,must,smooth=10)]
    e=group(a,(-.28,.2,0),(0,0,.3))
    pot=mat('clay','#C9683C',.6); soil=mat('soil','#4A2F20',.9)
    b=[lathe([(0,0),(.2,0),(.27,.34),(.31,.34),(.31,.44),(.26,.44),(.25,.38),(0,.38)],pot),lathe([(0,.385),(.25,.385)],soil),tube([(0,0,.38),(.02,0,.6),(0,0,.8)],.022,green)]
    for s,z,k in((1,.72,1),(-1,.8,1.1),(1,.92,.75),(-1,.97,.6)):
        l=ball(.17*k,green,(s*.15*k,-.02,z),(1.25,.65,.22)); l.rotation_euler=(.35,-s*.6,0); b.append(l)
    return [e,group(b,(.86,-.62,0),scale=1.12)],(.06,0,.68),3.05
def car():
    win=mat('win','#1B2733',.3); tyre=mat('tyre','#1F2023',.75); lampw=mat('lampw','#FFF3D2',.2,emit=1.6)
    side=[(-1.05,.3),(-1.08,.62),(-.98,.72),(-.72,.76),(-.5,1.14),(-.38,1.2),(.24,1.2),(.36,1.14),(.62,.78),(.98,.7),(1.07,.58),(1.06,.3)]
    def slab(pts,w,m,b):
        n=len(pts); o=obj('s',[(x,-w,z) for x,z in pts]+[(x,w,z) for x,z in pts],[tuple(range(n)),tuple(range(2*n-1,n-1,-1))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]); return fin(o,m,bevel=b)
    a=[slab(side,.5,must,.09),box(2.16,1.02,.16,dark,(0,0,.3),bevel=.05)]
    for s in(-1,1):
        a+=[slab([(-.56,.8),(-.41,1.08),(-.1,1.08),(-.1,.8)],.012,win,.0),slab([(.0,.8),(.0,1.08),(.24,1.08),(.44,.8)],.012,win,.0)]
        for o in a[-2:]: o.location=(0,s*.502,0)
        a+=[box(.11,.03,.03,steel,(.12,s*.51,.68),bevel=.01)]
        for x in(-.64,.64): a+=[cyl(.27,.2,tyre,(x,s*.46,.27),(P/2,0,0),.05),cyl(.16,.03,chrome,(x,s*.565,.27),(P/2,0,0),.012),cyl(.05,.04,dark,(x,s*.58,.27),(P/2,0,0),.01),torus(.29,.03,dark,(x,s*.5,.27),(P/2,0,0))]
        a+=[ball(.1,lampw,(1.045,s*.33,.58),(.4,1,.8)),box(.04,.2,.09,red,(-1.07,s*.33,.6),bevel=.015)]
    ws=box(.02,.78,.36,win,(.5,0,.965),(0,-.63,0),.01); a+=[ws,box(.02,.78,.36,win,(-.62,0,.96),(0,.53,0),.01),box(.03,.46,.12,black,(1.075,0,.44),bevel=.01),box(.05,1.0,.08,steel,(1.08,0,.3),bevel=.02)]
    return [group(a,(0,0,0),(0,0,-.62),1.12)],(0,-.02,.62),3.35
def computer():
    scr=mat('scr','#16324A',.25,emit=.25); a=[box(1.9,1.25,.09,steel,(0,0,.06),bevel=.035),box(1.62,.55,.012,dark,(0,.17,.108),bevel=.005),box(.55,.34,.01,mat('pad','#8F959D',.35),(0,-.38,.107),bevel=.004)]
    for r in range(4): a+=[box(.12,.1,.02,black,(-.73+i*.146,.36-r*.125,.118),bevel=.008) for i in range(11)]
    u=[box(1.9,.07,1.22,steel,(0,0,.61),bevel=.035),box(1.74,.012,1.05,scr,(0,-.036,.62),bevel=.004)]
    def flat(w,h,c,x,z,e=.5): u.append(box(w,.012,h,mat('f'+c,c,.4,emit=e),(x,-.046,z),bevel=.004))
    flat(1.5,.12,'#F4F2EE',0,1.0); flat(.62,.5,'#E9A51B',-.44,.62); flat(.76,.12,'#F4F2EE',.37,.81); flat(.76,.12,'#0E8A78',.37,.62); flat(.5,.12,'#E2452F',.24,.43)
    l=group(u,(0,.6,.1),(-.3,0,0)); e=group(a+[l],(-.1,.1,0),(0,0,.36))
    m=[ball(.2,must,(0,0,.03),(.78,1.25,.7)),box(.03,.12,.05,black,(0,-.12,.165),(.25,0,0),.014)]
    return [e,group(m,(1.08,-.72,.04),(0,0,.2),1.05)],(.06,0,.68),2.95
def teaching():
    pg=mat('pg','#F3EBDB',.8); a=[]
    def book(w,d,h,m,x,z,r):
        b=[box(w,d,.045,m,(0,0,.022),bevel=.015),box(w,d,.045,m,(0,0,h-.022),bevel=.015),box(.05,d,h,m,(-w/2+.02,0,h/2),bevel=.02),box(w-.09,d-.08,h-.08,pg,(0,0,h/2),bevel=.01)]; return group(b,(x,0,z),(0,0,r))
    a+=[book(1.55,1.1,.27,teal,0,0,.32),book(1.4,1.0,.23,red,.03,.27,.12),book(1.3,.94,.21,must,-.02,.5,.44)]
    z=.71; c=[lathe([(0,0),(.42,0),(.45,.03),(.41,.27),(0,.3)],black),box(1.16,1.16,.05,black,(0,0,.32),(0,0,P/4),.018),cyl(.05,.04,must,(0,0,.36)),tube([(0,0,.37),(.4,-.3,.36),(.62,-.46,.33),(.64,-.48,.1)],.018,must,smooth=6),cyl(.045,.07,brass,(.64,-.48,.08)),lathe([(0,0),(.07,0),(.045,.2),(0,.21)],must,loc=(.64,-.48,-.14))]
    a.append(group(c,(0,-.02,z),(.1,.06,.1)))
    return a,(0,0,.62),2.75
def stage():
    grille=mat('grille','#C9CDD3',.32,1); a=[lathe([(0,0),(.62,0),(.66,.04),(.64,.1),(.2,.15),(.09,.2),(0,.2)],black,smooth=4),torus(.63,.02,must,(0,0,.07)),cyl(.045,.95,steel,(0,0,.62)),ball(.085,black,(0,0,1.1))]
    m=[lathe([(0,-.95),(.13,-.95),(.15,-.9),(.2,.1),(.23,.3),(0,.32)],red,smooth=3),torus(.235,.035,must,(0,0,.32)),ball(.34,grille,(0,0,.6),(1,1,1.02)),torus(.343,.026,steel,(0,0,.6)),box(.07,.05,.17,black,(0,-.185,-.12),bevel=.02)]
    for i in range(1,6):
        z=.34*math.cos(i*P/6); r=.34*math.sin(i*P/6)
        if abs(z)>.02: m.append(torus(r,.008,dark,(0,0,.6+z*1.02)))
    for i in range(6): m.append(torus(.341,.007,dark,(0,0,.6),(P/2,0,i*P/6)))
    a.append(group(m,(0,-.12,1.2),(.5,.62,0)))
    return [group(a,(-.1,0,0))],(.08,-.1,.88),2.85
def video():
    def stripes(w,h,z,n=5):
        out=[]
        for i in range(n):
            x=-w/2+(i+.32)*w/n; d=w/n*.5; k=h*.55; v=[(x,z-h/2),(x+d,z-h/2),(x+d+k,z+h/2),(x+k,z+h/2)]; v=[(max(-w/2+.02,min(w/2-.02,q)),zz) for q,zz in v]
            out.append(fin(obj('s',[(q,-.066,zz) for q,zz in v]+[(q,-.05,zz) for q,zz in v],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)]),white,False))
        return out
    b=[box(1.75,.12,1.1,black,(0,0,.55),bevel=.05),box(1.75,.12,.24,black,(0,0,1.23),bevel=.03)]+stripes(1.75,.24,1.23)
    b.append(fin(obj('play',[(-.2,-.085,.27),(-.2,-.085,.83),(.3,-.085,.55),(-.2,-.05,.27),(-.2,-.05,.83),(.3,-.05,.55)],[(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)]),must,False))
    t=[box(1.75,.12,.24,black,(.875,0,.12),bevel=.03)]+[group(stripes(1.75,.24,.12),(.875,0,0))]
    b+=[group(t,(-.875,0,1.36),(0,-.36,0)),cyl(.06,.15,brass,(-.8,0,1.37),(P/2,0,0))]
    e=group(b,(-.12,.15,.02),(-.12,0,-.3))
    r=[cyl(.42,.05,teal,(0,-.13,0),(P/2,0,0)),cyl(.42,.05,teal,(0,.13,0),(P/2,0,0)),cyl(.35,.22,dark,(0,0,0),(P/2,0,0)),cyl(.07,.36,brass,(0,0,0),(P/2,0,0))]+[cyl(.09,.012,dark,(.23*math.cos(i*2*P/5+.3),-.158,.23*math.sin(i*2*P/5+.3)),(P/2,0,0),.003) for i in range(5)]
    return [e,group(r,(.72,-.62,.42),(-.1,0,-.2))],(.05,-.1,.88),2.9
def webdesign():
    pg=mat('pg2','#F7F5F1',.4,emit=.25)
    def flat(w,h,c,x,z,y=-.075,e=.2): return box(w,.016,h,mat('w'+c,c,.45,emit=e),(x,y,z),bevel=.006)
    a=[box(2.1,.1,1.36,black,(0,0,1.18),bevel=.05),box(1.96,.02,1.22,pg,(0,-.055,1.18),bevel=.005),box(.3,.08,.5,steel,(0,.08,.3),bevel=.03),lathe([(0,0),(.5,0),(.53,.03),(.5,.06),(0,.075)],steel)]
    a+=[flat(1.96,.15,'#0E7467',0,1.715),flat(.86,.6,'#E9A51B',-.46,1.25),flat(.72,.09,'#33363B',.47,1.5),flat(.72,.06,'#B9BEC5',.47,1.34),flat(.72,.06,'#B9BEC5',.47,1.22),flat(.36,.14,'#E2452F',.29,1.03)]+[flat(.54,.24,c,x,.76) for x,c in((-.62,'#2F6BE0'),(0,'#F0899C'),(.62,'#3E8E4B'))]
    v=[(0,0),(0,-.62),(.14,-.49),(.24,-.72),(.35,-.67),(.25,-.45),(.44,-.45)]; n=len(v)
    c=obj('cur',[(x,-.05,z) for x,z in v]+[(x,.05,z) for x,z in v],[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)]); fin(c,black,False,bevel=.02); c.location=(.62,-.36,1.0); c.scale=(1.15,)*3
    return [group(a+[c],(0,.1,0),(0,0,.24))],(0,0,.95),2.95
def graphic():
    a=[lathe([(0,.03),(.36,.03),(.4,.06),(.42,.82),(.39,.84),(.36,.82),(.34,.12),(0,.12)],teal)]
    def pencil(m,loc,rot,h=1.25): return group([cyl(.075,h,m,(0,0,h/2),seg=6,bevel=.006),lathe([(.075,0),(.018,.17),(0,.17)],mat('pw','#E5C08E',.6),loc=(0,0,h),seg=6),lathe([(.024,0),(0,.06)],m,loc=(0,0,h+.13))],loc,rot)
    a+=[pencil(must,(-.1,.05,.14),(.05,-.2,0)),pencil(red,(.12,.08,.14),(-.08,.18,.3),1.15),pencil(blue,(.02,-.12,.14),(.12,.04,.1),1.35)]
    b=[cyl(.045,1.1,mat('bw','#8A5A34',.5),(0,0,.55)),cyl(.06,.2,steel,(0,0,1.15)),lathe([(0,0),(.06,0),(.09,.12),(.05,.27),(0,.34)],pink,loc=(0,0,1.24),smooth=4)]
    a.append(group(b,(.16,-.1,.14),(.14,.3,0))); cup=group(a,(-.42,.3,0))
    f=[]
    for i,c in enumerate(('#2F6BE0','#0E8A78','#3E8E4B','#E9A51B','#E2722F','#E2452F')):
        k=group([box(.34,1.15,.03,white,(0,.5,0),bevel=.012),box(.3,.78,.01,mat('sw'+c,c,.45),(0,.64,.018),bevel=.004)],(0,0,.03+i*.034),(0,0,.95-i*.36)); f.append(k)
    f.append(cyl(.05,.05,brass,(0,.02,.25)))
    return [cup,group(f,(.42,-.98,0),(0,0,-.12))],(.1,-.15,.72),3.15
def marketing():
    h=[lathe([(0,0),(.2,0),(.24,.04),(.27,.42),(.3,.5),(.72,1.3),(.78,1.33),(.76,1.38),(.7,1.36),(.27,.55),(0,.52)],red,smooth=0),torus(.755,.035,must,(0,0,1.35)),lathe([(.262,.3),(.285,.3),(.3,.46),(.275,.46)],white),cyl(.2,.14,black,(0,0,-.04),bevel=.04),lathe([(0,.58),(.16,.58),(.13,.75),(0,.8)],must,smooth=3)]
    g=group(h,(0,0,0),(0,P/2-.28,0)); hd=[box(.17,.2,.56,black,(.25,0,-.42),(0,.16,0),.06),box(.09,.1,.14,must,(.36,0,-.27),(0,.1,0),.03)]
    m=group([g]+hd,(-.5,.3,1.0),(0,0,-.5))
    b=[box(.74,.16,.48,teal,(0,0,0),bevel=.075),fin(obj('tail',[(-.2,-.06,-.2),(.02,-.06,-.2),(-.22,-.06,-.42),(-.2,.06,-.2),(.02,.06,-.2),(-.22,.06,-.42)],[(0,2,1),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)]),teal,False)]+[ball(.055,white,(x,-.085,0),(1,.5,1)) for x in(-.18,0,.18)]
    return [m,group(b,(.72,-1.0,.44),(0,0,.12),.9)],(.12,-.1,.9),3.05
def repair():
    scr=mat('ps','#16324A',.2,emit=.3); gl=mat('gl','#F4F2EE',.4,emit=.4)
    p=[box(.98,.12,1.86,steel,(0,0,.93),bevel=.1),box(.9,.02,1.77,black,(0,-.055,.93),bevel=.07),box(.84,.012,1.66,scr,(0,-.066,.93),bevel=.05),box(.24,.016,.05,black,(0,-.074,1.68),bevel=.02)]
    gear=[cyl(.235,.03,must,(0,0,0),(P/2,0,0),.008),cyl(.1,.04,scr,(0,-.004,0),(P/2,0,0),.004)]+[box(.11,.03,.12,must,(.26*math.sin(i*P/4),0,.26*math.cos(i*P/4)),(0,i*P/4,0),.012) for i in range(8)]
    p+=[group(gear,(0,-.085,1.05)),box(.5,.014,.07,gl,(0,-.075,.52),bevel=.006),box(.32,.014,.07,mat('gr','#0E8A78',.4,emit=.4),(-.09,-.077,.52),bevel=.006)]
    ph=group(p,(-.22,.3,.02),(-.2,0,.22))
    d=[lathe([(0,0),(.1,0),(.13,.04),(.12,.2),(.14,.5),(.1,.62),(.06,.64),(0,.64)],red,smooth=4),torus(.128,.016,black,(0,0,.14)),torus(.136,.016,black,(0,0,.44)),cyl(.03,.62,chrome,(0,0,.94)),box(.075,.022,.12,chrome,(0,0,1.28),bevel=.006)]
    sd=group(d,(1.02,-.42,.14),(P/2-.02,0,-1.2)); sc=[group([cyl(.06,.035,steel,(0,0,.1)),box(.09,.018,.012,dark,(0,0,.119),bevel=.002),cyl(.025,.09,steel,(0,0,.045))],l) for l in((-.72,-.6,0),(-.86,-.85,0))]
    return [ph,sd]+sc,(.05,-.1,.86),2.95
def network():
    led=mat('led','#3EE08A',.4,emit=4)
    r=[box(1.5,.8,.26,white,(0,0,.19),bevel=.08),box(1.3,.012,.05,dark,(0,-.4,.19),bevel=.005)]+[ball(.026,led,(x,-.41,.19)) for x in(-.5,-.38,-.26)]+[cyl(.05,.05,dark,(x,y,.03)) for x in(-.6,.6) for y in(-.28,.28)]
    for x,t in((-.56,-.16),(0,0),(.56,.16)): r+=[group([cyl(.07,.14,dark,(0,0,.05)),lathe([(0,.08),(.052,.08),(.045,1.05),(.03,1.1),(0,1.11)],black)],(x,.34,.3),(0,t,0))]
    ro=group(r,(-.28,.3,0),(0,0,.2))
    c=[lathe([(0,0),(.3,0),(.32,.03),(.3,.08),(.08,.12),(0,.12)],steel),cyl(.05,.5,steel,(0,0,.33)),ball(.085,steel,(0,0,.6))]
    b=[lathe([(0,0),(.2,0),(.23,.04),(.235,.72),(.215,.75),(.2,.72),(0,.7)],white),cyl(.17,.03,black,(0,0,.72),bevel=.005),ball(.1,lens,(0,0,.72),(1,1,.6)),torus(.125,.013,red,(0,0,.738)),lathe([(.245,.1),(.27,.1),(.27,.86),(.245,.86)],steel)]
    c.append(group(b,(0,.28,.78),(P/2+.12,0,0)))
    return [ro,group(c,(.78,-.5,0),(0,0,-.42))],(.06,0,.7),2.9
def film():
    b=[box(1.15,.5,.72,black,(0,0,0),bevel=.08),box(.9,.012,.34,mat('fl','#6A4528',.7),(0,-.25,-.03),bevel=.006),cyl(.07,.05,must,(.4,-.26,.22),(P/2,0,0)),box(.3,.3,.3,dark,(.68,.0,.06),bevel=.05)]
    for x,r,m in((-.36,.4,teal),(.36,.33,red)):
        z=.36+r; b+=[cyl(r,.07,m,(x,-.11,z),(P/2,0,0)),cyl(r,.07,m,(x,.11,z),(P/2,0,0)),cyl(r*.8,.2,dark,(x,0,z),(P/2,0,0)),cyl(.06,.32,brass,(x,0,z),(P/2,0,0))]+[cyl(r*.21,.012,dark,(x+r*.56*math.cos(i*2*P/5+.3),-.15,z+r*.56*math.sin(i*2*P/5+.3)),(P/2,0,0),.003) for i in range(5)]
    l=[cyl(.2,.2,dark,(0,0,.1)),cyl(.25,.26,black,(0,0,.3)),torus(.245,.02,must,(0,0,.4)),lathe([(.2,.42),(.34,.62),(.36,.62),(.36,.65),(.33,.65),(.19,.44)],black),ball(.2,lens,(0,0,.42),(1,1,.35))]
    b.append(group(l,(-.55,0,.02),(0,-P/2,0)))
    t=[cyl(.13,.12,dark,(0,0,.9))]+[tube([(.05*math.cos(q),.05*math.sin(q),.9),(.5*math.cos(q),.5*math.sin(q),.03)],.04,steel,smooth=0) for q in(P/2,P/2+2.09,P/2+4.19)]
    return [group(t+[group(b,(0,0,1.3))],(.08,0,0),(0,0,.42),.9)],(0,0,1.1),3.0
def studio():
    def sp(x,rz):
        a=[box(.74,.6,1.24,mat('sb','#2A2C31',.5),(0,0,.64),bevel=.06)]
        for z,r in((.42,.255),(.95,.14)): a+=[cyl(r+.045,.04,steel,(0,-.3,z),(P/2,0,0),.012),lathe([(0,.06),(r*.38,.06),(r*.45,.0),(r*.9,.07),(r,.075),(r,.0)],must if z<.6 else red,loc=(0,-.27,z),rot=(P/2,0,0)),ball(r*.4,black,(0,-.29,z),(1,.45,1))]
        return group(a,(x,.42,0),(0,0,rz))
    k=[box(1.9,.62,.14,red,(0,0,.11),bevel=.05),box(1.76,.38,.04,black,(0,-.08,.17),bevel=.01)]+[box(.118,.36,.05,white,(-.8+i*.1235,-.08,.195),bevel=.012) for i in range(14)]+[box(.07,.21,.06,black,(-.738+i*.1235,-.0,.235),bevel=.012) for i in range(13) if i%7 not in(2,6)]+[cyl(.045,.05,must,(-.75+i*.17,.2,.2)) for i in range(4)]
    return [sp(-.5,.16),sp(.5,-.16),group(k,(.05,-.55,0),(0,0,.1))],(0,-.05,.6),2.75
def advice():
    lea=mat('brief','#8A4B2A',.5,coat=.25)
    b=[box(1.7,.55,1.08,lea,(0,0,.56),bevel=.12),box(1.72,.57,.05,mat('seam','#5E3019',.6),(0,0,.66),bevel=.01),box(.3,.05,.24,brass,(0,-.285,.66),bevel=.03),box(.12,.03,.09,dark,(0,-.315,.63),bevel=.01),tube([(-.34,0,1.08),(-.34,0,1.27),(-.24,0,1.36),(.24,0,1.36),(.34,0,1.27),(.34,0,1.08)],.055,mat('seam2','#5E3019',.6))]
    c=[box(.2,.2,h,m,(.56+i*.29,-.78,h/2),bevel=.035) for i,(h,m) in enumerate(((.3,must),(.5,teal),(.74,red)))]
    return [group(b,(-.25,.25,0),(0,0,.22))]+c,(.06,0,.62),2.95
def accounts():
    led=mat('lcd','#BFE3C6',.35,emit=.25)
    k=[box(1.05,1.5,.16,black,(0,0,.08),bevel=.07),box(.85,.3,.03,led,(0,.5,.165),bevel=.012)]
    for r in range(4):
        for c in range(4): k.append(box(.17,.17,.07,must if c==3 and r<3 else red if c==3 else white,(-.33+c*.22,.18-r*.23,.18),bevel=.03))
    ca=group(k,(-.38,.1,.42),(.95,0,.22))
    def pile(x,y,n): return [cyl(.25,.075,brass,(x+.012*(i%3-1),y+.01*(i%2),.04+i*.08),(0,0,0),.018) for i in range(n)]+[torus(.17,.012,must,(x,y,.04+(n-1)*.08+.038))]
    d=[box(1.1,1.4,.02,white,(.2,-.1,.012),(0,0,-.2),.004)]
    return [ca]+pile(.72,-.05,7)+pile(.98,-.55,4)+pile(.42,-.72,2),(.1,0,.62),2.7
def drum():
    hide=mat('hide','#EADBBE',.6); dwood=mat('dw','#8A4B2A',.5,coat=.25)
    def one(h,r,loc,rz=0,s=1):
        d=[lathe([(0,0),(r*.52,0),(r*.56,.04),(r*.78,h*.45),(r,h*.88),(r,h),(0,h)],dwood,smooth=6),lathe([(0,h+.012),(r*.97,h+.012),(r*1.03,h-.02),(r*1.03,h-.13),(r*1.0,h-.14)],hide),torus(r*1.03,.022,red,(0,0,h-.14)),torus(r*.56,.03,red,(0,0,.1))]
        n=14
        for i in range(n):
            a,b=2*P*i/n,2*P*(i+.5)/n; top,bot=r*1.03,r*.57
            d+=[tube([(top*math.cos(a),top*math.sin(a),h-.15),((r*.83)*math.cos((a+b)/2),(r*.83)*math.sin((a+b)/2),h*.5),(bot*math.cos(b),bot*math.sin(b),.12)],.014,cream),tube([(top*math.cos(a),top*math.sin(a),h-.15),((r*.83)*math.cos((3*a-b)/2),(r*.83)*math.sin((3*a-b)/2),h*.5),(bot*math.cos(2*a-b),bot*math.sin(2*a-b),.12)],.014,cream)]
        return group(d,loc,(0,0,rz),s)
    st=[group([tube([(0,0,0),(1.15,0,0)],.04,must,smooth=1),ball(.065,must,(1.15,0,0))],l,r) for l,r in(((-.75,-.28,1.45),(0,.1,.35)),((-.62,.3,1.45),(0,.12,-.28)))]
    return [one(1.35,.62,(-.22,.15,0)),one(.85,.42,(.82,-.45,0),.3)]+st,(.1,0,.78),2.9
def carpentry():
    w2=mat('w2','#C98B4B',.5,coat=.2)
    c=[box(.98,.9,.09,w2,(0,0,.82),bevel=.03)]+[box(.1,.1,.8,wood,(x,y,.4),bevel=.02) for x in(-.4,.4) for y in(-.36,.36)]+[box(.1,.1,.95,wood,(x,.38,1.3),bevel=.02) for x in(-.4,.4)]
    c+=[box(.9,.06,.17,w2,(0,.38,z),bevel=.025) for z in(1.08,1.36,1.66)]+[box(.72,.05,.06,wood,(0,y,.36),bevel=.015) for y in(-.36,.36)]
    ch=group(c,(-.35,.25,0),(0,0,.45))
    n=16; pts=[(0,0)]+[(0,.34),(1.25,.16)]
    bl=[(0,.36),(1.3,.2)]+[(1.3-1.3*i/n,(0 if i%2 else .055)) for i in range(n+1)]
    k=len(bl); b=fin(obj('blade',[(x,-.012,z) for x,z in bl]+[(x,.012,z) for x,z in bl],[tuple(range(k)),tuple(reversed(range(k,2*k)))]+[(i,i+k,(i+1)%k+k,(i+1)%k) for i in range(k)]),steel,False)
    h=[box(.34,.1,.46,red,(-.13,0,.2),(0,.15,0),.07),box(.13,.12,.2,black,(-.14,0,.2),(0,.15,0),.05)]
    return [ch,group([b]+h,(.05,-.95,.08),(P/2-.25,0,.18),1.0)],(.16,0,.86),3.15
def tailoring():
    cl=mat('cloth','#0E7467',.8)
    b=[box(1.7,.62,.16,black,(0,0,.1),bevel=.05),box(.34,.42,.86,black,(.62,0,.6),bevel=.1),box(1.42,.36,.32,black,(.08,0,1.08),bevel=.13),box(.3,.34,.5,black,(-.55,0,.95),bevel=.09),cyl(.022,.34,chrome,(-.55,0,.55)),box(.14,.1,.03,chrome,(-.55,0,.25),bevel=.01),box(.34,.38,.015,chrome,(-.55,0,.19),bevel=.004),
       cyl(.23,.08,must,(.84,0,1.02),(0,P/2,0),.03),cyl(.07,.1,chrome,(.88,0,1.02),(0,P/2,0),.02),cyl(.015,.34,chrome,(.3,0,1.4)),torus(.09,.02,brass,(-.55,-.19,1.02),(P/2,0,0)),box(.66,.012,.07,brass,(.1,-.185,1.08),bevel=.004)]
    def spool(m,loc,r=(0,0,0)): return group([cyl(.13,.03,cream,(0,0,.015)),cyl(.1,.24,m,(0,0,.15),bevel=.03),cyl(.13,.03,cream,(0,0,.285))],loc,r)
    c=[tube([(-1.1,-.05,.26),(-.75,-.05,.24),(-.45,-.05,.215),(-.1,-.05,.2)],.02,cl)]
    n=18; v=[];f=[]
    for i in range(n+1):
        x=-1.18+1.15*i/n; z=.21+.0 if x>-.85 else .21-(-.85-x)*.5
        for y in(-.46,.2): v.append((x,y,z+.018*math.sin(i*1.6)*(1 if x<-.7 else .15)))
    for i in range(n): f.append((2*i,2*i+2,2*i+3,2*i+1))
    o=obj('cl',v,f); s=o.modifiers.new('s','SOLIDIFY'); s.thickness=.03; c=[fin(o,cl)]
    return [group(b+c+[spool(red,(.3,0,1.24))],(-.02,.2,0),(0,0,-.3)),spool(must,(.5,-.78,0)),spool(blue,(.86,-.6,0)),spool(red,(.72,-1.05,.13),(P/2,0,.6))],(.0,-.1,.72),2.95
def building():
    br=mat('brick','#C4552F',.75); mo=mat('mortar','#D8D2C6',.9)
    w=[]
    for r in range(4):
        n=3 if r<3 else 2; off=.0 if r%2==0 else .28
        for i in range(n):
            x=-.62+i*.58+off
            if r==3: x=-.62+i*.58+.28
            w.append(box(.54,.34,.24,br,(x,0,.13+r*.28),bevel=.03))
        w.append(box(1.62 if r<3 else 1.0,.28,.05,mo,(-.02+off*.9,0,.27+r*.28),bevel=.01)) if r<3 else None
    e=group(w,(-.15,.28,0),(0,0,.28))
    k=7; pts=[(0,-.2),(.05,-.26),(.7,0),(.05,.26),(0,.2)]; m=len(pts)
    t=[fin(obj('tr',[(x,y,0) for x,y in pts]+[(x,y,.025) for x,y in pts],[tuple(reversed(range(m))),tuple(range(m,2*m))]+[(i,(i+1)%m,(i+1)%m+m,i+m) for i in range(m)]),steel,False),tube([(.08,0,.03),(-.05,0,.16),(-.2,0,.16)],.028,steel),cyl(.065,.48,must,(-.44,0,.16),(0,P/2,0),.03)]
    hel=[lathe([(0,.5),(.2,.47),(.37,.33),(.43,.1),(.43,0),(.4,0),(.4,.1),(.34,.3),(0,.45)],must,smooth=8),lathe([(.42,.02),(.54,.0),(.55,.03),(.43,.07)],must),tube([(0,-.41,.17),(0,-.34,.34),(0,-.18,.48),(0,0,.515),(0,.18,.48),(0,.34,.34),(0,.41,.17)],.035,must)]
    return [e,group(t,(.62,-.95,.06),(0,0,.55),1.15),group(hel,(.02,.3,1.1),(.0,.06,.5),.92)],(.08,0,.75),2.85
def vet():
    w=mat('cow','#F4F2EE',.55,coat=.2); k=mat('patch','#3A2A22',.55,coat=.2); nose=mat('nose','#F0A9A0',.5); horn=mat('horn','#D9C59A',.4)
    b=[box(1.5,.72,.8,w,(0,0,.98),bevel=.26)]
    for x in(-.5,.5):
        for y in(-.22,.22): b+=[cyl(.12,.62,w,(x,y,.38),bevel=.03),cyl(.13,.14,k,(x,y,.07),bevel=.03)]
    for x,y,z,s in((.2,-.345,1.08,(1.15,.22,.9)),(-.45,-.345,.95,(.8,.2,.95)),(.05,-.05,1.36,(1.3,1,.25)),(-.3,.345,1.05,(1.2,.2,1))): b.append(ball(.27,k,(x,y,z),s))
    b+=[ball(.16,nose,(-.28,0,.58),(1.1,1,.6)),tube([(-.74,0,1.25),(-.92,0,1.1),(-.9,0,.62)],.028,w),ball(.07,k,(-.9,0,.58),(1,1,1.5))]
    h=[box(.5,.46,.6,w,(0,0,0),bevel=.17),box(.34,.42,.3,nose,(.14,0,-.25),bevel=.12),ball(.16,k,(.1,-.16,.17),(1.1,.8,1))]
    for s in(-1,1): h+=[ball(.045,black,(.25,s*.13,.1)),ball(.03,k,(.31,s*.08,-.22)),ball(.15,k if s<0 else w,(-.05,s*.33,.12),(.45,1.15,.6)),tube([(-.02,s*.14,.27),(-.02,s*.25,.4),(.02,s*.24,.58)],.045,horn,taper=lambda t:1.15-.75*t)]
    b+=[box(.3,.4,.45,w,(.66,0,1.2),(0,.5,0),.14),group(h,(.95,0,1.5),(0,.12,-.25)),torus(.25,.035,red,(.76,0,1.2),(0,.95,0))]
    cow=group(b,(-.1,.3,0),(0,0,-.5))
    kit=[box(.72,.34,.48,white,(0,0,.25),bevel=.08),box(.3,.02,.09,teal,(0,-.175,.25),bevel=.006),box(.09,.02,.3,teal,(0,-.175,.25),bevel=.006),tube([(-.14,0,.48),(-.13,0,.6),(.13,0,.6),(.14,0,.48)],.025,teal,smooth=4)]
    return [cow,group(kit,(-.62,-.98,0),(0,0,.25),.95)],(.02,0,.95),3.2
ALL=dict(vet=vet,drum=drum,carpentry=carpentry,tailoring=tailoring,building=building,cleaning=cleaning,electrical=electrical,painting=painting,plumbing=plumbing,photography=photography,catering=catering,dj=dj,decoration=decoration,planning=planning,hair=hair,garden=garden,car=car,computer=computer,teaching=teaching,stage=stage,video=video,webdesign=webdesign,graphic=graphic,marketing=marketing,repair=repair,network=network,film=film,studio=studio,advice=advice,accounts=accounts,other=other)
def place(name,loc,rz=0,scale=1):
    before=set(bpy.context.scene.collection.all_objects); ALL[name](); new=[o for o in bpy.context.scene.collection.all_objects if o not in before]
    return group(new,loc,(0,0,rz),scale)
if __name__=='__main__':
    import os
    size=int(sys.argv[1]);names=sys.argv[2:] or list(ALL)
    for n in names:
        reset();M();_,c,w=ALL[n]()
        g=obj('floor',[(-20,-20,0),(20,-20,0),(20,20,0),(-20,20,0)],[(0,1,2,3)]);g.is_shadow_catcher=True
        world(1.0);light((-3,-2.6,6),4.5,330,c);light((4,-2.5,3),2.5,120,c);light((0,4,4),3,170,c)
        d=Vector((.0,-1,.36)).normalized()*9; camera(Vector(c)+d,c,36/(w)*9*.98)
        render(f'out/{n}.png',size,size,int(os.environ.get('SP','40')))

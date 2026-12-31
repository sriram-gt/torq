"""Open No. 126 trial truck. Loaded by build.py with the shared chassis tools.
Blender units are metres, X to the driver's right, +Y towards the grille.
"""
cage=mat('Drawn tube','323A42',.52,.31)
blue=mat('Blue anodized lip','3279DA',.62,.21)
bronze=mat('Cadmium hardware','D7B677',.59,.35)
yellow=mat('Jack enamel','FBD225',.16,.32)
crimson=mat('Shackle enamel','DA1830',.29,.27)
olive=mat('Field green','535448',.08,.43)
cord=mat('Fibre rope','807C70',.12,.76)
slat=mat('Pressed aluminium','9EA9A8',.45,.61)

def bend(name,path,r,m,fillet=.055):
    # Replace each corner by a short tangent arc before sweeping the tube.
    pts=list(map(Vector,path))
    out=[pts[0]]
    for a,b,c in zip(pts,pts[1:],pts[2:]):
        d=min(fillet,(a-b).length*.45,(c-b).length*.45)
        u=b+(a-b).normalized()*d
        v=b+(c-b).normalized()*d
        for k in range(6):
            t=k/5
            out.append(u*(1-t)**2+2*t*(1-t)*b+v*t*t)
    line(name,[*out,pts[-1]],r,m,14)

def blue_wheel(casing,emboss):
    casing()
    # Swept, stepped mud lugs with alternating open shoulders and side-biters.
    for i in range(30):
        for s in (-1,1):
            a=(i+(.48 if s>0 else 0))*pi/15
            mid=[(-.012,-.017),(.033,-.035),(.066,-.012),(.111,-.021),
                (.111,.026),(.062,.039),(.026,.014),(-.012,.029)]
            edge=[(.122,-.018),(.161,-.042),(.197,-.037),(.208,-.009),
                (.202,.024),(.165,.013),(.121,.036)]
            for pts,z in [(mid,.52),(edge,.51)]:
                ob=profile('Directional cleat',[(s*x,y) for x,y in pts],.464,z,tread,.003,axis='z')
                ob.rotation_euler.x=-a
            box((s*.203,.451*sin(a),.451*cos(a)),(.034,.048 if i%2 else .064,.086),
                tread,.004,(-a,s*-.148,0),'Side biter')
            if i%2==0:
                box((s*.212,.41*sin(a),.41*cos(a)),(.016,.041,.042),rubber,.004,(-a,0,0))
    for r,x in [(.303,.193),(.326,.201),(.411,.206)]:
        ring((x,0,0),r,.004,rubber)
    emboss('M U D   C R A W L E R',.371,0,.071,.049)
    emboss('4 1  X  1 6   R 2 0',.371,pi,.064,.045)
    # Deep dished steelies with a spun barrel, separate bead ring and lug seats.
    lathe('Blue drop centre',[(-.177,.26),(-.177,.246),(-.165,.238),
        (.014,.238),(.049,.229),(.117,.229),(.15,.239),(.18,.239),
        (.193,.247),(.192,.263),(.169,.269),(.132,.26),(-.151,.26)],alloy,64)
    lathe('Stamped wheel disc',[(.042,.233),(.074,.226),(.073,.178),(.097,.139),
        (.109,.112),(.106,.047),(.078,.047),(.064,.108),(.053,.148),(.026,.195)],alloy,64)
    for r,x,w,m in [(.269,.182,.012,alloy),(.248,.197,.008,blue),(.214,.077,.006,blue),
                    (.227,.132,.004,alloy),(.113,.108,.005,blue),(.258,-.173,.008,hub)]:
        ring((x,0,0),r,w,m)
    for i in range(24):
        a=i*pi/12
        drum((.2,.263*sin(a),.263*cos(a)),.006,.011,zinc,'x',.001,6)
        if i%3==0:
            y,z=.173*sin(a),.173*cos(a)
            drum((.081,y,z),.032,.009,blue,'x',.002,20)
            drum((.087,y,z),.027,.007,black,'x',.001,20)
    drum((.137,0,0),.062,.136,trim,'x',.012)
    drum((.206,0,0),.056,.024,black,'x',.003,12)
    drum((.219,0,0),.036,.012,hub,'x',.004,12)
    ring((.224,0,0),.032,.003,zinc)
    for i in range(6):
        a=i*pi/3
        drum((.118,.087*sin(a),.087*cos(a)),.021,.025,black,'x',.002,16)
        drum((.139,.087*sin(a),.087*cos(a)),.014,.032,zinc,'x',.002,6)
        drum((.224,.046*sin(a),.046*cos(a)),.004,.012,steel,'x',0,6)
    bar((.164,.226,0),(.191,.219,0),.006,black)

def bonnet():
    # Rolled bonnet edges taper in both plan and elevation.
    rings=[]
    for y,w,h in [(.813,.794,1.68),(.862,.792,1.682),(2.021,.66,1.655),
                  (2.106,.648,1.643),(2.135,.636,1.621)]:
        edge=[(0,h+.018),(.078,h+.018),(.093,h+.009),(w-.103,h)]
        for i in range(1,10):
            a=i*pi/18
            edge.append((w-.103+.103*sin(a),h-.103+.103*cos(a)))
        edge.append((w,1.444))
        rings.append([(x,y,z) for x,z in edge]+[(-x,y,z) for x,z in reversed(edge[1:])])
    n=len(rings[0])
    faces=[list(range(n)),list(range(4*n,5*n))]
    for i in range(4):
        for j in range(n):
            p=i*n+j;q=i*n+(j+1)%n
            faces.append((p,p+n,q+n,q))
    mesh('Rolled bonnet',[p for row in rings for p in row],faces,paint,.005,orient=True)
    box((0,1.505,1.19),(1.207,1.19,.538),black,.044,name='Engine enclosure')
    box((0,.707,1.331),(1.773,.256,.668),paint,.046,name='Scuttle')
    box((0,.755,1.662),(1.641,.235,.032),trim,.01)
    for i in range(-13,14):
        box((i*.032,.875,1.699),(.014,.068,.005),black,.002,name='Cowl vent')
    for s in (-1,1):
        box((s*.437,.867,1.69),(.103,.147,.012),hub,.004)
        drum((s*.437,.858,1.701),.014,.127,steel,'x',.002,16)
        for dx in (-.034,.034):fastener((s*.437+dx,.896,1.698),'z',.006)
        for y in (1.064,1.945):
            x=s*(.797-.108*(y-.815))
            box((x,y,1.42),(.034,.068,.052),hub,.006)
            drum((x+s*.019,y,1.426),.015,.072,steel,'y',.002,12)
            box((x+s*.022,y,1.474),(.023,.043,.089),rubber,.008)
            bar((x+s*.033,y,1.491),(x+s*.033,y,1.539),.006,zinc)
            drum((x+s*.026,y,1.544),.012,.073,hub,'y',.002,12)
        for i in range(5):
            y=1.269+i*.056
            x=s*(.8-.108*(y-.815))
            box((x,y,1.498),(.019,.038,.083),trim,.007,(.17,0,.1*s),'Bonnet louvre')
        bar((s*.36,1.76,1.672),(s*.36,1.76,1.696),.013,hub)
        box((s*.36,1.76,1.697),(.062,.044,.019),rubber,.006)
    # Seven deep slots and a fine radiator grid between the round lamps.
    box((0,2.103,1.313),(1.297,.117,.595),paint,.053,name='Grille surround')
    for j in range(-3,4):
        x=j*.102
        box((x,2.161,1.314),(.079,.034,.462),hub,.016)
        box((x,2.178,1.314),(.065,.022,.429),black,.011)
        for k in range(-9,10):
            box((x,2.19,1.319+.019*k),(.061,.003,.004),trim,0,name='Radiator fin')
    for s in (-1,1):
        x=s*.494
        for r,y,matl in [(.153,2.151,trim),(.14,2.174,black),(.119,2.195,steel),(.104,2.214,white)]:
            drum((x,y,1.435),r,.035,matl,'y',.008,48)
        ring((x,2.23,1.435),.109,.006,zinc,'y')
        for j in range(-6,7):
            bar((x+j*.014,2.232,1.435-.097*cos(.14*j)),(x+j*.014,2.232,1.435+.097*cos(.14*j)),.0016,steel)
        drum((x,2.235,1.435),.036,.008,white,'y',.003,24)
        for a in range(3):
            fastener((x+.129*sin(2*pi*a/3),2.2,1.435+.129*cos(2*pi*a/3)),'y',.005)
        drum((x,2.175,1.204),.056,.044,black,'y',.004)
        drum((x,2.202,1.204),.045,.022,marker,'y',.006)

def tub():
    box((0,-.776,.985),(1.778,3.035,.111),paint,.019,name='Tub floor')
    box((0,-1.522,1.105),(1.22,1.44,.154),trim,.027,name='Rear tray')
    for i in range(-5,6):
        box((i*.094,-1.54,1.193),(.042,1.38,.023),hub,.008,name='Tray corrugation')
    for s in (-1,1):
        # Low-cut doors, external hinges and black diamond step.
        box((s*.857,.019,1.23),(.084,1.427,.512),paint,.023,name='Half door')
        box((s*.858,.019,1.49),(.092,1.417,.033),trim,.012)
        box((s*.867,-.095,1.006),(.123,1.671,.135),paint,.017)
        box((s*.891,.032,1.112),(.028,1.45,.041),cage,.01)
        for y in [-.56,.53]:
            bar((s*.726,y,.815),(s*1.005,y,.815),.038,cage)
            bar((s*.725,y,.658),(s*.91,y,.815),.025,trim)
        bend('Tree slider',[(s*.773,-.858,.866),(s*1.085,-.715,.866),
             (s*1.085,.712,.866),(s*.768,.856,.866)],.041,cage,.105)
        box((s*.957,0,.87),(.241,1.42,.039),hub,.009)
        for i in range(-12,13):
            box((s*.973,i*.05,.893),(.146,.017,.013),trim,.004,(0,0,.23*s))
        for z in (1.07,1.373):
            box((s*.914,.623,z),(.027,.195,.053),cage,.005)
            drum((s*.932,.669,z),.023,.114,trim,'z',.003,16)
            for y in (.564,.709):fastener((s*.933,y,z),'x',.009)
        box((s*.91,-.477,1.365),(.025,.204,.079),black,.014)
        box((s*.935,-.477,1.386),(.043,.194,.029),cage,.01)
        fastener((s*.957,-.542,1.381),'x',.011)
        # Rear wings follow the wheel cutout. The rolled lip carries a tube.
        arch=[(-1.5+.681*cos(i*pi/24),.663+.661*sin(i*pi/24)) for i in range(25)]
        outline=[(-.656,.979),(-.87,.979)]+arch[4:-4]+[(-2.104,.979),(-2.314,.979),(-2.314,1.61),(-.656,1.61)]
        profile('Rear wing',outline,s*.631,s*.895,paint,.01)
        box((s*.765,-1.494,1.458),(.282,1.599,.301),paint,.032)
        box((s*.782,-1.489,1.623),(.271,1.658,.05),cage,.017)
        lip=[(-.735,.931),(-.83,1.173),(-1.026,1.38),(-1.18,1.408),(-1.93,1.408),(-2.164,1.35),(-2.291,1.279)]
        profile('Overfender',lip+[(y,z+.048) for y,z in reversed(lip)],s*.848,s*1.113,paint,.012)
        bend('Wing rub bar',[(s*1.112,y,z) for y,z in lip],.024,cage,.11)
        # Flat front fender with swept back edge and raised turn signal.
        wing=[(.731,.97),(.764,1.11),(.966,1.346),(1.127,1.402),(1.933,1.402),(2.077,1.372),(2.215,1.285)]
        profile('Front wing',wing+[(y,z-.042) for y,z in reversed(wing)],s*.604,s*1.137,paint,.013)
        bend('Front fender tube',[(s*1.131,y,z-.032) for y,z in wing],.024,cage,.074)
        box((s*.89,1.985,1.435),(.341,.178,.124),trim,.025)
        box((s*.89,2.077,1.432),(.306,.029,.09),black,.009)
        for d,m in [(-1,white),(1,marker)]:
            box((s*(.89+d*.074),2.097,1.436),(.136,.024,.069),m,.008)
            for j in (-2,-1,0,1,2):
                box((s*(.89+d*.074+.021*j),2.111,1.436),(.004,.004,.063),hub,0)
        # Outer stanchion, light brackets and tubular grille guard.
        bend('Brush rail',[(s*.898,.741,1.53),(s*.898,1.835,1.53),
            (s*.853,2.258,1.53),(s*.673,2.305,1.53),(s*.586,2.305,1.318),(s*.41,2.34,.952)],.033,cage,.086)
        for y in (1.155,1.753):
            bar((s*.898,y,1.508),(s*.898,y,1.41),.021,trim)
            box((s*.898,y,1.408),(.089,.09,.011),hub,.004)
        LED(s*.847,2.102,1.627,4)
        # Strike plate and the side recovery ladder, a real open lattice.
        for y in (-1.073,-2.096):
            for z in (1.46,1.623):
                bar((s*.863,y,z),(s*.964,y,z+.12),.016,trim)
        for z in (1.515,1.888):box((s*.965,-1.588,z),(.057,1.368,.034),slat,.007)
        for j in range(24):
            y=-.916-j*.0585
            box((s*.962,y,1.701),(.049,.015,.374),slat,.002)
        for j in range(1,6):box((s*.962,-1.589,1.517+j*.062),(.039,1.34,.014),slat,.002)
        for y in (-1.108,-2.078):
            box((s*.996,y,1.655),(.023,.046,.315),hub,.005)
            for z in (1.547,1.748):fastener((s*1.014,y,z),'x',.014)

def cagework():
    # Detachable framed split screen, weather seal, hinges and short top visor.
    angle=rad(10)
    glassY=lambda z:.772-(z-1.968)*.176327
    box((0,.772,1.968),(1.666,.014,.569),glass,.006,(angle,0,0),'Split windscreen')
    for x in (-.845,0,.845):
        box((x,.772,1.968),(.054 if x else .021,.048,.651),paint,.008,(angle,0,0))
    for z in (1.675,2.271):
        box((0,glassY(z),z),(1.744,.061,.082),paint,.012,(angle,0,0),'Screen rail')
        box((0,glassY(z)-.029,z),(1.677,.012,.105),rubber,.006,(angle,0,0))
    for s in (-1,1):
        x=s*.914
        for z in (1.718,2.245):fastener((s*.847,glassY(z)+.026,z),'y',.01)
        box((s*.826,.839,1.633),(.095,.071,.157),hub,.012)
        drum((s*.82,.883,1.66),.032,.177,trim,'x')
        fastener((s*.911,.883,1.66),'x',.019)
        # Continuous roof rails leave the entire canopy open.
        bend('A pillar and top hoop',[(x,.737,1.388),(x,.821,1.654),(x,.693,2.358),
            (x,-.683,2.358),(x,-.741,1.315)],.041,cage,.136)
        bend('Rear diagonal stay',[(x,-.534,2.349),(x,-.835,2.349),
            (s*.815,-1.986,1.645)],.039,cage,.152)
        box((s*.826,-1.961,1.65),(.135,.183,.03),trim,.006)
        for d in (-1,1):fastener((s*.828,-1.967+d*.07,1.676),'z',.011)
        box((x,-.707,1.666),(.091,.191,1.008),paint,.016,name='Rally number pillar')
        for y,z in ((.784,1.852),(.511,2.358),(-.449,2.358)):
            drum((x,y,z),.047,.082,hub,'z' if z<2 else 'y',.004,20)
            fastener((x+s*.049,y,z),'x',.008)
        bend('Door mirror stalk',[(x,.704,1.421),(s*1.029,.72,1.446),
            (s*1.123,.794,1.75),(s*1.123,.794,1.811)],.014,cage)
        drum((s*1.123,.795,1.829),.098,.049,trim,'y',.014,36)
        drum((s*1.123,.766,1.829),.09,.009,steel,'y',.002,40)
        ring((s*1.123,.758,1.829),.092,.008,hub,'y')
        for z in (1.366,1.473):fastener((s*.952,.726,z),'x',.009)
        bar((s*.865,-.674,2.075),(s*.618,-.674,2.347),.034,cage)
        bar((s*.872,-.686,1.461),(-s*.865,-.715,2.269),.031,cage)
        # Outside gutter follows the rocker under each rear arch.
        bend('Rear lower rail',[(s*1.045,-.837,1.046),(s*1.141,-1.061,1.24),
             (s*1.141,-1.289,1.301),(s*1.141,-2.037,1.301),(s*1.124,-2.253,1.19)],.021,cage,.09)
        for y in (-1.211,-2.054):bar((s*1.125,y,1.398),(s*1.141,y,1.301),.014,trim)
        bar((s*.906,-1.423,1.601),(s*.84,-1.428,1.96),.022,cage)
    bar((-.914,-.618,2.358),(.914,-.618,2.358),.04,cage)
    bar((-.914,.638,2.353),(.914,.638,2.353),.037,cage)
    bar((-.891,-.68,1.542),(.891,-.68,1.542),.035,cage)
    for x in (-.103,.103):
        bar((x,.635,2.345),(x,-.611,2.345),.024,cage)
    # Driver-side snorkel and clamped mushroom precleaner.
    bend('Raised intake',[(.754,1.11,1.51),(.966,1.11,1.54),(1.003,.907,1.761),
         (.993,.758,2.25),(.98,.554,2.326)],.067,trim,.119)
    for z in (1.833,2.097):
        drum((.999,.895-(z-1.833)*.32,z),.072,.026,steel,'z',.003).rotation_euler.x=.312
    box((.976,.522,2.337),(.174,.242,.111),trim,.038,name='Snorkel head')
    for i in range(5):box((.976,.399,2.302+.016*i),(.129,.007,.007),hub,.002)

def LED(x,y,z,n):
    w=n*.031+.037
    box((x,y,z),(w,.107,.104),trim,.016,name='Work lamp')
    box((x,y+.055,z),(w-.016,.007,.077),black,.002)
    for i in range(n):
        for d in (-1,1):
            xp=x+.031*(i-(n-1)*.5)
            drum((xp,y+.06,z+d*.017),.015,.008,steel,'y',0,10)
            drum((xp,y+.066,z+d*.017),.011,.005,white,'y',0,10)
    for d in (-1,1):
        fastener((x+d*w*.5,y,z),'x',.012)
        box((x+d*(w*.5-.011),y,z-.073),(.019,.058,.069),hub,.003)

def shackle(x,y,z,d):
    box((x,y,z),(.053,.165,.132),crimson,.019,name='Recovery lug')
    drum((x,y+.065*d,z),.022,.175,crimson,'x',.005)
    drum((x+.09,y+.065*d,z),.026,.018,zinc,'x',.002,6)
    line('Bow shackle',[(x+.073*cos(i*pi/18),y+d*(.065+.082*sin(i*pi/18)),z-.086*sin(i*pi/18))
                         for i in range(19)],.018,crimson,12)

def recovery_gear():
    box((0,2.359,.928),(1.498,.237,.202),trim,.023,name='Winch bumper')
    box((0,2.493,.973),(1.038,.081,.148),cage,.013)
    box((0,2.37,1.07),(.947,.343,.087),hub,.013,name='Winch cradle')
    for s in (-1,1):
        shackle(s*.557,2.498,.941,1)
        box((s*.681,2.452,.941),(.162,.071,.19),hub,.011)
        for z in (.887,1.001):fastener((s*.681,2.493,z),'y',.017)
        for x in (.218,.409):fastener((s*x,2.541,.979),'y',.015)
        drum((s*.195,2.35,1.222),.136,.033,trim,'x',.008,36)
        box((s*.205,2.35,1.163),(.056,.242,.117),black,.009)
    # Underrider, steering guard and bolt-on brackets below the fairlead.
    bend('Lower nudge rail',[(-.598,2.298,.91),(-.615,2.245,.622),(-.477,2.226,.588),
         (.477,2.226,.588),(.615,2.245,.622),(.598,2.298,.91)],.036,cage,.084)
    for s in (-1,1):
        box((s*.454,2.311,.728),(.097,.119,.205),hub,.011)
        for z in (.684,.774):fastener((s*.454,2.379,z),'y',.014)
        bar((s*.421,2.298,.794),(s*.528,2.219,.598),.024,trim)
        ring((s*.416,2.233,.591),.04,.007,hub)
    bar((-.581,2.302,.73),(.581,2.302,.73),.021,trim)
    ring((0,2.33,.688),.051,.011,zinc,'y')
    for j in range(5):
        box((.087*j-.174,2.257,.769),(.048,.099,.059),cast,.006)
    # Textured drum, control box, tension rollers and service loop.
    drum((0,2.35,1.222),.087,.387,cord,'x')
    for i in range(-14,15):ring((i*.0123,2.35,1.222),.09,.006,cord)
    for x,m in [(-.31,trim),(.31,hub)]:
        drum((x,2.35,1.222),.116,.183,m,'x',.014)
        for i in (-.07,.064):ring((x+i,2.35,1.222),.116,.006,black)
        drum((x*1.32,2.35,1.222),.089,.033,black,'x',.006)
    box((.019,2.372,1.364),(.354,.195,.154),trim,.022,name='Winch contactor')
    box((.019,2.473,1.366),(.131,.006,.061),crimson,.002)
    box((-.208,2.443,1.315),(.051,.063,.064),orange,.01)
    bend('Power lead',[(.157,2.381,1.401),(.302,2.337,1.462),(.367,2.34,1.239)],.014,black,.1)
    for s in (-1,1):
        drum((0,2.563,1.092+s*.044),.025,.408,steel,'x',.004)
        drum((s*.196,2.565,1.092),.025,.184,zinc,'z',.004)
    LED(0,2.275,1.582,17)
    # Triangular stinger, bracing, lift ring and chain. The stowed damper
    # that hangs from this ring is removed by the runtime when paying out.
    bend('Stinger',[(-.426,2.42,1.055),(-.129,2.674,2.335),(0,2.681,2.436),
        (.129,2.674,2.335),(.426,2.42,1.055)],.039,cage,.112)
    ring((0,2.664,2.268),.128,.026,cage,'y')
    for s in (-1,1):
        ring((s*.136,2.613,2.05),.024,.008,hub,'y')
        box((s*.411,2.424,1.103),(.136,.193,.079),cage,.013)
        fastener((s*.441,2.525,1.105),'y',.017)
    for j in range(15):
        ring((.118-.009*j,2.624,2.027-.031*j),.021,.005,cast,'y' if j%2 else 'x')
    ring((-.013,2.625,1.543),.042,.011,zinc,'y')
    # High-lift jack across the scuttle with a perforated yellow rail.
    box((0,.948,1.771),(1.48,.066,.057),yellow,.006,name='Hi-lift jack')
    for j in range(-15,16):
        box((j*.043,.984,1.771),(.018,.006,.022),trim,.002)
    bar((-.694,.947,1.812),(.391,.947,1.812),.017,yellow)
    box((-.727,.948,1.78),(.061,.179,.165),crimson,.009)
    box((-.493,.947,1.766),(.149,.11,.106),yellow,.009)
    drum((-.496,1.005,1.769),.021,.013,bronze,'y',.002,6)
    for x in (-.342,.484):
        box((x,.94,1.73),(.067,.081,.076),black,.008)
        box((x,.948,1.79),(.032,.081,.113),hub,.007)

def tailgate():
    box((0,-2.27,1.286),(1.717,.114,.627),paint,.033,name='Rear closing panel')
    box((0,-2.332,1.331),(1.218,.044,.507),trim,.018)
    box((0,-2.36,1.331),(1.195,.041,.479),paint,.017)
    box((0,-2.376,.881),(1.932,.223,.216),trim,.026,name='Rear bumper')
    box((0,-2.479,.899),(1.212,.049,.13),hub,.011)
    box((0,-2.509,.893),(.087,.092,.091),black,.012)
    box((0,-2.512,1.965),(.398,.069,.082),trim,.012)
    box((0,-2.554,1.965),(.367,.022,.041),stop,.006)
    bar((0,-2.51,1.527),(0,-2.51,1.957),.023,trim)
    for s in (-1,1):
        shackle(s*.73,-2.525,.877,-1)
        for x in (.327,.507):fastener((s*x,-2.512,.899),'y',.016)
        x=s*.753
        box((x,-2.336,1.251),(.217,.076,.357),black,.02)
        for m,z,h in [(red,1.287,.129),(reverse,1.156,.074),(marker,1.389,.057)]:
            box((x,-2.382,z),(.166,.048,h),m,.012)
            for j in range(-4,5):
                box((x+.016*j,-2.405,z),(.004,.009,h-.018),m,.002)
        for z in (1.119,1.432):fastener((x,-2.383,z),'y',.007)
        bar((s*.557,-2.349,1.073),(.105,-2.391,1.513),.027,cage)
        box((s*.826,-2.221,1.596),(.13,.166,.021),hub,.005)
        ring((s*.826,-2.221,1.636),.044,.009,steel,'x')
    box((-.459,-2.506,.888),(.424,.019,.121),sand,.005)
    label('KL  07  126',-.459,-2.52,.889,.071,black)
    bend('Tail antenna',[(-.836,-2.157,1.639),(-.837,-2.157,1.762),(-.828,-2.333,2.649)],.006,trim)
    for i in range(10):ring((-.836,-2.157,1.679+i*.009),.014,.004,steel,'z')
    drum((-.828,-2.333,2.648),.011,.028,black,'z')
    # Ratchet-strapped canvas kit and a ribbed fuel can in the open bed.
    box((.296,-1.796,1.349),(.356,.54,.314),olive,.034,name='Kit case')
    box((.296,-1.796,1.508),(.373,.554,.06),olive,.013)
    for y in (-1.948,-1.637):
        box((.296,y,1.546),(.387,.041,.011),cord,.004)
        for x in (.107,.488):box((x,y,1.357),(.019,.041,.381),cord,.004)
    box((-.37,-1.701,1.443),(.211,.39,.51),olive,.034,name='Jerry can')
    for s in (-1,1):
        bar((-.479,-1.701+s*.127,1.261),(-.479,-1.701-s*.127,1.596),.015,olive)
    for x in (-.421,-.376,-.33):
        bend('Can handle',[(x,-1.868,1.65),(x,-1.838,1.74),(x,-1.651,1.74),(x,-1.59,1.657)],.011,olive)
    drum((-.37,-1.556,1.702),.041,.038,trim,'z')

def thar():
    bonnet()
    tub()
    cagework()
    recovery_gear()
    tailgate()

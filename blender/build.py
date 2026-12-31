"""Run with Blender --background --factory-startup --python blender/build.py."""
import bpy, bmesh, os, sys
model=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else 'kestrel'
colors={'kestrel':'F69B1B','gannet':'168AA6','viper':'DE3625','thar':'202831'}
from math import pi, sin, cos, radians as rad
from mathutils import Matrix, Vector
root=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
def mat(name,h,metal=0,rough=.55):
    m=bpy.data.materials.new(name)
    col=[(int(h[i:i+2],16)/255)**2.2 for i in [0,2,4]]+[1]
    m.diffuse_color=col
    m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    for k,v in [('Base Color',col),('Metallic',metal),('Roughness',rough)]: b.inputs[k].default_value=v
    return m
paint=mat('Saffron enamel' if model=='kestrel' else 'Body enamel',colors[model],.27,.245)
trim=mat('Powder coat','2A2B2D',.27,.39)
black=mat('Gasket','101114')
rubber=mat('Rubber','292827',0,.83)
tread=mat('Tread','35332F',0,.91)
steel=mat('Steel','95948e',.76,.28)
hub=mat('Graphite','515254',.58,.32)
glass=mat('Tint','1C303C',.49,.115)
red=mat('Brake','ce1210',.25,.23)
white=mat('Lamp','ffeacd',.23,.21)
orange=mat('Recovery','ed3912',.27)
sand=mat('Lettering','f5e6bd',.12)
marker=mat('Indicator','F27C18',.24,.25)
alloy=mat('Cobalt alloy' if model=='thar' else 'Forged bronze',{'kestrel':'AB8759','gannet':'89959E','viper':'CEAC61','thar':'1656BC'}[model],.68,.32)
coil=mat('Spring enamel','AAA698' if model=='thar' else 'F98D18',.32,.28)
reverse=mat('Reverse','D1D6DA',.18,.2)
stop=mat('Stop strip','B21009',.16,.24)
cast=mat('Cast iron','575758',.66,.56)
guard=mat('Brushed skid alloy','AAA69A',.84,.38)
pipe=mat('Heat stained stainless','A89277',.86,.34)
zinc=mat('Zinc fasteners','B7BAB6',.8,.28)
for m,strength,roughness in [(paint,.88,.16),(glass,1,.067),(coil,.65,.19),(alloy,.36,.24)]:
    bsdf=m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Coat Weight'].default_value=strength
    bsdf.inputs['Coat Roughness'].default_value=roughness
def group(n,loc=(0,0,0)):
    ob=bpy.data.objects.new(n,None)
    scene.collection.objects.link(ob)
    ob.location=loc
    return ob
body=group('Body')
parent=body
def finish(n,m,r=0,smooth=False,ob=None):
    if ob is None:ob=bpy.context.object
    ob.name=n
    ob.parent=parent
    ob.data.materials.append(m)
    if r:
        mod=ob.modifiers.new('Edge radius','BEVEL')
        mod.width=r
        mod.segments=3 if r>.024 else (2 if r>.008 else 1)
        mod.harden_normals=True
        ob.modifiers.new('Panel normals','WEIGHTED_NORMAL')
    elif smooth:
        for p in ob.data.polygons: p.use_smooth=True
    return ob
def mesh(name,verts,faces,m,r=0,smooth=False,orient=False):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    if orient:
        bm=bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
        bm.to_mesh(data)
        bm.free()
    ob=bpy.data.objects.new(name,data)
    scene.collection.objects.link(ob)
    return finish(name,m,r,smooth,ob)
def box(p,d,m=trim,r=.01,rot=(0,0,0),name='Panel'):
    x,y,z=(v/2 for v in d)
    ob=mesh(name,[(i*x,j*y,k*z) for i in [-1,1] for j in [-1,1] for k in [-1,1]],
        [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)],m,r)
    ob.location=p
    ob.rotation_euler=rot
    return ob
def profile(name,pairs,a,b,m,r=0,axis='x'):
    # Extruded outlines for the wheel openings, flares and individual tire blocks.
    n=len(pairs)
    verts=[(x,y,z) if axis=='x' else (y,z,x) for x in (a,b) for y,z in pairs]
    faces=[list(range(n)),list(range(n,2*n))]
    faces.extend((i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n))
    return mesh(name,verts,faces,m,r,orient=True)
def drum(p,R,D,m=trim,axis='x',r=.006,N=32):
    rot={'x':(0,pi/2,0),'y':(pi/2,0,0),'z':(0,0,0)}[axis]
    verts=[(R*cos(2*pi*i/N),R*sin(2*pi*i/N),z) for z in [-D/2,D/2] for i in range(N)]
    faces=[list(reversed(range(N))),list(range(N,2*N))]
    faces.extend((i,(i+1)%N,N+(i+1)%N,N+i) for i in range(N))
    ob=mesh('Turned',verts,faces,m,r)
    ob.location=p
    ob.rotation_euler=rot
    return ob
def bar(a,b,w,m=trim):
    v=Vector(b)-Vector(a)
    o=drum((Vector(a)+Vector(b))*.5,w,v.length,m,'z',0,10)
    o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
def ring(p,R,w,m,axis='x'):
    N=48 if R>.2 else 24
    verts=[(w*cos(j*pi/4),(R+w*sin(j*pi/4))*sin(2*pi*i/N),(R+w*sin(j*pi/4))*cos(2*pi*i/N)) for i in range(N) for j in range(8)]
    faces=[(i*8+j,i*8+(j+1)%8,(i+1)%N*8+(j+1)%8,(i+1)%N*8+j) for i in range(N) for j in range(8)]
    ob=mesh('Bead',verts,faces,m,smooth=True,orient=True)
    ob.location=p
    ob.rotation_euler={'x':(0,0,0),'y':(0,0,pi/2),'z':(0,pi/2,0)}[axis]
    return ob
def lathe(name,section,m,N=48):
    # Revolve a closed axial/radial section about the wheel spindle.
    n=len(section)
    verts=[(x,r*sin(i*2*pi/N),r*cos(i*2*pi/N)) for i in range(N) for x,r in section]
    faces=[(i*n+j,((i+1)%N)*n+j,((i+1)%N)*n+(j+1)%n,i*n+(j+1)%n)
           for i in range(N) for j in range(n)]
    return mesh(name,verts,faces,m,orient=True)
def label(s,x,y,z,size,m):
    bpy.ops.object.text_add(location=(x,y,z),rotation=(pi/2,0,0))
    t=bpy.context.object.data
    t.align_x='CENTER'; t.align_y='CENTER'; t.size=size; t.body=s; t.extrude=.001
    bpy.ops.object.convert(target='MESH')
    finish('Badge',m)
def line(name,path,r,m,N=10):
    # Sweep a round section along the centreline with a transported frame.
    points=list(map(Vector,path))
    verts=[];faces=[]
    for i,p in enumerate(points):
        t=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
        u=t.orthogonal().normalized() if not i else (u-t*u.dot(t)).normalized()
        v=t.cross(u)
        for j in range(N):
            a=j*2*pi/N
            verts.append(p+r*(cos(a)*u+sin(a)*v))
            if i:
                q=i*N+j
                k=i*N+(j+1)%N
                faces.append((q-N,k-N,k,q))
    mesh(name,verts,faces,m,smooth=True)
def fastener(p,axis='z',r=.016):
    drum(p,r*1.42,.006,hub,axis,0,12)
    drum(p,r,.024,zinc,axis,.0015,6)
# Boxed rails, pressed floor, outrigger brackets and bolted crossmembers.
for s in (-1,1):
    x=s*.437
    rail=[(-2.38,.71),(-2.05,.71),(-1.79,.805),(-1.17,.805),(-.75,.577),
          (.75,.577),(1.17,.805),(1.79,.805),(2.05,.71),(2.38,.71)]
    profile('Boxed chassis rail',rail+[(y,z+.166) for y,z in reversed(rail)],x-.061,x+.061,trim,.014)
    for y in (-.61,.61):
        box((s*.705,y,.655),(.552,.104,.106),hub,.012,name='Slider outrigger')
        box((x,y,.581),(.143,.191,.033),cast,.005,name='Link mount')
        for d in (-.054,.054):fastener((x,y+d,.563))
    box((s*.724,0,.667),(.458,1.545,.088),trim,.018,name='Sealed floor sill')
    for i in range(-4,5):
        box((s*.722,.129*i,.623),(.395,.046,.027),hub,.012,name='Floor swage')
    for i in (-1,1):
        box((s*.774,.436*i,.608),(.234,.211,.032),trim,.012,name='Body mount plate')
        drum((s*.774,.436*i,.579),.062,.034,rubber,'z',.004,12)
        drum((s*.774,.436*i,.562),.047,.011,hub,'z',.003,12)
        fastener((s*.774,.436*i,.551))
        # Double-shear brackets at the inboard eyes of the control arms.
        for d in (-1,1):
            box((s*.424+d*.055,i*.445,.7),(.015,.167,.168),cast,.006,name='Trailing arm bracket')
            fastener((s*.424+d*.066,i*.445,.715),'x',.021)
            box((s*.426+d*.042,i*.658,.793),(.018,.148,.14),hub,.006,name='Upper link mount')
            fastener((s*.426+d*.056,i*.658,.819),'x')
    for y in (-1.5,1.5):
        box((x,y,.791),(.128,.15,.04),hub,.007,name='Bump pad')
        for i in range(3):drum((x,y,.758-i*.03),.058-i*.006,.034,rubber,'z',.006,16)
    for j in range(2):
        # Rigid pipes tuck along the inside flange of each rail.
        line('Brake and fuel hardline',[(s*(.345+j*.021),y,z+.015) for y,z in rail],.007,zinc,8)
    for y in (-1.8,-1.21,-.42,.42,1.21,1.8):
        box((s*.367,y,.8 if abs(y)>1 else .573),(.092,.031,.02),hub,.004,name='Line clip')
for y in (-2.23,-.77,.61,2.24):
    box((0,y,.804),(.9,.115,.123),hub,.012,name='Cross member')
if model=='thar':
    box((0,0,.94),(1.215,4.48,.096),black,.013,name='Floor pan')
else:
    box((0,0,1.016),(1.215,4.59,.19),black,.03,name='Floor pan')
box((0,0,.742),(.584,.755,.353),cast,.065,name='Transfer case')
for end in (-1,1):
    drum((0,end*.37,.707),.105,.112,cast,'y')
    drum((0,end*.401,.707),.084,.038,zinc,'y')
    for i in range(6):
        a=i*pi/3
        fastener((.069*sin(a),end*.426,.707+.069*cos(a)),'y',.009)
    # Folded, replaceable skid shoes carry a raised rib along each edge.
    box((0,end*.55,.555),(.799,.213,.036),guard,.009,(end*.4,0,0),'Folded lip')
box((0,0,.513),(.839,.927,.046),guard,.013,name='Belly skid')
for x in (-.327,-.169,0,.169,.327):
    box((x,0,.493),(.065,.718,.042),guard,.016,name='Pressed rib')
    for y in (-.409,.409):fastener((x,y,.486))
for x in (-.25,.249):
    for i in range(-2,3):
        box((x,i*.12,.489),(.046,.081,.007),cast,.003,name='Skid drain')
for x in (-.078,.078):
    drum((x,.154,.49),.052,.009,hub,'z',.002,24)
    drum((x,.154,.484),.044,.007,steel,'z',.002,24)
    fastener((x,.154,.476),'z',.019)
# Return and supply pipes on the protected side opposite the exhaust.
for j in range(3):
    x=.556+j*.028
    line('Fuel rail',[(.321+j*.027,-1.927,.661),(.336+j*.028,-1.761,.71),
        (.343+j*.028,-1.575,.777),(.354+j*.028,-1.36,.733),
        (x,-.802,.572),(x,-.656,.549),(x,.668,.549),
        (x,.793,.577),(.34+j*.029,1.174,.737),(.334+j*.029,1.77,.819)],
        .01,pipe if j==0 else zinc,8)
    for y in (-.422,.058,.425):
        drum((x,y,.549),.015,.051,hub,'y',0,8)
for y in (-.545,-.141,.255,.545):
    box((.57,y,.531),(.194,.052,.013),cast,.003,name='Fuel rail saddle')
    box((.654,y,.57),(.02,.05,.087),hub,.004,name='Saddle tab')
    for x in (.493,.651):fastener((x,y,.52),'z',.009)
lift=.137 if model=='thar' else 0
box((0,1.995,.715+lift),(.652,.427,.277),cast,.052,name='Oil sump')
box((0,2.023,.535+lift),(.771,.424,.038),guard,.009,(.24,0,0),'Sump skid')
for x in (-.32,-.16,0,.16,.32):
    box((x,2.005,.508+lift),(.041,.319,.03),guard,.009,(.24,0,0),'Sump rib')
    fastener((x,2.19,.551+lift))
box((0,-2.033,.713),(.756,.471,.317),trim,.062,name='Fuel tank')
box((0,-2.033,.561),(.747,.449,.039),cast,.015,name='Tank shield')
for x in (-.241,.241):
    line('Tank strap',[(x,y,z) for y,z in [(-2.27,.79),(-2.27,.584),(-2.231,.537),(-1.835,.537),(-1.79,.584),(-1.79,.821)]],.016,steel)
    fastener((x,-2.2,.518))
for i in range(-2,3):box((i*.077,-2.033,.542),(.042,.388,.027),hub,.011,name='Tank rib')
def kestrel():
    box((0,0,1.028),(1.268,4.655,.173),black,.042)
    box((0,1.61,1.301),(1.268,1.433,.402),paint,.04)
    box((0,-1.86,1.301),(1.268,.943,.402),paint,.04)
    box((0,-2.218,1.082),(1.852,.264,.677),paint,.045)
    box((0,2.217,1.082),(1.852,.264,.677),paint,.045)
    box((0,.014,.898),(1.74,1.496,.476),black,.043)
    box((0,1.563,1.527),(2.014,1.485,.171),paint,.067)
    box((0,1.575,1.608),(1.454,1.104,.039),trim,.018)
    for y in [1.198+i*.053 for i in range(5)]:
        for s in (-1,1):box((s*.545,y,1.631),(.258,.026,.018),hub,.005)
    # Open cabin with a real header, jambs and glazing instead of a solid core.
    box((0,.792,2.112),(1.95,.108,.081),trim,.021)
    for sign in [-1,1]:
        box((sign*.929,.951,1.853),(.093,.097,.698),paint,.02,(rad(25),0,0))
        box((sign*.868,-2.327,1.826),(.145,.107,.682),trim,.02)
    box((0,-.765,2.207),(2.02,3.205,.157),trim,.065)
    box((0,-.77,2.272),(1.86,3,.07),hub,.033)

    box((0,.959,1.858),(1.79,.021,.609),glass,.01,(rad(25),0,0))
    # The runtime fits moving wipers to this pane and the pickup windshield.
    def arch(y,r):
        return [(y+r*sin(i*pi/16),.566+r*cos(i*pi/16)) for i in range(-8,9)]
    for s in [-1,1]:
        x=s*1.022
        outline=[(-2.343,.735),(-2.22,.643)]+arch(-1.5,.698)+[(-.775,.649),(.775,.649)]+arch(1.5,.698)+[(2.22,.643),(2.343,.735),(2.343,1.514),(-2.343,1.514)]
        profile('Quarter panels',outline,s*.849,s*1.011,paint,.023)
        box((x,0,.627),(.19,1.65,.12),trim,.035,name='Rock slider')
        bar((s*1.128,-.787,.635),(s*1.128,.787,.635),.042,steel)
        for slot in range(-6,7):box((s*1.049,slot*.106,.694),(.112,.057,.016),hub,.004)
        for y in [-1.50,1.50]:
            profile('Wheelhouse',arch(y,.684)+arch(y,.712)[::-1],s*.592,s*1.026,black,.007)
            profile('Overfender',arch(y,.681)+arch(y,.766)[::-1],s*.974,s*1.207,trim,.017)
            profile('Arch lip',arch(y,.68)+arch(y,.713)[::-1],s*1.185,s*1.23,hub,.009)
            for j in range(-3,4):
                a=j*pi/7
                drum((s*1.209,y+.739*sin(a),.566+.739*cos(a)),.012,.011,steel,'x',0,8)
            box((s*.992,y-.71,.437),(.425,.036,.39),rubber,.012,(rad(7),0,0),'Mud flap')
            box((s*.992,y-.739,.531),(.377,.013,.047),trim,.005)
            for u in (-.134,0,.134):drum((s*.992+u,y-.751,.53),.01,.015,steel,'y',0,6)
        for y,w in [(-1.68,1.034),(-.644,.904),(.346,.922)]:
            for z in [1.544,2.132]:
                box((s*.959,y,z),(.072,w,.052),trim,.012)
            box((s*.977,y,1.84),(.031,w-.062,.56),glass,.015)
        for y in [-1.139,-.159,.842,-2.257]:
            box((s*.962,y,1.826),(.06,.065,.697),paint,.015)
        for y,lower in [(-1.139,1.216),(-.159,.686),(.842,.954)]:
            box((s*1.011,y,(1.48+lower)/2),(.012,.014,1.48-lower),black,.003)
            if y>-.9:
                for h in [1.333,1.064]:
                    box((x,y,h),(.042,.098,.06),trim)
                    drum((s*1.049,y,h),.013,.084,hub,'z',.003,10)
        for y in [-.914,.03]:
            box((x,y,1.373),(.044,.222,.059),trim,.02)
            box((s*1.049,y,1.377),(.022,.149,.021),steel)
        box((s*1.012,-.007,.768),(.021,1.486,.078),trim,.009)
        box((x,-.08,1.473),(.031,4.443,.032),trim)
        bar((s*.982,.724,1.59),(s*1.22,.681,1.752),.039)
        box((s*1.225,.69,1.787),(.243,.151,.21),trim,.042)
        box((s*1.225,.608,1.797),(.203,.02,.166),steel)
        box((s*1.25,.768,1.77),(.143,.014,.021),marker,.006)
        box((s*1.014,2.184,1.392),(.027,.144,.05),marker,.012)
        box((s*.961,.927,1.836),(.073,.113,.734),paint,.03,(rad(25),0,0))
        # Rack
        for y in [-2,-.85,.39]:
            box((s*.796,y,2.337),(.068,.16,.16))
        for z in [2.392,2.498]:
            bar((s*.89,-2.187,z),(s*.89,.643,z),.026)
        for y in [-2.17,-1.6,-.8,0,.63]: bar((s*.89,y,2.38),(s*.89,y,2.51),.024)
        for y in [-2.172,.635]: bar((0,y,2.498),(s*.9,y,2.498),.026)
        # Tail lights
        box((s*.849,-2.364,1.135),(.255,.142,.551),black,.054)
        box((s*.849,-2.434,1.135),(.205,.035,.477),red,.017)
        for z in [.976,1.289]:
            box((s*.849,-2.458,z),(.156,.017,.102),trim,.008)
            box((s*.849,-2.47,z),(.121,.013,.063),red,.005)
        box((s*.849,-2.459,1.117),(.178,.024,.042),reverse,.008)
        box((s*.849,-2.459,1.17),(.178,.024,.042),marker,.008)
        # headlights, bumpers, shackles
        drum((s*.753,2.318,1.26),.196,.14,trim,'y')
        drum((s*.753,2.399,1.26),.157,.038,white,'y')
        ring((s*.753,2.425,1.26),.144,.012,steel,'y')
        for z in (1.218,1.301):box((s*.753,2.422,z),(.235,.012,.019),hub,.004)
        for end in [-1,1]:
            ring((s*.715,end*2.534,.588),.074,.021,orange,'y')
            box((s*.715,end*2.509,.682),(.081,.135,.09),steel)
            box((s*.9,end*2.505,.729),(.184,.03,.051),marker if end<0 else white)
    for y in [-2.13+i*.227 for i in range(13)]:box((0,y,2.394),(1.8,.102,.044))
    # A compact pair of ridged recovery boards, webbing and buckles on the rack.
    for x in (-.567,-.176):
        box((x,-.93,2.447),(.327,1.542,.047),orange,.021,name='Recovery board')
        for offset in (-.137,.137):
            box((x+offset,-.93,2.48),(.029,1.403,.032),orange,.009)
        for j in range(-6,7):
            box((x,-.93+j*.098,2.478),(.237,.043,.026),orange,.006)
        for j in (-1,1):
            box((x,-.93+j*.712,2.47),(.151,.069,.012),black,.005)
    for y in (-1.405,-.491):
        box((-.373,y,2.506),(.756,.067,.019),black,.006)
        box((-.373,y,2.517),(.079,.092,.016),steel,.005)
        for x in (-.748,.002):box((x,y,2.446),(.014,.067,.129),black,.005)
    for y in [-2.375,2.375]:box((0,y,.714),(2.177,.269,.219),trim,.056)
    box((0,2.348,1.249),(1.106,.073,.429),black,.028)
    for i in range(-4,5):box((i*.12,2.395,1.25),(.047,.039,.395),hub)
    for z in (.918,1.021,1.474):box((0,2.383,z),(1.11,.065,.041),trim)
    box((0,2.416,.829),(.729,.21,.242),trim,.032,name='Winch housing')
    box((0,2.529,.813),(.552,.041,.086),steel,.02)
    box((0,2.554,.813),(.451,.022,.034),black,.009)
    # Recovery drum, fairlead, motor casing and retaining bolts.
    for i in range(-13,14):
        ring((i*.015,2.431,.98),.072,.008,steel,'x')
    for sign in (-1,1):
        drum((sign*.224,2.431,.98),.097,.036,trim,'x')
        drum((sign*.302,2.431,.98),.075,.118,hub,'x')
        for z in [.778,.85]: fastener((sign*.247,2.557,z),'y',.012)
    box((0,2.435,1.066),(.243,.15,.049),trim,.012)
    for x in (-.088,0,.088):box((x,2.515,1.068),(.051,.01,.012),sand,.003)
    box((0,2.293,.559),(1.03,.082,.316),hub,.023,(rad(-36),0,0),'Sump guard')
    for i in (-2,-1,0,1,2):
        box((i*.157,2.329,.529),(.076,.017,.174),trim,.007,(rad(-36),0,0))
    for x in (-.993,.993):box((x,2.153,1.481),(.043,.056,.19),trim)
    # Raised intake on the passenger side.
    for a,b in [((1.018,1.342,1.398),(1.069,1.097,1.625)),((1.069,1.097,1.61),(1.016,.782,2.322))]:
        bar(a,b,.061,trim)
    box((1.012,.817,2.327),(.167,.243,.135),trim,.04)
    for j in (-1,0,1):box((1.012,.941,2.327+j*.028),(.108,.012,.014),black,.004)
    box((0,.676,2.404),(1.604,.124,.14),black)
    for i in range(-12,13):box((i*.062,.746,2.4),(.048,.023,.081),white)
    # Tailgate
    box((0,-2.322,1.514),(1.807,.071,.093),trim,.022)
    box((0,-2.367,1.827),(1.687,.04,.59),glass,.019)
    box((0,-2.406,2.133),(.465,.052,.066),stop)
    box((0,-2.369,1.172),(1.375,.053,.628),paint,.025)
    box((-.415,-2.41,1.109),(.466,.05,.184),black,.015)
    box((-.415,-2.441,1.109),(.428,.014,.148),sand,.006)
    label('TQ  042',-.415,-2.454,1.105,.108,black)
    label('K E S T R E L',-.415,-2.405,1.339,.064,trim)
    box((-.435,-2.415,.928),(.256,.05,.053),trim)
    bar((-.791,-2.27,2.246),(-.813,-2.48,3.094),.008)
    drum((-.791,-2.27,2.304),.035,.13,trim,'z')
    box((0,-2.395,1.495),(1.406,.027,.04),trim)
    bar((-.592,-2.411,1.53),(-.277,-2.416,1.682),.012)
    bar((-.737,-2.429,1.688),(-.132,-2.429,1.67),.014)
    for z in (1.046,1.385):
        box((.658,-2.418,z),(.143,.056,.074),trim)
        drum((.649,-2.449,z),.021,.103,steel,'z')
    drum((.342,-2.429,1.441),.122,.215,trim,'y')
    box((0,-2.448,.519),(.157,.277,.134),trim,.013,name='Receiver')
    box((0,-2.589,.519),(.098,.02,.083),black,.009)

def race_hardware():
    # Front and rear recovery hardware, common to the two open-bed bodies.
    for end in (-1,1):
        for s in (-1,1):
            box((s*.56,end*2.39,.678),(.091,.25,.142),hub,.016)
            ring((s*.56,end*2.508,.612),.064,.018,orange,'y')
            fastener((s*.61,end*2.44,.683),'x',.017)
        box((0,end*2.204,.578),(.996,.076,.291),guard,.019,(rad(-end*34),0,0),'Bash plate')
        for i in range(-3,4):
            box((i*.12,end*2.25,.553),(.071,.019,.161),trim,.006,(rad(-end*34),0,0))
    for s in (-1,1):
        bar((s*1.077,-.764,.63),(s*1.077,.764,.63),.054,trim)
        for y in (-.693,.693):
            bar((s*.454,y,.66),(s*1.074,y,.63),.043,trim)
    box((0,-2.403,.76),(.464,.032,.132),sand,.011)
    label('TQ  083' if model=='gannet' else 'TQ  017',0,-2.424,.76,.095,black)

def gannet():
    # Single cab, deep bed and a tubular chase rack.
    box((0,.784,1.002),(1.421,3.101,.224),black,.041)
    box((0,1.594,1.292),(1.421,1.481,.36),paint,.041)
    box((0,-.711,1.28),(1.785,.12,.382),paint,.022)
    for x in [-.96,.96]:
        box((x,-.644,1.834),(.223,.156,.659),paint,.031)
        for z in [1.566,2.101]:
            box((x,.083,z),(.13,1.547,.058),trim,.015)
    box((0,-.688,1.524),(1.917,.077,.12),paint,.025)
    box((0,.067,2.17),(2.01,1.606,.126),paint,.054)
    box((0,1.605,1.48),(1.965,1.495,.213),paint,.078)
    box((0,1.673,1.586),(1.21,1.15,.061),paint,.026)
    for j in range(-3,4):
        box((j*.192,.063,2.235),(.063,1.16,.022),paint,.009)
    for s in (-1,1):
        bar((s*.693,1.146,1.552),(s*.091,1.156,1.582),.012,trim)
        for j in range(5):
            box((s*.426,1.42+.069*j,1.617),(.221,.035,.027),trim,.007)
        for y in (-1.751,-1.237):
            box((s*.651,y,1.39),(.206,.384,.238),hub,.029,name='Bed box')
            box((s*.651,y,1.516),(.218,.401,.035),trim,.01)
            for u in (-.114,.114):box((s*.651,y+u,1.541),(.212,.047,.017),steel,.004)
        box((s*.779,-.427,2.29),(.059,.393,.066),trim,.014)
        bar((s*.779,-.429,2.3),(s*.789,-.549,2.774),.006,black)
    box((0,1.006,1.83),(1.897,.052,.732),glass,.021,(rad(29),0,0))
    box((0,-.693,1.827),(1.724,.04,.528),glass,.019)
    box((0,-.723,2.132),(.47,.035,.071),stop,.014)
    box((0,-1.51,1.171),(1.782,1.59,.182),trim,.04,name='Bed liner')
    for i in range(-7,8):
        box((i*.092,-1.512,1.266),(.043,1.45,.022),hub,.008)
    for s in (-1,1):
        def arch(y,r):
            return [(y+r*sin(i*pi/16),.57+r*cos(i*pi/16)) for i in range(-8,9)]
        outline=[(-2.354,.755),(-2.21,.66)]+arch(-1.5,.702)+[(-.77,.684),(.77,.684)]+arch(1.5,.702)+[(2.21,.66),(2.354,.781),(2.354,1.471),(.85,1.546),(-2.354,1.546)]
        profile('Pickup side',outline,s*.856,s*1.034,paint,.025)
        for y in (-1.5,1.5):
            profile('Widened tub',arch(y,.685)+arch(y,.798)[::-1],s*.944,s*1.197,paint,.022)
            profile('Flare edge',arch(y,.682)+arch(y,.724)[::-1],s*1.172,s*1.22,trim,.011)
            for j in range(-3,4):
                a=j*pi/7
                fastener((s*1.216,y+.704*sin(a),.57+.704*cos(a)),'x',.009)
            box((s*1.001,y-.72,.49),(.398,.043,.365),rubber,.014,(rad(8),0,0))
        for y in (-.73,.83):
            box((s*1.036,y,1.11),(.016,.018,.842),black,.004)

        box((s*1.012,.112,1.844),(.017,1.37,.517),glass,.008)
        box((s*1.024,-.288,1.84),(.014,.055,.53),hub,.004)
        box((s*.964,1.001,1.829),(.117,.109,.717),paint,.022,(rad(29),0,0))
        box((s*1.048,-.509,1.438),(.057,.249,.045),steel,.012)
        box((s*1.036,.046,.832),(.043,1.486,.143),trim,.018)
        for j in range(3):
            box((s*1.04,.465+j*.105,1.32),(.024,.054,.164),sand,.004,(rad(-21),0,0))
        bar((s*1.02,.704,1.598),(s*1.208,.66,1.705),.036)
        box((s*1.213,.67,1.758),(.244,.135,.18),trim,.04)
        box((s*1.213,.598,1.761),(.196,.014,.137),steel,.006)
        box((s*.886,-1.53,1.564),(.312,1.635,.053),trim,.014)
        line('Chase rack',[(s*.839,-1.94,1.57),(s*.834,-.962,2.124),(s*.788,-.86,2.152),
             (s*.732,-.818,2.109),(s*.734,-.791,1.556)],.046,hub,14)
        bar((s*.806,-1.442,1.57),(s*.806,-1.4,1.886),.031,hub)
        for y in (-.86,-1.93):box((s*.817,y,1.596),(.16,.182,.028),steel,.005)
        box((s*.889,-2.36,1.21),(.28,.14,.641),black,.045)
        for i in range(4):
            box((s*.889,-2.436,1.036+i*.115),(.221,.034,.083),[reverse,red,red,marker][i],.014)
        box((s*.986,-2.44,1.21),(.036,.024,.5),red,.007)
        box((s*.759,2.35,1.273),(.48,.112,.261),trim,.027)
        for j in (-1,1):
            drum((s*.752+.094*j,2.414,1.275),.08,.024,white,'y')
        box((s*.757,2.424,1.388),(.437,.021,.026),white,.007)
    bar((-.815,-.895,2.15),(.815,-.895,2.15),.048,hub)
    for i in range(-4,5):
        box((i*.147,-.87,2.238),(.139,.104,.125),black,.016)
        box((i*.147,-.81,2.242),(.111,.025,.082),white,.009)
    for y in (-2.298,2.331):
        box((0,y,.762),(2.172,.203,.246),trim,.058)
    box((0,2.341,1.188),(1.111,.115,.563),black,.046)
    for i in range(-3,4):box((0,2.415,1.188+i*.067),(.972,.051,.021),hub,.006)
    box((0,2.448,1.181),(.414,.026,.092),trim,.012)
    for x in (-.134,0,.134):
        box((x,2.468,1.181),(.062,.014,.036),marker,.005)
    box((0,2.476,.811),(.673,.133,.231),hub,.036,name='Winch')
    box((0,2.551,.811),(.474,.035,.093),steel,.015)
    box((0,2.573,.811),(.403,.013,.042),black,.006)
    ring((.103,2.604,.779),.052,.015,orange,'y')
    for x in (-.788,.788):
        box((x,2.443,.778),(.281,.038,.106),black,.012)
        box((x,2.471,.778),(.213,.023,.061),white,.009)
    box((0,-2.335,1.218),(1.504,.115,.692),paint,.037,name='Drop tailgate')
    box((0,-2.396,1.213),(1.426,.025,.218),trim,.01)
    box((0,-2.401,1.446),(.341,.04,.073),hub,.01)
    label('G A N N E T',0,-2.414,1.209,.153,sand)
    for x in (-.522,.522):box((x,-2.399,.948),(.216,.025,.049),steel,.01)
    for s in (-1,1):
        bar((0,-1.482,1.789),(s*.643,-2.122,1.473),.019,orange)
        bar((0,-1.482,1.789),(s*.643,-.845,1.473),.019,orange)
    drum((0,-1.482,1.8),.072,.044,hub,'z')
    race_hardware()

def viper():
    # Lightweight rock racer with triangulated safety cell and exposed rear deck.
    box((0,0,.99),(1.68,1.589,.222),black,.024)
    box((0,1.474,1.195),(1.201,1.713,.397),trim,.064)
    box((0,1.512,1.454),(1.526,1.685,.142),paint,.044,(rad(-5),0,0))
    box((0,1.502,1.531),(.686,1.568,.042),trim,.016,(rad(-5),0,0))
    for j in range(-2,3):
        box((0,1.536+j*.082,1.568-j*.007),(.553,.039,.028),hub,.006,(rad(12),0,0))
    box((0,.612,1.434),(1.68,.398,.298),trim,.042)
    box((0,-1.606,1.126),(1.167,1.479,.162),trim,.035)
    box((0,-.166,2.228),(1.608,1.45,.077),paint,.033)
    box((0,-.907,2.199),(.652,.058,.04),stop,.009)
    # Animated driver, controls and instruments are installed in cabin.js.
    for s in (-1,1):
        x=s*.796
        line('Main hoop',[(s*.852,-.786,.725),(s*.902,-.772,1.396),(x,-.817,2.094),
             (s*.725,-.764,2.188),(s*.713,.47,2.188),(s*.803,.587,2.084),
             (s*.881,1.018,1.465),(s*.799,1.194,.929)],.049,trim,16)
        bar((x,-.809,2.118),(s*.673,-2.314,.986),.051,trim)
        bar((s*.865,-.78,1.314),(s*.712,-2.256,1.011),.041,paint)
        bar((s*.832,-.781,1.493),(-s*.748,-.784,2.134),.033,hub)
        bar((s*.83,-.733,.78),(s*.83,.818,1.513),.046,trim)
        bar((s*.834,-.733,1.428),(s*.834,.753,.755),.038,trim)
        for end in (-1,1):
            for d in (-.298,.298):
                fastener((s*.978,1.5*end+d,1.459),'z',.011)
            box((s*.878,1.5*end,1.458),(.045,.793,.011),trim,.003)
        for j in range(3):
            fastener((s*.951,.123+.213*j,.776),'x',.012)
        bar((s*.428,-1.187,1.278),(s*.428,-1.879,1.212),.058,hub)
        drum((s*.428,-1.913,1.211),.058,.137,steel,'y',.01,16)
        for j in (-1,1):ring((s*.428,-1.9+.039*j,1.211),.059,.005,trim,'y')
        profile('Door skin',[(-.735,.707),(.742,.707),(.918,1.471),(.49,1.396),(-.286,1.219),(-.72,1.452)],s*.879,s*.95,paint,.022)
        for j in range(3):
            box((s*.957,-.482+j*.133,1.013),(.018,.062,.453),sand,.004,(rad(-22),0,0))
        for end in (-1,1):
            y=end*1.5
            bar((s*.952,y-.682,1.046),(s*.952,y-.348,1.398),.035)
            bar((s*.952,y-.348,1.398),(s*.952,y+.302,1.398),.035)
            bar((s*.952,y+.302,1.398),(s*.952,y+.68,1.046),.035)
            box((s*.919,y,1.424),(.549,.875,.063),paint,.023)
            for d in (-1,1):
                box((s*.918,y+d*.534,1.337),(.537,.318,.053),paint,.019,(rad(-d*34),0,0))
            bar((s*.474,y-.314,.861),(s*.838,y-.296,1.391),.031,hub)
        # Bucket shell, harness webbing, headrest and lap buckle.
        x=s*.427
        box((x,-.187,1.139),(.626,.692,.143),trim,.05)
        box((x,-.468,1.529),(.604,.127,.869),black,.059,(rad(12),0,0))
        box((x,-.554,1.956),(.376,.151,.252),hub,.051)
        for j in (-1,1):
            box((x+j*.266,-.357,1.473),(.092,.244,.59),trim,.038,(rad(12),0,0))
            box((x+j*.136,-.376,1.553),(.064,.039,.689),orange,.01,(rad(12),0,0))
            box((x+j*.136,-.47,1.803),(.102,.058,.086),steel,.014)
        box((x,-.226,1.225),(.133,.081,.079),hub,.01)
        bar((s*.87,.777,1.68),(s*1.092,.727,1.721),.023)
        box((s*1.121,.741,1.755),(.161,.093,.119),trim,.021)
        box((s*1.121,.684,1.755),(.135,.015,.088),steel,.005)
        for j in range(2):
            drum((s*(.608+j*.208),-2.328,1.061),.096,.128,black,'y')
            drum((s*(.608+j*.208),-2.403,1.061),.075,.03,red if j==0 else marker,'y')
            drum((s*(.545+j*.229),2.319,1.238),.119,.141,hub,'y')
            drum((s*(.545+j*.229),2.402,1.238),.092,.035,white,'y')
        box((s*.419,-2.395,1.06),(.111,.035,.061),reverse,.01)
        for end in (-1,1):
            line('Nerf bar',[(0,end*2.36,.706),(s*.817,end*2.36,.706),
                 (s*.947,end*2.308,.858),(s*.967,end*2.273,1.147)],.05,trim)
    for y,z in [(-.794,2.157),(.492,2.166),(-2.284,1.184),(2.288,.913)]:
        bar((-.849,y,z),(.849,y,z),.041,trim)
    for i in range(-3,4):
        drum((i*.206,.493,2.308),.096,.128,trim,'y')
        drum((i*.206,.566,2.308),.078,.023,white,'y')
    for s in (-1,1):
        bar((s*.589,-1.779,1.088),(s*.564,-1.779,1.466),.038,hub)
        bar((s*.629,-1.773,1.47),(0,-1.931,1.84),.021,orange)
    box((0,-2.321,1.058),(.682,.122,.204),paint,.023)
    label('V I P E R',0,-2.39,1.063,.12,sand)
    for i in range(6):box((0,2.348,1.052+i*.055),(.788,.049,.022),hub,.006)
    race_hardware()

if model=='thar':
    # Give the custom coachwork access to the same mesh and finishing tools.
    import runpy
    custom=runpy.run_path(os.path.join(root,'blender','thar.py'),init_globals=globals())
    custom['thar']()
else:
    {'kestrel':kestrel,'gannet':gannet,'viper':viper}[model]()

# The pipe drops outside the left rail, rises over the rear axle then exits
# below the bumper. Use hollow rolled edges at the visible end.
line('Exhaust', [(-.266,1.915,.82),(-.31,1.239,.837),(-.38,1.088,.735),
    (-.529,.914,.595),(-.593,.764,.545),(-.604,.648,.536),(-.604,-.689,.536),
    (-.584,-.843,.571),(-.48,-1.085,.652),(-.385,-1.311,.75),(-.37,-1.51,.77),
    (-.372,-1.649,.748),(-.474,-1.801,.661),(-.56,-1.935,.575),(-.578,-2.1,.529),
    (-.578,-2.554,.529)],.039,pipe,16)
for y in (-.477,.477):
    drum((-.604,y,.536),.086,.196,pipe,'y',.023,24)
    for dy in (-.076,.076):ring((-.604,y+dy,.536),.082,.005,zinc,'y')
drum((-.604,0,.536),.119,.655,steel,'y',.031,32).name='Silencer'
for y in (-.299,-.223,.223,.299):
    ring((-.604,y,.536),.117,.006,pipe,'y')
    if abs(y)<.29:bar((-.711,y,.532),(-.732,y,.662),.012,hub)
for y in (.701,-.694,-2.272):
    x=-.578 if y<-1 else -.604
    ring((x,y,.53),.043,.006,zinc,'y')
    box((x,y,.485),(.092,.026,.017),hub,.004,name='Exhaust clamp')
    for d in (-.034,.034):fastener((x+d,y,.476),'z',.009)
line('Rolled tip',[(-.578,-2.362,.529),(-.578,-2.555,.529)],.058,steel,28)
ring((-.578,-2.556,.529),.052,.007,zinc,'y')
drum((-.578,-2.542,.529),.052,.01,black,'y',0)
# Rigid axle assemblies and articulated components are authored at ride height.
# Long parts use local +Z along their length, exported as glTF +Y.
moving=[]
def rig(name,base,end=None):
    global parent
    parent=group(name,base)
    moving.append(parent)
    if end is None:return
    v=Vector(end)-Vector(base)
    parent.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    parent['span']=v.length
    return v.length
def link(name,a,b,r,m):
    length=rig(name,a,b)
    drum((0,0,length*.5),r,length,m,'z',0,10)
    for z in (0,length):
        drum((0,0,z),r*1.62,r*2.4,m,'x',0,10)
        if r>.024:
            drum((0,0,z),r*1.18,r*2.64,rubber,'x',0,12)
            drum((0,0,z),r*.57,r*3.23,zinc,'x',0,6)
            drum((0,0,.103 if z==0 else length-.103),r*1.18,.067,cast,'z',.004,12)
def spring(length,turns=7):
    count=turns*20
    verts=[]
    faces=[]
    for i in range(count+1):
        angle=i*pi/10
        for j in range(6):
            radius=.079+.012*cos(j*pi/3)
            verts.append((radius*cos(angle),radius*sin(angle),.046+(length-.081)*i/count+.012*sin(j*pi/3)))
            if i:
                a=6*(i-1)+j
                b=6*(i-1)+(j+1)%6
                faces.append((a,a+6,b+6,b))
    mesh('Helical spring',verts,faces,coil,smooth=True)
for axle,end in [('F',1),('R',-1)]:
    y=1.5*end
    rig(axle+'Axle',(0,y,.521))
    axle_group=parent
    drum((0,0,0),.073,1.929,trim,'x',.006,16)
    drum((0,0,0),.173,.389,cast,'x',.064,24)
    drum((0,end*.115,0),.166,.105,hub,'y',.019,16)
    drum((0,end*.159,0),.121,.068,cast,'y',.029,16)
    ring((0,end*.167,0),.154,.005,trim,'y')
    for x in (-.064,-.032,0,.032,.064):
        box((x,end*.192,0),(.014,.022,.189-abs(x)),hub,.005,name='Diff cooling fin')
    drum((.048,end*.207,.034),.024,.026,zinc,'y',.002,6)
    drum((0,0,-.171),.02,.015,zinc,'z',.001,6)
    box((0,0,-.19),(.227,.254,.018),guard,.006,name='Differential skid')
    for d in (-1,1):
        box((0,d*.146,-.162),(.225,.083,.018),guard,.006,(d*.75,0,0),'Diff skid lip')
        fastener((d*.077,0,-.203),'z',.012)
    drum((0,-end*.136,0),.096,.201,trim,'y',.016,16)
    drum((0,-end*.22,0),.084,.055,cast,'y',.005,16)
    for i in range(12):
        a=i*pi/6
        fastener((.137*sin(a),end*.17,.137*cos(a)),'y',.01)
    for s in (-1,1):
        for z in (-1,1):
            bar((s*.146,0,z*.117),(s*.412,0,z*.056),.019,cast)
        for x in (.203,.397,.54,.713):
            ring((s*x,0,0),.073,.005,hub)
        line('Axle brake pipe',[(s*x,end*t,z) for x,t,z in
            [(.06,.057,.161),(.18,.072,.096),(.244,.075,.064),(.62,.075,.064),(.782,.101,.023),(.839,.088,0)]],.006,zinc,6)
        for x in (.364,.512):
            box((s*x,end*.075,.05),(.024,.025,.057),cast,.004,name='Brake pipe clip')
        drum((s*.795,0,0),.104,.16,hub,'x',.009,16)
        drum((s*.58,0,0),.081,.093,steel,'x',0,14)
        box((s*.671,0,.051),(.154,.212,.085),trim,.011)
        box((s*.567,-.039*end,-.061),(.083,.144,.157),trim,.012)
        box((s*.246,-.053*end,.063),(.072,.124,.133),trim,.012)
        for x,t,z,w in [(.567,-.039,-.074,.047),(.246,-.053,.087,.041),(.671,0,.067,.081)]:
            for d in (-1,1):fastener((s*x+d*w,t*end,z),'x')
    L=rig(axle+'Shaft',(0,y-end*.214,.521),(0,end*.381,.707))
    drum((0,0,L/2),.051,L,hub,'z',.004,14)
    for z in (.065,L-.065):
        drum((0,0,z),.067,.085,steel,'z',.009,12)
        drum((0,0,z),.035,.162,hub,'x',0,12)
        drum((0,0,z),.035,.162,hub,'y',0,12)
        for d in (-1,1):
            drum((d*.083,0,z),.024,.012,zinc,'x',.002,12)
            drum((0,d*.083,z),.024,.012,zinc,'y',.002,12)
    drum((0,0,.616),.059,.232,cast,'z',.005,16)
    for i in range(7):ring((0,0,.474+i*.016),.059,.009,trim,'z')
    for side,s in [('L',-1),('R',1)]:
        key=axle+side
        if model=='thar' and axle=='F':
            # Forward-set coilovers with gusseted lower eyes on the live axle.
            parent=axle_group
            base=(s*.672,y+.18,.588)
            top=(s*.704,y+.305,1.313)
            box((s*.672,.139,.037),(.125,.228,.067),trim,.009,name='Forward shock shoe')
            for d in (-1,1):
                bar((s*.672+d*.048,.015,-.058),(s*.672+d*.048,.21,.04),.014,hub)
            parent=body
            box(top,(.211,.219,.077),hub,.015,name='Raised shock turret')
            drum(top,.101,.056,trim,'z')
            bar((s*.44,y+.269,.947),(s*.67,y+.291,1.318),.033,trim)
            for d in (-1,1):
                fastener((s*.704+d*.073,y+.305,1.279),'z',.012)
        else:
            base=(s*.671,y,.588)
            top=(s*.505,y-.211*end,1.209)
            parent=body
            box(top,(.212,.234,.153),trim,.027,name='Shock tower')
        L=rig(key+'Damper',base,top)
        # Keep the piston inside the sleeve even at full droop.
        drum((0,0,.219),.042,.428,hub,'z',.009,16)
        drum((0,0,.43),.05,.048,hub,'z',.005,16)
        drum((0,0,.051),.099,.024,hub,'z',.004,16)
        drum((0,0,0),.036,.128,hub,'x',.005,12)
        rig(key+'Piston',top,Vector(top)*2-Vector(base))
        rod=.574 if model=='thar' and axle=='F' else .483
        drum((0,0,-rod*.5),.021,rod,steel,'z',0,12)
        drum((0,0,-.04),.097,.027,steel,'z',.004,16)
        rig(key+'Spring',base,top)
        spring(L,10 if model=='thar' else 7)
        link(key+'Lower',(s*.567,y-.039*end,.447),(s*.424,.445*end,.715),.035,hub)
        link(key+'Upper',(s*.246,y-.053*end,.608),(s*.426,.658*end,.819),.026,trim)
        rig(key+'Knuckle',(s*1.017,y,.521))
        # The upright and caliper steer, the disc is on the spinning hub.
        drum((s*-.196,0,0),.092,.127,hub,'x',.006,24)
        drum((s*-.139,0,0),.108,.027,cast,'x',.005,24)
        box((s*-.113,-.181,.013),(.104,.067,.164),orange,.016,name='Brake caliper')
        box((s*-.164,-.155,.013),(.028,.066,.151),cast,.009,name='Caliper carrier')
        for z in (-.037,.063):
            drum((s*-.173,-.167,z),.031,.037,orange,'x',.006,16)
            fastener((s*-.192,-.167,z),'x',.012)
        line('Flexible brake hose',[(s*x,t,z) for x,t,z in
            [(-.185,-.156,.027),(-.221,-.161,.063),(-.233,-.124,.125),
             (-.224,-.064,.149),(-.207,.011,.124),(-.198,.057,.071)]],.008,trim,8)
        if axle=='F':
            bar((-s*.183,0,0),(-s*.212,-.18,-.037),.029,hub)
link('TieRod',(-.805,1.32,.484),(.805,1.32,.484),.023,steel)
link('DragLink',(-.435,1.173,.816),(.805,1.32,.484),.019,hub)

# Sidewalls and beadlock wheels are linked between all five corners.
def tire_casing():
    # Positive half of a radial section, shoulder to bead. Mirror around x=0.
    section=[(.126,.491),(.166,.48),(.18,.467),(.19,.448),(.203,.422),
             (.209,.39),(.208,.353),(.194,.309),(.181,.282),(.159,.257)]
    points=[(-x,r) for x,r in reversed(section)]+section
    n=len(points)
    verts=[(x,r*sin(i*pi/32),r*cos(i*pi/32)) for i in range(64) for x,r in points]
    faces=[(i*n+j,((i+1)%64)*n+j,((i+1)%64)*n+(j+1)%n,i*n+(j+1)%n) for i in range(64) for j in range(n)]
    mesh('Radial casing',verts,faces,rubber,smooth=True,orient=True)
def emboss(text,radial,angle,spacing,size):
    for i,ch in enumerate(text):
        if ch==' ':continue
        a=angle+(i-(len(text)-1)/2)*spacing
        # Face outwards along +X with up following the circumference.
        bpy.ops.object.text_add(location=(.21,radial*sin(a),radial*cos(a)))
        ob=bpy.context.object
        ob.rotation_euler=(Matrix.Rotation(-a,3,'X')@Matrix.Rotation(pi/2,3,'Z')@Matrix.Rotation(pi/2,3,'X')).to_euler()
        t=ob.data
        t.align_x='CENTER';t.align_y='CENTER';t.size=size;t.body=ch;t.extrude=.001;t.resolution_u=2
        bpy.ops.object.convert(target='MESH')
        finish('Raised lettering',tread)
def wheel():
    tire_casing()
    for radius,x in [(.312,.194),(.337,.207),(.417,.203)]:
        ring((x,0,0),radius,.004,rubber)
    emboss(' '.join(model.upper()),.378,0,.091,.06)
    emboss('M T   4 1  X  1 6   R 2 0',.378,pi,.058,.041)
    # Alternating shoulder scoops, staggered centre blocks and side-biters.
    for i in range(36):
        for s in (-1,1):
            a=(i+(.48 if s>0 else 0))*pi/18
            mid=[(-.012,-.027),(.037,-.04),(.085,-.018),(.085,.028),(.021,.013),(-.012,.025)]
            edge=[(.094,-.014),(.156,-.038),(.197,-.029),(.197,.017),(.153,.027),(.094,.04)]
            for shape,z in [(mid,.519),(edge,.511)]:
                lug=profile('Tread lug',[(s*x,y) for x,y in shape],.459,z,tread,axis='z')
                lug.rotation_euler.x=-a
            box((s*.194,.452*sin(a),.452*cos(a)),(.032,.041 if i%2 else .056,.081),tread,0,(-a,s*-.171,0),'Shoulder')
    lathe('Hollow rim barrel',[(-.174,.261),(-.174,.247),(-.164,.239),(.113,.239),
        (.151,.228),(.179,.228),(.181,.26),(.163,.267),(.132,.26),(-.155,.26),(-.16,.268)],hub,64)
    ring((-.17,0,0),.255,.009,alloy)
    drum((.158,0,0),.112,.057,hub,'x',.008,32)
    ring((.187,0,0),.263,.021,alloy)
    ring((.193,0,0),.236,.011,black)
    for i in range(24):
        a=i*pi/12
        drum((.209,.262*sin(a),.262*cos(a)),.008,.014,steel,'x',0,6)
        if i%3==0:
            for d in (-1,1):
                spoke=box((.187,.162*sin(a),.162*cos(a)),(.048,.033,.151),alloy,.006)
                spoke.rotation_euler=(Matrix.Rotation(-a,3,'X')@Matrix.Rotation(d*.223,3,'X')@Matrix.Rotation(-.144,3,'Y')).to_euler()
    drum((.215,0,0),.111,.049,alloy)
    drum((.244,0,0),.059,.055,black)
    drum((.276,0,0),.039,.01,hub,'x',.004,8)
    for i in range(6):
        a=i*pi/3
        drum((.249,.086*sin(a),.086*cos(a)),.014,.028,steel,'x',.002,6)
parent=group('FR',(1.017,1.5,.521))
if model=='thar':custom['blue_wheel'](tire_casing,emboss)
else:wheel()
# Apply modifiers and batch by assembly for efficient export
def batch(g):
    bpy.ops.object.select_all(action='DESELECT')
    children=list(g.children)
    for ob in children: ob.select_set(True)
    bpy.context.view_layer.objects.active=children[0]
    bpy.ops.object.convert(target='MESH')
    if len(children)>1:bpy.ops.object.join()
    ob=bpy.context.object
    ob.data.transform(ob.matrix_basis)
    ob.matrix_basis=Matrix.Identity(4)
    ob.name=g.name+'_mesh'
    return ob
tire=batch(parent)
road_wheels=[parent]
spare={'thar':(.102,-2.593,1.477,-pi/2),'kestrel':(.342,-2.586,1.441,-pi/2),'gannet':(0,-1.48,1.498,0),'viper':(0,-1.797,1.554,0)}
for n,x,y,z,angle in [('FL',-1.017,1.5,.521,pi),('RR',1.017,-1.5,.521,0),('RL',-1.017,-1.5,.521,pi),('Spare',*spare[model])]:
    g=group(n,(x,y,z))
    if n=='Spare':g.parent=body
    clone=tire.copy()
    scene.collection.objects.link(clone)
    clone.parent=g
    clone.rotation_euler.z=angle
    if n=='Spare' and model not in ('kestrel','thar'):
        clone.rotation_euler=(Matrix.Rotation(rad(27 if model=='viper' else 0),3,'X')@Matrix.Rotation(-pi/2,3,'Y')).to_euler()
    if n!='Spare':road_wheels.append(g)
# Each disc is part of a road wheel's rotating assembly. The tailgate spare
# shares the rim geometry only. Use two friction faces around the vent vanes.
parent=group('Rotor')
for x in (-.12,-.098):
    lathe('Machined brake track',[(x-.005,.116),(x-.005,.19),(x-.003,.193),
          (x+.004,.193),(x+.005,.19),(x+.005,.116)],steel,64)
for i in range(30):
    a=i*pi/15
    box((-.109,.153*sin(a),.153*cos(a)),(.013,.006,.071),cast,0,(-a,0,0),'Cooling vane')
for r in (.127,.184):
    ring((-.125,0,0),r,.0012,hub)
drum((-.103,0,0),.122,.042,cast,'x',.005,32)
drum((.025,0,0),.081,.22,hub,'x',.009,24)
for i in range(8):
    a=i*pi/4
    fastener((-.127,.114*sin(a),.114*cos(a)),'x',.007)
rotor=batch(parent)
for wheel_group in road_wheels:
    disc=rotor if wheel_group==road_wheels[0] else rotor.copy()
    if disc!=rotor:scene.collection.objects.link(disc)
    disc.parent=wheel_group
    disc.name=wheel_group.name+'Rotor'
    disc.rotation_euler.z=pi if wheel_group.name[1]=='L' else 0
bpy.data.objects.remove(parent,do_unlink=True)
# Keep body components editable in the source. Batch only for the runtime.
bpy.context.preferences.filepaths.save_version=0
bpy.ops.object.select_all(action='DESELECT')
# Keep the workspace file browser relative to the project on other machines.
for screen in bpy.data.screens:
    for area in screen.areas:
        for space in area.spaces:
            if space.type=='FILE_BROWSER' and space.params:
                # Blender saves unused bytes after the end of the directory string.
                space.params.directory=b'/'*len(space.params.directory)
                space.params.directory=b'//'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(root,'blender',model.title()+'.blend'))
g.parent=None
batch(body)
g.parent=body
for moving_group in moving:batch(moving_group)
bpy.ops.export_scene.gltf(filepath=os.path.join(root,'assets',model+'.glb'),export_format='GLB',export_yup=True,export_extras=True)

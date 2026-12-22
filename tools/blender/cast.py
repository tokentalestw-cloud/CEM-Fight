"""Blender 4.3. Build editable armatures, pack the two source drawings per
researcher and export each independently. All design coordinates are Y up."""
import bpy, json, sys
from pathlib import Path
from math import sin, cos, pi, radians
from mathutils import Vector, Euler

source, project, *only = sys.argv[sys.argv.index('--')+1:]
data = json.loads(Path(source).read_text())
art = Path(__file__).resolve().parents[2] / 'assets'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
# Jacket shell, binding, sleeve, trousers, metal hardware
dyes = {
 'xiang':('192942','199cf3','222946','242539','a9c5eb'),
 'fu':('262332','ff821b','32272d','302938','e4a458'),
 'sheng':('425033','9aa54e','76783a','443f42','bdab77'),
 'qi':('602778','ba6cf7','f3e0db','292333','e1b36b'),
 'xuan':('e3d1ad','86bf35','ffe5c6','414337','cfb276'),
 'chi':('3b2b2c','e8a837','edd8c6','382d2c','f9ca70'),
 'min':('263344','00bfc8','e1d2ba','28303e','e0b379'),
 'wei':('21222e','ffc419','ffc122','312c30','ffcd57'),
 'yun':('422433','f06b80','ffdac4','332732','c49686')
}
black,skin,ivory = '171925','f7bc9d','efe9dc'
def linear(c):
    if not isinstance(c,str): return c
    return tuple(((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(c))
def xyz(p): return p[0],-p[2],p[1]
def material(name,img=None):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    tree=m.node_tree
    node=tree.nodes.new('ShaderNodeTexImage' if img else 'ShaderNodeVertexColor')
    if img:
        node.image=bpy.data.images.load(str(art/img))
        node.image.pack()
    else: node.layer_name='Color'
    node.location=(-450,230)
    bsdf=tree.nodes.get('Principled BSDF')
    if img:
        colors=tree.nodes.new('ShaderNodeVertexColor')
        colors.layer_name='Color'
        colors.location=(-760,5)
        node.location=(-810,360)
        mix=tree.nodes.new('ShaderNodeMixRGB')
        mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=1
        mix.location=(-380,300)
        tree.links.new(node.outputs['Color'],mix.inputs[1])
        tree.links.new(colors.outputs['Color'],mix.inputs[2])
        tree.links.new(mix.outputs[0],bsdf.inputs['Base Color'])
    else:
        tree.links.new(node.outputs['Color'],bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value=.74
    return m

def vert(p,b,c,uv=(0,0)):
    V.append(xyz(p)); C.append((*linear(c),1)); UV.append(uv)
    weights.append({b:1} if isinstance(b,str) else b)
    return len(V)-1
def poly(indices,mat=0):
    faces.append(indices); mats.append(mat)
def tube(b,x,z,rows,c,region=None,n=20):
    # Each section has independent width, front/back depth and optional offset.
    # UVs sample the seam measurements in reference.mjs. The hidden back of
    # each garment uses separately modelled folds instead of a second zipper.
    for j,(y,w,d,*shift) in enumerate(rows):
        k=len(V)
        for i in range(n):
            a=2*pi*i/n; u=sin(a)
            uv=(0,0)
            if region is not None:
                top,bt,l,r,l2,r2=data['patterns'][id][region]
                h=(rows[-1][0]-y)/(rows[-1][0]-rows[0][0])
                q=(1-abs(u)) if region==0 else (.5+(.235 if region==2 else .45)*u)
                px=(l+(l2-l)*h)*(1-q)+(r+(r2-r)*h)*q
                uv=(px/W,1-(top+(bt-top)*h)/H)
            vert((x+w*u,y,z+d*cos(a)+(shift[0] if shift else 0)),b(y) if callable(b) else b,c if region is None or cos(a)<.001 else 'ffffff',uv)
            if j:
                v=k+(i+1)%n
                poly((k+i-n,v-n,v,k+i),1 if region is not None and cos(a+pi/n)>0 else 0)
        if not j: poly(tuple(range(k+n-1,k-1,-1)))
    poly(tuple(range(k,k+n)))
def oval(b,p,r,c,n=12):
    x,y,z=p; w,h,d=r
    tube(b,x,z,[(y+sin(a)*h,cos(a)*w,cos(a)*d) for a in (-1.48,-1.04,-.54,0,.54,1.04,1.48)],c,n=n)
def box(b,p,d,c,angles=(0,0,0)):
    # Eight-sided chamfer around the edge, smaller bevel across the end caps.
    x,y,z=[i/2 for i in d]; rot=Euler(angles).to_matrix(); e=min(x,y,z)*.28
    for t in (-y,-y+e,y-e,y):
        k=len(V)
        for i,(u,v) in enumerate(((x-e,z),(x,z-e),(x,-z+e),(x-e,-z),(-x+e,-z),(-x,-z+e),(-x,z-e),(-x+e,z))):
            a=.91 if abs(t)==y else 1
            vert(Vector(p)+rot@Vector((u*a,t,v*a)),b,c)
            if t!=-y:
                j=k+(i+1)%8
                poly((k+i-8,j-8,j,k+i))
        if t==-y: poly(tuple(range(k+7,k-1,-1)))
    poly(tuple(range(k,k+8)))
def line(b,p,q,width,c,depth=None):
    v=Vector(q)-Vector(p)
    box(b,(Vector(p)+Vector(q))/2,(width,v.length,depth or width),c,Vector((0,1,0)).rotation_difference(v.normalized()).to_euler())
def joint(upper,lower,y0,extent):
    def bind(y):
        t=max(0,min(1,.5+(y-y0)/extent))
        return {upper:t,lower:1-t}
    return bind

def head():
    sys.path.insert(0,str(Path(__file__).resolve().parent))
    from xiang import sculpt
    if id=='xiang':return sculpt(vert,poly)
    face_range=sculpt(vert,poly,id)
    for item in data['models'][id]:
        name=item['name']
        if name=='face':continue
        if name=='round' and .33<abs(item['vertices'][0][0])<.38:
            continue # ear cartilage is now part of the head study
        k=len(V)
        hair=name.startswith('hair_')
        cap=name=='round' and item['vertices'][0][0]==0
        for j,(x,y,z,r,g,b,*coord) in enumerate(item['vertices']):
            if cap:
                # Keep the solid inner cap below the sculpted forelock.
                z-=.12*max(0,min(1,z/.23))
            pos=(x*.414,2.078+y*.46,z*.435-.005)
            if hair:
                # Each swept lock follows the fibre direction of a strip
                # in the crown of the character's own front drawing.
                lock=j//99
                u=159+(lock*43)%95+17*cos(j%9*2*pi/9)
                v=24+((j//9)%11)*3.2
                gloss=min(1.08,.48+max(r,g,b)*7)
                vert(pos,'Head',(gloss,gloss,gloss),(u/418,1-v/418))
            else:
                vert(pos,'Head',(r,g,b))
        for tri in item['triangles']:poly(tuple(k+i for i in tri),2 if hair else 0)
        if hair:
            # Two thin tapered ribbons over each existing swept lock.
            # Keep tips separate from the silhouette of the brow.
            src=item['vertices']
            for root in range(0,len(src)-98,99):
                for side in (1,3):
                    for n in range(1,11):
                        t=n/10
                        a=src[root+n*9+side];b=src[root+n*9+side+1]
                        for k in (0,1):
                            w=.34+.19*sin(n*.39+root)+k*.21*(1-t*t)
                            x,y,z=[a[j]+w*(b[j]-a[j]) for j in range(3)]
                            u=164+root%98+9*k
                            vert((x*.421,2.078+y*.468,z*.445-.005),'Head',
                                 (.91,.87,.86),(u/418,1-(31+25*t)/418))
                        h=len(V)-1
                        if n>1:poly((h-3,h-2,h,h-1),2)
    return face_range

def jacket_hood():
    # Fabric draped across the shoulder blades. The centre hangs below the
    # two collar seams. Return the top edge into a deep, dark lining.
    S='Spine'
    rows=[(.0,-.115,'102644'),(.08,-.17,'214778'),(.2,-.219,'284f90'),
          (.32,-.224,'3269a7'),(.44,-.217,'255086'),(.56,-.243,'417bba'),
          (.65,-.241,'245992'),(.74,-.26,'386caa'),(.83,-.264,'2a60a7'),
          (.91,-.249,'469eea'),(.94,-.248,'84ccf7'),(1,-.241,'2479d1'),
          (.97,-.213,'184179'),(.74,-.191,'172d56'),(.7,-.09,'101a34')]
    n=32
    if id!='xiang':
        edge=ivory if id=='xuan' else trim
        fabric=coat if id=='chi' else edge
        rows=[(t,z,black if i in (0,12,13,14) else metal if i==10 else
               edge if i==9 else fabric if i not in (2,5,8) else coat)
              for i,(t,z,c) in enumerate(rows)]
    for j,(t,z,color) in enumerate(rows):
        for i in range(n+1):
            u=i*2/n-1
            x=u*(.224+.024*sin(pi*t))*(1-.12*u**6)
            y=1.64+.215*t+(.135-.081*t)*u*u+.009*sin(7*u+t*5)-.042*u**6
            depth=z+(.128+.027*t)*u*u+.013*sin(12*u+4*t)*sin(t*pi)
            depth+=u**6*(-.048-depth)*.95
            vert((x,y,depth),S,color)
            k=len(V)-1
            if j and i:poly((k-n-2,k-1,k,k-n-1))
    if id!='xiang':return
    # Form a raised shoulder yoke, welt seams and reflective chevrons.
    for s in (-1,1):
        line(S,(s*.153,1.686,-.157),(s*.234,1.732,-.11),.043,'285ca1')
        line(S,(s*.143,1.651,-.153),(s*.192,1.46,-.108),.012,'4480b3')
        line(S,(s*.174,1.292,-.119),(s*.071,1.245,-.152),.018,'247ac5')
        for j in range(2):
            y=1.353+j*.036
            line(S,(s*.149,y,-.148),(s*.19,y+.022,-.115),.012,'59b8df')
        box(S,(s*.153,1.485,-.149),(.058,.076,.018),'506079')
        box(S,(s*.153,1.485,-.16),(.038,.052,.012),'111929')
        box(S,(s*.153,1.486,-.17),(.041,.012,.007),'8ebfe7')
    # The small embroidered wordmark on the approved coat back.
    letters=[['22020020'],['22020020','0121'],['0002112220'],
             ['020020'],['0002122220','0121'],['00021222211101','11212000']]
    for i,paths in enumerate(letters):
        for path in paths:
            coords=[((2.5-i)*.035-(int(path[j])-1)*.012,1.408+int(path[j+1])*.017,-.175) for j in range(0,len(path),2)]
            for a,b in zip(coords,coords[1:]):
                if a!=b:line(S,a,b,.0054,'c6e4ee')

def gloves(s,x,D):
    # Bind the sword hand around the actual grip, keeping the gauntlet
    # cuff on Hand_R. The left palm follows the wrist independently.
    side='R' if s<0 else 'L'
    weapon=id=='wei' or (id=='xiang' and s<0) or (id=='sheng' and s>0)
    palm='Gear_'+side if weapon else D
    oval(D,(x,.999,0),(.056,.054,.059),'192337',12)
    oval(palm,(x+s*.033,.974,.012),(.036,.058,.086),'182035',14)
    # Raised leather welts and inset hard plates follow the metacarpals.
    for u in (-1,1):
        line(palm,(x+s*.066,.986,.012+u*.039),(x+s*.071,.962,.012+u*.054),.005,'445977')
    for i,finger in enumerate(('Index','Middle','Ring','Little')):
        z=.078-.039*i
        y=.952+.004*i
        r=.020-.001*i
        length=1-.032*i
        points=[(x+s*.047,y+.012,z),(x+s*.037,y-.036*length,z),
                (x-s*.017,y-.044*length,z),(x-s*.044,y-.016*length,z),
                (x-s*.041,y+.019*length,z)]
        parent=palm
        for j,(a,b) in enumerate(zip(points,points[1:])):
            # The final fingertip curves round the shaft with the distal bone.
            if j<3:
                key=f'{finger}{j+1}_{side}'
                bone(key,a,points[4] if j==2 else b,parent)
                parent=key
            col=['293852','394457','222739','181e30'][j]
            line(parent,a,b,r*1.82,col)
            oval(parent,b,(r,r*.97,r*.93),col,8)
        base=f'{finger}1_{side}'
        oval(palm,(x+s*.058,y+.014,z),(.016,.019,r*.89),'202d42',10)
        box(base,(x+s*.063,y-.009,z),(.012,.037,r*1.51),'405472', (0,0,-s*.18))
        box(base,(x+s*.07,y-.004,z),(.004,.006,r*1.17),'73b4dc' if i in (0,1) else '7392aa')
        box(f'{finger}2_{side}',(x+s*.014,y-.056*length,z),(.033,.006,r*1.41),'253450',(0,0,.13*s))
    thumb=[(x+s*.018,1.01,.063),(x-s*.029,.995,.084),(x-s*.057,.964,.068),(x-s*.056,.943,.032)]
    bone('Thumb1_'+side,thumb[0],thumb[1],palm)
    bone('Thumb2_'+side,thumb[1],thumb[3],'Thumb1_'+side)
    for j,(a,b) in enumerate(zip(thumb,thumb[1:])):
        segment=('Thumb1_' if j==0 else 'Thumb2_')+side
        line(segment,a,b,.042,'20273a')
        oval(segment,b,(.024,.023,.021),'2c394d',8)
    box(D,(x+s*.072,.996,.016),(.012,.034,.103),'224769' if id=='xiang' else coat)
    box(D,(x+s*.079,.998,.018),(.008,.01,.083),'56c8ff' if id=='xiang' else trim)
    if id in ('fu','sheng'):
        # Reinforced striking plates follow the knuckles of the closed fist.
        for i,name in enumerate(('Index','Middle','Ring','Little')):
            key=name+'1_'+side
            oval(key,(x+s*.07,.954,.079-.039*i),(.023,.03,.021),metal,8)
        box(D,(x+s*.08,.99,.018),(.031,.073,.153),black)
        box(D,(x+s*.098,.99,.018),(.011,.052,.13),trim)
        for i in range(3):
            box(D,(x+s*.105,.99,.06-i*.04),(.006,.036,.016),metal, (.38,0,0))


def harness():
    S='Spine'
    # The back stays readable over the shoulder. Raised welts, two pieces
    # of hardware, a tapered yoke, and the fighter's individual insignia.
    for s in (-1,1):
        line(S,(s*.219,1.735,-.09),(s*.131,1.54,-.15),.034,black)
        line(S,(s*.131,1.54,-.15),(s*.163,1.288,-.11),.032,black)
        line(S,(s*.203,1.691,-.124),(s*.139,1.549,-.162),.009,trim)
        box(S,(s*.135,1.523,-.159),(.053,.073,.013),metal)
        box(S,(s*.135,1.523,-.17),(.037,.047,.009),black)
        line(S,(0,1.293,-.165),(s*.151,1.358,-.132),.018,trim)
        line(S,(s*.151,1.36,-.132),(s*.192,1.41,-.104),.012,metal)
        # Jacket placket and shoulder piping.
        line(S,(s*.052,1.77,.126),(s*.148,1.868,.027),.021,metal)
        line(S,(s*.198,1.77,.087),(s*.229,1.63,.074),.019,trim)
    if id in ('sheng','xuan'):
        for s in (-1,1):
            for y in (1.46,1.676):
                box(S,(s*.103,y,-.392),(.065,.048,.018),metal)
                box(S,(s*.103,y,-.405),(.041,.023,.01),black)
            line(S,(0,1.64,-.386),(s*.078,1.527,-.386),.016,trim)
            line(S,(0,1.528,-.386),(s*.078,1.527,-.386),.016,trim)
        if id=='xuan':
            for s in (-1,1):
                oval(S,(s*.179,1.359,-.264),(.051,.092,.052),'899748')
                box(S,(s*.179,1.43,-.267),(.069,.035,.063),metal)
    if id=='wei':
        for s in (-1,1):
            line(S,(s*.068,1.632,-.231),(-s*.029,1.724,-.242),.027,black)
            line(S,(-s*.029,1.724,-.242),(s*.026,1.757,-.237),.015,metal)
    if id=='min':
        for s in (-1,1):
            line(S,(s*.165,1.309,-.145),(s*.164,1.596,-.157),.016,trim)
            box(S,(s*.16,1.37,-.156),(.039,.072,.025),metal)
    if id in ('qi','chi'):
        for i in range(12):
            a=i*pi/6
            box(S,(.071*cos(a),1.395+.071*sin(a),-.168),(.026,.014,.01),metal,(0,0,a))
    if id=='yun':
        for s in (-1,1):
            for j in (0,1):
                orb=(s*(.108-.031*j),1.413+.046*j,-.165)
                oval(S,orb,(.019,.019,.019),ivory,8)
                line(S,orb,(s*.047,1.403,-.169),.009,trim)
    if id=='fu':
        for s in (-1,1):
            for j in range(3):
                line(S,(s*.069,1.416+.024*j,-.159),(s*.117,1.443+.024*j,-.15),.011,trim)

def body():
    S='Spine'; P='Pelvis'
    if id=='xiang':
        tube(joint('Head',S,1.906,.14),0,-.012,[(1.785,.111,.107),(1.858,.081,.089),
             (1.906,.073,.087),(1.949,.078,.094),(1.995,.09,.091)],'c78568')
    else:
        tube(joint('Head',S,1.895,.14),0,-.019,[(1.78,.113,.117),(1.84,.084,.093),
             (1.889,.071,.084),(1.93,.076,.094),(1.983,.086,.096)],'cf896c')
    tube(P,0,0,[(1.012,.176,.111),(1.08,.21,.147),(1.213,.204,.136)],trousers)
    width=1.17 if id=='sheng' else .94 if girl else 1
    tube(joint(S,P,1.21,.15),0,0,[(y,x*width,r) for y,x,r in [
        (1.175,.209,.156),(1.24,.192,.135),(1.293,.211,.148),(1.33,.201,.146),
        (1.39,.207,.151),(1.5,.224,.16),(1.63,.249,.176),(1.735,.255,.156),(1.79,.237,.13),(1.832,.19,.126),(1.87,.102,.099)]],coat,0,32)
    tube(P,0,0,[(1.161,.22,.153),(1.18,.226,.158),(1.227,.222,.16),(1.235,.21,.153)],black)
    box(P,(0,1.199,.161),(.1,.063,.018),metal)
    box(P,(0,1.199,.174),(.07,.037,.013),black)
    hood=id in ('xiang','fu','wei','yun','xuan','chi')
    if hood:jacket_hood()
    if id!='xiang':
        harness()

    for s in (-1,1):
        if hood:
            line(S,(s*.102,1.782,.117),(s*.18,1.875,-.137),.079,trim if id!='xuan' else ivory)
        if id not in ('xiang','qi'):
            line(S,(s*.071,1.773,.137),(s*.156,1.925,-.043),.075,coat if id=='sheng' else trim,.053)
        if id in ('fu','xiang','yun','wei','min'):
            line(S,(s*.038,1.29,.151),(s*.047,1.61,.176),.022,trim if id!='xiang' else '347bc2')
            line(S,(s*.047,1.61,.176),(s*.104,1.79,.115),.028,coat)
        line(S,(s*.121,1.76,-.137),(s*.163,1.29,-.12),.045,black)
        box(P,(s*.225,1.145,-.021),(.085,.18,.129),coat)
        box(P,(s*.23,1.166,.046),(.064,.046,.024),metal)
        if id=='xiang':
            oval(S,(s*.133,1.829,.136),(.081,.092,.077),black)
            oval(S,(s*.138,1.834,.184),(.066,.073,.04),trim)
            oval(S,(s*.14,1.837,.195),(.058,.065,.038),'11243b')
            for sign in (-1,1):
                line(S,(s*.14,1.86,.234),(s*.14+sign*.021,1.82,.234),.007,'80e5ff')
        if id=='sheng':
            for j in range(3):
                box(S,(s*(.042+j*.085),1.48,.166-j*.012),(.083,.166,.079),'756833')
                box(S,(s*(.042+j*.085),1.524,.205-j*.012),(.078,.045,.02),metal)
        if id in ('min','yun','chi','fu','xuan'):
            box(P,(s*.23,1.03,.067),(.06,.26,.056),trim,(0,0,s*.114))
            box(P,(s*.226,1.107,.09),(.066,.041,.03),metal)
    if girl:
        colors={'chi':('452427','613934'),'wei':('3f2621','572e22'),'xuan':('36201f','492825'),'yun':('291e26','38252d')}[id]
        for s in (-1,1):
            for i in range(6):
                start=1.92
                length=(.42 if id!='yun' else .27)+sin(i*7)*.059
                for j in range(10):
                    t=j/9
                    k=len(V)
                    a=.07+i*.307
                    r=(.155+t*.079)
                    x=s*(r*cos(a)+.019*sin(t*6+i*.84))
                    z=-.073-r*sin(a)-.066*t
                    y=start-t*length
                    for n in range(9):
                        rad=.065*(1-.98*t**3)
                        vert((x+rad*cos(2*pi*n/9),y,z+rad*sin(2*pi*n/9)),{'Head':1-t,'Spine':t},colors[i%2])
                        if j:
                            q=k+(n+1)%9
                            poly((k+n-9,q-9,q,k+n))
    if id in ('xuan','sheng'):
        box(S,(0,1.545,-.204),(.405,.5,.233),'454936')
        box(S,(0,1.565,-.327),(.346,.278,.077),'737443')
        for s in (-1,1):box(S,(s*.104,1.568,-.369),(.042,.34,.029),black)
    for s in (-1,1):
        if id in ('xiang','fu','min','chi','yun'):
            line(S,(s*.226,1.782,-.043),(s*.17,1.696,.128),.043,black)
            line(S,(s*.168,1.702,.127),(s*.137,1.292,.13),.033,'292638')
            box(S,(s*.156,1.568,.162),(.055,.043,.013),metal,(0,0,-s*.096))
            box(S,(s*.156,1.568,.17),(.04,.022,.01),black,(0,0,-s*.096))
        if id in ('xiang','qi','min','chi'):
            line(P,(s*.213,1.127,.07),(s*.16,1.015,.133),.022,metal)
    if id not in ('xuan','sheng'):
        # CEM Lab crest on the back panel
        for s in (-1,1):
            line(S,(0,1.629,-.181),(s*.081,1.495,-.168),.014,ivory)
            line(S,(0,1.496,-.169),(s*.081,1.495,-.168),.014,ivory)
            line(S,(0,1.55,-.176),(s*.035,1.552,-.176),.012,ivory)
        line(S,(0,1.55,-.176),(0,1.5,-.17),.013,ivory)
    if id=='qi':line(S,(0,1.824,.126),(0,1.51,.181),.058,'211b33')
    if id=='chi':
        for i in range(10):
            box(P,(.097*cos(i*.628),1.2+.097*sin(i*.628),.184),(.032,.032,.021),metal)
    if id=='sheng':
        box(S,(0,1.654,.147),(.376,.165,.074),'42442c')
        for j in range(4):box(S,((j-1.5)*.089,1.656,.195),(.078,.136,.04),'78753e')

def tails(s,b):
    length={'xiang':.698,'min':.73,'qi':.745,'chi':.5,'yun':.32,'fu':.27,'xuan':.238,'wei':.19}.get(id)
    if not length:return
    if id=='xiang':
        # Twin split panels. The back seam opens into a V with a bound
        # blue hem. All folds follow the existing left/right hem bones.
        steps=28
        for j,t in enumerate((0,.12,.25,.41,.57,.71,.82,.88,.91,.96,.985,1)):
            for i in range(steps+1):
                u=i/steps
                a=.54+(pi-.54+.24*t-.072*t**5)*u
                fold=(.006+.015*t)*sin(7*pi*u+.58*t)
                r=.242+.095*t+fold
                x=s*r*sin(a)
                z=(.181+.083*t+fold)*cos(a)-t*t*.082
                y=1.244-length*t+.071*t*sin(a*3+.62)**2+.19*t**3*u**8
                color=('4dbeff' if j in (9,10) or i in (1,steps-1) else
                       '2469ad' if j in (8,11) or i in (0,steps) else
                       '254973' if i in (8,19) else '142339' if fold<-.008 else '1b3051')
                vert((x,y,z),{b:t,'Pelvis':1-t},color)
                k=len(V)-1
                if j and i:poly((k-steps-2,k-steps-1,k,k-1)[::s])
        return
    # Bound panels with profile-specific pleats, side slits and lining.
    flare=.103 if id in ('min','qi','chi') else .064
    for j,t in enumerate((0,.07,.21,.39,.56,.76,.86,.91,.966,.991,1)):
        for i in range(25):
            u=i/24
            a=.52+(pi-.52+.13*t)*u
            fold=(.003+.013*t)*sin(7*pi*u+.68*t+s*.22)
            r=.242+flare*t+fold
            x=s*r*sin(a);z=(.185+flare*.74*t+fold)*cos(a)-t*t*.085
            y=1.246-length*t+min(.091,.28*length)*t*sin(a*3+.62)**2+.21*length*u**9*t*t
            binding=metal if i==0 or j==9 else trim if i==1 or j==8 else black if j==10 else coat
            if id=='qi' and abs(abs(i-8)-abs(j-6))==0 and j in (4,5,6,7):
                binding=metal
            vert((x,y,z),{b:t,'Pelvis':1-t},binding)
            f=len(V)-1
            if j and i:poly((f-26,f-25,f,f-1)[::s])
def legs(s,T,K,F):
    x=s*.125
    tube(joint(T,K,.63,.226),x,0,[(.237,.072,.073),(.271,.083,.08),(.306,.089,.09),
        (.32,.106,.104),(.356,.115,.102),(.394,.104,.096),(.421,.114,.107),
        (.541,.102,.105),(.595,.093,.098,.013),(.635,.102,.109,.015),(.691,.109,.115),
        (.709,.103,.107),(.846,.117,.13),(.964,.126,.136),(1.078,.124,.13),(1.13,.106,.113)],trousers,2)
    tube(K,x,0,[(.137,.075,.076),(.288,.075,.079)],skin if id in ('xuan','wei') else black)
    for i in range(2):
        h=.327+i*.079
        line(K,(x-.073,h,-.079),(x+.069,h+.038,-.087),.018,coat)
    if id=='sheng':
        oval(K,(x,.616,.094),(.101,.13,.056),black)
        box(K,(x,.607,.14),(.15,.154,.055),'a89e8e',(-.22,0,0))
    if id in ('xiang','fu','wei','chi'):
        box(T,(x,.918,.118),(.156,.048,.041),black)
        box(T,(x+s*.043,.92,.143),(.046,.046,.016),metal)
    if id in ('fu','chi','xuan','yun','min'):
        x1=x+s*.092
        box(T,(x1,.955,.10),(.094,.224,.065),coat,(.05,0,-s*.07))
        box(T,(x1,1.02,.137),(.098,.068,.021),metal if id=='chi' else trim)
        box(T,(x1,.991,.151),(.029,.067,.015),black)
    if id=='wei':
        line(T,(x+s*.035,1.085,.124),(x-s*.051,.887,.142),.044,trim)
        line(T,(x+s*.042,.925,.142),(x-s*.05,.765,.126),.037,trim)
    tube(F,x,0,[(.012,.102,.181,.07),(.037,.108,.19,.07),(.059,.107,.187,.07)],ivory if id!='sheng' else metal)
    tube(F,x,0,[(.058,.104,.188,.07),(.083,.105,.189,.07),(.111,.102,.177,.063),(.145,.094,.14,.039),
        (.188,.081,.09),(.23,.091,.094),(.25,.086,.089)],coat,3)
    for side in (-1,1):
        box(F,(x+side*.084,.155,-.026),(.018,.098,.112),coat,(.1,.12,0))
        line(F,(x+side*.092,.141,-.071),(x+side*.103,.075,.013),.02,trim)
    for i in range(3):box(F,(x,.127+.023*i,.205-i*.042),(.114,.015,.031),trim,(-.34,0,0))
    box(F,(x,.219,.087),(.098,.057,.031),trim)
    box(F,(x,.221,.104),(.034,.033,.01),black,(0,0,.785))
    for i in (-1,1):
        line(F,(x+i*.092,.067,-.062),(x+i*.092,.137,.047),.026,trim)
def arms(s,A,B,D):
    x=s*shoulder
    tube(joint(A,B,1.415,.156),x,0,[(1.285,.071,.071),(1.316,.092,.091),(1.342,.094,.092),
        (1.36,.085,.085),(1.392,.099,.092),(1.436,.095,.096),(1.46,.084,.089),
        (1.515,.094,.093),(1.55,.103,.098),(1.58,.093,.1),(1.661,.109,.11),
        (1.726,.112,.112),(1.774,.103,.101),(1.803,.082,.084),(1.823,.037,.052)],sleeve,1)
    tube(B,x,0,[(1.018,.05,.052),(1.167,.062,.065),(1.264,.076,.076),(1.341,.068,.068)],skin)
    tube(B,x,0,[(1.285,.084,.084),(1.317,.093,.088)],trim if id in ('fu','wei') else black)
    tube(A,x,0,[(1.516,.099,.1),(1.542,.106,.104)],coat)
    box(A,(x+s*.104,1.667,0),(.018,.102,.102),black,(.785,0,0))
    for sign in (-1,1):line(A,(x+s*.115,1.701,0),(x+s*.115,1.637,sign*.032),.009,ivory)
    line(A,(x+s*.115,1.637,-.032),(x+s*.115,1.637,.032),.009,ivory)
    tube(B,x,0,[(1.01,.072,.081),(1.05,.084,.085),(1.103,.076,.081)],black)
    tube(B,x,0,[(1.054,.084,.086),(1.08,.079,.086)],trim)
    gloves(s,x,D)
def gear(s,G):
    x=s*shoulder
    if id=='xiang' and s<0 or id=='wei':
        # Guard, spine, two bevels and the cutting edge share the hand pivot.
        length=.88 if id=='xiang' else .59
        line(G,(x,.957,-.19),(x,.957,.19),.049,black)
        box(G,(x,.957,.154),(.085,.16,.042),metal,(.2,0,0))
        for j,(t,w,d) in enumerate(((0,.048,.021),(.125,.073,.027),(.85,.041,.013),(1,.001,.001))):
            k=len(V)
            for i,(u,v) in enumerate(((0,w),(d,0),(0,-w),(-d,0))):
                vert((x+u,.96+v+.034*t**3,.163+t*length),G,('77edff' if id=='xiang' else 'fff28a',trim,'f9ffff','1065ae' if id=='xiang' else 'da820e')[i])
                if j:
                    q=k+(i+1)%4;poly((k+i-4,q-4,q,k+i))
        line(G,(x,.957,.177),(x,.975,.165+length*.85),.034,'134065' if id=='xiang' else 'ffbd28')
        for j in range(4):
            box(G,(x,.962,.241+j*.077),(.052,.026,.048),'81f7ff' if id=='xiang' else ivory,(.48,0,0))
    if id=='sheng' and s>0:
        box(G,(x,.807,.182),(.474,1.078,.115),'353747')
        for a in (-1,1):
            box(G,(x+a*.219,.803,.241),(.03,1,.031),metal)
            for i in range(3):box(G,(x,.80+a*(.199+i*.126),.243),(.281,.042,.027),'ffdc3a')
        for sign in (-1,1):
            line(G,(x,.931,.249),(x+sign*.106,.741,.249),.024,ivory)
            line(G,(x,.74,.249),(x+sign*.107,.741,.249),.024,ivory)
            line(G,(x,.807,.249),(x+sign*.047,.807,.249),.016,ivory)
            for y in (.321,1.292):
                box(G,(x+sign*.19,y,.248),(.059,.061,.04),metal)
        line(G,(x,.807,.249),(x,.74,.249),.018,ivory)
    if id=='yun' and s>0:
        box(G,(x,.993,.183),(.244,.03,.315),black,(.43,0,0))
        box(G,(x,1.013,.193),(.204,.018,.275),trim,(.43,0,0))
        for i in range(6):
            a=i*pi/3
            pos=(x+.068*cos(a),1.027-.027*sin(a),.193+.061*sin(a))
            oval(G,pos,(.013,.011,.013),ivory,8)
            line(G,pos,(x,1.027,.193),.006,ivory)
    if id in ('qi','min','xuan') and s>0:
        col={'qi':'57266b','min':'183d50','xuan':'335e32','yun':'602032'}[id]
        for j in (-1,1):
            # Raised leaves, page rules and gilt lettering on the open book.
            for i in range(5):
                k=.114+i*.039
                y=1.027+.315*(k-.174)
                line(G,(x+j*.058,y-.012,k),(x+j*.179,y+.027,k),.006,col)
            box(G,(x+j*.11,.975,.17),(.222,.056,.298),col,(.3,0,j*.33))
            box(G,(x+j*.11,1.002,.182),(.203,.049,.27),ivory,(.3,0,j*.33))
            box(G,(x+j*.11,.975,.32),(.19,.034,.022),metal,(0,0,j*.33))
    if id=='chi':
        for i in range(3):
            mid=Vector((x+s*(.14+i*.093),.944+i*.077,.133))
            rot=Euler((.381,0,-s*(.25+i*.33))).to_matrix()
            k=len(V)
            for j,p in enumerate(((0,.178,0),(0,-.092,0),(.04,0,0),(0,0,-.035),(-.04,0,0),(0,0,.035))):
                vert(mid+rot@Vector(p),G,(ivory,trim,metal,'af6319',metal,'ffdf77')[j])
            for j in range(4):
                poly((k,k+2+j,k+2+(j+1)%4));poly((k+1,k+2+(j+1)%4,k+2+j))
    if id=='yun' or id=='min':
        tube('Pelvis',s*.229,.131,[(.879,.033,.033),(1.018,.033,.033),(1.05,.021,.021)],trim,n=10)
        box('Pelvis',(s*.229,1.055,.131),(.048,.039,.049),metal)
def bone(name,p,q,parent=None):
    b=rig.data.edit_bones.new(name)
    b.head=xyz(p);b.tail=xyz(q)
    if parent:b.parent=rig.data.edit_bones[parent]
def assemble():
    bpy.context.view_layer.objects.active=rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bone('Pelvis',(0,1.081,0),(0,1.239,0))
    bone('Spine',(0,1.239,0),(0,1.888,0),'Pelvis')
    bone('Head',(0,1.888,0),(0,2.33,0),'Spine')
    face_range=head()
    body()
    for s,l in ((1,'L'),(-1,'R')):
        T,K,F,A,B,D,G,H=[name+'_'+l for name in ('Thigh','Calf','Foot','Upper','Fore','Hand','Gear','Hem')]
        x=.125*s
        bone(T,(x,1.081,0),(x,.63,0),'Pelvis')
        bone(K,(x,.63,0),(x,.15,0),T)
        bone(F,(x,.15,0),(x,.15,.21),K)
        x=shoulder*s
        bone(A,(x,1.751,0),(x,1.415,0),'Spine')
        bone(B,(x,1.415,0),(x,1.032,0),A)
        bone(D,(x,1.032,0),(x,.914,0),B)
        bone(G,(x,.957,0),(x,.957,.15),D)
        bone(H,(s*.181,1.19,0),(s*.181,.645,0),'Pelvis')
        legs(s,T,K,F); arms(s,A,B,D); gear(s,G);tails(s,H)
    bpy.ops.object.mode_set(mode='OBJECT')
    mesh=bpy.data.meshes.new(id+' • art')
    mesh.from_pydata(V,[],faces)
    for m in materials:mesh.materials.append(m)
    for p,m in zip(mesh.polygons,mats):
        p.material_index=m;p.use_smooth=True
    uv=mesh.uv_layers.new(name='Drawings')
    for l in mesh.loops:uv.data[l.index].uv=UV[l.vertex_index]
    col=mesh.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='CORNER')
    # The fabric is painted to the side seam. Its edge shares positions
    # but never the white albedo of the neighbouring UV island.
    for poly_ in mesh.polygons:
        for loop in poly_.loop_indices:
            col.data[loop].color=(1,1,1,1) if poly_.material_index==1 else C[mesh.loops[loop].vertex_index]
    mesh.update()
    obj=bpy.data.objects.new(id+' • costume',mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent=rig
    groups={b.name:obj.vertex_groups.new(name=b.name) for b in rig.data.bones}
    for index,items in enumerate(weights):
        for group,value in items.items():
            if value:groups[group].add([index],value,'REPLACE')
    mod=obj.modifiers.new('Pose','ARMATURE');mod.object=rig
    if face_range:
        from expressions import build
        build(obj,*face_range,identity=None if id=='xiang' else id)
    obj.select_set(True)
    return obj

for index,id in enumerate(data['models']):
    if only and id not in only:continue
    bpy.ops.object.select_all(action='DESELECT')
    V,C,UV,faces,mats,weights=[],[],[],[],[],[]
    girl=id in ('xuan','chi','wei','yun')
    shoulder=.33 if id=='sheng' else .267 if girl else .289
    coat,trim,sleeve,trousers,metal=dyes[id]
    portrait=Path(__file__).resolve().with_name('xiang_front.png') if id=='xiang' else Path(__file__).resolve().parent/'faces'/(id+'.jpg')
    materials=[material(id+' • dye'),material(id+' • tailoring',id+'_idle.png'),
               material(id+' • portrait',portrait)]
    W,H=materials[1].node_tree.nodes.get('Image Texture').image.size
    name=f'R{index+1:02}__{id}'
    rig=bpy.data.objects.new(name,bpy.data.armatures.new(name))
    bpy.context.collection.objects.link(rig)
    rig.data.display_type='STICK'
    obj=assemble()
    bpy.ops.export_scene.gltf(filepath=str(art/'researchers'/(id+'.glb')),export_format='GLB',use_selection=True,
        export_animations=False,export_skins=True,export_morph=True,
        export_morph_normal=False,export_try_sparse_sk=True,export_vertex_color='MATERIAL',export_all_vertex_colors=False,
        export_image_format='JPEG', export_jpeg_quality=95)
    if id=='xiang':
        from expressions import preview_material
        preview_material(obj, art/'researchers'/'xiang-expressions.webp')
    if not only:rig.location=((index-4)*1.36,0,0)
bpy.ops.object.select_all(action='DESELECT')
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            view=area.spaces.active
            view.shading.type='MATERIAL'
            view.shading.color_type='TEXTURE'
            view.overlay.show_overlays=False
            view.region_3d.view_distance=2.22 if len(only)==1 else 8.8
            view.region_3d.view_rotation=Euler((radians(85),0,0)).to_quaternion()
            view.region_3d.view_location=Vector((0,0,1.18))
            view.region_3d.view_perspective='ORTHO'
bpy.ops.wm.save_as_mainfile(filepath=str(Path(project).resolve()),compress=True)

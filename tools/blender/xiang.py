"""R03 head study. Local units are pixels on xiang_front.png with the origin
on the centre line. All surfaces deform with the existing Head bone."""
from math import sin, cos, pi, exp, copysign, asin
from mathutils import Vector

def sculpt(vert, poly):
    def point(x,y,z,uv=None,color='ffffff'):
        if uv and uv[1]<300:color='aeafbf'
        tex=((uv[0]+.5)/1254,1-(uv[1]+.5)/1254) if uv else (0,0)
        return vert((x*.000435,2.087+(480-y)*.00039,z*.000426-.009),
                    'Head',color,tex)
    def band(prev,row,mat=2,closed=True):
        if prev:
            for i in range(0 if closed else 1,len(row)):
                poly((row[i-1],row[i],prev[i],prev[i-1]),mat)
        return row
    def mix(keys,x):
        for i in range(1,len(keys)):
            if x<=keys[i][0]:
                a,b=keys[i-1:i+1]
                t=(x-a[0])/(b[0]-a[0])
                return [u+t*(v-u) for u,v in zip(a[1:],b[1:])]
        return keys[-1][1:]
    def bell(dx,dy,w,h):
        return exp(-((dx/w)**2+(dy/h)**2))
    # Each cross-section gives half width, forward projection and nape.
    # Retain jaw depth under the ears and an actual projecting chin in profile.
    sections=[(46,10,0,-5),(160,248,222,-333),(306,324,321,-419),
        (385,326,342,-426),(455,324,333,-421),(510,323,335,-409),
        (570,329,340,-386),(633,320,336,-351),(683,309,333,-297),
        (735,292,340,-242),(793,265,339,-174),(842,231,324,-87),
        (891,185,316,4),(932,137,311,84),(967,90,291,160),(995,8,247,237)]
    prev=[]
    for j in range(59):
        y=46+949*j/58
        rx,f,b=mix(sections,y)
        row=[]
        for i in range(84):
            a=2*pi*i/84
            x=rx*sin(a)
            side=abs(x)
            z=f-(f-b)*((1-cos(a))/2)**1.22
            if cos(a)>0:
                z+=42*bell(x,y-553,49,112)+62*bell(x,y-637,58,46)
                z+=23*bell(side-56,y-654,34,26)-9*bell(side-47,y-675,21,13)
                z+=12*bell(side-135,y-422,113,36)-21*bell(side-142,y-480,92,43)
                z+=22*bell(side-185,y-585,90,69)-16*bell(side-141,y-752,40,53)
                z+=16*bell(x,y-745,118,22)+19*bell(x,y-819,90,26)
                z-=7*bell(x,y-852,95,23)
            edge=min(269,rx*.88)
            px=max(-edge,min(edge,x))
            center=637+7*bell(0,y-749,1,156)
            # Clamp to the inside of the illustrated jaw. The back under the
            # hair samples the side of the face, never a second set of eyes.
            if cos(a)<0: px=copysign(edge,x)
            row.append(point(x,y,z,(center+px,min(y,950))))
        prev=band(prev,row)
        if j in (0,58):poly(tuple(row[::1 if j==0 else -1]),2)

    # The outer ear curls around a recessed bowl with a raised inner fold.
    # The near rim projects slightly forwards so the lobe meets the jaw.
    for s in (-1,1):
        prev=[]
        for r,depth in [(0,310),(.72,315),(.96,329),(1,345),(.93,361),
                        (.8,376),(.68,373),(.57,352),(.42,366),(.3,355),(.03,344)]:
            row=[]
            for i in range(36):
                a=2*pi*i/36
                u=r*sin(a)
                v=r*cos(a)
                x=s*(depth-16*v-24*u)
                z=-12+63*u+14*v
                row.append(point(x,611+97*v,z,((990 if s>0 else 277)-s*30*u,619+65*v)))
            prev=band(prev,row[::s])
        poly(tuple(prev),2)

    # Hair volume and individual swept locks. The front samples the illustrated
    # fringe directly. Side and back locks sample hair-only strips near the crown.
    def hair(a,t,extra=0):
        ca=cos(a)
        edge=319+179*(1-ca)+98*max(0,-ca)+22*sin(5*a+.3)
        if ca>0:edge+=99*exp(-((abs(sin(a))-.91)/.09)**2)
        phi=t*(pi/2+asin((edge-363)/494))
        r=sin(phi)
        return (382*r*sin(a)+extra*sin(a),363-494*cos(phi),
                -41+419*r*ca+extra*ca)
    prev=[]
    for j in range(28):
        row=[]
        for i in range(80):
            a=2*pi*i/80
            x,y,z=hair(a,(j+.06)/27.06)
            row.append(point(x,y,z,(625+218*sin(a),50+204*j/27)))
        prev=band(prev,row)
    # Turn the edge inwards into the skull, using the same hair material.
    for inner in (.94,.8,.61):
        row=[]
        for i in range(80):
            a=2*pi*i/80
            x,y,z=hair(a,1)
            row.append(point(x*inner,y+(1-inner)*115,z*inner,(623+163*sin(a),215)))
        prev=band(prev,row)
    for count,offset,top in ((44,.0,.084),(33,.066,.28)):
        for i in range(count):
            a=i*2*pi/count+offset
            front=cos(a)>.55
            length=(.891 if offset else 1.03)+.074*sin(13*a)+.041*sin(7*a+.61)
            if front:length+=.067
            prev=[]
            for j in range(16):
                t=j/15
                p=top+(length-top)*t
                sweep=.165*(1-t)+.072*sin(t*pi*1.3+i*.65)-.113*sin(a*3.2+.66)*(1-t*t)
                width=(.096 if offset else .124)*(1-.985*t**4)
                row=[]
                for n in range(7):
                    k=n/3-1
                    amp=(13 if offset else 4)+sin(t*pi)*17+(1-k*k)*12
                    x,y,z=hair(a+sweep+width*k,p,amp)
                    # Follow strands from root to tapered point without
                    # sampling the background, brow or forehead.
                    u=577+145*sin(a*3.3)+k*35*(1-.81*t**4)+35*(1-t)
                    v=67+168*t+24*sin(a)
                    row.append(point(x,y,z,(u,v)))
                prev=band(prev,row,2,False)
    # Thin independent frames with a curved bridge, hinge and temple.
    def curve(points,radius,color,closed=False):
        points=list(map(Vector,points))
        prev=[]
        for i,p in enumerate(points):
            before=points[i-1] if i or closed else p
            after=points[(i+1)%len(points)] if i+1<len(points) or closed else p
            tangent=(after-before).normalized()
            ref=Vector((0,0,1)) if abs(tangent.z)<.9 else Vector((0,1,0))
            u=tangent.cross(ref).normalized()
            v=u.cross(tangent)
            row=[]
            for k in range(8):
                theta=pi*k/4
                q=p+radius*(u*cos(theta)+v*sin(theta))
                row.append(point(*q,color=color))
            if not i:first=row
            prev=band(prev,row,0)
        if closed:band(prev,first,0)
    for s in (-1,1):
        def power(v):return copysign(abs(v)**.68,v)
        rim=[]
        for i in range(56):
            a=2*pi*i/56
            u,v=power(cos(a)),power(sin(a))
            rim.append((s*(144+125*u),488+75*v+2*u,359-51*u-13*u*u-6*v))
        curve(rim,8.2,'211c23',True)
        curve([(s*267,469,297),(s*296,467,281),(s*327,470,198),
               (s*346,475,73),(s*353,482,8),(s*350,517,-36)],8.9,'201d25')
        curve([(s*287,467,286),(s*294,466,281)],9.4,'b89968')
    curve([(-24,466,397),(-12,461,400),(0,460,401),(12,461,400),(24,466,397)],7.1,'231e25')

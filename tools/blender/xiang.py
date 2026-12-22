"""R03 head study. Local units are pixels on xiang_front.png with the origin
on the centre line. All surfaces deform with the existing Head bone."""
from math import sin, cos, pi, exp, copysign, asin
from mathutils import Vector

# Front drawing landmarks in the 418px source tiles: centre line, eyes,
# nose, mouth, chin and spacing; then cheek width, jaw taper and nose depth.
faces={
    'fu':    (226,204,281,320,397,55,1.035,.98,.99),
    'sheng': (222,198,268,312,399,57,1.09,1.045,1.04),
    'qi':    (226,188,258,305,391,56,1.038,.995,.96),
    'xuan':  (223,190,262,307,386,57,1.015,.94,.82),
    'chi':   (226,190,260,305,385,59,1.01,.96,.87),
    'min':   (225,186,266,310,394,57,1.065,1.035,1.07),
    'wei':   (215,194,271,314,392,56,1.016,.945,.88),
    'yun':   (224,194,270,312,391,58,1.02,.965,.87)
}

def sculpt(vert, poly, identity=None):
    if identity:
        cx,eye,nose,mouth,chin,spacing,width,jaw,bridge=faces[identity]
    def point(x,y,z,uv=None,color='ffffff'):
        if identity:
            taper=max(0,min(1,(y-605)/310))
            x*=width*(1+(jaw-1)*taper)
            tex=((uv[0]+.5)/418,1-(uv[1]+.5)/418)
            return vert((x*.000423,2.087+(480-y)*.000378,z*.000426-.009),
                        'Head',color,tex)
        if uv and uv[1]<300:color='e1e6f1'
        tex=((uv[0]+.5)/1254,1-(uv[1]+.5)/1254) if uv else (0,0)
        return vert((x*.000423,2.092+(480-y)*.000389,z*.000426-.009),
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
    sections=[(46,10,0,-5),(160,235,217,-317),(306,311,315,-408),
        (385,313,335,-419),(455,314,328,-415),(510,316,334,-409),
        (570,321,333,-386),(633,310,334,-351),(683,301,337,-297),
        (735,283,341,-241),(793,261,343,-154),(842,229,322,-62),
        (891,186,323,19),(932,148,317,104),(967,102,302,166),(985,69,288,199),(995,12,251,237)]
    prev=[]
    start=None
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
                z+=46*bell(x,y-551,44,112)+64*bell(x,y-637,56,46)
                z+=21*bell(side-53,y-655,31,24)-9*bell(side-47,y-675,21,13)
                z+=12*bell(side-135,y-405,113,36)-18*bell(side-138,y-480,92,43)
                z+=17*bell(side-184,y-600,94,74)-13*bell(side-134,y-765,40,53)
                z+=17*bell(x,y-746,117,22)+20*bell(x,y-827,88,24)
                z-=7*bell(x,y-852,95,23)
            edge=min(266,rx*.89)
            px=max(-edge,min(edge,x))
            # Register brow, pupils, nose tip and smile independently. Keep
            # texture landmarks separate from the physical eye/glasses plane.
            center=626+3*bell(0,y-747,1,128)
            py=mix([(46,123),(300,354),(407,463),(480,536),(637,699),
                    (675,738),(753,802),(821,882),(948,991),(995,1004)],y)[0]
            # Clamp to the inside of the illustrated jaw. The back under the
            # hair samples the side of the face, never a second set of eyes.
            if cos(a)<.65:
                # Allow a small amount of texture travel along the cheeks.
                px=copysign(rx*.759934+(edge-rx*.759934)*sin((.65-cos(a))*2.41661),x)
                if cos(a)<0: px=copysign(edge*(.88+.12*cos(cos(a)*1.08)),x)
            if identity:
                # Wrap only as far as clear cheek skin. The lower jaw
                # converges within the chin, away from neck and background.
                z+=(bridge-1)*(46*bell(x,y-551,44,112)+64*bell(x,y-637,56,46))*max(0,cos(a))
                py=mix([(46,48),(380,eye-43),(480,eye),(675,nose),
                        (782,mouth),(938,chin-17),(995,chin-8)],y)[0]
                edge=min(102,rx*.34)
                px=copysign(min(edge,abs(px)*spacing/135),x)
                if cos(a)<.51: px=copysign(edge,x)
                row.append(point(x,y,z,(cx+px,py)))
            else:
                row.append(point(x,y,z,(center+px*.972,py)))
        if j==0:start=row[0]
        prev=band(prev,row)
        if j in (0,58):poly(tuple(row[::1 if j==0 else -1]),2)

    face_range=(start,prev[-1]+1)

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
                if identity:
                    row.append(point(x,597+104*v,z,(cx+s*(87-8*u),eye+46+21*v),
                                     'e99e93' if r<.6 else 'ffe4cf'))
                else:
                    row.append(point(x,597+104*v,z,((967 if s>0 else 292)-s*17*u,663+49*v)))
            prev=band(prev,row[::s])
        poly(tuple(prev),2)

    if identity:return face_range

    # Hair volume and individual swept locks. The front samples the illustrated
    # fringe directly. Side and back locks sample hair-only strips near the crown.
    def hair(a,t,extra=0):
        ca=cos(a)
        edge=207+255*(1-ca)+47*max(0,-ca)+21*sin(5*a+.3)
        if ca>0:edge+=114*exp(-((abs(sin(a))-.91)/.09)**2)
        phi=t*(pi/2+asin((edge-357)/432))
        r=sin(phi)
        extra+=(sin(6*a+phi)*8+sin(11*a-1.8*phi)*4)*r
        # Short temple hairs lie on the sides instead of projecting over the eye.
        tuck=max(0,t-.85)**2*620*max(0,ca)
        return (368*r*sin(a)+extra*sin(a),357-432*cos(phi),
                -39+404*r*ca+extra*ca-tuck)
    prev=[]
    for j in range(28):
        row=[]
        for i in range(80):
            a=2*pi*i/80
            x,y,z=hair(a,(j+.06)/27.06)
            row.append(point(x,y,z,(625+162*sin(a),106+113*j/27)))
        prev=band(prev,row)
    # Turn the edge inwards into the skull, using the same hair material.
    for inner in (.94,.8,.61):
        row=[]
        for i in range(80):
            a=2*pi*i/80
            x,y,z=hair(a,1)
            row.append(point(x*inner,y+(1-inner)*115,z*inner,(623+163*sin(a),215)))
        prev=band(prev,row)
    for count,offset,top in ((52,.0,.084),(41,.066,.28)):
        for i in range(count):
            a=i*2*pi/count+offset
            front=cos(a)>.55
            length=(.95 if offset else 1.052)+.062*sin(13*a)+.046*sin(7*a+.61)
            if front:length+=.115+.034*exp(-(sin(a)/.25)**2)
            prev=[]
            for j in range(16):
                t=j/15
                p=top+(length-top)*t
                sweep=.26*(1-t)+.085*sin(t*pi*1.3+i*.65)-.16*sin(a*3.2+.66)*(1-t*t)
                width=(.084 if offset else .099)*(1-.989*t**2.4)
                row=[]
                for n in range(7):
                    k=n/3-1
                    amp=(10 if offset else 3)+sin(t*pi)*15+(1-k*k)*10+7*sin(a*31)*t
                    x,y,z=hair(a+sweep+width*k,p,amp)
                    # Follow strands from root to tapered point without
                    # sampling the background, brow or forehead.
                    u=577+145*sin(a*3.3)+k*35*(1-.81*t**4)+35*(1-t)
                    v=108+115*t+12*sin(a)
                    row.append(point(x,y,z,(u,v)))
                prev=band(prev,row,2,False)
    # Tapered wisps around the forehead break up the silhouette at close range.
    for i in range(37):
        a=(i-18)*.043
        prev=[]
        for j in range(8):
            t=j/7
            row=[]
            for side in (-1,1):
                arc=a+.13*(1-t)*sin(i*.35)+side*(.018-.017*t)
                x,y,z=hair(arc,.84+t*(.303+.053*sin(i*4.3)),11+sin(i*3.63)*5)
                row.append(point(x,y,z,(545+sin(i*2.4)*83+side*9,130+65*t)))
            prev=band(prev,row,2,False)
    # A short second whorl and layered, tapered nape locks. Keep all
    # roots embedded in the hair cap and clear of the temples and frames.
    for layer,count in enumerate((33,27)):
        for i in range(count):
            a=1.72+(i+.5)*2.84/count
            start=.43+.145*layer+.042*sin(13*a)
            end=.905+.111*layer+.035*sin(23*a)+.022*cos(17*a)
            prev=[]
            for j in range(10):
                t=j/9
                sweep=.22*(1-t)*sin(2*a-.6)+.045*sin(4*t+i*.34)*t
                row=[]
                for k in (-1,-.3,.3,1):
                    arc=a+sweep+k*(.07-.067*t*t)
                    off=4+sin(t*pi)*19+layer*6+5*(1-abs(k))+5*sin(i*.84)
                    x,y,z=hair(arc,start+(end-start)*t,off)
                    row.append(point(x,y,z,(603+124*cos(a*9)+29*k+16*t,91+117*t+8*sin(i))))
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
        def power(v):return copysign(abs(v)**.95,v)
        rim=[]
        for i in range(56):
            a=2*pi*i/56
            u,v=power(cos(a)),power(sin(a))
            rim.append((s*(153+(126-9*v)*u),518+105*v-5*u,360-48*u-8*u*u-7*v))
        curve(rim,5.2,'463941',True)
        curve([(s*272,472,310),(s*294,470,289),(s*331,463,189),
               (s*346,470,69),(s*353,474,8),(s*350,505,-36)],6.4,'28232c')
        curve([(s*288,472,296),(s*295,471,287)],7.6,'bca38c')
        # Nose pad supports sit behind the inner edges of the wire rims.
        curve([(s*28,496,400),(s*39,515,385),(s*42,534,374)],3.6,'a69280')
    curve([(-30,487,402),(-18,478,408),(0,475,412),(18,478,408),(30,487,402)],5.2,'48353a')
    return face_range

"""R03 facial shape keys. Rig-local face coordinates match xiang.sculpt."""
from math import exp

def build(obj, start, end, identity=None):
    basis = obj.shape_key_add(name='Basis', from_mix=False)
    focus, blink, cry, pain = [obj.shape_key_add(name=n, from_mix=False)
                              for n in ('Focus', 'Blink', 'Kiai', 'Flinch')]
    for i in range(start,end):
        # Blender coordinates are (right, -forward, up). Exclude the back
        # of the skull, and never bind any hair, ear, or frame to these keys.
        vx,vy,vz = basis.data[i].co
        if vy > -.024:
            continue
        x = abs(vx/.000423)
        y = 480-(vz-2.087)/.000378 if identity else 480-(vz-2.092)/.000389
        side = 1 if vx > 0 else -1
        def patch(cx,cy,w,h):
            return exp(-(((x-cx)/w)**2+((y-cy)/h)**2))
        brow=patch(95,410,110,42)
        upper=patch(135,461,80,24)
        lower=patch(135,508,80,20)
        cheek=patch(178,590,91,86)
        corner=patch(123,756,55,54)
        lip=patch(0,823,122,44)
        # Deliberately let jaw motion fade behind the cheek. The temple,
        # earpieces and cranium do not move when the mouth opens.
        jaw=min(1,max(0,(y-760)/134)) * min(1,max(0,(-vy-.024)/.052))
        def offset(key,right,forward,up):
            co=key.data[i].co
            co.x+=side*right*.000423
            co.y-=forward*.000426
            co.z+=up*.000389
        offset(focus,-8*corner-4*brow,5*brow-5*cheek,-11*corner-8*brow+3*lip)
        offset(blink,0,6*upper+3*lower,-13*upper+6*lower)
        offset(cry,-15*corner,7*brow-18*jaw,-11*brow-36*jaw-13*lip-6*corner)
        offset(pain,4*corner,9*cheek+4*brow,11*cheek-13*brow-8*upper+7*lower+6*lip)


def preview_material(obj, atlas_path):
    """Connect the same shape sliders to a packed atlas in Blender only.

    Called after GLB export. Use native drivers, no scripts on file open.
    Three.js computes the masks per fragment instead of storing extra attributes.
    """
    import bpy
    mesh = obj.data
    tree = mesh.materials[2].node_tree
    source = tree.nodes['Image Texture']
    multiply = source.outputs[0].links[0].to_socket
    image = bpy.data.images.load(str(atlas_path))
    image.pack()

    def node(kind, x, y):
        item = tree.nodes.new('ShaderNode' + kind)
        item.location = x, y
        return item

    def mask(dx, dy, width, height, start=.69):
        radius = ((dx / width)**2 + (dy / height)**2)**.5
        u = min(1, max(0, (1-radius)/(1-start)))
        return u*u*(3-2*u)

    # Store the face and eyelid masks in separate channels on the UV corners.
    masks = mesh.color_attributes.new(name='Expression regions', type='BYTE_COLOR', domain='CORNER')
    uv = mesh.uv_layers['Drawings']
    for i, coord in enumerate(uv.data):
        x, y = coord.uv
        x, y = x*1254-626, (1-y)*1254-536
        ex = abs(x)-131
        face = max(mask(ex,y+36,134,113), mask(x-2,y-290,185,121))
        lids = mask(ex,y-2,111,61,.66)
        masks.data[i].color=(face,lids,0,1)

    source.location=(-2370,760)
    coords=node('TexCoord',-2580,120)
    regions=node('VertexColor',-1970,810)
    regions.layer_name=masks.name
    channels=node('SeparateColor',-1760,810)
    link=tree.links.new
    link(regions.outputs[0],channels.inputs[0])
    result=source.outputs['Color']
    for i, (key, cx, cy, sx, sy) in enumerate([
        ('Focus',315,294,.533,.551), ('Kiai',942,293,.528,.59),
        ('Flinch',315,934,.53,.50), ('Blink',942,938,.52,.54)
    ]):
        y=360-386*i
        transform=node('VectorMath',-2300,y)
        transform.operation='MULTIPLY_ADD'
        transform.inputs[1].default_value=(sx,sy,1)
        transform.inputs[2].default_value=((cx-626*sx)/1254,1-(cy+718*sy)/1254,0)
        link(coords.outputs['UV'],transform.inputs[0])
        tex=node('TexImage',-2090,y)
        tex.image=image
        tex.label=key
        link(transform.outputs[0],tex.inputs[0])
        strength=node('Math',-1750,y)
        strength.operation='MULTIPLY'
        link(channels.outputs[1 if key=='Blink' else 0],strength.inputs[0])
        driver=strength.inputs[1].driver_add('default_value').driver
        driver.type='AVERAGE'
        var=driver.variables.new()
        var.type='SINGLE_PROP'
        target=var.targets[0]
        target.id_type='KEY'
        target.id=mesh.shape_keys
        target.data_path=mesh.shape_keys.key_blocks[key].path_from_id('value')
        mix=node('MixRGB',-1540+i*175,y)
        mix.label=key
        link(strength.outputs[0],mix.inputs[0])
        link(result,mix.inputs[1])
        link(tex.outputs['Color'],mix.inputs[2])
        result=mix.outputs[0]
    link(result,multiply)

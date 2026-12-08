#!/usr/bin/env python3
"""Draw original flat-color R03 preview garments; each layer is a replaceable atlas cell."""
from pathlib import Path
import json
import math
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "assets/r03-skins"
DATA = ROOT / "deployment/duel/rig-review/skins"
ART.mkdir(exist_ok=True)
ORIGINAL = json.loads((DATA / "original.json").read_text())
HEAD = [layer for layer in ORIGINAL["layers"] if layer["slot"] == "head"]


class Sheet:
    def __init__(self):
        self.image = Image.new("RGBA", (1024, 512))
        self.layers = []
        self.x = self.y = 2
        self.row = 0

    def add(self, name, slot, order, shapes, **extra):
        points = [p for poly, _ in shapes for p in poly]
        x0, y0 = (math.floor(min(p[i] for p in points)) - 2 for i in (0, 1))
        w = math.ceil(max(p[0] for p in points)) - x0 + 2
        h = math.ceil(max(p[1] for p in points)) - y0 + 2
        if self.x + w + 2 > self.image.width:
            self.x, self.y, self.row = 2, self.y + self.row + 4, 0
        if self.y + h + 2 > self.image.height:
            raise ValueError("prototype atlas overflow")
        cell = Image.new("RGBA", (w * 2, h * 2))
        draw = ImageDraw.Draw(cell)
        for poly, fill in shapes:
            polygon = [((x - x0) * 2, (y - y0) * 2) for x, y in poly]
            draw.polygon(polygon, fill, outline="#191d29", width=2)
        self.image.paste(cell.resize((w, h), Image.Resampling.LANCZOS), (self.x, self.y))
        self.layers.append(dict(id=name, slot=slot, source="sheet",
                                crop=[self.x, self.y, w, h], pivot=[-x0, -y0],
                                order=order, **extra))
        self.x += w + 4
        self.row = max(self.row, h)

    def save(self, key, label, kind="skin", **extra):
        filename = f"r03-{key}.png"
        self.image.crop((0, 0, self.image.width, self.y + self.row + 2)).save(ART / filename)
        manifest = dict(id=key, label=label, kind=kind, prototype=True,
                        sources={"sheet": f"r03-skins/{filename}"}, layers=self.layers, **extra)
        if kind == "skin":
            manifest["sources"]["approved"] = "xiang_action.png"
            manifest["layers"] += HEAD
        (DATA / f"{key}.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")


def limb(end, radius, color, light):
    x, y = end
    length = math.hypot(x, y)
    nx, ny = -y * radius / length, x * radius / length
    return [([(-nx, -ny), (nx, ny), (x + nx * .8, y + ny * .8),
              (x - nx * .8, y - ny * .8)], color),
            ([(0, 0), (x, y), (x + nx * .55, y + ny * .55), (nx * .75, ny * .75)], light)]


def outfit(campus):
    s = Sheet()
    suit, seam = ("#243a70", "#42609b") if campus else ("#244f42", "#538369")
    pants, pleat = ("#444955", "#727785") if campus else ("#533834", "#87604a")
    metals = "#d8bd85" if campus else "#ebc274"
    for slot, end, radius, order in [
        ("backUpper", (-157, 65), 22, 0), ("backLower", (-61, 35), 15, 10),
        ("frontUpper", (82, 27), 23, 30), ("frontLower", (10, 89), 17, 40),
    ]:
        s.add(slot, slot, order, limb(end, radius, pants, pleat))
    for slot, order in [("backBoot", 20), ("frontBoot", 50)]:
        height = 43 if campus else 55
        s.add(slot, slot, order, [
            ([(-22, -10), (22, -10), (26, height - 12), (46, height - 5),
              (49, height + 8), (-26, height + 8), (-28, height - 8)], "#262332" if campus else "#5f3a28"),
            ([(-26, height), (48, height), (49, height + 8), (-26, height + 8)], "#ded8d0" if campus else "#be9860"),
        ], offset=[0, 18 - (height-43)] if slot=="frontBoot" else [0, 26 - (height-43)])
    s.add("rearSleeve", "backArmUpper", 60, limb((-60, 30), 19, suit, seam))
    s.add("rearForearm", "backArmLower", 70, limb((-41, 22), 13, suit, seam))
    s.add("rearPalm", "backHand", 75, [([(-20, 2),(-12, -9),(7,-10),(13,7),(-8,13)], "#d9ad8e")])
    torso = [(-63,-126),(-11,-154),(54,-144),(91,-120),(67,-39),(54,6),
             (24,23),(-32,18),(-63,-4),(-45,-70)]
    s.add("jacket" if campus else "tunic","torso",80,[(torso,suit),
            ([(-48,-119),(-11,-148),(30,-140),(13,-72),(-12,-36),(-21,-111)], "#f5ecdb" if campus else "#845437"),
            ([(-4,-119),(6,-121),(11,-108),(-2,-50),(-13,-62)], "#c44857" if campus else metals),
            ([(-47,-27),(48,-29),(51,-15),(-46,-12)], seam if campus else "#473026"),
            ([(26,-109),(46,-110),(44,-91),(28,-87)],metals)])
    if campus:
        s.add("satchel","coat",84,[([(-85,-134),(-54,-141),(-38,-94),(-49,-19),(-88,-17),(-100,-31),(-103,-92)],"#a0714c"),
            ([(-100,-82),(-43,-86),(-47,-62),(-97,-57)],"#cf9c64")])
    else:
        s.add("capeLining","cape", -10,[([(-55,-147),(22,-142),(-42,-110),(-64,10),
            (-105,121),(-174,165),(-160,49),(-121,-30)], "#a76b44")])
        s.add("capeOuter","cape",-9,[([(-62,-150),(13,-140),(-43,-119),(-79,-9),
            (-125,125),(-199,149),(-166,43),(-123,-30)],"#225e50"),
            ([(-199,149),(-125,125),(-109,103),(-192,130)],metals)])
    s.add("sleeve","armUpper",100,limb((94,1),19,suit,seam))
    s.add("cuff","armLower",110,limb((90,6),12,suit,seam)+
        [([(55,-12),(80,-10),(82,16),(58,15)],"#eee6dc" if campus else "#ad8557")])
    s.add("palm","hand",130,[([(-27,-11),(-3,-14),(14,-7),(16,8),(6,15),(-25,11)],"#d9ad8e" if campus else "#65422f")])
    bones = [] if campus else [dict(id="cape",parent="torso",offset=[-5,0],factor=0.82,limit=14)]
    s.save("campus" if campus else "adventure","校園制服｜原型" if campus else "奇幻冒險服｜原型",bones=bones)


outfit(True)
outfit(False)
sword=Sheet()
sword.add("ironSword","blade",120,[
    ([(-33,-6),(5,-7),(5,7),(-33,7)],"#674531"),
    ([(-10,-20),(5,-21),(12,20),(-5,19)],"#cfa36d"),
    ([(6,-10),(148,-18),(199,-15),(163,9),(9,13)],"#b6c6d1"),
    ([(15,2),(175,-12),(199,-15),(163,9),(9,13)],"#637b92")])
sword.save("iron","鐵製長劍｜原型","weapon")
pin=Sheet()
pin.add("pin","torso",135,[([(28,-113),(46,-111),(50,-96),(35,-85),(23,-99)],"#f7be56"),
                         ([(35,-106),(43,-99),(35,-92),(28,-99)],"#e45f60")])
pin.save("pin","研究員徽章｜原型","accessory")

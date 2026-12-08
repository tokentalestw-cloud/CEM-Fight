"""Create R01 review manifests from approved action art and a rescue-kit overlay."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
destination = root / "deployment/duel/rig-review/skins"
parts = [
    ("backUpper", (245,246), [(165,151),(206,161),(206,199),(136,240),(104,232),(85,214)]),
    ("backLower", (115,302), [(102,204),(124,219),(89,248),(53,265),(31,253),(53,226)]),
    ("backBoot", (44,375), [(35,241),(61,251),(46,275),(44,304),(0,305),(0,281)]),
    ("frontUpper", (314,241), [(191,155),(255,142),(298,156),(319,174),(303,197),(272,205),(247,194),(202,193)]),
    ("frontLower", (429,241), [(289,162),(318,169),(339,233),(329,255),(305,253),(289,218),(278,198)]),
    ("frontBoot", (443,379), [(295,233),(331,234),(335,273),(366,284),(368,305),(288,305)]),
    ("backArmUpper", (259,110), [(194,52),(198,88),(166,124),(138,128),(120,104),(139,78)]),
    ("backArmLower", (201,153), [(123,105),(145,100),(169,117),(177,134),(164,148),(132,139)]),
    ("backHand", (243,183), [(152,111),(180,110),(198,125),(196,145),(157,150)]),
    ("torso", (285,224), [(176,61),(218,39),(244,54),(265,77),(269,128),(248,169),(210,178),(166,172),(149,146)]),
    ("coat", (285,224), [(126,146),(191,131),(199,167),(153,224),(121,245),(84,224),(108,183)]),
    ("armUpper", (371,100), [(251,49),(310,48),(333,60),(328,87),(273,107),(250,102)]),
    ("armLower", (449,93), [(315,45),(369,48),(386,52),(382,76),(334,86),(312,83)]),
    ("hand", (542,91), [(374,47),(419,47),(420,76),(399,83),(371,79)]),
    ("head", (335,108), [(218,0),(287,0),(286,51),(272,70),(246,88),(224,78),(213,40)]),
]
source = Image.open(root / "assets/fu_action.png")
w, h = source.size
layers = []
for order, (slot, anchor, polygon) in enumerate(parts):
    mask = [(round(x*w/420),round(y*h/305)) for x,y in polygon]
    x = min(p[0] for p in mask)
    y = min(p[1] for p in mask)
    layers.append(dict(id=slot, slot=slot, source="approved",
        crop=[x,y,max(p[0] for p in mask)-x,max(p[1] for p in mask)-y],
        pivot=[anchor[0]-x,anchor[1]-y], order=order*10,
        mask=[[a-x,b-y] for a,b in mask]))

overlay = Image.new("RGBA", (220, 206))
draw = ImageDraw.Draw(overlay)
# Long split rescue vest with reflective edge, chest closure and pockets.
draw.polygon([(60,7),(110,23),(151,8),(192,53),(166,106),(176,190),
    (132,201),(111,163),(89,197),(45,201),(60,108),(27,55)],
    fill="#80371d",outline="#2a1b17",width=4)
draw.polygon([(59,17),(107,43),(111,139),(58,165),(60,107),(36,58)],fill="#e78632")
draw.polygon([(149,18),(116,45),(117,139),(168,163),(161,108),(182,57)],fill="#ce6527")
draw.line([(110,41),(113,147)],fill="#181c21",width=7)
draw.line([(50,124),(107,112)],fill="#f4c782",width=9)
draw.line([(119,111),(168,123)],fill="#f4c782",width=9)
for rect in [(56,76,91,103),(132,73,162,100),(57,141,91,169),(133,140,165,168)]:
    draw.rounded_rectangle(rect,radius=4,fill="#302b28",outline="#ffc180",width=2)
texture=root/"assets/r03-skins/r01-rescue.png"
overlay.save(texture)
for variant,label in [("field","橘黑戰鬥服｜切片原型"),("rescue","橘黑救援長背心｜原型")]:
    sources={"approved":"fu_action.png"}
    attachments=layers[:]
    if variant=="rescue":
        sources["vest"]="r03-skins/r01-rescue.png"
        attachments.append(dict(id="rescueVest",slot="torso",source="vest",crop=[0,0,220,206],
            pivot=[105,145],order=95,scale=[.8,.8]))
    manifest=dict(id="fu-"+variant,label=label,kind="skin",prototype=True,sources=sources,layers=attachments)
    (destination/(manifest["id"]+".json")).write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")

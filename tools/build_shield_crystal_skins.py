"""Generate review-only R02/R04 cutout manifests and silhouette overlays."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
assets = root / "assets"
catalog = root / "deployment/duel/rig-review/skins"

# Polygon coordinates are annotated on the 380 px review reference.
parts = {
    "sheng": [
        ("backUpper", (272,235), [(162,150),(209,151),(195,190),(132,216),(96,198),(118,172)]),
        ("backLower", (164,290), [(108,183),(132,201),(119,230),(63,251),(37,235),(76,207)]),
        ("backBoot", (40,368), [(35,228),(69,244),(59,264),(44,287),(0,290),(0,268)]),
        ("frontUpper", (335,235), [(202,151),(254,139),(299,143),(321,168),(302,196),(254,190),(215,184)]),
        ("frontLower", (432,237), [(300,153),(328,171),(321,215),(310,250),(269,250),(273,219),(285,184)]),
        ("frontBoot", (404,345), [(267,239),(311,237),(314,255),(341,268),(342,290),(265,290)]),
        ("backArmUpper", (313,113), [(176,60),(211,50),(229,70),(217,115),(178,112),(153,93)]),
        ("backArmLower", (282,162), [(173,103),(199,104),(217,130),(212,148),(184,148),(167,124)]),
        ("torso", (304,224), [(153,110),(178,62),(200,43),(238,45),(259,79),(272,117),(257,150),(215,174),(160,168),(133,150)]),
        ("armUpper", (333,103), [(215,49),(243,49),(264,69),(270,93),(253,111),(228,103),(213,85)]),
        ("armLower", (351,152), [(242,88),(259,77),(288,72),(304,86),(288,110),(256,123),(241,115)]),
        ("hand", (432,115), [(290,64),(310,57),(319,78),(313,94),(295,90),(287,79)]),
        ("head", (371,105), [(223,4),(260,0),(288,14),(292,42),(281,60),(258,78),(236,55),(218,30)]),
        ("blade", (432,115), [(303,8),(325,0),(353,22),(370,91),(379,175),(379,211),(357,217),(328,196),(307,146)]),
    ],
    "qi": [
        ("backUpper", (237,224), [(96,135),(150,127),(158,156),(125,181),(83,192),(57,171)]),
        ("backLower", (125,287), [(73,161),(96,180),(78,202),(45,228),(23,217),(37,194)]),
        ("backBoot", (35,390), [(17,211),(41,207),(52,218),(33,249),(0,252),(0,233)]),
        ("frontUpper", (302,224), [(153,126),(211,115),(261,127),(274,150),(254,175),(205,166),(156,163)]),
        ("frontLower", (440,239), [(252,126),(267,139),(288,179),(296,210),(274,224),(259,197),(243,171)]),
        ("frontBoot", (501,371), [(273,201),(299,205),(309,226),(333,241),(334,252),(273,252)]),
        ("backArmUpper", (260,112), [(132,45),(154,39),(173,55),(166,82),(147,96),(126,82)]),
        ("backArmLower", (242,178), [(119,70),(140,64),(159,83),(161,108),(151,117),(132,110),(114,93)]),
        ("torso", (277,208), [(152,48),(195,28),(223,38),(239,61),(227,94),(203,110),(195,132),(171,145),(130,128),(118,112)]),
        ("coat", (277,208), [(140,114),(177,117),(189,143),(170,167),(132,205),(111,215),(96,173),(62,173),(27,154),(72,138)]),
        ("armUpper", (427,103), [(230,46),(266,45),(283,46),(290,57),(282,74),(243,80),(222,76)]),
        ("armLower", (515,108), [(280,44),(307,45),(337,45),(345,58),(334,73),(286,76),(275,65)]),
        ("hand", (589,95), [(328,45),(350,40),(376,29),(379,39),(367,44),(379,50),(366,60),(352,74),(337,65)]),
        ("head", (383,86), [(202,0),(239,0),(254,16),(253,41),(244,57),(220,65),(205,52),(196,23)]),
        ("backHand", (276,175), [(119,52),(149,52),(171,60),(199,65),(193,91),(183,117),(154,117),(122,106)]),
    ],
}

for character, layers in parts.items():
    with Image.open(assets / f"{character}_action.png") as image:
        w, h = image.size
    ratio = w / 380
    skin_layers, equipment = [], []
    for order, (slot, pivot, outline) in enumerate(layers):
        polygon = [(round(x*ratio), min(h, round(y*ratio))) for x,y in outline]
        x = min(a for a,_ in polygon)
        y = min(b for _,b in polygon)
        layer = dict(id=slot,slot=slot,source="approved",order=order*10,
            crop=[x,y,max(a for a,_ in polygon)-x,max(b for _,b in polygon)-y],
            pivot=[pivot[0]-x,pivot[1]-y],mask=[[a-x,b-y] for a,b in polygon])
        if (character=="sheng" and slot=="blade") or (character=="qi" and slot=="backHand"):
            equipment.append(layer)
        else:
            skin_layers.append(layer)
    overlay=Image.new("RGBA",(260,225))
    draw=ImageDraw.Draw(overlay)
    if character=="sheng":
        outline=[(62,24),(103,11),(128,28),(167,10),(222,44),(243,104),(215,134),
                 (201,182),(157,183),(143,214),(97,211),(86,172),(51,172),(37,117),(16,94),(35,56)]
        draw.polygon(outline,fill="#364a31",outline="#bbb46d",width=5)
        draw.polygon([(62,43),(110,31),(130,48),(161,33),(207,49),(208,106),(166,131),(95,128),(47,99)],fill="#64774b")
        draw.line([(48,111),(208,114)],fill="#adb576",width=10)
        for x in (65,125,174):
            draw.rounded_rectangle((x,125,x+36,162),radius=5,fill="#263429",outline="#8a9567",width=3)
    else:
        draw.polygon([(65,11),(119,33),(175,9),(201,37),(172,88),(191,124),(245,207),
            (167,218),(128,154),(94,215),(15,204),(78,125),(92,83),(55,45)],fill="#523573",outline="#d7af72",width=5)
        draw.polygon([(70,22),(121,50),(166,26),(170,75),(139,119),(104,116),(82,77)],fill="#8f69ac")
        draw.line([(35,198),(109,130),(125,93),(146,129),(224,200)],fill="#caa979",width=6)
        draw.polygon([(130,55),(151,77),(130,101),(111,77)],fill="#d5b2ef")
    path=f"r03-skins/{character}-pilot-overlay.png"
    overlay.save(assets/path)
    labels=("軍綠重盾｜切片原型","軍綠防衛重甲｜原型","重型實體盾") if character=="sheng" else ("紫金陣法服｜切片原型","紫金長袍｜原型","晶紋法書")
    for variant,label in zip(("field","alt","equipment"),labels):
        manifest=dict(id=f"{character}-{variant}",label=label,
            kind="weapon" if variant=="equipment" else "skin",prototype=True,
            sources={"approved":f"{character}_action.png"},layers=list(equipment if variant=="equipment" else skin_layers))
        if variant=="alt":
            manifest["sources"]["overlay"]=path
            manifest["layers"].append(dict(id="outer",slot="torso",source="overlay",order=95,
                crop=[0,0,260,225],pivot=[130,158],scale=[.85,.85]))
        (catalog/(manifest["id"]+".json")).write_text(json.dumps(manifest,ensure_ascii=False,separators=(",",":"))+"\n")
    (catalog/f"{character}-catalog.json").write_text(json.dumps(
        dict(skin=[f"{character}-field",f"{character}-alt"],weapon=[f"{character}-equipment"],accessory=["default"]))+"\n")

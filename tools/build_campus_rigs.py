"""Create review-only R05–R09 manifests from the approved action sources."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
assets = root / "assets"
catalog = root / "deployment/duel/rig-review/skins"
# Coordinates measured on the 212 px high copies of the approved art.
# Angles, artwork and equipment remain character-specific.
character = {
    "xuan": ([(47,106),(53,47),(41,55),(60,76),(83,64),(103,30),(34,54),(36,80),(51,104),
              (54,111),(76,157),(89,192),(37,114),(24,155),(13,191)], "綠野長風衣", "#355c35", "#b1d387", 0),
    "chi": ([(54,110),(51,49),(48,53),(64,67),(84,55),(109,26),(39,58),(56,78),(82,93),
             (64,115),(78,153),(83,191),(46,116),(33,155),(16,193)], "磁軌工裝", "#554625", "#e1b567", 1),
    "min": ([(48,105),(51,46),(48,52),(58,73),(69,48),(103,36),(36,55),(51,76),(70,73),
             (58,111),(76,153),(78,192),(41,109),(31,153),(17,193)], "典藏學袍", "#225660", "#e9c483", 2),
    "wei": ([(76,112),(88,49),(90,55),(110,58),(130,56),(171,82),(69,56),(63,76),(37,101),
             (85,116),(115,152),(130,192),(66,119),(40,157),(20,194)], "雷行短披風", "#443d20", "#f8dc64", 3),
    "yun": ([(43,109),(49,49),(53,54),(68,68),(74,56),(97,29),(37,54),(48,76),(64,82),
             (52,115),(72,155),(76,191),(35,115),(25,156),(15,193)], "分子防護圍裙", "#633d46", "#e4a2ad", 4),
}
keys="pelvis neck shoulder elbow grip tip backShoulder backElbow backGrip frontHip frontKnee frontAnkle backHip backKnee backAnkle".split()
order=["backUpper","backLower","backBoot","frontUpper","frontLower","frontBoot","backArmUpper","backArmLower","backHand","torso","coat","armUpper","armLower","blade","hand","head"]
definitions={}
for name,(coordinates,label,base,trim,variant) in character.items():
    with Image.open(assets / (name+"_action.png")) as image:
        w,h=image.size
    unit=h/212
    bind=dict(zip(keys,([round(x*unit),round(y*unit)] for x,y in coordinates)))
    definitions[name]=bind
    source={"approved":name+"_action.png"}
    body=[]
    equip=[]
    def layer(slot,anchor,bounds,equipment=False,visual_slot=None):
        left,top,right,bottom=bounds
        left=max(0,round(left*unit));top=max(0,round(top*unit))
        right=min(w,round(right*unit));bottom=min(h,round(bottom*unit))
        if right<=left or bottom<=top:
            return
        x,y=bind[anchor]
        item=dict(id=slot,slot=visual_slot or slot,source="approved",crop=[left,top,right-left,bottom-top],
            pivot=[x-left,y-top],order=order.index(visual_slot or slot)*10)
        (equip if equipment else body).append(item)

    def section(slot,anchor,target,pad):
        a=coordinates[keys.index(anchor)]
        b=coordinates[keys.index(target)]
        layer(slot,anchor,(min(a[0],b[0])-pad,min(a[1],b[1])-pad,
                          max(a[0],b[0])+pad,max(a[1],b[1])+pad))

    for prefix in ("back","front"):
        section(prefix+"Upper",prefix+"Hip",prefix+"Knee",12 if name=="wei" else 10)
        section(prefix+"Lower",prefix+"Knee",prefix+"Ankle",10)
        x,y=coordinates[keys.index(prefix+"Ankle")]
        layer(prefix+"Boot",prefix+"Ankle",(x-14,y-7,x+23,213))

    section("backArmUpper","backShoulder","backElbow",8)
    section("backArmLower","backElbow","backGrip",8)
    section("armUpper","shoulder","elbow",8)
    section("armLower","elbow","grip",7)
    nx,ny=coordinates[1]
    px,py=coordinates[0]
    layer("head","neck",(nx-23,0,nx+17,ny+9))
    layer("torso","pelvis",(px-26,ny-3,px+26,py+15))
    layer("coat","pelvis",(px-33,py-6,px+11,py+43))
    gx,gy=coordinates[4]
    layer("hand","grip",(gx-9,gy-9,gx+11,gy+8))
    if name=="min":
        # Reconstruct the book silhouette from its approved cover/page pixels only.
        # Its projected cyan imagery uses the existing combat VFX outside this polygon.
        equip.append(dict(id="blade",slot="blade",source="approved",order=130,
            crop=[188,100,138,89],pivot=[bind["grip"][0]-188,bind["grip"][1]-100],
            mask=[[0,38],[18,8],[43,3],[67,20],[109,10],[137,5],[127,51],[92,73],[49,88],[11,74]]))
    elif name in ("xuan","yun"):
        # Keep the held book/tablet as an independent attachment. Floating energy art belongs to skill VFX.
        layer("blade","grip",(gx-9,gy-13,gx+19,gy+5),True)
    elif name=="wei":
        layer("blade","grip",(gx-3,gy-7,gx+47,gy+31),True)
        bx,by=coordinates[8]
        layer("backHand","backGrip",(bx-35,by-2,bx+5,by+43),True)

    overlay=Image.new("RGBA",(190,190))
    draw=ImageDraw.Draw(overlay)
    silhouettes=[
      [(49,14),(87,29),(129,12),(151,51),(130,83),(156,175),(112,181),(92,132),(66,181),(31,169),(52,85),(31,51)],
      [(47,26),(78,18),(104,32),(141,25),(177,55),(148,99),(136,137),(43,137),(34,92),(14,65)],
      [(65,12),(95,29),(125,12),(151,54),(135,91),(166,180),(112,185),(95,157),(79,185),(24,180),(56,91),(36,54)],
      [(61,16),(94,28),(126,12),(161,37),(153,78),(132,104),(84,105),(38,86),(13,60)],
      [(66,16),(95,37),(124,16),(138,45),(119,67),(133,92),(151,159),(111,179),(78,175),(47,152),(72,87),(71,65),(54,44)]
    ]
    draw.polygon(silhouettes[variant],fill=base,outline=trim,width=4)
    draw.line([(52,55),(95,78),(135,56)],fill=trim,width=5)
    draw.rounded_rectangle((72,91,115,119),radius=5,fill="#26333b",outline=trim,width=3)
    path=f"r03-skins/{name}-campus-overlay.png"
    overlay.save(assets/path)

    weapon_name={"xuan":"植物術典","chi":"徒手金屬操縱","min":"青色記憶法書","wei":"閃電雙刃","yun":"分子平板"}[name]
    for style,kind,caption,texture,parts in [
        ("field","skin","核准造型｜骨骼切片原型",source,body),
        ("alt","skin",label+"｜輪廓原型",{**source,"overlay":path},body+[
            dict(id="outer",slot="torso",source="overlay",order=105,crop=[0,0,190,190],
                 pivot=[95,103],scale=[unit*.5,unit*.5])]),
        ("equipment","weapon",weapon_name,source if equip else {},equip)]:
        doc=dict(id=f"{name}-{style}",kind=kind,label=caption,prototype=True,sources=texture,layers=parts)
        (catalog/(doc["id"]+".json")).write_text(json.dumps(doc,ensure_ascii=False,separators=(",",":"))+"\n")
    (catalog/f"{name}-catalog.json").write_text(json.dumps(
        dict(skin=[f"{name}-field",f"{name}-alt"],weapon=[f"{name}-equipment"],accessory=["default"]))+"\n")

(catalog.parent/"campus-binds.mjs").write_text("export const campusBinds="+json.dumps(definitions,separators=(",",":"))+"\n")

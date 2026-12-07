#!/usr/bin/env python3
"""Build nine artist handoff folders and a portable package from approved references."""
import argparse
import json
from pathlib import Path
import shutil
from zipfile import ZIP_DEFLATED, ZipFile

ROOT = Path(__file__).resolve().parents[1]
ROSTER = {
    "fu": ("R01","福哥","劉世福；拳套、橘色外衣；膝蓋下沉、後腳推地、腰肩發力，再收拳護臉"),
    "sheng": ("R02","阿盛","軍綠戰裝與實體盾；重心下沉、踏步承重、盾面反擊"),
    "xiang": ("R03","阿祥","眼鏡、藍黑服裝、現有藍色能量刃；踏步換重、肩肘腕依序帶動刀尖"),
    "qi": ("R04","阿棋","紫色結晶陣與原有施法裝備；手勢聚晶、晶體生長與破裂"),
    "xuan": ("R05","小萱","原有服裝及植物施法裝備；手勢帶動藤蔓，收勢柔和"),
    "chi": ("R06","小綺","原有服裝及金色金屬碎片；收引、懸浮、聚集後釋放"),
    "min": ("R07","阿民","眼鏡、青色記憶投影及魔法書；翻頁、投影重現、收書"),
    "wei": ("R08","薇薇","原有服裝及黃色閃電雙刃；低重心蓄勢、高速交替踏步及雙刃收勢"),
    "yun": ("R09","小雲","眼鏡、粉紅分子與原有調和裝備；引導分子聚合、分離再釋放"),
}
ACTIONS = {
    "idle": ("Idle",8,"穩定姿勢；吸氣展胸；呼氣復位"),
    "walk": ("Walk",8,"左腳接觸；左腳承重；右腳跨步；右腳接觸；右腳承重；左腳跨步"),
    "run": ("RunLoop",12,"左腳蹬地；離地；右膝前送；右腳接地；右腳蹬地；離地；左膝前送；左腳接地"),
    "runstart": ("RunStart",4,"壓低重心；後腳推出；前腳跨出；接續奔跑"),
    "runstop": ("RunStop",4,"前腳煞停；吸收重量；後腳回收；接續待機"),
    "jump": ("JumpStart",5,"壓低；蹬伸；離地；收膝；進入上升"),
    "jumprise": ("JumpRise",3,"離地伸展；收腿；準備滯空"),
    "jumpapex": ("JumpApex",2,"抬手平衡；上升轉為墜落"),
    "fall": ("JumpFall",3,"重心下沉；腿部下伸；預備接地"),
    "land": ("Landing",3,"腳底接觸；雙膝吸震；復位"),
    "attack1": ("Attack1",10,"收手預備；踏步換重；接觸；穿過目標；復位"),
    "attack2": ("Attack2",10,"反向蓄勢；轉髖帶肩；接觸；連段收勢"),
    "attack3": ("Attack3",10,"下沉蓄勢；踏步爆發；接觸；跟進；回穩"),
    "heavy": ("HeavyAttack",12,"屈膝蓄力；力量轉移；爆發接觸；延伸；慢收勢"),
    "guard": ("GuardLoop",6,"提起防禦；重心後移；維持防線"),
    "dodge": ("Dodge",8,"低身；側移；通過攻擊線；轉身站穩"),
    "hit": ("HitHeavy",8,"局部接觸；上身傳遞；彎膝受力；恢復平衡"),
    "knockdown": ("Knockdown",5,"失衡；側落；接地；停止"),
    "getup": ("GetUp",7,"翻身；支撐；單膝跪；站直"),
    "skill1": ("Skill1",16,"特有蓄勢；主攻；沿接觸方向延伸；回收"),
    "skill2": ("Skill2",16,"特有蓄勢；攻擊釋放；延續；回收"),
    "skill3": ("Skill3",24,"構築範圍；分波釋放；最後一擊；退場"),
    "ultimate": ("Skill3",32,"角色特寫預備；力量聚集；主攻釋放；跟進；收勢"),
}
SIGNATURE = {
    "xiang":{"attack1":"正手快斬","attack2":"反向回斬","attack3":"由下向上掃斬","skill1":"穿斬","skill2":"浮空刃","skill3":"刃域","ultimate":"刃域終極演出"},
    "fu":{"attack1":"前拳直擊","attack2":"近身勾拳","attack3":"重拳跟進","heavy":"蓄力拳","skill1":"崩拳","skill2":"震地拳","skill3":"動能超載","ultimate":"動能超載終極演出"}
}


def make_packages(target, copy_references):
    for fighter,(code,name,style) in ROSTER.items():
        folder=target/code
        (folder/"metadata").mkdir(parents=True,exist_ok=True)
        (folder/"character-reference").mkdir(exist_ok=True)
        source={kind:f"assets/{fighter}_{kind}.png" for kind in ("idle","action","portrait")}
        if copy_references:
            for path in source.values():
                shutil.copy2(ROOT/path,folder/"character-reference"/Path(path).name)
        atlas=json.loads((ROOT/f"deployment/duel/data/atlases/{fighter}.json").read_text())
        actions=[]
        for key,(state,count,beats) in ACTIONS.items():
            direction=SIGNATURE.get(fighter,{}).get(key,key)
            offensive=key.startswith(("attack","skill")) or key in ("heavy","ultimate")
            phases=beats.split("；")
            frames=[]
            first_contact=round(count*.4)
            last_contact=round(count*.65)
            for index in range(count):
                phase=("startup" if index<first_contact else "active" if index<last_contact else "recovery") if offensive else ""
                event="標記拳面／武器／施法接觸" if offensive and index==first_contact else None
                beat = index*len(phases)/count
                beat_index = min(len(phases)-1,int(beat))
                ticks = 12 if key=="idle" else 5 if key in ("walk","guard") else 4 if not offensive else 2
                frames.append(dict(file=f"{code}_{key}_{index+1:03}.png",duration=ticks,phase=phase,
                    pose=phases[beat_index],phaseProgress=round(beat-beat_index,2),event=event))
            prompt=f"以核准參考圖為唯一外形來源。{name}，{style}。動作為{direction}。依畫格描述畫出獨立肢體姿勢，固定面向右方、同鏡位、同畫布與光向。保留臉、髮型、眼鏡、服裝及武器。背景透明，特效輸出至獨立圖層。"
            if fighter=="min":
                prompt+="僅使用魔法書及投影。"
            metadata=dict(status="requested",character=code,action=key,runtimeState=state,frameCount=count,
                canvas=[768,768],nativeVisibleHeight=[512,704],direction="right",format="RGBA PNG",
                foot=[384,704],anchors=["foot","center","head","leftHand","rightHand","grip","tip","contact","vfx"],
                anchorUnits="source canvas pixels",fps=60,frames=frames,prompt=prompt,
                imports={"use":"PNG sequence", "eventTiming":"align visual phases to existing combat windows",
                         "contactFrames":list(range(first_contact+1,last_contact+1)) if offensive else [],
                         "integration":"python tools/import_animation.py <export.cem.json> --native-height <standing-height> --install"},
                note="Required together with Skill3 as the same state; use separate project versions for the two variants." if key=="ultimate" else "")
            directory=folder/key
            directory.mkdir(exist_ok=True)
            (directory/"spec.json").write_text(json.dumps(metadata,ensure_ascii=False,indent=2)+"\n")
            actions.append(key)
        profile=dict(character=code,name=name,reference=source,style=style,actions=actions,
                     originalTiles=sum(frame.get("sourceType")=="original" for frame in atlas["frames"].values()),
                     formalProductionFrames=0)
        (folder/"metadata/character.json").write_text(json.dumps(profile,ensure_ascii=False,indent=2)+"\n")
        (folder/"character-reference/README.md").write_text(
            "# 核准角色參考\n\n" + "".join(f"- [{kind}](../../../{path})\n" for kind,path in source.items())
            + "\n可攜交付包也含同名 PNG。\n")


if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--target",type=Path,default=ROOT/"art-production")
    parser.add_argument("--zip",type=Path,help="include approved reference PNGs in a portable archive")
    args=parser.parse_args()
    make_packages(args.target,bool(args.zip))
    if args.zip:
        with ZipFile(args.zip,"w",compression=ZIP_DEFLATED) as archive:
            for path in sorted(args.target.rglob("*")):
                if path.is_file():
                    archive.write(path,Path("art-production")/path.relative_to(args.target))

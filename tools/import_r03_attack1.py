#!/usr/bin/env python3
"""Validate and pack ten right-facing R03 Attack1 source PNGs."""
import argparse
import base64
import hashlib
from io import BytesIO
import json
from pathlib import Path
from PIL import Image
from import_animation import ROOT, compile_clip, install_clip


def build_project(directory):
    spec = json.loads((ROOT/"art-production/R03/attack1/spec.json").read_text())
    sidecar = directory/"anchors.json"
    tips = json.loads(sidecar.read_text()) if sidecar.exists() else {}
    pages, frames, hashes = [], [], set()
    x = y = 2
    row = 0
    page = None
    for expected in spec["frames"]:
        name = expected["file"]
        with Image.open(directory/name) as source:
            if source.format != "PNG" or source.mode != "RGBA" or source.size != tuple(spec["canvas"]):
                raise ValueError(f"{name}: expected 768×768 RGBA PNG")
            alpha = source.getchannel("A")
            area = alpha.getbbox()
            if not area or area == (0, 0, 768, 768):
                raise ValueError(f"{name}: empty image or foreground touches every canvas edge")
            cell = source.crop(area)
        if not 512 <= cell.height <= 704:
            raise ValueError(f"{name}: visible height must be 512–704 px")
        digest = hashlib.sha256(cell.tobytes()).digest(), cell.size
        if digest in hashes:
            raise ValueError(f"{name}: cropped pixels repeat another frame")
        hashes.add(digest)
        w,h = cell.size
        if x+w+2 > 2048:
            x,y,row = 2,y+row+4,0
        if page is None or y+h+2 > 2048:
            page = Image.new("RGBA",(2048,2048))
            pages.append(page)
            x=y=2
            row=0
        page.paste(cell,(x,y))
        anchors = {"foot":[v-offset for v,offset in zip(spec["foot"],area[:2])]}
        if name in tips:
            for key, point in tips[name].items():
                if key not in spec["anchors"] or key=="foot" or len(point)!=2 or not all(
                    type(v) in (float,int) and 0<=v<=768 for v in point
                ):
                    raise ValueError(f"{name}: invalid {key} anchor")
                anchors[key] = [v-offset for v,offset in zip(point,area[:2])]
        if "tip" not in anchors and "contact" not in anchors:
            print(f"{name}: weapon tip not supplied; trail requires manual review")
        frames.append({"name":name,"rect":{"x":x,"y":y,"w":w,"h":h},"page":len(pages)-1,
                       "sourceOffset":list(area[:2]),"anchors":anchors,
                       "duration":expected["duration"],"phase":expected["phase"]})
        x += w+4
        row=max(row,h)
    pages = [page.crop((0,0,page.getbbox()[2]+2,page.getbbox()[3]+2)) for page in pages]
    data = {"schema":1,"fighter":"xiang","action":"Attack1","loop":False,"frames":frames}
    return data, pages


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sequence",type=Path)
    parser.add_argument("--native-height",type=int,default=620)
    parser.add_argument("--install",action="store_true")
    parser.add_argument("--export",type=Path)
    args=parser.parse_args()
    try:
        data,pages=build_project(args.sequence)
        clip,warnings=compile_clip(data,pages,args.native_height)
        for warning in warnings:
            print(warning)
        if args.export:
            data["nativeHeight"]=args.native_height
            data["atlases"]=[]
            for page in pages:
                stream=BytesIO()
                page.save(stream,"PNG")
                data["atlases"].append("data:image/png;base64,"+base64.b64encode(stream.getvalue()).decode("ascii"))
            args.export.write_text(json.dumps(data))
        if args.install:
            install_clip(data,pages,clip)
        print(f"R03 Attack1: {len(clip['frames'])} frames, {len(pages)} atlas pages")
    except (ValueError, KeyError, OSError, TypeError, IndexError) as exc:
        parser.error(str(exc))


if __name__=="__main__":
    main()

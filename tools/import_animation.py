#!/usr/bin/env python3
"""Validate a CEM Animation Studio project; optionally install its clip and atlas."""
import argparse
import base64
import hashlib
from io import BytesIO
import json
from pathlib import Path
from math import isfinite
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "deployment/duel/training/production-manifest.mjs"
DECLARATION = "export const productionManifest = "


def point(value, length):
    return (isinstance(value, list) and len(value) == length
            and all(type(v) in (float, int) and isfinite(v) for v in value))


def read_project(path):
    data = json.loads(path.read_text())
    if data.get("schema") != 1:
        raise ValueError("unsupported project schema")
    fighter, action = data["fighter"], data["action"]
    if not fighter.isalpha() or not fighter.isascii():
        raise ValueError("invalid fighter")
    base = json.loads((ROOT / f"deployment/duel/data/animations/{fighter}.json").read_text())
    if not base["code"].startswith("R") or action not in base["states"]:
        raise ValueError("unknown researcher or animation state")
    pages = []
    for value in data.get("atlases", [data.get("atlas")]):
        prefix, encoded = value.split(",", 1)
        if prefix != "data:image/png;base64":
            raise ValueError("atlas pages must be PNG")
        page = Image.open(BytesIO(base64.b64decode(encoded, validate=True)))
        if page.format != "PNG" or page.mode != "RGBA" or max(page.size) > 2048:
            raise ValueError("atlas page must be RGBA PNG with at most 2048px per side")
        pages.append(page.copy())
    return data, pages


def compile_clip(data, pages, native_height=None):
    warnings = []
    hashes = set()
    frames = data["frames"]
    if not frames or len(frames) > 512:
        raise ValueError("each action must have 1–512 frames")
    scale_height = native_height or data.get("nativeHeight",frames[0]["rect"]["h"])
    if type(scale_height) is not int or not 1 <= scale_height <= 2048:
        raise ValueError("native height must be an integer between 1 and 2048")
    seen_phases = set()
    compiled = []
    foot_origin = None
    for idx, frame in enumerate(frames, 1):
        rect = frame["rect"]
        x, y, w, h = (rect[key] for key in ("x", "y", "w", "h"))
        page_index = frame.get("page", 0)
        if type(page_index) is not int or not 0 <= page_index < len(pages):
            raise ValueError(f"frame {idx}: invalid atlas page")
        page = pages[page_index]
        if (not all(type(v) is int for v in (x,y,w,h)) or min(x,y) < 0
                or min(w,h) <= 0 or x+w > page.width or y+h > page.height):
            raise ValueError(f"frame {idx}: invalid atlas rectangle")
        crop = page.crop((x,y,x+w,y+h))
        alpha = crop.getchannel("A")
        if not alpha.getbbox():
            raise ValueError(f"frame {idx}: entirely transparent")
        if alpha.getextrema()[0] == 255 or any(0<a<255 for edge in (
            alpha.crop((0,0,w,1)),alpha.crop((0,h-1,w,h)),
            alpha.crop((0,0,1,h)),alpha.crop((w-1,0,w,h))
        ) for a in edge.tobytes()):
            warnings.append(f"frame {idx}: inspect transparency at frame edges")
        digest = hashlib.sha256(crop.tobytes()).digest(), crop.size
        if digest in hashes:
            warnings.append(f"frame {idx}: identical pixels")
        hashes.add(digest)
        if h < 512:
            warnings.append(f"frame {idx}: visible height {h}px < 512px")
        if type(frame["duration"]) is not int or not 1 <= frame["duration"] <= 600:
            raise ValueError(f"frame {idx}: invalid duration")
        phase = frame.get("phase","")
        if phase not in ("","startup","active","recovery"):
            raise ValueError(f"frame {idx}: invalid phase")
        seen_phases.add(phase)
        anchors = frame["anchors"]
        if "foot" not in anchors or not all(point(p,2) for p in anchors.values()):
            raise ValueError(f"frame {idx}: invalid anchors")
        feet = anchors["foot"]
        offset = frame.get("sourceOffset",[0,0])
        if not point(offset,2):
            raise ValueError(f"frame {idx}: invalid crop offset")
        physical_foot = [a+b for a,b in zip(feet,offset)]
        if foot_origin is None:
            foot_origin = physical_foot
        if sum((a-b)**2 for a,b in zip(foot_origin,physical_foot)) > 16:
            warnings.append(f"frame {idx}: foot position differs from first source frame by more than 4px")
        for name in ("hitbox","hurtbox"):
            box = frame.get(name,[])
            if box and (not point(box,4) or min(box[2:]) <= 0):
                raise ValueError(f"frame {idx}: invalid {name}")
        if not point(frame.get("root",[0,0]),2):
            raise ValueError(f"frame {idx}: invalid root motion")
        types = {"sound","trail","particle","hitStop","invulnerability","armor","comboCancel","skillCancel"}
        events = frame.get("events",[])
        if not isinstance(events,list) or any(not isinstance(e,dict) or e.get("type") not in types for e in events):
            raise ValueError(f"frame {idx}: invalid events")
        item = {"frame":f"prod_{data['action']}_{idx:03}",**rect,
                "image":f"production/{data['fighter']}-{data['action']}-{page_index}.webp",
                "pivot":[feet[0]/w,feet[1]/h],"worldH":166*h/scale_height,
                "duration":frame["duration"],"phase":phase,"events":events,
                **{key:frame[key] for key in ("root","hitbox","hurtbox","anchors") if key in frame}}
        tip = anchors.get("tip",anchors.get("contact"))
        if tip:
            item["weaponTip"] = [tip[0]/w,tip[1]/h]
        pulse = frame.get("pulse")
        if pulse is not None:
            if type(pulse) is not int or pulse < 0 or phase != "active":
                raise ValueError(f"frame {idx}: pulse only applies to active frames")
            item["pulse"] = pulse
        compiled.append(item)
    action = data["action"]
    if action.startswith(("Attack","Skill")) or action in ("HeavyAttack","AirAttack","DashAttack"):
        if not {"startup","active","recovery"} <= seen_phases:
            raise ValueError("attack clips require startup, active and recovery frames")
    return {"loop":bool(data.get("loop")),"frames":compiled},warnings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("project",type=Path)
    parser.add_argument("--install",action="store_true",help="install validated clip in this checkout")
    parser.add_argument("--native-height",type=int,help="standing height in source pixels, shared across clips")
    parser.add_argument("--strict",action="store_true",help="treat art warnings as errors")
    args = parser.parse_args()
    if args.native_height is not None and not 1 <= args.native_height <= 2048:
        parser.error("native height must be between 1 and 2048")
    try:
        data,pages = read_project(args.project)
        clip,warnings = compile_clip(data,pages,args.native_height)
        for warning in warnings:
            print(warning)
        if args.strict and warnings:
            parser.error(f"{len(warnings)} art warning(s)")
        if args.install:
            existing = MANIFEST.read_text()
            merged = json.loads(existing.split(DECLARATION,1)[1].strip().removesuffix(";"))
            merged.setdefault(data["fighter"],{})[data["action"]] = clip
            pixels = ROOT / "assets/production"
            pixels.mkdir(parents=True,exist_ok=True)
            for index,page in enumerate(pages):
                target = pixels / f"{data['fighter']}-{data['action']}-{index}.webp"
                page.save(target,"WEBP",lossless=True)
            MANIFEST.write_text("// Generated by tools/import_animation.py.\n" + DECLARATION
                                + json.dumps(merged,ensure_ascii=False,indent=2) + ";\n")
        print(f"{data['fighter']} {data['action']}: {len(clip['frames'])} frames, {len(pages)} atlas pages")
    except (ValueError, KeyError, OSError, TypeError, IndexError) as exc:
        parser.error(str(exc))


if __name__ == "__main__":
    main()

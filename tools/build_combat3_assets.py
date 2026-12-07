"""
CEM Fight — Combat Engine 3.0 Asset, Texture Atlas & JSON Animation Pipeline Builder.
Builds per-character single-page WebP Texture Atlases (<= 2040x2040),
clean 4-bone anatomical rig slices (`head`, `upper_body`, `back_leg`, `front_leg` — zero coat tearing or double weapons!),
JSON Atlas descriptors, JSON 31-state Animation Descriptors,
and synchronous ES module manifest (`deployment/duel/training/atlas-manifest.mjs`).
"""

from collections import deque
import json
import math
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
ATLAS_DIR = ASSETS / "atlas"
DATA_ATLAS_DIR = ROOT / "deployment" / "duel" / "data" / "atlases"
DATA_ANIM_DIR = ROOT / "deployment" / "duel" / "data" / "animations"
MANIFEST_MJS = ROOT / "deployment" / "duel" / "training" / "atlas-manifest.mjs"

STAND_PX = 299  # Uniform standing pixel height (1.8x world resolution) inside <=2040x2040 WebGL atlas
WORLD_STAND = 166.0  # Canonical world standing height in Combat Engine 3.0
PX_PER_WORLD = STAND_PX / WORLD_STAND  # 1.8012 px per world unit

CHARACTERS = ["fu", "sheng", "xiang", "qi", "xuan", "chi", "min", "wei", "yun", "hy"]

CHAR_META = {
    "fu":    {"code": "R01", "name": "福哥", "style": "brawler",   "weaponTip": (0.88, 0.38), "actionWorldH": 124},
    "sheng": {"code": "R02", "name": "阿盛", "style": "vanguard",  "weaponTip": (0.88, 0.46), "actionWorldH": 122},
    "xiang": {"code": "R03", "name": "阿祥", "style": "blade",     "weaponTip": (0.95, 0.44), "actionWorldH": 118},
    "qi":    {"code": "R04", "name": "阿棋", "style": "crystal",   "weaponTip": (0.92, 0.34), "actionWorldH": 124},
    "xuan":  {"code": "R05", "name": "小萱", "style": "botanical", "weaponTip": (0.86, 0.32), "actionWorldH": 148},
    "chi":   {"code": "R06", "name": "小綺", "style": "magnet",    "weaponTip": (0.88, 0.28), "actionWorldH": 150},
    "min":   {"code": "R07", "name": "阿民", "style": "memory",    "weaponTip": (0.86, 0.30), "actionWorldH": 152},
    "wei":   {"code": "R08", "name": "薇薇", "style": "lightning", "weaponTip": (0.90, 0.44), "actionWorldH": 138},
    "yun":   {"code": "R09", "name": "小雲", "style": "molecule",  "weaponTip": (0.86, 0.30), "actionWorldH": 150},
    "hy":    {"code": "B01", "name": "HY",   "style": "electrochem","weaponTip": (0.90, 0.36), "actionWorldH": 152},
}


def clean_alpha_specks(im: Image.Image, min_area: int = 80) -> Image.Image:
    """Remove tiny disconnected alpha islands so segmented parts have zero floating specks."""
    im = im.convert("RGBA")
    w, h = im.size
    alpha = im.getchannel("A")
    px = alpha.load()
    visited = bytearray(w * h)
    remove = []

    for y in range(h):
        row = y * w
        for x in range(w):
            idx = row + x
            if visited[idx] or px[x, y] < 14:
                visited[idx] = 1
                continue
            comp = []
            q = deque([(x, y)])
            visited[idx] = 1
            while q:
                cx, cy = q.popleft()
                comp.append((cx, cy))
                for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                    if 0 <= nx < w and 0 <= ny < h:
                        nidx = ny * w + nx
                        if not visited[nidx]:
                            visited[nidx] = 1
                            if px[nx, ny] >= 14:
                                q.append((nx, ny))
            if len(comp) < min_area:
                remove.extend(comp)

    if remove:
        rgba = im.load()
        for cx, cy in remove:
            rgba[cx, cy] = (0, 0, 0, 0)
    return im


def trim_rgba(im: Image.Image, pad: int = 2):
    bbox = im.getchannel("A").point(lambda a: 255 if a > 10 else 0).getbbox()
    if not bbox:
        return Image.new("RGBA", (4, 4), (0, 0, 0, 0)), 0, 0
    x0 = max(0, bbox[0] - pad)
    y0 = max(0, bbox[1] - pad)
    x1 = min(im.width, bbox[2] + pad)
    y1 = min(im.height, bbox[3] + pad)
    return im.crop((x0, y0, x1, y1)), x0, y0


def detect_foot_anchor_x(im: Image.Image, default_ratio: float = 0.5) -> float:
    w, h = im.size
    alpha = im.getchannel("A").load()
    y_start = max(0, int(h * 0.84))
    weighted_x = 0.0
    total_w = 0.0
    for y in range(y_start, h):
        for x in range(w):
            a = alpha[x, y]
            if a > 32:
                weighted_x += x * a
                total_w += a
    if total_w < 100:
        for y in range(int(h * 0.55), h):
            for x in range(w):
                a = alpha[x, y]
                if a > 32:
                    weighted_x += x * a
                    total_w += a
    return round((weighted_x / total_w) / max(1, w), 4) if total_w > 0 else default_ratio


def scale_to_world_h(im: Image.Image, world_h: float) -> Image.Image:
    target_h = max(16, round(world_h * PX_PER_WORLD))
    target_w = max(16, round(im.width * (target_h / max(1, im.height))))
    return clean_alpha_specks(im.resize((target_w, target_h), Image.Resampling.LANCZOS), min_area=32)


def mask_region(im: Image.Image, poly, blur: float = 2.0) -> Image.Image:
    m = Image.new("L", im.size, 0)
    ImageDraw.Draw(m).polygon(poly, fill=255)
    if blur > 0:
        m = m.filter(ImageFilter.GaussianBlur(blur))
    out = im.copy()
    out.putalpha(ImageChops.multiply(im.getchannel("A"), m))
    return clean_alpha_specks(out, min_area=36)


def extract_clean_rig(base_im: Image.Image, is_action: bool = False):
    """
    Segment a character sprite into 4 cohesive anatomical macro-bones:
      - `back_leg`  (rear leg + shoe, articulated from hip)
      - `front_leg` (lead leg + shoe, articulated from hip)
      - `upper_body` (torso + coat + arms + held weapon/tome intact — zero coat tearing or ghost limbs!)
      - `head`      (crisp face, glasses, hair — articulated from neck)
    """
    w, h = base_im.size
    neck_y = 0.28 if is_action else 0.215
    waist_y = 0.60 if is_action else 0.555
    foot_x = detect_foot_anchor_x(base_im, 0.46) * w
    foot_y = h - 3
    split_x = int(foot_x)

    head_full = mask_region(
        base_im,
        [(0, 0), (w, 0), (w, int(h * (neck_y + 0.015))), (0, int(h * (neck_y + 0.015)))],
        blur=1.6,
    )
    upper_full = mask_region(
        base_im,
        [(0, int(h * (neck_y - 0.015))), (w, int(h * (neck_y - 0.015))),
         (w, int(h * (waist_y + 0.035))), (0, int(h * (waist_y + 0.035)))],
        blur=2.0,
    )
    back_leg_full = mask_region(
        base_im,
        [(0, int(h * (waist_y - 0.02))), (split_x + int(w * 0.03), int(h * (waist_y - 0.02))),
         (split_x + int(w * 0.02), h), (0, h)],
        blur=1.8,
    )
    front_leg_full = mask_region(
        base_im,
        [(split_x - int(w * 0.03), int(h * (waist_y - 0.02))), (w, int(h * (waist_y - 0.02))),
         (w, h), (split_x - int(w * 0.02), h)],
        blur=1.8,
    )

    raw_parts = {
        "back_leg":   (back_leg_full,  (foot_x - w * 0.08, h * waist_y)),
        "front_leg":  (front_leg_full, (foot_x + w * 0.08, h * waist_y)),
        "upper_body": (upper_full,     (foot_x,            h * waist_y)),
        "head":       (head_full,      (foot_x,            h * neck_y)),
    }

    parts = {}
    for name, (pimg, (jx, jy)) in raw_parts.items():
        cropped, ox, oy = trim_rgba(pimg, pad=2)
        parts[name] = {
            "img": cropped,
            "jointLocal": [round((jx - ox) / max(1, cropped.width), 4), round((jy - oy) / max(1, cropped.height), 4)],
            "bindWorld": [round((jx - foot_x) / PX_PER_WORLD, 2), round((jy - foot_y) / PX_PER_WORLD, 2)],
            "worldSize": [round(cropped.width / PX_PER_WORLD, 2), round(cropped.height / PX_PER_WORLD, 2)],
        }
    return parts


def paste_rotated_part(canvas: Image.Image, part_im: Image.Image, pivot_local, dest_xy, angle_deg: float):
    pw, ph = part_im.size
    if pw < 4 or ph < 4:
        return
    px = pivot_local[0] * pw
    py = pivot_local[1] * ph
    diag = int(math.hypot(pw, ph) * 2 + 8)
    pad_im = Image.new("RGBA", (diag, diag), (0, 0, 0, 0))
    cx, cy = diag // 2, diag // 2
    pad_im.paste(part_im, (int(round(cx - px)), int(round(cy - py))), part_im)
    rot = pad_im.rotate(-angle_deg, resample=Image.Resampling.BICUBIC)
    canvas.alpha_composite(rot, (int(round(dest_xy[0] - cx)), int(round(dest_xy[1] - cy))))


def compose_pose(rig_parts, cfg):
    """Compose an articulated full-body pose from clean 4-bone rig without any limb tearing."""
    cw, ch = 560, 440
    canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    fx = cw * 0.45 + cfg.get("pelvisX", 0.0) * PX_PER_WORLD
    fy = ch * 0.86 + cfg.get("pelvisY", 0.0) * PX_PER_WORLD

    torso_ang = cfg.get("upper_body", 0.0)
    rad = math.radians(torso_ang)
    cos_t, sin_t = math.cos(rad), math.sin(rad)

    def world_joint(name):
        bx = (rig_parts[name]["bindWorld"][0] + cfg.get(f"{name}_dx", 0.0)) * PX_PER_WORLD
        by = (rig_parts[name]["bindWorld"][1] + cfg.get(f"{name}_dy", 0.0)) * PX_PER_WORLD
        if name == "head":
            wx = rig_parts["upper_body"]["bindWorld"][0] * PX_PER_WORLD
            wy = rig_parts["upper_body"]["bindWorld"][1] * PX_PER_WORLD
            rx, ry = bx - wx, by - wy
            bx = wx + rx * cos_t - ry * sin_t
            by = wy + rx * sin_t + ry * cos_t
        return (fx + bx, fy + by)

    for name in ("back_leg", "front_leg", "upper_body", "head"):
        ang = cfg.get(name, 0.0)
        if name == "head":
            ang += torso_ang * 0.55
        paste_rotated_part(canvas, rig_parts[name]["img"], rig_parts[name]["jointLocal"], world_joint(name), ang)

    cropped, ox, oy = trim_rgba(clean_alpha_specks(canvas, min_area=36), pad=2)
    if cfg.get("groundBottom", True):
        piv_y = round((cropped.height - 3) / max(1, cropped.height), 4)
    else:
        piv_y = round(min(cropped.height - 2, max(4, fy - oy)) / max(1, cropped.height), 4)
    piv_x = round(min(0.82, max(0.18, (fx - ox) / max(1, cropped.width))), 4)
    world_h = round(cropped.height / PX_PER_WORLD, 2)
    return cropped, world_h, [piv_x, piv_y]


def build_character_frames(char_id: str):
    meta = CHAR_META[char_id]
    idle_raw = Image.open(ASSETS / f"{char_id}_idle.png").convert("RGBA")
    action_raw = Image.open(ASSETS / f"{char_id}_action.png").convert("RGBA")

    idle_scaled = scale_to_world_h(idle_raw, WORLD_STAND)
    action_scaled = scale_to_world_h(action_raw, meta["actionWorldH"])

    idle_rig = extract_clean_rig(idle_scaled, is_action=False)
    action_rig = extract_clean_rig(action_scaled, is_action=True)

    frames = {}

    def add_frame(key: str, im: Image.Image, world_h: float, pivot=None, tip=None, source_type="original"):
        cropped, _, _ = trim_rgba(im, pad=2)
        wh = round(world_h, 2)
        px = pivot[0] if pivot else detect_foot_anchor_x(cropped, 0.46)
        py = pivot[1] if pivot else round((cropped.height - 3) / max(1, cropped.height), 4)
        wt = tip or list(meta["weaponTip"])
        frames[key] = {
            "img": cropped,
            "worldH": wh,
            "pivot": [round(px, 4), round(py, 4)],
            "weaponTip": [round(wt[0], 3), round(wt[1], 3)],
            "sourceType": source_type,
        }

    # 1. Authentic original full-body illustrations
    add_frame("idle_0", idle_scaled, WORLD_STAND, pivot=[detect_foot_anchor_x(idle_scaled, 0.45), 0.99], source_type="original")
    act_anchor = 253 / 785 if char_id == "xiang" else (262 / 587 if char_id == "fu" else detect_foot_anchor_x(action_scaled, 0.42))
    add_frame("action_main", action_scaled, meta["actionWorldH"], pivot=[act_anchor, 0.985], tip=[0.96, 0.44], source_type="original")

    # 2. Authentic hand-drawn poses for R03 Xiang & R01 Fu
    if char_id in ("xiang", "fu"):
        base_walk_px = 395.0 if char_id == "xiang" else 379.0
        for i in range(4):
            wim = Image.open(ASSETS / f"train-{char_id}-walk{i}.webp").convert("RGBA")
            wh = (wim.height / base_walk_px) * 163.0
            add_frame(f"walk_{i}", scale_to_world_h(wim, wh), wh, source_type="original")

        authored_map = {
            "cross": (148.0 if char_id == "xiang" else 160.0, [0.38 if char_id == "xiang" else 0.45, 0.985], [0.96, 0.48]),
            "upper": (186.0 if char_id == "xiang" else 174.0, [0.46, 0.985], [0.92, 0.08]),
            "guard": (196.0 if char_id == "xiang" else 170.0, [0.48, 0.985], [0.64, 0.14]),
            "hurt":  (158.0 if char_id == "xiang" else 154.0, [0.48, 0.985], [0.42, 0.66]),
            "down":  (68.0  if char_id == "xiang" else 62.0,  [0.50, 0.94],  [0.88, 0.78]),
        }
        for tag, (wh, piv, tip) in authored_map.items():
            im = Image.open(ASSETS / f"train-{char_id}-{tag}.webp").convert("RGBA")
            add_frame(f"auth_{tag}", scale_to_world_h(im, wh), wh, pivot=piv, tip=tip, source_type="original")

        if char_id == "xiang":
            skill_specs = {
                "skill1_wind":   ("train-xiang-skill1-wind.webp",   124.0, [0.54, 0.98],  [0.06, 0.44]),
                "skill1_strike": ("train-xiang-skill1-strike.webp", 136.0, [0.38, 0.985], [0.97, 0.36]),
                "skill2_wind":   ("train-xiang-skill2-wind.webp",   156.0, [0.48, 0.985], [0.58, 0.88]),
                "skill2_strike": ("train-xiang-skill2-strike.webp", 186.0, [0.44, 0.985], [0.96, 0.06]),
                "skill3_wind":   ("train-xiang-skill3-wind.webp",   168.0, [0.48, 0.985], [0.94, 0.38]),
                "skill3_strike": ("train-xiang-skill3-strike.webp", 150.0, [0.52, 0.985], [0.06, 0.36]),
            }
            for k, (fname, wh, piv, tip) in skill_specs.items():
                im = Image.open(ASSETS / fname).convert("RGBA")
                add_frame(k, scale_to_world_h(im, wh), wh, pivot=piv, tip=tip, source_type="original")

    if char_id == "hy":
        hy_skill_specs = {
            "skill1_strike": ("train-hy-skill1-strike.webp", 154.0, [0.44, 0.985], [0.95, 0.34]),
            "skill2_strike": ("train-hy-skill2-strike.webp", 156.0, [0.38, 0.985], [0.92, 0.38]),
            "skill3_strike": ("train-hy-skill3-strike.webp", 164.0, [0.32, 0.985], [0.94, 0.40]),
        }
        for k, (fname, wh, piv, tip) in hy_skill_specs.items():
            im = Image.open(ASSETS / fname).convert("RGBA")
            add_frame(k, scale_to_world_h(im, wh), wh, pivot=piv, tip=tip, source_type="original")

    # 3. Clean Dual-Base (`idle_rig` & `action_rig`) articulated transition, attack, air & reaction poses
    idle_based_poses = {
        "atk1_prep":    {"upper_body": -9,  "head": 6,   "front_leg": 12,  "back_leg": -14, "pelvisY": 3, "tip": [0.74, 0.34]},
        "atk2_prep":    {"upper_body": -12, "head": 7,   "front_leg": 14,  "back_leg": -16, "pelvisY": 5, "tip": [0.72, 0.42]},
        "atk3_prep":    {"upper_body": -15, "head": 9,   "front_leg": 18,  "back_leg": -20, "pelvisY": 7, "tip": [0.68, 0.28]},
        "heavy_prep":   {"upper_body": -18, "head": 11,  "front_leg": 20,  "back_leg": -22, "pelvisY": 9, "tip": [0.64, 0.24]},
        "air_prep":     {"upper_body": -7,  "head": 5,   "front_leg": 22,  "back_leg": 16,  "groundBottom": False},
        "dodge_pose":   {"upper_body": 18,  "head": -8,  "front_leg": -22, "back_leg": 24,  "pelvisY": 7},
        "guard_pose":   {"upper_body": -6,  "head": 4,   "front_leg": -12, "back_leg": 14,  "pelvisY": 4},
        "guard_hit":    {"upper_body": -13, "head": 8,   "front_leg": -16, "back_leg": 18,  "pelvisY": 6},
        "hit_light":    {"upper_body": -11, "head": -9,  "front_leg": 10,  "back_leg": -10, "pelvisY": 2},
        "hit_heavy":    {"upper_body": -20, "head": -14, "front_leg": 16,  "back_leg": -16, "pelvisY": 4},
        "launch_pose":  {"upper_body": -28, "head": -12, "front_leg": 24,  "back_leg": 12,  "groundBottom": False},
        "down_pose":    {"upper_body": -74, "head": -10, "front_leg": -10, "back_leg": 8,   "pelvisY": 36, "front_leg_dy": -14, "back_leg_dy": -12},
        "getup_pose":   {"upper_body": 22,  "head": -10, "front_leg": -24, "back_leg": 22,  "pelvisY": 14},
        "victory_pose": {"upper_body": -5,  "head": -4,  "front_leg": -8,  "back_leg": 10,  "pelvisY": 0},
        "skill1_prep":  {"upper_body": -14, "head": 8,   "front_leg": 16,  "back_leg": -18, "pelvisY": 6},
        "skill2_prep":  {"upper_body": -11, "head": 6,   "front_leg": 18,  "back_leg": -16, "pelvisY": 7},
        "skill3_prep":  {"upper_body": -16, "head": 9,   "front_leg": -14, "back_leg": 16,  "pelvisY": 6},
    }

    action_based_poses = {
        "atk1_follow":  {"upper_body": 6,   "head": -3,  "front_leg": -8,  "back_leg": 10, "pelvisY": 2, "tip": [0.96, 0.44]},
        "atk2_strike":  {"upper_body": -10, "head": -5,  "front_leg": -10, "back_leg": 12, "pelvisY": 0, "tip": [0.94, 0.22]},
        "atk3_strike":  {"upper_body": 11,  "head": -6,  "front_leg": -14, "back_leg": 16, "pelvisY": 4, "tip": [0.97, 0.48]},
        "heavy_strike": {"upper_body": 15,  "head": -8,  "front_leg": -18, "back_leg": 20, "pelvisY": 6, "tip": [0.98, 0.54]},
        "air_strike":   {"upper_body": 12,  "head": -5,  "front_leg": -14, "back_leg": 22, "groundBottom": False, "tip": [0.96, 0.56]},
        "dash_strike":  {"upper_body": 14,  "head": -7,  "front_leg": -20, "back_leg": 22, "pelvisY": 5, "tip": [0.97, 0.42]},
        "skill1_cast":  {"upper_body": 9,   "head": -5,  "front_leg": -14, "back_leg": 16, "pelvisY": 3, "tip": [0.96, 0.38]},
        "skill2_cast":  {"upper_body": -14, "head": -7,  "front_leg": -8,  "back_leg": 14, "pelvisY": -2, "tip": [0.92, 0.16]},
        "skill3_cast":  {"upper_body": 12,  "head": -6,  "front_leg": -16, "back_leg": 18, "pelvisY": 4, "tip": [0.97, 0.40]},
    }

    for pose_key, cfg in idle_based_poses.items():
        if pose_key not in frames:
            im, wh, piv = compose_pose(idle_rig, cfg)
            add_frame(pose_key, im, wh, pivot=piv, tip=cfg.get("tip", meta["weaponTip"]), source_type="articulated")

    for pose_key, cfg in action_based_poses.items():
        if pose_key not in frames:
            im, wh, piv = compose_pose(action_rig, cfg)
            add_frame(pose_key, im, wh, pivot=piv, tip=cfg.get("tip", meta["weaponTip"]), source_type="articulated")

    return idle_rig, frames


def pack_atlas(char_id: str, parts: dict, frames: dict):
    entries = [(f"part:{pname}", pinfo["img"]) for pname, pinfo in parts.items()]
    entries.extend((fname, finfo["img"]) for fname, finfo in frames.items())
    entries.sort(key=lambda item: item[1].height, reverse=True)

    max_w = 2040
    pad = 3
    cur_x, cur_y, row_h, used_w = pad, pad, 0, 0
    placements = {}

    for key, im in entries:
        w, h = im.size
        if cur_x + w + pad > max_w:
            cur_x = pad
            cur_y += row_h + pad
            row_h = 0
        placements[key] = (cur_x, cur_y, w, h)
        cur_x += w + pad
        row_h = max(row_h, h)
        used_w = max(used_w, cur_x)

    total_h = cur_y + row_h + pad
    if total_h > 2040:
        raise RuntimeError(f"Atlas overflow for {char_id}: {used_w}x{total_h} exceeds 2040x2040!")

    atlas_w = min(2040, max(256, ((used_w + 3) // 4) * 4))
    atlas_h = min(2040, max(256, ((total_h + 3) // 4) * 4))
    atlas_im = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))

    for key, im in entries:
        x, y, _, _ = placements[key]
        atlas_im.paste(im, (x, y))

    ATLAS_DIR.mkdir(parents=True, exist_ok=True)
    atlas_im.save(ATLAS_DIR / f"{char_id}_atlas.webp", "WEBP", quality=90, method=4)

    part_rects = {}
    for pname, pinfo in parts.items():
        x, y, w, h = placements[f"part:{pname}"]
        part_rects[pname] = {
            "x": x, "y": y, "w": w, "h": h,
            "jointLocal": pinfo["jointLocal"],
            "bindWorld": pinfo["bindWorld"],
            "worldSize": pinfo["worldSize"],
        }

    frame_rects = {}
    for fname, finfo in frames.items():
        x, y, w, h = placements[fname]
        frame_rects[fname] = {
            "x": x, "y": y, "w": w, "h": h,
            "worldH": finfo["worldH"],
            "pivot": finfo["pivot"],
            "weaponTip": finfo["weaponTip"],
            "sourceType": finfo["sourceType"],
        }

    return {
        "id": char_id,
        "code": CHAR_META[char_id]["code"],
        "name": CHAR_META[char_id]["name"],
        "style": CHAR_META[char_id]["style"],
        "image": f"atlas/{char_id}_atlas.webp",
        "size": [atlas_w, atlas_h],
        "standingWorldH": WORLD_STAND,
        "parts": part_rects,
        "frames": frame_rects,
    }


def pick_frame(frames: dict, *candidates: str) -> str:
    for c in candidates:
        if c in frames:
            return c
    return "idle_0"


def build_animation_descriptor(char_id: str, atlas_meta: dict):
    fr = atlas_meta["frames"]
    f = lambda *cands: pick_frame(fr, *cands)

    has_walk = "walk_0" in fr
    guard_f = f("auth_guard", "guard_pose")
    hurt_l = f("auth_hurt", "hit_light")
    hurt_h = f("hit_heavy", "auth_hurt")
    down_f = f("auth_down", "down_pose")

    atk1_strike = f("action_main", "atk1_follow")
    atk2_strike = f("auth_upper", "atk2_strike")
    atk3_strike = f("auth_cross", "atk3_strike")
    heavy_strike = f("heavy_strike", "auth_cross", "action_main")

    s1_prep = f("skill1_wind", "skill1_prep")
    s1_hit = f("skill1_strike", "skill1_cast", "action_main")
    s2_prep = f("skill2_wind", "skill2_prep")
    s2_hit = f("skill2_strike", "skill2_cast", "auth_upper")
    s3_prep = f("skill3_wind", "skill3_prep")
    s3_hit = f("skill3_strike", "skill3_cast", "auth_cross")

    clips = {
        "Idle": {
            "mode": "skeletal", "pose": "idle", "blendMs": 90, "loop": True, "playbackSpeed": 1.0,
            "frames": [{"frame": "idle_0", "duration": 14}],
            "hurtbox": [-20, 20, -18, 18, 0, 96],
        },
        "Walk": {
            "mode": "frames" if has_walk else "skeletal",
            "pose": "walk", "blendMs": 80, "loop": True, "playbackSpeed": 1.0,
            "frames": [
                {"frame": f("walk_0", "idle_0"), "duration": 7, "events": ["footstep"]},
                {"frame": f("walk_1", "idle_0"), "duration": 6},
                {"frame": f("walk_2", "idle_0"), "duration": 7, "events": ["footstep"]},
                {"frame": f("walk_3", "idle_0"), "duration": 6},
            ],
            "hurtbox": [-20, 20, -18, 18, 0, 95],
        },
        "RunStart": {
            "mode": "skeletal", "pose": "run_start", "blendMs": 60, "loop": False, "playbackSpeed": 1.0,
            "frames": [{"frame": f("walk_0", "idle_0"), "duration": 3, "rootMotion": [45, 0], "events": ["dust"]}],
            "hurtbox": [-21, 22, -18, 18, 0, 90],
        },
        "RunLoop": {
            "mode": "frames" if has_walk else "skeletal",
            "pose": "run_loop", "blendMs": 70, "loop": True, "playbackSpeed": 1.35,
            "frames": [
                {"frame": f("walk_0", "idle_0"), "duration": 5, "events": ["footstep"]},
                {"frame": f("walk_1", "idle_0"), "duration": 4},
                {"frame": f("walk_2", "idle_0"), "duration": 5, "events": ["footstep"]},
                {"frame": f("walk_3", "idle_0"), "duration": 4},
            ],
            "hurtbox": [-21, 22, -18, 18, 0, 88],
        },
        "RunStop": {
            "mode": "skeletal", "pose": "run_stop", "blendMs": 75, "loop": False, "playbackSpeed": 1.0,
            "frames": [{"frame": f("walk_1", "idle_0"), "duration": 4, "events": ["skid_dust"]}],
            "cancelWindow": {"normal": [0, 4], "skill": [0, 4], "dodge": [0, 4], "jump": [0, 4]},
            "hurtbox": [-20, 20, -18, 18, 0, 92],
        },
        "Turn": {
            "mode": "skeletal", "pose": "turn", "blendMs": 65, "loop": False, "playbackSpeed": 1.0,
            "frames": [{"frame": f("walk_3", "idle_0"), "duration": 4, "events": ["skid_dust"]}],
            "cancelWindow": {"normal": [0, 4], "skill": [0, 4], "dodge": [0, 4], "jump": [0, 4]},
            "hurtbox": [-20, 20, -18, 18, 0, 92],
        },
        "JumpStart": {
            "mode": "skeletal", "pose": "jump_start", "blendMs": 55, "loop": False, "playbackSpeed": 1.0,
            "frames": [{"frame": f("atk1_prep", "idle_0"), "duration": 2, "events": ["jump_dust"]}],
            "hurtbox": [-20, 20, -18, 18, 0, 82],
        },
        "JumpRise": {
            "mode": "skeletal", "pose": "jump_rise", "blendMs": 80, "loop": True, "playbackSpeed": 1.0,
            "frames": [{"frame": f("air_prep", "idle_0"), "duration": 8}],
            "hurtbox": [-19, 19, -18, 18, 10, 96],
        },
        "JumpApex": {
            "mode": "skeletal", "pose": "jump_apex", "blendMs": 90, "loop": True, "playbackSpeed": 1.0,
            "frames": [{"frame": f("air_prep", "idle_0"), "duration": 6}],
            "hurtbox": [-19, 19, -18, 18, 12, 94],
        },
        "JumpFall": {
            "mode": "skeletal", "pose": "jump_fall", "blendMs": 85, "loop": True, "playbackSpeed": 1.0,
            "frames": [{"frame": f("air_prep", "idle_0"), "duration": 8}],
            "hurtbox": [-19, 19, -18, 18, 6, 94],
        },
        "Landing": {
            "mode": "skeletal", "pose": "landing", "blendMs": 70, "loop": False, "playbackSpeed": 1.0,
            "frames": [{"frame": f("atk1_prep", "idle_0"), "duration": 4, "events": ["land_dust"]}],
            "cancelWindow": {"normal": [0, 4], "skill": [0, 4], "dodge": [0, 4], "jump": [1, 4]},
            "hurtbox": [-21, 21, -18, 18, 0, 84],
        },
        "Attack1": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": "atk1_prep",   "duration": 4, "phase": "startup",  "events": ["prep"]},
                {"frame": atk1_strike,   "duration": 5, "phase": "active",   "rootMotion": [130, 0], "events": ["release", "trail"]},
                {"frame": "atk1_follow", "duration": 5, "phase": "recovery", "events": ["follow"]},
                {"frame": f("walk_1", "idle_0"), "duration": 5, "phase": "recovery"},
            ],
            "cancelWindow": {"normal": [6, 17], "skill": [5, 18], "dodge": [6, 18]},
            "hurtbox": [-20, 24, -18, 18, 0, 94],
        },
        "Attack2": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": "atk2_prep",   "duration": 5, "phase": "startup",  "events": ["prep"]},
                {"frame": atk2_strike,   "duration": 5, "phase": "active",   "rootMotion": [150, 0], "events": ["release", "trail"]},
                {"frame": "atk2_strike", "duration": 5, "phase": "recovery", "events": ["follow"]},
                {"frame": f("walk_3", "idle_0"), "duration": 6, "phase": "recovery"},
            ],
            "cancelWindow": {"normal": [7, 19], "skill": [6, 20], "dodge": [7, 20]},
            "hurtbox": [-20, 24, -18, 18, 0, 95],
        },
        "Attack3": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": "atk3_prep",   "duration": 6, "phase": "startup",  "events": ["prep"]},
                {"frame": atk3_strike,   "duration": 6, "phase": "active",   "rootMotion": [195, 0], "events": ["release", "trail"]},
                {"frame": "atk3_strike", "duration": 6, "phase": "recovery", "events": ["follow"]},
                {"frame": guard_f,       "duration": 7, "phase": "recovery", "events": ["dissolve"]},
            ],
            "cancelWindow": {"skill": [8, 22], "dodge": [10, 23]},
            "hurtbox": [-20, 26, -18, 18, 0, 94],
        },
        "HeavyAttack": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": "heavy_prep",  "duration": 9, "phase": "startup",  "events": ["prep", "charge_glint"]},
                {"frame": heavy_strike,  "duration": 7, "phase": "active",   "rootMotion": [240, 0], "events": ["release", "trail", "shockwave"]},
                {"frame": atk3_strike,   "duration": 7, "phase": "recovery", "events": ["follow"]},
                {"frame": guard_f,       "duration": 8, "phase": "recovery", "events": ["dissolve"]},
            ],
            "cancelWindow": {"skill": [11, 24], "dodge": [14, 26]},
            "hurtbox": [-20, 26, -18, 18, 0, 92],
        },
        "AirAttack": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": "air_prep",   "duration": 4, "phase": "startup",  "events": ["prep"]},
                {"frame": "air_strike", "duration": 6, "phase": "active",   "events": ["release", "trail"]},
                {"frame": "air_prep",   "duration": 7, "phase": "recovery"},
            ],
            "cancelWindow": {"skill": [6, 14]},
            "hurtbox": [-19, 22, -18, 18, 8, 92],
        },
        "DashAttack": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": "atk1_prep",   "duration": 4, "phase": "startup",  "rootMotion": [260, 0], "events": ["prep", "dust"]},
                {"frame": "dash_strike", "duration": 6, "phase": "active",   "rootMotion": [290, 0], "events": ["release", "trail", "afterimage"]},
                {"frame": "atk1_follow", "duration": 6, "phase": "recovery"},
                {"frame": f("walk_1", "idle_0"), "duration": 5, "phase": "recovery"},
            ],
            "cancelWindow": {"normal": [7, 17], "skill": [6, 18], "dodge": [8, 18]},
            "hurtbox": [-18, 25, -18, 18, 0, 88],
        },
        "GuardStart": {
            "mode": "frames", "blendMs": 55, "loop": False, "playbackSpeed": 1.0,
            "frames": [{"frame": guard_f, "duration": 3}],
            "hurtbox": [-18, 20, -18, 18, 0, 90],
        },
        "GuardLoop": {
            "mode": "frames" if "auth_guard" in fr else "skeletal",
            "pose": "guard", "blendMs": 80, "loop": True, "playbackSpeed": 1.0,
            "frames": [{"frame": guard_f, "duration": 12}],
            "hurtbox": [-18, 20, -18, 18, 0, 90],
        },
        "GuardHit": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": "guard_hit", "duration": 5, "events": ["guard_spark"]},
                {"frame": guard_f,     "duration": 4},
            ],
            "hurtbox": [-18, 20, -18, 18, 0, 90],
        },
        "Dodge": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": "dodge_pose",          "duration": 4, "events": ["dust", "afterimage"]},
                {"frame": "dodge_pose",          "duration": 6, "events": ["afterimage"]},
                {"frame": f("walk_1", "idle_0"), "duration": 4},
            ],
            "cancelWindow": {"normal": [9, 14], "skill": [8, 14]},
            "hurtbox": [-16, 16, -14, 14, 0, 76],
        },
        "HitLight": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": hurt_l,      "duration": 6},
                {"frame": "hit_light", "duration": 6},
            ],
            "hurtbox": [-21, 21, -18, 18, 0, 94],
        },
        "HitHeavy": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": hurt_h, "duration": 8},
                {"frame": hurt_l, "duration": 8},
            ],
            "hurtbox": [-22, 22, -18, 18, 0, 94],
        },
        "Launch": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": "launch_pose", "duration": 10},
                {"frame": hurt_h,        "duration": 12},
            ],
            "hurtbox": [-22, 22, -18, 18, 6, 92],
        },
        "AirHit": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": "launch_pose", "duration": 7},
                {"frame": hurt_h,        "duration": 9},
            ],
            "hurtbox": [-22, 22, -18, 18, 6, 92],
        },
        "Knockdown": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": down_f, "duration": 20, "events": ["ground_thud"]},
            ],
            "hurtbox": [-26, 26, -18, 18, 0, 36],
        },
        "GetUp": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": "getup_pose",          "duration": 8},
                {"frame": f("walk_1", "idle_0"), "duration": 6},
            ],
            "hurtbox": [-20, 20, -18, 18, 0, 86],
        },
        "Skill1": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": s1_prep,       "duration": 8, "phase": "startup",  "events": ["skill_prep"]},
                {"frame": s1_hit,        "duration": 8, "phase": "active",   "events": ["skill_release", "trail", "afterimage"]},
                {"frame": "atk1_follow", "duration": 6, "phase": "recovery", "events": ["follow"]},
                {"frame": guard_f,       "duration": 6, "phase": "recovery", "events": ["skill_dissolve"]},
            ],
            "cancelWindow": {"skill": [14, 26], "dodge": [16, 28]},
            "hurtbox": [-18, 24, -18, 18, 0, 88],
        },
        "Skill2": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": s2_prep,               "duration": 8, "phase": "startup",  "events": ["skill_prep"]},
                {"frame": s2_hit,                "duration": 9, "phase": "active",   "events": ["skill_release", "trail", "afterimage"]},
                {"frame": "atk2_strike",         "duration": 7, "phase": "recovery", "events": ["follow"]},
                {"frame": f("walk_1", "idle_0"), "duration": 6, "phase": "recovery", "events": ["skill_dissolve"]},
            ],
            "cancelWindow": {"skill": [15, 28], "jump": [13, 26], "dodge": [16, 28]},
            "hurtbox": [-19, 24, -18, 18, 0, 96],
        },
        "Skill3": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": s3_prep,     "duration": 10, "phase": "startup",  "events": ["skill_prep", "charge_glint"]},
                {"frame": s3_hit,      "duration": 8,  "phase": "active",   "events": ["skill_release", "trail", "shockwave"]},
                {"frame": atk3_strike, "duration": 8,  "phase": "active",   "events": ["skill_release", "trail"]},
                {"frame": s3_hit,      "duration": 8,  "phase": "active",   "events": ["skill_release", "trail", "afterimage"]},
                {"frame": guard_f,     "duration": 10, "phase": "recovery", "events": ["skill_dissolve"]},
            ],
            "cancelWindow": {"dodge": [34, 44]},
            "hurtbox": [-20, 25, -18, 18, 0, 94],
        },
        "Victory": {
            "mode": "frames", "blendMs": 90, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": guard_f,        "duration": 10},
                {"frame": "victory_pose", "duration": 30, "events": ["victory_glint"]},
            ],
            "hurtbox": [-20, 20, -18, 18, 0, 96],
        },
        "Defeat": {
            "mode": "frames", "blendMs": 0, "loop": False, "playbackSpeed": 1.0,
            "frames": [
                {"frame": hurt_h, "duration": 8},
                {"frame": down_f, "duration": 40, "events": ["ground_thud"]},
            ],
            "hurtbox": [-26, 26, -18, 18, 0, 30],
        },
    }

    return {
        "id": char_id,
        "code": CHAR_META[char_id]["code"],
        "name": CHAR_META[char_id]["name"],
        "atlas": f"/duel/data/atlases/{char_id}.json",
        "atlasImage": f"/duel/art/atlas/{char_id}_atlas.webp",
        "states": clips,
    }


def main():
    DATA_ATLAS_DIR.mkdir(parents=True, exist_ok=True)
    DATA_ANIM_DIR.mkdir(parents=True, exist_ok=True)

    all_atlases = {}
    all_anims = {}

    for cid in CHARACTERS:
        parts, frames = build_character_frames(cid)
        atlas_meta = pack_atlas(cid, parts, frames)
        anim_desc = build_animation_descriptor(cid, atlas_meta)

        (DATA_ATLAS_DIR / f"{cid}.json").write_text(
            json.dumps(atlas_meta, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        (DATA_ANIM_DIR / f"{cid}.json").write_text(
            json.dumps(anim_desc, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        all_atlases[cid] = atlas_meta
        all_anims[cid] = anim_desc
        orig_count = sum(1 for v in atlas_meta["frames"].values() if v["sourceType"] == "original")
        art_count = sum(1 for v in atlas_meta["frames"].values() if v["sourceType"] == "articulated")
        print(f"[{CHAR_META[cid]['code']} {cid}] atlas={atlas_meta['size']} frames={len(atlas_meta['frames'])} (orig={orig_count}, articulated={art_count}) parts={len(atlas_meta['parts'])} states={len(anim_desc['states'])}")

    manifest_code = (
        "// Auto-generated by tools/build_combat3_assets.py — Combat Engine 3.0 Atlas & Animation Manifest\n"
        f"export const atlasManifest = {json.dumps(all_atlases, ensure_ascii=False)};\n"
        f"export const animationManifest = {json.dumps(all_anims, ensure_ascii=False)};\n"
    )
    MANIFEST_MJS.write_text(manifest_code, encoding="utf-8")
    print(f"Wrote {MANIFEST_MJS} ({len(manifest_code) // 1024} KB)")


if __name__ == "__main__":
    main()

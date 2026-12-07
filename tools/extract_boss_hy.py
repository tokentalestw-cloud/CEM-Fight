"""
Extract clean transparent sprites & portrait for Chapter 1 Final Boss HY
from chroma-green (#00FF00) illustrations while preserving cyan CV holograms,
white thesis papers, silver CR2032 coin cells, and blue 18650 batteries.
"""

from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets"
BRAIN = Path(r"C:\Users\a2132\.gemini\antigravity\brain\febed544-0bd7-4b2c-bc5f-1366546eb603")

SOURCES = {
    "idle":   BRAIN / "boss_hy_idle_whitecoat_1796641178467.jpg",
    "action": BRAIN / "boss_hy_action_whitecoat_1796641212143.jpg",
    "paper":  BRAIN / "boss_hy_paper_whitecoat_1796641224977.jpg",
    "cv":     None,  # Filled dynamically from latest boss_hy_cv_whitecoat_*.jpg
}


def key_green_preserve_cyan(im: Image.Image) -> Image.Image:
    im = im.convert("RGBA")
    w, h = im.size
    px = im.load()

    for y in range(h):
        for x in range(w):
            r, g, b, _ = px[x, y]
            rb_max = r if r > b else b
            excess = g - rb_max

            # Pure chroma green (#00FF00) has very high excess green (g - max(r,b) > 105) and low blue
            if excess >= 115 and b < 110:
                px[x, y] = (0, 0, 0, 0)
            elif excess > 38 and b < 155:
                # Smooth anti-aliased edge ramp + green spill suppression
                t = 1.0 - (excess - 38) / (115 - 38)
                alpha = max(0, min(255, int(round(t * 255))))
                clean_g = min(g, rb_max + 10)
                px[x, y] = (r, clean_g, b, alpha)
            else:
                # Subtle despill on near-green dark outlines while leaving cyan (high B) untouched
                if excess > 18 and b < 120:
                    g = min(g, rb_max + 16)
                px[x, y] = (r, g, b, 255)

    bbox = im.getchannel("A").point(lambda a: 255 if a > 12 else 0).getbbox()
    if bbox:
        pad = 4
        im = im.crop((
            max(0, bbox[0] - pad),
            max(0, bbox[1] - pad),
            min(w, bbox[2] + pad),
            min(h, bbox[3] + pad),
        ))
    return im


def resize_height(im: Image.Image, target_h: int) -> Image.Image:
    tw = max(16, int(round(im.width * (target_h / max(1, im.height)))))
    return im.resize((tw, target_h), Image.Resampling.LANCZOS)


def main():
    cv_candidates = sorted(BRAIN.glob("boss_hy_cv_whitecoat_*.jpg"))
    cv_path = cv_candidates[-1] if cv_candidates else (BRAIN / "boss_hy_cv_ultimate_1796602409358.jpg")

    # Mirror idle horizontally so HY faces canonically right (+1) like all other CEM sprites
    idle_rgba = key_green_preserve_cyan(Image.open(SOURCES["idle"]).transpose(Image.Transpose.FLIP_LEFT_RIGHT))
    action_rgba = key_green_preserve_cyan(Image.open(SOURCES["action"]))
    paper_rgba = key_green_preserve_cyan(Image.open(SOURCES["paper"]))
    cv_rgba = key_green_preserve_cyan(Image.open(cv_path))

    # Save canonical 836px-tall standing sprite & action/skill sprites
    idle_out = resize_height(idle_rgba, 836)
    action_out = resize_height(action_rgba, 540)
    paper_out = resize_height(paper_rgba, 520)
    cv_out = resize_height(cv_rgba, 560)

    idle_out.save(ASSETS / "hy_idle.png", "PNG")
    action_out.save(ASSETS / "hy_action.png", "PNG")
    action_out.save(ASSETS / "train-hy-skill1-strike.webp", "WEBP", quality=92)
    paper_out.save(ASSETS / "train-hy-skill2-strike.webp", "WEBP", quality=92)
    cv_out.save(ASSETS / "train-hy-skill3-strike.webp", "WEBP", quality=92)

    # Extract 218x218 portrait centered on HY's face & shoulders from idle_rgba
    iw, ih = idle_rgba.size
    side = int(ih * 0.34)
    cx = int(iw * 0.49)
    cy = int(ih * 0.165)
    x0 = max(0, cx - side // 2)
    y0 = max(0, cy - int(side * 0.46))
    portrait_crop = idle_rgba.crop((x0, y0, min(iw, x0 + side), min(ih, y0 + side)))
    portrait_bg = Image.new("RGBA", portrait_crop.size, (14, 24, 42, 255))
    portrait_bg.alpha_composite(portrait_crop)
    portrait_218 = portrait_bg.resize((218, 218), Image.Resampling.LANCZOS)
    portrait_218.save(ASSETS / "hy_portrait.png", "PNG")

    # Build verification contact sheet on dark arena slate
    previews = [idle_out, action_out, paper_out, cv_out, portrait_218]
    sheet = Image.new("RGBA", (1320, 360), (18, 26, 38, 255))
    draw = ImageDraw.Draw(sheet)
    labels = ["hy_idle.png", "hy_action (Coin+18650)", "skill2 (Paper Storm)", "skill3 (CV Curve)", "hy_portrait.png"]
    for i, (pim, lbl) in enumerate(zip(previews, labels)):
        thumb = pim.copy()
        thumb.thumbnail((245, 300))
        ox = i * 260 + (250 - thumb.width) // 2 + 8
        oy = (315 - thumb.height) // 2 + 8
        sheet.alpha_composite(thumb, (ox, oy))
        draw.text((i * 260 + 18, 332), f"{lbl} {pim.size}", fill=(210, 235, 255, 255))
    sheet.save(BRAIN / "scratch" / "hy_extracted_sheet.png")
    print("Extracted Boss HY sprites:", [p.size for p in previews])


if __name__ == "__main__":
    main()

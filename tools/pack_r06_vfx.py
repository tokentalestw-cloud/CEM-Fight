"""Pack approved R06 transparent textures into the combat renderer's atlas."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "art-production/skill-evolution/r06"
OUTPUT = ROOT / "assets/vfx/r06-production.webp"

# Runtime coordinates are in deployment/duel/training/r06-production-art.mjs.
SLOTS = {
    "blade": ((499, 265), (0, 0, 348, 185)),
    "fragments": ((452, 357), (358, 0, 305, 241)),
    "palm": ((492, 440), (673, 0, 315, 282)),
    "finger": ((152, 504), (0, 253, 106, 350)),
    "thumb": ((416, 329), (119, 253, 277, 219)),
    "slam": ((646, 329), (409, 294, 515, 262)),
}


def main():
    atlas = Image.new("RGBA", (1024, 768))
    for name, (source_size, (x, y, width, height)) in SLOTS.items():
        path = SOURCE / f"{name}.png"
        with Image.open(path) as image:
            if image.mode != "RGBA" or image.size != source_size:
                raise ValueError(f"{path.name} requires RGBA at {source_size}")
            low, high = image.getchannel("A").getextrema()
            if low > 16 or high < 192:
                raise ValueError(f"{path.name} requires transparent and opaque pixels")
            tile = image.resize((width, height), Image.Resampling.LANCZOS)
            atlas.paste(tile, (x, y))
    atlas.save(OUTPUT, quality=91, method=4)


if __name__ == "__main__":
    main()

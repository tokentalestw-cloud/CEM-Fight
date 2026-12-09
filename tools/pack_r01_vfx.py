"""Pack approved R01 transparent textures into the combat renderer's atlas."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "art-production/skill-evolution/r01"
OUTPUT = ROOT / "assets/vfx/r01-production.webp"

# Runtime coordinates are in deployment/duel/training/r01-production-art.mjs.
SLOTS = {
    "fist": ((496, 336), (0, 0, 347, 235)),
    "head": ((498, 435), (358, 0, 306, 267)),
    "jaw": ((422, 222), (675, 0, 248, 130)),
    "body": ((505, 279), (0, 280, 350, 193)),
    "tail": ((489, 229), (363, 280, 325, 152)),
    "fire": ((504, 290), (0, 485, 414, 238)),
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

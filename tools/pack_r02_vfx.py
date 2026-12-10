"""Pack approved R02 transparent textures into the combat renderer's atlas."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "art-production/skill-evolution/r02"
OUTPUT = ROOT / "assets/vfx/r02-production.webp"

# Runtime coordinates are in deployment/duel/training/r02-production-art.mjs.
SLOTS = {
    "charge": ((255, 498), (0, 0, 175, 342)),
    "counter": ((495, 461), (185, 0, 283, 264)),
    "tower": ((406, 497), (478, 0, 260, 318)),
    "debris": ((484, 227), (0, 355, 318, 149)),
    "impact": ((453, 448), (329, 355, 270, 267)),
    "shock": ((505, 210), (611, 355, 385, 160)),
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

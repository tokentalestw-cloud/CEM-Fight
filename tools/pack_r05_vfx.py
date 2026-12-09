"""Pack approved R05 transparent textures into the combat renderer's atlas."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "art-production/skill-evolution/r05"
OUTPUT = ROOT / "assets/vfx/r05-production.webp"

# Runtime coordinates are in deployment/duel/training/r05-production-art.mjs.
SLOTS = {
    "rupture": ((512, 340), (0, 0, 340, 226)),
    "rear": ((512, 422), (350, 0, 340, 258)),
    "front": ((512, 269), (700, 0, 322, 170)),
    "decoy": ((380, 546), (0, 260, 270, 412)),
    "cuff": ((471, 520), (282, 272, 300, 330)),
    "debris": ((506, 496), (590, 274, 320, 315)),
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

"""Pack approved R07–R09 transparent textures into the combat renderer's atlas."""
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "art-production/skill-evolution/r07-r09"
OUTPUT = ROOT / "assets/vfx/r07-r09-production.webp"

# Runtime coordinates are in deployment/duel/training/r07-r09-production-art.mjs.
SLOTS = {
    "book": ((397, 369), (0, 0, 320, 297)),
    "rewind": ((414, 412), (340, 0, 320, 318)),
    "memory": ((420, 377), (680, 0, 320, 287)),
    "dash": ((413, 358), (0, 340, 320, 277)),
    "spear": ((436, 154), (340, 340, 320, 113)),
    "storm": ((325, 436), (680, 340, 239, 320)),
    "orb": ((409, 365), (0, 680, 320, 286)),
    "field": ((426, 377), (340, 680, 320, 283)),
    "vortex": ((420, 282), (680, 680, 320, 215)),
}


def main():
    atlas = Image.new("RGBA", (1024, 1024))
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

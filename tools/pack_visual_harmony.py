"""Pack and validate the Visual Harmony rollout artwork.

Packing requires Pillow, NumPy and SciPy. --check checks deliverables with Pillow.
"""
import argparse
from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[1]
SOURCE = REPO / "art-production/visual-harmony/rollout"
ASSETS = REPO / "assets"

BACKDROPS = {
    "library": "harmony-library.webp",
    "plum": "harmony-plum.webp",
    "harbor-stage": "chapter2/backgrounds/stage02/harmony.webp",
    "market-stage": "chapter2/backgrounds/stage03/harmony.webp",
    "grove-stage": "chapter2/backgrounds/stage04/harmony.webp",
    "factory": "chapter2/backgrounds/stage05/harmony.webp",
    "fortress": "chapter2/backgrounds/stage06/harmony.webp",
}

BOARDS = {
    "campus": ("harmony-campus-dog.webp", "harmony-campus-squirrel.webp"),
    "harbor": ("mudskipper", "fiddler-crab", "kite-phantom"),
    "market": ("meatball-mimic", "noodle-yokai", "persimmon-sprite", "tea-sorcerer"),
    "grove": ("leopard-cat-assassin", "rainbow-barbet", "ancient-tree-spirit", "tung-fairy"),
    "lab": ("wafer-sentinel", "patrol-drone", "cleanroom-android", "glass-chimera"),
    "boss": ("chapter2/boss/harmony-zephyr.webp",),
}


def enemy_path(name):
    return name if name.endswith(".webp") else f"chapter2/enemies/harmony-{name}.webp"


def pack_board(board, destinations, source_directory=SOURCE):
    import numpy as np
    from scipy.ndimage import distance_transform_edt, find_objects, label

    with Image.open(source_directory / f"{board}.png") as source:
        if source.mode != "RGBA":
            raise ValueError(f"{board} requires RGBA")
        pixels = np.asarray(source)
    alpha = pixels[:, :, 3]
    regions, count = label(alpha > 32)
    area = np.bincount(regions.ravel())
    bounds = find_objects(regions)
    actors = [actor for actor in range(1, count + 1) if area[actor] >= 2000]
    if len(actors) != len(destinations):
        raise ValueError(f"{board}: expected {len(destinations)} separate actors, got {len(actors)}")
    actors.sort(key=lambda i: bounds[i - 1][1].start)
    distance, nearest = distance_transform_edt(regions == 0, return_indices=True)
    labels = regions[tuple(nearest)]
    for actor, output in zip(actors, destinations, strict=True):
        isolated = pixels.copy()
        isolated[:, :, 3] = np.where((labels == actor) & (distance <= 3), alpha, 0)
        frame = Image.fromarray(isolated)
        frame = frame.crop(frame.getchannel("A").getbbox())
        # Leave a small transparent border for sampling and edge validation.
        limit = 620 if board == "boss" else 438
        frame.thumbnail((limit, limit), Image.Resampling.LANCZOS)
        sprite = Image.new("RGBA", (frame.width + 4, frame.height + 4))
        sprite.paste(frame, (2, 2))
        sprite.save(ASSETS / enemy_path(output), quality=90, method=4)


def validate():
    backdrop_paths = [*BACKDROPS.values(), "chapter2/backgrounds/stage01/harmony.webp"]
    sprite_paths = [enemy_path(name) for names in BOARDS.values() for name in names]
    sprite_paths += [enemy_path(name) for name in ("bamboo-imp", "stone-guardian", "wind-sprite")]
    for path in backdrop_paths:
        with Image.open(ASSETS / path) as image:
            image.load()
            if image.mode != "RGB" or image.width < 1280 or not 1.7 < image.width / image.height < 1.9:
                raise ValueError(f"{path}: expected opaque landscape image")
    for path in sprite_paths:
        with Image.open(ASSETS / path) as image:
            image.load()
            if image.mode != "RGBA" or min(image.size) < 96:
                raise ValueError(f"{path}: expected RGBA sprite")
            alpha = image.getchannel("A")
            if alpha.getextrema() != (0,255) or sum(alpha.histogram()[128:]) < 1000:
                raise ValueError(f"{path}: invalid alpha coverage")
    print(f"PASS {len(backdrop_paths)} landscape backgrounds and {len(sprite_paths)} RGBA sprites")


def main():
    args = argparse.ArgumentParser()
    args.add_argument("--check", action="store_true")
    if not args.parse_args().check:
        for source, path in BACKDROPS.items():
            with Image.open(SOURCE / f"{source}.png") as image:
                image.convert("RGB").save(ASSETS / path, quality=89, method=4)
        for board, output in BOARDS.items():
            pack_board(board, output)
    validate()


if __name__ == "__main__":
    main()

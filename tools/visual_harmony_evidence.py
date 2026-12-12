"""Collect captures from tests/capture-visual-harmony.cjs --rollout --mobile."""
import argparse
import shutil
from pathlib import Path

from PIL import Image, ImageDraw

REVIEW = Path("deployment/duel/rig-review/evidence")
ROSTER = ("fu", "sheng", "xiang", "qi", "xuan", "chi", "min", "wei", "yun")
MOVES = ("skill1", "skill2", "awaken")
VERSIONS = ("before", "after")


def sheet(source, output, cells, columns, tile_width):
    tile_height = round(tile_width * 390 / 844)
    col_width, row_height = tile_width + 8, tile_height + 27
    rows = (len(cells) + columns - 1) // columns
    canvas = Image.new("RGB", (columns * col_width, rows * row_height), "#141d21")
    labels = ImageDraw.Draw(canvas)
    for index, (name, caption) in enumerate(cells):
        col, row = index % columns, index // columns
        x, y = col * col_width + 4, row * row_height + 6
        labels.text((x,y), caption, fill="#eee0c3")
        with Image.open(source / (name + ".jpg")) as tile:
            tile.thumbnail((tile_width, tile_height),Image.Resampling.LANCZOS)
            canvas.paste(tile,(x,y+16))
    canvas.save(output,quality=89,optimize=True)


def paired(stem, label):
    return [(stem+"-"+version,f"{label} / {version.upper()}") for version in VERSIONS]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("capture",type=Path)
    parser.add_argument("--41", dest="polish", action="store_true")
    args = parser.parse_args()
    source = args.capture
    output = REVIEW / ("harmony-41" if args.polish else "rollout")
    output.mkdir(parents=True,exist_ok=True)
    for chapter in (1,2):
        stages = [entry for stage in range(1,7) for entry in
                  paired(f"audit-{chapter}-{stage}",f"{chapter}-{stage}")]
        sheet(source,output/f"chapter-{chapter}.jpg",stages,4,415)
    bosses = [entry for chapter in (1,2) for entry in
              paired(f"boss-{chapter}-phase3",f"CH {chapter} BOSS")]
    sheet(source,output/"bosses.jpg",bosses,2,540)
    wave_files = sorted(source.glob("audit-2-*-wave*-before.jpg"))
    waves = [entry for path in wave_files for entry in
             paired(path.stem.removesuffix("-before"),path.stem.removeprefix("audit-").removesuffix("-before").upper())]
    sheet(source,output/"enemy-waves.jpg",waves,6,280)
    for group in range(3):
        roster = ROSTER[group*3:group*3+3]
        skills = [entry for id in roster for move in MOVES for entry in paired(f"{id}-{move}",f"{id.upper()} {move.upper()}")]
        sheet(source,output/f"skills-{group+1}.jpg",skills,6,310)
        skins = []
        for id in roster:
            for path in sorted(source.glob(f"skin-{id}-*-before.jpg")):
                label = path.stem.removeprefix("skin-").removesuffix("-before")
                skins += paired(path.stem.removesuffix("-before"),label.upper())
        sheet(source,output/f"skins-{group+1}.jpg",skins,4,400)
    if args.polish:
        poses=[entry for name in ("attack","hit","down","rise") for entry in paired(f"bamboo-{name}",name.upper())]
        sheet(source,output/"bamboo-poses.jpg",poses,4,415)
        full=output/"full"
        full.mkdir(exist_ok=True)
        originals=[f"audit-{chapter}-{stage}" for chapter in (1,2) for stage in range(1,7)]
        originals += [f"{hero}-awaken" for hero in ROSTER]
        originals += [f"boss-{chapter}-phase3" for chapter in (1,2)]
        for stem in originals:
            for version in VERSIONS:
                name=f"{stem}-{version}.jpg"
                shutil.copyfile(source/name,full/name)
    for clip in (*ROSTER,"stage-tour"):
        for version in VERSIONS:
            name = f"{clip}-{version}.mp4"
            shutil.copyfile(source / name, REVIEW / (("harmony-41-" if args.polish else "harmony-rollout-")+name))
    for name in ("mobile-667.jpg","mobile-812.jpg","mobile-844.jpg","parity.json"):
        shutil.copyfile(source / name,output / name)


if __name__ == "__main__":
    main()

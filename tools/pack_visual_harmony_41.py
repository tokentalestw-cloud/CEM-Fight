"""Prepare and validate 4.1 scene layers, separate poses and authored VFX cells."""
import argparse
from pathlib import Path
from PIL import Image
from pack_visual_harmony import ASSETS, REPO, pack_board, validate

SOURCE = REPO / "art-production/visual-harmony/4-1"
BACKDROPS = ("lawn", "cafeteria", "materials", "delta")
ENEMIES = {
    "campus": ("harmony-bike-admin.webp","harmony-strange-person.webp"),
    "assist": ("harmony-george.webp","harmony-tr.webp"),
    "hy": ("harmony-hy.webp",),
    "bamboo-poses": tuple(f"chapter2/enemies/harmony-bamboo-{pose}.webp" for pose in
                         ("attack","hit","down","rise")),
}
CANOPY = "chapter2/backgrounds/stage01/harmony-bamboo-canopy.webp"

# Boundaries are gutters checked against the master sheets. The frame art is
# scaled uniformly within each row and placed on a common ground baseline.
MOTION_CUTS = {
    "roots": (0,395,935,1602,2172),
    "crystal": (0,695,1370,2172),
    "fingers": (0,730,1500,2172),
    "blade": (0,695,1490,2172),
    "dragon": (0,552,1430,2172),
}
CELL = (256,176)
ATLAS = "vfx/harmony-motion41.webp"


def pack_motion():
    atlas = Image.new("RGBA",(CELL[0]*4,CELL[1]*len(MOTION_CUTS)))
    for row, (name, cuts) in enumerate(MOTION_CUTS.items()):
        with Image.open(SOURCE / (name+".png")) as image:
            if image.mode!="RGBA" or image.width!=cuts[-1]:
                raise ValueError(name)
            frames=[]
            for left,right in zip(cuts,cuts[1:]):
                frame=image.crop((left,0,right,image.height))
                frames.append(frame.crop(frame.getchannel("A").getbbox()))
        scale=min((CELL[0]-8)/max(f.width for f in frames),(CELL[1]-8)/max(f.height for f in frames))
        for col,frame in enumerate(frames):
            frame=frame.resize((round(frame.width*scale),round(frame.height*scale)),Image.Resampling.LANCZOS)
            atlas.paste(frame,(col*CELL[0]+(CELL[0]-frame.width)//2,(row+1)*CELL[1]-4-frame.height))
    atlas.save(ASSETS / ATLAS,quality=90,method=4)


def check():
    validate()
    for name in BACKDROPS:
        with Image.open(ASSETS / f"harmony-{name}.webp") as image:
            if image.mode!="RGB" or image.size!=(1672,941):
                raise ValueError(name)
    for name in [CANOPY,ATLAS,*[name for names in ENEMIES.values() for name in names]]:
        with Image.open(ASSETS / name) as image:
            if image.mode!="RGBA" or image.getchannel("A").getextrema()!=(0,255):
                raise ValueError(name)
    with Image.open(ASSETS / ATLAS) as image:
        for row,cuts in enumerate(MOTION_CUTS.values()):
            for col in range(len(cuts)-1):
                box=(col*CELL[0],row*CELL[1],(col+1)*CELL[0],(row+1)*CELL[1])
                alpha=image.crop(box).getchannel("A")
                if sum(alpha.histogram()[120:])<200:
                    raise ValueError(f"empty atlas cell {row}:{col}")
    print("PASS 4 new backdrops, 1 canopy, 5 new enemy portraits, 4 enemy poses and 16 VFX cells")


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--check",action="store_true")
    if not parser.parse_args().check:
        for name in BACKDROPS:
            with Image.open(SOURCE / (name+".png")) as image:
                image.convert("RGB").save(ASSETS / f"harmony-{name}.webp",quality=89,method=4)
        for name,destinations in ENEMIES.items():
            pack_board(name,destinations,SOURCE)
        with Image.open(SOURCE / "canopy.png") as image:
            image.resize((836,470),Image.Resampling.LANCZOS).save(ASSETS / CANOPY,quality=88,method=4)
        pack_motion()
    check()


if __name__=="__main__":
    main()

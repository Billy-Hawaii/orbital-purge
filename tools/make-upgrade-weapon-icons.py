#!/usr/bin/env python3
"""Create distinct 64x64 weapon-card icons for the new weapons by palette-mapping
existing PixelLab weapon silhouettes (no API generation, no silhouette copying from
external IP). Output is committed as generated upgrade content."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PIX = ROOT / "assets" / "pixellab"
OUT = PIX / "upgrade" / "weapons"
OUT.mkdir(parents=True, exist_ok=True)

def remap(src: Path, dest: Path, palette: list[tuple[int, int, int]]):
    im = Image.open(src).convert("RGBA")
    if im.size != (64, 64):
        raise SystemExit(f"{src}: unexpected size {im.size}")
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    px = im.load()
    dst = out.load()
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255.0
            idx = min(len(palette) - 1, int(lum * len(palette)))
            dst[x, y] = (*palette[idx], a)
    out.save(dest)
    print("wrote", dest.relative_to(ROOT))

remap(PIX / "armory-expansion/art/weapon-riptide.png", OUT / "arcloom.png",
      [(9, 13, 26), (18, 35, 65), (35, 109, 145), (90, 218, 250), (215, 249, 255)])
remap(PIX / "armory/art/weapon-longspur.png", OUT / "railspike.png",
      [(18, 14, 18), (47, 35, 33), (102, 67, 51), (198, 135, 100), (255, 224, 175)])
remap(PIX / "armory-expansion/art/weapon-splitfang.png", OUT / "rimecaster.png",
      [(8, 16, 27), (22, 51, 72), (51, 125, 159), (130, 220, 240), (225, 252, 255)])
remap(PIX / "armory-expansion/art/weapon-warden.png", OUT / "anchor.png",
      [(17, 12, 27), (48, 29, 72), (102, 60, 148), (197, 116, 244), (255, 224, 174)])

#!/usr/bin/env python3
"""Compose the v3 idempotent animation frames into the original combat-atlas canvas.

Direction-major packing: 30 slots per direction
  idle 4, move 6, attack 8, defend 4, hit 4, death 4  (total 30)
Four directions ×30 =120 cells = the original 10 columns ×12 rows.
The atlas filename and pixel dimensions stay identical to the old combat atlas.
"""
import argparse
import json
import os
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PIX = ROOT / "assets" / "pixellab"
DIRS = ["east", "south", "west", "north"]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--char", required=True)
    args = ap.parse_args()
    ch = args.char
    manifest = json.loads((PIX / "reanimate" / "manifest.json").read_text(encoding="utf-8"))
    states = manifest["states"]
    dirs = manifest.get("dirs", DIRS)
    old_rel = f"directions/{ch}/combat-atlas.png"
    old_path = PIX / old_rel
    still = Image.open(PIX / f"directions/{ch}/stills/east.png").convert("RGBA")
    cell = still.width
    if still.height != cell:
        raise SystemExit(f"{ch}: inconsistent cell size")
    if old_path.is_file():
        old = Image.open(old_path).convert("RGBA")
        if old.width % cell or old.height % cell:
            raise SystemExit(f"{ch}: old atlas is not a multiple of the cell size")
        cols, rows = old.width // cell, old.height // cell
    else:
        cols, rows = 10, 12
        old = Image.new("RGBA", (cols * cell, rows * cell), (0, 0, 0, 0))
    block = 30
    if cols * rows != block * len(dirs):
        raise SystemExit(f"{ch}: canvas {cols}x{rows} does not fit {block} slots x {len(dirs)} dirs")
    atlas = Image.new("RGBA", old.size, (0, 0, 0, 0))
    filled = 0
    for di, d in enumerate(dirs):
        for st in states:
            fr = PIX / "reanimate" / "frames" / ch / st["id"] / d
            names = sorted(n for n in os.listdir(fr) if n.endswith(".png")) if fr.is_dir() else []
            if len(names) != st["frames"]:
                raise SystemExit(f"{ch}/{st['id']}/{d}: expected {st['frames']} frames, found {len(names)}")
            for i, name in enumerate(names):
                im = Image.open(fr / name).convert("RGBA")
                if im.size != (cell, cell):
                    raise SystemExit(f"{ch}/{st['id']}/{d}/{name}: {im.size} != {(cell, cell)}")
                slot = di * block + st["slot"] + i
                x, y = (slot % cols) * cell, (slot // cols) * cell
                atlas.paste(im, (x, y))
                filled += 1
    if filled != cols * rows:
        raise SystemExit(f"{ch}: filled {filled} != {cols * rows} cells")
    atlas.save(old_path, optimize=True)
    print(json.dumps({"char": ch, "file": old_rel, "width": atlas.width, "height": atlas.height,
                      "cell": cell, "columns": cols, "rows": rows, "dirs": dirs,
                      "layout": "direction-major", "slotsPerDirection": block,
                      "states": {s["id"]: {"slot": s["slot"], "frameCount": s["frames"], "fps": s["fps"], "loop": s["loop"]} for s in states}}))


if __name__ == "__main__":
    main()

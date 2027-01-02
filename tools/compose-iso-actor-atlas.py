#!/usr/bin/env python3
"""Compose 8-direction isometric actor frames into a direction-major atlas.

Each direction has 30 slots (idle4, move6, attack8, defend4, hit4, death4).
Eight directions = 240 cells; default grid is 16 columns x 15 rows.
"""
import argparse
import json
import statistics
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PIX = ROOT / "assets" / "pixellab"
DEFAULT_STATES = "idle:4,move:6,attack:8,defend:4,hit:4,death:4"
DEFAULT_DIRS = "E,SE,S,SW,W,NW,N,NE"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--actor", required=True)
    ap.add_argument("--columns", type=int, default=16)
    ap.add_argument("--dirs", default=DEFAULT_DIRS)
    ap.add_argument("--states", default=DEFAULT_STATES)
    args = ap.parse_args()
    actor = args.actor
    STATES = [(part.split(":")[0], int(part.split(":")[1])) for part in args.states.split(",")]
    DIRS = args.dirs.split(",")
    still = Image.open(PIX / f"iso/actors/{actor}/stills/{DIRS[0]}.png").convert("RGBA")
    cell = still.width
    if still.height != cell:
        raise SystemExit(f"{actor}: inconsistent still dimensions")
    block = sum(f for _, f in STATES)
    total = block * len(DIRS)
    cols = args.columns
    rows = (total + cols - 1) // cols
    atlas = Image.new("RGBA", (cols * cell, rows * cell), (0, 0, 0, 0))
    slot = 0
    for di, d in enumerate(DIRS):
        for state, frames in STATES:
            fr = PIX / "iso" / "actors" / actor / "frames" / state / d
            names = sorted(n for n in fr.iterdir() if n.suffix == ".png") if fr.is_dir() else []
            if len(names) != frames:
                raise SystemExit(f"{actor}/{state}/{d}: expected {frames}, found {len(names)}")
            for i, fn in enumerate(names):
                im = Image.open(fn).convert("RGBA")
                if im.size != (cell, cell):
                    raise SystemExit(f"{actor}/{state}/{d}/{fn.name}: {im.size} != {(cell, cell)}")
                s = di * block + i + sum(f for st, f in STATES[:[x for x, _ in STATES].index(state)])
                atlas.paste(im, ((s % cols) * cell, (s // cols) * cell))
            slot += frames
    # Ground-footprint anchor after baked pads were stripped: the lowest opaque
    # foot/claw pixel row (exclusive bbox bottom) becomes the ground contact point.
    # Median over the stored directions.
    anchors = []
    for d in DIRS:
        im = Image.open(PIX / f"iso/actors/{actor}/stills/{d}.png").convert("RGBA")
        bb = im.getchannel("A").getbbox()
        if bb:
            anchors.append(bb[3] / cell)
    ground_anchor_y = round(statistics.median(anchors), 4) if anchors else 0.5
    out = PIX / "iso" / "actors" / actor / "iso-atlas.png"
    atlas.save(out, optimize=True)
    print(json.dumps({"actor": actor, "file": f"iso/actors/{actor}/iso-atlas.png", "width": atlas.width, "height": atlas.height,
                      "cell": cell, "columns": cols, "rows": rows, "dirs": DIRS, "layout": "isometric-direction-major",
                      "slotsPerDirection": block,
                      "states": dict(STATES), "groundAnchorY": ground_anchor_y }))


if __name__ == "__main__":
    main()

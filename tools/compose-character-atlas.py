#!/usr/bin/env python3
"""Pack one character's cardinal stills + walk strips into a single PNG atlas.

Layout: one row per direction (east, south, west, north). Column 0 is the
idle still; columns 1..N are the generated walk frames in playback order.
The game only has to fetch one PNG per character instead of ten.
"""
import argparse
import json
import os

from PIL import Image


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--root", required=True)
    parser.add_argument("--char", required=True)
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    base = os.path.join(args.root, args.char)
    directions = ["east", "south", "west", "north"]
    rows = []
    frame_count = None
    cell = None
    for direction in directions:
        still = Image.open(os.path.join(base, "stills", direction + ".png")).convert("RGBA")
        strip = Image.open(os.path.join(base, "walk", direction + ".png")).convert("RGBA")
        if still.width != still.height:
            raise SystemExit(f"{args.char}/{direction}: still is not square")
        frames = strip.width // strip.height
        if strip.width % strip.height != 0:
            raise SystemExit(f"{args.char}/{direction}: strip is not a whole number of square frames")
        if cell is None:
            cell = still.width
            frame_count = frames
        if still.width != cell or strip.height != cell or frames != frame_count:
            raise SystemExit(f"{args.char}/{direction}: inconsistent frame sizes/counts")
        row = Image.new("RGBA", (cell * (frames + 1), cell), (0, 0, 0, 0))
        row.paste(still, (0, 0))
        for index in range(frames):
            frame = strip.crop((index * cell, 0, (index + 1) * cell, cell))
            row.paste(frame, ((index + 1) * cell, 0))
        rows.append(row)
    columns = frame_count + 1
    atlas = Image.new("RGBA", (cell * columns, cell * len(directions)), (0, 0, 0, 0))
    for row_index, row in enumerate(rows):
        atlas.paste(row, (0, row_index * cell))
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    atlas.save(args.out, optimize=True)
    print(json.dumps({
        "file": args.out, "width": atlas.width, "height": atlas.height,
        "cellSize": cell, "columns": columns, "rows": len(directions),
        "frameCount": frame_count, "stillColumn": 0, "walkColumnStart": 1,
        "dirs": directions, "frames": len(directions) * columns,
    }))


if __name__ == "__main__":
    main()

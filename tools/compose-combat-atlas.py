#!/usr/bin/env python3
"""Pack idle/walk + attack + defend art into one combat atlas per character.

Grid: four direction rows per state block, directions east/south/west/north.
  rows 0..3   idle:  column 0 = still, columns 1..N = walk cycle
  rows 4..7   attack: columns 0..N = generated attack frames
  rows 8..11  defend: columns 0..N = generated defend frames
Every cell is square and the same size. Unused cells stay transparent.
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
    states = ["attack", "defend"]

    cell = None
    walk_frames = None
    action_frames = {}
    strips = {}
    for direction in directions:
        still = Image.open(os.path.join(base, "stills", direction + ".png")).convert("RGBA")
        if still.width != still.height:
            raise SystemExit(f"{args.char}/{direction}: still is not square")
        cell = still.width
        strips[("idle", direction)] = (still, Image.open(os.path.join(base, "walk", direction + ".png")).convert("RGBA"))
        for state in states:
            strip = Image.open(os.path.join(base, "actions", state, direction + ".png")).convert("RGBA")
            if strip.height != cell or strip.width % cell != 0:
                raise SystemExit(f"{args.char}/{state}/{direction}: inconsistent action strip size")
            count = strip.width // cell
            action_frames.setdefault(state, count)
            if action_frames[state] != count:
                raise SystemExit(f"{args.char}/{state}: frame count differs by direction")
            strips[(state, direction)] = strip

    for key in [k for k in strips if k[0] == "idle"]:
        still, strip = strips[key]
        if strip.height != cell or strip.width % cell != 0:
            raise SystemExit(f"{args.char}/{key[1]}: inconsistent walk strip")
        walk_frames = strip.width // cell

    columns = max(1 + walk_frames, *action_frames.values())
    rows = 4 * (1 + len(states))
    atlas = Image.new("RGBA", (cell * columns, cell * rows), (0, 0, 0, 0))
    for row_index, direction in enumerate(directions):
        still, walk = strips[("idle", direction)]
        atlas.paste(still, (0, row_index * cell))
        for i in range(walk_frames):
            atlas.paste(walk.crop((i * cell, 0, (i + 1) * cell, cell)), ((i + 1) * cell, row_index * cell))
    layout = {}
    for state_index, state in enumerate(states):
        row_start = 4 * (state_index + 1)
        frames = action_frames[state]
        for direction_index, direction in enumerate(directions):
            strip = strips[(state, direction)]
            for i in range(frames):
                atlas.paste(strip.crop((i * cell, 0, (i + 1) * cell, cell)),
                            (i * cell, (row_start + direction_index) * cell))
        layout[state] = {"rowStart": row_start, "columnStart": 0, "frameCount": frames}
    layout["idle"] = {
        "rowStart": 0, "stillColumn": 0, "columnStart": 1,
        "walkFrameCount": walk_frames, "frameCount": walk_frames,
    }
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    atlas.save(args.out, optimize=True)
    print(json.dumps({
        "file": args.out, "width": atlas.width, "height": atlas.height,
        "cellSize": cell, "columns": columns, "rows": rows,
        "dirs": directions, "states": layout,
    }))


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Compose equally-sized RGBA frames into a horizontal spritesheet.

Usage: python tools/compose-sprites.py --out walk/east.png frame00.png frame01.png ...
"""
import argparse
import json
import os
import sys

from PIL import Image


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", required=True)
    parser.add_argument("frames", nargs="+")
    args = parser.parse_args()
    images = [Image.open(p).convert("RGBA") for p in args.frames]
    if not images:
        raise SystemExit("no frames")
    width, height = images[0].size
    for image in images:
        if image.size != (width, height):
            raise SystemExit(f"frame size mismatch: {image.size} != {(width, height)}")
    sheet = Image.new("RGBA", (width * len(images), height), (0, 0, 0, 0))
    for index, image in enumerate(images):
        sheet.paste(image, (index * width, 0))
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    sheet.save(args.out, optimize=True)
    print(json.dumps({
        "file": args.out, "width": sheet.width, "height": sheet.height,
        "frameWidth": width, "frameHeight": height, "frames": len(images),
    }))


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""Compose exact native-size horizontal strips for PixelLab /normal-map requests.

Sources are never rescaled: floor strips are 4x32px tiles (128x32); the player
idle strip is 32 frames of 64x64 (8 directions x 4 idle frames, 2048x64).
"""
from pathlib import Path
from PIL import Image
import json

ROOT = Path(__file__).resolve().parent.parent
PIX = ROOT / "assets" / "pixellab"
OUT = PIX / "upgrade" / "normals" / "sources"
OUT.mkdir(parents=True, exist_ok=True)

floor = json.loads((PIX / "iso" / "floor" / "manifest.json").read_text(encoding="utf-8"))
for theme in floor["themes"]:
    strip = Image.new("RGBA", (4 * 32, 32), (0, 0, 0, 0))
    for i in range(4):
        tile = Image.open(PIX / "iso" / "floor" / theme / f"tile_{i}.png").convert("RGBA")
        if tile.size != (32, 32):
            raise SystemExit(f"{theme} tile_{i}: unexpected {tile.size}")
        strip.alpha_composite(tile, (i * 32, 0))
    dest = OUT / f"floor-{theme}.png"
    strip.save(dest)
    print("wrote", dest.relative_to(ROOT), strip.size)

actors = json.loads((PIX / "iso" / "actors" / "manifest.json").read_text(encoding="utf-8"))
dirs = actors["actors"]["player"].get("dirs") or actors["dirs"]
frames = []
for direction in dirs:
    folder = PIX / "iso" / "actors" / "player" / "frames" / "idle" / direction
    files = sorted(folder.glob("*.png"))
    if len(files) != 4:
        raise SystemExit(f"player idle {direction}: expected 4 frames, got {len(files)}")
    frames.extend(files)
if len(frames) != 32:
    raise SystemExit(f"expected 32 player idle frames, got {len(frames)}")
strip = Image.new("RGBA", (32 * 64, 64), (0, 0, 0, 0))
for i, path in enumerate(frames):
    im = Image.open(path).convert("RGBA")
    if im.size != (64, 64):
        raise SystemExit(f"{path}: unexpected {im.size}")
    strip.alpha_composite(im, (i * 64, 0))
dest = OUT / "player-idle.png"
strip.save(dest)
(OUT / "player-idle-frames.json").write_text(json.dumps({"dirs": dirs, "framesPerDirection": 4, "order": frames and dirs}, indent=2) + "\n", encoding="utf-8")
print("wrote", dest.relative_to(ROOT), strip.size)

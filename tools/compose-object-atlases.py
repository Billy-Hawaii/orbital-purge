#!/usr/bin/env python3
"""Pack single-direction interactive-object / ambient clips into compact atlases."""
import argparse
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PIX = ROOT / "assets" / "pixellab"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--config", required=True)
    ap.add_argument("--out-root", default="objects")
    args = ap.parse_args()
    cfg = json.loads(Path(args.config).read_text(encoding="utf-8"))
    for item in cfg:
        oid = item["id"]
        first = Path(item["states"][0]["files"][0])
        with Image.open(first) as im:
            fw, fh = im.size
        cols = item.get("columns", 8)
        total = sum(len(st["files"]) for st in item["states"])
        rows = (total + cols - 1) // cols
        atlas = Image.new("RGBA", (cols * fw, rows * fh), (0, 0, 0, 0))
        slot = 0
        for st in item["states"]:
            for fn in st["files"]:
                im = Image.open(fn).convert("RGBA")
                if im.size != (fw, fh):
                    raise SystemExit(f"{oid}/{st['id']}: frame {fn} size {im.size} != {(fw, fh)}")
                atlas.paste(im, ((slot % cols) * fw, (slot // cols) * fh))
                slot += 1
        out = PIX / args.out_root / oid / "clip-atlas.png"
        out.parent.mkdir(parents=True, exist_ok=True)
        atlas.save(out, optimize=True)
        print(f"{oid}: {fw}x{fh} cells, {cols}x{rows} atlas, {total} frames -> {out.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

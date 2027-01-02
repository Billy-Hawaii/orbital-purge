#!/usr/bin/env python3
"""Remove baked ground tiles / diorama platforms from generated isometric sprites.

The image generator sometimes draws an opaque isometric slab or ground patch under
an otherwise transparent sprite. Those pixels are real alpha (not a canvas
background), so they survive ordinary transparency checks. This pass keys out the
generated ground palettes per asset family while protecting the sprite itself.

Only PNG pixels are edited. Original top-down assets are untouched. Re-running the
pass is idempotent. A JSON report with affected paths / removed pixel counts is
written next to the iso assets.
"""
from __future__ import annotations
import argparse
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

ROOT = Path(__file__).resolve().parent.parent
PIX = ROOT / "assets" / "pixellab"
ISO = PIX / "iso"
REPORT = ISO / "background-cleanup-report.json"


def remove_pad_and_outline(arr, padmask, dark_cut=85, min_y=None, dist_cut=2.4):
    """Zero alpha for pad-colour pixels, then remove leftover pad-outline pixels
    that are not close to a bright/non-dark sprite pixel."""
    rgb = arr[:, :, :3]
    h = rgb.shape[0]
    arr[padmask, 3] = 0
    mx = rgb.max(2).astype(float)
    al = arr[:, :, 3] > 0
    fg = al & (mx >= dark_cut)
    # distance to the nearest bright foreground pixel (0 inside foreground)
    with np.errstate(invalid="ignore", divide="ignore"):
        dist = distance_transform_edt(~fg)
    y = np.indices(mx.shape)[0]
    cutoff = h * 0.48 if min_y is None else min_y
    kill = al & (mx < dark_cut) & (y >= cutoff) & (dist > dist_cut)
    arr[kill, 3] = 0
    return arr


def clean_actor(arr, actor):
    rgb = arr[:, :, :3]
    r, g, b = [rgb[:, :, i].astype(float) for i in range(3)]
    mx = rgb.max(2).astype(float)
    mn = rgb.min(2).astype(float)
    y = np.indices(mx.shape)[0]
    h, w = mx.shape
    if actor == "player":
        pm = (y >= 42) & (mx - mn < 32) & (b >= r - 2) & (mx > 32) & (mx < 155)
        return remove_pad_and_outline(arr, pm)
    if actor == "spitter":
        pm = (y >= 42) & (mx - mn < 30) & (mx > 45) & (mx < 215)
        return remove_pad_and_outline(arr, pm, dark_cut=80)
    if actor == "brute":
        with np.errstate(invalid="ignore", divide="ignore"):
            pad_a = (r > 100) & (r < 225) & (g / np.maximum(r, 1) > 0.56) & (g / np.maximum(r, 1) < 0.8) & (b / np.maximum(r, 1) < 0.5)
        pad_b = (mx < 95) & (mx > 20) & (r >= g)
        pm = (y >= 46) & (pad_a | pad_b)
        return remove_pad_and_outline(arr, pm, dark_cut=110, dist_cut=2.8)
    if actor == "shrieker":
        pm = (y >= 36) & (((mx - mn < 36) & (mx > 40)) | ((g > 55) & (b > 50) & (r < 60) & (abs(g - b) < 40)))
        return remove_pad_and_outline(arr, pm, dark_cut=80)
    if actor == "burrower":
        pm = (y >= 46) & (mx - mn < 26) & (mx > 22) & (mx < 155)
        return remove_pad_and_outline(arr, pm, dark_cut=115)
    # skitter was generated without a solid ground plate; leave it untouched.
    return arr


def apply_object_mask(old_ref: Path, clean_ref: Path, frames_root: Path, reference_out: Path | None = None):
    old = np.array(Image.open(old_ref).convert("RGBA"))
    clean = np.array(Image.open(clean_ref).convert("RGBA"))
    if old.shape != clean.shape:
        raise RuntimeError(f"clean reference shape mismatch {old_ref}")
    # Pixels that were opaque in the baked reference but are transparent in the
    # AI-cleaned reference are baked ground. Mask them out in every animation
    # frame; moving particles outside the old footprint stay intact.
    mask = (old[:, :, 3] > 0) & (clean[:, :, 3] == 0)
    affected = 0
    removed = 0
    for f in sorted(frames_root.glob("*/*.png")):
        arr = np.array(Image.open(f).convert("RGBA"))
        before = int((arr[:, :, 3] > 0).sum())
        arr[mask, 3] = 0
        after = int((arr[:, :, 3] > 0).sum())
        if before != after:
            Image.fromarray(arr, "RGBA").save(f, optimize=True)
            affected += 1
            removed += before - after
    # Keep the cleaned reference in place as the canonical source still.
    Image.open(clean_ref).save(reference_out or old_ref, optimize=True)
    return affected, removed, int(mask.sum())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", default="all", help="actors | props | objects | structures | all")
    args = ap.parse_args()
    report = json.loads(REPORT.read_text(encoding="utf-8")) if REPORT.exists() else {"tool": "tools/clean-iso-baked-background.py", "families": {}}
    report["families"].setdefault("actors", {})
    report["families"].setdefault("objects", {})
    changed = 0
    removed_pixels = 0
    if args.only in ("all", "actors"):
        for actor in ["player", "skitter", "spitter", "brute", "shrieker", "burrower"]:
            if actor == "skitter":
                continue
            files = []
            base = ISO / "actors" / actor
            files += sorted(base.glob("stills/*.png")) + sorted(base.glob("rotations/raw-*.png"))
            files += sorted(base.glob("frames/*/*/*.png"))
            ref = base / "reference-iso.png"
            if ref.exists():
                files.append(ref)
            for f in files:
                im = Image.open(f).convert("RGBA")
                before = int((np.array(im)[:, :, 3] > 0).sum())
                arr = np.array(im)
                arr = clean_actor(arr, actor)
                after = int((arr[:, :, 3] > 0).sum())
                if after != before:
                    Image.fromarray(arr, "RGBA").save(f, optimize=True)
                    changed += 1
                    removed_pixels += before - after
                report["families"]["actors"][str(f.relative_to(ROOT)).replace("\\", "/")] = {"removed": before - after}
    if args.only in ("all", "objects"):
        for cid in ["dropPod", "dropship", "hazardCryo", "hazardSpores", "poiCache", "poiClutch", "spire", "supplyPod"]:
            old_ref = ISO / "objects" / cid / "reference-iso.png"
            clean_ref = ISO / "background-cleanup" / "objects" / f"{cid}.png"
            affected, removed, masked = apply_object_mask(old_ref, clean_ref, ISO / "objects" / cid / "frames")
            changed += affected
            removed_pixels += removed
            report["families"]["objects"][cid] = {"removed": removed, "affectedFrames": affected, "maskedPixelsInReference": masked}
    if args.only in ("all", "objects-final"):
        for cid in ["spire", "hazardGeyser", "hazardSpores", "sentinel", "poiSurvey"]:
            frames_root = ISO / "objects" / cid / "frames"
            old_still = frames_root / "idle" / "00.png"
            clean_ref = ISO / "background-cleanup" / "objects-final" / f"{cid}.png"
            affected, removed, masked = apply_object_mask(old_still, clean_ref, frames_root, ISO / "objects" / cid / "reference-iso.png")
            changed += affected
            removed_pixels += removed
            report["families"].setdefault("objects-final", {})[cid] = {"removed": removed, "affectedFrames": affected, "maskedPixelsInReference": masked}
    report["totals"] = report.get("totals", {})
    report["totals"].update({"changedFiles": changed, "removedPixels": removed_pixels, "mode": args.only})
    REPORT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print(f"cleaned {changed} files; removed {removed_pixels} opaque pad pixels; mode={args.only}")


if __name__ == "__main__":
    main()

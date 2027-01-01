#!/usr/bin/env python3
"""Repack new PixelLab /vfx frames into the original runtime VFX sheet sizes.

Original filenames, frame counts (unless the source returns fewer), sheet
dimensions and frame rectangles are kept. If the new effect has more frames,
evenly spaced frames are sampled. Each new frame is aspect-fit into the old
cell and the metadata pivot follows the new effect's anchor.
"""
import json
import os
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
PIX = ROOT / "assets" / "pixellab"
TARGETS = {
    "orbital-impact": ("vfx/orbital-impact/orbital-impact.json", "vfx/orbital-impact/orbital-impact.gif"),
    "ichor-burst": ("vfx/ichor-burst/ichor-burst.json", "vfx/ichor-burst/ichor-burst.gif"),
    "gore-burst": ("carnage/vfx/gore-burst/alien-gore-burst.json", "carnage/vfx/gore-burst/alien-gore-burst.gif"),
    "blood-spurt": ("carnage/vfx/blood-spurt/arterial-blood-spurt.json", "carnage/vfx/blood-spurt/arterial-blood-spurt.gif"),
}


def pick_indices(new_n, old_n):
    if new_n <= old_n:
        return list(range(new_n))
    return sorted({round(i * (new_n - 1) / (old_n - 1)) for i in range(old_n)})


def main():
    manifest = json.loads((PIX / "vfx-regen" / "manifest.json").read_text(encoding="utf-8"))
    report = {}
    for spec, (json_rel, gif_rel) in TARGETS.items():
        rec = manifest["assets"].get(spec)
        if not rec or rec.get("status") != "completed":
            print("skip incomplete", spec)
            continue
        files = {f["name"]: f["file"] for f in rec["files"]}
        src_json_name = next(n for n in files if n.endswith(".json"))
        src_png_name = next(n for n in files if n.endswith(".png") and not n.endswith("-normals.png"))
        src_json = json.loads((PIX / files[src_json_name]).read_text(encoding="utf-8"))
        src_img = Image.open(PIX / files[src_png_name]).convert("RGBA")
        old_path = PIX / json_rel
        old = json.loads(old_path.read_text(encoding="utf-8"))
        old_size = old["meta"]["size"]
        target_w, target_h = old_size["w"], old_size["h"]
        old_frames = old["frames"]
        old_n = len(old_frames)
        cw, ch = old_frames[0]["frame"]["w"], old_frames[0]["frame"]["h"]
        cols, rows = target_w // cw, target_h // ch
        if cols * rows < old_n:
            raise SystemExit(f"{spec}: old sheet has no capacity for {old_n} frames")
        new_frames = src_json["frames"]
        pick = pick_indices(len(new_frames), old_n)
        sheet = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
        gif_frames = []
        durations = []
        out_frames = []
        base_name = old.get("meta", {}).get("image", "").rsplit(".", 1)[0] or spec
        for oi, ni in enumerate(pick):
            nf = new_frames[ni]
            r = nf["frame"]
            frame = src_img.crop((r["x"], r["y"], r["x"] + r["w"], r["y"] + r["h"]))
            s = min(cw / frame.width, ch / frame.height)
            nw, nh = max(1, round(frame.width * s)), max(1, round(frame.height * s))
            frame = frame.resize((nw, nh), Image.Resampling.LANCZOS)
            ox, oy = (cw - nw) // 2, (ch - nh) // 2
            x, y = (oi % cols) * cw, (oi // cols) * ch
            sheet.alpha_composite(frame, (x + ox, y + oy))
            pivot = nf.get("pivot") or {"x": 0.5, "y": 0.5}
            px = (ox + pivot["x"] * nw) / cw
            py = (oy + pivot["y"] * nh) / ch
            dur = int(round((nf.get("duration") or 63) * (old_n / len(pick))))
            out_frames.append({
                "filename": f"{base_name} {oi}.png",
                "frame": {"x": x, "y": y, "w": cw, "h": ch},
                "rotated": False, "trimmed": False,
                "spriteSourceSize": {"x": 0, "y": 0, "w": cw, "h": ch},
                "sourceSize": {"w": cw, "h": ch},
                "pivot": {"x": px, "y": py}, "duration": dur,
            })
            cell = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
            cell.alpha_composite(frame, (ox, oy))
            gif_frames.append(cell)
            durations.append(dur)
        meta = dict(old.get("meta", {}))
        meta.update({
            "app": "PixelLab VFX Creator", "image": old.get("meta", {}).get("image", f"{base_name}.png"),
            "format": "RGBA8888", "size": {"w": target_w, "h": target_h}, "scale": "1",
            "anchor": {"kind": "origin", "x": round(out_frames[0]["pivot"]["x"] * cw), "y": round(out_frames[0]["pivot"]["y"] * ch)},
            "frameTags": [{"name": base_name, "from": 0, "to": len(out_frames) - 1, "direction": "forward"}],
        })
        old_path.write_text(json.dumps({"frames": out_frames, "meta": meta}, separators=(",", ":")), encoding="utf-8")
        sheet.save(PIX / json_rel.replace(".json", ".png"), optimize=True)
        gif_frames[0].save(PIX / gif_rel, save_all=True, append_images=gif_frames[1:], duration=durations, loop=0, disposal=2)
        report[spec] = {"oldFrames": old_n, "newFrames": len(new_frames), "keptFrames": len(out_frames), "picked": pick,
                        "oldCanvas": [target_w, target_h], "cell": [cw, ch], "newCanvas": [src_json["meta"]["size"]["w"], src_json["meta"]["size"]["h"]],
                        "pivot": out_frames[0]["pivot"], "durations": sorted(set(durations))}
        print("repacked", spec, "old", old_n, "new", len(new_frames), "->", len(out_frames), "picked", pick)
    (PIX / "vfx-regen" / "repack-report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()

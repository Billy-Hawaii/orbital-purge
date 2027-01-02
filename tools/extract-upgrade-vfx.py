#!/usr/bin/env python3
"""Safely extract the PixelLab game_pack ZIPs into layers/ next to each effect."""
from pathlib import Path
import json
import zipfile

ROOT = Path(__file__).resolve().parent.parent
META = ROOT / "assets" / "pixellab" / "upgrade" / "vfx-manifest.json"
manifest = json.loads(META.read_text(encoding="utf-8"))
for effect_id, record in manifest.get("assets", {}).items():
    if record.get("status") != "completed":
        continue
    zips = [f for f in record.get("files", []) if f["name"].endswith("-game.zip")]
    if not zips:
        raise SystemExit(f"{effect_id}: no game_pack zip in manifest")
    zip_path = ROOT / zips[0]["file"]
    out_dir = zip_path.parent / "layers"
    out_dir.mkdir(exist_ok=True)
    with zipfile.ZipFile(zip_path) as zf:
        for info in zf.infolist():
            name = Path(info.filename).name
            if name != info.filename or info.is_dir():
                continue
            if not name.lower().endswith((".png", ".json", ".txt")):
                continue
            (out_dir / name).write_bytes(zf.read(info))
    print(f"{effect_id}: extracted {len(list(out_dir.iterdir()))} files -> {out_dir.relative_to(ROOT)}")

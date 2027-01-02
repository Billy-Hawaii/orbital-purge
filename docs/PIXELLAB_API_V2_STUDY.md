# PixelLab API v2 — Study Report & Production Playbook

**Snapshot date:** 2027-01-02  
**Primary source:** <https://api.pixellab.ai/v2/docs>  
**Machine-readable source (authoritative for fields/enums):** <https://api.pixellab.ai/v2/openapi.json>  
**Agent-oriented index:** <https://www.pixellab.ai/llms.txt> (also served at `/v2/llms.txt`)

This report was written from the live OpenAPI document retrieved in this session, not from memory. The snapshot contains **155 paths / 181 operations** (104 POST, 45 GET, 20 DELETE, 12 PATCH), grouped into **30 tags / 11 sidebar groups**, with **367 schemas**. OpenAPI snapshot SHA-256: `ce6e182ad6a2ace3d9b91fd810256b0a3b6acf681b48e20300f0c307f3903139`; `llms.txt` SHA-256: `200ba2a372b85296adf826aa9bcb86b663b952395fd8a9cc085dc601343fc289`.

> **How to reuse this report:** use the decision tables below to choose an endpoint, then verify exact request fields/enums against the live OpenAPI schema. The Appendix lists **every operation** in this snapshot. Project-measured costs are explicitly labeled and should be re-checked because pricing and models change.

---

## 1. Executive summary — what to reach for first

The API docs state that each section lists its best default first. “Pro” endpoints run a stronger, slower, more expensive model. Some “legacy” endpoints still work but should not be the starting point for a new integration. The most important counter-intuitive lesson is that **the Pro variant is not automatically the right default**:

- `animate-with-text-v3` is the recommended animation default; `mode='pro'` costs much more and the docs say v3 usually produces higher quality.
- `generate-8-rotations-v3` is the recommended rotation default; v2 Pro is “a different model, not a newer one”.
- `/vfx` `artist: "lite"` is described as recommended, good for most effects, and costs 1 generation for most no-sprite effects.
- For detailed single images, `generate-image-v2` (Pro) is positioned for best quality; `create-image-pixen` is faster and supports up to 768px (area up to 512×512). `create-image-pixen` is synchronous in the spec snapshot; many other generators are asynchronous jobs.

| Need | Best default | Cost-conscious choice | Premium / special case |
| --- | --- | --- | --- |
| One sprite/icon/prop | `create-image-pixen` | same; small canvases cost 1 gen | `generate-image-v2` (Pro) for best quality, multiple candidates |
| Match an existing style/palette | `generate-with-style-v2` or style/target-palette fields | `edit-image-pixen` for 1-gen local edits | `generate-image-v2` with reference + palette |
| Convert existing art/photo | `image-to-pixelart` | standard endpoint | `image-to-pixelart-pro` / Pro Flash |
| Reusable 8-direction hero/NPC | `create-character-v3` | reference image mode; `n_directions: 4` if appropriate | `create-character-pro` / Pro Flash |
| Reusable prop, item, scenery | `create-1-direction-object` or `create-8-direction-object` | 1-direction + expand rotations only if needed | `create-object-pro-flash` |
| Rotate an existing sprite | `generate-8-rotations-v3` | supply already-drawn directions in `direction_images` | v2 Pro is a different model; `/rotate` is the old single-rotation tool |
| Text-driven animation | `animate-with-text-v3` | fewer frames/smaller canvas; edit existing motion instead of regenerating | `animate-pixminimax` (beta, quality), skeleton for precise limb control |
| Between two keyframes | `interpolation-v2` | fewer/lower-res keyframes | Pro only |
| VFX | `/vfx` with `artist: "lite"` | lite + `conversation` edit price | pro/ultra for hero effects; animated sprite costs more |
| Top-down terrain transitions | `create-tileset` | standard mode | pro/crisp modes |
| Isometric floor/path/building tiles | `create-tiles-pro` | `quality: "crisp"` with explicit `n_tiles` | `quality: "pro"`; dedicated `create-isometric-tile` for one tile |
| One seamless texture | `create-texture` | 48px is cheaper than 64px | — |
| Hand-made tiles already exist | `/tilesets/import`, `/tiles-pro/import`, `/objects/import` | **free** | — |
| UI set | `create-ui-asset` (whole coherent set) | individual `generate-ui-v2` pieces only when needed | states generation; split before state creation |
| Music/SFX | `POST /music`, `POST /sound-effects` | short SFX; loop existing song | lyrics/style helpers are very cheap |
| Cleanup | `remove-background`, `reduce-colors`, `unzoom`, `correct-pixelart` | batch frames together in `reduce-colors` | `resize` is priced 2–6+ gen; prefer native-size generation |

**Golden rules**

1. **Generate small and native-sized.** Most prices scale with area and/or frame count. Do not generate at 512px and downscale if 64px is the game’s native size.
2. **Reuse before regenerate.** Library reads/renames/duplicate/ungroup/canvas/mirror/imports/exports are often free. A mirrored direction is free; a duplicated state starts from existing pixels.
3. **Iterate with 1-generation edits** (`edit-image-pixen`, many cleanup calls) instead of rolling a fresh full generation for a small correction.
4. **Inspect every result.** Generated “transparent” images can still contain real-alpha baked ground, stray pixels or palette drift. Alpha borders, checkerboard review and metadata checks are part of the pipeline.
5. **Use the most specific endpoint for intent.** Inpaint for masked repair, interpolation when both poses exist, skeleton animation when limb placement matters, edit-animation to fix motion, transfer-outfit to change clothing. Do not use text-to-image for a job with a stronger specialized tool.
6. **Log job ids, usage and balance.** The response’s `usage` is the billing ground truth. Ask the user before large batches. The session snapshot’s project balance is not a budget guarantee for future work.

---

## 2. API mechanics you must implement correctly

### 2.1 Base URL, auth, content type

- Base URL: `https://api.pixellab.ai/v2` (OpenAPI `servers[0].url`).
- Every operation in this snapshot uses HTTP Bearer auth: `Authorization: Bearer YOUR_API_TOKEN`.
- JSON request bodies. Images are sent either as base64 payload objects (e.g. `{type:"base64", base64, format:"png"}` in this repo’s client; the schema calls the base64 image object `Base64Image`/`Base64ImageInput`) or as a URL/reference accepted by the endpoint. Read the exact input schema for each endpoint before mixing forms.
- `POST /uploads` stores a local image and returns a reference such as `upload:<id>` for URL-taking endpoints. Uploads are deleted after **3 days**; it is free. Use for large images instead of inflating every JSON body.

### 2.2 Sync vs async jobs

- Many endpoints return immediately with a `background_job_id` and the resource ID (e.g. `tile_id`, `character_id`, `object_id`, `effect_id`). Poll `GET /background-jobs/{job_id}` until status is `completed`; `BackgroundJobResponse.status` documents `processing`, `completed`, `failed`. Also poll the resource-specific GET when the endpoint docs recommend it (e.g. `/rooms/{id}`, `/tiles-pro/{tile_id}`, `/vfx` saved effects list).
- Poll every **2–5 seconds** for fast jobs and **5–10 seconds** for longer generation jobs (docs’ own guidance). Do not busy-loop.
- `GET /background-jobs/{id}` returns `usage` when complete. Some endpoints charge only on delivery/completion; cancelling a queued job avoids charge, but a running generation may still finish and bill. Failed jobs are free for several endpoints (explicitly stated for interpolation, music, rooms, parallax, etc.). Always record the job’s `usage`.
- `GET /balance` returns both `subscription.generations` (remaining/total) and `credits.usd`. “generations” and pay-as-you-go USD credits are two billing rails; some endpoints quote/charge in both. Check the schema for your account.
- Some operations are synchronous (for example `create-image-pixen` returns an immediate image), while other cheap edits are asynchronous (`edit-image-pixen` returns a background job). Always trust the operation description/response schema, not its family name.

### 2.3 Image constraints that repeatedly matter

- **Do not rescale pixel art with bilinear resize.** The cleanup docs explicitly warn that upscaled user art confuses reference-based models because one art pixel becomes a large block. Run `POST /unzoom` first on upscaled artwork. `unzoom` returns an opaque image (composited on white; follow with `remove-background` if transparency is needed), supports area up to 2048×2048, min side 32, min area256×256, and works best on exact nearest-neighbor upscales.
- **`create-image-pixen`**: sides divisible by 4; min side 16; max area 512×512; must be square when either side <32. `no_background` is limited to ≤65,536px area (e.g. 256×256 or 512×128); larger transparent canvases are refused. Default `no_background:false`.
- **`generate-image-v2`**: min16×16; max depends on aspect (512×512 square, 688×384 16:9); returns multiple candidates in a grid depending on max dimension (64 images up to32px, 16 at51–64px, 9 at65–84, 4 at86–170, 1 above170; 85px is an unusual16-image bucket).
- **`edit-image-pixen`**: source max256/side; target canvas area 16×16..256×256 and max512/side; all sides multiples of4; can change width/height; may legitimately return a different size, pad with transparent pixels rather than rescaling if exact canvas is required; cost **1 generation**.
- **`edit-images-v2` (Pro)**: output32..512; input up to512; frame limits by output size:32–64px up to16 frames (4×4 grid),65–80 up to9,81–128 up to4,129+ only1. Multiple frames are edited consistently, good for sheets but expensive.
- **`animate-with-text-v3`**: max dimension256; total pixel budget `width × height × frame_count ≤ 524,288`; frame_count4–16 even. Cost `ceil(width×height×frame_count/65536)` generations, **at least 1 per 5 frames**:64×64 at4/8/16 frames =1/2/4;192×192 at8=5.
- **`animate-pixminimax`**: frame_count multiples of4 from4 to40; max256. Priced by generation time, at most12 generations. Examples64×64 at4/8/16/40=2/2/4/12;80×80 at8=1;32×32 at4=1. The docs note sizes just above64 or128 are cheaper than just below because the model works on an upscaled canvas; exploit the bucket edges.
- **`generate-8-rotations-v3`**: max256; returns8 frames; can accept already drawn `direction_images` + `view` and reuses yours unchanged; default first direction `south`. The eight returned directions run clockwise from `first_frame_direction` in the doc order south, south-east, east, north-east, north, north-west, west, south-west (wrapping). **Project-verified mapping** for `first_frame_direction:"south-east"`: raw[0]=SE, raw[1]=E, raw[2]=NE, raw[3]=N, raw[4]=NW, raw[5]=W, raw[6]=SW, raw[7]=S. Confirm with a contact sheet before wiring indices.
- **`create-tiles-pro`** isometric guidance: `tile_view_angle:30` is exactly2:1 isometric; `tile_depth_ratio:0` gives flat floor diamonds; default positive depth gives thick raised blocks. Use `quality:"crisp"`, `tile_type:"isometric"`, `tile_size:32`, `n_tiles:4` for flat floor sets (project measured:20 gens for4 tiles). With `tile_feature:"roads"` it returns18 configs; `"tileset"` returns16 corners (32 for hex coast); `"building"` builds floor/walls/doors/pillars/stairs. `transition_size:1.0` top-down cliff sets return25 tiles and require matching by `pattern_4x4` (not corners alone). Sidescroller standard1 gen; pro/crisp15/25; top-down standard/pro/crisp details in spec.
- **`generate-image-v2` and other Pro endpoints** can return multiple images in a grid. Check `last_response.images` and schema; do not assume a single image.

### 2.4 Tier and billing caveats

- Some endpoints explicitly require paid tiers: rooms (Tier1+, some room modes Tier2), parallax backgrounds (needs Tier1+), sound effects (Tier1 subscription), music (needs tier), textures/normal maps, equipment items (Tier1+), create-character-pro etc. Check each operation description before planning a free-tier run.
- `create-character-v3` reference mode cost `ceil(w*h*8/65536)` generations; from-scratch adds Pixen sprite cost (1, or2 from192px) + rotation cost with `s=max(w,h)`. Reference mode uses uploaded frame dimensions. `n_directions:4` can cut cost when diagonals are not needed.
- `create-character-pro` / objects typically **10–25 generations** on subscription by output size. `POST /objects/{id}/expand-rotations` is10–25 by padded canvas up to168×168; larger objects refused.
- Object animation via `POST /objects/{id}/animations`: `mode='v3'` default is usually higher quality than `pro` and cheaper; `mode='pixminimax'` usually looks best; `mode='pro'` costs10–25 per direction (80–200 for 8 directions). Read the endpoint’s quote/usage before full batches.
- Interpolation-v2 is priced by **keyframe size**, not `image_size`:10 generations up to128px,15 for129–170,25 for171+; failed jobs cost nothing.
- `animate-with-skeleton-v3`: by frame count —1–3 frames=2,4–10=3,11–12=4,13–15=5 (under48×48:4–14=3,15=4). `estimate-skeleton` costs0.1 generation; `estimate-custom-skeleton` costs1 generation per8 frames started (1–8=1,9–16=2). Fully transparent frames are refused before charge.
- `/vfx` is quoted (`quoted_generations`) and charged only when delivered; actual can exceed quote by up to25% time overrun, never more than2× quote. Published table (new effect no sprite or up to128px / change with conversation): lite1/1; pro6 (8 with sprite)/4; ultra35/25. Sprite up to256: lite3 (change2), pro14 (change5), ultra50 (change28); sprite up to512: lite5 (change2), pro28 (change8), ultra55 (change35). Animated sprite adds per frame, long prompts increase quote, more than8 layers adds change cost. Use `effect_id`+`conversation` to edit at change price.
- Music: `POST /music` 10 generations (or$0.08 credits) for two takes; `/music/{id}/loop` 4 (or$0.033); `improve-style` and `lyrics` each0.05 (about$0.002). Sound effects by length:1/2/4/7/19 generations for up to1.6/3.2/6/10/30s (0.614 gen/s, rounded up). UI states:10 up to256px grid side,15 up to341,25 above. Texture:10 up to48px,15 at64px. Normal map:0.5 pro /0.1 lite generation. Font Pro:15 generations or at least$0.115 credits. Resize: under64px2, up to96=3, up to144=4, up to184=5, above=6.
- Cleanup/editing endpoint descriptions do not always state explicit prices (e.g. `remove-background`, `correct-pixelart`, `reduce-colors`, `unzoom`). Check balance/job usage or current pricing before assuming they are free. `/objects/import`, `/tilesets/import`, `/tiles-pro/import`, `save-to-asset`, many library reads/renames/exports/duplicates/canvas/mirror operations are explicitly free in their docs.

---

## 3. Endpoint family map (what to use and when)

The complete operation list is in the Appendix. This section explains the intent and trade-offs.

### 3.1 Images
- **`generate-image-v2` (Pro)** — best quality; many candidates; reference_images up to4, style_image + style_options, target_palette (2–256 hex colors), max_colors; returns background removed by default (`no_background:true`). Use for hero portraits/key art/icons where quality matters more than latency/cost.
- **`create-image-pixen`** — fast and cheap, native pixel sizes up to768 max side (area ≤512×512), view/direction/outline/detail/no_background/seed/enhance_prompt. Use for props/icons/iterations. `no_background` is area-limited; validate true alpha after.
- **`generate-with-style-v2`** — best when style consistency is the whole job; accepts reference images.
- **Pro Flash** (`create-image-pro-flash`, `edit-image-pro-flash`, `create-character-pro-flash`, `create-object-pro-flash`, `image-to-pixelart-pro-flash`, `inpaint-image-pro-flash`) — paid quote-based faster Pro tier. Discover native capabilities with `GET /pro-flash/capabilities` and estimate cost with `GET /pro-flash/cost`; actual billed usage appears on job completion, object finalization is free. Use quote endpoint before batches.
- **Legacy image models** `create-image-pixflux`, `create-image-pixflux-background`, `create-image-bitforge` — documented lower in the list; prefer newer endpoints above for new work.
- **Image to Pixel Art** — standard `image-to-pixelart` first; Pro `image-to-pixelart-pro` for finer control; Pro Flash variant. Project never needed these because our sprites were generated natively.

### 3.2 Characters, equipment, objects (persistent libraries)
- **`create-character-v3`** — recommended; stateful server-side character with8 rotations (or4 via `n_directions`) from a south-facing reference frame, or from scratch via Pixen + v3 rotations. Supports outline/detail, paperdoll_base (for equipment), prompt enhancement. Reference mode accepts `direction_images` for already-drawn directions. Result persisted with `character_id`, can be animated/exported/equipped.
- **`create-character-state`** — new variant/state (damaged, armed, night) by text edit across rotations; grouped with source; reuse instead of recreating identity.
- **`POST /characters/animations`** — animate an existing character. Modes: `skeleton-v3` default with template_animation_id (2–5 gen/direction), `v3` default without template (custom action text, frame_count4–16, one job per direction), `pixminimax` beta (multiples of4 up to40), `pro` legacy (10–25 gen/direction, sequential directions). Prefer v3/skeleton/pixminimax.
- **Object creation**: `create-1-direction-object` for single view; `create-8-direction-object` for rotating props; `create-object-pro-flash` for Pro Flash quote; `POST /objects/{id}/animations` to animate; `states` for variants; `select-frames`/`dismiss-review` manage review frame packs; `expand-rotations` converts 1-dir to8 (10–25 gen); `/objects/import` free PNG import (up to400×400) then animate/export. Stateful objects and characters have **free duplicate, ungroup, canvas resize (multiples of4, 8–256 char / 8–400 object), mirror (free flipped opposite direction), rename/tag/delete, export** (ZIP/spritesheet/Aseprite/GIF) operations. These are the biggest cost savers versus manually regenerating rotations.
- **Equipment** (Tier1+, experimental): make item layers per direction on an existing character, wear/take off, rename/delete, recolour free, fit hair, put equipment on an animation (expensive; inspect item alone first with spritesheet?outfit=item_id), take apart outfit into items, export. Best on paperdoll_base. Use for outfits/armor variants instead of regenerating full actor sheets.
- **Legacy**: `create-character-with-4-directions`, `/animate-character` (older animation engine), `/characters/animations` pro mode. They still work but are not the starting point.

### 3.3 Animation & skeleton
- **Default `animate-with-text-v3`**: one reference frame + action text; up to16 frames; optional `last_frame`, seed, no_background, drift_threshold (color de-flicker), enhance_prompt (+0.05), write_out_short_action (default true; expands actions≤8 words because the model often stands still on too-short prompts). Use 4 frames simple idle, 6–8 walk/attack, only as many as needed. Smaller canvases and fewer frames reduce cost proportionally; formula above.
- **`animate-pixminimax`** (beta): normally the best-looking option per docs; frame_count multiples4 to40; costs up to12; 80×80 at8 costs1 while just-under size buckets can cost more. Requires `description` (motion, not appearance); optional `last_frame`, captions `subject_description`/`initial_pose`/`view`/`direction` to avoid auto-caption refusals; `no_background:true` default. Use for hero/most visible animations if budget allows. Note outputs `frame_count+1` including input frame0 (project-observed too for v3; defensively drop input if length=frames+1).
- **`interpolation-v2` (Pro)**: first+last frames; priced by keyframe size; use for precise transition between two drawn keyframes.
- **`edit-animation-v2` / `transfer-outfit-v2` (Pro)**: modify existing animation or transfer outfit without reanimating from scratch; good for corrections/wardrobe on expensive animations.
- **Skeleton**: `estimate-skeleton` (0.1 gen) → edit poses → `animate-with-skeleton-v3` (2–5 gen by frame count, max256, 3–15 frames) gives exact limb control. `estimate-custom-skeleton` (1 gen per8 frames started) builds custom rig for wings/tails/weapons; `animate-with-skeleton` is old three-frame engine. Use for walk cycles where foot contact matters more than prompt-based generation.
- **Legacy**: `animate-with-text-v2`/`animate-with-text` (old), pro mode of character animations, older `animate-with-skeleton`.
- **Project caution:** automatic fire keeps `attackAnimTimer` refreshed; if gameplay has “move while shooting”, animation selection must prioritize walking for the player or it will look like standing. Animation system design is as important as asset generation.

### 3.4 VFX, rotate, edit, inpaint, cleanup
- **`/vfx`**: generated effect plus saved `effect_id`, `conversation`, optional sprite anchor; artists lite/pro/ultra; `game_pack` adds spritesheet pieces/ZIP manifest. List effects `GET /vfx/effects`, delete free `DELETE /vfx/effects/{id}`. Change existing with `effect_id`+`conversation` (cheaper). Prompt should describe motion/colors/duration; for isometric alignment explicitly state camera/ground-plane perspective (API has no view enum for `/vfx`).
- **Rotate**: `generate-8-rotations-v3` (default; `direction_images` + view; returns8; use already drawn dirs unchanged); `generate-8-rotations-v2` Pro (different model, supports methods rotate_character/create_with_style/create_from_concept, reference max168); `/rotate` old single rotation (16/32/64/128). Project verified v3 cost for our sprites:1 gen64×64,2 gen96×96 (not explicitly priced in endpoint text).
- **Edit**: `edit-images-v2` Pro recommended default for multi-image/consistent edits, text/reference, up to16 frames at32–64px grids; `edit-image-pixen` faster and cheap1 gen per image, async, preserves pose/composition, canvas constraints above; Pro Flash; `/edit-image` legacy; `/save-to-asset` free.
- **Inpaint**: `inpaint-v3` Pro recommended for mask-guided fills (white=generate/black=preserve, up to512, optional context); `inpaint-image-pro-flash` exact native dims; `/inpaint` legacy max200. Use masked repair instead of regenerating a whole sprite.
- **Cleanup**: `unzoom` first on upscaled input; `remove-background` (simple default/complex; max400; optional text hint; output transparent PNG), `correct-pixelart` (strength0.1 start, preserves alpha, max1024; no palette step), `reduce-colors` (batch frames to one palette; total frames ≤512×512 pixel area; optional dithering/palette image), `resize` (intelligent; iterative ≤50% decrease or2× increase steps max200;2–6+ gen), `normal-map` (pro0.5/lite0.1), `create-texture` (seamless;10≤48px/15 at64px). Cleanup calls do not all have explicit prices in their descriptions; verify.
- **Project lesson:** `edit-image-pixen` with “remove the ground tile/pedestal” preserved sprites but sometimes left fragments (green triangle, platform edge) and could redraw composition slightly. We needed multiple passes + local alpha masks. For future, prefer removing baked ground **before** animation generation; validate alpha/checkerboard. `remove-background` is the native cleanup endpoint for backgrounds; try it first on simple/complex backgrounds before expensive edits. Never accept an asset as backgroundless just because the model was told `no_background`.

### 3.5 Maps, tiles, rooms, parallax
- **`create-tileset`**: top-down connectable Wang set between lower/upper terrain; modes standard/pro/crisp;16 tiles normally,25 for `transition_size:1.0` cliffs (match by `pattern_4x4`, not corners alone); finished set also 47-tile layout; `PATCH /tilesets/{id}/shape` free changes corners/edges/wall geometry (hand edits lost). Alias `POST /tilesets`. Other library ops list/get/delete/rename/import. Sidescroller separate endpoints; standard1gen ~30s, pro/crisp15/25.
- **`create-tiles-pro`**: most useful for isometric/oblique too. Independent tiles via `quality:"crisp"` + `n_tiles`; or `tile_feature` roads18 / tileset16-or-32 / building kit (floors, walls, doors, pillars, stairs with building_* and roof_profile). It supports style_images, target_palette, `quality:"pro"|"crisp"`, `tile_type` hex/hex_pointy/isometric/oblique/octagon/square_topdown, continuous `tile_view_angle` (30=2:1 isometric), `tile_depth_ratio` (0 flat), `tile_view`, outline_mode, etc. Use isometric30/depth0 for flat floors; building feature for real modular rooms if budget allows.
- **`create-isometric-tile`**: single tile,16–64px canvas, init image/palette; larger than24px usually better quality. Use when only one/few tile experiments are needed. `create-texture` for seamless square fills (cheaper than full tileset).
- **Imports free** for tilesets/tiles-pro; if you already own art, import and use `PATCH shape`/library metadata instead of regenerating.
- **Map Objects** (`POST /map-objects`, `GET /map-objects/{id}`): one-off transparent map props, cheaper/faster than full Objects; use Objects only when it must persist/animate.
- **Rooms**: `create-room` (Tier1+, ~7×6 grid32px, isometric/oblique; ~2–4min, a few over8; 20 gen/$0.16,25/$0.20 at tile_size48/64; +10 furniture pieces; nothing charged if fails). Related `cut-out-furniture`, `add-furniture-to-objects` (free convert to Objects), list/get/delete/pack.zip/kit.zip. Tier2 for some modes/room building. Expensive; use only when whole-room custom art is worth it.
- **Parallax backgrounds**: `create-parallax-background` four transparent loop layers,5–20min;90 gen from description/75 from picture/50 small/70 more fix_layers; failure free. List/get/delete. Very expensive: plan/atlas carefully; likely last priority for a 2D shooter.

### 3.6 UI, portraits, fonts, audio
- **UI**: `create-ui-asset` Pro shape-based coherent panel set, `generate-ui-v2` Pro individual pieces up to aspect-specific sizes; `POST /ui-assets/{id}/split` splits template (free), `POST /ui-assets/states` draws all states on one grid (10/15/25 by grid side), nine-slice metadata via PATCH, export zip; list/get/delete. Use `split` then states rather than generating each state separately.
- **Portraits & Voice**: `portrait-character-pro` converts portrait↔character (16..160px); attach stored portrait to character free; `vocal-animation` generates visemes per expression (only paid step; pixminimax cheaper,7 positions3gen etc); `talking-gif` and `lip-sync` free unlimited after. Delete expression free. Use for dialogue portraits.
- **Fonts**: `generate-font-pro`:15 generations subscription or≥$0.115 credits; 80-glyph atlas + TTF; glyph_px8/12/16/24/32/64; returns job id. Check if font atlas/TTF enough before using expensive generation.
- **Music**: POST /music takes style/instrumental/lyrics/voice/length/BPM/exclude/restyles;10 generations for two takes (or$0.08); loop4; improve-style/lyrics0.05. List/get/rename/delete/free? (rename etc library). One call yields two takes; keep both before choosing. `restyle_song_id` reuses melody/vocals.
- **Sound effects**: POST /sound-effects prompt,seconds0.5–30, name;1/2/4/7/19 gens by length; WAV `audio_url`; list/get/rename/delete.

### 3.7 Enhance prompts, image-to-text, jobs, uploads
- **Enhance Prompt**: `enhance-pixen-prompt`, `enhance-character-v3-prompt`, `enhance-animation-v3-prompt` are each tuned to their target endpoint; not interchangeable. Also optional `enhance_prompt:true` fields call equivalent internally (may add0.05 generation for anim caption text). Use when prompts are short or quality inconsistent.
- **Image to text**: `image-to-text` returns a generation prompt or answers a custom question; around0.09 generation typical. Useful to bootstrap prompts/style references or review asset.
- **Jobs**: `GET /background-jobs/{job_id}`, `DELETE` cancel (queued job removed/not charged; running may finish/bill).
- **Account**: `GET /balance`; **Docs**: `GET /llms.txt`. **Uploads**: `POST /uploads` free; `POST /uploads/{ticket}` (MCP flow). Tickets expire after3 days.
- **Implementation note:** job-carrying responses may have `last_response` holding arrays (`images`, `frames`, etc.). For some endpoints the first returned frame is the input frame; normalize length before composing atlases. Save raw responses/manifest per job for provenance and retries.

---

## 4. Cost-efficiency recipes

### 4.1 Minimal-cost new asset
1. Try `create-image-pixen` at the game’s native size with `no_background:true`; set `view`/`direction`/`outline`/`detail`, seed for reproducibility.
2. Inspect alpha on a checkerboard; if solid/near-solid or noisy, use `remove-background` (simple, then complex hint if needed), `reduce-colors` across frames, `correct-pixelart` with low strength.
3. Make targeted corrections with `edit-image-pixen` (1 gen) or `inpaint-v3` mask, not full regeneration.
4. If repeated object persists across scenes, `POST /objects/import` (free) and use library transforms/exports rather than re-embedding duplicated images. Use `save-to-asset` free where applicable.

### 4.2 Character pipeline (recommended for new projects)
1. Create the **south-facing reference** carefully (Pixen or Pro; transparent background). Verify the sprite faces south/toward camera.
2. `create-character-v3` reference mode; if you already drew multiple directions, pass them in `direction_images` so the API keeps them and fills only missing views. Use `n_directions:4` if diagonal views are unnecessary (south/east/north/west) to reduce rotation cost.
3. Store `character_id` and all export formats. Use free `canvas` to pad room for weapons/animations; use `duplicate`/`ungroup`/`mirror` before paying for new generations.
4. Animate through `POST /characters/animations` in `v3` or `skeleton-v3`; use `pixminimax` only for hero motions where the quality difference justifies cost. Avoid pro mode unless a specific look requires it.
5. For outfits/armor variants, use equipment or `create-character-state` rather than rebuilding every direction/animation. Put equipment on animations only after checking each item layer separately.

### 4.3 Animation budgeting rules
- Cost is roughly **area × frames** for v3 and time-based for PixMiniMax. Cut canvas to native size and choose only the frames needed:4 idle,6 walk,8 attack,4 hit/death are often enough; docs recommend4 simple loops/8 standard/16 complex.
- `animate-with-text-v3` minimum charge is1 generation per5 frames, so frame counts interact with the pixel cost; `frame_count` must be even (4–16).
- Use the strongest wording in action prompts; keep short action text from being under-specified (`write_out_short_action:true` default writes ≤8-word actions out fully because the model often stands still on too-short prompts). Add concrete limb motion, weight, follow-through, loop seam; `enhance_prompt:true` costs a little extra.
- Use `last_frame`/`interpolation-v2` when both poses exist; use `edit-animation-v2` to repair a clip instead of re-rolling. Use `transfer-outfit-v2` to change clothing on an already approved motion.
- Use `estimate-custom-skeleton`+skeleton animation for limbs that must articulate precisely; skeleton estimation is cheap0.1, skeleton animation is priced by frame count (not area) and can save many text-animation retries for walk cycles.
- **Watch first frame semantics:** v3 examples return generated frames; in project runs `last_response.images` could be `frame_count+1` where index0 is the input. Normalize by length; don't blindly compose all returned images.

### 4.4 VFX and audio budget tips
- Start `/vfx` with `artist:"lite"`; it is1 generation for most no-sprite/≤128px effects. Use `pro` only for hero orbital/impact effects; `ultra` rarely justifies cost. Pass `sprite` only when effect must interact with character silhouette; animated sprites increase quote. Use `effect_id`+`conversation` to revise (change price lower than new).
- Ask for `game_pack:true` if you need layered sprites/mask parts; it returns spritesheet per layer and manifest.
- For SFX, short clips are dramatically cheaper (≤1.6s=1gen vs30s=19). One hit/shot is ~1s. Music costs10 for two takes; create loop with `/loop` for4 if needed; lyrics/improve-style0.05 are cheap planning helpers.

### 4.5 Maps / UI budget tips
- Prefer `create-tiles-pro` for isometric; `quality:"crisp"` with explicit `n_tiles` is much cheaper than `pro` and matches pixel-art style. Our real run:20 gen for4 crisp32px isometric tile variants, while default positive depth produced raised diorama blocks—set `tile_depth_ratio:0`, `tile_view_angle:30`, `tile_view:"low top-down"`.
- For buildings, first evaluate `tile_feature:"building"` kit vs independent static `create-image-pixen` structure sprites. Kits are more expensive and complex but yield reusable walls/doors/floors; static sprites are cheaper for one-off map landmarks.
- `create-tileset` standard/crisp vs pro: pro richer but15/25 gen. Use `tile_feature:"tileset"` + `elevation`/`step_slope` only where real cliffs needed. Import existing tiles free and use `PATCH shape` for free geometry changes.
- UI: use `create-ui-asset` for coherent set; split (free), then states (one grid gen) to capture hover/pressed; use nine-slice metadata rather than drawing every size.
- Avoid rooms/parallax early; they are high cost (room20–35 gen; parallax50–160 gen). Use only for a finished vertical slice if the art direction demands it.
- `map-objects` are cheaper one-off props than full Objects; use when no persistence/animation needed.

---

## 5. Quality playbook

### 5.1 Prompting
- Lead with subject, silhouette, material/colors, and view. For pixel art mention native resolution, crisp silhouette, clean outline; keep `negative_description` (where supported) for unwanted elements.
- Use model-appropriate structured fields: `view` (`low top-down`, `high top-down`, `side`), `direction` (8 compass values where supported), `outline`, `detail`; don’t expect `view:"isometric"` — image endpoints do not offer that enum. For isometric game art use prompt “2:1 isometric 3/4 angled view, camera pitched30°, diamond ground footprint at bottom centre” plus lighting direction, and for tiles use `tile_view_angle:30`/`tile_depth_ratio:0`.
- Set `no_background:true`/`no_background` AND explicitly say “fully transparent background, no floor, no pedestal, no ground tile, no shadow” when subject-only art is required. Validate afterward.
- Reuse reference/style images and palette constraints (`style_image`, `style_options`, `target_palette`, `style_images`, `target_palette` in tiles, `reference_images` up to4). For palette consistency across frames call `reduce-colors` once with all frames—it quantizes them to one shared palette.
- Seed reproducibility matters; save seed/request/job id in your asset manifest for provenance and possible retries.
- `enhance_prompt`/enhance-*-prompt endpoints: tailored per endpoint; use for weak prompts, but this is an extra charge (animation enhancement +0.05 generation in docs).

### 5.2 Isometric specifics learned in ORBITAL PURGE
- Prompt-only isometric works for sprites (Pixen/Pro) but the API has no isometric view enum; use low/high top-down plus explicit 30°2:1 wording. Rotated frames may introduce slightly different proportions; inspect.
- Flat floor diamonds: `create-tiles-pro` crisp, isometric, tile_size32, tile_view_angle30, tile_depth_ratio0, n_tiles4 →20 generations; tiles are32×32 with32×16 diamond. Default/tile_depth_ratio>0 gave thick raised blocks—rejected.
- Project-verified `generate-8-rotations-v3` mapping (SE-start) is in §2.3; always build a labeled contact sheet to verify before indexing runtime atlases.
- For layered 2:1 isometric terrain, floor tiles plus vector-projected roads/channels/bridges/high-ground slabs can be generated from world data at no API cost. AI bitmap transition tiles (`create-tileset` / `create-tiles-pro tileset`) are higher quality/richer but expensive and need integration; budget them as a dedicated pass.
- **Animated actor pipelines are costly:** project measured per direction costs for `animate-with-text-v3`: idle4≈1, move6≈2, attack8≈2, defend4≈1, hit4≈1, death4≈1 generations (64×64). Full8-direction set≈64 gen/actor;4 primary iso directions×5 states≈56 gen. Plan direction count and state list deliberately; use free mirror only where left/right mirror is acceptable (weapon/armor asymmetry can break it).
- We generated a separate iso atlas rather than replacing top-down assets; in a new project prefer persistent Characters/Objects and free exports/library ops so future animation/variant work reuses state.
- Background cleanup pitfalls: local color masking is cheap but can cut sprite edges/leave fragments; AI `edit-image-pixen` removals are1 gen each but may slightly redraw and must be validated. Plan for a cleanup pass/`remove-background` step before animation so you do not propagate baked ground into every frame.

### 5.3 Acceptance checklist before using generated art
- PNG dimensions exactly required; sides multiples of4 where endpoint requires.
- Alpha channel: corners/edges transparent; no baked rectangular backdrop, moss/grass pad, pedestal, tile floor or shadow plate; check on a checkerboard and measure opaque bottom bands.
- Sprite identity/palette preserved; no unwanted watermarks/text/crowd/scene extras.
- Body fully inside cell with transparent padding; anchor/pivot at ground footprint; for animation, compare first/last/mid frames for foot sliding, popping, drift or fading.
- Direction order & count verified (v3 rotation order, animation returns possibly frames+1; `characters/animations` one job per direction).
- Frame count, FPS, slot indices and atlas metadata validated in a unit test; renderer actually loads the image (project bug: ISO_ACTORS metadata used `image` while renderer checked `atlas`, so all iso actors silently didn’t draw).
- Cost/usage logged and compared against quote; remaining `/balance` recorded; failed/retry jobs tracked.

---

## 6. ORBITAL PURGE evidence (what this project actually proves)

These are project observations from this session, not generic API promises:

- We used `create-tiles-pro` isometric crisp32px/30°/depth0: 4 variants cost20 generations; rejected default-depth raised-block probe cost20. Saved flat2:1 floor tiles and integrated into renderer.
- 13 structure sprites via `create-image-pixen` (22 gen total) regenerated isometric3/4 static sprites; 10 props/boulder/spore (10 gen); player iso reference via `edit-image-pixen`1 + rotations1; 48 `animate-with-text-v3` jobs64 gen; five enemy refs/rotations+100 animation jobs151 gen; 11 object refs+12 clips34 gen; four `/vfx` pro30 gen; background cleanup28 gen. Total1168.56682 generations across project; remaining balance snapshot **5.65406933704** as of this report. These are historical costs, not a quote for new runs.
- Observed `animate-with-text-v3` return includes input frame plus generated frames in project runs; normalized before composing. `animate-pixminimax` docs explicitly document `frame_count+1` with input frame0.
- `edit-image-pixen` `no_background:true` is not a guarantee of no baked diorama ground. We removed backgrounds with prompt edits plus masks; five objects needed a second pass after residual slabs remained. Check every frame, not just the first still.
- Project found and fixed renderer bugs that asset validation alone could not catch: iso actor atlas wasn’t loaded/checked under the correct property (player invisible); firing refreshed attack timer and suppressed walking animation; baked pads needed runtime contact shadows instead of puzzle-piece bases. Keep renderer/E2E checks alongside API validation.

---

## 7. Suggested default architecture for future projects

1. **Manifest-first:** every generated asset has: semantic id, request body hash, seed, job id, usage generations, output paths/dims/frame count, source/engine endpoint, license/provenance. Store raw responses or at least job metadata.
2. **Stateful library for identity:** use `characters` for anything that needs iterations/variants/equipment; `objects` for reusable animated props; `tilesets`/`tiles-pro` for maps. Use free mirror/duplicate/canvas/import/export before new generations.
3. **Tiered generation:** prototype with `create-image-pixen` at native sizes + lite VFX/SFX; promote hero characters/animations/vfx to v3/PixMiniMax/pro only after gameplay proves they matter. Avoid blind `pro` defaults; inspect docs default notes.
4. **Budget guard:** call `/balance`, compute expected costs from §4, ask user before batches; log `usage`; stop at account tier limits; prefer synchronous cheap edits when iterating. Use `/pro-flash/cost` for Flash endpoints and respect `quoted_generations` for `/vfx`.
5. **Render validation:** automated alpha/border/palette tests + at least one real-browser E2E screenshot per asset family; ensure loaded image objects are real (naturalWidth>0) and drawn (return value/counter).
6. **Keep this snapshot SHA and refresh policy:** OpenAPI and llms.txt are live; rerun the endpoint extraction on each new integration. Prices/models in this report are a snapshot, not immutable terms.

---

## Appendix A — Complete endpoint catalog (181 operations, snapshot 2027-01-02)

Generated from the snapshot by iterating `paths`/HTTP methods in the sidebar tag-group order. “Billing snapshot” is an excerpt or exact formula from the operation description; “not stated” means the endpoint text did not quote a price—query balance/job usage or current docs. “Mode” is inferred from the description/status codes: use the endpoint’s own response schema for implementation.


### Getting started

#### Account (1 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `GET /balance` | Get balance | Returns the current balance for your account, including both USD credits and remaining subscription generations. print(f"Credits: ${balance.credits.usd}") | sync |

#### Documentation (1 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `GET /llms.txt` | Get LLM-friendly API documentation | not stated in operation description | sync |

### Images

#### Create Image (9 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /generate-image-v2` | Generate image (Pro) | not stated in operation description | async job / poll |
| `POST /create-image-pixen` | Create image (pixen) | **Cost: by the size of the image** (area, width x height): 1 generation under 192x192, 2 from 192x192, 3 above 448x448. Supported features: | sync |
| `POST /generate-with-style-v2` | Generate with style (Pro) | - Style-consistent generation from reference images | async job / poll |
| `POST /create-image-pro-flash` | Create image (Pro Flash) | generation units provisionally; query /v2/pro-flash/cost for current pricing. | async job / poll |
| `GET /pro-flash/capabilities` | Get Pro Flash capabilities | not stated in operation description | sync |
| `GET /pro-flash/cost` | Estimate Pro Flash generation cost | object finalization is free. Actual billed usage is reported on job completion. | sync |
| `POST /create-image-pixflux` | Create image (pixflux) | **Cost: by the size of the image** (area, width x height): 1 generation under 256x256, 2 from 256x256. Supported features: | sync |
| `POST /create-image-pixflux-background` | Create image (pixflux, background) | **Cost: by the size of the image** (area, width x height): 1 generation under 256x256, 2 from 256x256. Supported features: | async job / poll |
| `POST /create-image-bitforge` | Create image (bitforge) | not stated in operation description | sync |

#### Image to Pixel Art (3 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /image-to-pixelart` | Convert image to pixel art | not stated in operation description | sync |
| `POST /image-to-pixelart-pro` | Convert image to pixel art (Pro) | not stated in operation description | async job / poll |
| `POST /image-to-pixelart-pro-flash` | Convert image to pixel art (Pro Flash) | Costs 6 generations per image. | async job / poll |

### Characters

#### Character Creation (7 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /create-character-v3` | Create character (v3, 8 rotations) | rotates it into 8 directional views. Cost: `ceil(w*h*8 / 65536)` generations. 2. **From scratch** — omit `reference_image` and the Pixen model generates a south-facing sprite from `description`, then v3 rotates it. Cost: the sprite, 1 (2 from 192x192) + `ceil(s*s*8 / 65536)` | sync |
| `POST /create-character-pro` | Create character with Pro mode (8 directions) | **Cost:** dynamic — typically 10-25 generations depending on output size. Using the Python client: ```python | sync |
| `POST /characters/animations` | Create Character Animation | not stated in operation description | sync |
| `POST /animate-character` | Animate character | - Drawn on the character's own skeleton, 2-5 generations per direction by the clip's length (3 frames = 2, 4-10 = 3, 11-12 = 4, 13-15 = 5; under 48x48 4-14 = 3, 15 = 4), ~2-3 min each - Priced by size and frame count: 64x64 at 4 / 8 / 16 / 40 frames = 2 / 2 / 4 / 12 generations per direction | async job / poll |
| `POST /create-character-state` | Create a state of an existing character | not stated in operation description | sync |
| `POST /create-character-pro-flash` | Create character (Pro Flash) | website's Character Creator offers it; same price. | async job / poll |
| `POST /create-character-with-4-directions` | Create character with 4 directions | not stated in operation description | sync |

#### Character Library (17 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `GET /characters` | List user's characters | not stated in operation description | sync |
| `GET /characters/{character_id}` | Get character details | not stated in operation description | sync |
| `DELETE /characters/{character_id}` | Delete one character state | not stated in operation description | sync |
| `PATCH /characters/{character_id}` | Rename a character | Free. | sync |
| `GET /characters/{character_id}/zip` | Export character as ZIP | not stated in operation description | sync |
| `GET /characters/{character_id}/spritesheet` | Export character as spritesheet | not stated in operation description | sync |
| `PATCH /characters/{character_id}/tags` | Update character tags | not stated in operation description | sync |
| `DELETE /characters/{character_id}/animations` | Delete animations from a character | not stated in operation description | sync |
| `DELETE /characters/{character_id}/animations/{animation_group_id}` | Delete all directions of a character animation | not stated in operation description | sync |
| `PATCH /characters/{character_id}/animations/{animation_group_id}` | Rename a character animation | Free. | sync |
| `DELETE /characters/{character_id}/animations/{animation_group_id}/directions/{direction}` | Delete one direction of a character animation | not stated in operation description | sync |
| `POST /characters/{character_id}/duplicate` | Duplicate a character state | Free. | sync |
| `POST /characters/{character_id}/ungroup` | Split a state off into its own character | Free. | sync |
| `POST /characters/{character_id}/canvas` | Change a character's canvas size | Free. | sync |
| `POST /characters/{character_id}/animations/{animation_group_id}/mirror` | Mirror a character animation direction | Create the missing opposite direction of an animation by flipping `source_direction` horizontally, the website's Mirror. The new direction joins the same `animation_group_id`. Refused when the target direction already exists (delete it first). Diagonals need an 8-direction character. Free: nothing i | sync |
| `GET /characters/{character_id}/aseprite` | Export character as Aseprite | not stated in operation description | sync |
| `GET /characters/{character_id}/gif` | Export character as GIF | not stated in operation description | sync |

#### Character Equipment (10 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `GET /characters/{character_id}/equipment` | Get a character's equipment | Free. | sync |
| `POST /characters/{character_id}/equipment/items` | Make an equipment item | Tier 1+; returns a job id and the cost, charged when the item is on the character. | sync |
| `POST /characters/{character_id}/equipment/items/{item_id}/wear` | Wear or take off an equipment item | Free. | sync |
| `DELETE /characters/{character_id}/equipment/items/{item_id}` | Delete an equipment item | Free. | sync |
| `PATCH /characters/{character_id}/equipment/items/{item_id}` | Rename an equipment item | Free. | sync |
| `POST /characters/{character_id}/equipment/items/{item_id}/recolour` | Recolour an equipment item | Free. | sync |
| `POST /characters/{character_id}/equipment/fit-hair` | Fit the worn hair under the worn headwear | Tier 1+; returns a job id and the cost. | sync |
| `POST /characters/{character_id}/equipment/animations/{animation_group_id}` | Put equipment on an animation | Tier 1+; returns a job id and the cost. | sync |
| `POST /characters/{character_id}/equipment/take-apart` | Take a character's outfit apart into items | Tier 1+; returns a job id and the cost. | sync |
| `GET /characters/{character_id}/equipment/export` | Download a character's equipment as ZIP | Free. | sync |

### Objects

#### Object Creation (9 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /create-1-direction-object` | Create a 1-direction object | Object generation uses the Pro Tools and costs **10–25 generations** per call on a subscription (depending on the resulting image size). | async job / poll |
| `POST /create-8-direction-object` | Create an 8-direction object | Object generation uses the Pro Tools and costs **10–25 generations** per call on a subscription (depending on the resulting image size). | async job / poll |
| `POST /create-object-pro-flash` | Create object (Pro Flash) | reuse a chosen image: one-direction finalization is then free and eight views | async job / poll |
| `POST /objects/{object_id}/animations` | Add an animation to an existing object | **Cost warning**: when generating on a subscription, `mode='pro'` costs 10-25 generations per direction (80-200 for a full 8-direction animation). `mode='v3'` (default) usually produces higher quality results than `pro` and is cheaper; `mode='pixminimax'` usually looks best. Queues animation jobs —  | sync |
| `POST /objects/{object_id}/states` | Create a state of an existing object | not stated in operation description | sync |
| `POST /objects/{object_id}/select-frames` | Keep frames of a review object, or keep an 8-direction expansion | not stated in operation description | sync |
| `POST /objects/{object_id}/dismiss-review` | Discard a review: a frame pack, or an 8-direction expansion | not stated in operation description | sync |
| `POST /objects/{object_id}/expand-rotations` | Expand a 1-direction object into 8 directions | Costs **10-25 generations** on a subscription, by the padded canvas (up to 168x168; larger objects are refused). | sync |
| `POST /objects/import` | Import a PNG as an object | Free. | sync |

#### Object Library (15 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `DELETE /objects/{object_id}/animations` | Delete animations from an object | not stated in operation description | sync |
| `GET /objects` | List user's objects | not stated in operation description | sync |
| `GET /objects/{object_id}` | Get object details | not stated in operation description | sync |
| `DELETE /objects/{object_id}` | Delete an object and all associated data | not stated in operation description | sync |
| `PATCH /objects/{object_id}` | Rename an object | Free. | sync |
| `PATCH /objects/{object_id}/tags` | Update object tags | not stated in operation description | sync |
| `GET /objects/{object_id}/spritesheet` | Export object as spritesheet | not stated in operation description | sync |
| `PATCH /objects/{object_id}/animations/{animation_group_id}` | Rename an object animation | Free. | sync |
| `POST /objects/{object_id}/duplicate` | Duplicate an object state | Free. | sync |
| `POST /objects/{object_id}/ungroup` | Split a state off into its own object | Free. | sync |
| `POST /objects/{object_id}/canvas` | Change an object's canvas size | Free. | sync |
| `POST /objects/{object_id}/animations/{animation_group_id}/mirror` | Mirror an object animation direction | Create the missing opposite direction of an animation by flipping `source_direction` horizontally, the website's Mirror. The new direction joins the same `animation_group_id`. Refused when the target direction already exists (delete it first). Diagonals need an 8-direction object. Free: nothing is g | sync |
| `GET /objects/{object_id}/aseprite` | Export object as Aseprite | not stated in operation description | sync |
| `GET /objects/{object_id}/gif` | Export object as GIF | not stated in operation description | sync |
| `GET /objects/{object_id}/zip` | Export object as ZIP | not stated in operation description | sync |

### Animation

#### Animate (7 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /animate-with-text-v3` | Animate with text (v3) | **Cost:** width × height × frame_count / 65,536 generations, rounded up, and at least 1 per 5 frames: 64x64 at 4 / 8 / 16 frames = 1 / 2 / 4, 192x192 at 8 = 5. Typical generation time: 30-180 seconds. | async job / poll |
| `POST /animate-pixminimax` | Animate with text (PixMiniMax) | **Cost:** priced by generation time, at most 12 generations (40 frames at 64x64, 128x128 or 256x256). Examples: 64x64 at 4 / 8 / 16 / 40 frames = 2 / 2 / 4 / 12 generations; 80x80 at 8 frames = 1; 32x32 at 4 frames = 1. Use `GET /animate-minimax-h3/cost` semantics: the price depends on size and fram | async job / poll |
| `POST /interpolation-v2` | Interpolate (Pro) | **Cost:** the KEYFRAMES decide it, not `image_size` — 10 generations up to 128px, 15 for 129-170, 25 for 171 and up (in credits $0.08 / $0.115 / $0.15). `image_size` is bounded 16-128 and a keyframe's `size` is not, so a 256x256 pair costs 25 with | async job / poll |
| `POST /edit-animation-v2` | Edit animation (Pro) | not stated in operation description | async job / poll |
| `POST /transfer-outfit-v2` | Transfer outfit (Pro) | not stated in operation description | async job / poll |
| `POST /animate-with-text-v2` | Animate with text (pro) | not stated in operation description | async job / poll |
| `POST /animate-with-text` | Animate with text | not stated in operation description | sync |

#### Skeleton Animation (4 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /estimate-skeleton` | Estimate skeleton | Cost: 0.1 generations per call. A fully transparent image is refused (422) before it is charged, since there is no character to estimate from. Using the Python client: | sync |
| `POST /estimate-custom-skeleton` | Estimate custom skeleton | **Cost:** 1 generation for every 8 frames started (1-8 frames = 1, 9-16 = 2). A fully transparent frame is refused (422) before anything is charged. | async job / poll |
| `POST /animate-with-skeleton-v3` | Animate with skeleton v3 | **Cost:** by frame count: 1-3 frames = 2 generations, 4-10 = 3, 11-12 = 4, 13-15 = 5 (on a canvas under 48x48, 4-14 = 3 and 15 = 4). Typical generation time: 2-3 minutes. | async job / poll |
| `POST /animate-with-skeleton` | Animate with skeleton | not stated in operation description | sync |

#### VFX (3 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /vfx` | Create VFX | Quoted when you submit (`quoted_generations`) and charged only when the effect is delivered: the quote, or more when the effect took much longer (the overrun past 25% of the quote), never more than 2x the quote. \| \| lite \| pro \| ultra \| \|---\|---\|---\|---\| \| new effect, no sprite or up to 1 | async job / poll |
| `GET /vfx/effects` | List saved effects | Free. | sync |
| `DELETE /vfx/effects/{effect_id}` | Delete a saved effect | not stated in operation description | sync |

### Rotation

#### Rotate (3 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /generate-8-rotations-v3` | Generate 8 rotations (v3) | not stated in operation description | async job / poll |
| `POST /generate-8-rotations-v2` | Generate 8 rotations (Pro) | not stated in operation description | async job / poll |
| `POST /rotate` | Rotate character or object | not stated in operation description | sync |

### Editing

#### Edit (5 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /edit-images-v2` | Edit images (Pro) | not stated in operation description | async job / poll |
| `POST /edit-image-pixen` | Edit image (pixen) | 1 generation. | async job / poll |
| `POST /save-to-asset` | Save pixels into a stored asset | image. Free: nothing is generated. `target` is one of: `character:<id>:<direction>` or `object:<id>[:<direction>]` (a rotation; a one-direction object needs no direction), the same with `:<group id>` added (one direction of an animation — the animation's group id, names can repeat), `gallery:<id>` ( | sync |
| `POST /edit-image-pro-flash` | Edit image (Pro Flash) | not stated in operation description | async job / poll |
| `POST /edit-image` | Edit image | - **Free tier limit**: Maximum 200x200 pixels for target canvas | async job / poll |

#### Inpaint (3 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /inpaint-v3` | Inpaint image (Pro) | not stated in operation description | async job / poll |
| `POST /inpaint-image-pro-flash` | Inpaint image (Pro Flash) | not stated in operation description | async job / poll |
| `POST /inpaint` | Inpaint image | not stated in operation description | sync |

### Maps & tiles

#### Tilesets (13 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /tilesets` | Create a tileset · alias of /create-tileset | not stated in operation description | async / 202 |
| `GET /tilesets` | List user's tilesets | not stated in operation description | sync |
| `POST /create-tileset` | Create top-down tileset (async processing) | finished set also comes as 47 tiles (`GET /tilesets/{tileset_id}?layout=47`) for free, and `PATCH /tilesets/{tileset_id}/shape` changes its corners, edges and wall for free. | async / 202 |
| `GET /tilesets/{tileset_id}` | Get generated tileset by ID | not stated in operation description | sync |
| `DELETE /tilesets/{tileset_id}` | Delete a top-down tileset | not stated in operation description | sync |
| `PATCH /tilesets/{tileset_id}` | Rename a tileset | Free. | sync |
| `PATCH /tilesets/{tileset_id}/shape` | Change a crisp tileset's shape | Free. | sync |
| `POST /tilesets/import` | Import your own tileset (free) | Free, nothing is generated: the sheet is cut into its 16 (or 25) Wang tiles, so the tileset works in GET /tilesets/{tileset_id}, maps, chaining and the downloads like a generated one. | sync |
| `POST /tilesets-sidescroller` | Create a sidescroller tileset · alias of /create-tileset-sidescroller | not stated in operation description | async / 202 |
| `GET /tilesets-sidescroller` | List your sidescroller tilesets | not stated in operation description | sync |
| `POST /create-tileset-sidescroller` | Create sidescroller tileset (async processing) | 47 tiles for Godot's 3x3 autotile, free: `GET /tilesets-sidescroller/{tileset_id}?layout=47`. Requests without `mode` run `standard`. Until 2026-11 every request ran an older sidescroller model (2-3 generations); `outline`, `text_guidance_scale`, `tile_strength`, the two | async / 202 |
| `DELETE /tilesets-sidescroller/{tileset_id}` | Delete a sidescroller tileset | not stated in operation description | sync |
| `GET /tilesets-sidescroller/{tileset_id}` | Get a sidescroller tileset by ID | not stated in operation description | sync |

#### Tiles (10 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /create-tiles-pro` | Create tiles pro (async processing) | not stated in operation description | async / 202 |
| `GET /tiles-pro/{tile_id}` | Get generated tiles pro by ID | - usage: what generating the group was billed (null for imported tiles, or once the job record has expired). Reading is free. Example usage: ```python | sync |
| `DELETE /tiles-pro/{tile_id}` | Delete a tiles-pro tile | not stated in operation description | sync |
| `POST /tiles-pro/import` | Import your own tiles (free) | Free, nothing is generated; the group appears in GET /tiles-pro and on the website, ready for maps. | sync |
| `GET /tiles-pro` | List your tiles-pro tiles | not stated in operation description | sync |
| `POST /create-isometric-tile` | Create isometric tile (async processing) | not stated in operation description | async / 202 |
| `GET /isometric-tiles/{tile_id}` | Get generated isometric tile by ID | not stated in operation description | sync |
| `DELETE /isometric-tiles/{tile_id}` | Delete an isometric tile | not stated in operation description | sync |
| `GET /isometric-tiles` | List user's isometric tiles | not stated in operation description | sync |
| `POST /create-texture` | Create texture | 10 generations up to 48 px, 15 at 64 px, charged only when the texture is delivered. Needs a Tier 1+ plan. | async job / poll |

#### Map Objects (2 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /map-objects` | Create map object | not stated in operation description | sync |
| `GET /map-objects/{object_id}` | Get map object status + metadata | not stated in operation description | sync |

#### Rooms (8 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /create-room` | Create room | Costs 20 generations (or $0.16 of credits) when the room is ready, Nothing is charged if it fails. | async job / poll |
| `POST /rooms/{room_id}/cut-out-furniture` | Cut out a room's furniture | 10 generations (or $0.08 of credits) when the pieces are | async job / poll |
| `POST /rooms/{room_id}/add-furniture-to-objects` | Put a room's furniture in Objects | Free. | sync |
| `GET /rooms` | List rooms | not stated in operation description | sync |
| `GET /rooms/{room_id}` | Get room | not stated in operation description | sync |
| `DELETE /rooms/{room_id}` | Delete room | not stated in operation description | sync |
| `GET /rooms/{room_id}/pack.zip` | Download a room pack | not stated in operation description | sync |
| `GET /rooms/{room_id}/kit.zip` | Download a room's building kit | not stated in operation description | sync |

#### Parallax Backgrounds (4 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /create-parallax-background` | Create parallax background | Costs 90 generations from a description, 75 from a picture (50 for a small one, such as 320x180 or 256x256), and 70 more with `fix_layers`; or credits: Nothing is charged if it fails. | async / 202 |
| `GET /parallax-backgrounds` | List parallax backgrounds | not stated in operation description | sync |
| `GET /parallax-backgrounds/{background_id}` | Get parallax background | not stated in operation description | sync |
| `DELETE /parallax-backgrounds/{background_id}` | Delete parallax background | One still being made is stopped from saving and not charged. | sync |

### Interface & dialogue

#### Game UI (9 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /create-ui-asset` | Create UI panel (Pro) | not stated in operation description | async job / poll |
| `POST /generate-ui-v2` | Generate UI (Pro) | not stated in operation description | async job / poll |
| `POST /ui-assets/{ui_asset_id}/split` | Split UI template into elements | Free; nothing is generated. | sync |
| `POST /ui-assets/states` | Create UI element states | Priced by that grid's side (each element plus an 18 px margin, a 24 px label per state): 10 generations up to 256 px, 15 up to 341, 25 above. Charged when the states are saved. | async job / poll |
| `GET /ui-assets` | List UI assets | not stated in operation description | sync |
| `GET /ui-assets/{ui_asset_id}` | Get UI asset | not stated in operation description | sync |
| `DELETE /ui-assets/{ui_asset_id}` | Delete UI asset | not stated in operation description | sync |
| `PATCH /ui-assets/{ui_asset_id}` | Update UI asset | Free. | sync |
| `GET /ui-assets/{ui_asset_id}/zip` | Download UI asset as ZIP | not stated in operation description | sync |

#### Portraits & Voice (9 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /portrait-character-pro` | Portrait ↔ character (Pro) | not stated in operation description | async job / poll |
| `GET /portrait-character-pro/{job_id}` | Get portrait ↔ character job status + result | not stated in operation description | sync |
| `POST /characters/{character_id}/portrait` | Set a character's portrait | Free — no generation runs. | sync |
| `DELETE /characters/{character_id}/portrait` | Delete a character's portrait | Free. | sync |
| `DELETE /characters/{character_id}/vocal-animation/{mood}` | Delete one talking expression | Free. | sync |
| `POST /vocal-animation` | Generate talking mouth positions for a portrait | Turning the result into talking animations with `POST /v2/talking-gif` is free and unlimited. Provide **either**: | async job / poll |
| `GET /vocal-animation/{job_id}` | Get mouth-position job status + result | not stated in operation description | sync |
| `POST /talking-gif` | Lip-sync text to a talking GIF (free) | and every line of dialogue after that is free. Returns immediately; there is no job to poll. Provide **either** `character_id` (plus an optional `mood`) to use the positions | sync |
| `POST /lip-sync` | Get the lip-sync frame plan for text (free) | **Free**, and nothing is rendered: use this instead of `/v2/talking-gif` when you | sync |

#### Fonts (2 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /generate-font-pro` | Generate pixel font (Pro) | **Price:** 15 subscription generations or at least $0.115 in credits. `glyph_px` 8/12/16/24/32/64 is the native bitmap size per glyph. **Usage Pattern:** | async job / poll |
| `GET /generate-font-pro/{job_id}` | Get font-pro job status + result | not stated in operation description | sync |

### Audio

#### Music (8 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /music` | Create music | 10 generations, or $0.08 in credits, for the two takes; charged only when they are made. Needs a tier 2 subscription or higher. | async job / poll |
| `GET /music` | List music | not stated in operation description | sync |
| `POST /music/{song_id}/loop` | Loop music | 4 generations, or $0.033 in credits; charged only when the takes are made. Needs a tier 1 subscription or higher. | async / 202 |
| `POST /music/improve-style` | Improve a music style | 0.05 generations, or about $0.002 in credits. Synchronous, 5-15 seconds. | sync |
| `POST /music/lyrics` | Write lyrics | 0.05 generations, or about $0.002 in credits. Synchronous, 10-20 seconds. | sync |
| `GET /music/{song_id}` | Get music | not stated in operation description | sync |
| `PATCH /music/{song_id}` | Rename music | not stated in operation description | sync |
| `DELETE /music/{song_id}` | Delete music | one request); that is charged if it had already started. | sync |

#### Sound Effects (5 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /sound-effects` | Create sound effect | By length, charged only when the clip is made (`quoted_generations`): \| length \| up to 1.6 s \| 3.2 s \| 6 s \| 10 s \| 30 s \| \|---\|---\|---\|---\|---\|---\| \| generations \| 1 \| 2 \| 4 \| 7 \| 19 \| 0.614 generations per second, rounded up; in credits, $0.0027 per second. Needs a tier 1 subs | async job / poll |
| `GET /sound-effects` | List sound effects | not stated in operation description | sync |
| `GET /sound-effects/{sound_effect_id}` | Get sound effect | not stated in operation description | sync |
| `PATCH /sound-effects/{sound_effect_id}` | Rename sound effect | not stated in operation description | sync |
| `DELETE /sound-effects/{sound_effect_id}` | Delete sound effect | One still being made is stopped instead; that is charged if it had already | sync |

### Utilities

#### Cleanup (6 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /unzoom` | Unzoom pixel art | not stated in operation description | sync |
| `POST /correct-pixelart` | Correct pixel art | not stated in operation description | sync |
| `POST /reduce-colors` | Reduce colors | not stated in operation description | sync |
| `POST /remove-background` | Remove background | not stated in operation description | sync |
| `POST /normal-map` | Normal map | Pro 0.5 generation, Lite 0.1 generation, charged only when the map is delivered. | async job / poll |
| `POST /resize` | Resize pixel art image | **Cost: by the size it makes** (area, width x height): under 64x64 2 generations, up to 96x96 3, up to 144x144 4, up to 184x184 5, above 6. On credits (pay-as-you-go) the charge is based on GPU time: typically about $0.0096, 9 in 10 calls under $0.013, and up to | sync |

#### Enhance Prompt (3 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /enhance-pixen-prompt` | Enhance pixen prompt | not stated in operation description | sync |
| `POST /enhance-character-v3-prompt` | Enhance character v3 prompt | not stated in operation description | sync |
| `POST /enhance-animation-v3-prompt` | Enhance animation v3 prompt | not stated in operation description | sync |

#### Image to Text (1 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /image-to-text` | Image to text | **Cost:** a small fraction of a generation — typically around 0.09 for a sprite or screenshot, more for a long answer. The exact amount is returned in `usage`. | sync |

#### Jobs (2 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `GET /background-jobs/{job_id}` | Get background job status | not stated in operation description | async job / poll |
| `DELETE /background-jobs/{job_id}` | Cancel a background job | - A job still waiting in the queue is removed and not charged. still finish and be charged. | sync |

#### Uploads (2 operations)

| Method & path | Purpose | Billing snapshot | Mode |
| --- | --- | --- | --- |
| `POST /uploads` | Upload an image to reference from other tools | Free: no generation runs, so nothing is charged. | sync |
| `POST /uploads/{ticket}` | Upload an image with an upload URL from the MCP tool | not stated in operation description | sync |

---

## Appendix B — Snapshot digest & maintenance

- OpenAPI: 155 paths, 181 operations (104 POST, 45 GET, 20 DELETE, 12 PATCH), 30 tags, 11 tag groups, 367 schemas. SHA-256: `ce6e182ad6a2ace3d9b91fd810256b0a3b6acf681b48e20300f0c307f3903139`.
- `llms.txt`: SHA-256 `200ba2a372b85296adf826aa9bcb86b663b952395fd8a9cc085dc601343fc289`; use the live OpenAPI spec as the source of truth for every field/enum/required value.
- The Appendix is intentionally mechanical: it lists every operation in the retrieved snapshot, including library reads/writes/delete and aliases. When the API changes, refresh `openapi.json`, regenerate the catalog, and review changed/new operations before coding.
- Project historical spend context (not a quote): ORBITAL PURGE cumulative recorded spend 1168.56682 generations; remaining 5.65406933704 at the study snapshot. Large batch costs should always be confirmed against the account balance and the user's approval.

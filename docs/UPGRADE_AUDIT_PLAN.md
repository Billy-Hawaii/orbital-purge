# ORBITAL PURGE — 全面升級盤點與分階段實作計畫

> **本輪狀態：規劃完成；尚未修改 runtime 程式碼、尚未呼叫任何生成 API。**  
> 日期：2027-01-02  
> 基準版本：`06b9b37`（Ember rev59、預設 2:1 isometric）  
> PixelLab 參考文件：[docs/PIXELLAB_API_V2_STUDY.md](PIXELLAB_API_V2_STUDY.md)、[live OpenAPI](https://api.pixellab.ai/v2/openapi.json)

---

## 0. 摘要與現實限制

這是一個跨渲染、模擬、資料管線、編輯器與內容製作的大型升級，不能安全地用「一次大改」完成。本輪先建立基準、瓶頸證據與分階段路線；後續每一階段都必須通過原有與新增驗證才進入下一階段。

**目前實際狀況**

- 最新已推送 commit：`06b9b37`，工作樹在本計畫新增前是乾淨的。
- 現有測試基準：54 個 unit tests；預設 iso 四張地圖 E2E、legacy topdown E2E、default-iso 真實滑鼠 armory E2E 先前皆通過；Windows portable build 可重建。
- **PixelLab 餘額（本輪 `GET /balance` 實查）：`5.65406933704` generations、USD credits `10`。**
- 目前資金**不足以**完整執行「新 8 方向敵人 + 大量動畫」、「多個持久動態物件 + states」與「全素材 Pro normal maps」。因此下面把 API 工作拆成可由現有餘額支撐的 pilot，以及需要加值後才能執行的 production batch；**在未取得加值或使用者核准前，不應呼叫高價建立端點。**

---

## 1. 現況盤點

### 1.1 模組與資料規模

| 檔案 | 大小 | 職責 |
| --- | ---: | --- |
| `src/main.js` | ~95 KB | boot、profile/localStorage、loadArt、browser event/input、HUD、設定、E2E hooks |
| `src/renderer.js` | ~102 KB | Canvas2D 等角 renderer、鏡頭、地圖/地形快取、精靈 billboard、VFX、minimap、hit footprints |
| `src/sim.js` | ~68 KB | `Game` 模擬：玩家、敵人、projectiles、waves、POI、hazards、damage、objectives |
| `src/worldgen.js` | ~27 KB | 產生世界、四種 theme、terrain/structures/wavePlan/anchors/hazards/POI |
| `src/config.js` | ~24 KB | `WEAPON_DEFS`、`ENEMY_DEFS`、`MISSIONS`、difficulty、modifiers、perks、armor 等常數 |
| `src/isometric.js` | 小 | `worldToIso` / `isoToWorld` / `isoDepth` / `isoFootprint` / `isoFacing` |
| `src/iso-*-assets.js`、`src/map-detail-assets.js` | 生成資料 | runtime atlas、frame/slot metadata、floor、object clips、VFX frames |
| `server.mjs`、`tools/build-ember.mjs` | 工具 | 靜態開發伺服、Ember bundle/publish；目前沒有編輯器或 JSON Schema 驗證層 |

視覺資產 audits（`docs/ASSET_AUDIT.md`）：2,511 visual files（2,499 PNG + 12 GIF）、3,871 populated frames/cells、20 groups。此時所有活躍 iso 角色、敵人、物件、VFX、地板、結構、props 均是 iso 版本；細節見 `docs/ISO_AUDIT.md`。

### 1.2 渲染管線現況與剩餘瓶頸

**目前 frame 順序（簡化）**

1. `Renderer.render(dt)` → `_followCamera(dt)`，在 projected iso 座標更新 camera。
2. 背景清為深色 → 設定 DPR transform。
3. 可見子矩形 blit 預先合成好的 6000×3000 `isoMap`（地板 + terrain vector overlay；`imageSmoothingEnabled=false`）。
4. `ctx.transform(1,0.5,-1,0.5,0,0)` 作地面 2:1 iso affine。
5. `_drawBiomeGround` → `_drawBiomeTint` → `_drawGround` → `_drawDecals`。
6. `_drawWorld`：
   - 建立 `items` 陣列（structures、rocks、props、corpses、spires、dropPod、pods、turrets、pickups、POIs、enemies、player）。
   - 以 `isoDepth(x,y)` 排序。
   - 逐項 draw：角色 atlas 取 direction/state/frame，重設 canonical screen transform 作 upright billboard；fixed flip shadow、文字、bar 等。
7. `_drawVfx` → `_drawStrikes` → `_drawSparks`；debug footprints；`_drawDropship`。
8. restore；screen-space：`_drawBiomeAtmosphere` → `_drawEdgeMarkers` → `_drawCrosshair` → `_drawHurtFlash` → `_drawSporeFog` → `_renderMinimap`。

**已在近期完成的基礎優化**

- iso mode **跳過** legacy 3600×2400 `renderer.map` build；把 floor + terrain overlay 合成單一 6000×3000 `isoMap`，每 frame 只 blit 可見子矩形，map 不透明使用 `imageSmoothingEnabled=false`。
- minimap 基底預縮成 240×120 `isoMini`，不再每 frame 重縮整張地圖。
- iso DPR cap 1.5；可選設定 `high / balanced / performance` 控制 DPR cap、陰影層數與 spark stride。
- 舊 topdown 模式仍可用 `?topdown=1`。

**仍存在的規模化瓶頸**

- **無 viewport/視錐 culling**：`_drawWorld` 把所有 items 加入 sort 後逐个 draw，即使不在攝影機範圍；`_drawSparks`、`_drawVfx`、部分 screen overlays 也全量處理。
- **逐項建立臨時物件**：每 frame 建 items objects、sort comparator、closures；`_drawCharacter` 多次 `setTransform`/`save`/`restore` unlock 每隻角色 3–5 個 context save；大密度下 Canvas state 成本可觀。
- **正常貼圖與動態照明尚未存在**：目前只有 albedo/atlas 與固定 `_shadow`；沒有 normal map、light list、受光 pass。這是新增視覺效果的主要缺口。
- **粒子系統**：`g.sparks`、`g.vfx`、`g.decals` 逐項 draw；目前 quality preset 只有 spark stride。大型 VFX（game_pack 分層）若直接逐層畫，需先有 culling、預算與低階 fallback。
- **地形 overlay**：目前是 projected vector（道路/渠道/橋樑/高地 slabs），沒有高細節法線或真正 bitmap transition tiles；與要新增的材質 lighting 需要整合，而不是蓋在錯誤層。

**本 session 量測基準（Chrome headless、1440×900、Fallow Crown、13 enemies）**

- renderer 平均 render CPU：早期 24.5 ms → 優化後約 **10.98 ms**；headless rAF 約 **60.9 fps**。
- 這個數字是在 13 enemies、無大量 projectiles/VFX 下的基準；後續擴到 68–128+ enemies 時必須重新量測，不能直接外推。

### 1.3 實體管理與模擬瓶頸

`Game` entity arrays（`src/sim.js` 建構子附近）：`enemies`, `projectiles`, `acidShots`, `grenades`, `strikes`, `decals`, `corpses`, `sparks`, `vfx`, `supplyPods`, `turrets`, `pickups`；玩家、enemies、POI 等不是 pool，而是普通物件。

- **Enemy cap**：`ENEMY_CAP = 68`（`src/config.js:428`）。`spawnEnemy` 與 `_spawnAmbientWave` 都直接檢查此上限；`_spawnDefenders` 也以 `ENEMY_CAP - enemies.length` 限制。
- **Ambient waves**：`_spawnAmbientWave`（`src/sim.js:1480` 附近）依 `world.wavePlan` 動態選 count、flanker/support/heavy；每布局 `WAVE_PLANS` 定義在 `src/worldgen.js:225` 附近，countBase 2–3、countMax 8–10、intervalBase 5.3–6.4。想增大遭遇規模需同時改 cap、wave director、spawn budget 與測試。
- **Enemy AI** `_updateEnemies`（`src/sim.js:1234`）：每個 enemy 更新 burn/status/timers/charge/burrow/attack 等；`_enemyMoveToward`（`src/sim.js:1102`）內有：
  - 對 **all rocks**、**all structures**、**all spires** 的 obstacle scan；
  - **對 all enemies 的 separation loop**（`src/sim.js:1156`）→ 典型 O(E²) steering；
  - `_tryMove` 失敗時多次 `_blocked` 呼叫，每個都再掃 rocks/structures/spires/terrain。
- **Projectile collision** `_updateProjectiles`（`src/sim.js:670`）：每個 projectile 依序掃 rocks → structures → POIs → spires → **all enemies**，沒有 spatial index；高彈幕武器/大量 units 時會變成 P×E 掃描。
- **`_blocked` / `_tryMove`**（`src/sim.js:244`, `302`）：靜態障礙全 linear scan；每個 spawning search `_openPointNear` 又多次 `_blocked`。
- **死亡清理**：`_updateEnemies` 結尾 `.some(...)` + `.filter(...)` 每 tick 掃描全部 enemies；projectiles 使用 `keep=[]` 後換 array；corpses 逐 tick `filter`。大量 active entity 下會造成 GC allocation churn。
- **數量上限來自多處**：`ENEMY_CAP`、spawn plans、defender spawn、`waveTimer`；新增 density presets 要由單一 data-driven `balance.maxActive` 控制避免 race/不一致。

**本 session Node microbenchmark（單執行緒 V8、逐步 `g.step(1/60)`、68 上限內）**

| active enemies | ms/step（600 ticks 平均） |
| ---: | ---: |
| 12 | 0.073 ms |
| 24 | 0.123 ms |
| 40 | 0.180 ms |
| 68 | 0.323 ms |

結論：**目前 idle/no-heavy-projectile 時 renderer 仍遠大於 simulation**；但 simulation 呈現超線性成長（12→68 約 5.67× units，step 約 4.4×），加上 projectile×enemy scan 與 separation O(E²)，所以擴增 cap 前必須先換 spatial hash、pooling，否則 128+ active 或大量 VFX 時 CPU 可能突然反轉成為瓶頸。

### 1.4 資料驅動與編輯流程現況

- **世界 geometry/waves 主要寫死在 JS**：`src/worldgen.js` 的 theme builders 以 code push terrain/structures/anchors；`WAVE_PLANS` 直接是 JS object 常數；`generateWorld({seed, worldId, missionId, difficultyId...})` 由 code 分支/佈局 table 決定。
- **武器/敵人/任務資料**：`WEAPON_DEFS`（8 把：rifle、ripper、grinder、longspur、pyre、splitfang、riptide、warden）、`ENEMY_DEFS`（5 種：skitter、spitter、brute、shrieker、burrower）、`MISSIONS`、DIFFICULTIES/MODIFIERS/PERKS/ARMORS 等都在 `src/config.js`。
- **沒有 schema / validator / editor UI / hot reload**：`server.mjs` 是靜態伺服；沒有 `/api/editor`、沒有 JSON Schema、沒有 `data/` content bundle 或 `tools/validate-content.mjs`；現有 node scripts 是資產生成/audit 工具，不是關卡編輯器。
- 現存 asset manifests 可作為 provenance 參考，但與世界規則資料分離；編輯器需要同時支援 terrain、dynamic objects、enemy waves、triggers、objectives 與 reward cadence 的結構化資料。

### 1.5 PixelLab API 預算與相關端點重點

完整 API 研究見 `docs/PIXELLAB_API_V2_STUDY.md`（155 paths/181 operations）。與本升級最相關的已查規格：

| 目的 | Endpoint / 參數 | 成本／限制（規格快照） |
| --- | --- | --- |
| 法線貼圖 | `POST /normal-map`，`convention:"opengl"`，`mode:"lite"` 預設推薦、`mode:"pro"`、`kind:"character|object|topdown|side|iso|ui"`、`frames`（strip up to32）、可調 `strength`, `outline_rounding`, `part_shapes`, `surface_detail`, `detail_softness` | lite **0.1 gen/call**（幾乎總是一樣好）；pro **0.5 gen/call**；frames 第一批規劃後延用到其餘 frames |
| 新分層 VFX | `POST /vfx`，`artist:"lite|pro|ultra"`，`game_pack:true`，`effect_id`+`conversation` 可改 | 新效果無 sprite/≤128px：lite **1**、pro6（有 sprite8）、ultra35；change：lite1/pro4/ultra25；sprite 256/512 更高；`game_pack` 不應假設免費，提交時看 `quoted_generations` |
| 動態物件建立 | `POST /create-1-direction-object` 或 `/create-8-direction-object` | **10–25 gen / call**（視大小，物件生成走 Pro Tools）；`view:"top-down"|"sidescroller"`、`style_images`、`target_palette` |
| 物件動畫 | `POST /objects/{object_id}/animations`，`mode:"v3"` 預設、`"pixminimax"` 品質佳、`pro` 過時且昂貴 | pro 10–25 gen/direction；v3 較便宜且通常品質高於 pro；pixminimax 通常最好；可 `directions`（8-dir）、`frame_count`、`end_frame`、`keep_first_frame:false` 精準控制 |
| 物件狀態 | `POST /objects/{object_id}/states`，`edit_description` 必須 | 逐次生成，`state_name`；狀態 group 與原物件關聯（實際 quote 需呼叫前確認） |
| 新 8-dir 敵人 | `POST /create-character-v3` → `POST /characters/animations`（模式 skeleton-v3/v3/pixminimax） | `create-character-v3` cost `ceil(w*h*8/65536)`（from scratch 另加 Pixen + rotation）；`characters/animations` v3 依 frames、skeleton-v3 2–5 gen/dir。須先確認參考圖、方向、狀態清單 |

**目前餘額 5.654 generations 的意義**

- 不能負擔 even 一個 `create-1-direction-object`（10–25 gen）＋動畫＋states；也不能全面生成新敵人動畫。
- 可以先做**低成本 pilot**：例如 4 個 lite VFX（約4 gen）＋少量 lite normal maps（0.1 每次：地板4主題0.4、player idle8方向0.8 → 約1.2）＝約5.2 gen，剩約0.45 gen。
- 但依要求「先盤點與規劃」，本輪**不執行**這些 API 呼叫；待下一輪先建好 normal map/VFX 載入與 fallback 再花費，且高價 object/character batch 必須先向使用者確認加值或調降範圍。

---

## 2. 分階段實作計畫

### Phase 0（本輪，已完成）— 基準、風險與 API 計畫

- 建立本文件與 `PIXELLAB_API_V2_STUDY.md`。
- 確認 git 基準、測試、資產 audit、balance、操作限制。
- 不在本輪改 runtime 或消耗 API；避免在 pipeline 未準備好時把有限額度花在無法整合的素材。

**驗收：** 文件存在、目標/限制/成本/階段明確、無 runtime diff。

### Phase 1 — 資料驅動內容層 + Schema + Validator（可先不依賴新 API）

**目標：** 把可編輯世界資料與 hardcoded logic 解耦，先讓現有四張圖以 JSON 等價表達，行為不變。

- 新增 `data/`：
  - `data/schema/content.schema.json`（或依 world/weapons/enemies/missions/waves/objects 分檔）
  - `data/worlds/*.json`：terrain rectangles、structures、anchors、cliffs/gates、rocks/props placements、hazards、POIs、spawner plan、reward cadence。
  - `data/weapons.json`、`data/enemies.json`、`data/missions.json`、`data/dynamic-objects.json`（先描述 metadata；素材尚未生成者可 disabled）。
- `src/content-loader.js`：由 JSON 建 runtime content；`worldgen.js` 改讀 data-driven theme templates，保留 deterministic seed/validation。
- `tools/validate-content.mjs` + `npm run validate:content`：schema、id 唯一、座標邊界、碰撞/landmark overlapping、wave budget、trigger 參照、mission objective reference；輸出清楚 path errors，invalid fail non-zero。
- 以 golden snapshot 測試：四張既有地圖 terrain/structure/anchor/wavePlan/seed 生成結果與舊 JS 版本相同（或只差受控新增欄位）。
- 遷移 `WEAPON_DEFS`/`ENEMY_DEFS`/`MISSIONS` 時先用 adapter 維持既有 import 相容，避免一次性改 100 個引用。

**驗收：** 現有 unit/E2E 全部通過；`npm run validate:content` 成功；修改 JSON 的土地/wave 數值可反映到生成世界；invalid JSON 被阻擋。

### Phase 2 — 高密度戰鬥核心效能

**目標：** 為 cap 提升與大量特效先打底，不先靠素材堆疊。

1. **Spatial Hash**（`src/spatial-hash.js`）
   - 靜態 obstacles（rocks/structures/terrain/spire/POI）依 cell 建 index一次；動態 enemies/projectiles 每 tick rebuids index 或 dirty patch。
   - `_blocked`、`_tryMove`、`_enemyMoveToward`、`_updateProjectiles`、`_weaponSplash`、`_sparks` / area queries 改 query near cells，不再 full scan。
2. **物件池 / 零配置 hot loop**
   - projectiles、sparks、vfx、decals、corpses、grenades、acidShots 用 reusable pool；swap-remove dead entries；避免每 tick `.filter`/`.some`/`new arrays`。
   - enemy removal batch/remove swap；turret/pickup 同理。
3. **Near/Far LOD**
   - player 半徑外的 enemy steering/timer 更新降低頻率（例如 far 10–15 Hz、mid30 Hz、near60 Hz）；攻擊判定與 damage 必須保持確定性/公平；用固定 accumulator + seeded schedule，避免結果因 frame rate不同。
   - 可設定 `encounter.maxActive` 與 `simulation.farLOD`（由 Phase1 config）。
4. **Wave Director 2.0**
   - data-driven `waveBudget`（threat points）、elastic count、simultaneous elite limits、spawn location lanes、extraction pressure curve；單一 `ENEMY_CAP` 設定化（由 68 → 96/128 分段）。
   - 敵人 cap 提高時先量測；可先目標 default 96、performance preset 128、極限 stress test160；是否提高視量測結果決定。
5. **Renderer scalability**
   - items view-rect culling（依 sprite bounds + 視口 margin），跳過 offscreen enemies/projectiles/particles；只對 visible 部分做 isoDepth sort。
   - tile/map 已優化；下一步可考慮 object pools for per-item item descriptors、batching static decal layer、減少重複 `setTransform`/grad storage。
   - 新增 `stats`/`renderMs`/`frameMs` debug HUD（dev only）與 perf E2E；quality preset tie-in。
6. **視覺可讀性**
   - 高密度時：敵人類型 silhouette/color/elite outline priority marker；限制同時爆炸 particle 上限與 spawn priority pool；screen edge markers 保留；critical effects 不被降級。

**基準/驗收：**

- 現有 54 unit + 全部 browser suite 通過。
- 新增 headless benchmark 腳本：12/40/68/96/128 enemies、固定 density、大量 projectiles；記錄 sim ms/tick、render ms、rAF FPS；例如目標（待實測 calibrate）simulation[≤]3 ms、default high 96 enemies 平均 ≥45fps、performance 128≥45fps；不能有明顯 gameplay determinism 回歸。
- no leak across extended soak；enemy cap tests、spawn budget tests、LOD determinism tests、空間 hash correctness vs brute force unit tests。

### Phase 3 — 視覺升級：法線光照、分層 VFX、動態場景

**3A. Renderer 光照基礎（先程式、後 API）**

- `src/lighting.js` / `normal-map-assets`：
  - 保留 Canvas2D fallback；優先用 WebGL2 做 albedo+normal 的 per-sprite lighting pass（或先做 Canvas2D directional light overlay prototype），讀 PixelLab normal atlas，支援 `convention:"opengl"`、`kind` 對應。
  - 光源：玩家/武器 muzzle flash、explosion/laser、hazard 橙/青 glow、少量動態 point lights；normal map 需與 albedo 同 frame/dim/direction 對齊；預先產生/lazy upload GL texture；Frame budget cap。
- Asset plan（由 Phase2 後逐步 API）：
  - `POST /normal-map` 全部 `convention:"opengl"`；地板 `kind:"iso"`（或 `topdown` 依 schema 語義）；角色 `kind:"character"`；物件/道具 `kind:"object"`；UI `kind:"ui"`。
  - 先用 **lite**（0.1 gen/call，規格說通常幾乎一樣好）；只有 hero sprites/需要高品質 bumps 才 pro0.5。
  - `frames` 可一次傳最多32 frame strip；先合併同狀態方向/動畫 strips，逐批不超過限制。
  - 先 pilot 名單：4 theme floor tiles（每 theme 4 frames 一張 strip，`iso`，lite0.4 gen）、player idle8 directions（8 calls lite0.8）、之後視餘額 enemy/objects。
  - 所有 normal maps 與 albedo 一起用 hash/manifest；缺 normal map時 fallback 完全不亮，不可讓角色消失。
- 動態 light 視覺特效：muzzle、orbital、explosion、burn、cryo 的局部 light pools，限制 active lights count，performance preset 關閉部分。

**3B. 分層 VFX game_pack**

- 新 VFX 名單（5 類需求）：`arc-slash`（斬擊）、`shrapnel-spark`（火花）、`smoke-puff`（煙霧）、`pickup-chime`（拾取）、`ember-burst`（爆炸）。
- 先用 `artist:"lite"`、`game_pack:true`；每次 new effect約1 gen；若需更強質感才 pro/ultra。`artist:"lite"` 足以為多數效果。
- 輪詢 `GET /background-jobs/{job_id}` 至 completed；下載 spritesheet + manifest；將分層（front/back/glow/mask）映射進 renderer 的 light/additive pass；保持舊四套 iso VFX 為 fallback。
- 注意 game_pack 可能返回多張 spritesheet/多檔案；自訂 loader 要驗證 frame metadata、anchor、durations。

**3C. 動態場景物件（PixelLab 持久 objects）**

- 設計資料（Phase1 data）；建議三種：
  1. **Burning Supply Brazier**：搖曳／燃燒 idle + damaged + destroyed state；互動回血/照亮 light。
  2. **Spore Vent**：呼吸/噴發 v3 animation；可破壞後變 hazard cloud。
  3. **Gravity Pylon**：hum/運行 loop；受損/摧毀 states；範圍 buff/enemy debuff。
- API batch（**需餘額 gate**）：
  - 每個物件 `POST /create-1-direction-object`（top-down/isometric compatible prompt；因 renderer 目前 iso view 無 isometric enum，view 用 top-down + prompt 指定 2:1 iso，或選 8-direction版若需要轉向）。*已知 cost 10–25 gen each，光3個即30–75 gen。*
  - `POST /objects/{object_id}/animations` mode `v3`（quality/cost平衡）或 `pixminimax`（hero object）；用 `keep_first_frame:false` 精準 frames；poll job。
  - `POST /objects/{object_id}/states` 建立 damaged/destroyed；輪詢後下載。
  - `POST /objects/import` 可用現有 art 免費先做 state logic prototype，不消耗 generation。
- 在素材/預算未到位前，可用既有 iso objects 做程式端的 destructible state machine + events + drops + lights；美術 slot id 先保留。

### Phase 4 — 新武器、新敵人、新任務（內容擴充）

**4A. 新武器（資料驅動，程式/數值先行；VFX API 後補）**

| 新武器（暫名） | 定位 | 射程/彈道 | 冷卻/容錯 | 擊退/效果 | 專屬 VFX |
| --- | --- | --- | --- | --- | --- |
| **KV-9 Railspike** | 精準長程穿甲 | 1100–1300 hitscan/rail；穿3–5 targets，衰減 | 1.15s冷卻，低射速 | 高單體 knockback；弱清群 | 直線 rail lightning + 命中火花 |
| **Z-4 Arc Loom** | 中短程電弧群控 | 520–620，最多4–5 chain targets | 0.38s，短連發，低單體傷 | 微 stun、chain resistance | 藍白 arc chain + 電火花
| **Rimecaster C-6** | 減速/控場 | 540–640 錐形/3發 frost shards | 0.72s，低傷 | slow/freeze meter，破冰 bonus | 冰霜噴流、結晶 hits
| **M-0 Anchor** | 重力聚怪/爆發 | 投擲/延遲重力井 radius140 | 2.4s長冷卻，2 charges? | pull + implosion knockback | 紫黑洞、壓縮環、終爆

（所有數值以 `data/weapons.json` 為來源；與現有 rifle/ripper/grinder/longspur/pyre/splitfang/riptide/warden 角色錯開；實作需新 projectile types / weapon hooks / tests。）

**4B. 新敵人（需 PixelLab 建立，餘額 gate）**

- **Brood Herald（先驅/支援）**：中遠距 spore mortar + nearby brood attack speed aura；priority target；8 方向（south reference）。
  - 建立流程：`POST /create-image-pixen` reference/概念圖 → `POST /create-character-v3`（8 dirs；若有已畫方向傳 `direction_images`）→ 輪詢 character / `GET /background-jobs` → `POST /characters/animations`（`v3` 或 skeleton-v3；最優先 move、attack 至少兩個 state；idle 由 v3仍可）→ download/export spritesheet/ZIP。
- **Rift Stalker（裂隙潛行者）**：fragile high mobility blink flanker；相位/閃現 attack；8 dirs move/attack。
  - 同 pipeline；先以4方向 version 若預算有限（`n_directions:4`）再視效果升級8。
- AI behaviors 由 `data/enemies.json` + behavior module 實作；不把 logic 寫進 asset metadata。
- 預算：每個 create-character-v3 + animations 視尺寸/frames 報價；目前5.654不足，需加值或先做 one low-res prototype（不可在未核准下偏離計畫）。

**4C. 新任務與獎勵節奏**

- 新增 mission templates（JSON）：
  1. **Gravity Lock / Signal Siege**：據點控制 2 個 uplink ring；每階段湧入 wave 增加，完成後解鎖 extraction；reward依 hold duration。
  2. **Payload Breach**：LZ 產生 payload beacon，護送/推進到核心；沿路 shield pylons 需拆除；reward 由支線 object 破壞加成。
- 獎勵節奏：wave 里程碑增加 samples/requisition 小掉落；elite kill 保證1個 rare sample；完成 optional dynamic object bonus；避免純 HP sponge，改由 wave budget/elite 組合。
- 新 modifiers/conditions 可由 data 定義；需要 Mission Director hooks。

### Phase 5 — 整合驗證、發佈、回滾

- 全部 unit + validation + content schema tests。
- Browser E2E：預設 iso 四張地圖、新武器實戰、新敵人8-dir載入/動畫、動態物件 states/trigger、normal map載入、VFX game_pack、編輯器存檔/validate/hot reload。
- Perf tests：12/40/68/96/128 enemies、projectiles、VFX；memory soak；no browser exceptions。
- Build Ember rev increments、Windows bundle；commit/push after each coherent phase；保留 fallback `?topdown=1`、舊資產/manifest。

---

## 3. 預估 API 呼叫規劃與預算閘門

| 優先 | 呼叫 | 內容 | 預估 generation | 何時可做 |
| --- | --- | --- | ---: | --- |
| P0 | `POST /normal-map` lite | 4 個 iso theme floor strips（frames4 each, convention opengl, kind iso） | 4×0.1=**0.4** | Phase3A renderer 已能載入 normal map 後 |
| P0 | `POST /normal-map` lite | player idle 8 direction strips（8 calls, kind character） | 8×0.1=**0.8** | 同上 |
| P0 | `POST /vfx` artist lite, game_pack:true | `arc-slash`, `shrapnel-spark`, `smoke-puff`, `pickup-chime`（new effect no sprite） | 4×1=**4.0** | Phase3B loader/frame fallback 已備 |
| P0小計 | | | **約5.2** | 餘額5.654可負擔 pilot；完成後約剩0.45 |
| P1 | `/normal-map` lite remaining | enemy idle/move strips、objects clips、structures/props/UI | 需逐項估，約12–30 calls =1.2–3.0 lite | 需先加值（pilot後餘額不足） |
| P1 | `/vfx` lite/pro | explosion、additional slash等 game_pack | lite1 each；pro6–8 each（有 sprite更貴） | 需核准加值 |
| P2 | `create-1-direction-object` + animations + states | 3 dynamic objects（brazier/spore vent/gravity pylon） | 建立 10–25 each（30–75）＋動畫/states另計；**估≥100 gens** | **目前不足，須加值** |
| P3 | `create-character-v3` + `characters/animations` | 2 new enemies 8-dir（Herald/Stalker），move+attack | character cost依尺寸/參考圖；animations v3/skeleton依frames/direction；**報價後才核准** | **目前不足**，需加值或先作 one low-res prototype經同意 |
| P4 | `/normal-map` pro | hero sprites/high-frequency objects選用 | 0.5/call | 只有在lite結果不足時 |
| P5 | VFX ultra/pro | 最終 hero orbital等 | 每效果6–55 gen | 最後階段、用戶明確核准 |

**流程要求（所有 async endpoints）**

1. 提交前記錄 request/prompt；呼叫 `/balance` 與（若適用）`/pro-flash/cost` 或留意 `quoted_generations`。
2. 取得 `background_job_id`/resource_id；以 `GET /background-jobs/{job_id}` 或對應 resource GET 輪詢（2–5s短job、5–10s長job）至 `completed`；若 failed 記錄 detail；取消僅在 queued 階段可避免 charge。
3. completed 後下載/匯入 raw images/manifest，驗證 dimensions/frame count/alpha/anchor/direction；保留 provenance/usage。
4. 不呼叫未經升級需求與預算閘門核可的 create-object/create-character batch。

---

## 4. 立即可做的低風險下一步（Round 2 建議）

1. **先做 Phase1 的骨架**：
   - 新增 `data/schema/`、`data/worlds/` migration tests；`tools/validate-content.mjs`；先只搬 `WAVE_PLANS` 與武器/敵人/任務 metadata 中不影響 runtime 的部分，再做 world geometry templates。
2. **同時做 Phase2 的 spatial hash + pool prototyp**，以 unit tests 對照 brute-force collision；先在 feature flag / dev flag 下啟用，量測高密度遊戲。
3. 建立 `docs/PERF_BASELINE.md`（或擴充本文件）記錄每次量測與 device/Chrome version。
4. 在 Phase3A 真正寫入 lighting loader + fallback + 測試後，才花費 P0 pilot（normal maps lite + 4 lite VFX game_pack），並於該次回報實際 balance/usage；在此之前不燒掉剩餘5.654 generations。

---

## 5. 風險與防護

| 風險 | 防護 |
| --- | --- |
| 高密度 cap 提高造成模擬/渲染爆炸 | 先 spatial hash/pooling/LOD/culling；分批提高 cap；stress benchmark；可 runtime 降回68/96 |
| AI 生成素材有背景/尺寸/方向不一致 | 每個 asset 跑 alpha/checkerboard/dimension/frame tests；normal map 逐 frame 對位；VFX game_pack manifest schema validate |
| 低預算被高價 create-object/character 用完 | 先 implement 程式與 fallback；報價/quoted generation；pilot限額；未核准不呼叫 |
| 資料遷移破壞世界生成/ seeded determinism | golden snapshot tests；舊 JS adapter fallback；schema 驗證；四張地圖 e2e |
| 編輯器寫入破壞資料 | atomic write、schema reject invalid、backups/versioned files、git diff、dry-run validate |
| 動態光照使 FPS 下降 | light budget、per-quality caps、只對可見 sprites 做 normal pass、Canvas2D fallback |
| 內容膨脹造成 UI/平衡失控 | 新武器/敵人/任務全部 data-driven、unit balance probe、Playwright/Chrome E2E |

---

## 6. 結論

目前遊戲已從 top-down 成功轉成穩定的 2:1 iso，並有基本效能/背景清理/設定/測試基礎。要達成此次全方位升級，正確順序是：

**資料化與驗證（Phase1）→ 高密度模擬/渲染 scalable（Phase2）→ 先完成 normal map/分層 VFX 載入與低成本 pilot（Phase3A/B）→ 有預算後才建立持久動態物件與新角色（Phase3C/4）→ 全量整合與發佈（Phase5）。**

目前 5.654 generations 只足以負擔小型 pilot；本輪依指示只提交盤點與計畫，**未呼叫生成 API、未改 runtime**。後續輪次應先以不耗 generation 的 Phase1/Phase2 開始，等 pipeline與餘額就緒再執行 PixelLab batch。

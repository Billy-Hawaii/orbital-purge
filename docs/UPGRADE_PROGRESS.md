# ORBITAL PURGE — 升級進度紀錄

## Round 5（2027-01-02）— Phase 3 起步：五套 lite game_pack VFX + 第一批 OpenGL 法線貼圖

本輪開始實際使用 PixelLab API 補齊高細節動態美術，所有提交均為 async jobs，已用 `GET /background-jobs/{job_id}` 輪詢到 `completed` 並下載。**共花 5.5 generations；本輪後餘額 `0.1540693370400277`、USD credits 10。**

### 5.1 五種 `/vfx` lite + `game_pack:true`（5 generations）

`tools/pixellab-upgrade-vfx.mjs` 逐一提交、poll、下載、保存 manifest：

| effect id | 效果 | artist | quote / usage | canvas | whole clip frames |
| --- | --- | --- | ---: | ---: | ---: |
| `arc-slash` | 青白等離子弧刃 slash | lite | 1 / 1 | 74×66 | 7 @16fps |
| `shrapnel-spark` | 象牙白/橙黃破片火花 | lite | 1 / 1 | 45×45 | 7 @12fps |
| `smoke-puff` | 橄欖灰毒煙 puff | lite | 1 / 1 | 60×111 | 16 @10fps |
| `pickup-chime` | 青/金拾取光點與上升環 | lite | 1 / 1 | 64×64 | 12 @14fps |
| `ember-burst` | 橙紅火球爆炸 | lite | 1 / 1 | 88×78 | 11 @14fps |

- Provenance：[assets/pixellab/upgrade/vfx-manifest.json](../assets/pixellab/upgrade/vfx-manifest.json)（包含 jobId、quotedGenerations、usage、result、files、sha256、balance）。
- 每個 game_pack ZIP 已由 `tools/extract-upgrade-vfx.py` 安全解壓到 `assets/pixellab/upgrade/vfx/<id>/layers/`：包含 `whole.png`、`behind.png` / `front.png`（smoke 只有 behind）、part sheets、`manifest.json`、README；原 ZIP/GIF/JSON 也保留。
- `tools/promote-upgrade-vfx.mjs` 產生 [src/upgrade-vfx-assets.js](../src/upgrade-vfx-assets.js)；`main.js` 載入所有實際 sheet，`renderer._drawUpgradeVfx` 依 manifest 的 frame/fps/anchor/offset 繪製。
- **實際 gameplay 接線**：
  - `R-5 SPLITFANG (ripper)` 開火 → `upgradeSlash`（arc-slash，朝玩家 angle）
  - 子彈命中敵人 → `upgradeSpark`（shrapnel-spark；限制 vfx 數量避免爆量）
  - brute/spitter 死亡 → `upgradeSmoke`（smoke-puff）
  - `samplePickup` → 優先 pickup-chime，缺資產才用原 ring fallback
  - `grenadeExplosion`、`spireExplosion` → 優先 ember-burst，缺資產才用原 `_drawBurst` fallback
- `tools/build-ember.mjs` 已上傳所有 layer PNG（**23 new files、asset URLs 530→553**）；Ember rev63 live 檢查五套 sheet `naturalWidth` 全部 >0。
- 遊戲內視覺證據：[captures/upgrade-vfx-ingame.png](../captures/upgrade-vfx-ingame.png)（同畫面展示 spark、slash、smoke、pickup、ember-burst；local headless 無 console error）。

### 5.2 `POST /normal-map` OpenGL lite（0.5 generations）

`tools/prepare-upgrade-normal-source.py` 以原生大小合併 strips（不 rescale），`tools/pixellab-upgrade-normals.mjs` 以 `convention:"opengl"`, `mode:"lite"` 提交並 poll：

| id | kind | frames | strip 尺寸 | 輸出 |
| --- | --- | ---: | ---: | --- |
| `floor-bleeding-seam` | iso | 4 | 128×32 | `normals/floor-bleeding-seam.png` |
| `floor-bellworks` | iso | 4 | 128×32 | `normals/floor-bellworks.png` |
| `floor-caldera-cistern` | iso | 4 | 128×32 | `normals/floor-caldera-cistern.png` |
| `floor-crown-rootworks` | iso | 4 | 128×32 | `normals/floor-crown-rootworks.png` |
| `player-idle` | character | 32（8 dirs×4 idle frames） | 2048×64 | `normals/player-idle.png` |

- 每個 job usage =0.1 generations，共0.5；look 參數/flags 記於 manifest。
- Provenance：[assets/pixellab/upgrade/normals/manifest.json](../assets/pixellab/upgrade/normals/manifest.json)（jobId、source、request、usage、output、look）。
- 輸出尺寸/alpha/RGB 已以 Pillow 檢查與來源一致；均為 OpenGL 約定（R 右、G 上、B 面向 viewer）。
- **尚未完成：** normal maps 雖已生成並落盤，但 renderer 的 normal-map dynamic lighting shader/pass 尚未接上；下一輪需建 lighting pass 後才會在遊戲內看到法線受光。

### 5.3 更新後的累計、驗證與限制

- 本輪花費：5 + 0.5 = **5.5 generations**；累計 **1174.06682 generations / 26 recorded passes**；剩餘 **0.1540693370400277**。
- `index.html`、`src/i18n-catalog.js`（en/zh-Hant/zh-Hans/de）、`README.md`、`docs/CREDITS.md`、`tests/e2e.mjs` 的 credits 數字已同步更新。
- Unit：**61 pass / 0 fail**（新增 upgrade VFX metadata/layers/hook 測試）。
- Local browser：`test:maps`、`test:e2e`、`test:armory-gameplay`、`test:tester` PASS。
- **Ember rev63 已發佈，live `e2e-maps` 4/4 PASS，且 live 五套 upgradeVfx image 全部載入成功。**
- Windows portable 已重建。
- 資金閘門：餘額只剩0.154，**不足以再做任何正常單價生成**（lite VFX 一次1、normal-map lite 0.1 僅能再1次）。後續新武器專屬 VFX、新 8-dir 敵人及 persistent objects 需使用者加值/明確核准後才能執行。

## Round 4（2027-01-02）— Phase 1 第一階段：JSON content、schema validator、本地編輯器與 hot reload

本輪未呼叫 PixelLab API、未消耗 generation。重點是把資料驅動工作流從規劃變成可操作的工具鏈。

### 已完成

1. **實際 runtime 資料外移：wave plans**
   - `data/waves.json` 現在是四張地圖 ambient wave profiles 的 source of truth。
   - `tools/build-content.mjs` 驗證 JSON → 產生 `src/content.generated.js` 的 `WAVE_PLANS`；`src/worldgen.js` 已移除 hardcoded `WAVE_PLANS` 並改 import generated module。
   - `Object.freeze` generated plans；`tests/content.test.mjs` 驗證 JSON = generated = `Game.world.wavePlan`。
2. **Schema / validator / build CLI**
   - 新增 `tools/content-lib.mjs`：zero-dependency validators：
     - waves：layout 必需欄位、enemy types、chance 0–1、count/interval 邊界、countBase≤countMax，等等。
     - level drafts：terrain zones 邊界、dynamic object id 唯一/狀態/半徑、waves overrides & sequence、trigger events/actions、objective types/counts、reward types/amounts。
   - `npm run content:validate`、`npm run content:build`。
   - 新增 `data/levels/example-drill.json`：editor sample draft，含 terrain、dynamicObjects、waves overrides+sequence、triggers、objectives、rewards；**欄位已 schema 驗證與可編輯儲存，但目前仍是 authoring draft，尚未被 Game 執行期消費（Phase 3/4 runtime activation 尚未完成）**。
3. **本地編輯器 Content Workbench**
   - `/editor.html`（`npm run editor` 啟動本地 server 後開啟；根目錄 `/editor` 亦導向）：
     - sidebar files：Enemy Waves、Level draft
     - 格式化 JSON、Validate、Reload disk、Save & hot reload、錯誤列表、unsaved warning、Ctrl/Cmd+S
     - 左側說明 waves 為 live runtime data；level draft 為結構化 authoring format（標示 runtime activation later）
   - `server.mjs` 新增本地 API：
     - `GET /api/content`, `GET /api/content/version`
     - `POST /api/content/validate`（不寫入）
     - `PUT /api/content/:id`：JSON parse → schema validate → atomic temp write + rename → compile generated waves → invalid/save rejected 422 → version increment
     - `POST /api/content/rebuild`
   - `src/content-hot-reload.js`：只在 localhost 每 900ms poll version；editor 儲存有效 JSON 後，已開啟的 local game tab 自動 reload 取得新 waves/generated module；production/Ember 不 poll。
4. **可重現驗證**
   - Unit：**60 pass / 0 fail**（新增 content.test.mjs；含 invalid data 拒絕）。
   - 新增 `npm run test:editor`：real Chrome 開啟 workbench → 驗證 files → PUT invalid waves 得422且 version 不變 → 合法修改 bleeding-seam countMax 11→12 → hot reload 後 Game.world.wavePlan.countMax=12 → 還原原 JSON → 再次 hot reload 回到11；無 console errors。
   - 截圖：[captures/content-workbench.png](../captures/content-workbench.png)
   - 本地測試後 wave JSON 已還原；`npm run content:validate` PASS。

### 驗證/發佈

- Local Chrome suites PASS：`test:maps`、`test:e2e`、`test:armory-gameplay`、`test:tester`、`test:editor`。
- **Ember rev62 已發佈，live bare-URL `e2e-maps` 4/4 PASS。**
- Windows portable 已重建。
- PixelLab 餘額未變：**5.65406933704 generations**。

### 尚未完成

- 將 terrain zones、dynamic object placements、trigger/objective/reward runtime 真正套用到 Game（目前 example draft 只完成 schema/編輯/儲存；waves 已 runtime 化）。
- 更視覺化的地圖／物件編輯控制（目前 workbench 是 JSON editor + validation，不是 drag-and-drop map canvas）。
- 其餘武器/敵人/任務 metadata 尚未外移到 JSON；目前只外移 WAVE_PLANS，新增 example draft。
- Phase3 normals/lighting/VFX game_pack、persistent PixelLab dynamic objects；Phase4 new weapons/enemies/missions。

## Round 3（2027-01-02）— Phase 2 第二階段：靜態 broad-phase、projectile 重用、viewport culling

本輪仍未呼叫 PixelLab API、未消耗 generation；聚焦 simulation 與 renderer 的 high-density scalability。

### 已完成

1. **Rock 靜態 spatial hash**
   - `Game._rebuildRockGrid()` 在 constructor 建一次 `SpatialHash(128)`，記錄 `_rockMaxRadius`。
   - `_blocked`、`_enemyMoveToward` 的 rock avoidance、`_updateProjectiles` 的 rock collision 由掃 all rocks 改為 grid query。
   - 每個查詢先將查詢半徑擴張 `maxRockRadius`，保持碰撞判定與線性掃描完全一致；新增 300 次 random point/radius brute-force parity unit test。
2. **Projectile double buffering**
   - `_updateProjectiles` 改用兩個 reusable arrays（`this.projectiles` / `this._projectileNext`）交替寫入與交換，不再每 tick 建 `keep=[]`。
   - 新增 buffer alternating unit test；死亡/命中/穿甲/濺射行為保持不變。
3. **Renderer viewport culling**
   - `Renderer._inViewport(wx,wy,margin)` 使用 `worldToScreen` 螢幕座標與 viewport 邊界比較。
   - Decor、rocks、mapProps、corpses、spires、supply pods、turrets、pickups、POIs、alive enemies 先做 culling 才加入 isoDepth sort；player/lz 永遠保留，iso structures 仍全部保留（僅少量 landmark，避免大型結構邊界誤切）。
   - `renderer.lastWorldStats = { drawn, culled }` 供 benchmark/E2E 檢視。
4. **回歸測試**
   - Unit：**57 pass / 0 fail**（+ rock grid parity、projectile double buffer）。
   - Local Chrome suites 全部 PASS：`test:maps`（iso 四關卡）、`test:e2e`（legacy smoke）、`test:armory-gameplay`、`test:tester`。
   - Balance probe 5 seeds 與 Round2 完全相同：**3 victories / 2 defeats**；擊殺、victory 時間與 HP 結果一致（碰撞 parity 保持）。

### 更新後實測

- Node `bench:density`（seed12345，default mission，600 ticks/sample）：

| active enemies | Round2 後 | Round3 後 |
| ---: | ---: | ---: |
| 12 | 0.069–0.076 ms/step | **0.059 ms/step** |
| 40 | 0.165–0.173 ms/step | **0.143 ms/step** |
| 68 | 0.291–0.304 ms/step | **0.252 ms/step** |
| 96 | 0.433 ms/step | **0.350 ms/step** |

- Local headless Chrome 96 active enemies（1440×900、default iso Fallow Crown、high、DPR1）：
  - `avgRenderMs = 13.51 ms`（Round2 13.63）、約 **59.8 fps**（Round2 59.1）
  - frame culling：`drawn=144, culled=48`（同一畫面含 decor/rocks/props/enemies 等世界 items）
  - 截圖更新為 [captures/upgrade-density-96.png](../captures/upgrade-density-96.png)
  - **已發佈 Ember rev61；live bare-URL `e2e-maps` 4/4 PASS。**

### 尚未完成

- 仍待辦：static structures/terrain/spire broad-phase（目前 structures 僅少量，已保留全部繪製）；遠距 enemy LOD；部分批次繪製或 WebGL2 sprite batching；projectile 物件本身池化（double buffer 已消除 array churn，但 object 仍 new）。
- Phase1 資料驅動 editor/json/schema/hot reload 尚未開始；Phase3 normals/VFX/dynamic objects、Phase4 new weapons/enemies/missions 尚未開始。
- PixelLab 餘額未變：5.65406933704 generations。

## Round 2（2027-01-02）— Phase 2 第一階段：高密度戰鬥核心

本輪**未呼叫任何 PixelLab 生成 API、未消耗 generation**；只修改 runtime sim、資料/測試與文件。主計畫見 [UPGRADE_AUDIT_PLAN.md](UPGRADE_AUDIT_PLAN.md)。

### 已完成

1. **空間分區 broad-phase**
   - 新增 [`src/spatial-hash.js`](../src/spatial-hash.js)：均勻網格 `SpatialHash`，每 enemy 只插入中心 bucket；查詢擴張到 caller 已知最大半徑，避免重複桶與每查詢 Set allocation。
   - `Game` 每 tick step 開始重建 alive-enemy grid（`_rebuildEnemyGrid`，cell 128）。
   - `_updateProjectiles` 的 enemy hit 搜尋由掃全部 enemies 改為只查 projectile 附近 candidates（半徑 `b.radius + this._enemyMaxRadius`）。
   - `_enemyMoveToward` 的 separation 由 O(E²) 對全部 enemies 改為只查 grid 附近鄰居（`e.radius + maxEnemyRadius + 2`）。
2. **降低配置 churn / 重用物件**
   - `_sparks` 改由 `_sparkPool` 重用 expired spark object；`_updateVfx` 以 in-place swap/compaction 取代 `.some` + `.filter`，並把死的 sparks 放回 pool。
   - `_updateEnemies` 結尾由 `.some` + `.filter` 改為 in-place 保留 alive 陣列。
3. **遭遇戰規模**
   - `ENEMY_CAP`: **68 → 96**。
   - 四張地圖 ambient wave `countMax`: bleeding-seam 9→11、bellworks 8→10、caldera-cistern 8→10、crown-rootworks 10→12；`countBase`、interval 與 heavy/flanker 機率不變，以避免早期雪崩。
4. **測試與重現工具**
   - `tests/sim.test.mjs` 新增 SpatialHash broad-phase 正確性、96 cap/density、spark pool reuse 測試；unit suite **56/56 pass**。
   - 新增 `tests/bench-density.mjs`（`npm run bench:density`）。

### 驗證紀錄

- Unit：`npm test` → **56 pass, 0 fail**。
- Browser suites（local Chrome，修改後）：
  - `npm run test:e2e` → PASS（legacy topdown interactive smoke）
  - `npm run test:maps` → PASS（預設 iso 四張圖；產生的 map PNG 已還原為基準，避免無關 binary diff）
  - `npm run test:armory-gameplay` → PASS（default-iso real-mouse 四武器/二護甲）
  - `npm run test:tester` → PASS（Tester Mode/Super Player sandbox）
- Balance probe（`tests/balance-probe.mjs`，5 seeds）：
  - 基準 HEAD 507a33b：3 victories / 2 defeats。
  - 最終 density tuning：**3 victories / 2 defeats**（同基準結果；victories 擊殺量增加，例如 seed 11 由332→463）。
  - 初次過度提高 countBase 的版本曾變 2/5 victory，已回退 countBase；保留 cap96 與温和 countMax +2。

**Node simulation microbenchmark**（seed12345、default mission、600 ticks/sample）：

| active enemies | before（cap68 基準） | after（spatial hash + pooling） |
| ---: | ---: | ---: |
| 12 | 0.073 ms/step | 0.069–0.076 ms/step |
| 40 | 0.180 ms/step | 0.165–0.173 ms/step |
| 68 | 0.323 ms/step | 0.291–0.304 ms/step |
| 96 | 不可達（cap68） | **0.433 ms/step** |

結論：68 時 simulation 約 7–10% 改善；新 cap96 約 0.43 ms/step。絕對值會依機器與 Chrome 而變，主要 gain 是移除 projectile×all-enemies 與 separation×all-enemies 的全域掃描，未來 cap 再提高不致立即退化。

**Local headless Chrome density check**（1440×900、default iso Fallow Crown、quality high、DPR1）：

- 人工 spawn 至 **96 active enemies**、玩家無敵/高血量、2000ms rAF 觀測：`avgRenderMs=13.63 ms`、約 **59.1 fps**。
- 對照先前 13 enemies 基準 `10.98 ms`：增加 83 enemies 約增加2.65ms/frame；畫面仍可辨識（截圖：[captures/upgrade-density-96.png](../captures/upgrade-density-96.png)）。
- 注意：這是無大量 projectile/VFX 的密度基準，不是最終 stress test；完整高密度戰鬥仍需 Phase2 後續工作。
- **Ember 已發佈 rev60，live bare-URL `e2e-maps` 4/4 PASS。** Desktop portable 重建見本輪 commit/build 紀錄。

### 尚未完成（Phase2 後續）

- 靜態 rocks/structures/terrain/spires 的空間網格（`_blocked`、`_tryMove`、enemy avoidance 仍對全 rocks/structures 線性掃描）。
- `projectiles` 的池化與 in-place 更新（目前仍用 `keep=[]`/filter）；vfx/corpses/decal pool。
- 遠距 enemy LOD（視錐外/遠距更新降頻），renderer viewport culling、部分 batching。
- Wave Director 2.0 data-driven budget/elastic counts/extraction pressure；目前只有 cap與 countMax 的增量調整。
- Phase1 JSON content/schema/validator/editor/hot reload（尚未開始）。
- Phase3 normal-map lighting、VFX game_pack、dynamic objects、Phase4 new weapons/enemies/missions（尚未開始）。

### 下一步（Round 3 建議）

1. 完成 static obstacle spatial hash，將 `_blocked`/`_tryMove`/avoidance 改 near queries；加 brute-force parity tests。
2. 把 projectile 陣列改 in-place compaction + pool；量測短時間大量 projectiles 的 stress test。
3. 加 renderer viewport culling（對 offscreen items/particles skip sort/draw），重新量測96/128 density。
4. 開始 Phase1：把 `WAVE_PLANS`、weapon/enemy/mission metadata 抽成 JSON + schema/validator，再逐步搬 world templates；不動任何 PixelLab 餘額。

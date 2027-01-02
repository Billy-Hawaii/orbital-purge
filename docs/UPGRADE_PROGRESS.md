# ORBITAL PURGE — 升級進度紀錄

## Round 17（2027-01-02）— Field Drafts：JSON 關卡進入一般玩家的 Operation Board

本輪沒有呼叫 PixelLab API、沒有消耗 generation；把三個 authored drafts 從 Tester Sandbox 提升為正常 profile 也能遊玩的 **Field Drafts**，不再需要 Tester Mode。

### 已完成

- Operation Board deployment header 新增 **Field Drafts** 按鈕（一般 profile 可見，無條件隱藏）；Tester Sandbox 仍保留測試用超玩家模式。
- 新 `#drafts-screen` modal：
  - 顯示目前 `LEVEL_DRAFTS` 三份卡片：Convoy Run / Arena Drill / Signal Siege。
  - 每張卡顯示 layout、terrain/zones/objects/objectives 數量與 objectives 序列（如 `escort → reach`、`hold → survive → reach`）。
  - Back to Board 關閉並回 deployment。
- 點擊 draft card：
  - 設定 `state.deployment.draftId = id`。
  - 以 **sandbox runtime 路徑但 testerMode=false** 啟動：使用目前 profile loadout／difficulty／modifiers，normal HP、ammo、damage、cooldown；不套用 god mode／無限彈藥。
  - `state.campaignRun=null`，不修改 campaign completion；Tester Mode 有無都不影響 Field Drafts 可玩。
  - Draft triggers/rewards/gating 正常運作，victory 後 draft reward 入帳（reward banking 沿用 Round9）。
- UI 文案：
  - Mission announcement：`FIELD DRAFT` + draft title + objectives sequence + world/conditions。
  - end report eyebrow／battle log 使用 draft title（不再顯示 PURGE PROTOCOL）。
  - Tester Sandbox draft preview仍保留；正常 Field Drafts 是另一個入口。
- 新 `tests/e2e-field-drafts.mjs`（real Chrome）：
  - fresh profile 確認 testerMode=false。
  - 從 title → Begin Drop → Operation Board，Field Drafts button visible。
  - 開啟 drafts list 驗證3張 cards（Convoy Run/Arena Drill/Signal Siege）。
  - 點擊 Convoy Run → 啟動成功且 `g.draftId='convoy-run'`、`g.testerMode=false`、`profile.testerMode=false`、HP=maxHp、ammo24、campaignRun=null。
  - 驗證 draft zone escort、objectives escort+reach、HUD `ESCORT VANGUARD BEACON`、kicker `Convoy Run`、draft loaded alert。
  - 呼叫 `g.damagePlayer(9,...)` → HP 實際下降，證明不是 god mode；無 console errors。
  - 截圖：[captures/field-drafts-menu.png](../captures/field-drafts-menu.png)
- 原有 suites：Unit71 pass、`test:e2e` PASS、`test:tester` PASS。
- **Ember rev72 已發佈（以下 build/live 驗證後生效）；無 API spend；餘額0.1540693370400277。**

### 尚未完成

- Drafts 仍以「Field Operations」形式存在，不進入 Campaign I 的完成序列／ending 邏輯。
- PixelLab 專用 dynamic object 美術動畫、新8方向敵人、各武器獨立VFX、更多normal maps 仍受 API 餘額限制。

## Round 16（2027-01-02）— 第三份可玩 Draft：Convoy Run，escort 路徑護送目標

本輪沒有呼叫 PixelLab API、沒有消耗 generation；完成 schema 中最後一個 objective type（escort）的 runtime，以及新的可玩護送任務 draft。

### 已完成

1. **新 Draft：`data/levels/convoy-run.json`**
   - title `Convoy Run (draft)`，layout bleeding-seam。
   - terrain：road 620×680、highGround260×220。
   - **escort zone** `runner-route`：label "Vanguard beacon"，radius105，speed115 world units/s。
     - path 4 waypoints: (1800,2060)→(1690,1930)→(1560,1780)→(1470,1620)，總長約551 units。
     - x/y 是 zone 即時位置。
   - dynamic object：`cache-roadside`（hazardCryo placeholder）。
   - waves override countMax12, intervalBase4.8；sequence at0 4 skitter、at8 4 skitter/shrieker。
   - objectives：
     - `escort-beacon` type **escort**, target runner-route, count6 秒
     - extract reach extraction
   - trigger：escort objectiveComplete → +4 samples、+30 requisition、message "Vanguard beacon reached the ridge…"。
2. **Escort runtime**
   - `_updateDraft(dt)` 先處理 escort zones：
     - 玩家在 zone `radius + player.radius` 內時，zone 以 `speed` 沿 path waypoint 前進（可跨多段、依剩餘距離分段，不會越界）。
     - 玩家離開範圍時 zone 停止前進；zone 抵達終點後 `_escortDone=true` 停止但 objective 仍要待在範圍內累積到 count。
     - 以 `zone._pathIndex` 追蹤目前 waypoint。
   - Objective 迴圈：
     - type `escort`：玩家在 zone range 內時 progress += dt，離開則不增加；progress≥count → objective done→既有 objectiveComplete trigger/reward/gating 流程。
   - Renderer `_drawDraftZones` 現畫 hold 與 escort；escort 用暖橘虛線外圈/內圈（與 hold 青色區分），位置隨 zone 移動。
   - HUD objective text：`ESCORT VANGUARD BEACON — x/6s`；完成後 extraction 解鎖。
3. **Validator**
   - escort zone 要求 path 至少2點、每點在3600×2400內；speed 1..1000。
   - 新增 valid Convoy draft 後 existing validation/content generation 產生 `LEVEL_DRAFTS` 3份。
4. **測試**
   - Unit：**71 pass / 0 fail**；新增 escort test：
     - 玩家在範圍外時 zone 不動、progress0
     - 玩家跟著 zone 6秒 → progress6/done、zone 抵達(1470,1620)、samples+4、requisitionBonus30、message、extraction available
   - 真實 Chrome `npm run test:level-draft` 擴充第三段：
     - Tester Sandbox 顯示4個 draft options（standard+3 drafts）
     - 啟動 Convoy Run → zone kind escort/path4、objectives escort+reach、HUD `ESCORT VANGUARD BEACON`
     - 以 interval 跟隨移動 zone → 約6秒完成護送、zone到(1470,1620)、samples4、reqBonus30、alerts message、extraction available
     - 截圖：[captures/upgrade-convoy-run.png](../captures/upgrade-convoy-run.png)（顯示 Convoy Run 標題、護送 zone 外圈、reward alerts、EXTRACTION READY）
   - Editor E2E 更新 content file list 新增 convoy-run；原有 editor preview/drag/hot reload 不變。
   - `test:maps`/`test:tester` 之前 suite 仍應維持（將於 build 前重跑）。
   - **Ember rev71 已發佈（build 後 live maps 4/4 pass）；Windows rebuilt；API spend0；餘額0.1540693370400277。**

### 尚未完成

- Convoy Run / Signal Siege / Arena Drill 仍只在 Tester Sandbox，不是正式 Campaign 五/六關。
- 新敵人、PixelLab 專用 dynamic object 美術狀態、獨立 weapon VFX、更多 normal maps 仍因 API 餘額不足待命。

## Round 15（2027-01-02）— Content Workbench：Terrain 矩形拖曳與角落縮放

本輪沒有呼叫 PixelLab API、沒有消耗 generation；editor-only，不改 runtime 或 Ember（仍 rev70）。

### 已完成

- LEVEL MAP PREVIEW 的 terrain zones 變成可直接編輯：
  - 每個 terrain rectangle 右下角畫出 8×8 亮橘 handle（`#ffd79d`、深色描邊）。
  - **拖曳 rectangle 本體**：依 pointer world 座標更新 `terrain[i].x/y`，四捨五入、clamp 在保留 `w/h` 的世界範圍內（0..3600-w / 0..2400-h）。
  - **拖曳右下角 handle**：`mode:'resize'`，更新 `terrain[i].w/h`；最小尺寸保持 40×40，右／下不超出 3600×2400。
  - 物件 marker、zone center 的 pick 優先於 terrain handle/interior；若沒有命中物件/zone，handle 命中半徑11px，最上層（reverse order）terrain interior 才開始 move。
  - 沿用 Round14 冰凍 view（dragView）避免 auto-fit jitter；拖曳即時同步格式化 JSON textarea、重畫 preview、設 dirty／unsaved、狀態列顯示 Editing。
  - 放開後 status 顯示 unsaved；按 Save 才寫入，Reload disk 還原未儲存變更。
  - legend help 更新拖曳 terrain 與角落縮放說明。
- E2E `tests/e2e-editor.mjs` 新增真實 pointer 測試：
  - drag highGround rectangle 中心 +20/+12 px → terrain[0].x/y 增加、w/h 尺寸不變、dirty true。
  - Reload disk 還原 terrain 位置。
  - 重新載入後以 pointer 命中 terrain[0] 右下角 handle，拖 +18/+12 px → w/h 都增加；dirty true。
  - 新截圖：[captures/content-workbench-terrain.png](../captures/content-workbench-terrain.png)（JSON w/h 與 preview 同步已改變）
  - Reload disk 還原到 w560/h320；原本物件 drag、Reload restore、invalid save rejection、waves save/hot reload 等流程全部 PASS。
- `npm run test:editor` PASS；API spend 0；PixelLab 餘額 0.1540693370400277。

### 尚未完成

- Plot-level visual handles for triggers/objectives/rewards 仍未做（文字 JSON 編輯）；terrain 尚無多選／snap grid。
- PixelLab 新敵人／專用 dynamic object 動畫 states／更多 normal maps 仍因餘額不足待命。

## Round 14（2027-01-02）— Content Workbench 直接操作地圖：拖曳物件與 Hold Zone

本輪沒有呼叫 PixelLab API、沒有消耗 generation；只改進本地編輯器 UI，不改 runtime Game 或 Ember bundle。

### 已完成

- `editor.html` 的 LEVEL MAP PREVIEW Canvas 現在可直接拖曳：
  - **Orange dynamic object markers**：pointer down 命中 near marker（15px internal）後拖曳，即時更新 JSON 的 `dynamicObjects[i].x/y`（四捨五入 world 座標、clamp0..3600/2400）。
  - **Cyan hold zone centers**：可拖曳 `zones[i].x/y`，clamp 保留 zone.radius margin 使範圍不超出世界。
  - 拖曳期間凍結 preview view（`state.dragView`），避免 auto-fit 每次 pointermove 改變座標轉換而出現 jitter；pointerup/cancel 後解除並重新 auto-fit。
  - 拖曳直接重畫 preview、同步 JSON textarea、設定 unsaved changes、顯示 `Dragging <id> → x,y` 狀態；release 後顯示 `Moved <id> — unsaved. Validate or Save & hot reload.`。
  - 不自動寫入磁碟：需按 Save 才會經 validator/API 儲存；Reload disk 會放棄未儲存 drag 並還原。
  - Canvas 加 cursor grab/grabbing、accent border、touch-action:none；legend help 加入拖曳提示。
- E2E `tests/e2e-editor.mjs` 擴充：
  - 從 preview canvas 計算 example-drill `brazier-west` 標記的實際 CSS 座標
  - 以真實 pointer events mousePressed → 4×mouseMoved → mouseReleased 拖曳，座標偏移 +20/+12 px
  - 驗證 JSON dynamicObject 的 x/y 已增加、dirty=true、status 包含 unsaved
  - 新截圖：[captures/content-workbench-drag.png](../captures/content-workbench-drag.png)
  - 按 Reload disk 驗證未儲存變更被還原到磁碟座標；原有 invalid save rejection、waves save/hot reload 流程繼續 PASS。
- `npm run test:editor` PASS；無 runtime/API spend；PixelLab 餘額不變 0.1540693370400277。

### 尚未完成

- Terrain rectangle dragging/resizing 與 trigger/objective visual handles 尚未實作（文字 JSON 或未來 controls）。
- PixelLab 新敵人／專用 dynamic object 圖集生成仍因餘額不足待命；本輪 editor-only。

## Round 13（2027-01-02）— Content Workbench 視覺化 Level Map Preview

本輪沒有呼叫 PixelLab API、沒有消耗 generation；改進關卡資料編輯流程的視覺回饋，不動 runtime Game 規則。

### 已完成

- `editor.html` 新增 **LEVEL MAP PREVIEW** 面板（只選 level draft 時顯示；waves/weapons JSON 不顯示）：
  - Canvas 720×480 的世界俯視 preview。
  - 顯示 terrain zones（依 kind：highGround 紫、channel 深青、road/bridge 棕等，附 kind label）。
  - 顯示 `zones` hold objective 圓形範圍、虛線、label（如 RELAY OVERWATCH）。
  - 顯示 dynamic object 位置、id、state 顏色（destroyed灰棕、正常橙）。
  - 顯示 LZ 定位點（1800,2140）。
  - Preview 自動 fit 到 authored terrain/zones/objects + LZ bounds（非整個世界），加 grid/legend，小 draft 也能清楚看到。
- Preview 會跟著 `selectFile()`、有效 JSON 輸入、Format 操作即時重畫；JSON invalid 時保持上一次 preview/不崩潰。
- Workbench meta 顯示 title 與 terrain/zones/objects/objectives 數量；sidebar 說明更新：drafts 現可在 Tester Sandbox 直接 launch 預覽。
- 測試：`tests/e2e-editor.mjs` 擴充：
  - 期望 files 包含 waves、weapons、兩個 level drafts（example-drill、signal-siege）
  - 點 example-drill → preview-wrap visible → canvas 720×480 有實際像素（lit>5000）→ meta title/zone/object 正確
  - 新截圖：[captures/content-workbench-map.png](../captures/content-workbench-map.png)
  - 原有 invalid save rejection、waves save/hot reload/restore 流程繼續 PASS。
- 無新 runtime bugs；`test:editor` PASS、之前 `npm test`70 pass 等 suite 不變。

### 尚未完成

- Editor 仍是 JSON text editor + 視覺 preview；尚未有拖放移動 terrain/object/zone 的 canvas editor controls。
- PixelLab art 生成（新敵人、專用 dynamic object animations/states、更多 normal maps）仍因 API 餘額0.154不足而待命。

## Round 12（2027-01-02）— 第二波資料驅動武器：C-6 RIMECASTER 冰凍減速、M-0 ANCHOR 重力牽引

本輪沒有呼叫 PixelLab API、沒有消耗 generation；把 Round1 規劃階段的另外兩把武器（Rimecaster C-6、Anchor M-0）實作為資料驅動內容，完成 12 把武器 roster。

### 已完成

1. **C-6 RIMECASTER**（`rimecaster`）
   - hudState `CRYO`；三發 frost shard scatter（pellets3, spread0.11），短中程（bulletSpeed980, life0.44≈431 world units）
   - damage11/shard、fireDelay0.34、reload1.45、mag24/reserve144
   - 新 `frostDuration:1.1`, `frostFactor:0.52`：
     - `_firePlayer` projectile 帶 frost 欄位；
     - 命中存活 target → `_applyFrost(target,1.1,0.52)`，設定 `e.frostTimer/frostFactor`；
     - `_updateEnemies` 每 tick 先遞減 frostTimer，再以 `dt *= frostFactor` 套用到該敵人的移動與 timers（移動/攻擊節奏變慢，約52%速度，持續1.1s）
     - 第一次結霜生成 `upgradeSmoke` frost vapor（重用 smoke-puff gamepack）。
   - VFX 欄位 `smoke-puff`（重用 Round5 gamepack；獨立新 /vfx 圖集仍待預算）
   - Armory 解鎖：requisition200；icon 由既有 PixelLab silhouette palette-map → `assets/pixellab/upgrade/weapons/rimecaster.png`
2. **M-0 ANCHOR**（`anchor`）
   - hudState `GRAVITY`；semi-auto，slow gravity orb（speed520, life1.1, radius7, mag3/reserve15）
   - damage35、fireDelay1.35、reload2.5、knockback60、splashDamage45/splashRadius115
   - 新 `gravityPull:180`, `gravityRadius:150`：
     - `_updateProjectiles` 對 flight 中的 gravity projectile 呼叫 `_applyGravityPull(b,dt)`；
     - 以 enemy grid 查 `gravityRadius+maxEnemyRadius` 半徑內 alive enemies，依距離衰減的 pull strength 用 `_tryMove` 將敵人拉向 orb（上限 d-8），越近拉力越大；
     - 命中/濺射沿用 splash 爆炸流程；`ember-burst` 為目前爆炸 gamepack（重用）。
   - Armory 解鎖：mixed 220 REQ + 8 samples；icon `assets/pixellab/upgrade/weapons/anchor.png` palette-map。
3. **Data / Validator**
   - `data/weapons.json` 新增兩個 definitions/order：`arcloom, railspike, rimecaster, anchor`
   - `tools/build-content.mjs` 產生 `src/weapons.generated.js`（4 new defs）；`WEAPON_ORDER` 現在 **12** 把（4 standard-issue + 4 prior unlockables + 4 new upgrade arms）。
   - `validateWeapons` 新增 frostDuration/frostFactor（需成對，factor0.05..1）與 gravityPull/gravityRadius bounds 檢查。
   - `tools/make-upgrade-weapon-icons.py` 擴充產生兩張新的64×64 icons；`build-ember` 上傳 → asset URLs **560→562**。
4. **測試**
   - Unit：**70 pass / 0 fail**；新增：
     - Rimecaster frost：受霜 Skitter 移動距離 < 正常75%、frostTimer 保持；真實 projectile 命中 Brute → frostTimer>0, frostFactor0.52, upgradeSmoke vapor
     - Anchor：gravity helper 實際將 nearby Spitter 拉近；projectile 帶 gravityPull180/radius150/splash45/radius115
     - content validator 對 frostFactor超界/gravityRadius超界拒絕；weapon generated/order 同步
   - `npm run test:armory-gameplay` PASS（真實滑鼠）：
     - Rimecaster：shots3、ammo23、frostTimer0.583、frostFactor0.52、upgradeSmoke true、HUD `C-6 RIMECASTER`、icon64
     - Anchor：shots1、ammo2、Brute HP240→205、HUD `M-0 ANCHOR`、icon64
     - 既有 Pyre/Splitfang/Riptide/Warden/Arc Loom/Railspike 全部繼續 PASS；12把 canonical order。
   - Local `test:tester`、`test:e2e`、`test:maps` PASS；content:validate PASS。
   - **無 API spend；PixelLab 餘額不變 0.1540693370400277 generations。**

### 尚未完成

- 新武器特效仍是借用既有 gamepack，尚未各自用 `/vfx` 生成獨立圖集。
- 新 8方向敵人（create-character-v3 + characters/animations）與 PixelLab dynamic object animations/states 仍未執行（餘額不足）。
- 新敵人、更多 mission campaign 化、remote LOD已做；更多 normal maps/批次 rendering 尚待。

## Round 11（2027-01-02）— Phase 2 補完：遠距敵人 LOD 更新降頻

本輪沒有呼叫 PixelLab API、沒有消耗 generation；完成 Round1 計畫中的「視錐外更新降頻」及高密度 AI 成本控制。

### 已完成

- `_updateEnemies()` 改為 `_updateEnemies(frameDt)`，每個敵人可擁有局部 `dt`。
- 高密度才啟用 LOD：
  - `this.enemies.length > 48`
  - 且 enemy 與 player 距離 > **820** world units
  - 累積 `e._lodAccum += frameDt`；未滿 **1/30 秒** 時略過該 enemy 本 tick 更新（skipped）；滿 1/30 秒才以累積 dt 完整更新一次（約 30Hz）。
  - 近距 enemy 仍每 tick 完整 60Hz 更新；低密度（≤48 enemies）完全沿用原 60Hz 路徑。
  - 敵人被略過的 tick 保留先前 moving/animation 狀態，不影響 renderer viewport culling。
- `g._lodStats = { skipped, updated }` 每 tick 記錄（給 benchmark/tests 檢視）。
- Round2/3 已完成的 spatial hash、spark pool、projectile double buffer、rock grid、viewport culling 與本輪 LOD 合併形成完整 Phase2 高效能核心。

### 驗證

- Unit：**68 pass / 0 fail**；新增 LOD test：
  - 49 enemies + 近敵/遠敵：遠敵被 skip、有 `_lodAccum` 累積；近敵無 accumulator 且每 tick updated
  - 第二個 60Hz tick 累積達1/30秒→遠敵完整更新
  - 低密度 Game skipped=0。
- `npm run bench:density`（seed12345，default mission，600 ticks/sample）：

| active enemies | Round3 後 | Round11 LOD 後 |
| ---: | ---: | ---: |
| 12 | 0.059 ms/step | 0.042–0.043 ms/step |
| 40 | 0.143 | 0.109–0.110 |
| 68 | 0.252 | 0.166–0.171 |
| 96 | 0.350 | **0.219–0.225 ms/step** |

  - 高密度 96 約 **36% reduction** vs Round3 benchmark；此為 Node 單執行緒 microbenchmark，非瀏覽器 fps 許諾。
- `npm run test:balance` 5 seeds：**4 victories / 1 defeat**（LOD 前為3/5）。遠距敵人降頻會略微降低遠距壓力；自動 pilot 結果穩定可重現（連跑兩次相同 RESULT），需在後續平衡調整時納入考量。
- Local Chrome：`test:maps` PASS、`test:level-draft` PASS（含兩個 draft、hold/survive、reward banking）。
- **無 API spend；PixelLab 餘額不變 0.1540693370400277 generations。**

### 尚未完成

- 真正的 PixelLab dynamic object 專用美術/animations/states、新 8方向敵人仍因 API 餘額不足未生成；目前僅有 runtime prototype 與 placeholder hazard clips。
- Batch rendering / WebGL sprite batching、更多 normal maps、更多武器/任務仍待後續。

## Round 10（2027-01-02）— 多樣化任務目標與獎勵節奏：Signal Siege draft、hold／survive、draft HUD

本輪沒有呼叫 PixelLab API、沒有消耗 generation；以 JSON 內容＋runtime 增加新的可玩任務模式，不新增硬編碼 mission 分支。

### 已完成

1. **第二份可玩 Level Draft：`data/levels/signal-siege.json`**
   - title: `Signal Siege (draft)`, layout bleeding-seam。
   - terrain：highGround + road zones。
   - `zones` 新結構：`relay-overwatch`（kind hold, x1800 y2020 radius110, label "Relay overwatch"）。
   - dynamic object：`cryo-vent-south`（art=hazardCryo placeholder）1個。
   - wave overrides：countMax13、intervalBase4.6；sequence：at0 4 skitter、at10 5 skitter/spitter。
   - objectives：
     - `hold-relay` type **hold**, target relay-overwatch, count6 秒
     - `survive-static` type **survive**, count8 秒
     - `extract` type reach extraction, count1
   - triggers（皆 objectiveComplete）
     - hold-relay 完成 → message + reward `hold-samples` +3 samples
     - survive-static 完成 → reward `survive-req` +25 requisition、`survive-xp` +15 xp、message；共 staged 節奏。
   - `tools/content-lib.mjs` 新增 `zones` schema 驗證：id 唯一、kind hold/survive/escort、座標、radius8..1000、label；hold objective target 必須參照存在的 zone。
2. **Runtime 新目標類型**
   - Game constructor 建 `draftZones`。
   - `_updateDraft(dt)`：
     - **survive**：progress += dt，到 count 秒完成。
     - **hold**：玩家在對應 zone radius+player.radius 內時 progress += dt；離開時 progress 以 dt×0.35 衰減（最低0）；到 count 秒完成。
     - 完成後走既有 `objectiveComplete` trigger／reward／extraction gating（Round9）流程。
   - Game 仍只在 sandbox draftId 下啟用；非 draft 正常任務不受影響。
3. **Draft HUD 與提示**
   - Renderer `_drawDraftZones(ctx)` 在 hold zone 畫青綠虛線橢圓、內圈、半透明填充，讓玩家看得到要站的位置。
   - `updateHud()` 對 draft：
     - objective kicker 顯示 draft title（不再顯示 PURGE PROTOCOL）
     - pips 依 draft objectives 完成狀態調整
     - objective text 顯示：`HOLD RELAY OVERWATCH — x/6s`、`SURVIVE ORBITAL STATIC — x/8s`、destroy/collect 進度，完成後 `EXTRACTION READY — CALL IT` 等。
   - Main event handler 新增 draftMessage、objectiveComplete、rewardGranted、draftWave → pushAlert，讓 trigger 訊息／獎勵／wave 狀態在 HUD alerts 可見。
4. **驗證**
   - Unit：**67 pass / 0 fail**；新增 Signal Siege test：
     - hold 在 zone 外不增加 progress；survive 仍計時
     - 玩家進入 zone 6 秒 → hold done、samples +3、message
     - survive 8 秒後 done → requisitionBonus25、xpBonus15、extraction available（hold+survive 完成前仍鎖定）
   - 真實 Chrome `npm run test:level-draft` PASS，涵蓋兩個 draft：
     - example-drill 原流程＋victory reward banking
     - signal-siege：hold zone 自然計時 6 秒→完成、samples+3、alerts 顯示；survive 到8秒完成→reqBonus25/xpBonus15、extraction available；draft HUD title/objective text 顯示正確
   - 截圖：[captures/upgrade-signal-siege.png](../captures/upgrade-signal-siege.png)（顯示 Relay overwatch hold ring、draft objective HUD、stage alerts/reward）
   - Local：`npm test`67 pass、`test:level-draft` PASS、`test:maps` PASS、`test:tester` PASS。
   - **無 API spend；PixelLab 餘額不變 0.1540693370400277 generations。**

### 尚未完成 / 限制

- 未新增 PixelLab 專用動態物件／動畫／states 或新 8方向敵人（API 餘額不足）；dynamic objects 仍是既有 hazard clip placeholder。
- hold/survive/collect 等 draft 目標已運作，但 `escort` 尚未有 runtime 行為；新 draft 仍走 Tester Sandbox 預覽，未成為正式 Campaign 第五關（Campaign 保持原有四關）。
- Remote enemy LOD、更多角色 normal maps、更多武器（Rimecaster C-6、Anchor M-0）與獨立 weapon /vfx 尚待後續。

## Round 9（2027-01-02）— Level Draft runtime 完成度提升：觸發動作、目標開門條件、獎勵入帳

本輪仍未呼叫 PixelLab API、未消耗 generation；完成 Round8 留下的 level draft runtime 缺口。

### 已完成

1. **完整 trigger action set**
   - `_processDraftTriggers` 現支援：
     - `message`
     - `grantReward`（samples / score / requisition / xp）
     - `spawnWave`（`count`、`types`；於事件座標或玩家附近以 `_spawnDraftGroup` 安全點生成）
     - `setWaveBudget`（countBase/countMax/intervalBase/minInterval/heavyChance）
     - `setObjective`（`objectiveId`、`progress`/`done`）
     - `enableObject` / `disableObject`
   - Trigger 預設 only-once（`_draftTriggered` Set；`trigger.repeat:true` 可重複）；conditions 嚴格比對事件 payload。
   - `disabled` dynamic object 忽略子彈/splash damage 且 renderer 不畫、collision skip；可重新 enable。
   - 所有 action 都會 push 對應事件（draftMessage/draftWave/waveBudgetChanged/objectiveChanged/objectEnabledChanged/rewardGranted）。
2. **Draft objectives 真正 gate extraction 與 victory**
   - `_completeObjectiveCheck()` 對 draft：所有非 `reach:extraction` objectives 都 `done` 才設定 `extraction.available=true` 並送 `extractionAvailable`。
   - `_updateExtraction()`：即使 dropship 已到，若 draft required objectives 尚未完成也不允許 finish；`reach extraction` 在 dropshipArrived 後由 `_updateDraft` 完成，因此符合一般遊玩流程（先清目標→extract available→叫 dropship→到 LZ→victory）。
   - Sample `example-drill` 的 destroy 3 spires 現在真的會阻止過早 extraction；原本 campaign 非 draft 流程不變。
3. **Rewards bank 到 profile**
   - `handleGameOver` 的勝利結算現在對 draft 加進：
     - `g.stats.requisitionBonus` → `profile.requisition`
     - `g.stats.xpBonus` → `profile.xp`
     - samples 已在既有 `profile.sampleBank += stats.samples` 中入帳
   - 只有 didWin 才 bank draft bonus；sandbox draft 勝利仍不改 campaign completion。
4. **測試**
   - Unit：**66 pass / 0 fail**；新增 test 覆蓋全部 trigger actions、once-only、disabled object 免疫傷害、required objective gating、extraction victory 流程。
   - `tests/e2e-level-draft.mjs` 擴充：在真實 browser draft run 中摧毀 brazier → 驗證 reward/message/VFX → 設定 test requisition+13、xp+7 bonus → draft objectives完成 → 自然 frame-driven dropship/extraction 流程→ end screen→確認 profile requisition≥+13、xp≥+7、samples≥+2（sandbox campaignRun=null）。
   - `npm run test:level-draft` PASS；`test:maps`、`test:tester` PASS；其餘 local suite 前輪保持。
   - 無 console errors；無 API spend；PixelLab 餘額不變 **0.1540693370400277**。

### 尚未完成 / 注意

- Dynamic objects 仍是既有 `hazardGeyser`/`hazardSpores` clip placeholder；**尚未**用 PixelLab create-object / object animations / object states 生成專用美術與燃燒/受損/摧毀動畫（餘額不足）。
- Trigger `repeat` 欄位 validator 尚未正式檢查（runtime 支援）；schema 可考慮下一輪補上。
- 新敵人、更多任務模板、更多武器與獨立武器 VFX、remote enemy LOD、non-idle normal maps仍待；皆需後續輪次或 API 加值。

## Round 8（2027-01-02）— Phase 1 runtime 化：Level Draft 可在 Tester Sandbox 實際遊玩

本輪仍未呼叫 PixelLab API、未消耗 generation；把 Round4 的 JSON level draft 從 schema／編輯器推進到實際 Game runtime。

### 已完成

1. **Level draft generated runtime bundle**
   - `tools/content-lib.mjs` 新增 `generatedLevelsSource()`；`npm run content:build` 產生 `src/levels.generated.js` 的 `LEVEL_DRAFTS`（source: `data/levels/*.json`）。
   - validator 擴充 dynamic object 的 `art` / `size`：art 目前只允許已存在 iso object clips（`hazardGeyser` / `hazardSpores` / `hazardCryo`），避免資料引用不存在的 runtime clip。
2. **Game 支援 `draftId`**
   - `new Game({..., draftId})`（由 generated LEVEL_DRAFTS 查找）：
     - 使用 draft.layout 生成世界
     - **terrain**：draft.terrain zones 替換 world.terrain（因此 elevation/speed/cliff 判斷跟著新地形）
     - **waves**：draft.waves.overrides merge 到 world.wavePlan（example countMax11→12）；`_updateDraft()` 依 `waves.sequence[].at` 計時 spawn 指定數量/types；example at0、45s。
     - **dynamicObjects**：依 JSON 建 `g.dynamicObjects`（id/kind/art/x/y/hitPoints/maxHp/state/alive/radius）；example 兩個物件（brazier-west art=hazardGeyser、spore-vent-north art=hazardSpores）。
     - **triggers**：`_processDraftTriggers` 監聽 `_push` 事件（example: objectDestroyed with conditions objectId=brazier-west）；actions 已實作 `message`、`grantReward`（samples/score/requisition/xp；requisition/xp 先記在 stats bonus，profile bank 尚未接）。其他 schema-allowed action types（spawnWave 等）仍待接。
     - **rewards**：draft.rewards Map；example `brazier-bonus` 2 samples，由 objectDestroyed trigger 發放。
     - **objectives**：`draftObjectives` 每 tick 追蹤 progress/done（destroy:spire、destroy:object、reach:extraction、collect:samples）；example 兩個 objectives 對齊現有 purge 目標。注意 objectives 目前是追蹤＋事件提示，尚未取代既有 mission completion gating（勝利仍由既有 mission/extraction 流程判定）。
   - `_damageDynamicObject(obj, amount, source)`：
     - HP 扣至 ≤50% → state `damaged`；HP≤0 → `destroyed`、alive false、`objectDestroyed` event。
     - 子彈與 splash 均會損傷 dynamic objects；射擊使用 swept collision（Round7）。
     - 摧毀時生成 upgradeSpark VFX＋brazier `grenadeExplosion` 或 spore smoke。
   - Renderer：`_drawWorld` 收進 dynamic objects 作 isoDepth 排序；`_drawDynamicObject` 用既有 `ISO_OBJECT_ANIMATIONS` clip 畫出（目前 art 是既有 PixelLab object clips 的 placeholder），顯示受損血條；destroyed 物件不再繪製。
3. **Tester Sandbox UI**
   - `src/main.js` import `LEVEL_DRAFTS`；Tester Sandbox 新增 **LEVEL DRAFT** 選項區塊（Standard sandbox 或 JSON draft；顯示 terrain/objects/triggers/objectives 數量）。
   - 點選 example-drill → `testerConfig.draftId='example-drill'` → Start Tester Sandbox 時 `Game` 收到 draftId；一般 Campaign/Sector 不會套用 draft（draftId null）。
   - 進入 draft 後 pushAlert 顯示 loaded terrain/objects/triggers/objectives 數量；既有 Campaign/sandbox/weapon/wave/objectives 流程維持。

### 驗證

- Unit：**65 pass / 0 fail**；新增 level draft runtime test：
  - terrain 為 draft 的 highGround+channel；wave countMax=12；dynamicObjects 2；draftRewards brazier-bonus 2
  - at0 draft wave sequence 生成 enemy；objectDestroyed trigger 觸發 message、rewardGranted、samples +2
  - 物件 HP 20/35→damaged，再20→destroyed；升級 VFX spawn
  - 非 draft Game 的 dynamicObjects/draftTriggers 維持空。
- 新增 `npm run test:level-draft` 真實 Chrome E2E：Tester Sandbox 顯示2個 draft options → 點 example-drill → Launch → 檢查 terrain/wave/objects/triggers/objectives → destroy brazier → reward/message/VFX → 無 console errors；**PASS**。
- Local Chrome：`test:maps`、`test:e2e`、`test:tester`、`test:editor`、`test:armory-gameplay` 全部 PASS（tester UI 增 draft section 後已更新 testerConfig expected draftId:null）。
- 截圖：[captures/upgrade-level-draft.png](../captures/upgrade-level-draft.png)（Tester Sandbox 中 example-drill 的實際畫面與 draft loaded alert）。
- **Ember rev66 已發佈，live bare-URL `e2e-maps` 4/4 PASS。**
- Windows portable 重建。
- **PixelLab 餘額未變：0.1540693370400277 generations；no API spend.**

### 尚未完成 / 重要限制

- **dynamic objects 仍是 runtime prototype**：art 借用既有 `hazardGeyser`/`hazardSpores` iso clip；尚未用 PixelLab `POST /create-1-direction-object` 建立專用物件，也未用 `POST /objects/{object_id}/animations` / `states` 產生搖曳燃燒／受損摧毀專用圖集（需加值或調整範圍）。
- draft trigger actions 目前只執行 message/grantReward；spawnWave、setObjective、setWaveBudget、enable/disableObject 等 action types 尚未接上。
- draft objectives 已追蹤但不 gating 既有 mission victory；requisition/xp bonus 尚未 bank 到 profile。
- PixelLab 新敵人（create-character-v3 + characters/animations）仍因餘額不足未執行；更多新武器（Rimecaster C-6、Anchor M-0）、獨立武器 /vfx、remote enemy LOD、其他角色 normal maps 尚未完成。

## Round 7（2027-01-02）— Phase 4 起步：資料驅動新武器 Z-4 ARC LOOM、KV-9 RAILSPIKE；修正高速彈道穿透

本輪不呼叫 PixelLab API、不消耗 generation；在目前餘額不足下，使用 Round5 已生成的 `arc-slash` / `shrapnel-spark` game_pack 作新武器特效，並補上新的玩法與資料驅動來源。

### 已完成

1. **新武器資料外移**
   - 新增 `data/weapons.json`（schemaVersion1）：定義兩把新武器與 acquisition；`tools/content-lib.mjs` 新增 `validateWeapons`（數值範圍、pierce/chain fields、VFX id 必須存在、acquisition 成本等）。
   - `tools/build-content.mjs` 產生 `src/weapons.generated.js`（UPGRADE_WEAPON_DEFS/ORDER/ACQUISITION）。
   - `src/config.js` 將 generated data merge 進 `WEAPON_DEFS`、`WEAPON_ORDER`（8→**10**）、`WEAPON_ACQUISITION`。
   - 編輯器 `data/weapons.json` 現在也載入 Content Workbench（files: waves、weapons、level draft）；validator/CLI 與 e2e-editor 已更新。
2. **Z-4 ARC LOOM**（`arcloom`）
   - `hudState:"CHAIN"`, mag20/reserve120, damage22, fireDelay0.24, reload1.55, speed1200, life0.62, medium range；acquired via Requisition180。
   - 新 `chainTargets:3`, `chainRadius:170`, `chainFalloff:0.68`。主命中後 `_chainLightning()` 在 enemy spatial grid 查 nearby alive enemies，依次跳躍，每跳傷害 round(22×0.68^n)=15、10；不重複命中、不波及半徑外。
   - 專屬 VFX：`arc-slash`；開火 muzzle 與每次 chain jump 都生成 `upgradeSlash`（前一個 Ripper 的 hook 已移除，避免 arc-slash 被誤用為一般 shotgun muzzle）。
3. **KV-9 RAILSPIKE**（`railspike`）
   - `hudState:"RAILGUN"`, mag5/reserve25, damage125, fireDelay1.05, reload2.2, semiauto, speed2200（比 Longspur 更快）, life0.75, spread0.005, **pierce4**, **knockback160**, gore2.1；acquired via mixed160REQ+5 samples。
   - 專屬 signature VFX：`shrapnel-spark` 放大版（muzzle/命中 scale1.5; 一般命中碎裂仍用 scale0.85）；Railspike 的高初速、deep pierce、heavy knockback 是明確定位。
   - 注意：因目前 API 餘額不足，這兩把武器重用已生成的新 game_pack；尚未有「每把武器各自新生成一張 /vfx」的獨立圖集（待加值後補）。
4. **高速 projectile swept collision 修正**
   - 新增 `segmentDistance(ax,ay,bx,by,cx,cy)`；projectile 對 rocks、POIs、spires、enemies 改以 `px,py→x,y` 線段碰撞，broad-phase 以 mid point + travel/2 查詢。
   - 修正 Railspike 2200 speed 在 60fps 每 tick 約36.7px可能跳過半徑約14px Skitter 的 tunneling；也讓既有高速子彈碰撞更可靠。
5. **新武器 Armory icons**
   - `tools/make-upgrade-weapon-icons.py` 以既有 PixelLab weapon silhouettes palette-map 出兩個新的64×64像素圖示（不是外來 IP，也不是新增 API 生成）：`assets/pixellab/upgrade/weapons/arcloom.png`、`railspike.png`。
   - `tools/build-ember.mjs` 上傳 two new icons（**asset URLs 558→560**）；卡片 acquisition 顯示/購買沿用既有 requisition/mixed 流程；Tester Mode 自動解鎖全部10把。

### 測試與實測

- `npm run content:validate` → waves4 layouts, weapons **2 new defs**, leveldraft1 PASS。
- Unit：**64 pass / 0 fail**。新增：
  - weapon data/generated sync、invalid weapon validation
  - Arc Loom chain across three targets 22/15/10， distant enemy unharmed，3 arc VFX
  - Railspike pierce4 kills five lined targets（swept collision）、enlarged spark signature
- Local browser suites 全 PASS：
  - `test:maps`（四地圖、normal lighting assertions）
  - `test:e2e`（legacy interactive smoke；weapon cards count10）
  - `test:tester`（10 weapons granted/persisted, cards enabled）
  - `test:editor`（武器 JSON 載入 workbench、save/hot reload waves 不變）
  - `test:armory-gameplay`：real mouse Arc Loom → shots1/ammo19/damaged3/arcs3/HUD icon64；Railspike → click1/ammo4/kills5/bigSpark true/HUD icon64；原有 Pyre/Splitfang/Riptide/Warden 也 PASS。
- **Ember rev65 已發佈**；live `e2e-maps` 4/4 PASS。
- Live `e2e-armory-gameplay`：所有 gameplay/HUD/新武器 assertions 通過，但 console-clean assertion 遇到 Ember 既有資產端點大量 HTTP429（rate limit；URL清單為舊 assets、非新武器邏輯錯誤）。Local fresh browser 執行則 console clean。This is a known external throttling condition; not claim live console clean.
- Windows portable 重建。
- **PixelLab 餘額未變：0.1540693370400277 generations；no API spend.**

### 尚未完成 / 下一輪

- 尚未生成新敵人（`create-character-v3` + `characters/animations`）、PixelLab persistent dynamic objects（`create-1-direction-object` + object animations/states）或新的多樣化任務 objective/reward；皆需 API 餘額加值或縮減範圍。
- 兩把新武器目前 borrow Round5 game_pack；等預算恢復再生成各自獨立 /vfx，或新增第3、4把武器（規劃中：Rimecaster C-6、Anchor M-0）。
- 遠距 enemy LOD、更多對象 normal maps（move/attack/enemy/objects）、level draft 的 terrain/dynamicObjects/triggers/objectives runtime 化仍待完成。

## Round 6（2027-01-02）— Phase 3A：normal-map 受光接上 runtime

本輪不呼叫生成 API、不消耗 generation；把 Round5 已產生的 OpenGL normal maps 實際接進 Canvas2D renderer，並保留無 normal map 的 fallback。

### 已完成

- 新增 `src/upgrade-normal-assets.js`：定義四張 iso floor normal strip（32px×4 frames）及 player idle strip（64px×32 frames，8 dirs×4 idle frames）。
- `main.js` 新增 `loadUpgradeNormals()`：載入4張 floor normal、`player-idle.png` 到 `renderer.normalAssets`；缺圖或載入失敗時 floor/player overlay 自動停用，不影響原本繪製。
- **Iso floor 受光 overlay**
  - `_buildIsoFloor()` 仍逐 tile 繪 albedo；有 normal strip 時額外產生 128×32 lit strip。
  - `_floorNormalLightStrip(spec)` 讀 OpenGL normal RGB（R 右、G 上、B 向 viewer），以固定左上 ambient key light 計算 `N·L`，輸出暖色光 overlay，以 `globalCompositeOperation='lighter'`、alpha0.24 疊在相應 tile（frame index 與 tile_0..tile_3 對齊）。
  - 先做0.42再下調至0.24，避免高密度下地板過亮；保留原本 isoMap 深度與 terrain overlay。
- **Player idle 動態 normal 受光**
  - `_ensurePlayerNormalOverlays()` 第一次需要時，把32 frames×8個光照方向（8-way quantized）預算成64×64 overlay canvases（共256張）；使用 OpenGL normal `N·L` 與暖色255,226,164。
  - `_drawCharacter` 只在 `isPlayer && state==='idle'` 時，於同一個 iso transform/dest rect 上，以 additive lighter overlay 畫在 albedo 上。
  - `_playerLightDirection(entity)` 合併環境左上光、玩家 muzzle/attack 方向光、場景 active VFX（ember-burst/grenade/spire/orbital/spark/slash/pickup/resupply）的位置/age fade，正規化後量化到最近8方向，動態改變玩家受光方向與強度。
  - 目前只覆蓋 player idle；move/attack/defend 與敵人/物件的 normal maps 尚未生成（預算限制），所以那些狀態沒有 normal overlay，不是用錯 frame 硬套。
- `tools/build-ember.mjs` 已上傳 `upgrade/normals/*.png`（**5 new files、asset URLs553→558**）；Ember rev64。
- 視覺證據：[captures/upgrade-normal-lighting.png](../captures/upgrade-normal-lighting.png)。

### 驗證

- Local Chrome 載入確認：
  - `normalAssets.floor` 四張 128×32 全部 naturalWidth>0；`playerIdle` 為2048×64。
  - 開局後 `_floorNormalLit.size>=1`、`_playerNormalOverlays.length=32`；`_playerLightDirection(player)` 回傳有效 index/strength；無 console exceptions。
  - Fallow Crown、13 enemies 基線下平均 render **10.62ms**（未加 normal 前約10.98ms，量測誤差範圍內，未見過度退化）；boot 約1.5s（含 normal maps 載入/預算）。
- `tests/e2e-maps.mjs` 預設 iso 四張圖新增 normal assertions：四張 floor normal 載入、floor lit cache 建立、32 player overlay frames 建立、light direction/strength 有效；四張圖全部 PASS。
- Unit：61 pass / 0 fail（前次同一 suite，未改動 sim）。
- **Ember rev64 已發佈；live bare-URL `e2e-maps` 4/4 PASS（含 normal 斷言）。**
- Windows portable 重建。
- **PixelLab 餘額未變：0.1540693370400277 generations；本輪無 API 花費。**

### 尚未完成 / 下一輪

- 只有 player idle 與四主題 iso floor 使用 normal maps；player move/attack/defend/hit/death、敵人、物件、structures、UI 尚無 normal。
- Terrain overlay（road/highground/bridge/channel）仍是無 normal 的 Canvas vector slabs；floor normal lighting 只在底層 tile 起作用。沒有 WebGL2 per-pixel point-light 或真正光源貼圖合成。
- 動態物件（PixelLab objects + states）、新敵人/新武器/新任務、level draft runtime、remote enemy LOD 尚待完成；任何新生成都需先加值，因剩餘額度不足一次 lite VFX（1 gen）的完整單價。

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

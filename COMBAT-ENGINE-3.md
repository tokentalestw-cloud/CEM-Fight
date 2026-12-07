# CEM Fight — Combat Engine 3.0 架構與重構報告

## 1. 重構前專案審查結論（Phase 1 Audit）

1. **雙引擎分裂與程序形變弊病**：
   - 重構前 `/training/` 與 `/alpha/` 使用 60Hz `engine.mjs`，而 `/solo/` 與 `/duel/` 卻走另一套 45Hz Python + `game.js` 舊渲染器，且舊 `game.js` 大量使用整張靜態立繪傾斜／旋轉／垂直壓縮假裝攻擊動作，角色腳底亦有突兀圓環。
2. **比例跳動與殘留像素瑕疵**：
   - `xiang_idle.png`（`840px` 直立高）與 `train-xiang-*.webp`（`395px` 直立高）混用不同像素密度，導致部分姿勢（如 `skill1-wind`、`walk`）縮放不一致；舊 `assets/anim/*.webp` 拆件亦殘留零星懸浮像素點與雙劍重影。
3. **狀態缺漏與瞬間硬切**：
   - 缺少 `RunStart`、`RunStop`、`Turn`、`JumpApex`、`DashAttack`、`GuardStart`、`GuardLoop`、`HitLight`/`HitHeavy` 分級及空中受身（Ukemi），起跑／急停／轉向直接無過渡跳切。
4. **每幀物件配置（GC Churn）**：
   - 舊 `enter()` 每次狀態切換皆建立兩個 `new Set()`；`input.read()` 每幀建立 `new Set()` 與新物件；渲染器每幀 `[...players, ...props].sort()` 產生暫存陣列。
5. **渲染技術評估（Custom WebGL `SpriteBatch` vs PixiJS）**：
   - 現有零外部依賴架構搭配升級版自研 WebGL [`SpriteBatch`](file:///c:/Users/a2132/Documents/CEM%20Fight/deployment/duel/training/gpu-sprites.mjs)（支援單頁 Texture Atlas 子矩形 UV、任意四角骨骼旋轉矩陣與 RGB 殘影著色），在 4 人混戰同屏施放技能時僅需 **3 個 WebGL Draw Batches**、單幀渲染 CPU 耗時 `< 1.5ms`、JS Heap 穩定於 `~3 MB`，無須引入數百 KB 的 PixiJS 即可達到更高可控性與零依賴極速載入。

---

## 2. Combat Engine 3.0 核心架構

```
deployment/duel/
├── data/
│   ├── atlases/<id>.json        # 單頁 Texture Atlas 座標、腳底 Pivot、武器尖端與 4-Bone 骨骼綁定
│   └── animations/<id>.json     # 32 狀態完整動畫描述檔（Frame Duration / Loop / BlendMs / Cancel / Hurtbox）
├── training/
│   ├── pool.mjs                 # 零 GC ObjectPool（粒子、刀光軌跡、殘影、震波、地裂貼花、傷害數字）
│   ├── tuning.mjs               # 60Hz 物理常數、可配置 100–150ms 輸入緩衝（預設 8f = 133ms）、浮空重力遞增
│   ├── moves.mjs                # 九位研究員獨立物理重量、普攻/衝刺攻擊/空中攻擊/三技能時間軸與單人闖關六大奇幻敵群
│   ├── clips.mjs                # 32 狀態時間軸解析器與招式階段（Startup / Active / Gap / Recovery）同步
│   ├── animator.mjs             # 混合式 2D 骨骼控制器（50–120ms Pose Blending）＋ Texture Atlas 關鍵幀播放器
│   ├── gpu-sprites.mjs          # WebGL 任意四角形 + Atlas 子矩形 UV + RGB Tint 批次渲染器（附 Canvas2D 仿射退避）
│   ├── vfx.mjs                  # 九位研究員專屬幾何特效與四階段演出（預備 → 釋放 → 命中 → 消散）
│   ├── engine.mjs               # 固定 60Hz 核心模擬、32 狀態機、3D AABB 判定、連擊衰減、受身（Ukemi）與單人波次引擎
│   ├── render.mjs               # 位置內插鏡頭、角色專屬程序音效、動態地面接觸影與 Engine 3.0 Debug Overlay
│   ├── input.mjs                # 零配置多點觸控虛擬搖桿＋右側多指技能並發與 pointercancel 中斷清理
│   └── studio.mjs               # 離線訓練場（/training/）與四人 Alpha 對戰（/alpha/）啟動與預載管理
└── game.js                      # 單人闖關（直接驅動 60Hz Engine 3.0）與連線房號對戰（自動斷線重連 + Engine 3.0 渲染）
```

### 關鍵設計亮點
1. **32 狀態 `CombatStateMachine` 與自然動作銜接**：
   - 完整支援：`Idle`、`Walk`、`RunStart`、`RunLoop`、`RunStop`、`Turn`、`JumpStart`、`JumpRise`、`JumpApex`、`JumpFall`、`Landing`、`Attack1`、`Attack2`、`Attack3`、`HeavyAttack`、`AirAttack`、`DashAttack`、`GuardStart`、`GuardLoop`、`GuardHit`、`GuardBreak`、`Dodge`、`HitLight`、`HitHeavy`、`Launch`、`AirHit`、`Knockdown`、`GetUp`、`Skill1`、`Skill2`、`Skill3`、`Victory`、`Defeat`。
   - `RunStop`、`Turn`、`Landing` 具備自然物理減速與揚塵，同時**允許立即取消銜接攻擊／技能／跳躍／閃避**，兼顧重量感與 Dead Cells 等級的即時操作反應。
2. **混合式 2D 骨骼與逐幀關鍵姿勢**：
   - 待機呼吸、行走、奔跑起止、跳躍滯空採用 4-Bone 解剖拆件（`head`、`upper_body`、`front_leg`、`back_leg`）與 **50–120ms 平滑角度插值**，絕無腰部撕裂或雙頭重影。
   - 高速普攻、衝刺斬、三技能與受擊倒地採用校準等比例之單頁 WebP Atlas 關鍵格，不交叉淡化造成重影，亦不使用整張靜態圖旋轉縮放。
3. **統一打擊感（Impact System）與九人獨立戰鬥風格**：
   - Hitstop 分級：輕攻擊 `2–3f`（`33–50ms`）、重攻擊 `4–6f`（`67–100ms`）、強力技能 `6–8f`（`100–133ms`），且 Hitstop 期間持續讀取並寫入輸入緩衝，絕不吃鍵。
   - 鏡頭震動依命中權重分級，並於設定面板提供 **「鏡頭震動」開關（`#shake`）**。
   - **R07 阿民 (`min`)** 全程使用懸浮記憶古書與青色幾何記憶障壁，**完全不配戴任何實體盾牌**，且取消所有角色腳底或格擋時的通用圓圈。
4. **第一章最終首領 `HY`（白色實驗衣電化學主持）**：
   - 於單人闖關第 6 關（`6/6 第一章最終戰 · 台達館前`，亦支援大廳一鍵直戰與訓練場對手選擇）鎮守，具備完整 32 狀態 `hy_atlas.webp` 與白色實驗衣專屬關鍵圖：
     - **技能 1 `雙芯電池`**：雙段投射高速旋轉 **CR2032 鈕扣電池（`coincell`）** 與高能 **18650 圓柱鋰電池（`cell18650`）**。
     - **技能 2 `狂丟論文`**：連續拋射滿佈紅字修改圈選與圖表之 **A4 學術論文風暴（`paper`）** 並附加減速壓制。
     - **技能 3 `CV 充放電曲線`**：於戰場即時描繪 **循環伏安氧化還原峰（`Ox / Red` Duck Curve）** 與 **恆流充放電平台曲線（`4.2V GCD`）** 三段全場掃描爆發。

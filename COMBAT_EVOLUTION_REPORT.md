# CEM Fight Beta 0.2 Combat Evolution

本分支從 `beta-system-qa` 的 `e256093` 建立。舊版及 `backup/pre-beta-qa` 保留。共用固定步長戰鬥核心仍服務離線模式與 WebSocket 伺服器。正式 Render 本輪未部署。

- `engine.mjs` 修正側牆附近角色推擠造成縱深反覆偏移。新增前兩 tick 的完美防禦減少守勢消耗、打斷對手前搖的反擊硬直，以及不同的跳躍上升和下降力度。奔跑減速統一為一次計算，敵人的配置移速套用到相應狀態。
- `clips.mjs` 依攻擊脈衝選擇有效段的畫格，兩段攻擊之間保持上個放招格，收招依畫格各自的時長播放。阿祥和福哥的刀尖與拳面附著點提供給特效事件，判定框繼續使用共用核心。
- `vfx.mjs`、`render.mjs` 與 `audio.mjs` 分別處理武器軌跡、DPR／粒子預算和動作音效。技能數值與既有九人素材保留。
- `control-layout.mjs`、`input.mjs`、`control-visibility.mjs`、`studio.mjs`、`training.html`、`game.js` 與 `style.css` 串接搖桿及按鈕區的位置、尺寸與透明度。訓練設定儲存在同源瀏覽器，闖關及連線套用相同配置。
- `tests/evolution.test.mjs`、`tests/natural-campaign.mjs`、`tests/browser-beta.cjs` 與 `tests/browser-evolution-scenes.cjs` 增補碰撞、附件、闖關、全血 KO 及效能場景驗證。

碰撞、時序與人物停頓等規則由模擬控制，陰影、聲音與軌跡由畫面事件處理。正式逐格動畫、分層研究室、進階光效及 iPhone 實機驗收仍待完成。

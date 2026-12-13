# CEM Fight 3D 校園版

使用 Three.js r170、WebGL 2、JavaScript，沿用 CEM 60 Hz 戰鬥核心與雙人房間伺服器。程式及 Three.js 授權位於 deployment/duel/astra。這是可玩低多邊形版本，正式高精度模型、布料與表情動畫待製作。

## 執行

使用 Node.js 22 以上及 Python 3.12。從專案根目錄啟動，正式 Render 不需要變更。

```sh
python3 -m pip install -r requirements.txt
CEM_DUEL_CORE=shared PORT=3000 python3 deployment/server.py
```

在瀏覽器前往 http://localhost:3000/ ，或直接進入 /training/?p1=xiang&p2=fu 。手機橫向使用左搖桿與右側按鍵。拖曳戰場空白處改變鏡頭水平角度，桌面雙擊回正。移動維持場地左右與前後縱深，轉動鏡頭不改變出招方向。角色介紹頁可拖曳模型。

|鍵盤|動作|
|---|---|
|WASD、方向鍵、Shift|行走及奔跑|
|J、H|連擊與重攻擊|
|空白、K、L|跳躍、防禦、閃避|
|U、I、P|技能一、技能二、大絕|

## 版本範圍

- 首頁、角色介紹、選角預覽與戰鬥使用立體模型。保留原有肖像、地圖卡、結算與平面 HUD。支援兩章共十二個場地，第二章是各地標的簡化版本。角色使用關節階層、部件實例批次與程序動作。部分怪物共用基礎骨架，換裝編輯器、動畫工作室與 2D 服裝資料維持原版。
- /training/、/alpha/、/solo/ 及 /duel/ 均使用相同的 3D 顯示層。加上 ?view=2d 可回退。除錯碰撞框使用原本的正投影畫面。啟動時無 WebGL 2 則回退。正式伺服器仍維持原版本。
- 大絕演出使用鏡頭推近及衝擊波。慢動作只改變離線模擬累計時間。福哥火龍末波施加擊飛與倒地，命中沿用原有防禦、霸體與命中判定。其餘角色保留各自的傷害、位移與控制效果。
- 高畫質使用方向光、陰影貼圖、動態光與接觸陰影。低畫質使用頂點光照。SwiftShader 路徑限制 3D 緩衝寬度為 640，HUD 獨立繪製。畫面隨裝置比例調整，1080p 錄影使用固定 1920×1080 輸出。

## 驗收

JavaScript 167 項，Python 6 項。下列瀏覽器測試使用 Chromium 與 Playwright，須先啟動伺服器，指定本機 Chromium 執行檔位置。

```sh
node --test tests/*.test.mjs
python3 -m unittest discover -s tests
export CHROMIUM_PATH=/usr/bin/chromium
node tests/browser-astra.cjs
node tests/browser-live-release.cjs
node tools/astra/bench.cjs
node tools/astra/capture.cjs ./astra.mp4
```

- 瀏覽器實際操作涵蓋九人角色介紹、拖曳鏡頭、移動普攻、搖桿與技能雙觸及取消、首頁、單人第一關、訓練、自由混戰、兩個瀏覽器進房與技能冷卻同步、經典版。十二個場地以戰鬥實例逐一載入繪製，未逐關完整打通。自動化另檢查 27 招、矩陣有效性、關節堆疊、火龍末段命中多人及倒地。
- 影片使用劇本輸入驅動遊戲核心，三段為阿祥連斬、福哥四人混戰、阿祥天穹萬刃。24 fps 離線逐格錄製，音效按事件混音。錄影後微調腳底、眼鏡與部分敵人及技能模型。
- 844×390 桌面 Chromium 模擬觸控，兩核心軟體光柵化，單次短測約 5.5 秒。畫面為 640×295，結果受排程影響。

|場景|調整前 FPS|頂點光照 FPS|平均幀時間|P95|末幀 Draw Calls|
|---|---:|---:|---:|---:|---:|
|雙人訓練|8.24|12.69|78.8 ms|133.4 ms|17|
|四人自由混戰|8.93|12.82|78.0 ms|116.7 ms|17|

尚未達成 60 FPS 實測目標。未驗證 iPhone、實體 GPU、弱網及長時間耗電。下一輪優先量測手機 GPU 時間，分區剔除背景、校對角色骨架與接觸軌跡，依原始設定製作精細模型。

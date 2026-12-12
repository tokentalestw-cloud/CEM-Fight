# 6.0 角色辨識與場景深度試作

以 251eada 為基準。從 /?visualHarmony=60 進入。對照組為 /?visualHarmony=41，移除參數即可回到預設。正式站未切換。

[戰鬥骨架同姿勢擷取](evidence/depth-6/poses.jpg) · [選角前](evidence/depth-6/select-41.jpg) · [選角後](evidence/depth-6/select-60.jpg) · [草坪前](evidence/depth-6/combat-41.jpg) · [草坪後](evidence/depth-6/combat-60.jpg) · [四人混戰](evidence/depth-6/inspectalpha.jpg)

- 阿祥、福哥與小雲原戰鬥頭部相對頸部支點分別放大 12%、10%、11%。修正小雲原圖切片的頭髮、手指、平板及孤立分子。沿用動作、判定與角色身高設定。只作用於支援骨架的動作，回退 Atlas 時比例仍可能切換。
- 以原肖像為參照的 AI 重繪草稿用於頭肩取景，沒有替換戰鬥臉部。袖章字樣有誤，截取範圍避開袖章，待人工核准。三人共用 WebP，下載失敗退回舊圖。取景與本體分開。其餘六人保留既有圖。
- 草坪加入獨立樹枝、風動、落葉和投影。中高品質的繪製場景為骨架角色投射隨動陰影。右鍵區按角色遮擋逐鍵調暗，保留點按。
- 尚缺原生高解析全身、表情分件、獨立髮束動畫及其他地圖的前景。未驗證實機或所有造型穿模。連線沿用既有換裝開關。

## 回歸

使用 localhost 3000、Chromium 手機模擬。執行 node --test tests/*.test.mjs、python3 -m unittest discover -s tests，另以 CHROMIUM_PATH=/usr/bin/chromium 執行 tests 下的 browser-character-depth.cjs、browser-alpha.cjs、browser-portrait.cjs 及 browser-r03-duel-skins.cjs。144 項 JS、6 項 Python 通過。三位各以同樣指令比對前後 150 步的位置、狀態、雙方 HP 與事件摘要，並檢查選角、技能觸控與按鍵遮擋復原。另檢視 667×375 訓練與四人模式，原版雙端換裝及斷線重連測試通過。

[效能原始紀錄](evidence/depth-6/runs.ndjson) 於逐鍵遮擋修正前測得。雙人阿祥與福哥，Canvas 1688×780，畫質 2，每輪約 15 秒。第一輪與其他測試重疊，舊 40.33、新 55.00 FPS。獨立反序重測新 57.75、舊 57.23 FPS，兩者 P95 皆 16.8ms。施放次數不同，短測不能推論提升或手機穩幀。未實測 iPhone。

```sh
CHROMIUM_PATH=/usr/bin/chromium CEM_DEPTH_CAST=1 CEM_BENCH_ACTORS=2 CEM_INTEGRATION_VARIANT=combined CEM_BENCH_QUALITY=2 CEM_BENCH_SECONDS=15 CEM_TEST_RIG=1 CEM_BENCH_HARMONY=60 node tests/browser-wardrobe-endurance.cjs
```

## 6.1 實戰頭身比例

在 60 預覽中覆寫上述 6.0 比例。以原始頸部支點為中心，R01 至 R09 頭部線性倍率依序為 1.30、1.29、1.32、1.29、1.23、1.25、1.28、1.26、1.26。戰鬥身體、腳底、武器及 HUD 肖像不隨頭部放大。訓練場加上 &heads=classic 可比較上一版。僅套用至骨架動作，Atlas 回退限制仍在。

[上舊下新](evidence/depth-6/heads-comparison.jpg) · [九位角色訓練截圖裁切](evidence/depth-6/heads.jpg) · [完整訓練畫面](evidence/depth-6/training-heads.jpg)

Chromium 844×390 DPR 2。tests/browser-battle-heads.cjs 驗證九人載入雙骨架、轉左、觸控技能一進入冷卻。修正阿民頸部遮罩後複查左右朝向。三人 150 步比較、144 項 JS、阿民和薇薇雙端換裝重連通過。本次未重測 FPS，尚未完成所有動作與服裝的逐格驗收。

## 6.2 倒地與起身裁切

原本的骨架畫布固定向左保留 110 像素。角色倒下時，頭部或鞋子會超出邊界。依九人的動作範圍配置獨立畫布和局部原點，沿用 6.1 頭身比例與世界座標。另修復小萱植物術典的取景，背景快取納入鏡頭位置。

- [福哥重擊小雲，左倒地右起身，上舊下新](evidence/depth-6/knockdown-compare.jpg)。Chromium 訓練場，固定起始位置，重擊後第 9 步倒地與起身畫面，舊版僅換回 b94a38f 的 sandbox.mjs。兩次小雲均剩 450 HP。[完整戰鬥畫面](evidence/depth-6/knockdown.jpg)
- [九人骨架姿勢檢查，左兩欄舊版右兩欄新版](evidence/depth-6/pose-coverage.jpg)。每格適配檢視區，僅用於確認缺角。
- browser-pose-coverage.cjs 逐步驗證 19 套造型共 629 組動作，每種畫布密度各 15,588 次取樣。原生與低解析最少分別留 30 與 18 像素。每套造型搭配一種裝備組合，沒有涵蓋全部裝備排列。
- CEM_DEPTH_CAST=1 執行 browser-nine-rig-integration.cjs，629 組通過，快取和直接繪製畫面平均像素差由 3.83 降至 0。另通過 browser-character-depth、browser-battle-heads、144 項 Node 及 6 項 Python。未實測 iPhone 或重新量測 FPS。

## 6.3 出招、步態與視線

使用 /training/?visualHarmony=60&p1=xiang，追加 &motion=62 可停用本次動作調整。保留 6.1 頭身比例與 6.2 的畫布範圍。

- 以步幅相位帶動重心和衣襬，四位長髮角色小萱、小綺、薇薇及小雲的髮尾局部跟隨，髮根保留在頭部。頭部依前方最近存活敵人的高度與縱深俯仰，限制每模擬步角度，停頓時維持角度。眼睛與表情沒有重繪。
- 以角色既有動作控制前搖末段的轉肩及伸手，阿祥僅在第一斬採用額外的起手銜接。以原本休息姿勢為收招目標，保留空中攻擊的專用回收。未更改伺服器及戰鬥核心。
- 量測基礎骨架的第一擊最後一個收招步到待機的手腕距離，阿祥 55.74 → 2.99、福哥 15.01 → 0.83、小雲 7.65 → 0.43。單位為各自原始素材像素，採用 0.25 骨架比例，未包含其他混合層。只可比較同角色調整前後。
- [慢速對照影片](evidence/depth-6/motion.mp4) 由 tests/capture-follow-through.cjs 擷取訓練場攝影機畫面，左 6.2，右 6.3。使用固定雙人輸入、每位 98 個模擬步，以每秒 15 格播放，為 0.25 倍速。未包含音效，影片播放速率不代表裝置效能。
- 19 套造型、629 種動作與服裝組合，兩種畫布密度各 15,588 步未發生邊界裁切。另執行九人左右轉向及技能觸控、三人 150 步戰鬥一致性測試。Chromium 模擬，未在 iPhone 上測量效能。仍使用既有骨架切片，尚缺獨立髮束和表情圖層，Atlas 回退動作不套用此調整。

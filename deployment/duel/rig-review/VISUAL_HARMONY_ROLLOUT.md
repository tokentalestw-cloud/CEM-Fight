# 視覺 4.0｜兩章十二關驗收

本批擴充竹塹古城的畫風至兩章十二關。開發預覽以 `visualHarmony=1` 開啟新場景。舞台光向、塵色、陰影、反光與 HUD 材質由同一份色彩資料控制。`visualHarmony=0` 提供原版比較。

| 關卡 | 背景 | 戰鬥帶調整 |
|---|---|---|
| 1-1 清華大草坪 | 原場景 | 淡金日光，接地陰影偏右 |
| 1-2 清華小吃部 | 原場景 | 暖窗光從右側照入 |
| 1-3 清華圖書館 | 新繪 | 水池退到場景後方，前區鋪面連續 |
| 1-4 清大梅園 | 新繪 | 花枝、欄杆和亭子留在戰鬥帶後方 |
| 1-5 清大材料館前 | 原場景 | 鋼藍色陰影，沿用玻璃建築 |
| 1-6 台達館前 | 原場景 | 參考棕紅地磚和夕光，保留 HY 與助手原圖 |
| 2-1 竹塹古城 | 上輪新繪 | 平坦石台、左上側光 |
| 2-2 南寮港灣 | 新繪 | 碼頭欄杆及船影移至後方，保留寬闊石台 |
| 2-3 客家山城 | 新繪 | 攤位、燈籠與店面退到可行走區上方 |
| 2-4 神木禁地 | 新繪 | 樹根留在遠景，前區以低對比石土連接 |
| 2-5 晶核工廠 | 新繪 | 弱化環境霓虹，晶核留在後景玻璃艙 |
| 2-6 浮空要塞 | 新繪 | 保留漂浮晶城，收斂地板金線與全場色幕 |

五位校園人物沿用原圖與身份。校狗與松鼠換上透明重繪。第二章十八種一般敵人及 Zephyr-X 均有獨立接入的作戰立繪，三種古城敵人沿用試作新稿。合計 26 種敵人中，21 種有新版立繪。敵人的作戰判定、攻擊軌跡與 Boss 階段沿用原有資料。新敵人為單張作戰立繪，仍缺攻擊、移動、受擊與倒地逐格。

九位研究員及十九套服裝保留原畫與骨骼。左右光向在地面有局部回光及反向陰影。技能沿用各角色獨立形狀和色系，命中近地時以該技能顏色反光。中高畫質最多同時兩個地面反光，色票暫存上限 96 KiB。低畫質與減少動態模式省略反光。大絕保留沿原方向出招與主圖，舞台版收斂主圖亮度、去掉第二張大面積疊圖與全畫面變暗罩。

新場景及 Sprite 的 ImageGen 原稿在 [素材目錄](../../../art-production/visual-harmony/rollout)。工作站可用 `python3 tools/pack_visual_harmony.py` 製作 WebP，或以 `--check` 驗證尺寸與透明覆蓋。八張場景均為單張橫向原畫，分離前景、遠景與場景可破壞件仍待製作。人物逐格的優先缺口為施法手勢、藤根與替身接觸、磁力手指、晶體組合破碎、刀尖與火龍連續動作。各件衣裝實際人物輪廓光還需分件重繪。

## 證據


- [十二關第一章](./evidence/rollout/chapter-1.jpg) · [十二關第二章](./evidence/rollout/chapter-2.jpg) · [兩章 Boss 階段](./evidence/rollout/bosses.jpg)
- [第二章其餘敵人波次](./evidence/rollout/enemy-waves.jpg)
- [十二關同輸入影片](./visual-check.html?clip=harmony-rollout-stage-tour) · [九位研究員技能影片](./visual-check.html?clip=harmony-rollout-xiang)
- [R01–R03 技能定格](./evidence/rollout/skills-1.jpg) · [R04–R06 技能定格](./evidence/rollout/skills-2.jpg) · [R07–R09 技能定格](./evidence/rollout/skills-3.jpg)
- [R01–R03 服裝](./evidence/rollout/skins-1.jpg) · [R04–R06 服裝](./evidence/rollout/skins-2.jpg) · [R07–R09 服裝](./evidence/rollout/skins-3.jpg)
- [667×375 草坪](./evidence/rollout/mobile-667.jpg) · [812×375 南寮](./evidence/rollout/mobile-812.jpg) · [844×390 要塞](./evidence/rollout/mobile-844.jpg)
- [27 招事件及結束生命值](./evidence/rollout/parity.json)

## 回歸測試

- JavaScript 107 項、Python 2 項皆通過，包含兩章舞台資料、角色招式及環境素材。
- 瀏覽器渲染十九套服裝的 629 個狀態樣本。每套重跑普通攻擊、格擋、擊倒與三招技能，事件比對一致。[服裝對照索引](./evidence/rollout/skin-catalog.json)
- 兩章各六關在純輸入模擬中通關。第二章依序進入 Boss 第 2、3 階段。兩組用自然 HP、能量及冷卻。影片中的 HY 援軍和 Zephyr-X 最後階段另用指定條件擷取。
- 線上雙端本機瀏覽器驗證服裝交換與重連。WebSocket 回歸完成建房、移動、攻防、KO 及斷線。
- 三種橫向觸控尺寸均以桌面 Chromium 點按技能並確認冷卻。沒有實體 iPhone 與 GPU 記憶體數據。

擷取及圖片拼版指令可重跑。用 `CEM_TEST_URL=http://localhost:3000 CEM_EVIDENCE_DIR=/tmp/cem-rollout node tests/capture-visual-harmony.cjs --rollout --mobile`，再執行 `python3 tools/visual_harmony_evidence.py /tmp/cem-rollout`。影片以 60 Hz 模擬，每兩格擷取一次後用 30 FPS 編碼。

## 桌面效能

Canvas2D 1688×780，原生骨骼工作緩衝。使用同一套逐模擬格輸入、同角色配置及換裝間隔，基準與新版各取 45 秒。2 人的兩輪均施技 30 次，4 人施技 58／59 次。每輪切裝 10 次。45 秒初測與四人反向次序複測分開解讀。

| 45 秒 | 平均 FPS | P95／P99 | 逾 33.34 ms | JS heap 首末 |
|---|---:|---:|---:|---:|
| 2 人原版 | 38.08 | 50.00／50.10 ms | 363 幀 | 8.13 → 8.28 MB |
| 2 人新版 | 57.67 | 16.80／33.40 ms | 45 幀 | 7.87 → 7.80 MB |
| 4 人原版 | 35.38 | 50.00／50.10 ms | 411 幀 | 10.45 → 6.90 MB |
| 4 人新版 | 54.90 | 33.30／33.40 ms | 88 幀 | 8.72 → 8.20 MB |

Atlas 解碼估算為 2 人 13.23 MB、4 人 26.80 MB。JS heap 採首末瞬間樣本。65% 工作緩衝實驗依上一輪結果維持預設關閉。[45 秒原版](./evidence/rollout/profile-baseline.jsonl) · [45 秒新版](./evidence/rollout/profile-harmony.jsonl)

四人以相反順序各重跑 30 秒後，原版／新版平均為 40.79／44.94 FPS，P95 均為 33.40 ms，P99 為 66.70／50.00 ms，逾 33.34 ms 有 217／168 幀。新版在兩輪都減少慢幀，平均幀率的差距隨環境波動，仍未能證實穩定 60 FPS。場景取清華大草坪，不能用來推估十二關的最差效能。[複測原版](./evidence/rollout/profile-reverse-baseline.jsonl) · [複測新版](./evidence/rollout/profile-reverse-harmony.jsonl)

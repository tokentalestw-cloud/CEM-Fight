# Blender 研究員模型

R01 至 R09 的遊戲資產在 `assets/researchers/<id>.glb`。每人各有一套 47 骨的骨架，分成服裝與配件、立繪布料、臉部三個材質區。選角與戰鬥共用 GLB。只有需要顯示該研究員時才載入，兩個玩家選同一人時會各自控制一套骨架。角色頁可拖曳旋轉，點「看細節」可放大。網址加上 `?models=classic` 可對照舊版 3D。模型尚未載入或載入失敗也會使用舊版。2D 模式及劇情敵人繼續使用既有資產。

## 九人共用的角色細節

- R03 保留獨立正面畫稿、眼鏡、髮型、完整模型與表情圖集。其餘八人使用原角色立繪衍生的 AI 正面參考，分別位於 `tools/blender/faces`，每張為 418 × 418。AI 推估的五官、側面和背面尚待原作者確認。原始 2D 立繪保留。
- `xiang.py` 保留各人的臉寬、下顎與鼻樑參數及對位點。遊戲端使用 `assets/researchers/cast-expressions.webp` 作為眼瞼與口型，九宮格依編號排列，跳過 R03。兩張表情圖集均按需載入。更換貼圖需同時檢查 `expressions.mjs` 的像素座標。八人 GLB 包含獨立基礎貼圖及四個形態鍵，額外表情貼圖在遊戲執行時才套用。
- 兩手各有 14 根指骨。持劍、雙刃及盾牌的手指鏈連到對應的 Gear 骨，拳頭與施法手指連到 Hand 骨。進入 `/characters/?fighter=fu&grip=1` 即可檢查，將 fu 改成對應角色 ID 可更換角色。
- 更新 GLB 後，以 meshoptimizer 0.24.0 執行 `node tools/blender/arena-lod.cjs` 同步戰鬥用索引，再執行 `node --test tests/*.test.mjs`、`node tests/browser-blender.cjs` 與 `node tests/browser-cast.cjs`。最後一項逐人使用戰鬥指令，檢查傷害、出招表情與光軌。可用 CEM_TEST_URL 指定站點，CEM_CAST_SHOTS 指定已建立的截圖資料夾。

## 重建與編輯

在專案根目錄使用 Node.js 和 Blender 4.3.2 執行下列命令。產生器會重寫所選角色的 GLB，請先保留手工修改版。

```sh
node tools/blender/identity.mjs /tmp/heads.json
blender -b --factory-startup -t 2 --python-exit-code 1 --python tools/blender/cast.py -- /tmp/heads.json /tmp/CEM-Researchers.blend
```

命令最後附加角色 ID，例如 `xiang`，可單獨輸出。九人檔以橫列排開，GLB 在位移前匯出。從九人檔手動匯出單一角色時，將該角色的骨架物件位置歸零，選取骨架和子網格，保留蒙皮、頂點色及 UV。模型原點在地面，Blender 的 -Y 方向匯出為 Three.js 的 +Z。骨骼名稱與材質後綴須保留。遊戲的動作由 `deployment/duel/astra/blender.mjs` 依狀態與有效幀即時驅動，沒有把遊戲動作烘焙成 Blender Actions。

## 初版圖像與限制（歷史紀錄）

- `assets/<id>_portrait.png` 是臉部依據。以近側眼睛、鼻子和嘴唇的像素定位補償斜視角，另一側使用鏡像近似。既有臉部基礎網格、髮束與眼鏡由 identity.mjs 取得，服裝、四肢、裝備和骨架由 Blender Python 產生。
- `assets/<id>_idle.png` 對應外衣、袖子、褲管和鞋面。裁片範圍共用 reference.mjs。背部、遠側五官和被遮住的衣物僅能推估，沒有完整正側背圖。表情目前固定，頭髮沒有獨立動力學，長衣擺仍可能在大幅轉身時穿插。
- GLB 未使用 Draco。匯出器可能提示缺少可選壓縮庫或貼圖材質未用頂點色。以實際 GLB 的色彩、權重、貼圖和引擎展示驗收。

## 驗證

先執行 `CEM_DUEL_CORE=shared PORT=3000 python3 deployment/server.py`。另開終端，以 Playwright 與 Chromium 執行下列命令。

```sh
node tools/blender/review.cjs /tmp/lineup.jpg
node tools/blender/review.cjs /tmp/views.jpg xiang
CEM_BLENDER_SHOT=/tmp/attack.jpg node tests/browser-blender.cjs
CHROMIUM_PATH=/usr/bin/chromium node tests/browser-astra.cjs
CHROMIUM_PATH=/usr/bin/chromium node tests/browser-live-release.cjs
```

第一組工具以遊戲模型和選角燈光輸出對照圖。測試會檢查九個模型在 18 個狀態的骨架矩陣、待機接地、出手位移、同角色雙實例及訓練場傷害。這些數值無法取代人物相似度的視覺審核。

## R03 正面肖像版

R03 使用自己獨立的頭部模型。建模入口在 `tools/blender/xiang.py`，使用同目錄下的 1254 × 1254 正面插畫 `xiang_front.png`。插畫由使用者提供的兩張參考照片生成，不含眼鏡，鏡框、鏡腳和鼻橋在 3D 中獨立建模。髮束、耳朵、鼻子、下顎與兩側臉頰由不同截面及曲線塑形。僅對 R03 使用這套建模資料，沿用原有 Head 骨骼、身體、服裝與動作。未將二維肖像改成新圖。其他八位研究員沿用原來的素材。

```sh
node tools/blender/identity.mjs /tmp/r03-identity.json
blender -b --factory-startup -t 2 --python-exit-code 1 --python tools/blender/cast.py -- /tmp/r03-identity.json /tmp/R03-Xiang.blend xiang
```

開啟 `/characters/?fighter=xiang&detail=1` 可以直接旋轉檢查。開啟 `/training/?p1=xiang` 可使用既有戰鬥動作。初版頭部使用固定笑容，側面與後腦為美術推估。Blender 檔封裝插畫原檔及服裝圖，遊戲 GLB 匯出時使用 JPEG 品質 95。公開發布之前請確認肖像使用範圍。

### R03 第二版

追加正面與俯視參考後，改用短瀏海、獨立細圓框和鼻托，依新插畫重新校準瞳孔、眉線、鼻尖和微笑的位置。頸部在 Head 和 Spine 之間分配權重。原本的選角縮圖、動作控制和戰鬥數值維持不變。第二版保留於本機 Git 分支 `backup/r03-portrait-v2`。前一版保留於本機 Git 分支 `backup/r03-portrait-v1`。

### R03 第三版 · 戰鬥表情

沿用第二版的肖像、頭髮、眼鏡與骨架。臉部網格新增四個形態鍵。遊戲用同一份 1254 × 1254 WebP 圖集替換眼睛和嘴巴的局部細節。這些表情是依據肖像繪製的演出，沒有使用真人動作捕捉。

- 在 `/characters/?fighter=xiang&detail=1` 點左下「表情」，依序停在微笑、專注、出招、受擊及眨眼。左右拖曳可旋轉，再點一次恢復自動播放。右下可回到全身構圖。
- 在 `/training/?p1=xiang`，戰鬥表情直接使用狀態、招式時間與模擬幀數。共用材質與圖集，每個角色各自持有形態鍵權重。圖集無法載入時沿用原來的微笑。角色選單與實戰不修改傷害、碰撞或同步資料。
- Blender 4.3 使用上方指令生成檔案。在材質預覽中選取 `xiang • costume`，進入網格資料的 Shape Keys。滑桿 `Focus` 控制專注，`Blink` 控制閉眼，`Kiai` 控制喊招，`Flinch` 控制受擊。所有值為零時呈現微笑。逐一檢查時將其他值歸零。圖集已打包，標準驅動器會同步材質。遊戲採逐像素遮罩，Blender 使用頂點遮罩，過渡細節略有不同。
- GLB 內含網格形變和基礎肖像，獨立檢視器不會自動套用遊戲的局部表情材質。發佈時須一併使用 `assets/researchers/xiang-expressions.webp` 及 `deployment/duel/astra/expressions.mjs`。正面插畫的五官位置與圖集互相對應，換圖需要重新對位。
- 執行 `node --test tests/expressions.test.mjs` 檢查時序和匯出資料。啟動遊戲後用 `node tests/browser-blender.cjs` 驗證同角色多實例、實際攻擊、切換特寫及缺圖回退。

### R03 第四版 · 背面與手部

第四版沿用第三版的肖像和表情。後腦和頸側增加兩層收尖髮束。連帽領口有內襯、褶線和反光滾邊。背部加上肩帶扣具、立體徽章和 CEM LAB 字樣。兩片外套下襬沿用 Hem_L 和 Hem_R，跟隨跑步與攻擊。左右手的指節沿著握柄彎曲，拇指包覆握柄。各指隨手骨一起移動，沒有獨立手指動畫。

3D 戰鬥中，研究員與敵人以腳底為基準縮至原來的 90%。這是客戶端顯示設定，不改變 Blender 檔案尺寸、選角模型、攻擊判定或網路傳輸。前一版保存在本機 `backup/r03-portrait-v3`。

### R03 第五版 · 握柄與手指

在 `/characters/?fighter=xiang&grip=1` 直接檢視右手。右上按鈕可切換左手或回到全身，左右拖曳可旋轉特寫。特寫使用同一個 Attack1 動作，採每秒 9 個模擬幀慢放，啟用減少動態效果時停在接觸姿勢。

保留第四版的 19 根身體與裝備骨骼，兩手各加 14 根指骨，共 47 根。每根長指分三節，拇指分兩節。右手指骨綁定 Gear_R，沿劍柄方向分布，腕甲沿用 Hand_R。左手指骨屬於 Hand_L。動作由 Three.js 的 Rig.hands 依預備、揮擊、防禦、移動及受擊等姿勢控制。Blender 檔提供可編輯的骨架、材質與權重，動作由遊戲驅動，沒有烘焙成 Blender 動畫片段。其他八名研究員保留原骨架。

執行 `node --test tests/visibility.test.mjs` 可檢查 GLB 骨架階層及非零權重，`node tests/browser-blender.cjs` 可檢查左右手收放、劍柄接點、角色頁和訓練場。第四版保留在本機分支 `backup/r03-portrait-v4`。

# R01 福哥換裝試作

[共用換裝編輯器](index.html?fighter=fu)與訓練入口 `/training/?r01rig=1`。訓練設定開啟「沙盒骨骼」後可切換橘黑戰鬥服和救援長背心。戰鬥服保留核准圖片的頭臉、眼鏡、外套及手套；救援版使用新的反光長背心、分岔下擺、胸前拉鍊與工具袋覆層。兩套皆為切片原型，可共用徒手外觀。

## 狀態相容性

| 類別 | 狀態 | 兩套服裝 |
|---|---|---|
| 地面 | Idle、Walk、RunStart、RunLoop、RunStop、Turn | R01 骨架姿勢；步態使用速度及步相 |
| 空中 | JumpStart、JumpRise、JumpApex、JumpFall、Landing | R01 骨架姿勢；保留引擎跳躍高度 |
| 普攻 | Attack1、Attack2、Attack3、HeavyAttack、AirAttack、DashAttack | 各有拳擊姿勢與原本引擎時序 |
| 技能 | Skill1、Skill2、Skill3 | 以原本技能時序驅動拳勢 |
| 防禦 | GuardStart、GuardLoop、GuardHit、GuardBreak、Dodge | 同一套徒手骨架 |
| 受擊與戰果 | HitLight、HitHeavy、Launch、AirHit、Knockdown、GetUp、Victory、Defeat | 同一套徒手骨架；倒地與起身仍待正式製作 |

兩套各 33 狀態已在 Chromium 切換預覽。實戰驗證同一個普攻命中 12、格擋 4（均第 8 tick）、揮空無命中，與 Atlas 相同。畫面比對為原型級；左／右衣物內層、拳套轉向貼圖、肘膝內側、背心跨腿及布料慣性仍需逐格正式美術驗收。

R03 另增加後手腕和外套內側的局部補片，並收斂冒險披風的擺幅。補片仍取自核准圖的鄰近材質，獨立後手掌、外套背面及精確披風遮擋仍缺正式素材。

## 目錄發佈與隔離房間

本機匯入的 PNG、JSON 由瀏覽器預覽。目錄新增則需先在開發分支提交 PNG、manifest 與角色 catalog，執行 `node tools/validate_r03_skins.mjs`，再用編輯器檢查 33 狀態、圖層、接縫和命中一致性。最後在啟用 `CEM_DUEL_COSMETICS=1` 的隔離伺服器用兩個瀏覽器測試 `/duel/?cosmetics=1`，驗證雙方顯示、無效 ID 回退及重連。房間只同步角色目錄允許的外觀 ID。加入或建房時讀取該角色的本機選擇；重連沿用房間既有選擇。

## 順序五分鐘效能基準

使用 Playwright 控制 headless Chromium、844×390／DPR 2、Canvas 2D。先完成雙人，再開始四人。兩組均經自由對戰正常入口，持續交替輸入，測試腳本把血量補滿以維持場上人數。測試為既有 Atlas 對戰場景基準，3D GPU 記憶體、完整骨骼多人壓力及 iPhone 實機另待量測。錄影在兩輪都結束後才開始。

| 場上人數 | 秒數 | FPS | P95／P99 幀時間 | >33.34 ms | JS heap 起／終 | 名冊 Atlas RGBA 估算 | 模擬 tick |
|---|---:|---:|---:|---:|---:|---:|---:|
| 2 | 300.141 | 54.58 | 33.30／50.10 ms | 611 | 3.86／6.55 MB | 21.11 MB | 17,972 |
| 4 | 300.156 | 59.71 | 16.80／16.80 ms | 36 | 3.67／5.43 MB | 37.09 MB | 18,004 |

雙人階段有其他短時自動化驗證共用執行環境，因此不能從這組資料判定四人場景較快，也不能以兩次 heap 取樣判定是否存在記憶體洩漏。Atlas RGBA 只計算名冊已載入的去重貼圖。

[原始 NDJSON](evidence/wardrobe-endurance.ndjson)。重跑使用 `CHROMIUM_PATH=/usr/bin/chromium node tests/browser-wardrobe-endurance.cjs`。可用 `CEM_BENCH_SECONDS` 設定不同取樣時間。

[正常速度影片](evidence/r01-normal.mp4)與[四分之一速度影片](evidence/r01-quarter.mp4)使用相同的瀏覽器 Canvas 實際渲染畫格，每個模擬 tick 擷取一次。內容為兩套服裝的三段普攻、重拳與兩個技能，由審查頁時間軸播放。

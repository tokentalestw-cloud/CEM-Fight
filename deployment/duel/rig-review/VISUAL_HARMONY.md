# 視覺統一試作｜竹塹古城

開發分支以正式版 `a87d741` 為基礎。正式版與備份分支保留。上次正式部署來自本會話的「請繼續並部署」，已有 [部署驗收紀錄](https://github.com/tokentalestw-cloud/CEM-Fight/issues/1#issuecomment-7570437002)。本輪只推送開發分支。

## 驗收

- 試作入口為 `/solo/?chapter=2&visualHarmony=1`。進入頁面後可換角色，再開始闖關。
- 新舊實戰影片以相同相機與起始站位，依序施放 S1、S2、大絕。[福哥](./visual-check.html?clip=harmony-fu) · [阿祥](./visual-check.html?clip=harmony-xiang) · [小萱](./visual-check.html?clip=harmony-xuan)
- [12 關原版畫面](./evidence/harmony/stage-audit.jpg) · [福哥定格](./evidence/harmony/fu-compare.jpg) · [阿祥定格](./evidence/harmony/xiang-compare.jpg) · [小萱定格](./evidence/harmony/xuan-compare.jpg)
- [844×390 觸控](./evidence/harmony/mobile-844.jpg) · [667×375 觸控](./evidence/harmony/mobile-667.jpg) · [九招前後事件驗證](./evidence/harmony/parity.json)
- 106 項 JavaScript、2 項 Python 測試通過。第二章六關及 Boss 轉階段、19 套造型的瀏覽器回歸通過。共用伺服器的建房、攻防、KO 與斷線通過，低解析度骨骼實驗下兩端換裝與重連通過。手機橫向版面用桌面 Chromium 模擬。兩種尺寸均以觸控實際觸發技能冷卻。

新版舞台為 1672×941 WebP。三種敵人的 Sprite 保留既有玩法、碰撞及時序。前後影片包含第三波，覆蓋竹葉小妖、風城石兵和旋風精靈。所有技能以同一輸入程序播放，戰鬥事件和結束時各角色 HP 一致。場景與新敵人圖延遲載入，原版素材可自動回退。正式玩家可用的 27 招和 19 造型沿用原有行為。

畫風指南見 [ART_BIBLE.md](../../../art-production/visual-harmony/ART_BIBLE.md)。試作目前沒有新的角色正式逐格。其他關卡依第一關美術評審結果再逐步製作。

## 骨骼繪製效能

以既有服裝耐久測試比較相同角色配置、Canvas 1688×780、120 秒、固定裝置像素比、相同按鍵序列及定期換裝。兩人為小萱與小綺，四人再加阿民與薇薇。兩組都啟用既有裁切及靜態背景快取。基準用原生骨骼工作緩衝，實驗以 `rigSurface=low` 將個別角色合成緩衝的邊長設為 65%，遊戲畫面與骨骼座標採相同尺寸。實驗選項預設關閉。

| 配置 | 平均 FPS | 幀時間 P95／P99 | 大於 33.34 ms 幀 | JS heap 首末 | 骨骼工作緩衝 |
|---|---:|---|---:|---|---:|
| 2 人基準 | 54.61 | 33.30／33.40 ms | 239 | 8.36 → 10.51 MB | 7.13 MB |
| 2 人 65% | 56.84 | 33.20／33.40 ms | 148 | 6.76 → 8.39 MB | 3.02 MB |
| 4 人基準 | 43.15 | 49.90／66.60 ms | 789 | 10.29 → 9.35 MB | 14.16 MB |
| 4 人 65% | 38.62 | 33.40／50.10 ms | 967 | 9.46 → 10.43 MB | 5.99 MB |

骨骼工作緩衝約減少 58%。四人慢幀尾端縮短，但平均 FPS 下降，超過 33.34 ms 的幀數增加。這顯示緩衝區大小確實有記憶體成本，無法用縮小緩衝單獨解決四人負載。兩組間實際觸發次數可能隨 AI 及動畫行為小幅變動。JS heap 的首末樣本不足以判斷記憶體長期趨勢。Atlas 解碼估算維持約 13.23 MB／26.80 MB，GPU 記憶體及 iPhone Safari 待實測。

重跑基準時設 `CEM_TEST_RIG=1 CEM_BENCH_FINAL=1 CEM_INTEGRATION_VARIANT=combined CEM_BENCH_SECONDS=120`，執行 `node tests/browser-wardrobe-endurance.cjs`。實驗另外加 `CEM_RIG_SURFACE=low`。[基準原始資料](./evidence/harmony/profile-baseline.jsonl) · [65% 原始資料](./evidence/harmony/profile-low.jsonl)

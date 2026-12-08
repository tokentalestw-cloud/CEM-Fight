# CEM Fight — Chapter 2: Wind City: The Hsinchu Uprising（風城異變・竹塹之戰）

- **Branch**: `feature/chapter-2-wind-city`（完全獨立於正式 `main`／Render 環境）
- **Status**: Playable Beta（可完整遊玩 6 關卡、18 種一般敵人、三階段最終 Boss）

## 1. 本機啟動與測試方式

```powershell
# 啟動本機伺服器
$env:PORT = "3000"
python deployment/server.py
```

- 玩家模式：`http://localhost:3000/solo/?chapter=2`
- Beta Debug 模式（解鎖全關卡 + Boss Phase 1/2/3 直達）：`http://localhost:3000/solo/?chapter=2&betaDebug=1`
- 執行完整自動化測試（91 項）：
  ```powershell
  node --expose-gc --test tests/*.test.mjs
  ```

## 2. 六大關卡與波次設計

| 關卡 | Stage ID | 名稱 | 波次 | 難度倍率 | 背景與動態特效 |
|---|---|---|---|---|---|
| 2-1 | `ch2_stage01` | 竹塹古城・風起迎曦 | 3 波 | 1.00 | 原創迎曦門 WebP + 視差、晨光束、飄動旗幟、竹葉風流 |
| 2-2 | `ch2_stage02` | 南寮港灣・逆風海岸 | 3 波 | 1.10 | 原創南寮港灣 WebP + 旋轉風車、彩箏、海浪微光、海風粒子 |
| 2-3 | `ch2_stage03` | 客家山城・百味妖市 | 4 波 | 1.20 | 原創北埔老街 WebP + 紅燈籠光暈、蒸籠白煙、桐花飄落 |
| 2-4 | `ch2_stage04` | 神木禁地・迷霧森林 | 4 波 | 1.35 | 原創司馬庫斯神木 WebP + 螢火蟲、迷霧、呼吸晶光 |
| 2-5 | `ch2_stage05` | 晶核工廠・失控科技 | 4 波 + 升空轉場 | 1.50 | 原創半導體晶核廠 WebP + 旋轉晶圓環、電弧脈動、浮空升空光柱 |
| 2-6 | `ch2_stage06` | 風城天穹・終極晶核 | 最終 Boss | 1.60 | 原創浮空要塞 WebP + 三階段動態天象、紫色閃電、通關放晴 |

## 3. 正式素材與原型素材明確區分

- **原創生成正式 WebP 素材**：
  - 6 張高解析度 1280×720 關卡背景（`assets/chapter2/backgrounds/stage01..06/bg.webp`，總計 ~880 KB）
  - 1 張透明去背最終 Boss「天晶風皇 Zephyr-X」立繪（`assets/chapter2/boss/zephyr_x.webp`，81 KB）
- **可熱替換之原型／程式化素材**：
  - 18 種一般敵人目前使用獨立造型、色彩、武器與動作的程式化繪製（[chapter2-stage.mjs](file:///c:/Users/a2132/Documents/CEM%20Fight/deployment/duel/training/chapter2-stage.mjs)），可於 `CH2_ENEMIES` 的 `assetRef` 隨時掛載逐幀 WebP Sprite Sheet，無需修改戰鬥邏輯。
  - 6 首關卡配樂與 Boss 三階段動態音樂目前為原創 WebAudio 合成配樂（[chapter2-audio.mjs](file:///c:/Users/a2132/Documents/CEM%20Fight/deployment/duel/training/chapter2-audio.mjs)），未來可直接替換為正式 `.mp3`/`.ogg` 音軌。

## 4. 已知事項與未來改善建議

- 18 種一般敵人後續可逐步補齊逐幀手繪 Sprite Sheet 以與玩家角色畫風完全統一。
- Boss Zephyr-X 後續可擴充獨立出招幀與裝甲碎裂子圖層。
- `chapter2-progress.mjs` 已預留 `ch3Unlocked` 欄位，供第三章無縫銜接。

# CEM Fight Beta 0.3 Animation Production

從 `feature/combat-evolution` 的 `61f6a12` 建立 `feature/animation-production`。正式 Render 沿用原有分支，共用戰鬥規則及伺服器權威判定保持原配置。

- `deployment/duel/animation-studio/` 提供素材匯入、透明區裁切、逐格編輯、時間軸、錨點、事件、同畫面比較、本機版本及多頁 atlas 工作檔。
- `tools/import_animation.py` 驗證素材，能將匯出的工作檔安裝為 lossless WebP atlas 和遊戲的視覺 manifest。`training/clips.mjs`、`animator.mjs` 用同一個播放介面解析已審核的逐格素材與既有骨骼姿勢。正式剪輯目前未納入 manifest。
- `training/render.mjs`、`vfx.mjs` 使用實際角色 quad 座標串起有效段的新畫格末端，接上既有特效池。過載時降低解析度及粒子預算。
- `art-production/` 提供九位角色的資產包與 23 組動作規格。每位包含 216 格的待製作清單。角色專屬招式依核准造型和實際玩法描述。
- `tests/` 新增時間軸、裁切、分頁、實際 quad、工具操作、效能路徑與載入量測。

本輪交付的是可作業管線、製作包與渲染改善。正式角色畫格、獨立終極演出選擇器、第三方蒙皮 runtime、場景分層美術、反射和 iPhone 實機驗收尚待完成。

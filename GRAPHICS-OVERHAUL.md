# CEM Fight Graphics & Combat Overhaul 2.0

## Phase 0 診斷

以 Alpha `85e8a0e` 建立本機備份分支 `backup/pre-overhaul-2`，並在 `graphics-combat-overhaul-2` 開發。基準測試 27/27 通過。原版使用單張 Canvas 2D 每幀繪製整張場景、角色、幾何特效及 HUD，DPR 同時受畫質及 150 萬像素上限限制。固定 60 Hz 戰鬥與 rAF 插值已存在；本次沿用。原版所有角色動畫在開頁時載入，缺少 atlas 與對應武器錨點。R03 有 17 張原有獨立戰鬥姿勢，R01 11 張，其他各 2 張，統計排除肖像和設定圖。各技能可重用姿勢，重用不增加獨立幀數。多數動作以固定姿勢呈現。

保留原 WebSocket 伺服器的獨立戰鬥規則。GPU 遷移以角色專用圖層為界，場景、技能與 HUD 仍可使用 Canvas 2D；WebGL 建立失敗、資源超界或 context lost 時逐幀回退 Canvas 2D。此拆分保留模擬及開發工具，並允許實測軟體與硬體渲染差異。

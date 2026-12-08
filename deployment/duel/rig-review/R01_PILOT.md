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

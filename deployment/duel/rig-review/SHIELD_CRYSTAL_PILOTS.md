# R02 阿盛與 R04 阿棋換裝試作

| 研究員 | 服裝 | 體系 |
|---|---|---|
| R02 阿盛 | 核准圖軍綠重盾切片、軍綠防衛重甲原型 | 寬肩、較低重心。實體盾為獨立裝備圖層，跟隨前手；以盾推、橫揮、沉肩盾撞、重盾突擊與盾反驅動 |
| R04 阿棋 | 核准圖紫金陣法服切片、分岔紫金長袍原型 | 長手臂、前手施法、後手法書。法書為獨立裝備圖層；晶體由既有角色技能特效管理 |

兩位皆使用核准角色圖中的頭臉、髮型與眼鏡。重甲與長袍的覆層由原型腳本繪製，服裝、裝備、技能特效及戰鬥資料各自管理。這一輪未更改技能傷害、受擊判定或原技能 VFX。裝備為目錄鎖定的重盾／法書，未建立裝備替換款。

## 動作相容性

| 類別 | 狀態 | R02／R04 |
|---|---|---|
| 地面 | Idle、Walk、RunStart、RunLoop、RunStop、Turn | 兩套都使用角色專屬骨架與共用步相 |
| 空中 | JumpStart、JumpRise、JumpApex、JumpFall、Landing | 兩套都保留引擎的跳高與特殊姿勢 |
| 普攻 | Attack1、Attack2、Attack3、HeavyAttack、AirAttack、DashAttack | 採盾或法術的角色動作；使用原本的引擎時間窗 |
| 技能 | Skill1、Skill2、Skill3 | 使用角色動作；特效走既有戰鬥事件 |
| 防禦 | GuardStart、GuardLoop、GuardHit、GuardBreak、Dodge | 共用骨骼及目前服裝 |
| 反擊 | GuardCounter | R02 可獨立預覽；實戰使用盾反資料。R04 維持原技能表 |
| 受擊與戰果 | HitLight、HitHeavy、Launch、AirHit、Knockdown、GetUp、Victory、Defeat | 兩套共用角色骨架姿勢 |

訓練入口為 `/training/?r02rig=1` 或 `/training/?r04rig=1`。在訓練設定啟用沙盒骨骼。編輯器使用 `?fighter=sheng`、`?fighter=qi`。服裝新增沿用共用編輯器與 JSON 驗證流程，正式目錄安裝才可使用隔離房間同步。

待補正式素材包括 R02 盾內壁及手背、肩甲內側和背後圖層，R04 法書側面及分離手掌、外袍背面、披衣穿插遮罩。兩位仍需要逐格接縫與剪影的正式美術審查。其餘研究員依上一輪審查維持原版。

## 本輪驗證

R02 的兩套共 68 項狀態，R04 的兩套共 66 項狀態，皆在 Chromium 比對畫面。R02 實戰與 Atlas 都在第 10 tick 命中 14、格擋 4，R04 都在第 8 tick 命中 9、格擋 3，兩位揮空均無命中。兩位的匯入／編輯／匯出可重現相同畫面；兩個獨立瀏覽器驗證 R02／R04 房間的外觀白名單、回退與重連。觸控驗證使用模擬瀏覽器。

- [實戰截圖](evidence/shield-crystal-training.jpg)
- R02 [正常時間軸](evidence/r02-normal.mp4) · [0.25 倍時間軸](evidence/r02-quarter.mp4)
- R04 [正常時間軸](evidence/r04-normal.mp4) · [0.25 倍時間軸](evidence/r04-quarter.mp4)
- [R01／R03 五分鐘實際骨骼效能](ACTUAL_RIG_PERFORMANCE.md)

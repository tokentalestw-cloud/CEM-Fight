# 第二章敵人美術與 PvE 連擊倒地

普通敵人於 72 tick 內累積 3 點倒地，精英於 120 tick 內累積 5 點，兩章頭目於 150 tick 內累積 6 點後只硬直 24 tick。重擊 2 點，每次施放只可貢獻一次。格擋、落空、持續傷害與延遲反應不累積，傷害遵循原有規則。風城石兵、招潮蟹與古木之靈為精英。傷害數字、技能冷卻和 PvP 規則維持原值。

倒地 90 tick，起身 21 tick，期間停止輸入及攻擊並排除一般攻擊框。起身後有 12 tick 無敵、42 tick 韌性保護。倒地會結束當前定身，持續傷害可正常結算至死亡。切波沿用既有投射物與誘餌清理。數值為試玩的初始調校。

## 實戰驗收

- [第一章松鼠與校狗](evidence/pve-poise-chapter1.jpg) · [竹葉小妖舊版](evidence/pve-poise-before.jpg) · [新版雙短刃命中格](evidence/pve-poise-after.jpg)
- [正常速度](evidence/pve-poise-normal.mp4) · [0.25 倍](evidence/pve-poise-quarter.mp4)。左舊右新，兩側均在實戰引擎中由 AI 出招，開始前固定間距以重現普攻。
- [來源素材接觸表](evidence/pve-enemy-source-sheet.jpg)。第一章使用 assets 下的 enemy-* 素材，奇怪人物已有獨立出拳姿勢，其餘多為單張。HY 續用原圖集。
- Chromium 932×430、Canvas 2D、同一攻擊格停留後取 120 個 rAF。舊版約 60.00 FPS、P95 16.8 ms，新版約 60.00 FPS、P95 16.7 ms，兩者超過 33.4 ms 均為 0。屬桌面短時繪圖檢查，未量測 iPhone、GPU 時間或長時效能。
- ImageGen 依原始竹葉小妖重繪雙短刃。單長刃候選因武器不符淘汰。新增圖 768×548、約 136 KiB，RGBA 解碼預算約 1.61 MiB。素材隨竹葉小妖預載，只在 Attack1 首個有效窗口切換，維持原判定框；缺檔回退原圖。
- 全套 108 JS、2 Python 通過。兩章各六關均以純輸入自然通關。瀏覽器驗證第二章六場景、三種橫向畫面、同時走位與施招、觸控取消／失焦／旋轉、雙端共享技能與造型重連。既有技能矩陣驗證九位研究員、27 組技能。未逐一重跑所有造型的實機驗證。

## 美術缺口

第二章原有 18 種普通敵人及 Zephyr-X 皆為單張。本次新增竹葉小妖獨立命中格 1 張，完整替換 0 種。竹葉小妖餘下動作待製；其他 17 種保留占位圖。

交付規格採面右透明 RGBA PNG，原生畫格高 512–768 px，頭目 1024–1536 px。同動作統一畫布、腳底原點，附重心、手部、武器尖端及接觸點。通用動作需求為 idle 4、walk 8、attack1 8、skill1 8、hit 3、launch 3、fall 3、down 2、getup 4、death 4 格。飛行物改用 hover，陰影留在地面。風光與武器投射物獨立輸出，圖集保留 2 px 邊緣延伸，按遭遇載入。

| 路徑（assets/chapter2/enemies/） | 既有尺寸 | 待製作的辨識重點 |
| --- | --- | --- |
| ancient_tree_spirit.webp | 291×369 | 樹皮與根系承重，重踏時根尖著地 |
| bamboo_imp.webp | 441×407 | 草帽、葉斗篷、雙短刃；先補第二刀與收招 |
| cleanroom_android.webp | 287×331 | 無塵服外殼、能量臂射擊 |
| fiddler_crab.webp | 352×318 | 甲殼磨損、大螯偏重與橫步 |
| glass_chimera.webp | 306×345 | 折射、稜角、四足剪影 |
| kite_phantom.webp | 374×365 | 布面、竹骨、尾帶與墜落 |
| leopard_cat_assassin.webp | 378×348 | 石虎斑紋、低姿態及躍擊 |
| meatball_mimic.webp | 259×302 | 食材表層、蓄勢壓縮畫格 |
| mudskipper.webp | 343×329 | 濕潤魚皮、泥地突進及甩尾 |
| noodle_yokai.webp | 302×332 | 布狀衣身與麵束、長短觸點 |
| patrol_drone.webp | 354×230 | 機身轉子、受擊失速與落地 |
| persimmon_sprite.webp | 304×307 | 柿皮、葉冠、投擲手勢 |
| rainbow_barbet.webp | 381×252 | 五色鳥羽、翼展和啄擊 |
| stone_guardian.webp | 311×373 | 石材裂紋、長柄兵器和重收招 |
| tea_sorcerer.webp | 271×349 | 茶葉、斗笠、杖端與施法手勢 |
| tung_fairy.webp | 316×301 | 桐花花瓣、葉脈與下墜 |
| wafer_sentinel.webp | 289×323 | 晶圓虹彩與盾板破損 |
| wind_sprite.webp | 319×337 | 風帶、衣袂和清楚受擊輪廓 |

Zephyr-X 現為 assets/chapter2/boss/zephyr_x.webp 單張 556×618。需獨立三階段過渡、重斬、旋風斬、地震、衝刺、風刃、核心曝露、韌性突破與死亡圖組。保留頭盔、裝甲與核心位置。

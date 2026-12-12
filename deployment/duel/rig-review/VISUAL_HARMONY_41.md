# CEM Fight 視覺 4.1｜場景精修與獨立動作圖

開發預覽用 `/solo/?chapter=2&visualHarmony=41`。比較用 `visualHarmony=1`，開啟原 4.0 的呈現。兩種呈現共用關卡、玩家輸入、AI、碰撞、血量、敵人霸體與勝負狀態。

## 素材與實作

| 素材 | 新增 | 實際用途 |
|---|---:|---|
| 清華校園背景 | 4 | 大草坪、小吃部、材料館、台達館。草坪及建物留在戰鬥帶後方，陰影、腳底和地面反光依舞台主光處理。累計兩章十二關都有新版背景。 |
| 校園敵人作戰立繪 | 5 | 單車管理員、奇怪人物、HY、George、TR。累計 26／26。HY 的全身新圖用於待機與 HUD，沿用原招式圖和正式攻擊時序。George 保留敞篷電動車、TR 保留發射器。 |
| 竹葉小妖姿勢 | 4 | 攻擊有效格、受擊、倒地、起身。來源是各自獨立的全身圖。以既有動作狀態及攻擊有效窗切換，世界座標與腳底支點相同。 |
| 竹塹古城透明竹葉層 | 1 | 與原背景分開繪製。僅畫面上緣兩角獨立漂移。低畫質關閉這個額外層。 |
| 技能關鍵圖 | 16 | 根系冒出、伸展、束縛與散開；結晶聚合及破碎；巨掌張開至握拳；藍刀光出現至消散；火龍在三種體態間切換。使用原本命中或技能座標及時序。 |
| 施法及衣裝 | 4 位動作調整 | 小綺、阿民、薇薇、小雲的既有骨架在前搖、釋放與收招使用獨立肩肘及手腕設定。輪廓光從當前畫出的衣裝透明邊計算，高畫質最多兩位角色，玩家優先。 |

正式角色比例、武器身份和 19 套服裝資料沿用。輪廓光的主光方向在鏡射後仍與舞台一致。96×128 遮罩共用，約 48 KiB。特效 Atlas 1024×880，原始 RGBA 解碼估算約 3.6 MB。低畫質維持原投影、亮度對比及出招方向，省略輪廓光與上緣前景。

獨立 PNG 原稿收入 [4.1 素材目錄](../../../art-production/visual-harmony/4-1)。`python3 tools/pack_visual_harmony_41.py --check` 可核對尺寸、透明度及 16 個特效格。其餘十一關的獨立前中遠分層、敵人的完整移動循環及逐幀連段、替身受擊本體姿勢、角色施法正式逐幀與服裝專屬手繪輪廓光仍待製作。此次竹葉小妖四張是狀態關鍵姿勢，火龍等特效為 3 至 4 個關鍵圖，完整逐格動畫需另外製作。

## 實戰畫面

- [第一章同鏡頭比較](./evidence/harmony-41/chapter-1.jpg) · [第二章同鏡頭比較](./evidence/harmony-41/chapter-2.jpg) · [兩章 Boss](./evidence/harmony-41/bosses.jpg)
- [竹葉小妖四種姿勢](./evidence/harmony-41/bamboo-poses.jpg) · [敵人波次](./evidence/harmony-41/enemy-waves.jpg)
- [十二關正常速度巡覽](./visual-check.html?clip=harmony-41-stage-tour) · [九人技能前後影片](./visual-check.html?clip=harmony-41-xiang)
- [R01–R03 技能及服裝](./evidence/harmony-41/skills-1.jpg) · [R04–R06 技能](./evidence/harmony-41/skills-2.jpg) · [R07–R09 技能](./evidence/harmony-41/skills-3.jpg)
- [服裝組 1](./evidence/harmony-41/skins-1.jpg) · [服裝組 2](./evidence/harmony-41/skins-2.jpg) · [服裝組 3](./evidence/harmony-41/skins-3.jpg)
- [草坪全畫面待機](./evidence/harmony-41/full/audit-1-1-after.jpg) · [火龍全畫面出招](./evidence/harmony-41/full/fu-awaken-after.jpg) · [HY 援軍](./evidence/harmony-41/full/boss-1-phase3-after.jpg)
- [667×375](./evidence/harmony-41/mobile-667.jpg) · [812×375](./evidence/harmony-41/mobile-812.jpg) · [844×390](./evidence/harmony-41/mobile-844.jpg) · [27 招事件驗證](./evidence/harmony-41/parity.json)

原尺寸待機、大絕及 Boss 圖位於 `deployment/duel/rig-review/evidence/harmony-41/full/`。影片以固定 60 Hz 模擬，每兩格擷取一次、30 FPS 播放。比較頁的慢速與逐格控制也可套用。

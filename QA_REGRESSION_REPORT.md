# Combat Evolution 回歸驗收

| 驗收 | 結果 |
|---|---|
| 共用引擎自動化 | 68/68 通過。原有 65 項和新增的側牆與拳／刀附著點測試 |
| 雙瀏覽器全血對戰 | 通過。兩個獨立 Chromium context，正式輸入從 460 HP 打到 0，雙端同步顯示勝敗，離開後重新建房，滿血開始 |
| 房間與斷線 | 通過。建房、加入、位移同步、斷線重連與離開 |
| 自然闖關 | 通過完整流程。指令腳本不改 HP、座標或資源。最終一次執行阿盛在第 9983 tick 通過六關，剩 203 HP。相同腳本的阿祥與福哥到第六關後戰敗 |
| 手機輸入 | Chromium 觸控模擬通過。移動＋跳躍、斜向、觸控取消、反向、失焦、旋轉、拳擊與背景音樂切換 |
| 原有選角與流程 | 通過九張原始肖像、三種橫向尺寸、四人混戰結算與再戰、暫停、雙指操作與取消、訓練重置 |
| 瀏覽器壓力情境 | 通過四人同時放必殺、闖關四敵及極致畫質。持久化配置從訓練套用到闖關 |

全血 KO 腳本在修正側牆推擠前曾停在 285 HP。修正後角色可以維持在同一攻擊路徑而打到 0。自然通關的不同角色結果依戰鬥行為而異，尚未驗收九人都可用同一策略過關。

重跑方式為 `node --test tests/*.test.mjs`、`node tests/natural-campaign.mjs`。使用本機伺服器和 Playwright Chromium，設定 `CEM_DUEL_CORE=shared` 及 `CEM_FULL_KO=1` 執行 `tests/browser-beta.cjs`。效能與行動配置在 `tests/browser-beta-performance.cjs`、`tests/browser-evolution-scenes.cjs` 及 `tests/browser-mobile-recovery.cjs`。

## Beta 0.3 Animation Production

- 分支基準重新執行 68/68。更新後 71/71 通過，加入透明裁切、多頁 atlas 與逐格時間／左右翻轉／實際 quad 測試。
- Chromium 在工作室測試九位研究員、時長編輯、武器末端、事件、儲存版本、播放、倒放、慢速、疊圖、Sprite Sheet 裁切，以及匯出再開啟工作檔。原素材在工具中會觸發原生高度、透明邊緣及腳底偏移警告。
- 匯出四格的既有 R03 攻擊重製樣本在隔離目錄經編譯後，產出可解碼的 RGBA WebP 和四格 manifest。測試樣本沒有安裝到遊戲預覽分支。
- 自然闖關指令再次執行，阿盛六關通關、剩餘 203 HP，阿祥與福哥的同一腳本未擊敗 HY。
- 壓力腳本實際觸發四次必殺與四名同屏敵人。數據以及瀏覽器與 iPhone 的驗證範圍見 `RENDERER_BENCHMARK.md`。

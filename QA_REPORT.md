# CEM Fight Beta 驗收報告

Git 基準 `8273071`。正式 Render 在既有公開版本執行回歸，Beta 以獨立分支在本機及 Docker 驗證。正式站和本機是兩個不同測試目標。本次未將 Beta 合併至正式 Render。

| 驗收 | 正式站 | Beta 本機 | 操作方式 |
|---|---|---|---|
| 首頁五個入口與九位角色介紹 | 通過 | 通過 | 實際導覽、九份人員資料及待機／招式圖解碼 |
| 六個場地與 1v1、2v2、四人混戰 | 通過 | 通過 | 實際選角、進場、移動、暫停、結算及重開。結算使用可控制的 HP fixture |
| 單人六關與 HY | 通過 | 通過 | 逐關觸發轉場、20% 召援、勝負與重開。清場／HP 閾值以 fixture 縮短流程 |
| 九位角色的訓練操作 | 通過 | 通過 | 實際鍵盤輸入普攻、重擊、蓄力釋放、防禦、跳躍、閃避及三招技能 |
| 連線房間 | 通過 | 通過 | 兩個獨立 Chromium context 建立與加入，模擬網路斷開，驗證相同房間重連與傷害同步 |
| 連線 KO／離線勝負 | 通過 | 通過 | 正式舊伺服器使用 WebSocket KO smoke；Beta 由共用引擎測例與各模式結算覆蓋，尚未完成雙瀏覽器 Beta 的全血實戰 KO |
| 手機橫向、多點觸控、失焦及旋轉 | 模擬通過 | 模擬通過 | CDP 斜向＋跳躍、取消、反向與 blur；旋轉為 Chromium viewport 模擬 |
| 本機戰鬥核心回歸 | 基準 63/63 | 65/65 | Node 自動化，涵蓋碰撞、跳躍、窗口、技能事件、九人大絕與 R02 盾反 |

在 Browser suites 的已驗證流程檢查 JS 例外、非預期 request failure 及 HTTP 4xx/5xx。房間重連首輪測試曾等待狀態文案而超時，後續改為核對 WebSocket `rejoined` 回應並在同房再移動和打中對手。Beta 另外修正伺服器重新接管尚未釋放的舊 socket、重連期間的移動殘留與舊憑證連線的輸入；重連失敗有重試上限與返回入口。

共用範圍。Beta Docker 預設 Node 執行與單人、自由對戰、訓練場相同的 `GameLoop`，Python 仍負責房間、WebSocket 和生命週期，透過本機程序 IPC 交換雙方輸入和權威快照。瀏覽器讀取真實狀態、動畫 age、命中事件和投射物資料。既有協定保留，並可切回 legacy 作比對。正式 Render 此次仍使用既有版本。Beta 新核心的生產多房壓力與手機實機仍待測。

Beta Docker 可重建。在雲端 Docker 第一次建置遇到 pip 的代理 CA 信任錯誤；用 Dockerfile 既有 `pip_ca` secret 傳入環境 CA 後，映像建置成功，並驗證健康端點和雙瀏覽器流程。

## 重跑

- `node --test tests/*.test.mjs`
- `node tests/browser-beta.cjs`（Playwright、Chromium、`CEM_TEST_URL`；`CEM_BETA_ONLINE_ONLY=1` 只跑連線）
- `node tests/browser-mobile-recovery.cjs`
- 正式 legacy WebSocket smoke 用 `CEM_TEST_URL=https://cem-fight.onrender.com python tests/duel_smoke.py`
- Docker 建置。需要企業代理 CA 的環境可用 `docker build --secret id=pip_ca,src=/etc/ssl/certs/ca-certificates.crt -t cem-fight-beta-qa .`；一般環境可省略 secret。

商業動畫缺口、效能結果與剩餘風險分別見 [ANIMATION_ASSET_GAPS.md](ANIMATION_ASSET_GAPS.md)、[PERFORMANCE_REPORT.md](PERFORMANCE_REPORT.md)、[DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md)。

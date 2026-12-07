# Beta 開發路線

| 優先級 | 本次已處理 | 仍待驗證或製作 |
|---|---|---|
| P0 | 單人頁首包改用單人文案與隱藏房號欄，修正離開時素材 Promise 回來仍存取舊場。修正接管過期房間連線以及舊 socket 的輸入 | 以多服務實例驗證房間親和性，現有房間與憑證仍在單程序記憶體內 |
| P1 | 共用 JavaScript 戰鬥核心可作為房間權威來源。支援確切狀態、動畫 age、projectile、hitstop 與雙方輸入。重連暫停並可重試；R02 新增適時格擋後的盾反 | 檢查高 RTT、抖動及封包遺失，補獨立的網路回放及伺服器壓測；補 R01/R03 正式原畫 |
| P2 | 渲染監測修正 p95 算法與逐格加總。使用既有特效池、品質分級與預載 | iPhone Safari、橫向 PWA、熱降頻及長時間記憶體；提高四人同場最慢影格穩定性 |
| P3 | 保留九人與六場景原貌 | 依動畫素材表補正式原畫與聲音；等核心穩定後才新增隊伍連攜 |

## 環境

- 開發用共用權威核心，`CEM_DUEL_CORE=shared PORT=3119 python deployment/server.py`。需具備 Node.js 和 requirements.txt。
- Beta Docker 映像包含 Node，預設 `CEM_DUEL_CORE=shared`。若需要暫回 Python 版本，可設 `CEM_DUEL_CORE=legacy` 後重啟。
- 分支以正式站 `8273071` 建立，備份分支為 `backup/pre-beta-qa`。Beta 保留獨立 Git 分支，正式 Render 以現有部署執行回歸。

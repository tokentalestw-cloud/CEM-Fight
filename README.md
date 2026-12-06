# CEM Fight Alpha

CEM Lab 的 2.5D 縱深格鬥遊戲。Alpha 自由對戰支援九位研究員、三檔 AI 及 1v1、2v2、四人混戰。

| 路徑 | 功能 |
|---|---|
| `/` | 遊戲首頁 |
| `/alpha/` | 自由對戰、選角、地圖及結算 |
| `/training/` | 九位研究員、訓練對手、碰撞框與攻擊資料 |
| `/duel/` | 既有線上雙人四位數房 |
| `/solo/` | 既有單人闖關 |
| `/characters/` | 角色介紹 |

本機執行 `pip install -r requirements.txt` 後，用 `python deployment/server.py` 啟動。Node 驗收指令為 `node --test tests/*.test.mjs`。

操作、角色驗收矩陣、Playwright 測試、效能與素材限制見 [Alpha 驗收報告](ALPHA-REPORT.md)。

# OPCG PSA10 前三貴

每天自動從 [SNKRDUNK](https://snkrdunk.com/en/) 抓 ONE PIECE 卡牌 OP-01 以後各彈補充包卡片的 PSA 10 在架最低價，整理成各彈前三貴與合計金額，發佈在 GitHub Pages。

- `scripts/scrape.py`：抓資料，輸出 `docs/data.json`、`docs/history.json`
- `scripts/sets.json`：每彈補充包名稱對照；OP-19 以後會自動偵測，偵測不準時再手動補進來
- `.github/workflows/update.yml`：每天台灣時間 03:37 執行（Actions 頁面也可以手動按 Run workflow）
- `docs/index.html`：網站

價格是當下 PSA 10 在架最低售價（US$，不含運費手續費），不是成交價；沒有 PSA10 在架的卡不列入。

本機執行：`pip install requests beautifulsoup4 && python scripts/scrape.py`

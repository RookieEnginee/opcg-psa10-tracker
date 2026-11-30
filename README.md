# OPCG PSA10 前三貴

每天自動從 [SNKRDUNK](https://snkrdunk.com/en/) 抓 ONE PIECE 卡牌 OP-01 以後各彈補充包卡片的 PSA 10 在架最低價，整理成各彈前三貴與合計金額，發佈在 GitHub Pages。

- `scripts/scrape.py`：抓資料，輸出 `docs/data.json`、`docs/history.json`
- `scripts/sets.json`：每彈補充包名稱對照；OP-19 以後會自動偵測，偵測不準時再手動補進來
- `.github/workflows/update.yml`：每天台灣時間 03:37 執行（Actions 頁面也可以手動按 Run workflow）
- `docs/index.html`：各彈 PSA10 前三貴
- `docs/cards.html`：全卡價格表（PSA10／PSA9／未鑑定，可篩選排序）
- 分層更新：稀有卡每天查，普通卡（C／UC／R）每週日查；手動執行時勾「查全部卡片」可立即全查

價格是當下 PSA 10 在架最低售價（US$，不含運費手續費），不是成交價；沒有 PSA10 在架的卡不列入。

本機執行：`pip install requests beautifulsoup4 && python scripts/scrape.py`

改了 `docs/style.css`、`member.js`、`config.js` 時，請同步更新各 HTML 裡的 `?v=` 版本號，避免瀏覽器用到舊的快取檔案。

**價格地區差異**：GitHub Actions 主機在美國，SNKRDUNK 對美國連線的每個價格都多 US$10（疑似進口相關費用）。`scripts/scrape.py` 的 `REGION_FEE_USD` 會統一扣回，讓價格跟台灣看到的一致。若發現網站價格又跟 SNKRDUNK 差了固定金額，調整這個值即可。

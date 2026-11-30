import re, requests
S = requests.Session()
S.headers.update({"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"})
t = S.get("https://snkrdunk.com/en/trading-cards/881645", timeout=30).text
for w in ["tariff", "Tariff", "duty", "Duty", "customs", "Customs", "import", "Import", "fee", "Fee", "$10", "US $10", "include"]:
    for m in list(dict.fromkeys(re.findall(r'.{0,80}' + re.escape(w) + r'.{0,80}', t)))[:3]:
        txt = re.sub(r'<[^>]+>', ' ', m); txt = re.sub(r'\s+', ' ', txt)
        print(w, "|", txt[:200])
# 每個價位的差額：抓幾張不同價位的卡
for pid in ["93520", "93519", "135439", "911918"]:
    h = S.get(f"https://snkrdunk.com/en/trading-cards/{pid}", timeout=30).text
    cells = re.findall(r'purchase-card__size-cell[^>]*>([\s\S]{0,300}?)</button', h)[:3]
    print(pid, [re.sub(r'\s+', ' ', re.sub(r'<[^>]+>', ' ', c)).strip() for c in cells])

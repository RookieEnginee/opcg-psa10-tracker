import re, requests
S = requests.Session()
S.headers.update({"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36"})
t = S.get("https://snkrdunk.com/en/trading-cards/881645", timeout=30).text
i = t.find('"shippingFee"')
print("SNIP", t[max(0, i - 700):i + 900].replace("\n", " "))

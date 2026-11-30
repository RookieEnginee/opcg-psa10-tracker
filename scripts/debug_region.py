"""診斷：GitHub Actions 主機看到的價格與台灣是否不同。"""
import re, requests, json
from bs4 import BeautifulSoup
S = requests.Session()
S.headers.update({"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36", "Accept-Language": "en-US,en;q=0.9"})
pid = "881645"
r = S.get(f"https://snkrdunk.com/en/trading-cards/{pid}", timeout=30)
print("status", r.status_code, "cookies", list(r.cookies.keys()))
print("headers", {k: v for k, v in r.headers.items() if k.lower() not in ("set-cookie", "content-security-policy")})
soup = BeautifulSoup(r.text, "html.parser")
print("cells", [c.get_text(" ", strip=True) for c in soup.select(".purchase-card__size-cell")][:6])
for m in set(re.findall(r'.{60}(?:buyee|Buyee|country|Country).{60}', r.text))[:12] if False else list(set(re.findall(r'.{0,60}(?:buyee|Buyee|countryCode|country_code).{0,60}', r.text)))[:12]:
    print("ctx", m.replace("\n", " "))
j = S.get(f"https://snkrdunk.com/en/v2/products/SW---{pid}", timeout=30).json()
print("api minPrice", j.get("minPrice"))
u = S.get(f"https://snkrdunk.com/en/v2/products/SW---{pid}/used-listings", params={"condition": "psa_10"}, timeout=30).json()
print("listings psa10", [(l["price"]["value"], l["isSold"]) for l in u["usedListings"][:8]])
u = S.get(f"https://snkrdunk.com/en/v2/products/SW---{pid}/used-listings", params={"condition": "like_new"}, timeout=30).json()
print("listings A", [(l["price"]["value"], l["isSold"]) for l in u["usedListings"][:8]])
for cc in ["TW", "JP"]:
    r2 = S.get(f"https://snkrdunk.com/en/trading-cards/{pid}", headers={"CloudFront-Viewer-Country": cc, "X-Country-Code": cc}, cookies={"country": cc, "countryCode": cc}, timeout=30)
    s2 = BeautifulSoup(r2.text, "html.parser")
    print("try", cc, [c.get_text(" ", strip=True) for c in s2.select(".purchase-card__size-cell")][:2])

#!/usr/bin/env python3
"""每天從 SNKRDUNK 抓 OPCG 各彈補充包卡片的 PSA10 在架最低價，輸出各彈前三貴。

輸出：
  docs/cards.json    全部卡片的 PSA10／PSA9／未鑑定在架最低價（全卡表格用）
  docs/data.json     各彈 PSA10 前三貴（首頁用）
  docs/history.json  每天各彈小計與總金額

分層更新：
  稀有卡（SP／SEC／SR／L／TR／異圖／漫畫…）每天查；
  普通卡（C／UC／R 及一般 L）每週日查，或手動執行時加 --full；
  從沒查過的卡（例如新彈）不論層級都會查。
"""
import datetime as dt
import json
import os
import re
import sys
import time
from pathlib import Path

import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parent.parent
SETS_FILE = ROOT / "scripts" / "sets.json"
DATA_FILE = ROOT / "docs" / "data.json"
HISTORY_FILE = ROOT / "docs" / "history.json"
CARDS_FILE = ROOT / "docs" / "cards.json"

BASE = "https://snkrdunk.com"
TOP_N = 3
DELAY = 1.0          # 每個商品頁之間的間隔（秒）；太快會被 SNKRDUNK 暫時擋 403
SEARCH_DELAY = 0.6
# GitHub Actions 主機在美國，SNKRDUNK 對美國連線的每個價格都多加 US$10（疑似美國進口相關費用，
# 跟價位高低無關）。為了跟台灣看到的價格一致，抓到後統一扣回。SNKRDUNK 若調整這筆費用，改這裡即可。
REGION_FEE_USD = int(os.environ.get("REGION_FEE_USD", "10"))
TZ = dt.timezone(dt.timedelta(hours=8))

# 可能有高價 PSA10 的稀有度（平卡 C/UC/R/一般 L 跳過以節省請求數）
CANDIDATE_RE = re.compile(r"-P\b|-P\]|Parallel|SP|SEC|SR|TR\b|Comic|Manga|Error", re.I)
FOREIGN_RE = re.compile(r"\[(EN|CN|KR|TC|SC)\]", re.I)

session = requests.Session()
session.headers.update({
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
                  "(KHTML, like Gecko) Chrome/131.0 Safari/537.36",
    "Accept-Language": "en-US,en;q=0.9",
})


def log(*a):
    print(*a, flush=True)


def get(url, params=None, as_json=False):
    """GET，遇到 403/429/5xx 時退避重試（最多等約 30 分鐘）。"""
    wait = 60
    for attempt in range(8):
        try:
            r = session.get(url, params=params, timeout=30)
        except requests.RequestException as e:
            log(f"  連線錯誤 {e}; {wait}s 後重試")
            time.sleep(wait)
            continue
        if r.status_code == 200:
            return r.json() if as_json else r.text
        if r.status_code == 404:
            return None
        log(f"  HTTP {r.status_code} {url}; {wait}s 後重試")
        time.sleep(wait)
        wait = min(wait * 2, 600)
    raise RuntimeError(f"持續失敗：{url}")


def norm(s):
    return s.replace('"', "").replace("“", "").replace("”", "").replace("’", "'").lower()


def source_of(name):
    m = re.search(r"\(([^()]*)\)\s*$", norm(name))
    return m.group(1) if m else norm(name)


def pack_ok(src, series):
    """OP = 一般補充包（Booster Pack）；EB = 額外補充包（Extra Booster）。"""
    if series == "EB":
        return "extra booster" in src
    return "booster pack" in src and "premium booster" not in src and "extra booster" not in src


def search(keyword):
    """關鍵字搜尋，回傳所有商品（以商品分組）。"""
    out, page = [], 1
    while True:
        j = get(f"{BASE}/en/v2/search", params={
            "keyword": keyword, "page": page, "perPage": 100, "stock": "any",
            "sortKey": "default", "itemConditions": "brand_new,brand_new_sealed",
        }, as_json=True)
        time.sleep(SEARCH_DELAY)
        if not j:
            break
        out += j["search"]["products"]
        if page >= j["pageInfo"]["totalPages"] or page >= 15:
            break
        page += 1
    return out


def discover_new_sets(known, series):
    """偵測 sets.json 之後的新彈（例如 OP-19、EB-06）。"""
    nums = [int(s["code"][2:]) for s in known if s["series"] == series]
    found = []
    n = max(nums) + 1
    while True:
        code = f"{series}{n:02d}"
        counts, sample = {}, {}
        for p in search(code)[:300]:
            if f"{code}-" not in p["name"] or FOREIGN_RE.search(p["name"]):
                continue
            src = source_of(p["name"])
            if pack_ok(src, series):
                counts[src] = counts.get(src, 0) + 1
                sample[src] = p["productCode"]
        # 只留 ONE PIECE 的（EB 編號也會撞到鋼彈等其他卡牌）
        for src in sorted(counts, key=lambda k: -counts[k]):
            info = get(f"{BASE}/en/v2/products/{sample[src]}", as_json=True) or {}
            if any(b.get("id") == "onepiece" for b in info.get("brands", [])):
                break
            counts.pop(src)
        if not counts:
            break
        src, c = max(counts.items(), key=lambda kv: kv[1])
        if c < 10:
            break
        alias = re.sub(r"^(extra booster pack|extra booster|booster pack)\s*", "", src).strip()
        log(f"偵測到新彈 {code}: {alias}（{c} 張）")
        found.append({"code": code, "series": series, "name": alias.title(),
                      "aliases": [alias], "keywords": [alias]})
        n += 1
    return found


def products_of(s):
    prods = {}
    for kw in s["keywords"]:
        for p in search(kw):
            name = p["name"]
            src = source_of(name)
            if not pack_ok(src, s["series"]) or "[" not in name or FOREIGN_RE.search(name):
                continue
            if not any(a in src for a in s["aliases"]):
                continue
            if any(x in src for x in s.get("exclude", [])):
                continue
            prods[p["productCode"]] = {
                "id": p["productCode"].replace("SW---", ""),
                "name": name,
                "img": (p.get("thumbnailUrl") or "").split("?")[0],
            }
    return list(prods.values())


UNGRADED = ["S", "A", "B", "C", "D"]   # SNKRDUNK 未鑑定卡況，S 最好


def page_prices(pid):
    """回傳 {psa10, psa9, raw, rawGrade}；沒有在架的等級為 None。"""
    html = get(f"{BASE}/en/trading-cards/{pid}")
    out = {"psa10": None, "psa9": None, "raw": None, "rawGrade": None}
    if html is None:
        return out
    soup = BeautifulSoup(html, "html.parser")
    cells = soup.select(".purchase-card__size-cell")
    if not cells:
        raise RuntimeError(f"商品頁 {pid} 找不到價格區塊（網站版面可能改了）")
    for c in cells:
        t = c.get_text(" ", strip=True)
        m = re.match(r"^(.*?)\s*US \$\s*([\d,]+)", t)
        if not m:
            continue                      # Out of Stock
        label, price = m.group(1).strip(), int(m.group(2).replace(",", ""))
        price = max(1, price - REGION_FEE_USD)
        if re.fullmatch(r"PSA 10", label):
            out["psa10"] = price
        elif re.fullmatch(r"PSA 9", label):
            out["psa9"] = price
        elif label in UNGRADED and (out["raw"] is None or price < out["raw"]):
            out["raw"], out["rawGrade"] = price, label
    return out


def short_name(name):
    return re.sub(r"\s*\([^()]*Booster[^()]*\)\s*$", "", name).strip()


def card_part(name):
    return re.sub(r"\([^()]*\)\s*$", "", name)


def rarity_of(name):
    m = re.search(r"\s(SEC|SR|UC|TR|L|R|C|P)(?:-[A-Z]+)?\b", card_part(name))
    return m.group(1) if m else "?"


def is_variant(name):
    return bool(re.search(r"-(P|SP|SPC|RSP|GSP|TR)\b|Parallel|Comic|Manga|Anniversary", card_part(name)))


def number_of(name):
    m = re.search(r"\[([A-Z]+\d*-\d+)\]", name)
    return m.group(1) if m else ""


SERIES_NAMES = {"OP": "OP 補充包 Booster Pack", "EB": "EB 額外補充包 Extra Booster"}


def main():
    now = dt.datetime.now(TZ)
    today = now.date().isoformat()
    full = "--full" in sys.argv or now.weekday() == 6
    log(f"模式：{'全部卡片' if full else '稀有卡（普通卡沿用前次）'}")

    cfg = json.loads(SETS_FILE.read_text(encoding="utf-8"))["sets"]
    for series in ("OP", "EB"):
        cfg += discover_new_sets(cfg, series)
    cfg.sort(key=lambda s: (s["series"] != "OP", s["code"]))

    old_cards = {}
    if CARDS_FILE.exists():
        old_cards = {c["id"]: c for c in json.loads(CARDS_FILE.read_text(encoding="utf-8"))["cards"]}

    cards, fetched = [], 0
    for s in cfg:
        prods = products_of(s)
        if not prods:   # 搜尋異常時沿用前次
            keep = [c for c in old_cards.values() if c["set"] == s["code"]]
            log(f"{s['code']}: 沒抓到商品，沿用前次 {len(keep)} 張")
            cards += keep
            continue
        todo = [p for p in prods
                if full or CANDIDATE_RE.search(card_part(p["name"])) or p["id"] not in old_cards]
        log(f"{s['code']}: {len(prods)} 張，查 {len(todo)} 張")
        todo_ids = {p["id"] for p in todo}
        for p in prods:
            base = {
                "id": p["id"], "set": s["code"], "series": s["series"],
                "name": short_name(p["name"]), "no": number_of(p["name"]),
                "rarity": rarity_of(p["name"]), "variant": is_variant(p["name"]),
                "img": p["img"], "url": f"{BASE}/en/trading-cards/{p['id']}",
            }
            if p["id"] in todo_ids:
                prices = page_prices(p["id"])
                fetched += 1
                time.sleep(DELAY)
                cards.append({**base, **prices, "checked": today})
            else:
                o = old_cards[p["id"]]
                cards.append({**base, **{k: o.get(k) for k in ("psa10", "psa9", "raw", "rawGrade", "checked")}})

    if fetched < 100:
        log("抓到的商品頁太少，判定為異常，不更新。")
        sys.exit(1)

    CARDS_FILE.write_text(json.dumps({
        "updated": now.isoformat(timespec="minutes"), "currency": "USD",
        "sets": [{"code": s["code"], "series": s["series"], "name": s["name"]} for s in cfg],
        "cards": cards,
    }, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")

    # 各彈 PSA10 前三貴
    result = []
    for s in cfg:
        priced = sorted((c for c in cards if c["set"] == s["code"] and c["psa10"]),
                        key=lambda c: -c["psa10"])
        top = [{"id": c["id"], "name": c["name"], "img": c["img"], "url": c["url"], "price": c["psa10"]}
               for c in priced[:TOP_N]]
        result.append({
            "code": s["code"], "series": s["series"], "name": s["name"], "cards": top,
            "subtotal": sum(c["price"] for c in top), "inStock": len(priced),
            "checked": sum(1 for c in cards if c["set"] == s["code"]),
        })
        log(f"{s['code']}: " + " / ".join(f"${c['price']:,} {c['name']}" for c in top))

    total = sum(s["subtotal"] for s in result)
    series = [{"code": k, "name": v,
               "total": sum(s["subtotal"] for s in result if s["series"] == k),
               "count": sum(len(s["cards"]) for s in result if s["series"] == k)}
              for k, v in SERIES_NAMES.items()]
    DATA_FILE.write_text(json.dumps({
        "updated": now.isoformat(timespec="minutes"), "currency": "USD",
        "total": total, "count": sum(len(s["cards"]) for s in result),
        "series": series, "sets": result,
    }, ensure_ascii=False, indent=1), encoding="utf-8")

    hist = json.loads(HISTORY_FILE.read_text(encoding="utf-8")) if HISTORY_FILE.exists() else []
    hist = [h for h in hist if h["date"] != today]
    hist.append({"date": today, "total": total,
                 "bySeries": {x["code"]: x["total"] for x in series},
                 "bySet": {s["code"]: s["subtotal"] for s in result},
                 # 各彈 PSA10 前 50 名價格，網站改成「前 N 貴」時用來算較前一天漲跌
                 "topPrices": {s["code"]: sorted((c["psa10"] for c in cards if c["set"] == s["code"] and c["psa10"]),
                                                 reverse=True)[:50] for s in cfg}})
    HISTORY_FILE.write_text(json.dumps(hist, ensure_ascii=False, indent=1), encoding="utf-8")
    log(f"完成：查了 {fetched} 張，前三貴總金額 US ${total:,}，全卡 {len(cards)} 張")


if __name__ == "__main__":
    main()

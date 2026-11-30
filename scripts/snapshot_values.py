#!/usr/bin/env python3
"""每天更新價格後，依當天價格替每位會員記一筆收藏市值（寫入 Supabase 的 value_history）。

需要環境變數：
  SUPABASE_URL         例如 https://xxxx.supabase.co
  SUPABASE_SECRET_KEY  Supabase 的 secret key（sb_secret_...，放在 GitHub repo secrets）
"""
import datetime as dt
import json
import os
import sys
from collections import defaultdict
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parent.parent
TZ = dt.timezone(dt.timedelta(hours=8))
GRADE_KEY = {"PSA10": "psa10", "PSA9": "psa9", "raw": "raw"}


def main():
    url = os.environ.get("SUPABASE_URL", "").rstrip("/")
    key = os.environ.get("SUPABASE_SECRET_KEY", "")
    if not url or not key:
        print("沒有設定 SUPABASE_URL / SUPABASE_SECRET_KEY，跳過收藏市值紀錄。")
        return
    h = {"apikey": key, "Content-Type": "application/json"}
    if not key.startswith("sb_"):            # 舊式 JWT service_role key 需要 Bearer
        h["Authorization"] = f"Bearer {key}"

    cards_file = ROOT / "docs" / "cards.json"
    if not cards_file.exists():
        print("cards.json 不存在，跳過。")
        return
    prices = {c["id"]: c for c in json.loads(cards_file.read_text(encoding="utf-8"))["cards"]}

    rows, start = [], 0
    while True:
        r = requests.get(f"{url}/rest/v1/collection",
                         params={"select": "user_id,card_id,qty,grade,paid", "status": "eq.owned",
                                 "order": "user_id,card_id", "offset": start, "limit": 1000},
                         headers=h, timeout=30)
        r.raise_for_status()
        batch = r.json()
        rows += batch
        if len(batch) < 1000:
            break
        start += 1000

    agg = defaultdict(lambda: {"value": 0.0, "cost": 0.0, "cost_value": 0.0, "cards": 0, "missing": 0})
    for row in rows:
        a = agg[row["user_id"]]
        qty = int(row["qty"] or 1)
        c = prices.get(str(row["card_id"]))
        p = c.get(GRADE_KEY.get(row["grade"], "psa10")) if c else None
        a["cards"] += qty
        if p is None:
            a["missing"] += 1
        else:
            a["value"] += p * qty
        if row["paid"] is not None and p is not None:
            a["cost"] += float(row["paid"]) * qty
            a["cost_value"] += p * qty

    today = dt.datetime.now(TZ).date().isoformat()
    out = [{"user_id": u, "date": today, **{k: round(v, 2) if isinstance(v, float) else v for k, v in a.items()}}
           for u, a in agg.items()]
    if out:
        r = requests.post(f"{url}/rest/v1/value_history", data=json.dumps(out),
                          headers={**h, "Prefer": "resolution=merge-duplicates,return=minimal"}, timeout=30)
        if r.status_code >= 300:
            print(r.status_code, r.text)
            sys.exit(1)
    print(f"已記錄 {len(out)} 位會員 {today} 的收藏市值。")


if __name__ == "__main__":
    main()

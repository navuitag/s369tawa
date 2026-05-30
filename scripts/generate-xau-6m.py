#!/usr/bin/env python3
"""Sinh dữ liệu XAUUSD H1 + M15 ~6 tháng cho module Luyện tập Chart (offline)."""
import json
import random
from datetime import datetime, timedelta, timezone

END = datetime(2026, 5, 30, 23, 45, 0, tzinfo=timezone.utc)
START = END - timedelta(days=183)

rng = random.Random(369369)


def gen_series(step_minutes: int, path: str, tf_label: str) -> int:
    price = 2650.0
    candles = []
    t = START
    step = timedelta(minutes=step_minutes)
    end_ts = END

    while t <= end_ts:
        base = int(price // 100) * 100
        targets = [base + 12, base + 22, base + 44.4, base + 52, base + 66.6, base + 81]
        nearest = min(targets, key=lambda x: abs(x - price))
        pull = (nearest - price) * 0.04
        # M15: biên độ nhỏ hơn H1
        scale = 0.55 if step_minutes <= 15 else 1.0
        drift = rng.gauss(pull, 0.65 * scale)
        vol = rng.uniform(0.4, 3.2) * scale
        if rng.random() < 0.04:
            vol *= 2.0
        o = round(price, 2)
        c = round(price + drift + rng.gauss(0, vol * 0.35), 2)
        h = round(max(o, c) + rng.uniform(0.1, vol), 2)
        l = round(min(o, c) - rng.uniform(0.1, vol), 2)
        if l > min(o, c):
            l = round(min(o, c) - 0.05, 2)
        if h < max(o, c):
            h = round(max(o, c) + 0.05, 2)
        candles.append({"t": int(t.timestamp() * 1000), "o": o, "h": h, "l": l, "c": c})
        price = c
        t += step

    out = {
        "meta": {
            "symbol": "XAUUSD",
            "timeframe": tf_label,
            "from": START.isoformat(),
            "to": END.isoformat(),
            "count": len(candles),
            "note": f"Dữ liệu mô phỏng 6 tháng ({tf_label}) phục vụ luyện tập PP369. Không phải dữ liệu broker."
        },
        "candles": candles
    }
    with open(path, "w", encoding="utf-8") as f:
        json.dump(out, f, separators=(",", ":"))
    kb = len(json.dumps(out)) // 1024
    print(f"Wrote {len(candles)} candles -> {path} ({kb} KB)")
    return len(candles)


if __name__ == "__main__":
    n15 = gen_series(15, "data/xau-6m-m15.json", "M15")
    n1 = gen_series(60, "data/xau-6m-h1.json", "H1")
    print(f"Done: M15={n15}, H1={n1}")

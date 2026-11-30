"""Forward evaluation at executable session boundaries. Completed outcomes are frozen."""

from bisect import bisect_right
from collections import defaultdict
from math import sqrt
from statistics import mean, median

from .common import instant


def window(series, created, horizon):
    if series is None:
        return
    bars = series["bars"]
    index = bisect_right(series["opens"], created)
    if index == 0 or index + horizon > len(bars):
        return
    first, end = bars[index], bars[index + horizon - 1]
    # The preceding opening brackets the forecast. Session IDs must come from the
    # exchange calendar and stay consecutive even across holidays and DST changes.
    if end["session"] - bars[index - 1]["session"] != horizon:
        return
    return first, end, (end["adj_close"] / first["adj_open"] - 1) * 100


def summarize(key, by, items, minimum):
    n = len(items)
    hits = sum(row["hit"] for row in items)
    returns = [row["return_pct"] for row in items]
    bench = [row["benchmark_pct"] for row in items if row["benchmark_pct"] is not None]
    interval = rate = None
    if n >= minimum:
        p, z = hits / n, 1.959963984540054
        den = 1 + z * z / n
        center = (p + z * z / (2 * n)) / den
        radius = z * sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / den
        interval = [
            round(max(0, center - radius) * 100, 2),
            round(min(1, center + radius) * 100, 2),
        ]
        rate = round(p * 100, 2)
    return {
        "by": by,
        "key": str(key),
        "n": n,
        "hits": hits,
        "misses": n - hits,
        "hit_rate": rate,
        "ci": interval,
        "mean": round(mean(returns), 4),
        "median": round(median(returns), 4),
        "benchmark_mean": round(mean(bench), 4) if bench else None,
        "benchmark_n": len(bench),
        "excess_mean": (
            round(
                mean(
                    row["return_pct"] - row["benchmark_pct"]
                    for row in items
                    if row["benchmark_pct"] is not None
                ),
                4,
            )
            if bench
            else None
        ),
    }


def backtest(predictions, prices, completed, minimum, now):
    series = {}
    for symbol, data in prices.items():
        bars = [
            b
            for b in data["history"]
            if b["session"] is not None and instant(b["closed_at"]) <= now
        ]
        series[symbol] = {
            "bars": bars,
            "opens": [instant(b["opened_at"]) for b in bars],
            "currency": data["currency"],
        }
    seen = {(r["id"], r["horizon"]) for r in completed}
    for p in predictions:
        created = instant(p["created_at"])
        for horizon in (1, 5, 20):
            if (p["id"], horizon) in seen:
                continue
            evaluated = window(series.get(p["symbol"]), created, horizon)
            if not evaluated:
                continue
            first, end, ret = evaluated
            benchmark = series.get(p["benchmark"])
            reference = window(benchmark, created, horizon)
            bench_return = None
            if (
                reference
                and benchmark["currency"] == series[p["symbol"]]["currency"]
                and (first["opened_at"], end["closed_at"])
                == (reference[0]["opened_at"], reference[1]["closed_at"])
            ):
                bench_return = round(reference[2], 5)
            observed = (
                "positiv" if ret > 0.5 else "negativ" if ret < -0.5 else "neutral"
            )
            completed.append(
                {
                    "id": p["id"],
                    "symbol": p["symbol"],
                    "horizon": horizon,
                    "date": end["date"],
                    "entry_at": first["opened_at"],
                    "exit_at": end["closed_at"],
                    "entry": first["adj_open"],
                    "exit": end["adj_close"],
                    "currency": series[p["symbol"]]["currency"],
                    "return_pct": round(ret, 5),
                    "benchmark_pct": bench_return,
                    "hit": observed == p["horizons"][str(horizon)]["direction"],
                    "category": p["category"],
                    "sector": p["sector"],
                    "score": p["score"],
                }
            )
    groups = defaultdict(list)
    for row in completed:
        score = row["score"]
        band = next(
            label
            for limit, label in [
                (20, "0–20"),
                (40, "21–40"),
                (59, "41–59"),
                (79, "60–79"),
                (100, "80–100"),
            ]
            if score <= limit
        )
        for by, key in [
            ("all", "Alle"),
            ("score", band),
            *((k, row[k]) for k in ("sector", "category", "horizon", "symbol")),
        ]:
            groups[(by, key)].append(row)
    return {
        "results": completed,
        "groups": [
            summarize(key, by, rows, minimum) for (by, key), rows in groups.items()
        ],
        "minimum_sample": minimum,
    }

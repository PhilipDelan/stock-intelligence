from collections import defaultdict
from datetime import timedelta

from .ai_analyzer import direction
from .common import instant


def rank(predictions, news, now, settings):
    articles = {n["id"]: n for n in news}
    buckets = defaultdict(list)
    for p in predictions:
        article = articles[p["news_id"]]
        when = instant(article["published_at"] or article["fetched_at"])
        age = (now - when).total_seconds() / 3600
        if (
            0 <= age <= settings["ranking_days"] * 24
            and instant(p["created_at"]) <= now
        ):
            buckets[p["symbol"]].append((p, 2 ** (-age / settings["half_life_hours"])))
    rows = []
    for symbol, items in buckets.items():
        mass = max(1, sum(w for _, w in items))

        def average(key, baseline=0):
            return round(
                baseline + sum((p[key] - baseline) * w for p, w in items) / mass, 1
            )

        score = average("score", 50)
        targets = [
            (p["potential_pct"], w) for p, w in items if p["potential_pct"] is not None
        ]
        rows.append(
            {
                "symbol": symbol,
                "score": score,
                "direction": direction(score),
                "count": len(items),
                **{
                    k: average(k)
                    for k in ("importance", "positive", "negative", "confidence")
                },
                "potential_pct": (
                    round(
                        sum(v * w for v, w in targets)
                        / max(1, sum(w for _, w in targets)),
                        2,
                    )
                    if targets
                    else None
                ),
                "latest": max(p["created_at"] for p, _ in items),
            }
        )
    return sorted(rows, key=lambda r: (-r["score"], r["symbol"]))

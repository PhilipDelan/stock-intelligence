"""Validate configuration and the complete persisted pipeline checkpoint before use."""

from zoneinfo import ZoneInfo

from jsonschema import Draft202012Validator, validate

from .ai_analyzer import SCHEMA, check_analysis
from .common import ROOT, STRING, SYMBOL, array, instant, integer, obj, read, url

TICKER = {"type": "string", "pattern": SYMBOL}
MAYBE_TEXT = {"type": ["string", "null"]}
NAT = {"type": "integer", "minimum": 0}
ID = {"type": "string", "pattern": "^[a-f0-9]{64}$"}
SETTINGS = obj(
    {
        k: integer(*bounds)
        for k, bounds in {
            "daily_requests": (0, 1000),
            "daily_tokens": (0, 200000),
            "run_limit": (0, 5),
            "reservation_tokens": (2000, 7900),
            "completion_tokens": (400, 3000),
            "feed_workers": (1, 6),
            "queue_days": (1, 30),
            "half_life_hours": (1, 168),
            "ranking_days": (1, 90),
            "minimum_sample": (30, 1000),
        }.items()
    }
)
STOCK = obj(
    {
        "symbol": TICKER,
        **dict.fromkeys(("name", "sector", "exchange", "country", "timezone"), STRING),
        "isin": {"type": "string", "pattern": "^[A-Z]{2}[A-Z0-9]{9}[0-9]$"},
        "aliases": array(STRING),
        "markets": array(STRING),
        "benchmark": {"anyOf": [TICKER, {"type": "null"}]},
    }
)
STOCK["properties"]["instrument_type"] = {"enum": ["Aktie", "ETF"]}
FEED = obj(dict.fromkeys(("name", "url", "language", "terms"), STRING))
NEWS = obj(
    {
        "id": ID,
        **dict.fromkeys(("title", "url", "fetched_at", "source", "language"), STRING),
        "published_at": MAYBE_TEXT,
        "symbols": array(TICKER),
        "references": array(obj({"source": STRING, "url": STRING})),
        "fingerprint": array({"type": "string", "pattern": "^[0-9a-f]{16}$"}),
    }
)
NEWS["properties"]["title_only"] = {"const": True}
EXTRA = {
    "id": STRING,
    "news_id": ID,
    "created_at": STRING,
    "company": STRING,
    "sector": STRING,
    "benchmark": MAYBE_TEXT,
    "isin": STRING,
    "model": STRING,
}
PREDICTION = obj({**SCHEMA["properties"], **EXTRA})
PREDICTION["required"].remove(
    "assessment"
)  # Keep original archived predictions intact.
FEED_STATUS = obj({"name": STRING, "count": NAT, "error": MAYBE_TEXT})
FEED_STATUS["properties"].update(seen=NAT, discarded=NAT)
REAL = {"type": "number"}
RESULT = obj(
    {
        "id": STRING,
        "symbol": TICKER,
        "horizon": {"enum": [1, 5, 20]},
        "date": STRING,
        "entry_at": STRING,
        "exit_at": STRING,
        "entry": REAL,
        "exit": REAL,
        "currency": STRING,
        "return_pct": REAL,
        "benchmark_pct": {"type": ["number", "null"]},
        "hit": {"type": "boolean"},
        "category": STRING,
        "sector": STRING,
        "score": integer(0, 100),
    }
)
STATE = Draft202012Validator(
    obj(
        {
            "version": {"const": 1},
            "twse": obj(
                {
                    "day": MAYBE_TEXT,
                    "error": MAYBE_TEXT,
                    "history": {
                        "type": "object",
                        "patternProperties": {
                            SYMBOL: {
                                "type": "object",
                                "patternProperties": {
                                    r"^\d{4}-\d{2}-\d{2}$": obj(
                                        {
                                            "date": STRING,
                                            "close": {
                                                "type": "number",
                                                "exclusiveMinimum": 0,
                                            },
                                            **dict.fromkeys(
                                                ("high", "low", "volume", "change"),
                                                {"type": ["number", "null"]},
                                            ),
                                            **dict.fromkeys(
                                                (
                                                    "market_cap",
                                                    "session",
                                                    "opened_at",
                                                    "closed_at",
                                                    "adj_open",
                                                    "adj_close",
                                                ),
                                                {"type": "null"},
                                            ),
                                        }
                                    )
                                },
                                "additionalProperties": False,
                            }
                        },
                        "additionalProperties": False,
                    },
                }
            ),
            "stocks": array(STOCK),
            "news": array(NEWS),
            "predictions": array(PREDICTION),
            "results": array(RESULT),
            "usage": {
                "type": "object",
                "patternProperties": {
                    r"^\d{4}-\d{2}-\d{2}$": obj({"requests": NAT, "tokens": NAT})
                },
                "additionalProperties": False,
            },
            "failures": {"type": "object", "additionalProperties": integer(1, 3)},
            "retry_at": MAYBE_TEXT,
            "feeds": array(FEED_STATUS),
            "rejected": array(STRING),
            "last_scan": MAYBE_TEXT,
        }
    )
)


def unique(rows, key):
    keys = [row[key] for row in rows]
    if len(keys) != len(set(keys)):
        raise ValueError(f"Doppelter Schlüssel: {key}")
    return set(keys)


def configuration(root=ROOT):
    settings, feeds, stocks = [
        read(root / "config" / (name + ".json"))
        for name in ("settings", "feeds", "stocks")
    ]
    validate(settings, SETTINGS)
    validate(feeds, array(FEED))
    validate(stocks, array(STOCK))
    for key in ("symbol", "isin"):
        unique(stocks, key)
    unique(feeds, "name")
    unique(feeds, "url")
    for stock in stocks:
        ZoneInfo(stock["timezone"])
        if not stock["markets"] or any(
            not v.strip() for v in [stock["name"], *stock["aliases"]]
        ):
            raise ValueError("Unvollständige Aktienkonfiguration")
    for f in feeds:
        url(f["url"])
        url(f["terms"])
    return settings, feeds, stocks


def initial():
    return {
        "version": 1,
        "stocks": [],
        "news": [],
        "predictions": [],
        "rejected": [],
        "results": [],
        "usage": {},
        "twse": {"day": None, "history": {}, "error": None},
        "failures": {},
        "retry_at": None,
        "feeds": [],
        "last_scan": None,
    }


def load_state(path):
    state = read(path) if path.exists() else initial()
    state.setdefault("twse", {"day": None, "history": {}, "error": None})
    state.setdefault("rejected", [])
    STATE.validate(state)
    symbols = unique(state["stocks"], "symbol")
    news = unique(state["news"], "id")
    ids = unique(state["predictions"], "id")
    if state["retry_at"]:
        instant(state["retry_at"])
    if state["last_scan"]:
        instant(state["last_scan"])
    for n in state["news"]:
        url(n["url"])
        for r in n["references"]:
            url(r["url"])
        instant(n["fetched_at"])
        if n["published_at"]:
            instant(n["published_at"])
        if not set(n["symbols"]) <= symbols:
            raise ValueError("Unbekannte Aktie im Nachrichtenarchiv")
    for p in state["predictions"]:
        if (
            p["id"] != task_id(p["news_id"], p["symbol"])
            or p["news_id"] not in news
            or p["symbol"] not in symbols
        ):
            raise ValueError("Ungültiger Prognoseverweis")
        instant(p["created_at"])
        check_analysis(
            {k: v for k, v in p.items() if k not in EXTRA},
            p["symbol"],
            allow_legacy=True,
        )
    rejected = state["rejected"]
    if len(set(rejected)) != len(rejected) or set(rejected) & ids:
        raise ValueError("Doppelte Analyseentscheidung")
    valid_jobs = {
        task_id(n["id"], symbol) for n in state["news"] for symbol in n["symbols"]
    }
    if not set(rejected) <= valid_jobs:
        raise ValueError("Ungültige verworfene Zuordnung")
    outcomes = {(r["id"], r["horizon"]) for r in state["results"]}
    if len(outcomes) != len(state["results"]) or any(
        key not in ids for key, _ in outcomes
    ):
        raise ValueError("Ungültiger Backtestverweis")
    return state


def task_id(news_id, symbol):
    return f"{news_id}/{symbol}"


def update_universe(state, stocks):
    known = {s["symbol"]: s for s in state["stocks"]}
    for stock in stocks:
        if stock["symbol"] in known and known[stock["symbol"]]["isin"] != stock["isin"]:
            raise ValueError(
                "Historische Symbolzuordnung darf nicht überschrieben werden"
            )
        known[stock["symbol"]] = stock
    state["stocks"] = list(known.values())

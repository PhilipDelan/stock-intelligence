"""Approved CSV providers. Missing prices remain absent."""

import csv
import math
import re
from datetime import date, timedelta
from typing import Protocol
from zoneinfo import ZoneInfo

from jsonschema import validate

from .common import STRING, SYMBOL, array, instant, obj, read, stamp, url


class PriceProvider(Protocol):
    def load(self, entry, directory, now): ...


CONFIG = obj(
    {
        "type": {"enum": ["csv"]},
        "file": {"type": "string", "pattern": r"^[A-Za-z0-9_-]+\.csv$"},
        "symbol": {"type": "string", "pattern": SYMBOL},
        "currency": {"type": "string", "pattern": "^[A-Z]{3}$"},
        "timezone": STRING,
        "source": STRING,
        "license_url": STRING,
        "public_redistribution": {"const": True},
    }
)


def number(value, minimum=0):
    if value in (None, ""):
        return None
    parsed = float(value)
    if not math.isfinite(parsed) or parsed < minimum:
        raise ValueError("Ungültiger Kurswert")
    return parsed


class CsvProvider:
    def load(self, entry, directory, now):
        zone = ZoneInfo(entry["timezone"])
        history = []
        with (directory / entry["file"]).open(
            encoding="utf-8-sig", newline=""
        ) as stream:
            reader = csv.DictReader(stream)
            required = {"date", "close", "closed_at"}
            allowed = required | {
                "high",
                "low",
                "volume",
                "market_cap",
                "session",
                "opened_at",
                "adj_open",
                "adj_close",
            }
            fields = reader.fieldnames or []
            if not required <= set(fields) <= allowed or len(fields) != len(
                set(fields)
            ):
                raise ValueError("Ungültige CSV-Kopfzeile")
            for row in reader:
                if None in row or any(v is None for v in row.values()):
                    raise ValueError("Ungültige CSV-Zeile")
                closed = instant(row["closed_at"])
                day = date.fromisoformat(row["date"])
                if closed.astimezone(zone).date() != day or closed > now:
                    raise ValueError("Unplausibler Börsenschluss")
                bar = {
                    k: number(row.get(k))
                    for k in (
                        "close",
                        "high",
                        "low",
                        "volume",
                        "market_cap",
                        "adj_open",
                        "adj_close",
                    )
                }
                if (
                    not bar["close"]
                    or (bar["low"] is not None and bar["low"] > bar["close"])
                    or (bar["high"] is not None and bar["high"] < bar["close"])
                ):
                    raise ValueError("Inkonsistenter Schlusskurs")
                enriched = [
                    row.get(k)
                    for k in ("session", "opened_at", "adj_open", "adj_close")
                ]
                if any(enriched) and not all(enriched):
                    raise ValueError("Unvollständige Backtesting-Spalten")
                bar.update(
                    date=day.isoformat(),
                    closed_at=stamp(closed),
                    session=None,
                    opened_at=None,
                )
                if all(enriched):
                    opened = instant(row["opened_at"])
                    if (
                        opened >= closed
                        or opened.astimezone(zone).date() != day
                        or not min(bar["adj_open"], bar["adj_close"]) > 0
                    ):
                        raise ValueError("Ungültige Sitzung oder bereinigte Kurse")
                    if not re.fullmatch(r"[0-9]{1,9}", row["session"]):
                        raise ValueError("Ungültige Sitzungsnummer")
                    bar.update(session=int(row["session"]), opened_at=stamp(opened))
                history.append(bar)
        history.sort(key=lambda b: b["date"])
        dates = [b["date"] for b in history]
        sessions = [b["session"] for b in history if b["session"] is not None]
        if (
            not history
            or len(set(dates)) != len(dates)
            or sessions != sorted(set(sessions))
        ):
            raise ValueError(
                "Fehlende oder doppelte Handelstage, unplausible Sitzungsfolge"
            )
        return {
            "currency": entry["currency"],
            "source": entry["source"],
            "license_url": entry["license_url"],
            "timezone": entry["timezone"],
            "updated_at": history[-1]["closed_at"],
            "history": history,
        }


def load_prices(directory, now, providers=None):
    entries = read(directory / "providers.json")
    validate(entries, array(CONFIG))
    providers = providers or {"csv": CsvProvider()}
    prices = {}
    for entry in entries:
        url(entry["license_url"])
        if entry["symbol"] in prices:
            raise ValueError("Doppelter Kursanbieter pro Instrument")
        prices[entry["symbol"]] = providers[entry["type"]].load(entry, directory, now)
    return prices


TWSE_ENDPOINT = "https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL"


def twse_quotes(raw, symbols, now):
    """Read Minguo dates and unadjusted after-hours statistics for configured equities."""
    from .common import strict_json

    data = strict_json(raw)
    if not isinstance(data, list):
        raise ValueError("Ungültiges TWSE-Format")
    today = now.astimezone(ZoneInfo("Asia/Taipei")).date()
    quotes = {}
    for row in data:
        if not isinstance(row, dict):
            raise ValueError("Ungültiger TWSE-Datensatz")
        symbol = row.get("Code")
        if symbol not in symbols:
            continue
        if symbol in quotes:
            raise ValueError("Doppelter TWSE-Datensatz")
        value = row["Date"]
        if not re.fullmatch(r"[0-9]{7}", value):
            raise ValueError("Ungültiges TWSE-Datum")
        day = date(int(value[:3]) + 1911, int(value[3:5]), int(value[5:]))
        if day > today:
            raise ValueError("TWSE-Datum liegt in der Zukunft")

        def field(key):
            value = row[key]
            return None if value in ("", "--", None) else number(value.replace(",", ""))

        close = field("ClosingPrice")
        if not close:
            continue
        high, low = field("HighestPrice"), field("LowestPrice")
        if (high is not None and high < close) or (low is not None and low > close):
            raise ValueError("Inkonsistente TWSE-Kursspanne")
        change = row.get("Change")
        change = (
            float(change)
            if change and re.fullmatch(r"[-+]?\d+(?:\.\d+)?", change)
            else None
        )
        quotes[symbol] = {
            "date": day.isoformat(),
            "close": close,
            "high": high,
            "low": low,
            "volume": field("TradeVolume"),
            "market_cap": None,
            "session": None,
            "opened_at": None,
            "closed_at": None,
            "adj_open": None,
            "adj_close": None,
            "change": change,
        }
    return quotes


def update_twse(cache, symbols, now, transport=None):
    import logging
    from urllib.request import Request, build_opener
    from .ai_analyzer import NoRedirect

    local = now.astimezone(ZoneInfo("Asia/Taipei"))
    day = (local - timedelta(hours=17)).date().isoformat()
    # One attempt per local date, after the exchange publishes the daily file.
    if not symbols or cache["day"] == day:
        return
    cache["day"] = day
    try:
        request = Request(
            TWSE_ENDPOINT,
            headers={
                "User-Agent": "StockIntelligence/1.0",
                "Accept": "application/json",
            },
        )
        with (transport or build_opener(NoRedirect()).open)(request, timeout=15) as res:
            raw = res.read(4_000_001)
        if len(raw) > 4_000_000:
            raise ValueError("TWSE-Größenlimit")
        quotes = twse_quotes(raw, symbols, now)
        if not quotes:
            raise ValueError("Keine passenden TWSE-Kurse")
        for symbol, bar in quotes.items():
            history = cache["history"].setdefault(symbol, {})
            history[bar["date"]] = bar
        cache["error"] = None
    except (ValueError, OSError, TypeError, AttributeError, KeyError) as exc:
        cache["error"] = type(exc).__name__
        logging.getLogger(__name__).warning("TWSE-Abruf: %s", cache["error"])


def cached_twse(cache, symbols):
    prices = {}
    for symbol, bars in cache["history"].items():
        if symbol not in symbols or not bars:
            continue
        history = [bars[k] for k in sorted(bars)]
        prices[symbol] = {
            "currency": "TWD",
            "source": "Taiwan Stock Exchange / Securities and Futures Bureau (FSC) · Daily Trading Information of Listed Stocks",
            "license_url": "https://data.gov.tw/en/license",
            "timezone": "Asia/Taipei",
            "updated_at": history[-1]["date"],
            "history": history,
        }
    return prices

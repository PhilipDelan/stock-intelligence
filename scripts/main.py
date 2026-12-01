"""Run with python -m scripts.main {validate,seed,prepare,finish}."""

import argparse
import logging
import os
import time
from datetime import timedelta
from pathlib import Path

from jsonschema import ValidationError

from . import ai_analyzer as ai
from .backtesting import backtest
from .common import ROOT, instant, read, stamp, utcnow, write
from .market_data import cached_twse, load_prices, update_twse
from .ranking import rank
from .rss_fetcher import Matcher, ingest, priority, scan
from .storage import configuration, initial, load_state, task_id, update_universe

LOG = logging.getLogger(__name__)


def queue(state, stocks, settings, now):
    done = {p["id"] for p in state["predictions"]} | set(state.get("rejected", []))
    active = {s["symbol"] for s in stocks}
    cutoff = now - timedelta(days=settings["queue_days"])
    matcher = Matcher(stocks)
    jobs = [
        (article, symbol)
        for article in state["news"]
        if cutoff <= instant(article["published_at"] or article["fetched_at"]) <= now
        for screened in [matcher.screen(article["title"])]
        for symbol in article["symbols"]
        if symbol in active
        and symbol in screened
        and task_id(article["id"], symbol) not in done
        and state["failures"].get(task_id(article["id"], symbol), 0) < 3
    ]
    return sorted(jobs, key=lambda job: (-priority(*job, now), job[0]["id"], job[1]))


def budget(state, now):
    return state["usage"].setdefault(
        now.date().isoformat(), {"requests": 0, "tokens": 0}
    )


def reserve(state, jobs, settings, now, enabled):
    usage = budget(state, now)
    count = min(
        len(jobs),
        settings["run_limit"],
        settings["daily_requests"] - usage["requests"],
        (settings["daily_tokens"] - usage["tokens"]) // settings["reservation_tokens"],
    )
    if not enabled or (state["retry_at"] and instant(state["retry_at"]) > now):
        count = 0
    jobs = jobs[: max(count, 0)]
    usage["requests"] += len(jobs)
    usage["tokens"] += len(jobs) * settings["reservation_tokens"]
    return {"day": now.date().isoformat(), "jobs": [[n["id"], sym] for n, sym in jobs]}


def context_for(state, symbol, article, prices, now):
    previous = [
        n
        for n in state["news"]
        if n["id"] != article["id"]
        and symbol in n["symbols"]
        and 0
        <= (now - instant(n["published_at"] or n["fetched_at"])).total_seconds()
        <= 3 * 86400
    ]
    context = {
        "analysezeit": stamp(now),
        "weitere_meldungen": [
            n["title"][:130]
            for n in sorted(
                previous,
                key=lambda n: n["published_at"] or n["fetched_at"],
                reverse=True,
            )[:2]
        ],
    }
    series = prices.get(symbol)
    if series:
        bar = series["history"][-1]
        context["schlusskurs"] = {
            "kurs": bar["close"],
            "waehrung": series["currency"],
            "stand": bar["closed_at"] or bar["date"],
        }
    return context


def process(
    state,
    ticket,
    settings,
    stocks,
    prices,
    key,
    clock=utcnow,
    analyze=ai.analyze,
    sleep=time.sleep,
):
    articles = {n["id"]: n for n in state["news"]}
    universe = {s["symbol"]: s for s in stocks}
    done = {p["id"] for p in state["predictions"]} | set(state.get("rejected", []))
    usage = state["usage"][ticket["day"]]
    reserved = settings["reservation_tokens"]
    attempted = 0
    note = ""
    for article_id, symbol in ticket["jobs"]:
        if attempted:
            sleep(61)
        now = clock()
        if now.date().isoformat() != ticket["day"] or not key:
            break
        identifier = task_id(article_id, symbol)
        if identifier in done:
            continue
        article, stock = articles[article_id], universe[symbol]
        context = context_for(state, symbol, article, prices, now)
        if state["failures"].get(identifier, 0):
            context["unsichere_neupruefung"] = True
        body = ai.payload(article, stock, settings, context)
        if len(body) + settings["completion_tokens"] + 256 > reserved:
            note = "Anfrage überschreitet das konservative Tokenbudget."
            state["failures"][identifier] = 3
            continue
        attempted += 1
        try:
            analysis, tokens = analyze(key, body, symbol)
            created = stamp(clock())
            # A numeric forecast requires an explicit, verifiable target in the source headline.
            analysis["potential_pct"] = ai.supported_potential(
                analysis, article, context
            )
            if "assessment" in analysis:
                analysis["assessment"]["return_reason"] = (
                    "Aus dem Titel und den verfügbaren Preisen ist keine belastbare Gewinn- oder Verlusthöhe ableitbar."
                    if analysis["potential_pct"] is None
                    else "Abstand vom gelieferten Schlusskurs zum ausdrücklich genannten Kursziel gleicher Währung. Kein garantierter Gewinn und keine Verlustgrenze; der Zielzeitpunkt ist nicht belegt."
                )
            prediction = {
                **analysis,
                "id": identifier,
                "news_id": article_id,
                "created_at": created,
                "model": ai.MODEL,
                "company": stock["name"],
                "isin": stock["isin"],
                "sector": stock["sector"],
                "benchmark": stock["benchmark"],
            }
            if analysis.get("assessment", {}).get("impact") == "keiner":
                state.setdefault("rejected", []).append(identifier)
            else:
                state["predictions"].append(prediction)
            done.add(identifier)
            usage["tokens"] += tokens - reserved
            state["failures"].pop(identifier, None)
        except ai.ApiError as e:
            state["retry_at"] = stamp(
                clock() + timedelta(seconds=max(e.retry_after, 60))
            )
            LOG.warning("Groq HTTP %s", e.status)
            note = f"Groq HTTP {e.status}. Weitere Anfragen pausieren."
            break
        except (ValueError, IndexError, TypeError, KeyError, ValidationError) as error:
            state["failures"][identifier] = state["failures"].get(identifier, 0) + 1
            LOG.warning(
                "Ungültige Modellantwort für %s (%s)", symbol, ai.failure_code(error)
            )
            note = "Ungültige Modellantwort verworfen."
    unused = len(ticket["jobs"]) - attempted
    usage["requests"] -= unused
    usage["tokens"] -= unused * reserved
    return note


def snapshot(state, stocks, settings, prices, now, note, key_present):
    waiting = len(queue(state, stocks, settings, now))
    usage = budget(state, now)
    capped = (
        settings["run_limit"] == 0
        or usage["requests"] >= settings["daily_requests"]
        or settings["daily_tokens"] - usage["tokens"] < settings["reservation_tokens"]
    )
    status = "Aktuell"
    if not state["last_scan"]:
        status = "Noch kein Lauf"
    elif any(f["error"] for f in state["feeds"]):
        status = "Quellen eingeschränkt"
    elif not key_present:
        status = "KI ohne Schlüssel"
    elif state["retry_at"] and instant(state["retry_at"]) > now:
        status = "KI pausiert"
    elif capped:
        status = "Kontingent pausiert"
    default_note = (
        "GROQ_API_KEY in GitHub Secrets hinterlegen." if not key_present else ""
    )
    active = {s["symbol"] for s in stocks}
    rejected = set(state.get("rejected", []))
    return {
        "stocks": [{**s, "active": s["symbol"] in active} for s in state["stocks"]],
        "news": [
            {
                **{k: v for k, v in n.items() if k != "fingerprint"},
                "symbols": [
                    s for s in n["symbols"] if task_id(n["id"], s) not in rejected
                ],
            }
            for n in reversed(state["news"])
            if any(task_id(n["id"], s) not in rejected for s in n["symbols"])
        ],
        "predictions": state["predictions"],
        "rankings": rank(state["predictions"], state["news"], now, settings),
        "prices": prices,
        "backtesting": backtest(
            state["predictions"],
            prices,
            state["results"],
            settings["minimum_sample"],
            now,
        ),
        "status": {
            "updated_at": state["last_scan"],
            "state": status,
            "queue": waiting,
            **usage,
            "request_limit": settings["daily_requests"],
            "token_limit": settings["daily_tokens"],
            "run_limit": settings["run_limit"],
            "feeds": state["feeds"],
            "note": note or default_note,
            "price_error": state["twse"]["error"],
            "quarantined": sum(v >= 3 for v in state["failures"].values()),
            "rejected_assignments": len(rejected),
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["validate", "seed", "prepare", "finish"])
    parser.add_argument("--state", type=Path, default=ROOT / ".runtime/state.json")
    parser.add_argument("--ticket", type=Path, default=ROOT / ".runtime/ticket.json")
    parser.add_argument(
        "--output", type=Path, default=ROOT / "site/data/dashboard.json"
    )
    args = parser.parse_args()
    settings, feeds, stocks = configuration()
    now = utcnow()
    prices = load_prices(ROOT / "market", now)
    if args.command == "validate":
        load_state(args.state)
        return
    state = initial() if args.command == "seed" else load_state(args.state)
    update_universe(state, stocks)
    twse_symbols = {
        s["symbol"]
        for s in stocks
        if s["exchange"] in {"Taiwan Stock Exchange", "TWSE"}
    } - set(prices)
    if args.command == "prepare":
        update_twse(state["twse"], twse_symbols, now)
    prices.update(cached_twse(state["twse"], twse_symbols))
    # Secret goes only to the analysis step. Preparation receives a boolean flag.
    key = (
        os.environ.get("GROQ_API_KEY", "")
        if os.environ.get("GITHUB_ACTIONS") == "true"
        else ""
    )
    if args.command == "seed":
        write(args.output, snapshot(state, stocks, settings, prices, now, "", False))
    elif args.command == "prepare":
        articles, state["feeds"] = scan(feeds, stocks, now, settings["feed_workers"])
        ingest(state["news"], articles)
        state["last_scan"] = stamp(now)
        ticket = reserve(
            state,
            queue(state, stocks, settings, now),
            settings,
            now,
            os.environ.get("HAS_GROQ_KEY") == "true"
            and os.environ.get("GITHUB_ACTIONS") == "true",
        )
        write(args.state, state)
        write(args.ticket, ticket)
    else:
        # Consume this local run's ticket once. A fresh runner never replays abandoned reservations.
        ticket = read(args.ticket)
        args.ticket.unlink()
        note = process(state, ticket, settings, stocks, prices, key)
        data = snapshot(state, stocks, settings, prices, utcnow(), note, bool(key))
        write(args.state, state)
        write(args.output, data)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    main()

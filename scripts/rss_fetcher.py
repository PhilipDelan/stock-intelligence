"""Bounded RSS/Atom ingestion. Only approved metadata enters the archive."""

import logging
import re
import time
import unicodedata
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from email.utils import parsedate_to_datetime
from html.parser import HTMLParser
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from defusedxml import ElementTree as ET

from .common import digest, instant, stamp, url
from .relevance import candidates

LOG = logging.getLogger(__name__)
MAX_BYTES = 2_000_000


class TextOnly(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)


def plain(raw):
    parser = TextOnly()
    parser.feed(raw[:32000])
    return " ".join(" ".join(parser.parts).split())


def words(value):
    return re.findall(r"[^\W_]+", unicodedata.normalize("NFKC", value).casefold())


def shingles(value):
    tokens = words(value)[:160]
    return sorted(
        {digest(" ".join(tokens[i : i + 4]))[:16] for i in range(len(tokens) - 3)}
    )


class Matcher:
    def __init__(self, stocks):
        self.stocks = stocks
        self.patterns = []
        for stock in stocks:
            names = [stock["name"], *stock["aliases"]]
            aliases = "|".join(
                re.escape(n) for n in sorted(set(names), key=len, reverse=True)
            )
            name = re.compile(r"(?<!\w)(?:" + aliases + r")(?!\w)", re.I)
            ticker = re.compile(
                r"(?<!\w)(?:\$|(?:NASDAQ|NYSE|XETRA|LSE|HKEX):\s*)"
                + re.escape(stock["symbol"])
                + r"(?!\w)"
            )
            self.patterns.append((stock["symbol"], name, ticker))

    def match(self, text):
        return [
            sym
            for sym, name, ticker in self.patterns
            if name.search(text) or ticker.search(text)
        ]

    def screen(self, title):
        return candidates(title, self.match(title), self.stocks)


def language(text, fallback):
    markers = {
        "de": {"der", "die", "das", "und", "für", "mit", "von", "bei"},
        "en": {"the", "for", "on", "and", "with", "from", "of", "its"},
        "fr": {"les", "des", "pour", "une", "avec", "sur", "dans"},
    }
    tokens = set(words(text))
    scores = {key: len(tokens & terms) for key, terms in markers.items()}
    best = max(scores, key=scores.get)
    return best if scores[best] >= 2 else fallback


def published(value, now):
    for parse in (instant, parsedate_to_datetime):
        try:
            dt = parse(value)
            if dt.tzinfo and dt <= now + timedelta(minutes=5):
                return stamp(min(dt, now))
        except (TypeError, AttributeError, ValueError, OverflowError):
            continue
    return None


def local(tag):
    return tag.rsplit("}", 1)[-1]


def parse_feed(raw, feed, matcher, now, stats=None):
    if len(raw) > MAX_BYTES:
        raise ValueError("Feed überschreitet Größenlimit")
    root = ET.fromstring(raw, forbid_dtd=True)
    if local(root.tag) not in {"rss", "feed", "RDF"}:
        raise ValueError("Kein RSS- oder Atom-Dokument")
    items = []
    stats = stats if stats is not None else {}
    stats.update(seen=0, discarded=0)
    for entry in (node for node in root.iter() if local(node.tag) in {"entry", "item"}):
        stats["seen"] += 1
        title = plain(
            next(("".join(c.itertext()) for c in entry if local(c.tag) == "title"), "")
        )[:360]
        screened = matcher.screen(title) if title else {}
        if not screened:
            stats["discarded"] += 1
            continue
        fields = {}
        link = None
        for child in entry:
            key = local(child.tag)
            if key == "link" and child.get("rel", "alternate") == "alternate":
                link = child.get("href") or child.text or link
            if key in {
                "published",
                "pubDate",
                "updated",
                "date",
            }:
                fields[key] = "".join(child.itertext())
        if not title or not link:
            stats["discarded"] += 1
            continue
        try:
            canonical = url(urljoin(feed["url"], link.strip()))
        except ValueError:
            stats["discarded"] += 1
            continue
        pub = published(
            next(
                (
                    fields[k]
                    for k in ("published", "pubDate", "date", "updated")
                    if k in fields
                ),
                "",
            ),
            now,
        )
        items.append(
            {
                "id": digest(canonical),
                "url": canonical,
                "title": title,
                "source": feed["name"],
                "published_at": pub,
                "fetched_at": stamp(now),
                "language": language(title, feed["language"]),
                "symbols": list(screened),
                "title_only": True,
                "references": [],
                "fingerprint": [],
            }
        )
        if len(items) >= 300:
            break
    return items


class FeedRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        target = url(newurl)
        if urlsplit(target).hostname != urlsplit(req.full_url).hostname:
            raise ValueError("Weiterleitung auf fremden Host")
        return super().redirect_request(req, fp, code, msg, headers, target)


def fetch(feed, matcher, now, opener=None, sleep=time.sleep):
    request = Request(
        feed["url"],
        headers={
            "User-Agent": "StockIntelligence-RSS/1.0 (+https://github.com/PhilipDelan/stock-intelligence)",
            "Accept": "application/atom+xml, application/rss+xml, application/xml, text/xml",
        },
    )
    for attempt in range(3):
        try:
            with (opener or build_opener(FeedRedirect()).open)(
                request, timeout=12
            ) as response:
                raw = response.read(MAX_BYTES + 1)
            stats = {}
            articles = parse_feed(raw, feed, matcher, now, stats)
            return articles, {
                "name": feed["name"],
                "count": len(articles),
                "error": None,
                **stats,
            }
        except Exception as e:
            code = e.code if isinstance(e, HTTPError) else None
            error = f"HTTP {code}" if code else type(e).__name__
            LOG.warning("RSS %s: %s (Versuch %s)", feed["name"], error, attempt + 1)
            if attempt == 2 or not (
                code in {408, 429, 500, 502, 503, 504}
                or (code is None and isinstance(e, (URLError, OSError)))
            ):
                return [], {"name": feed["name"], "count": 0, "error": error}
            sleep(2**attempt)


def scan(feeds, stocks, now, workers):
    matcher = Matcher(stocks)
    with ThreadPoolExecutor(max_workers=workers) as pool:
        results = list(pool.map(lambda f: fetch(f, matcher, now), feeds))
    return [n for batch, _ in results for n in batch], [info for _, info in results]


def ingest(archive, incoming):
    """Cluster similar items in a seven-day window. Exact URLs remain stable forever."""
    by_url = {
        u: n for n in archive for u in [n["url"], *(r["url"] for r in n["references"])]
    }
    by_symbol = defaultdict(list)
    for article in archive:
        for symbol in article["symbols"]:
            by_symbol[symbol].append(article)
    for article in incoming:
        if article["url"] in by_url:
            continue
        when = instant(article["published_at"] or article["fetched_at"])
        title = set(words(article["title"]))
        body = set(article["fingerprint"])
        match = None
        candidates = {n["id"]: n for s in article["symbols"] for n in by_symbol[s]}
        for old in candidates.values():
            if abs((when - instant(old["published_at"] or old["fetched_at"])).days) > 7:
                continue
            old_title = set(words(old["title"]))
            old_body = set(old["fingerprint"])
            same_title = title == old_title or (
                len(title) >= 6
                and len(title & old_title) / len(title | old_title) >= 0.85
            )
            same_body = (
                len(body & old_body) >= 10
                and len(body & old_body) / len(body | old_body) >= 0.82
            )
            if same_title or same_body:
                match = old
                break
        if match:
            match["references"].append(
                {"source": article["source"], "url": article["url"]}
            )
            for symbol in set(article["symbols"]) - set(match["symbols"]):
                match["symbols"].append(symbol)
                by_symbol[symbol].append(match)
        else:
            archive.append(article)
            for symbol in article["symbols"]:
                by_symbol[symbol].append(article)
        by_url[article["url"]] = match or article


IMPORTANT = re.compile(
    r"profit warning|gewinnwarnung|earnings|merger|übernahme|acquisition|indict|fraud|lawsuit|charges|settlement|recall|insolv|dividend|investigation|bu(yback|ys)|contract",
    re.I,
)


def priority(article, symbol, now):
    age = (
        now - instant(article["published_at"] or article["fetched_at"])
    ).total_seconds() / 3600
    return (
        80 * bool(IMPORTANT.search(article["title"]))
        + min(3, len(article["references"])) * 8
        - age / 3
    )
